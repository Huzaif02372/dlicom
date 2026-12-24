import { Home, Play, RotateCcw, SlidersHorizontal, Wrench } from 'lucide-react';
import { GraphicsQuality } from '../game/types';

interface PauseModalProps {
  mapName: string;
  graphicsQuality: GraphicsQuality;
  onChangeGraphicsQuality: (quality: GraphicsQuality) => void;
  onResume: () => void;
  onRestart: () => void;
  onGarage: () => void;
  onMenu: () => void;
}

const QUALITY_OPTIONS: { id: GraphicsQuality; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'low', label: 'Low' },
  { id: 'balanced', label: 'Med' },
  { id: 'high', label: 'High' },
];

export function PauseModal({
  mapName,
  graphicsQuality,
  onChangeGraphicsQuality,
  onResume,
  onRestart,
  onGarage,
  onMenu,
}: PauseModalProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0c0f12]/78 p-4">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-3xl border border-zinc-700/80 bg-[#0e1115]/96 p-5 shadow-2xl">
        <div className="text-center">
          <h2 className="font-display text-2xl font-bold text-zinc-100">Paused</h2>
          <p className="text-xs text-[#d4af37]">{mapName}</p>
        </div>

        <button
          type="button"
          onClick={onResume}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#e8c666]/80 bg-gradient-to-b from-[#e0bc54] to-[#b88f24] font-display text-base font-bold text-[#0c0f12] transition hover:brightness-110"
        >
          <Play className="h-5 w-5 fill-[#0c0f12]" />
          Resume
        </button>

        <button
          type="button"
          onClick={onRestart}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-zinc-700/80 bg-[#14191f] font-display text-sm font-bold text-zinc-100 transition hover:border-[#d4af37]/70"
        >
          <RotateCcw className="h-4 w-4 text-[#d4af37]" />
          Restart Level
        </button>

        <button
          type="button"
          onClick={onGarage}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-zinc-700/80 bg-[#14191f] font-display text-sm font-bold text-zinc-100 transition hover:border-[#d4af37]/70"
        >
          <Wrench className="h-4 w-4 text-[#d4af37]" />
          Garage
        </button>

        <div className="rounded-xl border border-zinc-700/70 bg-[#14191f] p-2.5">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#d4af37]" />
            <span>Graphics Quality</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {QUALITY_OPTIONS.map((opt) => {
              const active = graphicsQuality === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeGraphicsQuality(opt.id)}
                  className={`h-8 rounded-lg font-display text-xs font-bold transition ${
                    active
                      ? 'border border-[#e8c666]/80 bg-[#d4af37]/20 text-[#f3d98b]'
                      : 'border border-zinc-700/70 bg-[#0e1115] text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onMenu}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-zinc-700/80 bg-[#14191f] font-display text-sm font-bold text-zinc-200 transition hover:border-zinc-500"
        >
          <Home className="h-4 w-4 text-zinc-400" />
          Main Menu
        </button>
      </div>
    </div>
  );
}
