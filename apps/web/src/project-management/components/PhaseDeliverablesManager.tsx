import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Plus,
  Search,
  FileCheck2,
  ExternalLink,
  Printer,
  Trash2,
  Edit3,
  UserCheck,
  ListChecks,
  X,
  Send
} from 'lucide-react';
import type { Issue, Space } from '../types';
import { exportPhaseDeliverablesPdf } from './phaseDeliverablePdfExport';
import { getEvidenceUrls } from './phaseDeliverableEvidence';

export type DeliverableStatus =
  | 'RASCUNHO'
  | 'ENVIADO_ACEITE'
  | 'ACEITO'
  | 'ACEITO_RESSALVAS'
  | 'RECUSADO';

export interface AcceptanceCriterion {
  id: string;
  description: string;
  status: 'PENDENTE' | 'ATENDIDO' | 'NAO_ATENDIDO';
}

export interface PhaseDeliverable {
  id: string;
  code: string;
  version: string;
  title: string;
  phaseId: string;
  phaseName: string;
  responsibleName: string;
  plannedDate: string;
  deliveredDate: string;
  scopeDescription: string;
  evidenceUrl: string;
  evidenceUrls?: string[];
  technicalNotes: string;
  criteria: AcceptanceCriterion[];
  status: DeliverableStatus;
  clientApproverName: string;
  clientApproverRole: string;
  clientApproverEmail: string;
  acceptanceDate: string;
  clientFeedback: string;
  formalSignOffConfirmed: boolean;
  updatedAt: string;
}

interface PhaseDeliverablesManagerProps {
  project: Space;
  issues: Issue[];
  deliverables: PhaseDeliverable[];
  onChange: (updated: PhaseDeliverable[]) => void;
}

const STATUS_CONFIG: Record<
  DeliverableStatus,
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  RASCUNHO: {
    label: 'Em Preparação',
    badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    icon: Clock
  },
  ENVIADO_ACEITE: {
    label: 'Aguardando Aceite',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    icon: Send
  },
  ACEITO: {
    label: 'Aceito pelo Cliente',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    icon: CheckCircle2
  },
  ACEITO_RESSALVAS: {
    label: 'Aceito com Ressalvas',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    icon: AlertTriangle
  },
  RECUSADO: {
    label: 'Recusado / Retrabalho',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    icon: XCircle
  }
};

function createEmptyDeliverable(nextIndex: number, project: Space): PhaseDeliverable {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: `del-${Date.now()}`,
    code: `ENT-${String(nextIndex).padStart(2, '0')}`,
    version: 'v1.0',
    title: '',
    phaseId: '',
    phaseName: '',
    responsibleName: project.manager || '',
    plannedDate: today,
    deliveredDate: today,
    scopeDescription: '',
    evidenceUrl: '',
    technicalNotes: '',
    criteria: [
      { id: `crit-${Date.now()}-1`, description: 'Escopo funcional validado conforme especificado', status: 'PENDENTE' },
      { id: `crit-${Date.now()}-2`, description: 'Evidências técnicas e documentação anexadas', status: 'PENDENTE' }
    ],
    status: 'RASCUNHO',
    clientApproverName: project.sponsor || '',
    clientApproverRole: '',
    clientApproverEmail: '',
    acceptanceDate: '',
    clientFeedback: '',
    formalSignOffConfirmed: false,
    updatedAt: new Date().toISOString()
  };
}

export default function PhaseDeliverablesManager({
  project,
  issues,
  deliverables,
  onChange
}: PhaseDeliverablesManagerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DeliverableStatus>('ALL');
  const [phaseFilter, setPhaseFilter] = useState<string>('ALL');
  const [editingItem, setEditingItem] = useState<PhaseDeliverable | null>(null);
  const [newCriterionText, setNewCriterionText] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const phaseCoverage = useMemo(() => {
    const totalPhases = issues.length;
    const linkedPhaseIds = new Set(deliverables.map((d) => d.phaseId).filter(Boolean));
    const coveredPhases = issues.filter((i) => linkedPhaseIds.has(i.id)).length;
    const unlinkedPhases = issues.filter((i) => !linkedPhaseIds.has(i.id));
    return { totalPhases, coveredPhases, unlinkedPhases };
  }, [issues, deliverables]);

  const handleSyncPhases = () => {
    if (phaseCoverage.unlinkedPhases.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    const created: PhaseDeliverable[] = phaseCoverage.unlinkedPhases.map((phase, idx) => {
      const nextNum = deliverables.length + idx + 1;
      const isDone = String(phase.status || '').toUpperCase().includes('CONCLU');
      return {
        id: `del-phase-${phase.id}-${Date.now()}`,
        code: `ENT-${String(nextNum).padStart(2, '0')}`,
        version: 'v1.0',
        title: phase.title,
        phaseId: phase.id,
        phaseName: phase.key ? `${phase.key} — ${phase.title}` : phase.title,
        responsibleName: phase.assignee?.name || project.manager || '',
        plannedDate: phase.dueDate || today,
        deliveredDate: isDone ? (phase.dueDate || today) : '',
        scopeDescription: phase.description || `Entrega referente à fase: ${phase.title}`,
        evidenceUrl: '',
        technicalNotes: '',
        criteria: [
          {
            id: `crit-${phase.id}-1`,
            description: `Conclusão e validação técnica da fase "${phase.title}"`,
            status: isDone ? 'ATENDIDO' : 'PENDENTE'
          }
        ],
        status: isDone ? 'ENVIADO_ACEITE' : 'RASCUNHO',
        clientApproverName: project.sponsor || '',
        clientApproverRole: '',
        clientApproverEmail: '',
        acceptanceDate: '',
        clientFeedback: '',
        formalSignOffConfirmed: false,
        updatedAt: new Date().toISOString()
      };
    });
    onChange([...deliverables, ...created]);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExportSelected = () => {
    const itemsToExport = deliverables.filter((d) => selectedIds.includes(d.id));
    if (itemsToExport.length === 0) return;
    exportPhaseDeliverablesPdf(project, itemsToExport);
  };

  const phaseOptions = useMemo(() => {
    const map = new Map<string, string>();
    issues.forEach((issue) => {
      if (issue.title) {
        map.set(issue.id, issue.key ? `${issue.key} — ${issue.title}` : issue.title);
      }
    });
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [issues]);

  const stats = useMemo(() => {
    const total = deliverables.length;
    const awaiting = deliverables.filter((d) => d.status === 'ENVIADO_ACEITE').length;
    const accepted = deliverables.filter((d) => d.status === 'ACEITO' || d.status === 'ACEITO_RESSALVAS').length;
    const rejected = deliverables.filter((d) => d.status === 'RECUSADO').length;
    return { total, awaiting, accepted, rejected };
  }, [deliverables]);

  const filteredDeliverables = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return deliverables.filter((item) => {
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchesPhase = phaseFilter === 'ALL' || item.phaseId === phaseFilter;
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.phaseName.toLowerCase().includes(q) ||
        item.clientApproverName.toLowerCase().includes(q);
      return matchesStatus && matchesPhase && matchesSearch;
    });
  }, [deliverables, searchTerm, statusFilter, phaseFilter]);

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!editingItem.title.trim()) return;

    const updatedItem: PhaseDeliverable = {
      ...editingItem,
      evidenceUrls: getEvidenceUrls(editingItem),
      evidenceUrl: getEvidenceUrls(editingItem)[0] || '',
      updatedAt: new Date().toISOString()
    };

    const exists = deliverables.some((d) => d.id === updatedItem.id);
    const nextList = exists
      ? deliverables.map((d) => (d.id === updatedItem.id ? updatedItem : d))
      : [...deliverables, updatedItem];

    onChange(nextList);
    setEditingItem(null);
    setNewCriterionText('');
  };

  const handleDelete = (id: string) => {
    onChange(deliverables.filter((d) => d.id !== id));
  };

  const handlePrintAcceptanceTerm = (item: PhaseDeliverable) => {
    exportPhaseDeliverablesPdf(project, [item]);
  };

  return (
    <div className="space-y-4">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface)] p-3.5">
          <div className="text-[11px] font-bold uppercase text-[var(--crm-muted)]">Total de Entregas</div>
          <div className="mt-1 text-2xl font-black text-[var(--crm-ink)]">{stats.total}</div>
        </div>
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5">
          <div className="text-[11px] font-bold uppercase text-amber-300">Aguardando Aceite</div>
          <div className="mt-1 text-2xl font-black text-amber-300">{stats.awaiting}</div>
        </div>
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
          <div className="text-[11px] font-bold uppercase text-emerald-300">Aceitas pelo Cliente</div>
          <div className="mt-1 text-2xl font-black text-emerald-300">{stats.accepted}</div>
        </div>
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5">
          <div className="text-[11px] font-bold uppercase text-rose-300">Recusadas / Retrabalho</div>
          <div className="mt-1 text-2xl font-black text-rose-300">{stats.rejected}</div>
        </div>
      </div>

      {/* Barra de Filtros e Ação */}
      <div className="rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface)] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black flex items-center gap-2 text-[var(--crm-ink)]">
              <FileCheck2 className="h-4 w-4 text-emerald-400" />
              Entregas das Fases & Aceite do Cliente
            </h3>
            <p className="text-xs text-[var(--crm-muted)]">
              Gerencie entregáveis por fase, critérios de aceite, evidências técnicas e aprovação formal do cliente.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {phaseCoverage.unlinkedPhases.length > 0 && (
              <button
                type="button"
                onClick={handleSyncPhases}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 px-3 py-2 text-xs font-bold text-sky-300 transition-colors"
                title="Gerar entregas automaticamente para as fases do projeto ainda não vinculadas"
              >
                <ListChecks className="h-3.5 w-3.5" /> Sincronizar Fases ({phaseCoverage.unlinkedPhases.length})
              </button>
            )}
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={handleExportSelected}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-2 text-xs font-bold text-emerald-300 transition-colors"
              >
                <Printer className="h-3.5 w-3.5" /> Exportar Selecionada(s) ({selectedIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditingItem(createEmptyDeliverable(deliverables.length + 1, project))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] px-3.5 py-2 text-xs font-bold text-white transition-colors"
            >
              <Plus className="h-3.5 w-3.5" /> Nova Entrega de Fase
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--crm-muted)]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por código, título, fase ou aprovador..."
              className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] pl-8 pr-3 py-1.5 text-xs text-[var(--crm-ink)] focus:outline-none focus:border-[#2563eb]"
            />
          </div>
          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            className="rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-3 py-1.5 text-xs text-[var(--crm-ink)] focus:outline-none focus:border-[#2563eb] max-w-[240px]"
          >
            <option value="ALL">Todas as Fases ({phaseCoverage.coveredPhases}/{phaseCoverage.totalPhases})</option>
            {phaseOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | DeliverableStatus)}
            className="rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-3 py-1.5 text-xs text-[var(--crm-ink)] focus:outline-none focus:border-[#2563eb]"
          >
            <option value="ALL">Todos os Status</option>
            <option value="RASCUNHO">Em Preparação</option>
            <option value="ENVIADO_ACEITE">Aguardando Aceite</option>
            <option value="ACEITO">Aceito pelo Cliente</option>
            <option value="ACEITO_RESSALVAS">Aceito com Ressalvas</option>
            <option value="RECUSADO">Recusado / Retrabalho</option>
          </select>
        </div>

        {/* Lista de Entregas */}
        {filteredDeliverables.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--crm-border)] p-8 text-center text-xs text-[var(--crm-muted)]">
            Nenhuma entrega registrada para os filtros selecionados. Clique em <strong>Nova Entrega de Fase</strong> para começar.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredDeliverables.map((item) => {
              const cfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.RASCUNHO;
              const StatusIcon = cfg.icon;
              const metCount = item.criteria.filter((c) => c.status === 'ATENDIDO').length;

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface-2)]/60 p-3.5 hover:border-[#2563eb]/40 transition-colors"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-[240px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggleSelect(item.id)}
                          className="h-3.5 w-3.5 rounded border-[var(--crm-border)] cursor-pointer"
                          title="Selecionar entrega para exportação"
                        />
                        <span className="text-xs font-black text-[#38bdf8]">{item.code}</span>
                        <span className="rounded bg-[var(--crm-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--crm-muted)] border border-[var(--crm-border)]">
                          {item.version}
                        </span>
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${cfg.badgeClass}`}>
                          <StatusIcon className="h-3 w-3" />
                          {cfg.label}
                        </span>
                        {item.phaseName && (
                          <span className="text-[11px] text-[var(--crm-muted)]">
                            • Fase: <strong className="text-[var(--crm-ink)]">{item.phaseName}</strong>
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-[var(--crm-ink)]">{item.title}</div>
                      {item.scopeDescription && (
                        <p className="text-xs text-[var(--crm-muted)] line-clamp-2">{item.scopeDescription}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {getEvidenceUrls(item).map((url, index, urls) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-[var(--crm-border)] px-2 py-1 text-[11px] font-semibold text-[var(--crm-ink)] hover:bg-[var(--crm-surface)]"
                          title={`Abrir evidência: ${url}`}
                        >
                          <ExternalLink className="h-3 w-3" /> Evidência{urls.length > 1 ? ` ${index + 1}` : ''}
                        </a>
                      ))}
                      <button
                        type="button"
                        onClick={() => handlePrintAcceptanceTerm(item)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--crm-border)] px-2 py-1 text-[11px] font-semibold text-[var(--crm-ink)] hover:bg-[var(--crm-surface)]"
                        title="Imprimir Termo de Aceite (TRD)"
                      >
                        <Printer className="h-3 w-3" /> Termo
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingItem({ ...item, evidenceUrls: getEvidenceUrls(item).length ? getEvidenceUrls(item) : [''] })}
                        className="inline-flex items-center gap-1 rounded border border-[#2563eb]/40 bg-[#2563eb]/10 px-2.5 py-1 text-[11px] font-bold text-[#38bdf8] hover:bg-[#2563eb]/20"
                      >
                        <Edit3 className="h-3 w-3" /> Gerenciar / Aceite
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="p-1.5 rounded text-[var(--crm-muted)] hover:text-rose-400 hover:bg-rose-500/10"
                        title="Excluir entrega"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[var(--crm-border)]/60 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-[var(--crm-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <ListChecks className="h-3.5 w-3.5 text-sky-400" />
                      Critérios: <strong className="text-[var(--crm-ink)]">{metCount}/{item.criteria.length}</strong> atendidos
                    </span>
                    <span>
                      Entrega: <strong className="text-[var(--crm-ink)]">{item.deliveredDate || '—'}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                      Aprovador Cliente:{' '}
                      <strong className="text-[var(--crm-ink)]">{item.clientApproverName || 'Não definido'}</strong>
                      {item.acceptanceDate ? ` (${item.acceptanceDate})` : ''}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Estruturado de Entrega & Aceite do Cliente */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] shadow-2xl overflow-hidden my-8">
            <div className="flex items-center justify-between border-b border-[var(--crm-border)] px-5 py-3.5 bg-[var(--crm-surface-2)]">
              <div>
                <h3 className="text-sm font-black text-[var(--crm-ink)]">
                  Formulário de Entrega de Fase & Aceite do Cliente
                </h3>
                <p className="text-[11px] text-[var(--crm-muted)]">
                  Preencha os dados da entrega, critérios de validação e o registro formal de aceite.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg p-1 text-[var(--crm-muted)] hover:text-[var(--crm-ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-5 space-y-5 max-h-[78vh] overflow-y-auto text-xs">
              {/* 1. Identificação */}
              <div className="space-y-3">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-[#38bdf8]">
                  1. Identificação da Entrega
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">Código</label>
                    <input
                      value={editingItem.code}
                      onChange={(e) => setEditingItem({ ...editingItem, code: e.target.value })}
                      className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">Versão</label>
                    <input
                      value={editingItem.version}
                      onChange={(e) => setEditingItem({ ...editingItem, version: e.target.value })}
                      placeholder="v1.0"
                      className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">Título da Entrega *</label>
                    <input
                      value={editingItem.title}
                      onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                      placeholder="Ex: Implantação do Módulo de Rede e Testes"
                      className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">Fase do Projeto</label>
                    {phaseOptions.length > 0 ? (
                      <select
                        value={editingItem.phaseId}
                        onChange={(e) => {
                          const opt = phaseOptions.find((o) => o.id === e.target.value);
                          setEditingItem({
                            ...editingItem,
                            phaseId: e.target.value,
                            phaseName: opt ? opt.label : editingItem.phaseName
                          });
                        }}
                        className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                      >
                        <option value="">Selecione uma fase...</option>
                        {phaseOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={editingItem.phaseName}
                        onChange={(e) => setEditingItem({ ...editingItem, phaseName: e.target.value })}
                        placeholder="Nome da fase"
                        className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">Responsável Interno</label>
                    <input
                      value={editingItem.responsibleName}
                      onChange={(e) => setEditingItem({ ...editingItem, responsibleName: e.target.value })}
                      className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">Data da Entrega</label>
                    <input
                      type="date"
                      value={editingItem.deliveredDate}
                      onChange={(e) => setEditingItem({ ...editingItem, deliveredDate: e.target.value })}
                      className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Escopo e Evidências */}
              <div className="space-y-3 pt-3 border-t border-[var(--crm-border)]">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-[#38bdf8]">
                  2. Escopo Entregue & Evidências Técnicas
                </h4>
                <div>
                  <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">Descrição do Escopo Entregue</label>
                  <textarea
                    rows={2}
                    value={editingItem.scopeDescription}
                    onChange={(e) => setEditingItem({ ...editingItem, scopeDescription: e.target.value })}
                    placeholder="Detalhe o que está sendo entregue nesta fase..."
                    className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-bold text-[var(--crm-muted)]">Links de Evidência / Documentação (URLs)</span>
                    <button
                      type="button"
                      onClick={() => setEditingItem({ ...editingItem, evidenceUrls: [...(editingItem.evidenceUrls ?? [editingItem.evidenceUrl || '']), ''] })}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#38bdf8]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Adicionar link
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(editingItem.evidenceUrls ?? [editingItem.evidenceUrl || '']).map((url, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <input
                          type="url"
                          aria-label={`Link da evidência ${index + 1}`}
                          value={url}
                          onChange={(e) => {
                            const urls = [...(editingItem.evidenceUrls ?? [editingItem.evidenceUrl || ''])];
                            urls[index] = e.target.value;
                            setEditingItem({ ...editingItem, evidenceUrls: urls });
                          }}
                          placeholder="https://..."
                          className="min-w-0 flex-1 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                        />
                        <button
                          type="button"
                          aria-label={`Remover link da evidência ${index + 1}`}
                          onClick={() => setEditingItem({ ...editingItem, evidenceUrls: (editingItem.evidenceUrls ?? [editingItem.evidenceUrl || '']).filter((_, i) => i !== index) })}
                          className="rounded p-1.5 text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3. Critérios de Aceite */}
              <div className="space-y-2.5 pt-3 border-t border-[var(--crm-border)]">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-[#38bdf8]">
                  3. Critérios de Aceite (Checklist)
                </h4>
                <div className="space-y-2">
                  {editingItem.criteria.map((c) => (
                    <div key={c.id} className="flex items-center gap-2 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5">
                      <input
                        value={c.description}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            criteria: editingItem.criteria.map((x) =>
                              x.id === c.id ? { ...x, description: e.target.value } : x
                            )
                          })
                        }
                        className="flex-1 bg-transparent text-[var(--crm-ink)] focus:outline-none"
                      />
                      <select
                        value={c.status}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            criteria: editingItem.criteria.map((x) =>
                              x.id === c.id ? { ...x, status: e.target.value as AcceptanceCriterion['status'] } : x
                            )
                          })
                        }
                        className="rounded border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2 py-1 text-[11px] text-[var(--crm-ink)]"
                      >
                        <option value="PENDENTE">Pendente</option>
                        <option value="ATENDIDO">Atendido</option>
                        <option value="NAO_ATENDIDO">Não Atendido</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingItem({
                            ...editingItem,
                            criteria: editingItem.criteria.filter((x) => x.id !== c.id)
                          })
                        }
                        className="text-[var(--crm-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={newCriterionText}
                    onChange={(e) => setNewCriterionText(e.target.value)}
                    placeholder="Adicionar novo critério de aceite..."
                    className="flex-1 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCriterionText.trim()) return;
                      setEditingItem({
                        ...editingItem,
                        criteria: [
                          ...editingItem.criteria,
                          { id: `crit-${Date.now()}`, description: newCriterionText.trim(), status: 'PENDENTE' }
                        ]
                      });
                      setNewCriterionText('');
                    }}
                    className="rounded-lg border border-[#2563eb]/40 bg-[#2563eb]/10 px-3 py-1.5 font-bold text-[#38bdf8]"
                  >
                    + Critério
                  </button>
                </div>
              </div>

              {/* 4. Aceite Formal do Cliente */}
              <div className="space-y-3 pt-3 border-t border-[var(--crm-border)]">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
                  4. Aceite Formal do Cliente (Sign-off)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">Decisão / Status do Aceite</label>
                    <select
                      value={editingItem.status}
                      onChange={(e) => setEditingItem({ ...editingItem, status: e.target.value as DeliverableStatus })}
                      className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 font-bold text-[var(--crm-ink)]"
                    >
                      <option value="RASCUNHO">Em Preparação (Rascunho)</option>
                      <option value="ENVIADO_ACEITE">Enviado para Aceite do Cliente</option>
                      <option value="ACEITO">Aceito Integralmente pelo Cliente</option>
                      <option value="ACEITO_RESSALVAS">Aceito com Ressalvas (Pendências Menores)</option>
                      <option value="RECUSADO">Recusado (Retorna para Retrabalho)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">Data do Aceite / Parecer</label>
                    <input
                      type="date"
                      value={editingItem.acceptanceDate}
                      onChange={(e) => setEditingItem({ ...editingItem, acceptanceDate: e.target.value })}
                      className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">Nome do Aprovador (Cliente)</label>
                    <input
                      value={editingItem.clientApproverName}
                      onChange={(e) => setEditingItem({ ...editingItem, clientApproverName: e.target.value })}
                      placeholder="Nome completo"
                      className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">Cargo / Área</label>
                    <input
                      value={editingItem.clientApproverRole}
                      onChange={(e) => setEditingItem({ ...editingItem, clientApproverRole: e.target.value })}
                      placeholder="Ex: Gestor de TI"
                      className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">E-mail do Aprovador</label>
                    <input
                      type="email"
                      value={editingItem.clientApproverEmail}
                      onChange={(e) => setEditingItem({ ...editingItem, clientApproverEmail: e.target.value })}
                      placeholder="cliente@empresa.com"
                      className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[var(--crm-muted)] mb-1">
                    Observações, Ressalvas ou Motivo da Recusa
                  </label>
                  <textarea
                    rows={2}
                    value={editingItem.clientFeedback}
                    onChange={(e) => setEditingItem({ ...editingItem, clientFeedback: e.target.value })}
                    placeholder="Registre o parecer do cliente, eventuais ressalvas ou justificativa..."
                    className="w-full rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2.5 py-1.5 text-[var(--crm-ink)]"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-[var(--crm-ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingItem.formalSignOffConfirmed}
                    onChange={(e) => setEditingItem({ ...editingItem, formalSignOffConfirmed: e.target.checked })}
                    className="rounded border-[var(--crm-border)]"
                  />
                  Confirmo que o aceite/parecer acima foi validado formalmente com o representante do cliente.
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--crm-border)]">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-lg border border-[var(--crm-border)] px-4 py-2 font-semibold text-[var(--crm-muted)] hover:text-[var(--crm-ink)]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] px-4 py-2 font-bold text-white"
                >
                  Salvar Entrega
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
