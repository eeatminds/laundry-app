// Puts the parts together into one web app: API, payment page, map page and the built apps.

import express from 'express';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createAuth } from './auth.js';
import { billPage } from './bill-page.js';
import { SERVER_ROOT } from './config.js';
import { createDispatch } from './dispatch.js';
import { createFiles } from './files.js';
import { createMoney } from './money.js';
import { createNotifier } from './notify.js';
import { createOrders } from './orders.js';
import { payPage } from './pay-page.js';
import { adminRoutes } from './routes-admin.js';
import { commonRoutes } from './routes-common.js';
import { customerRoutes } from './routes-customer.js';
import { driverRoutes } from './routes-driver.js';
import { shopRoutes } from './routes-shop.js';
import { HttpError, bad, missing, num, oneOf, str } from './util.js';
import { createViews } from './views.js';

export function createApp({ db, config, logger = console, now = Date.now, fetchImpl = fetch }) {
  // Secret for file links, made once and kept in the database.
  let secret = db.get("SELECT value FROM settings WHERE key = '_secret'")?.value;
  if (!secret) {
    secret = randomBytes(32).toString('hex');
    db.run("INSERT INTO settings (key, value) VALUES ('_secret', ?)", secret);
  }

  const ctx = { db, config, logger, now, tz: config.timezone, fetchImpl };
  ctx.notify = createNotifier(ctx);
  ctx.files = createFiles({ ...ctx, secret });
  ctx.auth = createAuth(ctx);
  ctx.money = createMoney(ctx);
  ctx.wallet = ctx.money.wallet;
  ctx.orders = createOrders(ctx);
  ctx.dispatch = createDispatch(ctx);
  ctx.views = createViews(ctx);

  ctx.saveCoupon = (b, shopId) => {
    const code = str(b.code, 'Code', { min: 3, max: 15 }).toUpperCase();
    if (!/^[A-Z0-9]+$/.test(code)) throw bad('Use only letters and numbers in the code.');
    const kind = oneOf(b.kind, 'Type', ['pct', 'flat', 'delivery']);
    if (db.get('SELECT 1 FROM coupons WHERE code = ?', code)) throw bad('This code is already in use. Choose another one.');
    db.insert('coupons', {
      code, shop_id: shopId, kind, title: str(b.title, 'Title', { min: 3, max: 80 }),
      value: kind === 'delivery' ? 0 : num(b.value, 'Value', { min: kind === 'pct' ? 1 : 100, max: kind === 'pct' ? 100 : 1000000, integer: true }),
      max_discount: num(b.maxDiscount || 0, 'Highest discount', { min: 0, integer: true }), min_order: num(b.minOrder || 0, 'Minimum order', { min: 0, integer: true }),
      first_order: b.firstOrder ? 1 : 0, per_user: num(b.perUser ?? 1, 'Uses per customer', { min: 0, max: 1000, integer: true }),
      usage_limit: num(b.usageLimit || 0, 'Total uses', { min: 0, integer: true }), ends_at: num(b.endsAt || 0, 'End date', { min: 0, integer: true }), created_at: now(),
    });
  };

  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    // Pages may only be framed by our own site (the map is shown inside the apps).
    res.setHeader('Content-Security-Policy', "frame-ancestors 'self'");
    next();
  });

  app.get('/health', (req, res) => res.json({ ok: true }));

  // The signature covers the exact bytes, so this route reads the body itself.
  app.post('/webhooks/razorpay', express.raw({ type: () => true, limit: '1mb' }), (req, res) => {
    ctx.money.webhook(req.body.toString('utf8'), req.headers['x-razorpay-signature']);
    res.json({ ok: true });
  });

  // Login uses a token in a header, never a cookie, so other sites cannot act for a user.
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  app.use('/api/files', express.json({ limit: '12mb' }));
  app.use('/api', express.json({ limit: '200kb' }));
  app.use('/api', (req, res, next) => { req.body ??= {}; next(); });
  app.use('/api', commonRoutes(ctx));
  app.use('/api/admin', adminRoutes(ctx));
  app.use('/api/driver', driverRoutes(ctx));
  app.use('/api/partner', shopRoutes(ctx));
  app.use('/api', (req, res, next) => (/^\/(admin|driver|partner)\b/.test(req.path) ? next(missing('Page')) : next()), customerRoutes(ctx));
  app.use('/api', (req, res, next) => next(missing('Page')));

  app.get('/files/:id', (req, res) => {
    const f = ctx.files.open(req.params.id, String(req.query.e || ''), req.query.s);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.type(f.mime).send(f.body);
  });
  app.use(payPage(ctx));
  app.use(billPage(ctx));

  // --- pages ------------------------------------------------------------------------
  const leaflet = dirname(createRequire(import.meta.url).resolve('leaflet/dist/leaflet.js'));
  app.use('/vendor/leaflet', express.static(leaflet, { maxAge: '7d' }));
  app.use('/admin', express.static(join(SERVER_ROOT, 'public/admin')));
  app.use(express.static(join(SERVER_ROOT, 'public'), { index: false }));
  const single = (mount, dir) => {
    const root = join(SERVER_ROOT, 'web', dir);
    const index = join(root, 'index.html');
    app.use(mount, express.static(root, { index: false, setHeaders: (res, path) => { if (path.includes('/_expo/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); } }));
    app.get([mount === '/' ? '/' : mount, `${mount === '/' ? '' : mount}/*rest`], (req, res, next) => {
      if (/\.[a-z0-9]{2,5}$/i.test(req.path)) return next(missing('File'));
      if (!existsSync(index)) return res.status(503).type('text').send('The apps are not built yet. Run "npm run build" and reload this page.');
      res.sendFile(index);
    });
  };
  single('/driver', 'driver');
  single('/', 'customer');

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err instanceof HttpError ? err.status : err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) logger.error(err);
    const message = err instanceof HttpError ? err.message : status === 413 ? 'The file is too big.' : status === 500 ? 'Something went wrong on our side. Please try again.' : 'The request could not be read.';
    res.status(status).json({ error: message, code: err.code && err instanceof HttpError ? err.code : undefined });
  });

  return { app, ctx };
}
