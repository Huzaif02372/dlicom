import { MAP_ORDER, MAX_UPGRADE_LEVEL, VEHICLE_ORDER } from './config';
import { GRAPHICS_ORDER, GraphicsQuality } from './graphics';
import { MapId, PlayerSave, UpgradeKey, VehicleId } from './types';

const STORAGE_KEY = 'dlicom_hill_climb_save_v1';

const LEGACY_MAP_ALIAS: Record<string, MapId> = {
  green_hills: 'green_hills',
  desert_mountains: 'desert_adventure',
  snow_valley: 'snow_mountains',
  jungle_adventure: 'jungle_escape',
  dlicom_city: 'night_city',
};

function createEmptyMapNumbers(): Record<MapId, number> {
  return {
    green_hills: 0,
    desert_adventure: 0,
    dark_forest: 0,
    snow_mountains: 0,
    rocky_canyon: 0,
    volcano_road: 0,
    night_city: 0,
    jungle_escape: 0,
    moon_adventure: 0,
    dlicom_world: 0,
  };
}

export function createDefaultSave(): PlayerSave {
  return {
    coins: 200,
    bestDistance: createEmptyMapNumbers(),
    bestTimes: createEmptyMapNumbers(),
    unlockedMaps: ['green_hills'],
    completedMaps: [],
    selectedMap: 'green_hills',
    unlockedVehicles: ['dlicom_buggy'],
    selectedVehicle: 'dlicom_buggy',
    upgrades: {
      engine: 1,
      tires: 1,
      suspension: 1,
      fuel: 1,
      speed: 1,
    },
    soundEnabled: true,
    graphicsQuality: 'auto',
    totalFlips: 0,
  };
}

function clampLevel(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 1;
  return Math.max(1, Math.min(MAX_UPGRADE_LEVEL, Math.floor(val)));
}

function normalizeMapId(raw: unknown): MapId | null {
  if (typeof raw !== 'string') return null;
  if (MAP_ORDER.includes(raw as MapId)) return raw as MapId;
  return LEGACY_MAP_ALIAS[raw] || null;
}

/**
 * Strictly derives unlocked levels in sequential progression order:
 * Level 1 is always unlocked. Every subsequent level unlocks ONLY after
 * the immediately preceding level has been completed.
 */
export function computeSequentialUnlocks(completedMaps: MapId[]): MapId[] {
  const completedSet = new Set<MapId>(completedMaps);
  const unlocked: MapId[] = [MAP_ORDER[0]];
  for (let i = 1; i < MAP_ORDER.length; i++) {
    if (completedSet.has(MAP_ORDER[i - 1])) {
      unlocked.push(MAP_ORDER[i]);
    } else {
      break;
    }
  }
  return unlocked;
}

export function loadSave(): PlayerSave {
  const defaults = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PlayerSave> & {
      bestDistance?: Record<string, unknown>;
      bestTimes?: Record<string, unknown>;
      completedMaps?: unknown[];
    };

    const bestDistance = createEmptyMapNumbers();
    if (parsed.bestDistance && typeof parsed.bestDistance === 'object') {
      for (const [key, val] of Object.entries(parsed.bestDistance)) {
        const mapped = normalizeMapId(key);
        if (mapped && typeof val === 'number' && Number.isFinite(val) && val >= 0) {
          bestDistance[mapped] = Math.max(bestDistance[mapped], Math.floor(val));
        }
      }
    }

    const bestTimes = createEmptyMapNumbers();
    if (parsed.bestTimes && typeof parsed.bestTimes === 'object') {
      for (const [key, val] of Object.entries(parsed.bestTimes)) {
        const mapped = normalizeMapId(key);
        if (mapped && typeof val === 'number' && Number.isFinite(val) && val > 0) {
          bestTimes[mapped] = val;
        }
      }
    }

    const completedSet = new Set<MapId>();
    if (Array.isArray(parsed.completedMaps)) {
      for (const item of parsed.completedMaps) {
        const mapped = normalizeMapId(item);
        if (mapped) completedSet.add(mapped);
      }
    }
    const completedMaps: MapId[] = MAP_ORDER.filter((id) => completedSet.has(id));
    const unlockedMaps: MapId[] = computeSequentialUnlocks(completedMaps);

    const mappedSelected = normalizeMapId(parsed.selectedMap);
    const selectedMap: MapId =
      mappedSelected && unlockedMaps.includes(mappedSelected) ? mappedSelected : 'green_hills';

    const unlockedVehicles: VehicleId[] = Array.isArray(parsed.unlockedVehicles)
      ? parsed.unlockedVehicles.filter((v): v is VehicleId => VEHICLE_ORDER.includes(v))
      : ['dlicom_buggy'];
    if (!unlockedVehicles.includes('dlicom_buggy')) unlockedVehicles.unshift('dlicom_buggy');

    const selectedVehicle: VehicleId =
      parsed.selectedVehicle && unlockedVehicles.includes(parsed.selectedVehicle)
        ? parsed.selectedVehicle
        : 'dlicom_buggy';

    const upgradeKeys: UpgradeKey[] = ['engine', 'tires', 'suspension', 'fuel', 'speed'];
    const upgrades = { ...defaults.upgrades };
    if (parsed.upgrades && typeof parsed.upgrades === 'object') {
      for (const key of upgradeKeys) {
        upgrades[key] = clampLevel(parsed.upgrades[key]);
      }
    }

    return {
      coins:
        typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
          ? Math.max(0, Math.floor(parsed.coins))
          : defaults.coins,
      bestDistance,
      bestTimes,
      unlockedMaps,
      completedMaps,
      selectedMap,
      unlockedVehicles,
      selectedVehicle,
      upgrades,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      graphicsQuality:
        parsed.graphicsQuality && GRAPHICS_ORDER.includes(parsed.graphicsQuality as GraphicsQuality)
          ? (parsed.graphicsQuality as GraphicsQuality)
          : 'auto',
      totalFlips:
        typeof parsed.totalFlips === 'number' && Number.isFinite(parsed.totalFlips)
          ? Math.max(0, Math.floor(parsed.totalFlips))
          : 0,
    };
  } catch {
    return defaults;
  }
}

export function persistSave(save: PlayerSave): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
