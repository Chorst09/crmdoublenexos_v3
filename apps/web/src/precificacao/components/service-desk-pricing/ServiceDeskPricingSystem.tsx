// @ts-nocheck

import React, { useState, useCallback, useMemo, useEffect, useRef, Suspense } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, FileText, List, Loader2, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { ServiceDeskQuickEstimate } from '@/components/quick-estimate/ServiceDeskQuickEstimate';
import { ServiceDeskData, TabValidationStatus } from '@/lib/types/service-desk-pricing';
import { ServiceDeskDataManager } from '@/lib/services/service-desk-data-manager';
import { ServiceDeskValidationEngine } from '@/lib/services/service-desk-validation-engine';
import {
  ServiceDeskSavedProposal,
  deleteServiceDeskProposal,
  listServiceDeskProposals,
  restoreProposalData,
  saveServiceDeskProposal
} from '@/lib/services/service-desk-proposals-store';

// Navigation Components
import { ValidationTransition } from './navigation/ValidationTransition';
import { takeProposalEditRequest } from '@/lib/services/saved-proposals-hub';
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

/** Etapas do assistente, uma por tela, na ordem de preenchimento. */
const WIZARD_STEPS = TAB_CONFIG;

const SERVICE_DESK_VIEW_KEY = 'sd-pricing-view';
const DEFAULT_TAX_REGION = 'Paraná - PR';
/** Etapas que já mostram os próprios erros de validação (evita mensagem repetida). */
const STEPS_WITH_OWN_ALERTS = new Set(['data', 'team', 'scale', 'taxes', 'variables', 'other-costs', 'budget', 'result', 'negotiation', 'final-analysis']);
const SERVICE_DESK_EDITING_KEY = 'sd-pricing-editing-proposal';

function readStoredView(): 'list' | 'wizard' {
  if (typeof window === 'undefined') return 'list';
  return window.localStorage.getItem(SERVICE_DESK_VIEW_KEY) === 'wizard' ? 'wizard' : 'list';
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
  const [view, setViewState] = useState<'list' | 'wizard'>(readStoredView);
  const setView = useCallback((next: 'list' | 'wizard') => {
    setViewState(next);
    try { window.localStorage.setItem(SERVICE_DESK_VIEW_KEY, next); } catch { /* ignore */ }
  }, []);
  const [savedProposals, setSavedProposals] = useState<ServiceDeskSavedProposal[]>(listServiceDeskProposals);
  const [editingProposalId, setEditingProposalIdState] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(SERVICE_DESK_EDITING_KEY) || null;
  });
  const setEditingProposalId = useCallback((next: string | null) => {
    setEditingProposalIdState(next);
    try {
      if (next) window.localStorage.setItem(SERVICE_DESK_EDITING_KEY, next);
      else window.localStorage.removeItem(SERVICE_DESK_EDITING_KEY);
    } catch { /* ignore */ }
  }, []);
  const [wizardKey, setWizardKey] = useState(0);
  const wizardTopRef = useRef<HTMLDivElement | null>(null);
  const dataTabFlushRef = useRef<(() => void) | null>(null);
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
  const handleTabChange = useCallback(async (newTab: string, force = false) => {
    const startTime = Date.now();
    const currentTab = navigation.navigationState.activeTab;
    persistServiceDeskPricingRoute();
    persistPricingTab(newTab);

    // Track navigation

    // Preload next tab for better performance
    await preloadNextTab(newTab);
    return navigation.navigateToTab(newTab, force);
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
        `Equipe dimensionada: N1 ${n1Quantity} | N2 ${n2Quantity}${folguistas ? ` | Folguistas ${folguistas}` : ''}. ${navigatedToTeam ? 'Abrindo a etapa Equipe.' : 'Avance para a etapa Equipe para revisar.'}`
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

  // ------------------------------------------------------------------
  // Assistente: uma etapa por tela (Dados → … → Análise Final), com
  // Avançar/Voltar. No fim, "Salvar proposta". Lista com Editar/Excluir.
  // ------------------------------------------------------------------
  const activeTabId = navigation.navigationState.activeTab;
  const stepIndex = Math.max(0, WIZARD_STEPS.findIndex((tab) => tab.id === activeTabId));
  const currentStep = WIZARD_STEPS[stepIndex];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === WIZARD_STEPS.length - 1;
  const currentErrors = displayedValidationStatus[currentStep.id]?.errors || [];

  const scrollToTop = () => {
    if (typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      wizardTopRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    });
  };

  const goNext = useCallback(async () => {
    revealTabValidation(currentStep.id);
    if (currentStep.id === 'data') dataTabFlushRef.current?.();
    // Cada etapa só libera a próxima quando os campos obrigatórios dela estão ok.
    const latestValidation = validationEngine.validateTabData(
      currentStep.id,
      dataManager.getTabData(dataRef.current, currentStep.id)
    );
    setValidationStatus((prev) => ({ ...prev, [currentStep.id]: latestValidation }));
    if (latestValidation.errors.length > 0) {
      showNotification('error', `Complete os campos obrigatórios de "${currentStep.label}" antes de avançar.`);
      scrollToTop();
      return;
    }
    if (isLastStep) return;
    const nextStep = WIZARD_STEPS[stepIndex + 1];
    // Impostos: sugere a região a partir do endereço do cliente.
    if (nextStep.id === 'taxes' && !dataRef.current.taxes?.region) {
      const address = dataRef.current.project?.client?.address || {};
      // Sem endereço do cliente, usa a UF de origem da empresa (tabela de ICMS do CRM é do PR).
      const region = [address.city, address.state].filter(Boolean).join(', ') || DEFAULT_TAX_REGION;
      if (region) {
        const updated = dataManager.updateTabData(dataRef.current, 'taxes', { ...dataRef.current.taxes, region });
        dataRef.current = updated;
        setData(updated);
        setValidationStatus((prev) => ({ ...prev, taxes: validationEngine.validateTabData('taxes', updated.taxes) }));
      }
    }
    await handleTabChange(nextStep.id, true);
    scrollToTop();
  }, [currentStep.id, currentStep.label, dataManager, handleTabChange, isLastStep, revealTabValidation, showNotification, stepIndex, validationEngine]);

  const goBack = useCallback(async () => {
    if (isFirstStep) {
      setView('list');
      return;
    }
    await handleTabChange(WIZARD_STEPS[stepIndex - 1].id, true);
    scrollToTop();
  }, [handleTabChange, isFirstStep, setView, stepIndex]);

  /** Troca os dados do assistente (nova proposta ou edição) e volta ao passo 1. */
  const loadIntoWizard = useCallback(async (nextData: ServiceDeskData, proposalId: string | null) => {
    dataRef.current = nextData;
    setData(nextData);
    const validations: Record<string, TabValidationStatus> = {};
    TAB_CONFIG.forEach((tab) => {
      validations[tab.id] = validationEngine.validateTabData(tab.id, dataManager.getTabData(nextData, tab.id));
    });
    setValidationStatus(validations);
    setRevealedValidationTabs(new Set());
    calculationCache.invalidateRelatedCaches('data');
    setEditingProposalId(proposalId);
    setWizardKey((key) => key + 1);
    setView('wizard');
    persistPricingTab('data');
    await navigation.navigateToTab('data', true);
    dataManager.persistData(nextData).catch((error) => console.error('Error persisting Service Desk data:', error));
    onDataChange?.(nextData);
    if (typeof window !== 'undefined') window.scrollTo?.({ top: 0 });
  }, [calculationCache, dataManager, navigation, onDataChange, setEditingProposalId, setView, validationEngine]);

  const startNewProposal = useCallback(() => {
    loadIntoWizard(ServiceDeskDataManager.createEmptyData(), null);
  }, [loadIntoWizard]);

  const editProposal = useCallback((proposal: ServiceDeskSavedProposal) => {
    loadIntoWizard(restoreProposalData(proposal), proposal.id);
  }, [loadIntoWizard]);

  // Pedido de edição vindo da pasta "Propostas Salvas" (Calculadoras)
  useEffect(() => {
    const requestedId = takeProposalEditRequest('service-desk');
    if (!requestedId) return;
    const record = listServiceDeskProposals().find(p => p.id === requestedId);
    if (!record) return;
    dataInitializedRef.current = true;
    editProposal(record);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const removeProposal = useCallback((proposal: ServiceDeskSavedProposal) => {
    if (typeof window !== 'undefined' && !window.confirm(`Excluir a proposta ${proposal.number} (${proposal.projectName})? Essa ação não pode ser desfeita.`)) return;
    if (!deleteServiceDeskProposal(proposal.id)) {
      showNotification('error', 'Não foi possível excluir a proposta.');
      return;
    }
    if (editingProposalId === proposal.id) setEditingProposalId(null);
    setSavedProposals(listServiceDeskProposals());
    showNotification('success', `Proposta ${proposal.number} excluída.`);
  }, [editingProposalId, setEditingProposalId, showNotification]);

  const saveProposal = useCallback(() => {
    const record = saveServiceDeskProposal(dataRef.current, editingProposalId);
    if (!record) {
      showNotification('error', 'Não foi possível salvar: armazenamento do navegador cheio ou indisponível.');
      return;
    }
    setEditingProposalId(record.id);
    setSavedProposals(listServiceDeskProposals());
    setView('list');
    showNotification(
      record.contractPrice > 0 ? 'success' : 'warning',
      record.contractPrice > 0
        ? `Proposta ${record.number} salva.`
        : `Proposta ${record.number} salva sem preço. Edite e calcule o Orçamento.`
    );
    if (typeof window !== 'undefined') window.scrollTo?.({ top: 0 });
  }, [editingProposalId, setEditingProposalId, setView, showNotification]);

  const renderTabComponent = (tab: typeof TAB_CONFIG[number]) => {
    const TabComponent = tab.component;
    const tabData = dataManager.getTabData(data, tab.id);
    const additionalProps: any = {};

    if (tab.id === 'data') {
      additionalProps.onDimensionTeam = handleDimensionTeamFromData;
      additionalProps.flushRef = dataTabFlushRef;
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
          key={`${wizardKey}-${tab.id}`}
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

  const projectName = data.project?.name || 'Novo projeto de Service Desk';
  const clientName = data.project?.client?.name || '';
  const editingProposal = savedProposals.find((item) => item.id === editingProposalId) || null;
  const formatDateTime = (value: string) => {
    try {
      return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
    } catch {
      return value;
    }
  };

  const listView = (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--crm-muted)]">Service Desk</p>
          <h2 className="mt-0.5 text-xl font-bold text-[var(--crm-ink)]">Propostas de Service Desk</h2>
          <p className="text-sm text-[var(--crm-muted)]">
            Crie uma proposta e preencha uma etapa por vez. No fim, salve para editar ou excluir depois.
          </p>
        </div>
        <Button onClick={startNewProposal} className="gap-2 bg-[var(--crm-accent)] text-white hover:opacity-90">
          <Plus className="h-4 w-4" />
          Nova proposta
        </Button>
      </div>

      {savedProposals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--crm-border)] p-10 text-center">
          <FileText className="mx-auto h-8 w-8 text-[var(--crm-muted)]" />
          <p className="mt-3 font-medium text-[var(--crm-ink)]">Nenhuma proposta salva ainda</p>
          <p className="text-sm text-[var(--crm-muted)]">Clique em Nova proposta para começar pelos dados do projeto.</p>
        </div>
      ) : (
        <ul className="space-y-3" aria-label="Propostas salvas">
          {savedProposals.map((proposal) => (
            <li
              key={proposal.id}
              className="grid gap-4 rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] p-4 shadow-sm lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[var(--crm-accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--crm-ink)]">{proposal.number}</span>
                  <h3 className="truncate font-semibold text-[var(--crm-ink)]">{proposal.projectName}</h3>
                </div>
                <p className="mt-1 text-sm text-[var(--crm-muted)]">
                  {proposal.clientName || 'Cliente não informado'}
                  {proposal.contractMonths ? ` · contrato de ${proposal.contractMonths} meses` : ''}
                  {` · atualizada em ${formatDateTime(proposal.updatedAt)}`}
                </p>
              </div>
              <dl className="grid grid-cols-4 gap-4 text-sm lg:text-right">
                <div>
                  <dt className="text-[11px] text-[var(--crm-muted)]">Preço mensal</dt>
                  <dd className="font-semibold tabular-nums text-[var(--crm-ink)]">{formatCurrency(proposal.monthlyPrice)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--crm-muted)]">Contrato</dt>
                  <dd className="font-semibold tabular-nums text-[var(--crm-ink)]">{formatCurrency(proposal.contractPrice ?? proposal.monthlyPrice)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--crm-muted)]">Margem</dt>
                  <dd className="font-semibold tabular-nums text-[var(--crm-ink)]">{proposal.marginPct.toFixed(1)}%</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--crm-muted)]">Equipe</dt>
                  <dd className="font-semibold tabular-nums text-[var(--crm-ink)]">{proposal.headcount}</dd>
                </div>
              </dl>
              <div className="flex gap-2 lg:justify-end">
                <Button variant="outline" size="sm" onClick={() => editProposal(proposal)} className="gap-1.5">
                  <Pencil className="h-3.5 w-3.5" />
                  Editar
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => removeProposal(proposal)}
                  className="gap-1.5 border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Excluir
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const wizardView = (
    <div className="space-y-5">
      {/* Cabeçalho da etapa atual */}
      <div ref={wizardTopRef} className="scroll-mt-4 rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--crm-muted)]">
              Service Desk · {editingProposal ? `Editando ${editingProposal.number}` : 'Nova proposta'}
            </p>
            <p className="truncate text-sm text-[var(--crm-muted)]">
              {projectName}{clientName ? ` · ${clientName}` : ''}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setView('list')} className="gap-1.5 text-[var(--crm-muted)]">
            <List className="h-4 w-4" />
            Propostas salvas
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl font-bold text-[var(--crm-ink)]">
            {currentStep.label}
            {(currentStep as any).isOptional ? <span className="ml-2 text-sm font-normal text-[var(--crm-muted)]">(opcional)</span> : null}
          </h2>
          <span className="text-sm font-medium text-[var(--crm-muted)]">Etapa {stepIndex + 1} de {WIZARD_STEPS.length}</span>
        </div>
        <p className="mt-1 text-sm text-[var(--crm-muted)]">{currentStep.description}</p>
        <div
          className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--crm-chart-track)]"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={WIZARD_STEPS.length}
          aria-valuenow={stepIndex + 1}
          aria-label="Progresso da proposta"
        >
          <div
            className="h-full rounded-full bg-[var(--crm-accent)] transition-all"
            style={{ width: `${((stepIndex + 1) / WIZARD_STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      {currentErrors.length > 0 && !STEPS_WITH_OWN_ALERTS.has(currentStep.id) ? (
        <Alert variant="destructive">
          <AlertDescription>
            Falta preencher: {currentErrors.map((error) => error.message).join(' · ')}
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Conteúdo da etapa (somente esta) */}
      <div>{renderTabComponent(currentStep)}</div>

      {isLastStep ? (
        <Suspense fallback={null}>
          <ServiceDeskQuickEstimate defaultOpen={false} />
        </Suspense>
      ) : null}

      {/* Rodapé fixo: Voltar / Avançar / Salvar */}
      <div className="sticky bottom-0 z-10 -mx-1 rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)]/95 p-4 shadow-lg backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" onClick={goBack} className="gap-1.5">
            <ChevronLeft className="h-4 w-4" />
            {isFirstStep ? 'Propostas' : 'Voltar'}
          </Button>
          <p className="hidden text-sm text-[var(--crm-muted)] sm:block">
            {isLastStep
              ? 'Revise a análise e salve a proposta.'
              : `Próxima: ${WIZARD_STEPS[stepIndex + 1].label}`}
          </p>
          {isLastStep ? (
            <Button onClick={saveProposal} className="gap-2 bg-[var(--crm-accent)] text-white hover:opacity-90">
              <Save className="h-4 w-4" />
              {editingProposal ? 'Salvar alterações' : 'Salvar proposta'}
            </Button>
          ) : (
            <Button onClick={goNext} className="gap-2 bg-[var(--crm-accent)] text-white hover:opacity-90">
              Avançar
              <ChevronRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="service-desk-theme mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      {view === 'list' ? listView : wizardView}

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
