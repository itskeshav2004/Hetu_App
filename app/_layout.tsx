import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { keyboardRoot } from '../src/hooks/useKeyboardOverlap';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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
      {/* The reference for useKeyboardOverlap: it measures screens against this view's bottom */}
      <View
        ref={keyboardRoot.ref}
        collapsable={false}
        style={{ flex: 1 }}
        onLayout={(e) => {
          keyboardRoot.height = e.nativeEvent.layout.height;
        }}
      >
        <StatusBar style="light" backgroundColor={Colors.bg.primary} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.bg.primary } }}>
          <Stack.Screen name="index" />
          {/* No swipe-back: the policy has to be accepted to get any further */}
          <Stack.Screen name="privacy-consent" options={{ gestureEnabled: false }} />
          <Stack.Screen name="privacy-policy" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(onboarding)" />
          <Stack.Screen name="(tabs)" />
        </Stack>
      </View>
    </SafeAreaProvider>
  );
}
