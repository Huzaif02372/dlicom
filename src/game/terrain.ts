import * as THREE from 'three';
import { MAPS } from './config';
import { LEVEL_LAYOUTS, SpecialZone, findActiveGap } from './levels';
import { MapId } from './types';

// Pre-cached rooftop arrays per map (eliminates .filter() allocations running 24+ times/frame on Night City!)
const ROOFTOPS_BY_MAP: Record<MapId, SpecialZone[]> = {
  green_hills: LEVEL_LAYOUTS.green_hills.zones.filter((z) => z.type === 'rooftop'),
  desert_adventure: LEVEL_LAYOUTS.desert_adventure.zones.filter((z) => z.type === 'rooftop'),
  dark_forest: LEVEL_LAYOUTS.dark_forest.zones.filter((z) => z.type === 'rooftop'),
  snow_mountains: LEVEL_LAYOUTS.snow_mountains.zones.filter((z) => z.type === 'rooftop'),
  rocky_canyon: LEVEL_LAYOUTS.rocky_canyon.zones.filter((z) => z.type === 'rooftop'),
  volcano_road: LEVEL_LAYOUTS.volcano_road.zones.filter((z) => z.type === 'rooftop'),
  night_city: LEVEL_LAYOUTS.night_city.zones.filter((z) => z.type === 'rooftop'),
  jungle_escape: LEVEL_LAYOUTS.jungle_escape.zones.filter((z) => z.type === 'rooftop'),
  moon_adventure: LEVEL_LAYOUTS.moon_adventure.zones.filter((z) => z.type === 'rooftop'),
  dlicom_world: LEVEL_LAYOUTS.dlicom_world.zones.filter((z) => z.type === 'rooftop'),
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes the underlying macro elevation of a level BEFORE gaps & obstacles.
 * Guarantees flat start pad, flat finish pad, smooth drivable slopes, and
 * distinct per-level terrain identities (dunes, woodland hills, alpine peaks,
 * mesas, jagged volcano ridges, flat rooftop decks, jungle bridges, lunar craters,
 * and Dlicom World skyways).
 */
export function getBaseTerrainHeight(mapId: MapId, x: number): number {
  const cfg = MAPS[mapId];
  const layout = LEVEL_LAYOUTS[mapId];

  if (x <= layout.flatStartEnd) {
    if (x < -14) {
      const back = -14 - x;
      return Math.min(9, back * back * 0.08);
    }
    return 0;
  }

  const rampIn = smoothstep(layout.flatStartEnd, layout.flatStartEnd + 22, x);
  const fadeOut = 1 - smoothstep(layout.flatFinishStart - 22, layout.flatFinishStart, x);
  const envelope = rampIn * fadeOut;

  const f = cfg.hillFreq;
  const a = cfg.hillAmp;
  const progress = Math.max(0, Math.min(1, x / layout.finishX));

  let h = 0;

  if (mapId === 'green_hills') {
    // Smooth wide beginner rolling hills — easy momentum, zero harsh crests
    h += Math.sin(x * 0.044 * f) * 2.0 * a;
    h += Math.sin(x * 0.09 * f + 0.8) * 0.72 * a;
    h += Math.sin(x * 0.022) * 1.1;
  } else if (mapId === 'desert_adventure') {
    // Smooth rounded sand dunes (sqrt removes sharp cusps that cause sudden backflips!)
    const s = Math.sin(x * 0.04 * f + 0.3);
    const dune = Math.sqrt(s * s + 0.16);
    h += (dune - 0.65) * 3.8 * a;
    h += Math.sin(x * 0.092 * f + 1.1) * 1.1 * a;
    h += Math.cos(x * 0.02) * 1.8;
  } else if (mapId === 'dark_forest') {
    // Undulating woodland hills with light root unevenness
    h += Math.sin(x * 0.05 * f + 0.5) * 2.35 * a;
    h += Math.sin(x * 0.125 * f + 1.6) * 0.98 * a;
    h += Math.sin(x * 0.24 * f) * 0.18 * cfg.roughness;
    h += Math.sin(x * 0.022 + 0.9) * 2.1;
  } else if (mapId === 'snow_mountains') {
    // Sweeping alpine slopes & snowy ridges
    h += Math.sin(x * 0.046 * f) * 2.75 * a;
    h += Math.pow(Math.max(0, Math.sin(x * 0.075 + 0.5)), 2.0) * 2.3 * a;
    h += Math.sin(x * 0.11 * f + 1.2) * 0.85 * a;
  } else if (mapId === 'rocky_canyon') {
    // Deep canyon valleys & tall smooth-shouldered sandstone mesas
    h += Math.sin(x * 0.044 * f + 0.9) * 3.1 * a;
    h += Math.sin(x * 0.095 * f + 0.4) * 1.35 * a;
    h += Math.cos(x * 0.021 + 0.7) * 2.2;
  } else if (mapId === 'volcano_road') {
    // Bold volcanic basalt slopes — smooth enough to carry speed over every lava pit
    h += Math.sin(x * 0.046 * f + 0.2) * 2.65 * a;
    h += Math.sin(x * 0.11 * f + 2.1) * 1.05 * a;
    h += Math.sin(x * 0.024) * 2.1;
  } else if (mapId === 'night_city') {
    // Real elevated flat-topped skyscraper rooftop decks connected across broken-bridge gaps!
    // Uses pre-cached rooftop array for zero per-frame GC allocation.
    const roofs = ROOFTOPS_BY_MAP[mapId];
    let roofH = 0;
    if (roofs.length > 0) {
      if (x < roofs[0].startX) {
        roofH = smoothstep(layout.flatStartEnd, roofs[0].startX, x) * (roofs[0].deckHeight ?? 2.2);
      } else {
        roofH = roofs[roofs.length - 1].deckHeight ?? 4.0;
        for (let r = 0; r < roofs.length; r++) {
          const cur = roofs[r];
          const curH = cur.deckHeight ?? 3.0;
          if (x >= cur.startX && x <= cur.endX) {
            const localT = (x - cur.startX) / Math.max(1, cur.endX - cur.startX);
            roofH = curH + Math.sin(localT * Math.PI) * 0.45;
            break;
          }
          if (r < roofs.length - 1) {
            const next = roofs[r + 1];
            if (x > cur.endX && x < next.startX) {
              const t = smoothstep(cur.endX, next.startX, x);
              roofH = curH + ((next.deckHeight ?? 3.0) - curH) * t;
              break;
            }
          } else if (x > cur.endX) {
            const t = smoothstep(cur.endX, layout.flatFinishStart, x);
            roofH = curH * (1 - t) + 2.4 * t;
          }
        }
      }
    }
    return roofH + getGapKickerOffset(layout, x);
  } else if (mapId === 'jungle_escape') {
    // Steep tropical slopes interleaved with suspended wooden bridges
    h += Math.sin(x * 0.05 * f) * 2.55 * a;
    h += Math.sin(x * 0.115 * f + 0.7) * 1.05 * a;
    h += Math.sin(x * 0.24 * f + 1.4) * 0.18 * cfg.roughness;
  } else if (mapId === 'moon_adventure') {
    // Broad rolling lunar highlands outside sculpted craters
    h += Math.sin(x * 0.036 * f) * 2.2 * a;
    h += Math.sin(x * 0.08 * f + 1.1) * 0.85 * a;
  } else {
    // dlicom_world: Dramatic grand-finale climbs, sweeping ramps & high-flow skybridges
    h += Math.sin(x * 0.044 * f + 0.4) * 2.85 * a;
    const megaWave = Math.sin(x * 0.085 + 0.3);
    h += (megaWave > 0.25 ? Math.pow(megaWave - 0.25, 1.4) * 2.8 : 0) * a;
    h += Math.sin(x * 0.125 * f + 1.2) * 0.9 * a;
  }

  // Smoothly blend flat/gently-sagged wooden bridges & obsidian Dlicom skybridges
  for (let i = 0; i < layout.zones.length; i++) {
    const z = layout.zones[i];
    if (z.type === 'bridge') {
      const mid = (z.startX + z.endX) * 0.5;
      const inB =
        smoothstep(z.startX - 10, z.startX + 2, x) *
        (1 - smoothstep(z.endX - 2, z.endX + 10, x));
      if (inB > 0) {
        const sag = -Math.sin(((x - z.startX) / Math.max(1, z.endX - z.startX)) * Math.PI) * 0.7;
        const deckBase = 2.0 + Math.sin(mid * 0.04) * 1.1 + sag;
        h = h * (1 - inB) + deckBase * inB;
      }
    } else if (z.type === 'crater') {
      const center = (z.startX + z.endX) * 0.5;
      const half = (z.endX - z.startX) * 0.5;
      const norm = (x - center) / Math.max(1, half);
      if (Math.abs(norm) < 1.25) {
        const depth = z.depth ?? 4.2;
        const bowl = Math.pow(Math.max(0, 1 - norm * norm), 1.45) * -depth;
        const rimBell = Math.exp(-Math.pow((Math.abs(norm) - 0.92) / 0.22, 2)) * 1.45;
        h += bowl + rimBell;
      }
    }
  }

  // Gentle climb progression toward the finish line
  const gentleClimb =
    progress * (mapId === 'green_hills' ? 3.2 : mapId === 'dlicom_world' ? 8.5 : 5.8);
  const finishElev =
    smoothstep(layout.flatFinishStart - 18, layout.flatFinishStart, x) * gentleClimb * 0.45;

  // Flatten launch approach smoothly right before every gap so jumps always feel crisp & predictable!
  let total = (h + gentleClimb * fadeOut) * envelope + finishElev;
  for (let i = 0; i < layout.gaps.length; i++) {
    const g = layout.gaps[i];
    const leadIn = smoothstep(g.startX - 18, g.startX - 9, x) * (1 - smoothstep(g.startX, g.startX + 4, x));
    if (leadIn > 0) {
      const anchor = Math.max(0.5, total * 0.5 + 1.5);
      total = total * (1 - leadIn * 0.45) + anchor * (leadIn * 0.45);
    }
  }

  return total + getGapKickerOffset(layout, x);
}

/**
 * Adds a clean, smooth launch ramp kicker right before every gap and a forgiving
 * catch apron right after landing so jumps are thrilling and 100% physically clearable.
 */
function getGapKickerOffset(
  layout: (typeof LEVEL_LAYOUTS)[MapId],
  x: number,
): number {
  let kicker = 0;
  for (let i = 0; i < layout.gaps.length; i++) {
    const g = layout.gaps[i];
    const rampLen = 11.5;
    if (x >= g.startX - rampLen && x <= g.startX) {
      const t = (x - (g.startX - rampLen)) / rampLen;
      const kickH =
        g.kind === 'dlicom_abyss'
          ? 2.25
          : g.kind === 'broken_bridge'
            ? 2.05
            : g.kind === 'lava'
              ? 2.35
              : 1.75;
      // Smooth sine-squared ramp builds launch angle cleanly without sudden bucking
      kicker = Math.max(kicker, Math.pow(t, 1.35) * kickH);
    }
    const catchLen = 9.0;
    if (x >= g.endX && x <= g.endX + catchLen) {
      const t = (x - g.endX) / catchLen;
      kicker = Math.min(kicker, -(1 - t) * (1 - t) * 1.1);
    }
  }
  return kicker;
}

/**
 * Full collision height used by physics and meshes.
 * Includes baked smooth obstacle profiles and recessed gap pits.
 */
export function getTerrainHeight(mapId: MapId, x: number): number {
  const layout = LEVEL_LAYOUTS[mapId];
  let h = getBaseTerrainHeight(mapId, x);

  for (let i = 0; i < layout.obstacles.length; i++) {
    const ob = layout.obstacles[i];
    const dx = Math.abs(x - ob.x);
    const half = ob.width * 0.5;
    if (dx < half) {
      const t = dx / half;
      const bump = Math.cos(t * Math.PI * 0.5);
      h += bump * bump * ob.height;
    }
  }

  const gap = findActiveGap(mapId, x);
  if (gap) {
    const leftEdge = getBaseTerrainHeight(mapId, gap.startX);
    const rightEdge = getBaseTerrainHeight(mapId, gap.endX);
    const edgeLerp =
      leftEdge + (rightEdge - leftEdge) * ((x - gap.startX) / Math.max(0.1, gap.endX - gap.startX));
    const margin = 0.55;
    if (x < gap.startX + margin) {
      const t = (x - gap.startX) / margin;
      return edgeLerp - gap.depth * t * t;
    }
    if (x > gap.endX - margin) {
      const t = (gap.endX - x) / margin;
      return edgeLerp - gap.depth * t * t;
    }
    return edgeLerp - gap.depth;
  }

  return h;
}

export function getTerrainSlope(mapId: MapId, x: number): number {
  const eps = 0.25;
  return (getTerrainHeight(mapId, x + eps) - getTerrainHeight(mapId, x - eps)) / (eps * 2);
}

export function getTerrainNormal(
  mapId: MapId,
  x: number,
  out: { nx: number; ny: number },
): { nx: number; ny: number } {
  const slope = getTerrainSlope(mapId, x);
  const invLen = 1 / Math.sqrt(slope * slope + 1);
  out.nx = -slope * invLen;
  out.ny = invLen;
  return out;
}

export const CHUNK_WIDTH = 36;
export const CHUNK_SEGMENTS = 64;
export const ROAD_HALF_WIDTH = 3.2;
const CLIFF_DEPTH = 38;

export interface TerrainChunk {
  index: number;
  group: THREE.Group;
}

export interface SharedZoneMaterials {
  ice: THREE.MeshStandardMaterial;
  mud: THREE.MeshStandardMaterial;
  boost: THREE.MeshStandardMaterial;
  lava: THREE.MeshBasicMaterial;
  lavaGlow: THREE.MeshBasicMaterial;
  warnCyan: THREE.MeshBasicMaterial;
  warnAmber: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedZoneMaterials(): SharedZoneMaterials {
  const ice = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.18,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.72,
  });
  const mud = new THREE.MeshStandardMaterial({
    color: 0x24170c,
    roughness: 0.35,
    metalness: 0.12,
    transparent: true,
    opacity: 0.88,
  });
  const boost = new THREE.MeshStandardMaterial({
    color: 0x06e0dc,
    emissive: 0x06e0dc,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.5,
    transparent: true,
    opacity: 0.55,
  });
  const lava = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const lavaGlow = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const warnCyan = new THREE.MeshBasicMaterial({ color: 0x06e0dc });
  const warnAmber = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  return {
    ice,
    mud,
    boost,
    lava,
    lavaGlow,
    warnCyan,
    warnAmber,
    dispose: () => {
      ice.dispose();
      mud.dispose();
      boost.dispose();
      lava.dispose();
      lavaGlow.dispose();
      warnCyan.dispose();
      warnAmber.dispose();
    },
  };
}

export function buildTerrainChunk(
  mapId: MapId,
  chunkIndex: number,
  roadMat: THREE.MeshStandardMaterial,
  cliffMat: THREE.MeshStandardMaterial,
  edgeTrimMat: THREE.MeshStandardMaterial,
  shoulderMat: THREE.MeshStandardMaterial,
  sharedZoneMats: SharedZoneMaterials,
  segments: number = CHUNK_SEGMENTS,
  receiveShadow = true,
): TerrainChunk {
  const cfg = MAPS[mapId];
  const layout = LEVEL_LAYOUTS[mapId];
  const halfW = cfg.roadHalfWidth;
  const startX = chunkIndex * CHUNK_WIDTH;
  const step = CHUNK_WIDTH / segments;
  const verts = segments + 1;

  const topPositions = new Float32Array(verts * 2 * 3);
  const topUvs = new Float32Array(verts * 2 * 2);
  const topIndices: number[] = [];

  const backPositions = new Float32Array(verts * 3 * 3);
  const backUvs = new Float32Array(verts * 3 * 2);
  const backIndices: number[] = [];

  const trimPositions = new Float32Array(verts * 2 * 3);
  const trimIndices: number[] = [];

  const cliffPositions = new Float32Array(verts * 2 * 3);
  const cliffUvs = new Float32Array(verts * 2 * 2);
  const cliffIndices: number[] = [];

  const isUrban = mapId === 'night_city' || mapId === 'dlicom_world';

  for (let i = 0; i < verts; i++) {
    const x = startX + i * step;
    const y = getTerrainHeight(mapId, x);
    const u = x * 0.14;
    const cliffU = x * 0.08;
    const wave = Math.sin(x * 0.35) * 0.12 + Math.cos(x * 0.85) * 0.05;
    const bankWave = Math.sin(x * 0.09 + 1.2) * 1.6 + Math.cos(x * 0.17) * 0.9;

    const pBack = i * 2;
    const pFront = i * 2 + 1;
    topPositions[pBack * 3] = x;
    topPositions[pBack * 3 + 1] = y;
    topPositions[pBack * 3 + 2] = -halfW;
    topPositions[pFront * 3] = x;
    topPositions[pFront * 3 + 1] = y;
    topPositions[pFront * 3 + 2] = halfW;
    topUvs[pBack * 2] = u;
    topUvs[pBack * 2 + 1] = 0;
    topUvs[pFront * 2] = u;
    topUvs[pFront * 2 + 1] = 1;

    const b0 = i * 3;
    const b1 = i * 3 + 1;
    const b2 = i * 3 + 2;
    backPositions[b0 * 3] = x;
    backPositions[b0 * 3 + 1] = y - 0.02;
    backPositions[b0 * 3 + 2] = -halfW;

    backPositions[b1 * 3] = x;
    backPositions[b1 * 3 + 1] = y + (isUrban ? -0.35 : 1.05 + bankWave * 0.45);
    backPositions[b1 * 3 + 2] = -halfW - 4.4;

    backPositions[b2 * 3] = x;
    backPositions[b2 * 3 + 1] = y + (isUrban ? -5.0 : 3.2 + bankWave * 0.9);
    backPositions[b2 * 3 + 2] = -halfW - 13.5;

    backUvs[b0 * 2] = u;
    backUvs[b0 * 2 + 1] = 0;
    backUvs[b1 * 2] = u;
    backUvs[b1 * 2 + 1] = 0.5;
    backUvs[b2 * 2] = u;
    backUvs[b2 * 2 + 1] = 1;

    trimPositions[pBack * 3] = x;
    trimPositions[pBack * 3 + 1] = y + 0.02;
    trimPositions[pBack * 3 + 2] = halfW;
    trimPositions[pFront * 3] = x;
    trimPositions[pFront * 3 + 1] = y - (isUrban ? 0.58 : 0.72 + wave);
    trimPositions[pFront * 3 + 2] = halfW + (isUrban ? 0.12 : 0.24);

    cliffPositions[pBack * 3] = x;
    cliffPositions[pBack * 3 + 1] = y - (isUrban ? 0.52 : 0.62 + wave * 0.8);
    cliffPositions[pBack * 3 + 2] = halfW + (isUrban ? 0.1 : 0.2);
    cliffPositions[pFront * 3] = x;
    cliffPositions[pFront * 3 + 1] = y - CLIFF_DEPTH;
    cliffPositions[pFront * 3 + 2] = halfW + 0.15;

    cliffUvs[pBack * 2] = cliffU;
    cliffUvs[pBack * 2 + 1] = 1;
    cliffUvs[pFront * 2] = cliffU;
    cliffUvs[pFront * 2 + 1] = 0;

    if (i < segments) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = i * 2 + 2;
      const d = i * 2 + 3;
      topIndices.push(a, b, c, b, d, c);
      trimIndices.push(a, b, c, b, d, c);
      cliffIndices.push(a, b, c, b, d, c);

      const nb0 = (i + 1) * 3;
      const nb1 = (i + 1) * 3 + 1;
      const nb2 = (i + 1) * 3 + 2;
      backIndices.push(b0, nb0, b1, b1, nb0, nb1);
      backIndices.push(b1, nb1, b2, b2, nb1, nb2);
    }
  }

  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.BufferAttribute(topPositions, 3));
  topGeo.setAttribute('uv', new THREE.BufferAttribute(topUvs, 2));
  topGeo.setIndex(topIndices);
  topGeo.computeVertexNormals();
  const topMesh = new THREE.Mesh(topGeo, roadMat);
  topMesh.receiveShadow = receiveShadow;

  const backGeo = new THREE.BufferGeometry();
  backGeo.setAttribute('position', new THREE.BufferAttribute(backPositions, 3));
  backGeo.setAttribute('uv', new THREE.BufferAttribute(backUvs, 2));
  backGeo.setIndex(backIndices);
  backGeo.computeVertexNormals();
  const backMesh = new THREE.Mesh(backGeo, shoulderMat);
  backMesh.receiveShadow = receiveShadow;

  const trimGeo = new THREE.BufferGeometry();
  trimGeo.setAttribute('position', new THREE.BufferAttribute(trimPositions, 3));
  trimGeo.setIndex(trimIndices);
  trimGeo.computeVertexNormals();
  const trimMesh = new THREE.Mesh(trimGeo, edgeTrimMat);
  trimMesh.receiveShadow = receiveShadow;

  const cliffGeo = new THREE.BufferGeometry();
  cliffGeo.setAttribute('position', new THREE.BufferAttribute(cliffPositions, 3));
  cliffGeo.setAttribute('uv', new THREE.BufferAttribute(cliffUvs, 2));
  cliffGeo.setIndex(cliffIndices);
  cliffGeo.computeVertexNormals();
  const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
  cliffMesh.receiveShadow = false;

  const group = new THREE.Group();
  group.add(topMesh, backMesh, trimMesh, cliffMesh);

  const endX = startX + CHUNK_WIDTH;
  for (const z of layout.zones) {
    if (z.endX < startX || z.startX > endX) continue;
    const x0 = Math.max(startX, z.startX);
    const x1 = Math.min(endX, z.endX);
    const segs = Math.max(2, Math.ceil((x1 - x0) * 1.4));
    if (z.type === 'ice' || z.type === 'mud' || z.type === 'dlicom_boost') {
      const pos = new Float32Array((segs + 1) * 2 * 3);
      const idx: number[] = [];
      for (let s = 0; s <= segs; s++) {
        const sx = x0 + ((x1 - x0) * s) / segs;
        const sy = getTerrainHeight(mapId, sx) + 0.045;
        pos[s * 6] = sx;
        pos[s * 6 + 1] = sy;
        pos[s * 6 + 2] = -halfW + 0.14;
        pos[s * 6 + 3] = sx;
        pos[s * 6 + 4] = sy;
        pos[s * 6 + 5] = halfW - 0.14;
        if (s < segs) {
          const a = s * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const og = new THREE.BufferGeometry();
      og.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      og.setIndex(idx);
      og.computeVertexNormals();
      const mat =
        z.type === 'ice'
          ? sharedZoneMats.ice
          : z.type === 'mud'
            ? sharedZoneMats.mud
            : sharedZoneMats.boost;
      const ov = new THREE.Mesh(og, mat);
      ov.receiveShadow = receiveShadow;
      group.add(ov);
    }
  }

  for (const g of layout.gaps) {
    if (g.endX < startX || g.startX > endX) continue;
    const x0 = Math.max(startX, g.startX);
    const x1 = Math.min(endX, g.endX);
    if (g.kind === 'lava') {
      const leftH = getBaseTerrainHeight(mapId, g.startX);
      const lavaY = leftH - g.depth + 0.85;
      const w = x1 - x0;
      const lavaMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.5, halfW * 2.1),
        sharedZoneMats.lava,
      );
      lavaMesh.position.set(x0 + w * 0.5, lavaY, 0);
      const glowStrip = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.86, 0.12, halfW * 1.6),
        sharedZoneMats.lavaGlow,
      );
      glowStrip.position.set(x0 + w * 0.5, lavaY + 0.28, 0);
      group.add(lavaMesh, glowStrip);
    } else if (g.kind === 'broken_bridge' || g.kind === 'dlicom_abyss') {
      if (g.startX >= startX && g.startX <= endX) {
        const ly = getBaseTerrainHeight(mapId, g.startX);
        const edgeMat = g.kind === 'dlicom_abyss' ? sharedZoneMats.warnCyan : sharedZoneMats.warnAmber;
        const warn = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, halfW * 1.9), edgeMat);
        warn.position.set(g.startX - 0.35, ly + 0.08, 0);
        group.add(warn);
      }
    }
  }

  return { index: chunkIndex, group };
}
