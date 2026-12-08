import { useEffect, useMemo } from 'react';
import confetti from 'canvas-confetti';
import type { Player, RoomStateSnapshot } from '@scribble/shared';
import { Award, Crown, LogOut, RotateCcw, Trophy } from 'lucide-react';
import { Avatar } from './Avatar';
import { socket } from '../lib/socket';
import { sfx } from '../lib/sfx';

interface GameOverViewProps {
  room: RoomStateSnapshot;
  me: Player;
  onLeave: () => void;
}

export function GameOverView({ room, me, onLeave }: GameOverViewProps) {
  const standings = useMemo(
    () =>
      [...room.players]
        .filter((p) => p.connected)
        .sort((a, b) => b.score - a.score),
    [room.players],
  );

  useEffect(() => {
    sfx.playVictory();
    confetti({
      particleCount: 95,
      spread: 75,
      origin: { y: 0.55 },
    });
  }, []);

  const top3 = standings.slice(0, 3);
  const podiumOrder = [top3[1], top3[0], top3[2]]; // 2nd, 1st, 3rd

  const fastestGuesser = useMemo(() => {
    let best: Player | null = null;
    for (const p of standings) {
      if (p.stats.fastestGuessMs !== null) {
        if (!best || p.stats.fastestGuessMs < (best.stats.fastestGuessMs ?? Infinity)) {
          best = p;
        }
      }
    }
    return best;
  }, [standings]);

  const bestArtist = useMemo(() => {
    let best: Player | null = null;
    for (const p of standings) {
      if (p.stats.totalPointsEarnedDrawing > (best?.stats.totalPointsEarnedDrawing ?? 0)) {
        best = p;
      }
    }
    return best;
  }, [standings]);

  return (
    <div className="min-h-screen bg-sketch-grid py-8 px-4 flex items-center justify-center">
      <div className="max-w-3xl w-full card-studio p-6 sm:p-8 space-y-7 animate-pop-in">
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-marigold border-2 border-ink text-xs font-bold uppercase tracking-wider">
            <Trophy className="w-3.5 h-3.5" /> Match Complete
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold">
            Final Podium
          </h1>
        </div>

        {/* Top 3 Podium */}
        <div className="grid grid-cols-3 gap-3 items-end pt-4">
          {podiumOrder.map((player, slotIdx) => {
            if (!player) return <div key={slotIdx} />;
            const rank = slotIdx === 1 ? 1 : slotIdx === 0 ? 2 : 3;
            const heights = { 1: 'h-32 bg-marigold', 2: 'h-24 bg-slate-200', 3: 'h-20 bg-amber-200' };
            return (
              <div key={player.id} className="flex flex-col items-center text-center">
                <div className="relative mb-2">
                  {rank === 1 && (
                    <Crown className="w-7 h-7 fill-marigold text-ink mx-auto mb-1 animate-float-slow" />
                  )}
                  <Avatar
                    avatarId={player.avatarId}
                    bgColor={player.avatarBg}
                    size={rank === 1 ? 76 : 60}
                    className="shadow-[3px_3px_0_#1A1B26]"
                  />
                </div>
                <p className="font-bold text-sm sm:text-base truncate max-w-full">
                  {player.name}
                </p>
                <p className="font-mono text-xs font-bold text-ink/70 mb-2">
                  {player.score} pts
                </p>
                <div
                  className={`w-full ${heights[rank]} rounded-t-xl border-2 border-ink border-b-0 flex items-center justify-center font-display text-2xl font-bold`}
                >
                  #{rank}
                </div>
              </div>
            );
          })}
        </div>

        {/* Fun Match Awards */}
        {(fastestGuesser || bestArtist) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {bestArtist && (
              <div className="p-3.5 rounded-xl bg-paper border-2 border-ink/25 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-coral/20 border-2 border-ink flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5 text-coral" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink/60">
                    Master Artist
                  </p>
                  <p className="font-bold text-sm truncate">
                    {bestArtist.name} ({bestArtist.stats.totalPointsEarnedDrawing} drawing pts)
                  </p>
                </div>
              </div>
            )}
            {fastestGuesser && fastestGuesser.stats.fastestGuessMs !== null && (
              <div className="p-3.5 rounded-xl bg-paper border-2 border-ink/25 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cobalt/20 border-2 border-ink flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5 text-cobalt" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink/60">
                    Fastest Fingers
                  </p>
                  <p className="font-bold text-sm truncate">
                    {fastestGuesser.name} ({(fastestGuesser.stats.fastestGuessMs / 1000).toFixed(1)}s)
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Full Standings */}
        <div className="space-y-1.5">
          {standings.map((p, idx) => (
            <div
              key={p.id}
              className="px-3.5 py-2 rounded-xl bg-white border-2 border-ink/20 flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-bold text-ink/50 w-5">
                  #{idx + 1}
                </span>
                <Avatar avatarId={p.avatarId} bgColor={p.avatarBg} size={32} />
                <span className="font-bold text-sm">{p.name}</span>
              </div>
              <span className="font-mono font-bold text-sm">{p.score} pts</span>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          {me.isHost ? (
            <button
              type="button"
              onClick={() => socket.emit('game:play-again')}
              className="btn-studio flex-1 py-3 px-5 bg-mint text-ink font-display text-lg font-bold flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              Play Again (Lobby)
            </button>
          ) : (
            <div className="flex-1 p-3 rounded-xl bg-paper border-2 border-dashed border-ink/25 text-center text-xs font-bold text-ink/65">
              Waiting for host to return to lobby...
            </div>
          )}

          <button
            type="button"
            onClick={onLeave}
            className="btn-studio py-3 px-5 bg-white text-coral font-bold text-sm flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" /> Leave Room
          </button>
        </div>
      </div>
    </div>
  );
}
