import { useState, useEffect, useCallback } from 'react';
import { createId } from '@/lib/utils/id';

export interface JobPosition {
  id: string;
  name: string;
  level?: string;
  salary8h: number;
  salary6h?: number;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Porte CRM — fallback local.
 *
 * O original (SistemaPre_Dev) fazia CRUD em `fetch('/api/job-positions')`
 * (backend próprio/Prisma do SistemaPre, não portado). Aqui os cargos são
 * persistidos em localStorage, semeados com os DEFAULT_POSITIONS que já
 * existiam no código (positions/JobPositionsManager.tsx), com ids
 * pos-1..pos-5 — os mesmos ids que DataTabModule/TeamTabModuleNew/
 * ServiceDeskPricingSystem assumem para N1/N2/N3/Líder/Coordenador.
 *
 * Para ligar no backend do CRM, trocar as funções load/save abaixo pela
 * chamada à API do CRM mantendo a mesma assinatura do hook.
 */
const STORAGE_KEY = 'service-desk-job-positions';

const DEFAULT_POSITIONS: JobPosition[] = [
  { id: 'pos-1', name: 'Analista de Service Desk N1', level: 'N1', salary8h: 1780.0, salary6h: 1580.0, description: 'Analista responsável pelo primeiro nível de atendimento', isActive: true, createdAt: new Date(0), updatedAt: new Date(0) },
  { id: 'pos-2', name: 'Analista de Service Desk N2', level: 'N2', salary8h: 2880.0, salary6h: undefined, description: 'Analista responsável pelo segundo nível de atendimento', isActive: true, createdAt: new Date(0), updatedAt: new Date(0) },
  { id: 'pos-3', name: 'Analista de Service Desk N3', level: 'N3', salary8h: 7380.0, salary6h: undefined, description: 'Analista responsável pelo terceiro nível de atendimento', isActive: true, createdAt: new Date(0), updatedAt: new Date(0) },
  { id: 'pos-4', name: 'Líder Técnico', level: 'Liderança', salary8h: 5200.0, salary6h: undefined, description: 'Líder técnico responsável pela coordenação da equipe técnica', isActive: true, createdAt: new Date(0), updatedAt: new Date(0) },
  { id: 'pos-5', name: 'Coordenador', level: 'Gestão', salary8h: 9800.0, salary6h: undefined, description: 'Coordenador responsável pela gestão geral do projeto', isActive: true, createdAt: new Date(0), updatedAt: new Date(0) },
];

function loadFromStorage(): JobPosition[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_POSITIONS;
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_POSITIONS;
    return parsed.map((pos: any) => ({
      ...pos,
      createdAt: new Date(pos.createdAt),
      updatedAt: new Date(pos.updatedAt),
    }));
  } catch {
    return DEFAULT_POSITIONS;
  }
}

function saveToStorage(positions: JobPosition[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
  } catch (error) {
    console.warn('Error saving job positions to localStorage:', error);
  }
}

export function useJobPositions() {
  const [jobPositions, setJobPositions] = useState<JobPosition[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadJobPositions = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      setJobPositions(loadFromStorage());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load job positions');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createJobPosition = useCallback(
    async (positionData: Omit<JobPosition, 'id' | 'createdAt' | 'updatedAt' | 'isActive'>) => {
      try {
        const now = new Date();
        const newPosition: JobPosition = { ...positionData, id: createId(), isActive: true, createdAt: now, updatedAt: now };
        setJobPositions((prev) => {
          const next = [...prev, newPosition];
          saveToStorage(next);
          return next;
        });
        return newPosition;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to create job position';
        setError(errorMessage);
        throw new Error(errorMessage);
      }
    },
    []
  );

  const updateJobPosition = useCallback(
    async (id: string, positionData: Partial<Omit<JobPosition, 'id' | 'createdAt' | 'updatedAt'>>) => {
      try {
        let updatedPosition: JobPosition | undefined;
        setJobPositions((prev) => {
          const next = prev.map((pos) => {
            if (pos.id !== id) return pos;
            updatedPosition = { ...pos, ...positionData, updatedAt: new Date() };
            return updatedPosition;
          });
          saveToStorage(next);
          return next;
        });
        if (!updatedPosition) throw new Error('Job position not found');
        return updatedPosition;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to update job position';
        setError(errorMessage);
        throw new Error(errorMessage);
      }
    },
    []
  );

  const deleteJobPosition = useCallback(async (id: string) => {
    try {
      setJobPositions((prev) => {
        const next = prev.filter((pos) => pos.id !== id);
        saveToStorage(next);
        return next;
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete job position';
      setError(errorMessage);
      throw new Error(errorMessage);
    }
  }, []);

  const getJobPositionById = useCallback((id: string) => jobPositions.find((pos) => pos.id === id), [jobPositions]);
  const getJobPositionsByLevel = useCallback((level: string) => jobPositions.filter((pos) => pos.level === level), [jobPositions]);
  const clearError = useCallback(() => { setError(null); }, []);

  useEffect(() => { loadJobPositions(); }, [loadJobPositions]);

  return { jobPositions, isLoading, error, loadJobPositions, createJobPosition, updateJobPosition, deleteJobPosition, getJobPositionById, getJobPositionsByLevel, clearError };
}
