import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../src/store/auth.store';
import { AuthScreen } from '../../src/components/auth/AuthScreen';
import { GoogleButton } from '../../src/components/auth/GoogleButton';
import { Colors } from '../../src/constants/colors';
import { FontSize, FontWeight, Spacing } from '../../src/constants/layout';
import { getErrorMessage } from '../../src/utils/errors';
import { openPrivacyPolicy } from '../../src/utils/privacy';

/**
 * The only way in: "Continue with Google" signs in existing users and creates the account of new ones.
 * The user has to agree to the privacy policy first, before any data is collected.
 */
export default function LoginScreen() {
  const router = useRouter();
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);

  async function handleGoogle() {
    if (!agreed) return;
    setLoading(true);
    try {
      const result = await loginWithGoogle();
      if (result.status === 'signed_in') {
        router.replace(result.user.onboarding_complete ? '/(tabs)/home' : '/(onboarding)/welcome');
      }
      // 'cancelled': the user closed the browser, so stay on this screen
    } catch (err: unknown) {
      Alert.alert('Sign-in failed', getErrorMessage(err, "We couldn't sign you in with Google. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen title="Welcome to Hetu" subtitle="Sign in or create your account">
      <TouchableOpacity
        style={styles.consentRow}
        onPress={() => setAgreed((v) => !v)}
        activeOpacity={0.8}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
      >
        <Ionicons
          name={agreed ? 'checkbox' : 'square-outline'}
          size={24}
          color={agreed ? Colors.teal[400] : Colors.text.tertiary}
        />
        <Text style={styles.consentText}>
          I have read and agree to the{' '}
          <Text style={styles.link} onPress={openPrivacyPolicy} accessibilityRole="link">
            Privacy Policy
          </Text>
          , including that my profile and conversations are processed by AI service providers to
          generate Hetu's replies.
        </Text>
      </TouchableOpacity>

      <View style={styles.buttonWrap}>
        <GoogleButton onPress={handleGoogle} loading={loading} disabled={!agreed} />
      </View>
      <Text style={styles.note}>New to Hetu? Continuing with Google creates your account.</Text>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  consentText: {
    flex: 1,
    color: Colors.text.secondary,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
  link: {
    color: Colors.teal[400],
    fontWeight: FontWeight.semibold,
    textDecorationLine: 'underline',
  },
  buttonWrap: { marginTop: Spacing.xs },
  note: {
    color: Colors.text.tertiary,
    fontSize: FontSize.sm,
    textAlign: 'center',
    marginTop: Spacing.md,
  },
});
