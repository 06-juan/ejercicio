import {
  DayLog,
  ExerciseState,
  Readiness,
  WorkoutQuality,
} from '../types/fitness';

export function getTodayRecommendation(ex: ExerciseState, readiness: Readiness) {
  if (!ex.weighted) {
    return {
      weightKg: 0,
      rir: readiness === 'optimal' ? 'RIR 1–2' : 'RIR 3 (técnica)',
      note: 'Bajada lenta de 2–3 s para maximizar tensión mecánica sin fatiga neural.',
    };
  }
  if (readiness === 'optimal') {
    return {
      weightKg: ex.baseWeightKg,
      rir: 'RIR 1–2',
      note: 'Energía óptima. Busca igualar o superar las repeticiones objetivo.',
    };
  }
  if (readiness === 'tired') {
    return {
      weightKg: Math.max(0, ex.baseWeightKg - 2),
      rir: 'RIR 2',
      note: 'Fatiga moderada: bajamos 2 kg para proteger tendones y calidad técnica.',
    };
  }
  return {
    weightKg: Math.max(0, ex.baseWeightKg - 3),
    rir: 'RIR 3',
    note: 'Fatiga alta: cumple las series en el parque sin llegar al fallo.',
  };
}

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
      notes.push(`${ex.name}: ajuste a ${nextW} kg para mantener el rango ${ex.minReps}-${ex.maxReps}.`);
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
    };
  }

  return null;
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