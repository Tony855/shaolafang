'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const packageJson = require('../package.json');
const packageLock = require('../package-lock.json');

function parseVersion(version) {
  const match = /^(\\d+)\\.(\\d+)\\.(\\d+)$/.exec(String(version || ''));
  assert.ok(match, `expected a stable semantic version, received ${version}`);
  return match.slice(1).map(Number);
}

test('Socket.IO resolves a patched Engine.IO release for the upgrade-error DoS advisory', () => {
  const override = packageJson.overrides?.['engine.io'];
  const lockedEngineIo = packageLock.packages?.['node_modules/engine.io'];
  const socketIo = packageLock.packages?.['node_modules/socket.io'];

  assert.ok(override, 'Engine.IO must have an explicit npm override');
  assert.ok(lockedEngineIo, 'package-lock must contain the resolved Engine.IO package');
  assert.ok(socketIo, 'package-lock must contain Socket.IO');

  const [major, minor, patch] = parseVersion(lockedEngineIo.version);
  assert.ok(
    major > 6 || (major === 6 && minor > 6) || (major === 6 && minor === 6 && patch >= 12),
    `Engine.IO ${lockedEngineIo.version} is below the patched 6.6.12 release`
  );
  assert.equal(lockedEngineIo.version, override, 'package.json override and package-lock must agree');
  assert.equal(
    lockedEngineIo.resolved,
    `https://registry.npmjs.org/engine.io/-/engine.io-${lockedEngineIo.version}.tgz`
  );
  assert.match(lockedEngineIo.integrity || '', /^sha512-[A-Za-z0-9+/]+={0,2}$/);
  assert.equal(socketIo.dependencies?.['engine.io'], '~6.6.0');
});
