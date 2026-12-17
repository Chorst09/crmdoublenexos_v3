import React, { useMemo } from 'react';
import { Printer } from 'lucide-react';
import { useConfigurationStore } from '@/lib/stores/configuration-store';
import { effectiveRentalTaxRates } from '@/lib/pricing/tax-rates';
import { estimatePrintOutsourcing } from '@/lib/pricing/quick-estimates';
import {
  Assumptions, CompositionBar, EstimateLayout, EstimateShell, FieldGroup, HeroPrice, MarketBand,
  NumberField, ResetButton, StatTile, brl, num, pct, usePersistentState,
} from './ui';

const DEFAULTS = {
  devices: 10,
  colorDevices: 2,
  equipmentCost: 2500,
  colorEquipmentCost: 6000,
  termMonths: 36,
  monthlyRatePercent: 1.17,
  residualPercent: 0,
  monoPages: 20000,
  colorPages: 2000,
  coveragePercent: 5,
  monoTonerCost: 180,
  monoTonerYield: 3000,
  colorTonerCost: 900,
  colorTonerYield: 2300,
  partsPerPage: 0.01,
  paperPerPage: 0,
  servicePerDevice: 35,
  overagePremiumPercent: 10,
  marginPercent: 20,
  commissionPercent: 3,
  taxOverride: 0,
};

/** Faixas típicas de preço por página A4 em contratos de outsourcing no Brasil (sem papel). */
const CPP_BAND_MONO: [number, number] = [0.06, 0.15];
const CPP_BAND_COLOR: [number, number] = [0.35, 0.9];

export function PrintQuickEstimate() {
  const { taxRegimes, outsourcingConfig } = useConfigurationStore() as any;
  // Regime das Configurações Gerais e Tributárias (ou o escolhido no módulo).
  const regime = (taxRegimes || []).find((r: any) => r.id === outsourcingConfig?.taxRegimeId)
    || (taxRegimes || []).find((r: any) => r.active) || null;
  const [s, set, reset] = usePersistentState('crm-qe-print-v1', {
    ...DEFAULTS,
    marginPercent: outsourcingConfig?.margemPadrao ?? DEFAULTS.marginPercent,
    commissionPercent: outsourcingConfig?.comissaoVenda ?? DEFAULTS.commissionPercent,
    monthlyRatePercent: outsourcingConfig?.taxaFinanceiraMensal ?? DEFAULTS.monthlyRatePercent,
  });
  const taxRates = useMemo(() => effectiveRentalTaxRates(regime), [regime]);
  const taxRatePercent = s.taxOverride > 0 ? s.taxOverride : taxRates.total;

  const r = useMemo(() => estimatePrintOutsourcing({
    ...s,
    colorDevices: Math.min(s.colorDevices, s.devices),
    commercial: { taxRatePercent, marginPercent: s.marginPercent, commissionPercent: s.commissionPercent },
  }), [s, taxRatePercent]);

  return (
    <EstimateShell
      title="Outsourcing de Impressão"
      subtitle="Custo por página com rendimento real, locação + clique ou franquia + excedente."
      accent="bg-emerald-600"
      icon={Printer}
      chips={['CPP (custo por página)', 'Cobertura ISO 5%', 'Franquia + excedente', 'Locação + clique']}
    >
      <EstimateLayout
        inputs={(
          <>
            <FieldGroup title="Parque e volume">
              <NumberField label="Equipamentos" value={s.devices} onChange={(v) => set({ devices: v })} />
              <NumberField label="Dos quais coloridos" value={s.colorDevices} onChange={(v) => set({ colorDevices: v })} />
              <NumberField label="Páginas P&B/mês" value={s.monoPages} step={500} onChange={(v) => set({ monoPages: v })} />
              <NumberField label="Páginas coloridas/mês" value={s.colorPages} step={100} onChange={(v) => set({ colorPages: v })} />
              <NumberField label="Cobertura média" suffix="%" step={0.5} value={s.coveragePercent} onChange={(v) => set({ coveragePercent: v })} hint="O rendimento do fabricante (ISO/IEC 19752 e 19798) é medido com 5%. Escritório típico: 5% a 8%." />
              <NumberField label="Prazo" suffix="meses" value={s.termMonths} onChange={(v) => set({ termMonths: v })} />
            </FieldGroup>
            <FieldGroup title="Equipamento e serviço">
              <NumberField label="Custo equip. P&B" prefix="R$" value={s.equipmentCost} onChange={(v) => set({ equipmentCost: v })} />
              <NumberField label="Custo equip. colorido" prefix="R$" value={s.colorEquipmentCost} onChange={(v) => set({ colorEquipmentCost: v })} />
              <NumberField label="Taxa financeira (a.m.)" suffix="%" step={0.01} value={s.monthlyRatePercent} onChange={(v) => set({ monthlyRatePercent: v })} />
              <NumberField label="Valor residual" suffix="%" value={s.residualPercent} onChange={(v) => set({ residualPercent: v })} hint="Parte do equipamento que fica com valor após o contrato (revenda/realocação)." />
              <NumberField label="Assistência + logística" prefix="R$" suffix="/equip." value={s.servicePerDevice} onChange={(v) => set({ servicePerDevice: v })} hint="Técnico, frete de suprimentos, bilhetagem/monitoramento." />
              <NumberField label="Peças por página" prefix="R$" step={0.001} value={s.partsPerPage} onChange={(v) => set({ partsPerPage: v })} hint="Cilindro, fusor e kit de manutenção ÷ rendimento." />
            </FieldGroup>
            <FieldGroup title="Suprimentos">
              <NumberField label="Toner preto" prefix="R$" value={s.monoTonerCost} onChange={(v) => set({ monoTonerCost: v })} />
              <NumberField label="Rendimento preto (ISO)" suffix="pág" step={100} value={s.monoTonerYield} onChange={(v) => set({ monoTonerYield: v })} />
              <NumberField label="Toners C+M+Y (soma)" prefix="R$" value={s.colorTonerCost} onChange={(v) => set({ colorTonerCost: v })} />
              <NumberField label="Rendimento cor (ISO)" suffix="pág" step={100} value={s.colorTonerYield} onChange={(v) => set({ colorTonerYield: v })} />
              <NumberField label="Papel por folha" prefix="R$" step={0.005} value={s.paperPerPage} onChange={(v) => set({ paperPerPage: v })} hint="0 quando o cliente fornece o papel." />
              <NumberField label="Prêmio no excedente" suffix="%" value={s.overagePremiumPercent} onChange={(v) => set({ overagePremiumPercent: v })} />
            </FieldGroup>
            <FieldGroup title="Comercial">
              <NumberField label="Margem líquida" suffix="%" value={s.marginPercent} onChange={(v) => set({ marginPercent: v })} />
              <NumberField label="Comissão" suffix="%" value={s.commissionPercent} onChange={(v) => set({ commissionPercent: v })} />
              <NumberField
                wide
                label={`Impostos de locação (0 = usar ${regime?.name || 'regime ativo'}: ${pct(taxRates.total, 2)})`}
                suffix="%"
                step={0.01}
                value={s.taxOverride}
                onChange={(v) => set({ taxOverride: v })}
              />
            </FieldGroup>
            <ResetButton onClick={reset} />
          </>
        )}
        results={(
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <HeroPrice
                label="Franquia mensal sugerida"
                value={r.franchiseMonthly}
                invalid={r.pricing.invalid}
                detail={`Inclui ${num(r.franchiseMonoPages)} P&B + ${num(r.franchiseColorPages)} coloridas · média ${brl(r.allInPerPage, 4)}/pág`}
              />
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="Excedente P&B" value={brl(r.overagePriceMono, 4)} detail="por página" />
                <StatTile label="Excedente cor" value={brl(r.overagePriceColor, 4)} detail="por página" />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--crm-border)] p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--crm-muted)]">Alternativa: locação + clique</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label="Locação/equip." value={brl(r.rentalPerDevice)} detail={`total ${brl(r.rentalTotal, 0)}`} />
                <StatTile label="Clique P&B" value={brl(r.clickPriceMono, 4)} />
                <StatTile label="Clique cor" value={brl(r.clickPriceColor, 4)} />
                <StatTile label="Retorno do equipamento" value={r.breakEvenMonths > 0 ? `${num(r.breakEvenMonths, 1)} meses` : '-'} detail={`prazo ${s.termMonths} meses`} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label="CPP P&B (custo)" value={brl(r.monoCpp, 4)} />
              <StatTile label="CPP cor (custo)" value={brl(r.colorCpp, 4)} />
              <StatTile label="Equipamento/mês" value={brl(r.equipmentMonthly, 0)} />
              <StatTile label="Suprimentos/mês" value={brl(r.suppliesMonthly, 0)} />
            </div>

            <CompositionBar
              segments={[
                { label: 'Custo operacional', value: r.monthlyCost },
                { label: 'Impostos', value: r.pricing.taxes },
                { label: 'Comissão', value: r.pricing.commission },
                { label: 'Margem', value: r.pricing.margin },
              ]}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <MarketBand label="Clique P&B x mercado" value={r.clickPriceMono} band={CPP_BAND_MONO} unit="página" />
              {s.colorDevices > 0 ? <MarketBand label="Clique cor x mercado" value={r.clickPriceColor} band={CPP_BAND_COLOR} unit="página" /> : null}
            </div>
            <Assumptions
              items={[
                'Rendimento real = rendimento ISO × 5% ÷ cobertura média. Cobertura de 7% reduz o rendimento em cerca de 29%.',
                'Equipamento mensalizado por PMT (taxa financeira) descontando o valor residual, que rende só juros.',
                'Página colorida consome os toners de cor e o preto; peças por página pesam 1,5× na cor.',
                'Preço = custo ÷ (1 − impostos − margem − comissão). Suprimentos também recebem mark-up.',
                `Impostos de locação: ${taxRates.notes.join(' ')}`,
                'Faixas de clique são referências de contratos de outsourcing A4 no Brasil, sem papel. Ajuste conforme o porte e o SLA.',
              ]}
            />
          </>
        )}
      />
    </EstimateShell>
  );
}
