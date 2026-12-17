// Porte CRM (staging) de src/hooks/use-pricing-integration.ts do SistemaPre_Dev.
//
// Original: criava o orçamento via QuoteContext/useQuoteIntegration
// (estado em memória + localStorage do SistemaPre; sem backend/API).
//
// BACKEND PENDENTE: no CRM o orçamento deveria ser criado pela API de
// orçamentos/propostas. Enquanto não há endpoint ligado, este adapter é o
// fallback local: grava em localStorage 'printer-outsourcing-quotes' e
// devolve o objeto criado (mesmo formato/id do original). Sinalizado com
// console.warn para não passar por integração real.
import { useCallback } from 'react';

export interface PricingProposalInput {
  name: string;
  clientName: string;
  totalPrice: number;
  module: string;
  modality?: string;
  technicalSpecs?: any;
  clientData?: any;
}

export interface CreatedQuote extends PricingProposalInput {
  id: string;
  date: string;
}

const STORAGE_KEY = 'printer-outsourcing-quotes';

export function readLocalQuotes(): CreatedQuote[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function usePricingIntegration() {
  const createQuoteFromPricingData = useCallback(
    (proposalData: PricingProposalInput): CreatedQuote => {
      const quote: CreatedQuote = {
        id: `${proposalData.module.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: proposalData.name,
        clientName: proposalData.clientName,
        date: new Date().toISOString(),
        totalPrice: proposalData.totalPrice,
        module: proposalData.module,
        modality: proposalData.modality,
        clientData: proposalData.clientData,
        technicalSpecs: proposalData.technicalSpecs,
      };
      console.warn(
        '[printer-outsourcing] Orçamento salvo apenas localmente ' +
          `(${STORAGE_KEY}); integração com a API do CRM pendente.`,
        quote.id,
      );
      try {
        const quotes = readLocalQuotes();
        quotes.push(quote);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(quotes));
      } catch (error) {
        console.error('Erro ao salvar orçamento local:', error);
        throw error;
      }
      return quote;
    },
    [],
  );

  return { createQuoteFromPricingData };
}
