import * as THREE from 'three';
import { COIN_IMAGE_URL, MASCOT_IMAGE_URL } from './config';
import { MapConfig } from './types';

export interface LoadedGameAssets {
  mascotTexture: THREE.Texture;
  mascotCleanDataUrl: string;
  logoTexture: THREE.Texture;
  coinImage: HTMLImageElement | null;
  coinFaceTexture: THREE.CanvasTexture;
  shadowTexture: THREE.CanvasTexture;
  bannerTexture: THREE.CanvasTexture;
  fuelIconTexture: THREE.CanvasTexture;
}

function createPlaceholderMascotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = url;
  });
}

function seeded(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Flood-fills from image borders to remove the dark uniform backdrop (#16181a)
 * around the uploaded Dlicom mascot while keeping the mascot's exact face,
 * dark mouth, diamond eyes, earring, teal cloak, and gold pendant intact.
 */
function buildTransparentMascotCanvas(img: HTMLImageElement): {
  canvas: HTMLCanvasElement;
  dataUrl: string;
} {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, size, size);

  try {
    const imageData = ctx.getImageData(0, 0, size, size);
    const data = imageData.data;

    const corners = [
      0,
      (size - 1) * 4,
      (size - 1) * size * 4,
      ((size - 1) * size + (size - 1)) * 4,
    ];
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    for (const i of corners) {
      bgR += data[i];
      bgG += data[i + 1];
      bgB += data[i + 2];
    }
    bgR /= 4;
    bgG /= 4;
    bgB /= 4;

    const threshold = 44;
    const softEdge = 16;
    const visited = new Uint8Array(size * size);
    const queue = new Int32Array(size * size);
    let head = 0;
    let tail = 0;

    const colorDist = (pIdx: number): number => {
      const i = pIdx * 4;
      const dr = data[i] - bgR;
      const dg = data[i + 1] - bgG;
      const db = data[i + 2] - bgB;
      return Math.sqrt(dr * dr + dg * dg + db * db);
    };

    const enqueue = (x: number, y: number) => {
      if (x < 0 || x >= size || y < 0 || y >= size) return;
      const p = y * size + x;
      if (visited[p]) return;
      const d = colorDist(p);
      if (d <= threshold) {
        visited[p] = 1;
        queue[tail++] = p;
      } else if (d <= threshold + softEdge) {
        const i = p * 4;
        const alphaScale = (d - threshold) / softEdge;
        data[i + 3] = Math.round(data[i + 3] * alphaScale);
      }
    };

    for (let x = 0; x < size; x++) {
      enqueue(x, 0);
      enqueue(x, size - 1);
    }
    for (let y = 0; y < size; y++) {
      enqueue(0, y);
      enqueue(size - 1, y);
    }

    while (head < tail) {
      const p = queue[head++];
      const x = p % size;
      const y = (p - x) / size;
      data[p * 4 + 3] = 0;
      enqueue(x + 1, y);
      enqueue(x - 1, y);
      enqueue(x, y + 1);
      enqueue(x, y - 1);
    }

    ctx.putImageData(imageData, 0, 0);

    let minX = size;
    let minY = size;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (data[(y * size + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX > minX && maxY > minY) {
      const pad = 12;
      const sx = Math.max(0, minX - pad);
      const sy = Math.max(0, minY - pad);
      const sw = Math.min(size - sx, maxX - minX + pad * 2);
      const sh = Math.min(size - sy, maxY - minY + pad * 2);
      const out = document.createElement('canvas');
      out.width = size;
      out.height = size;
      const octx = out.getContext('2d')!;
      const scale = Math.min((size * 0.94) / sw, (size * 0.94) / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      octx.drawImage(canvas, sx, sy, sw, sh, (size - dw) / 2, size - dh - 8, dw, dh);
      return { canvas: out, dataUrl: out.toDataURL('image/png') };
    }
  } catch {
    // Fallback to raw image without pixel manipulation
  }

  return { canvas, dataUrl: MASCOT_IMAGE_URL };
}

/**
 * Renders the exact uploaded DlicomApp logo upright (1:1 aspect ratio, zero distortion,
 * zero rotation, original colors & crisp beveled framing) for vehicle body decals.
 */
function buildUprightLogoPlateTexture(img: HTMLImageElement, maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const r = 68;
  ctx.clearRect(0, 0, size, size);

  // Rounded-square subtle metallic border plate matching original 1:1 proportions
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r, 8);
  ctx.lineTo(size - r, 8);
  ctx.quadraticCurveTo(size - 8, 8, size - 8, r);
  ctx.lineTo(size - 8, size - r);
  ctx.quadraticCurveTo(size - 8, size - 8, size - r, size - 8);
  ctx.lineTo(r, size - 8);
  ctx.quadraticCurveTo(8, size - 8, 8, size - r);
  ctx.lineTo(8, r);
  ctx.quadraticCurveTo(8, 8, r, 8);
  ctx.closePath();
  ctx.clip();

  // Exact original uploaded image at exact 1:1 proportion, strictly upright
  ctx.drawImage(img, 8, 8, size - 16, size - 16);
  ctx.restore();

  // Thin crisp brushed-gold frame border for dark premium livery
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.92)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(r, 8);
  ctx.lineTo(size - r, 8);
  ctx.quadraticCurveTo(size - 8, 8, size - 8, r);
  ctx.lineTo(size - 8, size - r);
  ctx.quadraticCurveTo(size - 8, size - 8, size - r, size - 8);
  ctx.lineTo(r, size - 8);
  ctx.quadraticCurveTo(8, size - 8, 8, size - r);
  ctx.lineTo(8, r);
  ctx.quadraticCurveTo(8, 8, r, 8);
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders the exact uploaded Dlicom coin artwork centered upright inside a
 * circular beveled brushed-gold coin face texture.
 */
function buildCoinFaceTexture(img: HTMLImageElement, maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.492;
  const innerR = size * 0.422;

  ctx.clearRect(0, 0, size, size);

  const rimGrad = ctx.createLinearGradient(0, 0, size, size);
  rimGrad.addColorStop(0, '#f5de8a');
  rimGrad.addColorStop(0.4, '#c79b26');
  rimGrad.addColorStop(0.75, '#e5b94c');
  rimGrad.addColorStop(1, '#7a5912');
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = rimGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, innerR + 6, 0, Math.PI * 2);
  ctx.fillStyle = '#06152f';
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, cx - innerR, cy - innerR, innerR * 2, innerR * 2);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, innerR - 3, Math.PI * 1.15, Math.PI * 1.65);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255, 240, 180, 0.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (outerR - 14), Math.sin(a) * (outerR - 14));
    ctx.lineTo(Math.cos(a) * (outerR - 4), Math.sin(a) * (outerR - 4));
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function buildContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.38)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBannerTexture(_coinImg: HTMLImageElement | null, maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#070b10');
  grad.addColorStop(0.5, '#101b24');
  grad.addColorStop(1, '#0b1916');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Clean subtle brushed-metal diagonal sheen (NO baked text — crisp HTML text renders on top)
  ctx.strokeStyle = 'rgba(6, 224, 220, 0.08)';
  ctx.lineWidth = 4;
  for (let x = -120; x < w + 120; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + 140, 0);
    ctx.stroke();
  }

  ctx.fillStyle = '#d4af37';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);
  ctx.fillStyle = '#06e0dc';
  ctx.fillRect(0, 12, w, 4);
  ctx.fillRect(0, h - 16, w, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates a sleek dark architectural metallic backing panel for each 3D roadside
 * DlicomApp billboard. The actual "DlicomApp" name and separate 1:1 logo are rendered
 * as crisp native DOM text/image projected directly onto this 3D billboard face so
 * letters are ALWAYS razor-sharp, properly spaced, never distorted, and never overlap.
 */
export function buildPromoBillboardTexture(
  _coinImg: HTMLImageElement | null,
  _map: MapConfig,
  _subtitle: string,
  slotIndex: 0 | 1,
  maxAniso: number,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, w, h);
  if (slotIndex === 0) {
    bg.addColorStop(0, '#070b11');
    bg.addColorStop(0.5, '#0e1926');
    bg.addColorStop(1, '#0a1614');
  } else {
    bg.addColorStop(0, '#080c12');
    bg.addColorStop(0.52, '#101822');
    bg.addColorStop(1, '#071f29');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural brushed lines
  ctx.strokeStyle = 'rgba(6, 224, 220, 0.08)';
  ctx.lineWidth = 3;
  for (let x = -200; x < w + 200; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + 220, 0);
    ctx.stroke();
  }

  // Ambient subtle cyan/gold glow across panel
  const glow = ctx.createRadialGradient(w * 0.68, h * 0.48, 24, w * 0.68, h * 0.48, 390);
  glow.addColorStop(0, 'rgba(6, 224, 220, 0.16)');
  glow.addColorStop(0.65, 'rgba(212, 175, 55, 0.06)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Brushed gold & cyan brand border bands
  ctx.fillStyle = '#d4af37';
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 14, w, 14);
  ctx.fillStyle = '#06e0dc';
  ctx.fillRect(0, 14, w, 5);
  ctx.fillRect(0, h - 19, w, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function buildFuelIconTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#991b1b');
  grad.addColorStop(1, '#580e0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(212,175,55,0.5)';
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, size - 32, size - 32);

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(size / 2, 46);
  ctx.bezierCurveTo(size / 2 + 62, 118, size / 2 + 54, 198, size / 2, 198);
  ctx.bezierCurveTo(size / 2 - 54, 198, size / 2 - 62, 118, size / 2, 46);
  ctx.fill();

  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.moveTo(size / 2, 114);
  ctx.lineTo(size / 2 - 14, 148);
  ctx.lineTo(size / 2 + 2, 148);
  ctx.lineTo(size / 2 - 6, 176);
  ctx.lineTo(size / 2 + 18, 138);
  ctx.lineTo(size / 2 + 2, 138);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export async function loadGameAssets(maxAniso: number): Promise<LoadedGameAssets> {
  let mascotTexture: THREE.Texture = createPlaceholderMascotTexture();
  let mascotCleanDataUrl = MASCOT_IMAGE_URL;
  let logoTexture: THREE.Texture = createPlaceholderMascotTexture();
  let coinFaceTexture: THREE.CanvasTexture;
  let coinImg: HTMLImageElement | null = null;

  const [mascotRes, coinRes] = await Promise.allSettled([
    loadImage(MASCOT_IMAGE_URL),
    loadImage(COIN_IMAGE_URL),
  ]);

  if (mascotRes.status === 'fulfilled') {
    const cleaned = buildTransparentMascotCanvas(mascotRes.value);
    mascotCleanDataUrl = cleaned.dataUrl;
    const tex = new THREE.CanvasTexture(cleaned.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    mascotTexture = tex;
  }

  if (coinRes.status === 'fulfilled') {
    coinImg = coinRes.value;
    logoTexture = buildUprightLogoPlateTexture(coinImg, maxAniso);
    coinFaceTexture = buildCoinFaceTexture(coinImg, maxAniso);
  } else {
    const fallback = document.createElement('canvas');
    fallback.width = 256;
    fallback.height = 256;
    const ctx = fallback.getContext('2d')!;
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, 0, 256, 256);
    coinFaceTexture = new THREE.CanvasTexture(fallback);
    coinFaceTexture.colorSpace = THREE.SRGBColorSpace;
  }

  return {
    mascotTexture,
    mascotCleanDataUrl,
    logoTexture,
    coinImage: coinImg,
    coinFaceTexture,
    shadowTexture: buildContactShadowTexture(),
    bannerTexture: buildBannerTexture(coinImg, maxAniso),
    fuelIconTexture: buildFuelIconTexture(maxAniso),
  };
}

export interface RoadTextureBundle {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Generates realistic, richly grained dark-themed road/surface albedo + bump maps
 * with tire ruts, gravel aggregate, deep forest grass shoulders, and dark earth tones.
 */
export function buildRoadTextures(
  map: MapConfig,
  maxAniso: number,
  texSize: 256 | 512 = 512,
  detailScale = 1.0,
): RoadTextureBundle {
  const w = texSize;
  const h = texSize;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = map.roadTopColor;
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  if (map.id === 'green_hills') {
    const shoulder = ctx.createLinearGradient(0, 0, 0, h);
    shoulder.addColorStop(0, '#182b18');
    shoulder.addColorStop(0.14, '#223820');
    shoulder.addColorStop(0.24, '#36281d');
    shoulder.addColorStop(0.42, '#2d2117');
    shoulder.addColorStop(0.58, '#3b2c20');
    shoulder.addColorStop(0.76, '#2f2318');
    shoulder.addColorStop(0.86, '#21361f');
    shoulder.addColorStop(1, '#162616');
    ctx.fillStyle = shoulder;
    ctx.fillRect(0, 0, w, h);
  } else if (map.id === 'dark_forest') {
    const forest = ctx.createLinearGradient(0, 0, 0, h);
    forest.addColorStop(0, '#0e1d14');
    forest.addColorStop(0.2, '#172918');
    forest.addColorStop(0.36, '#241b13');
    forest.addColorStop(0.5, '#2c2117');
    forest.addColorStop(0.64, '#201811');
    forest.addColorStop(0.82, '#142415');
    forest.addColorStop(1, '#0b170f');
    ctx.fillStyle = forest;
    ctx.fillRect(0, 0, w, h);
  } else if (map.id === 'desert_adventure' || map.id === 'rocky_canyon') {
    const isCanyon = map.id === 'rocky_canyon';
    const desert = ctx.createLinearGradient(0, 0, 0, h);
    desert.addColorStop(0, isCanyon ? '#2c1810' : '#382216');
    desert.addColorStop(0.2, isCanyon ? '#402418' : '#573822');
    desert.addColorStop(0.5, isCanyon ? '#522f20' : '#6e472a');
    desert.addColorStop(0.8, isCanyon ? '#3d2217' : '#52341f');
    desert.addColorStop(1, isCanyon ? '#24130c' : '#301d12');
    ctx.fillStyle = desert;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = isCanyon ? 'rgba(251, 146, 60, 0.12)' : 'rgba(255, 195, 130, 0.12)';
    bctx.strokeStyle = '#a8a8a8';
    ctx.lineWidth = 4;
    bctx.lineWidth = 5;
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath();
      bctx.beginPath();
      for (let y = 0; y <= h; y += 64) {
        const dx = Math.sin(y * 0.025 + x * 0.1) * 10;
        if (y === 0) {
          ctx.moveTo(x + dx, y);
          bctx.moveTo(x + dx, y);
        } else {
          ctx.lineTo(x + dx, y);
          bctx.lineTo(x + dx, y);
        }
      }
      ctx.stroke();
      bctx.stroke();
    }
  } else if (map.id === 'snow_mountains') {
    const snow = ctx.createLinearGradient(0, 0, 0, h);
    snow.addColorStop(0, '#3a4c5e');
    snow.addColorStop(0.22, '#697e94');
    snow.addColorStop(0.5, '#8ea4ba');
    snow.addColorStop(0.78, '#62788f');
    snow.addColorStop(1, '#334454');
    ctx.fillStyle = snow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
    ctx.fillRect(0, h * 0.3, w, h * 0.12);
    ctx.fillRect(0, h * 0.58, w, h * 0.12);
  } else if (map.id === 'volcano_road') {
    // Charred basalt road with glowing magma cracks along edges
    const volc = ctx.createLinearGradient(0, 0, 0, h);
    volc.addColorStop(0, '#4a1409');
    volc.addColorStop(0.12, '#1f1716');
    volc.addColorStop(0.5, '#261e1c');
    volc.addColorStop(0.88, '#1f1716');
    volc.addColorStop(1, '#4a1409');
    ctx.fillStyle = volc;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 9; i++) {
      const yBase = i % 2 === 0 ? 18 : h - 18;
      ctx.beginPath();
      ctx.moveTo(i * 58, yBase);
      ctx.lineTo(i * 58 + 26, yBase + (i % 2 === 0 ? 28 : -28));
      ctx.lineTo(i * 58 + 48, yBase + (i % 2 === 0 ? 12 : -12));
      ctx.stroke();
    }
  } else if (map.id === 'jungle_escape') {
    // Rough wooden timber planks laid over dark jungle mud trail
    ctx.fillStyle = '#261b12';
    ctx.fillRect(0, 0, w, h);
    const plankW = 36;
    for (let x = 0; x < w; x += plankW) {
      const shade = Math.floor(seeded(x * 0.7) * 26);
      ctx.fillStyle = `rgb(${78 + shade}, ${50 + shade * 0.65}, ${29 + shade * 0.35})`;
      ctx.fillRect(x + 2, 22, plankW - 4, h - 44);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x, 18, 4, h - 36);
      bctx.fillStyle = '#a8a8a8';
      bctx.fillRect(x + 2, 22, plankW - 4, h - 44);
      bctx.fillStyle = '#303030';
      bctx.fillRect(x, 18, 4, h - 36);
    }
    // Side moss trim
    ctx.fillStyle = '#18331a';
    ctx.fillRect(0, 0, w, 22);
    ctx.fillRect(0, h - 22, w, 22);
  } else if (map.id === 'moon_adventure') {
    const moon = ctx.createLinearGradient(0, 0, 0, h);
    moon.addColorStop(0, '#363b42');
    moon.addColorStop(0.5, '#585f69');
    moon.addColorStop(1, '#31363d');
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const cx = seeded(i * 4.1) * w;
      const cy = seeded(i * 7.3) * h;
      const cr = 12 + seeded(i * 2.9) * 28;
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.fill();
      bctx.fillStyle = '#484848';
      bctx.beginPath();
      bctx.arc(cx, cy, cr, 0, Math.PI * 2);
      bctx.fill();
    }
  } else {
    // night_city & dlicom_world: premium dark obsidian asphalt with gold/cyan lane markers
    const isWorld = map.id === 'dlicom_world';
    const road = ctx.createLinearGradient(0, 0, 0, h);
    road.addColorStop(0, isWorld ? '#06e0dc' : '#272c35');
    road.addColorStop(0.06, '#141920');
    road.addColorStop(0.5, isWorld ? '#0d131c' : '#10141a');
    road.addColorStop(0.94, '#141920');
    road.addColorStop(1, isWorld ? '#06e0dc' : '#272c35');
    ctx.fillStyle = road;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#d4af37';
    for (let x = 0; x < w; x += 128) {
      ctx.fillRect(x + 14, h * 0.5 - 6, 72, 12);
    }
    ctx.fillStyle = isWorld ? 'rgba(6, 224, 220, 0.72)' : 'rgba(148, 163, 184, 0.45)';
    ctx.fillRect(0, h * 0.12, w, 7);
    ctx.fillRect(0, h * 0.88 - 7, w, 7);

    for (let x = 0; x < w; x += 64) {
      ctx.fillStyle = isWorld
        ? (x / 64) % 2 === 0 ? '#d4af37' : '#0f172a'
        : (x / 64) % 2 === 0 ? '#3f4752' : '#181c22';
      ctx.fillRect(x, 0, 64, 20);
      ctx.fillRect(x, h - 20, 64, 20);
    }
  }

  // Subtle worn dual tire tracks for authentic driven off-road character
  if (map.id === 'green_hills' || map.id === 'dark_forest' || map.id === 'desert_adventure' || map.id === 'rocky_canyon') {
    const rutMat = 'rgba(0, 0, 0, 0.16)';
    ctx.fillStyle = rutMat;
    ctx.fillRect(0, h * 0.29, w, h * 0.11);
    ctx.fillRect(0, h * 0.6, w, h * 0.11);
    bctx.fillStyle = 'rgba(42, 42, 42, 0.35)';
    bctx.fillRect(0, h * 0.29, w, h * 0.11);
    bctx.fillRect(0, h * 0.6, w, h * 0.11);
  }

  // Dense multi-scale aggregate grain / pebbles / micro-relief for authentic realism
  const grainCount = Math.round(4200 * detailScale);
  const scaleFactor = w / 512;
  for (let i = 0; i < grainCount; i++) {
    const x = seeded(i * 1.37) * w;
    const y = seeded(i * 2.91) * h;
    const rad = (0.8 + seeded(i * 4.13) * 3.8) * scaleFactor;
    const light = seeded(i * 5.71) > 0.48;
    ctx.fillStyle = light ? 'rgba(255,255,255,0.11)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y, rad * 1.5, rad * 1.5);

    bctx.fillStyle = light ? 'rgba(225,225,225,0.48)' : 'rgba(38,38,38,0.48)';
    bctx.fillRect(x, y, rad * 1.45, rad * 1.45);
  }

  // Scattered larger natural gravel pebbles & soil flecks along shoulders
  const pebbleCount = Math.round(240 * detailScale);
  for (let i = 0; i < pebbleCount; i++) {
    const x = seeded(i * 8.11) * w;
    const y = seeded(i * 3.77) * h;
    const rx = (2.5 + seeded(i * 5.3) * 6) * scaleFactor;
    const ry = (1.8 + seeded(i * 7.1) * 4) * scaleFactor;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(180, 175, 165, 0.18)' : 'rgba(15, 12, 10, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, seeded(i) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    bctx.fillStyle = i % 3 === 0 ? '#d8d8d8' : '#323232';
    bctx.beginPath();
    bctx.ellipse(x, y, rx, ry, seeded(i) * Math.PI, 0, Math.PI * 2);
    bctx.fill();
  }

  // Grass blade flecks on natural shoulders
  if (map.id === 'green_hills' || map.id === 'dark_forest' || map.id === 'jungle_escape') {
    const bladeCount = Math.round(1100 * detailScale);
    for (let i = 0; i < bladeCount; i++) {
      const side = i % 2 === 0 ? seeded(i) * h * 0.18 : h - seeded(i) * h * 0.18;
      const x = seeded(i * 3.17) * w;
      ctx.fillStyle =
        i % 4 === 0
          ? 'rgba(110, 196, 120, 0.28)'
          : i % 2 === 0
            ? 'rgba(34, 92, 48, 0.42)'
            : 'rgba(16, 48, 24, 0.45)';
      ctx.fillRect(x, side, Math.max(1.5, 3 * scaleFactor), Math.max(3, 8 * scaleFactor));
    }
  }

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.ClampToEdgeWrapping;
  albedo.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.ClampToEdgeWrapping;
  bump.anisotropy = maxAniso;

  return { map: albedo, bumpMap: bump };
}

/**
 * Generates realistic stratified rock / soil cliff cutaway textures with matching bump map.
 */
export function buildCliffTextures(
  map: MapConfig,
  maxAniso: number,
  texSize: 256 | 512 = 512,
  detailScale = 1.0,
): RoadTextureBundle {
  const w = texSize;
  const h = texSize;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = map.cliffBaseColor;
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, w, h);

  if (map.id === 'night_city' || map.id === 'dlicom_world') {
    // Concrete retaining viaduct panels with subtle expansion joints & glowing trim strips
    const isWorld = map.id === 'dlicom_world';
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, isWorld ? '#162838' : '#1e293b');
    grad.addColorStop(0.5, '#0f172a');
    grad.addColorStop(1, '#091122');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = isWorld ? 'rgba(212, 175, 55, 0.3)' : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 4;
    bctx.strokeStyle = '#303030';
    bctx.lineWidth = 6;
    for (let x = 0; x < w; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(x, 0);
      bctx.lineTo(x, h);
      bctx.stroke();
    }
    for (let y = 0; y < h; y += 96) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.fillStyle = isWorld ? 'rgba(6, 224, 220, 0.28)' : 'rgba(6, 214, 214, 0.16)';
    for (let x = 16; x < w; x += 128) {
      ctx.fillRect(x, 18, 96, 10);
    }
  } else if (map.id === 'volcano_road') {
    ctx.fillStyle = '#1d1412';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const y = (i / 18) * h;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(249, 115, 22, 0.72)' : 'rgba(220, 38, 38, 0.42)';
      ctx.lineWidth = 3 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + i) * 18);
      }
      ctx.stroke();
    }
  } else {
    // Rich natural sedimentary rock & soil strata
    const bandCount = 12;
    for (let bi = 0; bi < bandCount; bi++) {
      const y0 = (bi / bandCount) * h;
      const bh = h / bandCount + 10;
      ctx.fillStyle = bi % 2 === 0 ? map.cliffBandColor : 'rgba(255,255,255,0.06)';
      bctx.fillStyle = bi % 2 === 0 ? '#555555' : '#9c9c9c';
      ctx.beginPath();
      bctx.beginPath();
      ctx.moveTo(0, y0);
      bctx.moveTo(0, y0);
      for (let x = 0; x <= w; x += 32) {
        const dy = Math.sin((x / w) * Math.PI * 2 + bi * 1.35) * 14 + Math.cos(x * 0.08 + bi) * 6;
        ctx.lineTo(x, y0 + dy);
        bctx.lineTo(x, y0 + dy);
      }
      ctx.lineTo(w, y0 + bh);
      ctx.lineTo(0, y0 + bh);
      ctx.closePath();
      ctx.fill();
      bctx.lineTo(w, y0 + bh);
      bctx.lineTo(0, y0 + bh);
      bctx.closePath();
      bctx.fill();
    }

    // Embedded rocks & fracture shadows
    const rockCount = Math.round(220 * detailScale);
    const scaleFactor = w / 512;
    for (let i = 0; i < rockCount; i++) {
      const x = seeded(i * 6.3) * w;
      const y = seeded(i * 3.7) * h;
      const rx = (6 + seeded(i * 8.1) * 24) * scaleFactor;
      const ry = (4 + seeded(i * 2.4) * 12) * scaleFactor;
      const rot = (seeded(i * 9.3) - 0.5) * 0.5;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      bctx.fillStyle = i % 3 === 0 ? '#bcbcbc' : '#3a3a3a';
      bctx.beginPath();
      bctx.ellipse(x, y, rx * 0.9, ry * 0.9, rot, 0, Math.PI * 2);
      bctx.fill();
    }

    // Micro rock grit
    const gritCount = Math.round(2400 * detailScale);
    for (let i = 0; i < gritCount; i++) {
      const x = seeded(i * 1.13 + 9) * w;
      const y = seeded(i * 2.31 + 3) * h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAniso;

  return { map: albedo, bumpMap: bump };
}

export function buildSkyTexture(map: MapConfig, texWidth = 256): THREE.CanvasTexture {
  const w = texWidth;
  const h = texWidth >= 256 ? 512 : 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, map.skyTop);
  grad.addColorStop(0.28, map.skyTop);
  grad.addColorStop(0.45, map.skyHorizon);
  grad.addColorStop(0.57, map.skyBottom);
  grad.addColorStop(1, map.cliffBandColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle atmospheric sun-band glow along horizon for richer cinematic sky depth
  const haze = ctx.createRadialGradient(w * 0.65, h * 0.44, 8, w * 0.65, h * 0.44, w * 0.6);
  const glowColor =
    map.id === 'night_city' || map.id === 'dlicom_world'
      ? 'rgba(6, 224, 220, 0.16)'
      : map.id === 'volcano_road'
        ? 'rgba(249, 115, 22, 0.24)'
        : map.id === 'moon_adventure'
          ? 'rgba(148, 163, 184, 0.08)'
          : 'rgba(255, 228, 168, 0.18)';
  haze.addColorStop(0, glowColor);
  haze.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
