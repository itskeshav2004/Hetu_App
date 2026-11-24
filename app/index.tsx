import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../src/store/auth.store';
import { usePrivacyStore } from '../src/store/privacy.store';
import { View, ActivityIndicator } from 'react-native';
import { Colors } from '../src/constants/colors';

/**
 * Root index — the first stop on every launch.
 * - Privacy policy not yet accepted on this device → /privacy-consent (nothing is loaded before that)
 * - Not logged in → /(auth)/login
 * - Logged in, onboarding incomplete → /(onboarding)/welcome
 * - Logged in, onboarding complete → /(tabs)/home
 */
export default function Index() {
  const router = useRouter();
  const { user, isLoading, initialize } = useAuthStore();
  const privacy = usePrivacyStore((s) => s.status);
  const loadPrivacy = usePrivacyStore((s) => s.load);

  useEffect(() => {
    loadPrivacy();
  }, []);

  // Restoring the session contacts our servers, so wait for the policy to be accepted
  useEffect(() => {
    if (privacy === 'accepted') initialize();
  }, [privacy]);

  useEffect(() => {
    if (privacy === 'unknown') return;
    if (privacy === 'required') {
      router.replace('/privacy-consent');
      return;
    }
    if (isLoading) return;
    if (!user) {
      router.replace('/(auth)/login');
    } else if (!user.onboarding_complete) {
      router.replace('/(onboarding)/welcome');
    } else {
      router.replace('/(tabs)/home');
    }
  }, [privacy, isLoading, user]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg.primary }}>
      <ActivityIndicator size="large" color={Colors.teal[500]} />
    </View>
  );
}
