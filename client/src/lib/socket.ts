import { io, type Socket } from 'socket.io-client';
import {
  AVATARS,
  type AvatarId,
  type ClientToServerEvents,
  type PlayerProfileInput,
  type ServerToClientEvents,
} from '@scribble/shared';

const SOCKET_URL = import.meta.env.DEV ? 'http://localhost:3001' : '';

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(SOCKET_URL, {
  autoConnect: true,
  transports: ['websocket', 'polling'],
});

const PROFILE_STORAGE_KEY = 'lineup_profile_v1';
const SESSION_PLAYER_ID_KEY = 'lineup_session_player_id_v1';
const SESSION_ACTIVE_ROOM_KEY = 'lineup_active_room_v1';

export function getSessionActiveRoom(): string | null {
  return sessionStorage.getItem(SESSION_ACTIVE_ROOM_KEY);
}

export function setSessionActiveRoom(roomId: string | null): void {
  if (roomId) {
    sessionStorage.setItem(SESSION_ACTIVE_ROOM_KEY, roomId.trim().toUpperCase());
  } else {
    sessionStorage.removeItem(SESSION_ACTIVE_ROOM_KEY);
  }
}

export function getOrCreateSessionPlayerId(): string {
  let id = sessionStorage.getItem(SESSION_PLAYER_ID_KEY);
  if (!id) {
    id = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem(SESSION_PLAYER_ID_KEY, id);
  }
  return id;
}

export interface StoredProfile {
  name: string;
  avatarId: AvatarId;
  avatarBg: string;
}

export function loadStoredProfile(): StoredProfile {
  const fallbackAvatar = AVATARS[0];
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredProfile>;
      const validAvatar = AVATARS.find((a) => a.id === parsed.avatarId) ?? fallbackAvatar;
      return {
        name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 20) : '',
        avatarId: validAvatar.id,
        avatarBg: typeof parsed.avatarBg === 'string' && parsed.avatarBg ? parsed.avatarBg : validAvatar.defaultBg,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    name: '',
    avatarId: fallbackAvatar.id,
    avatarBg: fallbackAvatar.defaultBg,
  };
}

export function saveStoredProfile(profile: StoredProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function buildPlayerProfileInput(profile: StoredProfile): PlayerProfileInput {
  return {
    playerId: getOrCreateSessionPlayerId(),
    name: profile.name.trim().slice(0, 20) || `Artist${Math.floor(100 + Math.random() * 900)}`,
    avatarId: profile.avatarId,
    avatarBg: profile.avatarBg,
  };
}
