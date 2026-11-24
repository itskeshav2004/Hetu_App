import {
  confirmResetPassword,
  confirmSignUp,
  getCurrentUser,
  resendSignUpCode,
  resetPassword,
  signIn,
  signInWithRedirect,
  signOut,
  signUp,
} from 'aws-amplify/auth';
import api from './api';
import { isNetworkError } from '../utils/errors';
import type { UserOut } from '../types/api.types';

export type SignInOutcome = 'signed_in' | 'confirm_sign_up' | 'reset_password';
export type GoogleSignInOutcome = 'signed_in' | 'cancelled';

/** Amplify reports a closed browser sheet as this error, with the message "canceled". */
function isCancelledByUser(e: unknown): boolean {
  const err = e as { name?: string; message?: string } | null;
  return err?.name === 'OAuthSignInException' && err.message === 'canceled';
}

/**
 * Auth service: users sign in either with an email and password or with Google, and
 * both go straight to Cognito (through Amplify); the password never reaches our backend.
 * Only /auth/me, which gives the app its backend user, calls our API.
 */
export const AuthService = {
  // ---- Email and password ----

  /** Creates the account; Cognito emails a verification code. */
  async signUp(email: string, password: string, fullName: string): Promise<'confirm_sign_up' | 'done'> {
    const { nextStep } = await signUp({
      username: email,
      password,
      options: { userAttributes: { email, name: fullName } },
    });
    return nextStep.signUpStep === 'DONE' ? 'done' : 'confirm_sign_up';
  },

  async confirmSignUp(email: string, code: string): Promise<void> {
    await confirmSignUp({ username: email, confirmationCode: code });
  },

  async resendSignUpCode(email: string): Promise<void> {
    await resendSignUpCode({ username: email });
  },

  async signIn(email: string, password: string): Promise<SignInOutcome> {
    const attempt = () => signIn({ username: email, password });
    let result;
    try {
      result = await attempt();
    } catch (e) {
      // A session is left over (e.g. the backend was unreachable at launch): replace it
      if ((e as Error)?.name !== 'UserAlreadyAuthenticatedException') throw e;
      await signOut();
      result = await attempt();
    }

    switch (result.nextStep.signInStep) {
      case 'DONE':
        return 'signed_in';
      case 'CONFIRM_SIGN_UP':
        return 'confirm_sign_up';
      case 'RESET_PASSWORD':
        return 'reset_password';
      default:
        // The pool has no MFA or forced password change, so any other step is unexpected
        throw new Error(`Unsupported sign-in step: ${result.nextStep.signInStep}`);
    }
  },

  /** Emails a code for choosing a new password. */
  async resetPassword(email: string): Promise<void> {
    await resetPassword({ username: email });
  },

  async confirmResetPassword(email: string, code: string, newPassword: string): Promise<void> {
    await confirmResetPassword({ username: email, confirmationCode: code, newPassword });
  },

  // ---- Google ----

  /**
   * Opens Google in the system browser and, once the user has chosen an account,
   * stores the Cognito tokens. New users are created in Cognito on their first sign-in.
   * Returns 'cancelled' if the user closed the browser.
   *
   * The private session means no browser cookies are shared with the app: iOS then
   * doesn't ask permission to sign in with amazoncognito.com, and signOut() always
   * clears the local tokens, even when its logout page is dismissed.
   */
  async signInWithGoogle(): Promise<GoogleSignInOutcome> {
    const attempt = () => signInWithRedirect({ provider: 'Google', options: { preferPrivateSession: true } });
    try {
      try {
        await attempt();
      } catch (e) {
        // A session is left over (e.g. the backend was unreachable at launch): replace it
        if ((e as Error)?.name !== 'UserAlreadyAuthenticatedException') throw e;
        await signOut();
        await attempt();
      }
    } catch (e) {
      if (isCancelledByUser(e)) return 'cancelled';
      throw e;
    }
    return 'signed_in';
  },

  // ---- Session ----

  /**
   * Ends this device's session and revokes its refresh token. The local tokens are
   * removed even if Cognito can't be told. For a user who signed in with Google, Amplify
   * also briefly opens Cognito's logout page in the browser. Other devices stay signed in.
   */
  async signOut(): Promise<void> {
    await signOut();
  },

  /**
   * Whether tokens are stored on this device. No refresh is forced, so an offline launch
   * with an expired access token still counts as signed in (the user can read cached data).
   */
  async hasSession(): Promise<boolean> {
    try {
      await getCurrentUser();
      return true;
    } catch (e) {
      return isNetworkError(e);
    }
  },

  /**
   * GET /auth/me. The first call after the first sign-in (either way) also creates the backend user.
   */
  async getMe(): Promise<UserOut> {
    const res = await api.get<UserOut>('/auth/me');
    return res.data;
  },

  /**
   * DELETE /auth/me: permanently deletes the account. The backend removes everything stored
   * about the user and then their Cognito sign-in, so the local session is dead afterwards;
   * the caller clears it. Safe to repeat if it fails part way.
   */
  async deleteAccount(): Promise<void> {
    await api.delete('/auth/me');
  },
};
