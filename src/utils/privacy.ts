import { Alert, Linking } from 'react-native';
import { PRIVACY_POLICY_URL } from '../constants/config';

/** Opens the privacy policy in the device's browser. */
export async function openPrivacyPolicy(): Promise<void> {
  try {
    await Linking.openURL(PRIVACY_POLICY_URL);
  } catch {
    Alert.alert('Could not open the page', `You can read our privacy policy at ${PRIVACY_POLICY_URL}`);
  }
}
