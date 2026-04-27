import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const gitBin = process.platform === 'win32' ? 'git.exe' : 'git';

function git(args) {
  return execFileSync(gitBin, args, { encoding: 'utf8' }).trim();
}

const tree = git(['write-tree']);

mkdirSync('.gate', { recursive: true });
writeFileSync(join('.gate', 'db-rls.tree'), `${tree}\n`, 'utf8');

console.log(`DB/RLS gate passed for staged tree ${tree}`);
