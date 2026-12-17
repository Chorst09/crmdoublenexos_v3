'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflow = fs.readFileSync(
  path.resolve(__dirname, '../../.github/workflows/deploy.yml'),
  'utf8',
);

test('deploy serializa runs para não atropelar build/publicação', () => {
  assert.match(workflow, /concurrency:\s*\n\s+group: deploy-producao\s*\n\s+cancel-in-progress: false/);
});

test('deploy publica o build no diretório servido (frontend/current)', () => {
  assert.match(workflow, /frontend\/releases\/release-/);
  assert.match(workflow, /cp -a apps\/web\/dist\/\. "\$RELEASE_DIR\/"/);
  assert.match(workflow, /ln -sfn "releases\/\$RELEASE_NAME" frontend\/current/);
});

test('publicação acontece depois do build e antes do reload da API', () => {
  const build = workflow.indexOf('npm run build');
  const publish = workflow.indexOf('frontend/current');
  const reload = workflow.indexOf('pm2 reload nexoscrm-api');
  assert.ok(build !== -1 && publish > build && reload > publish);
});

test('deploy falha se o build não gerar index.html', () => {
  assert.match(workflow, /test -f apps\/web\/dist\/index\.html/);
});
