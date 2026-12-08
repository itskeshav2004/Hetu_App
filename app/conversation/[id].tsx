import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Modal, Platform, Pressable, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeOut, SlideInDown, useAnimatedStyle } from 'react-native-reanimated';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useShallow } from 'zustand/react/shallow';
import { useChatStore, type ChatMessage } from '../../src/store/chat.store';
import { useRequireAuth } from '../../src/hooks/useRequireAuth';
import { MessageBubble, TypingIndicator } from '../../src/components/chat/MessageBubble';
import { MessageActionsSheet } from '../../src/components/chat/MessageActionsSheet';
import { Composer } from '../../src/components/chat/Composer';
import { OfflineBanner } from '../../src/components/common/OfflineBanner';
import { PressableScale } from '../../src/components/ui/PressableScale';
import { showToast } from '../../src/components/ui/Toast';
import { Colors } from '../../src/constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../src/constants/layout';
import { haptic } from '../../src/utils/haptics';
import { NEW_CONVERSATION_ID } from '../../src/navigation/conversation';

const chat = () => useChatStore.getState();

export default function ConversationScreen() {
  useRequireAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const { messages, activeConversation, isLoading, isSending } = useChatStore(
    useShallow((s) => ({
      messages: s.messages,
      activeConversation: s.activeConversation,
      isLoading: s.isLoading,
      isSending: s.isSending,
    }))
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [menuMessage, setMenuMessage] = useState<ChatMessage | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);

  useEffect(() => {
    if (id === NEW_CONVERSATION_ID) chat().startDraft();
    else if (id) chat().loadConversation(id);
    return () => chat().clearActive();
  }, [id]);

  // The input bar rides on top of the keyboard, frame by frame. Closed, it keeps clear of
  // the home indicator; open, the keyboard (which covers that area too) sets the gap.
  const { height: keyboardHeight } = useReanimatedKeyboardAnimation();
  const bottomInset = insets.bottom;
  const keyboardSpacer = useAnimatedStyle(() => ({
    paddingBottom: Math.max(-keyboardHeight.value, bottomInset),
  }));

  // Newest first: the list is inverted, so it starts at the latest message and stays there
  // as messages arrive or the keyboard opens, without any scrolling code.
  const data = useMemo(() => [...messages].reverse(), [messages]);

  /** The user's last message, if it can be edited (it reached the server). */
  const editableId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') return messages[i].failed ? null : messages[i].id;
    }
    return null;
  }, [messages]);
  const canEditLast = !!activeConversation && !isSending;

  const handleSend = useCallback((text: string) => {
    chat().sendMessage(text);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);

  const handleStop = useCallback(() => chat().stopSending(), []);

  const handleStartEdit = useCallback((msg: ChatMessage) => {
    setEditingId(msg.id);
    setEditContent(msg.content);
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingId(null);
    setEditContent('');
  }, []);

  const editContentRef = useRef(editContent);
  editContentRef.current = editContent;
  const handleSaveEdit = useCallback(() => {
    const text = editContentRef.current.trim();
    if (!text || chat().isSending) return;
    haptic.light();
    setEditingId(null);
    setEditContent('');
    chat().editLastMessage(text);
  }, []);

  const handleLongPress = useCallback((msg: ChatMessage) => {
    haptic.medium();
    setMenuMessage(msg);
  }, []);

  const handleRetry = useCallback((msg: ChatMessage) => {
    haptic.light();
    chat().retryMessage(msg.id);
  }, []);

  const handleDiscard = useCallback((msg: ChatMessage) => chat().discardFailedMessage(msg.id), []);

  const renderItem = useCallback(
    ({ item }: { item: ChatMessage }) => {
      const isEditing = editingId === item.id;
      return (
        <MessageBubble
          message={item}
          canEdit={canEditLast && item.id === editableId}
          isEditing={isEditing}
          editContent={isEditing ? editContent : ''}
          onChangeEdit={setEditContent}
          onStartEdit={handleStartEdit}
          onSaveEdit={handleSaveEdit}
          onCancelEdit={handleCancelEdit}
          onLongPress={handleLongPress}
          onRetry={handleRetry}
          onDiscard={handleDiscard}
        />
      );
    },
    [editingId, editContent, editableId, canEditLast]
  );

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/home');
  }

  function handleDeleteConversation() {
    if (!activeConversation) return;
    Alert.alert('Delete Conversation', 'Are you sure you want to delete this conversation?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await chat().deleteConversation(activeConversation.id);
          goBack();
        },
      },
    ]);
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
            await chat().endConversation(activeConversation.id);
            goBack();
          },
        },
      ]
    );
  }

  const hasConversation = !!activeConversation && messages.length > 0;
  const isDraft = id === NEW_CONVERSATION_ID && messages.length === 0;
  const title = activeConversation?.topic ?? (id === NEW_CONVERSATION_ID ? 'New conversation' : 'Hetu');

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Nav bar */}
      <View style={styles.navbar}>
        <Pressable onPress={goBack} style={styles.navBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={Colors.teal[400]} />
        </Pressable>
        <View style={styles.navTitleWrap}>
          <Text style={styles.navTitle} numberOfLines={1}>{title}</Text>
          {activeConversation?.urgency && activeConversation.urgency !== 'low' && (
            <Text style={styles.navUrgency}>Urgency: {activeConversation.urgency}</Text>
          )}
        </View>
        {hasConversation && (
          <Animated.View entering={FadeIn} style={styles.navActions}>
            <Pressable onPress={() => setShowFeedback(true)} style={styles.navBtn} hitSlop={6} accessibilityLabel="Rate conversation">
              <Ionicons name="star-outline" size={21} color={Colors.text.secondary} />
            </Pressable>
            <Pressable onPress={handleEndConversation} style={styles.navBtn} hitSlop={6} accessibilityLabel="End conversation">
              <Ionicons name="checkmark-done-outline" size={21} color={Colors.text.secondary} />
            </Pressable>
            <Pressable onPress={handleDeleteConversation} style={styles.navBtn} hitSlop={6} accessibilityLabel="Delete conversation">
              <Ionicons name="trash-outline" size={21} color={Colors.text.secondary} />
            </Pressable>
          </Animated.View>
        )}
      </View>
      <OfflineBanner />

      <Animated.View style={[styles.body, keyboardSpacer]}>
        <View style={styles.listArea}>
          {isLoading && messages.length === 0 ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={Colors.teal[500]} />
            </View>
          ) : (
            <FlatList
              ref={listRef}
              data={data}
              inverted
              keyExtractor={(m) => m.id}
              renderItem={renderItem}
              ListHeaderComponent={isSending ? TypingIndicator : null}
              contentContainerStyle={styles.messageList}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              removeClippedSubviews={Platform.OS === 'android'}
              initialNumToRender={15}
              windowSize={11}
            />
          )}

          {isDraft && !isSending && (
            <Animated.View entering={FadeIn.delay(120)} exiting={FadeOut.duration(150)} style={styles.emptyChat} pointerEvents="none">
              <View style={styles.emptyAvatar}>
                <Text style={styles.emptyAvatarText}>H</Text>
              </View>
              <Text style={styles.emptyTitle}>What's on your mind?</Text>
              <Text style={styles.emptySubtitle}>Hetu is here to listen. Share whatever you like.</Text>
            </Animated.View>
          )}
        </View>

        <Composer isSending={isSending} onSend={handleSend} onStop={handleStop} />
      </Animated.View>

      <MessageActionsSheet
        message={menuMessage}
        canEdit={!!menuMessage && canEditLast && menuMessage.id === editableId}
        onEdit={handleStartEdit}
        onClose={() => setMenuMessage(null)}
      />

      <FeedbackSheet visible={showFeedback} onClose={() => setShowFeedback(false)} />
    </View>
  );
}

function FeedbackSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [rating, setRating] = useState(0);

  useEffect(() => {
    if (visible) setRating(0);
  }, [visible]);

  async function submit() {
    if (rating === 0) return;
    haptic.success();
    onClose();
    showToast('Thanks — your feedback helps Hetu improve', 'success');
    await chat().submitFeedback(rating);
  }

  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.modalBackdrop} onPress={onClose} accessibilityLabel="Close" />
      <Animated.View
        entering={SlideInDown.springify().damping(20)}
        style={[styles.modalCard, { paddingBottom: insets.bottom + Spacing.lg }]}
      >
        <Text style={styles.modalTitle}>Rate this conversation</Text>
        <Text style={styles.modalSubtitle}>How helpful was Hetu?</Text>
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((s) => (
            <PressableScale
              key={s}
              scaleTo={0.85}
              onPress={() => {
                haptic.selection();
                setRating(s);
              }}
              accessibilityLabel={`${s} star${s > 1 ? 's' : ''}`}
            >
              <Ionicons
                name={s <= rating ? 'star' : 'star-outline'}
                size={38}
                color={s <= rating ? Colors.sattva.main : Colors.bg.border}
              />
            </PressableScale>
          ))}
        </View>
        <PressableScale
          style={[styles.submitBtn, rating === 0 && styles.submitBtnDisabled]}
          onPress={submit}
          disabled={rating === 0}
        >
          <Text style={styles.submitBtnText}>Submit</Text>
        </PressableScale>
        <Pressable onPress={onClose} hitSlop={8}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg.primary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.bg.border,
  },
  navBtn: { padding: Spacing.xs },
  navTitleWrap: { flex: 1 },
  navTitle: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: Colors.text.primary },
  navUrgency: { fontSize: FontSize.xs, color: Colors.urgency.high },
  navActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },

  body: { flex: 1, backgroundColor: Colors.bg.secondary },
  listArea: { flex: 1, backgroundColor: Colors.bg.primary },
  messageList: { paddingVertical: Spacing.md },

  emptyChat: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.teal[600],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  emptyAvatarText: { color: Colors.white, fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  emptyTitle: { color: Colors.text.primary, fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  emptySubtitle: { color: Colors.text.secondary, fontSize: FontSize.md, textAlign: 'center' },

  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
  modalCard: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.bg.secondary,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  modalTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary },
  modalSubtitle: { fontSize: FontSize.md, color: Colors.text.secondary },
  stars: { flexDirection: 'row', gap: Spacing.sm },
  submitBtn: {
    width: '100%',
    backgroundColor: Colors.teal[600],
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  submitBtnDisabled: { opacity: 0.45 },
  submitBtnText: { color: Colors.white, fontWeight: FontWeight.bold, fontSize: FontSize.md },
  cancelText: { color: Colors.text.tertiary, fontSize: FontSize.md },
});
