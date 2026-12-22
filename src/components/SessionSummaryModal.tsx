import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SessionSummaryData } from '../types/fitness';

const SPARK_COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#EC4899', '#A855F7', '#FACC15'];
const SPARK_COUNT = 28;
const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

interface Props {
  summary: SessionSummaryData | null;
  onClose: () => void;
}

export function SessionSummaryModal({ summary, onClose }: Props) {
  const sparks = useMemo(
    () =>
      Array.from({ length: SPARK_COUNT }, (_, i) => ({
        id: i,
        startX: Math.random() * SCREEN_W,
        driftX: (Math.random() - 0.5) * 90,
        size: 6 + Math.random() * 6,
        color: SPARK_COLORS[i % SPARK_COLORS.length],
        delay: Math.random() * 350,
        duration: 1400 + Math.random() * 900,
      })),
    []
  );

  const animValues = useRef(sparks.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (!summary) return;
    animValues.forEach((v) => v.setValue(0));

    const animations = animValues.map((val, i) =>
      Animated.sequence([
        Animated.delay(sparks[i].delay),
        Animated.timing(val, {
          toValue: 1,
          duration: sparks[i].duration,
          useNativeDriver: true,
        }),
      ])
    );

    Animated.parallel(animations).start();
  }, [summary, animValues, sparks]);

  if (!summary) return null;

  const isOutstanding = summary.quality === 'outstanding';
  const restLabel = `${Math.floor(summary.nextRestSeconds / 60)}:${String(
    summary.nextRestSeconds % 60
  ).padStart(2, '0')} min`;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {/* Chispitas de colores */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {sparks.map((s, idx) => {
            const progress = animValues[idx];
            const translateY = progress.interpolate({
              inputRange: [0, 1],
              outputRange: [-20, SCREEN_H * 0.78],
            });
            const translateX = progress.interpolate({
              inputRange: [0, 1],
              outputRange: [s.startX, s.startX + s.driftX],
            });
            const rotate = progress.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', `${360 + s.id * 35}deg`],
            });
            const opacity = progress.interpolate({
              inputRange: [0, 0.12, 0.85, 1],
              outputRange: [0, 1, 1, 0],
            });

            return (
              <Animated.View
                key={s.id}
                style={[
                  styles.spark,
                  {
                    width: s.size,
                    height: s.size * 1.4,
                    backgroundColor: s.color,
                    opacity,
                    transform: [{ translateX }, { translateY }, { rotate }],
                  },
                ]}
              />
            );
          })}
        </View>

        <View style={styles.modalCard}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View
              style={[
                styles.badge,
                { backgroundColor: isOutstanding ? '#172554' : '#052E16' },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  { color: isOutstanding ? '#60A5FA' : '#34D399' },
                ]}
              >
                {isOutstanding
                  ? 'SESIÓN SOBRESALIENTE · CUADRO AZUL'
                  : 'SESIÓN COMPLETADA · CUADRO VERDE'}
              </Text>
            </View>

            <Text style={styles.title}>Resultados de Hoy</Text>
            <View style={styles.box}>
              {summary.notes.map((line, i) => (
                <Text key={i} style={styles.noteLine}>
                  • {line}
                </Text>
              ))}
            </View>

            <Text style={styles.title}>Entrenamiento de Mañana</Text>
            <View style={styles.tomorrowBox}>
              <View style={styles.rowBetween}>
                <Text style={styles.tomorrowDay}>
                  {summary.nextDayType === 'A_STRENGTH'
                    ? 'Día A: Fuerza Lastrada'
                    : 'Día B: Hábito & Core'}
                </Text>
                <Text style={styles.tomorrowRest}>Descanso {restLabel}</Text>
              </View>

              {summary.nextExercises.map((ex) => (
                <View key={ex.id} style={styles.nextExRow}>
                  <Text style={styles.nextExName}>{ex.name}</Text>
                  <Text style={styles.nextExMeta}>
                    {ex.targetSets}×{ex.targetRepsToday} reps
                    {ex.weighted ? ` · ${ex.baseWeightKg} kg` : ' · Corporal'}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>

          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>Continuar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 9, 11, 0.85)',
    justifyContent: 'center',
    padding: 18,
  },
  spark: {
    position: 'absolute',
    borderRadius: 2,
  },
  modalCard: {
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 16,
    padding: 18,
    maxHeight: '82%',
  },
  badge: {
    alignSelf: 'flex-start',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 6,
    marginBottom: 12,
  },
  badgeText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  title: { color: '#FAFAFA', fontSize: 16, fontWeight: '700', marginBottom: 8 },
  box: {
    backgroundColor: '#18181B',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    gap: 6,
  },
  noteLine: { color: '#E4E4E7', fontSize: 13, lineHeight: 18 },
  tomorrowBox: {
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  tomorrowDay: { color: '#10B981', fontSize: 13, fontWeight: '700' },
  tomorrowRest: { color: '#71717A', fontSize: 11, fontWeight: '600' },
  nextExRow: {
    borderTopWidth: 1,
    borderTopColor: '#27272A',
    paddingTop: 8,
    marginTop: 8,
  },
  nextExName: { color: '#FAFAFA', fontSize: 13, fontWeight: '600' },
  nextExMeta: { color: '#A1A1AA', fontSize: 12, marginTop: 2 },
  closeBtn: {
    backgroundColor: '#FAFAFA',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  closeBtnText: { color: '#09090B', fontSize: 14, fontWeight: '700' },
});
