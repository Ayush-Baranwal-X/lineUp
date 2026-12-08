import type { AvatarId, ChaosTwist, GameMode, RoomRules } from './types.js';

export const CANVAS_WIDTH = 1200;
export const CANVAS_HEIGHT = 800;

export const MAX_PLAYERS_PER_ROOM = 12;
export const WORD_PICK_SECONDS = 15;
export const TURN_END_SECONDS = 5;
export const GHOST_INK_LIFETIME_MS = 4500;
export const MAX_INK_PER_TURN = 1000;

export const WORD_CHOICE_OPTIONS: ReadonlyArray<2 | 3 | 4 | 5> = [2, 3, 4, 5];

export const DRAW_TIME_OPTIONS: ReadonlyArray<number> = [
  20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180,
];

export const ROUND_OPTIONS: ReadonlyArray<number> = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const WORD_COUNT_OPTIONS: ReadonlyArray<{
  value: 1 | 2 | 3;
  label: string;
  description: string;
}> = [
  { value: 1, label: '1 Word', description: 'Single words only (e.g., ice)' },
  { value: 2, label: 'Up to 2 Words', description: '1 & 2 word phrases (e.g., ice cream)' },
  { value: 3, label: 'Up to 3 Words', description: '1, 2 & 3 word phrases (e.g., ice cream cone)' },
];

export interface GameModeMeta {
  id: GameMode;
  name: string;
  tagline: string;
  description: string;
  badgeColor: string;
}

export const GAME_MODES: ReadonlyArray<GameModeMeta> = [
  {
    id: 'classic',
    name: 'Classic',
    tagline: 'Standard Sketch & Guess',
    description: 'Pick a word, draw it out, and race the clock with progressive letter hints.',
    badgeColor: '#2563EB',
  },
  {
    id: 'ghost_ink',
    name: 'Ghost Ink',
    tagline: 'Fading Strokes',
    description: 'Every stroke & fill vanishes after 4.5 seconds. Sketch fast and keep it vivid!',
    badgeColor: '#7C3AED',
  },
  {
    id: 'no_hints',
    name: 'No Hints',
    tagline: 'Hardcore 1.25x Pts',
    description: 'Zero letters are revealed during the round. Pure visual deduction for bonus points.',
    badgeColor: '#DC2626',
  },
  {
    id: 'ink_limit',
    name: 'Ink Limit',
    tagline: 'Every Drop Counts',
    description: 'Finite ink bar per turn. Thick lines and bucket fills drain more ink—make it count!',
    badgeColor: '#0D9488',
  },
  {
    id: 'chaos',
    name: 'Chaos',
    tagline: 'Random Turn Twists',
    description: 'Each turn rolls a wild modifier: Double Points, Tiny Brush, Mirror Canvas, or Speed Hints!',
    badgeColor: '#EA580C',
  },
];

export const CHAOS_TWIST_META: Record<
  ChaosTwist,
  { label: string; description: string }
> = {
  double_points: {
    label: '2x Points Turn!',
    description: 'All guesser and drawer points are doubled this turn.',
  },
  tiny_brush: {
    label: 'Micro Pen Only!',
    description: 'Drawer is locked to thin pen strokes—precision mode!',
  },
  no_eraser: {
    label: 'No Eraser & No Clear!',
    description: 'Commit to every line—no erasing allowed this turn.',
  },
  mirror_canvas: {
    label: 'Mirror Canvas!',
    description: 'The canvas is horizontally mirrored!',
  },
  speed_hints: {
    label: 'Rapid Hints!',
    description: 'Letter hints appear earlier and more generously.',
  },
};

export const DEFAULT_ROOM_RULES: RoomRules = {
  wordChoices: 3,
  drawTime: 80,
  rounds: 3,
  maxWordCount: 2,
  gameMode: 'classic',
  customWords: [],
  customWordsOnly: false,
  isPublic: false,
};

export interface AvatarMeta {
  id: AvatarId;
  label: string;
  defaultBg: string;
}

export const AVATARS: ReadonlyArray<AvatarMeta> = [
  { id: 'fox', label: 'Ink Fox', defaultBg: '#FDBA74' },
  { id: 'cat', label: 'Astro Cat', defaultBg: '#93C5FD' },
  { id: 'frog', label: 'Pixel Frog', defaultBg: '#86EFAC' },
  { id: 'bot', label: 'Sketch Bot', defaultBg: '#C4B5FD' },
  { id: 'dino', label: 'Berry Dino', defaultBg: '#FDA4AF' },
  { id: 'duck', label: 'Sunny Duck', defaultBg: '#FDE047' },
  { id: 'owl', label: 'Neon Owl', defaultBg: '#A5B4FC' },
  { id: 'ghost', label: 'Cloud Ghost', defaultBg: '#67E8F9' },
  { id: 'capy', label: 'Capy Chill', defaultBg: '#FCD34D' },
  { id: 'taco', label: 'Taco Cat', defaultBg: '#FCA5A5' },
  { id: 'octo', label: 'Cosmic Octo', defaultBg: '#F0ABFC' },
  { id: 'cactus', label: 'Cactus Pal', defaultBg: '#6EE7B7' },
];

export const AVATAR_BG_COLORS: ReadonlyArray<string> = [
  '#FDBA74',
  '#93C5FD',
  '#86EFAC',
  '#C4B5FD',
  '#FDA4AF',
  '#FDE047',
  '#67E8F9',
  '#F0ABFC',
];

export const COLOR_PALETTE: ReadonlyArray<string> = [
  '#1A1B26', // Ink Black
  '#4B5563', // Slate Gray
  '#9CA3AF', // Cool Gray
  '#FFFFFF', // Pure White
  '#EF4444', // Coral Red
  '#991B1B', // Crimson
  '#F97316', // Tangerine
  '#F59E0B', // Marigold
  '#FACC15', // Canary
  '#84CC16', // Lime
  '#22C55E', // Emerald
  '#15803D', // Forest
  '#14B8A6', // Teal
  '#06B6D4', // Cyan
  '#3B82F6', // Cobalt
  '#1D4ED8', // Royal Blue
  '#6366F1', // Indigo
  '#8B5CF6', // Violet
  '#D946EF', // Magenta
  '#EC4899', // Bubblegum
  '#FDE68A', // Cream
  '#FDBA74', // Peach
  '#B45309', // Chestnut
  '#78350F', // Espresso
];

export const BRUSH_SIZES: ReadonlyArray<{ label: string; size: number }> = [
  { label: 'XS', size: 4 },
  { label: 'S', size: 8 },
  { label: 'M', size: 16 },
  { label: 'L', size: 28 },
  { label: 'XL', size: 44 },
];
