export type Readiness = 'optimal' | 'tired' | 'exhausted';
export type WorkoutDayType = 'A_STRENGTH' | 'B_HABIT_CORE';
export type WorkoutQuality = 'none' | 'completed' | 'outstanding';
export type NotificationIntensity = 'intense' | 'moderate';

export interface ExerciseState {
  id: string;
  name: string;
  dayType: WorkoutDayType;
  weighted: boolean;
  baseWeightKg: number;
  minReps: number;
  maxReps: number;
  targetRepsToday: number;
  weeklySets: number;
}

export interface DayLog {
  date: string;
  workoutQuality: WorkoutQuality;
  proteinGrams: number;
  lastProteinTimestamp?: number;
  workoutHour?: number;
  workoutMinute?: number;
  repsLog?: Record<string, number[]>;
}

export interface ProteinItem {
  id: string;
  label: string;
  grams: number;
  category: 'desayuno' | 'comida' | 'snack';
}

export interface ProteinCheckpoint {
  hourLabel: string;
  expectedGrams: number;
}