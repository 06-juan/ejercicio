import * as Notifications from 'expo-notifications';
import { Platform, Vibration } from 'react-native';
import { NotificationIntensity } from '../types/fitness';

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

const HOURLY_INTENSE_SCHEDULE = [
  { hour: 7, expected: 15, msg: 'Arranca el día hidratándote y preparando tus huevos o proteína.' },
  { hour: 8, expected: 20, msg: '08:00 AM: Primer pulso proteico del día (meta: 20g).' },
  { hour: 9, expected: 25, msg: '09:00 AM: ¿Ya sumaste tus primeros 25g de proteína?' },
  { hour: 10, expected: 30, msg: '10:00 AM: No dejes pasar la mañana en blanco. Busca un snack proteico.' },
  { hour: 11, expected: 35, msg: '11:00 AM: Deberías rondar los 35g. Prepárate para el almuerzo.' },
  { hour: 12, expected: 50, msg: '12:00 PM: Hora del almuerzo fuerte (carne, pollo o atún). Meta: 50g.' },
  { hour: 13, expected: 55, msg: '01:00 PM: Si no has almorzado, prioriza 30g de proteína ahora.' },
  { hour: 14, expected: 65, msg: '02:00 PM: Mitad de la tarde. Revisa tu barra y mantén el ritmo hacia 110g.' },
  { hour: 15, expected: 70, msg: '03:00 PM: Sin gasolina no hay rendimiento en las barras. Meta: 70g.' },
  { hour: 16, expected: 80, msg: '04:00 PM: ¿Ya comiste algo en las últimas 3 horas? Meta: 80g.' },
  { hour: 17, expected: 85, msg: '05:00 PM: Hora clave de recuperación muscular. Apunta a 85g.' },
  { hour: 18, expected: 95, msg: '06:00 PM: Recta final del día. Te faltan pocos gramos para el verde.' },
  { hour: 19, expected: 100, msg: '07:00 PM: Prepara tu cena proteica (huevos, queso, carne o atún).' },
  { hour: 20, expected: 110, msg: '08:00 PM: Chequeo de cierre. Completa los 110g antes de dormir.' },
  { hour: 21, expected: 110, msg: '09:00 PM: Última llamada para asegurar tu cuadro verde de hoy.' },
];

export async function ensureNotificationChannels() {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('rest_alarm', {
      name: 'Alarma de Descanso',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
      sound: 'default',
    });

    await Notifications.setNotificationChannelAsync('habit_intense', {
      name: 'Recordatorios Horarios de Hábito',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }
  return true;
}

/**
 * Programa alarma exacta para cuando termine el descanso (suena incluso fuera de la app).
 */
export async function scheduleRestEndAlarm(
  secondsFromNow: number,
  exerciseName: string
): Promise<string | null> {
  if (secondsFromNow <= 0) return null;
  const ok = await ensureNotificationChannels();
  if (!ok) return null;

  return await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Descanso terminado — Siguiente serie',
      body: `Vuelve a la barra para ${exerciseName}. Mantén técnica limpia.`,
      sound: 'default',
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, Math.round(secondsFromNow)),
      channelId: 'rest_alarm',
    } as any,
  });
}

export async function cancelScheduledAlarm(notificationId: string | null) {
  if (!notificationId) return;
  await Notifications.cancelScheduledNotificationAsync(notificationId).catch(() => {});
}

/**
 * Señal sonora y táctil inmediata si el usuario está mirando la app al llegar a 00:00.
 */
export async function playForegroundRestFinishedAlert(exerciseName: string) {
  Vibration.vibrate([0, 450, 150, 450, 150, 600]);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Tiempo cumplido',
      body: `Listo para la siguiente serie de ${exerciseName}.`,
      sound: 'default',
    },
    trigger: null,
  }).catch(() => {});
}

/**
 * Programa recordatorios horarios intensos (o moderados) + aviso 15 min antes del parque.
 */
export async function syncHabitNotifications(params: {
  intensity: NotificationIntensity;
  habitHour: number;
  habitMinute: number;
  hasHistory: boolean;
}) {
  const ok = await ensureNotificationChannels();
  if (!ok) return false;

  await Notifications.cancelAllScheduledNotificationsAsync();

  const slots =
    params.intensity === 'intense'
      ? HOURLY_INTENSE_SCHEDULE
      : HOURLY_INTENSE_SCHEDULE.filter((s) => [8, 12, 16, 20].includes(s.hour));

  for (const slot of slots) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Proteína · Meta a esta hora: ${slot.expected}g`,
        body: slot.msg,
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: slot.hour,
        minute: 0,
        channelId: 'habit_intense',
      } as any,
    });
  }

  // Aviso 15 minutos antes de la hora habitual de entrenamiento
  let reminderMins = params.habitHour * 60 + params.habitMinute - 15;
  if (reminderMins < 0) reminderMins += 24 * 60;
  const rHour = Math.floor(reminderMins / 60);
  const rMin = reminderMins % 60;
  const habitStr = `${String(params.habitHour).padStart(2, '0')}:${String(
    params.habitMinute
  ).padStart(2, '0')}`;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Faltan 15 min para ir al parque',
      body: params.hasHistory
        ? `Ayer entrenabas alrededor de las ${habitStr}. No rompas la racha.`
        : 'Es tu hora de entrenar. Mantén vivo el hábito diario.',
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: rHour,
      minute: rMin,
      channelId: 'habit_intense',
    } as any,
  });

  return true;
}