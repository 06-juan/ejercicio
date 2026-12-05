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
  PROTEIN_GOAL,
  QUICK_PROTEIN_ITEMS,
} from '../constants/nutritionAndTraining';
import { useFitness } from '../context/FitnessContext';

export default function NutritionTabScreen() {
  const insets = useSafeAreaInsets();
  const {
    history,
    todayLog,
    addProtein,
    intensity,
    setIntensity,
    syncAllNotifications,
  } = useFitness();

  // Reloj en tiempo real actualizado cada 15 segundos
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

  const checkpoint = getProteinCheckpointForTime(now);
  const missingForNow = Math.max(
    0,
    Number((checkpoint.expectedGrams - todayLog.proteinGrams).toFixed(1))
  );
  const isBehind = missingForNow > 0;
  const proteinPct = Math.min(100, (todayLog.proteinGrams / PROTEIN_GOAL) * 100);

  const getBarColor = (grams: number) => {
    if (grams >= PROTEIN_GOAL) return '#10B981';
    if (grams >= PROTEIN_GOAL * 0.6) return '#EAB308';
    return '#EF4444';
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: topSafePadding }]}
      >
        {/* ENCABEZADO LIMPIO CON RELOJ EN VIVO */}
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
              <Text style={styles.metricDim}>/ {PROTEIN_GOAL}g</Text>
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

          <Text style={styles.subTitle}>Ideas rápidas para sumar proteína:</Text>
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

        {/* HABIT TRACKER 30 DÍAS */}
        <HabitGrid30Days history={history} />

        {/* CONTROL DE INTENSIDAD DE NOTIFICACIONES (UBICADO ABAJO) */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.sectionTitle}>Frecuencia de Recordatorios</Text>
              <Text style={styles.subLabel}>
                {intensity === 'intense'
                  ? 'Modo Intenso: 1 alerta cada hora (07:00 AM – 09:00 PM)'
                  : 'Modo Moderado: 4 cortes clave al día'}
              </Text>
            </View>
          </View>

          <View style={styles.segmentRow}>
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                intensity === 'intense' && styles.segmentActive,
              ]}
              onPress={async () => {
                await setIntensity('intense');
                Alert.alert(
                  'Modo Intenso Activado',
                  'Recibirás notificaciones cada hora entre las 7:00 AM y las 9:00 PM.'
                );
              }}
            >
              <Text
                style={[
                  styles.segmentText,
                  intensity === 'intense' && styles.segmentTextActive,
                ]}
              >
                Intenso (Cada 1h)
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
                  'Modo Moderado Activado',
                  'Notificaciones ajustadas a 4 cortes principales del día.'
                );
              }}
            >
              <Text
                style={[
                  styles.segmentText,
                  intensity === 'moderate' && styles.segmentTextActive,
                ]}
              >
                Moderado (Cada 4h)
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
                  ? 'Notificaciones horarias y alarma de parque activas.'
                  : 'Activa los permisos de notificación en los ajustes de Android.'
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