import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PROTEIN_GOAL } from '../constants/nutritionAndTraining';
import { DayLog, WorkoutQuality } from '../types/fitness';
import { getDateKey } from '../utils/progressionEngine';

interface Props {
  history: Record<string, DayLog>;
}

export function HabitGrid30Days({ history }: Props) {
  const last30Days = Array.from({ length: 30 }, (_, i) => {
    const offset = -(29 - i);
    const key = getDateKey(offset);
    return { key, isToday: offset === 0, log: history[key] };
  });

  const getWorkoutStyle = (item: { isToday: boolean; log?: DayLog }) => {
    const q: WorkoutQuality = item.log?.workoutQuality || 'none';
    if (q === 'outstanding') return { backgroundColor: '#3B82F6' };
    if (q === 'completed') return { backgroundColor: '#10B981' };
    if (item.isToday) {
      return { backgroundColor: '#18181B', borderWidth: 1, borderColor: '#52525B' };
    }
    return { backgroundColor: 'rgba(239, 68, 68, 0.5)' };
  };

  const getProteinColor = (grams?: number) => {
    if (!grams || grams <= 0) return '#27272A';
    if (grams >= PROTEIN_GOAL) return '#10B981';
    if (grams >= PROTEIN_GOAL * 0.6) return '#EAB308';
    return 'rgba(239, 68, 68, 0.65)';
  };

  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <Text style={styles.title}>Consistencia (30 días)</Text>
        <View style={styles.legendRow}>
          <View style={[styles.dot, { backgroundColor: '#3B82F6' }]} />
          <Text style={styles.legendText}>Top</Text>
          <View style={[styles.dot, { backgroundColor: '#10B981' }]} />
          <Text style={styles.legendText}>Ok</Text>
          <View style={[styles.dot, { backgroundColor: 'rgba(239, 68, 68, 0.5)' }]} />
          <Text style={styles.legendText}>Falta</Text>
        </View>
      </View>

      <View style={styles.grid}>
        {last30Days.map((item) => (
          <View key={`w_${item.key}`} style={[styles.square, getWorkoutStyle(item)]} />
        ))}
      </View>

      <View style={[styles.rowBetween, { marginTop: 14 }]}>
        <Text style={styles.subLabel}>Proteína diaria (Meta {PROTEIN_GOAL}g)</Text>
        <Text style={styles.subLabel}>Rojo / Amarillo / Verde</Text>
      </View>
      <View style={styles.grid}>
        {last30Days.map((item) => (
          <View
            key={`p_${item.key}`}
            style={[
              styles.square,
              { backgroundColor: getProteinColor(item.log?.proteinGrams) },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  subLabel: { color: '#71717A', fontSize: 11 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 2 },
  legendText: { color: '#71717A', fontSize: 10, marginRight: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 10 },
  square: { width: 15, height: 15, borderRadius: 3 },
});