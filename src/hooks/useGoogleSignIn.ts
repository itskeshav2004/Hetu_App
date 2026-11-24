import { useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/auth.store';
import { getErrorMessage } from '../utils/errors';

/**
 * "Continue with Google" for the sign-in and create-account screens: runs the browser
 * sign-in, then routes on to onboarding or home. Closing the browser leaves the user
 * where they were; a failure shows an alert.
 */
export function useGoogleSignIn() {
  const router = useRouter();
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);
  const [loading, setLoading] = useState(false);

  async function signInWithGoogle() {
    setLoading(true);
    try {
      const result = await loginWithGoogle();
      if (result.status === 'signed_in') {
        router.replace(result.user.onboarding_complete ? '/(tabs)/home' : '/(onboarding)/welcome');
      }
    } catch (err: unknown) {
      Alert.alert('Sign-in failed', getErrorMessage(err, "We couldn't sign you in with Google. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return { signInWithGoogle, googleLoading: loading };
}
