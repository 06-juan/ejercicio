import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFitness } from '../context/FitnessContext';

const TACHOMETER_TICKS = 40;

export function TachometerTimer() {
  const {
    activeDayType,
    timerDuration,
    remainingSeconds,
    isRunning,
    justFinishedRest,
    assistantMessage,
    activeExerciseName,
    activeSetNumber,
    activeTotalSets,
    clearAssistantMessage,
    startRestFromButton,
    togglePauseResume,
    resetTimer,
  } = useFitness();

  const progressRatio = timerDuration > 0 ? remainingSeconds / timerDuration : 0;
  const activeTicks = Math.round(progressRatio * TACHOMETER_TICKS);
  const elapsedTicks = TACHOMETER_TICKS - activeTicks;

  const getTickColor = (tickIndex: number) => {
    if (justFinishedRest || remainingSeconds === 0) return '#10B981';
    if (tickIndex >= TACHOMETER_TICKS - 8) return '#EF4444';
    if (tickIndex >= TACHOMETER_TICKS - 16) return '#F59E0B';
    return '#3B82F6';
  };

  const isFreshReady = !isRunning && !justFinishedRest && remainingSeconds === timerDuration;

  return (
    <View style={styles.card}>
      {assistantMessage && (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={clearAssistantMessage}
          style={styles.aiBanner}
        >
          <View style={styles.aiHeader}>
            <Text style={styles.aiBadge}>ASISTENTE DE SESIÓN</Text>
            <Text style={styles.aiDismiss}>Ocultar</Text>
          </View>
          <Text style={styles.aiText}>{assistantMessage}</Text>
        </TouchableOpacity>
      )}

      <Text style={styles.nextTargetPill} numberOfLines={1}>
        En curso: {activeExerciseName} · Serie {activeSetNumber}/{activeTotalSets}
      </Text>

      <View style={styles.gaugeWrapper}>
        {Array.from({ length: TACHOMETER_TICKS }).map((_, idx) => {
          const angleDeg = -135 + (idx / (TACHOMETER_TICKS - 1)) * 270;
          const isLit = justFinishedRest ? true : idx >= elapsedTicks;
          const isMajor = idx % 5 === 0;

          return (
            <View
              key={idx}
              style={[styles.tickArm, { transform: [{ rotate: `${angleDeg}deg` }] }]}
            >
              <View
                style={[
                  styles.tickMark,
                  isMajor && styles.tickMarkMajor,
                  { backgroundColor: isLit ? getTickColor(idx) : '#27272A' },
                ]}
              />
            </View>
          );
        })}

        <View style={styles.centerDial}>
          <Text style={styles.dialStatus}>
            {justFinishedRest
              ? '¡TIEMPO CUMPLIDO!'
              : isRunning
              ? 'RECUPERANDO'
              : isFreshReady
              ? 'LISTO PARA SERIE'
              : 'EN PAUSA'}
          </Text>
          <Text
            style={[
              styles.dialClock,
              justFinishedRest && { color: '#10B981' },
            ]}
          >
            {`${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(
              remainingSeconds % 60
            ).padStart(2, '0')}`}
          </Text>
          <Text style={styles.dialMeta}>
            {activeDayType === 'A_STRENGTH' ? 'ÓPTIMO 2:30 MIN' : 'ÓPTIMO 1:30 MIN'}
          </Text>
        </View>
      </View>

      <View style={styles.controlsRow}>
        {isFreshReady ? (
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={startRestFromButton}
          >
            <Text style={styles.btnPrimaryText}>Serie Lista · Iniciar Descanso</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.btnPrimary, isRunning && styles.btnPause]}
            onPress={togglePauseResume}
          >
            <Text
              style={[
                styles.btnPrimaryText,
                isRunning && { color: '#FAFAFA' },
              ]}
            >
              {isRunning ? 'Pausar' : 'Reanudar'}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.btnSecondary} onPress={resetTimer}>
          <Text style={styles.btnSecondaryText}>Reiniciar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    alignItems: 'center',
  },
  aiBanner: {
    width: '100%',
    backgroundColor: '#18181B',
    borderLeftWidth: 3,
    borderLeftColor: '#3B82F6',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  aiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  aiBadge: {
    color: '#60A5FA',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  aiDismiss: { color: '#71717A', fontSize: 10 },
  aiText: { color: '#E4E4E7', fontSize: 13, lineHeight: 18 },
  nextTargetPill: {
    color: '#A1A1AA',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 10,
  },
  gaugeWrapper: {
    width: 214,
    height: 214,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  tickArm: {
    position: 'absolute',
    width: 6,
    height: 214,
    alignItems: 'center',
  },
  tickMark: { width: 3, height: 11, borderRadius: 2 },
  tickMarkMajor: { width: 4, height: 16 },
  centerDial: {
    width: 158,
    height: 158,
    borderRadius: 79,
    backgroundColor: '#09090B',
    borderWidth: 1,
    borderColor: '#27272A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialStatus: {
    color: '#71717A',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  dialClock: {
    color: '#FAFAFA',
    fontSize: 38,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginVertical: 2,
  },
  dialMeta: {
    color: '#3B82F6',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    width: '100%',
  },
  btnPrimary: {
    flex: 2,
    backgroundColor: '#FAFAFA',
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnPause: {
    backgroundColor: '#27272A',
    borderWidth: 1,
    borderColor: '#3F3F46',
  },
  btnPrimaryText: { color: '#09090B', fontSize: 13, fontWeight: '700' },
  btnSecondary: {
    flex: 1,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnSecondaryText: { color: '#A1A1AA', fontSize: 13, fontWeight: '600' },
});
