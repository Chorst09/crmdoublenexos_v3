/**
 * Adaptado de SistemaPre_Dev src/hooks/use-pricing-integration.ts.
 * Original dependia de QuoteContext (@/contexts/QuoteContext, que por sua vez
 * importa initialQuotes de @/lib/data). No CRM não há esse provider, então o
 * fallback local original (useQuoteIntegration) é usado diretamente e o
 * orçamento gerado é persistido em localStorage na mesma chave que o
 * QuoteProvider usava ('quotes-storage-v3'), sem duplicar por id.
 * Sem backend/API: tudo local, como na fonte.
 */
import { useCallback } from 'react';
import { PricingProposal, useQuoteIntegration } from '@/hooks/use-quote-integration';

const QUOTES_STORAGE_KEY = 'quotes-storage-v3';

function persistQuoteLocally(quote: unknown) {
  if (typeof window === 'undefined') return;
  try {
    const stored = localStorage.getItem(QUOTES_STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    const quotes = Array.isArray(parsed) ? parsed : [];
    const id = (quote as { id?: string })?.id;
    if (!quotes.some((q: { id?: string }) => q?.id === id)) {
      quotes.push(quote);
      localStorage.setItem(QUOTES_STORAGE_KEY, JSON.stringify(quotes));
    }
  } catch (error) {
    console.error('Erro ao persistir orçamento localmente:', error);
  }
}

export function usePricingIntegration() {
  const { createQuoteFromProposal: createQuoteFromProposalFallback } = useQuoteIntegration();

  const createQuoteFromPricingData = useCallback((
    proposalData: {
      name: string;
      clientName: string;
      totalPrice: number;
      // Fonte tipava PricingProposal['module'], mas SecurityPricingSystem
      // passa 'SOC'/'SIEM' (fora da união); alargado para string no porte.
      module: string;
      modality?: string;
      technicalSpecs?: any;
      clientData?: PricingProposal['clientData'];
    }
  ) => {
    const pricingProposal: PricingProposal = {
      id: `${proposalData.module.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: proposalData.name,
      clientName: proposalData.clientName,
      date: new Date().toISOString(),
      totalPrice: proposalData.totalPrice,
      module: proposalData.module as PricingProposal['module'],
      modality: proposalData.modality,
      clientData: proposalData.clientData,
      technicalSpecs: proposalData.technicalSpecs
    };

    try {
      const quote = createQuoteFromProposalFallback(pricingProposal);
      persistQuoteLocally(quote);
      console.log(`Orçamento criado para ${proposalData.module}:`, quote);
      return quote;
    } catch (error) {
      console.error(`Erro ao criar orçamento para ${proposalData.module}:`, error);
      throw error;
    }
  }, [createQuoteFromProposalFallback]);

  return {
    createQuoteFromPricingData
  };
}
