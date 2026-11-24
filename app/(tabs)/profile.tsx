import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../src/store/auth.store';
import { useProfileStore } from '../../src/store/profile.store';
import { useUsageStore } from '../../src/store/usage.store';
import { UsageMeter } from '../../src/components/usage/UsageMeter';
import { openPrivacyPolicy } from '../../src/utils/privacy';
import { getErrorMessage } from '../../src/utils/errors';
import { Colors } from '../../src/constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../src/constants/layout';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, deleteAccount } = useAuthStore();
  const [deleting, setDeleting] = useState(false);
  const { profile, loadProfile } = useProfileStore();
  const usage = useUsageStore((s) => s.usage);
  const refreshUsage = useUsageStore((s) => s.refresh);

  useEffect(() => {
    loadProfile();
  }, []);

  // Messages sent elsewhere use up the allowance, so refresh whenever this tab is shown
  useFocusEffect(
    useCallback(() => {
      refreshUsage();
    }, [refreshUsage])
  );

  async function handleLogout() {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  }

  function handleDeleteAccount() {
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your profile, your conversations and your insights, and removes your sign-in. This can\'t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteAccount();
              router.replace('/(auth)/login');
            } catch (err: unknown) {
              // The account is still there (or only partly deleted): the user can try again
              Alert.alert(
                'Could not delete your account',
                getErrorMessage(err, 'Something went wrong. Please try again.')
              );
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user?.full_name?.[0]?.toUpperCase() ?? 'H'}
            </Text>
          </View>
          <Text style={styles.name}>{user?.full_name ?? 'User'}</Text>
          <Text style={styles.email}>{user?.email}</Text>
        </View>

        {/* Profile details */}
        {profile && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Profile</Text>
            <View style={styles.card}>
              {profile.occupation && <InfoRow icon="briefcase-outline" label="Occupation" value={profile.occupation} />}
              {profile.location && <InfoRow icon="location-outline" label="Location" value={profile.location} />}
              {profile.education && <InfoRow icon="school-outline" label="Education" value={profile.education} />}
              {profile.age && <InfoRow icon="calendar-outline" label="Age" value={String(profile.age)} />}
              {profile.hobbies && profile.hobbies.length > 0 && (
                <InfoRow icon="heart-outline" label="Hobbies" value={profile.hobbies.join(', ')} />
              )}
              {profile.bio && <InfoRow icon="document-text-outline" label="About" value={profile.bio} />}
            </View>
          </View>
        )}

        {/* Daily allowance (hidden until loaded, e.g. while offline) */}
        {usage && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Today's usage</Text>
            <UsageMeter />
          </View>
        )}

        {/* Actions */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.linkBtn}
            onPress={openPrivacyPolicy}
            activeOpacity={0.8}
            accessibilityRole="link"
          >
            <Ionicons name="shield-checkmark-outline" size={20} color={Colors.teal[400]} />
            <Text style={styles.linkBtnText}>Privacy Policy</Text>
            <Ionicons name="open-outline" size={16} color={Colors.text.tertiary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.dangerBtn}
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <Ionicons name="log-out-outline" size={20} color={Colors.sentiment.negative} />
            <Text style={styles.dangerBtnText}>Sign out</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={handleDeleteAccount}
            disabled={deleting}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            {deleting ? (
              <ActivityIndicator size="small" color={Colors.sentiment.negative} />
            ) : (
              <Ionicons name="trash-outline" size={20} color={Colors.sentiment.negative} />
            )}
            <Text style={styles.dangerBtnText}>{deleting ? 'Deleting account…' : 'Delete account'}</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon as never} size={16} color={Colors.teal[400]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg.primary },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxxl },

  header: { alignItems: 'center', marginBottom: Spacing.xl },
  avatar: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: Colors.teal[600], alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.md,
    shadowColor: Colors.teal[500], shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5, shadowRadius: 16, elevation: 8,
  },
  avatarText: { fontSize: 40, fontWeight: FontWeight.bold, color: Colors.white },
  name: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.text.primary },
  email: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 4 },

  section: { marginBottom: Spacing.xl },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary, marginBottom: Spacing.md },

  card: {
    borderRadius: BorderRadius.lg, padding: Spacing.lg,
    borderWidth: 1, borderColor: Colors.bg.border,
    backgroundColor: Colors.bg.secondary,
  },

  infoRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1, borderBottomColor: Colors.bg.border,
  },
  infoLabel: { fontSize: FontSize.xs, color: Colors.text.tertiary, marginBottom: 2 },
  infoValue: { fontSize: FontSize.md, color: Colors.text.primary },

  linkBtn: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.bg.secondary, padding: Spacing.md, marginBottom: Spacing.md,
    borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.bg.border,
  },
  linkBtnText: { flex: 1, color: Colors.text.primary, fontSize: FontSize.md, fontWeight: FontWeight.semibold },

  dangerBtn: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.bg.secondary, padding: Spacing.md,
    borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.sentiment.negative + '40',
  },
  dangerBtnText: { color: Colors.sentiment.negative, fontSize: FontSize.md, fontWeight: FontWeight.semibold },
  // Same look as sign out, set apart a little: deleting is the one action that can't be undone
  deleteBtn: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.bg.secondary, padding: Spacing.md, marginTop: Spacing.md,
    borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.sentiment.negative + '40',
  },
});
