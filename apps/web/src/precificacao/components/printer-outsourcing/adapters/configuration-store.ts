// Porte CRM: a store de configuração é compartilhada pelas 3 calculadoras
// (NOC/SOC/SIEM, Service Desk e Outsourcing) em @/lib/stores/configuration-store,
// com a mesma chave localStorage 'it-pricing-configuration' do SistemaPre_Dev.
// Este adapter só reexporta para manter os imports do módulo de outsourcing.
export { useConfigurationStore } from '@/lib/stores/configuration-store';
export type { ModuleTaxConfig, OutsourcingConfig } from '@/lib/stores/configuration-store';
