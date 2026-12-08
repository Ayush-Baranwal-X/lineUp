import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CHAOS_TWIST_META,
  GAME_MODES,
  countWordsInPhrase,
  type ChatMessage,
  type Player,
  type RoomStateSnapshot,
} from '@scribble/shared';
import {
  CheckCircle2,
  Clock,
  Crown,
  LogOut,
  MessageSquare,
  Pencil,
  Send,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { DrawingCanvas, type FloatingCanvasToast } from './DrawingCanvas';
import { socket } from '../lib/socket';
import { sfx } from '../lib/sfx';

interface GameViewProps {
  room: RoomStateSnapshot;
  me: Player;
  messages: ChatMessage[];
  onLeave: () => void;
}

const TOAST_LIFETIME_MS = 1600;
const MAX_FLOATING_TOASTS = 4;

function useMobileKeyboardViewport() {
  const [state, setState] = useState<{
    isMobile: boolean;
    isKeyboardOpen: boolean;
    vvHeight: number | null;
    vvOffsetTop: number;
  }>({
    isMobile: typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
    isKeyboardOpen: false,
    vvHeight: null,
    vvOffsetTop: 0,
  });

  const baselineRef = useRef<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 0,
    height: typeof window !== 'undefined' ? window.innerHeight : 0,
  });

  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      const isMobile = w < 1024;
      const vv = window.visualViewport;
      const vvH = vv ? vv.height : window.innerHeight;
      const vvTop = vv ? vv.offsetTop : 0;

      // Reset baseline when orientation/width changes or viewport grows taller
      if (Math.abs(w - baselineRef.current.width) > 40 || vvH > baselineRef.current.height) {
        baselineRef.current = { width: w, height: Math.max(window.innerHeight, vvH) };
      }

      const isKeyboardOpen = isMobile && vvH < baselineRef.current.height * 0.78;
      setState({
        isMobile,
        isKeyboardOpen,
        vvHeight: isMobile ? Math.round(vvH) : null,
        vvOffsetTop: isMobile ? Math.round(vvTop) : 0,
      });
    };

    update();
    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener('resize', update);
    window.visualViewport?.addEventListener('scroll', update);

    return () => {
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('scroll', update);
    };
  }, []);

  return state;
}

function WordHintDisplay({ hint, compact = false }: { hint: string; compact?: boolean }) {
  if (!hint) return <span className="font-mono text-base sm:text-lg font-bold tracking-widest">...</span>;
  const words = hint.split(' ');
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 gap-y-0.5">
      {words.map((w, wi) => (
        <div key={wi} className="inline-flex items-baseline gap-1">
          <span
            className={`font-mono font-bold tracking-[0.16em] ${
              compact ? 'text-sm' : 'text-lg sm:text-2xl'
            }`}
          >
            {w}
          </span>
          <span className="text-[10px] sm:text-[11px] font-mono font-bold text-ink/50">
            ({w.length})
          </span>
        </div>
      ))}
    </div>
  );
}

function LeaderboardRows({
  players,
  drawerId,
  myId,
}: {
  players: Player[];
  drawerId: string | null;
  myId: string;
}) {
  return (
    <div className="space-y-2">
      {players.map((p, idx) => {
        const drawingNow = p.id === drawerId;
        return (
          <div
            key={p.id}
            className={`p-2.5 rounded-xl border-2 flex items-center justify-between gap-2 transition ${
              p.hasGuessed
                ? 'bg-mint/20 border-ink'
                : drawingNow
                ? 'bg-marigold/25 border-ink'
                : p.id === myId
                ? 'bg-cobalt/10 border-ink/60'
                : 'bg-white border-ink/20'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-xs font-bold text-ink/50 w-4 text-center">
                #{idx + 1}
              </span>
              <div className="relative shrink-0">
                <Avatar avatarId={p.avatarId} bgColor={p.avatarBg} size={36} />
                {drawingNow && (
                  <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-marigold border-2 border-ink flex items-center justify-center">
                    <Pencil className="w-2.5 h-2.5" />
                  </span>
                )}
                {p.hasGuessed && (
                  <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-mint border-2 border-ink flex items-center justify-center text-white">
                    <CheckCircle2 className="w-2.5 h-2.5" />
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold truncate">{p.name}</span>
                  {p.isHost && <Crown className="w-3.5 h-3.5 fill-marigold text-ink shrink-0" />}
                </div>
                <span className="font-mono text-xs font-bold text-ink/70">
                  {p.score} pts
                </span>
              </div>
            </div>

            {p.turnScoreDelta > 0 && (
              <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded bg-mint text-ink border border-ink shrink-0">
                +{p.turnScoreDelta}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function GameView({ room, me, messages, onLeave }: GameViewProps) {
  const [guessText, setGuessText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [muted, setMuted] = useState(() => sfx.isMuted());
  const [mobilePlayersOpen, setMobilePlayersOpen] = useState(false);
  const [mobileChatSheetOpen, setMobileChatSheetOpen] = useState(false);
  const [floatingToasts, setFloatingToasts] = useState<FloatingCanvasToast[]>([]);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastTickSecRef = useRef<number>(-1);
  const seenMsgIdsRef = useRef<Set<string>>(new Set(messages.map((m) => m.id)));
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const { isMobile, isKeyboardOpen, vvHeight, vvOffsetTop } = useMobileKeyboardViewport();

  const isDrawer = room.drawerId === me.id;
  const drawer = room.players.find((p) => p.id === room.drawerId);
  const modeMeta = GAME_MODES.find((m) => m.id === room.rules.gameMode);
  const turnKey = `${room.currentRound}_${room.turnIndex}_${room.drawerId ?? 'none'}_${room.phase}`;

  useEffect(() => {
    const update = () => {
      if (!room.phaseEndsAt) {
        setSecondsLeft(0);
        return;
      }
      const sec = Math.max(0, Math.ceil((room.phaseEndsAt - Date.now()) / 1000));
      setSecondsLeft(sec);

      if (
        room.phase === 'drawing' &&
        sec > 0 &&
        sec <= 8 &&
        sec !== lastTickSecRef.current
      ) {
        lastTickSecRef.current = sec;
        sfx.playTick();
      }
    };

    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [room.phaseEndsAt, room.phase]);

  // Clear floating popups whenever phase leaves drawing or turn changes
  useEffect(() => {
    if (room.phase !== 'drawing') {
      for (const t of toastTimersRef.current.values()) clearTimeout(t);
      toastTimersRef.current.clear();
      setFloatingToasts([]);
    }
  }, [turnKey, room.phase]);

  // Cleanup all toast timers on unmount
  useEffect(() => {
    return () => {
      for (const t of toastTimersRef.current.values()) clearTimeout(t);
      toastTimersRef.current.clear();
    };
  }, []);

  // Spawn ephemeral floating canvas popups for new messages during drawing
  useEffect(() => {
    const newMsgs: ChatMessage[] = [];
    for (const m of messages) {
      if (!seenMsgIdsRef.current.has(m.id)) {
        seenMsgIdsRef.current.add(m.id);
        newMsgs.push(m);
      }
    }
    if (newMsgs.length === 0 || room.phase !== 'drawing') return;

    const popupMsgs = newMsgs.filter(
      (m) => m.kind === 'guess' || m.kind === 'correct' || m.kind === 'close' || m.kind === 'vip',
    );
    if (popupMsgs.length === 0) return;

    setFloatingToasts((prev) => [
      ...prev.slice(-(MAX_FLOATING_TOASTS - popupMsgs.length)),
      ...popupMsgs.map((m) => ({
        id: m.id,
        senderName: m.senderName,
        text: m.text,
        kind: m.kind,
      })),
    ]);

    for (const m of popupMsgs) {
      const timer = setTimeout(() => {
        toastTimersRef.current.delete(m.id);
        setFloatingToasts((prev) => prev.filter((t) => t.id !== m.id));
      }, TOAST_LIFETIME_MS);
      toastTimersRef.current.set(m.id, timer);
    }
  }, [messages, room.phase]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isKeyboardOpen]);

  const sortedPlayers = useMemo(
    () =>
      [...room.players]
        .filter((p) => p.connected)
        .sort((a, b) => b.score - a.score),
    [room.players],
  );

  const handleToggleMute = () => {
    const next = !muted;
    sfx.setMuted(next);
    setMuted(next);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guessText.trim();
    if (!trimmed) return;
    socket.emit('chat:send', trimmed);
    setGuessText('');
    if (!(isDrawer && room.phase === 'drawing')) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const isUrgent = room.phase === 'drawing' && secondsLeft > 0 && secondsLeft <= 10;
  const latestMsg = messages[messages.length - 1];
  const hideChatUnderCanvasOnMobile = isDrawer && room.phase === 'drawing';

  const compactCanvasMaxHeightPx =
    isMobile && isKeyboardOpen && vvHeight
      ? Math.max(125, Math.floor(vvHeight * 0.36))
      : null;

  const mobileKeyboardContainerStyle =
    isMobile && isKeyboardOpen && vvHeight
      ? {
          position: 'fixed' as const,
          top: `${vvOffsetTop}px`,
          left: 0,
          right: 0,
          height: `${vvHeight}px`,
          zIndex: 20,
        }
      : undefined;

  const renderMessageItem = (m: ChatMessage) => {
    if (m.kind === 'correct') {
      return (
        <div
          key={m.id}
          className="px-2.5 py-1 rounded-lg bg-mint/25 border border-mint text-xs font-bold text-emerald-950"
        >
          {m.text}
        </div>
      );
    }
    if (m.kind === 'close') {
      return (
        <div
          key={m.id}
          className="px-2.5 py-1 rounded-lg bg-marigold/35 border border-amber-500 text-xs font-bold text-amber-950"
        >
          {m.text}
        </div>
      );
    }
    if (m.kind === 'system') {
      return (
        <div key={m.id} className="px-1.5 py-0.5 text-xs font-semibold text-cobalt">
          {m.text}
        </div>
      );
    }
    if (m.kind === 'vip') {
      return (
        <div key={m.id} className="px-2.5 py-1 rounded-lg bg-violet/10 text-xs">
          <span className="font-bold text-violet">{m.senderName} (Solved): </span>
          <span className="font-medium text-ink">{m.text}</span>
        </div>
      );
    }
    return (
      <div key={m.id} className="px-1.5 py-0.5 text-xs sm:text-sm leading-snug break-words">
        <span className="font-bold text-ink">{m.senderName}: </span>
        <span className="text-ink/85">{m.text}</span>
      </div>
    );
  };

  return (
    <div
      style={mobileKeyboardContainerStyle}
      className="h-[100dvh] overflow-hidden lg:h-auto lg:min-h-screen lg:overflow-visible bg-sketch-grid py-1.5 px-2 sm:py-3 sm:px-5 flex flex-col gap-1.5 sm:gap-3 overscroll-none"
    >
      {/* Top Studio HUD — Ultra-compact single row when mobile keyboard is open */}
      <header className="max-w-7xl w-full mx-auto card-studio px-2.5 py-1.5 sm:px-4 sm:py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-1 lg:gap-3 shrink-0">
        {isKeyboardOpen ? (
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="px-2 py-0.5 rounded-lg bg-marigold/35 border-2 border-ink text-[11px] font-bold shrink-0">
              R{room.currentRound}/{room.totalRounds}
            </span>
            <div className="flex-1 min-w-0 text-center">
              {room.phase === 'drawing' ? (
                <WordHintDisplay hint={room.wordHint} compact />
              ) : room.phase === 'choosing' ? (
                <span className="font-display font-bold text-xs text-ink/80 truncate block">
                  {drawer?.name ?? 'Artist'} is choosing...
                </span>
              ) : (
                <span className="font-display font-bold text-xs text-mint truncate block">
                  Word: {room.turnSummary?.word}
                </span>
              )}
            </div>
            <div
              className={`px-2 py-0.5 rounded-lg border-2 border-ink font-mono text-xs font-bold flex items-center gap-1 shrink-0 ${
                isUrgent ? 'bg-coral text-white animate-pulse' : 'bg-paper text-ink'
              }`}
            >
              <Clock className="w-3 h-3" />
              <span>{secondsLeft}s</span>
            </div>
          </div>
        ) : (
          <>
            {/* Row 1 on Mobile / Left+Right Controls */}
            <div className="flex items-center justify-between gap-1.5 sm:gap-2 w-full lg:w-auto">
              <div className="flex items-center gap-1 sm:gap-2 flex-wrap min-w-0">
                <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-ink text-white font-mono text-[11px] sm:text-xs font-bold hidden sm:inline">
                  {room.roomId}
                </span>
                <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-marigold/35 border-2 border-ink text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0">
                  R{room.currentRound}/{room.totalRounds}
                </span>
                {modeMeta && (
                  <span
                    style={{ borderColor: modeMeta.badgeColor }}
                    className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-white border-2 text-[11px] sm:text-xs font-bold hidden md:inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" style={{ color: modeMeta.badgeColor }} />
                    {modeMeta.name}
                  </span>
                )}
                {room.chaosTwist && (
                  <span className="px-2 py-0.5 rounded-lg bg-coral text-white border-2 border-ink text-[10px] sm:text-xs font-bold inline-flex items-center gap-1 truncate max-w-[100px] sm:max-w-none">
                    <Zap className="w-3 h-3 fill-white shrink-0" />
                    <span className="truncate">{CHAOS_TWIST_META[room.chaosTwist].label}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobilePlayersOpen(true)}
                  className="lg:hidden btn-studio px-1.5 sm:px-2 py-1 bg-white text-[11px] font-bold flex items-center gap-1"
                  title="View Players & Scores"
                >
                  <Users className="w-3.5 h-3.5 text-cobalt" />
                  <span>{sortedPlayers.length}</span>
                </button>

                {hideChatUnderCanvasOnMobile && (
                  <button
                    type="button"
                    onClick={() => setMobileChatSheetOpen(true)}
                    className="lg:hidden btn-studio px-1.5 sm:px-2 py-1 bg-white text-[11px] font-bold flex items-center gap-1"
                    title="View Guesses"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-mint" />
                    <span className="hidden min-[360px]:inline">Chat</span>
                  </button>
                )}

                <div
                  className={`px-2 sm:px-2.5 py-1 rounded-xl border-2 border-ink font-mono text-xs sm:text-base font-bold flex items-center gap-1 ${
                    isUrgent ? 'bg-coral text-white animate-pulse' : 'bg-paper text-ink'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>{secondsLeft}s</span>
                </div>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="btn-studio p-1.5 sm:p-2 bg-white"
                  title={muted ? 'Unmute SFX' : 'Mute SFX'}
                >
                  {muted ? (
                    <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-coral" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-mint" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onLeave}
                  className="btn-studio p-1.5 sm:p-2 bg-white text-coral"
                  title="Leave room"
                >
                  <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            </div>

            {/* Word / Hint Display */}
            <div className="lg:order-none w-full lg:flex-1 lg:min-w-[200px] text-center px-1 border-t border-ink/10 pt-1 lg:border-t-0 lg:pt-0">
              {room.phase === 'choosing' && (
                <p className="font-display font-bold text-sm sm:text-lg text-ink/80">
                  {isDrawer
                    ? 'Choose a word to draw!'
                    : `${drawer?.name ?? 'Artist'} is picking a word...`}
                </p>
              )}
              {room.phase === 'drawing' && (
                <div>
                  {isDrawer && room.secretWord ? (
                    <div className="inline-flex items-center gap-2 px-3 py-0.5 sm:px-4 sm:py-1 rounded-xl bg-cobalt/10 border-2 border-cobalt">
                      <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-cobalt">
                        Draw:
                      </span>
                      <span className="font-display text-base sm:text-xl font-bold tracking-wide text-ink">
                        {room.secretWord.toUpperCase()}
                      </span>
                    </div>
                  ) : (
                    <WordHintDisplay hint={room.wordHint} />
                  )}
                </div>
              )}
              {room.phase === 'turn_end' && (
                <p className="font-display font-bold text-base sm:text-lg text-mint">
                  Answer: <span className="text-ink underline decoration-2">{room.turnSummary?.word}</span>
                </p>
              )}
            </div>
          </>
        )}
      </header>

      {/* Main Content: Mobile Flex Column (Canvas -> Chat/Tools), Desktop 3-Column Grid */}
      <div className="max-w-7xl w-full mx-auto flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 gap-1.5 sm:gap-3.5 lg:items-start">
        {/* Desktop Left: Player Scoreboard */}
        <aside className="hidden lg:block lg:col-span-3 card-studio p-3.5 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink/65 px-1">
            Leaderboard
          </h3>
          <div className="max-h-[540px] overflow-y-auto pr-0.5">
            <LeaderboardRows
              players={sortedPlayers}
              drawerId={room.drawerId}
              myId={me.id}
            />
          </div>
        </aside>

        {/* Center: Canvas & Phase Overlays */}
        <section className="lg:col-span-6 shrink-0 lg:shrink relative">
          <DrawingCanvas
            isDrawer={isDrawer}
            canDrawNow={room.phase === 'drawing'}
            gameMode={room.rules.gameMode}
            chaosTwist={room.chaosTwist}
            inkRemaining={room.inkRemaining}
            maxInk={room.maxInk}
            initialHistory={room.drawHistory}
            canUndo={room.canUndo}
            canRedo={room.canRedo}
            turnKey={turnKey}
            floatingToasts={floatingToasts}
            compactMaxHeightPx={compactCanvasMaxHeightPx}
          />

          {/* Compact Live Guess Ticker for Mobile Drawer */}
          {hideChatUnderCanvasOnMobile && latestMsg && (
            <button
              type="button"
              onClick={() => setMobileChatSheetOpen(true)}
              className="lg:hidden mt-1.5 w-full px-3 py-1.5 rounded-xl bg-cream border-2 border-ink text-left text-xs truncate flex items-center justify-between gap-2"
            >
              <span className="truncate">
                <strong className="text-cobalt">{latestMsg.senderName}: </strong>
                {latestMsg.text}
              </span>
              <span className="text-[10px] font-bold uppercase text-ink/60 shrink-0">
                View All
              </span>
            </button>
          )}

          {/* Choosing Word Modal Overlay — Viewport-centered on mobile, canvas-centered on desktop */}
          {room.phase === 'choosing' && (
            <div className="fixed inset-0 z-30 lg:absolute lg:inset-0 lg:z-20 lg:rounded-2xl bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="card-studio p-5 sm:p-6 max-w-md w-full max-h-[84dvh] overflow-y-auto text-center space-y-3.5 sm:space-y-4 animate-pop-in">
                {isDrawer && room.wordOptions ? (
                  <>
                    <div>
                      <span className="inline-block px-3 py-0.5 rounded-full bg-marigold border-2 border-ink text-[11px] font-bold uppercase tracking-wider">
                        Your Turn to Draw ({secondsLeft}s)
                      </span>
                      <h3 className="font-display text-xl sm:text-2xl font-bold mt-1.5">
                        Pick a Word
                      </h3>
                    </div>
                    <div
                      className={`grid gap-2.5 ${
                        room.wordOptions.length >= 4 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                      }`}
                    >
                      {room.wordOptions.map((word) => {
                        const wc = countWordsInPhrase(word);
                        return (
                          <button
                            key={word}
                            type="button"
                            onClick={() => {
                              sfx.playPop();
                              socket.emit('game:pick-word', word);
                            }}
                            className="btn-studio py-3 px-4 bg-white hover:bg-marigold/30 text-center flex flex-col items-center gap-0.5"
                          >
                            <span className="font-display text-lg font-bold">{word}</span>
                            <span className="text-[11px] font-mono font-bold text-ink/55">
                              {wc} {wc === 1 ? 'word' : 'words'} &bull; {word.replace(/\s/g, '').length} letters
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="py-4 space-y-3">
                    {drawer && (
                      <Avatar
                        avatarId={drawer.avatarId}
                        bgColor={drawer.avatarBg}
                        size={64}
                        className="mx-auto animate-float-slow"
                      />
                    )}
                    <h3 className="font-display text-xl sm:text-2xl font-bold">
                      {drawer?.name ?? 'Artist'} is choosing a word
                    </h3>
                    <p className="text-xs sm:text-sm font-semibold text-ink/65">
                      Picking from {room.rules.wordChoices} options... get ready!
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Turn End Summary Overlay — Viewport-centered on mobile, canvas-centered on desktop */}
          {room.phase === 'turn_end' && room.turnSummary && (
            <div className="fixed inset-0 z-30 lg:absolute lg:inset-0 lg:z-20 lg:rounded-2xl bg-ink/55 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="card-studio p-5 sm:p-6 max-w-md w-full max-h-[84dvh] overflow-y-auto space-y-3.5 animate-pop-in">
                <div className="text-center">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-ink/60">
                    {room.turnSummary.reason === 'all_guessed'
                      ? 'Everyone Guessed It!'
                      : room.turnSummary.reason === 'drawer_left'
                      ? 'Drawer Left'
                      : "Time's Up!"}
                  </span>
                  <h3 className="font-display text-xl sm:text-2xl font-bold mt-1">
                    The word was{' '}
                    <span className="px-2 py-0.5 rounded-lg bg-marigold/45 border border-ink">
                      {room.turnSummary.word}
                    </span>
                  </h3>
                </div>

                <div className="space-y-1.5 max-h-48 sm:max-h-56 overflow-y-auto">
                  {room.turnSummary.playerDeltas.map((d) => (
                    <div
                      key={d.playerId}
                      className="px-3 py-1.5 rounded-xl bg-paper border border-ink/20 flex items-center justify-between text-xs sm:text-sm"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar avatarId={d.avatarId} bgColor={d.avatarBg} size={26} />
                        <span className="font-bold truncate">{d.name}</span>
                        {d.playerId === room.turnSummary?.drawerId && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-marigold/40 border border-ink/30">
                            Artist
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-mono font-bold ${
                          d.delta > 0 ? 'text-emerald-700' : 'text-ink/40'
                        }`}
                      >
                        {d.delta > 0 ? `+${d.delta}` : '+0'}
                      </span>
                    </div>
                  ))}
                </div>

                <p className="text-center text-xs font-bold text-ink/60">
                  Next turn starting in {secondsLeft}s...
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Right / Bottom: Guess & Event Chat (stays visible right above keyboard on mobile!) */}
        <aside
          className={`lg:col-span-3 card-studio p-2 sm:p-3.5 flex-col min-h-0 flex-1 lg:h-[580px] ${
            hideChatUnderCanvasOnMobile ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {!isKeyboardOpen && (
            <div className="flex items-center justify-between pb-1.5 border-b-2 border-ink/10 shrink-0">
              <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-ink/65">
                Guesses &amp; Chat
              </h3>
              {me.hasGuessed && room.phase === 'drawing' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet/15 text-violet border border-violet/40">
                  Solved VIP Chat
                </span>
              )}
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto py-1.5 sm:py-2 space-y-1 pr-1">
            {messages.map(renderMessageItem)}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={handleSendChat}
            className="pt-1.5 sm:pt-2 border-t-2 border-ink/10 flex gap-1.5 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              enterKeyHint="send"
              autoComplete="off"
              autoCorrect="off"
              maxLength={120}
              disabled={isDrawer && room.phase === 'drawing'}
              value={guessText}
              onChange={(e) => setGuessText(e.target.value)}
              placeholder={
                isDrawer && room.phase === 'drawing'
                  ? "You're drawing!"
                  : me.hasGuessed && room.phase === 'drawing'
                  ? 'Chat with solved players...'
                  : 'Type your guess...'
              }
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border-2 border-ink text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-cobalt disabled:bg-paper disabled:text-ink/50"
            />
            <button
              type="submit"
              onPointerDown={(e) => e.preventDefault()}
              onMouseDown={(e) => e.preventDefault()}
              disabled={(isDrawer && room.phase === 'drawing') || !guessText.trim()}
              className="btn-studio px-3.5 py-2 bg-cobalt text-white shrink-0"
              aria-label="Send guess"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      </div>

      {/* Mobile Slide-Over: Players & Scores */}
      {mobilePlayersOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-ink/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3"
          onClick={() => setMobilePlayersOpen(false)}
        >
          <div
            className="card-studio w-full max-w-md p-4 space-y-3 max-h-[75dvh] flex flex-col animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-cobalt" /> Leaderboard
              </h3>
              <button
                type="button"
                onClick={() => setMobilePlayersOpen(false)}
                className="btn-studio p-1.5 bg-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto pr-1">
              <LeaderboardRows
                players={sortedPlayers}
                drawerId={room.drawerId}
                myId={me.id}
              />
            </div>
          </div>
        </div>
      )}

      {/* Mobile Slide-Over: Drawer Guesses View */}
      {mobileChatSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-ink/55 backdrop-blur-[2px] flex items-end justify-center p-3"
          onClick={() => setMobileChatSheetOpen(false)}
        >
          <div
            className="card-studio w-full max-w-md p-4 space-y-2.5 h-[60dvh] flex flex-col animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-ink/10 pb-2">
              <h3 className="font-display text-lg font-bold">Live Guesses</h3>
              <button
                type="button"
                onClick={() => setMobileChatSheetOpen(false)}
                className="btn-studio p-1.5 bg-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {messages.length === 0 ? (
                <p className="text-xs text-ink/50 text-center py-6">No guesses yet...</p>
              ) : (
                messages.map(renderMessageItem)
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
