/**
 * Estimativas rápidas (pré-venda em 1 minuto) para as calculadoras de
 * serviços gerenciados. Seguem os modelos de cobrança mais usados no mercado:
 *  - Service Desk: dimensionamento Erlang C + shrinkage, preço por usuário
 *    e por chamado.
 *  - NOC / SOC / SIEM: preço por dispositivo monitorado (NOC), por ativo
 *    protegido (SOC/MDR) e por GB/dia ingerido (SIEM).
 *  - Outsourcing de impressão (MPS): locação do equipamento + custo por
 *    página (CPP) com rendimento ajustado à cobertura real, franquia +
 *    excedente.
 * Todas as premissas são parâmetros editáveis; os valores padrão são
 * referências iniciais e devem ser calibrados com os custos reais da Double.
 */

import { agentsForTarget } from './erlang';

export type Coverage = '8x5' | '12x5' | '12x6' | '24x5' | '24x7';

export const COVERAGE_HOURS_PER_WEEK: Record<Coverage, number> = {
  '8x5': 40,
  '12x5': 60,
  '12x6': 72,
  '24x5': 120,
  '24x7': 168,
};

const COVERAGE_DAYS_PER_MONTH: Record<Coverage, number> = {
  '8x5': 22,
  '12x5': 22,
  '12x6': 26,
  '24x5': 22,
  '24x7': 30.4,
};

const COVERAGE_HOURS_PER_DAY: Record<Coverage, number> = {
  '8x5': 8,
  '12x5': 12,
  '12x6': 12,
  '24x5': 24,
  '24x7': 24,
};

/** Fração das horas cobertas que cai no período noturno (22h–5h). */
const NIGHT_SHARE: Record<Coverage, number> = {
  '8x5': 0,
  '12x5': 0,
  '12x6': 0,
  '24x5': 7 / 24,
  '24x7': 7 / 24,
};

export interface CommercialInputs {
  /** % sobre o faturamento (use effectiveServiceTaxRates / effectiveRentalTaxRates). */
  taxRatePercent: number;
  /** Margem líquida desejada, % sobre o preço. */
  marginPercent: number;
  /** Comissão de venda, % sobre o preço. */
  commissionPercent: number;
  /** Despesas administrativas/overhead, % sobre o preço. */
  overheadPercent?: number;
}

export interface PriceBuildUp {
  cost: number;
  price: number;
  taxes: number;
  commission: number;
  overhead: number;
  margin: number;
  /** 1 − (impostos + margem + comissão + overhead). */
  divisor: number;
  /** true quando a soma dos percentuais passa de 95% e o preço não fecha. */
  invalid: boolean;
}

/** Preço pelo método do divisor (mark-up sobre o preço), padrão das calculadoras do CRM. */
export function priceFromCost(cost: number, commercial: CommercialInputs): PriceBuildUp {
  const tax = Math.max(0, commercial.taxRatePercent) / 100;
  const margin = Math.max(0, commercial.marginPercent) / 100;
  const commission = Math.max(0, commercial.commissionPercent) / 100;
  const overhead = Math.max(0, commercial.overheadPercent || 0) / 100;
  const divisor = 1 - tax - margin - commission - overhead;
  const invalid = divisor < 0.05;
  const price = invalid ? 0 : Math.max(0, cost) / divisor;
  return {
    cost,
    price,
    taxes: price * tax,
    commission: price * commission,
    overhead: price * overhead,
    margin: price * margin,
    divisor,
    invalid,
  };
}

export interface LaborInputs {
  salary: number;
  /** Encargos trabalhistas CLT em % do salário (INSS, FGTS, férias, 13º…). */
  chargesPercent: number;
  /** Benefícios por pessoa/mês (VT, VR/VA, saúde). */
  benefits: number;
}

export function monthlyLaborCost(labor: LaborInputs, coverage: Coverage = '8x5'): number {
  const base = labor.salary * (1 + labor.chargesPercent / 100);
  // Adicional noturno CLT (20%) proporcional às horas noturnas cobertas.
  const nightPremium = labor.salary * 0.2 * NIGHT_SHARE[coverage];
  return base + nightPremium + labor.benefits;
}

/** FTE necessários para manter 1 posição ocupada durante toda a cobertura. */
export function ftePerSeat(coverage: Coverage, weeklyContractHours = 44, shrinkagePercent = 25): number {
  const productive = weeklyContractHours * (1 - Math.min(60, Math.max(0, shrinkagePercent)) / 100);
  return COVERAGE_HOURS_PER_WEEK[coverage] / Math.max(1, productive);
}

/* ------------------------------------------------------------------ */
/* Service Desk                                                        */
/* ------------------------------------------------------------------ */

export interface ServiceDeskQuickInput {
  users: number;
  ticketsPerUserMonth: number;
  /** TMA do N1 em minutos (telefone/chat). */
  n1AhtMinutes: number;
  /** % resolvido no N1 (FCR / resolução no primeiro nível). */
  n1ResolutionPercent: number;
  /** Esforço médio do N2 por chamado escalado, em minutos. */
  n2EffortMinutes: number;
  coverage: Coverage;
  /** Meta de nível de serviço, ex.: 80 (%) em 20 s. */
  serviceLevelPercent: number;
  answerSeconds: number;
  /** % do volume diário que cai na hora de pico. */
  peakHourPercent: number;
  shrinkagePercent: number;
  /** Jornada semanal do N1 (44h CLT; 36h para teleatendimento 6h). */
  n1WeeklyHours: number;
  n1Labor: LaborInputs;
  n2Labor: LaborInputs;
  supervisorLabor: LaborInputs;
  /** Atendentes por supervisor (mercado: 10–15). */
  agentsPerSupervisor: number;
  /** Ferramentas (ITSM, telefonia, licenças) por usuário atendido/mês. */
  toolsPerUser: number;
  commercial: CommercialInputs;
}

export interface ServiceDeskQuickResult {
  ticketsPerMonth: number;
  peakHourTickets: number;
  peakSeats: number;
  averageSeats: number;
  erlangsPeak: number;
  serviceLevelAchieved: number;
  occupancyPeak: number;
  n1Fte: number;
  n2Fte: number;
  supervisors: number;
  totalHeadcount: number;
  laborCost: number;
  toolsCost: number;
  monthlyCost: number;
  pricing: PriceBuildUp;
  pricePerUser: number;
  pricePerTicket: number;
  costPerTicket: number;
  ticketsPerAgent: number;
}

export function estimateServiceDesk(input: ServiceDeskQuickInput): ServiceDeskQuickResult {
  const ticketsPerMonth = Math.max(0, input.users * input.ticketsPerUserMonth);
  const days = COVERAGE_DAYS_PER_MONTH[input.coverage];
  const hoursPerDay = COVERAGE_HOURS_PER_DAY[input.coverage];
  const dailyTickets = ticketsPerMonth / days;
  const peakHourTickets = dailyTickets * (input.peakHourPercent / 100);
  const averageHourTickets = dailyTickets / hoursPerDay;
  const ahtSeconds = Math.max(30, input.n1AhtMinutes * 60);

  const target = {
    ahtSeconds,
    serviceLevelTarget: input.serviceLevelPercent / 100,
    targetAnswerSeconds: input.answerSeconds,
    maxOccupancy: 0.85,
  };
  const peak = agentsForTarget({ ...target, contactsPerHour: peakHourTickets });
  const average = agentsForTarget({ ...target, contactsPerHour: averageHourTickets });

  const peakSeats = Math.max(1, peak.agents);
  const averageSeats = Math.max(1, average.agents);
  const fteFactor = ftePerSeat(input.coverage, input.n1WeeklyHours, input.shrinkagePercent);
  // Escala: posições médias ao longo da cobertura, sem ficar abaixo do pico.
  // (folgas, férias e pausas são programadas fora do pico).
  const n1Fte = Math.max(Math.ceil(averageSeats * fteFactor), peakSeats);

  const escalated = ticketsPerMonth * (1 - input.n1ResolutionPercent / 100);
  const n2WorkloadHours = (escalated * input.n2EffortMinutes) / 60;
  const n2ProductiveHours = 44 * (52 / 12) * (1 - input.shrinkagePercent / 100) * 0.85;
  const n2ByWorkload = Math.ceil(n2WorkloadHours / Math.max(1, n2ProductiveHours));
  // Em 24x7 o N2 costuma ficar em horário comercial + sobreaviso.
  const n2Fte = ticketsPerMonth > 0 ? Math.max(1, n2ByWorkload) : 0;

  const agents = n1Fte + n2Fte;
  const supervisors = agents > 0 ? Math.max(agents >= 6 ? 1 : 0, Math.floor(agents / Math.max(1, input.agentsPerSupervisor))) : 0;

  const laborCost =
    n1Fte * monthlyLaborCost(input.n1Labor, input.coverage) +
    n2Fte * monthlyLaborCost(input.n2Labor, '8x5') +
    supervisors * monthlyLaborCost(input.supervisorLabor, '8x5');
  const toolsCost = input.users * input.toolsPerUser;
  const monthlyCost = laborCost + toolsCost;
  const pricing = priceFromCost(monthlyCost, input.commercial);

  return {
    ticketsPerMonth,
    peakHourTickets,
    peakSeats,
    averageSeats,
    erlangsPeak: peak.erlangs,
    serviceLevelAchieved: peak.serviceLevel,
    occupancyPeak: peak.occupancy,
    n1Fte,
    n2Fte,
    supervisors,
    totalHeadcount: agents + supervisors,
    laborCost,
    toolsCost,
    monthlyCost,
    pricing,
    pricePerUser: input.users > 0 ? pricing.price / input.users : 0,
    pricePerTicket: ticketsPerMonth > 0 ? pricing.price / ticketsPerMonth : 0,
    costPerTicket: ticketsPerMonth > 0 ? monthlyCost / ticketsPerMonth : 0,
    ticketsPerAgent: n1Fte > 0 ? (ticketsPerMonth * (input.n1ResolutionPercent / 100)) / n1Fte : 0,
  };
}

/* ------------------------------------------------------------------ */
/* NOC / SOC / SIEM                                                    */
/* ------------------------------------------------------------------ */

export type ManagedTier = 'basic' | 'standard' | 'advanced' | 'premium';

/**
 * Dispositivos por posição de analista NOC.
 * Dedicada: régua do motor NOC (equipe exclusiva do cliente).
 * Compartilhada: NOC multi-cliente com automação/correlação de eventos,
 * modelo predominante em provedores de NOC gerenciado.
 */
export const NOC_DEVICES_PER_SEAT: Record<'dedicated' | 'shared', Record<ManagedTier, number>> = {
  dedicated: { basic: 200, standard: 150, advanced: 100, premium: 50 },
  shared: { basic: 1000, standard: 600, advanced: 350, premium: 200 },
};

export interface ManagedSecurityQuickInput {
  coverage: Coverage;
  tier: ManagedTier;
  shrinkagePercent: number;
  /** Equipe exclusiva do cliente (posições inteiras) ou NOC/SOC compartilhado (fração de posição). */
  dedicatedTeam: boolean;
  /* NOC */
  nocEnabled: boolean;
  devices: number;
  /** Licença de monitoramento por dispositivo/mês (Zabbix≈0; PRTG/LogicMonitor etc.). */
  nocToolPerDevice: number;
  /* SOC / MDR */
  socEnabled: boolean;
  endpoints: number;
  servers: number;
  identities: number;
  /** EDR/XDR por endpoint/mês. */
  edrPerEndpoint: number;
  /** Ativos (endpoints+servidores) cobertos por posição de analista SOC. */
  socAssetsPerSeat: number;
  /* SIEM */
  siemEnabled: boolean;
  gbPerDay: number;
  /** Licença/armazenamento SIEM por GB/dia/mês (ex.: Sentinel/Elastic/Wazuh). */
  siemPerGbDay: number;
  /** GB/dia analisados por posição de engenharia SIEM. */
  siemGbPerSeat: number;
  analystLabor: LaborInputs;
  /** Setup/onboarding cobrado à parte (one-time). */
  onboardingFee: number;
  contractMonths: number;
  commercial: CommercialInputs;
}

export interface ManagedServiceLine {
  key: 'noc' | 'soc' | 'siem';
  label: string;
  unitLabel: string;
  units: number;
  seats: number;
  fte: number;
  laborCost: number;
  toolCost: number;
  monthlyCost: number;
  price: number;
  pricePerUnit: number;
  /** Faixa de referência de mercado por unidade (R$). */
  marketBand: [number, number];
}

export interface ManagedSecurityQuickResult {
  lines: ManagedServiceLine[];
  totalFte: number;
  monthlyCost: number;
  pricing: PriceBuildUp;
  annualContract: number;
  totalContract: number;
  onboardingFee: number;
}

/**
 * Faixas de referência (R$/unidade/mês) para conferência do preço. Fonte:
 * guias públicos de NOC/MDR/SIEM gerenciado (por dispositivo, por endpoint e
 * por GB/dia) convertidos para BRL — use como sanity check, não como tabela.
 */
export const MARKET_BANDS = {
  nocPerDevice: { basic: [35, 70], standard: [60, 120], advanced: [110, 220], premium: [200, 400] } as Record<ManagedTier, [number, number]>,
  socPerAsset: [45, 110] as [number, number],
  siemPerGbDay: [600, 1400] as [number, number],
};

const coverageMultiplier = (coverage: Coverage) =>
  ({ '8x5': 0.65, '12x5': 0.8, '12x6': 0.9, '24x5': 1.1, '24x7': 1.35 })[coverage];

export function estimateManagedSecurity(input: ManagedSecurityQuickInput): ManagedSecurityQuickResult {
  const fteFactor = ftePerSeat(input.coverage, 44, input.shrinkagePercent);
  const laborPerFte = monthlyLaborCost(input.analystLabor, input.coverage);
  const lines: ManagedServiceLine[] = [];
  const cm = coverageMultiplier(input.coverage);
  const seatsFor = (units: number, perSeat: number) => {
    const raw = units / Math.max(1, perSeat);
    return input.dedicatedTeam ? Math.max(1, Math.ceil(raw)) : raw;
  };

  const pushLine = (line: Omit<ManagedServiceLine, 'price' | 'pricePerUnit'>) => {
    const price = priceFromCost(line.monthlyCost, input.commercial).price;
    lines.push({ ...line, price, pricePerUnit: line.units > 0 ? price / line.units : 0 });
  };

  if (input.nocEnabled && input.devices > 0) {
    const seats = seatsFor(input.devices, NOC_DEVICES_PER_SEAT[input.dedicatedTeam ? 'dedicated' : 'shared'][input.tier]);
    const fte = seats * fteFactor;
    const laborCost = fte * laborPerFte;
    const toolCost = input.devices * input.nocToolPerDevice;
    const band = MARKET_BANDS.nocPerDevice[input.tier];
    pushLine({
      key: 'noc', label: 'NOC', unitLabel: 'dispositivo', units: input.devices, seats, fte,
      laborCost, toolCost, monthlyCost: laborCost + toolCost,
      marketBand: [band[0] * cm, band[1] * cm],
    });
  }

  if (input.socEnabled) {
    const assets = input.endpoints + input.servers;
    const units = assets + input.identities;
    if (units > 0) {
      const seats = seatsFor(assets, input.socAssetsPerSeat);
      const fte = seats * fteFactor;
      const laborCost = fte * laborPerFte;
      // Servidores pesam ~3x um endpoint em licença/telemetria; identidades ~0,2x.
      const toolCost = input.edrPerEndpoint * (input.endpoints + input.servers * 3 + input.identities * 0.2);
      pushLine({
        key: 'soc', label: 'SOC / MDR', unitLabel: 'ativo', units, seats, fte,
        laborCost, toolCost, monthlyCost: laborCost + toolCost,
        marketBand: [MARKET_BANDS.socPerAsset[0] * cm, MARKET_BANDS.socPerAsset[1] * cm],
      });
    }
  }

  if (input.siemEnabled && input.gbPerDay > 0) {
    const seats = seatsFor(input.gbPerDay, input.siemGbPerSeat);
    // Engenharia de SIEM (regras, parsers, tuning) é horário comercial; triagem fica no SOC.
    const fte = seats * ftePerSeat('8x5', 44, input.shrinkagePercent);
    const laborCost = fte * monthlyLaborCost(input.analystLabor, '8x5') * 1.25;
    const toolCost = input.gbPerDay * input.siemPerGbDay;
    pushLine({
      key: 'siem', label: 'SIEM', unitLabel: 'GB/dia', units: input.gbPerDay, seats, fte,
      laborCost, toolCost, monthlyCost: laborCost + toolCost,
      marketBand: MARKET_BANDS.siemPerGbDay,
    });
  }

  const monthlyCost = lines.reduce((sum, line) => sum + line.monthlyCost, 0);
  const pricing = priceFromCost(monthlyCost, input.commercial);
  return {
    lines,
    totalFte: lines.reduce((sum, line) => sum + line.fte, 0),
    monthlyCost,
    pricing,
    annualContract: pricing.price * 12,
    totalContract: pricing.price * Math.max(1, input.contractMonths) + input.onboardingFee,
    onboardingFee: input.onboardingFee,
  };
}

/* ------------------------------------------------------------------ */
/* Outsourcing de impressão (MPS)                                      */
/* ------------------------------------------------------------------ */

/**
 * Rendimento real de um suprimento: o rendimento declarado pelo fabricante
 * segue a ISO/IEC 19752 (mono) e 19798 (cor) a 5% de cobertura. Com cobertura
 * real maior, o rendimento cai proporcionalmente.
 */
export function adjustedYield(isoYieldPages: number, coveragePercent: number): number {
  if (isoYieldPages <= 0) return 0;
  const coverage = Math.max(1, coveragePercent);
  return isoYieldPages * (5 / coverage);
}

export function pmt(principal: number, monthlyRatePercent: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const rate = monthlyRatePercent / 100;
  if (rate === 0) return principal / months;
  return (principal * rate) / (1 - Math.pow(1 + rate, -months));
}

export interface PrintQuickInput {
  devices: number;
  colorDevices: number;
  equipmentCost: number;
  colorEquipmentCost: number;
  termMonths: number;
  monthlyRatePercent: number;
  /** Valor residual ao fim do contrato, % do custo do equipamento. */
  residualPercent: number;
  monoPages: number;
  colorPages: number;
  coveragePercent: number;
  monoTonerCost: number;
  monoTonerYield: number;
  /** Custo somado dos toners C+M+Y. */
  colorTonerCost: number;
  /** Rendimento ISO de cada toner colorido. */
  colorTonerYield: number;
  /** Cilindro/fusor/kit de manutenção por página. */
  partsPerPage: number;
  /** Papel por folha (0 se o cliente fornece). */
  paperPerPage: number;
  /** Assistência técnica, logística e software de bilhetagem por equipamento/mês. */
  servicePerDevice: number;
  /** Prêmio sobre o preço da página excedente (mercado: 0–20%). */
  overagePremiumPercent: number;
  commercial: CommercialInputs;
}

export interface PrintQuickResult {
  monoCpp: number;
  colorCpp: number;
  equipmentMonthly: number;
  serviceMonthly: number;
  suppliesMonthly: number;
  monthlyCost: number;
  /** Modelo 1: locação fixa + clique por página. */
  rentalPerDevice: number;
  rentalTotal: number;
  clickPriceMono: number;
  clickPriceColor: number;
  /** Modelo 2: franquia (volume contratado) + excedente. */
  franchiseMonthly: number;
  franchiseMonoPages: number;
  franchiseColorPages: number;
  overagePriceMono: number;
  overagePriceColor: number;
  /** Preço médio por página "all-in" (tudo dividido pelo volume). */
  allInPerPage: number;
  pricing: PriceBuildUp;
  breakEvenMonths: number;
}

export function estimatePrintOutsourcing(input: PrintQuickInput): PrintQuickResult {
  const monoYield = adjustedYield(input.monoTonerYield, input.coveragePercent);
  const colorYield = adjustedYield(input.colorTonerYield, input.coveragePercent);
  const monoToner = monoYield > 0 ? input.monoTonerCost / monoYield : 0;
  const colorToner = colorYield > 0 ? input.colorTonerCost / colorYield : 0;
  const monoCpp = monoToner + input.partsPerPage + input.paperPerPage;
  // Página colorida consome os 3 toners de cor + preto.
  const colorCpp = monoToner + colorToner + input.partsPerPage * 1.5 + input.paperPerPage;

  const monoDevices = Math.max(0, input.devices - input.colorDevices);
  const financed = (cost: number) => pmt(cost * (1 - input.residualPercent / 100), input.monthlyRatePercent, input.termMonths)
    + (cost * (input.residualPercent / 100) * (input.monthlyRatePercent / 100));
  const equipmentMonthly = monoDevices * financed(input.equipmentCost) + input.colorDevices * financed(input.colorEquipmentCost);
  const serviceMonthly = input.devices * input.servicePerDevice;
  const suppliesMonthly = input.monoPages * monoCpp + input.colorPages * colorCpp;
  const monthlyCost = equipmentMonthly + serviceMonthly + suppliesMonthly;

  const toPrice = (cost: number) => priceFromCost(cost, input.commercial).price;
  const pricing = priceFromCost(monthlyCost, input.commercial);
  const rentalTotal = toPrice(equipmentMonthly + serviceMonthly);
  const clickPriceMono = toPrice(monoCpp);
  const clickPriceColor = toPrice(colorCpp);
  const premium = 1 + input.overagePremiumPercent / 100;
  const totalPages = input.monoPages + input.colorPages;
  const capex = monoDevices * input.equipmentCost + input.colorDevices * input.colorEquipmentCost;
  const monthlyContribution = pricing.price - pricing.taxes - pricing.commission - suppliesMonthly - serviceMonthly;

  return {
    monoCpp,
    colorCpp,
    equipmentMonthly,
    serviceMonthly,
    suppliesMonthly,
    monthlyCost,
    rentalPerDevice: input.devices > 0 ? rentalTotal / input.devices : 0,
    rentalTotal,
    clickPriceMono,
    clickPriceColor,
    franchiseMonthly: pricing.price,
    franchiseMonoPages: input.monoPages,
    franchiseColorPages: input.colorPages,
    overagePriceMono: clickPriceMono * premium,
    overagePriceColor: clickPriceColor * premium,
    allInPerPage: totalPages > 0 ? pricing.price / totalPages : 0,
    pricing,
    breakEvenMonths: monthlyContribution > 0 ? capex / monthlyContribution : 0,
  };
}
