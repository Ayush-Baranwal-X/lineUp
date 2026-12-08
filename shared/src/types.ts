export type AvatarId =
  | 'fox'
  | 'cat'
  | 'frog'
  | 'bot'
  | 'dino'
  | 'duck'
  | 'owl'
  | 'ghost'
  | 'capy'
  | 'taco'
  | 'octo'
  | 'cactus';

export type GameMode =
  | 'classic'
  | 'ghost_ink'
  | 'no_hints'
  | 'ink_limit'
  | 'chaos';

export type ChaosTwist =
  | 'double_points'
  | 'tiny_brush'
  | 'no_eraser'
  | 'mirror_canvas'
  | 'speed_hints';

export type GamePhase =
  | 'lobby'
  | 'choosing'
  | 'drawing'
  | 'turn_end'
  | 'game_over';

export interface RoomRules {
  wordChoices: 2 | 3 | 4 | 5;
  drawTime: number;
  rounds: number;
  maxWordCount: 1 | 2 | 3;
  gameMode: GameMode;
  customWords: string[];
  customWordsOnly: boolean;
  isPublic: boolean;
}

export interface PlayerStats {
  correctGuesses: number;
  fastestGuessMs: number | null;
  totalPointsEarnedDrawing: number;
}

export interface Player {
  id: string;
  name: string;
  avatarId: AvatarId;
  avatarBg: string;
  score: number;
  isHost: boolean;
  connected: boolean;
  hasGuessed: boolean;
  turnScoreDelta: number;
  stats: PlayerStats;
}

export interface Point {
  x: number;
  y: number;
}

export interface StrokeAction {
  id: string;
  type: 'stroke';
  color: string;
  size: number;
  points: Point[];
  isEraser?: boolean;
  createdAt: number;
}

export interface FillAction {
  id: string;
  type: 'fill';
  color: string;
  x: number;
  y: number;
  createdAt: number;
}

export interface ClearAction {
  id: string;
  type: 'clear';
  createdAt: number;
}

export type DrawAction = StrokeAction | FillAction | ClearAction;

export type ChatMessageKind = 'guess' | 'system' | 'correct' | 'close' | 'vip';

export interface ChatMessage {
  id: string;
  senderId: string | null;
  senderName: string;
  text: string;
  kind: ChatMessageKind;
  timestamp: number;
}

export interface TurnPlayerDelta {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  avatarBg: string;
  delta: number;
  guessedInSec: number | null;
}

export interface TurnEndSummary {
  word: string;
  reason: 'all_guessed' | 'time_up' | 'drawer_left';
  drawerId: string;
  drawerName: string;
  drawerPoints: number;
  playerDeltas: TurnPlayerDelta[];
}

export interface RoomStateSnapshot {
  roomId: string;
  phase: GamePhase;
  rules: RoomRules;
  players: Player[];
  currentRound: number;
  totalRounds: number;
  drawerId: string | null;
  turnIndex: number;
  totalTurnsInRound: number;
  phaseEndsAt: number | null;
  wordHint: string;
  secretWord: string | null;
  wordOptions: string[] | null;
  chaosTwist: ChaosTwist | null;
  inkRemaining: number;
  maxInk: number;
  drawHistory: DrawAction[];
  canUndo: boolean;
  canRedo: boolean;
  turnSummary: TurnEndSummary | null;
}

export interface PublicRoomSummary {
  roomId: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: GamePhase;
  gameMode: GameMode;
  rounds: number;
  currentRound: number;
}

export interface PlayerProfileInput {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  avatarBg: string;
}

export interface JoinRoomPayload {
  roomId: string;
  profile: PlayerProfileInput;
}

export interface CreateRoomPayload {
  profile: PlayerProfileInput;
  rules?: Partial<RoomRules>;
}

export interface ActionCallbackResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: CreateRoomPayload,
    cb: (res: ActionCallbackResult<{ roomId: string }>) => void,
  ) => void;
  'room:join': (
    payload: JoinRoomPayload,
    cb: (res: ActionCallbackResult<{ roomId: string }>) => void,
  ) => void;
  'room:leave': () => void;
  'room:update-profile': (profile: Partial<Omit<PlayerProfileInput, 'playerId'>>) => void;
  'room:update-rules': (rules: Partial<RoomRules>) => void;
  'room:kick': (targetPlayerId: string) => void;
  'game:start': (cb?: (res: ActionCallbackResult) => void) => void;
  'game:play-again': () => void;
  'game:pick-word': (word: string) => void;
  'chat:send': (text: string) => void;
  'draw:stroke-start': (payload: {
    actionId: string;
    color: string;
    size: number;
    isEraser?: boolean;
    point: Point;
  }) => void;
  'draw:stroke-points': (payload: { actionId: string; points: Point[] }) => void;
  'draw:stroke-end': (payload: { actionId: string }) => void;
  'draw:fill': (payload: { actionId: string; color: string; x: number; y: number }) => void;
  'draw:clear': (payload: { actionId: string }) => void;
  'draw:undo': () => void;
  'draw:redo': () => void;
}

export interface ServerToClientEvents {
  'room:state': (snapshot: RoomStateSnapshot) => void;
  'room:kicked': (reason: string) => void;
  'chat:message': (msg: ChatMessage) => void;
  'game:hint-update': (payload: { wordHint: string }) => void;
  'game:player-guessed': (payload: {
    playerId: string;
    playerName: string;
    points: number;
    totalScore: number;
  }) => void;
  'draw:stroke-start': (payload: {
    actionId: string;
    color: string;
    size: number;
    isEraser?: boolean;
    point: Point;
    createdAt: number;
    inkRemaining: number;
  }) => void;
  'draw:stroke-points': (payload: {
    actionId: string;
    points: Point[];
    inkRemaining: number;
  }) => void;
  'draw:stroke-end': (payload: { actionId: string }) => void;
  'draw:fill': (payload: {
    actionId: string;
    color: string;
    x: number;
    y: number;
    createdAt: number;
    inkRemaining: number;
  }) => void;
  'draw:clear': (payload: { actionId: string; createdAt: number }) => void;
  'draw:sync': (payload: {
    drawHistory: DrawAction[];
    canUndo: boolean;
    canRedo: boolean;
    inkRemaining: number;
  }) => void;
}
