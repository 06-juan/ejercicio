import React, { useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HabitGrid30Days } from '../components/HabitGrid30Days';
import {
  getProteinCheckpointForTime,
  QUICK_PROTEIN_ITEMS,
} from '../constants/nutritionAndTraining';
import { useFitness } from '../context/FitnessContext';

export default function NutritionTabScreen() {
  const insets = useSafeAreaInsets();
  const {
    bodyWeightKg,
    proteinGoal,
    updateBodyWeight,
    history,
    todayLog,
    addProtein,
    intensity,
    setIntensity,
    syncAllNotifications,
  } = useFitness();

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  const topSafePadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 12 : 16
  );

  const liveClockStr = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  const checkpoint = getProteinCheckpointForTime(now, proteinGoal);
  const missingForNow = Math.max(
    0,
    Number((checkpoint.expectedGrams - todayLog.proteinGrams).toFixed(1))
  );
  const isBehind = missingForNow > 0;
  const proteinPct = Math.min(100, (todayLog.proteinGrams / proteinGoal) * 100);

  const getBarColor = (grams: number) => {
    if (grams >= proteinGoal) return '#10B981';
    if (grams >= proteinGoal * 0.6) return '#EAB308';
    return '#EF4444';
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: topSafePadding }]}
      >
        {/* ENCABEZADO CON RELOJ REAL */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>CONTROL DIARIO · HORA ACTUAL</Text>
            <Text style={styles.title}>Nutrición & Hábitos</Text>
          </View>
          <View style={styles.clockPill}>
            <Text style={styles.clockText}>{liveClockStr}</Text>
          </View>
        </View>

        {/* TARJETA DE PROTEÍNA */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Proteína Acumulada</Text>
            <Text style={styles.tabularMetric}>
              {todayLog.proteinGrams}{' '}
              <Text style={styles.metricDim}>/ {proteinGoal}g</Text>
            </Text>
          </View>

          <Text
            style={[
              styles.statusLine,
              { color: isBehind ? '#F59E0B' : '#10B981' },
            ]}
          >
            {isBehind
              ? `Son las ${liveClockStr} · Meta a esta hora: ${checkpoint.expectedGrams}g (te faltan ${missingForNow}g).`
              : `Son las ${liveClockStr} · Vas al día (meta actual: ${checkpoint.expectedGrams}g).`}
          </Text>

          <View style={styles.barBg}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${proteinPct}%`,
                  backgroundColor: getBarColor(todayLog.proteinGrams),
                },
              ]}
            />
          </View>

          <Text style={styles.subTitle}>Comidas rápidas disponibles todo el día:</Text>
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
              style={[styles.chip, styles.chipReset]}
              onPress={() => addProtein(-todayLog.proteinGrams)}
            >
              <Text style={styles.chipResetText}>Reiniciar hoy</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* PESO CORPORAL → META DE PROTEÍNA AUTOMÁTICA */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.sectionTitle}>Peso Corporal Actual</Text>
              <Text style={styles.subLabel}>
                Ajusta automáticamente tu meta (1.75 g/kg = {proteinGoal}g)
              </Text>
            </View>
            <View style={styles.weightStepper}>
              <TouchableOpacity
                style={styles.weightBtn}
                onPress={() => updateBodyWeight(bodyWeightKg - 0.5)}
              >
                <Text style={styles.weightBtnText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.weightValue}>{bodyWeightKg.toFixed(1)} kg</Text>
              <TouchableOpacity
                style={styles.weightBtn}
                onPress={() => updateBodyWeight(bodyWeightKg + 0.5)}
              >
                <Text style={styles.weightBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* HABIT TRACKER 30 DÍAS */}
        <HabitGrid30Days history={history} proteinGoal={proteinGoal} />

        {/* CONTROL DE NOTIFICACIONES */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Alertas de Alimentación (8:00 AM – 8:30 PM)</Text>
          <Text style={styles.subLabel}>
            {intensity === 'intense'
              ? 'Modo Intenso: escala hasta cada 10 min si llevas horas sin registrar.'
              : 'Modo Moderado: 4 cortes clave dentro de tu horario despierto.'}
          </Text>

          <View style={styles.segmentRow}>
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                intensity === 'intense' && styles.segmentActive,
              ]}
              onPress={async () => {
                await setIntensity('intense');
                Alert.alert(
                  'Modo Intenso Activo',
                  'Alertas solo entre 8:00 AM y 8:30 PM, escalando hasta cada 10 min si olvidas comer.'
                );
              }}
            >
              <Text
                style={[
                  styles.segmentText,
                  intensity === 'intense' && styles.segmentTextActive,
                ]}
              >
                Intenso (Escala 10m)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.segmentBtn,
                intensity === 'moderate' && styles.segmentActive,
              ]}
              onPress={async () => {
                await setIntensity('moderate');
                Alert.alert(
                  'Modo Moderado Activo',
                  '4 recordatorios espaciados entre 8:30 AM y 8:00 PM.'
                );
              }}
            >
              <Text
                style={[
                  styles.segmentText,
                  intensity === 'moderate' && styles.segmentTextActive,
                ]}
              >
                Moderado (4 al día)
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.syncBtn}
            onPress={async () => {
              const ok = await syncAllNotifications();
              Alert.alert(
                ok ? 'Alarmas Sincronizadas' : 'Permiso requerido',
                ok
                  ? 'Notificaciones de comida (8:00 AM – 8:30 PM) y pantalla de bloqueo listas.'
                  : 'Activa notificaciones y alarmas exactas en los ajustes de Android.'
              );
            }}
          >
            <Text style={styles.syncBtnText}>Sincronizar Permisos de Alarma</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#09090B' },
  scroll: { paddingHorizontal: 16, paddingBottom: 32 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  eyebrow: { color: '#71717A', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#FAFAFA', fontSize: 22, fontWeight: '700', marginTop: 2 },
  clockPill: {
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  clockText: {
    color: '#FAFAFA',
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },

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
  subLabel: { color: '#71717A', fontSize: 11, marginTop: 2 },
  subTitle: { color: '#A1A1AA', fontSize: 12, fontWeight: '600', marginBottom: 8 },
  tabularMetric: {
    color: '#FAFAFA',
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  metricDim: { color: '#71717A', fontWeight: '400', fontSize: 14 },
  statusLine: { fontSize: 12, marginTop: 6, marginBottom: 10, fontWeight: '500' },
  barBg: {
    height: 10,
    backgroundColor: '#27272A',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 14,
  },
  barFill: { height: '100%', borderRadius: 5 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 7,
  },
  chipText: { color: '#E4E4E7', fontSize: 12, fontWeight: '500' },
  chipReset: { borderColor: 'transparent', backgroundColor: 'transparent' },
  chipResetText: { color: '#71717A', fontSize: 12 },

  weightStepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  weightBtn: {
    width: 30,
    height: 30,
    borderRadius: 7,
    backgroundColor: '#27272A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  weightBtnText: { color: '#FAFAFA', fontSize: 16, fontWeight: '700' },
  weightValue: {
    color: '#FAFAFA',
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    minWidth: 56,
    textAlign: 'center',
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
  syncBtn: {
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    alignItems: 'center',
  },
  syncBtnText: { color: '#A1A1AA', fontSize: 12, fontWeight: '600' },
});
