// Porte CRM (staging) de PrinterModuleWrapper.tsx do SistemaPre_Dev.
//
// Entry real da calculadora no SistemaPre: este wrapper
// (landing -> dados do cliente -> PrinterOutsourcingModule).
//
// Adaptações para o CRM:
// - PrinterLandingPage/ModuleLauncher NÃO portados (landing, sem cálculo):
//   o fluxo começa direto em 'client-data'; 'landing' gravado em
//   localStorage é mapeado para 'client-data' e "voltar" retorna a
//   'client-data'.
// - Removida a escrita de 'sistema-pre-active-tab' (shell do SistemaPre).
// - Mesmas chaves de localStorage da view e dos dados do cliente.
import React, { useEffect, useState } from 'react';
import { takeProposalEditRequest } from '@/lib/services/saved-proposals-hub';
import { PrinterOutsourcingModule } from './PrinterOutsourcingModule';
import {
  ProposalClientDataForm,
  type ProposalClientData,
} from './adapters/ProposalClientDataForm';

interface PrinterModuleWrapperProps {
  onNavigateToQuotes?: () => void;
}

type PrinterView = 'client-data' | 'pricing' | 'admin';
const PRINTER_VIEW_STORAGE_KEY = 'printer-module-view';
const PRINTER_CLIENT_DATA_STORAGE_KEY = 'printer-module-client-data';
const PRINTER_VIEWS: PrinterView[] = ['client-data', 'pricing', 'admin'];

function readStoredView(): PrinterView {
  if (typeof window === 'undefined') return 'client-data';
  const stored = window.localStorage.getItem(
    PRINTER_VIEW_STORAGE_KEY,
  ) as PrinterView | null;
  return stored && PRINTER_VIEWS.includes(stored) ? stored : 'client-data';
}

function readStoredClientData(): ProposalClientData | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(PRINTER_CLIENT_DATA_STORAGE_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    window.localStorage.removeItem(PRINTER_CLIENT_DATA_STORAGE_KEY);
    return null;
  }
}

export function PrinterModuleWrapper({
  onNavigateToQuotes,
}: PrinterModuleWrapperProps = {}) {
  // Pedido de edição vindo da pasta "Propostas Salvas" (Calculadoras)
  const [editingProposalId, setEditingProposalId] = useState<string | null>(
    () => takeProposalEditRequest('printer'),
  );
  const [view, setViewState] = useState<PrinterView>(() =>
    editingProposalId ? 'pricing' : readStoredView(),
  );
  const [clientData, setClientData] = useState<ProposalClientData | null>(
    readStoredClientData,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(PRINTER_VIEW_STORAGE_KEY, view);
  }, [view]);

  const setView = (nextView: PrinterView) => {
    setViewState(nextView);
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(PRINTER_VIEW_STORAGE_KEY, nextView);
  };

  const setStoredClientData = (data: ProposalClientData | null) => {
    setClientData(data);
    if (typeof window === 'undefined') return;
    if (data) {
      window.localStorage.setItem(
        PRINTER_CLIENT_DATA_STORAGE_KEY,
        JSON.stringify(data),
      );
    } else {
      window.localStorage.removeItem(PRINTER_CLIENT_DATA_STORAGE_KEY);
    }
  };

  if (view === 'client-data') {
    return (
      <ProposalClientDataForm
        moduleType="printer"
        onSubmit={(data) => {
          setStoredClientData(data);
          setView('pricing');
        }}
        onSkip={() => {
          setStoredClientData(null);
          setView('pricing');
        }}
        onBack={() => setView('client-data')}
      />
    );
  }

  return (
    <PrinterOutsourcingModule
      onNavigateToProposals={onNavigateToQuotes}
      proposalClientData={clientData}
      onBack={() => setView('client-data')}
      editingProposalId={editingProposalId}
      onFinishEditing={() => setEditingProposalId(null)}
    />
  );
}
