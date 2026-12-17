// Propostas de Service Desk salvas no fim do assistente.
// Guarda o snapshot completo (ServiceDeskData) para permitir editar depois.

import type { ServiceDeskData } from '@/lib/types/service-desk-pricing';

export const SD_PROPOSALS_STORAGE_KEY = 'sd-propostas-salvas-v1';

export interface ServiceDeskSavedProposal {
  id: string;
  number: string;
  projectName: string;
  clientName: string;
  /** Valor total do contrato (budget.totalPrice). */
  contractPrice: number;
  monthlyPrice: number;
  monthlyCost: number;
  marginPct: number;
  headcount: number;
  contractMonths: number;
  createdAt: string;
  updatedAt: string;
  data: ServiceDeskData;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

function reviveDates(_key: string, value: unknown) {
  if (typeof value === 'string' && ISO_DATE.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date;
  }
  if (value && typeof value === 'object' && (value as any).__type === 'Date') {
    return new Date((value as any).value);
  }
  return value;
}

export function listServiceDeskProposals(): ServiceDeskSavedProposal[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SD_PROPOSALS_STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && item.id && item.data)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch {
    return [];
  }
}

function writeAll(proposals: ServiceDeskSavedProposal[]): boolean {
  try {
    window.localStorage.setItem(SD_PROPOSALS_STORAGE_KEY, JSON.stringify(proposals));
    return true;
  } catch (error) {
    console.error('Erro ao salvar propostas de Service Desk:', error);
    return false;
  }
}

/** Devolve os dados da proposta com as datas reconstruídas, prontos para o assistente. */
export function restoreProposalData(proposal: ServiceDeskSavedProposal): ServiceDeskData {
  return JSON.parse(JSON.stringify(proposal.data), reviveDates);
}

function nextNumber(existing: ServiceDeskSavedProposal[], now: Date): string {
  const year = now.getFullYear();
  const prefix = `SD-${year}-`;
  const maxSeq = existing
    .map((item) => item.number)
    .filter((number) => number?.startsWith(prefix))
    .map((number) => Number(number.slice(prefix.length)) || 0)
    .reduce((max, value) => Math.max(max, value), 0);
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function summarizeServiceDeskData(data: ServiceDeskData) {
  // O orçamento guarda valores do contrato inteiro; o mensal divide pelo prazo.
  const contractMonths = Number(data?.project?.contractPeriod?.durationMonths) || 0;
  const months = Math.max(1, contractMonths || 12);
  const contractPrice = Number(data?.budget?.totalPrice) || 0;
  const contractCost = Number(data?.budget?.totalCosts) || 0;
  return {
    projectName: data?.project?.name || 'Projeto de Service Desk',
    clientName: data?.project?.client?.name || '',
    contractPrice,
    monthlyPrice: contractPrice / months,
    monthlyCost: contractCost / months,
    // Margem líquida: desconta custos e impostos sobre a receita.
    marginPct: contractPrice > 0
      ? ((contractPrice - contractCost - (Number(data?.budget?.taxes?.total) || 0)) / contractPrice) * 100
      : 0,
    headcount: (data?.team || []).reduce((sum, member: any) => sum + (Number(member?.quantity) || 0), 0),
    contractMonths
  };
}

/**
 * Salva (ou atualiza, quando `id` já existe) a proposta.
 * Retorna a proposta gravada, ou null se o navegador recusar o armazenamento.
 */
export function saveServiceDeskProposal(data: ServiceDeskData, id?: string | null): ServiceDeskSavedProposal | null {
  const all = listServiceDeskProposals();
  const existing = id ? all.find((item) => item.id === id) : undefined;
  const now = new Date();
  const record: ServiceDeskSavedProposal = {
    id: existing?.id || `sdp-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    number: existing?.number || nextNumber(all, now),
    createdAt: existing?.createdAt || now.toISOString(),
    updatedAt: now.toISOString(),
    ...summarizeServiceDeskData(data),
    data: JSON.parse(JSON.stringify(data))
  };
  const next = existing
    ? all.map((item) => (item.id === record.id ? record : item))
    : [record, ...all];
  return writeAll(next) ? record : null;
}

export function deleteServiceDeskProposal(id: string): boolean {
  return writeAll(listServiceDeskProposals().filter((item) => item.id !== id));
}
