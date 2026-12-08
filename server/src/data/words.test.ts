import { describe, expect, it } from 'vitest';
import { DEFAULT_ROOM_RULES } from '@scribble/shared';
import {
  WORD_BANK,
  getEligibleWordPool,
  getWordBankStats,
  pickWordChoices,
} from './words.js';

describe('Word Bank & Word Picker', () => {
  it('contains a large bank with mostly 1-word, fewer 2-word, and fewest 3-word phrases', () => {
    const stats = getWordBankStats();
    expect(stats.total).toBeGreaterThanOrEqual(1100);
    expect(stats.one).toBeGreaterThan(stats.two * 2);
    expect(stats.two).toBeGreaterThan(stats.three * 2);
    expect(stats.three).toBeGreaterThanOrEqual(80);
  });

  it('respects maxWordCount filtering (1, 2, 3)', () => {
    const pool1 = getEligibleWordPool({ ...DEFAULT_ROOM_RULES, maxWordCount: 1 });
    expect(pool1.every((w) => w.split(' ').length === 1)).toBe(true);

    const pool2 = getEligibleWordPool({ ...DEFAULT_ROOM_RULES, maxWordCount: 2 });
    expect(pool2.every((w) => w.split(' ').length <= 2)).toBe(true);
    expect(pool2.some((w) => w.split(' ').length === 2)).toBe(true);

    const pool3 = getEligibleWordPool({ ...DEFAULT_ROOM_RULES, maxWordCount: 3 });
    expect(pool3.length).toBe(WORD_BANK.length);
    expect(pool3.some((w) => w.split(' ').length === 3)).toBe(true);
  });

  it('supports customWordsOnly and mixed customWords', () => {
    const custom = ['alpha beta', 'gamma', 'delta omega', 'epsilon'];
    const onlyPool = getEligibleWordPool({
      ...DEFAULT_ROOM_RULES,
      customWords: custom,
      customWordsOnly: true,
    });
    expect(onlyPool).toEqual(custom);

    const choices = pickWordChoices(
      {
        ...DEFAULT_ROOM_RULES,
        wordChoices: 4,
        customWords: custom,
        customWordsOnly: true,
      },
      new Set(),
    );
    expect(choices).toHaveLength(4);
    expect(new Set(choices).size).toBe(4);
    for (const c of choices) {
      expect(custom).toContain(c);
    }
  });
});
