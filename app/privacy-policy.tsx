import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PolicyDocument } from '../src/components/privacy/PolicyDocument';
import { openPrivacyPolicy } from '../src/utils/privacy';
import { Colors } from '../src/constants/colors';
import { FontSize, FontWeight, Spacing } from '../src/constants/layout';

/** The privacy policy for reading again later (Profile → Privacy Policy). Nothing to accept here. */
export default function PrivacyPolicyScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={openPrivacyPolicy} accessibilityRole="link" style={styles.webLink}>
          <Text style={styles.webLinkText}>View on website</Text>
          <Ionicons name="open-outline" size={16} color={Colors.teal[400]} />
        </TouchableOpacity>
      </View>
      <PolicyDocument />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg.primary },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  webLink: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  webLinkText: { color: Colors.teal[400], fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
});
