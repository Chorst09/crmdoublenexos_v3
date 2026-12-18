
import React, { useState, useCallback, useMemo, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Plus, 
  Trash2, 
  Edit, 
  Users, 
  DollarSign, 
  Clock, 
  AlertCircle, 
  CheckCircle2,
  Briefcase,
  Settings,
  Calculator,
  Save,
  X
} from 'lucide-react';
import { JobPositionsManager } from '../positions/JobPositionsManager';
import { useJobPositions } from '@/hooks/use-job-positions';
import { CoverageType } from '@/lib/types/service-desk-pricing';
import { calculateServiceDeskDimensioning } from '@/lib/services/service-desk-dimensioning';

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

export interface TeamMemberNew {
  id: string;
  jobPositionId: string;
  quantity: number; // Number of people in this position
  workingHours: 8 | 6; // 8 or 6 hours
  isActive: boolean;
  notes?: string;
  role?: string;
  salary?: number;
  workload?: number;
  shiftStart?: string;
  shiftEnd?: string;
  workDays?: 'seg-sex' | 'seg-sab' | 'todos' | '12x36';
  // Legacy fields for backward compatibility
  name?: string;
  startDate?: Date;
  endDate?: Date;
}

export interface TeamTabModuleNewProps {
  data: TeamMemberNew[]; // Team data from the system
  onUpdate: (team: TeamMemberNew[]) => void;
  fullData?: any; // Full ServiceDeskData for dimensioning
  onUpdateSchedule?: (schedules: any[]) => void; // Callback to update schedules
  isLoading?: boolean;
  validation?: {
    isValid: boolean;
    errors: string[];
    warnings: string[];
    completionPercentage: number;
  };
}

const normalizeText = (value?: string) => (value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

const isOperationalPosition = (position?: JobPosition) => {
  const level = normalizeText(position?.level);
  return ['n1', 'n2', 'n3'].includes(level);
};

const isLeaderPosition = (position?: JobPosition) => {
  const level = normalizeText(position?.level);
  const name = normalizeText(position?.name);
  return position?.id === 'pos-4' || level.includes('lider') || name.includes('lider') || name.includes('supervisor');
};

const isCoordinatorPosition = (position?: JobPosition) => {
  const level = normalizeText(position?.level);
  const name = normalizeText(position?.name);
  if (isLeaderPosition(position)) return false;
  return position?.id === 'pos-5' || name.includes('coordenador') || name.includes('gerente') || level.includes('gestao');
};

type WorkDays = NonNullable<TeamMemberNew['workDays']>;

interface MemberForm {
  jobPositionId: string;
  quantity: number;
  workingHours: 8 | 6;
  notes: string;
  name: string;
  shiftStart: string;
  shiftEnd: string;
  workDays: WorkDays;
}

const WORK_DAYS_OPTIONS: Array<{ value: WorkDays; label: string; days: number[] }> = [
  { value: 'seg-sex', label: 'Segunda a sexta', days: [1, 2, 3, 4, 5] },
  { value: 'seg-sab', label: 'Segunda a sábado', days: [1, 2, 3, 4, 5, 6] },
  { value: 'todos', label: 'Todos os dias', days: [0, 1, 2, 3, 4, 5, 6] },
  { value: '12x36', label: 'Escala 12x36 (todos os dias, em revezamento)', days: [0, 1, 2, 3, 4, 5, 6] }
];

/** Cargos de atalho no formulário (ids semeados em use-job-positions). */
const QUICK_LEVELS: Array<{ label: string; positionId: string; match: (p: JobPosition) => boolean }> = [
  { label: 'N1', positionId: 'pos-1', match: (p) => p.level === 'N1' },
  { label: 'N2', positionId: 'pos-2', match: (p) => p.level === 'N2' },
  { label: 'N3', positionId: 'pos-3', match: (p) => p.level === 'N3' },
  { label: 'Líder', positionId: 'pos-4', match: (p) => /lider|líder|supervisor/i.test(`${p.name} ${p.level || ''}`) },
  { label: 'Coordenador', positionId: 'pos-5', match: (p) => /coordenador|gerente|gest/i.test(`${p.name} ${p.level || ''}`) }
];

const coverageLabel = (coverage?: string) => {
  switch (coverage) {
    case CoverageType.FULL_TIME:
    case 'FULL_TIME':
      return '24x7';
    case CoverageType.EXTENDED_HOURS:
    case 'EXTENDED_HOURS':
      return '12x5';
    case CoverageType.BUSINESS_HOURS:
    case 'BUSINESS_HOURS':
      return '8x5';
    default:
      return coverage || '—';
  }
};

/** Horário padrão do formulário conforme a cobertura escolhida em Dados. */
function emptyMemberForm(fullData?: any): MemberForm {
  const label = coverageLabel(fullData?.project?.dimensioning?.coverageType);
  const byCoverage: Record<string, Pick<MemberForm, 'shiftStart' | 'shiftEnd' | 'workDays'>> = {
    '24x7': { shiftStart: '07:00', shiftEnd: '19:00', workDays: '12x36' },
    '12x5': { shiftStart: '07:00', shiftEnd: '19:00', workDays: 'seg-sex' },
    '8x5': { shiftStart: '08:00', shiftEnd: '18:00', workDays: 'seg-sex' }
  };
  return {
    jobPositionId: '',
    quantity: 1,
    workingHours: 8,
    notes: '',
    name: '',
    ...(byCoverage[label] || byCoverage['8x5'])
  };
}

const toMinutes = (time: string) => {
  const [h, m] = (time || '00:00').split(':').map((part) => Number(part) || 0);
  return h * 60 + m;
};

/** Fração do turno entre 22h e 5h (adicional noturno de 20%, art. 73 da CLT). */
function nightFraction(start: string, end: string) {
  const s = toMinutes(start);
  let e = toMinutes(end);
  if (e <= s) e += 24 * 60;
  let night = 0;
  for (let t = s; t < e; t += 15) {
    const minuteOfDay = t % (24 * 60);
    if (minuteOfDay >= 22 * 60 || minuteOfDay < 5 * 60) night += 15;
  }
  return e > s ? night / (e - s) : 0;
}

/**
 * Monta a escala a partir do horário de cada funcionário/grupo da equipe:
 * um turno por combinação de horário e dias.
 */
function buildSchedulesFromMembers(team: TeamMemberNew[], positions: JobPosition[]) {
  const groups = new Map<string, { start: string; end: string; workDays: WorkDays; members: string[] }>();
  team.forEach((member) => {
    if (!member.shiftStart || !member.shiftEnd) return;
    const workDays = member.workDays || 'seg-sex';
    const key = `${member.shiftStart}-${member.shiftEnd}-${workDays}`;
    const group = groups.get(key) || { start: member.shiftStart, end: member.shiftEnd, workDays, members: [] };
    // 12x36: metade do grupo trabalha em cada dia (revezamento).
    const onDuty = workDays === '12x36' ? Math.ceil((member.quantity || 1) / 2) : (member.quantity || 1);
    for (let i = 0; i < onDuty; i++) group.members.push(`${member.id}-${i}`);
    groups.set(key, group);
  });
  if (groups.size === 0) return [];

  const now = Date.now();
  const shifts = [...groups.values()].map((group, index) => {
    const night = nightFraction(group.start, group.end);
    const daysLabel = WORK_DAYS_OPTIONS.find((option) => option.value === group.workDays)?.label || '';
    return {
      id: `shift-${now}-${index + 1}`,
      name: `${group.start}–${group.end} · ${daysLabel}`,
      startTime: group.start,
      endTime: group.end,
      daysOfWeek: WORK_DAYS_OPTIONS.find((option) => option.value === group.workDays)?.days || [1, 2, 3, 4, 5],
      teamMembers: group.members,
      isSpecialShift: night > 0,
      multiplier: Number((1 + 0.2 * night).toFixed(4))
    };
  });
  const totalStaff = shifts.reduce((sum, shift) => sum + shift.teamMembers.length, 0);
  return [{
    id: `schedule-${now}`,
    name: 'Escala pelos horários da equipe',
    shifts,
    coverage: {
      minimumStaff: Math.max(1, Math.floor(totalStaff * 0.6)),
      preferredStaff: totalStaff,
      skillRequirements: [],
      availabilityHours: shifts.map((shift) => ({
        startTime: shift.startTime,
        endTime: shift.endTime,
        daysOfWeek: shift.daysOfWeek,
        priority: 'high'
      }))
    },
    specialRates: []
  }];
}

export function TeamTabModuleNew({ 
  data: teamProp, 
  onUpdate, 
  fullData,
  onUpdateSchedule,
  isLoading = false,
  validation 
}: TeamTabModuleNewProps) {
  // Ensure team is always an array
  const team = teamProp || [];
  
  const [activeTab, setActiveTab] = useState('team');
  const [selectedPosition, setSelectedPosition] = useState<JobPosition | null>(null);
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMemberNew | null>(null);
  
  const [memberForm, setMemberForm] = useState<MemberForm>(() => emptyMemberForm(fullData));
  const formRef = useRef<HTMLDivElement | null>(null);

  const {
    jobPositions,
    isLoading: isLoadingPositions,
    error: positionsError
  } = useJobPositions();

  const handleAddMember = () => {
    setIsAddingMember(true);
    setEditingMember(null);
    setMemberForm(emptyMemberForm(fullData));
    requestAnimationFrame(() => formRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
  };

  const enrichTeamMembers = useCallback((members: TeamMemberNew[]): TeamMemberNew[] => {
    return members.map(member => {
      const position = jobPositions.find(p => p.id === member.jobPositionId);
      const calculatedSalary = member.salary && member.salary > 0
        ? member.salary
        : (member.workingHours === 8
          ? (position?.salary8h || 0)
          : (position?.salary6h || position?.salary8h || 0));

      return {
        ...member,
        role: member.role || position?.name || member.jobPositionId,
        salary: calculatedSalary,
        workload: typeof member.workload === 'number'
          ? member.workload
          : (member.workingHours === 6 ? 30 : 40)
      };
    });
  }, [jobPositions]);

  const handleEditMember = (member: TeamMemberNew) => {
    setEditingMember(member);
    setIsAddingMember(false);
    const defaults = emptyMemberForm(fullData);
    setMemberForm({
      jobPositionId: member.jobPositionId,
      quantity: member.quantity,
      workingHours: member.workingHours,
      notes: member.notes || '',
      name: member.name || '',
      shiftStart: member.shiftStart || defaults.shiftStart,
      shiftEnd: member.shiftEnd || defaults.shiftEnd,
      workDays: member.workDays || defaults.workDays
    });
    requestAnimationFrame(() => formRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
  };

  const handleSaveMember = () => {
    if (!memberForm.jobPositionId || memberForm.quantity < 1) {
      return;
    }

    const position = jobPositions.find(p => p.id === memberForm.jobPositionId);
    const memberData: TeamMemberNew = {
      ...(editingMember || {}),
      id: editingMember?.id || `member-${Date.now()}`,
      jobPositionId: memberForm.jobPositionId,
      quantity: memberForm.quantity,
      workingHours: memberForm.workingHours,
      isActive: true,
      notes: memberForm.notes || undefined,
      name: memberForm.name.trim() || undefined,
      shiftStart: memberForm.shiftStart,
      shiftEnd: memberForm.shiftEnd,
      workDays: memberForm.workDays,
      // Cargo trocado na edição: o salário volta a vir do cargo.
      ...(editingMember && editingMember.jobPositionId !== memberForm.jobPositionId ? { salary: undefined, role: position?.name } : {})
    };

    const updatedTeam = editingMember
      ? team.map(member => (member.id === editingMember.id ? memberData : member))
      : [...team, memberData];
    const enriched = enrichTeamMembers(updatedTeam);
    onUpdate(enriched);
    // A escala passa a seguir os horários cadastrados da equipe.
    onUpdateSchedule?.(buildSchedulesFromMembers(enriched, jobPositions));

    // Reset form
    setIsAddingMember(false);
    setEditingMember(null);
    setMemberForm(emptyMemberForm(fullData));
  };

  const handleDeleteMember = (memberId: string) => {
    if (confirm('Tem certeza que deseja remover este membro da equipe?')) {
      const updatedTeam = team.filter(member => member.id !== memberId);
      onUpdate(enrichTeamMembers(updatedTeam));
    }
  };

  const handleCancel = () => {
    setIsAddingMember(false);
    setEditingMember(null);
    setMemberForm(emptyMemberForm(fullData));
  };

  // Função para gerar escala básica automaticamente
  const generateBasicSchedule = useCallback((teamMembers: TeamMemberNew[], fullData: any) => {
    if (!fullData?.project?.dimensioning) return;

    const coverageType = fullData.project.dimensioning.coverageType;
    const schedules = [];

    // Criar escala baseada no tipo de cobertura
    if (coverageType === 'BUSINESS_HOURS' || coverageType === '8x5') {
      // Escala 8x5 (Segunda a Sexta, 8h às 18h)
      const operationalTeamMembers = teamMembers.filter(member => {
        const position = jobPositions.find(p => p.id === member.jobPositionId);
        return isOperationalPosition(position);
      });
      const totalMembers = operationalTeamMembers.reduce((sum, member) => sum + member.quantity, 0);
      schedules.push({
        id: `schedule-${Date.now()}`,
        name: 'Horário Comercial',
        shifts: [
          {
            id: `shift-${Date.now()}-1`,
            name: 'Turno Comercial',
            startTime: '08:00',
            endTime: '18:00',
            daysOfWeek: [1, 2, 3, 4, 5], // Segunda a Sexta
            teamMembers: operationalTeamMembers.flatMap(member => {
              const entries = [];
              for (let i = 0; i < member.quantity; i++) {
                entries.push(`${member.id}-${i}`);
              }
              return entries;
            }),
            isSpecialShift: false,
            multiplier: 1.0
          }
        ],
        coverage: {
          minimumStaff: Math.max(1, Math.floor(totalMembers * 0.6)),
          preferredStaff: totalMembers,
          skillRequirements: [],
          availabilityHours: [
            {
              startTime: '08:00',
              endTime: '18:00',
              daysOfWeek: [1, 2, 3, 4, 5],
              priority: 'high'
            }
          ]
        },
        specialRates: []
      });
    } else if (coverageType === 'EXTENDED_HOURS' || coverageType === '12x5') {
      // Escala 12x5 (Segunda a Sexta, 6h às 18h)
      const operationalTeamMembers = teamMembers.filter(member => {
        const position = jobPositions.find(p => p.id === member.jobPositionId);
        return isOperationalPosition(position);
      });
      const totalMembers = operationalTeamMembers.reduce((sum, member) => sum + member.quantity, 0);
      schedules.push({
        id: `schedule-${Date.now()}`,
        name: 'Horário Estendido',
        shifts: [
          {
            id: `shift-${Date.now()}-1`,
            name: 'Turno Manhã',
            startTime: '06:00',
            endTime: '14:00',
            daysOfWeek: [1, 2, 3, 4, 5],
            teamMembers: operationalTeamMembers.filter(member => {
              const pos = jobPositions.find(p => p.id === member.jobPositionId);
              return pos?.level === 'N1';
            }).flatMap(member => {
              const entries = [];
              const halfQuantity = Math.ceil(member.quantity / 2);
              for (let i = 0; i < halfQuantity; i++) {
                entries.push(`${member.id}-${i}`);
              }
              return entries;
            }),
            isSpecialShift: false,
            multiplier: 1.0
          },
          {
            id: `shift-${Date.now()}-2`,
            name: 'Turno Tarde',
            startTime: '10:00',
            endTime: '18:00',
            daysOfWeek: [1, 2, 3, 4, 5],
            teamMembers: operationalTeamMembers.flatMap(member => {
              const pos = jobPositions.find(p => p.id === member.jobPositionId);
              if (pos?.level === 'N1') {
                const entries = [];
                const halfQuantity = Math.floor(member.quantity / 2);
                for (let i = Math.ceil(member.quantity / 2); i < member.quantity; i++) {
                  entries.push(`${member.id}-${i}`);
                }
                return entries;
              } else if (pos?.level === 'N2') {
                // N2 trabalha no turno da tarde
                const entries = [];
                for (let i = 0; i < member.quantity; i++) {
                  entries.push(`${member.id}-${i}`);
                }
                return entries;
              }
              return [];
            }),
            isSpecialShift: false,
            multiplier: 1.0
          }
        ],
        coverage: {
          minimumStaff: Math.max(1, Math.floor(totalMembers * 0.5)),
          preferredStaff: Math.ceil(totalMembers * 0.8),
          skillRequirements: [],
          availabilityHours: [
            {
              startTime: '06:00',
              endTime: '18:00',
              daysOfWeek: [1, 2, 3, 4, 5],
              priority: 'high'
            }
          ]
        },
        specialRates: []
      });
    } else if (coverageType === 'FULL_TIME' || coverageType === '24x7') {
      // Escala 24x7 com 3 turnos
      const operationalTeamMembers = teamMembers.filter(member => {
        const position = jobPositions.find(p => p.id === member.jobPositionId);
        return isOperationalPosition(position);
      });
      const totalMembers = operationalTeamMembers.reduce((sum, member) => sum + member.quantity, 0);
      schedules.push({
        id: `schedule-${Date.now()}`,
        name: 'Atendimento 24x7',
        shifts: [
          {
            id: `shift-${Date.now()}-1`,
            name: 'Turno Manhã (6h-14h)',
            startTime: '06:00',
            endTime: '14:00',
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6], // Todos os dias
            teamMembers: operationalTeamMembers.flatMap(member => {
              const entries = [];
              const thirdQuantity = Math.ceil(member.quantity / 3);
              for (let i = 0; i < thirdQuantity; i++) {
                entries.push(`${member.id}-${i}`);
              }
              return entries;
            }),
            isSpecialShift: false,
            multiplier: 1.0
          },
          {
            id: `shift-${Date.now()}-2`,
            name: 'Turno Tarde (14h-22h)',
            startTime: '14:00',
            endTime: '22:00',
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
            teamMembers: operationalTeamMembers.flatMap(member => {
              const entries = [];
              const thirdQuantity = Math.ceil(member.quantity / 3);
              const startIndex = Math.ceil(member.quantity / 3);
              for (let i = startIndex; i < startIndex + thirdQuantity && i < member.quantity; i++) {
                entries.push(`${member.id}-${i}`);
              }
              return entries;
            }),
            isSpecialShift: false,
            multiplier: 1.2
          },
          {
            id: `shift-${Date.now()}-3`,
            name: 'Turno Noite (22h-6h)',
            startTime: '22:00',
            endTime: '06:00',
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
            teamMembers: operationalTeamMembers.flatMap(member => {
              const entries = [];
              const thirdQuantity = Math.ceil(member.quantity / 3);
              const startIndex = Math.ceil(member.quantity / 3) * 2;
              for (let i = startIndex; i < member.quantity; i++) {
                entries.push(`${member.id}-${i}`);
              }
              return entries;
            }),
            isSpecialShift: true,
            multiplier: 1.5
          }
        ],
        coverage: {
          minimumStaff: Math.max(1, Math.floor(totalMembers * 0.3)),
          preferredStaff: Math.ceil(totalMembers * 0.6),
          skillRequirements: [],
          availabilityHours: [
            {
              startTime: '00:00',
              endTime: '23:59',
              daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
              priority: 'critical'
            }
          ]
        },
        specialRates: [
          {
            name: 'Adicional Noturno',
            condition: 'night',
            multiplier: 1.5,
            applicableShifts: [`shift-${Date.now()}-3`]
          }
        ]
      });
    }

    // Atualizar os dados do sistema com a nova escala
    if (schedules.length > 0) {
      console.log('Escala gerada:', schedules);
      
      // Usar callback se disponível, senão usar localStorage como fallback
      if (onUpdateSchedule) {
        onUpdateSchedule(schedules);
      } else {
        // Fallback: salvar no localStorage para que o ScaleTab possa pegar
        localStorage.setItem('generatedSchedule', JSON.stringify(schedules));
      }
    }
  }, [jobPositions, onUpdateSchedule]);

  // Função para dimensionar equipe automaticamente baseado nos dados
  const handleDimensionTeam = useCallback(() => {
    if (!fullData?.project?.dimensioning || !fullData?.project?.generalInfo) {
      alert('Dados de dimensionamento não encontrados. Preencha a aba DADOS primeiro.');
      return;
    }

    const erlangResult = calculateServiceDeskDimensioning({
      userQuantity: fullData.project.generalInfo?.userQuantity || 100,
      incidentsPerUser: fullData.project.dimensioning?.incidentsPerUser || 1.5,
      tmaMinutes: fullData.project.dimensioning?.tmaMinutes || 10,
      occupancyRate: fullData.project.dimensioning?.occupancyRate || 80,
      n1Distribution: fullData.project.dimensioning?.n1Distribution || 80,
      n1SixHourShift: fullData.project.dimensioning?.n1SixHourShift || false,
      coverageType: fullData.project.dimensioning?.coverageType || CoverageType.BUSINESS_HOURS,
      n1Capacity: fullData.project.dimensioning?.n1Capacity || 100,
      n1Capacity6h: fullData.project.dimensioning?.n1Capacity6h || Math.round((fullData.project.dimensioning?.n1Capacity || 100) * 0.75),
      n2Capacity: fullData.project.dimensioning?.n2Capacity || 75
    });

    // Encontrar IDs dos cargos N1 e N2
    const n1Position = jobPositions.find(p => p.level === 'N1');
    const n2Position = jobPositions.find(p => p.level === 'N2');

    if (!n1Position || !n2Position) {
      alert('Cargos N1 e N2 não encontrados. Verifique se os cargos estão cadastrados.');
      return;
    }

    // Criar nova equipe dimensionada
    const dimensionedTeam: TeamMemberNew[] = [];

    // Adicionar N1
    if (erlangResult.n1Agents > 0) {
      dimensionedTeam.push({
        id: `n1-${Date.now()}`,
        jobPositionId: n1Position.id,
        quantity: erlangResult.n1Agents,
        workingHours: fullData.project.dimensioning?.n1SixHourShift ? 6 : 8,
        isActive: true,
        notes: erlangResult.folguistas > 0
          ? `Dimensionado automaticamente, incluindo ${erlangResult.folguistas} folguistas`
          : 'Dimensionado automaticamente'
      });
    }

    // Adicionar N2
    if (erlangResult.n2Agents > 0) {
      dimensionedTeam.push({
        id: `n2-${Date.now()}`,
        jobPositionId: n2Position.id,
        quantity: erlangResult.n2Agents,
        workingHours: 8, // N2 sempre 8h
        isActive: true,
        notes: 'Dimensionado automaticamente'
      });
    }

    // Verificar se líder/coordenador já existem na equipe
    const leaderPosition = jobPositions.find(isLeaderPosition) || jobPositions.find(position => position.id === 'pos-4');
    const coordinatorPosition = jobPositions.find(isCoordinatorPosition) || jobPositions.find(position => position.id === 'pos-5');

    const otherPositions = team.filter(member => {
      const position = jobPositions.find(p => p.id === member.jobPositionId);
      return position && !['N1', 'N2'].includes(position.level || '');
    });

    // Adicionar líder automaticamente para equipes grandes
    const totalAgents = erlangResult.n1Agents + erlangResult.n2Agents;
    const hasLeader = otherPositions.some(m => {
      const p = jobPositions.find(j => j.id === m.jobPositionId);
      return isLeaderPosition(p);
    });
    const hasCoordinator = otherPositions.some(m => {
      const p = jobPositions.find(j => j.id === m.jobPositionId);
      return isCoordinatorPosition(p);
    });

    if ((erlangResult.suggestedLeader || totalAgents >= 8) && leaderPosition && !hasLeader) {
      dimensionedTeam.push({
        id: `leader-${Date.now()}`,
        jobPositionId: leaderPosition.id,
        quantity: 1,
        workingHours: 8,
        isActive: true,
        notes: 'Líder técnico adicionado automaticamente para equipe de grande porte'
      });
    }
    if ((erlangResult.suggestedCoordinator || totalAgents >= 15) && coordinatorPosition && !hasCoordinator) {
      dimensionedTeam.push({
        id: `coord-${Date.now() + 1}`,
        jobPositionId: coordinatorPosition.id,
        quantity: 1,
        workingHours: 8,
        isActive: true,
        notes: 'Coordenador adicionado automaticamente para equipe de grande porte'
      });
    }

    const finalTeam = [...dimensionedTeam, ...otherPositions];
    onUpdate(enrichTeamMembers(finalTeam));

    // Gerar escala básica automaticamente
    generateBasicSchedule(finalTeam, fullData);

    alert(`Equipe dimensionada com sucesso!\\n\\nN1: ${erlangResult.n1Agents} pessoas\\nN2: ${erlangResult.n2Agents} pessoas\\nLíderes: ${erlangResult.suggestedLeader || 0}\\nCoordenadores: ${erlangResult.suggestedCoordinator || 0}\\nFolguistas: ${erlangResult.folguistas}\\n\\nEscala básica gerada automaticamente somente com cargos operacionais.\\n\\nBaseado em ${Math.round(erlangResult.totalCallsPerMonth)} chamados/mês`);
  }, [fullData, jobPositions, team, onUpdate, enrichTeamMembers]);

  // Calculate team costs
  const teamCosts = useMemo(() => {
    let totalCost = 0;
    let totalMembers = team.length;
    let costByPosition: Record<string, { count: number; cost: number }> = {};

    team.forEach(member => {
      const position = jobPositions.find(p => p.id === member.jobPositionId);
      if (position) {
        const salary = member.workingHours === 8 ? position.salary8h : (position.salary6h || position.salary8h);
        const memberTotalCost = salary * member.quantity;
        totalCost += memberTotalCost;

        if (!costByPosition[position.name]) {
          costByPosition[position.name] = { count: 0, cost: 0 };
        }
        costByPosition[position.name].count += member.quantity;
        costByPosition[position.name].cost += memberTotalCost;
      }
    });

    const actualTotalMembers = team.reduce((sum, member) => sum + member.quantity, 0);
    
    return {
      totalCost,
      totalMembers: actualTotalMembers,
      averageCost: actualTotalMembers > 0 ? totalCost / actualTotalMembers : 0,
      costByPosition
    };
  }, [team, jobPositions]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  const getPositionById = (id: string) => {
    return jobPositions.find(p => p.id === id);
  };

  const getLevelColor = (level?: string) => {
    switch (level) {
      case 'N1':
        return 'bg-blue-100 text-blue-800';
      case 'N2':
        return 'bg-green-100 text-green-800';
      case 'N3':
        return 'bg-purple-100 text-purple-800';
      case 'Liderança':
        return 'bg-orange-100 text-orange-800';
      case 'Gestão':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <div>
                <CardTitle className="flex items-center space-x-2">
                  <span>Gestão de Equipe</span>
                  {validation && (
                    <Badge variant={validation.isValid ? 'default' : 'secondary'}>
                      {validation.completionPercentage}% completo
                    </Badge>
                  )}
                </CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  Configure a equipe do projeto com base nos cargos e salários cadastrados
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Badge variant="outline" className="flex items-center space-x-1">
                <Users className="h-3 w-3" />
                <span>
                  {team.reduce((sum, member) => sum + (member.quantity || 0), 0)} pessoas
                </span>
              </Badge>
              <Badge variant="outline" className="flex items-center space-x-1">
                <DollarSign className="h-3 w-3" />
                <span>{formatCurrency(teamCosts.totalCost)}</span>
              </Badge>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Validation Status */}
      {validation && !validation.isValid && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-1">
              <p className="font-medium">Problemas encontrados:</p>
              <ul className="list-disc list-inside space-y-1">
                {validation.errors.map((error: any, index: number) => (
                  <li key={index} className="text-sm">{error.message || error}</li>
                ))}
              </ul>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="team" className="flex items-center space-x-2">
            <Users className="h-4 w-4" />
            <span>Equipe</span>
            {team.length > 0 && (
              <Badge variant="secondary" className="ml-1">
                {team.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="positions" className="flex items-center space-x-2">
            <Briefcase className="h-4 w-4" />
            <span>Cargos</span>
          </TabsTrigger>
          <TabsTrigger value="costs" className="flex items-center space-x-2">
            <Calculator className="h-4 w-4" />
            <span>Custos</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="team" className="space-y-6">
          {/* Add/Edit Member Form */}
          {(isAddingMember || editingMember) && (
            <Card ref={formRef} className="scroll-mt-4">
              <CardHeader>
                <CardTitle>
                  {editingMember ? 'Editar funcionário' : 'Adicionar funcionário'}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Cadastre uma pessoa ou um grupo com o mesmo cargo e horário. A escala é montada com esses horários.
                </p>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label>Cargo *</Label>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cargo">
                    {QUICK_LEVELS.map((level) => {
                      const position = jobPositions.find((p) => p.id === level.positionId) || jobPositions.find(level.match);
                      if (!position) return null;
                      const selected = memberForm.jobPositionId === position.id;
                      return (
                        <button
                          key={level.label}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setMemberForm(prev => ({ ...prev, jobPositionId: position.id }))}
                          className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                            selected
                              ? 'border-[var(--crm-accent)] bg-[var(--crm-accent-soft)] text-[var(--crm-ink)]'
                              : 'border-[var(--crm-border)] text-[var(--crm-muted)] hover:text-[var(--crm-ink)]'
                          }`}
                        >
                          {level.label}
                          <span className="ml-1.5 text-xs font-normal opacity-80">{formatCurrency(position.salary8h)}</span>
                        </button>
                      );
                    })}
                  </div>
                  <Select
                    value={memberForm.jobPositionId}
                    onValueChange={(value) => setMemberForm(prev => ({ ...prev, jobPositionId: value }))}
                  >
                    <SelectTrigger id="job-position" aria-label="Outros cargos">
                      <SelectValue placeholder="Ou escolha outro cargo cadastrado" />
                    </SelectTrigger>
                    <SelectContent>
                      {jobPositions.map((position) => (
                        <SelectItem key={position.id} value={position.id}>
                          {position.name}{position.level ? ` (${position.level})` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="member-name">Nome ou identificação</Label>
                    <Input
                      id="member-name"
                      value={memberForm.name}
                      onChange={(e) => setMemberForm(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Ex.: Ana Souza ou Equipe noturna"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="quantity">Quantidade *</Label>
                    <Input
                      id="quantity"
                      type="number"
                      min="1"
                      value={memberForm.quantity}
                      onChange={(e) => setMemberForm(prev => ({ ...prev, quantity: Math.max(1, parseInt(e.target.value) || 1) }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="working-hours">Jornada diária</Label>
                    <Select
                      value={memberForm.workingHours.toString()}
                      onValueChange={(value) => setMemberForm(prev => ({
                        ...prev,
                        workingHours: parseInt(value) as 8 | 6
                      }))}
                    >
                      <SelectTrigger id="working-hours">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="8">8 horas (44h/semana)</SelectItem>
                        <SelectItem value="6">6 horas (36h/semana)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Horário de atendimento</legend>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="shift-start">Início</Label>
                      <Input
                        id="shift-start"
                        type="time"
                        value={memberForm.shiftStart}
                        onChange={(e) => setMemberForm(prev => ({ ...prev, shiftStart: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="shift-end">Fim</Label>
                      <Input
                        id="shift-end"
                        type="time"
                        value={memberForm.shiftEnd}
                        onChange={(e) => setMemberForm(prev => ({ ...prev, shiftEnd: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="work-days">Dias</Label>
                      <Select
                        value={memberForm.workDays}
                        onValueChange={(value) => setMemberForm(prev => ({ ...prev, workDays: value as WorkDays }))}
                      >
                        <SelectTrigger id="work-days">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {WORK_DAYS_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {nightFraction(memberForm.shiftStart, memberForm.shiftEnd) > 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Turno com horas entre 22h e 5h: o custo inclui adicional noturno de 20% sobre essas horas.
                    </p>
                  ) : null}
                </fieldset>

                <div className="space-y-2">
                  <Label htmlFor="notes">Observações</Label>
                  <Input
                    id="notes"
                    value={memberForm.notes}
                    onChange={(e) => setMemberForm(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Observações adicionais"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <Button onClick={handleSaveMember} disabled={!memberForm.jobPositionId} className="flex items-center gap-2">
                    <Save className="h-4 w-4" />
                    <span>{editingMember ? 'Salvar alterações' : 'Adicionar à equipe'}</span>
                  </Button>
                  <Button variant="outline" onClick={handleCancel} className="flex items-center gap-2">
                    <X className="h-4 w-4" />
                    <span>Cancelar</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Dimensioning Info */}
          {fullData?.project?.dimensioning && fullData?.project?.generalInfo && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Calculator className="h-5 w-5" />
                  <span>Informações de Dimensionamento</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="font-medium">Usuários</p>
                    <p className="text-muted-foreground">{fullData.project.generalInfo.userQuantity || 0}</p>
                  </div>
                  <div>
                    <p className="font-medium">Chamados/mês</p>
                    <p className="text-muted-foreground">
                      {Math.round((fullData.project.generalInfo.userQuantity || 0) * (fullData.project.dimensioning.incidentsPerUser || 1.5))}
                    </p>
                  </div>
                  <div>
                    <p className="font-medium">Distribuição N1</p>
                    <p className="text-muted-foreground">{fullData.project.dimensioning.n1Distribution || 80}%</p>
                  </div>
                  <div>
                    <p className="font-medium">Cobertura</p>
                    <p className="text-muted-foreground">
                      {coverageLabel(fullData.project.dimensioning.coverageType)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Team Members List */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Membros da Equipe</CardTitle>
                <div className="flex items-center space-x-2">
                  <Button 
                    onClick={handleDimensionTeam}
                    variant="outline"
                    className="flex items-center space-x-2"
                    disabled={!fullData?.project?.dimensioning || !fullData?.project?.generalInfo}
                  >
                    <Calculator className="h-4 w-4" />
                    <span>Dimensionar Equipe</span>
                  </Button>
                  <Button onClick={handleAddMember} className="flex items-center space-x-2">
                    <Plus className="h-4 w-4" />
                    <span>Adicionar funcionário</span>
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {team.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Nenhum funcionário na equipe</h3>
                  <p className="text-muted-foreground mb-4">
                    Use "Dimensionar Equipe" para calcular automaticamente ou cadastre os funcionários (N1, N2, N3, Líder, Coordenador) com o horário de cada um
                  </p>
                  <div className="flex items-center justify-center space-x-2">
                    <Button 
                      onClick={handleDimensionTeam}
                      disabled={!fullData?.project?.dimensioning || !fullData?.project?.generalInfo}
                    >
                      <Calculator className="h-4 w-4 mr-2" />
                      Dimensionar Equipe
                    </Button>
                    <Button variant="outline" onClick={handleAddMember}>
                      Adicionar funcionário
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {team.map((member) => {
                    const position = getPositionById(member.jobPositionId);
                    const salary = position ? (
                      member.workingHours === 8 ? position.salary8h : (position.salary6h || position.salary8h)
                    ) : 0;

                    return (
                      <div key={member.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <h3 className="font-semibold">
                              {member.name ? `${member.name} · ` : ''}{position?.name || 'Cargo não encontrado'}
                            </h3>
                            <Badge variant="outline">
                              {member.quantity} {member.quantity === 1 ? 'pessoa' : 'pessoas'}
                            </Badge>
                            {position?.level && (
                              <Badge className={getLevelColor(position.level)}>
                                {position.level}
                              </Badge>
                            )}
                            <Badge variant="outline">
                              {member.workingHours}h
                            </Badge>
                          </div>
                          <div className="flex items-center space-x-4 text-sm text-muted-foreground mb-2">
                            <span className="flex items-center space-x-1">
                              <DollarSign className="h-4 w-4" />
                              <span>{formatCurrency(salary)} por pessoa</span>
                            </span>
                            <span className="flex items-center space-x-1">
                              <DollarSign className="h-4 w-4" />
                              <span className="font-semibold text-primary">{formatCurrency(salary * member.quantity)} total</span>
                            </span>
                          </div>
                          {member.shiftStart && member.shiftEnd ? (
                            <p className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Clock className="h-4 w-4" />
                              {member.shiftStart}–{member.shiftEnd} · {WORK_DAYS_OPTIONS.find((option) => option.value === member.workDays)?.label || 'Segunda a sexta'}
                            </p>
                          ) : (
                            <p className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Clock className="h-4 w-4" />
                              Horário pela escala da cobertura ({coverageLabel(fullData?.project?.dimensioning?.coverageType)})
                            </p>
                          )}
                          {member.notes && (
                            <p className="text-sm text-muted-foreground mt-1">
                              Obs: {member.notes}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditMember(member)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteMember(member.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="positions" className="space-y-6">
          {isLoadingPositions ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                  <p>Carregando cargos...</p>
                </div>
              </CardContent>
            </Card>
          ) : positionsError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{positionsError}</AlertDescription>
            </Alert>
          ) : (
            <JobPositionsManager />
          )}
        </TabsContent>

        <TabsContent value="costs" className="space-y-6">
          {/* Cost Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Resumo de Custos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-primary">{teamCosts.totalMembers}</div>
                  <div className="text-sm text-muted-foreground">Total de Membros</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {formatCurrency(teamCosts.totalCost)}
                  </div>
                  <div className="text-sm text-muted-foreground">Custo Total</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {formatCurrency(teamCosts.averageCost)}
                  </div>
                  <div className="text-sm text-muted-foreground">Custo Médio</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">
                    {formatCurrency(teamCosts.totalCost * 12)}
                  </div>
                  <div className="text-sm text-muted-foreground">Custo Anual</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Cost Breakdown by Position */}
          {Object.keys(teamCosts.costByPosition).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Custos por Cargo</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {Object.entries(teamCosts.costByPosition).map(([positionName, data]) => (
                    <div key={positionName} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div>
                        <h4 className="font-medium">{positionName}</h4>
                        <p className="text-sm text-muted-foreground">
                          {data.count} {data.count === 1 ? 'membro' : 'membros'}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{formatCurrency(data.cost)}</div>
                        <div className="text-sm text-muted-foreground">
                          {formatCurrency(data.cost / data.count)} por membro
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
