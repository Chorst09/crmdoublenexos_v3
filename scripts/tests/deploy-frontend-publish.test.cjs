'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const script = path.resolve(__dirname, '../publish-frontend.sh');

test('publish-frontend publica dist em frontend/releases e aponta current', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-frontend-'));
  const dist = path.join(tmp, 'dist');
  const frontend = path.join(tmp, 'frontend');
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(frontend, 'releases', 'release-old'), { recursive: true });
  fs.writeFileSync(path.join(dist, 'index.html'), '<html>novo</html>');
  fs.writeFileSync(path.join(dist, 'assets', 'index-NOVO.js'), 'x');
  fs.writeFileSync(path.join(frontend, 'releases', 'release-old', 'index.html'), 'velho');
  fs.symlinkSync('releases/release-old', path.join(frontend, 'current'));

  execFileSync('bash', [script], {
    env: { ...process.env, DIST_DIR: dist, FRONTEND_DIR: frontend, RELEASE_NAME: 'release-teste' },
    stdio: 'pipe',
  });

  assert.equal(fs.readlinkSync(path.join(frontend, 'current')), 'releases/release-teste');
  assert.equal(fs.readFileSync(path.join(frontend, 'current', 'index.html'), 'utf8'), '<html>novo</html>');
  assert.ok(fs.existsSync(path.join(frontend, 'current', 'assets', 'index-NOVO.js')));
});

test('publish-frontend falha sem index.html no build', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-frontend-'));
  const dist = path.join(tmp, 'dist');
  fs.mkdirSync(dist, { recursive: true });
  assert.throws(() => execFileSync('bash', [script], {
    env: { ...process.env, DIST_DIR: dist, FRONTEND_DIR: path.join(tmp, 'frontend'), RELEASE_NAME: 'release-x' },
    stdio: 'pipe',
  }));
});
