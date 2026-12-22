import { BODYWEIGHT_LADDERS } from '../constants/nutritionAndTraining';
import {
  DayLog,
  ExerciseState,
  Readiness,
  WorkoutDayType,
  WorkoutQuality,
} from '../types/fitness';

export function getTodayRecommendation(ex: ExerciseState, readiness: Readiness) {
  if (!ex.weighted) {
    return {
      weightKg: 0,
      rir: readiness === 'optimal' ? 'RIR 1–2' : 'RIR 3 (técnica)',
      note: 'Bajada lenta de 2–3 s. Para al notar pérdida clara de velocidad (RIR 2).',
    };
  }
  if (readiness === 'optimal') {
    return {
      weightKg: ex.baseWeightKg,
      rir: 'RIR 1–2',
      note: `Energía óptima. Completa ${ex.targetSets}×${ex.targetRepsToday} limpias para avanzar.`,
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
  notes: string[];
} {
  let anyOutstanding = false;
  let totalValidSets = 0;
  const notes: string[] = [];

  const updated = dayExercises.map((ex) => {
    const setsCount = ex.targetSets || 3;
    const rawSets = (repsMap[ex.id] || []).slice(0, setsCount);
    const sets = rawSets.filter((r) => r > 0);
    if (sets.length === 0) return ex;

    totalValidSets += sets.length;
    const avgReps = sets.reduce((a, b) => a + b, 0) / sets.length;
    const completedAllSets = sets.length >= setsCount;
    const allMetTarget = completedAllSets && sets.every((r) => r >= ex.targetRepsToday);
    const allReachedMax = completedAllSets && sets.every((r) => r >= ex.maxReps);
    const beatTarget = completedAllSets && avgReps > ex.targetRepsToday;

    if (allReachedMax || beatTarget) {
      anyOutstanding = true;
    }

    // 1. Alcanzó el techo de repeticiones (12 lastrado / 15 corporal) en todas las series
    if (allReachedMax) {
      if (setsCount < 4) {
        const nextReps = Math.max(ex.minReps, ex.maxReps - 2);
        notes.push(
          `${ex.name}: ¡techo alcanzado! Subes volumen a 4 series × ${nextReps} reps.`
        );
        return {
          ...ex,
          targetSets: 4,
          targetRepsToday: nextReps,
          weeklySets: ex.weeklySets + sets.length,
        };
      }

      if (ex.weighted) {
        const nextW = ex.baseWeightKg + 2;
        const resetReps = ex.minReps + 2;
        notes.push(
          `${ex.name}: ¡4×${ex.maxReps} dominadas! Subes carga a ${nextW} kg (3×${resetReps}).`
        );
        return {
          ...ex,
          baseWeightKg: nextW,
          targetSets: 3,
          targetRepsToday: resetReps,
          weeklySets: ex.weeklySets + sets.length,
        };
      }

      // Día B / Corporal: mantener techo en 15 y subir dificultad biomecánica
      const ladder = BODYWEIGHT_LADDERS[ex.id];
      const currentLevel = ex.variantLevel ?? 0;
      if (ladder && currentLevel + 1 < ladder.length) {
        const nextLevel = currentLevel + 1;
        const nextName = ladder[nextLevel];
        notes.push(
          `${ex.name}: pasas a variante más exigente → ${nextName} (3×${ex.minReps + 2}).`
        );
        return {
          ...ex,
          name: nextName,
          variantLevel: nextLevel,
          targetSets: 3,
          targetRepsToday: ex.minReps + 2,
          weeklySets: ex.weeklySets + sets.length,
        };
      }

      notes.push(
        `${ex.name}: tope maestro alcanzado (4×${ex.maxReps}). Añade mochila +2 kg o ralentiza la bajada a 4 s.`
      );
      return {
        ...ex,
        weeklySets: ex.weeklySets + sets.length,
      };
    }

    // 2. Igualó o superó la meta pedida hoy en TODAS las series (ej. pidió 10 e hizo 10,10,10)
    if (allMetTarget) {
      const nextTarget = Math.min(ex.maxReps, ex.targetRepsToday + 1);
      notes.push(
        `${ex.name}: meta cumplida en todas las series → próxima sesión ${setsCount}×${nextTarget} reps.`
      );
      return {
        ...ex,
        targetRepsToday: nextTarget,
        weeklySets: ex.weeklySets + sets.length,
      };
    }

    // 3. Fatiga real con buena energía (descarga automática en ejercicios lastrados)
    if (ex.weighted && avgReps < ex.minReps && readiness === 'optimal') {
      const nextW = Math.max(0, ex.baseWeightKg - 2);
      notes.push(
        `${ex.name}: ajuste a ${nextW} kg para volver al rango óptimo (${ex.minReps}–${ex.maxReps}).`
      );
      return {
        ...ex,
        baseWeightKg: nextW,
        targetSets: 3,
        targetRepsToday: ex.minReps + 2,
        weeklySets: ex.weeklySets + sets.length,
      };
    }

    // 4. Mantener objetivo actual hasta consolidarlo en todas las series
    notes.push(
      `${ex.name}: mantienes ${setsCount}×${ex.targetRepsToday} reps${
        ex.weighted ? ` (${ex.baseWeightKg} kg)` : ''
      }.`
    );
    return {
      ...ex,
      weeklySets: ex.weeklySets + sets.length,
    };
  });

  if (totalValidSets === 0) {
    return { quality: 'none', updatedExercises: dayExercises, notes: [] };
  }

  return {
    quality: anyOutstanding ? 'outstanding' : 'completed',
    updatedExercises: updated,
    notes,
  };
}

export function getNextDayPreview(
  allExercises: ExerciseState[],
  completedDayType: WorkoutDayType
) {
  const nextDayType: WorkoutDayType =
    completedDayType === 'A_STRENGTH' ? 'B_HABIT_CORE' : 'A_STRENGTH';
  const nextExercises = allExercises.filter((e) => e.dayType === nextDayType);
  const nextRestSeconds = nextDayType === 'A_STRENGTH' ? 150 : 90;

  return { nextDayType, nextExercises, nextRestSeconds };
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
      targetSets: 3,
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
      targetSets: 3,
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
