import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { seedDemo } from './seed.js';

const config = loadConfig();
const db = openDb(join(config.dataDir, config.demo ? 'demo.db' : 'laundry.db'));
const { app, ctx } = createApp({ db, config });
if (config.demo) seedDemo(ctx, { history: true });

const server = createServer(app);
const closeSockets = ctx.notify.attach(server, ctx.auth.identify);
const timer = setInterval(() => {
  try { ctx.dispatch.tick(); } catch (e) { console.error('Dispatch failed:', e); }
}, 3000);

/** This computer's address on the home network, for a phone on the same Wi-Fi. */
const wifi = () => Object.entries(networkInterfaces())
  .filter(([name]) => !/vethernet|virtualbox|vmware|wsl|docker|^br-|^veth|tailscale|zerotier/i.test(name))
  .flatMap(([, list]) => list).filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => `${a.address}:${config.port}`);

server.listen(config.port, () => {
  const at = config.publicUrl || `http://localhost:${config.port}`;
  console.log(`Customers and shops  ${at}/\nDrivers              ${at}/driver\nOffice               ${at}/admin/`);
  if (config.demo && !config.publicUrl && wifi().length) console.log(`Phone                ${wifi().join('  or  ')}   (type this in the test app, on the same Wi-Fi)`);
  if (config.demo) console.log('\nDEMO MODE: login codes are shown on the screen and payments are pretend. Never use this with real customers.');
  if (!config.adminPassword) console.log('The office page is locked. Set your own ADMIN_PASSWORD in .env.');
});

function stop() {
  clearInterval(timer);
  closeSockets();
  server.close(() => { db.close(); process.exit(0); });
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
