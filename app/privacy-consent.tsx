import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../src/components/ui/Button';
import { Checkbox } from '../src/components/ui/Checkbox';
import { IMPORTANT_NOTICE_CHECKBOX_LABEL } from '../src/content/importantNotice';
import { PolicyDocument } from '../src/components/privacy/PolicyDocument';
import { usePrivacyStore } from '../src/store/privacy.store';
import { Colors } from '../src/constants/colors';
import { FontSize, Spacing } from '../src/constants/layout';

/**
 * Shown the first time the app is opened on a device (and again when the policy changes).
 * Nothing else in the app is reachable until the policy (which ends with the "Important Notice:
 * Educational & Self-Help Tool Only") has been read to the end and agreed to. The checkbox is
 * unchecked each time the screen opens and the I Agree button stays disabled until the reader has
 * reached the bottom and ticked it.
 */
export default function PrivacyConsentScreen() {
  const router = useRouter();
  const accept = usePrivacyStore((s) => s.accept);
  const [reachedEnd, setReachedEnd] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleAccept() {
    setSaving(true);
    try {
      await accept();
      router.replace('/'); // the start screen carries on to sign-in or home
    } catch {
      Alert.alert('Could not save your choice', 'Please try again.');
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.intro}>
        <Text style={styles.introTitle}>Before you start</Text>
        <Text style={styles.introText}>
          Please read how Hetu handles your information and what Hetu is (and is not), then agree to continue.
        </Text>
      </View>

      <PolicyDocument onReachedEnd={() => setReachedEnd(true)} />

      <View style={styles.footer}>
        {reachedEnd ? (
          <Text style={styles.agree}>
            By tapping I Agree you accept this Privacy Policy, including that your profile and conversations are
            processed by AI service providers to generate Hetu's replies.
          </Text>
        ) : (
          <View style={styles.hintRow}>
            <Ionicons name="arrow-down-circle-outline" size={18} color={Colors.text.tertiary} />
            <Text style={styles.hint}>Scroll to the end, including the Important Notice, to continue</Text>
          </View>
        )}
        <Checkbox
          label={IMPORTANT_NOTICE_CHECKBOX_LABEL}
          checked={understood}
          onChange={setUnderstood}
          disabled={!reachedEnd || saving}
        />
        <Button label="I Agree" onPress={handleAccept} loading={saving} disabled={!reachedEnd || !understood} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg.primary },
  intro: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md },
  introTitle: { color: Colors.teal[400], fontSize: FontSize.sm, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 },
  introText: { color: Colors.text.secondary, fontSize: FontSize.md, marginTop: Spacing.xs },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.bg.border,
    backgroundColor: Colors.bg.primary,
  },
  hintRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs },
  hint: { color: Colors.text.tertiary, fontSize: FontSize.sm },
  agree: { color: Colors.text.secondary, fontSize: FontSize.sm, lineHeight: 19 },
});
