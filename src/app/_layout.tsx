import { Tabs } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FitnessProvider } from '../context/FitnessContext';

function NutritionTabIcon({ color }: { color: string }) {
  return (
    <View style={iconStyles.barsContainer}>
      <View style={[iconStyles.bar, { height: 9, backgroundColor: color }]} />
      <View style={[iconStyles.bar, { height: 16, backgroundColor: color }]} />
      <View style={[iconStyles.bar, { height: 12, backgroundColor: color }]} />
    </View>
  );
}

function WorkoutTabIcon({ color }: { color: string }) {
  return (
    <View style={iconStyles.barbellContainer}>
      <View style={[iconStyles.plateSmall, { backgroundColor: color }]} />
      <View style={[iconStyles.plateLarge, { backgroundColor: color }]} />
      <View style={[iconStyles.shaft, { backgroundColor: color }]} />
      <View style={[iconStyles.plateLarge, { backgroundColor: color }]} />
      <View style={[iconStyles.plateSmall, { backgroundColor: color }]} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <FitnessProvider>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarStyle: {
              backgroundColor: '#09090B',
              borderTopColor: '#27272A',
              height: 62,
              paddingBottom: 8,
              paddingTop: 6,
            },
            tabBarActiveTintColor: '#10B981',
            tabBarInactiveTintColor: '#71717A',
            tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: 'Nutrición & Hábitos',
              tabBarIcon: ({ color }) => <NutritionTabIcon color={color} />,
            }}
          />
          <Tabs.Screen
            name="workout"
            options={{
              title: 'Entrenamiento',
              tabBarIcon: ({ color }) => <WorkoutTabIcon color={color} />,
            }}
          />
          <Tabs.Screen
            name="explore"
            options={{
              href: null,
            }}
          />
        </Tabs>
      </FitnessProvider>
    </SafeAreaProvider>
  );
}

const iconStyles = StyleSheet.create({
  barsContainer: {
    width: 24,
    height: 20,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 3,
    paddingBottom: 2,
  },
  bar: {
    width: 4,
    borderRadius: 1.5,
  },
  barbellContainer: {
    width: 26,
    height: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1.5,
  },
  plateSmall: {
    width: 2.5,
    height: 10,
    borderRadius: 1,
  },
  plateLarge: {
    width: 3,
    height: 15,
    borderRadius: 1,
  },
  shaft: {
    width: 8,
    height: 2.5,
  },
});