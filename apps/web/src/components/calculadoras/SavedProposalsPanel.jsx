import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Eye, Pencil, Printer, Trash2, FileText, Loader2 } from 'lucide-react';
import Modal from '../Modal';
import {
  listManagedProposals,
  deleteManagedProposal,
  requestProposalEdit,
  buildManagedProposalPdf,
  managedProposalFileName,
} from '../../precificacao/lib/services/saved-proposals-hub';

const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'crm', label: 'Venda / Locação / Serviços' },
  { id: 'noc', label: 'NOC / SOC / SIEM' },
  { id: 'service-desk', label: 'Service Desk' },
  { id: 'printer', label: 'Impressão' },
];

const BADGE_TONE = {
  crm: 'border-cyan-400/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-100',
  noc: 'border-violet-400/40 bg-violet-500/10 text-violet-700 dark:text-violet-100',
  'service-desk': 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-100',
  printer: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-100',
};

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtMoney = (value) => brl.format(Number(value) || 0);
const fmtDateTime = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};

const btnBase = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors';
const BTN = {
  view: `${btnBase} border-indigo-400/40 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-100`,
  print: `${btnBase} border-emerald-400/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-100`,
  edit: `${btnBase} border-cyan-400/40 bg-cyan-500/10 text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-100`,
  del: `${btnBase} border-red-400/40 bg-red-500/10 text-red-700 hover:bg-red-500/20 dark:text-red-100`,
};

function printPdfBlob(blob) {
  const url = URL.createObjectURL(blob);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.src = url;
  const cleanup = () => {
    setTimeout(() => {
      iframe.remove();
      URL.revokeObjectURL(url);
    }, 60_000);
  };
  iframe.onload = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch {
      // Alguns navegadores bloqueiam print() em PDF embutido: abre em nova aba.
      window.open(url, '_blank');
    }
    cleanup();
  };
  document.body.appendChild(iframe);
}

/**
 * Pasta única "Propostas Salvas": junta as propostas de Venda/Locação/Serviços
 * (CRM) com as de NOC/SOC/SIEM, Service Desk e Outsourcing de Impressão.
 */
export default function SavedProposalsPanel({
  crmProposals = [],
  onViewCrm,
  onPrintCrm,
  onEditCrm,
  onDeleteCrm,
  onOpenCalculator,
  refreshKey,
}) {
  const [managed, setManaged] = useState([]);
  const [filter, setFilter] = useState('all');
  const [viewer, setViewer] = useState(null); // { proposal, url }
  const [busyId, setBusyId] = useState(null);
  const viewerUrlRef = useRef(null);

  const reload = useCallback(() => {
    try {
      setManaged(listManagedProposals());
    } catch (error) {
      console.error('Erro ao carregar propostas das calculadoras:', error);
      setManaged([]);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload, refreshKey]);

  useEffect(() => {
    const onStorage = () => reload();
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onStorage);
    };
  }, [reload]);

  useEffect(() => () => {
    if (viewerUrlRef.current) URL.revokeObjectURL(viewerUrlRef.current);
  }, []);

  const rows = useMemo(() => {
    const crmRows = crmProposals.map((p) => ({
      kind: 'crm',
      key: `crm-${p.id}`,
      filter: 'crm',
      number: p.number || '-',
      label: p.calculatorLabel || 'Venda / Locação / Serviços',
      client: p?.client?.companyName || 'Sem empresa',
      contact: p?.client?.contactName || '',
      title: '',
      priceLabel: 'Preço final',
      price: Number(p?.result?.finalPrice) || 0,
      extra: '',
      updatedAt: p.updatedAt || p.createdAt,
      raw: p,
    }));
    const managedRows = managed.map((p) => ({
      kind: 'managed',
      key: `${p.source}-${p.id}`,
      filter: p.source,
      number: p.number,
      label: p.calculatorLabel,
      client: p.client || 'Sem cliente',
      contact: p.contact || '',
      title: p.title || '',
      priceLabel: 'Mensal',
      price: p.monthlyPrice,
      extra: p.contractMonths ? `${p.contractMonths} meses · total ${fmtMoney(p.totalPrice)}` : '',
      updatedAt: p.updatedAt || p.createdAt,
      raw: p,
    }));
    return [...crmRows, ...managedRows].sort(
      (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime(),
    );
  }, [crmProposals, managed]);

  const counts = useMemo(() => {
    const c = { all: rows.length };
    rows.forEach((r) => { c[r.filter] = (c[r.filter] || 0) + 1; });
    return c;
  }, [rows]);

  const visible = filter === 'all' ? rows : rows.filter((r) => r.filter === filter);

  const withPdf = async (proposal, fn) => {
    setBusyId(proposal.id);
    try {
      // deixa o React pintar o estado "carregando" antes de gerar o PDF
      await new Promise((r) => setTimeout(r, 0));
      const doc = buildManagedProposalPdf(proposal);
      fn(doc);
    } catch (error) {
      console.error('Erro ao gerar PDF da proposta:', error);
      window.alert('Não foi possível gerar o PDF desta proposta.');
    } finally {
      setBusyId(null);
    }
  };

  const openViewer = (proposal) => withPdf(proposal, (doc) => {
    if (viewerUrlRef.current) URL.revokeObjectURL(viewerUrlRef.current);
    const url = URL.createObjectURL(doc.output('blob'));
    viewerUrlRef.current = url;
    setViewer({ proposal, url });
  });

  const closeViewer = () => {
    if (viewerUrlRef.current) URL.revokeObjectURL(viewerUrlRef.current);
    viewerUrlRef.current = null;
    setViewer(null);
  };

  const printManaged = (proposal) => withPdf(proposal, (doc) => printPdfBlob(doc.output('blob')));
  const downloadManaged = (proposal) => withPdf(proposal, (doc) => doc.save(managedProposalFileName(proposal)));

  const editManaged = (proposal) => {
    requestProposalEdit(proposal.source, proposal.id);
    closeViewer();
    onOpenCalculator?.(proposal.calculatorId);
  };

  const deleteManaged = (proposal) => {
    if (!window.confirm(`Excluir a proposta ${proposal.number}?`)) return;
    deleteManagedProposal(proposal);
    reload();
  };

  return (
    <section className="crm-panel p-4 md:p-5 space-y-4" data-testid="saved-proposals">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg md:text-xl font-bold text-[var(--crm-ink)]">Propostas Salvas</h3>
          <p className="text-sm text-[var(--crm-muted)]">
            {rows.length > 0
              ? `${rows.length} proposta(s) de todas as calculadoras`
              : 'Nenhuma proposta salva ainda'}
          </p>
        </div>
      </div>

      {rows.length > 0 ? (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrar por calculadora">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            const count = counts[f.id] || 0;
            if (f.id !== 'all' && count === 0) return null;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.id)}
                className={`inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[var(--crm-accent)] bg-[var(--crm-accent-soft)] text-[var(--crm-ink)]'
                    : 'border-[var(--crm-border)] text-[var(--crm-muted)] hover:text-[var(--crm-ink)]'
                }`}
              >
                {f.label}
                <span className="rounded-full bg-[var(--crm-surface-2)] px-1.5 text-[10px] tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--crm-border)] p-6 text-center text-[var(--crm-muted)]">
          Salve uma proposta em qualquer calculadora (Venda, Locação, Serviços, NOC/SOC/SIEM, Service Desk ou Impressão) para ela aparecer aqui.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((row) => {
            const p = row.raw;
            const busy = busyId === p.id;
            return (
              <div
                key={row.key}
                className="crm-card grid gap-4 p-4 lg:grid-cols-[minmax(220px,1fr)_200px_auto] lg:items-center"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-[var(--crm-ink)]">{row.number}</span>
                    <span className={`rounded border px-2 py-0.5 text-xs font-medium ${BADGE_TONE[row.filter] || BADGE_TONE.crm}`}>
                      {row.label}
                    </span>
                  </div>
                  {row.title ? <p className="truncate text-sm font-medium text-[var(--crm-ink)]">{row.title}</p> : null}
                  <p className="truncate text-sm text-[var(--crm-muted)]">
                    {row.client}{row.contact ? ` · ${row.contact}` : ''}
                  </p>
                  <p className="text-xs text-[var(--crm-muted)]">Atualizada em {fmtDateTime(row.updatedAt)}</p>
                </div>

                <div className="crm-panel-muted px-4 py-3 lg:text-right">
                  <p className="text-xs uppercase text-[var(--crm-muted)]">{row.priceLabel}</p>
                  <p className="text-lg font-semibold tabular-nums text-[var(--crm-ink)]">{fmtMoney(row.price)}</p>
                  {row.extra ? <p className="text-[11px] text-[var(--crm-muted)]">{row.extra}</p> : null}
                </div>

                <div className="flex flex-wrap gap-2 lg:justify-end">
                  {row.kind === 'crm' ? (
                    <>
                      <button type="button" className={BTN.view} onClick={() => onViewCrm?.(p)}>
                        <Eye className="h-4 w-4" /> Visualizar
                      </button>
                      <button type="button" className={BTN.print} onClick={() => onPrintCrm?.(p)}>
                        <Printer className="h-4 w-4" /> Imprimir
                      </button>
                      <button type="button" className={BTN.edit} onClick={() => onEditCrm?.(p)}>
                        <Pencil className="h-4 w-4" /> Editar
                      </button>
                      <button type="button" className={BTN.del} onClick={() => onDeleteCrm?.(p)}>
                        <Trash2 className="h-4 w-4" /> Excluir
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" className={BTN.view} disabled={busy} onClick={() => openViewer(p)}>
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />} Visualizar
                      </button>
                      <button type="button" className={BTN.print} disabled={busy} onClick={() => printManaged(p)}>
                        <Printer className="h-4 w-4" /> Imprimir
                      </button>
                      <button type="button" className={BTN.edit} onClick={() => editManaged(p)}>
                        <Pencil className="h-4 w-4" /> Editar
                      </button>
                      <button type="button" className={BTN.del} onClick={() => deleteManaged(p)}>
                        <Trash2 className="h-4 w-4" /> Excluir
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={!!viewer}
        onClose={closeViewer}
        title={viewer ? `Proposta ${viewer.proposal.number}` : 'Proposta'}
        size="large"
      >
        {viewer ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm text-[var(--crm-muted)]">
                <FileText className="h-4 w-4" />
                {viewer.proposal.calculatorLabel} · {viewer.proposal.client || 'Sem cliente'}
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={BTN.print} onClick={() => printManaged(viewer.proposal)}>
                  <Printer className="h-4 w-4" /> Imprimir
                </button>
                <button type="button" className={BTN.view} onClick={() => downloadManaged(viewer.proposal)}>
                  <Download className="h-4 w-4" /> Baixar PDF
                </button>
                <button type="button" className={BTN.edit} onClick={() => editManaged(viewer.proposal)}>
                  <Pencil className="h-4 w-4" /> Editar
                </button>
              </div>
            </div>
            <iframe
              title={`PDF da proposta ${viewer.proposal.number}`}
              src={viewer.url}
              className="h-[70vh] w-full rounded-lg border border-[var(--crm-border)] bg-white"
            />
          </div>
        ) : null}
      </Modal>
    </section>
  );
}
