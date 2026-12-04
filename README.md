# Parque & Fuerza — Calistenia Coach (Offline-First)

Aplicación móvil nativa (**100% offline**) diseñada para recomposición corporal mediante calistenia lastrada y control nutricional inteligente. Construida con React Native, Expo Router y TypeScript bajo principios de psicología UX (*Smart Defaults*, *Goal Gradient* y aversión a la pérdida).

---

## Características Principales

### 1. Planeador Inteligente de Entrenamiento
* **Alternancia automática de hábitos:** Divide el trabajo en **Día A (Fuerza Lastrada)** para dominadas y fondos, y **Día B (Hábito Activo & Core)** para flexiones y abdomen, permitiendo mantener el hábito diario de ir al parque sin sobrecargar el sistema nervioso ni los tendones.
* **Autorregulación por estado (*Readiness*):** Ajusta automáticamente el lastre sugerido del día según tu nivel de energía (100% Energía, Cansado `-2 kg`, Fatiga `-3 kg`) y define el margen de repeticiones en reserva (**RIR 1–3**).
* **Algoritmo de Doble Progresión:** Evalúa tus series completadas en el rango óptimo (6–12 repeticiones) y calcula de forma automática cuándo subir `+2 kg` de lastre o cuándo desbloquear ejercicios avanzados (*Chin-ups*, *Muscle-ups*).
* **Rutina dinámica:** Permite añadir o eliminar ejercicios directamente desde el teléfono sin necesidad de recompilar la aplicación.

### 2. Tacómetro de Descanso
* Cronómetro circular estilo tacómetro automotriz configurado en los tiempos óptimos respaldados por evidencia (**2:30 min** para compuestos lastrados y **1:30 min** para accesorios/core).
* Calcula el tiempo transcurrido contra el reloj interno del sistema (`Date.now()`), permitiendo minimizar la app (por ejemplo, para cambiar de música) sin perder precisión.
* Incluye arranque automático al registrar una serie, pausa y reinicio rápido.

### 3. Control Nutricional por Pulsos (Meta: 110g/día)
* Registro rápido de un toque adaptado a alimentos habituales (huevos, queso, carne/pollo, atún, café con leche).
* **Cortes horarios inteligentes:** Evalúa tu ingesta acumulada según la hora del día (09:30 AM, 12:30 PM, 04:30 PM y 08:30 PM) para asegurar pulsos proteicos cada 3–4 horas.

### 4. Habit Tracker (30 Días) y Alertas Adaptativas
* **Cuadrículas estilo GitHub:** Visualización de los últimos 30 días tanto para asistencia al parque (Azul: sesión sobresaliente, Verde: sesión cumplida, Rojo 50%: día sin entrenar) como para cumplimiento de proteína (Rojo, Amarillo, Verde).
* **Notificaciones locales (sin internet):** Aprende tu hora habitual de entrenamiento a partir de tu historial y programa avisos automáticos 15 minutos antes de salir, además de recordatorios si pasan más de 4 horas sin registrar proteína.
* **Autoguardado continuo:** Toda la información persiste localmente en el dispositivo mediante `AsyncStorage`.

---

## Estructura del Proyecto

```text
src/
├── app/
│   └── index.tsx        # Interfaz principal, tacómetro, trackers y controles táctiles
├── coachEngine.ts       # Lógica científica: doble progresión, RIR, cortes de proteína y horarios
└── notifications.ts     # Programación de alarmas locales en Android (expo-notifications)
```

---

## Desarrollo y Pruebas Rápidas

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Iniciar servidor de desarrollo (Expo Go / Web):**
   ```bash
   npx expo start
   ```
   Escanea el código QR desde la app **Expo Go** en tu celular (en la misma red Wi-Fi) para probar cambios en tiempo real.

---

## Compilación Local de APK (Android / Linux)

El proyecto está configurado para compilar de forma nativa en local evitando colas en la nube y apuntando exclusivamente a dispositivos móviles modernos (`arm64-v8a`) para reducir el tiempo de compilación a menos de 1 minuto.

### Requisitos previos (una sola vez)
* **Java JDK 17** (`jdk17-openjdk`)
* **Android SDK** (`platform-tools`, `platforms;android-35`, `build-tools;35.0.0`)
* Archivo `android/local.properties` apuntando a la ruta de tu SDK:
  ```properties
  sdk.dir=/opt/Proyectos/android-sdk
  ```

### Generar el `.apk` y dejarlo en la raíz
Ejecuta desde la carpeta del proyecto:

```bash
npm run build:apk
```

*(Si prefieres ejecutar el comando directo sin el script de `package.json`)*:
```bash
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a && cp app/build/outputs/apk/release/app-release.apk ../calistenia-coach.apk
```

El instalador listo para pasar al celular quedará disponible directamente en la raíz como **`calistenia-coach.apk`**.