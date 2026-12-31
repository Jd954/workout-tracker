import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('dist/index.html is missing. Run npm run build.');
fs.writeFileSync(path.join(dist, '.nojekyll'), '');

const remote = git(root, 'remote', 'get-url', '--push', 'origin');
const source = git(root, 'rev-parse', '--short', 'HEAD');
const name = git(root, 'config', 'user.name');
const email = git(root, 'config', 'user.email');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'workout-tracker-deploy-'));

try {
  git(tmp, 'init', '-q');
  git(tmp, 'config', 'user.name', name);
  git(tmp, 'config', 'user.email', email);
  git(tmp, 'remote', 'add', 'origin', remote);

  // Use the source repository for network access so its existing Git credentials apply.
  const existing = git(root, 'ls-remote', '--heads', 'origin', 'refs/heads/gh-pages');
  if (existing) {
    git(root, 'fetch', '-q', 'origin', 'refs/heads/gh-pages');
    const parent = git(root, 'rev-parse', 'FETCH_HEAD');
    git(tmp, 'fetch', '-q', root, parent);
    git(tmp, 'checkout', '-q', '-b', 'gh-pages', parent);
  } else {
    git(tmp, 'checkout', '-q', '-b', 'gh-pages');
  }

  for (const f of fs.readdirSync(tmp)) {
    if (f !== '.git') fs.rmSync(path.join(tmp, f), { recursive: true, force: true });
  }
  fs.cpSync(dist, tmp, { recursive: true });
  git(tmp, 'add', '-f', '-A');
  const changed = git(tmp, 'status', '--porcelain');
  if (changed) git(tmp, 'commit', '-q', '-m', 'Deploy workout tracker from ' + source);
  const tip = git(tmp, 'rev-parse', 'HEAD');
  git(root, 'fetch', '-q', tmp, tip);
  execFileSync('git', ['push', 'origin', tip + ':refs/heads/gh-pages'], { cwd: root, stdio: 'inherit' });
  console.log('Published ' + source + ' to gh-pages (' + tip.slice(0, 7) + ')');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
