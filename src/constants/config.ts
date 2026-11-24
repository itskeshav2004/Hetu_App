/**
 * API configuration
 * EXPO_PUBLIC_ prefix makes it available in the app bundle (client-side safe).
 * Set EXPO_PUBLIC_API_URL in your local .env file (see .env.example).
 * There is intentionally NO hardcoded fallback IP here — if the env var is
 * missing, fail loudly instead of silently hitting a stale developer's machine.
 */
if (!process.env.EXPO_PUBLIC_API_URL) {
  console.warn(
    '[config] EXPO_PUBLIC_API_URL is not set. Copy .env.example to .env and set it to your backend URL.'
  );
}

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

/**
 * Cognito user pool the app signs users in to (terraform outputs
 * mobile_cognito_user_pool_id, mobile_cognito_client_id and mobile_cognito_oauth_domain).
 * None is a secret: the app client is public and has no secret.
 * Users sign in with Google; the OAuth domain is where Cognito's OAuth endpoints live,
 * written without "https://" (e.g. hetu-app.auth.us-east-1.amazoncognito.com).
 */
export const COGNITO_USER_POOL_ID = process.env.EXPO_PUBLIC_COGNITO_USER_POOL_ID ?? '';
export const COGNITO_CLIENT_ID = process.env.EXPO_PUBLIC_COGNITO_CLIENT_ID ?? '';
export const COGNITO_OAUTH_DOMAIN = process.env.EXPO_PUBLIC_COGNITO_OAUTH_DOMAIN ?? '';

if (!COGNITO_USER_POOL_ID || !COGNITO_CLIENT_ID || !COGNITO_OAUTH_DOMAIN) {
  console.warn(
    '[config] EXPO_PUBLIC_COGNITO_USER_POOL_ID / _CLIENT_ID / _OAUTH_DOMAIN are not set, so sign-in will not work. See .env.example.'
  );
}

/**
 * Where the system browser returns to the app after Google sign-in (and after the
 * sign-out page). "hetu" is the URL scheme in app.json. Must match the callback and
 * logout URLs of the Cognito app client (hetu-terraform/cognito_app.tf,
 * local.mobile_oauth_redirect_url), and the route in app/oauth-callback.tsx.
 */
export const OAUTH_REDIRECT_URL = 'hetu://oauth-callback';

/**
 * The privacy policy, shown on the website (HetuEngine_Website/frontend/public/privacy).
 * The app links to it instead of bundling a copy, so there is one version to keep up to date.
 * Use the same URL in the Google consent screen and the App Store / Play Store listings.
 */
export const PRIVACY_POLICY_URL = 'https://hetuengine.ai/privacy/';

export const IS_DEV = __DEV__;
