// Teste de cálculo — caso de exemplo extraído do código-fonte portado.
// Rodar: node __tests__/calculo-exemplo.test.mjs
//
// Entradas (dados de exemplo de PrinterOutsourcingModule.tsx):
//   Impressora id "1": HP LaserJet Pro M404n, Laser P&B,
//     custoAquisicao 1200, vidaUtilPaginas 100000, consumoEnergia 15,
//     custoManutencaoMensal 25.
//   Suprimento id "1": Toner P&B, custoUnitario 180, rendimentoPaginas 2300.
// Defaults (adapters/configuration-store.ts + adapters/tax-regimes.ts):
//   margemPadrao 25, comissaoVenda 3, custosOperacionais 8,
//   taxaFinanceiraMensal 1.17, custosBase "Preto e Branco" 0.08;
//   regime ativo Lucro Presumido: icms 18, pis 0.65, cofins 3.
// Fórmulas transcritas de PrinterCalculatorModule.calcularPrecificacaoCatalogo,
// CostCalculationModule.calculateCostPerPage e adicionarItemManual.
// (As fórmulas vivem dentro dos componentes; este teste fixa os valores
// esperados para detectar divergência em portes futuros.)
import assert from 'node:assert';

const close = (actual, expected, label) => {
  assert.ok(
    Math.abs(actual - expected) < 1e-9,
    `${label}: esperado ${expected}, obtido ${actual}`,
  );
  console.log(`ok ${label} = ${actual}`);
};

// --- Precificação de catálogo (calcularPrecificacaoCatalogo) ---
const custoAquisicao = 1200;
const taxaFinanceira = 1.17 / 100;
const margemRate = 25 / 100;
const comissaoRate = 3 / 100;
const operacionalRate = 8 / 100;
const impostoRate = (18 + 0.65 + 3 + 1.2) / 100; // presumido: icms+pis+cofins+1.2
const divisor = 1 - margemRate - comissaoRate - operacionalRate - impostoRate;
close(divisor, 0.4115, 'divisor markup');

const mensalizar = (prazo) => {
  const pmt =
    (custoAquisicao * taxaFinanceira) /
    (1 - Math.pow(1 + taxaFinanceira, -prazo));
  return divisor > 0 ? pmt / divisor : pmt;
};
close(mensalizar(36), 99.7241135475, 'locação mensal 36m');
close(mensalizar(36) * 36, 3590.0680877098, 'total contrato 36m');
close(custoAquisicao / mensalizar(36), 12.033197963, 'payback meses 36m');
close(
  ((mensalizar(36) * 36 - custoAquisicao) / custoAquisicao) * 100,
  199.1723406425,
  'ROI % 36m',
);
close(mensalizar(12), 261.8885232757, 'locação mensal 12m');
close(custoAquisicao / divisor, 2916.160388821385, 'preço venda sugerido');

const custoPaginaMono = 180 / 2300;
close(custoPaginaMono, 0.0782608695652174, 'custo página mono (toner)');

// Item de catálogo com volume: locação fixa + suprimentos por página
// (atualizarItem: custoMensal = valorMensalLocacao + custoPagina * volume)
close(
  mensalizar(36) + custoPaginaMono * 2000,
  256.24585267792787,
  'mensal catálogo c/ 2000 pág/mês',
);

// --- Item manual (adicionarItemManual): P&B, 2000 pág/mês, 36 meses ---
const custoUnitario = 0.08; // custosBase["Preto e Branco"]
close(2000 * custoUnitario, 160, 'item manual mensal');
close(2000 * custoUnitario * 36, 5760, 'item manual total contrato');

// --- Custo por página (CostCalculationModule, energia R$ 0,65/kWh) ---
const custoTonerPB = 180 / 2300;
const custoManutencaoPagina = (25 * 12 * 5) / 100000;
const custoEnergiaPagina = (15 * 0.65) / 2000;
const custoDepreciacaoPagina = 1200 / 100000;
close(
  custoTonerPB + custoManutencaoPagina + custoEnergiaPagina + custoDepreciacaoPagina,
  0.1101358695652174,
  'custo total por página P&B',
);

console.log('Todos os cálculos conferem.');
