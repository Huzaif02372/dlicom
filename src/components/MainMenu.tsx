import { MapPin, Play, Volume2, VolumeX, Wrench } from 'lucide-react';
import { MAPS, MASCOT_IMAGE_URL, VEHICLES } from '../game/config';
import { MapId, VehicleId } from '../game/types';
import { CoinBadge } from './CoinBadge';

interface MainMenuProps {
  coins: number;
  selectedMap: MapId;
  selectedVehicle: VehicleId;
  bestDistance: number;
  soundEnabled: boolean;
  mascotUrl: string;
  onStart: () => void;
  onOpenLevels: () => void;
  onOpenGarage: () => void;
  onToggleSound: () => void;
}

export function MainMenu({
  coins,
  selectedMap,
  selectedVehicle,
  bestDistance,
  soundEnabled,
  mascotUrl,
  onStart,
  onOpenLevels,
  onOpenGarage,
  onToggleSound,
}: MainMenuProps) {
  const map = MAPS[selectedMap];
  const vehicle = VEHICLES[selectedVehicle];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-zinc-700/80 bg-[#0e1115]/92 px-3 py-2 shadow-xl">
          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#d4af37]/50 bg-[#171c22]">
            <img
              src={mascotUrl || MASCOT_IMAGE_URL}
              alt="Dlicom Mascot"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="pr-1 leading-tight">
            <h1 className="font-display text-lg font-bold tracking-tight text-zinc-100 sm:text-2xl">
              Dlicom <span className="text-[#d4af37]">Hill Climb</span>
            </h1>
            <p className="text-xs text-zinc-400">
              {map.name} · {vehicle.name}
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <CoinBadge amount={coins} />
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700/80 bg-[#0e1115]/92 text-zinc-100 shadow-lg transition hover:border-[#d4af37]/60 hover:bg-[#191f26] active:scale-95"
          >
            {soundEnabled ? <Volume2 className="h-5 w-5 text-[#d4af37]" /> : <VolumeX className="h-5 w-5 text-zinc-500" />}
          </button>
        </div>
      </div>

      {/* Bottom Dock keeping the center 3D 4x4 Jeep & mascot completely unobstructed */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-2xl flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-medium text-zinc-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] sm:text-sm">
          <span>Best on {map.name}: <strong className="font-display tabular-nums text-[#e8c666]">{bestDistance}m</strong></span>
          <span>Controls: Brake / Reverse · Gas / Flip</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1.45fr_1fr]">
          <button
            type="button"
            onClick={onOpenLevels}
            className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border border-zinc-700 bg-[#101419]/94 px-5 py-3 font-display text-base font-bold text-zinc-100 shadow-xl transition hover:border-[#d4af37]/60 hover:bg-[#1a2129] active:scale-[0.97] whitespace-nowrap"
          >
            <MapPin className="h-5 w-5 text-[#d4af37]" />
            Maps
          </button>

          <button
            type="button"
            onClick={onStart}
            className="flex min-h-[58px] items-center justify-center gap-2.5 rounded-2xl border border-[#f0d37d] bg-gradient-to-b from-[#d4af37] to-[#9a761c] px-8 py-3.5 font-display text-xl font-bold tracking-wide text-zinc-950 shadow-[0_10px_28px_rgba(212,175,55,0.28)] transition hover:brightness-110 active:scale-[0.97] whitespace-nowrap"
          >
            <Play className="h-6 w-6 fill-zinc-950" />
            Start Race
          </button>

          <button
            type="button"
            onClick={onOpenGarage}
            className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border border-zinc-700 bg-[#101419]/94 px-5 py-3 font-display text-base font-bold text-zinc-100 shadow-xl transition hover:border-[#d4af37]/60 hover:bg-[#1a2129] active:scale-[0.97] whitespace-nowrap"
          >
            <Wrench className="h-5 w-5 text-[#d4af37]" />
            Garage
          </button>
        </div>
      </div>
    </div>
  );
}
