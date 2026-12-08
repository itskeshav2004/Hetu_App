import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { create } from 'zustand';
import { Colors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Shadow, Spacing } from '../../constants/layout';

type ToastKind = 'info' | 'success' | 'error';

interface ToastState {
  toast: { id: number; message: string; kind: ToastKind } | null;
}

const useToastStore = create<ToastState>(() => ({ toast: null }));

const VISIBLE_MS = 2600;
let nextId = 1;

/**
 * Shows a short message at the top of the screen that goes away by itself: for confirmations
 * ("Copied") and small errors that need no decision. Use Alert only when the user must choose.
 */
export function showToast(message: string, kind: ToastKind = 'info') {
  const id = nextId++;
  useToastStore.setState({ toast: { id, message, kind } });
  setTimeout(() => {
    if (useToastStore.getState().toast?.id === id) useToastStore.setState({ toast: null });
  }, VISIBLE_MS);
}

const ICONS: Record<ToastKind, keyof typeof Ionicons.glyphMap> = {
  info: 'information-circle',
  success: 'checkmark-circle',
  error: 'alert-circle',
};

const ICON_COLORS: Record<ToastKind, string> = {
  info: Colors.teal[300],
  success: Colors.sentiment.positive,
  error: Colors.sentiment.negative,
};

/** Rendered once, above all screens, in the root layout. */
export function ToastHost() {
  const toast = useToastStore((s) => s.toast);
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="none" style={[styles.host, { paddingTop: insets.top + Spacing.sm }]}>
      {toast && (
        <Animated.View
          key={toast.id}
          entering={FadeInUp.springify().damping(18)}
          exiting={FadeOutUp.duration(180)}
          style={styles.toast}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <Ionicons name={ICONS[toast.kind]} size={18} color={ICON_COLORS[toast.kind]} />
          <Text style={styles.text}>{toast.message}</Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    maxWidth: '100%',
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.bg.tertiary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    ...Shadow.md,
  },
  text: {
    flexShrink: 1,
    color: Colors.text.primary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.medium,
  },
});
