import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const env = process.env;
const sha = env.VERCEL_GIT_COMMIT_SHA;
if (env.VERCEL_ENV === 'production') {
  const repo = [env.VERCEL_GIT_REPO_OWNER, env.VERCEL_GIT_REPO_SLUG].join('/').toLowerCase();
  if (env.VERCEL_GIT_PROVIDER !== 'github' || repo !== 'cindy77149/diamond-nations' ||
      env.VERCEL_GIT_COMMIT_REF !== 'main' || !/^[0-9a-f]{40}$/.test(sha || '')) {
    throw new Error('Production requires a GitHub commit on Cindy77149/Diamond-Nations main.');
  }
  const remote = execFileSync('git', ['ls-remote', '--exit-code',
    'https://github.com/Cindy77149/Diamond-Nations.git', 'refs/heads/main'],
    { encoding: 'utf8', timeout: 30000 });
  if (remote.split('\t')[0] !== sha) throw new Error('GitHub main differs from this build.');
}

// Use the offline inventory to keep tests, tooling and local files out of the site.
const worker = readFileSync('sw.js', 'utf8');
const inventory = worker.match(/const ASSETS\s*=\s*\[([\s\S]*?)\];/)?.[1];
if (!inventory) throw new Error('Missing service worker asset list.');
const files = new Set(['sw.js']);
for (const line of inventory.split('\n')) {
  const item = line.trim();
  if (!item || item.startsWith('//')) continue;
  const match = item.match(/^['"]\.\/([\w./-]*)['"],?$/);
  if (!match || match[1].includes('..') || match[1].startsWith('/')) {
    throw new Error('Unexpected offline asset: ' + item);
  }
  if (match[1]) files.add(match[1]);
}
for (const name of ['index.html', 'bootstrap.js', 'style.css', 'game/app.js', 'manifest.json']) {
  if (!files.has(name)) throw new Error('Missing required file: ' + name);
}
rmSync('dist', { recursive: true, force: true });
for (const file of files) {
  mkdirSync(dirname('dist/' + file), { recursive: true });
  copyFileSync(file, 'dist/' + file);
}
writeFileSync('dist/version.txt', (sha || 'local') + '\n');
console.log('Published asset count:', files.size);
