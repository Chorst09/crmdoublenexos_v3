// Porte CRM de src/lib/stores/configuration-store.ts do SistemaPre_Dev.
// Sem zustand (não é dependência do apps/web): estado de módulo +
// useSyncExternalStore, mesma API, mesmos defaults/tabelas e mesma
// persistência localStorage 'it-pricing-configuration' no formato
// { state, version: 2 } do zustand/persist original, com o mesmo merge.
import { useSyncExternalStore } from 'react'
import type { TaxRegime } from '@/lib/types/tax-regimes'
import type { CostsExpenses } from '@/lib/types/costs-expenses'
import type { LaborCosts } from '@/lib/types/labor-costs'
import type { CompanyData } from '@/lib/types/company-data'
import { initialTaxRegimes } from '@/lib/types/tax-regimes'
import { initialCostsExpenses } from '@/lib/types/costs-expenses'
import { initialLaborCosts } from '@/lib/types/labor-costs'
import { defaultCompanyData } from '@/lib/types/company-data'
import { defaultICMSRates, type ICMSInterstateRates } from '@/lib/types/pricing'

export interface ModuleTaxConfig {
  taxRegimeId: string | null
}

export interface OutsourcingConfig {
  comissaoVenda: number
  custosOperacionais: number
  margemPadrao: number
  taxRegimeId: string | null
  custosBase: {
    "Preto e Branco": number
    "Colorida": number
    "A3 Preto e Branco": number
    "A3 Colorida": number
  }
  taxaFinanceiraMensal: number
}

const defaultOutsourcingConfig: OutsourcingConfig = {
  comissaoVenda: 3,
  custosOperacionais: 8,
  margemPadrao: 25,
  taxRegimeId: null,
  custosBase: {
    "Preto e Branco": 0.08,
    "Colorida": 0.35,
    "A3 Preto e Branco": 0.12,
    "A3 Colorida": 0.50
  },
  taxaFinanceiraMensal: 1.17
}

const defaultModuleConfig: ModuleTaxConfig = {
  taxRegimeId: null
}

interface ConfigurationState {
  taxRegimes: TaxRegime[]
  costsExpenses: CostsExpenses
  laborCosts: LaborCosts
  companyData: CompanyData
  icmsRates: ICMSInterstateRates
  outsourcingConfig: OutsourcingConfig
  nocConfig: ModuleTaxConfig
  serviceDeskConfig: ModuleTaxConfig

  // Getters
  getActiveTaxRegime: () => TaxRegime | null
  getRegimeForModule: (moduleConfig: ModuleTaxConfig) => TaxRegime | null
  // Usado pela calculadora de outsourcing (não existia na store original;
  // semântica de getRegimeForModule(outsourcingConfig)).
  getOutsourcingTaxRegime: () => TaxRegime | null

  // Actions
  setTaxRegimes: (regimes: TaxRegime[]) => void
  setCostsExpenses: (costs: CostsExpenses) => void
  setLaborCosts: (labor: LaborCosts) => void
  setCompanyData: (companyData: CompanyData) => void
  setIcmsRates: (rates: ICMSInterstateRates) => void
  setOutsourcingConfig: (config: Partial<OutsourcingConfig>) => void
  setNocConfig: (config: Partial<ModuleTaxConfig>) => void
  setServiceDeskConfig: (config: Partial<ModuleTaxConfig>) => void
}

const STORAGE_KEY = 'it-pricing-configuration'
const STORAGE_VERSION = 2

function createDefaultState(): Omit<ConfigurationState, 'getActiveTaxRegime' | 'getRegimeForModule' | 'getOutsourcingTaxRegime' | 'setTaxRegimes' | 'setCostsExpenses' | 'setLaborCosts' | 'setCompanyData' | 'setIcmsRates' | 'setOutsourcingConfig' | 'setNocConfig' | 'setServiceDeskConfig'> {
  return {
    taxRegimes: initialTaxRegimes || [],
    costsExpenses: initialCostsExpenses,
    laborCosts: initialLaborCosts,
    companyData: defaultCompanyData,
    icmsRates: defaultICMSRates,
    outsourcingConfig: defaultOutsourcingConfig,
    nocConfig: { ...defaultModuleConfig },
    serviceDeskConfig: { ...defaultModuleConfig },
  }
}

// Mesmo merge do persist original.
function mergePersisted(persistedState: any): ReturnType<typeof createDefaultState> {
  const currentState = createDefaultState()
  const mergedCosts: CostsExpenses = {
    ...initialCostsExpenses,
    ...(persistedState?.costsExpenses || {}),
  }
  const mergedLabor: LaborCosts = {
    ...initialLaborCosts,
    ...(persistedState?.laborCosts || {}),
  }
  return {
    ...currentState,
    ...persistedState,
    costsExpenses: mergedCosts,
    laborCosts: mergedLabor,
    taxRegimes: persistedState?.taxRegimes || initialTaxRegimes || [],
    icmsRates: persistedState?.icmsRates || defaultICMSRates,
    outsourcingConfig: { ...defaultOutsourcingConfig, ...(persistedState?.outsourcingConfig || {}) },
    nocConfig: { ...defaultModuleConfig, ...(persistedState?.nocConfig || {}) },
    serviceDeskConfig: { ...defaultModuleConfig, ...(persistedState?.serviceDeskConfig || {}) },
  }
}

function loadPersisted(): ReturnType<typeof createDefaultState> {
  try {
    if (typeof window === 'undefined') return createDefaultState()
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultState()
    const parsed = JSON.parse(raw)
    // zustand/persist grava { state, version }; aceita também o objeto puro.
    return mergePersisted(parsed?.state ?? parsed)
  } catch {
    return createDefaultState()
  }
}

let dataState = loadPersisted()
const listeners = new Set<() => void>()

function persist() {
  try {
    if (typeof window === 'undefined') return
    const { ...state } = dataState
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, version: STORAGE_VERSION }))
  } catch {
    // localStorage indisponível: mantém só em memória.
  }
}

function setState(partial: Partial<typeof dataState>) {
  dataState = { ...dataState, ...partial }
  persist()
  listeners.forEach((listener) => listener())
}

let snapshot: ConfigurationState | null = null
let snapshotData: typeof dataState | null = null

function getSnapshot(): ConfigurationState {
  if (snapshot && snapshotData === dataState) return snapshot
  snapshotData = dataState
  snapshot = {
    ...dataState,
    getActiveTaxRegime: () => {
      return dataState.taxRegimes.find(regime => regime.active) || null
    },
    getRegimeForModule: (moduleConfig) => {
      if (moduleConfig.taxRegimeId) {
        return dataState.taxRegimes.find(r => r.id === moduleConfig.taxRegimeId) || null
      }
      return dataState.taxRegimes.find(regime => regime.active) || null
    },
    getOutsourcingTaxRegime: () => {
      const id = dataState.outsourcingConfig.taxRegimeId
      if (id) return dataState.taxRegimes.find(r => r.id === id) || null
      return dataState.taxRegimes.find(regime => regime.active) || null
    },
    setTaxRegimes: (regimes) => setState({ taxRegimes: regimes }),
    setCostsExpenses: (costs) => setState({ costsExpenses: costs }),
    setLaborCosts: (labor) => setState({ laborCosts: labor }),
    setCompanyData: (companyData) => setState({ companyData }),
    setIcmsRates: (rates) => setState({ icmsRates: rates }),
    setOutsourcingConfig: (config) => setState({
      outsourcingConfig: { ...dataState.outsourcingConfig, ...config }
    }),
    setNocConfig: (config) => setState({
      nocConfig: { ...dataState.nocConfig, ...config }
    }),
    setServiceDeskConfig: (config) => setState({
      serviceDeskConfig: { ...dataState.serviceDeskConfig, ...config }
    }),
  }
  return snapshot
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useConfigurationStore(): ConfigurationState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/* ------------------------------------------------------------------ */
/* Integração com as Configurações Gerais e Tributárias do CRM         */
/* ------------------------------------------------------------------ */
// As calculadoras NOC/SOC/SIEM, Service Desk e Outsourcing usam os mesmos
// regimes tributários e parâmetros de mão de obra cadastrados no modal
// "Configurações Gerais e Tributárias" da página Calculadoras (fonte única).

interface CrmRegime {
  id?: string
  nome?: string
  ativo?: boolean
  usaReforma?: boolean
  pis?: number
  cofins?: number
  csll?: number
  irpj?: number
  icms?: number
  iss?: number
  cbs?: number
  ibs?: number
  is?: number
  iva?: number
  basePresuncaoVenda?: number
  basePresuncaoServico?: number
  anexoI?: number
  anexoIII?: number
}

export interface CrmCalculatorSettings {
  regimesTributarios?: CrmRegime[]
  maoDeObra?: {
    encargos?: Record<string, number>
    beneficios?: Record<string, number>
    encargosPercentual?: number
  }
}

export interface CrmLaborDefaults {
  chargesPercent: number
  benefits: number
}

const toNum = (v: unknown, fallback = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

function resolveCrmRegimeType(regime: CrmRegime): TaxRegime['type'] {
  const id = String(regime.id || '').toUpperCase()
  const nome = String(regime.nome || '').toLowerCase()
  const reforma = Boolean(regime.usaReforma) || id.startsWith('REFORMA_')
  const legacy = toNum(regime.pis) + toNum(regime.cofins)
  // Transição: PIS/COFINS continuam valendo (CBS/IBS compensáveis), como na calculadora de Serviços.
  if (reforma && legacy <= 0) return 'iva'
  if (id === 'LUCRO_REAL' || nome.includes('real')) return 'real'
  if (id === 'SIMPLES_NACIONAL' || nome.includes('simples')) return 'simples'
  if (id === 'MEI' || nome.includes('mei')) return 'mei'
  return 'presumido'
}

export function mapCrmRegimes(regimes: CrmRegime[] = []): TaxRegime[] {
  const now = new Date()
  const mapped = regimes.map((regime, index): TaxRegime => {
    const cbs = toNum(regime.cbs)
    const ibs = toNum(regime.ibs)
    return {
      id: String(regime.id || `REGIME_${index + 1}`),
      name: String(regime.nome || `Regime ${index + 1}`),
      type: resolveCrmRegimeType(regime),
      active: Boolean(regime.ativo),
      pis: toNum(regime.pis),
      cofins: toNum(regime.cofins),
      csll: toNum(regime.csll),
      irpj: toNum(regime.irpj),
      icms: toNum(regime.icms),
      iss: toNum(regime.iss),
      basePresuncaoVenda: toNum(regime.basePresuncaoVenda, 8),
      basePresuncaoServico: toNum(regime.basePresuncaoServico, 32),
      anexoI: toNum(regime.anexoI),
      anexoIII: toNum(regime.anexoIII),
      meiTaxa: 0,
      ivaCbs: cbs,
      ivaIbs: ibs,
      ivaTotal: cbs + ibs > 0 ? cbs + ibs + toNum(regime.is) : toNum(regime.iva),
      createdAt: now,
      updatedAt: now,
    }
  })
  if (mapped.length > 0 && !mapped.some((r) => r.active)) mapped[0].active = true
  return mapped
}

export function mapCrmLabor(settings?: CrmCalculatorSettings | null): CrmLaborDefaults | null {
  const labor = settings?.maoDeObra
  if (!labor) return null
  const encargos = labor.encargos ? Object.values(labor.encargos).reduce((s, v) => s + toNum(v), 0) : toNum(labor.encargosPercentual, 70)
  const beneficios = labor.beneficios ? Object.values(labor.beneficios).reduce((s, v) => s + toNum(v), 0) : 0
  return { chargesPercent: Math.round(encargos * 100) / 100, benefits: Math.round(beneficios * 100) / 100 }
}

const CRM_SETTINGS_KEY = 'crm-calculadoras-settings-v1'
let crmLabor: CrmLaborDefaults | null = null

/** Parâmetros de mão de obra das Configurações Gerais (encargos % e benefícios R$/pessoa). */
export function getCrmLaborDefaults(): CrmLaborDefaults | null {
  if (crmLabor) return crmLabor
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(CRM_SETTINGS_KEY) : null
    crmLabor = raw ? mapCrmLabor(JSON.parse(raw)) : null
  } catch {
    crmLabor = null
  }
  return crmLabor
}

/**
 * Aplica as Configurações Gerais e Tributárias do CRM nas calculadoras de
 * serviços gerenciados. Chamado pela página Calculadoras sempre que as
 * configurações carregam ou são salvas.
 */
export function syncFromCrmSettings(settings?: CrmCalculatorSettings | null) {
  if (!settings) return
  const labor = mapCrmLabor(settings)
  if (labor) crmLabor = labor
  const regimes = mapCrmRegimes(settings.regimesTributarios || [])
  if (regimes.length === 0) return
  const ids = new Set(regimes.map((r) => r.id))
  const keep = (config: ModuleTaxConfig) =>
    config.taxRegimeId && ids.has(config.taxRegimeId) ? config : { ...config, taxRegimeId: null }
  setState({
    taxRegimes: regimes,
    nocConfig: keep(dataState.nocConfig),
    serviceDeskConfig: keep(dataState.serviceDeskConfig),
    outsourcingConfig: keep(dataState.outsourcingConfig as unknown as ModuleTaxConfig) as unknown as OutsourcingConfig,
  })
}

// Carga inicial: se a página já salvou configurações, elas valem desde o primeiro render.
try {
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(CRM_SETTINGS_KEY)
    if (raw) syncFromCrmSettings(JSON.parse(raw))
  }
} catch {
  // ignora configurações corrompidas; Calculadoras.jsx sincroniza de novo ao montar.
}

/** Leitura fora de componentes React (ex.: valores iniciais dos data-managers). */
export function getConfigurationSnapshot(): ConfigurationState {
  return getSnapshot()
}
