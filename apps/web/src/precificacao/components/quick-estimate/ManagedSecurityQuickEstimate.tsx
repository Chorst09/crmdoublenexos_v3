import React, { useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useConfigurationStore } from '@/lib/stores/configuration-store';
import { effectiveServiceTaxRates } from '@/lib/pricing/tax-rates';
import { defaultLabor } from '@/lib/pricing/crm-defaults';
import { estimateManagedSecurity, type Coverage, type ManagedTier } from '@/lib/pricing/quick-estimates';
import {
  Assumptions, CompositionBar, EstimateLayout, EstimateShell, FieldGroup, HeroPrice, MarketBand,
  NumberField, ResetButton, SelectField, StatTile, ToggleField, brl, num, pct, usePersistentState,
} from './ui';

const COVERAGE_OPTIONS: { value: Coverage; label: string }[] = [
  { value: '8x5', label: '8x5' },
  { value: '12x5', label: '12x5' },
  { value: '12x6', label: '12x6' },
  { value: '24x5', label: '24x5' },
  { value: '24x7', label: '24x7' },
];

const TIER_OPTIONS: { value: ManagedTier; label: string }[] = [
  { value: 'basic', label: 'Básico (alerta e escalonamento)' },
  { value: 'standard', label: 'Padrão (triagem e 1ª ação)' },
  { value: 'advanced', label: 'Avançado (resolução N2)' },
  { value: 'premium', label: 'Premium (engenharia dedicada)' },
];

const DEFAULTS = {
  coverage: '24x7' as Coverage,
  tier: 'standard' as ManagedTier,
  dedicatedTeam: false,
  shrinkagePercent: 25,
  nocEnabled: true,
  devices: 150,
  nocToolPerDevice: 6,
  socEnabled: true,
  endpoints: 300,
  servers: 30,
  identities: 350,
  edrPerEndpoint: 28,
  socAssetsPerSeat: 1500,
  siemEnabled: true,
  gbPerDay: 10,
  siemPerGbDay: 450,
  siemGbPerSeat: 50,
  salary: 5500,
  chargesPercent: 70,
  benefits: 1000,
  onboardingFee: 15000,
  contractMonths: 36,
  marginPercent: 20,
  commissionPercent: 3,
  taxOverride: 0,
};

export function ManagedSecurityQuickEstimate() {
  const { taxRegimes, nocConfig } = useConfigurationStore();
  // Regime das Configurações Gerais e Tributárias (ou o escolhido no módulo).
  const regime = taxRegimes.find((r) => r.id === nocConfig.taxRegimeId) || taxRegimes.find((r) => r.active) || null;
  const [s, set, reset] = usePersistentState('crm-qe-noc-soc-siem-v1', { ...DEFAULTS, ...defaultLabor() });
  const taxRates = useMemo(() => effectiveServiceTaxRates(regime), [regime]);
  const taxRatePercent = s.taxOverride > 0 ? s.taxOverride : taxRates.total;

  const r = useMemo(() => estimateManagedSecurity({
    ...s,
    analystLabor: { salary: s.salary, chargesPercent: s.chargesPercent, benefits: s.benefits },
    commercial: { taxRatePercent, marginPercent: s.marginPercent, commissionPercent: s.commissionPercent },
  }), [s, taxRatePercent]);

  const taxes = r.pricing.taxes;
  return (
    <EstimateShell
      title="NOC / SOC / SIEM"
      subtitle="Preço por dispositivo monitorado, por ativo protegido e por GB/dia de log, no modelo dos provedores gerenciados."
      accent="bg-cyan-600"
      icon={ShieldCheck}
      chips={['Por dispositivo', 'Por ativo (MDR)', 'Por GB/dia', 'Equipe compartilhada ou dedicada']}
    >
      <EstimateLayout
        inputs={(
          <>
            <FieldGroup title="Serviço">
              <SelectField label="Cobertura" value={s.coverage} options={COVERAGE_OPTIONS} onChange={(v) => set({ coverage: v })} />
              <SelectField label="Nível" value={s.tier} options={TIER_OPTIONS} onChange={(v) => set({ tier: v })} />
              <ToggleField wide label="Equipe dedicada ao cliente (senão, NOC/SOC compartilhado)" checked={s.dedicatedTeam} onChange={(v) => set({ dedicatedTeam: v })} />
            </FieldGroup>
            <FieldGroup title="NOC">
              <ToggleField wide label="Incluir NOC" checked={s.nocEnabled} onChange={(v) => set({ nocEnabled: v })} />
              <NumberField label="Dispositivos" value={s.devices} onChange={(v) => set({ devices: v })} />
              <NumberField label="Ferramenta/dispositivo" prefix="R$" value={s.nocToolPerDevice} onChange={(v) => set({ nocToolPerDevice: v })} hint="Zabbix ≈ R$ 0–3 (infra própria); PRTG, LogicMonitor, Datadog: R$ 10–60." />
            </FieldGroup>
            <FieldGroup title="SOC / MDR">
              <ToggleField wide label="Incluir SOC / MDR" checked={s.socEnabled} onChange={(v) => set({ socEnabled: v })} />
              <NumberField label="Endpoints" value={s.endpoints} onChange={(v) => set({ endpoints: v })} />
              <NumberField label="Servidores" value={s.servers} onChange={(v) => set({ servers: v })} />
              <NumberField label="Identidades (contas)" value={s.identities} onChange={(v) => set({ identities: v })} />
              <NumberField label="EDR/XDR por endpoint" prefix="R$" value={s.edrPerEndpoint} onChange={(v) => set({ edrPerEndpoint: v })} />
            </FieldGroup>
            <FieldGroup title="SIEM">
              <ToggleField wide label="Incluir SIEM gerenciado" checked={s.siemEnabled} onChange={(v) => set({ siemEnabled: v })} />
              <NumberField label="Ingestão" suffix="GB/dia" value={s.gbPerDay} onChange={(v) => set({ gbPerDay: v })} hint="Referência: 1 a 2 GB/dia a cada 100 usuários, conforme fontes de log." />
              <NumberField label="Plataforma por GB/dia" prefix="R$" value={s.siemPerGbDay} onChange={(v) => set({ siemPerGbDay: v })} hint="Custo mensal de licença + armazenamento por GB/dia (Sentinel, Elastic, Wazuh hospedado…)." />
            </FieldGroup>
            <FieldGroup title="Custos e comercial">
              <NumberField label="Salário analista" prefix="R$" value={s.salary} onChange={(v) => set({ salary: v })} />
              <NumberField label="Encargos CLT" suffix="%" hint="Padrão vindo de Configurações Gerais › Mão de Obra." value={s.chargesPercent} onChange={(v) => set({ chargesPercent: v })} />
              <NumberField label="Benefícios/pessoa" prefix="R$" hint="Padrão vindo de Configurações Gerais › Mão de Obra." value={s.benefits} onChange={(v) => set({ benefits: v })} />
              <NumberField label="Shrinkage" suffix="%" value={s.shrinkagePercent} onChange={(v) => set({ shrinkagePercent: v })} />
              <NumberField label="Margem líquida" suffix="%" value={s.marginPercent} onChange={(v) => set({ marginPercent: v })} />
              <NumberField label="Comissão" suffix="%" value={s.commissionPercent} onChange={(v) => set({ commissionPercent: v })} />
              <NumberField label="Setup (one-time)" prefix="R$" value={s.onboardingFee} onChange={(v) => set({ onboardingFee: v })} />
              <NumberField label="Prazo" suffix="meses" value={s.contractMonths} onChange={(v) => set({ contractMonths: v })} />
              <NumberField
                wide
                label={`Impostos sobre faturamento (0 = usar ${regime?.name || 'regime ativo'}: ${pct(taxRates.total, 2)})`}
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
              <HeroPrice label="Mensalidade sugerida" value={r.pricing.price} invalid={r.pricing.invalid} detail={`Contrato de ${s.contractMonths} meses: ${brl(r.totalContract)} (com setup)`} />
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="Custo mensal" value={brl(r.monthlyCost)} />
                <StatTile label="Equipe (FTE)" value={num(r.totalFte, 1)} detail={s.dedicatedTeam ? 'dedicada' : 'fração de NOC/SOC compartilhado'} />
              </div>
            </div>

            {r.lines.length > 0 ? (
              <div className="overflow-hidden rounded-xl border border-[var(--crm-border)]">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wider">
                      <th className="px-3 py-2 font-semibold">Serviço</th>
                      <th className="px-3 py-2 text-right font-semibold">Volume</th>
                      <th className="px-3 py-2 text-right font-semibold">FTE</th>
                      <th className="px-3 py-2 text-right font-semibold">Preço/mês</th>
                      <th className="px-3 py-2 text-right font-semibold">Por unidade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.lines.map((line) => (
                      <tr key={line.key} className="border-t border-[var(--crm-border)]">
                        <td className="px-3 py-2 font-medium">{line.label}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{num(line.units)} {line.unitLabel}{line.units === 1 || line.unitLabel.includes('/') ? '' : 's'}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{num(line.fte, 1)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{brl(line.price, 0)}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold">{brl(line.pricePerUnit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-[var(--crm-border)] p-4 text-sm text-[var(--crm-muted)]">Ative pelo menos um serviço para calcular.</p>
            )}

            <CompositionBar
              segments={[
                { label: 'Custo operacional', value: r.monthlyCost },
                { label: 'Impostos', value: taxes },
                { label: 'Comissão', value: r.pricing.commission },
                { label: 'Margem', value: r.pricing.margin },
              ]}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {r.lines.map((line) => (
                <MarketBand key={line.key} label={`${line.label}: preço por ${line.unitLabel}`} value={line.pricePerUnit} band={line.marketBand} unit={line.unitLabel} />
              ))}
            </div>
            <Assumptions
              items={[
                'NOC: posições de analista pela razão dispositivos por posição do nível escolhido; compartilhado usa a fração da posição (NOC multi-cliente com automação).',
                'SOC/MDR: licença EDR/XDR por endpoint (servidor ≈ 3×, identidade ≈ 0,2×) + fração de analista a cada ' + num(s.socAssetsPerSeat) + ' ativos.',
                'SIEM: plataforma por GB/dia + engenharia de detecção (regras, parsers, tuning) em horário comercial.',
                'Pessoas por posição = horas de cobertura ÷ (44h × (1 − shrinkage)). 24x7 ≈ 5 pessoas por posição. Adicional noturno de 20%.',
                'Setup cobrado à parte, não entra na mensalidade.',
                `Impostos de serviço efetivos: ${taxRates.notes.join(' ')}`,
                'Faixas de referência por unidade vêm de guias públicos de NOC, MDR e SIEM gerenciado convertidos para BRL. Use como conferência, não como tabela de preço.',
              ]}
            />
          </>
        )}
      />
    </EstimateShell>
  );
}
