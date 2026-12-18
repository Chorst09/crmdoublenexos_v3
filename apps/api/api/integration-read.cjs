// Endpoints de leitura da API pública de integração (/api/integration/v1).
// Permitem que sistemas externos (ERP, BI, portais, automações) consultem
// empresas, contatos, oportunidades, propostas, contratos e produtos do CRM.
//
// Segurança:
//  - exigem token OAuth2 (client_credentials) com escopo `crm:read`;
//  - respeitam o rate limit do parceiro (aplicado pelo v1Router);
//  - ficam restritos à empresa (tenant) do parceiro quando ele tem
//    `metadata.tenantCompanyId` (gravado na criação pelo administrador).

const { prisma } = require('../lib/prisma.cjs');

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;

const OPPORTUNITY_STAGES = new Set(['LEAD', 'QUALIFICATION', 'DIAGNOSIS', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST']);
const PROPOSAL_STATUSES = new Set(['DRAFT', 'SENT', 'VIEWED', 'ACCEPTED', 'REJECTED', 'EXPIRED']);
const CONTRACT_STATUSES = new Set([
  'DRAFT',
  'AWAITING_SIGNATURE',
  'ACTIVE',
  'RENEWAL_PENDING',
  'EXPIRED',
  'CANCELLED',
  'RENEWED'
]);
const COMPANY_STATUSES = new Set(['LEAD', 'PROSPECT', 'ACTIVE', 'INACTIVE', 'CHURNED']);
const CLIENT_TYPES = new Set(['B2B', 'B2G']);

const getPartnerTenantId = (integration) => {
  const meta = integration?.metadata;
  if (!meta || typeof meta !== 'object') return null;
  const value = String(meta.tenantCompanyId || '').trim();
  return value || null;
};

const parsePagination = (query = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const rawSize = parseInt(query.pageSize ?? query.limit, 10) || DEFAULT_PAGE_SIZE;
  const pageSize = Math.min(Math.max(1, rawSize), MAX_PAGE_SIZE);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
};

const parseDateParam = (value) => {
  if (!value) return null;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};

const parseEnumParam = (value, allowed) => {
  if (value === undefined || value === null || value === '') return null;
  const normalized = String(value).trim().toUpperCase();
  return allowed.has(normalized) ? normalized : undefined;
};

const buildPageMeta = ({ page, pageSize }, total) => ({
  page,
  pageSize,
  total,
  totalPages: Math.max(1, Math.ceil(total / pageSize)),
  hasMore: page * pageSize < total
});

const companySelect = {
  id: true,
  name: true,
  document: true,
  segment: true,
  subsegment: true,
  clientType: true,
  size: true,
  website: true,
  address: true,
  city: true,
  state: true,
  country: true,
  status: true,
  leadScore: true,
  leadOrigin: true,
  accountManagerId: true,
  accountManagerName: true,
  createdAt: true,
  updatedAt: true
};

const contactSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  position: true,
  isPrimary: true,
  companyId: true,
  createdAt: true
};

const opportunitySelect = {
  id: true,
  number: true,
  title: true,
  description: true,
  stage: true,
  b2gStage: true,
  probability: true,
  value: true,
  monthlyValue: true,
  monthlyRecurringValue: true,
  totalContractValue: true,
  setupValue: true,
  installationFee: true,
  contractMonths: true,
  revenueType: true,
  source: true,
  expectedCloseDate: true,
  actualCloseDate: true,
  lossReason: true,
  contactName: true,
  contactEmail: true,
  contactPhone: true,
  companyId: true,
  company: { select: { id: true, name: true, document: true } },
  owner: { select: { id: true, name: true, email: true } },
  createdAt: true,
  updatedAt: true
};

const proposalSelect = {
  id: true,
  number: true,
  type: true,
  title: true,
  description: true,
  totalValue: true,
  discount: true,
  tax: true,
  status: true,
  validUntil: true,
  version: true,
  opportunityId: true,
  opportunity: {
    select: { id: true, number: true, title: true, companyId: true, company: { select: { id: true, name: true } } }
  },
  createdAt: true,
  updatedAt: true
};

const proposalItemSelect = {
  id: true,
  quantity: true,
  unitPrice: true,
  discount: true,
  totalPrice: true,
  productId: true,
  product: { select: { id: true, name: true, category: true } }
};

const contractSelect = {
  id: true,
  number: true,
  title: true,
  description: true,
  value: true,
  startDate: true,
  endDate: true,
  status: true,
  slaResponseTime: true,
  slaResolutionTime: true,
  slaAvailability: true,
  slaDescription: true,
  opportunityId: true,
  companyId: true,
  company: { select: { id: true, name: true, document: true } },
  createdAt: true,
  updatedAt: true
};

const productSelect = {
  id: true,
  name: true,
  description: true,
  category: true,
  price: true,
  active: true,
  createdAt: true
};

/**
 * Registra as rotas de leitura no roteador v1 já autenticado.
 * @param {import('express').Router} v1Router
 * @param {{ requireIntegrationScopes: Function, sendError: Function }} deps
 */
const registerIntegrationReadRoutes = (v1Router, { requireIntegrationScopes, sendError }) => {
  const requireRead = requireIntegrationScopes('crm:read');

  const badParam = (req, res, param) =>
    sendError(res, 400, 'INVALID_PARAMETER', `Parâmetro inválido: ${param}.`, req.correlationId, { param });

  const handle = (fn) => async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (error) {
      console.error('Erro na API de integração (leitura):', error);
      if (!res.headersSent) {
        sendError(res, 500, 'READ_FAILED', 'Falha ao consultar dados.', req.correlationId);
      } else {
        next(error);
      }
    }
  };

  // Filtros de tenant por entidade
  const companyTenantWhere = (req) => {
    const tenantId = getPartnerTenantId(req.integration);
    return tenantId ? { tenantCompanyId: tenantId } : {};
  };
  const opportunityTenantWhere = companyTenantWhere;
  const productTenantWhere = companyTenantWhere;
  const proposalTenantWhere = (req) => {
    const tenantId = getPartnerTenantId(req.integration);
    return tenantId ? { opportunity: { tenantCompanyId: tenantId } } : {};
  };
  const contractTenantWhere = (req) => {
    const tenantId = getPartnerTenantId(req.integration);
    return tenantId ? { company: { tenantCompanyId: tenantId } } : {};
  };

  const updatedSinceWhere = (req, res, field = 'updatedAt') => {
    const since = parseDateParam(req.query.updatedSince);
    if (since === undefined) {
      badParam(req, res, 'updatedSince');
      return false;
    }
    return since ? { [field]: { gte: since } } : {};
  };

  // ---------- Empresas ----------
  v1Router.get(
    '/companies',
    requireRead,
    handle(async (req, res) => {
      const pagination = parsePagination(req.query);
      const since = updatedSinceWhere(req, res);
      if (since === false) return;

      const status = parseEnumParam(req.query.status, COMPANY_STATUSES);
      if (status === undefined) return badParam(req, res, 'status');
      const clientType = parseEnumParam(req.query.clientType, CLIENT_TYPES);
      if (clientType === undefined) return badParam(req, res, 'clientType');

      const search = String(req.query.search || '').trim();
      const document = String(req.query.document || '').replace(/\D/g, '');

      const where = {
        ...companyTenantWhere(req),
        ...since,
        ...(status ? { status } : {}),
        ...(clientType ? { clientType } : {}),
        ...(document ? { document } : {}),
        ...(search ? { name: { contains: search, mode: 'insensitive' } } : {})
      };

      const [total, items] = await Promise.all([
        prisma.company.count({ where }),
        prisma.company.findMany({
          where,
          select: companySelect,
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
          skip: pagination.skip,
          take: pagination.take
        })
      ]);

      res.json({ data: items, pagination: buildPageMeta(pagination, total) });
    })
  );

  v1Router.get(
    '/companies/:id',
    requireRead,
    handle(async (req, res) => {
      const company = await prisma.company.findFirst({
        where: { id: req.params.id, ...companyTenantWhere(req) },
        select: { ...companySelect, contacts: { select: contactSelect, orderBy: { isPrimary: 'desc' } } }
      });
      if (!company) {
        return sendError(res, 404, 'COMPANY_NOT_FOUND', 'Empresa não encontrada.', req.correlationId);
      }
      res.json({ data: company });
    })
  );

  v1Router.get(
    '/companies/:id/contacts',
    requireRead,
    handle(async (req, res) => {
      const company = await prisma.company.findFirst({
        where: { id: req.params.id, ...companyTenantWhere(req) },
        select: { id: true }
      });
      if (!company) {
        return sendError(res, 404, 'COMPANY_NOT_FOUND', 'Empresa não encontrada.', req.correlationId);
      }
      const contacts = await prisma.contact.findMany({
        where: { companyId: company.id },
        select: contactSelect,
        orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }]
      });
      res.json({ data: contacts });
    })
  );

  // ---------- Oportunidades ----------
  v1Router.get(
    '/opportunities',
    requireRead,
    handle(async (req, res) => {
      const pagination = parsePagination(req.query);
      const since = updatedSinceWhere(req, res);
      if (since === false) return;

      const stage = parseEnumParam(req.query.stage, OPPORTUNITY_STAGES);
      if (stage === undefined) return badParam(req, res, 'stage');

      const companyId = String(req.query.companyId || '').trim();
      const search = String(req.query.search || '').trim();

      const where = {
        ...opportunityTenantWhere(req),
        ...since,
        ...(stage ? { stage } : {}),
        ...(companyId ? { companyId } : {}),
        ...(search ? { title: { contains: search, mode: 'insensitive' } } : {})
      };

      const [total, items] = await Promise.all([
        prisma.opportunity.count({ where }),
        prisma.opportunity.findMany({
          where,
          select: opportunitySelect,
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
          skip: pagination.skip,
          take: pagination.take
        })
      ]);

      res.json({ data: items, pagination: buildPageMeta(pagination, total) });
    })
  );

  v1Router.get(
    '/opportunities/:id',
    requireRead,
    handle(async (req, res) => {
      const opportunity = await prisma.opportunity.findFirst({
        where: { OR: [{ id: req.params.id }, { number: req.params.id }], ...opportunityTenantWhere(req) },
        select: {
          ...opportunitySelect,
          products: {
            select: {
              id: true,
              quantity: true,
              unitPrice: true,
              discount: true,
              product: { select: { id: true, name: true, category: true } }
            }
          },
          proposals: {
            select: { id: true, number: true, title: true, status: true, totalValue: true, updatedAt: true },
            orderBy: { updatedAt: 'desc' }
          }
        }
      });
      if (!opportunity) {
        return sendError(res, 404, 'OPPORTUNITY_NOT_FOUND', 'Oportunidade não encontrada.', req.correlationId);
      }
      res.json({ data: opportunity });
    })
  );

  // ---------- Propostas ----------
  v1Router.get(
    '/proposals',
    requireRead,
    handle(async (req, res) => {
      const pagination = parsePagination(req.query);
      const since = updatedSinceWhere(req, res);
      if (since === false) return;

      const status = parseEnumParam(req.query.status, PROPOSAL_STATUSES);
      if (status === undefined) return badParam(req, res, 'status');
      const opportunityId = String(req.query.opportunityId || '').trim();

      const where = {
        ...proposalTenantWhere(req),
        ...since,
        ...(status ? { status } : {}),
        ...(opportunityId ? { opportunityId } : {})
      };

      const [total, items] = await Promise.all([
        prisma.proposal.count({ where }),
        prisma.proposal.findMany({
          where,
          select: proposalSelect,
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
          skip: pagination.skip,
          take: pagination.take
        })
      ]);

      res.json({ data: items, pagination: buildPageMeta(pagination, total) });
    })
  );

  v1Router.get(
    '/proposals/:id',
    requireRead,
    handle(async (req, res) => {
      const proposal = await prisma.proposal.findFirst({
        where: { OR: [{ id: req.params.id }, { number: req.params.id }], ...proposalTenantWhere(req) },
        select: { ...proposalSelect, items: { select: proposalItemSelect } }
      });
      if (!proposal) {
        return sendError(res, 404, 'PROPOSAL_NOT_FOUND', 'Proposta não encontrada.', req.correlationId);
      }
      res.json({ data: proposal });
    })
  );

  // ---------- Contratos ----------
  v1Router.get(
    '/contracts',
    requireRead,
    handle(async (req, res) => {
      const pagination = parsePagination(req.query);
      const since = updatedSinceWhere(req, res);
      if (since === false) return;

      const status = parseEnumParam(req.query.status, CONTRACT_STATUSES);
      if (status === undefined) return badParam(req, res, 'status');
      const companyId = String(req.query.companyId || '').trim();

      const endingBefore = parseDateParam(req.query.endingBefore);
      if (endingBefore === undefined) return badParam(req, res, 'endingBefore');

      const where = {
        ...contractTenantWhere(req),
        ...since,
        ...(status ? { status } : {}),
        ...(companyId ? { companyId } : {}),
        ...(endingBefore ? { endDate: { lte: endingBefore } } : {})
      };

      const [total, items] = await Promise.all([
        prisma.contract.count({ where }),
        prisma.contract.findMany({
          where,
          select: contractSelect,
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
          skip: pagination.skip,
          take: pagination.take
        })
      ]);

      res.json({ data: items, pagination: buildPageMeta(pagination, total) });
    })
  );

  v1Router.get(
    '/contracts/:id',
    requireRead,
    handle(async (req, res) => {
      const contract = await prisma.contract.findFirst({
        where: { OR: [{ id: req.params.id }, { number: req.params.id }], ...contractTenantWhere(req) },
        select: contractSelect
      });
      if (!contract) {
        return sendError(res, 404, 'CONTRACT_NOT_FOUND', 'Contrato não encontrado.', req.correlationId);
      }
      res.json({ data: contract });
    })
  );

  // ---------- Produtos ----------
  v1Router.get(
    '/products',
    requireRead,
    handle(async (req, res) => {
      const pagination = parsePagination(req.query);
      const category = String(req.query.category || '').trim();
      const search = String(req.query.search || '').trim();
      const activeParam = String(req.query.active ?? '').trim().toLowerCase();

      const where = {
        ...productTenantWhere(req),
        ...(category ? { category } : {}),
        ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
        ...(activeParam === 'true' ? { active: true } : activeParam === 'false' ? { active: false } : {})
      };

      const [total, items] = await Promise.all([
        prisma.product.count({ where }),
        prisma.product.findMany({
          where,
          select: productSelect,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          skip: pagination.skip,
          take: pagination.take
        })
      ]);

      res.json({ data: items, pagination: buildPageMeta(pagination, total) });
    })
  );
};

module.exports = {
  registerIntegrationReadRoutes,
  getPartnerTenantId,
  parsePagination,
  parseDateParam,
  parseEnumParam,
  buildPageMeta
};
