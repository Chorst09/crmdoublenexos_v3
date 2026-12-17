import React, { useMemo } from 'react';
import { Headset } from 'lucide-react';
import { useConfigurationStore } from '@/lib/stores/configuration-store';
import { effectiveServiceTaxRates } from '@/lib/pricing/tax-rates';
import { defaultLabor } from '@/lib/pricing/crm-defaults';
import { estimateServiceDesk, type Coverage } from '@/lib/pricing/quick-estimates';
import {
  Assumptions, CompositionBar, EstimateLayout, EstimateShell, FieldGroup, HeroPrice, MarketBand,
  NumberField, ResetButton, SelectField, StatTile, brl, num, pct, usePersistentState,
} from './ui';

const COVERAGE_OPTIONS: { value: Coverage; label: string }[] = [
  { value: '8x5', label: '8x5 (comercial)' },
  { value: '12x5', label: '12x5 (estendido)' },
  { value: '12x6', label: '12x6' },
  { value: '24x7', label: '24x7' },
];

const DEFAULTS = {
  users: 500,
  ticketsPerUserMonth: 0.8,
  n1AhtMinutes: 10,
  n1ResolutionPercent: 70,
  n2EffortMinutes: 45,
  coverage: '8x5' as Coverage,
  serviceLevelPercent: 80,
  answerSeconds: 60,
  peakHourPercent: 15,
  shrinkagePercent: 25,
  n1SixHour: false,
  n1Salary: 2600,
  n2Salary: 4200,
  supervisorSalary: 6500,
  chargesPercent: 70,
  benefits: 900,
  agentsPerSupervisor: 12,
  toolsPerUser: 4,
  marginPercent: 15,
  commissionPercent: 3,
  taxOverride: 0,
};

/** Faixa de referência de preço por usuário/mês para Service Desk N1+N2 terceirizado (BRL). */
const PRICE_PER_USER_BAND: Record<Coverage, [number, number]> = {
  '8x5': [35, 90],
  '12x5': [45, 110],
  '12x6': [50, 120],
  '24x5': [60, 140],
  '24x7': [70, 170],
};

export function ServiceDeskQuickEstimate({ defaultOpen = true }: { defaultOpen?: boolean } = {}) {
  const { taxRegimes, serviceDeskConfig } = useConfigurationStore();
  // Regime das Configurações Gerais e Tributárias (ou o escolhido no módulo).
  const regime = taxRegimes.find((r) => r.id === serviceDeskConfig.taxRegimeId) || taxRegimes.find((r) => r.active) || null;
  const [s, set, reset] = usePersistentState('crm-qe-service-desk-v1', { ...DEFAULTS, ...defaultLabor() });

  const taxRates = useMemo(() => effectiveServiceTaxRates(regime), [regime]);
  const taxRatePercent = s.taxOverride > 0 ? s.taxOverride : taxRates.total;

  const r = useMemo(() => {
    const labor = (salary: number) => ({ salary, chargesPercent: s.chargesPercent, benefits: s.benefits });
    return estimateServiceDesk({
      users: s.users,
      ticketsPerUserMonth: s.ticketsPerUserMonth,
      n1AhtMinutes: s.n1AhtMinutes,
      n1ResolutionPercent: s.n1ResolutionPercent,
      n2EffortMinutes: s.n2EffortMinutes,
      coverage: s.coverage,
      serviceLevelPercent: s.serviceLevelPercent,
      answerSeconds: s.answerSeconds,
      peakHourPercent: s.peakHourPercent,
      shrinkagePercent: s.shrinkagePercent,
      n1WeeklyHours: s.n1SixHour ? 36 : 44,
      n1Labor: labor(s.n1Salary),
      n2Labor: labor(s.n2Salary),
      supervisorLabor: labor(s.supervisorSalary),
      agentsPerSupervisor: s.agentsPerSupervisor,
      toolsPerUser: s.toolsPerUser,
      commercial: { taxRatePercent, marginPercent: s.marginPercent, commissionPercent: s.commissionPercent },
    });
  }, [s, taxRatePercent]);

  return (
    <EstimateShell
      title="Conferência de mercado"
      subtitle="Estimativa independente por Erlang C para comparar com o preço montado nas etapas acima."
      accent="bg-orange-500"
      icon={Headset}
      chips={['Erlang C', 'Shrinkage', 'Preço por usuário', 'Preço por chamado']}
      defaultOpen={defaultOpen}
    >
      <EstimateLayout
        inputs={(
          <>
            <FieldGroup title="Demanda">
              <NumberField label="Usuários atendidos" value={s.users} onChange={(v) => set({ users: v })} />
              <NumberField label="Chamados por usuário/mês" value={s.ticketsPerUserMonth} step={0.1} onChange={(v) => set({ ticketsPerUserMonth: v })} hint="Referência de mercado: 0,5 a 1,5. Ambientes corporativos maduros ficam perto de 0,8." />
              <NumberField label="TMA do N1" suffix="min" value={s.n1AhtMinutes} onChange={(v) => set({ n1AhtMinutes: v })} />
              <NumberField label="Resolvido no N1" suffix="%" value={s.n1ResolutionPercent} onChange={(v) => set({ n1ResolutionPercent: v })} hint="First Level Resolution. Referência: 65% a 80%." />
              <NumberField label="Esforço N2 por chamado" suffix="min" value={s.n2EffortMinutes} onChange={(v) => set({ n2EffortMinutes: v })} />
              <SelectField label="Cobertura" value={s.coverage} options={COVERAGE_OPTIONS} onChange={(v) => set({ coverage: v })} />
            </FieldGroup>
            <FieldGroup title="Nível de serviço">
              <NumberField label="Meta de atendimento" suffix="%" value={s.serviceLevelPercent} onChange={(v) => set({ serviceLevelPercent: v })} />
              <NumberField label="Em até" suffix="seg" value={s.answerSeconds} onChange={(v) => set({ answerSeconds: v })} />
              <NumberField label="Pico (% do volume diário)" suffix="%" value={s.peakHourPercent} onChange={(v) => set({ peakHourPercent: v })} />
              <NumberField label="Shrinkage" suffix="%" value={s.shrinkagePercent} onChange={(v) => set({ shrinkagePercent: v })} hint="Férias, folgas, pausas, treinamento e absenteísmo. Mercado: 25% a 35%." />
            </FieldGroup>
            <FieldGroup title="Custos e comercial">
              <NumberField label="Salário N1" prefix="R$" value={s.n1Salary} onChange={(v) => set({ n1Salary: v })} />
              <NumberField label="Salário N2" prefix="R$" value={s.n2Salary} onChange={(v) => set({ n2Salary: v })} />
              <NumberField label="Salário supervisor" prefix="R$" value={s.supervisorSalary} onChange={(v) => set({ supervisorSalary: v })} />
              <NumberField label="Encargos CLT" suffix="%" hint="Padrão vindo de Configurações Gerais › Mão de Obra." value={s.chargesPercent} onChange={(v) => set({ chargesPercent: v })} />
              <NumberField label="Benefícios/pessoa" prefix="R$" hint="Padrão vindo de Configurações Gerais › Mão de Obra." value={s.benefits} onChange={(v) => set({ benefits: v })} />
              <NumberField label="Ferramentas/usuário" prefix="R$" step={0.5} value={s.toolsPerUser} onChange={(v) => set({ toolsPerUser: v })} hint="ITSM, telefonia/URA, acesso remoto." />
              <NumberField label="Margem líquida" suffix="%" value={s.marginPercent} onChange={(v) => set({ marginPercent: v })} />
              <NumberField label="Comissão" suffix="%" value={s.commissionPercent} onChange={(v) => set({ commissionPercent: v })} />
              <NumberField
                wide
                label={`Impostos sobre faturamento (0 = usar ${regime?.name || 'regime ativo'}: ${pct(taxRates.total, 2)})`}
                suffix="%"
                step={0.01}
                value={s.taxOverride}
                onChange={(v) => set({ taxOverride: v })}
              />
            </FieldGroup>
            <label className="flex items-center gap-2 text-xs text-[var(--crm-ink)]">
              <input type="checkbox" className="h-4 w-4" checked={s.n1SixHour} onChange={(e) => set({ n1SixHour: e.target.checked })} />
              N1 em jornada de 6h (36h/semana, teleatendimento)
            </label>
            <ResetButton onClick={reset} />
          </>
        )}
        results={(
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <HeroPrice label="Mensalidade sugerida" value={r.pricing.price} invalid={r.pricing.invalid} detail={`Contrato anual: ${brl(r.pricing.price * 12)}`} />
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="Por usuário/mês" value={brl(r.pricePerUser)} />
                <StatTile label="Por chamado" value={brl(r.pricePerTicket)} detail={`custo ${brl(r.costPerTicket)}`} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label="Chamados/mês" value={num(r.ticketsPerMonth)} detail={`${num(r.peakHourTickets, 1)} na hora de pico`} />
              <StatTile label="Equipe N1" value={`${r.n1Fte} pessoas`} detail={`${r.peakSeats} posições no pico`} />
              <StatTile label="Equipe N2 + gestão" value={`${r.n2Fte} + ${r.supervisors}`} detail="N2 + supervisão" />
              <StatTile label="Nível de serviço" value={pct(r.serviceLevelAchieved * 100, 0)} detail={`ocupação no pico ${pct(r.occupancyPeak * 100, 0)}`} />
            </div>
            <CompositionBar
              segments={[
                { label: 'Custo operacional', value: r.monthlyCost },
                { label: 'Impostos', value: r.pricing.taxes },
                { label: 'Comissão', value: r.pricing.commission },
                { label: 'Margem', value: r.pricing.margin },
              ]}
            />
            <MarketBand label={`Preço por usuário x referência ${s.coverage}`} value={r.pricePerUser} band={PRICE_PER_USER_BAND[s.coverage]} unit="usuário" />
            <Assumptions
              items={[
                'Posições N1 calculadas por Erlang C na hora de pico e na hora média, com teto de ocupação de 85%.',
                'Pessoas = posições × horas de cobertura ÷ horas produtivas (jornada × (1 − shrinkage)). Folgas e férias ficam fora do pico.',
                'N2 dimensionado por carga de trabalho (chamados escalados × esforço), em horário comercial com ocupação de 85%.',
                'Supervisão: 1 a cada ' + s.agentsPerSupervisor + ' atendentes (a partir de 6 pessoas). Adicional noturno de 20% no 24x7.',
                `Impostos de serviço efetivos: ${taxRates.notes.join(' ')}`,
                'Faixa de preço por usuário é referência inicial de mercado; calibre com contratos ganhos e perdidos.',
              ]}
            />
          </>
        )}
      />
    </EstimateShell>
  );
}
