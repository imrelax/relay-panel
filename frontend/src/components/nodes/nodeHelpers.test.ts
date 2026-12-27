import { describe, expect, it } from 'vitest';
import { usageColor } from './NodeResourceBar';

describe('usageColor', () => {
  it('is green below the 70% warning threshold', () => {
    expect(usageColor(0)).toBe('#059669');
    expect(usageColor(69)).toBe('#059669');
  });

  it('is orange in the 70–89% band', () => {
    expect(usageColor(70)).toBe('#d97706');
    expect(usageColor(89)).toBe('#d97706');
  });

  it('is red at or above 90%', () => {
    expect(usageColor(90)).toBe('#e11d48');
    expect(usageColor(100)).toBe('#e11d48');
  });
});
