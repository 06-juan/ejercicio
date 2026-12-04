export type Readiness = 'optimal' | 'tired' | 'exhausted';
export type WorkoutDayType = 'A_STRENGTH' | 'B_HABIT_CORE';
export type WorkoutQuality = 'none' | 'completed' | 'outstanding';

export interface ExerciseState {
  id: string;
  name: string;
  dayType: WorkoutDayType;
  weighted: boolean;
  baseWeightKg: number;
  minReps: number;
  maxReps: number;
  targetRepsToday: number; // Smart Default pre-llenado
  weeklySets: number;
  unlocked: boolean;
}

export interface DayLog {
  date: string;
  workoutQuality: WorkoutQuality;
  proteinGrams: number;
  lastProteinTimestamp?: number; // Para alerta de 4 horas sin comer
  workoutHour?: number;
  workoutMinute?: number;
  repsLog?: Record<string, number[]>; // Autoguardado por ejercicio
}

export interface ProteinItem {
  id: string;
  label: string;
  grams: number;
}

export const PROTEIN_GOAL = 110;

export const QUICK_PROTEIN_ITEMS: ProteinItem[] = [
  { id: 'huevo1', label: '1 Huevo', grams: 6 },
  { id: 'queso', label: 'Tajada Queso', grams: 4.5 },
  { id: 'carne100', label: 'Carne/Pollo 100g', grams: 22 },
  { id: 'carne150', label: 'Carne/Pollo 150g', grams: 35 },
  { id: 'atun', label: 'Lata Atún', grams: 22 },
  { id: 'cafe_leche', label: 'V60 + Leche', grams: 6 },
];

export const INITIAL_EXERCISES: ExerciseState[] = [
  {
    id: 'dominadas',
    name: 'Dominadas Lastradas',
    dayType: 'A_STRENGTH',
    weighted: true,
    baseWeightKg: 5,
    minReps: 6,
    maxReps: 12,
    targetRepsToday: 8,
    weeklySets: 0,
    unlocked: true,
  },
  {
    id: 'fondos',
    name: 'Fondos en Paralelas',
    dayType: 'A_STRENGTH',
    weighted: true,
    baseWeightKg: 5,
    minReps: 6,
    maxReps: 12,
    targetRepsToday: 8,
    weeklySets: 0,
    unlocked: true,
  },
  {
    id: 'flexiones',
    name: 'Flexiones Controladas',
    dayType: 'B_HABIT_CORE',
    weighted: false,
    baseWeightKg: 0,
    minReps: 10,
    maxReps: 15,
    targetRepsToday: 12,
    weeklySets: 0,
    unlocked: true,
  },
  {
    id: 'silla_romana',
    name: 'Silla Romana (Abdomen)',
    dayType: 'B_HABIT_CORE',
    weighted: false,
    baseWeightKg: 0,
    minReps: 8,
    maxReps: 12,
    targetRepsToday: 10,
    weeklySets: 0,
    unlocked: true,
  },
];

/**
 * Propone automáticamente ejercicios avanzados de tu historial cuando dominas los básicos
 */
export function getSmartSuggestion(exercises: ExerciseState[]): ExerciseState | null {
  const pullups = exercises.find((e) => e.id === 'dominadas');
  const hasChinups = exercises.some((e) => e.id === 'chinups');
  const hasMuscleUps = exercises.some((e) => e.id === 'muscleups');

  if (pullups && pullups.baseWeightKg >= 6 && !hasChinups) {
    return {
      id: 'chinups',
      name: 'Chin-ups (Agarre Supino)',
      dayType: 'A_STRENGTH',
      weighted: false,
      baseWeightKg: 0,
      minReps: 6,
      maxReps: 10,
      targetRepsToday: 8,
      weeklySets: 0,
      unlocked: true,
    };
  }

  if (pullups && pullups.baseWeightKg >= 8 && !hasMuscleUps) {
    return {
      id: 'muscleups',
      name: 'Muscle-ups Explosivos',
      dayType: 'A_STRENGTH',
      weighted: false,
      baseWeightKg: 0,
      minReps: 2,
      maxReps: 4,
      targetRepsToday: 2,
      weeklySets: 0,
      unlocked: true,
    };
  }

  return null;
}

/**
 * Calcula qué meta de proteína deberías llevar según la hora actual del día
 */
export function getExpectedProteinByHour(hour: number): {
  expected: number;
  label: string;
} {
  if (hour < 10) return { expected: 25, label: '09:30 AM (25g)' };
  if (hour < 14) return { expected: 50, label: '12:30 PM (50g)' };
  if (hour < 18) return { expected: 80, label: '04:30 PM (80g)' };
  return { expected: 110, label: '08:30 PM (110g)' };
}

export function getTodayRecommendation(ex: ExerciseState, readiness: Readiness) {
  if (!ex.weighted) {
    return {
      weightKg: 0,
      rir: readiness === 'optimal' ? 'RIR 1–2' : 'RIR 3 (técnica)',
      note: 'Bajada lenta de 2-3 s. Mantén el hábito sin agotar el sistema nervioso.',
    };
  }
  if (readiness === 'optimal') {
    return {
      weightKg: ex.baseWeightKg,
      rir: 'RIR 1–2',
      note: 'Condición óptima. Intenta igualar o superar las repeticiones pre-cargadas.',
    };
  }
  if (readiness === 'tired') {
    return {
      weightKg: Math.max(0, ex.baseWeightKg - 2),
      rir: 'RIR 2',
      note: 'Fatiga moderada: ajuste de -2 kg para proteger recuperación.',
    };
  }
  return {
    weightKg: Math.max(0, ex.baseWeightKg - 3),
    rir: 'RIR 3',
    note: 'Fatiga alta: cumple el movimiento en el parque sin llegar al fallo.',
  };
}

/**
 * Evalúa si el entrenamiento fue Sobresaliente (Azul) o Cumplido (Verde)
 * y calcula la doble progresión automática.
 */
export function evaluateWorkoutAndProgress(
  dayExercises: ExerciseState[],
  repsMap: Record<string, number[]>,
  readiness: Readiness
): {
  quality: WorkoutQuality;
  updatedExercises: ExerciseState[];
  summary: string;
} {
  let anyOutstanding = false;
  let totalValidSets = 0;
  const notes: string[] = [];

  const updated = dayExercises.map((ex) => {
    const sets = (repsMap[ex.id] || []).filter((r) => r > 0);
    if (sets.length === 0) return ex;

    totalValidSets += sets.length;
    const avgReps = sets.reduce((a, b) => a + b, 0) / sets.length;
    const allReachedMax = sets.every((r) => r >= ex.maxReps);
    const beatTarget = avgReps > ex.targetRepsToday;

    if (allReachedMax || beatTarget) {
      anyOutstanding = true;
    }

    if (ex.weighted && allReachedMax) {
      const nextW = ex.baseWeightKg + 2;
      notes.push(`${ex.name}: subes a ${nextW} kg la próxima sesión.`);
      return {
        ...ex,
        baseWeightKg: nextW,
        targetRepsToday: ex.minReps + 2,
        weeklySets: ex.weeklySets + sets.length,
      };
    }

    if (ex.weighted && avgReps < ex.minReps && readiness === 'optimal') {
      const nextW = Math.max(0, ex.baseWeightKg - 2);
      notes.push(`${ex.name}: ajuste a ${nextW} kg para recuperar rango óptimo.`);
      return {
        ...ex,
        baseWeightKg: nextW,
        targetRepsToday: ex.minReps + 2,
        weeklySets: ex.weeklySets + sets.length,
      };
    }

    const nextTarget = Math.min(ex.maxReps, Math.round(avgReps) + (beatTarget ? 1 : 0));
    notes.push(`${ex.name}: mantienes ${ex.baseWeightKg} kg (próxima meta: ${nextTarget} reps).`);

    return {
      ...ex,
      targetRepsToday: nextTarget,
      weeklySets: ex.weeklySets + sets.length,
    };
  });

  if (totalValidSets === 0) {
    return { quality: 'none', updatedExercises: dayExercises, summary: '' };
  }

  return {
    quality: anyOutstanding ? 'outstanding' : 'completed',
    updatedExercises: updated,
    summary: notes.join('\n'),
  };
}

export function getHabitualWorkoutTime(history: Record<string, DayLog>) {
  const logs = Object.values(history).filter(
    (l) => l.workoutQuality !== 'none' && typeof l.workoutHour === 'number'
  );
  if (logs.length === 0) return { hour: 16, minute: 30, hasHistory: false };

  const recent = logs.slice(-7);
  const avgMins = Math.round(
    recent.reduce((acc, l) => acc + l.workoutHour! * 60 + (l.workoutMinute || 0), 0) /
      recent.length
  );
  return { hour: Math.floor(avgMins / 60), minute: avgMins % 60, hasHistory: true };
}

export function getDateKey(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}