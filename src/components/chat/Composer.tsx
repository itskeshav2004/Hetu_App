import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, TextInput, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { BorderRadius, FontSize, Spacing } from '../../constants/layout';
import {
  cancelRecording,
  preloadVoiceModel,
  startRecording,
  stopRecordingAndTranscribe,
} from '../../services/voice.service';
import { haptic } from '../../utils/haptics';
import { PressableScale } from '../ui/PressableScale';
import { showToast } from '../ui/Toast';

// Voice input is iOS-first for now — Android's MediaRecorder can't emit raw
// PCM/WAV, which whisper.cpp needs, so the mic button is hidden there until
// a transcoding path is added.
const VOICE_INPUT_SUPPORTED = Platform.OS === 'ios';

interface ComposerProps {
  isSending: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}

/**
 * The message box with the mic and send/stop buttons. It keeps the draft in its own state,
 * so typing re-renders only this bar, not the conversation above it. The box stays editable
 * while Hetu replies, so the user can write their next message meanwhile.
 */
export function Composer({ isSending, onSend, onStop }: ComposerProps) {
  const [input, setInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  // Pre-warm the on-device whisper model so the first recording doesn't stall.
  useEffect(() => {
    if (VOICE_INPUT_SUPPORTED) {
      preloadVoiceModel().catch((e) => console.warn('[Voice] Preload failed:', e));
    }
    return () => {
      cancelRecording().catch(() => {});
    };
  }, []);

  const canSend = input.trim().length > 0 && !isSending;

  function send() {
    const text = input.trim();
    if (!text || isSending) return;
    haptic.light();
    setInput('');
    onSend(text);
  }

  async function handleMicPress() {
    if (isTranscribing) return;
    haptic.light();

    if (isRecording) {
      setIsRecording(false);
      setIsTranscribing(true);
      try {
        const text = await stopRecordingAndTranscribe();
        // Into the box, for the user to review before sending
        if (text) setInput((prev) => (prev ? `${prev} ${text}` : text));
      } catch (e: any) {
        haptic.error();
        showToast(e?.message || 'Could not transcribe your recording.', 'error');
      } finally {
        setIsTranscribing(false);
      }
      return;
    }

    try {
      await startRecording();
      setIsRecording(true);
    } catch (e: any) {
      haptic.error();
      showToast(e?.message || 'Microphone unavailable.', 'error');
    }
  }

  return (
    <View style={styles.bar}>
      <TextInput
        style={styles.input}
        placeholder={isRecording ? 'Listening…' : 'Message Hetu…'}
        placeholderTextColor={Colors.text.tertiary}
        value={input}
        onChangeText={setInput}
        multiline
        maxLength={2000}
        selectionColor={Colors.teal[400]}
        accessibilityLabel="Message"
      />

      {VOICE_INPUT_SUPPORTED && (
        <PressableScale
          style={[styles.roundBtn, styles.micBtn, isRecording && styles.micBtnActive]}
          onPress={handleMicPress}
          disabled={isTranscribing}
          accessibilityLabel={isRecording ? 'Stop recording' : 'Record a voice message'}
        >
          {isTranscribing ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Ionicons name={isRecording ? 'radio-button-on' : 'mic-outline'} size={20} color={Colors.white} />
          )}
        </PressableScale>
      )}

      {isSending ? (
        <Animated.View key="stop" entering={ZoomIn.duration(160)}>
          <PressableScale
            style={[styles.roundBtn, styles.stopBtn]}
            onPress={() => {
              haptic.light();
              onStop();
            }}
            accessibilityLabel="Stop"
          >
            <Ionicons name="square" size={14} color={Colors.white} />
          </PressableScale>
        </Animated.View>
      ) : (
        <Animated.View key="send" entering={ZoomIn.duration(160)}>
          <PressableScale
            style={[styles.roundBtn, canSend ? styles.sendBtn : styles.sendBtnDisabled]}
            onPress={send}
            disabled={!canSend}
            accessibilityLabel="Send"
          >
            <Ionicons name="arrow-up" size={20} color={canSend ? Colors.white : Colors.text.tertiary} />
          </PressableScale>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.bg.border,
    backgroundColor: Colors.bg.secondary,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 140,
    backgroundColor: Colors.bg.tertiary,
    borderRadius: 22,
    paddingHorizontal: Spacing.md,
    paddingTop: Platform.OS === 'ios' ? 12 : 10,
    paddingBottom: Platform.OS === 'ios' ? 12 : 10,
    color: Colors.text.primary,
    fontSize: FontSize.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.bg.border,
    textAlignVertical: 'center',
  },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtn: { backgroundColor: Colors.teal[600] },
  sendBtnDisabled: { backgroundColor: Colors.bg.tertiary },
  micBtn: {
    backgroundColor: Colors.bg.tertiary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.bg.border,
  },
  micBtnActive: { backgroundColor: Colors.urgency.high, borderColor: Colors.urgency.high },
  stopBtn: { backgroundColor: Colors.urgency.high },
});
