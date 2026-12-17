/**
 * Valores iniciais vindos das Configurações Gerais e Tributárias do CRM
 * (regime ativo e mão de obra), para as calculadoras de serviços gerenciados.
 */
import { getConfigurationSnapshot, getCrmLaborDefaults } from '@/lib/stores/configuration-store';
import { effectiveRentalTaxRates, effectiveServiceTaxRates, type EffectiveTaxRates } from './tax-rates';

const FALLBACK_PRESUMIDO = { type: 'presumido', pis: 0.65, cofins: 3, irpj: 15, csll: 9, iss: 5, basePresuncaoServico: 32 };

export function getRegimeForModule(moduleKey?: 'noc' | 'serviceDesk' | 'outsourcing') {
  try {
    const state = getConfigurationSnapshot();
    const moduleId = moduleKey === 'noc'
      ? state.nocConfig.taxRegimeId
      : moduleKey === 'serviceDesk'
        ? state.serviceDeskConfig.taxRegimeId
        : moduleKey === 'outsourcing'
          ? state.outsourcingConfig.taxRegimeId
          : null;
    return (moduleId && state.taxRegimes.find((r) => r.id === moduleId))
      || state.taxRegimes.find((r) => r.active)
      || null;
  } catch {
    return null;
  }
}

export function defaultServiceTaxes(moduleKey?: 'noc' | 'serviceDesk'): EffectiveTaxRates & { regimeName: string } {
  const regime = getRegimeForModule(moduleKey);
  return { ...effectiveServiceTaxRates(regime || FALLBACK_PRESUMIDO), regimeName: regime?.name || 'Lucro Presumido' };
}

export function defaultRentalTaxes(): EffectiveTaxRates & { regimeName: string } {
  const regime = getRegimeForModule('outsourcing');
  return { ...effectiveRentalTaxRates(regime || FALLBACK_PRESUMIDO), regimeName: regime?.name || 'Lucro Presumido' };
}

export function defaultLabor(): { chargesPercent: number; benefits: number } {
  const crm = getCrmLaborDefaults();
  return {
    chargesPercent: crm?.chargesPercent && crm.chargesPercent > 0 ? crm.chargesPercent : 70,
    benefits: crm?.benefits && crm.benefits > 0 ? crm.benefits : 900,
  };
}
