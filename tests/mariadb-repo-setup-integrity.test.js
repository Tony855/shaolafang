'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const systemDeps = fs.readFileSync(
  path.join(__dirname, '..', 'scripts', 'lib', 'system-deps.sh'),
  'utf8'
);

test('MariaDB repository setup uses the published checksum before executing the script', () => {
  const version = systemDeps.match(/mariadb_repo_setup release (\\d{4}-\\d{2}-\\d{2}); checksum published by MariaDB\\./);
  const checksum = systemDeps.match(/checksum="([a-f0-9]{64})"/);
  const verifyIndex = systemDeps.indexOf('sha256sum -c -');
  const executeIndex = systemDeps.indexOf('bash "$setup_file"');

  assert.equal(version?.[1], '2026-12-01');
  assert.equal(
    checksum?.[1],
    '8481e29c97100ed53465c0444e35eba044085dd7cea9c20f2484d12e73528d16'
  );
  assert.ok(verifyIndex >= 0, 'the downloaded script must be checked with sha256sum');
  assert.ok(executeIndex > verifyIndex, 'the script must not execute before checksum verification');
});
