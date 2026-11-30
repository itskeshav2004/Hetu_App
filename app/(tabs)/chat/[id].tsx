import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  Platform, ActivityIndicator,
  Alert, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeyboardOverlap } from '../../../src/hooks/useKeyboardOverlap';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useChatStore, type ChatErrorKind } from '../../../src/store/chat.store';
import { useAuthStore } from '../../../src/store/auth.store';
import { MessageBubble, TypingIndicator } from '../../../src/components/chat/MessageBubble';
import { Colors } from '../../../src/constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../../src/constants/layout';
import type { MessageOut } from '../../../src/types/api.types';
import {
  preloadVoiceModel,
  startRecording,
  stopRecordingAndTranscribe,
  cancelRecording,
} from '../../../src/services/voice.service';

// Voice input is iOS-first for now — Android's MediaRecorder can't emit raw
// PCM/WAV, which whisper.cpp needs, so the mic button is hidden there until
// a transcoding path is added.
const VOICE_INPUT_SUPPORTED = Platform.OS === 'ios';

const ERROR_TITLES: Record<ChatErrorKind, string> = {
  offline: 'Offline Mode',
  quota: 'Daily limit reached',
  busy: 'Please wait',
  failed: 'Something went wrong',
};

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const flatListRef = useRef<FlatList>(null);
  const { ref: keyboardRef, overlap: keyboardOverlap } = useKeyboardOverlap();

  // When the keyboard opens or closes the message list changes height, but keeps its scroll
  // position, so the last message would end up under the input. If the user was reading the
  // latest messages, scroll down once the list has its new size (onLayout), not before.
  const nearBottomRef = useRef(true);
  const stickToBottomRef = useRef(false);
  useEffect(() => {
    // Runs before the new layout happens, so this is where the user was
    stickToBottomRef.current = nearBottomRef.current;
  }, [keyboardOverlap]);

  const isOffline = useAuthStore((s) => s.isOffline);
  const {
    messages, activeConversation, isLoading, isSending, error, errorKind,
    loadConversation, sendMessage, editLastMessage, stopSending,
    deleteConversation, submitFeedback, clearActive, endConversation,
  } = useChatStore();

  const [input, setInput] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);
  const [rating, setRating] = useState(0);

  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');

  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');

  useEffect(() => {
    if (id === 'index') {
      router.replace('/(tabs)/chat');
      return;
    }
    if (id) loadConversation(id);
    return () => clearActive();
  }, [id]);

  // Pre-warm the on-device whisper model so the first recording doesn't stall.
  useEffect(() => {
    if (VOICE_INPUT_SUPPORTED) {
      preloadVoiceModel().catch((e) => console.warn('[Voice] Preload failed:', e));
    }
    return () => {
      cancelRecording().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages.length, isSending]);

  useEffect(() => {
    if (error) {
      Alert.alert(ERROR_TITLES[errorKind ?? 'offline'], error);
    }
  }, [error]);

  async function handleMicPress() {
    if (isTranscribing) return;

    if (isRecordingVoice) {
      // Stop & transcribe
      setIsRecordingVoice(false);
      setIsTranscribing(true);
      try {
        const text = await stopRecordingAndTranscribe();
        if (text) {
          // Populate the input for the user to review/edit before sending.
          setInput((prev) => (prev ? `${prev} ${text}` : text));
        }
      } catch (e: any) {
        Alert.alert('Voice input failed', e?.message || 'Could not transcribe your recording.');
      } finally {
        setIsTranscribing(false);
      }
      return;
    }

    try {
      await startRecording();
      setIsRecordingVoice(true);
    } catch (e: any) {
      Alert.alert('Microphone unavailable', e?.message || 'Could not start recording.');
    }
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || isSending) return;
    if (isOffline) {
      Alert.alert('Offline Mode', 'Internet connection is required to chat with Hetu AI.');
      return;
    }
    if (!activeConversation) {
      Alert.alert('Error', 'Conversation not ready. Please try again.');
      return;
    }
    setInput('');

    await sendMessage(text);
  }

  function handleStartEdit(msg: MessageOut) {
    setEditingMessageId(msg.id);
    setEditContent(msg.content);
  }

  function handleCancelEdit() {
    setEditingMessageId(null);
    setEditContent('');
  }

  async function handleSaveEdit() {
    if (!editContent.trim() || isSending) return;
    if (isOffline) {
      Alert.alert('Offline Mode', 'Internet connection is required to edit messages.');
      return;
    }
    const text = editContent;
    setEditingMessageId(null);
    setEditContent('');
    await editLastMessage(text);
  }


  function handleDeleteConversation() {
    if (!activeConversation) return;
    Alert.alert(
      'Delete Conversation',
      'Are you sure you want to delete this conversation?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteConversation(activeConversation.id);
            router.back();
          },
        },
      ]
    );
  }

  function handleEndConversation() {
    if (!activeConversation) return;
    Alert.alert(
      'End Conversation',
      'This will finish the conversation and let Hetu analyse it to better understand you. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'End Conversation',
          onPress: async () => {
            await endConversation(activeConversation.id);
            router.back();
          },
        },
      ]
    );
  }

  async function handleFeedbackSubmit() {
    if (rating === 0) { Alert.alert('Rate the conversation', 'Please select a rating.'); return; }
    await submitFeedback(rating);
    setShowFeedback(false);
    Alert.alert('Thanks!', 'Your feedback helps Hetu improve.');
  }

  if (isLoading && messages.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.teal[500]} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {/* Nav bar */}
      <View style={styles.navbar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.teal[400]} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.navTitle} numberOfLines={1}>
            {activeConversation?.topic ?? 'Hetu'}
          </Text>
          {activeConversation?.urgency && activeConversation.urgency !== 'low' && (
            <Text style={styles.navUrgency}>
              Urgency: {activeConversation.urgency}
            </Text>
          )}
        </View>
        <TouchableOpacity onPress={() => setShowFeedback(true)} style={styles.menuBtn}>
          <Ionicons name="star-outline" size={22} color={Colors.text.secondary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={handleEndConversation} style={styles.menuBtn}>
          <Ionicons name="checkmark-done-outline" size={22} color={Colors.text.secondary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={handleDeleteConversation} style={styles.menuBtn}>
          <Ionicons name="trash-outline" size={22} color={Colors.text.secondary} />
        </TouchableOpacity>
      </View>

      {/* Messages */}
      <View ref={keyboardRef} collapsable={false} style={{ flex: 1, paddingBottom: keyboardOverlap }}>
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => {
            const isLastUser = lastUserMsg?.id === item.id && item.role === 'user';
            const isEditing = editingMessageId === item.id;
            return (
              <MessageBubble
                message={item}
                isLastUser={isLastUser}
                isEditing={isEditing}
                editContent={editContent}
                setEditContent={setEditContent}
                onStartEdit={() => handleStartEdit(item)}
                onSaveEdit={handleSaveEdit}
                onCancelEdit={handleCancelEdit}
                disabled={isSending}
              />
            );
          }}
          contentContainerStyle={styles.messageList}
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <Text style={styles.emptyChatText}>Say hello to Hetu 👋</Text>
            </View>
          }
          ListFooterComponent={isSending ? <TypingIndicator /> : null}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          onScroll={(e) => {
            const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
            nearBottomRef.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 80;
          }}
          scrollEventThrottle={100}
          onLayout={() => {
            if (!stickToBottomRef.current) return;
            stickToBottomRef.current = false;
            // Not animated, so the messages move together with the input bar
            requestAnimationFrame(() => flatListRef.current?.scrollToEnd({ animated: false }));
          }}
        />

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.textInput}
            placeholder={isRecordingVoice ? 'Listening…' : 'Message Hetu…'}
            placeholderTextColor={Colors.text.tertiary}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={2000}
            editable={!isSending}
            onSubmitEditing={handleSend}
          />
          {VOICE_INPUT_SUPPORTED && (
            <TouchableOpacity
              style={[
                styles.micBtn,
                isRecordingVoice && styles.micBtnActive,
              ]}
              onPress={handleMicPress}
              disabled={isSending || isTranscribing}
            >
              {isTranscribing ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <Ionicons
                  name={isRecordingVoice ? 'radio-button-on' : 'mic-outline'}
                  size={20}
                  color={Colors.white}
                />
              )}
            </TouchableOpacity>
          )}
          {isSending ? (
            <TouchableOpacity style={styles.stopBtn} onPress={stopSending}>
              <Ionicons name="square" size={16} color={Colors.white} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.sendBtn, (!input.trim() || isSending) && styles.sendBtnDisabled]}
              onPress={handleSend}
              disabled={!input.trim() || isSending}
            >
              <Ionicons name="send" size={18} color={Colors.white} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Feedback modal */}
      <Modal visible={showFeedback} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Rate this conversation</Text>
            <Text style={styles.modalSubtitle}>How helpful was Hetu?</Text>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((s) => (
                <TouchableOpacity key={s} onPress={() => setRating(s)}>
                  <Ionicons
                    name={s <= rating ? 'star' : 'star-outline'}
                    size={36}
                    color={s <= rating ? Colors.sattva.main : Colors.bg.border}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.submitBtn} onPress={handleFeedbackSubmit}>
              <Text style={styles.submitBtnText}>Submit</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowFeedback(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg.primary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg.primary },

  navbar: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    borderBottomWidth: 1, borderBottomColor: Colors.bg.border,
  },
  backBtn: { padding: Spacing.xs },
  navTitle: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: Colors.text.primary },
  navUrgency: { fontSize: FontSize.xs, color: Colors.urgency.high },
  menuBtn: { padding: Spacing.xs },

  messageList: { paddingVertical: Spacing.md, flexGrow: 1 },
  emptyChat: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  emptyChatText: { color: Colors.text.tertiary, fontSize: FontSize.md },

  inputBar: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    borderTopWidth: 1, borderTopColor: Colors.bg.border,
    backgroundColor: Colors.bg.secondary,
  },
  textInput: {
    flex: 1, minHeight: 44, maxHeight: 120,
    backgroundColor: Colors.bg.tertiary,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingTop: Platform.OS === 'ios' ? 10 : 8,
    paddingBottom: Platform.OS === 'ios' ? 10 : 8,
    color: Colors.text.primary,
    fontSize: FontSize.md,
    borderWidth: 1, borderColor: Colors.bg.border,
    textAlignVertical: 'center',
  },
  sendBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.teal[600], alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: Colors.bg.tertiary },
  micBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.bg.tertiary, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.bg.border,
  },
  micBtnActive: {
    backgroundColor: Colors.urgency.high, borderColor: Colors.urgency.high,
  },
  stopBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.urgency.high, alignItems: 'center', justifyContent: 'center',
  },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: Colors.bg.secondary,
    borderTopLeftRadius: BorderRadius.xl, borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.xl, alignItems: 'center', gap: Spacing.md,
  },
  modalTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary },
  modalSubtitle: { fontSize: FontSize.md, color: Colors.text.secondary },
  stars: { flexDirection: 'row', gap: Spacing.sm },
  submitBtn: {
    width: '100%', backgroundColor: Colors.teal[600],
    paddingVertical: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center',
  },
  submitBtnText: { color: Colors.white, fontWeight: FontWeight.bold, fontSize: FontSize.md },
  cancelText: { color: Colors.text.tertiary, fontSize: FontSize.md },
});

