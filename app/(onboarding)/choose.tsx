import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../src/components/ui/Button';
import { Colors } from '../../src/constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../src/constants/layout';
import { useChatStore } from '../../src/store/chat.store';
import { useAuthStore } from '../../src/store/auth.store';
import { SQLiteService } from '../../src/db/sqlite';
import { OnboardingService } from '../../src/services/onboarding.service';

const TRUST_POINTS: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
  { icon: 'lock-closed', text: 'Private by default — only you can see your reflections' },
  { icon: 'ban', text: 'Never sold or shared with third parties, ever' },
  { icon: 'shield-checkmark', text: 'Never used to train AI models' },
];

export default function ChooseHowToStart() {
  const router = useRouter();
  const setDefaultUseHetuEngine = useChatStore((s) => s.setDefaultUseHetuEngine);

  function skipQuiz() {
    setDefaultUseHetuEngine(false);
    // Mark user as having completed onboarding locally so the app doesn't show welcome again
    const currentUser = useAuthStore.getState().user;
    if (currentUser) {
      const updated = { ...currentUser, onboarding_complete: true };
      useAuthStore.setState({ user: updated });
      try {
        SQLiteService.saveUser(updated);
      } catch (e) {
        console.warn('[Onboarding] Failed to save onboarded flag locally', e);
      }
      // Also mark onboarding complete on the server (no empty quiz submission)
      OnboardingService.completeOnboarding().catch(() => {});
    }
    router.replace('/(tabs)/home');
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>A private space to be completely honest</Text>
          <Text style={styles.subtitle}>
            HetuAI works best when you share what you truly think and feel — without
            filtering yourself.
          </Text>
        </View>

        {/* Trust card — single, consolidated privacy statement */}
        <View style={styles.trustCard}>
          <View style={styles.trustCardHeader}>
            <View style={styles.trustIconBadge}>
              <Ionicons name="shield-checkmark" size={18} color={Colors.teal[400]} />
            </View>
            <Text style={styles.trustCardTitle}>Your data stays yours</Text>
          </View>
          {TRUST_POINTS.map((point) => (
            <View key={point.text} style={styles.trustRow}>
              <Ionicons
                name={point.icon}
                size={16}
                color={Colors.teal[400]}
                style={styles.trustRowIcon}
              />
              <Text style={styles.trustRowText}>{point.text}</Text>
            </View>
          ))}
        </View>

        {/* How to start */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>How should we get started?</Text>
          <Text style={styles.sectionSubtitle}>
            Answer a few quick questions to personalize your experience right away, or
            let me get to know you naturally as we chat.
          </Text>

          <View style={styles.buttons}>
            <Button
              label="Jump start with quick questions"
              onPress={() => {
                setDefaultUseHetuEngine(true);
                router.push('/(onboarding)/quiz');
              }}
              style={{ marginBottom: Spacing.sm }}
            />
            <Button label="Skip quiz — start chatting" variant="ghost" onPress={skipQuiz} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg.primary },
  scrollContent: {
    flexGrow: 1,
    padding: Spacing.lg,
    paddingTop: Spacing.xl,
    justifyContent: 'center',
  },

  header: { marginBottom: Spacing.lg },
  title: {
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
    lineHeight: FontSize.xxl * 1.25,
  },
  subtitle: {
    fontSize: FontSize.md,
    color: Colors.text.secondary,
    lineHeight: FontSize.md * 1.45,
  },

  trustCard: {
    backgroundColor: Colors.bg.tertiary,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.bg.border,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
  },
  trustCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  trustIconBadge: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.teal[600] + '26',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  trustCardTitle: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
    color: Colors.text.primary,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: Spacing.sm,
  },
  trustRowIcon: {
    marginTop: 2,
    marginRight: Spacing.sm,
  },
  trustRowText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    lineHeight: FontSize.sm * 1.45,
  },

  section: {},
  sectionTitle: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  sectionSubtitle: {
    fontSize: FontSize.md,
    color: Colors.text.secondary,
    lineHeight: FontSize.md * 1.45,
    marginBottom: Spacing.lg,
  },
  buttons: {},
});
