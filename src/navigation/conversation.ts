import { useCallback, useRef } from 'react';
import { useRouter } from 'expo-router';

/** The route id of a conversation that doesn't exist yet: it's created with the first message. */
export const NEW_CONVERSATION_ID = 'new';

/** Taps closer together than this open the conversation only once. */
const DOUBLE_TAP_MS = 700;

/**
 * Opens a conversation, or a new one with `NEW_CONVERSATION_ID`. Opening is instant (nothing
 * waits on the network), and a quick second tap is ignored instead of pushing the screen twice.
 */
export function useOpenConversation() {
  const router = useRouter();
  const lastOpen = useRef(0);

  return useCallback(
    (id: string) => {
      const now = Date.now();
      if (now - lastOpen.current < DOUBLE_TAP_MS) return;
      lastOpen.current = now;
      router.push({ pathname: '/conversation/[id]', params: { id } });
    },
    [router]
  );
}
