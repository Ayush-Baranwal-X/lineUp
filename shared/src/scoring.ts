import type { ChaosTwist, GameMode } from './types.js';

export function normalizeWord(word: string): string {
  return word.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function countWordsInPhrase(phrase: string): number {
  const normalized = normalizeWord(phrase);
  if (!normalized) return 0;
  return normalized.split(' ').length;
}

export function parseCustomWordsInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const cleaned = part.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 1 || cleaned.length > 48) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

export function levenshteinDistance(a: string, b: string): number {
  const s = normalizeWord(a);
  const t = normalizeWord(b);
  if (s === t) return 0;
  if (s.length === 0) return t.length;
  if (t.length === 0) return s.length;

  const prev = new Array<number>(t.length + 1);
  const curr = new Array<number>(t.length + 1);
  for (let j = 0; j <= t.length; j++) prev[j] = j;

  for (let i = 1; i <= s.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= t.length; j++) prev[j] = curr[j];
  }
  return prev[t.length];
}

export function isCloseGuess(guess: string, target: string): boolean {
  const g = normalizeWord(guess);
  const t = normalizeWord(target);
  if (!g || g === t) return false;
  const dist = levenshteinDistance(g, t);
  const maxDist = t.length <= 4 ? 1 : 2;
  return dist > 0 && dist <= maxDist;
}

export function calculateGuesserScore(params: {
  timeLeftSec: number;
  drawTimeSec: number;
  guessRank: number; // 1-indexed order of correct guesser
  gameMode: GameMode;
  chaosTwist: ChaosTwist | null;
}): number {
  const { timeLeftSec, drawTimeSec, guessRank, gameMode, chaosTwist } = params;
  const ratio = Math.max(0, Math.min(1, timeLeftSec / Math.max(1, drawTimeSec)));
  const speedPoints = Math.round(200 + 350 * ratio);
  const rankBonus = guessRank === 1 ? 75 : guessRank === 2 ? 40 : guessRank === 3 ? 15 : 0;

  let multiplier = 1;
  if (gameMode === 'no_hints') multiplier *= 1.25;
  if (gameMode === 'chaos' && chaosTwist === 'double_points') multiplier *= 2;

  return Math.round((speedPoints + rankBonus) * multiplier);
}

export function calculateDrawerScore(params: {
  correctCount: number;
  totalGuessers: number;
  guesserPointsList: number[];
  gameMode: GameMode;
  chaosTwist: ChaosTwist | null;
}): number {
  const { correctCount, totalGuessers, guesserPointsList, gameMode, chaosTwist } = params;
  if (correctCount <= 0 || totalGuessers <= 0) return 0;

  const solveRatio = Math.min(1, correctCount / totalGuessers);
  const avgGuesserPts =
    guesserPointsList.reduce((sum, p) => sum + p, 0) / Math.max(1, guesserPointsList.length);

  // Supportive drawer reward: scales with solve ratio & speed, while keeping guessing more rewarding
  const base = Math.round(180 * solveRatio + 0.15 * avgGuesserPts);

  let multiplier = 1;
  if (gameMode === 'chaos' && chaosTwist === 'double_points') multiplier *= 2;

  return Math.round(base * multiplier);
}

export function createMaskedWord(word: string, revealedIndices: Set<number>): string {
  return [...word]
    .map((ch, idx) => {
      if (ch === ' ') return ' ';
      if (ch === '-' || ch === "'") return ch;
      return revealedIndices.has(idx) ? ch : '_';
    })
    .join('');
}
