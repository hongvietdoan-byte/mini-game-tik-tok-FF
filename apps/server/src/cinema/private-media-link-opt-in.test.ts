import { describe, expect, it } from 'vitest';
import { shouldAllowPrivateMediaLinks } from './private-media-link-opt-in';

describe('private media link E2E opt-in', () => {
  it('is disabled with an empty environment', () => {
    expect(shouldAllowPrivateMediaLinks({})).toBe(false);
  });

  it('requires the opt-in flag and the E2E run id', () => {
    expect(shouldAllowPrivateMediaLinks({ QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS: '1' })).toBe(false);
    expect(shouldAllowPrivateMediaLinks({ QUIZ_E2E_RUN_ID: 'run-1' })).toBe(false);
    expect(shouldAllowPrivateMediaLinks({
      QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS: '1',
      QUIZ_E2E_RUN_ID: 'run-1',
    })).toBe(true);
  });

  it('does not accept values other than the exact opt-in flag', () => {
    expect(shouldAllowPrivateMediaLinks({
      QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS: 'true',
      QUIZ_E2E_RUN_ID: 'run-1',
    })).toBe(false);
  });
});
