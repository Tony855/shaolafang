'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const packageJson = require('../package.json');
const packageLock = require('../package-lock.json');

function parseVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(version || ''));
  assert.ok(match, `expected a stable semantic version, received ${version}`);
  return match.slice(1).map(Number);
}

test('Socket.IO resolves patched Engine.IO and ws releases for upgrade and pong DoS advisories', () => {
  const overrides = packageJson.overrides || {};
  const lockedEngineIo = packageLock.packages?.['node_modules/engine.io'];
  const lockedAdapter = packageLock.packages?.['node_modules/socket.io-adapter'];
  const lockedWs = packageLock.packages?.['node_modules/ws'];
  const socketIo = packageLock.packages?.['node_modules/socket.io'];

  assert.ok(lockedEngineIo, 'package-lock must contain Engine.IO');
  assert.ok(lockedAdapter, 'package-lock must contain the Socket.IO adapter');
  assert.ok(lockedWs, 'package-lock must contain ws');
  assert.ok(socketIo, 'package-lock must contain Socket.IO');

  const [major, minor, patch] = parseVersion(lockedEngineIo.version);
  assert.ok(
    major > 6 || (major === 6 && minor > 6) || (major === 6 && minor === 6 && patch >= 12),
    `Engine.IO ${lockedEngineIo.version} is below the patched 6.6.12 release`
  );
  assert.equal(overrides['engine.io'], lockedEngineIo.version);
  assert.equal(overrides['socket.io-adapter'], lockedAdapter.version);
  assert.equal(overrides.ws, lockedWs.version);

  assert.equal(lockedEngineIo.version, '6.6.13');
  assert.equal(lockedEngineIo.dependencies?.ws, '^8.23.0');
  assert.equal(lockedAdapter.version, '2.5.9');
  assert.equal(lockedAdapter.dependencies?.ws, '^8.23.0');
  assert.equal(lockedWs.version, '8.23.0');
  assert.equal(lockedWs.resolved, 'https://registry.npmjs.org/ws/-/ws-8.23.0.tgz');
  assert.match(lockedWs.integrity || '', /^sha512-[A-Za-z0-9+/]+={0,2}$/);

  assert.equal(socketIo.dependencies?.['engine.io'], '~6.6.0');
  assert.equal(socketIo.dependencies?.['socket.io-adapter'], '~2.5.2');
});
