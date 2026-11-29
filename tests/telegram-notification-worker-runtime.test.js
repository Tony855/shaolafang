'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createTelegramNotificationWorker, isTelegramNotificationWorkerEnabled } = require('../server/services/telegram-notification-worker-runtime');

const workerId = '123e4567-e89b-42d3-a456-426614174000';

test('Telegram worker runs one batch at a time and stops cleanly during an active batch', async () => {
  let started;
  let finishBatch;
  const batchStarted = new Promise(resolve => { started = resolve; });
  const batchGate = new Promise(resolve => { finishBatch = resolve; });
  let calls = 0;
  const worker = createTelegramNotificationWorker({
    workerId,
    intervalMs: 250,
    resolveRecipient: async () => null,
    cleanupHistory: async () => {},
    processBatch: async options => {
      calls++;
      assert.equal(options.limit, 1);
      assert.equal(options.workerId, workerId);
      started();
      await batchGate;
    },
    logger: { error() {} }
  });
  worker.start();
  await batchStarted;
  const stopping = worker.stop();
  finishBatch();
  await stopping;
  assert.equal(worker.running, false);
  assert.equal(calls, 1);
});

test('Telegram worker immediately drains the next item after making progress', { timeout: 3000 }, async () => {
  let calls = 0;
  let releaseSecond;
  let signalSecond;
  const secondStarted = new Promise(resolve => { signalSecond = resolve; });
  const worker = createTelegramNotificationWorker({
    workerId,
    intervalMs: 5000,
    resolveRecipient: async () => null,
    cleanupHistory: async () => {},
    processBatch: async () => {
      calls++;
      if (calls === 1) return [{ id: 1, state: 'delivered' }];
      signalSecond();
      return new Promise(resolve => { releaseSecond = resolve; });
    },
    logger: { error() {} }
  });
  worker.start();
  await secondStarted;
  assert.equal(calls, 2, 'a successful delivery must not wait for the idle polling interval');
  const stopping = worker.stop();
  releaseSecond([]);
  await stopping;
  assert.equal(worker.running, false);
});

test('Telegram worker can stop during its idle poll delay without hanging', async () => {
  let called;
  const firstBatch = new Promise(resolve => { called = resolve; });
  const worker = createTelegramNotificationWorker({
    workerId,
    intervalMs: 1000,
    resolveRecipient: async () => null,
    cleanupHistory: async () => {},
    processBatch: async () => { called(); },
    logger: { error() {} }
  });
  worker.start();
  await firstBatch;
  await worker.stop();
  assert.equal(worker.running, false);
});

test('Telegram worker rejects unsafe polling intervals and worker IDs', () => {
  assert.throws(() => createTelegramNotificationWorker({ workerId: 'not-a-uuid' }), /Worker ID/);
  assert.throws(() => createTelegramNotificationWorker({ workerId, intervalMs: 10 }), /polling interval/);
});

test('Telegram delivery worker is opt-in and can be explicitly enabled or paused', () => {
  assert.equal(isTelegramNotificationWorkerEnabled(undefined), false);
  assert.equal(isTelegramNotificationWorkerEnabled(''), false);
  assert.equal(isTelegramNotificationWorkerEnabled('false'), false);
  assert.equal(isTelegramNotificationWorkerEnabled('FALSE'), false);
  assert.equal(isTelegramNotificationWorkerEnabled('0'), false);
  assert.equal(isTelegramNotificationWorkerEnabled('off'), false);
  assert.equal(isTelegramNotificationWorkerEnabled('TRUE'), true);
  assert.equal(isTelegramNotificationWorkerEnabled(' true '), true);
  assert.equal(isTelegramNotificationWorkerEnabled('yes'), true);
  assert.equal(isTelegramNotificationWorkerEnabled('1'), true);
  assert.equal(isTelegramNotificationWorkerEnabled('unexpected'), false);
});
