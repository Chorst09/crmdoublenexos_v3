# Porte Service Desk Pricing — SistemaPre_Dev → CRM (staging)

Fonte (Mac do Carlos): `SistemaPre_Dev/src/components/service-desk-pricing/` +
`src/lib/services/service-desk-calculation-engine.ts` (+ teste, só validação) e
`src/lib/utils/service-desk-calculations.ts`. Baixado via `files.upload`,
seguindo imports a partir de `ServiceDeskPricingSystem.tsx`. Sem tocar no GitHub.
Fórmulas fiéis ao original (engine e abas sem alteração de regra).

## Arquivos no staging (51)

Raiz: `stage/apps/web/src/precificacao/` (alias `@` → `src/precificacao`).

- `components/service-desk-pricing/` (21): `ServiceDeskPricingSystem.tsx` (entry),
  `tabs/` 11 abas do fluxo (Data, Team=`TeamTabModuleNew`, Scale, Taxes, Variables,
  OtherCosts, Budget, Forecast, Result, Negotiation, FinalAnalysis) +
  `DataTabModule.module.css`, `navigation/` (TabNavigation, SimpleTabButton,
  ValidationTransition, ProgressIndicator, NavigationControls, Breadcrumbs),
  `positions/JobPositionsManager.tsx`, `ui/AnimationsAndTransitions.tsx`.
- `lib/types/` (7): service-desk-pricing, service-desk, tax-regimes, costs-expenses,
  labor-costs, company-data, pricing.
- `lib/services/` (10): service-desk-calculation-engine, service-desk-data-manager,
  service-desk-validation-engine, enhanced-validation-engine, service-desk-dimensioning,
  budget-comparison-service, forecast-service, negotiation-version-service,
  tax-template-service, cost-template-service.
- `lib/utils/` (9): lazy-loading, calculation-cache, debounce, service-desk-calculations,
  memory-optimization, storage-helper, id, labor-costs, cost-normalization.
- `lib/constants/service-desk.ts`, `lib/stores/configuration-store.ts` (zustand/persist,
  regimes tributários usados pela aba Taxes).
- `hooks/` (2): use-service-desk-navigation, use-job-positions.

Obs.: `lib/utils/service-desk-calculations.ts` não é importado pelo fluxo do entry;
foi incluído porque foi pedido explicitamente (deps: types/service-desk +
constants/service-desk). `lib/types/*`, `lib/stores/configuration-store.ts` e
`lib/utils/id.ts` são caminhos compartilháveis com as outras calculadoras do staging —
conferir se a cópia final é a mesma antes de integrar.

## Exclusões (não portados)

Do módulo original (~81 arquivos), fora do fluxo de cálculo:

- `help/` (IntegratedHelpSystem, TabGuides), `ui/TooltipsAndHelp`, `ui/GuidedTour`,
  `ui/ServiceDeskTours` (tours/help), `documentation/DocumentationSystem`.
- `analytics/AnalyticsDashboard` + `lib/services/service-desk-analytics-service`
  (inclusive as chamadas `track*` no entry).
- `export/*` (UnifiedExportInterface, ExportDialog, ScheduledReportsManager,
  TemplateManager de export) e a aba **Relatórios** (`tabs/ReportsTabModule` +
  `reports/ReportGenerator|ReportsList` + `hooks/use-report-generation`): removida do
  `TAB_CONFIG` e do `lazy-loading` — restam 11 abas.
- `templates/*` (TemplateManager, TemplateApplicationDialog) +
  `lib/services/service-desk-template-service` + `lib/types/service-desk-templates`.
  Atenção: presets de impostos/custos **dentro** das abas Taxes/OtherCosts
  (tax-template-service/cost-template-service, localStorage) foram mantidos — são
  configuração de cálculo, não o gerenciador de templates do entry.
- `projects/ProjectList`, `dashboard/SystemDashboard`, `validation/*` (ValidatedInput,
  ValidationFeedback — não importados pelo fluxo), `error/ServiceDeskErrorBoundary`,
  `components/MemoryOptimizedTeamList`, `ServiceDeskModuleWrapper`,
  `ServiceDeskLandingPage`, `tabs/TeamTabModule.tsx` (antigo; o fluxo usa o `New`),
  docs `.md` das abas e todos os testes (teste do engine usado só para validar).
- `employees/EmployeeRegistryManager` (cadastro de funcionários do entry; o
  `positions/JobPositionsManager` da aba Equipe foi mantido).
- Export/PDF/orçamentos do entry e das abas: botões "Gerar Proposta PDF",
  "Salvar em Orçamentos", "Exportar", "Templates", "Analytics", "Docs",
  "Funcionários", ajuda; handlers `handleSaveToQuotes`/`handleGenerateProposalPDF`;
  `lib/services/service-desk-pdf-integration`, `pdf-storage-service`,
  `report-export-service`, `hooks/use-pricing-integration`,
  `components/shared/ProposalClientDataForm|proposalClientDataMapper`.
  Na aba Result: botões/diálogos de exportação e agendamento removidos.
  Na aba FinalAnalysis: botões/diálogo de PDF removidos (dashboard/KPIs intactos).
  Props `onNavigateToQuotes`/`onNavigateToProposals` mantidas na interface, sem uso.
  `proposalClientData` continua aceito: tipo local `ProposalClientData` exportado do
  entry com os campos usados (companyName, clientName, cnpj, clientEmail, clientPhone,
  address, projectName, projectDescription).

## Adaptações

- Removida a diretiva `'use client'` (Next) de todos os arquivos; nenhum `next/*`,
  firebase ou `process.env` restou. Imports `@/...` mantidos (alias do CRM resolve
  para `src/precificacao`).
- `lib/utils/id.ts`: pacote `uuid` trocado por `crypto.randomUUID()` (mesmo formato v4).
- Entry: −543/+23 linhas (exclusões acima); badge "Integrado com PDF" removido.
  Persistência de aba ativa em localStorage mantida como no original
  (`service-desk-active-pricing-tab`, `sistema-pre-active-tab`, `service-desk-module-view`).

## Dependência de backend / API

1. **Cargos (`/api/job-positions`)** — o original fazia CRUD via fetch no backend
   próprio (Prisma). **Fallback local**: `hooks/use-job-positions.ts` persiste em
   localStorage (`service-desk-job-positions`), semeado com os `DEFAULT_POSITIONS`
   que já existiam em `positions/JobPositionsManager.tsx`, ids `pos-1..pos-5`
   (N1 R$ 1.780/6h R$ 1.580, N2 R$ 2.880, N3 R$ 7.380, Líder R$ 5.200,
   Coordenador R$ 9.800) — ids assumidos por Data/Team/entry. Mesma assinatura do hook;
   para ligar na API do CRM, trocar load/save internos.
2. **Persistência do projeto (Prisma)** — `service-desk-data-manager` importava
   `@/lib/prisma` e `prisma-data-service`, usados só quando `userId` era passado
   (o entry nunca passava). Removidos; restou o caminho que já era o real:
   IndexedDB (`ServiceDeskPricingDB`) + localStorage
   (`service-desk-pricing-data-<id>`, `service-desk-pricing-current-project-id`).
   `userId` mantido na assinatura e ignorado, com comentário no código.
3. Restante é local: localStorage em tax/cost templates, negotiation versions,
   orçamentos anteriores (Budget), escala gerada (Team) e configuration-store
   (zustand persist `it-pricing-configuration`). Nenhum outro `fetch`.

## Dependências esperadas no apps/web

- `@/components/ui/*` existentes: alert, badge, button, calendar, card, checkbox,
  dialog, input, label, popover, progress, scroll-area, select, separator, slider,
  switch, tabs, textarea; e `@/lib/utils` (`cn`). ⚠️ `Card` é usado
  9× — conferir se o `ui/card` do CRM suporta essa variant (senão, erro de TS nos
  arquivos sem `@ts-nocheck`).
- Pacotes: react, lucide-react, recharts (Result/Negotiation/FinalAnalysis),
  date-fns (Data/OtherCosts), framer-motion (AnimationsAndTransitions),
  zustand (configuration-store). Sem `uuid`.

## Validação

- esbuild: bundle do entry com alias `@`→precificacao (ui/`@/lib/utils`/pacotes como
  external) OK — 48 arquivos no grafo, 920 KB; `service-desk-calculations.ts` isolado OK.
  Não foi rodado `tsc` (sem o projeto apps/web neste staging); arquivos com
  `@ts-nocheck` no original mantiveram a diretiva.
- Teste original do engine (`service-desk-calculation-engine.test.ts`, 24 testes)
  rodado com vitest contra o engine original e contra o portado: **24/24 nos dois**.
- Exemplo numérico original × portado (idêntico): equipe 2×N1 (R$ 1.780) + 1×N2
  (R$ 2.880), benefícios do teste (saúde 200, refeição 300, transporte 200, vida 50,
  férias 8,33%, 13º 8,33%, FGTS 8%) → custo mensal **R$ 10.557,29088**, anual
  **R$ 126.687,49056**, custo/hora **20,302482461538464**; impostos sobre R$ 50.000
  (PIS 1,65, COFINS 7,6, IR 15, CSLL 9, ICMS 18, ISS 5) → **R$ 28.125** (56,25%);
  margem 20% sobre o custo mensal → preço **R$ 13.196,6136**, markup 25%.
