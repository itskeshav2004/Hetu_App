import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '../src/constants/colors';

/**
 * Landing spot for the OAuth redirect (hetu://oauth-callback, see OAUTH_REDIRECT_URL).
 *
 * Amplify completes the sign-in itself from this URL. But when the system browser hands
 * the URL back to the app, Expo Router also tries to navigate to it, and without a
 * matching route would show "Unmatched route". This screen just steps out of the way:
 * back to where the user started the sign-in (or sign-out).
 */
export default function OAuthCallback() {
  const router = useRouter();

  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg.primary }}>
      <ActivityIndicator size="large" color={Colors.teal[500]} />
    </View>
  );
}
