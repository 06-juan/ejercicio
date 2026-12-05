import React, { useState } from 'react';
import {
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TachometerTimer } from '../components/TachometerTimer';
import { useFitness } from '../context/FitnessContext';
import {
  getSmartSuggestion,
  getTodayRecommendation,
} from '../utils/progressionEngine';

export default function WorkoutTabScreen() {
  const insets = useSafeAreaInsets();
  const {
    readiness,
    setReadiness,
    activeDayType,
    switchDayType,
    exercises,
    todayLog,
    adjustSetReps,
    addCustomExercise,
    acceptSmartSuggestion,
    completeSession,
  } = useFitness();

  const [showAddForm, setShowAddForm] = useState(false);
  const [newExName, setNewExName] = useState('');
  const [newExWeighted, setNewExWeighted] = useState(false);
  const [newExWeight, setNewExWeight] = useState('0');
  const [newExMaxReps, setNewExMaxReps] = useState('12');

  const topSafePadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 12 : 16
  );

  const visibleExercises = exercises.filter((e) => e.dayType === activeDayType);
  const smartSuggestion = getSmartSuggestion(exercises);

  const handleSaveExercise = () => {
    if (!newExName.trim()) return;
    addCustomExercise(
      newExName,
      newExWeighted,
      Math.max(0, parseFloat(newExWeight) || 0),
      Math.max(1, parseInt(newExMaxReps, 10) || 12)
    );
    setNewExName('');
    setShowAddForm(false);
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: topSafePadding }]}
      >
        {/* ENCABEZADO */}
        <View style={styles.header}>
          <Text style={styles.eyebrow}>MODO PARQUE · DOBLE PROGRESIÓN</Text>
          <Text style={styles.title}>Sesión de Entrenamiento</Text>
        </View>

        {/* TACÓMETRO CIRCULAR CON ASISTENTE IA */}
        <TachometerTimer />

        {/* PLANEADOR DE RUTINA */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Planeador del Día</Text>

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

          {smartSuggestion && (
            <View style={styles.suggestionBox}>
              <Text style={styles.suggestionTitle}>
                Progresión desbloqueada: {smartSuggestion.name}
              </Text>
              <Text style={styles.suggestionSub}>
                Tu fuerza en dominadas ya soporta reincorporar este movimiento.
              </Text>
              <TouchableOpacity
                style={styles.suggestionBtn}
                onPress={() => acceptSmartSuggestion(smartSuggestion)}
              >
                <Text style={styles.suggestionBtnText}>Añadir a mi rutina</Text>
              </TouchableOpacity>
            </View>
          )}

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
                    {ex.weighted ? `${rec.weightKg} kg` : 'Corporal'} · {rec.rir}
                  </Text>
                </View>
                <Text style={styles.exerciseNote}>{rec.note}</Text>

                <View style={styles.setsContainer}>
                  {[0, 1, 2].map((idx) => (
                    <View key={idx} style={styles.setBox}>
                      <Text style={styles.setLabel}>SERIE {idx + 1}</Text>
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
                  style={[
                    styles.readinessPill,
                    !newExWeighted && styles.readinessPillActive,
                  ]}
                  onPress={() => setNewExWeighted(false)}
                >
                  <Text style={styles.readinessText}>Peso Corporal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.readinessPill,
                    newExWeighted && styles.readinessPillActive,
                  ]}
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
                  onPress={handleSaveExercise}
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#09090B' },
  scroll: { paddingHorizontal: 16, paddingBottom: 32 },
  header: { marginBottom: 14 },
  eyebrow: { color: '#71717A', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#FAFAFA', fontSize: 22, fontWeight: '700', marginTop: 2 },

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
  setLabel: { color: '#71717A', fontSize: 9, fontWeight: '700' },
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

  addBox: {
    marginTop: 14,
    padding: 12,
    backgroundColor: '#18181B',
    borderRadius: 8,
    gap: 8,
  },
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