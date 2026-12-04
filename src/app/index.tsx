import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  DayLog,
  evaluateWorkoutAndProgress,
  ExerciseState,
  getDateKey,
  getExpectedProteinByHour,
  getHabitualWorkoutTime,
  getSmartSuggestion,
  getTodayRecommendation,
  INITIAL_EXERCISES,
  PROTEIN_GOAL,
  QUICK_PROTEIN_ITEMS,
  Readiness,
  WorkoutDayType,
  WorkoutQuality,
} from '../coachEngine';
import { syncSmartNotifications } from '../notifications';

const STORAGE_KEY = '@calistenia_pro_v3';
const TACHOMETER_TICKS = 40;

export default function HomeScreen() {
  const [loaded, setLoaded] = useState(false);
  const [readiness, setReadiness] = useState<Readiness>('optimal');
  const [activeDayType, setActiveDayType] = useState<WorkoutDayType>('A_STRENGTH');
  const [exercises, setExercises] = useState<ExerciseState[]>(INITIAL_EXERCISES);
  const [history, setHistory] = useState<Record<string, DayLog>>({});

  // Estado del Tacómetro de Descanso (con Pausa y Reinicio)
  const defaultDuration = activeDayType === 'A_STRENGTH' ? 150 : 90;
  const [timerDuration, setTimerDuration] = useState(150);
  const [remainingSeconds, setRemainingSeconds] = useState(150);
  const [isRunning, setIsRunning] = useState(false);
  const [endTimestamp, setEndTimestamp] = useState<number | null>(null);

  // Modal inline para agregar ejercicio
  const [showAddForm, setShowAddForm] = useState(false);
  const [newExName, setNewExName] = useState('');
  const [newExWeighted, setNewExWeighted] = useState(false);
  const [newExWeight, setNewExWeight] = useState('0');
  const [newExMaxReps, setNewExMaxReps] = useState('12');

  const today = getDateKey(0);
  const yesterday = getDateKey(-1);

  const todayLog: DayLog = history[today] || {
    date: today,
    workoutQuality: 'none',
    proteinGrams: 0,
    repsLog: {},
  };

  // 1. Carga automática al abrir
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.exercises) setExercises(parsed.exercises);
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

  // 2. Autoguardado continuo en cada cambio
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (!loaded) return;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ exercises, history })
    ).catch(() => {});
  }, [exercises, history, loaded]);

  // 3. Motor del tacómetro (exacto incluso si sales a cambiar música)
  useEffect(() => {
    if (!isRunning || !endTimestamp) return;

    const tick = () => {
      const left = Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000));
      setRemainingSeconds(left);
      if (left === 0) {
        setIsRunning(false);
        setEndTimestamp(null);
      }
    };

    tick();
    const id = setInterval(tick, 250);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });

    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [isRunning, endTimestamp]);

  const handleToggleTimer = () => {
    if (isRunning) {
      // Pausar conservando los segundos exactos restantes
      const left = endTimestamp
        ? Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000))
        : remainingSeconds;
      setRemainingSeconds(left);
      setIsRunning(false);
      setEndTimestamp(null);
    } else {
      // Iniciar o reanudar desde donde quedó
      const startFrom = remainingSeconds > 0 ? remainingSeconds : timerDuration;
      setRemainingSeconds(startFrom);
      setEndTimestamp(Date.now() + startFrom * 1000);
      setIsRunning(true);
    }
  };

  const handleResetTimer = (customSec?: number) => {
    const target = customSec ?? defaultDuration;
    setIsRunning(false);
    setEndTimestamp(null);
    setTimerDuration(target);
    setRemainingSeconds(target);
  };

  const startFreshTimer = (seconds: number) => {
    setTimerDuration(seconds);
    setRemainingSeconds(seconds);
    setEndTimestamp(Date.now() + seconds * 1000);
    setIsRunning(true);
  };

  const switchDayType = (type: WorkoutDayType) => {
    setActiveDayType(type);
    if (!isRunning) {
      const dur = type === 'A_STRENGTH' ? 150 : 90;
      setTimerDuration(dur);
      setRemainingSeconds(dur);
    }
  };

  // Registro rápido de proteína
  const addProtein = async (grams: number) => {
    const nextGrams = Math.max(0, Number((todayLog.proteinGrams + grams).toFixed(1)));
    const updatedToday: DayLog = {
      ...todayLog,
      proteinGrams: nextGrams,
      lastProteinTimestamp: grams > 0 ? Date.now() : todayLog.lastProteinTimestamp,
    };
    const nextHistory = { ...history, [today]: updatedToday };
    setHistory(nextHistory);

    const habit = getHabitualWorkoutTime(nextHistory);
    await syncSmartNotifications({
      habitHour: habit.hour,
      habitMinute: habit.minute,
      hasHistory: habit.hasHistory,
      currentProtein: nextGrams,
      proteinGoal: PROTEIN_GOAL,
    });
  };

  // Ajuste táctil de repeticiones + arranque automático del descanso
  const adjustSetReps = (ex: ExerciseState, setIdx: number, delta: number) => {
    const currentSets = todayLog.repsLog?.[ex.id] || [
      ex.targetRepsToday,
      ex.targetRepsToday,
      ex.targetRepsToday,
    ];
    const updatedSets = [...currentSets];
    updatedSets[setIdx] = Math.max(0, (updatedSets[setIdx] ?? ex.targetRepsToday) + delta);

    const updatedToday: DayLog = {
      ...todayLog,
      repsLog: {
        ...(todayLog.repsLog || {}),
        [ex.id]: updatedSets,
      },
    };
    setHistory({ ...history, [today]: updatedToday });

    if (delta !== 0) {
      startFreshTimer(activeDayType === 'A_STRENGTH' ? 150 : 90);
    }
  };

  // Cerrar sesión del día y calcular progresión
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
    handleResetTimer();

    const habit = getHabitualWorkoutTime(nextHistory);
    await syncSmartNotifications({
      habitHour: habit.hour,
      habitMinute: habit.minute,
      hasHistory: habit.hasHistory,
      currentProtein: updatedToday.proteinGrams,
      proteinGoal: PROTEIN_GOAL,
    });

    Alert.alert(
      result.quality === 'outstanding'
        ? 'Sesión Sobresaliente (Cuadro Azul)'
        : 'Sesión Completada (Cuadro Verde)',
      result.summary
    );
  };

  const handleAddExercise = () => {
    const clean = newExName.trim();
    if (!clean) return;
    const maxR = Math.max(1, parseInt(newExMaxReps, 10) || 12);
    const minR = Math.max(1, Math.floor(maxR / 2));
    const w = newExWeighted ? Math.max(0, parseFloat(newExWeight) || 0) : 0;

    const created: ExerciseState = {
      id: `ex_${Date.now()}`,
      name: clean,
      dayType: activeDayType,
      weighted: newExWeighted,
      baseWeightKg: w,
      minReps: minR,
      maxReps: maxR,
      targetRepsToday: minR + 2,
      weeklySets: 0,
      unlocked: true,
    };
    setExercises([...exercises, created]);
    setNewExName('');
    setShowAddForm(false);
  };

  const acceptSmartSuggestion = (suggested: ExerciseState) => {
    setExercises([...exercises, suggested]);
  };

  // Últimos 30 días
  const last30Days = Array.from({ length: 30 }, (_, i) => {
    const offset = -(29 - i);
    const key = getDateKey(offset);
    return { key, isToday: offset === 0, log: history[key] };
  });

  const getWorkoutSquareStyle = (item: { isToday: boolean; log?: DayLog }) => {
    const q: WorkoutQuality = item.log?.workoutQuality || 'none';
    if (q === 'outstanding') return { backgroundColor: '#3B82F6' };
    if (q === 'completed') return { backgroundColor: '#10B981' };
    if (item.isToday) {
      return {
        backgroundColor: '#18181B',
        borderWidth: 1,
        borderColor: '#52525B',
      };
    }
    return { backgroundColor: 'rgba(239, 68, 68, 0.5)' };
  };

  const getProteinSquareColor = (grams?: number) => {
    if (!grams || grams <= 0) return '#27272A';
    if (grams >= PROTEIN_GOAL) return '#10B981';
    if (grams >= PROTEIN_GOAL * 0.6) return '#EAB308';
    return 'rgba(239, 68, 68, 0.65)';
  };

  const nowHour = new Date().getHours();
  const checkpoint = getExpectedProteinByHour(nowHour);
  const proteinBehind = todayLog.proteinGrams < checkpoint.expected;
  const proteinPct = Math.min(100, (todayLog.proteinGrams / PROTEIN_GOAL) * 100);
  const smartSuggestion = getSmartSuggestion(exercises);
  const habitTime = getHabitualWorkoutTime(history);
  const visibleExercises = exercises.filter((e) => e.dayType === activeDayType);

  // Cálculo de segmentos iluminados del tacómetro circular
  const progressRatio = timerDuration > 0 ? remainingSeconds / timerDuration : 0;
  const activeTicks = Math.round(progressRatio * TACHOMETER_TICKS);

  const getTachometerColor = (tickIndex: number) => {
    // Zona roja en los últimos segundos (estilo corte de RPM) o verde/azul en descanso activo
    if (remainingSeconds === 0) return '#10B981';
    if (tickIndex >= TACHOMETER_TICKS - 8) return '#EF4444';
    if (tickIndex >= TACHOMETER_TICKS - 16) return '#F59E0B';
    return '#3B82F6';
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>SISTEMA DE ENTRENAMIENTO Y NUTRICIÓN</Text>
            <Text style={styles.title}>Parque & Fuerza</Text>
          </View>
          <TouchableOpacity
            style={styles.bellBtn}
            onPress={async () => {
              const ok = await syncSmartNotifications({
                habitHour: habitTime.hour,
                habitMinute: habitTime.minute,
                hasHistory: habitTime.hasHistory,
                currentProtein: todayLog.proteinGrams,
                proteinGoal: PROTEIN_GOAL,
              });
              Alert.alert(
                ok ? 'Alertas Sincronizadas' : 'Sin permisos',
                ok
                  ? `Cortes de proteína activos + aviso 15 min antes de las ${String(
                      habitTime.hour
                    ).padStart(2, '0')}:${String(habitTime.minute).padStart(2, '0')}.`
                  : 'Habilita notificaciones en los ajustes de Android.'
              );
            }}
          >
            <Text style={styles.bellBtnText}>Alertas</Text>
          </TouchableOpacity>
        </View>

        {/* ============================================================ */}
        {/* ZONA 1: MODO DÍA A DÍA (PROTEÍNA + CONSISTENCIA 30 DÍAS)     */}
        {/* ============================================================ */}

        {/* 1. PILAR NUTRICIÓN DE PRIMERO */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Proteína Diaria</Text>
            <Text style={styles.tabularMetric}>
              {todayLog.proteinGrams} <Text style={styles.metricDim}>/ {PROTEIN_GOAL}g</Text>
            </Text>
          </View>

          <Text
            style={[
              styles.checkpointText,
              { color: proteinBehind ? '#F59E0B' : '#10B981' },
            ]}
          >
            {proteinBehind
              ? `Corte ${checkpoint.label}: vas bajo, suma una toma pronto.`
              : `Al día con el corte ${checkpoint.label}.`}
          </Text>

          <View style={styles.barBg}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${proteinPct}%`,
                  backgroundColor: getProteinSquareColor(todayLog.proteinGrams),
                },
              ]}
            />
          </View>

          <View style={styles.chipWrap}>
            {QUICK_PROTEIN_ITEMS.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.chip}
                onPress={() => addProtein(item.grams)}
              >
                <Text style={styles.chipText}>
                  +{item.grams}g {item.label}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.chip, styles.chipMuted]}
              onPress={() => addProtein(-todayLog.proteinGrams)}
            >
              <Text style={styles.chipMutedText}>Reiniciar</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. HABIT TRACKER DE SEGUNDO */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Consistencia (30 días)</Text>
            <View style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: '#3B82F6' }]} />
              <Text style={styles.legendText}>Top</Text>
              <View style={[styles.legendDot, { backgroundColor: '#10B981' }]} />
              <Text style={styles.legendText}>Ok</Text>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: 'rgba(239, 68, 68, 0.5)' },
                ]}
              />
              <Text style={styles.legendText}>Falta</Text>
            </View>
          </View>

          <View style={styles.grid}>
            {last30Days.map((item) => (
              <View
                key={`w_${item.key}`}
                style={[styles.square, getWorkoutSquareStyle(item)]}
              />
            ))}
          </View>

          <View style={[styles.rowBetween, { marginTop: 14 }]}>
            <Text style={styles.subLabel}>Proteína diaria (Meta 110g)</Text>
            <Text style={styles.subLabel}>Rojo / Amarillo / Verde</Text>
          </View>
          <View style={styles.grid}>
            {last30Days.map((item) => (
              <View
                key={`p_${item.key}`}
                style={[
                  styles.square,
                  { backgroundColor: getProteinSquareColor(item.log?.proteinGrams) },
                ]}
              />
            ))}
          </View>
        </View>

        {/* ============================================================ */}
        {/* ZONA 2: MODO ENTRENAMIENTO (TACÓMETRO + RUTINA JUNTOS)       */}
        {/* ============================================================ */}

        <View style={styles.modeDivider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerLabel}>MODO ENTRENAMIENTO</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* 3. RELOJ TACÓMETRO CIRCULAR CON PAUSA Y REINICIO */}
        <View style={styles.tachoCard}>
          <View style={styles.tachoGaugeWrapper}>
            {/* Marcas radiales circulares estilo tacómetro automotriz */}
            {Array.from({ length: TACHOMETER_TICKS }).map((_, idx) => {
              // Arco de 270 grados (de -135° a +135° como velocímetro/tacómetro real)
              const angleDeg = -135 + (idx / (TACHOMETER_TICKS - 1)) * 270;
              const isLit = idx < activeTicks;
              const isMajor = idx % 5 === 0;

              return (
                <View
                  key={idx}
                  style={[
                    styles.tickArm,
                    { transform: [{ rotate: `${angleDeg}deg` }] },
                  ]}
                >
                  <View
                    style={[
                      styles.tickMark,
                      isMajor && styles.tickMarkMajor,
                      {
                        backgroundColor: isLit
                          ? getTachometerColor(idx)
                          : '#27272A',
                      },
                    ]}
                  />
                </View>
              );
            })}

            {/* Esfera interior con lectura digital */}
            <View style={styles.tachoCenter}>
              <Text style={styles.tachoSubLabel}>
                {remainingSeconds === 0
                  ? 'LISTO PARA SERIE'
                  : isRunning
                  ? 'RECUPERANDO'
                  : 'DESCANSO'}
              </Text>
              <Text
                style={[
                  styles.tachoDigits,
                  remainingSeconds === 0 && { color: '#10B981' },
                ]}
              >
                {`${String(Math.floor(remainingSeconds / 60)).padStart(
                  2,
                  '0'
                )}:${String(remainingSeconds % 60).padStart(2, '0')}`}
              </Text>
              <Text style={styles.tachoRpmTag}>
                {activeDayType === 'A_STRENGTH' ? 'META 2:30 MIN' : 'META 1:30 MIN'}
              </Text>
            </View>
          </View>

          {/* Controles: Iniciar/Pausar y Reiniciar */}
          <View style={styles.tachoControls}>
            <TouchableOpacity
              style={[
                styles.tachoBtnPrimary,
                isRunning && styles.tachoBtnPause,
              ]}
              onPress={handleToggleTimer}
            >
              <Text
                style={[
                  styles.tachoBtnPrimaryText,
                  isRunning && { color: '#FAFAFA' },
                ]}
              >
                {isRunning
                  ? 'Pausar'
                  : remainingSeconds < timerDuration && remainingSeconds > 0
                  ? 'Reanudar'
                  : 'Iniciar'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.tachoBtnSecondary}
              onPress={() => handleResetTimer()}
            >
              <Text style={styles.tachoBtnSecondaryText}>Reiniciar</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 4. PLANEADOR Y REPETICIONES PEGADO AL RELOJ */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Planeador de Parque</Text>

          {/* Selector Día A vs Día B */}
          <View style={styles.segmentRow}>
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                activeDayType === 'A_STRENGTH' && styles.segmentActive,
              ]}
              onPress={() => switchDayType('A_STRENGTH')}
            >
              <Text
                style={[
                  styles.segmentText,
                  activeDayType === 'A_STRENGTH' && styles.segmentTextActive,
                ]}
              >
                Día A: Fuerza Lastrada
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                activeDayType === 'B_HABIT_CORE' && styles.segmentActive,
              ]}
              onPress={() => switchDayType('B_HABIT_CORE')}
            >
              <Text
                style={[
                  styles.segmentText,
                  activeDayType === 'B_HABIT_CORE' && styles.segmentTextActive,
                ]}
              >
                Día B: Hábito & Core
              </Text>
            </TouchableOpacity>
          </View>

          {/* Estado pre-entreno */}
          <View style={styles.segmentRow}>
            {(
              [
                { id: 'optimal', label: '100% Energía' },
                { id: 'tired', label: 'Cansado (-2kg)' },
                { id: 'exhausted', label: 'Fatiga (-3kg)' },
              ] as const
            ).map((opt) => (
              <TouchableOpacity
                key={opt.id}
                style={[
                  styles.readinessPill,
                  readiness === opt.id && styles.readinessPillActive,
                ]}
                onPress={() => setReadiness(opt.id)}
              >
                <Text
                  style={[
                    styles.readinessText,
                    readiness === opt.id && styles.readinessTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Propuesta inteligente del coach */}
          {smartSuggestion && (
            <View style={styles.suggestionBox}>
              <Text style={styles.suggestionTitle}>
                Progresión desbloqueada: {smartSuggestion.name}
              </Text>
              <Text style={styles.suggestionSub}>
                Tu fuerza en dominadas ya soporta reincorporar este ejercicio.
              </Text>
              <TouchableOpacity
                style={styles.suggestionBtn}
                onPress={() => acceptSmartSuggestion(smartSuggestion)}
              >
                <Text style={styles.suggestionBtnText}>Añadir a mi rutina</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Lista de ejercicios con Smart Defaults */}
          {visibleExercises.map((ex) => {
            const rec = getTodayRecommendation(ex, readiness);
            const currentSets = todayLog.repsLog?.[ex.id] || [
              ex.targetRepsToday,
              ex.targetRepsToday,
              ex.targetRepsToday,
            ];

            return (
              <View key={ex.id} style={styles.exerciseBlock}>
                <View style={styles.rowBetween}>
                  <Text style={styles.exerciseName}>{ex.name}</Text>
                  <Text style={styles.exerciseTag}>
                    {ex.weighted ? `${rec.weightKg} kg` : 'Corporal'} • {rec.rir}
                  </Text>
                </View>
                <Text style={styles.exerciseNote}>{rec.note}</Text>

                <View style={styles.setsContainer}>
                  {[0, 1, 2].map((idx) => (
                    <View key={idx} style={styles.setBox}>
                      <Text style={styles.setLabel}>S{idx + 1}</Text>
                      <Text style={styles.setValue}>{currentSets[idx]}</Text>
                      <View style={styles.stepperRow}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => adjustSetReps(ex, idx, -1)}
                        >
                          <Text style={styles.stepBtnText}>-</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => adjustSetReps(ex, idx, 1)}
                        >
                          <Text style={styles.stepBtnText}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            );
          })}

          {showAddForm ? (
            <View style={styles.addBox}>
              <TextInput
                style={styles.input}
                placeholder="Nombre del ejercicio..."
                placeholderTextColor="#71717A"
                value={newExName}
                onChangeText={setNewExName}
              />
              <View style={styles.segmentRow}>
                <TouchableOpacity
                  style={[styles.readinessPill, !newExWeighted && styles.readinessPillActive]}
                  onPress={() => setNewExWeighted(false)}
                >
                  <Text style={styles.readinessText}>Peso Corporal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.readinessPill, newExWeighted && styles.readinessPillActive]}
                  onPress={() => setNewExWeighted(true)}
                >
                  <Text style={styles.readinessText}>Con Lastre</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.segmentRow}>
                {newExWeighted && (
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    keyboardType="numeric"
                    placeholder="Kg"
                    placeholderTextColor="#71717A"
                    value={newExWeight}
                    onChangeText={setNewExWeight}
                  />
                )}
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  keyboardType="number-pad"
                  placeholder="Reps meta"
                  placeholderTextColor="#71717A"
                  value={newExMaxReps}
                  onChangeText={setNewExMaxReps}
                />
              </View>
              <View style={styles.segmentRow}>
                <TouchableOpacity
                  style={[styles.readinessPill, { flex: 1 }]}
                  onPress={() => setShowAddForm(false)}
                >
                  <Text style={styles.readinessText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.readinessPill,
                    { flex: 1, backgroundColor: '#FAFAFA' },
                  ]}
                  onPress={handleAddExercise}
                >
                  <Text style={{ color: '#09090B', fontWeight: '700', fontSize: 12 }}>
                    Guardar
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.addDashedBtn}
              onPress={() => setShowAddForm(true)}
            >
              <Text style={styles.addDashedText}>+ Añadir ejercicio</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.primaryCta} onPress={completeSession}>
            <Text style={styles.primaryCtaText}>Finalizar Sesión de Hoy</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#09090B' },
  scroll: { padding: 16, paddingBottom: 48 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 6,
  },
  eyebrow: { color: '#71717A', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#FAFAFA', fontSize: 24, fontWeight: '700', marginTop: 2 },
  bellBtn: {
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  bellBtnText: { color: '#E4E4E7', fontSize: 12, fontWeight: '600' },

  card: {
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  subLabel: { color: '#71717A', fontSize: 11, marginBottom: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 2 },
  legendText: { color: '#71717A', fontSize: 10, marginRight: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 10 },
  square: { width: 15, height: 15, borderRadius: 3 },

  tabularMetric: {
    color: '#FAFAFA',
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  metricDim: { color: '#71717A', fontWeight: '400' },
  checkpointText: { fontSize: 12, marginTop: 6, marginBottom: 10, fontWeight: '500' },
  barBg: { height: 8, backgroundColor: '#27272A', borderRadius: 4, overflow: 'hidden', marginBottom: 12 },
  barFill: { height: '100%', borderRadius: 4 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  chipText: { color: '#E4E4E7', fontSize: 12, fontWeight: '500' },
  chipMuted: { borderColor: 'transparent', backgroundColor: 'transparent' },
  chipMutedText: { color: '#71717A', fontSize: 12 },

  // Separador entre modo día a día y modo entrenamiento
  modeDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 10,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#27272A' },
  dividerLabel: {
    color: '#71717A',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },

  // Tacómetro circular de descanso
  tachoCard: {
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 14,
    paddingVertical: 20,
    paddingHorizontal: 16,
    marginBottom: 14,
    alignItems: 'center',
  },
  tachoGaugeWrapper: {
    width: 210,
    height: 210,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  tickArm: {
    position: 'absolute',
    width: 6,
    height: 210,
    alignItems: 'center',
  },
  tickMark: {
    width: 3,
    height: 11,
    borderRadius: 2,
  },
  tickMarkMajor: {
    width: 4,
    height: 16,
  },
  tachoCenter: {
    width: 156,
    height: 156,
    borderRadius: 78,
    backgroundColor: '#09090B',
    borderWidth: 1,
    borderColor: '#27272A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tachoSubLabel: {
    color: '#71717A',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  tachoDigits: {
    color: '#FAFAFA',
    fontSize: 38,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginVertical: 2,
  },
  tachoRpmTag: {
    color: '#3B82F6',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  tachoControls: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    width: '100%',
  },
  tachoBtnPrimary: {
    flex: 2,
    backgroundColor: '#FAFAFA',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  tachoBtnPause: {
    backgroundColor: '#27272A',
    borderWidth: 1,
    borderColor: '#3F3F46',
  },
  tachoBtnPrimaryText: {
    color: '#09090B',
    fontSize: 13,
    fontWeight: '700',
  },
  tachoBtnSecondary: {
    flex: 1,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  tachoBtnSecondaryText: {
    color: '#A1A1AA',
    fontSize: 13,
    fontWeight: '600',
  },

  segmentRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    alignItems: 'center',
  },
  segmentActive: { backgroundColor: '#FAFAFA', borderColor: '#FAFAFA' },
  segmentText: { color: '#A1A1AA', fontSize: 12, fontWeight: '600' },
  segmentTextActive: { color: '#09090B', fontWeight: '700' },

  readinessPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    alignItems: 'center',
  },
  readinessPillActive: { borderColor: '#3B82F6', backgroundColor: '#172554' },
  readinessText: { color: '#A1A1AA', fontSize: 11, fontWeight: '600' },
  readinessTextActive: { color: '#93C5FD' },

  suggestionBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#172554',
    borderWidth: 1,
    borderColor: '#1D4ED8',
  },
  suggestionTitle: { color: '#DBEAFE', fontSize: 13, fontWeight: '700' },
  suggestionSub: { color: '#93C5FD', fontSize: 11, marginTop: 2, marginBottom: 8 },
  suggestionBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#3B82F6',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  suggestionBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },

  exerciseBlock: {
    borderTopWidth: 1,
    borderTopColor: '#27272A',
    paddingTop: 14,
    marginTop: 14,
  },
  exerciseName: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  exerciseTag: { color: '#10B981', fontSize: 12, fontWeight: '600' },
  exerciseNote: { color: '#71717A', fontSize: 11, marginTop: 2, marginBottom: 10 },

  setsContainer: { flexDirection: 'row', gap: 8 },
  setBox: {
    flex: 1,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  setLabel: { color: '#71717A', fontSize: 10, fontWeight: '700' },
  setValue: {
    color: '#FAFAFA',
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginVertical: 4,
  },
  stepperRow: { flexDirection: 'row', gap: 8, width: '100%' },
  stepBtn: {
    flex: 1,
    backgroundColor: '#27272A',
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
  },
  stepBtnText: { color: '#FAFAFA', fontSize: 16, fontWeight: '700' },

  addBox: { marginTop: 14, padding: 12, backgroundColor: '#18181B', borderRadius: 8, gap: 8 },
  input: {
    backgroundColor: '#09090B',
    color: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 6,
    padding: 10,
    fontSize: 13,
  },
  addDashedBtn: {
    marginTop: 14,
    paddingVertical: 11,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#3F3F46',
    alignItems: 'center',
  },
  addDashedText: { color: '#A1A1AA', fontSize: 12, fontWeight: '600' },

  primaryCta: {
    marginTop: 14,
    backgroundColor: '#10B981',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryCtaText: { color: '#052E16', fontSize: 14, fontWeight: '700' },
});