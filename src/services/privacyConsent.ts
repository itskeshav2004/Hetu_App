import AsyncStorage from '@react-native-async-storage/async-storage';
import { PRIVACY_POLICY_VERSION } from '../content/privacyPolicy';

/**
 * Remembers which version of the privacy policy this device has accepted.
 *
 * It lives in plain AsyncStorage, not SecureStore, on purpose: AsyncStorage is erased when
 * the app is uninstalled, so reinstalling asks again ("the first time it is installed").
 * Secure storage can survive a reinstall on iOS. Signing out does not clear it: the
 * agreement belongs to the device, not to an account.
 */
const KEY = 'hetu_privacy_policy_accepted_version';

/** True when this device has accepted the current version of the policy. Any read problem counts as "not accepted". */
export async function hasAcceptedPrivacyPolicy(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === PRIVACY_POLICY_VERSION;
  } catch {
    return false;
  }
}

/** Records that the current version was accepted. Throws if it could not be saved. */
export async function recordPrivacyPolicyAcceptance(): Promise<void> {
  await AsyncStorage.setItem(KEY, PRIVACY_POLICY_VERSION);
}
