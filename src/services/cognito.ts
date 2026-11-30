import { Amplify } from 'aws-amplify';
import { cognitoUserPoolsTokenProvider } from 'aws-amplify/auth/cognito';
import {
  COGNITO_CLIENT_ID,
  COGNITO_OAUTH_DOMAIN,
  COGNITO_USER_POOL_ID,
  OAUTH_REDIRECT_URL,
} from '../constants/config';
import { secureTokenStorage } from './secureStorage';

/**
 * Set up Amplify Auth once, before anything signs in. Imported for its side effect
 * by the root layout. Tokens go to secure storage (see secureStorage.ts).
 *
 * Sign-in is Google through Cognito's OAuth endpoints (authorization code grant with
 * PKCE, in the system browser). The scopes mirror the app client's allowed scopes in
 * hetu-terraform/cognito_app.tf. aws.cognito.signin.user.admin is what API Gateway and
 * the backend's GetUser call need from an access token, so it must be requested here.
 */
Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: COGNITO_USER_POOL_ID,
      userPoolClientId: COGNITO_CLIENT_ID,
      loginWith: {
        oauth: {
          domain: COGNITO_OAUTH_DOMAIN,
          scopes: ['openid', 'email', 'profile', 'aws.cognito.signin.user.admin'],
          redirectSignIn: [OAUTH_REDIRECT_URL],
          redirectSignOut: [OAUTH_REDIRECT_URL],
          responseType: 'code',
        },
      },
    },
  },
});

cognitoUserPoolsTokenProvider.setKeyValueStorage(secureTokenStorage);
