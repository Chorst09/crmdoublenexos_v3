'use strict';

/**
 * Alertas B2G — matching (percolação) e entrega no painel.
 *
 * Semântica do matching:
 * - termo: todas as palavras significativas do termo precisam aparecer no
 *   título/objeto/órgão do edital, sem diferenciar acento nem caixa.
 *   Ex.: "firewall próxima geração" exige as três palavras.
 * - uf: quando informada, o edital precisa ter a mesma UF; edital sem UF
 *   não casa com alerta restrito por UF.
 * - minValor: quando > 0, o edital precisa ter valor conhecido >= mínimo;
 *   valor desconhecido ("sigiloso"/ausente) não casa.
 * - modalidade: quando informada, precisa coincidir (sem acento/caixa);
 *   edital sem modalidade não casa.
 * - dataAberturaInicio: quando informada, a abertura do edital precisa ser
 *   conhecida e >= início; sem data de abertura não casa.
 * - alerta inativo nunca casa.
 *
 * Entrega: notificação no painel (Notification IN_APP) com deduplicação
 * persistente em alertas_licitacao_entregas, chave única
 * (alerta_id, edital_key, canal, recipient_id). O mesmo edital nunca gera
 * duas notificações para o mesmo destinatário pelo mesmo alerta.
 */

const normalizeText = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .trim();

const parseValor = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text || /sigiloso|não informado|nao informado/i.test(text)) return null;
  // Aceita "183.896,76" (pt-BR) e "183896.76".
  const normalized = text.includes(',')
    ? text.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')
    : text.replace(/[^\d.-]/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const itemValor = (item) => parseValor(
  item?.valor ?? item?.valorEstimado ?? item?.valor_estimado ?? item?.valorTotalEstimado
);

const itemDataAbertura = (item) => {
  const raw = item?.dataAberturaProposta ?? item?.dataAbertura ?? item?.dataInicioProposta ?? null;
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isFinite(date.getTime()) ? date : null;
};

const itemPrazo = (item) => item?.dataEncerramentoProposta
  ?? item?.dataEncerramento ?? item?.dataSessao ?? item?.dataPrazo ?? null;

const editalKey = (item) => {
  const key = item?.numeroControlePNCP
    ?? item?.numeroControlePncpCompra
    ?? item?.numero_controle_pncp
    ?? item?.id
    ?? null;
  const text = key === null || key === undefined ? '' : String(key).trim();
  return text || null;
};

function alertMatchesItem(alerta, item) {
  if (!alerta || !item || alerta.ativo === false) return false;

  const termo = normalizeText(alerta.termo);
  if (!termo) return false;
  const haystack = normalizeText([
    item.titulo, item.objeto, item.objetoCompra, item.orgao, item.modalidade
  ].filter(Boolean).join(' '));
  const tokens = termo.split(' ').filter((token) => token.length >= 2);
  if (!tokens.length || !tokens.every((token) => haystack.includes(token))) return false;

  if (alerta.uf) {
    if (!item.uf || String(item.uf).toUpperCase() !== String(alerta.uf).toUpperCase()) return false;
  }

  const minValor = parseValor(alerta.minValor ?? alerta.min_valor);
  if (minValor) {
    const valor = itemValor(item);
    if (valor === null || valor < minValor) return false;
  }

  if (alerta.modalidade) {
    if (!item.modalidade) return false;
    const wanted = normalizeText(alerta.modalidade);
    const actual = normalizeText(item.modalidade);
    if (actual !== wanted && !actual.includes(wanted) && !wanted.includes(actual)) return false;
  }

  const inicioRaw = alerta.dataAberturaInicio ?? alerta.data_abertura_inicio;
  if (inicioRaw) {
    const inicio = new Date(inicioRaw);
    const abertura = itemDataAbertura(item);
    if (!Number.isFinite(inicio.getTime()) || !abertura || abertura < inicio) return false;
  }

  return true;
}

const formatValor = (valor) => valor === null
  ? 'valor não informado'
  : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);

const formatData = (raw) => {
  if (!raw) return null;
  const date = new Date(raw);
  if (!Number.isFinite(date.getTime())) return String(raw);
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(date);
};

function buildAlertNotification(alerta, item) {
  const titulo = String(item.titulo || item.objeto || 'Edital').trim().slice(0, 180);
  const partes = [
    `Alerta "${String(alerta.termo || '').trim()}"`,
    item.orgao ? `Órgão: ${String(item.orgao).trim()}` : null,
    [item.cidade || item.municipio, item.uf].filter(Boolean).join('/') || null,
    formatValor(itemValor(item)),
    formatData(itemPrazo(item)) ? `Prazo: ${formatData(itemPrazo(item))}` : null,
    item.link ? String(item.link) : null
  ].filter(Boolean);
  return {
    title: `Novo edital: ${titulo}`.slice(0, 200),
    message: partes.join(' · ').slice(0, 1000)
  };
}

/**
 * Avalia alertas contra itens deduplicados e entrega notificações novas.
 * store: { tryCreateDelivery(record) -> Promise<boolean criada>,
 *          createNotification(record) -> Promise<void>,
 *          removeDelivery(record) -> Promise<void> }
 * record: { alertaId, editalKey, canal, recipientId, userId, tenantCompanyId,
 *           titulo, orgao, valor, prazo, link, title, message }
 */
async function evaluateAlerts({ alertas = [], items = [], userId = null, tenantId = null, store }) {
  const summary = { verificados: 0, correspondencias: 0, notificacoesCriadas: 0, duplicadas: 0, erros: 0 };
  if (!store || !userId) return summary;

  const own = (alertas || []).filter((alerta) => alerta && alerta.ativo !== false && (
    (alerta.userId && String(alerta.userId) === String(userId))
    || (tenantId && alerta.tenantCompanyId && String(alerta.tenantCompanyId) === String(tenantId))
  ));
  summary.verificados = own.length;

  for (const alerta of own) {
    const recipientId = alerta.userId ? String(alerta.userId) : String(userId);
    for (const item of items || []) {
      if (!alertMatchesItem(alerta, item)) continue;
      const key = editalKey(item);
      if (!key) continue;
      summary.correspondencias += 1;
      const { title, message } = buildAlertNotification(alerta, item);
      const record = {
        alertaId: String(alerta.id),
        editalKey: key,
        canal: 'IN_APP',
        recipientId,
        userId: alerta.userId ? String(alerta.userId) : null,
        tenantCompanyId: alerta.tenantCompanyId ? String(alerta.tenantCompanyId) : (tenantId || null),
        titulo: String(item.titulo || item.objeto || '').slice(0, 500) || null,
        orgao: item.orgao ? String(item.orgao).slice(0, 500) : null,
        valor: itemValor(item),
        prazo: itemPrazo(item) ? String(itemPrazo(item)) : null,
        link: item.link ? String(item.link).slice(0, 1000) : null,
        title,
        message
      };
      try {
        const created = await store.tryCreateDelivery(record);
        if (!created) {
          summary.duplicadas += 1;
          continue;
        }
        try {
          await store.createNotification(record);
          summary.notificacoesCriadas += 1;
        } catch (err) {
          // Sem notificação não há entrega: libera a chave para nova tentativa.
          await store.removeDelivery(record).catch(() => {});
          throw err;
        }
      } catch {
        summary.erros += 1;
      }
    }
  }
  return summary;
}

/**
 * Store real sobre o Prisma existente. A tabela de entregas é criada pela
 * auto-migration de lib/prisma.cjs e pela migration versionada; aqui só
 * inserimos com ON CONFLICT DO NOTHING para a deduplicação ser atômica.
 */
function createPrismaAlertStore(prisma, randomUUID) {
  const uuid = randomUUID || (() => require('node:crypto').randomUUID());
  return {
    async tryCreateDelivery(record) {
      const rows = await prisma.$queryRawUnsafe(
        `INSERT INTO alertas_licitacao_entregas
           (id, alerta_id, edital_key, canal, recipient_id, "userId", "tenantCompanyId",
            titulo, orgao, valor, prazo, link)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (alerta_id, edital_key, canal, recipient_id) DO NOTHING
         RETURNING id`,
        uuid(), record.alertaId, record.editalKey, record.canal, record.recipientId,
        record.userId, record.tenantCompanyId, record.titulo, record.orgao,
        record.valor, record.prazo, record.link
      );
      return Array.isArray(rows) && rows.length > 0;
    },
    async createNotification(record) {
      await prisma.notification.create({
        data: {
          type: 'ALERT',
          title: record.title,
          message: record.message,
          channel: 'IN_APP',
          recipientId: record.recipientId,
          status: 'SENT',
          sentAt: new Date()
        }
      });
    },
    async removeDelivery(record) {
      await prisma.$executeRawUnsafe(
        `DELETE FROM alertas_licitacao_entregas
          WHERE alerta_id = $1 AND edital_key = $2 AND canal = $3 AND recipient_id = $4`,
        record.alertaId, record.editalKey, record.canal, record.recipientId
      );
    }
  };
}

/**
 * Gatilho usado ao final da busca autenticada: lê os alertas ativos do
 * usuário/tenant e avalia os resultados. Nunca lança: falha vira resumo
 * com erro para a busca responder normalmente.
 */
async function verifyAlertsAfterSearch({ prisma, userId, tenantId = null, items = [] }) {
  if (!prisma || !userId || !items.length) {
    return { verificados: 0, correspondencias: 0, notificacoesCriadas: 0, duplicadas: 0, erros: 0 };
  }
  let effectiveTenantId = tenantId;
  if (!effectiveTenantId && prisma.user?.findUnique) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: String(userId) },
        select: { tenantCompanyId: true }
      });
      effectiveTenantId = user?.tenantCompanyId || null;
    } catch {
      effectiveTenantId = null;
    }
  }
  const alertas = await prisma.$queryRawUnsafe(
    `SELECT * FROM alertas_licitacao
      WHERE ativo = true
        AND ("userId" = $2
             OR ("tenantCompanyId" IS NOT NULL AND "tenantCompanyId" = $1))`,
    effectiveTenantId, String(userId)
  );
  // Normaliza nomes vindos do SQL cru para o formato do matching.
  const normalized = (alertas || []).map((alerta) => ({
    ...alerta,
    minValor: alerta.minValor ?? alerta.min_valor,
    dataAberturaInicio: alerta.dataAberturaInicio ?? alerta.data_abertura_inicio
  }));
  return evaluateAlerts({
    alertas: normalized,
    items,
    userId: String(userId),
    tenantId: effectiveTenantId,
    store: createPrismaAlertStore(prisma)
  });
}

module.exports = {
  normalizeText,
  parseValor,
  editalKey,
  alertMatchesItem,
  buildAlertNotification,
  evaluateAlerts,
  createPrismaAlertStore,
  verifyAlertsAfterSearch
};
