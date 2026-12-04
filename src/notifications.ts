import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () =>
    ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    } as any),
});

export async function syncSmartNotifications(params: {
  habitHour: number;
  habitMinute: number;
  hasHistory: boolean;
  currentProtein: number;
  proteinGoal: number;
}) {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('coach_pro', {
      name: 'Entrenamiento y Nutrición',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  await Notifications.cancelAllScheduledNotificationsAsync();

  // 1. Alerta dinámica a +4 horas si aún no completas los 110g de proteína
  if (params.currentProtein < params.proteinGoal) {
    const remaining = Math.round(params.proteinGoal - params.currentProtein);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '4 horas sin registrar proteína',
        body: `Llevas ${params.currentProtein}g. Te faltan ${remaining}g para mantener la síntesis muscular hoy.`,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 4 * 3600,
      } as any,
    });
  }

  // 2. Cortes horarios inteligentes de proteína
  const proteinCheckpoints = [
    {
      hour: 9,
      minute: 30,
      title: 'Pulso proteico 1 (Meta: 30g)',
      body: 'Inicia el día con tus huevos, queso y V60 para activar síntesis muscular.',
    },
    {
      hour: 12,
      minute: 30,
      title: 'Corte de mediodía (Meta: 50g)',
      body: 'A esta hora deberías llevar ~50g de proteína acumulados. Revisa tu barra.',
    },
    {
      hour: 19,
      minute: 30,
      title: 'Cierre nutricional (Meta: 110g)',
      body: 'No pierdas el cuadro verde de proteína de hoy. Completa tu última toma.',
    },
  ];

  for (const cp of proteinCheckpoints) {
    await Notifications.scheduleNotificationAsync({
      content: { title: cp.title, body: cp.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: cp.hour,
        minute: cp.minute,
      } as any,
    });
  }

  // 3. Alerta 15 minutos antes de tu hora habitual de ir al parque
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
        ? `Ayer entrenabas alrededor de las ${habitStr}. Son solo 20 min para mantener tu racha.`
        : 'Es hora de ir al parque. Mantén vivo el hábito diario.',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: rHour,
      minute: rMin,
    } as any,
  });

  return true;
}