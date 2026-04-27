import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const gitBin = process.platform === 'win32' ? 'git.exe' : 'git';

function git(args) {
  return execFileSync(gitBin, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function gitOptional(args) {
  try {
    return execFileSync(gitBin, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    return null;
  }
}

function fail(messages) {
  console.error('\nCommit guard blocked this commit:\n');
  for (const message of messages) {
    console.error(`- ${message}`);
  }
  console.error('\nFix the staged diff, or split it into narrower commits.');
  process.exit(1);
}

const stagedFiles = git(['diff', '--cached', '--name-only'])
  .split(/\r?\n/)
  .map((file) => file.trim())
  .filter(Boolean);

if (stagedFiles.length === 0) {
  console.log('Commit guard: nothing staged.');
  process.exit(0);
}

const stagedDiff = git(['diff', '--cached', '--']);
const errors = [];
const warnings = [];

const generatedPrefixes = [
  'node_modules/',
  'dist/',
  'test-results/',
  'playwright-report/',
  '.playwright-cli/',
  '.playwright-mcp/',
  'output/',
  '.gitnexus/',
  '.code-review-graph/',
  'supabase/.temp/',
  'obsidian-vault/',
  '.claude/',
];

const generatedFiles = new Set(['receiving-audit.html']);
const stagedGenerated = stagedFiles.filter(
  (file) => generatedFiles.has(file) || generatedPrefixes.some((prefix) => file.startsWith(prefix)),
);

if (stagedGenerated.length > 0) {
  errors.push(`Generated/local artifacts are staged: ${stagedGenerated.join(', ')}`);
}

const literalSecretPatterns = [
  { label: 'Linear API key', regex: new RegExp('\\blin' + '_api_[A-Za-z0-9_-]{12,}', 'i') },
  { label: 'OpenAI-style API key', regex: new RegExp('\\bs' + 'k-[A-Za-z0-9_-]{20,}', 'i') },
  { label: 'JWT-looking token', regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
];

const sensitiveAssignmentNames = [
  'OPENAI_API_KEY',
  'ANTHROPIC_API_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SERVICE_KEY',
  'SERVICE_ROLE_KEY',
  'password',
  'secret',
  'api_key',
];

function isHarmlessRoleReference(text) {
  return /\b(?:service[_\s-]?role|anon|authenticated)\b/i.test(text) && !/[=:]\s*["']?[A-Za-z0-9_./+=-]{16,}/.test(text);
}

function isHarmlessEnvReference(text) {
  const mentionsSensitiveName = sensitiveAssignmentNames.some((name) => new RegExp(`\\b${name}\\b`, 'i').test(text));
  if (!mentionsSensitiveName) {
    return false;
  }

  return (
    /\$\{\{\s*secrets\.[A-Za-z0-9_]+\s*\}\}/.test(text) ||
    /\$\([^)]+\)/.test(text) ||
    /\$[A-Za-z_][A-Za-z0-9_]*/.test(text) ||
    /\$\{[A-Za-z_][A-Za-z0-9_]*\}/.test(text) ||
    /(<[^>]+>|changeme|example|placeholder|your[_-]?)/i.test(text)
  );
}

function cleanAssignmentValue(value) {
  return value.trim().replace(/[;,]$/, '');
}

function isRuntimeReference(value) {
  const cleaned = cleanAssignmentValue(value);
  if (!cleaned) {
    return false;
  }

  return (
    cleaned.startsWith('$(') ||
    cleaned.startsWith('${{') ||
    cleaned.startsWith('$') ||
    cleaned.startsWith('process.env.') ||
    /^`[^`]*\$\{[^}]+\}[^`]*`$/.test(cleaned) ||
    /^[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*$/.test(cleaned) ||
    /^[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)?\([^)]*\)$/.test(cleaned)
  );
}

function isLiteralSecretAssignment(text) {
  const assignmentPattern = new RegExp(`\\b(${sensitiveAssignmentNames.join('|')})\\b\\s*[:=]\\s*(.+?)\\s*(?:[#/].*)?$`, 'i');
  const match = text.match(assignmentPattern);
  if (!match) {
    return false;
  }

  const rawValue = cleanAssignmentValue(match[2]);
  if (!rawValue) {
    return false;
  }

  if (
    isRuntimeReference(rawValue) ||
    /^<[^>]+>$/.test(rawValue) ||
    /^(changeme|example|placeholder|null|undefined|your[_-]?.*)$/i.test(rawValue)
  ) {
    return false;
  }

  const assignmentName = match[1].toLowerCase();
  const quoted = rawValue.match(/^(['"`])([\s\S]*)\1$/);
  const value = quoted ? quoted[2] : rawValue;

  if (assignmentName === 'password' || assignmentName === 'secret' || assignmentName === 'api_key') {
    return value.length > 0;
  }

  return true;
}

function findLiteralSecret(text) {
  if (isHarmlessEnvReference(text) || isHarmlessRoleReference(text)) {
    return null;
  }

  for (const pattern of literalSecretPatterns) {
    if (pattern.regex.test(text)) {
      return pattern.label;
    }
  }

  if (isLiteralSecretAssignment(text)) {
    return 'literal secret assignment';
  }

  return null;
}

let currentDiffFile = '';
const secretHits = [];
const removedSecretHits = [];
for (const line of stagedDiff.split(/\r?\n/)) {
  const fileMatch = line.match(/^\+\+\+ b\/(.+)$/);
  if (fileMatch) {
    currentDiffFile = fileMatch[1];
    continue;
  }

  if (line.startsWith('-') && !line.startsWith('---')) {
    const removedSecretLabel = findLiteralSecret(line.slice(1));
    if (removedSecretLabel) {
      removedSecretHits.push(`${currentDiffFile || 'unknown file'}: ${removedSecretLabel}`);
    }
    continue;
  }

  if (!line.startsWith('+') || line.startsWith('+++')) {
    continue;
  }

  if (currentDiffFile === '.env.example') {
    const placeholderOnly = /(<[^>]+>|\$\{[^}]+\}|changeme|example|placeholder|your[_-]?)/i.test(line);
    if (placeholderOnly) {
      continue;
    }
  }

  const secretLabel = findLiteralSecret(line.slice(1));
  if (secretLabel) {
    secretHits.push(`${currentDiffFile || 'unknown file'}: ${secretLabel}`);
  }
}

const finalSecretHits = [];
for (const file of stagedFiles) {
  const content = gitOptional(['show', `:${file}`]);
  if (content === null) {
    continue;
  }

  for (const line of content.split(/\r?\n/)) {
    const secretLabel = findLiteralSecret(line);
    if (secretLabel) {
      finalSecretHits.push(`${file}: ${secretLabel}`);
    }
  }
}

for (const hit of finalSecretHits) {
  secretHits.push(hit);
}

if (secretHits.length > 0) {
  errors.push(`Likely literal secret value detected: ${[...new Set(secretHits)].join(', ')}`);
}

if (removedSecretHits.length > 0) {
  warnings.push(`Removed secret detected. Rotate this credential if it was real. ${[...new Set(removedSecretHits)].join(', ')}`);
}

const categories = {
  dbRls: stagedFiles.filter((file) => file.startsWith('supabase/migrations/') || file === 'tests/rls_verification.test.js'),
  appSource: stagedFiles.filter((file) => file.startsWith('src/')),
  tests: stagedFiles.filter((file) => file.startsWith('tests/') && file !== 'tests/rls_verification.test.js'),
  tooling: stagedFiles.filter(
    (file) =>
      file === 'package.json' ||
      file === 'package-lock.json' ||
      /^vite\.config\./.test(file) ||
      /^playwright\.config\./.test(file) ||
      file.startsWith('scripts/') ||
      file.startsWith('.github/') ||
      file.startsWith('.githooks/') ||
      file.startsWith('.codex/') ||
      file.startsWith('.agents/') ||
      file.startsWith('mcp/'),
  ),
  docs: stagedFiles.filter(
    (file) => file.startsWith('docs/') || file === 'AGENTS.md' || file === 'codex.md' || file === 'README.md',
  ),
};

const hasDbRls = categories.dbRls.length > 0;
const hasAppSource = categories.appSource.length > 0;
const hasTooling = categories.tooling.length > 0;
const hasPackage = stagedFiles.includes('package.json') || stagedFiles.includes('package-lock.json');
const overrideMixed = process.env.COMMIT_GUARD_ALLOW_MIXED === '1';

if (hasDbRls && hasAppSource) {
  errors.push('DB/RLS/security files are staged together with src/ app files.');
}

if (hasDbRls && hasTooling) {
  const allowedGateTooling = categories.tooling.every((file) =>
    ['package.json', '.github/workflows/db-rls-gate.yml', '.githooks/pre-push', 'scripts/install-git-hooks.ps1'].includes(file),
  );
  if (!allowedGateTooling) {
    errors.push('DB/RLS/security files are staged together with unrelated tooling files.');
  } else {
    warnings.push('DB/RLS files are staged with gate setup tooling; verify this is intentional.');
  }
}

if (hasPackage && hasDbRls) {
  warnings.push('package.json/package-lock.json are staged with DB/RLS changes; use a separate tooling commit unless this is only gate setup.');
}

const categoryCount = [hasDbRls, hasAppSource, categories.tests.length > 0, hasTooling, categories.docs.length > 0].filter(Boolean).length;
if (categoryCount > 2 && !overrideMixed) {
  errors.push('Staged files span too many categories. Split into narrower commits or set COMMIT_GUARD_ALLOW_MIXED=1.');
}

if (hasDbRls) {
  const stampPath = '.gate/db-rls.tree';
  if (!existsSync(stampPath)) {
    errors.push('DB/RLS changes are staged but the current staged tree has not passed the gate.\nRun:\nnpm run gate:db-rls:stamp');
  } else {
    const stampedTree = readFileSync(stampPath, 'utf8').trim();
    const currentTree = git(['write-tree']);
    if (stampedTree !== currentTree) {
      errors.push(
        `DB/RLS changes are staged but the current staged tree has not passed the gate.\nRun:\nnpm run gate:db-rls:stamp`,
      );
    }
  }
}

if (overrideMixed) {
  warnings.push('COMMIT_GUARD_ALLOW_MIXED=1 is set. Mixed-commit checks are relaxed, but generated artifacts and secrets still block.');
}

if (errors.length > 0) {
  fail(errors);
}

for (const warning of warnings) {
  console.warn(`Commit guard warning: ${warning}`);
}

console.log(`Commit guard passed for ${stagedFiles.length} staged file(s).`);
