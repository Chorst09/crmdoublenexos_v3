# Porte NOC/SOC/SIEM (SistemaPre_Dev -> CRM apps/web, staging local)

Fonte (Mac): `SistemaPre_Dev/src/components/noc-pricing/` + `src/lib/services/noc-calculation-engine.ts`
Destino: `stage/apps/web/src/precificacao/` (alias `@` -> `src/precificacao`). Sem GitHub.

## Arquivos
- `components/noc-pricing/NOCPricingSystem.tsx`, `SecurityPricingSystem.tsx`, `tabs/*.tsx` (10 tabs), `index.ts`
- `components/noc-pricing/proposal-client-types.ts` (tipos extraídos), `proposalClientDataMapper.ts` (verbatim, imports ajustados)
- `lib/services/`: `noc-calculation-engine.ts`, `noc-data-manager.ts`, `noc-validation-engine.ts`, `noc-proposal-service.ts`, `unified-proposal-service.ts` (verbatim)
- `lib/types/`: `noc-pricing.ts`, `tax-regimes.ts`, `base.ts`, `enums.ts`, `commercial-proposal.ts` (verbatim)
- `lib/stores/configuration-store.ts` (adaptado, ver abaixo)
- `hooks/use-quote-integration.ts` (verbatim, import de Quote -> `@/lib/types/base`), `hooks/use-pricing-integration.ts` (adaptado)
- `components/noc-pricing/engine-test.example.mjs` (caso de teste do engine)

## Exclusões
- `NOCLandingPage.tsx`, `NOCProposalsList.tsx`, `NOCModuleWrapper.tsx`: não alcançáveis a partir de NOCPricingSystem/SecurityPricingSystem; landing/lista/wrapper, fora do cálculo.
- `components/shared/ProposalClientDataForm.tsx` e `components/calculators/ProposalClientForm.tsx`: só tipos eram importados; interfaces copiadas verbatim para `proposal-client-types.ts`, componentes de formulário não portados.
- `contexts/QuoteContext.tsx` (+ `lib/data` initialQuotes): substituído por fallback local (ver adaptações).
- Demais campos da configuration-store original (costsExpenses, laborCosts, companyData, icmsRates, outsourcingConfig, serviceDeskConfig) e seus tipos: não usados pelo NOC.
- node_modules, testes da fonte, .env/credenciais: não tocados.

## Dependências / adaptações
- `@/components/ui/*` mantidos como estão (card, badge, label, input, select, button, checkbox, textarea, tabs) — pressupõe shadcn já existente no destino; NÃO existem ainda neste staging (bundle validado com stubs em /tmp).
- `@/hooks/use-toast` mantido (pressupõe existente no destino).
- `'use client';` removido (Next -> Vite). Nenhum `next/*`, firebase, fetch/API ou env encontrado: persistência 100% localStorage na fonte.
- `use-pricing-integration`: sem QuoteContext; usa o fallback original `useQuoteIntegration` e persiste o orçamento em `quotes-storage-v3` (mesma chave do QuoteProvider), dedup por id. Tipo `module` alargado p/ string (Security passa 'SOC'/'SIEM', fora da união original).
- `configuration-store`: ATENÇÃO conflito de staging compartilhado — a versão atualmente em `lib/stores/configuration-store.ts` é a original com zustand+persist (sobrescrita por porte paralelo do Service Desk, que também trouxe company-data/costs-expenses/labor-costs/pricing). A TaxesTab usa só taxRegimes/nocConfig/setNocConfig e funciona com ela, desde que `zustand` entre nas deps do apps/web. Alternativa sem zustand (mesma API via useSyncExternalStore + localStorage `it-pricing-configuration` {state, version:2}) foi validada neste porte e pode ser recriada se zustand não for adotado. Tabela `initialTaxRegimes` verbatim.
- Fórmulas/tabelas: engine, data-manager (defaults SOC/SIEM), validation e tax-regimes verbatim (diff só em `'use client'` e imports de tipos de cliente).

## Backend
Nenhuma dependência de backend/API própria. localStorage: `noc-pricing-data`/`noc-pricing-backup` (data-manager), `unified-proposals`, `noc-proposals`, `quotes-storage-v1` (NOCPricingSystem), `quotes-storage-v3` (pricing-integration adaptado), `it-pricing-configuration` (regime tributário). Integração futura com CRM (salvar proposta/orçamento no backend) deve substituir UnifiedProposalService/usePricingIntegration.

## Validação
- esbuild transpile TSX/TS: OK nos 28 arquivos do porte.
- Bundle esbuild do `index.ts` com alias `@` e stubs de ui/use-toast só em /tmp: OK, 263KB (react/lucide-react externos).
- Teste de cálculo (node, engine+data-manager via esbuild): defaults de `createEmptyData`, NOC+SOC+SIEM ligados, 100 devices, SOC 220 ativos (100 endpoints/10 servers/5 network/5 cloud/100 identities, pricePerAsset 65, mínimo 12000), SIEM 25 GB/dia, equipe 2x analyst-l2 (salário 6000 + benefícios 1000), opCosts server 2000/network 1000/facility 500, impostos federal 11,33 + municipal 5, margens lucro 20% + risco 10%.
  Saída: monthlyTeamCost 14000; monthlyOperationalCost 500; monthlyInfrastructureCost 4156.15; monthlySOCCost 27155; monthlySIEMCost 29394.75; monthlySecurityCost 56549.75; monthlyTotalCost 75205.90; priceWithMargin 97767.68; priceWithTaxes/finalMonthlyPrice 116849.14; finalAnnualPrice 1402189.69; marketSuggestedMonthly 62175 (NOC 13000 + SOC 28215 + SIEM 20960); profitability 35.64%; competitiveness "high".
