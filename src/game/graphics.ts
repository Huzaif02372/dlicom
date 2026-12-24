export type GraphicsQuality = 'auto' | 'low' | 'balanced' | 'high';
export type GraphicsTier = 'low' | 'balanced' | 'high';

export interface GraphicsPreset {
  tier: GraphicsTier;
  label: string;
  pixelRatioCap: number;
  antialias: boolean;
  shadows: boolean;
  shadowMapSize: number;
  textureSize: 256 | 512;
  maxAniso: number;
  terrainSegments: number;
  physicsSubsteps: number;
  maxParticles: number;
  lodDistance: number;
  chunksBehind: number;
  chunksAhead: number;
  cloudCount: number;
  roadDetailScale: number;
  propDensityScale: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsTier, GraphicsPreset> = {
  low: {
    tier: 'low',
    label: 'Low',
    pixelRatioCap: 1.0,
    antialias: false,
    shadows: false,
    shadowMapSize: 512,
    textureSize: 256,
    maxAniso: 2,
    terrainSegments: 38,
    physicsSubsteps: 3,
    maxParticles: 30,
    lodDistance: 24,
    chunksBehind: 1,
    chunksAhead: 3,
    cloudCount: 10,
    roadDetailScale: 0.35,
    propDensityScale: 0.72,
  },
  balanced: {
    tier: 'balanced',
    label: 'Med',
    pixelRatioCap: 1.5,
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    textureSize: 512,
    maxAniso: 4,
    terrainSegments: 48,
    physicsSubsteps: 4,
    maxParticles: 52,
    lodDistance: 36,
    chunksBehind: 2,
    chunksAhead: 3,
    cloudCount: 16,
    roadDetailScale: 0.65,
    propDensityScale: 0.88,
  },
  high: {
    tier: 'high',
    label: 'High',
    pixelRatioCap: 2.0,
    antialias: true,
    shadows: true,
    shadowMapSize: 1536,
    textureSize: 512,
    maxAniso: 8,
    terrainSegments: 64,
    physicsSubsteps: 4,
    maxParticles: 84,
    lodDistance: 52,
    chunksBehind: 2,
    chunksAhead: 4,
    cloudCount: 22,
    roadDetailScale: 1.0,
    propDensityScale: 1.0,
  },
};

export const GRAPHICS_ORDER: GraphicsQuality[] = ['auto', 'low', 'balanced', 'high'];

/**
 * Hardware-aware tier detection tuned for Android phones and desktop GPUs.
 * Uses renderer string / deviceMemory / hardwareConcurrency — never breaks visuals.
 */
export function detectRecommendedTier(isSoftwareGl: boolean): GraphicsTier {
  if (isSoftwareGl) return 'low';
  if (typeof navigator === 'undefined') return 'balanced';

  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency || 4;
  const memGb = nav.deviceMemory || 4;
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent);

  if (memGb <= 3 || cores <= 4) {
    return isMobile ? 'low' : 'balanced';
  }
  if (isMobile) {
    return memGb >= 6 && cores >= 8 ? 'balanced' : 'low';
  }
  return 'high';
}

export function resolveGraphicsPreset(
  setting: GraphicsQuality,
  isSoftwareGl: boolean,
  autoOverrideTier?: GraphicsTier | null,
): GraphicsPreset {
  if (setting === 'auto') {
    const tier = autoOverrideTier ?? detectRecommendedTier(isSoftwareGl);
    return GRAPHICS_PRESETS[tier];
  }
  return GRAPHICS_PRESETS[setting];
}

export function stepDownTier(tier: GraphicsTier): GraphicsTier {
  if (tier === 'high') return 'balanced';
  return 'low';
}
