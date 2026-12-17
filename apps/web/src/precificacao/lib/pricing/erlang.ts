/**
 * Erlang C: modelo padrão de mercado (WFM de contact center / service desk)
 * para dimensionar atendentes em canais em tempo real (telefone, chat) a
 * partir de volume, tempo médio de atendimento (TMA/AHT) e meta de nível de
 * serviço (ex.: 80% atendidos em 20 s).
 */

/** Probabilidade de espera (Erlang C) para `agents` atendentes e tráfego `erlangs`. */
export function erlangCProbability(agents: number, erlangs: number): number {
  if (erlangs <= 0) return 0;
  if (agents <= erlangs) return 1;
  // Erlang B iterativo (numericamente estável) e conversão para Erlang C.
  let b = 1;
  for (let k = 1; k <= agents; k += 1) {
    b = (erlangs * b) / (k + erlangs * b);
  }
  return (agents * b) / (agents - erlangs * (1 - b));
}

/** Nível de serviço: fração de contatos atendidos em até `targetSeconds`. */
export function serviceLevel(agents: number, erlangs: number, ahtSeconds: number, targetSeconds: number): number {
  if (erlangs <= 0) return 1;
  if (agents <= erlangs) return 0;
  const pw = erlangCProbability(agents, erlangs);
  return 1 - pw * Math.exp(-((agents - erlangs) * targetSeconds) / Math.max(1, ahtSeconds));
}

/** Tempo médio de espera (ASA) em segundos. */
export function averageSpeedOfAnswer(agents: number, erlangs: number, ahtSeconds: number): number {
  if (erlangs <= 0) return 0;
  if (agents <= erlangs) return Infinity;
  return (erlangCProbability(agents, erlangs) * ahtSeconds) / (agents - erlangs);
}

export interface AgentsForTargetInput {
  contactsPerHour: number;
  ahtSeconds: number;
  /** 0–1, ex.: 0.8 */
  serviceLevelTarget: number;
  /** segundos, ex.: 20 */
  targetAnswerSeconds: number;
  /** 0–1, teto de ocupação (padrão 0.85). */
  maxOccupancy?: number;
}

export interface AgentsForTargetResult {
  agents: number;
  erlangs: number;
  serviceLevel: number;
  occupancy: number;
  asaSeconds: number;
}

/** Menor número de atendentes simultâneos que atinge a meta de NS e o teto de ocupação. */
export function agentsForTarget(input: AgentsForTargetInput): AgentsForTargetResult {
  const erlangs = Math.max(0, (input.contactsPerHour * input.ahtSeconds) / 3600);
  const maxOccupancy = Math.min(0.98, Math.max(0.5, input.maxOccupancy ?? 0.85));
  const target = Math.min(0.999, Math.max(0.01, input.serviceLevelTarget));

  if (erlangs === 0) {
    return { agents: 0, erlangs: 0, serviceLevel: 1, occupancy: 0, asaSeconds: 0 };
  }

  let agents = Math.max(1, Math.ceil(erlangs));
  for (let guard = 0; guard < 2000; guard += 1) {
    const sl = serviceLevel(agents, erlangs, input.ahtSeconds, input.targetAnswerSeconds);
    const occupancy = erlangs / agents;
    if (sl >= target && occupancy <= maxOccupancy) {
      return {
        agents,
        erlangs,
        serviceLevel: sl,
        occupancy,
        asaSeconds: averageSpeedOfAnswer(agents, erlangs, input.ahtSeconds),
      };
    }
    agents += 1;
  }
  return { agents, erlangs, serviceLevel: 0, occupancy: erlangs / agents, asaSeconds: Infinity };
}
