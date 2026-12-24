import {
  Activity,
  ArrowLeft,
  CircleDot,
  Fuel,
  Gauge,
  Lock,
  Play,
  Zap,
} from 'lucide-react';
import {
  MAX_UPGRADE_LEVEL,
  UPGRADE_META,
  VEHICLE_ORDER,
  VEHICLES,
} from '../game/config';
import { UpgradeKey, UpgradeLevels, VehicleId } from '../game/types';
import { CoinBadge, DlicomCoinIcon } from './CoinBadge';

interface GarageModalProps {
  coins: number;
  selectedVehicle: VehicleId;
  unlockedVehicles: VehicleId[];
  upgrades: UpgradeLevels;
  onSelectVehicle: (id: VehicleId) => void;
  onUnlockVehicle: (id: VehicleId) => void;
  onUpgrade: (key: UpgradeKey) => void;
  onPlay: () => void;
  onBack: () => void;
}

const UPGRADE_ICONS: Record<UpgradeKey, typeof Zap> = {
  engine: Zap,
  tires: CircleDot,
  suspension: Activity,
  fuel: Fuel,
  speed: Gauge,
};

const UPGRADE_ORDER: UpgradeKey[] = ['engine', 'tires', 'suspension', 'fuel', 'speed'];

export function GarageModal({
  coins,
  selectedVehicle,
  unlockedVehicles,
  upgrades,
  onSelectVehicle,
  onUnlockVehicle,
  onUpgrade,
  onPlay,
  onBack,
}: GarageModalProps) {
  const activeVehicle = VEHICLES[selectedVehicle];

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Header */}
      <div className="pointer-events-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex h-11 items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-[#0e1115]/94 px-3.5 text-sm font-semibold text-zinc-100 shadow-lg transition hover:border-[#d4af37]/70 hover:bg-[#161b22] whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="hidden rounded-xl border border-zinc-700/80 bg-[#0e1115]/90 px-3.5 py-2 sm:block">
            <h2 className="font-display text-base font-bold leading-none text-zinc-100">
              Dlicom Garage
            </h2>
            <p className="mt-0.5 text-[11px] text-[#d4af37]">{activeVehicle.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <CoinBadge amount={coins} size="sm" />
          <button
            type="button"
            onClick={onPlay}
            className="flex h-11 items-center gap-1.5 rounded-xl border border-[#e8c666]/80 bg-gradient-to-b from-[#e0bc54] to-[#b88f24] px-4 font-display text-sm font-bold text-[#0c0f12] shadow-lg transition hover:brightness-110 active:scale-95 whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-[#0c0f12]" />
            Drive
          </button>
        </div>
      </div>

      {/* Bottom Compact Garage Dock leaving the live 3D vehicle turntable clearly visible above! */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-5xl flex-col gap-2.5 rounded-2xl border border-zinc-700/80 bg-[#0e1115]/95 p-3 shadow-2xl sm:p-4">
        {/* Vehicle Selector Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {VEHICLE_ORDER.map((id) => {
            const v = VEHICLES[id];
            const unlocked = unlockedVehicles.includes(id);
            const selected = selectedVehicle === id;
            const canAfford = coins >= v.unlockPrice;

            return (
              <div
                key={id}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 transition ${
                  selected
                    ? 'border-[#d4af37]/85 bg-[#1b2025]'
                    : 'border-zinc-800 bg-[#14191f] hover:border-zinc-600'
                }`}
              >
                <button
                  type="button"
                  onClick={() => (unlocked ? onSelectVehicle(id) : canAfford && onUnlockVehicle(id))}
                  className="flex items-center gap-2.5 text-left"
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#d4af37]/60"
                    style={{ backgroundColor: v.bodyColor }}
                  />
                  <div className="leading-tight">
                    <div className="font-display text-xs font-bold text-zinc-100 sm:text-sm whitespace-nowrap">
                      {v.name}
                    </div>
                    <div className="text-[11px] text-zinc-400 whitespace-nowrap">
                      {unlocked ? v.subtitle : `${v.unlockPrice} coins`}
                    </div>
                  </div>
                </button>
                {!unlocked && (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onUnlockVehicle(id)}
                    className={`ml-1 inline-flex items-center gap-1 rounded-lg px-2 py-1 font-display text-xs font-bold whitespace-nowrap ${
                      canAfford
                        ? 'bg-[#d4af37] text-[#0c0f12] hover:bg-[#e8c666]'
                        : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    <Lock className="h-3 w-3" />
                    Unlock
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* 5 Upgrade Tracks */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {UPGRADE_ORDER.map((key) => {
            const meta = UPGRADE_META[key];
            const Icon = UPGRADE_ICONS[key];
            const level = upgrades[key];
            const isMax = level >= MAX_UPGRADE_LEVEL;
            const cost = isMax ? 0 : meta.costs[level - 1];
            const canAfford = !isMax && coins >= cost;

            return (
              <div
                key={key}
                className="flex flex-col justify-between gap-2 rounded-xl border border-zinc-800 bg-[#14191f] p-2.5"
              >
                <div className="flex items-start justify-between gap-1">
                  <div className="flex items-center gap-1.5">
                    <Icon className="h-4 w-4 shrink-0 text-[#d4af37]" />
                    <span className="font-display text-xs font-bold text-zinc-100 sm:text-sm">
                      {meta.label}
                    </span>
                  </div>
                  <span className="font-display text-[11px] font-bold tabular-nums text-[#e8c666]">
                    Lv {level}/{MAX_UPGRADE_LEVEL}
                  </span>
                </div>

                {/* Level pips */}
                <div className="grid grid-cols-6 gap-1">
                  {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-1.5 rounded-sm ${
                        idx < level ? 'bg-[#d4af37]' : 'bg-zinc-800'
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onUpgrade(key)}
                  className={`flex h-9 w-full items-center justify-center gap-1.5 rounded-lg font-display text-xs font-bold transition whitespace-nowrap ${
                    isMax
                      ? 'cursor-default border border-emerald-500/30 bg-[#11261a] text-emerald-400'
                      : canAfford
                        ? 'bg-gradient-to-b from-[#e0bc54] to-[#b88f24] text-[#0c0f12] hover:brightness-110 active:scale-[0.97]'
                        : 'cursor-not-allowed bg-zinc-800/80 text-zinc-500'
                  }`}
                >
                  {isMax ? (
                    'MAXED'
                  ) : (
                    <>
                      <DlicomCoinIcon size={14} />
                      <span className="tabular-nums">{cost}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
