jest.mock('../src/db/sqlite', () => ({
  SQLiteService: {
    saveConversationDetails: jest.fn(),
    saveMessage: jest.fn(),
    getConversation: jest.fn(),
  },
}));
jest.mock('../src/services/chat.service', () => ({
  ChatService: {
    startConversation: jest.fn(),
    sendMessage: jest.fn(),
    editLastMessage: jest.fn(),
    getConversation: jest.fn(),
  },
}));
jest.mock('../src/store/usage.store', () => ({
  useUsageStore: { getState: () => ({ refresh: jest.fn() }) },
}));

import { ChatService } from '../src/services/chat.service';
import { SQLiteService } from '../src/db/sqlite';
import { takeFreshMessage, useChatStore } from '../src/store/chat.store';
import type { ConversationOut, MessageOut } from '../src/types/api.types';

const service = ChatService as jest.Mocked<typeof ChatService>;
const sqlite = SQLiteService as jest.Mocked<typeof SQLiteService>;
const state = () => useChatStore.getState();

const conversation = (id = 'c1'): ConversationOut => ({
  id,
  topic: null,
  sentiment: null,
  urgency: null,
  intention: null,
  created_at: '2026-01-01T00:00:00Z',
  messages: [],
});
const reply = (id = 'a1'): MessageOut => ({
  id,
  role: 'assistant',
  content: 'Hello',
  meta: null,
  created_at: '2026-01-01T00:00:01Z',
});
const offlineError = () => ({ isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' });
const httpError = (status: number, data: object = {}) => ({
  isAxiosError: true,
  message: `status ${status}`,
  response: { status, data },
});

/** A promise the test settles by hand, to look at the state while a request is open. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

beforeEach(() => {
  jest.resetAllMocks();
  useChatStore.setState({ conversations: [], defaultUseHetuEngine: true });
  state().startDraft();
});

describe('a new conversation', () => {
  it('is not created when opened, only with the first message', async () => {
    expect(service.startConversation).not.toHaveBeenCalled();

    service.startConversation.mockResolvedValue(conversation());
    service.sendMessage.mockResolvedValue(reply());
    await state().sendMessage('hi');

    expect(service.startConversation).toHaveBeenCalledTimes(1);
    expect(service.sendMessage).toHaveBeenCalledWith('c1', 'hi', true, expect.anything());
    expect(state().activeConversation?.id).toBe('c1');
    expect(state().conversations.map((c) => c.id)).toEqual(['c1']);
    expect(state().messages.map((m) => m.role)).toEqual(['user', 'assistant']);
    expect(sqlite.saveConversationDetails).toHaveBeenCalled();
  });

  it('is created once, however often send is tapped while the first is on its way', async () => {
    const created = deferred<ConversationOut>();
    service.startConversation.mockReturnValue(created.promise);
    service.sendMessage.mockResolvedValue(reply());

    const first = state().sendMessage('hi');
    await state().sendMessage('hi again');
    created.resolve(conversation());
    await first;

    expect(service.startConversation).toHaveBeenCalledTimes(1);
    expect(service.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('reuses the conversation for the messages after the first', async () => {
    service.startConversation.mockResolvedValue(conversation());
    service.sendMessage.mockResolvedValue(reply('a1'));
    await state().sendMessage('one');
    service.sendMessage.mockResolvedValue(reply('a2'));
    await state().sendMessage('two');

    expect(service.startConversation).toHaveBeenCalledTimes(1);
    expect(state().messages).toHaveLength(4);
  });
});

describe('a message that cannot be sent', () => {
  it('stays in the conversation, marked failed, instead of being lost', async () => {
    service.startConversation.mockRejectedValue(offlineError());
    await state().sendMessage('something personal');

    expect(state().isSending).toBe(false);
    expect(state().messages).toHaveLength(1);
    expect(state().messages[0]).toMatchObject({
      content: 'something personal',
      failed: { kind: 'offline', action: 'send' },
    });
  });

  it('says when the daily limit is reached', async () => {
    service.startConversation.mockResolvedValue(conversation());
    service.sendMessage.mockRejectedValue(
      httpError(429, { detail: { code: 'quota_exceeded', message: 'limit' } })
    );
    await state().sendMessage('hi');

    expect(state().messages[0].failed?.kind).toBe('quota');
  });

  it('is sent again on retry, creating the conversation then', async () => {
    service.startConversation.mockRejectedValueOnce(offlineError());
    await state().sendMessage('hi');
    const failedId = state().messages[0].id;

    service.startConversation.mockResolvedValue(conversation());
    service.sendMessage.mockResolvedValue(reply());
    await state().retryMessage(failedId);

    expect(service.startConversation).toHaveBeenCalledTimes(2);
    expect(state().messages.map((m) => [m.role, m.content, m.failed])).toEqual([
      ['user', 'hi', undefined],
      ['assistant', 'Hello', undefined],
    ]);
  });

  it('can be removed', async () => {
    service.startConversation.mockRejectedValue(offlineError());
    await state().sendMessage('hi');
    state().discardFailedMessage(state().messages[0].id);

    expect(state().messages).toEqual([]);
  });

  it('leaves no failure behind when the user stops it', async () => {
    // Like axios: the request fails as "canceled" when its signal is aborted
    service.startConversation.mockImplementation(
      (config?: any) =>
        new Promise((_, reject) =>
          config.signal.addEventListener('abort', () =>
            reject(Object.assign(new Error('canceled'), { name: 'CanceledError' }))
          )
        )
    );
    const sending = state().sendMessage('hi');
    state().stopSending();
    await sending;

    expect(state().isSending).toBe(false);
    expect(state().messages[0].failed).toBeUndefined();
  });
});

describe('a failed edit', () => {
  beforeEach(async () => {
    service.startConversation.mockResolvedValue(conversation());
    service.sendMessage.mockResolvedValue(reply());
    await state().sendMessage('first');
  });

  it('keeps the edited text, marked failed, and retries it as an edit', async () => {
    service.editLastMessage.mockRejectedValueOnce(offlineError());
    await state().editLastMessage('edited');

    const edited = state().messages[state().messages.length - 1];
    expect(edited).toMatchObject({ content: 'edited', failed: { action: 'edit' } });

    service.editLastMessage.mockResolvedValue(reply('a2'));
    await state().retryMessage(edited.id);

    expect(service.editLastMessage).toHaveBeenLastCalledWith('c1', 'edited', true, expect.anything());
    expect(state().messages.map((m) => [m.content, m.failed])).toEqual([
      ['edited', undefined],
      ['Hello', undefined],
    ]);
  });

  it('when removed, shows the conversation as the server has it', async () => {
    service.editLastMessage.mockRejectedValue(offlineError());
    await state().editLastMessage('edited');
    service.getConversation.mockResolvedValue({ ...conversation(), messages: [reply('server')] });

    const edited = state().messages[state().messages.length - 1];
    state().discardFailedMessage(edited.id);
    await new Promise((r) => setImmediate(r));

    expect(service.getConversation).toHaveBeenCalledWith('c1');
    expect(state().messages.map((m) => m.id)).toEqual(['server']);
  });
});

describe('leaving the conversation while a reply is on its way', () => {
  it('does not put the reply into whatever is open next', async () => {
    const sent = deferred<MessageOut>();
    service.startConversation.mockResolvedValue(conversation());
    service.sendMessage.mockReturnValue(sent.promise);

    const sending = state().sendMessage('hi');
    await new Promise((r) => setImmediate(r));
    state().clearActive();
    state().startDraft();
    sent.resolve(reply());
    await sending;

    expect(state().messages).toEqual([]);
    expect(state().activeConversation).toBeNull();
  });
});

describe('entrance animations', () => {
  it('are for messages added in this session, once each', async () => {
    service.startConversation.mockResolvedValue(conversation());
    service.sendMessage.mockResolvedValue(reply('a1'));
    await state().sendMessage('hi');

    const [user, assistant] = state().messages;
    expect(takeFreshMessage(user.id)).toBe(true);
    expect(takeFreshMessage(assistant.id)).toBe(true);
    expect(takeFreshMessage(assistant.id)).toBe(false);
  });

  it('are not for history loaded from the server', async () => {
    service.getConversation.mockResolvedValue({ ...conversation(), messages: [reply('old')] });
    await state().loadConversation('c1');

    expect(takeFreshMessage('old')).toBe(false);
  });
});
