# Porte: Calculadora Outsourcing de Impressão (SistemaPre_Dev → CRM staging)

Data: 2026-12-17. Fonte (Mac do Carlos):
`SistemaPre_Dev/src/components/printer-outsourcing/` (+ dependências alcançáveis).
Destino: `apps/web/src/precificacao/components/printer-outsourcing/`
(alias `@` → `src/precificacao`; `@/components/ui/*` mantido como está).

## Entry real

`PrinterModuleWrapper` → (landing) → dados do cliente
(`ProposalClientDataForm`) → `PrinterOutsourcingModule` → abas:
`PrinterCalculatorModule` (calculadora; usa `ManualCalculationModal`),
`PrinterManagementModule`, `SupplyManagementModule`,
`CostCalculationModule`, `PrinterPricingModule` e Config.
Exportado em `index.ts`: `PrinterModuleWrapper` (entry),
`PrinterOutsourcingModule`, `PrinterCalculatorModule`.

## Arquivos no staging

Módulo (porte fiel; diff vs. fonte só em imports, `"use client"` removido e
a troca do painel de configuração — fórmulas byte a byte idênticas):
`PrinterModuleWrapper.tsx` (adaptado, ver abaixo),
`PrinterOutsourcingModule.tsx`, `PrinterCalculatorModule.tsx` (98 KB),
`ManualCalculationModal.tsx` (82 KB), `PrinterPricingModule.tsx`,
`CostCalculationModule.tsx`, `PrinterManagementModule.tsx`,
`SupplyManagementModule.tsx`, `types.ts` (idêntico), `index.ts`.

Adapters locais (`adapters/`, substituem dependências externas ao módulo):
- `configuration-store.ts` — store de configuração sem zustand
  (`useSyncExternalStore`), mesmos defaults e mesma chave/formato de
  localStorage (`it-pricing-configuration`, `{state, version:2}`).
- `tax-regimes.ts` — tabela `initialTaxRegimes` portada da fonte.
- `ProposalClientDataForm.tsx` — portado da fonte (só ui/lucide).
- `proposalClientDataMapper.ts` — portado da fonte.
- `ProposalClientForm.tsx` — portado; `react-hook-form`/`zod` substituídos
  por estado controlado com os mesmos campos/mensagens de validação.
- `use-pricing-integration.ts` — fallback local (ver Backend).
- `use-proposal-editing.ts` — fallback local (ver Backend).
- `pdf.tsx` — tipos/mappers + gerador de PDF simples válido +
  `ProposalConfirmation` + `blobToBase64`/`storePDF` locais.
- `OutsourcingConfigPanel.tsx` — painel só com os parâmetros que a
  calculadora usa (margem/comissão/operacional/taxa financeira/custos
  base/regime), gravando na mesma store.

Teste: `__tests__/calculo-exemplo.test.mjs` (node, sem dependências).

## Exclusões (documentadas)

- `PrinterLandingPage.tsx` + `@/components/shared/ModuleLauncher` —
  landing, sem cálculo. Wrapper começa em `client-data`; view `landing`
  gravada é mapeada para `client-data`. Também removida a escrita de
  `sistema-pre-active-tab` (shell do SistemaPre).
- `@/components/it-pricing/ConfigurationModule` (58 KB) — configurações
  gerais de TI; substituído por `OutsourcingConfigPanel`. Ficaram de fora
  custos/despesas, mão de obra, dados da empresa, ICMS interestadual e
  configs NOC/Service Desk (não usados por este módulo).
- Gerador de PDF completo do SistemaPre
  (`pdf-generation/*`, `lib/pdf/*`, `lib/services/pdf-storage-service`) —
  substituído por PDF simples local em `adapters/pdf.tsx`.
- `QuoteContext`/`use-quote-integration`/`proposalStorage`/`use-toast` —
  substituídos pelos fallbacks locais dos adapters.
- `zustand`, `react-hook-form`, `zod` — não exigidos no CRM.
- `node_modules`, `.env`/credenciais — não acessados.

## Dependências / backend

Nos arquivos do módulo e nas dependências baixadas **não há** `fetch`,
`/api/`, Firebase nem `next/*`: no SistemaPre tudo já era local
(localStorage/estado). Persistências locais mantidas:
`it-pricing-configuration` (config), `printer-module-view`,
`printer-module-client-data`, `editingOutsourcingProposal` (leitura na
calculadora, como na fonte).

**Backend pendente (sinalizado no código com `console.warn` e na tela de
confirmação):** criar orçamento, editar proposta e gravar PDF usam fallback
local — `printer-outsourcing-quotes` e `printer-outsourcing-pdf-<id>` no
localStorage. Ligar à API de orçamentos/propostas do CRM quando houver
endpoint; os adapters são o ponto único de troca. Configurações idem
(endpoint de configurações da empresa).

Observação da fonte: `PrinterPricingModule` desestrutura
`getOutsourcingTaxRegime`, que não existe na store original (seria
`undefined`, sem uso posterior); o adapter implementa a função com a
semântica de `getRegimeForModule(outsourcingConfig)`.

Pressuposto do destino: existem em `src/precificacao/components/ui`:
badge, button, card, dialog, input, label, select, separator, switch,
tabs, textarea (shadcn), além de `react` e `lucide-react`.

## Validação

- Sintaxe: `esbuild` OK nos 19 arquivos `.ts/.tsx`.
- Bundle: `esbuild index.ts --bundle` (externals react/lucide/`@/*`) OK —
  todos os imports relativos resolvem.
- Diff fonte × staging: só imports/`"use client"`/painel de configuração.
- Cálculo: `node __tests__/calculo-exemplo.test.mjs` — caso extraído do
  código (HP LaserJet Pro M404n, aquisição R$ 1.200, toner R$ 180/2.300
  pág; defaults margem 25%, comissão 3%, operacional 8%, taxa 1,17%/mês;
  regime ativo Lucro Presumido ICMS 18 + PIS 0,65 + COFINS 3 + 1,2):
  divisor 0,4115; locação 36m R$ 99,7241/mês, total R$ 3.590,07,
  payback 12,03 meses, ROI 199,17%; custo/página mono R$ 0,07826087;
  mensal com 2.000 pág/mês R$ 256,25; item manual P&B 2.000 pág/mês
  R$ 160/mês (R$ 5.760/36m); custo total/página P&B R$ 0,11013587.
  Todos conferem (tolerância 1e-9).

Não validado: renderização no apps/web real (ui do CRM e integração na
tela de Calculadoras ficam para a etapa de integração).
