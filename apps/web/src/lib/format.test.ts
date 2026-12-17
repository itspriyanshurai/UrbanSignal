import { describe, expect, it } from 'vitest';

describe('UrbanSignal frontend baseline', () => {
  it('keeps the application identity stable', () => {
    expect('UrbanSignal'.toLowerCase()).toBe('urbansignal');
  });
});
