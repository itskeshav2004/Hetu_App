import React, { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type EntryAnimationsValues,
  type LayoutAnimation,
} from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../constants/layout';
import { takeFreshMessage, type ChatMessage } from '../../store/chat.store';
import { haptic } from '../../utils/haptics';
import { Markdown, hasWideBlocks } from './Markdown';

/**
 * Entrance for a new message: it fades in while rising a little into place. The chat list
 * is inverted (flipped vertically), so a negative offset here starts it visually lower.
 */
function riseIn(_values: EntryAnimationsValues): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -14 }, { scale: 0.98 }] },
    animations: {
      opacity: withTiming(1, { duration: 200 }),
      transform: [
        { translateY: withSpring(0, { damping: 18, stiffness: 220 }) },
        { scale: withTiming(1, { duration: 200 }) },
      ],
    },
  };
}

interface MessageBubbleProps {
  message: ChatMessage;
  /** The user's last message, which can be edited */
  canEdit: boolean;
  isEditing: boolean;
  /** The draft while editing; empty otherwise, so other bubbles don't re-render as it changes */
  editContent: string;
  onChangeEdit: (text: string) => void;
  onStartEdit: (message: ChatMessage) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onLongPress: (message: ChatMessage) => void;
  onRetry: (message: ChatMessage) => void;
  onDiscard: (message: ChatMessage) => void;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const MessageBubble = memo(function MessageBubble({
  message,
  canEdit,
  isEditing,
  editContent,
  onChangeEdit,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onLongPress,
  onRetry,
  onDiscard,
}: MessageBubbleProps) {
  const isUser = message.role === 'user';
  // Decided once, when the bubble first appears
  const [animateIn] = useState(() => takeFreshMessage(message.id));
  const wide = !isUser && hasWideBlocks(message.content);

  return (
    <Animated.View
      entering={animateIn ? riseIn : undefined}
      style={[styles.row, isUser ? styles.rowUser : styles.rowAssistant]}
    >
      {!isUser && <Avatar />}

      {isUser && canEdit && !isEditing && (
        <Pressable
          style={styles.editBtn}
          onPress={() => onStartEdit(message)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Edit message"
        >
          <Ionicons name="pencil-outline" size={16} color={Colors.text.secondary} />
        </Pressable>
      )}

      <View style={[styles.column, isUser ? styles.columnUser : styles.columnAssistant, isEditing && styles.columnEditing]}>
        <Pressable
          onLongPress={() => onLongPress(message)}
          delayLongPress={280}
          disabled={isEditing}
          style={({ pressed }) => [
            styles.bubble,
            isUser ? styles.bubbleUser : styles.bubbleAssistant,
            wide && styles.bubbleWide,
            message.failed && styles.bubbleFailed,
            isEditing && styles.bubbleEditing,
            pressed && !isEditing && styles.bubblePressed,
          ]}
        >
          {isEditing ? (
            <View style={styles.editContainer}>
              <TextInput
                style={styles.editInput}
                value={editContent}
                onChangeText={onChangeEdit}
                multiline
                autoFocus
                maxLength={2000}
              />
              <View style={styles.editActions}>
                <Pressable style={styles.cancelBtn} onPress={onCancelEdit} hitSlop={6}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.saveBtn, !editContent.trim() && styles.saveBtnDisabled]}
                  onPress={onSaveEdit}
                  disabled={!editContent.trim()}
                >
                  <Text style={styles.saveBtnText}>Save & Submit</Text>
                </Pressable>
              </View>
            </View>
          ) : isUser ? (
            <>
              <Text style={[styles.text, styles.textUser]}>{message.content}</Text>
              {message.created_at && !message.failed ? (
                <Text style={[styles.time, styles.timeUser]}>{formatTime(message.created_at)}</Text>
              ) : null}
            </>
          ) : (
            <>
              <Markdown content={message.content} />
              {message.created_at ? (
                <Text style={[styles.time, styles.timeAssistant]}>{formatTime(message.created_at)}</Text>
              ) : null}
            </>
          )}
        </Pressable>

        {message.failed && !isEditing && (
          <View style={styles.failedRow}>
            <Pressable
              style={styles.failedRetry}
              onPress={() => onRetry(message)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`${message.failed.reason}. Retry`}
            >
              <Ionicons name="alert-circle" size={15} color={Colors.sentiment.negative} />
              <Text style={styles.failedText} numberOfLines={2}>
                {message.failed.reason} · <Text style={styles.failedAction}>Retry</Text>
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onDiscard(message)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Remove message"
            >
              <Ionicons name="close" size={16} color={Colors.text.tertiary} />
            </Pressable>
          </View>
        )}

        {!isUser && <CopyButton content={message.content} />}
      </View>
    </Animated.View>
  );
});

function Avatar() {
  return (
    <View style={styles.avatar}>
      <Text style={styles.avatarText}>H</Text>
    </View>
  );
}

/** One-tap copy under each reply; the icon turns into a tick to confirm. */
function CopyButton({ content }: { content: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    await Clipboard.setStringAsync(content);
    haptic.success();
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Pressable
      onPress={copy}
      hitSlop={8}
      style={({ pressed }) => [styles.copyBtn, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={copied ? 'Copied' : 'Copy reply'}
    >
      <Ionicons
        name={copied ? 'checkmark' : 'copy-outline'}
        size={15}
        color={copied ? Colors.sentiment.positive : Colors.text.tertiary}
      />
    </Pressable>
  );
}

function TypingDot({ index }: { index: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      index * 160,
      withRepeat(
        withSequence(withTiming(1, { duration: 320 }), withTiming(0, { duration: 320 })),
        -1
      )
    );
    return () => cancelAnimation(progress);
  }, []);

  // Rises a little as it brightens; the list is inverted, so "up" is a positive offset
  const style = useAnimatedStyle(() => ({
    opacity: 0.35 + progress.value * 0.65,
    transform: [{ translateY: progress.value * 3 }],
  }));

  return <Animated.View style={[styles.dot, style]} />;
}

export function TypingIndicator() {
  return (
    <Animated.View entering={FadeIn.duration(180)} style={[styles.row, styles.rowAssistant]}>
      <Avatar />
      <View style={[styles.bubble, styles.bubbleAssistant, styles.typingBubble]}>
        <View style={styles.dots} accessibilityLabel="Hetu is typing">
          {[0, 1, 2].map((i) => (
            <TypingDot key={i} index={i} />
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
    alignItems: 'flex-end',
  },
  rowUser: { justifyContent: 'flex-end' },
  rowAssistant: { justifyContent: 'flex-start' },

  column: { maxWidth: '82%', gap: Spacing.xs },
  columnUser: { alignItems: 'flex-end' },
  columnAssistant: { alignItems: 'flex-start', flexShrink: 1 },
  columnEditing: { width: '85%', maxWidth: '90%' },

  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.teal[600],
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  avatarText: { color: Colors.white, fontSize: FontSize.sm, fontWeight: FontWeight.bold },

  editBtn: { padding: Spacing.xs, alignSelf: 'center' },

  bubble: {
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  bubbleUser: { backgroundColor: Colors.teal[600], borderBottomRightRadius: 4 },
  bubbleAssistant: {
    backgroundColor: Colors.bg.tertiary,
    borderTopLeftRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.bg.border,
  },
  bubbleWide: { alignSelf: 'stretch' },
  bubbleFailed: { opacity: 0.75 },
  bubbleEditing: { alignSelf: 'stretch' },
  bubblePressed: { opacity: 0.85 },

  text: { fontSize: FontSize.md, lineHeight: 22 },
  textUser: { color: Colors.white },

  time: { fontSize: FontSize.xs, marginTop: 4, alignSelf: 'flex-end' },
  timeUser: { color: 'rgba(255,255,255,0.7)' },
  timeAssistant: { color: Colors.text.tertiary },

  failedRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  failedRetry: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  failedText: { color: Colors.sentiment.negative, fontSize: FontSize.xs, flexShrink: 1 },
  failedAction: { fontWeight: FontWeight.bold, textDecorationLine: 'underline' },

  copyBtn: { padding: 4, marginLeft: 2 },

  editContainer: { gap: Spacing.sm, width: '100%' },
  editInput: {
    backgroundColor: Colors.bg.secondary,
    color: Colors.text.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    minHeight: 60,
    maxHeight: 180,
    fontSize: FontSize.md,
    borderWidth: 1,
    borderColor: Colors.bg.border,
  },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.sm },
  cancelBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    justifyContent: 'center',
  },
  cancelBtnText: { color: Colors.white, fontSize: FontSize.xs, fontWeight: FontWeight.semibold, opacity: 0.85 },
  saveBtn: {
    backgroundColor: Colors.teal[800],
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.sm,
  },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: { color: Colors.white, fontSize: FontSize.xs, fontWeight: FontWeight.bold },

  typingBubble: { paddingVertical: Spacing.md },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center', height: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.teal[400] },
});
