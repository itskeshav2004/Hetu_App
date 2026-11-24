import { create } from 'zustand';
import { hasAcceptedPrivacyPolicy, recordPrivacyPolicyAcceptance } from '../services/privacyConsent';

interface PrivacyState {
  /** 'unknown' until the stored answer has been read */
  status: 'unknown' | 'required' | 'accepted';
  load: () => Promise<void>;
  /** Save the acceptance. Throws, leaving the status as it was, if it could not be saved. */
  accept: () => Promise<void>;
}

export const usePrivacyStore = create<PrivacyState>((set) => ({
  status: 'unknown',

  load: async () => {
    set({ status: (await hasAcceptedPrivacyPolicy()) ? 'accepted' : 'required' });
  },

  accept: async () => {
    await recordPrivacyPolicyAcceptance();
    set({ status: 'accepted' });
  },
}));
