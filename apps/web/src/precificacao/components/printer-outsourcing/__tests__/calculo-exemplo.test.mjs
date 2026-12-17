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
const impostoRate = (0.65 + 3 + 4.8 + 2.88) / 100; // presumido locação: pis+cofins+irpj(15%×32%)+csll(9%×32%), sem ICMS/ISS
const divisor = 1 - margemRate - comissaoRate - operacionalRate - impostoRate;
close(divisor, 0.5267, 'divisor markup');

const mensalizar = (prazo) => {
  const pmt =
    (custoAquisicao * taxaFinanceira) /
    (1 - Math.pow(1 + taxaFinanceira, -prazo));
  return divisor > 0 ? pmt / divisor : pmt;
};
close(mensalizar(36), 77.91242210896793, 'locação mensal 36m');
close(mensalizar(36) * 36, 2804.8471959228455, 'total contrato 36m');
close(custoAquisicao / mensalizar(36), 15.401908547030997, 'payback meses 36m');
close(
  ((mensalizar(36) * 36 - custoAquisicao) / custoAquisicao) * 100,
  133.73726632690378,
  'ROI % 36m',
);
close(mensalizar(12), 204.60817795317632, 'locação mensal 12m');
close(custoAquisicao / divisor, 2278.336814125688, 'preço venda sugerido');

const custoPaginaMono = 180 / 2300;
close(custoPaginaMono, 0.0782608695652174, 'custo página mono (toner)');

// Item de catálogo com volume: locação fixa + suprimentos por página COM mark-up
// (atualizarItem: custoMensal = valorMensalLocacao + (custoPagina / divisor) * volume)
close(
  mensalizar(36) + (custoPaginaMono / divisor) * 2000,
  375.0867891688403,
  'mensal catálogo c/ 2000 pág/mês',
);

// --- Item manual (adicionarItemManual): P&B, 2000 pág/mês, 36 meses ---
const custoUnitario = 0.08 / divisor; // custosBase["Preto e Branco"] com mark-up
close(2000 * custoUnitario, 160 / 0.5267, 'item manual mensal');
close(2000 * custoUnitario * 36, 5760 / 0.5267, 'item manual total contrato');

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
