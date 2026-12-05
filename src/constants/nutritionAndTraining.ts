import { ExerciseState, ProteinCheckpoint, ProteinItem } from '../types/fitness';

export const PROTEIN_GOAL = 110; // ~1.72 g/kg para 64 kg (rango óptimo ISSN: 1.6-2.2 g/kg)

export const QUICK_PROTEIN_ITEMS: ProteinItem[] = [
  { id: 'huevos2', label: '2 Huevos', grams: 12, category: 'desayuno' },
  { id: 'huevos3', label: '3 Huevos', grams: 18, category: 'desayuno' },
  { id: 'queso', label: 'Tajada Queso', grams: 4.5, category: 'desayuno' },
  { id: 'yogur', label: 'Yogur Griego / Leche', grams: 10, category: 'desayuno' },
  { id: 'cafe_leche', label: 'V60 + Leche', grams: 6, category: 'desayuno' },
  { id: 'pollo100', label: 'Pollo / Carne 100g', grams: 22, category: 'comida' },
  { id: 'pollo150', label: 'Pollo / Carne 150g', grams: 35, category: 'comida' },
  { id: 'pollo200', label: 'Pollo / Carne 200g', grams: 45, category: 'comida' },
  { id: 'atun', label: 'Lata de Atún', grams: 22, category: 'comida' },
  { id: 'pescado', label: 'Filete Pescado / Sardinas', grams: 20, category: 'comida' },
  { id: 'legumbres', label: 'Frijoles / Lentejas (1 taza)', grams: 9, category: 'comida' },
  { id: 'batido', label: 'Scoop Proteína / Avena Pro', grams: 24, category: 'snack' },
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
  },
  {
    id: 'flexiones',
    name: 'Flexiones Controladas (Tempo 3s)',
    dayType: 'B_HABIT_CORE',
    weighted: false,
    baseWeightKg: 0,
    minReps: 10,
    maxReps: 15,
    targetRepsToday: 12,
    weeklySets: 0,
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
  },
];

/**
 * Calcula la meta acumulada esperada exactamente según la hora actual del día.
 */
export function getProteinCheckpointForTime(now: Date): ProteinCheckpoint {
  const h = now.getHours();
  if (h < 8) return { hourLabel: '08:00 AM', expectedGrams: 0 };
  if (h < 10) return { hourLabel: '09:30 AM', expectedGrams: 20 };
  if (h < 12) return { hourLabel: '11:30 AM', expectedGrams: 35 };
  if (h < 14) return { hourLabel: '01:30 PM', expectedGrams: 55 };
  if (h < 16) return { hourLabel: '03:30 PM', expectedGrams: 70 };
  if (h < 18) return { hourLabel: '05:30 PM', expectedGrams: 85 };
  if (h < 20) return { hourLabel: '07:30 PM', expectedGrams: 100 };
  return { hourLabel: '09:00 PM', expectedGrams: 110 };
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
  const setLabels = ['primera serie', 'segunda serie', 'tercera serie'];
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