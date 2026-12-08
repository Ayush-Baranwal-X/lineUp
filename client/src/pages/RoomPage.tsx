import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { ChatMessage, RoomStateSnapshot } from '@scribble/shared';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { Avatar, AvatarPicker } from '../components/Avatar';
import { LobbyView } from '../components/LobbyView';
import { GameView } from '../components/GameView';
import { GameOverView } from '../components/GameOverView';
import {
  buildPlayerProfileInput,
  getOrCreateSessionPlayerId,
  getSessionActiveRoom,
  loadStoredProfile,
  saveStoredProfile,
  setSessionActiveRoom,
  socket,
  type StoredProfile,
} from '../lib/socket';
import { sfx } from '../lib/sfx';

export function RoomPage() {
  const { roomId = '' } = useParams<{ roomId: string }>();
  const normalizedRoomId = roomId.trim().toUpperCase();
  const navigate = useNavigate();

  const myPlayerId = getOrCreateSessionPlayerId();
  const [profile, setProfile] = useState<StoredProfile>(() => loadStoredProfile());
  const [room, setRoom] = useState<RoomStateSnapshot | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [kickedMsg, setKickedMsg] = useState<string | null>(null);
  const [roomExists, setRoomExists] = useState<boolean | null>(null);
  const prevPhaseRef = useRef<string | null>(null);

  useEffect(() => {
    saveStoredProfile(profile);
  }, [profile]);

  // Subscribe to socket room events and auto-rejoin/sync if already in this room
  useEffect(() => {
    let active = true;

    const onRoomState = (snapshot: RoomStateSnapshot) => {
      if (snapshot.roomId !== normalizedRoomId) return;
      if (prevPhaseRef.current && prevPhaseRef.current !== snapshot.phase) {
        if (snapshot.phase === 'drawing') {
          sfx.playTurnStart();
        } else if (snapshot.phase === 'turn_end') {
          sfx.playTurnEnd();
        }
      }
      prevPhaseRef.current = snapshot.phase;
      setSessionActiveRoom(normalizedRoomId);
      setReconnecting(false);
      setRoom(snapshot);
    };

    const onChatMessage = (msg: ChatMessage) => {
      if (msg.kind === 'close') sfx.playCloseGuess();
      if (msg.kind === 'correct') sfx.playGuessCorrect();
      setMessages((prev) => [...prev.slice(-149), msg]);
    };

    const onHintUpdate = (payload: { wordHint: string }) => {
      setRoom((prev) => (prev ? { ...prev, wordHint: payload.wordHint } : prev));
    };

    const onPlayerGuessed = (payload: {
      playerId: string;
      points: number;
      totalScore: number;
    }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === payload.playerId
              ? { ...p, hasGuessed: true, score: payload.totalScore, turnScoreDelta: payload.points }
              : p,
          ),
        };
      });
    };

    const onKicked = (reason: string) => {
      setSessionActiveRoom(null);
      setKickedMsg(reason);
      setRoom(null);
    };

    socket.on('room:state', onRoomState);
    socket.on('chat:message', onChatMessage);
    socket.on('game:hint-update', onHintUpdate);
    socket.on('game:player-guessed', onPlayerGuessed);
    socket.on('room:kicked', onKicked);

    const wasInThisRoom = getSessionActiveRoom() === normalizedRoomId;
    if (wasInThisRoom) {
      setReconnecting(true);
      const input = buildPlayerProfileInput(loadStoredProfile());
      socket.emit('room:join', { roomId: normalizedRoomId, profile: input }, (joinRes) => {
        if (!active) return;
        setReconnecting(false);
        if (!joinRes.ok) {
          setSessionActiveRoom(null);
          setRoomExists(false);
        } else {
          setRoomExists(true);
        }
      });
    } else {
      fetch(`/api/rooms/${encodeURIComponent(normalizedRoomId)}`)
        .then((res) => {
          if (active) setRoomExists(res.ok);
        })
        .catch(() => {
          if (active) setRoomExists(false);
        });
    }

    return () => {
      active = false;
      socket.off('room:state', onRoomState);
      socket.off('chat:message', onChatMessage);
      socket.off('game:hint-update', onHintUpdate);
      socket.off('game:player-guessed', onPlayerGuessed);
      socket.off('room:kicked', onKicked);
    };
  }, [normalizedRoomId]);

  const handleJoinFromInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile.name.trim()) {
      setJoinError('Please enter your artist name before joining.');
      return;
    }
    setJoinError(null);
    setJoining(true);
    sfx.playPop();

    const input = buildPlayerProfileInput(profile);
    socket.emit('room:join', { roomId: normalizedRoomId, profile: input }, (res) => {
      setJoining(false);
      if (!res.ok) {
        setJoinError(res.error ?? 'Could not join room.');
        return;
      }
      setSessionActiveRoom(normalizedRoomId);
    });
  };

  const handleLeave = () => {
    setSessionActiveRoom(null);
    socket.emit('room:leave');
    navigate('/');
  };

  if (kickedMsg) {
    return (
      <div className="min-h-screen bg-sketch-grid flex items-center justify-center p-4">
        <div className="card-studio p-6 max-w-md w-full text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-coral">Removed from Room</h2>
          <p className="text-sm font-semibold text-ink/75">{kickedMsg}</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="btn-studio px-5 py-2.5 bg-ink text-white font-bold text-sm"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  // If player has not joined yet (e.g. landed directly on invite URL), show focused pre-join card
  if (!room) {
    if (reconnecting) {
      return (
        <div className="min-h-screen bg-sketch-grid flex items-center justify-center p-4">
          <div className="card-studio p-6 max-w-sm w-full text-center space-y-2">
            <p className="font-display text-xl font-bold">Joining Room {normalizedRoomId}...</p>
            <p className="text-xs font-semibold text-ink/60">Syncing your studio seat</p>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-sketch-grid flex items-center justify-center p-3 sm:p-4">
        <div className="card-studio p-5 sm:p-7 max-w-lg w-full space-y-4 sm:space-y-5 animate-pop-in">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-xs font-bold text-ink/70 hover:text-ink flex items-center gap-1 cursor-pointer py-1"
            >
              <ArrowLeft className="w-4 h-4" /> Home
            </button>
            <span className="px-3 py-1 rounded-lg bg-ink text-white font-mono text-xs font-bold">
              ROOM {normalizedRoomId}
            </span>
          </div>

          {roomExists === false ? (
            <div className="text-center py-6 space-y-3">
              <h2 className="font-display text-2xl font-bold text-coral">Room Not Found</h2>
              <p className="text-sm text-ink/70">
                Room <span className="font-mono font-bold">{normalizedRoomId}</span> has ended or does not exist.
              </p>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="btn-studio px-5 py-2.5 bg-cobalt text-white font-bold text-sm"
              >
                Create a New Room
              </button>
            </div>
          ) : (
            <form onSubmit={handleJoinFromInvite} className="space-y-4">
              <div className="flex items-center gap-3.5">
                <Avatar
                  avatarId={profile.avatarId}
                  bgColor={profile.avatarBg}
                  size={60}
                  className="shadow-[3px_3px_0_#1A1B26]"
                />
                <div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-marigold/35 border border-ink text-[11px] font-bold uppercase tracking-wider text-ink">
                    <Sparkles className="w-3 h-3" /> You&apos;re Invited
                  </span>
                  <h2 className="font-display text-xl sm:text-2xl font-bold mt-1">
                    Customize &amp; Join
                  </h2>
                </div>
              </div>

              {joinError && (
                <div className="p-2.5 rounded-xl bg-coral/15 border-2 border-coral text-xs font-bold">
                  {joinError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink/70 mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={profile.name}
                  onChange={(e) => {
                    setJoinError(null);
                    setProfile((p) => ({ ...p, name: e.target.value }));
                  }}
                  placeholder="Enter your name"
                  className="w-full px-4 py-3 rounded-xl bg-white border-2 border-ink font-semibold text-base focus:outline-none focus:ring-2 focus:ring-cobalt"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink/70 mb-2">
                  Select Avatar
                </label>
                <AvatarPicker
                  avatarId={profile.avatarId}
                  avatarBg={profile.avatarBg}
                  onChangeAvatar={(id, defaultBg) =>
                    setProfile((p) => ({ ...p, avatarId: id, avatarBg: defaultBg }))
                  }
                  onChangeBg={(bg) => setProfile((p) => ({ ...p, avatarBg: bg }))}
                />
              </div>

              <button
                type="submit"
                disabled={joining}
                className="btn-studio w-full py-3.5 bg-mint text-ink font-display text-lg font-bold flex items-center justify-center gap-2"
              >
                {joining ? 'Joining...' : 'Join Room'}
                <ArrowRight className="w-5 h-5" />
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const me = room.players.find((p) => p.id === myPlayerId);
  if (!me) {
    return (
      <div className="min-h-screen bg-sketch-grid flex items-center justify-center p-4">
        <p className="font-display font-bold text-lg">Syncing studio state...</p>
      </div>
    );
  }

  if (room.phase === 'lobby') {
    return <LobbyView room={room} me={me} onLeave={handleLeave} />;
  }

  if (room.phase === 'game_over') {
    return <GameOverView room={room} me={me} onLeave={handleLeave} />;
  }

  return <GameView room={room} me={me} messages={messages} onLeave={handleLeave} />;
}
