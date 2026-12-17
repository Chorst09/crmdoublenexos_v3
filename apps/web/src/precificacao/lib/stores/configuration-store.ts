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
