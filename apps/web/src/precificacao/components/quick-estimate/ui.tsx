import React, { useId, useState } from 'react';
import { ChevronDown, Info, Sparkles } from 'lucide-react';

export const brl = (value: number, digits = 2) =>
  Number.isFinite(value)
    ? value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: digits, maximumFractionDigits: digits })
    : 'R$ 0,00';

export const num = (value: number, digits = 0) =>
  Number.isFinite(value) ? value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '0';

export const pct = (value: number, digits = 1) => `${num(value, digits)}%`;

/* ------------------------------------------------------------------ */

interface ShellProps {
  title: string;
  subtitle: string;
  accent: string; // classe tailwind de cor do ícone, ex.: 'bg-cyan-600'
  icon: React.ElementType;
  chips: string[];
  children: React.ReactNode;
  defaultOpen?: boolean;
}

export function EstimateShell({ title, subtitle, accent, icon: Icon, chips, children, defaultOpen = true }: ShellProps) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className="qe-shell rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={bodyId}
        className="flex w-full items-center gap-4 rounded-2xl p-4 text-left sm:p-5"
      >
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${accent}`}>
          <Icon className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold text-[var(--crm-ink)]">{title}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--crm-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--crm-accent)]">
              <Sparkles className="h-3 w-3" /> Estimativa rápida
            </span>
          </span>
          <span className="mt-0.5 block text-sm text-[var(--crm-muted)]">{subtitle}</span>
          <span className="mt-2 flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <span key={chip} className="rounded-md border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--crm-muted)]">
                {chip}
              </span>
            ))}
          </span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-[var(--crm-muted)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <div id={bodyId} className="border-t border-[var(--crm-border)] p-4 sm:p-5">
          {children}
        </div>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------ */

export function FieldGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--crm-muted)]">{title}</legend>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </fieldset>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  prefix?: string;
  step?: number;
  min?: number;
  hint?: string;
  wide?: boolean;
}

export function NumberField({ label, value, onChange, suffix, prefix, step = 1, min = 0, hint, wide }: NumberFieldProps) {
  const id = useId();
  return (
    <div className={wide ? 'col-span-2' : ''}>
      <label htmlFor={id} className="mb-1 flex items-center gap-1 text-xs font-medium text-[var(--crm-ink)]">
        {label}
        {hint ? (
          <span title={hint} className="text-[var(--crm-muted)]">
            <Info className="h-3 w-3" />
          </span>
        ) : null}
      </label>
      <div className="flex h-9 items-center overflow-hidden rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] focus-within:ring-2 focus-within:ring-[var(--crm-ring)]">
        {prefix ? <span className="pl-2.5 text-xs text-[var(--crm-muted)]">{prefix}</span> : null}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          className="h-full w-full min-w-0 border-0 bg-transparent px-2.5 text-sm tabular-nums text-[var(--crm-ink)] outline-none"
          value={Number.isFinite(value) ? value : 0}
          step={step}
          min={min}
          onChange={(event) => {
            const parsed = parseFloat(event.target.value.replace(',', '.'));
            onChange(Number.isFinite(parsed) ? parsed : 0);
          }}
        />
        {suffix ? <span className="pr-2.5 text-xs text-[var(--crm-muted)]">{suffix}</span> : null}
      </div>
    </div>
  );
}

interface SelectFieldProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  wide?: boolean;
}

export function SelectField<T extends string>({ label, value, options, onChange, wide }: SelectFieldProps<T>) {
  const id = useId();
  return (
    <div className={wide ? 'col-span-2' : ''}>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-[var(--crm-ink)]">{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="h-9 w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 text-sm text-[var(--crm-ink)] outline-none focus:ring-2 focus:ring-[var(--crm-ring)]"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </div>
  );
}

export function ToggleField({ label, checked, onChange, wide }: { label: string; checked: boolean; onChange: (v: boolean) => void; wide?: boolean }) {
  return (
    <label className={`flex h-9 cursor-pointer items-center gap-2 self-end rounded-lg border border-[var(--crm-border)] px-2.5 text-xs font-medium text-[var(--crm-ink)] ${wide ? 'col-span-2' : ''}`}>
      <input type="checkbox" className="h-4 w-4 accent-[var(--crm-accent)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/* ------------------------------------------------------------------ */

export function HeroPrice({ label, value, detail, invalid }: { label: string; value: number; detail: string; invalid?: boolean }) {
  return (
    <div className="rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface-2)] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--crm-muted)]">{label}</p>
      {invalid ? (
        <p className="mt-1 text-sm font-semibold text-red-600 dark:text-red-400">
          Impostos + margem + comissão passam de 95% do preço. Reduza a margem.
        </p>
      ) : (
        <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-[var(--crm-ink)]">{brl(value)}</p>
      )}
      <p className="mt-1 text-xs text-[var(--crm-muted)]">{detail}</p>
    </div>
  );
}

export function StatTile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface)] p-3">
      <p className="text-[11px] font-medium text-[var(--crm-muted)]">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--crm-ink)]">{value}</p>
      {detail ? <p className="text-[11px] text-[var(--crm-muted)]">{detail}</p> : null}
    </div>
  );
}

/* Barra de composição do preço (cores: slots categóricos validados 1–4). */
const SEGMENT_COLORS = ['qe-seg-1', 'qe-seg-2', 'qe-seg-3', 'qe-seg-4'];

export function CompositionBar({ segments }: { segments: { label: string; value: number }[] }) {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  if (total <= 0) return null;
  return (
    <div>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--crm-muted)]">Composição do preço</p>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Composição do preço">
        {segments.map((segment, index) => (
          <div
            key={segment.label}
            className={`${SEGMENT_COLORS[index % 4]} h-full first:rounded-l-full last:rounded-r-full`}
            style={{ width: `${(Math.max(0, segment.value) / total) * 100}%` }}
            title={`${segment.label}: ${brl(segment.value)} (${pct((segment.value / total) * 100)})`}
          />
        ))}
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
        {segments.map((segment, index) => (
          <li key={segment.label} className="flex items-center gap-1.5 text-xs text-[var(--crm-muted)]">
            <span className={`${SEGMENT_COLORS[index % 4]} h-2.5 w-2.5 shrink-0 rounded-sm`} />
            <span className="truncate">{segment.label}</span>
            <span className="ml-auto tabular-nums text-[var(--crm-ink)]">{pct((segment.value / total) * 100, 0)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Posição do preço unitário dentro da faixa de referência de mercado. */
export function MarketBand({ label, value, band, unit }: { label: string; value: number; band: [number, number]; unit: string }) {
  const [min, max] = band;
  const lo = min * 0.6;
  const hi = max * 1.4;
  const position = Math.min(100, Math.max(0, ((value - lo) / (hi - lo)) * 100));
  const bandLeft = ((min - lo) / (hi - lo)) * 100;
  const bandWidth = ((max - min) / (hi - lo)) * 100;
  const status = value < min ? 'below' : value > max ? 'above' : 'inside';
  const statusText = status === 'inside' ? 'Dentro da faixa' : status === 'below' ? 'Abaixo da faixa' : 'Acima da faixa';
  const statusClass = status === 'inside'
    ? 'text-emerald-700 dark:text-emerald-400'
    : 'text-amber-700 dark:text-amber-400';
  return (
    <div className="rounded-xl border border-[var(--crm-border)] p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-medium text-[var(--crm-ink)]">{label}</p>
        <p className={`text-xs font-semibold ${statusClass}`}>{status === 'inside' ? '●' : '▲'} {statusText}</p>
      </div>
      <div className="relative mt-3 h-2 rounded-full bg-[var(--crm-chart-track)]">
        <div className="qe-band absolute top-0 h-2 rounded-full" style={{ left: `${bandLeft}%`, width: `${bandWidth}%` }} />
        <div
          className="absolute -top-1 h-4 w-1.5 -translate-x-1/2 rounded-full bg-[var(--crm-ink)] ring-2 ring-[var(--crm-surface)]"
          style={{ left: `${position}%` }}
          title={`${brl(value)} por ${unit}`}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-[var(--crm-muted)]">
        <span>Ref. {brl(min, max < 10 ? 2 : 0)} – {brl(max, max < 10 ? 2 : 0)} / {unit}</span>
        <span className="font-semibold text-[var(--crm-ink)]">Seu preço: {brl(value, value < 10 ? 4 : 2)}</span>
      </div>
    </div>
  );
}

export function Assumptions({ items }: { items: string[] }) {
  return (
    <details className="rounded-xl border border-dashed border-[var(--crm-border)] p-3 text-xs text-[var(--crm-muted)]">
      <summary className="cursor-pointer font-medium text-[var(--crm-ink)]">Premissas e metodologia</summary>
      <ul className="mt-2 list-disc space-y-1 pl-4">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </details>
  );
}

export function EstimateLayout({ inputs, results }: { inputs: React.ReactNode; results: React.ReactNode }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="space-y-5">{inputs}</div>
      <div className="space-y-4">{results}</div>
    </div>
  );
}

/** Estado salvo no navegador para a estimativa não se perder ao fechar o modal. */
export function usePersistentState<T extends object>(key: string, initial: T): [T, (patch: Partial<T>) => void, () => void] {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
      return raw ? { ...initial, ...JSON.parse(raw) } : initial;
    } catch {
      return initial;
    }
  });
  const update = (patch: Partial<T>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      try { window.localStorage.setItem(key, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };
  const reset = () => {
    try { window.localStorage.removeItem(key); } catch { /* ignore */ }
    setState(initial);
  };
  return [state, update, reset];
}

export function ResetButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-xs font-medium text-[var(--crm-muted)] underline-offset-2 hover:text-[var(--crm-ink)] hover:underline">
      Restaurar premissas padrão
    </button>
  );
}
