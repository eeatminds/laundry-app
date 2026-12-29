// Builds the web versions of both apps and puts them where the server serves them.
import { execFile } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { promisify } from 'node:util';

const run = promisify(execFile);
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
await Promise.all(['customer', 'driver'].map(async (app) => {
  const cwd = new URL(`../apps/${app}/`, import.meta.url);
  console.log(`Building ${app}…`);
  await run(npx, ['expo', 'export', '--platform', 'web'], { cwd, env: { ...process.env, CI: '1' }, maxBuffer: 1e8, shell: process.platform === 'win32' });
  const target = new URL(`../server/web/${app}/`, import.meta.url);
  rmSync(target, { recursive: true, force: true });
  cpSync(new URL('dist/', cwd), target, { recursive: true });
  console.log(`${app} is ready.`);
}));
