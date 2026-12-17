'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {
  alertMatchesItem, evaluateAlerts, verifyAlertsAfterSearch
} = require('../../apps/api/lib/b2gAlertas.cjs');

const item = (overrides = {}) => ({
  id: 'edital-1',
  numeroControlePNCP: '12345678000199-1-000001/2026',
  titulo: 'Aquisição de firewall de próxima geração',
  orgao: 'Prefeitura de Curitiba',
  uf: 'PR',
  cidade: 'Curitiba',
  modalidade: 'Pregão Eletrônico',
  valor: 250000,
  dataAbertura: '2027-01-10',
  dataEncerramento: '2027-01-20',
  link: 'https://pncp.gov.br/app/editais/12345678000199/2026/1',
  ...overrides
});

function fakeStore() {
  const deliveries = new Map();
  const notifications = [];
  return {
    deliveries,
    notifications,
    async tryCreateDelivery(record) {
      const key = [record.alertaId, record.editalKey, record.canal, record.recipientId].join('|');
      if (deliveries.has(key)) return false;
      deliveries.set(key, record);
      return true;
    },
    async createNotification(record) { notifications.push(record); },
    async removeDelivery(record) {
      deliveries.delete([record.alertaId, record.editalKey, record.canal, record.recipientId].join('|'));
    }
  };
}

test('matching: termo sem acento/caixa, todas as palavras', () => {
  assert.equal(alertMatchesItem({ termo: 'FIREWALL proxima geracao', ativo: true }, item()), true);
  assert.equal(alertMatchesItem({ termo: 'firewall backup', ativo: true }, item()), false);
  assert.equal(alertMatchesItem({ termo: '', ativo: true }, item()), false);
});

test('matching: UF, valor mínimo, modalidade e data de abertura restritivos', () => {
  const alerta = { termo: 'firewall', uf: 'PR', minValor: 100000, modalidade: 'pregão eletrônico', dataAberturaInicio: '2027-01-01', ativo: true };
  assert.equal(alertMatchesItem(alerta, item()), true);
  assert.equal(alertMatchesItem(alerta, item({ uf: 'SP' })), false);
  assert.equal(alertMatchesItem(alerta, item({ uf: null })), false, 'sem UF não casa com alerta por UF');
  assert.equal(alertMatchesItem(alerta, item({ valor: 50000 })), false);
  assert.equal(alertMatchesItem(alerta, item({ valor: null })), false, 'valor desconhecido não casa com mínimo');
  assert.equal(alertMatchesItem(alerta, item({ valor: '183.896,76' })), true, 'valor pt-BR é interpretado');
  assert.equal(alertMatchesItem(alerta, item({ modalidade: 'Dispensa' })), false);
  assert.equal(alertMatchesItem(alerta, item({ modalidade: null })), false);
  assert.equal(alertMatchesItem(alerta, item({ dataAbertura: '2026-12-01' })), false);
  assert.equal(alertMatchesItem(alerta, item({ dataAbertura: null })), false);
});

test('alerta inativo não dispara e segunda verificação não duplica', async () => {
  const store = fakeStore();
  const alertas = [
    { id: 'a1', termo: 'firewall', uf: 'PR', ativo: true, userId: 'u1', tenantCompanyId: 't1' },
    { id: 'a2', termo: 'firewall', ativo: false, userId: 'u1', tenantCompanyId: 't1' }
  ];
  const first = await evaluateAlerts({ alertas, items: [item()], userId: 'u1', tenantId: 't1', store });
  assert.equal(first.verificados, 1);
  assert.equal(first.notificacoesCriadas, 1);
  assert.equal(store.notifications.length, 1);
  assert.match(store.notifications[0].message, /Prefeitura de Curitiba/);
  assert.match(store.notifications[0].message, /pncp\.gov\.br/);

  const second = await evaluateAlerts({ alertas, items: [item()], userId: 'u1', tenantId: 't1', store });
  assert.equal(second.notificacoesCriadas, 0);
  assert.equal(second.duplicadas, 1);
  assert.equal(store.notifications.length, 1);
});

test('isolamento: alerta de outro usuário/tenant nunca notifica', async () => {
  const store = fakeStore();
  const alertas = [
    { id: 'a-outro', termo: 'firewall', ativo: true, userId: 'u2', tenantCompanyId: 't2' },
    { id: 'a-tenant', termo: 'firewall', ativo: true, userId: 'u3', tenantCompanyId: 't1' }
  ];
  const summary = await evaluateAlerts({ alertas, items: [item()], userId: 'u1', tenantId: 't1', store });
  assert.equal(summary.verificados, 1, 'só o alerta do mesmo tenant entra');
  assert.equal(summary.notificacoesCriadas, 1);
  assert.equal(store.notifications[0].recipientId, 'u3', 'destinatário é o dono do alerta');
});

test('falha ao criar notificação libera a chave e conta erro', async () => {
  const store = fakeStore();
  store.createNotification = async () => { throw new Error('db indisponível'); };
  const alertas = [{ id: 'a1', termo: 'firewall', ativo: true, userId: 'u1' }];
  const summary = await evaluateAlerts({ alertas, items: [item()], userId: 'u1', store });
  assert.equal(summary.notificacoesCriadas, 0);
  assert.equal(summary.erros, 1);
  assert.equal(store.deliveries.size, 0, 'entrega removida para permitir nova tentativa');
});

test('verifyAlertsAfterSearch resolve tenant e usa store Prisma fake', async () => {
  const deliveries = new Set();
  const created = [];
  const prisma = {
    user: { findUnique: async () => ({ tenantCompanyId: 't1' }) },
    $queryRawUnsafe: async (sql, tenantId, userId) => {
      if (sql.includes('FROM alertas_licitacao\n') || sql.includes('FROM alertas_licitacao ')) {
        assert.equal(tenantId, 't1');
        assert.equal(userId, 'u1');
        return [{ id: 'a1', termo: 'firewall', uf: 'PR', min_valor: 0, ativo: true, userId: 'u1', tenantCompanyId: 't1' }];
      }
      // INSERT INTO alertas_licitacao_entregas ... ON CONFLICT DO NOTHING
      const key = [tenantId, userId].join('|');
      if (deliveries.has(key)) return [];
      deliveries.add(key);
      return [{ id: 'entrega-1' }];
    },
    $executeRawUnsafe: async () => 1,
    notification: { create: async ({ data }) => { created.push(data); return data; } }
  };
  const summary = await verifyAlertsAfterSearch({ prisma, userId: 'u1', items: [item()] });
  assert.equal(summary.notificacoesCriadas, 1);
  assert.equal(created[0].type, 'ALERT');
  assert.equal(created[0].channel, 'IN_APP');
  assert.equal(created[0].recipientId, 'u1');
  assert.equal(created[0].status, 'SENT');
});

test('falha na verificação de alertas não quebra a busca', async () => {
  const sourcePath = path.resolve(__dirname, '../../apps/api/api/b2g-search.cjs');
  const routes = new Map();
  const router = { get: (url, ...handlers) => routes.set(url, handlers.at(-1)) };
  const ctx = {
    require: (name) => name === 'express' ? { Router: () => router }
      : name === 'jsonwebtoken' ? {}
      : name === '../lib/b2gLocation.cjs' ? require('../../apps/api/lib/b2gLocation.cjs')
      : name === '../lib/douNotice.cjs' ? require('../../apps/api/lib/douNotice.cjs')
      : name.endsWith('lib/b2gAlertas.cjs') ? require('../../apps/api/lib/b2gAlertas.cjs')
      : name.endsWith('lib/prisma.cjs') ? (() => { throw new Error('banco indisponível'); })()
      : require(name),
    module: { exports: {} },
    process: { env: { JWT_SECRET: 'test-only', B2G_SOURCE_TIMEOUT_MS: '1000' } },
    URL, URLSearchParams, AbortSignal, AbortController,
    global: { fetch: global.fetch }, setTimeout, clearTimeout, console,
    itNoticeFilterPromise: import('../../apps/api/lib/itNoticeFilter.mjs')
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(sourcePath, 'utf8')
    + '\nloadITNoticeFilter=async()=>{itNoticeFilter=await itNoticeFilterPromise;return itNoticeFilter;};'
    + '\nbuscarPNCPAgregado=async()=>({resultados:[{id:"e1",numeroControlePNCP:"1-1-1/2026",titulo:"Firewall corporativo",fonte:"pncp",uf:"PR"}],errors:[]});', ctx);
  let body; let code = 200;
  await routes.get('/search')(
    { query: { fontes: 'pncp' }, user: { userId: 'u1' }, headers: {} },
    { json: (data) => { body = data; return data; }, status: (value) => { code = value; return { json: (data) => { body = data; } }; } }
  );
  assert.equal(code, 200);
  assert.equal(body.data.length, 1);
  assert.equal(body.alertas.erros, 1);
});
