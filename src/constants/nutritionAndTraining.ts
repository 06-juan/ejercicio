import { ExerciseState, ProteinCheckpoint, ProteinItem } from '../types/fitness';

export const DEFAULT_WEIGHT_KG = 66.6;

/**
 * 1.75 g/kg cae en el centro del rango científico óptimo (1.6 - 2.2 g/kg).
 * Para 66.6 kg => 117 g/día.
 */
export function calculateProteinGoal(weightKg: number): number {
  const safeWeight = Math.max(40, Math.min(150, weightKg));
  return Math.round(safeWeight * 1.75);
}

export const QUICK_PROTEIN_ITEMS: ProteinItem[] = [
  { id: 'huevo1', label: '1 Huevo', grams: 6 },
  { id: 'queso_tajada', label: 'Tajada Queso', grams: 4.5 },
  { id: 'cuajada', label: 'Cuajada / Campesino 50g', grams: 8 },
  { id: 'leche_kumis', label: 'Vaso Leche / Kumis', grams: 7.5 },
  { id: 'yogur_griego', label: 'Yogur Griego', grams: 10 },
  { id: 'cafe_leche', label: 'V60 + Leche', grams: 6 },
  { id: 'jamon_pavo', label: '2 Lonjas Jamón Pollo/Pavo', grams: 8 },
  { id: 'mani_almendras', label: 'Puñado Maní / Almendras', grams: 6.5 },
  { id: 'frijoles', label: 'Frijoles / Lentejas (1 taza)', grams: 9 },
  { id: 'sardinas', label: 'Lata Sardinas / Pescado', grams: 20 },
  { id: 'atun', label: 'Lata de Atún', grams: 22 },
  { id: 'pollo100', label: 'Pollo / Carne 100g', grams: 22 },
  { id: 'pollo150', label: 'Pollo / Carne 150g', grams: 35 },
  { id: 'batido', label: 'Scoop Proteína / Avena Pro', grams: 24 },
];

export const BODYWEIGHT_LADDERS: Record<string, string[]> = {
  flexiones: [
    'Flexiones Controladas (Tempo 3s)',
    'Flexiones Pies Elevados (Declinadas)',
    'Flexiones Diamante Controladas',
    'Flexiones Arqueras / Pseudo-Planche',
  ],
  silla_romana: [
    'Silla Romana (Rodillas al Pecho)',
    'Silla Romana (Piernas Rectas en L)',
    'Elevaciones Colgado en Barra',
    'Toes-to-Bar Controlado',
  ],
};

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
    targetSets: 3,
    weeklySets: 0,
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
    targetSets: 3,
    weeklySets: 0,
  },
  {
    id: 'flexiones',
    name: BODYWEIGHT_LADDERS.flexiones[0],
    dayType: 'B_HABIT_CORE',
    weighted: false,
    baseWeightKg: 0,
    minReps: 8,
    maxReps: 15,
    targetRepsToday: 12,
    targetSets: 3,
    variantLevel: 0,
    weeklySets: 0,
  },
  {
    id: 'silla_romana',
    name: BODYWEIGHT_LADDERS.silla_romana[0],
    dayType: 'B_HABIT_CORE',
    weighted: false,
    baseWeightKg: 0,
    minReps: 8,
    maxReps: 15,
    targetRepsToday: 10,
    targetSets: 3,
    variantLevel: 0,
    weeklySets: 0,
  },
];

/**
 * Calcula la meta proporcional esperada entre 8:00 AM y 8:30 PM según el peso actual.
 */
export function getProteinCheckpointForTime(
  now: Date,
  proteinGoal: number
): ProteinCheckpoint {
  const mins = now.getHours() * 60 + now.getMinutes();
  if (mins < 8 * 60) return { hourLabel: '08:00 AM', expectedGrams: 0 };
  if (mins < 10 * 60) return { hourLabel: '09:30 AM', expectedGrams: Math.round(proteinGoal * 0.18) };
  if (mins < 12 * 60) return { hourLabel: '11:30 AM', expectedGrams: Math.round(proteinGoal * 0.32) };
  if (mins < 14 * 60) return { hourLabel: '01:30 PM', expectedGrams: Math.round(proteinGoal * 0.5) };
  if (mins < 16 * 60) return { hourLabel: '03:30 PM', expectedGrams: Math.round(proteinGoal * 0.65) };
  if (mins < 18 * 60) return { hourLabel: '05:30 PM', expectedGrams: Math.round(proteinGoal * 0.8) };
  if (mins < 20 * 60 + 30) return { hourLabel: '07:30 PM', expectedGrams: Math.round(proteinGoal * 0.92) };
  return { hourLabel: '08:30 PM', expectedGrams: proteinGoal };
}

export const AI_REST_MESSAGES: string[] = [
  'Bien, vas con la {setLabel} de {exercise}: {reps} repeticiones. Descansa estos {rest} para recuperar ATP.',
  'Sólida {setLabel} ({reps} reps en {exercise}). Respira profundo, tienes {rest} antes del siguiente ataque.',
  'Excelente ejecución en {exercise} ({reps} reps). Aprovecha estos {rest} completos para mantener la fuerza.',
  '{setLabel} cerrada con {reps} reps. El descanso de {rest} permite reclutar fibras rápidas en la siguiente.',
  'Buen ritmo en {exercise}. {reps} reps adentro; suelta los brazos durante {rest} y prepárate.',
  'Trabajo limpio: {reps} reps en la {setLabel} de {exercise}. No acortes estos {rest}, la fuerza lo agradece.',
  'Vas dominando {exercise} ({reps} reps). Hidrátate un poco y recupera el pulso en estos {rest}.',
  'Serie {setNum} lista con {reps} reps. Tu sistema nervioso necesita estos {rest} para rendir igual en la próxima.',
  'Gran control en {exercise}. {reps} repeticiones acumuladas; tienes {rest} de pausa activa.',
  'Bien peleadas esas {reps} reps en {exercise}. Relaja los hombros y toma tus {rest} reglamentarios.',
  'Constancia pura: {setLabel} con {reps} reps. En {rest} volvemos a la barra con técnica impecable.',
  'Buena tensión mecánica en {exercise} ({reps} reps). Descansa {rest} completos para no perder repeticiones.',
  'Sumando volumen efectivo: {reps} reps en {exercise}. Respira nasal durante estos {rest}.',
  'La {setLabel} ya es historia ({reps} reps). Usa estos {rest} para visualizar la siguiente serie.',
  'Firme en {exercise}: {reps} reps registradas. Recupera al 100% en estos {rest}.',
  'Buen estímulo de hipertrofia en {exercise} ({reps} reps). Pausa de {rest} en marcha.',
  'Clave esa {setLabel} de {reps} reps. Mantén el enfoque durante estos {rest} de recuperación.',
  'Progreso real: {reps} reps en {exercise}. Deja que el músculo se oxigene estos {rest}.',
  'Bien controlada la bajada en {exercise} ({reps} reps). Tienes {rest} antes de volver.',
  'Una serie más cerca de la meta: {reps} reps en {exercise}. Descansa {rest} y mantén la postura.',
  'Excelente disciplina en {exercise} ({reps} reps). Aprovecha cada segundo de estos {rest}.',
  'Serie {setNum} completada ({reps} reps). Baja pulsaciones durante {rest} y repite la calidad.',
];

export function buildRandomAssistantMessage(params: {
  exerciseName: string;
  setIndex: number;
  reps: number;
  restSeconds: number;
}): string {
  const template =
    AI_REST_MESSAGES[Math.floor(Math.random() * AI_REST_MESSAGES.length)];
  const setLabels = ['primera serie', 'segunda serie', 'tercera serie', 'cuarta serie'];
  const restFormatted = `${Math.floor(params.restSeconds / 60)}:${String(
    params.restSeconds % 60
  ).padStart(2, '0')}`;

  return template
    .replace('{exercise}', params.exerciseName)
    .replace('{setLabel}', setLabels[params.setIndex] || `serie ${params.setIndex + 1}`)
    .replace('{setNum}', String(params.setIndex + 1))
    .replace('{reps}', String(params.reps))
    .replace('{rest}', restFormatted);
}
