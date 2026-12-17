// @ts-nocheck

import React, { useState, useCallback, useMemo, useEffect, useRef, Suspense } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Check, ChevronLeft, ChevronRight, Loader2, Pencil, X } from 'lucide-react';
import { ServiceDeskQuickEstimate } from '@/components/quick-estimate/ServiceDeskQuickEstimate';
import { ServiceDeskData, TabValidationStatus } from '@/lib/types/service-desk-pricing';
import { ServiceDeskDataManager } from '@/lib/services/service-desk-data-manager';
import { ServiceDeskValidationEngine } from '@/lib/services/service-desk-validation-engine';

// Navigation Components
import { ValidationTransition } from './navigation/ValidationTransition';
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

/** Etapas da precificação (tudo depois de "Dados", que tem tela própria). */
const PRICING_TABS = TAB_CONFIG.filter((tab) => tab.id !== 'data');

const SERVICE_DESK_STAGE_KEY = 'sd-pricing-stage';

function readStoredStage(): 'project' | 'pricing' {
  if (typeof window === 'undefined') return 'project';
  return window.localStorage.getItem(SERVICE_DESK_STAGE_KEY) === 'pricing' ? 'pricing' : 'project';
}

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
  const [stage, setStageState] = useState<'project' | 'pricing'>(readStoredStage);
  const setStage = useCallback((next: 'project' | 'pricing') => {
    setStageState(next);
    try { window.localStorage.setItem(SERVICE_DESK_STAGE_KEY, next); } catch { /* ignore */ }
  }, []);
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

  // ------------------------------------------------------------------
  // Etapa 1: dados do projeto (tela própria). Etapa 2: precificação.
  // ------------------------------------------------------------------
  const activeTabId = navigation.navigationState.activeTab;
  const pricingIndex = PRICING_TABS.findIndex((tab) => tab.id === activeTabId);
  const currentPricingTab = PRICING_TABS[pricingIndex] || PRICING_TABS[0];
  const dataValidation = validationStatus['data'];
  const dataErrors = revealedValidationTabs.has('data') ? (dataValidation?.errors || []) : [];

  const stepperRef = useRef<HTMLDivElement | null>(null);
  const scrollToStepper = () => {
    if (typeof window === 'undefined') return;
    window.requestAnimationFrame(() => stepperRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
  };

  const goToPricing = useCallback(() => {
    revealTabValidation('data');
    const latestValidation = validationEngine.validateTabData('data', dataRef.current.project);
    setValidationStatus((prev) => ({ ...prev, data: latestValidation }));
    if (latestValidation.errors.length > 0) {
      showNotification('error', 'Complete os dados obrigatórios do projeto antes de avançar.');
      return;
    }
    setStage('pricing');
    const target = PRICING_TABS.some((tab) => tab.id === activeTabId) ? activeTabId : PRICING_TABS[0].id;
    handleTabChange(target);
    if (typeof window !== 'undefined') window.scrollTo?.({ top: 0 });
  }, [activeTabId, handleTabChange, revealTabValidation, setStage, showNotification, validationEngine]);

  const backToProject = useCallback(() => {
    setStage('project');
  }, [setStage]);

  const goPreviousPricingTab = useCallback(() => {
    revealTabValidation(activeTabId);
    if (pricingIndex <= 0) {
      backToProject();
      return;
    }
    handleTabChange(PRICING_TABS[pricingIndex - 1].id);
    scrollToStepper();
  }, [activeTabId, backToProject, handleTabChange, pricingIndex, revealTabValidation]);

  const goNextPricingTab = useCallback(() => {
    if (pricingIndex < PRICING_TABS.length - 1) {
      revealTabValidation(activeTabId);
      handleTabChange(PRICING_TABS[pricingIndex + 1].id);
      scrollToStepper();
    }
  }, [activeTabId, handleTabChange, pricingIndex, revealTabValidation]);

  // Ao entrar na precificação com a aba "Dados" ativa (estado antigo salvo), vai para Equipe.
  useEffect(() => {
    if (stage === 'pricing' && activeTabId === 'data') {
      handleTabChange(PRICING_TABS[0].id);
    }
  }, [stage, activeTabId, handleTabChange]);

  const renderTabComponent = (tab: typeof TAB_CONFIG[number]) => {
    const TabComponent = tab.component;
    const tabData = dataManager.getTabData(data, tab.id);
    const additionalProps: any = {};

    if (tab.id === 'data') {
      additionalProps.onDimensionTeam = handleDimensionTeamFromData;
    }
    if (tab.id === 'team') {
      additionalProps.fullData = data;
      additionalProps.onUpdateSchedule = (schedules: any[]) => {
        handleDataUpdate('scale', schedules);
      };
    }
    if (tab.id === 'scale') {
      additionalProps.teamMembers = data.team?.flatMap(member => {
        const entries = [];
        for (let i = 0; i < member.quantity; i++) {
          entries.push({
            id: `${member.id}-${i}`,
            name: `Pessoa ${i + 1}`,
            role: member.jobPositionId
          });
        }
        return entries;
      }) || [];
    }
    if (tab.id === 'result' || tab.id === 'forecast' || tab.id === 'final-analysis') {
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

    return (
      <Suspense
        fallback={
          <div className="flex items-center justify-center p-8 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="ml-2">Carregando etapa...</span>
          </div>
        }
      >
        <TabComponent
          data={tabData}
          onUpdate={(nextTabData: any) => handleDataUpdate(tab.id, nextTabData)}
          onAutoSave={(nextTabData: any) => handleAutoSave(tab.id, nextTabData)}
          validation={displayedValidationStatus[tab.id] || { isValid: true, errors: [], warnings: [], completionPercentage: 100, tabId: tab.id }}
          isLoading={isLoading}
          {...additionalProps}
        />
      </Suspense>
    );
  };

  const stepStatus = (tabId: string) => {
    const status = displayedValidationStatus[tabId];
    // Só marca como concluída a etapa que o usuário já visitou.
    if (!status || !revealedValidationTabs.has(tabId)) return 'pending';
    if (status.errors.length > 0) return 'error';
    if ((status.completionPercentage ?? 0) >= 100 && status.warnings.length === 0) return 'done';
    if (status.warnings.length > 0) return 'warning';
    return (status.completionPercentage ?? 0) > 0 ? 'progress' : 'pending';
  };

  const projectName = data.project?.name || 'Novo projeto de Service Desk';
  const clientName = data.project?.client?.name || '';
  const contractMonths = data.project?.contractPeriod?.durationMonths || 0;

  const StageHeader = (
    <div className="rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] p-5 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--crm-muted)]">Service Desk</p>
          <h2 className="mt-0.5 truncate text-xl font-bold text-[var(--crm-ink)]">{projectName}</h2>
          {clientName ? <p className="text-sm text-[var(--crm-muted)]">{clientName}</p> : null}
        </div>
        <ol className="flex items-center gap-2 text-sm" aria-label="Etapas">
          {[
            { key: 'project', label: 'Dados do projeto' },
            { key: 'pricing', label: 'Precificação' }
          ].map((step, index) => {
            const isActive = stage === step.key;
            const isDone = step.key === 'project' && stage === 'pricing';
            return (
              <li key={step.key} className="flex items-center gap-2">
                {index > 0 ? <span className="h-px w-8 bg-[var(--crm-border)]" aria-hidden /> : null}
                <button
                  type="button"
                  onClick={() => (step.key === 'project' ? backToProject() : goToPricing())}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 font-medium transition-colors ${
                    isActive
                      ? 'border-[var(--crm-accent)] bg-[var(--crm-accent-soft)] text-[var(--crm-ink)]'
                      : 'border-[var(--crm-border)] text-[var(--crm-muted)] hover:text-[var(--crm-ink)]'
                  }`}
                  aria-current={isActive ? 'step' : undefined}
                >
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                    isDone ? 'bg-emerald-600 text-white' : isActive ? 'bg-[var(--crm-accent)] text-white' : 'bg-[var(--crm-surface-2)] text-[var(--crm-muted)]'
                  }`}>
                    {isDone ? <Check className="h-3 w-3" /> : index + 1}
                  </span>
                  {step.label}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );

  if (stage === 'project') {
    return (
      <div className="service-desk-theme mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
        {StageHeader}
        <div>
          <h3 className="text-lg font-semibold text-[var(--crm-ink)]">Etapa 1 · Dados do projeto</h3>
          <p className="text-sm text-[var(--crm-muted)]">
            Informe projeto, cliente, volume de chamados, cobertura e período do contrato. A precificação abre depois que você avançar.
          </p>
        </div>

        {renderTabComponent(TAB_CONFIG[0])}

        <div className="sticky bottom-0 z-10 -mx-1 rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)]/95 p-4 shadow-lg backdrop-blur">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm">
              {dataErrors.length > 0 ? (
                <p className="text-red-600 dark:text-red-400">
                  Falta preencher: {dataErrors.map((error) => error.message).join(' · ')}
                </p>
              ) : (
                <p className="text-[var(--crm-muted)]">Revise os dados e avance para montar equipe, custos e preço.</p>
              )}
            </div>
            <Button onClick={goToPricing} className="gap-2 bg-[var(--crm-accent)] text-white hover:opacity-90">
              Avançar para a precificação
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="service-desk-theme mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      {StageHeader}

      {/* Resumo do projeto + indicadores */}
      <div className="rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              summary.monthlyCalls ? `${formatNumber(summary.monthlyCalls)} chamados/mês` : null,
              summary.coverage && summary.coverage !== '—' ? `Cobertura ${summary.coverage}` : null,
              summary.tma ? `TMA ${summary.tma} min` : null,
              contractMonths ? `Contrato de ${contractMonths} meses` : null
            ].filter(Boolean).map((chip) => (
              <span key={chip as string} className="rounded-md border border-[var(--crm-border)] bg-[var(--crm-surface-2)] px-2 py-1 font-medium text-[var(--crm-muted)]">
                {chip}
              </span>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={backToProject} className="gap-1.5">
            <Pencil className="h-3.5 w-3.5" />
            Editar dados do projeto
          </Button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: 'Preço mensal', value: formatCurrency(summary.totalPrice), hint: summary.totalPrice > 0 ? 'com impostos e margem' : 'calculado no Orçamento' },
            { label: 'Custo mensal', value: formatCurrency(summary.totalCosts), hint: 'equipe, impostos e outros custos' },
            { label: 'Margem', value: `${summary.marginPct.toFixed(1)}%`, hint: `alvo ${data?.budget?.margin?.targetMargin || 0}%` },
            { label: 'Equipe', value: `${summary.headcount} pessoas`, hint: `${data.team?.length || 0} cargos` }
          ].map((metric) => (
            <div key={metric.label} className="rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface-2)] p-3">
              <p className="text-[11px] font-medium text-[var(--crm-muted)]">{metric.label}</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--crm-ink)]">{metric.value}</p>
              <p className="text-[11px] text-[var(--crm-muted)]">{metric.hint}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Etapas da precificação */}
      <div ref={stepperRef} className="scroll-mt-4 rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold text-[var(--crm-ink)]">
            Etapa 2 · Precificação <span className="font-normal text-[var(--crm-muted)]">— {currentPricingTab.label}</span>
          </h3>
          <span className="text-xs text-[var(--crm-muted)]">Passo {pricingIndex + 1 || 1} de {PRICING_TABS.length}</span>
        </div>
        <nav aria-label="Etapas da precificação">
          <ol className="flex flex-wrap gap-1.5">
            {PRICING_TABS.map((tab, index) => {
              const isActive = tab.id === currentPricingTab.id;
              const status = stepStatus(tab.id);
              return (
                <li key={tab.id}>
                  <button
                    type="button"
                    onClick={() => {
                      revealTabValidation(activeTabId);
                      handleTabChange(tab.id);
                    }}
                    title={tab.description}
                    aria-current={isActive ? 'step' : undefined}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'border-[var(--crm-accent)] bg-[var(--crm-accent-soft)] text-[var(--crm-ink)]'
                        : 'border-[var(--crm-border)] text-[var(--crm-muted)] hover:text-[var(--crm-ink)]'
                    }`}
                  >
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      status === 'done' ? 'bg-emerald-600 text-white'
                        : status === 'error' ? 'bg-red-600 text-white'
                        : status === 'warning' ? 'bg-amber-500 text-white'
                        : isActive ? 'bg-[var(--crm-accent)] text-white'
                        : 'bg-[var(--crm-surface-2)] text-[var(--crm-muted)]'
                    }`}>
                      {status === 'done' ? <Check className="h-3 w-3" /> : status === 'error' ? '!' : index + 1}
                    </span>
                    {tab.shortLabel}
                    {(tab as any).isOptional ? <span className="text-[10px] text-[var(--crm-muted)]">(opcional)</span> : null}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        <p className="mt-3 text-sm text-[var(--crm-muted)]">{currentPricingTab.description}</p>

        {displayedValidationStatus[currentPricingTab.id]?.errors?.length ? (
          <Alert variant="destructive" className="mt-4">
            <AlertDescription>
              {displayedValidationStatus[currentPricingTab.id].errors.map((error) => error.message).join(' · ')}
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="mt-6">
          {renderTabComponent(currentPricingTab)}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-[var(--crm-border)] pt-4">
          <Button variant="outline" onClick={goPreviousPricingTab} className="gap-1.5">
            <ChevronLeft className="h-4 w-4" />
            {pricingIndex <= 0 ? 'Dados do projeto' : PRICING_TABS[pricingIndex - 1].shortLabel}
          </Button>
          {pricingIndex < PRICING_TABS.length - 1 ? (
            <Button onClick={goNextPricingTab} className="gap-1.5 bg-[var(--crm-accent)] text-white hover:opacity-90">
              {PRICING_TABS[pricingIndex + 1].shortLabel}
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <span className="text-sm text-[var(--crm-muted)]">Última etapa</span>
          )}
        </div>
      </div>

      {/* Conferência com o mercado (opcional, recolhida) */}
      <Suspense fallback={null}>
        <ServiceDeskQuickEstimate defaultOpen={false} />
      </Suspense>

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
