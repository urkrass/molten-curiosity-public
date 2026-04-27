import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHARED_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(SHARED_DIR, '..', '..');

const EXCLUDED_DIRS = new Set([
  '.git',
  '.vite',
  '.venv',
  '.claude',
  '.playwright-cli',
  '.playwright-mcp',
  'dist',
  'node_modules',
  'obsidian-vault',
  'output',
  'test-results'
]);

const TEXT_EXTENSIONS = new Set([
  '.cjs',
  '.css',
  '.html',
  '.js',
  '.json',
  '.jsx',
  '.md',
  '.mjs',
  '.ps1',
  '.sql',
  '.toml',
  '.ts',
  '.tsx',
  '.txt',
  '.yml',
  '.yaml'
]);

const SECRET_FILE_NAMES = new Set([
  '.env',
  '.env.local',
  '.env.development',
  '.env.production',
  '.env.test'
]);

function toRepoPath(absolutePath) {
  return path.relative(REPO_ROOT, absolutePath).replaceAll(path.sep, '/');
}

function isTextFile(filePath) {
  return TEXT_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

function isSecretPath(filePath) {
  return filePath
    .split(/[\\/]/)
    .some((part) => SECRET_FILE_NAMES.has(part.toLowerCase()));
}

function safeReadFile(filePath, maxBytes = 600_000) {
  if (isSecretPath(filePath)) {
    return null;
  }

  const stats = fs.statSync(filePath);
  if (!stats.isFile() || stats.size > maxBytes || !isTextFile(filePath)) {
    return null;
  }

  return fs.readFileSync(filePath, 'utf8');
}

export function readJsonFile(relativePath) {
  const absolutePath = path.join(REPO_ROOT, relativePath);
  return JSON.parse(fs.readFileSync(absolutePath, 'utf8'));
}

export function getPackageInfo() {
  const packageJson = readJsonFile('package.json');
  return {
    name: packageJson.name,
    private: packageJson.private,
    version: packageJson.version,
    type: packageJson.type,
    scripts: packageJson.scripts || {},
    dependencies: Object.keys(packageJson.dependencies || {}),
    devDependencies: Object.keys(packageJson.devDependencies || {})
  };
}

export function listRepoFiles({ roots = ['src', 'tests', 'docs', 'scripts', 'supabase', 'tools'], maxFiles = 5000 } = {}) {
  const files = [];

  function walk(directory) {
    if (files.length >= maxFiles || !fs.existsSync(directory)) {
      return;
    }

    const entries = fs.readdirSync(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (files.length >= maxFiles) {
        return;
      }

      const absolutePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRS.has(entry.name)) {
          walk(absolutePath);
        }
        continue;
      }

      if (entry.isFile() && isTextFile(absolutePath) && !isSecretPath(absolutePath)) {
        files.push(absolutePath);
      }
    }
  }

  for (const root of roots) {
    walk(path.join(REPO_ROOT, root));
  }

  return files;
}

export function getRepoScripts() {
  const packageInfo = getPackageInfo();
  return Object.entries(packageInfo.scripts).map(([name, command]) => ({ name, command }));
}

export function listTestCommands() {
  return getRepoScripts().filter(({ name, command }) => {
    const text = `${name} ${command}`.toLowerCase();
    return (
      name === 'verify' ||
      name === 'lint' ||
      name === 'build' ||
      name.startsWith('test') ||
      text.includes('vitest') ||
      text.includes('playwright') ||
      text.includes('integrity')
    );
  });
}

function tokenize(input) {
  return String(input || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function matchingLines(text, tokens, limit = 5) {
  const lines = text.split(/\r?\n/);
  const matches = [];

  for (let index = 0; index < lines.length && matches.length < limit; index += 1) {
    const lower = lines[index].toLowerCase();
    if (tokens.some((token) => lower.includes(token))) {
      matches.push({
        line: index + 1,
        text: lines[index].trim().slice(0, 240)
      });
    }
  }

  return matches;
}

export function getFeatureMap(featureName = '') {
  const tokens = tokenize(featureName);
  const files = listRepoFiles();
  const scored = [];

  if (tokens.length === 0) {
    return {
      featureName,
      note: 'No featureName supplied. Returning domain boundaries instead.',
      boundaries: listDomainBoundaries()
    };
  }

  for (const file of files) {
    const repoPath = toRepoPath(file);
    const lowerPath = repoPath.toLowerCase();
    let score = 0;

    for (const token of tokens) {
      if (lowerPath.includes(token)) {
        score += 5;
      }
    }

    const text = safeReadFile(file, 350_000);
    if (text) {
      const lowerText = text.toLowerCase();
      for (const token of tokens) {
        if (lowerText.includes(token)) {
          score += 2;
        }
      }
    }

    if (score > 0) {
      scored.push({
        path: repoPath,
        score,
        matches: text ? matchingLines(text, tokens) : []
      });
    }
  }

  scored.sort((left, right) => right.score - left.score || left.path.localeCompare(right.path));

  return {
    featureName,
    tokens,
    files: scored.slice(0, 40)
  };
}

function classifyPath(repoPath) {
  if (repoPath.startsWith('src/components/')) return 'ui';
  if (repoPath.startsWith('src/hooks/')) return 'hooks';
  if (repoPath.startsWith('src/context/')) return 'context';
  if (repoPath.startsWith('src/lib/repositories/')) return 'repositories';
  if (repoPath.startsWith('src/domain/')) return 'domain';
  if (repoPath.startsWith('supabase/migrations/')) return 'database-migrations';
  if (repoPath.startsWith('supabase/functions/')) return 'edge-functions';
  if (repoPath.startsWith('tests/e2e/')) return 'e2e-tests';
  if (repoPath.startsWith('tests/')) return 'unit-domain-tests';
  if (repoPath.startsWith('docs/')) return 'docs';
  if (repoPath.startsWith('scripts/')) return 'scripts';
  return 'other';
}

export function traceWorkflow(workflowName = '') {
  const map = getFeatureMap(workflowName);
  const byLayer = {};

  for (const file of map.files || []) {
    const layer = classifyPath(file.path);
    if (!byLayer[layer]) {
      byLayer[layer] = [];
    }
    byLayer[layer].push(file);
  }

  return {
    workflowName,
    likelyFlow: [
      'src/components or src/context captures user intent',
      'src/hooks/queries manages React Query state',
      'src/lib/repositories translates intent to Supabase calls',
      'src/domain contains pure safety/business logic',
      'supabase/migrations contains schema, RLS, RPC, and grants',
      'tests and tests/e2e verify behavior'
    ],
    byLayer
  };
}

function listChildNames(relativePath) {
  const absolutePath = path.join(REPO_ROOT, relativePath);
  if (!fs.existsSync(absolutePath)) {
    return [];
  }

  return fs
    .readdirSync(absolutePath, { withFileTypes: true })
    .map((entry) => ({
      name: entry.name,
      type: entry.isDirectory() ? 'directory' : 'file'
    }));
}

export function listDomainBoundaries() {
  return {
    architecture: 'Vite React SPA with Supabase repositories, pure domain modules, migrations/RLS, Vitest, and Playwright.',
    primaryBoundaries: [
      {
        name: 'UI components',
        path: 'src/components',
        responsibility: 'Rendering, user intent capture, calm task-focused flows. Should not own database or security policy.'
      },
      {
        name: 'React context and query hooks',
        path: 'src/context and src/hooks/queries',
        responsibility: 'Client state, auth/session state, query orchestration, repository calls.'
      },
      {
        name: 'Domain logic',
        path: 'src/domain',
        responsibility: 'Pure business and safety logic that can be tested without UI or database state.'
      },
      {
        name: 'Library services',
        path: 'src/lib',
        responsibility: 'Supabase client, repositories, workflow machines, read models, integrity checks, and helpers.'
      },
      {
        name: 'Database source of truth',
        path: 'supabase/migrations',
        responsibility: 'Schema, RLS, grants, RPCs, triggers, audit enforcement, and security invariants.'
      },
      {
        name: 'Tests',
        path: 'tests and src/domain/**/__tests__',
        responsibility: 'Vitest domain/component/repository coverage and Playwright end-to-end smoke flows.'
      }
    ],
    directories: {
      src: listChildNames('src'),
      domain: listChildNames('src/domain'),
      repositories: listChildNames('src/lib/repositories'),
      queryHooks: listChildNames('src/hooks/queries'),
      tests: listChildNames('tests')
    }
  };
}

export function findPolicyLeaks() {
  const files = listRepoFiles({ roots: ['src/components', 'src/context', 'src/hooks'], maxFiles: 2000 });
  const patterns = [
    { label: 'direct Supabase usage outside repositories', regex: /\bsupabase\.(from|rpc|auth|storage)\b/ },
    { label: 'inline RLS or role policy language', regex: /\b(auth\.uid|role|permission|policy|rls|admin|lab_tech|teacher|student)\b/i },
    { label: 'inline safety rule language', regex: /\b(compatib|oxidizer|flammable|corrosive|hazard|sds|segregat|waste)\b/i }
  ];
  const findings = [];

  for (const file of files) {
    const text = safeReadFile(file, 300_000);
    if (!text) continue;

    const lines = text.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      for (const pattern of patterns) {
        if (pattern.regex.test(lines[index])) {
          findings.push({
            path: toRepoPath(file),
            line: index + 1,
            type: pattern.label,
            excerpt: lines[index].trim().slice(0, 220)
          });
          break;
        }
      }
      if (findings.length >= 200) {
        return {
          note: 'Result truncated at 200 findings. Treat as a scout list; inspect likely false positives before acting.',
          findings
        };
      }
    }
  }

  return {
    note: 'Potential leaks include false positives; verify whether logic is only presentation or duplicated policy.',
    findings
  };
}

export function listMigrations() {
  const migrationsDir = path.join(REPO_ROOT, 'supabase', 'migrations');
  if (!fs.existsSync(migrationsDir)) {
    return [];
  }

  return fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.sql'))
    .map((entry) => {
      const absolutePath = path.join(migrationsDir, entry.name);
      const stats = fs.statSync(absolutePath);
      return {
        path: toRepoPath(absolutePath),
        bytes: stats.size
      };
    })
    .sort((left, right) => left.path.localeCompare(right.path));
}

export function inspectMigrationFiles({ pattern = '', limit = 25 } = {}) {
  const tokens = tokenize(pattern);
  const migrations = listMigrations();
  const selected = migrations
    .filter((migration) => {
      if (tokens.length === 0) return true;
      const lowerPath = migration.path.toLowerCase();
      return tokens.some((token) => lowerPath.includes(token));
    })
    .slice(0, Number(limit) || 25);

  return selected.map((migration) => {
    const absolutePath = path.join(REPO_ROOT, migration.path);
    const text = safeReadFile(absolutePath, 900_000) || '';
    return {
      path: migration.path,
      bytes: migration.bytes,
      enablesRls: /enable\s+row\s+level\s+security/i.test(text),
      createsPolicies: (text.match(/create\s+policy/gi) || []).length,
      createsFunctions: (text.match(/create\s+(or\s+replace\s+)?function/gi) || []).length,
      grants: (text.match(/\bgrant\b/gi) || []).length,
      securityDefiner: /security\s+definer/i.test(text),
      matchingLines: tokens.length > 0 ? matchingLines(text, tokens, 8) : []
    };
  });
}

export function findInFiles({ roots, regex, maxFindings = 250 }) {
  const files = listRepoFiles({ roots, maxFiles: 6000 });
  const findings = [];

  for (const file of files) {
    const text = safeReadFile(file, 900_000);
    if (!text) continue;

    const lines = text.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const match = lines[index].match(regex);
      if (match) {
        findings.push({
          path: toRepoPath(file),
          line: index + 1,
          match: match[0].slice(0, 160),
          excerpt: lines[index].trim().slice(0, 260)
        });
      }

      if (findings.length >= maxFindings) {
        return findings;
      }
    }
  }

  return findings;
}

export function findRlsPolicies() {
  return {
    rlsAndPolicies: findInFiles({
      roots: ['supabase/migrations'],
      regex: /\b(enable\s+row\s+level\s+security|force\s+row\s+level\s+security|create\s+policy|drop\s+policy|alter\s+policy)\b/i
    }),
    grants: findInFiles({
      roots: ['supabase/migrations'],
      regex: /\b(grant|revoke)\b/i,
      maxFindings: 120
    })
  };
}

export function findRpcUsage() {
  return {
    migrationFunctions: findInFiles({
      roots: ['supabase/migrations'],
      regex: /\bcreate\s+(or\s+replace\s+)?function\s+([a-zA-Z0-9_."'`]+)/i
    }),
    repositoryRpcCalls: findInFiles({
      roots: ['src'],
      regex: /\bsupabase\.rpc\s*\(\s*['"`][^'"`]+['"`]/i
    })
  };
}

export function findRepositoryDbCalls() {
  return {
    repositoryCalls: findInFiles({
      roots: ['src/lib/repositories'],
      regex: /\bsupabase\.(from|rpc|auth|storage)\s*\(/i
    }),
    nonRepositorySupabaseCalls: findInFiles({
      roots: ['src/components', 'src/context', 'src/hooks', 'src/lib'],
      regex: /\bsupabase\.(from|rpc|auth|storage)\s*\(/i
    }).filter((finding) => !finding.path.startsWith('src/lib/repositories/'))
  };
}

function redactEnvironment(output) {
  return String(output)
    .replace(/(SUPABASE_[A-Z0-9_]*=)[^\s]+/gi, '$1[redacted]')
    .replace(/(VITE_SUPABASE_[A-Z0-9_]*=)[^\s]+/gi, '$1[redacted]')
    .replace(/(PASSWORD|TOKEN|SECRET|SERVICE_ROLE|ANON_KEY)(["':=\s]+)[^\s"',]+/gi, '$1$2[redacted]');
}

export function runPackageScript(scriptName, args = [], timeoutMs = 120_000) {
  if (process.env.MCP_ALLOW_TEST_RUNS !== '1' || process.env.MCP_TEST_TARGET !== 'local') {
    return Promise.resolve({
      skipped: true,
      requestedScript: scriptName,
      requestedArgs: args,
      reason: 'Test execution is disabled. Set MCP_ALLOW_TEST_RUNS=1 and MCP_TEST_TARGET=local only after confirming .env and package scripts point at local test resources.'
    });
  }

  const scripts = getPackageInfo().scripts;
  if (!scripts[scriptName]) {
    return Promise.resolve({
      skipped: true,
      reason: `package.json has no script named ${scriptName}`
    });
  }

  return new Promise((resolve) => {
    const child = spawn('npm', ['run', scriptName, '--', ...args], {
      cwd: REPO_ROOT,
      env: {
        ...process.env,
        CI: process.env.CI || '1'
      },
      shell: process.platform === 'win32'
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });

    child.on('close', (code, signal) => {
      clearTimeout(timer);
      resolve({
        command: `npm run ${scriptName}${args.length ? ` -- ${args.join(' ')}` : ''}`,
        code,
        signal,
        timedOut,
        stdout: redactEnvironment(stdout).slice(-20_000),
        stderr: redactEnvironment(stderr).slice(-20_000)
      });
    });
  });
}

export function getAvailableWorkflowCommands() {
  const scripts = getPackageInfo().scripts;
  const commands = [];

  if (scripts['test:smoke']) {
    commands.push({
      tool: 'run_smoke_tests',
      script: 'test:smoke',
      command: scripts['test:smoke'],
      notes: 'Vitest smoke suite; requires MCP_ALLOW_TEST_RUNS=1 and MCP_TEST_TARGET=local.'
    });
  }

  if (scripts['test:e2e']) {
    commands.push({
      tool: 'run_ui_tests_if_available',
      script: 'test:e2e',
      command: scripts['test:e2e'],
      notes: 'Playwright suite using local webServer from playwright.config.js; requires MCP_ALLOW_TEST_RUNS=1 and MCP_TEST_TARGET=local.'
    });
  }

  if (scripts.test) {
    commands.push({
      tool: 'run_domain_tests_if_available',
      script: 'test',
      command: `${scripts.test} -- tests/domain`,
      notes: 'Domain-focused Vitest run using the existing test script with a fixed tests/domain target; requires MCP_ALLOW_TEST_RUNS=1 and MCP_TEST_TARGET=local.'
    });
  }

  return commands;
}
