import * as Haptics from 'expo-haptics';

/**
 * Light touch feedback for key moments (sending, recording, copying). Failures are ignored:
 * some devices have no haptic engine, and feedback is never worth an error.
 */
function run(promise: Promise<void>) {
  promise.catch(() => {});
}

export const haptic = {
  /** A tap that does something: send, stop, start recording */
  light: () => run(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** A long-press that opens a menu */
  medium: () => run(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  /** Picking a value: a star, an option */
  selection: () => run(Haptics.selectionAsync()),
  success: () => run(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  error: () => run(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
