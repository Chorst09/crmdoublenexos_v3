// Rodar: npx tsx --tsconfig apps/web/tsconfig.pricing-tests.json --test apps/web/src/precificacao/lib/pricing/__tests__/pricing.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effectiveServiceTaxRates, effectiveRentalTaxRates } from '../tax-rates';
import { agentsForTarget, serviceLevel, erlangCProbability } from '../erlang';
import {
  priceFromCost, ftePerSeat, adjustedYield, estimateServiceDesk,
  estimateManagedSecurity, estimatePrintOutsourcing, monthlyLaborCost,
} from '../quick-estimates';

const presumido = { type: 'presumido', pis: 0.65, cofins: 3, irpj: 15, csll: 9, icms: 18, iss: 5, basePresuncaoServico: 32 };
const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('Presumido serviços = 16,33% (sem ICMS, IRPJ/CSLL na base de 32%)', () => {
  const r = effectiveServiceTaxRates(presumido);
  close(r.irpj, 4.8); close(r.csll, 2.88); close(r.icms, 0); close(r.total, 16.33);
});

test('Presumido locação = 11,33% (sem ISS e sem ICMS)', () => {
  close(effectiveRentalTaxRates(presumido).total, 11.33);
});

test('Simples usa Anexo III para serviços', () => {
  close(effectiveServiceTaxRates({ type: 'simples', anexoI: 8, anexoIII: 11.2 } as any).total, 11.2);
});

test('Adicional de IRPJ aparece acima de R$ 20 mil de lucro presumido', () => {
  const r = effectiveServiceTaxRates(presumido, { monthlyRevenue: 100000 });
  // lucro presumido 32.000 → excedente 12.000 × 10% = 1.200 → 1,2% da receita
  close(r.irpj, 6.0);
});

test('Erlang C: caso clássico 100 chamadas/h, AHT 180 s, 80/20', () => {
  const r = agentsForTarget({ contactsPerHour: 100, ahtSeconds: 180, serviceLevelTarget: 0.8, targetAnswerSeconds: 20 });
  assert.equal(r.erlangs, 5);
  assert.equal(r.agents, 8);
  assert.ok(serviceLevel(7, 5, 180, 20) < 0.8 || 5 / 7 > 0.85);
  close(erlangCProbability(5, 5), 1);
});

test('FTE por posição 24x7 ≈ 5,1 com shrinkage de 25% e 44h', () => {
  close(ftePerSeat('24x7', 44, 25), 168 / 33);
});

test('Preço pelo divisor', () => {
  const p = priceFromCost(1000, { taxRatePercent: 16.33, marginPercent: 20, commissionPercent: 3.67 });
  close(p.price, 1000 / 0.6); assert.equal(p.invalid, false);
  assert.equal(priceFromCost(1000, { taxRatePercent: 60, marginPercent: 40, commissionPercent: 0 }).invalid, true);
});

test('Rendimento ajustado à cobertura', () => {
  close(adjustedYield(10000, 5), 10000); close(adjustedYield(10000, 10), 5000);
});

test('Custo de mão de obra inclui encargos e adicional noturno no 24x7', () => {
  close(monthlyLaborCost({ salary: 3000, chargesPercent: 70, benefits: 800 }, '8x5'), 3000 * 1.7 + 800);
  assert.ok(monthlyLaborCost({ salary: 3000, chargesPercent: 70, benefits: 800 }, '24x7') > 3000 * 1.7 + 800);
});

test('Service Desk: 1.000 usuários 8x5 gera escala coerente', () => {
  const labor = { salary: 2800, chargesPercent: 70, benefits: 900 };
  const r = estimateServiceDesk({
    users: 1000, ticketsPerUserMonth: 0.8, n1AhtMinutes: 10, n1ResolutionPercent: 70, n2EffortMinutes: 45,
    coverage: '8x5', serviceLevelPercent: 80, answerSeconds: 60, peakHourPercent: 15, shrinkagePercent: 25,
    n1WeeklyHours: 44, n1Labor: labor, n2Labor: { ...labor, salary: 4500 }, supervisorLabor: { ...labor, salary: 6500 },
    agentsPerSupervisor: 12, toolsPerUser: 4, commercial: { taxRatePercent: 16.33, marginPercent: 15, commissionPercent: 3 },
  });
  assert.equal(r.ticketsPerMonth, 800);
  assert.ok(r.n1Fte >= 2 && r.n1Fte <= 6, `n1 ${r.n1Fte}`);
  assert.ok(r.n2Fte >= 1);
  assert.ok(r.pricePerUser > 0 && r.pricing.price > r.monthlyCost);
});

test('NOC/SOC/SIEM: linhas e preço', () => {
  const r = estimateManagedSecurity({
    coverage: '24x7', tier: 'standard', shrinkagePercent: 25, dedicatedTeam: false,
    nocEnabled: true, devices: 300, nocToolPerDevice: 6,
    socEnabled: true, endpoints: 500, servers: 40, identities: 600, edrPerEndpoint: 28, socAssetsPerSeat: 1500,
    siemEnabled: true, gbPerDay: 20, siemPerGbDay: 450, siemGbPerSeat: 50,
    analystLabor: { salary: 5500, chargesPercent: 70, benefits: 1000 }, onboardingFee: 15000, contractMonths: 36,
    commercial: { taxRatePercent: 16.33, marginPercent: 20, commissionPercent: 3 },
  });
  assert.deepEqual(r.lines.map((l) => l.key), ['noc', 'soc', 'siem']);
  close(r.lines.reduce((s, l) => s + l.monthlyCost, 0), r.monthlyCost);
  assert.ok(r.pricing.price > r.monthlyCost);
});

test('Impressão: CPP, clique e franquia', () => {
  const r = estimatePrintOutsourcing({
    devices: 10, colorDevices: 2, equipmentCost: 2500, colorEquipmentCost: 6000, termMonths: 36, monthlyRatePercent: 1.17,
    residualPercent: 0, monoPages: 20000, colorPages: 2000, coveragePercent: 5,
    monoTonerCost: 180, monoTonerYield: 2300, colorTonerCost: 900, colorTonerYield: 2300,
    partsPerPage: 0.01, paperPerPage: 0, servicePerDevice: 35, overagePremiumPercent: 10,
    commercial: { taxRatePercent: 11.33, marginPercent: 20, commissionPercent: 3 },
  });
  close(r.monoCpp, 180 / 2300 + 0.01);
  assert.ok(r.clickPriceMono > r.monoCpp);
  close(r.overagePriceMono, r.clickPriceMono * 1.1);
  close(r.franchiseMonthly, r.pricing.price);
});

import { mapCrmRegimes, mapCrmLabor } from '../../stores/configuration-store';

test('Regimes das Configurações Gerais do CRM viram regimes das calculadoras', () => {
  const regimes = mapCrmRegimes([
    { id: 'LUCRO_PRESUMIDO', nome: 'Lucro Presumido', pis: 0.65, cofins: 3, csll: 9, irpj: 15, icms: 18, iss: 5, basePresuncaoServico: 32, ativo: true },
    { id: 'SIMPLES_NACIONAL', nome: 'Simples Nacional', anexoI: 8, anexoIII: 11.2 },
    { id: 'REFORMA_TRANSICAO_2026', nome: 'Reforma Tributária - Transição 2026', pis: 0.65, cofins: 3, csll: 9, irpj: 15, iss: 5, cbs: 0.9, ibs: 0.1, usaReforma: true, basePresuncaoServico: 32 },
    { id: 'REFORMA_IVA_REFERENCIAL', nome: 'Reforma Tributária - IVA Referencial', csll: 9, irpj: 15, cbs: 8.5, ibs: 18.5, iva: 27, usaReforma: true, basePresuncaoServico: 32 },
  ]);
  assert.deepEqual(regimes.map((r) => r.type), ['presumido', 'simples', 'presumido', 'iva']);
  close(effectiveServiceTaxRates(regimes[0]).total, 16.33);
  close(effectiveServiceTaxRates(regimes[1]).total, 11.2);
  close(effectiveServiceTaxRates(regimes[2]).total, 16.33);
  close(effectiveServiceTaxRates(regimes[3]).total, 27 + 4.8 + 2.88);
  assert.equal(regimes[0].active, true);
});

test('Mão de obra do CRM: encargos somados e benefícios por pessoa', () => {
  const labor = mapCrmLabor({ maoDeObra: {
    encargos: { ferias: 8.33, tercoFerias: 2.78, decimoTerceiro: 8.33, inssBase: 20, inssSistemaS: 7.8, inssFerias13: 1.52, fgts: 8, fgtsFerias13: 1.56, multaFgts: 1.91, outros: 1 },
    beneficios: { valeTransporte: 200, planoSaude: 300, alimentacao: 550 },
  } });
  close(labor!.chargesPercent, 61.23);
  close(labor!.benefits, 1050);
});

import { ServiceDeskCalculationEngine } from '../../services/service-desk-calculation-engine';

test('Service Desk: preço cobre impostos sobre a receita (markup divisor)', () => {
  const engine = new ServiceDeskCalculationEngine();
  const taxes = { region: 'PR', icms: 0, pis: 0.65, cofins: 3, iss: 5, ir: 4.8, csll: 2.88, customTaxes: [] } as any;
  const rate = engine.effectiveTaxRate(taxes);
  close(rate, 16.33, 1e-6);
  const cost = 118148;
  const { totalPrice, netMargin } = engine.calculateMargins(cost, { type: 'percentage', value: 20 } as any, [], rate);
  close(totalPrice, cost / (1 - 0.20 - 0.1633), 1e-6);
  close(netMargin, 20, 1e-6);
  // Lucro líquido = preço - custo - impostos = 20% do preço
  close(totalPrice - cost - totalPrice * rate / 100, totalPrice * 0.20, 1e-6);
  // Sem alíquota, mantém a fórmula antiga
  close(engine.calculateMargins(cost, { type: 'percentage', value: 20 } as any).totalPrice, cost / 0.8, 1e-6);
});
