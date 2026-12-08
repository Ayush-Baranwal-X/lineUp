import { useEffect, useState } from 'react';
import {
  DRAW_TIME_OPTIONS,
  GAME_MODES,
  ROUND_OPTIONS,
  WORD_CHOICE_OPTIONS,
  WORD_COUNT_OPTIONS,
  parseCustomWordsInput,
  type Player,
  type RoomRules,
  type RoomStateSnapshot,
} from '@scribble/shared';
import {
  Check,
  Copy,
  Crown,
  Globe2,
  Lock,
  LogOut,
  Pencil,
  Play,
  Settings2,
  UserX,
  Users,
} from 'lucide-react';
import { Avatar, AvatarPicker } from './Avatar';
import { loadStoredProfile, saveStoredProfile, socket } from '../lib/socket';
import { sfx } from '../lib/sfx';

interface LobbyViewProps {
  room: RoomStateSnapshot;
  me: Player;
  onLeave: () => void;
}

export function LobbyView({ room, me, onLeave }: LobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(me.name);
  const [draftAvatarId, setDraftAvatarId] = useState(me.avatarId);
  const [draftAvatarBg, setDraftAvatarBg] = useState(me.avatarBg);

  const [customWordsText, setCustomWordsText] = useState(() =>
    room.rules.customWords.join(', '),
  );
  const [startError, setStartError] = useState<string | null>(null);

  // Keep custom words textarea synced when non-host or updated externally
  useEffect(() => {
    if (!me.isHost) {
      setCustomWordsText(room.rules.customWords.join(', '));
    }
  }, [room.rules.customWords, me.isHost]);

  const inviteUrl = `${window.location.origin}/room/${room.roomId}`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      sfx.playPop();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const updateRules = (partial: Partial<RoomRules>) => {
    if (!me.isHost) return;
    setStartError(null);
    sfx.playPop();
    socket.emit('room:update-rules', partial);
  };

  const handleCustomWordsBlur = () => {
    if (!me.isHost) return;
    const parsed = parseCustomWordsInput(customWordsText);
    socket.emit('room:update-rules', { customWords: parsed });
  };

  const handleSaveMyProfile = () => {
    const cleaned = draftName.trim().slice(0, 20) || me.name;
    const stored = loadStoredProfile();
    saveStoredProfile({
      ...stored,
      name: cleaned,
      avatarId: draftAvatarId,
      avatarBg: draftAvatarBg,
    });
    socket.emit('room:update-profile', {
      name: cleaned,
      avatarId: draftAvatarId,
      avatarBg: draftAvatarBg,
    });
    setEditingProfile(false);
    sfx.playPop();
  };

  const handleStartGame = () => {
    // Flush any pending custom words text before starting
    if (me.isHost) {
      const parsed = parseCustomWordsInput(customWordsText);
      socket.emit('room:update-rules', { customWords: parsed });
    }
    setStartError(null);
    socket.emit('game:start', (res) => {
      if (!res.ok) {
        setStartError(res.error ?? 'Could not start game.');
      } else {
        sfx.playTurnStart();
      }
    });
  };

  const parsedCustomCount = parseCustomWordsInput(customWordsText).length;

  return (
    <div className={`min-h-screen bg-sketch-grid py-4 sm:py-5 px-3 sm:px-4 ${me.isHost ? 'pb-24 lg:pb-6' : ''}`}>
      <div className="max-w-6xl mx-auto space-y-4 sm:space-y-5">
        {/* Top Bar: Room Badge, Invite Link & Leave */}
        <header className="card-studio p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center justify-between md:justify-start gap-2.5 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-xl bg-ink text-white font-mono font-bold tracking-widest text-xs sm:text-sm">
                ROOM {room.roomId}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border-2 border-ink text-xs font-bold ${
                  room.rules.isPublic ? 'bg-cobalt/15 text-cobalt' : 'bg-marigold/30 text-ink'
                }`}
              >
                {room.rules.isPublic ? (
                  <>
                    <Globe2 className="w-3.5 h-3.5" /> Public
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" /> Private
                  </>
                )}
              </span>
            </div>

            <button
              type="button"
              onClick={onLeave}
              className="md:hidden btn-studio px-3 py-1.5 bg-white text-xs font-bold flex items-center gap-1 text-coral"
            >
              <LogOut className="w-3.5 h-3.5" /> Leave
            </button>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="flex-1 md:flex-initial flex items-center bg-paper border-2 border-ink rounded-xl overflow-hidden min-w-0">
              <span className="px-3 py-2 text-xs font-mono text-ink/75 truncate flex-1 md:max-w-xs">
                {inviteUrl}
              </span>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="px-3.5 py-2 bg-marigold border-l-2 border-ink text-xs font-bold flex items-center gap-1.5 hover:bg-marigold/85 cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy Invite'}
              </button>
            </div>

            <button
              type="button"
              onClick={onLeave}
              className="hidden md:flex btn-studio px-3 py-2 bg-white text-xs font-bold items-center gap-1.5 text-coral shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" /> Leave
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Players */}
          <section className="lg:col-span-4 card-studio p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-cobalt" />
                Players ({room.players.filter((p) => p.connected).length}/12)
              </h2>
              <button
                type="button"
                onClick={() => {
                  setDraftName(me.name);
                  setDraftAvatarId(me.avatarId);
                  setDraftAvatarBg(me.avatarBg);
                  setEditingProfile((v) => !v);
                }}
                className="text-xs font-bold text-cobalt hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                {editingProfile ? 'Cancel' : 'Edit Look'}
              </button>
            </div>

            {editingProfile && (
              <div className="p-3.5 rounded-xl bg-paper border-2 border-ink space-y-3 animate-pop-in">
                <input
                  type="text"
                  maxLength={20}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border-2 border-ink text-base sm:text-sm font-bold"
                  placeholder="Your name"
                />
                <AvatarPicker
                  avatarId={draftAvatarId}
                  avatarBg={draftAvatarBg}
                  onChangeAvatar={(id, bg) => {
                    setDraftAvatarId(id);
                    setDraftAvatarBg(bg);
                  }}
                  onChangeBg={(bg) => setDraftAvatarBg(bg)}
                />
                <button
                  type="button"
                  onClick={handleSaveMyProfile}
                  className="btn-studio w-full py-2 bg-mint text-xs font-bold"
                >
                  Save Profile
                </button>
              </div>
            )}

            <div className="space-y-2">
              {room.players
                .filter((p) => p.connected)
                .map((player) => (
                  <div
                    key={player.id}
                    className={`p-2.5 rounded-xl border-2 flex items-center justify-between gap-2 ${
                      player.id === me.id
                        ? 'bg-marigold/20 border-ink'
                        : 'bg-white border-ink/25'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        avatarId={player.avatarId}
                        bgColor={player.avatarBg}
                        size={40}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm truncate">
                            {player.name}
                          </span>
                          {player.id === me.id && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-ink text-white">
                              YOU
                            </span>
                          )}
                        </div>
                        {player.isHost && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                            <Crown className="w-3 h-3 fill-marigold text-ink" /> Host
                          </span>
                        )}
                      </div>
                    </div>

                    {me.isHost && player.id !== me.id && (
                      <button
                        type="button"
                        onClick={() => socket.emit('room:kick', player.id)}
                        className="p-1.5 rounded-lg hover:bg-coral/15 text-coral cursor-pointer"
                        title={`Kick ${player.name}`}
                      >
                        <UserX className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
            </div>

            {me.isHost ? (
              <div className="pt-2 space-y-2">
                {startError && (
                  <p className="text-xs font-bold text-coral bg-coral/10 border border-coral rounded-lg p-2">
                    {startError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleStartGame}
                  className="btn-studio w-full py-3.5 bg-mint text-ink font-display text-lg font-bold flex items-center justify-center gap-2"
                >
                  <Play className="w-5 h-5 fill-ink" />
                  Start Game
                </button>
                {room.players.filter((p) => p.connected).length < 2 && (
                  <p className="text-xs text-center font-semibold text-ink/60">
                    Share the invite link—need at least 2 players to start!
                  </p>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-paper border-2 border-dashed border-ink/25 text-center text-xs font-bold text-ink/65">
                Waiting for host to configure rules and start the game...
              </div>
            )}
          </section>

          {/* Right Column: Interactive Rules for Host, Clean Read-Only Summary for Players */}
          {me.isHost ? (
            <section className="lg:col-span-8 card-studio p-5 sm:p-6 space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold flex items-center gap-2">
                    <Settings2 className="w-5 h-5 text-coral" />
                    Match Rules
                  </h2>
                  <p className="text-xs font-semibold text-ink/60">
                    You control the studio rules. Changes sync live to everyone.
                  </p>
                </div>
              </div>

            {/* Game Mode Cards */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-ink/70">
                Game Mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {GAME_MODES.map((mode) => {
                  const active = room.rules.gameMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      disabled={!me.isHost}
                      onClick={() => updateRules({ gameMode: mode.id })}
                      className={`text-left p-3 rounded-xl border-2 transition ${
                        active
                          ? 'border-ink bg-marigold/25 shadow-[3px_3px_0_#1A1B26]'
                          : 'border-ink/20 bg-white hover:border-ink/60'
                      } ${me.isHost ? 'cursor-pointer' : 'cursor-default opacity-90'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-base">
                          {mode.name}
                        </span>
                        <span
                          style={{ backgroundColor: mode.badgeColor }}
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                        />
                      </div>
                      <p className="text-[11px] font-bold text-ink/75 mt-0.5">
                        {mode.tagline}
                      </p>
                      <p className="text-[11px] text-ink/60 mt-1 leading-snug">
                        {mode.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Core Numeric Rules Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Rounds */}
              <div className="p-3.5 rounded-xl bg-paper border-2 border-ink/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                    Rounds
                  </span>
                  <span className="font-mono text-sm font-bold px-2 py-0.5 rounded bg-white border border-ink">
                    {room.rules.rounds} {room.rules.rounds === 1 ? 'round' : 'rounds'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {ROUND_OPTIONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={!me.isHost}
                      onClick={() => updateRules({ rounds: r })}
                      className={`py-1.5 rounded-lg border-2 font-mono text-xs font-bold transition ${
                        room.rules.rounds === r
                          ? 'bg-ink text-white border-ink'
                          : 'bg-white border-ink/20 hover:border-ink'
                      } ${me.isHost ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Word Choices (2, 3, 4, 5) */}
              <div className="p-3.5 rounded-xl bg-paper border-2 border-ink/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                    Word Choices per Turn
                  </span>
                  <span className="font-mono text-sm font-bold px-2 py-0.5 rounded bg-white border border-ink">
                    {room.rules.wordChoices} words
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {WORD_CHOICE_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!me.isHost}
                      onClick={() => updateRules({ wordChoices: n })}
                      className={`py-2 rounded-lg border-2 font-mono text-sm font-bold transition ${
                        room.rules.wordChoices === n
                          ? 'bg-cobalt text-white border-ink shadow-[2px_2px_0_#1A1B26]'
                          : 'bg-white border-ink/20 hover:border-ink'
                      } ${me.isHost ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-ink/60">
                  Drawer picks 1 word from {room.rules.wordChoices} options.
                </p>
              </div>

              {/* Draw Time (Multiples of 10) */}
              <div className="p-3.5 rounded-xl bg-paper border-2 border-ink/20 space-y-2 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                    Draw Time (Seconds)
                  </span>
                  <span className="font-mono text-sm font-bold px-2.5 py-0.5 rounded bg-white border border-ink">
                    {room.rules.drawTime}s
                  </span>
                </div>
                <div className="grid grid-cols-4 sm:flex sm:flex-wrap gap-1.5">
                  {DRAW_TIME_OPTIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={!me.isHost}
                      onClick={() => updateRules({ drawTime: sec })}
                      className={`px-2 py-2 sm:px-2.5 sm:py-1.5 rounded-lg border-2 font-mono text-xs font-bold transition ${
                        room.rules.drawTime === sec
                          ? 'bg-coral text-white border-ink shadow-[2px_2px_0_#1A1B26]'
                          : 'bg-white border-ink/20 hover:border-ink'
                      } ${me.isHost ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Word Count (1, 2, or 3 words max) */}
              <div className="p-3.5 rounded-xl bg-paper border-2 border-ink/20 space-y-2 sm:col-span-2">
                <span className="block text-xs font-bold uppercase tracking-wider text-ink/75">
                  Max Words in Prompt
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {WORD_COUNT_OPTIONS.map((opt) => {
                    const active = room.rules.maxWordCount === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={!me.isHost}
                        onClick={() => updateRules({ maxWordCount: opt.value })}
                        className={`p-2.5 rounded-xl border-2 text-left transition ${
                          active
                            ? 'bg-mint/30 border-ink shadow-[2px_2px_0_#1A1B26]'
                            : 'bg-white border-ink/20 hover:border-ink'
                        } ${me.isHost ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        <div className="font-bold text-sm">{opt.label}</div>
                        <div className="text-[11px] text-ink/65">{opt.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Custom Words & Optional Public Room Toggle */}
            <div className="p-4 rounded-xl bg-paper border-2 border-ink/20 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-ink/75">
                  Custom Words (comma-separated)
                </label>
                <span className="text-xs font-mono font-bold text-ink/65">
                  {parsedCustomCount} custom {parsedCustomCount === 1 ? 'word' : 'words'}
                </span>
              </div>

              <textarea
                rows={3}
                disabled={!me.isHost}
                value={customWordsText}
                onChange={(e) => setCustomWordsText(e.target.value)}
                onBlur={handleCustomWordsBlur}
                placeholder="e.g. pizza slice, secret base, flying dog, banana"
                className="w-full p-3 rounded-xl bg-white border-2 border-ink text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-cobalt disabled:opacity-75"
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    disabled={!me.isHost}
                    checked={room.rules.customWordsOnly}
                    onChange={(e) => {
                      const parsed = parseCustomWordsInput(customWordsText);
                      updateRules({
                        customWords: parsed,
                        customWordsOnly: e.target.checked,
                      });
                    }}
                    className="w-4 h-4 accent-cobalt cursor-pointer"
                  />
                  <span className="text-sm font-bold">
                    Use custom words only
                  </span>
                </label>

                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={room.rules.isPublic}
                    onChange={(e) => updateRules({ isPublic: e.target.checked })}
                    className="w-4 h-4 accent-cobalt cursor-pointer"
                  />
                  <span className="text-xs font-bold text-ink/75">
                    List in optional Public Rooms browser
                  </span>
                </label>
              </div>
            </div>
          </section>
          ) : (
            (() => {
              const hostPlayer = room.players.find((p) => p.isHost && p.connected);
              const activeMode =
                GAME_MODES.find((m) => m.id === room.rules.gameMode) ?? GAME_MODES[0];
              const wordCountOpt =
                WORD_COUNT_OPTIONS.find((o) => o.value === room.rules.maxWordCount) ??
                WORD_COUNT_OPTIONS[1];
              const customCount = room.rules.customWords.length;

              return (
                <section className="lg:col-span-8 card-studio p-5 sm:p-6 space-y-5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h2 className="font-display text-xl font-bold flex items-center gap-2">
                        <Settings2 className="w-5 h-5 text-cobalt" />
                        Current Match Setup
                      </h2>
                      <p className="text-xs font-semibold text-ink/60">
                        Live rules set by{' '}
                        <span className="font-bold text-ink">
                          {hostPlayer?.name ?? 'the host'}
                        </span>
                        . Updates automatically when changed.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-marigold/30 border-2 border-ink text-xs font-bold">
                      <Crown className="w-3.5 h-3.5 fill-marigold text-ink" />
                      Host: {hostPlayer?.name ?? 'Host'}
                    </span>
                  </div>

                  {/* Active Mode Spotlight */}
                  <div className="p-4 rounded-xl bg-marigold/20 border-2 border-ink flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-ink/60">
                        Game Mode
                      </span>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span
                          style={{ backgroundColor: activeMode.badgeColor }}
                          className="w-3 h-3 rounded-full shrink-0"
                        />
                        <h3 className="font-display text-lg font-bold">
                          {activeMode.name} — {activeMode.tagline}
                        </h3>
                      </div>
                      <p className="text-xs sm:text-sm text-ink/75 mt-1">
                        {activeMode.description}
                      </p>
                    </div>
                  </div>

                  {/* Read-only Summary Tiles */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-xl bg-paper border-2 border-ink/20">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-ink/55">
                        Rounds
                      </span>
                      <p className="font-display text-xl font-bold mt-0.5">
                        {room.rules.rounds} {room.rules.rounds === 1 ? 'Round' : 'Rounds'}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-paper border-2 border-ink/20">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-ink/55">
                        Draw Time
                      </span>
                      <p className="font-display text-xl font-bold mt-0.5">
                        {room.rules.drawTime}s
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-paper border-2 border-ink/20">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-ink/55">
                        Word Choices
                      </span>
                      <p className="font-display text-xl font-bold mt-0.5">
                        {room.rules.wordChoices} Options
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-paper border-2 border-ink/20">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-ink/55">
                        Prompt Size
                      </span>
                      <p className="font-display text-lg sm:text-xl font-bold mt-0.5">
                        {wordCountOpt.label}
                      </p>
                    </div>
                  </div>

                  {/* Word Pool Status */}
                  <div className="p-3.5 rounded-xl bg-paper border-2 border-ink/20 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                    <span className="text-ink/75">
                      Word Pool:{' '}
                      <span className="text-ink">
                        {room.rules.customWordsOnly
                          ? `Custom Words Only (${customCount} words)`
                          : customCount > 0
                          ? `Built-in Bank + ${customCount} Custom ${
                              customCount === 1 ? 'Word' : 'Words'
                            }`
                          : 'Built-in Word Bank'}
                      </span>
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white border border-ink/30 text-ink/75">
                      {room.rules.isPublic ? 'Listed in Public Rooms' : 'Private Invite-Only'}
                    </span>
                  </div>
                </section>
              );
            })()
          )}
        </div>
      </div>

      {/* Mobile Sticky Start Bar for Host */}
      {me.isHost && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-cream/95 backdrop-blur-sm border-t-2 border-ink">
          {startError && (
            <p className="text-xs font-bold text-coral bg-coral/10 border border-coral rounded-lg p-1.5 mb-2 text-center">
              {startError}
            </p>
          )}
          <button
            type="button"
            onClick={handleStartGame}
            className="btn-studio w-full py-3 bg-mint text-ink font-display text-lg font-bold flex items-center justify-center gap-2"
          >
            <Play className="w-5 h-5 fill-ink" />
            Start Game ({room.players.filter((p) => p.connected).length}{' '}
            {room.players.filter((p) => p.connected).length === 1 ? 'Player' : 'Players'})
          </button>
        </div>
      )}
    </div>
  );
}
