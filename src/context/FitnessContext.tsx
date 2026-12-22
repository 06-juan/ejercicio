import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  buildRandomAssistantMessage,
  calculateProteinGoal,
  DEFAULT_WEIGHT_KG,
  INITIAL_EXERCISES,
} from '../constants/nutritionAndTraining';
import {
  cancelScheduledAlarm,
  keepOnlyLatestPresentedNotification,
  playForegroundRestFinishedAlert,
  scheduleRestEndAlarm,
  syncFoodAndHabitNotifications,
} from '../services/notificationService';
import {
  DayLog,
  ExerciseState,
  NotificationIntensity,
  Readiness,
  SessionSummaryData,
  WorkoutDayType,
} from '../types/fitness';
import {
  evaluateWorkoutAndProgress,
  getDateKey,
  getHabitualWorkoutTime,
  getNextDayPreview,
} from '../utils/progressionEngine';

const STORAGE_KEY = '@calistenia_pro_v5';
const LEGACY_STORAGE_KEY = '@calistenia_pro_v4';

interface FitnessContextValue {
  bodyWeightKg: number;
  proteinGoal: number;
  updateBodyWeight: (nextWeight: number) => void;
  readiness: Readiness;
  setReadiness: (r: Readiness) => void;
  activeDayType: WorkoutDayType;
  switchDayType: (t: WorkoutDayType) => void;
  exercises: ExerciseState[];
  history: Record<string, DayLog>;
  todayLog: DayLog;
  intensity: NotificationIntensity;
  setIntensity: (i: NotificationIntensity) => Promise<void>;

  // Tacómetro y sinergia con series
  timerDuration: number;
  remainingSeconds: number;
  isRunning: boolean;
  justFinishedRest: boolean;
  assistantMessage: string | null;
  activeExerciseName: string;
  activeSetNumber: number;
  activeTotalSets: number;
  clearAssistantMessage: () => void;
  startRestFromButton: () => void;
  togglePauseResume: () => void;
  resetTimer: () => void;

  // Acciones de nutrición y rutina
  addProtein: (grams: number) => void;
  adjustSetReps: (ex: ExerciseState, setIdx: number, delta: number) => void;
  toggleSetCompleted: (ex: ExerciseState, setIdx: number) => void;
  addCustomExercise: (name: string, weighted: boolean, weight: number, maxReps: number) => void;
  acceptSmartSuggestion: (ex: ExerciseState) => void;
  completeSession: () => void;
  sessionSummary: SessionSummaryData | null;
  closeSessionSummary: () => void;
  syncAllNotifications: () => Promise<boolean>;
}

const FitnessContext = createContext<FitnessContextValue | null>(null);

function normalizeExercises(list: ExerciseState[]): ExerciseState[] {
  return list.map((ex) => ({
    ...ex,
    targetSets: ex.targetSets || 3,
    variantLevel: ex.variantLevel ?? 0,
  }));
}

export function FitnessProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [bodyWeightKg, setBodyWeightKg] = useState<number>(DEFAULT_WEIGHT_KG);
  const [readiness, setReadiness] = useState<Readiness>('optimal');
  const [activeDayType, setActiveDayType] = useState<WorkoutDayType>('A_STRENGTH');
  const [exercises, setExercises] = useState<ExerciseState[]>(INITIAL_EXERCISES);
  const [history, setHistory] = useState<Record<string, DayLog>>({});
  const [intensity, setIntensityState] = useState<NotificationIntensity>('intense');
  const [sessionSummary, setSessionSummary] = useState<SessionSummaryData | null>(null);

  // Estado del tacómetro
  const defaultDuration = activeDayType === 'A_STRENGTH' ? 150 : 90;
  const [timerDuration, setTimerDuration] = useState(150);
  const [remainingSeconds, setRemainingSeconds] = useState(150);
  const [isRunning, setIsRunning] = useState(false);
  const [justFinishedRest, setJustFinishedRest] = useState(false);
  const [endTimestamp, setEndTimestamp] = useState<number | null>(null);
  const [assistantMessage, setAssistantMessage] = useState<string | null>(null);

  // Puntero de ejercicio y serie en curso
  const [activeExerciseIdx, setActiveExerciseIdx] = useState(0);
  const [activeSetIdx, setActiveSetIdx] = useState(0);
  const restNotifIdRef = useRef<string | null>(null);
  const appStateRef = useRef(AppState.currentState);

  const today = getDateKey(0);
  const yesterday = getDateKey(-1);
  const proteinGoal = calculateProteinGoal(bodyWeightKg);

  const todayLog: DayLog = history[today] || {
    date: today,
    workoutQuality: 'none',
    proteinGrams: 0,
    repsLog: {},
    completedSets: {},
  };

  // 1. Carga automática (con migración transparente desde v4)
  useEffect(() => {
    (async () => {
      try {
        const raw =
          (await AsyncStorage.getItem(STORAGE_KEY)) ||
          (await AsyncStorage.getItem(LEGACY_STORAGE_KEY));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed.bodyWeightKg === 'number') {
            setBodyWeightKg(parsed.bodyWeightKg);
          }
          if (parsed.exercises) setExercises(normalizeExercises(parsed.exercises));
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
      JSON.stringify({ bodyWeightKg, exercises, history, intensity })
    ).catch(() => {});
  }, [bodyWeightKg, exercises, history, intensity, loaded]);

  // 3. Mantener solo la última notificación visible
  useEffect(() => {
    const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
      keepOnlyLatestPresentedNotification(notification.request.identifier);
    });
    const appSub = AppState.addEventListener('change', (nextState) => {
      appStateRef.current = nextState;
      if (nextState === 'active') {
        keepOnlyLatestPresentedNotification();
      }
    });
    return () => {
      receivedSub.remove();
      appSub.remove();
    };
  }, []);

  // 4. Motor exacto del cronómetro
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

        if (appStateRef.current === 'active') {
          await cancelScheduledAlarm(restNotifIdRef.current);
          restNotifIdRef.current = null;
          await playForegroundRestFinishedAlert(currentEx?.name || 'tu rutina');
        }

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

  const buildDefaultSets = (ex: ExerciseState) =>
    Array.from({ length: ex.targetSets || 3 }, () => ex.targetRepsToday);

  const buildDefaultCompleted = (ex: ExerciseState) =>
    Array.from({ length: ex.targetSets || 3 }, () => false);

  const launchCountdownWithAlarm = async (seconds: number, exName: string) => {
    await cancelScheduledAlarm(restNotifIdRef.current);
    setJustFinishedRest(false);
    setTimerDuration(seconds);
    setRemainingSeconds(seconds);
    setEndTimestamp(Date.now() + seconds * 1000);
    setIsRunning(true);
    restNotifIdRef.current = await scheduleRestEndAlarm(seconds, exName);
  };

  const rescheduleNotifications = async (overrides?: {
    intensity?: NotificationIntensity;
    historyMap?: Record<string, DayLog>;
    currentProtein?: number;
    proteinGoal?: number;
    lastProteinTimestamp?: number;
  }) => {
    const hMap = overrides?.historyMap ?? history;
    const habit = getHabitualWorkoutTime(hMap);
    const tLog = hMap[today] || todayLog;

    return await syncFoodAndHabitNotifications({
      intensity: overrides?.intensity ?? intensity,
      habitHour: habit.hour,
      habitMinute: habit.minute,
      hasHistory: habit.hasHistory,
      currentProtein: overrides?.currentProtein ?? tLog.proteinGrams,
      proteinGoal: overrides?.proteinGoal ?? proteinGoal,
      lastProteinTimestamp: overrides?.lastProteinTimestamp ?? tLog.lastProteinTimestamp,
    });
  };

  const updateBodyWeight = (nextWeight: number) => {
    const clamped = Math.max(40, Math.min(150, Number(nextWeight.toFixed(1))));
    setBodyWeightKg(clamped);
    rescheduleNotifications({ proteinGoal: calculateProteinGoal(clamped) }).catch(() => {});
  };

  /**
   * Al pulsar "Serie Lista · Iniciar Descanso": marca el cajón de la serie actual como hecha,
   * avanza el puntero y dispara el asistente de sesión + alarma con sonido propio.
   */
  const startRestFromButton = async () => {
    const visible = exercises.filter((e) => e.dayType === activeDayType);
    const targetEx = visible[activeExerciseIdx] || visible[0];
    const restSec = activeDayType === 'A_STRENGTH' ? 150 : 90;

    if (targetEx) {
      const setsCount = targetEx.targetSets || 3;
      const safeSetIdx = Math.min(activeSetIdx, setsCount - 1);

      const currentSets = todayLog.repsLog?.[targetEx.id] || buildDefaultSets(targetEx);
      const updatedSets = Array.from(
        { length: setsCount },
        (_, i) => currentSets[i] ?? targetEx.targetRepsToday
      );
      const repsDone = updatedSets[safeSetIdx];

      const currentDone =
        todayLog.completedSets?.[targetEx.id] || buildDefaultCompleted(targetEx);
      const updatedDone = Array.from({ length: setsCount }, (_, i) => Boolean(currentDone[i]));
      updatedDone[safeSetIdx] = true;

      setHistory((prev) => ({
        ...prev,
        [today]: {
          ...todayLog,
          repsLog: { ...(todayLog.repsLog || {}), [targetEx.id]: updatedSets },
          completedSets: { ...(todayLog.completedSets || {}), [targetEx.id]: updatedDone },
        },
      }));

      setAssistantMessage(
        buildRandomAssistantMessage({
          exerciseName: targetEx.name,
          setIndex: safeSetIdx,
          reps: repsDone,
          restSeconds: restSec,
        })
      );

      if (safeSetIdx + 1 < setsCount) {
        setActiveSetIdx(safeSetIdx + 1);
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
    const nextTs = grams > 0 ? Date.now() : undefined;
    const updatedToday: DayLog = {
      ...todayLog,
      proteinGrams: nextGrams,
      lastProteinTimestamp: grams > 0 ? nextTs : todayLog.lastProteinTimestamp,
    };
    const nextHistory = { ...history, [today]: updatedToday };
    setHistory(nextHistory);

    // Reinicia el reloj de escalación (10 min) cada vez que comes
    rescheduleNotifications({
      historyMap: nextHistory,
      currentProtein: nextGrams,
      lastProteinTimestamp: updatedToday.lastProteinTimestamp,
    }).catch(() => {});
  };

  /**
   * Ajusta repeticiones con +/-, colorea el cajón como serie hecha e inicia descanso.
   */
  const adjustSetReps = async (ex: ExerciseState, setIdx: number, delta: number) => {
    const setsCount = ex.targetSets || 3;
    const currentSets = todayLog.repsLog?.[ex.id] || buildDefaultSets(ex);
    const updatedSets = Array.from(
      { length: setsCount },
      (_, i) => currentSets[i] ?? ex.targetRepsToday
    );
    const newVal = Math.max(0, updatedSets[setIdx] + delta);
    updatedSets[setIdx] = newVal;

    const currentDone = todayLog.completedSets?.[ex.id] || buildDefaultCompleted(ex);
    const updatedDone = Array.from({ length: setsCount }, (_, i) => Boolean(currentDone[i]));
    updatedDone[setIdx] = true;

    setHistory((prev) => ({
      ...prev,
      [today]: {
        ...todayLog,
        repsLog: { ...(todayLog.repsLog || {}), [ex.id]: updatedSets },
        completedSets: { ...(todayLog.completedSets || {}), [ex.id]: updatedDone },
      },
    }));

    if (delta !== 0) {
      const restSec = activeDayType === 'A_STRENGTH' ? 150 : 90;
      const visible = exercises.filter((e) => e.dayType === activeDayType);
      const exIdx = visible.findIndex((e) => e.id === ex.id);
      if (exIdx >= 0) setActiveExerciseIdx(exIdx);
      setActiveSetIdx(setIdx + 1 < setsCount ? setIdx + 1 : 0);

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

  const toggleSetCompleted = (ex: ExerciseState, setIdx: number) => {
    const setsCount = ex.targetSets || 3;
    const currentDone = todayLog.completedSets?.[ex.id] || buildDefaultCompleted(ex);
    const updatedDone = Array.from({ length: setsCount }, (_, i) => Boolean(currentDone[i]));
    updatedDone[setIdx] = !updatedDone[setIdx];

    setHistory((prev) => ({
      ...prev,
      [today]: {
        ...todayLog,
        completedSets: { ...(todayLog.completedSets || {}), [ex.id]: updatedDone },
      },
    }));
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
      targetSets: 3,
      variantLevel: 0,
      weeklySets: 0,
    };
    setExercises((prev) => [...prev, created]);
  };

  const acceptSmartSuggestion = (suggested: ExerciseState) => {
    setExercises((prev) => [...prev, suggested]);
  };

  const setIntensity = async (newIntensity: NotificationIntensity) => {
    setIntensityState(newIntensity);
    await rescheduleNotifications({ intensity: newIntensity });
  };

  const completeSession = async () => {
    const visibleExercises = exercises.filter((e) => e.dayType === activeDayType);
    const repsToEvaluate: Record<string, number[]> = {};
    const allCompletedFlags: Record<string, boolean[]> = {};

    visibleExercises.forEach((ex) => {
      const setsCount = ex.targetSets || 3;
      const existing = todayLog.repsLog?.[ex.id] || buildDefaultSets(ex);
      repsToEvaluate[ex.id] = Array.from(
        { length: setsCount },
        (_, i) => existing[i] ?? ex.targetRepsToday
      );
      allCompletedFlags[ex.id] = Array.from({ length: setsCount }, () => true);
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
      completedSets: { ...(todayLog.completedSets || {}), ...allCompletedFlags },
    };

    const nextHistory = { ...history, [today]: updatedToday };
    setExercises(mergedExercises);
    setHistory(nextHistory);
    await resetTimer();

    await rescheduleNotifications({ historyMap: nextHistory });

    const preview = getNextDayPreview(mergedExercises, activeDayType);
    setSessionSummary({
      quality: result.quality,
      notes: result.notes,
      ...preview,
    });
  };

  const visibleExercises = exercises.filter((e) => e.dayType === activeDayType);
  const currentActiveEx = visibleExercises[activeExerciseIdx] || visibleExercises[0];

  return (
    <FitnessContext.Provider
      value={{
        bodyWeightKg,
        proteinGoal,
        updateBodyWeight,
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
        activeExerciseName: currentActiveEx?.name || 'Rutina',
        activeSetNumber: Math.min(activeSetIdx + 1, currentActiveEx?.targetSets || 3),
        activeTotalSets: currentActiveEx?.targetSets || 3,
        clearAssistantMessage: () => setAssistantMessage(null),
        startRestFromButton,
        togglePauseResume,
        resetTimer,
        addProtein,
        adjustSetReps,
        toggleSetCompleted,
        addCustomExercise,
        acceptSmartSuggestion,
        completeSession,
        sessionSummary,
        closeSessionSummary: () => setSessionSummary(null),
        syncAllNotifications: () => rescheduleNotifications(),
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
