import type { PublicRoomSummary, RoomRules } from '@scribble/shared';
import { GameRoom, type RoomEmitter } from './gameEngine.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class RoomManager {
  private rooms = new Map<string, GameRoom>();

  public generateRoomId(): string {
    for (let attempt = 0; attempt < 25; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    return `R${Date.now().toString(36).toUpperCase().slice(-5)}`;
  }

  public createRoom(
    emitterFactory: (roomId: string) => RoomEmitter,
    initialRules?: Partial<RoomRules>,
  ): GameRoom {
    const roomId = this.generateRoomId();
    const emitter = emitterFactory(roomId);
    const room = new GameRoom(roomId, emitter, initialRules);
    this.rooms.set(roomId, room);
    return room;
  }

  public getRoom(roomId: string): GameRoom | undefined {
    return this.rooms.get(roomId.trim().toUpperCase());
  }

  public deleteRoom(roomId: string): void {
    const key = roomId.trim().toUpperCase();
    const room = this.rooms.get(key);
    if (room) {
      room.dispose();
      this.rooms.delete(key);
    }
  }

  public listPublicRooms(): PublicRoomSummary[] {
    const summaries: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      const summary = room.getPublicSummary();
      if (summary) {
        summaries.push(summary);
      }
    }
    return summaries.sort((a, b) => b.playerCount - a.playerCount);
  }
}
