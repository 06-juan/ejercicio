import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import {
  buildRandomAssistantMessage,
  INITIAL_EXERCISES,
} from '../constants/nutritionAndTraining';
import {
  cancelScheduledAlarm,
  playForegroundRestFinishedAlert,
  scheduleRestEndAlarm,
  syncHabitNotifications,
} from '../services/notificationService';
import {
  DayLog,
  ExerciseState,
  NotificationIntensity,
  Readiness,
  WorkoutDayType,
} from '../types/fitness';
import {
  evaluateWorkoutAndProgress,
  getDateKey,
  getHabitualWorkoutTime,
} from '../utils/progressionEngine';

const STORAGE_KEY = '@calistenia_pro_v4';

interface FitnessContextValue {
  readiness: Readiness;
  setReadiness: (r: Readiness) => void;
  activeDayType: WorkoutDayType;
  switchDayType: (t: WorkoutDayType) => void;
  exercises: ExerciseState[];
  history: Record<string, DayLog>;
  todayLog: DayLog;
  intensity: NotificationIntensity;
  setIntensity: (i: NotificationIntensity) => void;

  // Tacómetro y sinergia con series
  timerDuration: number;
  remainingSeconds: number;
  isRunning: boolean;
  justFinishedRest: boolean;
  assistantMessage: string | null;
  clearAssistantMessage: () => void;
  startRestFromButton: () => void;
  togglePauseResume: () => void;
  resetTimer: () => void;

  // Acciones de nutrición y rutina
  addProtein: (grams: number) => void;
  adjustSetReps: (ex: ExerciseState, setIdx: number, delta: number) => void;
  addCustomExercise: (name: string, weighted: boolean, weight: number, maxReps: number) => void;
  acceptSmartSuggestion: (ex: ExerciseState) => void;
  completeSession: () => void;
  syncAllNotifications: () => Promise<boolean>;
}

const FitnessContext = createContext<FitnessContextValue | null>(null);

export function FitnessProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [readiness, setReadiness] = useState<Readiness>('optimal');
  const [activeDayType, setActiveDayType] = useState<WorkoutDayType>('A_STRENGTH');
  const [exercises, setExercises] = useState<ExerciseState[]>(INITIAL_EXERCISES);
  const [history, setHistory] = useState<Record<string, DayLog>>({});
  const [intensity, setIntensityState] = useState<NotificationIntensity>('intense');

  // Estado del tacómetro
  const defaultDuration = activeDayType === 'A_STRENGTH' ? 150 : 90;
  const [timerDuration, setTimerDuration] = useState(150);
  const [remainingSeconds, setRemainingSeconds] = useState(150);
  const [isRunning, setIsRunning] = useState(false);
  const [justFinishedRest, setJustFinishedRest] = useState(false);
  const [endTimestamp, setEndTimestamp] = useState<number | null>(null);
  const [assistantMessage, setAssistantMessage] = useState<string | null>(null);

  // Seguimiento de qué ejercicio y serie se está descansando
  const [activeExerciseIdx, setActiveExerciseIdx] = useState(0);
  const [activeSetIdx, setActiveSetIdx] = useState(0);
  const restNotifIdRef = useRef<string | null>(null);
  const appStateRef = useRef(AppState.currentState);

  const today = getDateKey(0);
  const yesterday = getDateKey(-1);

  const todayLog: DayLog = history[today] || {
    date: today,
    workoutQuality: 'none',
    proteinGrams: 0,
    repsLog: {},
  };

  // 1. Cargar datos guardados
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.exercises) setExercises(parsed.exercises);
          if (parsed.intensity) setIntensityState(parsed.intensity);
          if (parsed.history) {
            setHistory(parsed.history);
            const yLog: DayLog | undefined = parsed.history[yesterday];
            if (yLog && yLog.workoutQuality !== 'none') {
              setActiveDayType('B_HABIT_CORE');
              setTimerDuration(90);
              setRemainingSeconds(90);
            }
          }
        }
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // 2. Autoguardado continuo
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (!loaded) return;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ exercises, history, intensity })
    ).catch(() => {});
  }, [exercises, history, intensity, loaded]);

  // 3. Reloj exacto + sonido/auto-reset inteligente al terminar
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      appStateRef.current = nextState;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!isRunning || !endTimestamp) return;

    const tick = async () => {
      const left = Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000));
      setRemainingSeconds(left);

      if (left === 0) {
        setIsRunning(false);
        setEndTimestamp(null);
        setJustFinishedRest(true);

        const visible = exercises.filter((e) => e.dayType === activeDayType);
        const currentEx = visible[activeExerciseIdx] || visible[0];

        // Si el usuario está dentro de la app, emitimos sonido y vibración inmediata
        if (appStateRef.current === 'active') {
          await cancelScheduledAlarm(restNotifIdRef.current);
          restNotifIdRef.current = null;
          await playForegroundRestFinishedAlert(currentEx?.name || 'tu rutina');
        }

        // Tras 3 segundos en "Listo", se reinicia inteligentemente al tiempo base para la siguiente serie
        setTimeout(() => {
          const nextDur = activeDayType === 'A_STRENGTH' ? 150 : 90;
          setJustFinishedRest(false);
          setTimerDuration(nextDur);
          setRemainingSeconds(nextDur);
        }, 3000);
      }
    };

    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [isRunning, endTimestamp, activeDayType, activeExerciseIdx, exercises]);

  const launchCountdownWithAlarm = async (seconds: number, exName: string) => {
    await cancelScheduledAlarm(restNotifIdRef.current);
    setJustFinishedRest(false);
    setTimerDuration(seconds);
    setRemainingSeconds(seconds);
    setEndTimestamp(Date.now() + seconds * 1000);
    setIsRunning(true);
    restNotifIdRef.current = await scheduleRestEndAlarm(seconds, exName);
  };

  /**
   * Al pulsar "Iniciar" en el tacómetro: asume que acabas de terminar la serie actual,
   * la registra con las reps objetivo, avanza el puntero de serie y lanza mensaje de asistente IA.
   */
  const startRestFromButton = async () => {
    const visible = exercises.filter((e) => e.dayType === activeDayType);
    const targetEx = visible[activeExerciseIdx] || visible[0];
    const restSec = activeDayType === 'A_STRENGTH' ? 150 : 90;

    if (targetEx) {
      const currentSets = todayLog.repsLog?.[targetEx.id] || [
        targetEx.targetRepsToday,
        targetEx.targetRepsToday,
        targetEx.targetRepsToday,
      ];
      const repsDone = currentSets[activeSetIdx] ?? targetEx.targetRepsToday;

      // Asegurar que quede guardado en el log de hoy
      const updatedSets = [...currentSets];
      updatedSets[activeSetIdx] = repsDone;
      setHistory((prev) => ({
        ...prev,
        [today]: {
          ...todayLog,
          repsLog: { ...(todayLog.repsLog || {}), [targetEx.id]: updatedSets },
        },
      }));

      setAssistantMessage(
        buildRandomAssistantMessage({
          exerciseName: targetEx.name,
          setIndex: activeSetIdx,
          reps: repsDone,
          restSeconds: restSec,
        })
      );

      // Avanzar automáticamente a la siguiente serie o siguiente ejercicio
      if (activeSetIdx < 2) {
        setActiveSetIdx(activeSetIdx + 1);
      } else {
        setActiveSetIdx(0);
        setActiveExerciseIdx((prev) => (prev + 1) % Math.max(1, visible.length));
      }
    }

    await launchCountdownWithAlarm(restSec, targetEx?.name || 'tu ejercicio');
  };

  const togglePauseResume = async () => {
    if (isRunning) {
      const left = endTimestamp
        ? Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000))
        : remainingSeconds;
      await cancelScheduledAlarm(restNotifIdRef.current);
      restNotifIdRef.current = null;
      setRemainingSeconds(left);
      setIsRunning(false);
      setEndTimestamp(null);
    } else {
      const visible = exercises.filter((e) => e.dayType === activeDayType);
      const currentEx = visible[activeExerciseIdx] || visible[0];
      const startFrom = remainingSeconds > 0 ? remainingSeconds : defaultDuration;
      await launchCountdownWithAlarm(startFrom, currentEx?.name || 'tu ejercicio');
    }
  };

  const resetTimer = async () => {
    await cancelScheduledAlarm(restNotifIdRef.current);
    restNotifIdRef.current = null;
    setIsRunning(false);
    setJustFinishedRest(false);
    setEndTimestamp(null);
    setTimerDuration(defaultDuration);
    setRemainingSeconds(defaultDuration);
  };

  const switchDayType = (type: WorkoutDayType) => {
    setActiveDayType(type);
    setActiveExerciseIdx(0);
    setActiveSetIdx(0);
    if (!isRunning) {
      const dur = type === 'A_STRENGTH' ? 150 : 90;
      setTimerDuration(dur);
      setRemainingSeconds(dur);
    }
  };

  const addProtein = (grams: number) => {
    const nextGrams = Math.max(0, Number((todayLog.proteinGrams + grams).toFixed(1)));
    setHistory((prev) => ({
      ...prev,
      [today]: {
        ...todayLog,
        proteinGrams: nextGrams,
        lastProteinTimestamp: grams > 0 ? Date.now() : todayLog.lastProteinTimestamp,
      },
    }));
  };

  const adjustSetReps = async (ex: ExerciseState, setIdx: number, delta: number) => {
    const currentSets = todayLog.repsLog?.[ex.id] || [
      ex.targetRepsToday,
      ex.targetRepsToday,
      ex.targetRepsToday,
    ];
    const updatedSets = [...currentSets];
    const newVal = Math.max(0, (updatedSets[setIdx] ?? ex.targetRepsToday) + delta);
    updatedSets[setIdx] = newVal;

    setHistory((prev) => ({
      ...prev,
      [today]: {
        ...todayLog,
        repsLog: { ...(todayLog.repsLog || {}), [ex.id]: updatedSets },
      },
    }));

    if (delta !== 0) {
      const restSec = activeDayType === 'A_STRENGTH' ? 150 : 90;
      const visible = exercises.filter((e) => e.dayType === activeDayType);
      const exIdx = visible.findIndex((e) => e.id === ex.id);
      if (exIdx >= 0) setActiveExerciseIdx(exIdx);
      setActiveSetIdx(setIdx < 2 ? setIdx + 1 : 0);

      setAssistantMessage(
        buildRandomAssistantMessage({
          exerciseName: ex.name,
          setIndex: setIdx,
          reps: newVal,
          restSeconds: restSec,
        })
      );
      await launchCountdownWithAlarm(restSec, ex.name);
    }
  };

  const addCustomExercise = (
    name: string,
    weighted: boolean,
    weight: number,
    maxReps: number
  ) => {
    const minR = Math.max(1, Math.floor(maxReps / 2));
    const created: ExerciseState = {
      id: `ex_${Date.now()}`,
      name: name.trim(),
      dayType: activeDayType,
      weighted,
      baseWeightKg: weighted ? weight : 0,
      minReps: minR,
      maxReps,
      targetRepsToday: minR + 2,
      weeklySets: 0,
    };
    setExercises((prev) => [...prev, created]);
  };

  const acceptSmartSuggestion = (suggested: ExerciseState) => {
    setExercises((prev) => [...prev, suggested]);
  };

  const syncAllNotifications = async (customIntensity?: NotificationIntensity) => {
    const habit = getHabitualWorkoutTime(history);
    return await syncHabitNotifications({
      intensity: customIntensity ?? intensity,
      habitHour: habit.hour,
      habitMinute: habit.minute,
      hasHistory: habit.hasHistory,
    });
  };

  const setIntensity = async (newIntensity: NotificationIntensity) => {
    setIntensityState(newIntensity);
    await syncAllNotifications(newIntensity);
  };

  const completeSession = async () => {
    const visibleExercises = exercises.filter((e) => e.dayType === activeDayType);
    const repsToEvaluate: Record<string, number[]> = {};

    visibleExercises.forEach((ex) => {
      repsToEvaluate[ex.id] = todayLog.repsLog?.[ex.id] || [
        ex.targetRepsToday,
        ex.targetRepsToday,
        ex.targetRepsToday,
      ];
    });

    const result = evaluateWorkoutAndProgress(
      visibleExercises,
      repsToEvaluate,
      readiness
    );
    if (result.quality === 'none') return;

    const mergedExercises = exercises.map(
      (ex) => result.updatedExercises.find((u) => u.id === ex.id) || ex
    );

    const now = new Date();
    const updatedToday: DayLog = {
      ...todayLog,
      workoutQuality: result.quality,
      workoutHour: now.getHours(),
      workoutMinute: now.getMinutes(),
      repsLog: { ...(todayLog.repsLog || {}), ...repsToEvaluate },
    };

    const nextHistory = { ...history, [today]: updatedToday };
    setExercises(mergedExercises);
    setHistory(nextHistory);
    await resetTimer();

    const habit = getHabitualWorkoutTime(nextHistory);
    await syncHabitNotifications({
      intensity,
      habitHour: habit.hour,
      habitMinute: habit.minute,
      hasHistory: habit.hasHistory,
    });

    Alert.alert(
      result.quality === 'outstanding'
        ? 'Sesión Sobresaliente (Cuadro Azul)'
        : 'Sesión Completada (Cuadro Verde)',
      result.summary
    );
  };

  return (
    <FitnessContext.Provider
      value={{
        readiness,
        setReadiness,
        activeDayType,
        switchDayType,
        exercises,
        history,
        todayLog,
        intensity,
        setIntensity,
        timerDuration,
        remainingSeconds,
        isRunning,
        justFinishedRest,
        assistantMessage,
        clearAssistantMessage: () => setAssistantMessage(null),
        startRestFromButton,
        togglePauseResume,
        resetTimer,
        addProtein,
        adjustSetReps,
        addCustomExercise,
        acceptSmartSuggestion,
        completeSession,
        syncAllNotifications,
      }}
    >
      {children}
    </FitnessContext.Provider>
  );
}

export function useFitness() {
  const ctx = useContext(FitnessContext);
  if (!ctx) throw new Error('useFitness debe usarse dentro de FitnessProvider');
  return ctx;
}