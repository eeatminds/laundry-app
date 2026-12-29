// Reads .env once and turns it into one config object.

import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SERVER_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_ROOT = resolve(SERVER_ROOT, '..');

export function loadConfig(env = process.env) {
  if (env === process.env) {
    const file = join(REPO_ROOT, '.env');
    if (existsSync(file)) process.loadEnvFile(file);
  }
  const demo = env.DEMO_MODE === 'true';
  return {
    port: Number(env.PORT || 4000),
    demo,
    demoPoint: demo ? { lat: 12.9719, lng: 77.6412 } : null, // the middle of the sample shops
    dataDir: resolve(REPO_ROOT, env.DATA_DIR || 'server/data'),
    timezone: env.TIMEZONE || 'Asia/Kolkata',
    publicUrl: (env.PUBLIC_URL || '').replace(/\/+$/, ''),
    // The sample password is public, so it works only in demo mode.
    adminPassword: !demo && env.ADMIN_PASSWORD === 'change-me' ? '' : env.ADMIN_PASSWORD || '',
    trustProxy: Number(env.TRUST_PROXY || 0),
    msg91: { authKey: env.MSG91_AUTH_KEY || '', templateId: env.MSG91_TEMPLATE_ID || '' },
    razorpay: {
      keyId: env.RAZORPAY_KEY_ID || '',
      keySecret: env.RAZORPAY_KEY_SECRET || '',
      webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '',
    },
  };
}
