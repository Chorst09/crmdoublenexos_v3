/**
 * Alíquotas efetivas sobre o faturamento para SERVIÇOS e LOCAÇÃO de bens móveis.
 *
 * Por que existe: as calculadoras portadas somavam as alíquotas nominais do
 * regime direto sobre a receita (PIS + COFINS + IRPJ 15% + CSLL 9% + ICMS 18%
 * + ISS 5% ≈ 50,65% no Lucro Presumido). Isso está errado para serviços:
 *  - IRPJ/CSLL no Presumido incidem sobre a BASE PRESUMIDA (32% da receita de
 *    serviços/locação), não sobre a receita inteira: 15% × 32% = 4,80% e
 *    9% × 32% = 2,88%.
 *  - ICMS não incide sobre serviços (NOC, SOC, Service Desk) nem sobre
 *    locação de bens móveis.
 *  - ISS não incide sobre locação de bens móveis (STF, Súmula Vinculante 31).
 *  - No Simples Nacional, serviços de TI e locação de bens móveis caem no
 *    Anexo III (não no Anexo I, que é comércio).
 *
 * Resultado típico (Presumido, ISS 5%): serviços ≈ 16,33%; locação ≈ 11,33%.
 */

export interface RegimeLike {
  type?: string;
  pis?: number;
  cofins?: number;
  irpj?: number;
  csll?: number;
  icms?: number;
  iss?: number;
  basePresuncaoServico?: number;
  anexoIII?: number;
  meiTaxa?: number;
  ivaTotal?: number;
  ivaCbs?: number;
  ivaIbs?: number;
}

export interface EffectiveTaxRates {
  /** Todas as alíquotas em % sobre o faturamento. */
  pis: number;
  cofins: number;
  irpj: number;
  csll: number;
  iss: number;
  icms: number;
  /** DAS do Simples (Anexo III) ou IVA (IBS+CBS) quando aplicável. */
  unified: number;
  total: number;
  notes: string[];
}

export interface EffectiveTaxOptions {
  /** Lucro Real: margem de lucro estimada (%) para projetar IRPJ+CSLL. Padrão 20. */
  expectedProfitMarginPercent?: number;
  /** Presumido: faturamento mensal para calcular o adicional de IRPJ (10% acima de R$ 20 mil de lucro presumido/mês). */
  monthlyRevenue?: number;
}

const n = (v: unknown, fallback = 0) => {
  const parsed = Number(v);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const round = (v: number) => Math.round(v * 10000) / 10000;

function build(parts: Omit<EffectiveTaxRates, 'total'>): EffectiveTaxRates {
  const total = parts.pis + parts.cofins + parts.irpj + parts.csll + parts.iss + parts.icms + parts.unified;
  return {
    pis: round(parts.pis),
    cofins: round(parts.cofins),
    irpj: round(parts.irpj),
    csll: round(parts.csll),
    iss: round(parts.iss),
    icms: round(parts.icms),
    unified: round(parts.unified),
    total: round(total),
    notes: parts.notes,
  };
}

function incomeTaxes(regime: RegimeLike, options: EffectiveTaxOptions, notes: string[]) {
  const type = regime.type || 'presumido';
  const irpjRate = n(regime.irpj, 15);
  const csllRate = n(regime.csll, 9);

  if (type === 'real') {
    const margin = n(options.expectedProfitMarginPercent, 20) / 100;
    // IRPJ 15% + adicional 10% (aprox.) + CSLL 9% sobre o lucro estimado.
    notes.push(`Lucro Real: IRPJ/CSLL projetados sobre lucro estimado de ${(margin * 100).toFixed(0)}% da receita.`);
    return { irpj: (irpjRate + 10) * margin, csll: csllRate * margin };
  }

  const base = n(regime.basePresuncaoServico, 0) > 0 ? n(regime.basePresuncaoServico) : 32;
  let irpj = irpjRate * (base / 100);
  const csll = csllRate * (base / 100);

  const revenue = n(options.monthlyRevenue, 0);
  if (revenue > 0) {
    const presumedProfit = revenue * (base / 100);
    const excess = Math.max(0, presumedProfit - 20000);
    if (excess > 0) {
      irpj += ((excess * 0.10) / revenue) * 100;
      notes.push('Inclui adicional de IRPJ (10% sobre lucro presumido acima de R$ 20 mil/mês).');
    }
  }
  return { irpj, csll };
}

/** Serviços (NOC, SOC, SIEM gerenciado, Service Desk, página impressa como serviço). */
export function effectiveServiceTaxRates(regime?: RegimeLike | null, options: EffectiveTaxOptions = {}): EffectiveTaxRates {
  const notes: string[] = [];
  if (!regime) {
    return build({ pis: 0, cofins: 0, irpj: 0, csll: 0, iss: 0, icms: 0, unified: 0, notes: ['Nenhum regime tributário selecionado.'] });
  }
  const type = regime.type || 'presumido';

  if (type === 'simples') {
    notes.push('Simples Nacional: serviços de TI no Anexo III (DAS já inclui ISS, PIS, COFINS, IRPJ e CSLL).');
    return build({ pis: 0, cofins: 0, irpj: 0, csll: 0, iss: 0, icms: 0, unified: n(regime.anexoIII, 6), notes });
  }
  if (type === 'mei') {
    notes.push('MEI: imposto fixo mensal (DAS), sem alíquota sobre o faturamento.');
    return build({ pis: 0, cofins: 0, irpj: 0, csll: 0, iss: 0, icms: 0, unified: 0, notes });
  }
  if (type === 'iva') {
    const iva = n(regime.ivaTotal, n(regime.ivaCbs) + n(regime.ivaIbs));
    const { irpj, csll } = incomeTaxes({ ...regime, type: 'presumido' }, options, notes);
    notes.push('Reforma tributária: IBS + CBS substituem PIS/COFINS/ISS; IRPJ/CSLL permanecem.');
    return build({ pis: 0, cofins: 0, irpj, csll, iss: 0, icms: 0, unified: iva, notes });
  }

  const { irpj, csll } = incomeTaxes(regime, options, notes);
  notes.push('ICMS não incide sobre prestação de serviços.');
  return build({
    pis: n(regime.pis),
    cofins: n(regime.cofins),
    irpj,
    csll,
    iss: n(regime.iss, 5),
    icms: 0,
    unified: 0,
    notes,
  });
}

/** Locação de bens móveis (impressoras, equipamentos): sem ICMS e sem ISS. */
export function effectiveRentalTaxRates(regime?: RegimeLike | null, options: EffectiveTaxOptions = {}): EffectiveTaxRates {
  const service = effectiveServiceTaxRates(regime, options);
  if (!regime || regime.type === 'simples' || regime.type === 'mei' || regime.type === 'iva') {
    return service;
  }
  return build({
    pis: service.pis,
    cofins: service.cofins,
    irpj: service.irpj,
    csll: service.csll,
    iss: 0,
    icms: 0,
    unified: 0,
    notes: [...service.notes.filter((note) => !note.startsWith('ICMS')), 'Locação de bens móveis: sem ICMS e sem ISS (Súmula Vinculante 31).'],
  });
}
