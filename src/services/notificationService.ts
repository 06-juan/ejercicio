import * as Notifications from 'expo-notifications';
import { Platform, Vibration } from 'react-native';
import { NotificationIntensity } from '../types/fitness';

export const REST_CHANNEL_ID = 'rest_alarm_v2';
export const FOOD_CHANNEL_ID = 'food_alerts_v2';
const REST_ALARM_PREFIX = 'rest_alarm_';

Notifications.setNotificationHandler({
  handleNotification: async () =>
    ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      priority: Notifications.AndroidNotificationPriority.MAX,
    } as any),
});

export async function ensureNotificationChannels(): Promise<boolean> {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(REST_CHANNEL_ID, {
      name: 'Alarma de Cronómetro',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 180, 400, 180, 500],
      sound: 'rest_chime.wav',
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      bypassDnd: true,
      showBadge: false,
    });

    await Notifications.setNotificationChannelAsync(FOOD_CHANNEL_ID, {
      name: 'Recordatorios de Alimentación',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      sound: 'default',
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      showBadge: false,
    });
  }
  return true;
}

/**
 * Mantiene visible únicamente la última notificación en la bandeja (sin acumular).
 */
export async function keepOnlyLatestPresentedNotification(keepIdentifier?: string) {
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    if (presented.length <= 1 && !keepIdentifier) return;

    const sorted = [...presented].sort((a, b) => (b.date || 0) - (a.date || 0));
    const idToKeep = keepIdentifier || sorted[0]?.request.identifier;

    for (const item of presented) {
      if (item.request.identifier !== idToKeep) {
        await Notifications.dismissNotificationAsync(item.request.identifier).catch(() => {});
      }
    }
  } catch {
    // Silencioso en plataformas sin soporte
  }
}

/**
 * Programa alarma exacta del cronómetro con sonido propio incluso con pantalla apagada.
 */
export async function scheduleRestEndAlarm(
  secondsFromNow: number,
  exerciseName: string
): Promise<string | null> {
  if (secondsFromNow <= 0) return null;
  const ok = await ensureNotificationChannels();
  if (!ok) return null;

  const fireDate = new Date(Date.now() + Math.max(1, Math.round(secondsFromNow)) * 1000);
  const identifier = `${REST_ALARM_PREFIX}${Date.now()}`;

  await Notifications.scheduleNotificationAsync({
    identifier,
    content: {
      title: 'Descanso terminado — A la barra',
      body: `Siguiente serie de ${exerciseName}. Mantén técnica limpia.`,
      sound: 'rest_chime.wav',
      sticky: false,
      autoDismiss: true,
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: fireDate,
      channelId: REST_CHANNEL_ID,
    } as any,
  });

  return identifier;
}

export async function cancelScheduledAlarm(notificationId: string | null) {
  if (!notificationId) return;
  await Notifications.cancelScheduledNotificationAsync(notificationId).catch(() => {});
}

/**
 * Alerta inmediata con sonido propio y vibración si estás viendo la app al terminar el descanso.
 */
export async function playForegroundRestFinishedAlert(exerciseName: string) {
  Vibration.vibrate([0, 400, 150, 400, 150, 500]);
  await Notifications.dismissAllNotificationsAsync().catch(() => {});

  await Notifications.scheduleNotificationAsync({
    identifier: `${REST_ALARM_PREFIX}fg_${Date.now()}`,
    content: {
      title: 'Tiempo cumplido',
      body: `Listo para la siguiente serie de ${exerciseName}.`,
      sound: 'rest_chime.wav',
      sticky: false,
      autoDismiss: true,
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: {
      channelId: REST_CHANNEL_ID,
    } as any,
  }).catch(() => {});
}

function isWithinFoodWindow(d: Date): boolean {
  const mins = d.getHours() * 60 + d.getMinutes();
  return mins >= 8 * 60 && mins <= 20 * 60 + 30;
}

function buildFoodMessage(hour: number, proteinGoal: number, currentProtein: number, urgent: boolean) {
  const missing = Math.max(0, Math.round(proteinGoal - currentProtein));
  if (urgent) {
    return {
      title: `Llevas horas sin proteína (faltan ${missing}g)`,
      body: 'Busca ahora 1 huevo, queso, yogur griego, atún o un vaso de leche.',
    };
  }
  if (hour < 11) {
    return {
      title: 'Pulso de proteína · Mañana',
      body: `Meta diaria: ${proteinGoal}g (llevas ${currentProtein}g). Suma huevos, queso o leche.`,
    };
  }
  if (hour < 15) {
    return {
      title: 'Hora de comida fuerte',
      body: `Te faltan ${missing}g para hoy. Prioriza pollo, carne, atún o sardinas.`,
    };
  }
  if (hour < 18) {
    return {
      title: 'Merienda proteica de la tarde',
      body: `Llevas ${currentProtein}/${proteinGoal}g. Un yogur griego, jamón o maní te mantienen al día.`,
    };
  }
  return {
    title: 'Cierre de proteína antes de las 8:30 PM',
    body: `Te faltan ${missing}g para cerrar el cuadro verde de hoy.`,
  };
}

/**
 * Cancela únicamente alertas de comida/hábito sin interrumpir una alarma de descanso activa.
 */
async function cancelNonRestNotifications() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const item of scheduled) {
    if (!item.identifier.startsWith(REST_ALARM_PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
    }
  }
}

/**
 * Programa recordatorios exactos entre 08:00 AM y 08:30 PM.
 * En modo Intenso, si pasan 3+ horas sin registrar comida, escala hasta cada 10 minutos.
 */
export async function syncFoodAndHabitNotifications(params: {
  intensity: NotificationIntensity;
  habitHour: number;
  habitMinute: number;
  hasHistory: boolean;
  currentProtein: number;
  proteinGoal: number;
  lastProteinTimestamp?: number;
}): Promise<boolean> {
  const ok = await ensureNotificationChannels();
  if (!ok) return false;

  await cancelNonRestNotifications();

  const now = new Date();
  const nowMs = now.getTime();
  const minScheduleMs = nowMs + 60 * 1000; // Nunca programar en el pasado ni al instante

  const endToday = new Date(now);
  endToday.setHours(20, 30, 0, 0);

  const startToday = new Date(now);
  startToday.setHours(8, 0, 0, 0);

  const foodTimestamps: { date: Date; urgent: boolean }[] = [];

  // 1. Alertas de comida para HOY (solo si aún no se cumple la meta diaria)
  if (params.currentProtein < params.proteinGoal && nowMs < endToday.getTime()) {
    if (params.intensity === 'intense') {
      const baseMs =
        params.lastProteinTimestamp && params.lastProteinTimestamp >= startToday.getTime()
          ? params.lastProteinTimestamp
          : Math.max(startToday.getTime(), nowMs - 60 * 60 * 1000);

      // Escalonamiento progresivo: +60m, +120m, +150m, +180m y luego cada 10 min hasta 20:30
      const offsetsMin: { min: number; urgent: boolean }[] = [
        { min: 60, urgent: false },
        { min: 120, urgent: false },
        { min: 150, urgent: false },
        { min: 180, urgent: true },
      ];
      for (let m = 190; m <= 750; m += 10) {
        offsetsMin.push({ min: m, urgent: true });
      }

      for (const step of offsetsMin) {
        if (foodTimestamps.length >= 24) break;
        const candidate = new Date(baseMs + step.min * 60 * 1000);
        if (candidate.getTime() >= minScheduleMs && isWithinFoodWindow(candidate)) {
          foodTimestamps.push({ date: candidate, urgent: step.urgent });
        }
      }
    } else {
      // Modo moderado: 4 cortes fijos estrictos dentro de 08:00 - 20:30
      const fixedSlots = [
        { h: 8, m: 30 },
        { h: 12, m: 30 },
        { h: 16, m: 30 },
        { h: 20, m: 0 },
      ];
      for (const s of fixedSlots) {
        const candidate = new Date(now);
        candidate.setHours(s.h, s.m, 0, 0);
        if (candidate.getTime() >= minScheduleMs && isWithinFoodWindow(candidate)) {
          foodTimestamps.push({ date: candidate, urgent: false });
        }
      }
    }
  }

  // 2. Arranque garantizado MAÑANA desde las 08:00 AM (sin nada antes de las 8:00 AM)
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowSlots =
    params.intensity === 'intense'
      ? [
          { h: 8, m: 0, urgent: false },
          { h: 9, m: 0, urgent: false },
          { h: 10, m: 0, urgent: false },
          { h: 10, m: 30, urgent: false },
          { h: 11, m: 0, urgent: true },
          { h: 11, m: 10, urgent: true },
          { h: 11, m: 20, urgent: true },
          { h: 11, m: 30, urgent: true },
          { h: 12, m: 30, urgent: true },
          { h: 16, m: 30, urgent: true },
          { h: 19, m: 30, urgent: true },
        ]
      : [
          { h: 8, m: 30, urgent: false },
          { h: 12, m: 30, urgent: false },
          { h: 16, m: 30, urgent: false },
          { h: 20, m: 0, urgent: false },
        ];

  for (const s of tomorrowSlots) {
    const d = new Date(tomorrow);
    d.setHours(s.h, s.m, 0, 0);
    if (isWithinFoodWindow(d)) {
      foodTimestamps.push({ date: d, urgent: s.urgent });
    }
  }

  // Programar cada fecha exacta
  for (let i = 0; i < foodTimestamps.length; i++) {
    const slot = foodTimestamps[i];
    const isTomorrow = slot.date.getDate() !== now.getDate();
    const copy = buildFoodMessage(
      slot.date.getHours(),
      params.proteinGoal,
      isTomorrow ? 0 : params.currentProtein,
      slot.urgent
    );

    await Notifications.scheduleNotificationAsync({
      identifier: `food_slot_${i}_${slot.date.getTime()}`,
      content: {
        title: copy.title,
        body: copy.body,
        sound: 'default',
        sticky: false,
        autoDismiss: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: slot.date,
        channelId: FOOD_CHANNEL_ID,
      } as any,
    });
  }

  // 3. Aviso 15 minutos antes de la hora habitual del parque (independiente de la comida)
  let reminderMins = params.habitHour * 60 + params.habitMinute - 15;
  if (reminderMins < 0) reminderMins += 24 * 60;
  const rHour = Math.floor(reminderMins / 60);
  const rMin = reminderMins % 60;

  const parkDate = new Date(now);
  parkDate.setHours(rHour, rMin, 0, 0);
  if (parkDate.getTime() < minScheduleMs) {
    parkDate.setDate(parkDate.getDate() + 1);
  }

  const habitStr = `${String(params.habitHour).padStart(2, '0')}:${String(
    params.habitMinute
  ).padStart(2, '0')}`;

  await Notifications.scheduleNotificationAsync({
    identifier: `park_reminder_${parkDate.getTime()}`,
    content: {
      title: 'Faltan 15 min para el parque',
      body: params.hasHistory
        ? `Tu hora habitual es ${habitStr}. Mantén viva tu racha.`
        : 'Es tu hora de entrenar. Sostén el hábito diario.',
      sound: 'default',
      sticky: false,
      autoDismiss: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: parkDate,
      channelId: FOOD_CHANNEL_ID,
    } as any,
  });

  return true;
}
