// Configuração da API - Detecta automaticamente o ambiente

// Função utilitária que normaliza caminhos base
const normalizePathBase = (value) => {
  const clean = String(value || '')
    .trim()
    .replace(/^\.\/+/, '')
    .replace(/\/+$/, '');

  if (!clean) return '/api';
  if (clean === 'api' || clean === '/api') return '/api';
  if (clean.startsWith('/')) return clean;
  return `/${clean}`;
};

// Determina a URL base da API dependendo do ambiente
const getApiBaseUrl = () => {
  const explicitApiUrl = String(import.meta.env.VITE_API_URL || '').trim();

  // Em ambiente de navegador, se estiver em localhost/127.0.0.1 ou em produção padrão,
  // SEMPRE usa rota relativa '/api' a menos que seja especificamente configurado para outra porta local.
  if (typeof window !== 'undefined' && window.location) {
    const currentHost = String(window.location.hostname || '').toLowerCase();
    const isLocalDev = currentHost === 'localhost' || currentHost === '127.0.0.1';

    // Se o usuário está em localhost, nunca permita que chamadas vão para domínios externos HTTPS
    if (isLocalDev) {
      if (explicitApiUrl && /^https?:\/\//i.test(explicitApiUrl)) {
        try {
          const parsed = new URL(explicitApiUrl);
          const apiHostname = String(parsed.hostname || '').toLowerCase();
          if (apiHostname !== 'localhost' && apiHostname !== '127.0.0.1') {
            return '/api';
          }
        } catch {
          return '/api';
        }
      }
      return explicitApiUrl ? normalizePathBase(explicitApiUrl) : '/api';
    } else {
      return '/api';
    }
  }

  // Caso não esteja no navegador (ex.: SSR ou testes)
  if (explicitApiUrl) {
    const normalized = explicitApiUrl.replace(/\/+$/, '');
    if (/^https?:\/\//i.test(normalized)) {
      let parsed;
      try {
        parsed = new URL(normalized);
      } catch {
        return '/api';
      }
      const hostname = String(parsed.hostname || '').toLowerCase();
      if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return '/api';
      }
      return normalized;
    }
    return normalizePathBase(normalized);
  }
  return '/api';
};

export const API_BASE_URL = getApiBaseUrl();

// Função auxiliar para construir URLs de API
export const buildApiUrl = (endpoint) => {
  const base = String(API_BASE_URL || '/api').replace(/\/+$/, '');
  const path = String(endpoint || '/').startsWith('/')
    ? String(endpoint || '/')
    : `/${String(endpoint || '/')}`;
  return `${base}${path}`;
};

// URLs específicas da API
export const API_ENDPOINTS = {
  auth: {
    login: `${API_BASE_URL}/auth/login`,
    logout: `${API_BASE_URL}/auth/logout`,
    me: `${API_BASE_URL}/auth/me`,
    register: `${API_BASE_URL}/auth/register`,
    forgotPassword: `${API_BASE_URL}/auth/forgot-password`
  },
  users: `${API_BASE_URL}/users`,
  salesTargets: `${API_BASE_URL}/sales-targets`,
  companies: `${API_BASE_URL}/companies`,
  opportunities: `${API_BASE_URL}/opportunities`,
  activities: `${API_BASE_URL}/activities`,
  products: `${API_BASE_URL}/products`,
  proposals: `${API_BASE_URL}/proposals`,
  proposalTemplates: `${API_BASE_URL}/proposal-templates`,
  commissions: `${API_BASE_URL}/commissions`,
  dashboard: `${API_BASE_URL}/dashboard`,
  leadScoring: `${API_BASE_URL}/leadScoring`,
  leadDistribution: `${API_BASE_URL}/leadDistribution`,
  contracts: `${API_BASE_URL}/contracts`,
  postSales: `${API_BASE_URL}/post-sales`,
  integrations: `${API_BASE_URL}/integrations`,
  whatsapp: `${API_BASE_URL}/whatsapp`,
  emailMarketing: `${API_BASE_URL}/email-marketing`,
  voip: `${API_BASE_URL}/voip`,
  priceTables: `${API_BASE_URL}/price-tables`,
  competitors: `${API_BASE_URL}/competitors`,
  regions: `${API_BASE_URL}/regions`,
  crossSell: `${API_BASE_URL}/cross-sell`,
  upsell: `${API_BASE_URL}/upsell`,
  approvals: `${API_BASE_URL}/approvals`,
  teamCommissions: `${API_BASE_URL}/team-commissions`,
  advancedWorkflows: `${API_BASE_URL}/advanced-workflows`,
  b2g: `${API_BASE_URL}/b2g`,
  solicitacoes: `${API_BASE_URL}/solicitacoes`,
  pdfGenerator: `${API_BASE_URL}/pdf-generator`,
  settings: `${API_BASE_URL}/settings`,
  settingsLogo: `${API_BASE_URL}/settings/logo`,
  projetos: `${API_BASE_URL}/projetos`,
  integration: {
    openapi: `${API_BASE_URL}/integration/openapi`,
    docs: `${API_BASE_URL}/integration/docs`,
    partners: `${API_BASE_URL}/integration/admin/partners`,
    rotateSecret: (partnerId) => `${API_BASE_URL}/integration/admin/partners/${partnerId}/rotate-secret`
  },
  licensing: {
    publicPlans: `${API_BASE_URL}/licensing/public/plans`,
    publicCreatePreference: `${API_BASE_URL}/checkout/create-preference`,
    publicCheckoutConfirm: `${API_BASE_URL}/licensing/public/checkout/confirm`,
    plans: `${API_BASE_URL}/licensing/plans`,
    companies: `${API_BASE_URL}/licensing/companies`,
    updateCompany: (companyId) => `${API_BASE_URL}/licensing/companies/${companyId}`,
    approveCompany: (companyId) => `${API_BASE_URL}/licensing/companies/${companyId}/approve`,
    companyLicense: (companyId) => `${API_BASE_URL}/licensing/companies/${companyId}/license`,
    companyRolePolicies: (companyId) => `${API_BASE_URL}/licensing/companies/${companyId}/role-policies`,
    companyUsers: (companyId) => `${API_BASE_URL}/licensing/companies/${companyId}/users`,
    deleteCompany: (companyId) => `${API_BASE_URL}/licensing/companies/${companyId}`,
    permissionsTemplates: `${API_BASE_URL}/licensing/permissions/templates`
  }
};

// Headers padrão com autenticação
export const getAuthHeaders = () => {
  const readStoredUserToken = () => {
    try {
      const raw = localStorage.getItem('user') || sessionStorage.getItem('user');
      if (!raw) return '';
      const user = JSON.parse(raw);
      return user?.token || user?.accessToken || user?.jwt || '';
    } catch {
      return '';
    }
  };

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token') ||
    localStorage.getItem('authToken') ||
    sessionStorage.getItem('authToken') ||
    localStorage.getItem('accessToken') ||
    sessionStorage.getItem('accessToken') ||
    readStoredUserToken();

  return {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` })
  };
};

export const getHeaders = () => ({
  'Content-Type': 'application/json'
});
