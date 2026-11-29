/**
 * The privacy policy as shown inside the app (first launch, and Profile → Privacy Policy).
 *
 * This mirrors the web page at PRIVACY_POLICY_URL (HetuEngine_Website/frontend/public/privacy/
 * index.html). When the policy changes, change both, then bump PRIVACY_POLICY_VERSION so that
 * everyone is asked to accept it again.
 *
 * Text may use **bold**; nothing else.
 */

/** Which wording the user accepted. Change it whenever the policy changes in a way users must agree to again. */
export const PRIVACY_POLICY_VERSION = '2026-11-29';
export const PRIVACY_POLICY_UPDATED = '29 November 2026';

export type PolicyBlock =
  | { type: 'subheading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'providers'; rows: { name: string; purpose: string; receives: string }[] };

export interface PolicySection {
  title: string;
  blocks: PolicyBlock[];
}

export const PRIVACY_POLICY_SUMMARY: string[] = [
  'You sign in with Google, or with an email address and a password. If you use Google, we get your name and email address, not your Google password or any other Google data.',
  'We store what you tell the app: your profile, your conversations and the personality insights built from them.',
  'Your messages are processed by an AI service (Microsoft Azure OpenAI) so that Hetu can reply to you.',
  'We do not sell your personal information, and the app has no advertising or analytics trackers.',
  'You can delete conversations, or your whole account, in the app at any time.',
];

export const PRIVACY_POLICY_SECTIONS: PolicySection[] = [
  {
    title: '1. Who this policy covers',
    blocks: [
      {
        type: 'paragraph',
        text: 'This policy explains how Hetu ("Hetu", "we", "us") handles personal information when you use the Hetu mobile app (the "App") and the website at hetuengine.ai (the "Website").',
      },
      {
        type: 'paragraph',
        text: 'If you reach Hetu through a business that has added it to its own tools (for example, a customer-support integration), that business decides what data is sent to Hetu and is responsible for telling you about it. This policy is about the App and the Website.',
      },
    ],
  },
  {
    title: '2. Information we collect',
    blocks: [
      { type: 'subheading', text: 'Account information' },
      {
        type: 'paragraph',
        text: 'You can sign in to the App with your Google account, or create an account with an email address and a password.',
      },
      {
        type: 'list',
        items: [
          '**Google:** Google shares your **name**, your **email address** (and whether Google has verified it) and a unique account identifier. We do not receive your Google password and we do not access your Gmail, contacts, Drive, calendar or any other Google data. We use Google sign-in only to identify you.',
          '**Email and password:** you give us your **name** and **email address** and choose a **password**. Your password is handled by Amazon Cognito, which keeps it in a protected (hashed) form. It is never sent to our own servers and we cannot see it. We email you a verification code to confirm your address, and again if you ask to reset your password.',
        ],
      },

      { type: 'subheading', text: 'Profile information you provide' },
      {
        type: 'paragraph',
        text: 'During onboarding and in your profile you can give us details such as your age, gender, location, race or ethnicity, occupation, education, hobbies, family details, a short bio and resume text, along with your answers to the onboarding questionnaire. You choose what to share. This information helps Hetu respond in a way that fits you.',
      },

      { type: 'subheading', text: 'Conversations and insights' },
      {
        type: 'list',
        items: [
          'The messages you send to Hetu and the replies it gives you.',
          "Information we work out from your answers and conversations, such as a conversation's topic, sentiment, urgency and intention, and personality insights (Sattva, Rajas and Tamas scores and related traits).",
          'Ratings and comments if you give feedback on a conversation.',
        ],
      },

      { type: 'subheading', text: 'Voice input' },
      {
        type: 'paragraph',
        text: 'If you use voice input, your speech is turned into text **on your device**. The audio recording is not uploaded to our servers. Only the resulting text is sent, in the same way as a message you type. The App asks for microphone permission for this and you can turn it off in your device settings.',
      },

      { type: 'subheading', text: 'Usage and technical information' },
      {
        type: 'list',
        items: [
          'How much of your daily AI allowance you have used, and when it resets.',
          'Standard server and security logs, such as IP address, request details and timestamps, which we use to keep the service secure and to prevent abuse.',
        ],
      },

      { type: 'subheading', text: 'Information stored on your device' },
      {
        type: 'paragraph',
        text: "The App keeps a local copy of your profile and conversations so that it can show them quickly and work with a poor connection. Your sign-in tokens are kept in your device's secure storage (iOS Keychain or Android Keystore). This local data is removed when you sign out. The App also remembers that you accepted this policy, and which version, on your device.",
      },

      { type: 'subheading', text: 'Website sign-ups' },
      {
        type: 'paragraph',
        text: 'If you register for the beta on the Website, we collect the name, email address, use case and any context you type into the form, so that we can contact you about the beta.',
      },

      { type: 'subheading', text: 'Sensitive information' },
      {
        type: 'paragraph',
        text: 'Conversations with Hetu, and some profile fields, can reveal sensitive information, for example about your emotional wellbeing, health or race or ethnicity. You are never required to share this. If you choose to, you are asking us to process it for the purposes in this policy, and we treat it with extra care: we use it only to provide and secure the service for you, never for advertising.',
      },
    ],
  },
  {
    title: '3. How we use your information',
    blocks: [
      {
        type: 'list',
        items: [
          'To create your account and sign you in, and to email you verification codes.',
          "To generate Hetu's replies and personalise them to your profile and conversation history.",
          'To produce the personality and conversation insights shown to you in the App.',
          'To check messages for harmful content and keep the service safe.',
          'To enforce usage limits, prevent abuse and protect the security of the service.',
          'To maintain the service, fix problems and respond to your requests.',
          'To meet our legal obligations.',
        ],
      },
      {
        type: 'paragraph',
        text: 'If you are in the European Economic Area, the United Kingdom or a similar region, our legal bases are: performing our contract with you (providing the App), your consent (for sensitive information you choose to share), our legitimate interests in keeping the service secure and working, and compliance with the law.',
      },
    ],
  },
  {
    title: '4. AI processing and the companies that help us',
    blocks: [
      { type: 'paragraph', text: 'We share information with the following providers only as needed to run the service:' },
      {
        type: 'providers',
        rows: [
          {
            name: 'Google',
            purpose: 'Sign-in with your Google account, if you choose it.',
            receives: 'Your sign-in with Google. We receive your name, email address and account identifier back.',
          },
          {
            name: 'Amazon Web Services (AWS)',
            purpose:
              'Hosting, our database, networking and security, user authentication (Amazon Cognito) and the emails we send you for verification and password resets (Amazon SES).',
            receives: 'Everything the App stores and transmits, as described above.',
          },
          {
            name: 'Microsoft Azure OpenAI Service',
            purpose: "Generates Hetu's replies and the insights described above.",
            receives:
              "Your messages, plus the profile and personality details needed to personalise replies. Under Microsoft's terms for Azure OpenAI, this data is not used to train Microsoft's or OpenAI's models.",
          },
          {
            name: 'Microsoft Azure AI Content Safety',
            purpose: 'Checks messages for harmful content.',
            receives: 'The text of your messages.',
          },
          {
            name: 'Cloudflare and Brevo (Website only)',
            purpose: 'Cloudflare hosts the Website and stores beta sign-ups. Brevo sends the confirmation email.',
            receives: 'The details you enter in the beta form.',
          },
        ],
      },
      {
        type: 'paragraph',
        text: "Hetu's replies are generated by AI. They can be wrong or incomplete, and are not medical, psychological or professional advice.",
      },
    ],
  },
  {
    title: '5. When we share information',
    blocks: [
      {
        type: 'paragraph',
        text: 'We **do not sell** your personal information and we do not share it for advertising. We share it only:',
      },
      {
        type: 'list',
        items: [
          'with the providers listed above, who process it on our behalf;',
          'if the law requires it, or to protect the rights, safety or security of our users, us or others;',
          'in connection with a merger, acquisition or sale of assets, in which case we will tell you and your information stays covered by this policy or one at least as protective.',
        ],
      },
    ],
  },
  {
    title: '6. How long we keep it',
    blocks: [
      {
        type: 'paragraph',
        text: 'We keep your information for as long as you have an account. When you delete a conversation in the App, its messages and related insights are deleted from our database. When you delete your account in the App, we immediately delete your profile, conversations, insights and usage records, and your sign-in. If you ask us by email instead, we do the same within 30 days. We may keep something only where we are legally required to. Routine backups may keep copies for a short time before they are overwritten. Server and security logs are kept only as long as needed for security and troubleshooting.',
      },
    ],
  },
  {
    title: '7. Your choices and rights',
    blocks: [
      {
        type: 'list',
        items: [
          '**Edit:** you can update your profile in the App at any time.',
          '**Delete conversations:** you can delete any conversation in the App.',
          '**Delete your account:** in the App, open the Profile tab and tap Delete account. This permanently deletes your account and the data we hold about you. You can also email us at the address below and we will do it for you.',
          '**Microphone:** you can withdraw microphone permission in your device settings.',
          '**Access, correction, portability, objection and withdrawing consent:** depending on where you live (for example under the GDPR, the UK GDPR or California law), you may have the right to ask for a copy of your data, to have it corrected, to object to or restrict certain processing, and to withdraw consent you gave us. Email us and we will respond within the time the law requires. You will not be treated differently for exercising these rights.',
          'You also have the right to complain to your local data protection authority.',
        ],
      },
    ],
  },
  {
    title: '8. Security',
    blocks: [
      {
        type: 'paragraph',
        text: "Data sent between the App and our servers is encrypted in transit (HTTPS), and the database that stores your profile, conversations and insights is encrypted at rest. Your sign-in tokens are held in your device's secure storage, access to our systems is restricted, and requests to our API are protected against abuse. No system is perfectly secure, so we cannot guarantee absolute security, but we work to protect your information and will notify you and the relevant authorities of a breach where the law requires it.",
      },
    ],
  },
  {
    title: '9. Where your data is processed',
    blocks: [
      {
        type: 'paragraph',
        text: 'Our servers are operated mainly in the United States, and our AI providers may process data in other regions. If you are outside the United States, your information will be transferred to and processed in countries whose data protection laws may differ from yours. Where required, we rely on appropriate safeguards for these transfers.',
      },
    ],
  },
  {
    title: '10. Children',
    blocks: [
      {
        type: 'paragraph',
        text: 'Hetu is not directed to children under 13, and we do not knowingly collect personal information from them. If you believe a child has given us personal information, contact us and we will delete it.',
      },
    ],
  },
  {
    title: '11. Changes to this policy',
    blocks: [
      {
        type: 'paragraph',
        text: 'We may update this policy from time to time. We will change the date at the top, and if the changes are significant we will tell you in the App or by email before they take effect. If the changes need your agreement, the App will ask you to read and accept the new version.',
      },
    ],
  },
  {
    title: '12. Contact us',
    blocks: [
      {
        type: 'paragraph',
        text: 'For questions about this policy, or to use any of your rights, email support@hetuengine.ai.',
      },
    ],
  },
];
