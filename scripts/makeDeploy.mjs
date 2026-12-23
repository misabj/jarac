/**
 * Builds the site and packs a deploy zip for the cPanel (DreamWeb) Node.js app.
 *
 *   npm run deploy:package
 *
 * Output: _deploy/jarac-<date>-<commit>/jarac-<date>-<commit>.zip (+ DEPLOY.md)
 *
 * The zip holds only what the server needs (Next standalone output) and never:
 *   - .env    (Next copies the local one into standalone; on the server it would replace the
 *              production database settings)
 *   - public/ (the server keeps its own images and admin uploads)
 *   - sharp   (not used by the site; native binary did not work on the host)
 * See DEPLOY.md for the steps on the server.
 */

import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const run = (cmd, opts = {}) => execSync(cmd, { cwd: root, stdio: 'inherit', ...opts });
const out = (cmd) => execSync(cmd, { cwd: root, encoding: 'utf8' }).trim();

// 1) Only package committed code, so the zip always matches a commit.
const dirty = out('git status --porcelain --untracked-files=no');
if (dirty && !process.argv.includes('--allow-dirty')) {
  console.error('\nIma necommitovanih izmena. Prvo commit, pa deploy (ili --allow-dirty za probu):\n' + dirty);
  process.exit(1);
}
const commit = out('git rev-parse --short HEAD');
const branch = out('git rev-parse --abbrev-ref HEAD');
const date = new Date().toISOString().slice(0, 10);
const name = `jarac-${date}-${commit}`;

// 2) Fresh production build.
rmSync(path.join(root, '.next-prod'), { recursive: true, force: true });
run('npx next build');
// next build rewrites next-env.d.ts; keep the committed version.
try {
  run('git checkout -- next-env.d.ts', { stdio: 'ignore' });
} catch {
  /* file unchanged */
}

const standalone = path.join(root, '.next-prod', 'standalone');
if (!existsSync(path.join(standalone, 'server.js'))) {
  console.error('Nema .next-prod/standalone/server.js – proveri output: "standalone" u next.config.mjs.');
  process.exit(1);
}

// 3) Assemble the package.
const deployRoot = path.join(root, '_deploy');
const dir = path.join(deployRoot, name);
const pkg = path.join(dir, 'pkg');
rmSync(dir, { recursive: true, force: true });
mkdirSync(pkg, { recursive: true });

cpSync(path.join(standalone, '.next-prod'), path.join(pkg, '.next-prod'), { recursive: true });
cpSync(path.join(standalone, 'node_modules'), path.join(pkg, 'node_modules'), { recursive: true });
cpSync(path.join(standalone, 'server.js'), path.join(pkg, 'server.js'));
cpSync(path.join(root, '.next-prod', 'static'), path.join(pkg, '.next-prod', 'static'), { recursive: true });

for (const mod of ['sharp', '@img', 'typescript']) {
  rmSync(path.join(pkg, 'node_modules', mod), { recursive: true, force: true });
}

// 4) Safety checks: no env files, no public folder.
const forbidden = [];
const walk = (p, depth = 0) => {
  for (const entry of readdirSync(p)) {
    const full = path.join(p, entry);
    if (/^\.env/.test(entry)) forbidden.push(full);
    if (depth < 2 && statSync(full).isDirectory() && entry !== 'node_modules') walk(full, depth + 1);
  }
};
walk(pkg);
if (existsSync(path.join(pkg, 'public'))) forbidden.push(path.join(pkg, 'public'));
if (forbidden.length) {
  console.error('Paket sadrži fajlove koji ne smeju na server:\n' + forbidden.join('\n'));
  process.exit(1);
}

// 5) Zip (bsdtar ships with Windows 10+ and macOS).
const zip = path.join(dir, `${name}.zip`);
// On Windows use the system bsdtar: Git Bash puts GNU tar first in PATH, which cannot write zips.
const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
run(`"${tar}" -a -cf "${zip}" .next-prod node_modules server.js`, { cwd: pkg });

writeFileSync(
  path.join(dir, 'INFO.txt'),
  [
    `Paket:  ${name}.zip`,
    `Commit: ${commit} (grana ${branch})`,
    `Datum:  ${date}`,
    '',
    'Koraci za postavljanje: DEPLOY.md u korenu projekta.',
    '',
  ].join('\n'),
);

const mb = (statSync(zip).size / 1024 / 1024).toFixed(1);
console.log(`\nGotovo: _deploy/${name}/${name}.zip (${mb} MB)\nUputstvo: DEPLOY.md`);
