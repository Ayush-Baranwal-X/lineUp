import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GAME_MODES,
  type PublicRoomSummary,
} from '@scribble/shared';
import {
  ArrowRight,
  Globe2,
  Lock,
  Paintbrush2,
  RefreshCw,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Avatar, AvatarPicker } from '../components/Avatar';
import {
  buildPlayerProfileInput,
  loadStoredProfile,
  saveStoredProfile,
  setSessionActiveRoom,
  socket,
  type StoredProfile,
} from '../lib/socket';
import { sfx } from '../lib/sfx';

export function HomePage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<StoredProfile>(() => loadStoredProfile());
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => sfx.isMuted());

  // Optional & completely separate public rooms tab
  const [activeTab, setActiveTab] = useState<'private' | 'public'>('private');
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingPublic, setLoadingPublic] = useState(false);

  useEffect(() => {
    saveStoredProfile(profile);
  }, [profile]);

  const fetchPublicRooms = async () => {
    setLoadingPublic(true);
    try {
      const res = await fetch('/api/public-rooms');
      if (res.ok) {
        const data = (await res.json()) as { rooms: PublicRoomSummary[] };
        setPublicRooms(data.rooms);
      }
    } catch {
      // ignore fetch errors
    } finally {
      setLoadingPublic(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'public') {
      fetchPublicRooms();
    }
  }, [activeTab]);

  const handleToggleMute = () => {
    const next = !muted;
    sfx.setMuted(next);
    setMuted(next);
  };

  const handleCreatePrivateRoom = () => {
    if (!profile.name.trim()) {
      setError('Please enter your artist name before creating a room.');
      return;
    }
    setError(null);
    setBusy(true);
    sfx.playPop();

    const input = buildPlayerProfileInput(profile);
    socket.emit('room:create', { profile: input, rules: { isPublic: false } }, (res) => {
      setBusy(false);
      if (!res.ok || !res.data) {
        setError(res.error ?? 'Could not create room.');
        return;
      }
      setSessionActiveRoom(res.data.roomId);
      navigate(`/room/${res.data.roomId}`);
    });
  };

  const handleJoinByCode = (codeRaw?: string) => {
    const code = (codeRaw ?? joinCode).trim().toUpperCase();
    if (!code) {
      setError('Enter a room code to join.');
      return;
    }
    if (!profile.name.trim()) {
      setError('Please enter your artist name before joining.');
      return;
    }
    setError(null);
    setBusy(true);
    sfx.playPop();

    const input = buildPlayerProfileInput(profile);
    socket.emit('room:join', { roomId: code, profile: input }, (res) => {
      setBusy(false);
      if (!res.ok || !res.data) {
        setError(res.error ?? 'Could not join room.');
        return;
      }
      setSessionActiveRoom(res.data.roomId);
      navigate(`/room/${res.data.roomId}`);
    });
  };

  return (
    <div className="min-h-screen bg-sketch-grid flex flex-col">
      {/* Top Studio Header */}
      <header className="w-full max-w-5xl mx-auto px-4 pt-5 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-coral border-2 border-ink shadow-[3px_3px_0_#1A1B26] flex items-center justify-center text-white">
            <Paintbrush2 className="w-6 h-6" strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-none">
              Line<span className="text-cobalt">Up</span>
            </h1>
            <p className="text-xs font-semibold text-ink/65">
              Fast online draw &amp; guess studio
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleMute}
          className="btn-studio bg-cream px-3 py-2 flex items-center gap-1.5 text-xs font-bold"
          title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
        >
          {muted ? <VolumeX className="w-4 h-4 text-coral" /> : <Volume2 className="w-4 h-4 text-mint" />}
          <span className="hidden sm:inline">{muted ? 'Muted' : 'SFX On'}</span>
        </button>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-3 py-4 sm:px-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left: Profile & Avatar Customization */}
        <section className="lg:col-span-7 card-studio p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <Avatar
                avatarId={profile.avatarId}
                bgColor={profile.avatarBg}
                size={68}
                className="animate-float-slow shadow-[3px_3px_0_#1A1B26]"
              />
              <div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-marigold/35 border border-ink text-[11px] font-bold uppercase tracking-wider">
                  <Sparkles className="w-3 h-3" /> Your Studio Card
                </span>
                <h2 className="font-display text-xl font-bold mt-1">
                  {profile.name.trim() || 'Pick your name & look'}
                </h2>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-ink/70 mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              maxLength={20}
              value={profile.name}
              onChange={(e) => {
                setError(null);
                setProfile((p) => ({ ...p, name: e.target.value }));
              }}
              placeholder="e.g. PixelWizard"
              className="w-full px-4 py-3 rounded-xl bg-white border-2 border-ink font-semibold text-base focus:outline-none focus:ring-2 focus:ring-cobalt"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-ink/70 mb-2">
              Choose Avatar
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
        </section>

        {/* Right: Private Rooms (Priority) + Separate Optional Public Rooms */}
        <section className="lg:col-span-5 space-y-4">
          {/* Clean mode switch keeping Public Rooms completely separate */}
          <div className="flex gap-2 p-1.5 bg-cream border-2 border-ink rounded-2xl shadow-[3px_3px_0_#1A1B26]">
            <button
              type="button"
              onClick={() => setActiveTab('private')}
              className={`flex-1 py-2 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                activeTab === 'private'
                  ? 'bg-ink text-white'
                  : 'text-ink/70 hover:text-ink'
              }`}
            >
              <Lock className="w-4 h-4" /> Private Room
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('public')}
              className={`flex-1 py-2 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                activeTab === 'public'
                  ? 'bg-ink text-white'
                  : 'text-ink/70 hover:text-ink'
              }`}
            >
              <Globe2 className="w-4 h-4" /> Public Rooms
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-coral/15 border-2 border-coral text-sm font-bold text-ink">
              {error}
            </div>
          )}

          {activeTab === 'private' ? (
            <div className="card-studio p-5 sm:p-6 space-y-5 animate-pop-in">
              <div>
                <h3 className="font-display text-xl font-bold">Play with Friends</h3>
                <p className="text-sm text-ink/70 mt-0.5">
                  Spin up an instant private room and share the invite link. Customize rounds, timers, modes &amp; words inside.
                </p>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleCreatePrivateRoom}
                className="btn-studio w-full py-3.5 px-5 bg-cobalt text-white font-display text-lg font-bold flex items-center justify-center gap-2"
              >
                Create Private Room
                <ArrowRight className="w-5 h-5" />
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t-2 border-dashed border-ink/20" />
                <span className="px-3 text-xs font-bold uppercase tracking-wider text-ink/50">
                  or join with code
                </span>
                <div className="flex-grow border-t-2 border-dashed border-ink/20" />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleJoinByCode();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  maxLength={10}
                  value={joinCode}
                  onChange={(e) => {
                    setError(null);
                    setJoinCode(e.target.value.toUpperCase());
                  }}
                  placeholder="ROOM CODE"
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-white border-2 border-ink font-mono font-bold tracking-widest uppercase text-center focus:outline-none focus:ring-2 focus:ring-cobalt"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-studio px-5 py-2.5 bg-mint text-ink font-bold text-sm shrink-0"
                >
                  Join
                </button>
              </form>
            </div>
          ) : (
            <div className="card-studio p-5 sm:p-6 space-y-4 animate-pop-in">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-bold">Open Public Rooms</h3>
                  <p className="text-xs text-ink/65">
                    Only rooms explicitly listed by their host appear here.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchPublicRooms}
                  className="btn-studio p-2 bg-white"
                  title="Refresh public rooms"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingPublic ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {publicRooms.length === 0 ? (
                <div className="p-6 text-center rounded-xl bg-paper border-2 border-dashed border-ink/25 space-y-2">
                  <p className="text-sm font-bold text-ink/70">No public rooms open right now.</p>
                  <p className="text-xs text-ink/55">
                    Create a private room instead and share your invite link!
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {publicRooms.map((r) => {
                    const modeMeta = GAME_MODES.find((m) => m.id === r.gameMode);
                    return (
                      <div
                        key={r.roomId}
                        className="p-3 rounded-xl bg-white border-2 border-ink flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-paper border border-ink/30">
                              {r.roomId}
                            </span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-cobalt/10 text-cobalt">
                              {modeMeta?.name ?? r.gameMode}
                            </span>
                          </div>
                          <p className="text-sm font-bold truncate mt-1">
                            Host: {r.hostName}
                          </p>
                          <p className="text-xs text-ink/60 flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" />
                            {r.playerCount}/{r.maxPlayers} players &bull; {r.rounds} rounds
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleJoinByCode(r.roomId)}
                          className="btn-studio px-3.5 py-2 bg-marigold text-ink text-xs font-bold shrink-0"
                        >
                          Join
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Quick highlights strip */}
          <div className="card-studio-sm p-4 bg-cream/90 grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="font-display font-bold text-lg text-cobalt">5 Modes</p>
              <p className="text-[11px] font-semibold text-ink/65">Classic to Chaos</p>
            </div>
            <div className="border-x-2 border-ink/10">
              <p className="font-display font-bold text-lg text-coral">Fill + Pen</p>
              <p className="text-[11px] font-semibold text-ink/65">Smooth canvas tools</p>
            </div>
            <div>
              <p className="font-display font-bold text-lg text-mint">1–3 Words</p>
              <p className="text-[11px] font-semibold text-ink/65">+ Custom word bank</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
