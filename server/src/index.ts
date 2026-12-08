import express from 'express';
import cors from 'cors';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@scribble/shared';
import { RoomManager } from './game/roomManager.js';
import type { RoomEmitter } from './game/gameEngine.js';
import { getWordBankStats } from './data/words.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager();
const playerSockets = new Map<string, string>(); // playerId -> socketId
const socketMeta = new Map<string, { roomId: string; playerId: string }>();

function createRoomEmitter(roomId: string): RoomEmitter {
  const emitToPlayer = <E extends keyof ServerToClientEvents>(
    playerId: string,
    event: E,
    ...args: Parameters<ServerToClientEvents[E]>
  ) => {
    const sid = playerSockets.get(playerId);
    if (sid) {
      io.to(sid).emit(event, ...args);
    }
  };

  const broadcastExcluding = <E extends keyof ServerToClientEvents>(
    excludePlayerId: string,
    event: E,
    ...args: Parameters<ServerToClientEvents[E]>
  ) => {
    const excludeSid = playerSockets.get(excludePlayerId);
    if (excludeSid) {
      io.to(roomId).except(excludeSid).emit(event, ...args);
    } else {
      io.to(roomId).emit(event, ...args);
    }
  };

  return {
    emitStateToPlayer: (playerId, snapshot) => {
      emitToPlayer(playerId, 'room:state', snapshot);
    },
    emitChatToRoom: (msg) => {
      io.to(roomId).emit('chat:message', msg);
    },
    emitChatToPlayer: (playerId, msg) => {
      emitToPlayer(playerId, 'chat:message', msg);
    },
    emitChatToSolvers: (playerIds, msg) => {
      for (const pid of playerIds) {
        emitToPlayer(pid, 'chat:message', msg);
      }
    },
    emitHintUpdate: (wordHint) => {
      io.to(roomId).emit('game:hint-update', { wordHint });
    },
    emitPlayerGuessed: (payload) => {
      io.to(roomId).emit('game:player-guessed', payload);
    },
    emitDrawStrokeStart: (excludePlayerId, payload) => {
      broadcastExcluding(excludePlayerId, 'draw:stroke-start', payload);
    },
    emitDrawStrokePoints: (excludePlayerId, payload) => {
      broadcastExcluding(excludePlayerId, 'draw:stroke-points', payload);
    },
    emitDrawStrokeEnd: (excludePlayerId, payload) => {
      broadcastExcluding(excludePlayerId, 'draw:stroke-end', payload);
    },
    emitDrawFill: (excludePlayerId, payload) => {
      broadcastExcluding(excludePlayerId, 'draw:fill', payload);
    },
    emitDrawClear: (excludePlayerId, payload) => {
      broadcastExcluding(excludePlayerId, 'draw:clear', payload);
    },
    emitDrawSync: (payload) => {
      io.to(roomId).emit('draw:sync', payload);
    },
    emitKicked: (playerId, reason) => {
      emitToPlayer(playerId, 'room:kicked', reason);
      const sid = playerSockets.get(playerId);
      if (sid) {
        const s = io.sockets.sockets.get(sid);
        s?.leave(roomId);
        socketMeta.delete(sid);
      }
    },
    onRoomEmpty: (emptyRoomId) => {
      roomManager.deleteRoom(emptyRoomId);
    },
  };
}

function detachSocketFromRoom(
  socket: Socket<ClientToServerEvents, ServerToClientEvents>,
  gracefulDisconnect: boolean,
): void {
  const meta = socketMeta.get(socket.id);
  if (!meta) return;
  socketMeta.delete(socket.id);
  if (playerSockets.get(meta.playerId) === socket.id) {
    playerSockets.delete(meta.playerId);
  }
  socket.leave(meta.roomId);

  const room = roomManager.getRoom(meta.roomId);
  if (!room) return;
  if (gracefulDisconnect) {
    room.handleDisconnect(meta.playerId);
  } else {
    room.removePlayer(meta.playerId);
  }
}

io.on('connection', (socket) => {
  socket.on('room:create', (payload, cb) => {
    try {
      detachSocketFromRoom(socket, false);
      const room = roomManager.createRoom(createRoomEmitter, payload.rules);
      playerSockets.set(payload.profile.playerId, socket.id);
      socketMeta.set(socket.id, { roomId: room.roomId, playerId: payload.profile.playerId });
      socket.join(room.roomId);

      const res = room.addOrReconnectPlayer(payload.profile);
      if (!res.ok) {
        detachSocketFromRoom(socket, false);
        cb({ ok: false, error: res.error });
        return;
      }
      cb({ ok: true, data: { roomId: room.roomId } });
    } catch (err) {
      cb({ ok: false, error: err instanceof Error ? err.message : 'Failed to create room' });
    }
  });

  socket.on('room:join', (payload, cb) => {
    const code = payload.roomId.trim().toUpperCase();
    const room = roomManager.getRoom(code);
    if (!room) {
      cb({ ok: false, error: 'Room not found. Check the invite link or room code.' });
      return;
    }

    const existingMeta = socketMeta.get(socket.id);
    if (existingMeta && existingMeta.roomId !== code) {
      detachSocketFromRoom(socket, false);
    }

    playerSockets.set(payload.profile.playerId, socket.id);
    socketMeta.set(socket.id, { roomId: code, playerId: payload.profile.playerId });
    socket.join(code);

    const res = room.addOrReconnectPlayer(payload.profile);
    if (!res.ok) {
      detachSocketFromRoom(socket, false);
      cb({ ok: false, error: res.error });
      return;
    }
    cb({ ok: true, data: { roomId: code } });
  });

  socket.on('room:leave', () => {
    detachSocketFromRoom(socket, false);
  });

  socket.on('room:update-profile', (profile) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.updateProfile(meta.playerId, profile);
  });

  socket.on('room:update-rules', (rules) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.updateRules(meta.playerId, rules);
  });

  socket.on('room:kick', (targetId) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.kickPlayer(meta.playerId, targetId);
  });

  socket.on('game:start', (cb) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) {
      cb?.({ ok: false, error: 'Not in a room.' });
      return;
    }
    const room = roomManager.getRoom(meta.roomId);
    if (!room) {
      cb?.({ ok: false, error: 'Room not found.' });
      return;
    }
    const res = room.startGame(meta.playerId);
    cb?.(res);
  });

  socket.on('game:play-again', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.playAgain(meta.playerId);
  });

  socket.on('game:pick-word', (word) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.pickWord(meta.playerId, word);
  });

  socket.on('chat:send', (text) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.handleChat(meta.playerId, text);
  });

  socket.on('draw:stroke-start', (payload) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.handleStrokeStart(meta.playerId, payload);
  });

  socket.on('draw:stroke-points', (payload) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.handleStrokePoints(meta.playerId, payload);
  });

  socket.on('draw:stroke-end', (payload) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.handleStrokeEnd(meta.playerId, payload);
  });

  socket.on('draw:fill', (payload) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.handleFill(meta.playerId, payload);
  });

  socket.on('draw:clear', (payload) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.handleClear(meta.playerId, payload);
  });

  socket.on('draw:undo', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.handleUndo(meta.playerId);
  });

  socket.on('draw:redo', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    roomManager.getRoom(meta.roomId)?.handleRedo(meta.playerId);
  });

  socket.on('disconnect', () => {
    detachSocketFromRoom(socket, true);
  });
});

// REST endpoints
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, words: getWordBankStats() });
});

app.get('/api/rooms/:roomId', (req, res) => {
  const room = roomManager.getRoom(req.params.roomId);
  if (!room) {
    res.status(404).json({ exists: false });
    return;
  }
  res.json({
    exists: true,
    roomId: room.roomId,
    phase: room.getPhase(),
    playerCount: room.getConnectedPlayers().length,
    rules: {
      gameMode: room.getRules().gameMode,
      rounds: room.getRules().rounds,
      drawTime: room.getRules().drawTime,
    },
  });
});

// Optional, separate public room directory
app.get('/api/public-rooms', (_req, res) => {
  res.json({ rooms: roomManager.listPublicRooms() });
});

// Serve built client in production if present
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

httpServer.listen(PORT, '0.0.0.0', () => {
  const stats = getWordBankStats();
  console.log(
    `LineUp server listening on http://0.0.0.0:${PORT} (Word bank: ${stats.total} entries — ${stats.one} 1-word, ${stats.two} 2-word, ${stats.three} 3-word)`,
  );
});
