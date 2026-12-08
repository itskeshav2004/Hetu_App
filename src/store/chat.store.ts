import { create } from 'zustand';
import axios from 'axios';
import { ChatService } from '../services/chat.service';
import { SQLiteService } from '../db/sqlite';
import { useUsageStore } from './usage.store';
import { isNetworkError, parseApiError, quotaMessage } from '../utils/errors';
import type { ConversationOut, MessageOut } from '../types/api.types';

/** What went wrong with a send/edit, so the screen can describe it. */
export type ChatErrorKind = 'offline' | 'quota' | 'busy' | 'failed';

/**
 * A message as the chat screen shows it. `failed` is set, on this device only, on a message
 * that didn't reach Hetu: the screen offers to retry it instead of losing what was typed.
 */
export type ChatMessage = MessageOut & {
  failed?: { reason: string; kind: ChatErrorKind; action: 'send' | 'edit' };
};

let currentAbortController: AbortController | null = null;

/**
 * Counts what the chat screen is showing (a conversation, a new draft, nothing). A request
 * that finishes after the user has moved on still saves to SQLite, but leaves the screen alone.
 */
let session = 0;

/**
 * Messages added while the user is in a conversation (theirs, and replies), so that only
 * those animate in; history loaded from storage or the server appears as it is.
 */
const freshMessageIds = new Set<string>();

/** True once per fresh message: the bubble asks when it mounts, and animates if so. */
export function takeFreshMessage(id: string): boolean {
  return freshMessageIds.delete(id);
}

function isCancel(e: any): boolean {
  return (
    axios.isCancel(e) ||
    e?.name === 'AbortError' ||
    e?.name === 'CanceledError' ||
    e?.code === 'ERR_CANCELED'
  );
}

/** Why a send/edit failed, in words for the user; null when the user stopped it. */
function describeFailure(e: unknown, fallback: string): { reason: string; kind: ChatErrorKind } | null {
  if (isCancel(e)) return null;
  if (isNetworkError(e)) return { reason: 'No internet connection', kind: 'offline' };
  const info = parseApiError(e, fallback);
  if (info.code === 'quota_exceeded') {
    useUsageStore.getState().refresh();
    return { reason: quotaMessage(info.resetAt), kind: 'quota' };
  }
  if (info.code === 'request_in_flight') {
    return { reason: info.message, kind: 'busy' };
  }
  return { reason: fallback, kind: 'failed' };
}

interface ChatState {
  conversations: ConversationOut[];
  /** null while the user is writing the first message of a new conversation */
  activeConversation: ConversationOut | null;
  messages: ChatMessage[];
  isSending: boolean;
  isLoading: boolean;
  /** Set when the conversation list couldn't be loaded */
  error: string | null;
  errorKind: ChatErrorKind | null;
  defaultUseHetuEngine: boolean;

  // Actions
  loadConversations: () => Promise<void>;
  /** Opens an empty conversation; it's created on the server with the first message. */
  startDraft: () => void;
  setDefaultUseHetuEngine: (v: boolean) => void;
  loadConversation: (id: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  sendMessage: (content: string, useEngine?: boolean) => Promise<void>;
  editLastMessage: (content: string, useEngine?: boolean) => Promise<void>;
  retryMessage: (id: string) => Promise<void>;
  discardFailedMessage: (id: string) => void;
  stopSending: () => void;
  clearActive: () => void;
  submitFeedback: (rating: number, comment?: string) => Promise<void>;
  endConversation: (id?: string) => Promise<void>;
}

async function syncPendingDeletions() {
  const pendingIds = SQLiteService.getPendingDeletions();
  for (const id of pendingIds) {
    try {
      await ChatService.deleteConversation(id);
      SQLiteService.removePendingDeletion(id);
    } catch (e: any) {
      if (e.response?.status === 404) {
        SQLiteService.removePendingDeletion(id);
      }
    }
  }
}

/** A new abort controller for a send/edit; the Stop button and leaving the screen abort it. */
function beginRequest(): AbortController {
  currentAbortController?.abort();
  const controller = new AbortController();
  currentAbortController = controller;
  return controller;
}

function endRequest(controller: AbortController) {
  if (currentAbortController === controller) currentAbortController = null;
}

export const useChatStore = create<ChatState>((set, get) => {
  /** Applies a state change only if the screen still shows what this request was for. */
  function setIfCurrent(mySession: number, partial: Partial<ChatState> | ((s: ChatState) => Partial<ChatState>)) {
    if (session === mySession) set(partial as any);
  }

  /**
   * The conversation to send to: the active one, or, in a draft, one created now. Creating
   * it only here, with the first message, means "Start a conversation" never leaves empty
   * conversations behind, however often it is tapped.
   */
  async function ensureConversation(mySession: number, signal: AbortSignal): Promise<ConversationOut> {
    const existing = get().activeConversation;
    if (existing) return existing;

    const conv = await ChatService.startConversation({ signal });
    SQLiteService.saveConversationDetails(conv);
    set((s) => ({ conversations: [conv, ...s.conversations.filter((c) => c.id !== conv.id)] }));
    setIfCurrent(mySession, { activeConversation: conv });
    return conv;
  }

  return {
    conversations: [],
    activeConversation: null,
    messages: [],
    isSending: false,
    isLoading: false,
    error: null,
    errorKind: null,
    defaultUseHetuEngine: true,

    loadConversations: async () => {
      // 1. Read from SQLite immediately for instant offline render
      const cachedConvs = SQLiteService.getConversations();
      if (cachedConvs.length > 0) {
        set({ conversations: cachedConvs, isLoading: false, error: null });
      } else {
        set({ isLoading: true, error: null });
      }

      // 2. Flush any offline pending deletions first, then fetch fresh list from network
      try {
        await syncPendingDeletions();
        const convs = await ChatService.listConversations();
        SQLiteService.saveConversations(convs);
        set({ conversations: convs, isLoading: false, error: null });

        // Only pre-fetch details for conversations that are NOT yet cached in SQLite
        for (const conv of convs) {
          const local = SQLiteService.getConversation(conv.id);
          if (!local || local.messages.length === 0) {
            ChatService.getConversation(conv.id)
              .then((fullConv) => SQLiteService.saveConversationDetails(fullConv))
              .catch(() => {});
          }
        }
      } catch (e: unknown) {
        // If offline or network error, keep using SQLite cached data
        if (cachedConvs.length === 0) {
          set({ error: 'Offline - Failed to load conversations', isLoading: false });
        } else {
          set({ isLoading: false });
        }
      }
    },

    startDraft: () => {
      session++;
      currentAbortController?.abort();
      currentAbortController = null;
      set({ activeConversation: null, messages: [], isSending: false, isLoading: false });
    },

    setDefaultUseHetuEngine: (v: boolean) => set({ defaultUseHetuEngine: v }),

    loadConversation: async (id) => {
      const mySession = ++session;

      // 1. Read from SQLite immediately
      const cachedConv = SQLiteService.getConversation(id);
      if (cachedConv) {
        set({ activeConversation: cachedConv, messages: cachedConv.messages, isLoading: false });
      } else {
        set({ activeConversation: null, messages: [], isLoading: true });
      }

      // 2. Fetch latest messages from network if online
      try {
        const conv = await ChatService.getConversation(id);
        SQLiteService.saveConversationDetails(conv);
        // Don't replace the messages under a send the user started meanwhile
        setIfCurrent(mySession, (s) =>
          s.isSending
            ? { activeConversation: conv, isLoading: false }
            : { activeConversation: conv, messages: conv.messages, isLoading: false }
        );
      } catch (e: any) {
        // If network error, retain SQLite cached conversation
        setIfCurrent(mySession, { isLoading: false });
      }
    },

    deleteConversation: async (id) => {
      // 1. Delete locally from SQLite first
      SQLiteService.deleteConversation(id);
      set((s) => {
        const remaining = s.conversations.filter((c) => c.id !== id);
        const isCurrentActive = s.activeConversation?.id === id;
        return {
          conversations: remaining,
          activeConversation: isCurrentActive ? null : s.activeConversation,
          messages: isCurrentActive ? [] : s.messages,
        };
      });

      // 2. Try deleting from server; if offline, queue in pending_deletions
      try {
        await ChatService.deleteConversation(id);
        SQLiteService.removePendingDeletion(id);
      } catch (e: unknown) {
        SQLiteService.addPendingDeletion(id);
      }
    },

    sendMessage: async (content, useEngine?: boolean) => {
      if (get().isSending) return;
      const mySession = session;
      const useHetu = typeof useEngine === 'boolean' ? useEngine : get().defaultUseHetuEngine;

      // Shown straight away; it stays (marked failed) if it can't be delivered
      const userMsg: ChatMessage = {
        id: `temp-${Date.now()}`,
        role: 'user',
        content,
        meta: null,
        created_at: new Date().toISOString(),
      };
      freshMessageIds.add(userMsg.id);

      const controller = beginRequest();
      set((s) => ({ messages: [...s.messages, userMsg], isSending: true }));

      try {
        const conv = await ensureConversation(mySession, controller.signal);
        const aiMsg = await ChatService.sendMessage(conv.id, content, useHetu, {
          signal: controller.signal,
        });

        SQLiteService.saveMessage(conv.id, { ...userMsg, id: `user-${Date.now()}` });
        SQLiteService.saveMessage(conv.id, aiMsg);

        freshMessageIds.add(aiMsg.id);
        setIfCurrent(mySession, (s) => ({ messages: [...s.messages, aiMsg], isSending: false }));
        useUsageStore.getState().refresh();
      } catch (e: unknown) {
        const failure = describeFailure(e, "Couldn't send");
        setIfCurrent(mySession, (s) => ({
          isSending: false,
          messages: failure
            ? s.messages.map((m) => (m.id === userMsg.id ? { ...m, failed: { ...failure, action: 'send' } } : m))
            : s.messages,
        }));
      } finally {
        endRequest(controller);
      }
    },

    editLastMessage: async (content, useEngine?: boolean) => {
      const { activeConversation, messages, isSending } = get();
      if (!activeConversation || isSending) return;
      const mySession = session;

      const lastUserIdx = messages.map((m) => m.role).lastIndexOf('user');
      if (lastUserIdx === -1) return;

      const { failed: _previousFailure, ...lastUser } = messages[lastUserIdx];
      const updatedUserMsg: ChatMessage = { ...lastUser, content };

      const controller = beginRequest();
      set({ messages: [...messages.slice(0, lastUserIdx), updatedUserMsg], isSending: true });

      try {
        const useHetu = typeof useEngine === 'boolean' ? useEngine : get().defaultUseHetuEngine;
        const aiMsg = await ChatService.editLastMessage(activeConversation.id, content, useHetu, {
          signal: controller.signal,
        });

        SQLiteService.saveMessage(activeConversation.id, updatedUserMsg);
        SQLiteService.saveMessage(activeConversation.id, aiMsg);

        freshMessageIds.add(aiMsg.id);
        setIfCurrent(mySession, (s) => ({ messages: [...s.messages, aiMsg], isSending: false }));
        useUsageStore.getState().refresh();
      } catch (e: unknown) {
        // The edit is kept, marked failed, so it can be retried; discarding it reloads the
        // conversation as the server has it
        const failure = describeFailure(e, "Couldn't save your edit");
        setIfCurrent(mySession, (s) => ({
          isSending: false,
          messages: failure
            ? s.messages.map((m) =>
                m.id === updatedUserMsg.id ? { ...m, failed: { ...failure, action: 'edit' } } : m
              )
            : s.messages,
        }));
      } finally {
        endRequest(controller);
      }
    },

    retryMessage: async (id) => {
      const msg = get().messages.find((m) => m.id === id);
      if (!msg?.failed || get().isSending) return;

      if (msg.failed.action === 'edit') {
        await get().editLastMessage(msg.content);
        return;
      }
      // Sent again as a new message, at the end, which is where the server will put it
      set((s) => ({ messages: s.messages.filter((m) => m.id !== id) }));
      await get().sendMessage(msg.content);
    },

    discardFailedMessage: (id) => {
      const msg = get().messages.find((m) => m.id === id);
      if (!msg?.failed) return;
      set((s) => ({ messages: s.messages.filter((m) => m.id !== id) }));
      // A failed edit had hidden the reply to the original message: show the server's version
      const convId = get().activeConversation?.id;
      if (msg.failed.action === 'edit' && convId) get().loadConversation(convId);
    },

    stopSending: () => {
      if (currentAbortController) {
        currentAbortController.abort();
        currentAbortController = null;
      }
      set({ isSending: false });
    },

    clearActive: () => {
      session++;
      if (currentAbortController) {
        currentAbortController.abort();
        currentAbortController = null;
      }
      set({ activeConversation: null, messages: [], isSending: false, isLoading: false });
    },

    submitFeedback: async (rating, comment) => {
      const { activeConversation } = get();
      if (!activeConversation) return;
      try {
        await ChatService.submitFeedback(activeConversation.id, { rating, comment });
      } catch {
        // Catch offline error gracefully
      }
    },

    /**
     * Ends a conversation immediately, cancelling any pending debounced Guna
     * update timer and running the continuous Guna analysis right away.
     * Defaults to the currently active conversation if no id is given.
     * Safe to call multiple times / when offline — errors are swallowed.
     */
    endConversation: async (id?: string) => {
      const conversationId = id ?? get().activeConversation?.id;
      if (!conversationId) return;
      try {
        await ChatService.endConversation(conversationId);
      } catch (e) {
        console.warn('[Chat] Failed to end conversation:', e);
      } finally {
        // Reset the engine flag back to its normal default once a conversation
        // has ended, regardless of whether it was skipped-quiz or not.
        set({ defaultUseHetuEngine: true });
      }
    },
  };
});
