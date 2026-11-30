import {
  IMPORTANT_NOTICE_CHECKBOX_LABEL,
  IMPORTANT_NOTICE_INTRO,
  IMPORTANT_NOTICE_POINTS,
  IMPORTANT_NOTICE_TITLE,
} from '../src/content/importantNotice';
import { PRIVACY_POLICY_VERSION } from '../src/content/privacyPolicy';

// The notice wording was supplied as written, so these tests pin the parts that matter.
describe('important notice', () => {
  it('has the supplied title, framework list and the three points', () => {
    expect(IMPORTANT_NOTICE_TITLE).toBe('Important Notice: Educational & Self-Help Tool Only');
    expect(IMPORTANT_NOTICE_INTRO).toContain('Cognitive Behavioral Therapy (CBT)');
    expect(IMPORTANT_NOTICE_INTRO).toContain('Dialectical Behavior Therapy (DBT)');
    expect(IMPORTANT_NOTICE_INTRO).toContain('Acceptance and Commitment Therapy (ACT)');
    expect(IMPORTANT_NOTICE_INTRO).toContain('not a healthcare provider, medical device, or licensed therapy service');
    expect(IMPORTANT_NOTICE_POINTS.map((p) => p.label)).toEqual([
      'No Medical or Clinical Advice:',
      'No Therapeutic Relationship:',
      'Emergency Situations:',
    ]);
  });

  it('keeps the emergency number', () => {
    const emergency = IMPORTANT_NOTICE_POINTS.find((p) => p.label.startsWith('Emergency'));
    expect(emergency?.text).toContain('988 (in the US & Canada)');
  });

  it('has the agreement checkbox label', () => {
    expect(IMPORTANT_NOTICE_CHECKBOX_LABEL).toBe(
      'I understand and agree that HetuAI is an AI-powered self-help tool and not a substitute for professional medical or mental health care.'
    );
  });

  it('was released under a newer policy version, so devices that accepted the old one are asked again', () => {
    expect(PRIVACY_POLICY_VERSION > '2026-11-25').toBe(true);
  });
});
