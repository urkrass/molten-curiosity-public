#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describeServer, startMcpServer } from '../_shared/mcp-stdio.mjs';

const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SERVER_DIR, '..', '..');
const GRAPH_DB = path.join(REPO_ROOT, '.code-review-graph', 'graph.db');
const GITNEXUS_META = path.join(REPO_ROOT, '.gitnexus', 'meta.json');
const CODEGRAPH_CSV = path.join(REPO_ROOT, 'docs', 'architecture', 'graphs', 'codegraph-src.csv');

const SQL_RUNNER = String.raw`
import json
import sqlite3
import sys

payload = json.loads(sys.stdin.read())
db_path = payload["db_path"]
queries = payload["queries"]
conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
conn.row_factory = sqlite3.Row
out = []
for item in queries:
    rows = conn.execute(item["sql"], item.get("params", [])).fetchall()
    out.append([dict(row) for row in rows])
conn.close()
print(json.dumps(out))
`;

function repoPath(value) {
  if (!value) return value;
  const normalized = String(value).replaceAll('\\', '/');
  const root = REPO_ROOT.replaceAll('\\', '/');
  if (normalized.toLowerCase().startsWith(root.toLowerCase())) {
    return normalized.slice(root.length).replace(/^\/+/, '');
  }
  return normalized;
}

function normalizeRows(rows) {
  return rows.map((row) => {
    const copy = { ...row };
    for (const key of ['file_path', 'source_qualified', 'target_qualified', 'qualified_name']) {
      if (copy[key]) copy[key] = repoPath(copy[key]);
    }
    return copy;
  });
}

function dbQualifiedNames(qualifiedNames) {
  const values = new Set();

  for (const qualifiedName of qualifiedNames.filter(Boolean)) {
    const value = String(qualifiedName);
    values.add(value);

    const [filePart, ...symbolParts] = value.split('::');
    const suffix = symbolParts.length ? `::${symbolParts.join('::')}` : '';
    const looksLikeRepoPath = filePart.includes('/') || /\.[cm]?[jt]sx?$|\.mjs$|\.cjs$|\.sql$|\.ps1$/.test(filePart);

    if (looksLikeRepoPath && !path.isAbsolute(filePart)) {
      values.add(`${path.join(REPO_ROOT, filePart.replaceAll('/', path.sep))}${suffix}`);
    }
  }

  return [...values];
}

function artifact(pathName) {
  const absolute = path.join(REPO_ROOT, pathName);
  if (!fs.existsSync(absolute)) {
    return { path: pathName.replaceAll('\\', '/'), exists: false };
  }
  const stats = fs.statSync(absolute);
  return {
    path: pathName.replaceAll('\\', '/'),
    exists: true,
    bytes: stats.size,
    modified: stats.mtime.toISOString()
  };
}

function readJson(pathName) {
  if (!fs.existsSync(pathName)) return null;
  return JSON.parse(fs.readFileSync(pathName, 'utf8'));
}

function runSql(queries) {
  if (!fs.existsSync(GRAPH_DB)) {
    return queries.map(() => []);
  }

  const payload = JSON.stringify({ db_path: GRAPH_DB, queries });
  for (const command of ['py', 'python']) {
    const result = spawnSync(command, ['-c', SQL_RUNNER], {
      cwd: REPO_ROOT,
      input: payload,
      encoding: 'utf8',
      windowsHide: true
    });

    if (result.status === 0) {
      return JSON.parse(result.stdout);
    }

    if (result.error && result.error.code === 'ENOENT') {
      continue;
    }

    throw new Error(result.stderr || result.stdout || result.error?.message || `${command} failed`);
  }

  throw new Error('Python launcher not found; graph-context-mcp needs Python sqlite3 for read-only graph.db queries.');
}

function likeTerm(value) {
  return `%${String(value || '').toLowerCase().replaceAll('%', '').replaceAll('_', '')}%`;
}

function tokens(value) {
  return String(value || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2)
    .slice(0, 8);
}

function nodeSearchWhere(parts) {
  if (parts.length === 0) {
    return { where: '1 = 1', params: [] };
  }

  const clauses = [];
  const params = [];
  for (const part of parts) {
    const like = likeTerm(part);
    clauses.push('(lower(name) like ? or lower(qualified_name) like ? or lower(file_path) like ? or lower(coalesce(signature, "")) like ?)');
    params.push(like, like, like, like);
  }

  return {
    where: clauses.join(' or '),
    params
  };
}

function findNodes(target, limit = 40) {
  const rawTarget = String(target || '');
  const normalizedTarget = rawTarget.replaceAll('\\', '/').replace(/^\.?\//, '').toLowerCase();

  if (normalizedTarget.includes('/') || /\.[cm]?[jt]sx?$|\.mjs$|\.cjs$|\.sql$|\.ps1$/.test(normalizedTarget)) {
    const [pathRows] = runSql([
      {
        sql: `
          select id, kind, name, qualified_name, file_path, line_start, line_end, is_test, community_id
          from nodes
          where lower(replace(file_path, '\\', '/')) = ?
             or lower(replace(file_path, '\\', '/')) like ?
             or lower(replace(qualified_name, '\\', '/')) = ?
             or lower(replace(qualified_name, '\\', '/')) like ?
          order by
            case when kind = 'File' then 0 else 1 end,
            line_start
          limit ?
        `,
        params: [
          normalizedTarget,
          `%/${normalizedTarget}`,
          normalizedTarget,
          `${normalizedTarget}::%`,
          limit
        ]
      }
    ]);

    if (pathRows.length > 0) {
      return normalizeRows(pathRows);
    }
  }

  const searchTokens = tokens(target);
  const { where, params } = nodeSearchWhere(searchTokens);
  const [rows] = runSql([
    {
      sql: `
        select id, kind, name, qualified_name, file_path, line_start, line_end, is_test, community_id
        from nodes
        where ${where}
        order by
          case when lower(name) = lower(?) then 0 else 1 end,
          is_test asc,
          length(file_path) asc
        limit ?
      `,
      params: [...params, String(target || ''), limit]
    }
  ]);
  return normalizeRows(rows);
}

function edgeRowsFor(qualifiedNames, limit = 120) {
  const dbNames = dbQualifiedNames(qualifiedNames);
  if (dbNames.length === 0) return [];
  const placeholders = dbNames.map(() => '?').join(',');
  const [rows] = runSql([
    {
      sql: `
        select kind, source_qualified, target_qualified, file_path, line, confidence_tier
        from edges
        where source_qualified in (${placeholders}) or target_qualified in (${placeholders})
        order by kind, file_path, line
        limit ?
      `,
      params: [...dbNames, ...dbNames, limit]
    }
  ]);
  return normalizeRows(rows);
}

function graphStatus() {
  const gitnexus = readJson(GITNEXUS_META);
  const [metadata, nodesByKind, edgesByKind, languages, embeddings] = runSql([
    { sql: 'select key, value from metadata order by key' },
    { sql: 'select kind, count(*) as count from nodes group by kind order by kind' },
    { sql: 'select kind, count(*) as count from edges group by kind order by kind' },
    { sql: 'select language, count(*) as files from nodes where kind = "File" group by language order by language' },
    { sql: 'select count(*) as count from embeddings' }
  ]);

  return {
    repoRoot: REPO_ROOT,
    graphDb: artifact('.code-review-graph/graph.db'),
    gitnexus,
    codeReviewGraph: {
      metadata: Object.fromEntries(metadata.map((row) => [row.key, row.value])),
      nodesByKind,
      edgesByKind,
      languages,
      embeddings: embeddings[0]?.count || 0
    },
    codeGraph: artifact('docs/architecture/graphs/codegraph-src.csv')
  };
}

function listGraphSources() {
  return {
    sources: [
      {
        name: 'GitNexus',
        status: fs.existsSync(GITNEXUS_META) ? 'present' : 'missing',
        artifacts: [artifact('.gitnexus/meta.json'), artifact('.gitnexus/lbug')],
        safeRefresh: 'node_modules/.bin/gitnexus.cmd analyze .',
        notes: 'Refresh may update .gitnexus and is not run by this MCP server.'
      },
      {
        name: 'code-review-graph',
        status: fs.existsSync(GRAPH_DB) ? 'present' : 'missing',
        artifacts: [
          artifact('.code-review-graph/graph.db'),
          artifact('.code-review-graph/graph.graphml'),
          artifact('.code-review-graph/graph.html'),
          artifact('.code-review-graph/wiki/index.md')
        ],
        safeStatus: '.venv/Scripts/code-review-graph.exe status',
        notes: 'This MCP server reads graph.db in SQLite read-only mode.'
      },
      {
        name: 'CodeGraph',
        status: fs.existsSync(CODEGRAPH_CSV) ? 'present' : 'missing',
        artifacts: [artifact('docs/architecture/graphs/codegraph-src.csv')],
        notes: 'Current CSV export has only headers, so it is treated as low-signal.'
      },
      {
        name: 'Architecture docs',
        status: 'present',
        artifacts: [
          artifact('codex.md'),
          artifact('docs/ARCHITECTURE_MAP.md'),
          artifact('docs/architecture/APP_ARCHITECTURE_GRAPH.md')
        ]
      }
    ]
  };
}

function getFeatureSubgraph({ featureName = '', limit = 40 } = {}) {
  const nodes = findNodes(featureName, limit);
  const qnames = nodes.map((node) => node.qualified_name);
  const edges = edgeRowsFor(qnames, 160);
  const files = [...new Set(nodes.map((node) => node.file_path).filter(Boolean))].slice(0, 40);

  return {
    featureName,
    nodes,
    edges,
    files,
    note: nodes.length === 0 ? 'No graph nodes matched. Try a symbol, component name, file basename, or domain term.' : undefined
  };
}

function traceSymbol({ symbolName = '', limit = 8 } = {}) {
  const matches = findNodes(symbolName, limit);
  const qnames = matches.map((node) => node.qualified_name);
  if (qnames.length === 0) {
    return { symbolName, matches: [], note: 'No symbol matched in graph.db.' };
  }

  const dbNames = dbQualifiedNames(qnames);
  const placeholders = dbNames.map(() => '?').join(',');
  const [callers, callees, tests] = runSql([
    {
      sql: `
        select kind, source_qualified, target_qualified, file_path, line
        from edges
        where target_qualified in (${placeholders})
        order by file_path, line
        limit 80
      `,
      params: dbNames
    },
    {
      sql: `
        select kind, source_qualified, target_qualified, file_path, line
        from edges
        where source_qualified in (${placeholders})
        order by file_path, line
        limit 80
      `,
      params: dbNames
    },
    {
      sql: `
        select kind, source_qualified, target_qualified, file_path, line
        from edges
        where kind = 'TESTED_BY' and (source_qualified in (${placeholders}) or target_qualified in (${placeholders}))
        order by file_path, line
        limit 80
      `,
      params: [...dbNames, ...dbNames]
    }
  ]);

  return {
    symbolName,
    matches,
    callers: normalizeRows(callers),
    callees: normalizeRows(callees),
    tests: normalizeRows(tests)
  };
}

function traceFile({ filePath = '', limit = 120 } = {}) {
  const normalizedInput = String(filePath || '').replaceAll('\\', '/').replace(/^\.?\//, '');
  const like = likeTerm(normalizedInput);
  const basename = path.basename(normalizedInput).toLowerCase();
  const [symbols, imports, relatedEdges, tests] = runSql([
    {
      sql: `
        select id, kind, name, qualified_name, file_path, line_start, line_end, is_test, community_id
        from nodes
        where lower(replace(file_path, '\\', '/')) like ?
        order by line_start
        limit ?
      `,
      params: [like, limit]
    },
    {
      sql: `
        select kind, source_qualified, target_qualified, file_path, line
        from edges
        where kind = 'IMPORTS_FROM' and lower(replace(file_path, '\\', '/')) like ?
        order by line
        limit 80
      `,
      params: [like]
    },
    {
      sql: `
        select kind, source_qualified, target_qualified, file_path, line
        from edges
        where lower(replace(source_qualified, '\\', '/')) like ? or lower(replace(target_qualified, '\\', '/')) like ?
        order by kind, file_path, line
        limit 160
      `,
      params: [like, like]
    },
    {
      sql: `
        select kind, name, qualified_name, file_path, line_start, line_end, is_test, community_id
        from nodes
        where is_test = 1 and lower(file_path) like ?
        order by file_path, line_start
        limit 80
      `,
      params: [`%${basename.replace(/\.[^.]+$/, '')}%`]
    }
  ]);

  return {
    filePath: normalizedInput,
    symbols: normalizeRows(symbols),
    imports: normalizeRows(imports),
    relatedEdges: normalizeRows(relatedEdges),
    relatedTests: normalizeRows(tests)
  };
}

function getBlastRadius({ target = '', limit = 80 } = {}) {
  const seedNodes = findNodes(target, 20);
  const qnames = seedNodes.map((node) => node.qualified_name);
  if (qnames.length === 0) {
    return { target, seedNodes, impacted: [], tests: [], note: 'No seed nodes matched target.' };
  }

  const dbNames = dbQualifiedNames(qnames);
  const placeholders = dbNames.map(() => '?').join(',');
  const [upstream, downstream, tests, risk] = runSql([
    {
      sql: `
        select kind, source_qualified, target_qualified, file_path, line
        from edges
        where target_qualified in (${placeholders})
        order by kind, file_path, line
        limit ?
      `,
      params: [...dbNames, limit]
    },
    {
      sql: `
        select kind, source_qualified, target_qualified, file_path, line
        from edges
        where source_qualified in (${placeholders})
        order by kind, file_path, line
        limit ?
      `,
      params: [...dbNames, limit]
    },
    {
      sql: `
        select kind, source_qualified, target_qualified, file_path, line
        from edges
        where kind = 'TESTED_BY' and (source_qualified in (${placeholders}) or target_qualified in (${placeholders}))
        order by file_path, line
        limit 80
      `,
      params: [...dbNames, ...dbNames]
    },
    {
      sql: `
        select qualified_name, risk_score, caller_count, test_coverage, security_relevant
        from risk_index
        where qualified_name in (${placeholders})
        order by risk_score desc
      `,
      params: dbNames
    }
  ]);

  const impactedFiles = [
    ...new Set([...upstream, ...downstream].map((row) => repoPath(row.file_path)).filter(Boolean))
  ].slice(0, 60);

  return {
    target,
    seedNodes,
    risk: normalizeRows(risk),
    upstreamDependants: normalizeRows(upstream),
    downstreamDependencies: normalizeRows(downstream),
    tests: normalizeRows(tests),
    impactedFiles
  };
}

function suggestTestTargets({ target = '' } = {}) {
  const blast = getBlastRadius({ target, limit: 80 });
  const terms = tokens(target);
  const testLikes = terms.length ? terms.map(likeTerm) : [likeTerm(target)];
  const clauses = testLikes.map(() => '(lower(name) like ? or lower(qualified_name) like ? or lower(file_path) like ?)').join(' or ');
  const params = testLikes.flatMap((like) => [like, like, like]);
  const [tests] = runSql([
    {
      sql: `
        select kind, name, qualified_name, file_path, line_start, line_end, is_test, community_id
        from nodes
        where is_test = 1 and (${clauses || '1 = 1'})
        order by file_path, line_start
        limit 80
      `,
      params
    }
  ]);

  return {
    target,
    graphTestEdges: blast.tests,
    nameMatchedTests: normalizeRows(tests),
    suggestedCommands: [
      'npm run test:smoke -- --run',
      terms.some((term) => ['ui', 'screen', 'component', 'flow', 'receiving', 'waste'].includes(term))
        ? 'npm run test:e2e'
        : 'npm run test -- --run tests/domain'
    ],
    note: 'Commands are suggestions only. workflow-test-mcp requires explicit local-test opt-in before execution.'
  };
}

function findArchitectureHotspots({ limit = 20 } = {}) {
  const [risk, communities] = runSql([
    {
      sql: `
        select r.qualified_name, r.risk_score, r.caller_count, r.test_coverage, r.security_relevant,
               n.kind, n.name, n.file_path, n.line_start, n.community_id
        from risk_index r
        left join nodes n on n.qualified_name = r.qualified_name
        order by r.risk_score desc, r.caller_count desc
        limit ?
      `,
      params: [limit]
    },
    {
      sql: `
        select community_id, name, purpose, key_symbols, risk, size, dominant_language
        from community_summaries
        order by size desc
        limit 20
      `
    }
  ]);
  return {
    hotspots: normalizeRows(risk),
    communities,
    note: 'Hotspots come from existing code-review-graph risk_index; no graph regeneration was run.'
  };
}

function findPolicyLeaks({ limit = 120 } = {}) {
  const policyTerms = ['role', 'permission', 'policy', 'rls', 'auth', 'sds', 'hazard', 'compat', 'waste', 'admin'];
  const clauses = policyTerms.map(() => 'lower(qualified_name) like ? or lower(name) like ? or lower(coalesce(signature, "")) like ?').join(' or ');
  const params = policyTerms.flatMap((term) => [likeTerm(term), likeTerm(term), likeTerm(term)]);
  const [rows] = runSql([
    {
      sql: `
        select kind, name, qualified_name, file_path, line_start, line_end, is_test, community_id
        from nodes
        where (lower(replace(file_path, '\\', '/')) like '%src/components/%'
           or lower(replace(file_path, '\\', '/')) like '%src/context/%'
           or lower(replace(file_path, '\\', '/')) like '%src/hooks/%')
          and (${clauses})
        order by file_path, line_start
        limit ?
      `,
      params: [...params, limit]
    }
  ]);

  return {
    findings: normalizeRows(rows),
    note: 'Graph-backed candidate list only. Confirm against source before moving logic; this does not read file bodies.'
  };
}

function exportContextPacket({ target = '' } = {}) {
  return {
    target,
    status: graphStatus(),
    subgraph: getFeatureSubgraph({ featureName: target, limit: 30 }),
    blastRadius: getBlastRadius({ target, limit: 60 }),
    tests: suggestTestTargets({ target }),
    hotspots: findArchitectureHotspots({ limit: 10 })
  };
}

const server = {
  name: 'graph-context-mcp',
  version: '0.1.0',
  tools: {
    graph_status: {
      name: 'graph_status',
      description: 'Report existing graph artifacts and code-review-graph database status.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: graphStatus
    },
    list_graph_sources: {
      name: 'list_graph_sources',
      description: 'List graph tools and artifacts already present in this repository.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: listGraphSources
    },
    get_feature_subgraph: {
      name: 'get_feature_subgraph',
      description: 'Find graph nodes, edges, and files related to a feature name.',
      inputSchema: {
        type: 'object',
        properties: {
          featureName: { type: 'string' },
          limit: { type: 'number' }
        },
        additionalProperties: false
      },
      handler: getFeatureSubgraph
    },
    trace_symbol: {
      name: 'trace_symbol',
      description: 'Trace a symbol through graph callers, callees, and tests.',
      inputSchema: {
        type: 'object',
        properties: {
          symbolName: { type: 'string' },
          limit: { type: 'number' }
        },
        additionalProperties: false
      },
      handler: traceSymbol
    },
    trace_file: {
      name: 'trace_file',
      description: 'Inspect graph symbols, imports, related edges, and tests for a file path.',
      inputSchema: {
        type: 'object',
        properties: {
          filePath: { type: 'string' },
          limit: { type: 'number' }
        },
        additionalProperties: false
      },
      handler: traceFile
    },
    get_blast_radius: {
      name: 'get_blast_radius',
      description: 'Estimate upstream/downstream graph impact for a target symbol, file, or feature.',
      inputSchema: {
        type: 'object',
        properties: {
          target: { type: 'string' },
          limit: { type: 'number' }
        },
        additionalProperties: false
      },
      handler: getBlastRadius
    },
    suggest_test_targets: {
      name: 'suggest_test_targets',
      description: 'Suggest likely tests and commands for a target using graph TESTED_BY edges and test nodes.',
      inputSchema: {
        type: 'object',
        properties: {
          target: { type: 'string' }
        },
        additionalProperties: false
      },
      handler: suggestTestTargets
    },
    find_architecture_hotspots: {
      name: 'find_architecture_hotspots',
      description: 'List high-risk graph nodes and large communities from existing graph data.',
      inputSchema: {
        type: 'object',
        properties: {
          limit: { type: 'number' }
        },
        additionalProperties: false
      },
      handler: findArchitectureHotspots
    },
    find_policy_leaks: {
      name: 'find_policy_leaks',
      description: 'Find graph-backed candidate UI/context/hook nodes that may contain policy or domain leakage.',
      inputSchema: {
        type: 'object',
        properties: {
          limit: { type: 'number' }
        },
        additionalProperties: false
      },
      handler: findPolicyLeaks
    },
    export_context_packet: {
      name: 'export_context_packet',
      description: 'Return a compact graph context packet for scout/review handoff.',
      inputSchema: {
        type: 'object',
        properties: {
          target: { type: 'string' }
        },
        additionalProperties: false
      },
      handler: exportContextPacket
    }
  },
  resources: {
    'graph://status': {
      uri: 'graph://status',
      name: 'Graph status',
      description: 'Read-only graph artifact and graph.db status.',
      mimeType: 'application/json',
      read: graphStatus
    },
    'graph://sources': {
      uri: 'graph://sources',
      name: 'Graph sources',
      description: 'Read-only list of graph tools and artifacts.',
      mimeType: 'application/json',
      read: listGraphSources
    }
  }
};

if (process.argv.includes('--self-test')) {
  console.log(JSON.stringify(describeServer(server), null, 2));
} else {
  startMcpServer(server);
}
