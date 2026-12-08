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
import { DrawingCanvas } from './DrawingCanvas';
import { socket } from '../lib/socket';
import { sfx } from '../lib/sfx';

interface GameViewProps {
  room: RoomStateSnapshot;
  me: Player;
  messages: ChatMessage[];
  onLeave: () => void;
}

function WordHintDisplay({ hint }: { hint: string }) {
  if (!hint) return <span className="font-mono text-base sm:text-lg font-bold tracking-widest">...</span>;
  const words = hint.split(' ');
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-0.5">
      {words.map((w, wi) => (
        <div key={wi} className="inline-flex items-baseline gap-1">
          <span className="font-mono text-lg sm:text-2xl font-bold tracking-[0.18em]">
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

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const lastTickSecRef = useRef<number>(-1);

  const isDrawer = room.drawerId === me.id;
  const drawer = room.players.find((p) => p.id === room.drawerId);
  const modeMeta = GAME_MODES.find((m) => m.id === room.rules.gameMode);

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

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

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
  };

  const turnKey = `${room.currentRound}_${room.turnIndex}_${room.drawerId ?? 'none'}_${room.phase}`;
  const isUrgent = room.phase === 'drawing' && secondsLeft > 0 && secondsLeft <= 10;
  const latestMsg = messages[messages.length - 1];
  const hideChatUnderCanvasOnMobile = isDrawer && room.phase === 'drawing';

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
    <div className="h-[100dvh] overflow-hidden lg:h-auto lg:min-h-screen lg:overflow-visible bg-sketch-grid py-2 px-2 sm:py-3 sm:px-5 flex flex-col gap-2 sm:gap-3 overscroll-none">
      {/* Top Studio HUD — Compact 2-Row on Mobile, Single-Row on Desktop */}
      <header className="max-w-7xl w-full mx-auto card-studio px-2.5 py-2 sm:px-4 sm:py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-1.5 lg:gap-3 shrink-0">
        {/* Row 1 on Mobile / Left+Right Controls */}
        <div className="flex items-center justify-between gap-2 w-full lg:w-auto">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
            <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-ink text-white font-mono text-[11px] sm:text-xs font-bold hidden sm:inline">
              {room.roomId}
            </span>
            <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-marigold/35 border-2 border-ink text-[11px] sm:text-xs font-bold whitespace-nowrap">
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
              <span className="px-2 py-0.5 rounded-lg bg-coral text-white border-2 border-ink text-[10px] sm:text-xs font-bold inline-flex items-center gap-1 truncate max-w-[140px] sm:max-w-none">
                <Zap className="w-3 h-3 fill-white shrink-0" />
                <span className="truncate">{CHAOS_TWIST_META[room.chaosTwist].label}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Mobile Players Sheet Trigger */}
            <button
              type="button"
              onClick={() => setMobilePlayersOpen(true)}
              className="lg:hidden btn-studio px-2 py-1 bg-white text-[11px] font-bold flex items-center gap-1"
              title="View Players & Scores"
            >
              <Users className="w-3.5 h-3.5 text-cobalt" />
              <span>{sortedPlayers.length}</span>
            </button>

            {/* Mobile Chat Peek Trigger (for drawer while drawing) */}
            {hideChatUnderCanvasOnMobile && (
              <button
                type="button"
                onClick={() => setMobileChatSheetOpen(true)}
                className="lg:hidden btn-studio px-2 py-1 bg-white text-[11px] font-bold flex items-center gap-1"
                title="View Guesses"
              >
                <MessageSquare className="w-3.5 h-3.5 text-mint" />
                <span>Chat</span>
              </button>
            )}

            <div
              className={`px-2.5 py-1 rounded-xl border-2 border-ink font-mono text-xs sm:text-base font-bold flex items-center gap-1 ${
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

        {/* Word / Hint Display (Row 2 on Mobile, Center on Desktop) */}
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
      </header>

      {/* Main Content: Mobile Flex Column (Canvas -> Chat/Tools), Desktop 3-Column Grid */}
      <div className="max-w-7xl w-full mx-auto flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 gap-2 sm:gap-3.5 lg:items-start">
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

          {/* Choosing Word Modal Overlay */}
          {room.phase === 'choosing' && (
            <div className="absolute inset-0 z-20 rounded-2xl bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4">
              <div className="card-studio p-4 sm:p-6 max-w-lg w-full text-center space-y-3 sm:space-y-4 animate-pop-in">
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                            className="btn-studio py-2.5 px-3 bg-white hover:bg-marigold/30 text-center flex flex-col items-center gap-0.5"
                          >
                            <span className="font-display text-base sm:text-lg font-bold">{word}</span>
                            <span className="text-[10px] font-mono font-bold text-ink/55">
                              {wc} {wc === 1 ? 'word' : 'words'} &bull; {word.replace(/\s/g, '').length} letters
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="py-3 space-y-2.5">
                    {drawer && (
                      <Avatar
                        avatarId={drawer.avatarId}
                        bgColor={drawer.avatarBg}
                        size={60}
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

          {/* Turn End Summary Overlay */}
          {room.phase === 'turn_end' && room.turnSummary && (
            <div className="absolute inset-0 z-20 rounded-2xl bg-ink/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4">
              <div className="card-studio p-4 sm:p-6 max-w-md w-full space-y-3 animate-pop-in">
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

                <div className="space-y-1.5 max-h-44 sm:max-h-56 overflow-y-auto">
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

        {/* Right / Bottom: Guess & Event Chat (directly under canvas for mobile guessers!) */}
        <aside
          className={`lg:col-span-3 card-studio p-2.5 sm:p-3.5 flex-col min-h-0 flex-1 lg:h-[580px] ${
            hideChatUnderCanvasOnMobile ? 'hidden lg:flex' : 'flex'
          }`}
        >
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

          <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1 pr-1">
            {messages.map(renderMessageItem)}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleSendChat} className="pt-2 border-t-2 border-ink/10 flex gap-1.5 shrink-0">
            <input
              type="text"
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
