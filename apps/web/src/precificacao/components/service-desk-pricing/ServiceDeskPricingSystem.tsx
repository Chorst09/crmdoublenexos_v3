// @ts-nocheck

import React, { useState, useCallback, useMemo, useEffect, useRef, Suspense } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Loader2, X } from 'lucide-react';
import { ServiceDeskData, TabValidationStatus } from '@/lib/types/service-desk-pricing';
import { ServiceDeskDataManager } from '@/lib/services/service-desk-data-manager';
import { ServiceDeskValidationEngine } from '@/lib/services/service-desk-validation-engine';

// Navigation Components
import { TabNavigation } from './navigation/TabNavigation';
import { ValidationTransition } from './navigation/ValidationTransition';
import { ProgressIndicator } from './navigation/ProgressIndicator';
import { NavigationControls } from './navigation/NavigationControls';
import { Breadcrumbs, createServiceDeskBreadcrumbs } from './navigation/Breadcrumbs';
import { useServiceDeskNavigation } from '@/hooks/use-service-desk-navigation';

// Performance optimizations
import { LazyTabModules, preloadNextTab, preloadCriticalTabs } from '@/lib/utils/lazy-loading';
import { ServiceDeskCalculationCache } from '@/lib/utils/calculation-cache';
import { useDebouncedCalculations, batchCalculationManager } from '@/lib/utils/debounce';




// UX Enhancement Components (help/tours não portados — ver README-PORT.md)
import { NotificationAnimation } from './ui/AnimationsAndTransitions';


// Porte CRM: tipo local equivalente aos campos usados de ProposalClientData
// (original: @/components/shared/ProposalClientDataForm, não portado).
export interface ProposalClientData {
  companyName?: string;
  clientName?: string;
  cnpj?: string;
  clientEmail?: string;
  clientPhone?: string;
  address?: string;
  projectName?: string;
  projectDescription?: string;
}

export interface ServiceDeskPricingSystemProps {
  initialData?: ServiceDeskData;
  onDataChange?: (data: ServiceDeskData) => void;
  onBack?: () => void;
  integrationMode?: 'standalone' | 'integrated';
  proposalClientData?: ProposalClientData | null;
  onNavigateToQuotes?: () => void;
  onNavigateToProposals?: () => void;
}

const SERVICE_DESK_ACTIVE_PRICING_TAB_KEY = 'service-desk-active-pricing-tab';
const ACTIVE_TAB_STORAGE_KEY = 'sistema-pre-active-tab';
const SERVICE_DESK_VIEW_STORAGE_KEY = 'service-desk-module-view';
const SERVICE_DESK_ACTIVE_TAB_ID = 'calculator-servicedesk-advanced';

function persistServiceDeskPricingRoute() {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, SERVICE_DESK_ACTIVE_TAB_ID);
  window.localStorage.setItem(SERVICE_DESK_VIEW_STORAGE_KEY, 'pricing');
}

function readStoredPricingTab(): string {
  if (typeof window === 'undefined') return 'data';
  const storedTab = window.localStorage.getItem(SERVICE_DESK_ACTIVE_PRICING_TAB_KEY);
  return TAB_CONFIG.some(tab => tab.id === storedTab) ? storedTab! : 'data';
}

function persistPricingTab(tabId: string) {
  if (typeof window === 'undefined') return;
  if (TAB_CONFIG.some(tab => tab.id === tabId)) {
    window.localStorage.setItem(SERVICE_DESK_ACTIVE_PRICING_TAB_KEY, tabId);
  }
}

const TAB_CONFIG = [
  {
    id: 'data',
    label: 'Dados',
    shortLabel: 'Dados',
    description: 'Configuração dos dados básicos do projeto, cliente e período de contrato',
    component: LazyTabModules.DataTab,
    weight: 1
  },
  {
    id: 'team',
    label: 'Equipe',
    shortLabel: 'Equipe',
    description: 'Definição da equipe, cargos, salários e benefícios',
    component: LazyTabModules.TeamTab,
    dependencies: ['data'],
    weight: 2
  },
  {
    id: 'scale',
    label: 'Escala',
    shortLabel: 'Escala',
    description: 'Configuração de horários de atendimento e escalas de trabalho',
    component: LazyTabModules.ScaleTab,
    dependencies: ['team'],
    weight: 2
  },
  {
    id: 'taxes',
    label: 'Impostos',
    shortLabel: 'Impostos',
    description: 'Configuração de impostos e tributação aplicável',
    component: LazyTabModules.TaxesTab,
    dependencies: ['data'],
    weight: 1
  },
  {
    id: 'variables',
    label: 'Variáveis',
    shortLabel: 'Variáveis',
    description: 'Definição de variáveis de mercado e cenários econômicos',
    component: LazyTabModules.VariablesTab,
    dependencies: ['data'],
    weight: 1
  },
  {
    id: 'other-costs',
    label: 'Outros Custos',
    shortLabel: 'Custos',
    description: 'Configuração de custos adicionais e despesas diversas',
    component: LazyTabModules.OtherCostsTab,
    dependencies: ['data'],
    weight: 1
  },
  {
    id: 'budget',
    label: 'Orçamento',
    shortLabel: 'Orçamento',
    description: 'Consolidação de custos e definição de margens',
    component: LazyTabModules.BudgetTab,
    dependencies: ['team', 'taxes', 'other-costs'],
    weight: 2
  },
  {
    id: 'forecast',
    label: 'Forecast',
    shortLabel: 'Forecast',
    description: 'Projeções financeiras e análise de cenários futuros',
    component: LazyTabModules.ForecastTab,
    dependencies: ['budget'],
    weight: 2
  },
  {
    id: 'result',
    label: 'Resultado',
    shortLabel: 'Resultado',
    description: 'Análise de rentabilidade, ROI e indicadores financeiros',
    component: LazyTabModules.ResultTab,
    dependencies: ['forecast'],
    weight: 2
  },
  {
    id: 'negotiation',
    label: 'Negociação',
    shortLabel: 'Negociação',
    description: 'Simulação de cenários de negociação e ajustes comerciais',
    component: LazyTabModules.NegotiationTab,
    dependencies: ['result'],
    weight: 1,
    isOptional: true
  },
  {
    id: 'final-analysis',
    label: 'Análise Final',
    shortLabel: 'Análise',
    description: 'Dashboard executivo e análise final do projeto',
    component: LazyTabModules.FinalAnalysisTab,
    dependencies: ['result'],
    weight: 2
  },
];

export function ServiceDeskPricingSystem({
  initialData,
  onDataChange,
  onBack,
  integrationMode = 'integrated',
  proposalClientData
  // onNavigateToQuotes/onNavigateToProposals: mantidos na interface, sem uso neste porte (export/orçamentos não portados)
}: ServiceDeskPricingSystemProps) {
  const [data, setData] = useState<ServiceDeskData>(
    initialData || ServiceDeskDataManager.createEmptyData()
  );
  const [validationStatus, setValidationStatus] = useState<Record<string, TabValidationStatus>>({});
  const [revealedValidationTabs, setRevealedValidationTabs] = useState<Set<string>>(() => new Set());
  const [isLoading, setIsLoading] = useState(false);
  const isComponentMountedRef = useRef(false);
  const dataRef = useRef<ServiceDeskData>(data);
  const loadingOperationsRef = useRef(0);
  const dataInitializedRef = useRef(false);

  // UX Enhancement state
  const [notifications, setNotifications] = useState<Array<{
    id: string;
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
    isVisible: boolean;
  }>>([]);

  const dataManager = useMemo(() => new ServiceDeskDataManager(), []);
  const validationEngine = useMemo(() => new ServiceDeskValidationEngine(), []);
  const calculationCache = useMemo(() => ServiceDeskCalculationCache.getInstance(), []);
  const debouncedCalculations = useDebouncedCalculations();

  useEffect(() => {
    isComponentMountedRef.current = true;
    persistServiceDeskPricingRoute();

    return () => {
      isComponentMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const setLoadingSafely = useCallback((value: boolean) => {
    if (!isComponentMountedRef.current) return;
    setIsLoading(value);
  }, []);

  const beginLoadingOperation = useCallback(() => {
    loadingOperationsRef.current += 1;
    setLoadingSafely(true);
  }, [setLoadingSafely]);

  const endLoadingOperation = useCallback(() => {
    loadingOperationsRef.current = Math.max(0, loadingOperationsRef.current - 1);
    if (loadingOperationsRef.current === 0) {
      setLoadingSafely(false);
    }
  }, [setLoadingSafely]);

  const areValuesEqual = useCallback((left: any, right: any) => {
    if (left === right) return true;
    try {
      return JSON.stringify(left) === JSON.stringify(right);
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (!proposalClientData) return;

    dataInitializedRef.current = true;

    setData(prev => {
      const mappedClient = {
        ...prev.project.client,
        name: proposalClientData.companyName || proposalClientData.clientName || prev.project.client.name,
        document: proposalClientData.cnpj || prev.project.client.document,
        email: proposalClientData.clientEmail || prev.project.client.email,
        phone: proposalClientData.clientPhone || prev.project.client.phone,
        contactPerson: proposalClientData.clientName || prev.project.client.contactPerson,
        address: {
          ...prev.project.client.address,
          street: proposalClientData.address || prev.project.client.address.street
        }
      };

      const mappedProject = {
        ...prev.project,
        name: proposalClientData.projectName || prev.project.name || 'Novo Projeto de Service Desk',
        description: proposalClientData.projectDescription || prev.project.description,
        client: mappedClient,
        updatedAt: new Date()
      };

      const nextData = {
        ...prev,
        project: mappedProject,
        metadata: {
          ...prev.metadata,
          lastModified: new Date()
        }
      };

      dataRef.current = nextData;
      return nextData;
    });
  }, [proposalClientData]);

  // Enhanced navigation with validation
  const navigation = useServiceDeskNavigation({
    tabs: TAB_CONFIG,
    initialTab: readStoredPricingTab(),
    validationStatus,
    data,
    onTabChange: (tabId) => {
      persistServiceDeskPricingRoute();
      persistPricingTab(tabId);
      // Additional logic when tab changes
      console.log('Navigated to tab:', tabId);
    },
    onValidationRequired: async (fromTab, toTab) => {
      // Custom validation logic if needed
      return true;
    },
    autoSaveOnNavigation: true,
    userPreferences: {
      allowNavigationWithWarnings: false,
      autoSaveOnNavigation: true,
      strictValidation: integrationMode === 'integrated' // Stricter validation in integrated mode
    }
  });

  const formatCurrency = useCallback((value: number) => {
    const currency = data?.project?.currency || 'BRL';
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0
    }).format(value || 0);
  }, [data?.project?.currency]);

  const formatNumber = useCallback((value: number) => {
    return new Intl.NumberFormat('pt-BR').format(value || 0);
  }, []);

  const summary = useMemo(() => {
    const totalPrice = data?.budget?.totalPrice || 0;
    const totalCosts = data?.budget?.totalCosts || 0;
    const marginPct = totalPrice > 0 ? ((totalPrice - totalCosts) / totalPrice) * 100 : 0;
    const headcount = data?.team?.reduce((sum, member) => sum + (member.quantity || 0), 0) || 0;
    const coverage = data?.project?.dimensioning?.coverageType || data?.project?.serviceType || '—';
    const tma = data?.project?.dimensioning?.tmaMinutes || null;
    const monthlyCalls = data?.project?.generalInfo?.monthlyCalls || null;

    return { totalPrice, totalCosts, marginPct, headcount, coverage, tma, monthlyCalls };
  }, [data]);

  const nextRecommendation = navigation.navigationCapabilities.recommendations?.[0];

  const displayedValidationStatus = useMemo(() => {
    return Object.entries(validationStatus).reduce<Record<string, TabValidationStatus>>((acc, [tabId, status]) => {
      acc[tabId] = revealedValidationTabs.has(tabId)
        ? status
        : {
            ...status,
            isValid: true,
            errors: [],
            warnings: []
          };
      return acc;
    }, {});
  }, [validationStatus, revealedValidationTabs]);

  const displayedHasErrors = useMemo(
    () => Object.values(displayedValidationStatus).some(status => status.errors.length > 0),
    [displayedValidationStatus]
  );

  const displayedHasWarnings = useMemo(
    () => Object.values(displayedValidationStatus).some(status => status.warnings.length > 0),
    [displayedValidationStatus]
  );

  const revealTabValidation = useCallback((tabId: string) => {
    setRevealedValidationTabs(prev => {
      if (prev.has(tabId)) return prev;
      const next = new Set(prev);
      next.add(tabId);
      return next;
    });
  }, []);

  const handleNavigateNext = useCallback(() => {
    persistServiceDeskPricingRoute();
    revealTabValidation(navigation.navigationState.activeTab);
    return navigation.navigateNext();
  }, [navigation, revealTabValidation]);

  const MiniResult = useCallback(({ tabId }: { tabId: string }) => {
    const tabValidation = displayedValidationStatus[tabId];
    const completion = tabValidation?.completionPercentage ?? 0;
    return (
      <div className="mb-3 w-full rounded-lg border border-border/60 bg-background/80 backdrop-blur-sm px-3 py-2 flex flex-wrap gap-3 items-center text-xs sm:text-sm">
        <span className="font-semibold text-foreground/90">Resumo rápido</span>
        <span className="pill-soft px-2 py-0.5 rounded-full border text-[11px]">
          Preço: {formatCurrency(summary.totalPrice)}
        </span>
        <span className={`px-2 py-0.5 rounded-full text-[11px] border ${summary.marginPct >= (data?.budget?.margin?.targetMargin || 0) ? 'pill-soft-success' : 'pill-soft-warning'}`}>
          Margem: {summary.marginPct.toFixed(1)}%
        </span>
        <span className="pill-soft px-2 py-0.5 rounded-full border text-[11px]">
          Equipe: {summary.headcount || 0} pessoas
        </span>
        {summary.monthlyCalls && (
          <span className="pill-soft px-2 py-0.5 rounded-full border text-[11px]">
            {formatNumber(summary.monthlyCalls)} chamados/mês
          </span>
        )}
        <span className="ml-auto flex items-center gap-1 text-muted-foreground text-[11px]">
          Progresso da aba: {Math.round(completion)}%
        </span>
      </div>
    );
  }, [summary, displayedValidationStatus, formatCurrency, formatNumber, data?.budget?.margin?.targetMargin]);

  // Initialize data manager and load data
  useEffect(() => {
    const initializeData = async () => {
      try {
        beginLoadingOperation();

        // Preload critical tabs for better performance
        await preloadCriticalTabs();

        // Initialize sync between tabs
        dataManager.initializeSync();

        // Load existing data if not already initialized via proposalClientData
        if (!initialData && !dataInitializedRef.current) {
          const loadedData = await dataManager.loadData();
          dataRef.current = loadedData;
          setData(loadedData);

          // Validate all tabs
          const validations: Record<string, TabValidationStatus> = {};
          TAB_CONFIG.forEach(tab => {
            const tabData = dataManager.getTabData(loadedData, tab.id);
            validations[tab.id] = validationEngine.validateTabData(tab.id, tabData);
          });
          setValidationStatus(validations);
        }

      } catch (error) {
        console.error('Error initializing data:', error);
        showNotification('error', 'Erro ao inicializar o sistema. Tente recarregar a página.');
      } finally {
        endLoadingOperation();
      }
    };

    initializeData();

    // Cleanup on unmount
    return () => {
      dataManager.cleanup();
      batchCalculationManager.clearBatch();
    };
  }, [initialData, dataManager, validationEngine, beginLoadingOperation, endLoadingOperation]);

  // Create backup when data changes significantly
  useEffect(() => {
    const createBackup = async () => {
      try {
        await dataManager.createBackup(data);
      } catch (error) {
        console.error('Error creating backup:', error);
      }
    };

    // Create backup every 10 minutes or when significant changes occur
    const backupInterval = setInterval(createBackup, 10 * 60 * 1000);

    return () => clearInterval(backupInterval);
  }, [data, dataManager]);

  // Handle data updates from tabs with performance optimizations
  const handleDataUpdate = useCallback(async (tabId: string, tabData: any) => {
    const startTime = Date.now();

    try {
      persistServiceDeskPricingRoute();
      const currentTabData = dataManager.getTabData(dataRef.current, tabId);
      if (areValuesEqual(currentTabData, tabData)) {
        return;
      }

      beginLoadingOperation();

      // Track data operation start

      // Update data
      const updatedData = dataManager.updateTabData(dataRef.current, tabId, tabData);
      dataRef.current = updatedData;
      setData(updatedData);

      // Invalidate related caches when data changes
      calculationCache.invalidateRelatedCaches(tabId);

      // Validate updated data
      const validationStartTime = Date.now();
      const validation = validationEngine.validateTabData(tabId, tabData);
      const validationDuration = Date.now() - validationStartTime;

      // Track validation

      setValidationStatus(prev => ({
        ...prev,
        [tabId]: validation
      }));

      // Persist data
      await dataManager.persistData(updatedData);

      // Notify parent component
      onDataChange?.(updatedData);

      // Track successful data operation
      const totalDuration = Date.now() - startTime;

    } catch (error) {
      const duration = Date.now() - startTime;

      // Track error

      console.error('Error updating data:', error);
    } finally {
      endLoadingOperation();
    }
  }, [dataManager, validationEngine, onDataChange, calculationCache, beginLoadingOperation, endLoadingOperation, areValuesEqual]);

  // Handle auto-save from tabs with enhanced debouncing
  const handleAutoSave = useCallback(async (tabId: string, tabData: any) => {
    try {
      persistServiceDeskPricingRoute();
      const currentTabData = dataManager.getTabData(dataRef.current, tabId);
      if (areValuesEqual(currentTabData, tabData)) {
        return;
      }

      // Update data without loading state for auto-save
      const updatedData = dataManager.updateTabData(dataRef.current, tabId, tabData);
      dataRef.current = updatedData;
      setData(updatedData);

      // Use batch calculation manager for performance
      batchCalculationManager.addToBatch(tabId, () => {
        // Invalidate related caches
        calculationCache.invalidateRelatedCaches(tabId);

        // Validate updated data
        const validation = validationEngine.validateTabData(tabId, tabData);
        setValidationStatus(prev => ({
          ...prev,
          [tabId]: validation
        }));
      });

      // Schedule auto-save with debouncing
      dataManager.scheduleAutoSave(updatedData);

      // Notify parent component
      onDataChange?.(updatedData);

    } catch (error) {
      console.error('Error during auto-save:', error);
    }
  }, [dataManager, validationEngine, onDataChange, calculationCache, areValuesEqual]);

  // Handle tab navigation with enhanced validation and preloading
  const handleTabChange = useCallback(async (newTab: string) => {
    const startTime = Date.now();
    const currentTab = navigation.navigationState.activeTab;
    persistServiceDeskPricingRoute();
    persistPricingTab(newTab);

    // Track navigation

    // Preload next tab for better performance
    await preloadNextTab(newTab);
    navigation.navigateToTab(newTab);

    // Track navigation performance
    const duration = Date.now() - startTime;
  }, [navigation]);

  // Notification management
  const showNotification = useCallback((
    type: 'success' | 'error' | 'warning' | 'info',
    message: string,
    duration: number = 5000
  ) => {
    const id = Math.random().toString(36).substr(2, 9);
    const notification = { id, type, message, isVisible: true };

    setNotifications(prev => [...prev, notification]);

    // Auto-hide notification
    setTimeout(() => {
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, isVisible: false } : n)
      );

      // Remove from array after animation
      setTimeout(() => {
        setNotifications(prev => prev.filter(n => n.id !== id));
      }, 300);
    }, duration);
  }, []);

  const handleDimensionTeamFromData = useCallback(async (projectData: any, dimensionedTeam: any[], generatedSchedules?: any[]) => {
    try {
      beginLoadingOperation();

      const currentTeam = dataRef.current.team || [];
      const jobPositions = dataRef.current.jobPositions || [];
      const normalize = (value?: string) => (value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      const getMemberCategory = (member: any) => {
        const position = jobPositions.find((position: any) => position.id === member?.jobPositionId);
        const level = normalize(position?.level);
        const text = normalize([
          position?.name,
          member?.role,
          member?.name,
          member?.notes,
          member?.jobPositionId
        ].filter(Boolean).join(' '));
        const isCoordinator = text.includes('coordenador') || text.includes('gerente') || member?.jobPositionId === 'pos-5';
        const isLeader = text.includes('lider') || text.includes('supervisor') || member?.jobPositionId === 'pos-4';

        if (level === 'n1' || text.includes(' n1') || member?.jobPositionId === 'pos-1') return 'n1';
        if (level === 'n2' || text.includes(' n2') || member?.jobPositionId === 'pos-2') return 'n2';
        if (isCoordinator) return 'coordinator';
        if (isLeader || level.includes('lider')) return 'leader';
        if (level.includes('gestao')) return 'coordinator';
        return 'other';
      };
      const getCanonicalPosition = (category: string) => {
        return jobPositions.find((position: any) => {
          const level = normalize(position?.level);
          const text = normalize(`${position?.name || ''} ${position?.id || ''}`);
          if (category === 'n1') return level === 'n1' || text.includes(' n1') || position?.id === 'pos-1';
          if (category === 'n2') return level === 'n2' || text.includes(' n2') || position?.id === 'pos-2';
          if (category === 'leader') return position?.id === 'pos-4' || level.includes('lider') || text.includes('lider') || text.includes('supervisor');
          if (category === 'coordinator') return position?.id === 'pos-5' || text.includes('coordenador') || text.includes('gerente') || level.includes('gestao');
          return false;
        });
      };
      const normalizedDimensionedTeam = dimensionedTeam.map((member: any) => {
        const category = getMemberCategory(member);
        const canonicalPosition = getCanonicalPosition(category);
        if (!canonicalPosition || canonicalPosition.id === member.jobPositionId) {
          return member;
        }
        return {
          ...member,
          jobPositionId: canonicalPosition.id,
          role: member.role || canonicalPosition.name,
          salary: member.salary || canonicalPosition.salary8h
        };
      });
      const replacementCategories = new Set(
        normalizedDimensionedTeam.map(getMemberCategory).filter((category) => category !== 'other')
      );
      const dimJobIds = normalizedDimensionedTeam.map((m: any) => m.jobPositionId);
      const dedupedPreserved = currentTeam.filter((member: any) => {
        const category = getMemberCategory(member);
        return !replacementCategories.has(category) && !dimJobIds.includes(member?.jobPositionId);
      });
      const finalTeam = [...normalizedDimensionedTeam, ...dedupedPreserved];

      let updatedData = dataManager.updateTabData(dataRef.current, 'data', projectData);
      updatedData = dataManager.updateTabData(updatedData, 'team', finalTeam);
      if (generatedSchedules?.length) {
        updatedData = dataManager.updateTabData(updatedData, 'scale', generatedSchedules);
      }

      dataRef.current = updatedData;
      setData(updatedData);

      calculationCache.invalidateRelatedCaches('data');
      calculationCache.invalidateRelatedCaches('team');
      if (generatedSchedules?.length) {
        calculationCache.invalidateRelatedCaches('scale');
      }

      const dataValidation = validationEngine.validateTabData('data', updatedData.project);
      const teamValidation = validationEngine.validateTabData('team', updatedData.team);
      const scaleValidation = generatedSchedules?.length
        ? validationEngine.validateTabData('scale', updatedData.schedules)
        : validationStatus.scale;

      setValidationStatus(prev => ({
        ...prev,
        data: dataValidation,
        team: teamValidation,
        ...(generatedSchedules?.length ? { scale: scaleValidation } : {})
      }));

      persistPricingTab('team');
      const navigatedToTeam = await navigation.navigateToTab('team', true);

      onDataChange?.(updatedData);
      dataManager.persistData(updatedData).catch((persistError) => {
        console.error('Error persisting dimensioned Service Desk data:', persistError);
        showNotification('warning', 'Equipe dimensionada, mas houve falha ao salvar automaticamente.');
      });

      const n1Quantity = finalTeam.find((member: any) => member.jobPositionId === 'pos-1')?.quantity || 0;
      const n2Quantity = finalTeam.find((member: any) => member.jobPositionId === 'pos-2')?.quantity || 0;
      const folguistas = projectData?.dimensioning?.suggestedFolguistas || 0;
      showNotification(
        navigatedToTeam ? 'success' : 'warning',
        `Equipe dimensionada: N1 ${n1Quantity} | N2 ${n2Quantity}${folguistas ? ` | Folguistas ${folguistas}` : ''}. ${navigatedToTeam ? 'Abrindo aba Equipe.' : 'Clique na aba Equipe para revisar.'}`
      );
    } catch (error) {
      console.error('Error applying dimensioning from data tab:', error);
      showNotification('error', 'Não foi possível dimensionar a equipe automaticamente.');
    } finally {
      endLoadingOperation();
    }
  }, [
    beginLoadingOperation,
    calculationCache,
    dataManager,
    endLoadingOperation,
    navigation,
    onDataChange,
    showNotification,
    validationEngine,
    validationStatus.scale
  ]);

  // Create breadcrumb items
  const breadcrumbItems = useMemo(() => {
    const currentTabConfig = TAB_CONFIG.find(tab => tab.id === navigation.navigationState.activeTab);
    return createServiceDeskBreadcrumbs(
      navigation.navigationState.activeTab,
      currentTabConfig?.label || 'Desconhecido',
      () => {
        // Navigate to home - could be implemented
        console.log('Navigate to home');
      },
      () => {
        // Navigate to service desk overview
        navigation.navigateToTab('data');
      },
      data.project?.name // Add project name to breadcrumbs
    );
  }, [navigation, data.project?.name]);

  return (
    <div className="service-desk-theme w-full max-w-7xl mx-auto p-6 space-y-6 rounded-2xl">
      {/* Comando rápido e visão geral */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0c1f30] via-[#0b1723] to-[#071724] border border-cyan-500/25 p-6 shadow-xl shadow-cyan-950/20">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-cyan-400 via-sky-500 to-teal-400" />
        <div className="relative flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-xs font-semibold">Service Desk Avançado</Badge>
              {displayedHasErrors && (
                <Badge variant="destructive" className="pill-soft-danger text-xs">Correções pendentes</Badge>
              )}
              {displayedHasWarnings && !displayedHasErrors && (
                <Badge className="bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs">Há avisos</Badge>
              )}
            </div>
            <div className="space-y-1">
              <h2 className="text-2xl font-extrabold tracking-tight text-foreground">Fluxo de Precificação</h2>
              <p className="text-sm text-muted-foreground max-w-2xl">
                Revise os dados essenciais, navegue por abas em ordem lógica e acompanhe KPIs-chave em tempo real.
              </p>
            </div>
            {nextRecommendation && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge className="bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 text-xs">Próxima etapa sugerida</Badge>
                <span className="text-foreground font-medium">{nextRecommendation.tabName}</span>
                <span className="text-xs text-muted-foreground">— {nextRecommendation.reason}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleTabChange(nextRecommendation.tabId)}
                  className="ml-1 text-cyan-400 hover:text-cyan-300"
                >
                  Ir agora
                </Button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            {onBack && (
              <Button variant="outline" size="sm" onClick={onBack}>
                ← Voltar
              </Button>
            )}
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            {
              label: 'Preço sugerido',
              value: formatCurrency(summary.totalPrice),
              hint: summary.totalPrice > 0 ? 'Inclui impostos e margem' : 'Defina dados para calcular',
              tone: 'primary'
            },
            {
              label: 'Custos/mês',
              value: formatCurrency(summary.totalCosts),
              hint: 'Equipe + impostos + outros custos',
              tone: 'muted'
            },
            {
              label: 'Margem estimada',
              value: `${summary.marginPct.toFixed(1)}%`,
              hint: `Alvo: ${data?.budget?.margin?.targetMargin || 0}%`,
              tone: summary.marginPct >= (data?.budget?.margin?.targetMargin || 0) ? 'success' : 'warning'
            },
            {
              label: 'Equipe dimensionada',
              value: `${summary.headcount} pessoas`,
              hint: `${data.team?.length || 0} cargos configurados`,
              tone: 'success'
            },
            {
              label: 'Volume / Cobertura',
              value: summary.monthlyCalls ? `${formatNumber(summary.monthlyCalls)} chamados` : 'Configurar',
              hint: summary.coverage ? `Cobertura ${summary.coverage}${summary.tma ? ` · TMA ${summary.tma} min` : ''}` : 'Defina em Dados',
              tone: 'muted'
            }
          ].map((metric, index) => (
            <div
              key={metric.label + index}
              className="rounded-xl border border-cyan-500/20 bg-[#07131e]/90 p-4 shadow-sm hover:border-cyan-500/40 transition-all"
            >
              <p className="text-[11px] uppercase tracking-[0.05em] text-muted-foreground font-semibold">{metric.label}</p>
              <div className={`text-xl font-black font-mono mt-1 ${
                metric.tone === 'success' ? 'text-emerald-400' :
                metric.tone === 'warning' ? 'text-amber-400' :
                metric.tone === 'primary' ? 'text-cyan-400' : 'text-foreground'
              }`}>
                {metric.value}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{metric.hint}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Progress Indicator */}
        <div className="lg:col-span-2">
          <ProgressIndicator
            tabs={TAB_CONFIG}
            validationStatus={displayedValidationStatus}
            activeTab={navigation.navigationState.activeTab}
            showDetails={true}
            showMilestones={true}
            showNavigationShortcuts={true}
            onNavigateToTab={handleTabChange}
            onNavigateToFirstError={navigation.navigateToFirstError}
            onNavigateToFirstIncomplete={navigation.navigateToFirstIncomplete}
          />
        </div>

        {/* Navigation Controls */}
        <div className="lg:col-span-1">
          <NavigationControls
            currentTab={navigation.navigationState.activeTab}
            currentTabLabel={TAB_CONFIG.find(t => t.id === navigation.navigationState.activeTab)?.label || 'Desconhecido'}
            totalTabs={TAB_CONFIG.length}
            currentTabIndex={TAB_CONFIG.findIndex(t => t.id === navigation.navigationState.activeTab)}
            validationStatus={displayedValidationStatus}
            canNavigateNext={navigation.navigationCapabilities.canGoNext}
            canNavigatePrevious={navigation.navigationCapabilities.canGoPrevious}
            onNavigateNext={handleNavigateNext}
            onNavigatePrevious={navigation.navigatePrevious}
            onNavigateToFirstError={navigation.navigateToFirstError}
            onNavigateToFirstIncomplete={navigation.navigateToFirstIncomplete}
            onNavigateToTab={handleTabChange}
            navigationRecommendations={navigation.navigationCapabilities.recommendations}
          />
        </div>
      </div>

      <Card className="card-surface">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <span>Sistema de Precificação Service Desk</span>
              </div>
              {/* Breadcrumbs */}
              <Breadcrumbs
                items={breadcrumbItems}
                showIcons={true}
                className="text-sm"
              />
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Enhanced Tab Navigation */}
            <TabNavigation
              tabs={TAB_CONFIG}
              activeTab={navigation.navigationState.activeTab}
              validationStatus={displayedValidationStatus}
              onTabChange={handleTabChange}
              onNavigateNext={handleNavigateNext}
              onNavigatePrevious={navigation.navigatePrevious}
              onNavigateToFirstError={navigation.navigateToFirstError}
              onNavigateToFirstIncomplete={navigation.navigateToFirstIncomplete}
              showProgress={false} // Already shown in ProgressIndicator
              showBreadcrumbs={false} // Already shown above
              showQuickActions={true}
              showTabPreview={true}
            />

          {/* Show validation alerts */}
          {displayedHasErrors && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription className="flex items-center justify-between">
                <span>
                  Existem erros que precisam ser corrigidos em algumas abas.
                </span>
                <button
                  onClick={navigation.navigateToFirstError}
                  className="text-sm underline hover:no-underline"
                >
                  Ir para primeiro erro
                </button>
              </AlertDescription>
            </Alert>
          )}

          {displayedHasWarnings && !displayedHasErrors && (
            <Alert className="mb-4">
              <AlertDescription>
                Existem avisos em algumas abas. Verifique os indicadores para mais detalhes.
              </AlertDescription>
            </Alert>
          )}

          <Tabs value={navigation.navigationState.activeTab} onValueChange={handleTabChange} className="w-full">
            {/* Hidden TabsList - navigation is handled by TabNavigation component */}
            <TabsList className="hidden">
              {TAB_CONFIG.map((tab) => (
                <TabsTrigger key={tab.id} value={tab.id}>
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>

            {TAB_CONFIG.map((tab) => {
              const TabComponent = tab.component;
              const tabData = dataManager.getTabData(data, tab.id);

              // Prepare additional props for specific tabs
              const additionalProps: any = {};

              if (tab.id === 'data') {
                additionalProps.onDimensionTeam = handleDimensionTeamFromData;
              }

              if (tab.id === 'team') {
                // Pass full data to team tab for dimensioning
                additionalProps.fullData = data;
                // Pass callback to update schedules
                additionalProps.onUpdateSchedule = (schedules: any[]) => {
                  handleDataUpdate('scale', schedules);
                };
              }

              if (tab.id === 'scale') {
                // Pass team members to scale tab - convert new format to expected format
                additionalProps.teamMembers = data.team?.flatMap(member => {
                  // Create individual entries for each person in the position
                  const entries = [];
                  for (let i = 0; i < member.quantity; i++) {
                    entries.push({
                      id: `${member.id}-${i}`,
                      name: `Pessoa ${i + 1}`, // Generic name for now
                      role: member.jobPositionId // Use position ID as role
                    });
                  }
                  return entries;
                }) || [];
              }

              if (tab.id === 'result') {
                // Pass full data to result tab for calculations and export
                additionalProps.fullData = data;
              }

              if (tab.id === 'budget') {
                additionalProps.teamData = data.team || [];
                additionalProps.scheduleData = data.schedules || [];
                additionalProps.taxData = data.taxes || {};
                additionalProps.otherCostsData = data.otherCosts || [];
                additionalProps.projectData = data.project || {};
              }

              if (tab.id === 'other-costs') {
                additionalProps.contractPeriodMonths = data.project?.contractPeriod?.durationMonths || 12;
              }

              if (tab.id === 'forecast') {
                additionalProps.fullData = data;
              }

              if (tab.id === 'final-analysis') {
                // FinalAnalysisTabModule needs full ServiceDeskData for dashboard generation
                additionalProps.fullData = data;
              }

              return (
                <TabsContent key={tab.id} value={tab.id} className="mt-6" data-tour={`${tab.id}-tab`}>
                  <MiniResult tabId={tab.id} />
                  <Suspense
                    fallback={
                      <div className="flex items-center justify-center p-8">
                        <Loader2 className="h-8 w-8 animate-spin" />
                        <span className="ml-2">Carregando módulo...</span>
                      </div>
                    }
                  >
                    <TabComponent
                      data={tabData}
                      onUpdate={(tabData: any) => handleDataUpdate(tab.id, tabData)}
                      onAutoSave={(tabData: any) => handleAutoSave(tab.id, tabData)}
                      validation={displayedValidationStatus[tab.id] || { isValid: true, errors: [], warnings: [], completionPercentage: 100, tabId: tab.id }}
                      isLoading={isLoading}
                      {...additionalProps}
                    />
                  </Suspense>
                </TabsContent>
              );
            })}
          </Tabs>
        </CardContent>
      </Card>

      {/* Enhanced Navigation Validation Dialog */}
      {navigation.showValidationDialog && navigation.validationData && (
        <ValidationTransition
          isOpen={navigation.showValidationDialog}
          onClose={navigation.cancelNavigation}
          onConfirm={navigation.confirmNavigation}
          onCancel={navigation.cancelNavigation}
          fromTab={navigation.validationData.fromTab}
          toTab={navigation.validationData.toTab}
          fromTabLabel={TAB_CONFIG.find(t => t.id === navigation.validationData?.fromTab)?.label || ''}
          toTabLabel={TAB_CONFIG.find(t => t.id === navigation.validationData?.toTab)?.label || ''}
          validationStatus={validationStatus[navigation.validationData.fromTab] || {
            isValid: false,
            errors: [],
            warnings: [],
            completionPercentage: 0
          }}
          errors={navigation.validationData.validation.errors}
          warnings={navigation.validationData.validation.warnings}
          suggestions={navigation.validationData.validation.suggestions || []}
          blockingIssues={navigation.validationData.validation.blockingIssues}
          isOptimalPath={navigation.navigationPathAnalysis(navigation.validationData.toTab).isOptimal}
          suggestedPath={navigation.navigationPathAnalysis(navigation.validationData.toTab).suggestedPath}
          pathReason={navigation.navigationPathAnalysis(navigation.validationData.toTab).reason}
          canProceedWithWarnings={true}
          showSaveReminder={true}
          showPathAnalysis={true}
        />
      )}

      {/* Notifications */}
      <div className="fixed top-4 right-4 z-40 space-y-2">
        {notifications.map((notification) => (
          <NotificationAnimation
            key={notification.id}
            isVisible={notification.isVisible}
            position="top-right"
          >
            <div className={`
              px-4 py-3 rounded-md shadow-lg max-w-sm
              ${notification.type === 'success' ? 'bg-green-500 text-white' :
                notification.type === 'error' ? 'bg-red-500 text-white' :
                notification.type === 'warning' ? 'bg-yellow-500 text-white' :
                'bg-blue-500 text-white'}
            `}>
              <div className="flex items-center justify-between">
                <span className="text-sm">{notification.message}</span>
                <button
                  onClick={() => setNotifications(prev =>
                    prev.map(n => n.id === notification.id ? { ...n, isVisible: false } : n)
                  )}
                  className="ml-2 text-white hover:text-gray-200"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          </NotificationAnimation>
        ))}
      </div>
    </div>
  );
}
