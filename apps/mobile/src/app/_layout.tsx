import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '@/lib/auth';
import { CompareProvider } from '@/lib/compare';
import { colors } from '@/lib/ui';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <CompareProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.navy },
              headerTintColor: colors.white,
              headerTitleStyle: { fontWeight: '700' },
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="index" options={{ title: 'Media Space', headerShown: true }} />
            <Stack.Screen name="board/[id]" options={{ title: 'Billboard', headerShown: true }} />
            <Stack.Screen name="compare" options={{ title: 'Compare boards', headerShown: true }} />
            <Stack.Screen name="auth" options={{ title: 'Account', headerShown: true, presentation: 'modal' }} />
            <Stack.Screen name="terms" options={{ title: 'Terms & Agreement', headerShown: true }} />
            <Stack.Screen name="dashboard" options={{ title: 'Dashboard', headerShown: true }} />
            <Stack.Screen name="list-board" options={{ title: 'List your billboard', headerShown: true }} />
            <Stack.Screen name="notifications" options={{ title: 'Notifications', headerShown: true }} />
            <Stack.Screen name="admin" options={{ title: 'Admin console', headerShown: true }} />
          </Stack>
        </CompareProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
