import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  calculateDrawerScore,
  calculateGuesserScore,
  isCloseGuess,
  type RoomStateSnapshot,
} from '@scribble/shared';
import { GameRoom, type RoomEmitter } from './gameEngine.js';

function createMockEmitter() {
  const snapshots = new Map<string, RoomStateSnapshot>();
  const roomChats: string[] = [];
  const playerChats = new Map<string, string[]>();

  const emitter: RoomEmitter = {
    emitStateToPlayer: (pid, snap) => snapshots.set(pid, snap),
    emitChatToRoom: (msg) => roomChats.push(msg.text),
    emitChatToPlayer: (pid, msg) => {
      const list = playerChats.get(pid) ?? [];
      list.push(msg.text);
      playerChats.set(pid, list);
    },
    emitChatToSolvers: () => {},
    emitHintUpdate: () => {},
    emitPlayerGuessed: () => {},
    emitDrawStrokeStart: () => {},
    emitDrawStrokePoints: () => {},
    emitDrawStrokeEnd: () => {},
    emitDrawFill: () => {},
    emitDrawClear: () => {},
    emitDrawSync: () => {},
    emitKicked: () => {},
    onRoomEmpty: () => {},
  };

  return { emitter, snapshots, roomChats, playerChats };
}

describe('Scoring & Close Guess', () => {
  it('awards more points to faster and earlier guessers', () => {
    const fastFirst = calculateGuesserScore({
      timeLeftSec: 70,
      drawTimeSec: 80,
      guessRank: 1,
      gameMode: 'classic',
      chaosTwist: null,
    });
    const slowSecond = calculateGuesserScore({
      timeLeftSec: 20,
      drawTimeSec: 80,
      guessRank: 2,
      gameMode: 'classic',
      chaosTwist: null,
    });
    expect(fastFirst).toBeGreaterThan(slowSecond);
  });

  it('scales drawer score with number of correct guessers', () => {
    const none = calculateDrawerScore({
      correctCount: 0,
      totalGuessers: 3,
      guesserPointsList: [],
      gameMode: 'classic',
      chaosTwist: null,
    });
    const one = calculateDrawerScore({
      correctCount: 1,
      totalGuessers: 3,
      guesserPointsList: [400],
      gameMode: 'classic',
      chaosTwist: null,
    });
    const all = calculateDrawerScore({
      correctCount: 3,
      totalGuessers: 3,
      guesserPointsList: [400, 350, 300],
      gameMode: 'classic',
      chaosTwist: null,
    });
    expect(none).toBe(0);
    expect(all).toBeGreaterThan(one);

    const fastGuesser = calculateGuesserScore({
      timeLeftSec: 70,
      drawTimeSec: 80,
      guessRank: 1,
      gameMode: 'classic',
      chaosTwist: null,
    });
    const drawerWithFastGuesser = calculateDrawerScore({
      correctCount: 1,
      totalGuessers: 1,
      guesserPointsList: [fastGuesser],
      gameMode: 'classic',
      chaosTwist: null,
    });
    expect(fastGuesser).toBeGreaterThan(drawerWithFastGuesser);
  });

  it('detects close guesses via edit distance', () => {
    expect(isCloseGuess('aple', 'apple')).toBe(true);
    expect(isCloseGuess('apple', 'apple')).toBe(false);
    expect(isCloseGuess('banana', 'elephant')).toBe(false);
  });
});

describe('GameRoom State Machine', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs a full 2-player, 1-round game through choosing, drawing, guessing, turn_end, and game_over', () => {
    const { emitter, snapshots, playerChats } = createMockEmitter();
    const room = new GameRoom('TEST01', emitter);

    room.addOrReconnectPlayer({
      playerId: 'p1',
      name: 'Alice',
      avatarId: 'fox',
      avatarBg: '#FDBA74',
    });
    room.addOrReconnectPlayer({
      playerId: 'p2',
      name: 'Bob',
      avatarId: 'cat',
      avatarBg: '#93C5FD',
    });

    room.updateRules('p1', {
      rounds: 1,
      wordChoices: 4,
      drawTime: 60,
      customWords: ['apple', 'banana', 'cherry', 'dragon'],
      customWordsOnly: true,
    });

    const started = room.startGame('p1');
    expect(started.ok).toBe(true);

    // Turn 1: p1 choosing from 4 words
    const p1Snap1 = snapshots.get('p1')!;
    const p2Snap1 = snapshots.get('p2')!;
    expect(p1Snap1.phase).toBe('choosing');
    expect(p1Snap1.wordOptions).toHaveLength(4);
    expect(p2Snap1.wordOptions).toBeNull();

    const chosen1 = p1Snap1.wordOptions![0];
    room.pickWord('p1', chosen1);

    expect(snapshots.get('p1')!.phase).toBe('drawing');
    expect(snapshots.get('p1')!.secretWord).toBe(chosen1);
    expect(snapshots.get('p2')!.secretWord).toBeNull();

    // p2 sends a close guess first (if length >= 4, drop last char)
    room.handleChat('p2', chosen1.slice(0, -1));
    expect(playerChats.get('p2')?.some((t) => t.includes('close'))).toBe(true);

    // p2 guesses correctly -> ends turn immediately since all guessers solved
    room.handleChat('p2', chosen1);
    expect(snapshots.get('p1')!.phase).toBe('turn_end');
    expect(
      snapshots.get('p1')!.players.find((p) => p.id === 'p2')!.score,
    ).toBeGreaterThan(0);
    expect(
      snapshots.get('p1')!.players.find((p) => p.id === 'p1')!.score,
    ).toBeGreaterThan(0);

    // Advance past TURN_END_SECONDS (5s) -> Turn 2 starts for Bob (p2)
    vi.advanceTimersByTime(5100);
    const p2Snap2 = snapshots.get('p2')!;
    expect(p2Snap2.phase).toBe('choosing');
    expect(p2Snap2.drawerId).toBe('p2');

    const chosen2 = p2Snap2.wordOptions![0];
    room.pickWord('p2', chosen2);
    room.handleChat('p1', chosen2);
    expect(snapshots.get('p1')!.phase).toBe('turn_end');

    // Advance past TURN_END_SECONDS -> Game Over after 1 round
    vi.advanceTimersByTime(5100);
    expect(snapshots.get('p1')!.phase).toBe('game_over');

    room.dispose();
  });
});
