jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));
jest.mock('../src/db/sqlite', () => ({
  SQLiteService: {
    saveUser: jest.fn(),
    getUser: jest.fn(),
    clearAllData: jest.fn(),
    saveProfile: jest.fn(),
    getProfile: jest.fn(),
  },
}));
jest.mock('../src/services/tokens', () => ({ getAccessToken: jest.fn(), LEGACY_TOKEN_KEY: 'hetu_auth_token' }));
jest.mock('../src/services/auth.service', () => ({
  AuthService: {
    signInWithGoogle: jest.fn(),
    deleteAccount: jest.fn(),
    signOut: jest.fn(),
    hasSession: jest.fn(),
    getMe: jest.fn(),
  },
}));
jest.mock('../src/services/onboarding.service', () => ({ OnboardingService: { getProfile: jest.fn() } }));
jest.mock('../src/services/chat.service', () => ({ ChatService: { endConversation: jest.fn() } }));
jest.mock('../src/services/usage.service', () => ({ UsageService: { getToday: jest.fn() } }));

import * as SecureStore from 'expo-secure-store';
import { SQLiteService } from '../src/db/sqlite';
import { AuthService } from '../src/services/auth.service';
import { OnboardingService } from '../src/services/onboarding.service';
import { ChatService } from '../src/services/chat.service';
import { UsageService } from '../src/services/usage.service';
import { useAuthStore } from '../src/store/auth.store';
import { useChatStore } from '../src/store/chat.store';
import { useProfileStore } from '../src/store/profile.store';
import { useUsageStore } from '../src/store/usage.store';
import type { UserOut } from '../src/types/api.types';

const auth = AuthService as jest.Mocked<typeof AuthService>;
const sqlite = SQLiteService as jest.Mocked<typeof SQLiteService>;
const secure = SecureStore as jest.Mocked<typeof SecureStore>;

const user: UserOut = {
  id: 'u1',
  email: 'a@b.co',
  full_name: 'Ada',
  onboarding_complete: true,
  created_at: '2026-01-01T00:00:00Z',
};
const httpError = (status: number) => ({ isAxiosError: true, message: `status ${status}`, response: { status, data: {} } });
const offlineError = () => ({ isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' });

const state = () => useAuthStore.getState();

beforeEach(() => {
  jest.resetAllMocks();
  (OnboardingService.getProfile as jest.Mock).mockResolvedValue({});
  (UsageService.getToday as jest.Mock).mockResolvedValue({ plan: 'free' });
  auth.signOut.mockResolvedValue(undefined);
  secure.getItemAsync.mockResolvedValue(null);
  useAuthStore.setState({ user: null, isLoading: true, isOffline: false });
  useUsageStore.setState({ usage: null });
});

describe('initialize', () => {
  it('goes to sign-in when no session is stored, without calling the backend', async () => {
    auth.hasSession.mockResolvedValue(false);

    await state().initialize();

    expect(state()).toMatchObject({ user: null, isLoading: false });
    expect(auth.getMe).not.toHaveBeenCalled();
  });

  it('signs in the stored session and caches the user', async () => {
    auth.hasSession.mockResolvedValue(true);
    auth.getMe.mockResolvedValue(user);

    await state().initialize();

    expect(state()).toMatchObject({ user, isLoading: false, isOffline: false });
    expect(sqlite.saveUser).toHaveBeenCalledWith(user);
    expect(UsageService.getToday).toHaveBeenCalled();
  });

  it('drops the old backend-issued token and its cache, so those users sign in again', async () => {
    secure.getItemAsync.mockResolvedValue('old-jwt');
    auth.hasSession.mockResolvedValue(false);

    await state().initialize();

    expect(secure.deleteItemAsync).toHaveBeenCalledWith('hetu_auth_token');
    expect(sqlite.clearAllData).toHaveBeenCalled();
    expect(state().user).toBeNull();
  });

  it('signs out and wipes the cache when the backend refuses the session', async () => {
    auth.hasSession.mockResolvedValue(true);
    auth.getMe.mockRejectedValue(httpError(401));

    await state().initialize();

    expect(auth.signOut).toHaveBeenCalled();
    expect(sqlite.clearAllData).toHaveBeenCalled();
    expect(state()).toMatchObject({ user: null, isLoading: false });
  });

  describe('when the backend cannot be reached', () => {
    const originalDev = (global as any).__DEV__;
    afterEach(() => {
      (global as any).__DEV__ = originalDev;
    });

    it('uses the cached user in a release build, and keeps the session', async () => {
      (global as any).__DEV__ = false;
      auth.hasSession.mockResolvedValue(true);
      auth.getMe.mockRejectedValue(offlineError());
      sqlite.getUser.mockReturnValue(user);

      await state().initialize();

      expect(state()).toMatchObject({ user, isOffline: true, isLoading: false });
      expect(auth.signOut).not.toHaveBeenCalled();
    });

    it('shows sign-in in development instead of a cached user', async () => {
      (global as any).__DEV__ = true;
      auth.hasSession.mockResolvedValue(true);
      auth.getMe.mockRejectedValue(offlineError());
      sqlite.getUser.mockReturnValue(user);

      await state().initialize();

      expect(state()).toMatchObject({ user: null, isOffline: true, isLoading: false });
    });

    it('treats a backend outage (5xx) like being offline: the user is not signed out', async () => {
      (global as any).__DEV__ = false;
      auth.hasSession.mockResolvedValue(true);
      auth.getMe.mockRejectedValue(httpError(503));
      sqlite.getUser.mockReturnValue(user);

      await state().initialize();

      expect(auth.signOut).not.toHaveBeenCalled();
      expect(sqlite.clearAllData).not.toHaveBeenCalled();
      expect(state()).toMatchObject({ user, isOffline: true });
    });

    it('does not sign out over a 401 that only means Cognito was unreachable to renew the token', async () => {
      (global as any).__DEV__ = false;
      auth.hasSession.mockResolvedValue(true);
      auth.getMe.mockRejectedValue({ ...httpError(401), renewalUnavailable: true });
      sqlite.getUser.mockReturnValue(user);

      await state().initialize();

      expect(auth.signOut).not.toHaveBeenCalled();
      expect(sqlite.clearAllData).not.toHaveBeenCalled();
      expect(state()).toMatchObject({ user, isOffline: true });
    });
  });
});

describe('loginWithGoogle', () => {
  it('signs in with Google and loads the backend user', async () => {
    auth.signInWithGoogle.mockResolvedValue('signed_in');
    auth.getMe.mockResolvedValue(user);

    const result = await state().loginWithGoogle();

    expect(result).toEqual({ status: 'signed_in', user });
    expect(state().user).toEqual(user);
    expect(sqlite.saveUser).toHaveBeenCalledWith(user);
    expect(UsageService.getToday).toHaveBeenCalled();
  });

  it('does nothing further when the user closes the browser', async () => {
    auth.signInWithGoogle.mockResolvedValue('cancelled');

    expect(await state().loginWithGoogle()).toEqual({ status: 'cancelled' });
    expect(auth.getMe).not.toHaveBeenCalled();
    expect(state().user).toBeNull();
  });

  it('does not leave a half signed-in session when the backend rejects the new sign-in', async () => {
    auth.signInWithGoogle.mockResolvedValue('signed_in');
    auth.getMe.mockRejectedValue(httpError(403));

    await expect(state().loginWithGoogle()).rejects.toBeDefined();

    expect(auth.signOut).toHaveBeenCalled();
    expect(state().user).toBeNull();
  });

  it('lets a failed Google sign-in through as an error', async () => {
    const failure = Object.assign(new Error('invalid_request'), { name: 'OAuthSignInException' });
    auth.signInWithGoogle.mockRejectedValue(failure);

    await expect(state().loginWithGoogle()).rejects.toMatchObject({ name: 'OAuthSignInException' });
    expect(auth.getMe).not.toHaveBeenCalled();
  });
});

describe('logout and session expiry', () => {
  function signedInWithData() {
    useAuthStore.setState({ user, isLoading: false });
    useChatStore.setState({ activeConversation: { id: 'c1' } as any, messages: [{ id: 'm' } as any], conversations: [{ id: 'c1' } as any] });
    useProfileStore.setState({ profile: { user_id: 'u1' } as any });
    useUsageStore.setState({ usage: { plan: 'free' } as any });
  }

  it('ends the open conversation, signs out of Cognito, and clears everything held for the user', async () => {
    signedInWithData();

    await state().logout();

    expect(ChatService.endConversation).toHaveBeenCalledWith('c1');
    expect(auth.signOut).toHaveBeenCalled();
    expect(sqlite.clearAllData).toHaveBeenCalled();
    expect(state().user).toBeNull();
    expect(useChatStore.getState()).toMatchObject({ activeConversation: null, messages: [], conversations: [] });
    expect(useProfileStore.getState().profile).toBeNull();
    expect(useUsageStore.getState().usage).toBeNull();
  });

  it('still signs out when the conversation cannot be ended (offline)', async () => {
    signedInWithData();
    (ChatService.endConversation as jest.Mock).mockRejectedValue(offlineError());

    await state().logout();

    expect(auth.signOut).toHaveBeenCalled();
    expect(state().user).toBeNull();
  });

  it('cleans up once when many requests find the session expired at the same time', async () => {
    signedInWithData();

    await Promise.all([state().handleSessionExpired(), state().handleSessionExpired(), state().handleSessionExpired()]);

    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(state().user).toBeNull();
  });
});

describe('deleteAccount', () => {
  beforeEach(() => {
    useAuthStore.setState({ user, isLoading: false });
    useChatStore.setState({ conversations: [{ id: 'c1' } as any], messages: [{ id: 'm' } as any] });
    useProfileStore.setState({ profile: { user_id: 'u1' } as any });
  });

  it('after the server deletes the account, signs out and clears everything on this device', async () => {
    auth.deleteAccount.mockResolvedValue(undefined);

    await state().deleteAccount();

    expect(auth.deleteAccount).toHaveBeenCalled();
    expect(auth.signOut).toHaveBeenCalled();
    expect(sqlite.clearAllData).toHaveBeenCalled();
    expect(state().user).toBeNull();
    expect(useChatStore.getState()).toMatchObject({ conversations: [], messages: [] });
    expect(useProfileStore.getState().profile).toBeNull();
  });

  it('keeps the user signed in, with their data, when the server could not delete the account', async () => {
    auth.deleteAccount.mockRejectedValue(httpError(502));

    await expect(state().deleteAccount()).rejects.toBeDefined();

    expect(auth.signOut).not.toHaveBeenCalled();
    expect(sqlite.clearAllData).not.toHaveBeenCalled();
    expect(state().user).toEqual(user);
    expect(useChatStore.getState().conversations).toHaveLength(1);
  });
});

describe('refreshUser', () => {
  beforeEach(() => useAuthStore.setState({ user, isLoading: false }));

  it('updates the user', async () => {
    auth.getMe.mockResolvedValue({ ...user, onboarding_complete: false });
    await state().refreshUser();
    expect(state().user?.onboarding_complete).toBe(false);
  });

  it('signs out when the backend refuses the session', async () => {
    auth.getMe.mockRejectedValue(httpError(401));
    await state().refreshUser();
    expect(state().user).toBeNull();
  });

  it.each([
    ['offline', offlineError()],
    ['a backend error', httpError(500)],
    ['a 401 only because Cognito was unreachable to renew the token', { ...httpError(401), renewalUnavailable: true }],
  ])('keeps the user signed in on %s', async (_name, error) => {
    auth.getMe.mockRejectedValue(error);
    await state().refreshUser();
    expect(state().user).toEqual(user);
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});
