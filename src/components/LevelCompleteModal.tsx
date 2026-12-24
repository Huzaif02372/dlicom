import { ArrowRight, Clock, Crown, Flag, Home, MapPin, RotateCcw, Trophy, Wrench } from 'lucide-react';
import { MAPS, MASCOT_IMAGE_URL, getNextMapId } from '../game/config';
import { MapId } from '../game/types';
import { DlicomCoinIcon } from './CoinBadge';

interface LevelCompleteModalProps {
  mapId: MapId;
  runTime: number;
  bestTime: number;
  runCoins: number;
  bonusCoins: number;
  totalCoins: number;
  flips: number;
  isNewBestTime: boolean;
  unlockedNextName: string | null;
  mascotUrl: string;
  onNextLevel: (nextMapId: MapId) => void;
  onReplay: () => void;
  onOpenLevels: () => void;
  onOpenGarage: () => void;
  onMenu: () => void;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return mins > 0 ? `${mins}:${rem.toFixed(1).padStart(4, '0')}` : `${rem.toFixed(1)}s`;
}

export function LevelCompleteModal({
  mapId,
  runTime,
  bestTime,
  runCoins,
  bonusCoins,
  totalCoins,
  flips,
  isNewBestTime,
  unlockedNextName,
  mascotUrl,
  onNextLevel,
  onReplay,
  onOpenLevels,
  onOpenGarage,
  onMenu,
}: LevelCompleteModalProps) {
  const map = MAPS[mapId];
  const nextMapId = getNextMapId(mapId);
  const isFinalLevel = nextMapId === null;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#090c10]/82 p-4">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-3xl border border-[#d4af37]/75 bg-[#0d1117]/97 p-5 shadow-[0_24px_64px_rgba(0,0,0,0.75)] sm:p-6">
        {/* Celebratory Header */}
        <div className="flex items-center gap-3.5">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-[#d4af37] bg-[#14191f] shadow-[0_0_24px_rgba(212,175,55,0.35)]">
            <img
              src={mascotUrl || MASCOT_IMAGE_URL}
              alt="Dlicom Mascot"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-950/75 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              {isFinalLevel ? <Crown className="h-3 w-3 text-[#d4af37]" /> : <Flag className="h-3 w-3" />}
              {isFinalLevel ? 'Champion · Finale Cleared' : `Level ${map.levelNumber} Complete`}
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold leading-tight text-zinc-100 sm:text-3xl">
              {isFinalLevel ? 'Dlicom Legend!' : `${map.name} Cleared!`}
            </h2>
          </div>
        </div>

        {unlockedNextName && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/60 bg-emerald-500/12 py-2 font-display text-sm font-bold text-emerald-300">
            <Trophy className="h-4 w-4 text-[#d4af37]" />
            Unlocked Next Level: {unlockedNextName}
          </div>
        )}

        {isNewBestTime && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#06e0dc]/55 bg-[#06e0dc]/10 py-1.5 font-display text-xs font-bold uppercase tracking-wide text-[#67e8f9]">
            <Clock className="h-3.5 w-3.5" />
            New Best Time!
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-zinc-800 bg-[#14191f] p-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Clock className="h-3.5 w-3.5 text-[#06e0dc]" />
              Finish Time
            </div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-zinc-100">
              {formatTime(runTime)}
            </div>
            {bestTime > 0 && (
              <div className="text-[11px] tabular-nums text-zinc-500">
                Best: {formatTime(bestTime)}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#14191f] p-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <DlicomCoinIcon size={15} />
              Stage Bonus
            </div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#e8c666]">
              +{bonusCoins.toLocaleString()}
            </div>
            <div className="text-[11px] tabular-nums text-zinc-500">
              Track: +{runCoins.toLocaleString()}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#14191f] p-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Flag className="h-3.5 w-3.5 text-[#d4af37]" />
              Distance
            </div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-300">
              {map.finishDistance}m
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#14191f] p-3">
            <div className="text-xs text-zinc-400">Air Flips · Wallet</div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-display text-2xl font-bold tabular-nums text-zinc-100">{flips}</span>
              <span className="flex items-center gap-1 text-xs font-bold tabular-nums text-[#e8c666]">
                <DlicomCoinIcon size={13} />
                {totalCoins.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Primary Action: Next Level (or Replay Finale) */}
        {nextMapId ? (
          <button
            type="button"
            onClick={() => onNextLevel(nextMapId)}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-[#f0d37d] bg-gradient-to-b from-[#e0bc54] to-[#b88f24] font-display text-lg font-bold text-[#0c0f12] shadow-[0_8px_24px_rgba(212,175,55,0.32)] transition hover:brightness-110 active:scale-[0.98]"
          >
            Next Level: {MAPS[nextMapId].name}
            <ArrowRight className="h-5 w-5 stroke-[2.5]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onReplay}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-[#67e8f9] bg-gradient-to-b from-[#06e0dc] to-[#0284c7] font-display text-lg font-bold text-[#06101a] shadow-[0_8px_24px_rgba(6,224,220,0.3)] transition hover:brightness-110 active:scale-[0.98]"
          >
            <RotateCcw className="h-5 w-5 stroke-[2.5]" />
            Replay Grand Finale
          </button>
        )}

        {/* Secondary Actions */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={onReplay}
            className="flex h-11 items-center justify-center gap-1 rounded-xl border border-zinc-700/80 bg-[#14191f] px-2 font-display text-xs font-bold text-zinc-100 transition hover:border-[#d4af37]/70"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#d4af37]" />
            Replay
          </button>
          <button
            type="button"
            onClick={onOpenLevels}
            className="flex h-11 items-center justify-center gap-1 rounded-xl border border-zinc-700/80 bg-[#14191f] px-2 font-display text-xs font-bold text-zinc-100 transition hover:border-[#d4af37]/70"
          >
            <MapPin className="h-3.5 w-3.5 text-[#d4af37]" />
            Levels
          </button>
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex h-11 items-center justify-center gap-1 rounded-xl border border-zinc-700/80 bg-[#14191f] px-2 font-display text-xs font-bold text-zinc-100 transition hover:border-[#d4af37]/70"
          >
            <Wrench className="h-3.5 w-3.5 text-[#d4af37]" />
            Garage
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="flex h-11 items-center justify-center gap-1 rounded-xl border border-zinc-700/80 bg-[#14191f] px-2 font-display text-xs font-bold text-zinc-200 transition hover:border-zinc-500"
          >
            <Home className="h-3.5 w-3.5 text-zinc-400" />
            Menu
          </button>
        </div>
      </div>
    </div>
  );
}
