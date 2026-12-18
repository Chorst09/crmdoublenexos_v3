
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Loader2, Activity, Download, Save } from 'lucide-react';
import { NOCPricingData, NOCTabValidationStatus, NOCServiceScope } from '@/lib/types/noc-pricing';
import { NOCDataManager } from '@/lib/services/noc-data-manager';
import { NOCValidationEngine } from '@/lib/services/noc-validation-engine';
import { NOCCalculationEngine } from '@/lib/services/noc-calculation-engine';

// Import tabs
import { ProjectTab } from './tabs/ProjectTab';
import { DevicesTab } from './tabs/DevicesTab';
import { MonitoringTab } from './tabs/MonitoringTab';
import { SLATab } from './tabs/SLATab';
import { SecurityTab } from './tabs/SecurityTab';
import { TeamTab } from './tabs/TeamTab';
import { CostsTab } from './tabs/CostsTab';
import { TaxesTab } from './tabs/TaxesTab';
import { VariablesTab } from './tabs/VariablesTab';
import { ReportTab } from './tabs/ReportTab';
import type { ProposalClientData } from './proposal-client-types';
import { mapProposalClientDataToLegacyClientData } from './proposalClientDataMapper';
import type { ClientData } from './proposal-client-types';

// Import services
import { UnifiedProposalService } from '@/lib/services/unified-proposal-service';
import { takeProposalEditRequest } from '@/lib/services/saved-proposals-hub';
import { Quote } from '@/lib/types/base';
import { QuoteStatus } from '@/lib/types/enums';
import { useToast } from '@/hooks/use-toast';
import { usePricingIntegration } from '@/hooks/use-pricing-integration';

const ALL_TABS = [
  { id: 'project', label: 'Projeto', description: 'Dados básicos do projeto' },
  { id: 'devices', label: 'Dispositivos', description: 'Dispositivos e infraestrutura monitorada' },
  { id: 'monitoring', label: 'Monitoramento', description: 'Configuração de ferramentas e alertas' },
  { id: 'sla', label: 'SLA', description: 'Acordo de nível de serviço' },
  { id: 'security', label: 'Segurança', description: 'SOC, SIEM, MDR e retenção de logs' },
  { id: 'team', label: 'Equipe', description: 'Equipe NOC e turnos' },
  { id: 'costs', label: 'Custos', description: 'Custos operacionais' },
  { id: 'taxes', label: 'Impostos', description: 'Impostos e encargos' },
  { id: 'variables', label: 'Variáveis', description: 'Margens e variáveis econômicas' },
  { id: 'calculations', label: 'Cálculos', description: 'Resultados e análises' },
  { id: 'report', label: 'Relatório', description: 'Relatório final' }
];

const TABS_BY_SERVICE: Record<NOCServiceScope, string[]> = {
  noc: ['project', 'devices', 'monitoring', 'sla', 'team', 'costs', 'taxes', 'variables', 'calculations', 'report'],
  soc: ['project', 'security', 'sla', 'team', 'costs', 'taxes', 'variables', 'calculations', 'report'],
  siem: ['project', 'security', 'monitoring', 'sla', 'team', 'costs', 'taxes', 'variables', 'calculations', 'report']
};

const SERVICE_LABELS: Record<NOCServiceScope, string> = {
  noc: 'NOC',
  soc: 'SOC',
  siem: 'SIEM'
};

const SERVICE_DESCRIPTIONS: Record<NOCServiceScope, string> = {
  noc: 'Network Operations Center - monitoramento de rede, infraestrutura, métricas e disponibilidade',
  soc: 'Security Operations Center - MDR, triagem, hunting e resposta a incidentes',
  siem: 'SIEM Gerenciado - ingestão de logs, correlação, retenção e regras de detecção'
};

const NOC_CONTRACT_DURATION_OPTIONS = [12, 24, 36, 48, 60] as const;

const roundCurrency = (value: number) => Math.round(value * 100) / 100;
const safeNumber = (value: unknown, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const formatPercent = (value: unknown, fractionDigits = 1) =>
  safeNumber(value).toFixed(fractionDigits);

type CreateQuoteFn = ReturnType<typeof usePricingIntegration>['createQuoteFromPricingData'];

interface CreateNOCQuotesParams {
  data: NOCPricingData;
  monthlyPrice: number;
  clientData: ClientData;
  createQuoteFromPricingData: CreateQuoteFn;
  serviceMode: NOCServiceScope;
}

function buildNOCQuoteBasicSpecs(data: NOCPricingData) {
  const calculations = data.calculations;
  return {
    monthlyCost: roundCurrency(calculations?.monthlyTotalCost ?? 0),
    monthlyTeamCost: roundCurrency(calculations?.monthlyTeamCost ?? 0),
    monthlyInfrastructureCost: roundCurrency(calculations?.monthlyInfrastructureCost ?? 0),
    monthlyLicenseCost: roundCurrency(calculations?.monthlyLicenseCost ?? 0),
    monthlyOperationalCost: roundCurrency(calculations?.monthlyOperationalCost ?? 0),
    monthlySOCCost: roundCurrency(calculations?.monthlySOCCost ?? 0),
    monthlySIEMCost: roundCurrency(calculations?.monthlySIEMCost ?? 0),
    monthlySecurityCost: roundCurrency(calculations?.monthlySecurityCost ?? 0),
    marketSuggestedMonthly: roundCurrency(calculations?.marketSuggestedMonthly ?? 0),
    totalDevices: data.totalDevices,
    totalMetrics: data.totalMetrics,
    estimatedAlertsPerMonth: data.estimatedAlertsPerMonth,
    sla: data.sla,
    coverage: data.project.coverage,
    serviceLevel: data.project.serviceLevel,
    taxes: data.taxes,
    variables: data.variables,
    teamSize: data.teamSize,
    monitoringTools: data.monitoring.tools,
    monitoringAi: data.monitoring.aiEnabled,
    enabledServices: data.security?.enabledServices || ['noc'],
    soc: data.security?.soc,
    siem: data.security?.siem,
  };
}

function createQuotesForNOCContracts({
  data,
  monthlyPrice,
  clientData,
  createQuoteFromPricingData,
  serviceMode
}: CreateNOCQuotesParams): Quote[] {
  if (!monthlyPrice || monthlyPrice <= 0) return [];

  const specs = buildNOCQuoteBasicSpecs(data);
  const quotes: Quote[] = [];

  const serviceLabel = SERVICE_LABELS[serviceMode];
  for (const duration of NOC_CONTRACT_DURATION_OPTIONS) {
    try {
      const totalPrice = roundCurrency(monthlyPrice * duration);
      const quote = createQuoteFromPricingData({
        name: `${serviceLabel} - ${duration} meses`,
        clientName: clientData.razaoSocial || data.project.clientName || `Cliente ${serviceLabel}`,
        totalPrice,
        module: 'NOC',
        technicalSpecs: {
          ...specs,
          monthlyPrice,
          annualPrice: roundCurrency(monthlyPrice * 12),
          contractDurationMonths: duration,
          contractDurationLabel: `${duration} meses`,
          contractStartDate: data.project.startDate,
        },
        clientData,
      });

      quotes.push(quote);
    } catch (error) {
      console.error(`NOCPricingSystem - Falha ao gerar orçamento NOC (${duration} meses):`, error);
    }
  }

  return quotes;
}

interface NOCPricingSystemProps {
  onBack?: () => void;
  proposalClientData?: ProposalClientData | null;
  onNavigateToQuotes?: () => void;
  serviceMode?: NOCServiceScope;
}

function applyServiceMode(data: NOCPricingData, serviceMode: NOCServiceScope): NOCPricingData {
  const next: NOCPricingData = {
    ...data,
    security: {
      ...data.security,
      enabledServices: [serviceMode],
      soc: {
        ...data.security.soc,
        enabled: serviceMode === 'soc',
        endpoints: serviceMode === 'soc' && !data.security.soc.endpoints ? 100 : data.security.soc.endpoints,
        identities: serviceMode === 'soc' && !data.security.soc.identities ? 100 : data.security.soc.identities,
        users: serviceMode === 'soc' && !data.security.soc.users ? 100 : data.security.soc.users
      },
      siem: {
        ...data.security.siem,
        enabled: serviceMode === 'siem',
        ingestionGBPerDay: serviceMode === 'siem' && !data.security.siem.ingestionGBPerDay ? 25 : data.security.siem.ingestionGBPerDay,
        logSources: serviceMode === 'siem' && !data.security.siem.logSources ? 8 : data.security.siem.logSources
      }
    }
  };

  return {
    ...next,
    calculations: NOCCalculationEngine.calculateAll(next)
  };
}

export function NOCPricingSystem({ onBack, proposalClientData, onNavigateToQuotes, serviceMode = 'noc' }: NOCPricingSystemProps = {}) {
  const [isMounted, setIsMounted] = useState(false);
  const [data, setData] = useState<NOCPricingData>(NOCDataManager.createEmptyData());
  const [validationStatus, setValidationStatus] = useState<Record<string, NOCTabValidationStatus>>({});
  const [activeTab, setActiveTab] = useState('project');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  // Proposta aberta a partir de "Propostas Salvas" para edição (unified-proposals id)
  const [editingProposalId, setEditingProposalId] = useState<string | null>(null);

  const dataManager = useMemo(() => new NOCDataManager(), []);
  const validationEngine = useMemo(() => new NOCValidationEngine(), []);
  const { toast } = useToast();
  const { createQuoteFromPricingData } = usePricingIntegration();
  const serviceLabel = SERVICE_LABELS[serviceMode];
  const visibleTabs = useMemo(() => ALL_TABS.filter(tab => TABS_BY_SERVICE[serviceMode].includes(tab.id)), [serviceMode]);

  // Previne erros de SSR
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Carrega dados iniciais
  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true);
        let loadedData = applyServiceMode(await dataManager.loadData(), serviceMode);
        const requestedId = takeProposalEditRequest('noc');
        if (requestedId) {
          const stored = UnifiedProposalService.getProposalById(requestedId);
          const storedData = stored?.nocData?.data as NOCPricingData | undefined;
          if (storedData) {
            loadedData = applyServiceMode({ ...NOCDataManager.createEmptyData(), ...storedData }, serviceMode);
            setEditingProposalId(requestedId);
          }
        }
        setData(loadedData);

        // Valida todas as abas
        const validations: Record<string, NOCTabValidationStatus> = {};
        visibleTabs.forEach(tab => {
          const tabData = dataManager.getTabData(loadedData, tab.id);
          validations[tab.id] = validationEngine.validateTabData(tab.id, tabData);
        });
        setValidationStatus(validations);
      } catch (error) {
        console.error('Error loading data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    if (isMounted) {
      loadData();
    }
  }, [isMounted, dataManager, validationEngine, serviceMode, visibleTabs]);

  useEffect(() => {
    if (!visibleTabs.some(tab => tab.id === activeTab)) {
      setActiveTab('project');
    }
  }, [activeTab, visibleTabs]);

  // Atualiza dados de uma aba
  const handleDataUpdate = useCallback(async (tabId: string, tabData: any) => {
    try {
      setIsLoading(true);

      // Atualiza dados
      const updatedData = dataManager.updateTabData(data, tabId, tabData);
      
      // Recalcula se necessário
      if (tabId !== 'calculations' && tabId !== 'report') {
        updatedData.calculations = NOCCalculationEngine.calculateAll(updatedData);
      }
      
      setData(updatedData);

      // Valida
      const validation = validationEngine.validateTabData(tabId, tabData);
      setValidationStatus(prev => ({
        ...prev,
        [tabId]: validation
      }));

      // Persiste
      await dataManager.persistData(updatedData);
    } catch (error) {
      console.error('Error updating data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [data, dataManager, validationEngine]);

  // Salva manualmente
  const handleSave = useCallback(async () => {
    try {
      setIsSaving(true);
      await dataManager.persistData(data);
      await dataManager.createBackup(data);
    } catch (error) {
      console.error('Error saving:', error);
    } finally {
      setIsSaving(false);
    }
  }, [data, dataManager]);

  // Exporta dados
  const handleExport = useCallback(() => {
    const json = dataManager.exportToJSON(data);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `noc-pricing-${data.project.projectName || 'projeto'}-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [data, dataManager]);

  // Salva como proposta
  const handleSaveProposal = useCallback(async (proposalData: any) => {
    try {
      console.log('NOCPricingSystem.handleSaveProposal - Iniciando...', proposalData);
      
      const mappedClientData: ClientData = proposalClientData
        ? mapProposalClientDataToLegacyClientData(proposalClientData)
        : {
            razaoSocial: data.project.clientName || 'Cliente não informado',
            nomeContato: data.project.clientName || 'Contato não informado',
            telefoneCliente: '',
            emailCliente: '',
            nomeProjeto: data.project.projectName || proposalData.title || `Projeto ${serviceLabel}`,
            nomeGerente: '',
            telefoneGerente: '',
            emailGerente: '',
          };

      const contractMonths = Math.max(data.project.contractDuration || 12, 1);
      const monthlyCosts = roundCurrency(data.calculations?.monthlyTotalCost ?? 0);
      const computedMonthlyPrice = roundCurrency(Math.max(data.calculations?.finalMonthlyPrice ?? 0, monthlyCosts));
      const totalProjectValue = roundCurrency(computedMonthlyPrice * contractMonths);

      let proposal: Awaited<ReturnType<typeof UnifiedProposalService.saveNOCProposal>> | null = null;
      let savedInUnifiedProposals = false;
      try {
        const existing = editingProposalId ? UnifiedProposalService.getProposalById(editingProposalId) : null;
        if (existing) {
          const now = new Date().toISOString();
          proposal = await UnifiedProposalService.updateProposal(existing.id, {
            title: proposalData.title || existing.title,
            client: proposalData.client || existing.client,
            nocData: {
              ...(existing.nocData || {}),
              ...proposalData,
              id: existing.id,
              createdAt: existing.createdAt,
              updatedAt: now,
              status: existing.nocData?.status || 'draft',
            },
          } as any);
        } else {
          proposal = await UnifiedProposalService.saveNOCProposal(proposalData);
        }
        savedInUnifiedProposals = !!proposal;
      } catch (proposalError) {
        console.error('NOCPricingSystem - Falha ao salvar em Propostas (unified-proposals):', proposalError);
      }

      let generatedQuotes = createQuotesForNOCContracts({
        data,
        monthlyPrice: computedMonthlyPrice,
        clientData: mappedClientData,
        createQuoteFromPricingData,
        serviceMode
      });
      if (generatedQuotes.length === 0) {
        try {
          const fallbackQuote = createQuoteFromPricingData({
            name: `${serviceLabel} - ${contractMonths} meses`,
            clientName: mappedClientData.razaoSocial || data.project.clientName || `Cliente ${serviceLabel}`,
            totalPrice: totalProjectValue,
            module: 'NOC',
            technicalSpecs: {
              monthlyPrice: computedMonthlyPrice,
              contractDurationMonths: contractMonths,
              contractDurationLabel: `${contractMonths} meses`,
            },
            clientData: mappedClientData,
          });
          generatedQuotes = [fallbackQuote];
        } catch (quoteError) {
          console.error('NOCPricingSystem - Falha ao criar orçamento fallback:', quoteError);
        }
      }
      const primaryGeneratedQuote = generatedQuotes[0] || null;

      // Fallback defensivo: garante persistência no storage de orçamentos
      if (typeof window !== 'undefined') {
        try {
          const quotesKey = 'quotes-storage-v1';
          const storedQuotes = localStorage.getItem(quotesKey);
          const parsedQuotes = storedQuotes ? JSON.parse(storedQuotes) : [];
          const quotesArray = Array.isArray(parsedQuotes) ? (parsedQuotes as Quote[]) : [];
          const fallbackQuote: Quote = {
            id: `QUO-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
            client: mappedClientData.razaoSocial || data.project.clientName || 'Cliente não informado',
            projectName: mappedClientData.nomeProjeto || data.project.projectName || `Projeto ${serviceLabel}`,
            accountManager: mappedClientData.nomeGerente || 'Não informado',
            status: QuoteStatus.PENDING,
            total: Number.isFinite(totalProjectValue) ? totalProjectValue : 0,
            monthlyPrice: computedMonthlyPrice,
            contractDurationMonths: contractMonths,
            date: new Date().toISOString(),
            distributorId: 1,
            quotationFile: '',
            pricingFile: `noc-${contractMonths}m-${Date.now()}.json`,
          };
          const quotesToPersist: Quote[] = generatedQuotes.length > 0 ? generatedQuotes : [fallbackQuote];

          quotesToPersist.forEach(quote => {
            const alreadyExists = quotesArray.some((q: Quote) => q.id === quote.id);
            if (!alreadyExists) {
              quotesArray.push(quote);
            }
          });

          localStorage.setItem(quotesKey, JSON.stringify(quotesArray));
        } catch (storageError) {
          console.error('NOCPricingSystem - Erro no fallback de persistência de orçamento:', storageError);
        }
      }
      
      console.log('NOCPricingSystem.handleSaveProposal - Proposta salva:', proposal);

      if (savedInUnifiedProposals && proposal) {
        toast({
          title: `Proposta ${serviceLabel} Salva!`,
          description: `A proposta "${proposal.title}" foi salva em Propostas e Orçamentos.`,
          variant: 'default'
        });
      } else {
        toast({
          title: 'Orçamento salvo em Orçamentos',
          description: `A proposta ${serviceLabel} não foi persistida em Propostas, mas o orçamento foi salvo.`,
          variant: 'default'
        });
      }

      // Navega para Orçamentos após notificação
      console.log('NOCPricingSystem - Finalização do salvamento NOC:', proposal?.id || 'sem-id-proposta');
      if (onNavigateToQuotes) {
        setTimeout(() => onNavigateToQuotes(), 1200);
      }

      return proposal || primaryGeneratedQuote;
    } catch (error) {
      console.error('NOCPricingSystem.handleSaveProposal - Error saving proposal:', error);
      toast({
        title: 'Erro ao Salvar',
        description: 'Não foi possível salvar a proposta. Tente novamente.',
        variant: 'destructive'
      });
      throw error;
    }
  }, [toast, proposalClientData, data, createQuoteFromPricingData, onNavigateToQuotes, serviceMode, serviceLabel, editingProposalId]);

  const handleGenerateBudget = useCallback(async () => {
    try {
      if (!data.calculations) {
        toast({
          title: 'Dados incompletos',
          description: 'Preencha todas as abas antes de gerar o orçamento.',
          variant: 'destructive'
        });
        return;
      }

      const mappedClientData: ClientData = proposalClientData
        ? mapProposalClientDataToLegacyClientData(proposalClientData)
        : {
            razaoSocial: data.project.clientName || 'Cliente não informado',
            nomeContato: data.project.clientName || 'Contato não informado',
            telefoneCliente: '',
            emailCliente: '',
            nomeProjeto: data.project.projectName || `Projeto ${serviceLabel}`,
            nomeGerente: '',
            telefoneGerente: '',
            emailGerente: '',
          };

      const contractMonths = Math.max(data.project.contractDuration || 12, 1);
      const monthlyCosts = roundCurrency(data.calculations.monthlyTotalCost ?? 0);
      const computedMonthlyPrice = roundCurrency(Math.max(data.calculations.finalMonthlyPrice ?? 0, monthlyCosts));
      const totalProjectValue = roundCurrency(computedMonthlyPrice * contractMonths);

      let generatedQuotes = createQuotesForNOCContracts({
        data,
        monthlyPrice: computedMonthlyPrice,
        clientData: mappedClientData,
        createQuoteFromPricingData,
        serviceMode
      });

      if (generatedQuotes.length === 0) {
        const fallbackQuote = createQuoteFromPricingData({
          name: `${serviceLabel} - ${contractMonths} meses`,
          clientName: mappedClientData.razaoSocial || data.project.clientName || `Cliente ${serviceLabel}`,
          totalPrice: totalProjectValue,
          module: 'NOC',
          technicalSpecs: {
            monthlyPrice: computedMonthlyPrice,
            contractDurationMonths: contractMonths,
            contractDurationLabel: `${contractMonths} meses`,
          },
          clientData: mappedClientData,
        });
        generatedQuotes = [fallbackQuote];
      }

      if (typeof window !== 'undefined') {
        try {
          const quotesKey = 'quotes-storage-v1';
          const storedQuotes = localStorage.getItem(quotesKey);
          const parsedQuotes = storedQuotes ? JSON.parse(storedQuotes) : [];
          const quotesArray = Array.isArray(parsedQuotes) ? (parsedQuotes as Quote[]) : [];
          const fallbackQuote: Quote = {
            id: `QUO-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
            client: mappedClientData.razaoSocial || data.project.clientName || 'Cliente não informado',
            projectName: mappedClientData.nomeProjeto || data.project.projectName || `Projeto ${serviceLabel}`,
            accountManager: mappedClientData.nomeGerente || 'Não informado',
            status: QuoteStatus.PENDING,
            total: Number.isFinite(totalProjectValue) ? totalProjectValue : 0,
            monthlyPrice: computedMonthlyPrice,
            contractDurationMonths: contractMonths,
            date: new Date().toISOString(),
            distributorId: 1,
            quotationFile: '',
            pricingFile: `noc-${contractMonths}m-${Date.now()}.json`,
          };
          const quotesToPersist: Quote[] = generatedQuotes.length > 0 ? generatedQuotes : [fallbackQuote];

          quotesToPersist.forEach(quote => {
            const alreadyExists = quotesArray.some((q: Quote) => q.id === quote.id);
            if (!alreadyExists) {
              quotesArray.push(quote);
            }
          });

          localStorage.setItem(quotesKey, JSON.stringify(quotesArray));
        } catch (storageError) {
          console.error('NOCPricingSystem - Erro no fallback de persistência de orçamento:', storageError);
        }
      }

      toast({
        title: 'Orçamento gerado!',
        description: `O orçamento ${serviceLabel} foi salvo em Orçamentos.`,
        variant: 'default'
      });

      if (onNavigateToQuotes) {
        setTimeout(() => onNavigateToQuotes(), 1200);
      }
    } catch (error) {
      console.error('NOCPricingSystem.handleGenerateBudget - Erro ao gerar orçamento:', error);
      toast({
        title: 'Erro ao gerar orçamento',
        description: 'Não foi possível gerar o orçamento. Tente novamente.',
        variant: 'destructive'
      });
      throw error;
    }
  }, [toast, proposalClientData, data, createQuoteFromPricingData, onNavigateToQuotes, serviceMode, serviceLabel]);

  // Exporta PDF
  const handleExportPDF = useCallback(() => {
    toast({
      title: 'Exportando PDF',
      description: 'A funcionalidade de exportação PDF será implementada em breve.',
      variant: 'default'
    });
  }, [toast]);

  // Obtém status da aba
  const getTabStatus = (tabId: string) => {
    const status = validationStatus[tabId];
    if (!status) return 'default';
    if (status.errors.length > 0) return 'error';
    if (status.warnings.length > 0) return 'warning';
    if (status.isComplete) return 'success';
    return 'default';
  };

  // Mapeia status para linguagem visual azul (sucesso/alerta/erro)
  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'error':
        return 'border-destructive/40 bg-destructive/10 text-destructive';
      case 'warning':
        return 'border-yellow-500/40 bg-yellow-500/10 text-yellow-700 dark:text-yellow-200';
      case 'success':
        return 'border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-200';
      default:
        return 'border-border/70 bg-card/70 text-foreground';
    }
  };

  const getCompetitivenessBadgeClass = (competitiveness: string) => {
    switch (competitiveness) {
      case 'competitive':
        return 'border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-200';
      case 'low':
        return 'border-yellow-500/40 bg-yellow-500/10 text-yellow-700 dark:text-yellow-200';
      case 'high':
        return 'border-destructive/40 bg-destructive/10 text-destructive';
      default:
        return 'border-border/70 bg-card/70 text-foreground';
    }
  };

  if (!isMounted) {
    return (
      <div className="noc-theme w-full max-w-7xl mx-auto p-6 flex items-center justify-center min-h-screen rounded-2xl">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Hero Command Center Header */}
      <div className="relative overflow-hidden rounded-2xl border border-cyan-500/35 bg-gradient-to-r from-[#0c1f30] via-[#0d2a42] to-[#071724] p-6 shadow-xl">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-400 via-sky-500 to-teal-400" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 shadow-inner">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase font-bold tracking-wider text-cyan-400">Motor Especializado</span>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-500/30 font-semibold">{serviceLabel}</span>
                {editingProposalId ? (
                  <span data-testid="noc-editing-badge" className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-200 border border-amber-500/40 font-semibold">
                    Editando proposta salva
                  </span>
                ) : null}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-[var(--crm-ink)] tracking-tight mt-0.5">
                Sistema de Precificação {serviceLabel}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--crm-muted)] font-medium max-w-2xl mt-0.5">
                {SERVICE_DESCRIPTIONS[serviceMode]}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2 flex-wrap">
            {onBack && (
              <Button
                variant="outline"
                size="sm"
                onClick={onBack}
                className="gap-1.5 border-border/80 hover:bg-card/80 text-xs font-semibold"
              >
                ← Voltar
              </Button>
            )}
            
            <Button
              variant="outline"
              size="sm"
              onClick={handleSave}
              disabled={isSaving}
              className="gap-1.5 border-cyan-500/30 hover:bg-cyan-500/10 text-cyan-300 text-xs font-semibold"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Salvar</span>
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              className="gap-1.5 border-border/80 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar</span>
            </Button>
            
            <Button
              size="sm"
              onClick={handleGenerateBudget}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-500/20"
            >
              Gerar Orçamento
            </Button>
          </div>
        </div>
      </div>

      <Card className="border-border/60 bg-card/95 shadow-md">
        <CardContent className="pt-6">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-10 gap-1.5 h-auto bg-[#07131e]/90 border border-cyan-500/20 p-2 rounded-2xl shadow-inner backdrop-blur-md">
              {visibleTabs.map(tab => {
                const status = getTabStatus(tab.id);
                return (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className="flex flex-col items-center space-y-1.5 p-2 rounded-xl transition-all data-[state=active]:bg-gradient-to-b data-[state=active]:from-cyan-500/25 data-[state=active]:to-blue-600/15 data-[state=active]:border data-[state=active]:border-cyan-400/50 data-[state=active]:text-cyan-200 text-muted-foreground hover:text-foreground"
                  >
                    <span className="text-xs font-bold">{tab.label}</span>
                    <Badge variant="outline" className={`text-[10px] font-semibold px-1.5 py-0 rounded-full ${getStatusBadgeClass(status)}`}>
                      {status === 'success' ? '✓' : status === 'error' ? '!' : '○'}
                    </Badge>
                  </TabsTrigger>
                );
              })}
            </TabsList>

            {/* Conteúdo das abas */}
            <div className="mt-6">
              <TabsContent value="project">
                <ProjectTab
                  data={data.project}
                  calculations={data.calculations}
                  variables={data.variables}
                  onVariablesChange={(variablesData) => handleDataUpdate('variables', variablesData)}
                  onChange={(projectData) => handleDataUpdate('project', projectData)}
                />
              </TabsContent>

              <TabsContent value="devices">
                {serviceMode === 'noc' && (
                  <DevicesTab
                    devices={data.devices}
                    totalDevices={data.totalDevices}
                    totalMetrics={data.totalMetrics}
                    estimatedAlertsPerMonth={data.estimatedAlertsPerMonth}
                    onChange={(devicesData) => handleDataUpdate('devices', devicesData)}
                  />
                )}
              </TabsContent>

              <TabsContent value="monitoring">
                <MonitoringTab
                  data={data.monitoring}
                  onChange={(monitoringData) => handleDataUpdate('monitoring', monitoringData)}
                />
              </TabsContent>

              <TabsContent value="sla">
                <SLATab
                  data={data.sla}
                  onChange={(slaData) => handleDataUpdate('sla', slaData)}
                />
              </TabsContent>

              <TabsContent value="security">
                {serviceMode !== 'noc' && (
                  <SecurityTab
                    data={data.security}
                    currency={data.project.currency}
                    mode={serviceMode}
                    onChange={(securityData) => handleDataUpdate('security', securityData)}
                  />
                )}
              </TabsContent>

              <TabsContent value="team">
                <TeamTab
                  team={data.team}
                  teamSize={data.teamSize}
                  coverage={data.project.coverage}
                  serviceLevel={data.project.serviceLevel}
                  deviceCount={data.totalDevices}
                  onChange={(teamData) => handleDataUpdate('team', teamData)}
                />
              </TabsContent>

              <TabsContent value="costs">
                <CostsTab
                  data={data.operationalCosts}
                  onChange={(costsData) => handleDataUpdate('costs', costsData)}
                />
              </TabsContent>

              <TabsContent value="taxes">
                <TaxesTab
                  data={data.taxes}
                  onChange={(taxesData) => handleDataUpdate('taxes', taxesData)}
                />
              </TabsContent>

              <TabsContent value="variables">
                <VariablesTab
                  data={data.variables}
                  calculations={data.calculations}
                  onChange={(variablesData) => handleDataUpdate('variables', variablesData)}
                />
              </TabsContent>

              <TabsContent value="report">
                <ReportTab
                  data={data}
                  onSaveProposal={handleSaveProposal}
                  onGenerateBudget={handleGenerateBudget}
                  onExportPDF={handleExportPDF}
                />
              </TabsContent>

              <TabsContent value="calculations">
                <div className="p-6 border rounded-lg">
                  <h3 className="text-lg font-semibold mb-4">Cálculos e Resultados</h3>
                  {data.calculations ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm">Custo Mensal Total</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold">
                            {data.project.currency} {data.calculations.monthlyTotalCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm">Preço Final Mensal</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold text-blue-300">
                            {data.project.currency} {data.calculations.finalMonthlyPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm">Custo por Dispositivo</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold">
                            {data.project.currency} {data.calculations.costPerDevice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm">SOC/SIEM Mensal</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold">
                            {data.project.currency} {data.calculations.monthlySecurityCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm">Benchmark Mensal</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold">
                            {data.project.currency} {data.calculations.marketSuggestedMonthly.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm">Rentabilidade</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold">
                            {formatPercent(data.calculations?.profitability)}%
                          </p>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm">ROI</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold">
                            {formatPercent(data.calculations?.roi)}%
                          </p>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm">Competitividade</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <Badge
                            variant="outline"
                            className={getCompetitivenessBadgeClass(data.calculations.competitiveness)}
                          >
                            {data.calculations.competitiveness === 'competitive' ? 'Competitivo' :
                             data.calculations.competitiveness === 'low' ? 'Abaixo do Mercado' : 'Acima do Mercado'}
                          </Badge>
                        </CardContent>
                      </Card>
                    </div>
                  ) : (
                    <p className="text-gray-500">Preencha os dados para ver os cálculos</p>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="report">
                <div className="p-6 border rounded-lg">
                  <h3 className="text-lg font-semibold mb-4">Relatório Final</h3>
                  <p className="text-gray-500">Componente em desenvolvimento...</p>
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
