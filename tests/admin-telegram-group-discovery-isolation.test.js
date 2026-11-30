'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const registerAdminSettings = require('../routes/admin-settings');

const pass = (req, res, next) => next && next();

function response() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
}

test('group discovery fails closed when tenant Admin Bot is not configured and never falls back to platform Bot', async () => {
  const routes = new Map();
  let globalSettingsReads = 0;
  const app = {
    get(path, ...handlers) { routes.set('GET ' + path, handlers); },
    post() {}, put() {}, delete() {}
  };

  registerAdminSettings(app, {
    getAsync: async (sql) => {
      if (sql.includes('FROM stores s JOIN merchants')) return { id: 9 };
      if (sql.includes('FROM telegram_merchant_bots')) return null;
      return null;
    },
    allAsync: async () => {
      globalSettingsReads += 1;
      return [
        { key: 'telegram_admin_bot_enabled', value: '1' },
        { key: 'telegram_admin_bot_token', value: '123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi' }
      ];
    },
    runAsync: async () => ({ affectedRows: 1 }),
    withTransaction: async fn => fn(),
    requireAdminKey: pass,
    requirePermission: () => pass,
    getClientIp: () => '127.0.0.1'
  });

  const handler = routes.get('GET /api/admin/telegram/group-chats').at(-1);
  const res = response();
  await handler({ merchantId: 7, storeId: 9 }, res);

  assert.equal(res.statusCode, 409);
  assert.match(res.body.error, /本商户 Admin Bot/);
  assert.equal(globalSettingsReads, 0, 'platform-wide settings must not be consulted for tenant group discovery');
  assert.equal(res.headers['Cache-Control'], undefined);
});

test('group discovery rejects a disabled tenant Admin Bot without consulting global Bot credentials', async () => {
  const routes = new Map();
  let globalSettingsReads = 0;
  const app = {
    get(path, ...handlers) { routes.set('GET ' + path, handlers); },
    post() {}, put() {}, delete() {}
  };

  registerAdminSettings(app, {
    getAsync: async (sql) => {
      if (sql.includes('FROM stores s JOIN merchants')) return { id: 9 };
      if (sql.includes('FROM telegram_merchant_bots')) return { admin_bot_enabled: 0, admin_bot_token_encrypted: 'encrypted' };
      return null;
    },
    allAsync: async () => { globalSettingsReads += 1; return []; },
    runAsync: async () => ({ affectedRows: 1 }),
    withTransaction: async fn => fn(),
    requireAdminKey: pass,
    requirePermission: () => pass,
    getClientIp: () => '127.0.0.1'
  });

  const res = response();
  await routes.get('GET /api/admin/telegram/group-chats').at(-1)({ merchantId: 7, storeId: 9 }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(globalSettingsReads, 0);
});
