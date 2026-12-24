import { ArrowLeft, Check, CheckCircle2, Clock, Lock, Play, RotateCcw, Trophy } from 'lucide-react';
import { COIN_IMAGE_URL, MAP_ORDER, MAPS } from '../game/config';
import { MapConfig, MapId } from '../game/types';
import { CoinBadge, DlicomCoinIcon } from './CoinBadge';

interface LevelSelectProps {
  coins: number;
  selectedMap: MapId;
  unlockedMaps: MapId[];
  completedMaps: MapId[];
  bestDistance: Record<MapId, number>;
  bestTimes: Record<MapId, number>;
  onSelectMap: (mapId: MapId) => void;
  onPlayMap: (mapId: MapId) => void;
  onBack: () => void;
}

const DIFFICULTY_STYLES: Record<MapConfig['difficulty'], string> = {
  'Very Easy': 'border-emerald-400/60 bg-emerald-950/85 text-emerald-300',
  Easy: 'border-green-500/55 bg-green-950/85 text-green-300',
  'Easy-Medium': 'border-lime-500/55 bg-lime-950/80 text-lime-300',
  Medium: 'border-[#d4af37]/60 bg-amber-950/85 text-[#f3d98b]',
  'Medium-Hard': 'border-amber-500/60 bg-amber-950/90 text-amber-300',
  Hard: 'border-orange-500/65 bg-orange-950/85 text-orange-300',
  'Very Hard': 'border-rose-500/65 bg-rose-950/85 text-rose-300',
  Expert: 'border-sky-400/65 bg-slate-900/90 text-sky-300',
  Extreme: 'border-[#06e0dc]/85 bg-[#04242b]/95 text-[#67e8f9]',
};

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return mins > 0 ? `${mins}:${rem.toFixed(1).padStart(4, '0')}` : `${rem.toFixed(1)}s`;
}

function LevelPreviewScene({ map, locked }: { map: MapConfig; locked: boolean }) {
  return (
    <div
      className="relative h-32 w-full overflow-hidden rounded-xl border border-zinc-700/70 shadow-inner"
      style={{
        background: `linear-gradient(180deg, ${map.skyTop} 0%, ${map.skyHorizon} 68%, ${map.skyBottom} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 320 128"
        className={`h-full w-full transition duration-300 ${locked ? 'opacity-55 saturate-75' : 'group-hover:scale-105'}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {map.id === 'green_hills' && (
          <>
            <circle cx="255" cy="28" r="14" fill="#fde68a" opacity="0.45" />
            <path d="M0,128 L0,74 Q50,36 110,70 T225,52 L320,68 L320,128 Z" fill={map.farHillColor} />
            <path d="M0,128 L0,88 Q68,62 140,84 T270,66 L320,76 L320,128 Z" fill={map.midHillColor} />
            <polygon points="40,94 48,66 56,94" fill="#14331d" />
            <polygon points="168,90 176,60 184,90" fill="#1a4023" />
            <polygon points="274,88 282,58 290,88" fill="#14331d" />
          </>
        )}

        {map.id === 'desert_adventure' && (
          <>
            <circle cx="242" cy="34" r="20" fill="#fbbf24" opacity="0.4" />
            <path d="M0,128 L0,78 Q60,36 125,74 Q190,40 255,70 L320,56 L320,128 Z" fill={map.farHillColor} />
            <path d="M0,128 L0,90 Q85,54 165,88 Q245,56 320,84 L320,128 Z" fill={map.midHillColor} />
            <rect x="64" y="66" width="5" height="26" fill="#357a40" rx="2" />
            <rect x="58" y="74" width="6" height="4" fill="#357a40" rx="2" />
            <rect x="234" y="68" width="5" height="24" fill="#357a40" rx="2" />
          </>
        )}

        {map.id === 'dark_forest' && (
          <>
            <circle cx="80" cy="26" r="14" fill="#cbd5e1" opacity="0.22" />
            <path d="M0,128 L0,64 Q70,22 145,58 T290,42 L320,54 L320,128 Z" fill={map.farHillColor} />
            <path d="M0,128 L0,78 Q80,46 160,74 T320,66 L320,128 Z" fill={map.midHillColor} />
            {[18, 42, 74, 108, 150, 198, 240, 278, 302].map((tx, idx) => (
              <polygon
                key={tx}
                points={`${tx - 10},102 ${tx},${42 + (idx % 3) * 10} ${tx + 10},102`}
                fill={idx % 2 === 0 ? '#07140e' : '#0b2016'}
              />
            ))}
          </>
        )}

        {map.id === 'snow_mountains' && (
          <>
            <path d="M0,128 L0,82 L56,28 L108,74 L168,20 L232,70 L282,30 L320,62 L320,128 Z" fill={map.farHillColor} />
            <polygon points="56,28 72,44 58,40 42,46" fill="#e2e8f0" opacity="0.88" />
            <polygon points="168,20 188,40 169,34 148,42" fill="#e2e8f0" opacity="0.92" />
            <polygon points="282,30 298,46 282,42 266,48" fill="#e2e8f0" opacity="0.88" />
            <rect x="118" y="88" width="84" height="10" rx="3" fill="#7dd3fc" opacity="0.72" />
          </>
        )}

        {map.id === 'rocky_canyon' && (
          <>
            <path d="M0,128 L0,38 L66,38 L86,86 L152,86 L184,26 L246,26 L266,76 L320,58 L320,128 Z" fill={map.farHillColor} />
            <path d="M0,128 L0,68 L48,68 L74,98 L168,96 L204,54 L268,54 L292,84 L320,78 L320,128 Z" fill={map.midHillColor} />
            <line x1="0" y1="54" x2="66" y2="54" stroke="#fb923c" strokeWidth="2" opacity="0.35" />
            <line x1="184" y1="42" x2="246" y2="42" stroke="#fb923c" strokeWidth="2" opacity="0.35" />
          </>
        )}

        {map.id === 'volcano_road' && (
          <>
            <polygon points="118,108 168,24 218,108" fill="#21100d" />
            <ellipse cx="168" cy="24" rx="18" ry="5" fill="#f97316" />
            <path d="M168,28 Q174,56 156,78 Q144,96 164,116" stroke="#f97316" strokeWidth="6" fill="none" />
            <path d="M168,28 Q182,58 188,92" stroke="#ea580c" strokeWidth="4" fill="none" />
            <rect x="86" y="102" width="58" height="24" fill="#f97316" />
            <rect x="206" y="104" width="44" height="22" fill="#f97316" />
          </>
        )}

        {map.id === 'night_city' && (
          <>
            <rect x="14" y="34" width="38" height="94" fill={map.farHillColor} />
            <rect x="20" y="42" width="24" height="3" fill="#06e0dc" />
            <rect x="64" y="16" width="52" height="112" fill={map.midHillColor} />
            <rect x="72" y="26" width="34" height="4" fill="#06e0dc" />
            <rect x="146" y="38" width="48" height="90" fill={map.farHillColor} />
            <rect x="210" y="14" width="58" height="114" fill={map.midHillColor} />
            <rect x="220" y="24" width="36" height="4" fill="#d4af37" />
            <rect x="278" y="30" width="36" height="98" fill={map.farHillColor} />
          </>
        )}

        {map.id === 'jungle_escape' && (
          <>
            <path d="M0,128 L0,70 Q58,28 124,66 T258,42 L320,58 L320,128 Z" fill={map.farHillColor} />
            <path d="M0,128 L0,84 Q78,52 155,82 T320,72 L320,128 Z" fill={map.midHillColor} />
            <rect x="82" y="88" width="156" height="8" fill="#694426" />
            {[94, 114, 134, 154, 174, 194, 214].map((px) => (
              <rect key={px} x={px} y="86" width="5" height="12" fill="#472c18" />
            ))}
            <line x1="82" y1="82" x2="238" y2="82" stroke="#9a6b3e" strokeWidth="2" />
            <circle cx="48" cy="64" r="18" fill="#14532d" />
            <circle cx="274" cy="62" r="20" fill="#166534" />
          </>
        )}

        {map.id === 'moon_adventure' && (
          <>
            {[24, 58, 92, 134, 172, 208, 250, 294].map((sx, i) => (
              <circle key={sx} cx={sx} cy={14 + (i % 4) * 11} r={i % 2 === 0 ? 1.5 : 1} fill="#f8fafc" opacity="0.85" />
            ))}
            <circle cx="256" cy="34" r="17" fill="#1d68c4" />
            <path d="M245,30 Q254,26 263,34 Q256,42 248,40 Z" fill="#34d399" opacity="0.7" />
            <path d="M0,128 L0,80 Q50,76 74,98 Q106,114 138,76 Q180,68 206,96 Q242,116 276,78 L320,76 L320,128 Z" fill={map.midHillColor} />
          </>
        )}

        {map.id === 'dlicom_world' && (
          <>
            <polygon points="48,128 62,22 76,128" fill="#06e0dc" opacity="0.16" />
            <polygon points="150,128 164,12 178,128" fill="#d4af37" opacity="0.18" />
            <polygon points="244,128 258,24 272,128" fill="#06e0dc" opacity="0.16" />
            <rect x="24" y="40" width="38" height="88" fill="#0c1c2a" />
            <rect x="114" y="24" width="44" height="104" fill="#112838" />
            <rect x="220" y="34" width="44" height="94" fill="#0c1c2a" />
            <rect x="118" y="30" width="36" height="4" fill="#d4af37" />
            <rect x="224" y="40" width="36" height="4" fill="#06e0dc" />
          </>
        )}

        {/* Foreground drivable road ribbon & cliff cutaway */}
        <path
          d="M0,128 L0,98 Q56,74 120,96 T232,88 Q276,74 320,92 L320,128 Z"
          fill={map.roadTopColor}
        />
        <path
          d="M0,128 L0,108 Q56,84 120,106 T232,98 Q276,84 320,102 L320,128 Z"
          fill={map.cliffBaseColor}
        />
      </svg>

      {map.id === 'dlicom_world' && (
        <div className="pointer-events-none absolute left-1/2 top-5 h-10 w-10 -translate-x-1/2 overflow-hidden rounded-lg border-2 border-[#d4af37] bg-[#060a12] shadow-[0_0_16px_rgba(6,224,220,0.45)]">
          <img
            src={COIN_IMAGE_URL}
            alt="DlicomApp"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
      )}

      <div className="absolute left-2 top-2 rounded-md border border-white/15 bg-black/75 px-2 py-0.5 font-display text-[11px] font-bold tracking-wider text-zinc-100">
        LVL {String(map.levelNumber).padStart(2, '0')}
      </div>

      <div
        className={`absolute right-2 top-2 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${DIFFICULTY_STYLES[map.difficulty]}`}
      >
        {map.difficulty}
      </div>

      <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded-md border border-[#d4af37]/40 bg-black/75 px-2 py-0.5 text-[11px] font-bold text-[#e8c666]">
        <DlicomCoinIcon size={13} />
        <span>+{map.coinValue}</span>
      </div>

      <div className="absolute bottom-2 right-2 rounded-md border border-white/15 bg-black/75 px-2 py-0.5 font-display text-[10px] font-bold text-zinc-200">
        Finish {map.finishDistance}m
      </div>

      {locked && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#d4af37]/60 bg-[#0e1115]/90 text-[#d4af37] shadow-xl">
            <Lock className="h-5 w-5" />
          </div>
        </div>
      )}
    </div>
  );
}

export function LevelSelect({
  coins,
  selectedMap,
  unlockedMaps,
  completedMaps,
  bestDistance,
  bestTimes,
  onSelectMap,
  onPlayMap,
  onBack,
}: LevelSelectProps) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-[#090c10]/94 p-3 sm:p-6">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 pb-3 sm:pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-11 items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-[#14191f] px-3.5 text-sm font-semibold text-zinc-100 transition hover:border-[#d4af37]/70 hover:bg-[#1c222a] whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-100 sm:text-2xl">
              10 Levels · <span className="text-[#d4af37]">Campaign Progression</span>
            </h2>
            <p className="text-[11px] text-zinc-400 sm:text-xs">
              Complete each level to unlock the next · {completedMaps.length}/{MAP_ORDER.length} Cleared
            </p>
          </div>
        </div>
        <CoinBadge amount={coins} />
      </div>

      <div
        className="game-scroll mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-3.5 overflow-y-auto pb-5 pr-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        style={{ perspective: '1200px' }}
      >
        {MAP_ORDER.map((id) => {
          const map = MAPS[id];
          const unlocked = unlockedMaps.includes(id);
          const completed = completedMaps.includes(id);
          const isSelected = selectedMap === id;
          const reqMap = map.unlockRequirementMap ? MAPS[map.unlockRequirementMap] : null;
          const best = bestDistance[id] || 0;
          const time = bestTimes[id] || 0;
          const progressPct = completed
            ? 100
            : Math.min(100, Math.round((best / map.finishDistance) * 100));

          return (
            <div
              key={id}
              className={`group flex flex-col gap-2.5 rounded-2xl border p-3 shadow-xl transition duration-200 hover:-translate-y-1 ${
                isSelected && unlocked
                  ? 'border-[#d4af37] bg-[#161c24] shadow-[0_12px_30px_rgba(212,175,55,0.16)]'
                  : unlocked
                    ? 'border-zinc-700/80 bg-[#0e1217]/95 hover:border-[#d4af37]/60'
                    : 'border-zinc-800/90 bg-[#0b0e12]/90'
              }`}
              style={{ transformStyle: 'preserve-3d' }}
            >
              <LevelPreviewScene map={map} locked={!unlocked} />

              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-zinc-100 sm:text-lg leading-tight">
                    {map.name}
                  </h3>
                  {completed ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-950/70 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Cleared
                    </span>
                  ) : unlocked ? (
                    <span className="inline-flex shrink-0 items-center gap-1 font-display text-xs font-bold tabular-nums text-[#e8c666]">
                      <Trophy className="h-3 w-3" />
                      {best}m
                    </span>
                  ) : null}
                </div>

                <p className="mt-1 text-xs leading-snug text-zinc-400">{map.tagline}</p>

                {unlocked ? (
                  <div className="mt-2">
                    <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-zinc-400">
                      <span>
                        {completed && time > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[#67e8f9]">
                            <Clock className="h-3 w-3" />
                            Best {formatTime(time)}
                          </span>
                        ) : (
                          `Best ${best}m`
                        )}
                      </span>
                      <span>Finish {map.finishDistance}m</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/70">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${progressPct}%`,
                          backgroundColor: completed ? '#10b981' : '#d4af37',
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  reqMap && (
                    <p className="mt-2 text-[11px] font-medium text-[#d4af37]/90">
                      Finish Level {reqMap.levelNumber} ({reqMap.name}) to unlock
                    </p>
                  )
                )}
              </div>

              {unlocked ? (
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <button
                    type="button"
                    onClick={() => onPlayMap(id)}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#e0bc54] to-[#b88f24] px-3 font-display text-sm font-bold text-[#0c0f12] transition hover:brightness-110 active:scale-[0.97] whitespace-nowrap"
                  >
                    {completed ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5 stroke-[2.5]" />
                        Replay
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-[#0c0f12]" />
                        Play
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectMap(id)}
                    aria-label={`Select ${map.name}`}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                      isSelected
                        ? 'border-[#d4af37] bg-[#d4af37]/20 text-[#e8c666]'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 font-display text-xs font-bold text-zinc-500">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Locked</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
