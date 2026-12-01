'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SCHEMA_STATEMENTS,
  MERCHANT_BOTS_SCOPE_INDEX_SQL,
  ensureTelegramMerchantBotSchema
} = require('../server/db/migrations/telegram-merchant-bots');

test('tenant Telegram Bot migration creates tenant-scoped Bot configuration and update deduplication tables', async () => {
  const statements = [];
  await ensureTelegramMerchantBotSchema({ runAsync: async sql => { statements.push(sql); } });
  assert.deepEqual(statements.slice(0, SCHEMA_STATEMENTS.length), SCHEMA_STATEMENTS);
  assert.equal(statements.length, SCHEMA_STATEMENTS.length + 1);
  assert.equal(statements.at(-1), MERCHANT_BOTS_SCOPE_INDEX_SQL);
  assert.match(statements[0], /CREATE TABLE IF NOT EXISTS telegram_merchant_bots/);
  assert.match(statements[0], /UNIQUE KEY uq_telegram_merchant_bots_merchant \(merchant_id\)/);
  assert.match(statements[0], /client_bot_token_encrypted TEXT/);
  assert.match(statements[0], /admin_bot_token_encrypted TEXT/);
  assert.match(statements[0], /webhook_path_hash CHAR\(64\)/);
  assert.match(statements[0], /webhook_path_token_encrypted TEXT NOT NULL/);
  assert.match(statements[0], /webhook_secret_encrypted TEXT NOT NULL/);
  assert.match(statements[0], /FOREIGN KEY \(merchant_id\) REFERENCES merchants\(id\) ON DELETE CASCADE/);
  assert.match(statements[1], /PRIMARY KEY \(token_fingerprint\)/);
  assert.match(statements[1], /UNIQUE KEY uq_telegram_bot_token_registry_profile/);
  assert.match(statements[2], /PRIMARY KEY \(bot_config_id, update_id\)/);
  assert.match(statements[2], /FOREIGN KEY \(bot_config_id\) REFERENCES telegram_merchant_bots\(id\)/);
});

test('tenant Telegram Bot migration ignores only an already-existing composite scope index', async () => {
  const statements = [];
  await ensureTelegramMerchantBotSchema({ runAsync: async sql => {
    statements.push(sql);
    if (sql === MERCHANT_BOTS_SCOPE_INDEX_SQL) throw new Error("Duplicate key name 'uq_telegram_merchant_bots_merchant_id'");
  } });
  assert.equal(statements.length, SCHEMA_STATEMENTS.length + 1);
});

test('tenant Telegram Bot migration propagates unrelated composite scope index errors', async () => {
  await assert.rejects(() => ensureTelegramMerchantBotSchema({ runAsync: async sql => {
    if (sql === MERCHANT_BOTS_SCOPE_INDEX_SQL) throw new Error('access denied');
  } }), /access denied/);
});

test('tenant Telegram Bot migration requires the database executor', async () => {
  await assert.rejects(() => ensureTelegramMerchantBotSchema({}), /runAsync is required/);
});
