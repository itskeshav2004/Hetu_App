import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { ToastHost } from '../src/components/ui/Toast';
import { Colors } from '../src/constants/colors';
import '../src/services/cognito'; // configures Amplify Auth before any screen signs in

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({});

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      {/* Tracks the keyboard frame by frame, so inputs move with it. It detects the Android
          build's edge-to-edge mode by itself, so it needs no translucency settings. */}
      <KeyboardProvider>
        <View style={{ flex: 1, backgroundColor: Colors.bg.primary }}>
          <StatusBar style="light" backgroundColor={Colors.bg.primary} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.bg.primary } }}>
            <Stack.Screen name="index" />
            {/* No swipe-back: the policy has to be accepted to get any further */}
            <Stack.Screen name="privacy-consent" options={{ gestureEnabled: false }} />
            <Stack.Screen name="privacy-policy" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(onboarding)" />
            <Stack.Screen name="(tabs)" />
            {/* Pushed over the tabs: slides in, swipes back, and has the whole screen to itself */}
            <Stack.Screen
              name="conversation/[id]"
              options={{ animation: Platform.OS === 'android' ? 'slide_from_right' : 'default' }}
            />
          </Stack>
          <ToastHost />
        </View>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
