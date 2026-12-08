import {
  CHAOS_TWIST_META,
  DEFAULT_ROOM_RULES,
  MAX_INK_PER_TURN,
  MAX_PLAYERS_PER_ROOM,
  TURN_END_SECONDS,
  WORD_PICK_SECONDS,
  calculateDrawerScore,
  calculateGuesserScore,
  createMaskedWord,
  isCloseGuess,
  normalizeWord,
  parseCustomWordsInput,
  type ActionCallbackResult,
  type ChaosTwist,
  type ChatMessage,
  type DrawAction,
  type GamePhase,
  type Player,
  type PlayerProfileInput,
  type Point,
  type PublicRoomSummary,
  type RoomRules,
  type RoomStateSnapshot,
  type TurnEndSummary,
  type TurnPlayerDelta,
} from '@scribble/shared';
import { getEligibleWordPool, pickWordChoices } from '../data/words.js';

export interface RoomEmitter {
  emitStateToPlayer: (playerId: string, snapshot: RoomStateSnapshot) => void;
  emitChatToRoom: (msg: ChatMessage) => void;
  emitChatToPlayer: (playerId: string, msg: ChatMessage) => void;
  emitChatToSolvers: (playerIds: string[], msg: ChatMessage) => void;
  emitHintUpdate: (wordHint: string) => void;
  emitPlayerGuessed: (payload: {
    playerId: string;
    playerName: string;
    points: number;
    totalScore: number;
  }) => void;
  emitDrawStrokeStart: (
    excludePlayerId: string,
    payload: {
      actionId: string;
      color: string;
      size: number;
      isEraser?: boolean;
      point: Point;
      createdAt: number;
      inkRemaining: number;
    },
  ) => void;
  emitDrawStrokePoints: (
    excludePlayerId: string,
    payload: { actionId: string; points: Point[]; inkRemaining: number },
  ) => void;
  emitDrawStrokeEnd: (excludePlayerId: string, payload: { actionId: string }) => void;
  emitDrawFill: (
    excludePlayerId: string,
    payload: {
      actionId: string;
      color: string;
      x: number;
      y: number;
      createdAt: number;
      inkRemaining: number;
    },
  ) => void;
  emitDrawClear: (
    excludePlayerId: string,
    payload: { actionId: string; createdAt: number },
  ) => void;
  emitDrawSync: (payload: {
    drawHistory: DrawAction[];
    canUndo: boolean;
    canRedo: boolean;
    inkRemaining: number;
  }) => void;
  emitKicked: (playerId: string, reason: string) => void;
  onRoomEmpty: (roomId: string) => void;
}

const CHAOS_TWISTS: ChaosTwist[] = [
  'double_points',
  'tiny_brush',
  'no_eraser',
  'mirror_canvas',
  'speed_hints',
];

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export class GameRoom {
  public readonly roomId: string;
  private rules: RoomRules;
  private players: Player[] = [];
  private phase: GamePhase = 'lobby';
  private currentRound = 0;
  private turnOrder: string[] = [];
  private turnCursor = -1;
  private drawerId: string | null = null;
  private phaseEndsAt: number | null = null;
  private turnStartedAt: number | null = null;

  private wordOptions: string[] | null = null;
  private secretWord: string | null = null;
  private usedWords = new Set<string>();
  private revealedIndices = new Set<number>();
  private chaosTwist: ChaosTwist | null = null;

  private inkRemaining = MAX_INK_PER_TURN;
  private drawHistory: DrawAction[] = [];
  private redoStack: DrawAction[] = [];
  private activeStrokes = new Map<string, Extract<DrawAction, { type: 'stroke' }>>();

  private guessedOrder: Array<{ playerId: string; points: number; guessedInSec: number }> = [];
  private turnSummary: TurnEndSummary | null = null;

  private phaseTimer: ReturnType<typeof setTimeout> | null = null;
  private hintTimers: Array<ReturnType<typeof setTimeout>> = [];
  private disconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();

  private readonly emitter: RoomEmitter;

  constructor(roomId: string, emitter: RoomEmitter, initialRules?: Partial<RoomRules>) {
    this.roomId = roomId;
    this.emitter = emitter;
    this.rules = { ...DEFAULT_ROOM_RULES };
    if (initialRules) {
      this.applyRuleUpdates(initialRules);
    }
  }

  public getRules(): RoomRules {
    return { ...this.rules };
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public getConnectedPlayers(): Player[] {
    return this.players.filter((p) => p.connected);
  }

  public getPublicSummary(): PublicRoomSummary | null {
    if (!this.rules.isPublic) return null;
    const connected = this.getConnectedPlayers();
    if (connected.length === 0) return null;
    const host = connected.find((p) => p.isHost) ?? connected[0];
    return {
      roomId: this.roomId,
      hostName: host.name,
      playerCount: connected.length,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      phase: this.phase,
      gameMode: this.rules.gameMode,
      rounds: this.rules.rounds,
      currentRound: this.currentRound,
    };
  }

  public addOrReconnectPlayer(profile: PlayerProfileInput): ActionCallbackResult {
    const cleanName = profile.name.trim().slice(0, 20) || 'Artist';
    const existing = this.players.find((p) => p.id === profile.playerId);

    if (existing) {
      const pendingDisconnect = this.disconnectTimers.get(existing.id);
      if (pendingDisconnect) {
        clearTimeout(pendingDisconnect);
        this.disconnectTimers.delete(existing.id);
      }
      existing.name = cleanName;
      existing.avatarId = profile.avatarId;
      existing.avatarBg = profile.avatarBg;
      existing.connected = true;
      this.broadcastState();
      return { ok: true };
    }

    if (this.getConnectedPlayers().length >= MAX_PLAYERS_PER_ROOM) {
      return { ok: false, error: 'Room is full (max 12 players).' };
    }

    const isFirst = this.getConnectedPlayers().length === 0;
    const newPlayer: Player = {
      id: profile.playerId,
      name: cleanName,
      avatarId: profile.avatarId,
      avatarBg: profile.avatarBg,
      score: 0,
      isHost: isFirst,
      connected: true,
      hasGuessed: false,
      turnScoreDelta: 0,
      stats: {
        correctGuesses: 0,
        fastestGuessMs: null,
        totalPointsEarnedDrawing: 0,
      },
    };
    this.players.push(newPlayer);
    this.emitSystemMessage(`${newPlayer.name} joined the room.`);
    this.broadcastState();
    return { ok: true };
  }

  public handleDisconnect(playerId: string): void {
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.connected) return;

    player.connected = false;

    // Give a 12-second grace period for page reloads or flaky mobile connections before removing
    const timer = setTimeout(() => {
      this.disconnectTimers.delete(playerId);
      this.removePlayer(playerId);
    }, 12000);
    this.disconnectTimers.set(playerId, timer);

    this.broadcastState();
  }

  public removePlayer(playerId: string): void {
    const pendingDisconnect = this.disconnectTimers.get(playerId);
    if (pendingDisconnect) {
      clearTimeout(pendingDisconnect);
      this.disconnectTimers.delete(playerId);
    }

    const idx = this.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;

    const [removed] = this.players.splice(idx, 1);
    const remaining = this.getConnectedPlayers();

    if (remaining.length === 0) {
      this.clearAllTimers();
      this.emitter.onRoomEmpty(this.roomId);
      return;
    }

    if (removed.isHost) {
      remaining[0].isHost = true;
      this.emitSystemMessage(`${remaining[0].name} is now the room host.`);
    }

    this.emitSystemMessage(`${removed.name} left the room.`);

    // Handle active game disruption
    if (this.phase !== 'lobby' && this.phase !== 'game_over') {
      if (remaining.length < 2) {
        this.clearAllTimers();
        this.phase = 'lobby';
        this.drawerId = null;
        this.secretWord = null;
        this.wordOptions = null;
        this.phaseEndsAt = null;
        this.drawHistory = [];
        this.redoStack = [];
        this.emitSystemMessage('Not enough players to continue. Returned to lobby.');
        this.broadcastState();
        return;
      }

      if (this.drawerId === playerId) {
        if (this.phase === 'choosing') {
          this.clearAllTimers();
          this.beginNextTurn();
          return;
        }
        if (this.phase === 'drawing') {
          this.endTurn('drawer_left');
          return;
        }
      } else if (this.phase === 'drawing') {
        // Check if remaining non-drawer players have all guessed
        const guessers = remaining.filter((p) => p.id !== this.drawerId);
        if (guessers.length > 0 && guessers.every((p) => p.hasGuessed)) {
          this.endTurn('all_guessed');
          return;
        }
      }
    }

    this.broadcastState();
  }

  public updateProfile(
    playerId: string,
    updates: Partial<Omit<PlayerProfileInput, 'playerId'>>,
  ): void {
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return;
    if (typeof updates.name === 'string') {
      const cleaned = updates.name.trim().slice(0, 20);
      if (cleaned) player.name = cleaned;
    }
    if (updates.avatarId) player.avatarId = updates.avatarId;
    if (updates.avatarBg) player.avatarBg = updates.avatarBg;
    this.broadcastState();
  }

  public updateRules(playerId: string, partial: Partial<RoomRules>): void {
    const requester = this.players.find((p) => p.id === playerId);
    if (!requester?.isHost || this.phase !== 'lobby') return;

    this.applyRuleUpdates(partial);
    this.broadcastState();
  }

  private applyRuleUpdates(partial: Partial<RoomRules>): void {
    if (
      partial.wordChoices === 2 ||
      partial.wordChoices === 3 ||
      partial.wordChoices === 4 ||
      partial.wordChoices === 5
    ) {
      this.rules.wordChoices = partial.wordChoices;
    }
    if (
      typeof partial.drawTime === 'number' &&
      partial.drawTime >= 20 &&
      partial.drawTime <= 180 &&
      partial.drawTime % 10 === 0
    ) {
      this.rules.drawTime = partial.drawTime;
    }
    if (typeof partial.rounds === 'number' && partial.rounds >= 1 && partial.rounds <= 10) {
      this.rules.rounds = Math.floor(partial.rounds);
    }
    if (
      partial.maxWordCount === 1 ||
      partial.maxWordCount === 2 ||
      partial.maxWordCount === 3
    ) {
      this.rules.maxWordCount = partial.maxWordCount;
    }
    if (
      partial.gameMode === 'classic' ||
      partial.gameMode === 'ghost_ink' ||
      partial.gameMode === 'no_hints' ||
      partial.gameMode === 'ink_limit' ||
      partial.gameMode === 'chaos'
    ) {
      this.rules.gameMode = partial.gameMode;
    }
    if (Array.isArray(partial.customWords)) {
      this.rules.customWords = parseCustomWordsInput(partial.customWords.join(','));
    }
    if (typeof partial.customWordsOnly === 'boolean') {
      this.rules.customWordsOnly = partial.customWordsOnly;
    }
    if (typeof partial.isPublic === 'boolean') {
      this.rules.isPublic = partial.isPublic;
    }
  }

  public kickPlayer(requesterId: string, targetId: string): void {
    const requester = this.players.find((p) => p.id === requesterId);
    if (!requester?.isHost || requesterId === targetId) return;
    const target = this.players.find((p) => p.id === targetId);
    if (!target) return;
    this.emitter.emitKicked(targetId, 'You were removed from the room by the host.');
    this.removePlayer(targetId);
  }

  public startGame(requesterId: string): ActionCallbackResult {
    const requester = this.players.find((p) => p.id === requesterId);
    if (!requester?.isHost) {
      return { ok: false, error: 'Only the host can start the game.' };
    }
    if (this.phase !== 'lobby') {
      return { ok: false, error: 'Game is already in progress.' };
    }

    const connected = this.getConnectedPlayers();
    if (connected.length < 2) {
      return { ok: false, error: 'Need at least 2 players to start.' };
    }

    if (this.rules.customWordsOnly) {
      const pool = getEligibleWordPool(this.rules);
      if (pool.length < this.rules.wordChoices) {
        return {
          ok: false,
          error: `Add at least ${this.rules.wordChoices} custom words when "Use custom words only" is enabled.`,
        };
      }
    }

    for (const p of this.players) {
      p.score = 0;
      p.hasGuessed = false;
      p.turnScoreDelta = 0;
      p.stats = {
        correctGuesses: 0,
        fastestGuessMs: null,
        totalPointsEarnedDrawing: 0,
      };
    }

    this.usedWords.clear();
    this.currentRound = 1;
    this.turnOrder = connected.map((p) => p.id);
    this.turnCursor = -1;
    this.turnSummary = null;

    this.emitSystemMessage(`Game started! Round 1 of ${this.rules.rounds}.`);
    this.beginNextTurn();
    return { ok: true };
  }

  public playAgain(requesterId: string): void {
    const requester = this.players.find((p) => p.id === requesterId);
    if (!requester?.isHost || this.phase !== 'game_over') return;

    this.clearAllTimers();
    this.phase = 'lobby';
    this.currentRound = 0;
    this.drawerId = null;
    this.secretWord = null;
    this.wordOptions = null;
    this.phaseEndsAt = null;
    this.chaosTwist = null;
    this.turnSummary = null;
    this.drawHistory = [];
    this.redoStack = [];
    this.activeStrokes.clear();

    for (const p of this.players) {
      p.score = 0;
      p.hasGuessed = false;
      p.turnScoreDelta = 0;
    }

    this.emitSystemMessage('Returned to lobby for a rematch!');
    this.broadcastState();
  }

  private beginNextTurn(): void {
    this.clearAllTimers();

    // Advance cursor to next still-connected player in turnOrder
    let nextDrawerId: string | null = null;
    while (this.turnCursor + 1 < this.turnOrder.length) {
      this.turnCursor++;
      const candidateId = this.turnOrder[this.turnCursor];
      if (this.players.some((p) => p.id === candidateId && p.connected)) {
        nextDrawerId = candidateId;
        break;
      }
    }

    if (!nextDrawerId) {
      if (this.currentRound >= this.rules.rounds) {
        this.phase = 'game_over';
        this.drawerId = null;
        this.secretWord = null;
        this.wordOptions = null;
        this.phaseEndsAt = null;
        this.chaosTwist = null;
        this.emitSystemMessage('Game over! Check out the final podium.');
        this.broadcastState();
        return;
      }

      this.currentRound += 1;
      this.turnOrder = this.getConnectedPlayers().map((p) => p.id);
      this.turnCursor = 0;
      nextDrawerId = this.turnOrder[0] ?? null;
      this.emitSystemMessage(`Round ${this.currentRound} of ${this.rules.rounds}!`);
    }

    if (!nextDrawerId) {
      this.phase = 'lobby';
      this.broadcastState();
      return;
    }

    this.drawerId = nextDrawerId;
    this.secretWord = null;
    this.turnSummary = null;
    this.drawHistory = [];
    this.redoStack = [];
    this.activeStrokes.clear();
    this.inkRemaining = MAX_INK_PER_TURN;
    this.guessedOrder = [];
    this.revealedIndices.clear();

    for (const p of this.players) {
      p.hasGuessed = false;
      p.turnScoreDelta = 0;
    }

    if (this.rules.gameMode === 'chaos') {
      this.chaosTwist = CHAOS_TWISTS[Math.floor(Math.random() * CHAOS_TWISTS.length)];
    } else {
      this.chaosTwist = null;
    }

    this.wordOptions = pickWordChoices(this.rules, this.usedWords);
    this.phase = 'choosing';
    this.phaseEndsAt = Date.now() + WORD_PICK_SECONDS * 1000;

    const drawer = this.players.find((p) => p.id === this.drawerId);
    if (drawer) {
      this.emitSystemMessage(`${drawer.name} is choosing a word...`);
    }
    if (this.chaosTwist) {
      const meta = CHAOS_TWIST_META[this.chaosTwist];
      this.emitSystemMessage(`CHAOS TWIST: ${meta.label} — ${meta.description}`);
    }

    this.broadcastState();

    this.phaseTimer = setTimeout(() => {
      if (this.phase === 'choosing' && this.drawerId && this.wordOptions?.length) {
        const autoWord = this.wordOptions[Math.floor(Math.random() * this.wordOptions.length)];
        this.pickWord(this.drawerId, autoWord);
      }
    }, WORD_PICK_SECONDS * 1000);
  }

  public pickWord(playerId: string, word: string): void {
    if (this.phase !== 'choosing' || playerId !== this.drawerId) return;
    if (!this.wordOptions || !this.wordOptions.includes(word)) return;

    this.clearAllTimers();
    this.secretWord = word;
    this.usedWords.add(normalizeWord(word));
    this.wordOptions = null;
    this.phase = 'drawing';
    this.turnStartedAt = Date.now();
    this.phaseEndsAt = this.turnStartedAt + this.rules.drawTime * 1000;
    this.revealedIndices.clear();

    const drawer = this.players.find((p) => p.id === this.drawerId);
    if (drawer) {
      this.emitSystemMessage(`${drawer.name} has started drawing!`);
    }

    this.scheduleHints();
    this.phaseTimer = setTimeout(() => {
      this.endTurn('time_up');
    }, this.rules.drawTime * 1000);

    this.broadcastState();
  }

  private scheduleHints(): void {
    if (!this.secretWord) return;
    if (this.rules.gameMode === 'no_hints') return;

    const letterIndices: number[] = [];
    for (let i = 0; i < this.secretWord.length; i++) {
      const ch = this.secretWord[i];
      if (ch !== ' ' && ch !== '-' && ch !== "'") {
        letterIndices.push(i);
      }
    }
    if (letterIndices.length <= 2) return;

    const isFastHints = this.rules.gameMode === 'chaos' && this.chaosTwist === 'speed_hints';
    const maxReveals = Math.max(
      1,
      Math.min(letterIndices.length - 1, Math.floor(letterIndices.length * (isFastHints ? 0.55 : 0.4))),
    );
    const checkpoints = isFastHints ? [0.28, 0.48, 0.68, 0.84] : [0.5, 0.72, 0.86];
    const stepCount = Math.min(maxReveals, checkpoints.length);

    // Pre-shuffle indices to reveal
    const shuffled = [...letterIndices].sort(() => Math.random() - 0.5);
    const revealsPerStep = Math.max(1, Math.floor(maxReveals / stepCount));

    for (let s = 0; s < stepCount; s++) {
      const delayMs = Math.round(this.rules.drawTime * 1000 * checkpoints[s]);
      const timer = setTimeout(() => {
        if (this.phase !== 'drawing' || !this.secretWord) return;
        for (let r = 0; r < revealsPerStep; r++) {
          const nextIdx = shuffled.shift();
          if (nextIdx !== undefined && this.revealedIndices.size < maxReveals) {
            this.revealedIndices.add(nextIdx);
          }
        }
        this.emitter.emitHintUpdate(createMaskedWord(this.secretWord, this.revealedIndices));
      }, delayMs);
      this.hintTimers.push(timer);
    }
  }

  public handleChat(playerId: string, rawText: string): void {
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return;

    const text = rawText.trim().slice(0, 120);
    if (!text) return;

    if (this.phase !== 'drawing' || !this.secretWord) {
      this.emitter.emitChatToRoom({
        id: makeId('msg'),
        senderId: player.id,
        senderName: player.name,
        text,
        kind: 'guess',
        timestamp: Date.now(),
      });
      return;
    }

    // Drawer cannot chat during their drawing turn (prevents accidental leaks)
    if (playerId === this.drawerId) {
      this.emitter.emitChatToPlayer(playerId, {
        id: makeId('msg'),
        senderId: null,
        senderName: 'System',
        text: "You're drawing! Chat is locked until your turn ends.",
        kind: 'system',
        timestamp: Date.now(),
      });
      return;
    }

    // Players who already guessed chat in solved VIP channel
    if (player.hasGuessed) {
      const solverIds = this.players
        .filter((p) => p.connected && (p.hasGuessed || p.id === this.drawerId))
        .map((p) => p.id);
      this.emitter.emitChatToSolvers(solverIds, {
        id: makeId('msg'),
        senderId: player.id,
        senderName: player.name,
        text,
        kind: 'vip',
        timestamp: Date.now(),
      });
      return;
    }

    // Evaluate guess
    if (normalizeWord(text) === normalizeWord(this.secretWord)) {
      player.hasGuessed = true;
      const now = Date.now();
      const timeLeftSec = this.phaseEndsAt ? Math.max(0, (this.phaseEndsAt - now) / 1000) : 0;
      const elapsedMs = this.turnStartedAt ? Math.max(0, now - this.turnStartedAt) : 0;
      const guessRank = this.guessedOrder.length + 1;

      const pts = calculateGuesserScore({
        timeLeftSec,
        drawTimeSec: this.rules.drawTime,
        guessRank,
        gameMode: this.rules.gameMode,
        chaosTwist: this.chaosTwist,
      });

      player.score += pts;
      player.turnScoreDelta = pts;
      player.stats.correctGuesses += 1;
      if (player.stats.fastestGuessMs === null || elapsedMs < player.stats.fastestGuessMs) {
        player.stats.fastestGuessMs = elapsedMs;
      }

      this.guessedOrder.push({
        playerId: player.id,
        points: pts,
        guessedInSec: Math.round((elapsedMs / 1000) * 10) / 10,
      });

      this.emitter.emitPlayerGuessed({
        playerId: player.id,
        playerName: player.name,
        points: pts,
        totalScore: player.score,
      });

      this.emitter.emitChatToRoom({
        id: makeId('msg'),
        senderId: null,
        senderName: 'System',
        text: `${player.name} guessed the word! (+${pts} pts)`,
        kind: 'correct',
        timestamp: now,
      });

      // Check if all connected guessers have guessed
      const activeGuessers = this.getConnectedPlayers().filter((p) => p.id !== this.drawerId);
      if (activeGuessers.length > 0 && activeGuessers.every((p) => p.hasGuessed)) {
        this.endTurn('all_guessed');
      } else {
        this.broadcastState();
      }
      return;
    }

    // Close guess check
    if (isCloseGuess(text, this.secretWord)) {
      this.emitter.emitChatToPlayer(playerId, {
        id: makeId('msg'),
        senderId: null,
        senderName: 'System',
        text: `"${text}" is close!`,
        kind: 'close',
        timestamp: Date.now(),
      });
      return;
    }

    // Regular wrong guess shown to everyone
    this.emitter.emitChatToRoom({
      id: makeId('msg'),
      senderId: player.id,
      senderName: player.name,
      text,
      kind: 'guess',
      timestamp: Date.now(),
    });
  }

  private endTurn(reason: 'all_guessed' | 'time_up' | 'drawer_left'): void {
    if (this.phase !== 'drawing') return;
    this.clearAllTimers();

    const drawer = this.players.find((p) => p.id === this.drawerId);
    const activeGuessersCount = Math.max(
      1,
      this.getConnectedPlayers().filter((p) => p.id !== this.drawerId).length,
    );

    let drawerPoints = 0;
    if (reason !== 'drawer_left' && drawer) {
      drawerPoints = calculateDrawerScore({
        correctCount: this.guessedOrder.length,
        totalGuessers: activeGuessersCount,
        guesserPointsList: this.guessedOrder.map((g) => g.points),
        gameMode: this.rules.gameMode,
        chaosTwist: this.chaosTwist,
      });
      drawer.score += drawerPoints;
      drawer.turnScoreDelta = drawerPoints;
      drawer.stats.totalPointsEarnedDrawing += drawerPoints;
    }

    const playerDeltas: TurnPlayerDelta[] = this.players
      .filter((p) => p.connected)
      .map((p) => {
        const g = this.guessedOrder.find((entry) => entry.playerId === p.id);
        return {
          playerId: p.id,
          name: p.name,
          avatarId: p.avatarId,
          avatarBg: p.avatarBg,
          delta: p.turnScoreDelta,
          guessedInSec: g ? g.guessedInSec : null,
        };
      })
      .sort((a, b) => b.delta - a.delta);

    const revealedWord = this.secretWord ?? '';
    this.turnSummary = {
      word: revealedWord,
      reason,
      drawerId: this.drawerId ?? '',
      drawerName: drawer?.name ?? 'Drawer',
      drawerPoints,
      playerDeltas,
    };

    this.phase = 'turn_end';
    this.phaseEndsAt = Date.now() + TURN_END_SECONDS * 1000;

    if (reason === 'all_guessed') {
      this.emitSystemMessage(`Everyone guessed it! The word was "${revealedWord}".`);
    } else if (reason === 'time_up') {
      this.emitSystemMessage(`Time's up! The word was "${revealedWord}".`);
    } else {
      this.emitSystemMessage(`Drawer left. The word was "${revealedWord}".`);
    }

    this.broadcastState();

    this.phaseTimer = setTimeout(() => {
      this.beginNextTurn();
    }, TURN_END_SECONDS * 1000);
  }

  // --- Drawing Actions ---

  private canDraw(playerId: string): boolean {
    return this.phase === 'drawing' && this.drawerId === playerId;
  }

  private consumeInk(amount: number): boolean {
    if (this.rules.gameMode !== 'ink_limit') return true;
    if (this.inkRemaining <= 0) return false;
    this.inkRemaining = Math.max(0, this.inkRemaining - amount);
    return true;
  }

  public handleStrokeStart(
    playerId: string,
    payload: { actionId: string; color: string; size: number; isEraser?: boolean; point: Point },
  ): void {
    if (!this.canDraw(playerId)) return;
    if (this.chaosTwist === 'no_eraser' && payload.isEraser) return;

    const clampedSize =
      this.chaosTwist === 'tiny_brush'
        ? Math.min(6, Math.max(2, payload.size))
        : Math.min(64, Math.max(2, payload.size));

    if (!this.consumeInk(Math.round(2 + clampedSize * 0.25))) return;

    const now = Date.now();
    const action: Extract<DrawAction, { type: 'stroke' }> = {
      id: payload.actionId,
      type: 'stroke',
      color: payload.isEraser ? '#FFFFFF' : payload.color,
      size: clampedSize,
      points: [payload.point],
      isEraser: Boolean(payload.isEraser),
      createdAt: now,
    };

    this.activeStrokes.set(payload.actionId, action);
    this.drawHistory.push(action);
    this.redoStack = [];

    this.emitter.emitDrawStrokeStart(playerId, {
      actionId: action.id,
      color: action.color,
      size: action.size,
      isEraser: action.isEraser,
      point: payload.point,
      createdAt: now,
      inkRemaining: this.inkRemaining,
    });
  }

  public handleStrokePoints(
    playerId: string,
    payload: { actionId: string; points: Point[] },
  ): void {
    if (!this.canDraw(playerId)) return;
    const stroke = this.activeStrokes.get(payload.actionId);
    if (!stroke || payload.points.length === 0) return;

    let inkCost = 0;
    let prev = stroke.points[stroke.points.length - 1];
    const acceptedPoints: Point[] = [];

    for (const pt of payload.points) {
      const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
      const segCost = dist * (0.04 + stroke.size * 0.012);
      if (this.rules.gameMode === 'ink_limit') {
        if (this.inkRemaining - (inkCost + segCost) <= 0) {
          break;
        }
      }
      inkCost += segCost;
      acceptedPoints.push(pt);
      prev = pt;
    }

    if (acceptedPoints.length === 0) return;
    if (this.rules.gameMode === 'ink_limit') {
      this.inkRemaining = Math.max(0, Math.round((this.inkRemaining - inkCost) * 10) / 10);
    }

    stroke.points.push(...acceptedPoints);
    this.emitter.emitDrawStrokePoints(playerId, {
      actionId: payload.actionId,
      points: acceptedPoints,
      inkRemaining: this.inkRemaining,
    });
  }

  public handleStrokeEnd(playerId: string, payload: { actionId: string }): void {
    if (!this.canDraw(playerId)) return;
    this.activeStrokes.delete(payload.actionId);
    this.emitter.emitDrawStrokeEnd(playerId, payload);
  }

  public handleFill(
    playerId: string,
    payload: { actionId: string; color: string; x: number; y: number },
  ): void {
    if (!this.canDraw(playerId)) return;
    if (!this.consumeInk(140)) return;

    const now = Date.now();
    const action: Extract<DrawAction, { type: 'fill' }> = {
      id: payload.actionId,
      type: 'fill',
      color: payload.color,
      x: payload.x,
      y: payload.y,
      createdAt: now,
    };
    this.drawHistory.push(action);
    this.redoStack = [];

    this.emitter.emitDrawFill(playerId, {
      actionId: action.id,
      color: action.color,
      x: action.x,
      y: action.y,
      createdAt: now,
      inkRemaining: this.inkRemaining,
    });
  }

  public handleClear(playerId: string, payload: { actionId: string }): void {
    if (!this.canDraw(playerId)) return;
    if (this.chaosTwist === 'no_eraser') return;

    const now = Date.now();
    const action: Extract<DrawAction, { type: 'clear' }> = {
      id: payload.actionId,
      type: 'clear',
      createdAt: now,
    };
    this.drawHistory.push(action);
    this.redoStack = [];

    this.emitter.emitDrawClear(playerId, { actionId: action.id, createdAt: now });
  }

  public handleUndo(playerId: string): void {
    if (!this.canDraw(playerId)) return;
    if (this.chaosTwist === 'no_eraser') return;
    const popped = this.drawHistory.pop();
    if (!popped) return;
    this.redoStack.push(popped);
    this.emitter.emitDrawSync({
      drawHistory: this.drawHistory,
      canUndo: this.drawHistory.length > 0,
      canRedo: this.redoStack.length > 0,
      inkRemaining: this.inkRemaining,
    });
  }

  public handleRedo(playerId: string): void {
    if (!this.canDraw(playerId)) return;
    if (this.chaosTwist === 'no_eraser') return;
    const restored = this.redoStack.pop();
    if (!restored) return;
    this.drawHistory.push(restored);
    this.emitter.emitDrawSync({
      drawHistory: this.drawHistory,
      canUndo: this.drawHistory.length > 0,
      canRedo: this.redoStack.length > 0,
      inkRemaining: this.inkRemaining,
    });
  }

  // --- Snapshots & Helpers ---

  public getSnapshotFor(playerId: string): RoomStateSnapshot {
    const isDrawer = playerId === this.drawerId;
    const canSeeSecret =
      this.phase === 'turn_end' || (this.phase === 'drawing' && isDrawer);

    let wordHint = '';
    if (this.secretWord) {
      if (canSeeSecret) {
        wordHint = this.secretWord;
      } else if (this.phase === 'drawing') {
        wordHint = createMaskedWord(this.secretWord, this.revealedIndices);
      }
    }

    return {
      roomId: this.roomId,
      phase: this.phase,
      rules: { ...this.rules, customWords: [...this.rules.customWords] },
      players: this.players.map((p) => ({ ...p, stats: { ...p.stats } })),
      currentRound: this.currentRound,
      totalRounds: this.rules.rounds,
      drawerId: this.drawerId,
      turnIndex: Math.max(0, this.turnCursor),
      totalTurnsInRound: this.turnOrder.length,
      phaseEndsAt: this.phaseEndsAt,
      wordHint,
      secretWord: canSeeSecret ? this.secretWord : null,
      wordOptions: this.phase === 'choosing' && isDrawer ? this.wordOptions : null,
      chaosTwist: this.chaosTwist,
      inkRemaining: this.inkRemaining,
      maxInk: MAX_INK_PER_TURN,
      drawHistory: this.drawHistory,
      canUndo: this.drawHistory.length > 0 && this.chaosTwist !== 'no_eraser',
      canRedo: this.redoStack.length > 0 && this.chaosTwist !== 'no_eraser',
      turnSummary: this.turnSummary,
    };
  }

  public broadcastState(): void {
    for (const p of this.players) {
      if (p.connected) {
        this.emitter.emitStateToPlayer(p.id, this.getSnapshotFor(p.id));
      }
    }
  }

  private emitSystemMessage(text: string): void {
    this.emitter.emitChatToRoom({
      id: makeId('sys'),
      senderId: null,
      senderName: 'System',
      text,
      kind: 'system',
      timestamp: Date.now(),
    });
  }

  private clearAllTimers(): void {
    if (this.phaseTimer) {
      clearTimeout(this.phaseTimer);
      this.phaseTimer = null;
    }
    for (const t of this.hintTimers) {
      clearTimeout(t);
    }
    this.hintTimers = [];
  }

  public dispose(): void {
    this.clearAllTimers();
    for (const t of this.disconnectTimers.values()) {
      clearTimeout(t);
    }
    this.disconnectTimers.clear();
  }
}
