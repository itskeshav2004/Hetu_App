jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import AsyncStorage from '@react-native-async-storage/async-storage';
import { PRIVACY_POLICY_VERSION } from '../src/content/privacyPolicy';
import { hasAcceptedPrivacyPolicy, recordPrivacyPolicyAcceptance } from '../src/services/privacyConsent';
import { usePrivacyStore } from '../src/store/privacy.store';

const KEY = 'hetu_privacy_policy_accepted_version';

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.restoreAllMocks();
  usePrivacyStore.setState({ status: 'unknown' });
});

describe('privacy policy consent', () => {
  it('has not been accepted on a fresh install', async () => {
    expect(await hasAcceptedPrivacyPolicy()).toBe(false);
  });

  it('remembers the accepted version', async () => {
    await recordPrivacyPolicyAcceptance();

    expect(await AsyncStorage.getItem(KEY)).toBe(PRIVACY_POLICY_VERSION);
    expect(await hasAcceptedPrivacyPolicy()).toBe(true);
  });

  it('asks again when the policy has changed since it was accepted', async () => {
    await AsyncStorage.setItem(KEY, 'an-older-version');

    expect(await hasAcceptedPrivacyPolicy()).toBe(false);
  });

  it('asks again rather than failing when storage cannot be read', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('disk error'));

    expect(await hasAcceptedPrivacyPolicy()).toBe(false);
  });
});

describe('usePrivacyStore', () => {
  it('requires acceptance until the policy has been accepted, then stays accepted', async () => {
    await usePrivacyStore.getState().load();
    expect(usePrivacyStore.getState().status).toBe('required');

    await usePrivacyStore.getState().accept();
    expect(usePrivacyStore.getState().status).toBe('accepted');

    // a later launch reads the saved answer
    usePrivacyStore.setState({ status: 'unknown' });
    await usePrivacyStore.getState().load();
    expect(usePrivacyStore.getState().status).toBe('accepted');
  });

  it('stays "required" when the acceptance could not be saved', async () => {
    await usePrivacyStore.getState().load();
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));

    await expect(usePrivacyStore.getState().accept()).rejects.toThrow('disk full');
    expect(usePrivacyStore.getState().status).toBe('required');
  });
});
