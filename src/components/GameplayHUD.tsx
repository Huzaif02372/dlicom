import { useRef } from 'react';
import { Flag, Fuel, Pause, Volume2, VolumeX } from 'lucide-react';
import { MAPS } from '../game/config';
import { HudSnapshot, MapId } from '../game/types';
import { DlicomCoinIcon } from './CoinBadge';

interface GameplayHUDProps {
  hud: HudSnapshot;
  mapId: MapId;
  gasPressed: boolean;
  brakePressed: boolean;
  soundEnabled: boolean;
  onGasChange: (pressed: boolean) => void;
  onBrakeChange: (pressed: boolean) => void;
  onPause: () => void;
  onToggleSound: () => void;
}

export function GameplayHUD({
  hud,
  mapId,
  gasPressed,
  brakePressed,
  soundEnabled,
  onGasChange,
  onBrakeChange,
  onPause,
  onToggleSound,
}: GameplayHUDProps) {
  const brakePointerIdRef = useRef<number | null>(null);
  const gasPointerIdRef = useRef<number | null>(null);
  const activeMap = MAPS[mapId];
  const fuelPct = Math.max(0, Math.min(100, (hud.fuel / Math.max(1, hud.maxFuel)) * 100));
  const lowFuel = fuelPct < 24;

  const bannerStyles: Record<string, string> = {
    gold: 'border-[#d4af37] bg-[#1a1509]/95 text-[#e8c666]',
    cyan: 'border-zinc-500 bg-[#12161c]/95 text-zinc-100',
    red: 'border-red-500/80 bg-[#260c0e]/95 text-red-200',
    emerald: 'border-emerald-500/70 bg-[#0d2016]/95 text-emerald-300',
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top HUD Row */}
      <div className="flex items-start justify-between gap-2">
        {/* Left cluster: Fuel, Distance, Coins */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Fuel Bar */}
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 shadow-lg ${
                lowFuel
                  ? 'border-red-500/80 bg-[#2a0c0e]/94'
                  : 'border-zinc-700/80 bg-[#0e1115]/92'
              }`}
            >
              <Fuel className={`h-4 w-4 shrink-0 ${lowFuel ? 'text-red-400' : 'text-[#d4af37]'}`} />
              <div className="h-3 w-24 overflow-hidden rounded-full bg-black/70 sm:w-32">
                <div
                  className="h-full rounded-full transition-[width] duration-100"
                  style={{
                    width: `${fuelPct}%`,
                    backgroundColor: lowFuel
                      ? '#dc2626'
                      : fuelPct < 50
                        ? '#d4af37'
                        : '#2f7a3d',
                  }}
                />
              </div>
              <span className="font-display text-xs font-bold tabular-nums text-zinc-100 w-8 text-right">
                {Math.round(fuelPct)}%
              </span>
            </div>

            {/* Coins collected this run */}
            <div className="flex items-center gap-2 rounded-xl border border-[#d4af37]/45 bg-[#0e1115]/92 px-3 py-1.5 shadow-lg">
              <DlicomCoinIcon size={20} />
              <span className="font-display text-sm font-bold tabular-nums text-[#e8c666] sm:text-base">
                {hud.totalCoins.toLocaleString()}
              </span>
              {hud.runCoins > 0 && (
                <span className="text-[11px] font-semibold tabular-nums text-zinc-300">
                  +{hud.runCoins}
                </span>
              )}
            </div>
          </div>

          {/* Distance, Finish Goal & Live Surface Tag */}
          <div className="flex flex-col gap-1.5 self-start rounded-xl border border-zinc-700/80 bg-[#0e1115]/92 px-3 py-1.5 shadow-lg">
            <div className="flex items-center gap-2.5">
              <span className="rounded bg-[#d4af37]/15 px-1.5 py-0.5 font-display text-[10px] font-bold text-[#e8c666]">
                L{activeMap.levelNumber}
              </span>
              <div className="font-display text-lg font-bold tabular-nums leading-none text-zinc-100 sm:text-xl">
                {hud.distance}
                <span className="ml-0.5 text-xs font-semibold text-[#d4af37]">/{hud.finishDistance}m</span>
              </div>
              <div className="h-4 w-px bg-zinc-700" />
              <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                <Flag className="h-3 w-3 text-[#d4af37]" />
                <span className="font-display font-bold tabular-nums text-zinc-200">
                  {Math.max(0, hud.finishDistance - hud.distance)}m
                </span>
              </div>
              {hud.surfaceTag !== 'normal' && hud.surfaceTag !== 'lava' && (
                <>
                  <div className="h-4 w-px bg-zinc-700" />
                  <span
                    className={`rounded px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider ${
                      hud.surfaceTag === 'ice'
                        ? 'bg-sky-500/20 text-sky-300'
                        : hud.surfaceTag === 'mud'
                          ? 'bg-amber-900/50 text-amber-300'
                          : hud.surfaceTag === 'dlicom'
                            ? 'bg-[#06e0dc]/20 text-[#67e8f9]'
                            : hud.surfaceTag === 'bridge'
                              ? 'bg-emerald-900/45 text-emerald-300'
                              : 'bg-zinc-700/60 text-zinc-200'
                    }`}
                  >
                    {hud.surfaceTag === 'dlicom' ? 'BOOST' : hud.surfaceTag}
                  </span>
                </>
              )}
              {hud.flips > 0 && (
                <>
                  <div className="h-4 w-px bg-zinc-700" />
                  <span className="font-display text-xs font-bold tabular-nums text-emerald-400">
                    {hud.flips} {hud.flips === 1 ? 'Flip' : 'Flips'}
                  </span>
                </>
              )}
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-black/70">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#d4af37] to-[#06e0dc] transition-[width] duration-150"
                style={{
                  width: `${Math.min(100, Math.round((hud.distance / Math.max(1, hud.finishDistance)) * 100))}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Right cluster: Speedometer, Audio, Pause */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hidden flex-col items-end rounded-xl border border-zinc-700/80 bg-[#0e1115]/92 px-3 py-1.5 shadow-lg sm:flex">
            <div className="font-display text-lg font-bold tabular-nums leading-none text-zinc-100">
              {hud.speedKmh}
              <span className="ml-1 text-[10px] font-semibold text-zinc-400">km/h</span>
            </div>
            <div className="mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-black/70">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2f7a3d] via-[#d4af37] to-red-500 transition-[width] duration-75"
                style={{ width: `${Math.min(100, Math.round(hud.rpmRatio * 100))}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700/80 bg-[#0e1115]/92 text-zinc-100 shadow-lg transition hover:border-[#d4af37]/70 active:scale-95"
          >
            {soundEnabled ? <Volume2 className="h-5 w-5 text-[#d4af37]" /> : <VolumeX className="h-5 w-5 text-zinc-500" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700/80 bg-[#0e1115]/92 text-zinc-100 shadow-lg transition hover:border-[#d4af37]/70 active:scale-95"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Transient center-top reward / alert banner */}
      {hud.banner && (
        <div
          key={hud.banner.id}
          className={`mx-auto mb-auto mt-3 flex flex-col items-center rounded-2xl border px-5 py-2 text-center shadow-2xl ${
            bannerStyles[hud.banner.tone] || bannerStyles.gold
          }`}
        >
          <span className="font-display text-xl font-bold tracking-wide sm:text-2xl">
            {hud.banner.text}
          </span>
          {hud.banner.subtext && (
            <span className="text-xs font-semibold text-zinc-200">{hud.banner.subtext}</span>
          )}
        </div>
      )}

      {/* Out of fuel warning countdown */}
      {hud.fuel <= 0 && (
        <div className="mx-auto mb-2 rounded-xl border border-red-500/80 bg-[#260c0e]/95 px-4 py-1.5 font-display text-sm font-bold text-red-200 shadow-xl">
          OUT OF FUEL — Coast to a jerry can!
        </div>
      )}

      {/* Bottom Pedals: Large responsive mobile touch controls pinned cleanly to lower corners */}
      <div className="flex items-end justify-between gap-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] px-[max(0rem,env(safe-area-inset-left))]">
        {/* Brake / Reverse Pedal (Left) */}
        <button
          type="button"
          data-pressed={brakePressed ? 'true' : 'false'}
          aria-label="Brake and reverse"
          onPointerDown={(e) => {
            e.preventDefault();
            brakePointerIdRef.current = e.pointerId;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            onBrakeChange(true);
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            if (brakePointerIdRef.current === e.pointerId || brakePointerIdRef.current === null) {
              brakePointerIdRef.current = null;
              onBrakeChange(false);
            }
          }}
          onPointerCancel={(e) => {
            if (brakePointerIdRef.current === e.pointerId || brakePointerIdRef.current === null) {
              brakePointerIdRef.current = null;
              onBrakeChange(false);
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="pedal-btn pointer-events-auto flex h-24 w-24 flex-col items-center justify-center rounded-2xl border-2 border-rose-500/70 bg-gradient-to-b from-[#3d1318]/95 via-[#2a0c10]/95 to-[#160608]/95 text-rose-100 shadow-[0_8px_24px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] sm:h-28 sm:w-32"
        >
          <span className="font-display text-base font-bold tracking-wider sm:text-xl">BRAKE</span>
          <span className="text-[10px] font-semibold text-rose-200/85 sm:text-[11px]">Reverse · Flip</span>
          <span className="mt-1 hidden text-[10px] font-medium text-rose-200/55 sm:inline">
            A / ←
          </span>
        </button>

        {/* Accelerator Pedal (Right) */}
        <button
          type="button"
          data-pressed={gasPressed ? 'true' : 'false'}
          aria-label="Accelerate gas"
          onPointerDown={(e) => {
            e.preventDefault();
            gasPointerIdRef.current = e.pointerId;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            onGasChange(true);
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            if (gasPointerIdRef.current === e.pointerId || gasPointerIdRef.current === null) {
              gasPointerIdRef.current = null;
              onGasChange(false);
            }
          }}
          onPointerCancel={(e) => {
            if (gasPointerIdRef.current === e.pointerId || gasPointerIdRef.current === null) {
              gasPointerIdRef.current = null;
              onGasChange(false);
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="pedal-btn pointer-events-auto flex h-24 w-24 flex-col items-center justify-center rounded-2xl border-2 border-[#d4af37]/80 bg-gradient-to-b from-[#1f442c]/95 via-[#152e1e]/95 to-[#0b1810]/95 text-emerald-50 shadow-[0_8px_24px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(212,175,55,0.28)] sm:h-28 sm:w-32"
        >
          <span className="font-display text-lg font-bold tracking-wider text-[#f3d98b] sm:text-2xl">GAS</span>
          <span className="text-[10px] font-semibold text-emerald-100/85 sm:text-[11px]">Drive · Backflip</span>
          <span className="mt-1 hidden text-[10px] font-medium text-emerald-100/55 sm:inline">
            D / → / Space
          </span>
        </button>
      </div>
    </div>
  );
}
