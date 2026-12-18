import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

/**
 * Projeção mensal por cenário (Otimista / Realista / Pessimista).
 * Um gráfico por medida (Receita ou Lucro) — nunca dois eixos.
 * Cores: 3 primeiros slots da paleta categórica validada (azul, laranja,
 * água), seguros para daltonismo em claro e escuro.
 */

type Measure = 'revenue' | 'profit';

export interface ForecastChartScenario {
  id: string;
  name: string;
  projections: Array<{ revenue: number; profit: number }>;
}

const PALETTE = {
  light: { realistic: '#257de0', optimistic: '#00b894', pessimistic: '#f47230', grid: '#e5e7eb', axis: '#6b7280', surface: '#ffffff', ink: '#111827' },
  dark: { realistic: '#338ced', optimistic: '#00a888', pessimistic: '#e76624', grid: '#273244', axis: '#94a3b8', surface: '#0f172a', ink: '#e5e7eb' }
};

function scenarioKey(scenario: ForecastChartScenario): 'optimistic' | 'realistic' | 'pessimistic' {
  const text = `${scenario.id} ${scenario.name}`.toLowerCase();
  if (text.includes('otim') || text.includes('optim')) return 'optimistic';
  if (text.includes('pess')) return 'pessimistic';
  return 'realistic';
}

const ORDER = { optimistic: 0, realistic: 1, pessimistic: 2 };

function useIsDark() {
  const read = () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const [isDark, setIsDark] = useState(read);
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return undefined;
    const observer = new MutationObserver(() => setIsDark(read()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return isDark;
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const compactBrl = (value: number) => {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `R$ ${(value / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (abs >= 1_000) return `R$ ${(value / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil`;
  return brl.format(value);
};

export function ForecastProjectionChart({ scenarios }: { scenarios: ForecastChartScenario[] }) {
  const isDark = useIsDark();
  const colors = isDark ? PALETTE.dark : PALETTE.light;
  const [measure, setMeasure] = useState<Measure>('revenue');
  const [showTable, setShowTable] = useState(false);

  const ordered = useMemo(
    () => [...scenarios].filter((s) => s.projections?.length).sort((a, b) => ORDER[scenarioKey(a)] - ORDER[scenarioKey(b)]),
    [scenarios]
  );

  const rows = useMemo(() => {
    const months = Math.max(0, ...ordered.map((s) => s.projections.length));
    return Array.from({ length: months }, (_, index) => {
      const row: Record<string, number | string> = { month: index + 1 };
      ordered.forEach((scenario) => {
        row[scenario.id] = Number(scenario.projections[index]?.[measure]) || 0;
      });
      return row;
    });
  }, [ordered, measure]);

  const totals = useMemo(
    () => ordered.map((scenario) => ({
      scenario,
      total: scenario.projections.reduce((sum, p) => sum + (Number(p[measure]) || 0), 0)
    })),
    [ordered, measure]
  );

  if (ordered.length === 0) {
    return (
      <div className="flex h-80 items-center justify-center rounded-lg border border-dashed border-[var(--crm-border)] text-sm text-[var(--crm-muted)]">
        Calcule o Orçamento para ver a projeção.
      </div>
    );
  }

  const label = measure === 'revenue' ? 'Receita mensal' : 'Lucro mensal';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Medida do gráfico" className="inline-flex rounded-lg border border-[var(--crm-border)] p-0.5">
          {([['revenue', 'Receita'], ['profit', 'Lucro']] as const).map(([value, text]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={measure === value}
              onClick={() => setMeasure(value)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                measure === value ? 'bg-[var(--crm-accent-soft)] text-[var(--crm-ink)]' : 'text-[var(--crm-muted)] hover:text-[var(--crm-ink)]'
              }`}
            >
              {text}
            </button>
          ))}
        </div>
        <ul className="flex flex-wrap items-center gap-4 text-sm" aria-label="Legenda">
          {ordered.map((scenario) => (
            <li key={scenario.id} className="flex items-center gap-2 text-[var(--crm-ink)]">
              <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: colors[scenarioKey(scenario)] }} aria-hidden />
              {scenario.name.replace(/^Cenário\s+/i, '')}
            </li>
          ))}
        </ul>
      </div>

      <div className="h-80 w-full" role="img" aria-label={`${label} projetada por cenário, ${rows.length} meses`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 12, right: 24, bottom: 8, left: 8 }}>
            <CartesianGrid stroke={colors.grid} vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={{ stroke: colors.grid }}
              tick={{ fill: colors.axis, fontSize: 12 }}
              tickFormatter={(m) => `Mês ${m}`}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: colors.axis, fontSize: 12 }}
              tickFormatter={compactBrl}
              width={88}
            />
            <Tooltip
              cursor={{ stroke: colors.axis, strokeWidth: 1, strokeDasharray: '3 3' }}
              contentStyle={{ background: colors.surface, border: `1px solid ${colors.grid}`, borderRadius: 8, color: colors.ink, fontSize: 12 }}
              labelStyle={{ color: colors.ink, fontWeight: 600 }}
              itemStyle={{ color: colors.ink }}
              labelFormatter={(m) => `Mês ${m}`}
              formatter={(value: number, key: string) => {
                const scenario = ordered.find((s) => s.id === key);
                return [brl.format(value), scenario ? scenario.name.replace(/^Cenário\s+/i, '') : key];
              }}
              itemSorter={(item: any) => ORDER[scenarioKey(ordered.find((s) => s.id === item.dataKey) as ForecastChartScenario)]}
            />
            {ordered.map((scenario) => (
              <Line
                key={scenario.id}
                type="monotone"
                dataKey={scenario.id}
                name={scenario.name}
                stroke={colors[scenarioKey(scenario)]}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5, stroke: colors.surface, strokeWidth: 2 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {totals.map(({ scenario, total }) => (
          <div key={scenario.id} className="rounded-lg border border-[var(--crm-border)] p-3">
            <p className="flex items-center gap-2 text-xs text-[var(--crm-muted)]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colors[scenarioKey(scenario)] }} aria-hidden />
              {measure === 'revenue' ? 'Receita' : 'Lucro'} no período · {scenario.name.replace(/^Cenário\s+/i, '')}
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--crm-ink)]">{brl.format(total)}</p>
          </div>
        ))}
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="text-sm font-medium text-[var(--crm-muted)] underline-offset-2 hover:text-[var(--crm-ink)] hover:underline"
          aria-expanded={showTable}
        >
          {showTable ? 'Ocultar tabela' : 'Ver dados em tabela'}
        </button>
        {showTable ? (
          <div className="mt-3 max-h-72 overflow-auto rounded-lg border border-[var(--crm-border)]">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-[var(--crm-surface-2)] text-left text-xs text-[var(--crm-muted)]">
                <tr>
                  <th className="px-3 py-2 font-medium">Mês</th>
                  {ordered.map((scenario) => (
                    <th key={scenario.id} className="px-3 py-2 text-right font-medium">{scenario.name.replace(/^Cenário\s+/i, '')}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.month as number} className="border-t border-[var(--crm-border)]">
                    <td className="px-3 py-1.5 text-[var(--crm-muted)]">Mês {row.month}</td>
                    {ordered.map((scenario) => (
                      <td key={scenario.id} className="px-3 py-1.5 text-right tabular-nums text-[var(--crm-ink)]">
                        {brl.format(Number(row[scenario.id]) || 0)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </div>
  );
}
