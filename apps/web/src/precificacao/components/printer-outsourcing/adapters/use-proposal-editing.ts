// Porte CRM (staging) de src/hooks/use-proposal-editing.ts do SistemaPre_Dev.
//
// Original: carregava/atualizava propostas via proposalStorage
// (src/lib/pdf/services/storage — persistência local do SistemaPre, sem
// backend/API) e usava useToast.
//
// BACKEND PENDENTE: no CRM a edição deveria ler/gravar na API de propostas.
// Fallback local: lê os orçamentos gravados por use-pricing-integration
// (localStorage 'printer-outsourcing-quotes', technicalSpecs.equipments +
// clientData) e atualiza esse registro. Toast substituído por console/alert
// apenas nos erros que o usuário precisa ver.
import { useState, useCallback } from 'react';
import type { ClientData } from './ProposalClientForm';
import type { PDFClientData, ProposalData } from './pdf';
import { readLocalQuotes } from './use-pricing-integration';

interface PrinterItem {
  id: string;
  printerId?: string;
  modelo?: string;
  marca?: string;
  tipo: string;
  volumeMensal: number;
  custoPorPagina: number;
  custoMensal: number;
  custoAnual: number;
  prazoContrato: number;
  valorMensalLocacao?: number;
  isFromCatalog: boolean;
  detalhesCalculo?: any;
}

interface EditingState {
  isEditing: boolean;
  proposalId: string | null;
  printerItems: PrinterItem[];
  clientData: ClientData | null;
}

const STORAGE_KEY = 'printer-outsourcing-quotes';

export function useProposalEditing() {
  const [editingState, setEditingState] = useState<EditingState>({
    isEditing: false,
    proposalId: null,
    printerItems: [],
    clientData: null,
  });
  const [isLoading, setIsLoading] = useState(false);

  const loadProposalForEditing = useCallback(async (proposalId: string) => {
    if (!proposalId) return false;
    setIsLoading(true);
    try {
      const quote = readLocalQuotes().find((q) => q.id === proposalId);
      if (!quote) {
        console.warn(
          `[printer-outsourcing] Proposta ${proposalId} não encontrada no ` +
            'armazenamento local; edição via API do CRM pendente.',
        );
        return false;
      }
      const equipments: any[] =
        quote.technicalSpecs?.equipments || quote.technicalSpecs?.items || [];
      const printerItems: PrinterItem[] = equipments.map((item, index) => ({
        id: item.id || `item-${index}`,
        printerId: item.printerId,
        modelo: item.modelo,
        marca: item.marca,
        tipo: item.tipo,
        volumeMensal: item.volumeMensal,
        custoPorPagina: item.custoPorPagina,
        custoMensal: item.custoMensal,
        custoAnual: item.custoAnual,
        prazoContrato: item.prazoContrato,
        valorMensalLocacao: item.valorMensalLocacao,
        isFromCatalog: item.isFromCatalog || false,
        detalhesCalculo: item.detalhesCalculo,
      }));
      const cd = quote.clientData || {};
      const clientData: ClientData = {
        razaoSocial: cd.razaoSocial || quote.clientName || '',
        nomeContato: cd.nomeContato || '',
        telefoneCliente: cd.telefoneCliente || '',
        emailCliente: cd.emailCliente || '',
        nomeProjeto: cd.nomeProjeto || quote.name || '',
        nomeGerente: cd.nomeGerente || '',
        telefoneGerente: cd.telefoneGerente || '',
        emailGerente: cd.emailGerente || '',
      };
      setEditingState({ isEditing: true, proposalId, printerItems, clientData });
      return true;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const startEditing = useCallback(
    async (proposalId: string) => loadProposalForEditing(proposalId),
    [loadProposalForEditing],
  );

  const cancelEditing = useCallback(() => {
    setEditingState({
      isEditing: false,
      proposalId: null,
      printerItems: [],
      clientData: null,
    });
  }, []);

  const updateProposal = useCallback(
    async (
      newProposalData: ProposalData,
      newClientData: PDFClientData,
      _pdfBlob: Blob,
    ) => {
      if (!editingState.isEditing || !editingState.proposalId) {
        throw new Error('No proposal is currently being edited');
      }
      setIsLoading(true);
      try {
        console.warn(
          '[printer-outsourcing] Proposta atualizada apenas localmente; ' +
            'integração com a API do CRM pendente.',
          editingState.proposalId,
        );
        const quotes = readLocalQuotes();
        const idx = quotes.findIndex((q) => q.id === editingState.proposalId);
        if (idx >= 0) {
          quotes[idx] = {
            ...quotes[idx],
            clientName: newClientData.companyName || quotes[idx].clientName,
            totalPrice: newProposalData.totalAnnual,
            updatedAt: new Date().toISOString(),
            technicalSpecs: {
              ...(quotes[idx].technicalSpecs || {}),
              custoMensalTotal: newProposalData.totalMonthly,
              monthlyPrice: newProposalData.totalMonthly,
              volumeTotalMensal: newProposalData.totalVolume,
              equipments: newProposalData.equipments.map((e) => ({
                id: e.id,
                modelo: e.model,
                marca: e.brand,
                tipo: e.type,
                volumeMensal: e.monthlyVolume,
                custoPorPagina: e.pageCost,
                custoMensal: e.monthlyCost,
                custoAnual: e.monthlyCost * e.contractMonths,
                prazoContrato: e.contractMonths,
              })),
            },
          };
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(quotes));
        }
        const id = editingState.proposalId;
        cancelEditing();
        return id;
      } finally {
        setIsLoading(false);
      }
    },
    [editingState, cancelEditing],
  );

  return {
    isEditing: editingState.isEditing,
    isLoading,
    editingData: editingState.isEditing ? editingState : null,
    startEditing,
    cancelEditing,
    updateProposal,
    isCurrentlyEditing: () => editingState.isEditing,
    printerItems: editingState.printerItems,
    clientData: editingState.clientData,
    proposalId: editingState.proposalId,
    originalProposal: null,
  };
}
