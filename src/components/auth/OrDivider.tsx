import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../constants/colors';
import { FontSize, Spacing } from '../../constants/layout';

/** A line with "or" in the middle, between "Continue with Google" and the email form. */
export function OrDivider() {
  return (
    <View style={styles.row}>
      <View style={styles.line} />
      <Text style={styles.text}>or</Text>
      <View style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginVertical: Spacing.lg },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: Colors.bg.border },
  text: { color: Colors.text.tertiary, fontSize: FontSize.sm },
});
