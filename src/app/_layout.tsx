import { Tabs, type ErrorBoundaryProps } from 'expo-router';
import { PlatformPressable } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { database } from '../db/database';
import { AppStatus } from '../features/app-status';
import { ReminderLifecycle } from '../features/reminders/reminder-lifecycle';
import { colors } from '../features/ui';

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <AppStatus
      title="Nie udało się otworzyć aplikacji"
      onRetry={() => void retry()}
    />
  );
}

export default function RootLayout() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void database.ready().then(
      () => {
        if (active) {
          setStatus('ready');
        }
      },
      (error: unknown) => {
        if (active) {
          console.error('Nie udało się otworzyć bazy danych.', error);
          setStatus('error');
        }
      },
    );

    return () => {
      active = false;
    };
  }, [attempt]);

  if (status === 'loading') {
    return <AppStatus title="Otwieranie bazy danych…" />;
  }

  if (status === 'error') {
    return (
      <AppStatus
        title="Nie udało się otworzyć bazy danych"
        onRetry={() => {
          setStatus('loading');
          setAttempt((previous) => previous + 1);
        }}
      />
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          tabBarStyle: { backgroundColor: colors.surface },
          tabBarActiveTintColor: colors.accent,
          tabBarActiveBackgroundColor: colors.selected,
          tabBarInactiveTintColor: colors.muted,
          tabBarIconStyle: { display: 'none' },
          tabBarLabelStyle: { fontSize: 13, fontWeight: '700' },
          tabBarItemStyle: { minHeight: 48 },
          tabBarButton: ({ style, ...props }) => (
            <PlatformPressable {...props} style={[style, { justifyContent: 'center' }]} />
          ),
          tabBarLabelPosition: 'below-icon',
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Dzisiaj' }} />
        <Tabs.Screen name="trening" options={{ title: 'Trening', headerShown: false }} />
        <Tabs.Screen name="postac" options={{ title: 'Postać', headerShown: false }} />
        <Tabs.Screen name="ustawienia" options={{ title: 'Ustawienia', headerShown: false }} />
      </Tabs>
      <ReminderLifecycle />
    </>
  );
}
