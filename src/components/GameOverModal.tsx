import { Flag, Home, MapPin, RotateCcw, Trophy, Wrench } from 'lucide-react';
import { MAPS, MASCOT_IMAGE_URL } from '../game/config';
import { GameOverReason, MapId } from '../game/types';
import { DlicomCoinIcon } from './CoinBadge';

interface GameOverModalProps {
  reason: GameOverReason;
  mapId: MapId;
  distance: number;
  bestDistance: number;
  runCoins: number;
  totalCoins: number;
  flips: number;
  isNewRecord: boolean;
  mascotUrl: string;
  unlockedMapNotice: string | null;
  onRestart: () => void;
  onOpenGarage: () => void;
  onOpenLevels: () => void;
  onMenu: () => void;
}

export function GameOverModal({
  reason,
  mapId,
  distance,
  bestDistance,
  runCoins,
  totalCoins,
  flips,
  isNewRecord,
  mascotUrl,
  unlockedMapNotice,
  onRestart,
  onOpenGarage,
  onOpenLevels,
  onMenu,
}: GameOverModalProps) {
  const map = MAPS[mapId];
  const isFuelOut = reason === 'fuel';
  const isLava = reason === 'lava';
  const remaining = Math.max(0, map.finishDistance - distance);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0c0f12]/80 p-4">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-3xl border border-zinc-700/80 bg-[#0e1115]/96 p-5 shadow-2xl sm:p-6">
        {/* Header */}
        <div className="flex items-center gap-3.5">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-[#d4af37]/60 bg-[#14191f]">
            <img
              src={mascotUrl || MASCOT_IMAGE_URL}
              alt="Dlicom Mascot"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <h2
              className={`font-display text-2xl font-bold leading-tight sm:text-3xl ${
                isFuelOut ? 'text-[#e8c666]' : isLava ? 'text-orange-400' : 'text-rose-400'
              }`}
            >
              {isFuelOut ? 'Out of Fuel!' : isLava ? 'Fell Into Lava!' : 'Crash Landed!'}
            </h2>
            <p className="text-sm text-zinc-400">
              {map.name} · {remaining}m from finish
            </p>
          </div>
        </div>

        {isNewRecord && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#d4af37]/60 bg-[#d4af37]/12 py-2 font-display text-sm font-bold text-[#e8c666]">
            <Trophy className="h-4 w-4" />
            New Personal Best!
          </div>
        )}

        {unlockedMapNotice && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/60 bg-emerald-500/12 py-2 font-display text-sm font-bold text-emerald-300">
            <MapPin className="h-4 w-4" />
            Unlocked: {unlockedMapNotice}
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-zinc-800 bg-[#14191f] p-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Flag className="h-3.5 w-3.5 text-[#d4af37]" />
              Distance
            </div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-zinc-100">
              {distance}m
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#14191f] p-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Trophy className="h-3.5 w-3.5 text-[#d4af37]" />
              Best
            </div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#e8c666]">
              {bestDistance}m
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#14191f] p-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <DlicomCoinIcon size={15} />
              Collected
            </div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#e8c666]">
              +{runCoins.toLocaleString()}
            </div>
            <div className="text-[11px] tabular-nums text-zinc-500">
              Total: {totalCoins.toLocaleString()}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#14191f] p-3">
            <div className="text-xs text-zinc-400">Air Flips</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-400">
              {flips}
            </div>
          </div>
        </div>

        {/* Actions: Restart Level is dominant primary action */}
        <button
          type="button"
          onClick={onRestart}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-[#e8c666]/80 bg-gradient-to-b from-[#e0bc54] to-[#b88f24] font-display text-lg font-bold text-[#0c0f12] shadow-[0_8px_22px_rgba(212,175,55,0.28)] transition hover:brightness-110 active:scale-[0.98]"
        >
          <RotateCcw className="h-5 w-5 stroke-[2.5]" />
          Restart {map.name}
        </button>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-zinc-700/80 bg-[#14191f] px-3 font-display text-xs font-bold text-zinc-100 transition hover:border-[#d4af37]/70"
          >
            <Wrench className="h-4 w-4 text-[#d4af37]" />
            Garage
          </button>
          <button
            type="button"
            onClick={onOpenLevels}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-zinc-700/80 bg-[#14191f] px-3 font-display text-xs font-bold text-zinc-100 transition hover:border-[#d4af37]/70"
          >
            <MapPin className="h-4 w-4 text-[#d4af37]" />
            Maps
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-zinc-700/80 bg-[#14191f] px-3 font-display text-xs font-bold text-zinc-200 transition hover:border-zinc-500"
          >
            <Home className="h-4 w-4 text-zinc-400" />
            Menu
          </button>
        </div>
      </div>
    </div>
  );
}
