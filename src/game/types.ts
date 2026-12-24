export type GameScreen =
  | 'menu'
  | 'levels'
  | 'garage'
  | 'playing'
  | 'paused'
  | 'complete'
  | 'gameover';

export type MapId =
  | 'green_hills'
  | 'desert_adventure'
  | 'dark_forest'
  | 'snow_mountains'
  | 'rocky_canyon'
  | 'volcano_road'
  | 'night_city'
  | 'jungle_escape'
  | 'moon_adventure'
  | 'dlicom_world';

export type VehicleId = 'dlicom_buggy' | 'dlicom_moto' | 'dlicom_crawler';

export type UpgradeKey = 'engine' | 'tires' | 'suspension' | 'fuel' | 'speed';

export type GameOverReason = 'crash' | 'fuel' | 'lava' | 'pit' | null;

export interface UpgradeLevels {
  engine: number;
  tires: number;
  suspension: number;
  fuel: number;
  speed: number;
}

import type { GraphicsQuality } from './graphics';
export type { GraphicsQuality };

export interface PlayerSave {
  coins: number;
  bestDistance: Record<MapId, number>;
  bestTimes: Record<MapId, number>;
  unlockedMaps: MapId[];
  completedMaps: MapId[];
  selectedMap: MapId;
  unlockedVehicles: VehicleId[];
  selectedVehicle: VehicleId;
  upgrades: UpgradeLevels;
  soundEnabled: boolean;
  graphicsQuality: GraphicsQuality;
  totalFlips: number;
}

export interface MapConfig {
  id: MapId;
  levelNumber: number;
  name: string;
  tagline: string;
  difficulty:
    | 'Very Easy'
    | 'Easy'
    | 'Easy-Medium'
    | 'Medium'
    | 'Medium-Hard'
    | 'Hard'
    | 'Very Hard'
    | 'Expert'
    | 'Extreme';
  finishDistance: number;
  targetDistance: number;
  completionBonus: number;
  roadHalfWidth: number;
  unlockRequirementMap?: MapId;
  coinValue: number;
  coinClusterSpacing: number;
  fuelSpacing: number;
  fuelDrainMult: number;
  gravity: number;
  grip: number;
  airDamping: number;
  hillAmp: number;
  hillFreq: number;
  roughness: number;
  rampChance: number;
  skyTop: string;
  skyHorizon: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  roadTopColor: string;
  roadStripeColor: string;
  roadEdgeColor: string;
  cliffBaseColor: string;
  cliffBandColor: string;
  farHillColor: string;
  midHillColor: string;
  accentColor: string;
  dustColor: number;
  propType:
    | 'pine'
    | 'cactus'
    | 'dark_pine'
    | 'snow_pine'
    | 'canyon'
    | 'volcano'
    | 'city'
    | 'jungle'
    | 'moon'
    | 'dlicom';
  hasClouds: boolean;
  bannerPositions: [number, number];
  bannerSubtitles: [string, string];
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  subtitle: string;
  unlockPrice: number;
  bodyColor: string;
  accentColor: string;
  wheelCount: 2 | 4;
  wheelbase: number;
  wheelRadius: number;
  chassisHeight: number;
  mass: number;
  baseEngine: number;
  baseGrip: number;
  baseSuspension: number;
  baseFuel: number;
  baseSpeed: number;
  airTorque: number;
  restHeight: number;
  headOffsetX: number;
  headOffsetY: number;
  mascotScale: number;
}

export interface BannerNotice {
  id: number;
  text: string;
  subtext?: string;
  tone: 'gold' | 'cyan' | 'red' | 'emerald';
}

export interface HudSnapshot {
  distance: number;
  finishDistance: number;
  bestDistance: number;
  fuel: number;
  maxFuel: number;
  runCoins: number;
  totalCoins: number;
  speedKmh: number;
  rpmRatio: number;
  flips: number;
  airTime: number;
  runTime: number;
  surfaceTag: 'normal' | 'ice' | 'mud' | 'bridge' | 'rooftop' | 'lava' | 'crater' | 'dlicom';
  gameOverReason: GameOverReason;
  isNewRecord: boolean;
  banner: BannerNotice | null;
  outOfFuelTimer: number;
}

export interface InputState {
  gas: boolean;
  brake: boolean;
}
