import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  LoadedGameAssets,
  buildCliffTextures,
  buildPromoBillboardTexture,
  buildRoadTextures,
  buildSkyTexture,
  loadGameAssets,
} from './assets';
import { gameAudio } from './audio';
import {
  COIN_IMAGE_URL,
  FLIP_REWARD_COINS,
  MAPS,
} from './config';
import {
  GraphicsPreset,
  GraphicsQuality,
  GraphicsTier,
  resolveGraphicsPreset,
  stepDownTier,
} from './graphics';
import { LEVEL_LAYOUTS } from './levels';
import {
  ComputedStats,
  PhysicsState,
  StepEvents,
  computeVehicleStats,
  createInitialPhysicsState,
  stepVehiclePhysics,
} from './physics';
import {
  CHUNK_WIDTH,
  SharedZoneMaterials,
  TerrainChunk,
  buildTerrainChunk,
  createSharedZoneMaterials,
  getBaseTerrainHeight,
  getTerrainHeight,
} from './terrain';
import {
  BannerNotice,
  GameOverReason,
  GameScreen,
  HudSnapshot,
  InputState,
  MapId,
  UpgradeLevels,
  VehicleId,
} from './types';
import { VehicleRig, buildVehicleRig } from './vehicle';

interface CoinItem {
  x: number;
  y: number;
  baseY: number;
  collected: boolean;
  phase: number;
  group: THREE.Group;
}

interface FuelItem {
  x: number;
  y: number;
  baseY: number;
  collected: boolean;
  phase: number;
  group: THREE.Group;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  mesh: THREE.Mesh;
}

interface ProjectedSign {
  kind: 'billboard' | 'start' | 'finish';
  anchor: THREE.Object3D;
  width: number;
  height: number;
  el: HTMLDivElement;
  titleEl: HTMLElement;
  subEl: HTMLElement | null;
  eyebrowEl: HTMLElement | null;
  logoBoxEl: HTMLElement | null;
  dividerEl: HTMLElement | null;
  accentBarEl: HTMLElement | null;
  lastVisible: boolean;
  lastX: number;
  lastY: number;
  lastW: number;
  lastH: number;
}

interface SharedPropAssets {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  grassGeo: THREE.ConeGeometry;
  grassMat: THREE.MeshStandardMaterial;
  postGeo: THREE.BoxGeometry;
  postMat: THREE.MeshStandardMaterial;
  rockGeo: THREE.DodecahedronGeometry;
  mossGeo: THREE.DodecahedronGeometry;
  rockMat: THREE.MeshStandardMaterial;
  mossMat: THREE.MeshStandardMaterial;
  lodTrunkGeo: THREE.CylinderGeometry;
  lodCanopyGeo: THREE.ConeGeometry;
  lodBoxGeo: THREE.BoxGeometry;
  lodTrunkMat: THREE.MeshStandardMaterial;
  lodCanopyMat: THREE.MeshStandardMaterial;
  pineTrunkGeo: THREE.CylinderGeometry;
  pineTrunkMat: THREE.MeshStandardMaterial;
  pineTiers: { geo: THREE.ConeGeometry; mat: THREE.MeshStandardMaterial; y: number }[];
  snowCaps: { geo: THREE.ConeGeometry; mat: THREE.MeshStandardMaterial; y: number }[];
  forestBranchGeo: THREE.CylinderGeometry;
  forestBranchMat: THREE.MeshStandardMaterial;
  forestPuffs: { geo: THREE.DodecahedronGeometry; mat: THREE.MeshStandardMaterial; pos: [number, number, number]; scale: [number, number, number] }[];
  cactusMat: THREE.MeshStandardMaterial;
  cactusStemGeo: THREE.CylinderGeometry;
  cactusCapGeo: THREE.SphereGeometry;
  cactusArmLGeo: THREE.CylinderGeometry;
  cactusArmRGeo: THREE.CylinderGeometry;
  volcanoGeo: THREE.DodecahedronGeometry;
  volcanoMat: THREE.MeshStandardMaterial;
  emberGeo: THREE.BoxGeometry;
  emberMat: THREE.MeshBasicMaterial;
  canyonBaseGeo: THREE.CylinderGeometry;
  canyonBandGeo: THREE.CylinderGeometry;
  canyonCapGeo: THREE.CylinderGeometry;
  canyonMatA: THREE.MeshStandardMaterial;
  canyonMatB: THREE.MeshStandardMaterial;
  moonRockGeo: THREE.DodecahedronGeometry;
  moonRockMat: THREE.MeshStandardMaterial;
  moonAntGeo: THREE.CylinderGeometry;
  moonAntMat: THREE.MeshStandardMaterial;
  moonBeaconGeo: THREE.SphereGeometry;
  moonBeaconMat: THREE.MeshBasicMaterial;
  jungleTrunkGeo: THREE.CylinderGeometry;
  jungleTrunkMat: THREE.MeshStandardMaterial;
  jungleFrondGeo: THREE.BoxGeometry;
  jungleFrondMatA: THREE.MeshStandardMaterial;
  jungleFrondMatB: THREE.MeshStandardMaterial;
  dlicomPillarGeo: THREE.BoxGeometry;
  dlicomTrimGeo: THREE.BoxGeometry;
  dlicomOrbGeo: THREE.OctahedronGeometry;
  dlicomHaloGeo: THREE.SphereGeometry;
  dlicomPillarMat: THREE.MeshStandardMaterial;
  dlicomGoldMat: THREE.MeshStandardMaterial;
  dlicomOrbMat: THREE.MeshBasicMaterial;
  dlicomHaloMat: THREE.MeshBasicMaterial;
  cityPoleGeo: THREE.CylinderGeometry;
  cityArmGeo: THREE.BoxGeometry;
  cityLampGeo: THREE.BoxGeometry;
  cityConeGeo: THREE.ConeGeometry;
  cityPoleMat: THREE.MeshStandardMaterial;
  cityLampMat: THREE.MeshBasicMaterial;
  cityConeMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

interface EngineCallbacks {
  onAssetsReady: (mascotDataUrl: string) => void;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCoinsEarned: (amount: number) => void;
  onRunEnded: (data: {
    reason: GameOverReason;
    distance: number;
    runCoins: number;
    flips: number;
    isNewRecord: boolean;
  }) => void;
  onLevelCompleted: (data: {
    distance: number;
    runCoins: number;
    bonusCoins: number;
    flips: number;
    runTime: number;
    isNewRecord: boolean;
  }) => void;
  onFlipCompleted: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// Reusable scratch math objects (zero GC allocations in render loop)
const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _exhaustWorld = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _upAxis = new THREE.Vector3(0, 1, 0);
const _gripWorld = new THREE.Vector3();
const _armDir = new THREE.Vector3();
const _projTL = new THREE.Vector3();
const _projBR = new THREE.Vector3();
const _projCenter = new THREE.Vector3();
const _steeringAngleCurrent = { val: 0 };

export class DlicomGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private skyMesh: THREE.Mesh;
  private sunDiscGroup = new THREE.Group();

  private assets: LoadedGameAssets | null = null;
  private worldGroup = new THREE.Group();
  private chunkGroup = new THREE.Group();
  private staticLevelGroup = new THREE.Group();
  private pickupGroup = new THREE.Group();
  private backdropGroup = new THREE.Group();
  private particleGroup = new THREE.Group();

  private chunks = new Map<number, TerrainChunk>();
  private coins: CoinItem[] = [];
  private fuelCans: FuelItem[] = [];
  private coinPool: CoinItem[] = [];
  private fuelPool: FuelItem[] = [];
  private spawnedCoinMaxX = 12;
  private nextFuelX = 74;
  private particles: Particle[] = [];
  private particleCursor = 0;

  private graphicsQuality: GraphicsQuality;
  private autoOverrideTier: GraphicsTier | null = null;
  private preset: GraphicsPreset;
  private fpsAccumTime = 0;
  private fpsFrames = 0;
  private fpsCheckCooldown = 2.0;

  private cachedStats: ComputedStats;
  private stepEventsTmp: StepEvents = {
    landedHard: 0,
    flipped: null,
    crashed: false,
    hazardCrash: null,
    ranOutOfFuel: false,
    finished: false,
  };

  private sharedZoneMats: SharedZoneMaterials;
  private propAssets: SharedPropAssets | null = null;
  private milestonePoleGeo: THREE.CylinderGeometry;
  private milestoneFlagGeo: THREE.BoxGeometry;
  private milestonePoleMat: THREE.MeshStandardMaterial;
  private milestoneTextures: THREE.CanvasTexture[] = [];
  private milestoneMats: THREE.MeshBasicMaterial[] = [];

  private coinRimGeo: THREE.CylinderGeometry;
  private coinCapGeo: THREE.CircleGeometry;
  private coinRimMat: THREE.MeshStandardMaterial;
  private coinFaceMat: THREE.MeshStandardMaterial | null = null;

  private fuelBodyGeo: THREE.BoxGeometry;
  private fuelHandleGeo: THREE.BoxGeometry;
  private fuelCapGeo: THREE.CylinderGeometry;
  private fuelDecalGeo: THREE.PlaneGeometry;
  private fuelRingGeo: THREE.TorusGeometry;
  private fuelRedMat: THREE.MeshStandardMaterial;
  private fuelCapMat: THREE.MeshStandardMaterial;
  private fuelRingMat: THREE.MeshBasicMaterial;
  private fuelDecalMat: THREE.MeshStandardMaterial | null = null;

  private roadMat: THREE.MeshStandardMaterial | null = null;
  private shoulderMat: THREE.MeshStandardMaterial | null = null;
  private cliffMat: THREE.MeshStandardMaterial | null = null;
  private trimMat: THREE.MeshStandardMaterial | null = null;
  private roadTex: THREE.CanvasTexture | null = null;
  private roadBump: THREE.CanvasTexture | null = null;
  private cliffTex: THREE.CanvasTexture | null = null;
  private cliffBump: THREE.CanvasTexture | null = null;
  private billboardTextures: THREE.CanvasTexture[] = [];
  private signOverlayEl: HTMLDivElement;
  private projectedSigns: ProjectedSign[] = [];
  private signsHiddenState = false;

  private vehicleRig: VehicleRig | null = null;
  private physics: PhysicsState;

  private screen: GameScreen = 'menu';
  private mapId: MapId;
  private vehicleId: VehicleId;
  private upgrades: UpgradeLevels;
  private bestDistance = 0;
  private totalCoins = 0;

  private input: InputState = { gas: false, brake: false };
  private runCoins = 0;
  private gameOverReason: GameOverReason = null;
  private isNewRecord = false;
  private recordAnnounced = false;
  private lowFuelAnnounced = false;
  private activeBanner: BannerNotice | null = null;
  private bannerExpiry = 0;
  private bannerIdSeq = 1;

  private garageBounce = 0;
  private garageOrbitAngle = 0.55;
  private landingDip = 0;
  private elapsed = 0;
  private lastFrameTime = 0;
  private lastHudPush = 0;
  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private isTabHidden = false;
  private dirtyStaticRender = true;
  private settleTimer = 0;

  private camPosCurrent = new THREE.Vector3(2.4, 2.5, 16);
  private camLookCurrent = new THREE.Vector3(3.2, 0.8, 0);

  constructor(
    container: HTMLElement,
    initialMap: MapId,
    initialVehicle: VehicleId,
    initialUpgrades: UpgradeLevels,
    initialBestDistance: number,
    initialCoins: number,
    callbacks: EngineCallbacks,
    initialGraphicsQuality: GraphicsQuality = 'auto',
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.mapId = initialMap;
    this.vehicleId = initialVehicle;
    this.upgrades = { ...initialUpgrades };
    this.bestDistance = initialBestDistance;
    this.totalCoins = initialCoins;
    this.cachedStats = computeVehicleStats(this.vehicleId, this.upgrades);

    this.isSoftwareGl = detectSoftwareGl();
    this.graphicsQuality = initialGraphicsQuality;
    this.preset = resolveGraphicsPreset(this.graphicsQuality, this.isSoftwareGl, this.autoOverrideTier);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.preset.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.preset.pixelRatioCap),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.preset.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Lightweight DOM overlay strictly for crisp native text on 3D billboards & start/finish gates.
    // pointer-events:none ensures touch controls are never blocked; zero React re-renders per frame!
    this.signOverlayEl = document.createElement('div');
    this.signOverlayEl.style.position = 'absolute';
    this.signOverlayEl.style.inset = '0';
    this.signOverlayEl.style.overflow = 'hidden';
    this.signOverlayEl.style.pointerEvents = 'none';
    this.signOverlayEl.style.zIndex = '0';
    container.appendChild(this.signOverlayEl);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x9bd8ff, 0.004);

    // High-quality procedural studio environment map for realistic PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 480);
    this.camera.position.copy(this.camPosCurrent);

    // Balanced outdoor 3-point lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xa8dcff, 0x3d6b2e, 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff2cf, 2.55);
    this.sunLight.position.set(24, 38, 22);
    this.sunLight.castShadow = !this.isSoftwareGl && this.preset.shadows;
    this.sunLight.shadow.mapSize.width = this.preset.shadowMapSize;
    this.sunLight.shadow.mapSize.height = this.preset.shadowMapSize;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 130;
    this.sunLight.shadow.camera.left = -32;
    this.sunLight.shadow.camera.right = 32;
    this.sunLight.shadow.camera.top = 26;
    this.sunLight.shadow.camera.bottom = -22;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x9be7ff, 0.72);
    this.rimLight.position.set(-22, 16, -24);
    this.scene.add(this.rimLight);

    // Sky dome following camera
    const skyGeo = new THREE.SphereGeometry(280, 28, 18);
    const skyMat = new THREE.MeshBasicMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    // Atmospheric sun disc + soft halo glow
    const coreDisc = new THREE.Mesh(
      new THREE.CircleGeometry(14, 32),
      new THREE.MeshBasicMaterial({ color: 0xfff8dc, fog: false, depthWrite: false }),
    );
    const haloDisc = new THREE.Mesh(
      new THREE.CircleGeometry(32, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffe49e,
        transparent: true,
        opacity: 0.24,
        fog: false,
        depthWrite: false,
      }),
    );
    haloDisc.position.z = -1;
    this.sunDiscGroup.add(haloDisc, coreDisc);
    this.scene.add(this.sunDiscGroup);

    this.worldGroup.add(
      this.backdropGroup,
      this.chunkGroup,
      this.staticLevelGroup,
      this.pickupGroup,
      this.particleGroup,
    );
    this.scene.add(this.worldGroup);

    this.sharedZoneMats = createSharedZoneMaterials();
    this.milestonePoleGeo = new THREE.CylinderGeometry(0.08, 0.08, 3.2, 7);
    this.milestoneFlagGeo = new THREE.BoxGeometry(1.75, 0.88, 0.12);
    this.milestonePoleMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.6,
      roughness: 0.35,
    });

    // Shared 3D coin geometry: metallic rim cylinder + upright CircleGeometry front/back faces
    // Guarantees the uploaded Dlicom logo is ALWAYS straight and upright!
    this.coinRimGeo = new THREE.CylinderGeometry(0.76, 0.76, 0.14, 20);
    this.coinRimGeo.rotateX(Math.PI / 2);
    this.coinCapGeo = new THREE.CircleGeometry(0.74, 20);
    this.coinRimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.92,
      roughness: 0.18,
    });

    // Shared 3D fuel can geometry & materials (pooled across entire session)
    this.fuelBodyGeo = new THREE.BoxGeometry(1.05, 1.25, 0.56);
    this.fuelHandleGeo = new THREE.BoxGeometry(0.65, 0.18, 0.16);
    this.fuelCapGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.24, 10);
    this.fuelDecalGeo = new THREE.PlaneGeometry(0.84, 0.96);
    this.fuelRingGeo = new THREE.TorusGeometry(0.88, 0.05, 6, 18);
    this.fuelRedMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.28,
      metalness: 0.3,
    });
    this.fuelCapMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.32,
      metalness: 0.72,
    });
    this.fuelRingMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    this.initParticlePool();
    this.physics = createInitialPhysicsState(this.mapId, this.vehicleId, this.upgrades);
    this.applyMapVisuals();

    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    const maxAniso = Math.min(this.preset.maxAniso, this.renderer.capabilities.getMaxAnisotropy());
    loadGameAssets(maxAniso).then((assets) => {
      if (this.disposed) return;
      this.assets = assets;
      this.coinFaceMat = new THREE.MeshStandardMaterial({
        map: assets.coinFaceTexture,
        emissive: 0x0ea5e9,
        emissiveMap: assets.coinFaceTexture,
        emissiveIntensity: 0.18,
        metalness: 0.22,
        roughness: 0.24,
      });
      if (assets.fuelIconTexture) {
        this.fuelDecalMat = new THREE.MeshStandardMaterial({
          map: assets.fuelIconTexture,
          emissive: 0xef4444,
          emissiveMap: assets.fuelIconTexture,
          emissiveIntensity: 0.18,
          roughness: 0.35,
        });
      }
      this.rebuildVehicle();
      this.resetWorldEntities();
      this.snapCameraImmediate();
      this.callbacks.onAssetsReady(assets.mascotCleanDataUrl);
      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }
      this.dirtyStaticRender = true;
      this.pushHud(true);
    });

    this.lastFrameTime = performance.now();
    this.tick();
  }

  private initParticlePool(): void {
    const geo = new THREE.DodecahedronGeometry(0.22, 0);
    for (let i = 0; i < 84; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.88,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.particleGroup.add(mesh);
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        scale: 1,
        mesh,
      });
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: number,
    scale: number,
    maxLife: number,
  ): void {
    const cap = Math.min(this.preset.maxParticles, this.particles.length);
    const p = this.particles[this.particleCursor % cap];
    this.particleCursor = (this.particleCursor + 1) % cap;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = 0;
    p.maxLife = maxLife;
    p.scale = scale;
    const m = p.mesh.material as THREE.MeshBasicMaterial;
    m.color.setHex(color);
    m.opacity = 0.88;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(scale);
    p.mesh.visible = true;
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.dirtyStaticRender = true;
  };

  private handleVisibilityChange = (): void => {
    this.isTabHidden = document.hidden;
    if (!this.isTabHidden) {
      this.lastFrameTime = performance.now();
      this.dirtyStaticRender = true;
    }
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(240, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.dirtyStaticRender = true;
  };

  private applyGraphicsPresetLive(next: GraphicsPreset, rebuildLevelGeometry: boolean): void {
    const prevTexSize = this.preset.textureSize;
    const prevSegs = this.preset.terrainSegments;
    const prevLod = this.preset.lodDistance;
    const prevShadowSize = this.preset.shadowMapSize;
    const prevDensity = this.preset.propDensityScale;
    this.preset = next;

    const targetRatio = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, next.pixelRatioCap);
    this.renderer.setPixelRatio(targetRatio);
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(240, this.container.clientHeight);
    this.renderer.setSize(width, height);

    const shadowsOn = !this.isSoftwareGl && next.shadows;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;
    if (prevShadowSize !== next.shadowMapSize) {
      this.sunLight.shadow.mapSize.set(next.shadowMapSize, next.shadowMapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }

    if (
      rebuildLevelGeometry &&
      (prevTexSize !== next.textureSize ||
        prevSegs !== next.terrainSegments ||
        prevLod !== next.lodDistance ||
        prevDensity !== next.propDensityScale)
    ) {
      this.applyMapVisuals();
      this.resetWorldEntities();
    } else if (prevSegs !== next.terrainSegments) {
      this.updateChunksAround(this.physics.x);
    }

    this.dirtyStaticRender = true;
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    this.autoOverrideTier = null;
    this.fpsAccumTime = 0;
    this.fpsFrames = 0;
    this.fpsCheckCooldown = 2.0;
    const next = resolveGraphicsPreset(quality, this.isSoftwareGl, null);
    this.applyGraphicsPresetLive(next, true);
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen !== 'playing') {
      this.input.gas = false;
      this.input.brake = false;
      gameAudio.setEngineState(0, false, false);
    }
    if (screen === 'complete' || screen === 'gameover') {
      this.settleTimer = 1.25;
    }
    this.dirtyStaticRender = true;
    this.pushHud(true);
  }

  public setInput(next: Partial<InputState>): void {
    if (typeof next.gas === 'boolean') this.input.gas = next.gas;
    if (typeof next.brake === 'boolean') this.input.brake = next.brake;
  }

  public syncSaveData(
    mapId: MapId,
    vehicleId: VehicleId,
    upgrades: UpgradeLevels,
    bestDistance: number,
    totalCoins: number,
  ): void {
    const mapChanged = mapId !== this.mapId;
    const vehicleChanged = vehicleId !== this.vehicleId;
    const upgradeChanged =
      upgrades.tires !== this.upgrades.tires ||
      upgrades.suspension !== this.upgrades.suspension ||
      upgrades.engine !== this.upgrades.engine ||
      upgrades.fuel !== this.upgrades.fuel ||
      upgrades.speed !== this.upgrades.speed;

    this.mapId = mapId;
    this.vehicleId = vehicleId;
    this.upgrades = { ...upgrades };
    this.bestDistance = bestDistance;
    this.totalCoins = totalCoins;

    if (vehicleChanged || upgradeChanged) {
      this.cachedStats = computeVehicleStats(this.vehicleId, this.upgrades);
    }

    if (mapChanged) {
      this.physics = createInitialPhysicsState(this.mapId, this.vehicleId, this.upgrades);
      this.applyMapVisuals();
      this.resetWorldEntities();
      this.snapCameraImmediate();
    }
    if (vehicleChanged || upgradeChanged) {
      this.rebuildVehicle();
      if (upgradeChanged && this.screen === 'garage') {
        this.garageBounce = 1.0;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          this.spawnParticle(
            this.physics.x + Math.cos(a) * 1.6,
            this.physics.y + 0.9,
            Math.sin(a) * 1.6,
            Math.cos(a) * 2.5,
            3.5 + Math.random() * 2,
            Math.sin(a) * 2.5,
            0x06e0dc,
            0.8,
            0.55,
          );
        }
      }
      if (!mapChanged && (this.screen === 'menu' || this.screen === 'garage' || this.screen === 'levels')) {
        this.physics = createInitialPhysicsState(this.mapId, this.vehicleId, this.upgrades);
      }
    }
    this.dirtyStaticRender = true;
    this.pushHud(true);
  }

  public startOrRestartLevel(): void {
    gameAudio.unlock();
    this.input.gas = false;
    this.input.brake = false;
    this.runCoins = 0;
    this.gameOverReason = null;
    this.isNewRecord = false;
    this.recordAnnounced = false;
    this.lowFuelAnnounced = false;
    this.activeBanner = null;
    this.landingDip = 0;
    this.settleTimer = 0;
    this.fpsAccumTime = 0;
    this.fpsFrames = 0;
    this.fpsCheckCooldown = 2.0;
    this.cachedStats = computeVehicleStats(this.vehicleId, this.upgrades);
    this.physics = createInitialPhysicsState(this.mapId, this.vehicleId, this.upgrades);
    this.resetWorldEntities();
    this.screen = 'playing';
    this.snapCameraImmediate();
    this.dirtyStaticRender = true;
    this.pushHud(true);
  }

  public triggerUpgradeCelebration(): void {
    this.garageBounce = 1.0;
    this.dirtyStaticRender = true;
  }

  private showBanner(text: string, tone: BannerNotice['tone'], subtext?: string, duration = 1.75): void {
    this.activeBanner = {
      id: this.bannerIdSeq++,
      text,
      subtext,
      tone,
    };
    this.bannerExpiry = this.elapsed + duration;
  }

  private applyMapVisuals(): void {
    const map = MAPS[this.mapId];
    const maxAniso = Math.min(this.preset.maxAniso, this.renderer.capabilities.getMaxAnisotropy());
    const texSize = this.preset.textureSize;
    const detailScale = this.preset.roadDetailScale;

    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;
    if (skyMat.map) skyMat.map.dispose();
    skyMat.map = buildSkyTexture(map, texSize === 256 ? 192 : 256);
    skyMat.needsUpdate = true;

    this.scene.background = new THREE.Color(map.fogColor);
    this.scene.fog = new THREE.FogExp2(map.fogColor, map.fogDensity * 0.85);

    this.sunLight.color.set(map.sunColor);
    this.sunLight.intensity = map.sunIntensity + 0.2;
    this.hemiLight.color.set(map.hemiSky);
    this.hemiLight.groundColor.set(map.hemiGround);
    this.hemiLight.intensity = map.hemiIntensity;
    this.rimLight.color.set(map.rimColor);

    const sunCoreMat = this.sunDiscGroup.children[1]
      ? ((this.sunDiscGroup.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial)
      : null;
    const sunHaloMat = this.sunDiscGroup.children[0]
      ? ((this.sunDiscGroup.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial)
      : null;
    if (sunCoreMat) {
      sunCoreMat.color.set(
        map.id === 'night_city' || map.id === 'dlicom_world'
          ? 0x67e8f9
          : map.id === 'volcano_road'
            ? 0xfb923c
            : map.id === 'moon_adventure'
              ? 0xf8fafc
              : 0xfff8dc,
      );
    }
    if (sunHaloMat) {
      sunHaloMat.color.set(
        map.id === 'night_city'
          ? 0x06b6d4
          : map.id === 'dlicom_world'
            ? 0xd4af37
            : map.sunColor,
      );
    }

    this.roadTex?.dispose();
    this.roadBump?.dispose();
    this.cliffTex?.dispose();
    this.cliffBump?.dispose();

    const roadBundle = buildRoadTextures(map, maxAniso, texSize, detailScale);
    const cliffBundle = buildCliffTextures(map, maxAniso, texSize, detailScale);
    this.roadTex = roadBundle.map;
    this.roadBump = roadBundle.bumpMap;
    this.cliffTex = cliffBundle.map;
    this.cliffBump = cliffBundle.bumpMap;

    this.roadMat?.dispose();
    this.shoulderMat?.dispose();
    this.cliffMat?.dispose();
    this.trimMat?.dispose();

    const isUrban = map.id === 'night_city' || map.id === 'dlicom_world';
    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTex,
      bumpMap: this.roadBump,
      bumpScale: isUrban ? 0.08 : 0.24,
      roughness: map.id === 'snow_mountains' ? 0.42 : isUrban ? 0.54 : 0.9,
      metalness: isUrban ? 0.16 : 0.02,
    });
    const shoulderColors: Record<MapId, number> = {
      green_hills: 0x1a3019,
      desert_adventure: 0x452b18,
      dark_forest: 0x0d1b12,
      snow_mountains: 0x405469,
      volcano_road: 0x2b120c,
      night_city: 0x12161d,
      jungle_escape: 0x132617,
      rocky_canyon: 0x381d13,
      moon_adventure: 0x353b44,
      dlicom_world: 0x0e1a24,
    };
    this.shoulderMat = new THREE.MeshStandardMaterial({
      color: shoulderColors[map.id],
      bumpMap: this.roadBump,
      bumpScale: 0.24,
      roughness: map.id === 'snow_mountains' ? 0.5 : 0.94,
      metalness: isUrban ? 0.28 : 0.0,
    });
    this.cliffMat = new THREE.MeshStandardMaterial({
      map: this.cliffTex,
      bumpMap: this.cliffBump,
      bumpScale: 0.36,
      roughness: 0.92,
      metalness: isUrban ? 0.32 : 0.0,
    });
    this.trimMat = new THREE.MeshStandardMaterial({
      color: map.id === 'green_hills' ? 0x22381f : map.roadEdgeColor,
      roughness: 0.86,
      metalness: isUrban ? 0.38 : 0.0,
      emissive: map.id === 'dlicom_world' ? 0x06e0dc : map.id === 'volcano_road' ? 0x7c2d12 : 0x000000,
      emissiveIntensity: map.id === 'dlicom_world' ? 0.25 : map.id === 'volcano_road' ? 0.2 : 0,
    });

    this.rebuildPropAssets();
    this.buildParallaxBackdrop();
  }

  /**
   * Builds continuous displaced mountain ridge geometry (realistic jagged natural silhouettes,
   * never primitive cones!) or glass-curtain futuristic city skyscrapers for Dlicom City.
   */
  private buildMountainRidge(
    zPos: number,
    baseY: number,
    heightScale: number,
    seedOffset: number,
    colorHex: string,
    snowCaps: boolean,
  ): THREE.Group {
    const g = new THREE.Group();
    const minX = -160;
    const maxX = 1600;
    const segs =
      this.preset.tier === 'low' ? 96 : this.preset.tier === 'balanced' ? 130 : 160;
    const step = (maxX - minX) / segs;

    const positions = new Float32Array((segs + 1) * 2 * 3);
    const colors = new Float32Array((segs + 1) * 2 * 3);
    const indices: number[] = [];

    const baseColor = new THREE.Color(colorHex);
    const peakColor = snowCaps
      ? new THREE.Color(0xf1f5f9)
      : baseColor.clone().offsetHSL(0, -0.04, 0.12);
    const shadowColor = baseColor.clone().multiplyScalar(0.68);
    const tmpColor = new THREE.Color();

    for (let i = 0; i <= segs; i++) {
      const x = minX + i * step;
      const n1 = Math.abs(Math.sin(x * 0.011 + seedOffset));
      const n2 = Math.sin(x * 0.027 + seedOffset * 1.9) * 0.45;
      const n3 = Math.cos(x * 0.063 + seedOffset * 3.1) * 0.18;
      const rawH = Math.max(0.08, n1 * 0.9 + n2 * 0.45 + n3 * 0.25);
      const yTop = baseY + rawH * heightScale;

      const iTop = i * 2;
      const iBot = i * 2 + 1;

      positions[iTop * 3] = x;
      positions[iTop * 3 + 1] = yTop;
      positions[iTop * 3 + 2] = zPos;

      positions[iBot * 3] = x;
      positions[iBot * 3 + 1] = baseY - 45;
      positions[iBot * 3 + 2] = zPos;

      const blend = snowCaps ? THREE.MathUtils.smoothstep(rawH, 0.58, 0.85) : Math.min(1, rawH * 0.9);
      tmpColor.copy(baseColor).lerp(peakColor, blend);
      colors[iTop * 3] = tmpColor.r;
      colors[iTop * 3 + 1] = tmpColor.g;
      colors[iTop * 3 + 2] = tmpColor.b;

      colors[iBot * 3] = shadowColor.r;
      colors[iBot * 3 + 1] = shadowColor.g;
      colors[iBot * 3 + 2] = shadowColor.b;

      if (i < segs) {
        const a = i * 2;
        const b = i * 2 + 1;
        const c = i * 2 + 2;
        const d = i * 2 + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    g.add(new THREE.Mesh(geo, mat));
    return g;
  }

  private clearGroupDisposing(group: THREE.Group): void {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh && !(o as THREE.Points).isPoints) return;
        const sharedGeo = Boolean(o.userData?.sharedGeo);
        const sharedMat = Boolean(o.userData?.sharedMat);
        if (!sharedGeo && mesh.geometry && !disposedGeos.has(mesh.geometry)) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        if (!sharedMat && mesh.material) {
          if (Array.isArray(mesh.material)) {
            for (const m of mesh.material) {
              if (!disposedMats.has(m)) {
                disposedMats.add(m);
                m.dispose();
              }
            }
          } else if (!disposedMats.has(mesh.material)) {
            disposedMats.add(mesh.material);
            mesh.material.dispose();
          }
        }
      });
    }
  }

  private buildParallaxBackdrop(): void {
    this.clearGroupDisposing(this.backdropGroup);

    const map = MAPS[this.mapId];

    if (map.id === 'night_city' || map.id === 'dlicom_world') {
      const isWorld = map.id === 'dlicom_world';
      const towerMatA = new THREE.MeshStandardMaterial({
        color: isWorld ? 0x091624 : 0x0b1f3b,
        roughness: 0.25,
        metalness: 0.78,
      });
      const towerMatB = new THREE.MeshStandardMaterial({
        color: isWorld ? 0x102230 : 0x102a52,
        roughness: 0.28,
        metalness: 0.72,
      });
      const cyanStrip = new THREE.MeshBasicMaterial({ color: 0x06e0dc });
      const goldStrip = new THREE.MeshBasicMaterial({ color: 0xd4af37 });
      const warmWin = new THREE.MeshBasicMaterial({ color: isWorld ? 0x67e8f9 : 0x93c5fd });

      const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
      for (let i = -8; i < 65; i++) {
        const w = 7 + seededRand(i * 3.1) * 9;
        const h = 22 + seededRand(i * 7.7) * 56;
        const z = i % 2 === 0 ? -62 : -36;
        const x = i * 14;
        const tower = new THREE.Mesh(
          unitBoxGeo,
          i % 2 === 0 ? towerMatA : towerMatB,
        );
        tower.scale.set(w, h, 10);
        tower.position.set(x, h * 0.5 - 18, z);
        this.backdropGroup.add(tower);

        const roofBand = new THREE.Mesh(
          unitBoxGeo,
          isWorld && i % 2 === 0 ? goldStrip : cyanStrip,
        );
        roofBand.scale.set(w * 0.9, 0.75, 0.5);
        roofBand.position.set(x, h - 18.8, z + 5.1);
        this.backdropGroup.add(roofBand);

        for (let r = 0; r < 4; r++) {
          const bandY = h * 0.2 + r * (h * 0.17) - 18;
          const win = new THREE.Mesh(
            unitBoxGeo,
            isWorld && r === 2 ? goldStrip : warmWin,
          );
          win.scale.set(w * 0.76, 1.1, 0.35);
          win.position.set(x, bandY, z + 5.05);
          this.backdropGroup.add(win);
        }
      }

      // Towering Dlicom World glowing cyan & gold skyline light beams
      if (isWorld) {
        const beamMat = new THREE.MeshBasicMaterial({
          color: 0x06e0dc,
          transparent: true,
          opacity: 0.14,
        });
        const goldBeamMat = new THREE.MeshBasicMaterial({
          color: 0xd4af37,
          transparent: true,
          opacity: 0.14,
        });
        for (let b = 0; b < 12; b++) {
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(1.1, 3.8, 120, 10, 1, true),
            b % 2 === 0 ? beamMat : goldBeamMat,
          );
          beam.position.set(b * 90 + 20, 42, -55);
          this.backdropGroup.add(beam);
        }
      }
    } else if (map.id === 'moon_adventure') {
      // Starfield & crisp glowing Earth rising above cratered lunar ridges
      const starGeo = new THREE.BufferGeometry();
      const starPos = new Float32Array(420 * 3);
      for (let i = 0; i < 420; i++) {
        starPos[i * 3] = -140 + seededRand(i * 1.7) * 1600;
        starPos[i * 3 + 1] = 10 + seededRand(i * 3.3) * 95;
        starPos[i * 3 + 2] = -95 - seededRand(i * 2.1) * 35;
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      this.backdropGroup.add(
        new THREE.Points(
          starGeo,
          new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.9, sizeAttenuation: true }),
        ),
      );

      // Distant blue planet Earth in lunar sky
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(14, 24, 18),
        new THREE.MeshStandardMaterial({ color: 0x1d68c4, emissive: 0x0ea5e9, emissiveIntensity: 0.25, roughness: 0.7 }),
      );
      earth.position.set(160, 48, -110);
      this.backdropGroup.add(earth);

      this.backdropGroup.add(this.buildMountainRidge(-92, -8, 44, 0.9, map.farHillColor, false));
      this.backdropGroup.add(this.buildMountainRidge(-56, -9, 28, 3.1, map.midHillColor, false));
    } else if (map.id === 'volcano_road') {
      // Glowing molten lava river plane deep behind charred volcanic peaks
      const lavaPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1800, 120),
        new THREE.MeshBasicMaterial({ color: 0xc2410c }),
      );
      lavaPlane.rotation.x = -Math.PI / 2;
      lavaPlane.position.set(700, -14, -58);
      this.backdropGroup.add(lavaPlane);

      this.backdropGroup.add(this.buildMountainRidge(-92, -6, 62, 1.3, map.farHillColor, false));
      this.backdropGroup.add(this.buildMountainRidge(-56, -8, 38, 3.7, map.midHillColor, false));

      // Smoking volcanic magma vents on distant ridges
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
      for (let v = 0; v < 8; v++) {
        const vx = v * 165 + 45;
        const glow = new THREE.Mesh(new THREE.SphereGeometry(6.5, 12, 8), glowMat);
        glow.scale.set(2.2, 0.65, 1);
        glow.position.set(vx, 34 + seededRand(v * 5.2) * 14, -88);
        this.backdropGroup.add(glow);
      }
    } else {
      // 3-layer realistic mountain ranges with smooth aerial perspective depth
      this.backdropGroup.add(
        this.buildMountainRidge(
          -122,
          -4,
          map.id === 'rocky_canyon' ? 88 : 74,
          map.levelNumber * 0.43 + 4.2,
          new THREE.Color(map.farHillColor).lerp(new THREE.Color(map.skyHorizon), 0.36).getStyle(),
          map.id === 'snow_mountains',
        ),
      );
      this.backdropGroup.add(
        this.buildMountainRidge(
          -92,
          -6,
          map.id === 'rocky_canyon' ? 72 : 56,
          map.levelNumber * 0.7,
          map.farHillColor,
          map.id === 'snow_mountains',
        ),
      );
      this.backdropGroup.add(
        this.buildMountainRidge(
          -56,
          -8,
          map.id === 'rocky_canyon' ? 46 : 34,
          map.levelNumber * 1.4 + 2.1,
          map.midHillColor,
          false,
        ),
      );
    }

    // Soft realistic layered horizon clouds with lit tops and subtle shaded bases
    if (map.hasClouds) {
      const topColor =
        map.id === 'desert_adventure' || map.id === 'rocky_canyon'
          ? 0xffe4c4
          : map.id === 'dark_forest'
            ? 0x5c7569
            : 0xe8eff7;
      const baseColor =
        map.id === 'desert_adventure' || map.id === 'rocky_canyon'
          ? 0x8a5b40
          : map.id === 'dark_forest'
            ? 0x263830
            : 0x6f8299;
      const cloudMat = new THREE.MeshBasicMaterial({
        color: topColor,
        transparent: true,
        opacity: map.id === 'dark_forest' ? 0.36 : 0.68,
      });
      const cloudBaseMat = new THREE.MeshBasicMaterial({
        color: baseColor,
        transparent: true,
        opacity: map.id === 'dark_forest' ? 0.28 : 0.42,
      });
      const sharedPuffGeo = new THREE.SphereGeometry(1, 8, 6);
      const count = this.preset.cloudCount;
      const stepX = 1056 / Math.max(1, count);
      for (let i = 0; i < count; i++) {
        const cloud = new THREE.Group();
        const cx = -60 + i * stepX + seededRand(i * 11) * 14;
        const cy = 23 + seededRand(i * 17) * 16;
        const cz = -48 - seededRand(i * 13) * 38;
        for (let b = 0; b < 5; b++) {
          const rad = 2.6 + seededRand(i * 3 + b) * 2.5;
          const puff = new THREE.Mesh(
            sharedPuffGeo,
            b === 4 ? cloudBaseMat : cloudMat,
          );
          if (b === 4) {
            puff.position.set(0, -0.75, 0.2);
            puff.scale.set(4.6 * rad, 0.35 * rad, 0.8 * rad);
          } else {
            puff.position.set((b - 1.5) * 3.0, b === 1 || b === 2 ? 0.95 : -0.15, 0);
            puff.scale.set(1.55 * rad, 0.5 * rad, 0.72 * rad);
          }
          cloud.add(puff);
        }
        cloud.position.set(cx, cy, cz);
        this.backdropGroup.add(cloud);
      }
    }
  }

  private rebuildVehicle(): void {
    if (!this.assets) return;
    if (this.vehicleRig) {
      this.scene.remove(this.vehicleRig.root);
      this.scene.remove(this.vehicleRig.contactShadow);
      this.vehicleRig.dispose();
    }
    this.vehicleRig = buildVehicleRig(this.vehicleId, this.upgrades, this.assets);
    this.scene.add(this.vehicleRig.root);
    this.scene.add(this.vehicleRig.contactShadow);
    this.syncVehicleMesh();
  }

  private clearChunksAndPickups(): void {
    for (const chunk of this.chunks.values()) {
      this.chunkGroup.remove(chunk.group);
      this.disposeChunkObject(chunk.group);
    }
    this.chunks.clear();

    // Dispose static level geometry (billboards, gates, obstacles, bridges, rooftops) cleanly
    this.clearGroupDisposing(this.staticLevelGroup);

    for (const bt of this.billboardTextures) {
      bt.dispose();
    }
    this.billboardTextures = [];

    for (const mt of this.milestoneTextures) {
      mt.dispose();
    }
    this.milestoneTextures = [];
    for (const mm of this.milestoneMats) {
      mm.dispose();
    }
    this.milestoneMats = [];

    for (const ps of this.projectedSigns) {
      if (ps.el.parentNode === this.signOverlayEl) {
        this.signOverlayEl.removeChild(ps.el);
      }
    }
    this.projectedSigns = [];

    // Return active coins & fuel cans to reusable pools (zero allocations on restart/level switch!)
    for (const c of this.coins) {
      c.group.visible = false;
      this.coinPool.push(c);
    }
    this.coins = [];
    for (const f of this.fuelCans) {
      f.group.visible = false;
      this.fuelPool.push(f);
    }
    this.fuelCans = [];

    this.spawnedCoinMaxX = 12;
    this.nextFuelX = MAPS[this.mapId].fuelSpacing;
  }

  private resetWorldEntities(): void {
    this.clearChunksAndPickups();
    this.buildStartGate();
    this.buildFinishGate();
    this.buildTrackObstacles();
    this.buildTrackBridgesAndRooftops();
    this.buildDlicomBillboards();
    this.updateChunksAround(this.physics.x);
    this.spawnPickupsAhead(this.physics.x + 160);
  }

  /**
   * Creates a razor-sharp native HTML overlay card projected onto a 3D billboard or gate face.
   * Ensures exact "DlicomApp" typography, zero font distortion, and strict separation between
   * the square 1:1 uploaded DlicomApp logo and the brand text across all 10 levels & Android sizes.
   */
  private registerProjectedSign(
    kind: ProjectedSign['kind'],
    anchor: THREE.Object3D,
    width: number,
    height: number,
    opts: { eyebrow?: string; title: string; subtitle?: string; accentHex: string; levelNumber?: number },
  ): void {
    const el = document.createElement('div');
    el.style.position = 'absolute';
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.transformOrigin = 'top left';
    el.style.display = 'none';
    el.style.alignItems = 'center';
    el.style.boxSizing = 'border-box';
    el.style.overflow = 'hidden';
    el.style.userSelect = 'none';
    el.style.pointerEvents = 'none';
    el.style.fontFamily = '"Chakra Petch", "Outfit", sans-serif';
    el.style.boxShadow = '0 6px 24px rgba(0, 0, 0, 0.55)';

    let logoBoxEl: HTMLElement | null = null;
    let dividerEl: HTMLElement | null = null;
    let eyebrowEl: HTMLElement | null = null;
    let subEl: HTMLElement | null = null;
    let accentBarEl: HTMLElement | null = null;

    if (kind === 'billboard') {
      el.style.background = 'linear-gradient(125deg, #070b11 0%, #0e1926 55%, #071d24 100%)';
      el.style.borderTop = '3px solid #d4af37';
      el.style.borderBottom = '3px solid #d4af37';
      el.style.borderLeft = '2px solid rgba(212, 175, 55, 0.65)';
      el.style.borderRight = '2px solid rgba(212, 175, 55, 0.65)';
      el.style.borderRadius = '4px';

      // Column 1: strictly separate upright 1:1 original DlicomApp logo
      logoBoxEl = document.createElement('div');
      logoBoxEl.style.flexShrink = '0';
      logoBoxEl.style.aspectRatio = '1 / 1';
      logoBoxEl.style.height = '74%';
      logoBoxEl.style.border = '2px solid #d4af37';
      logoBoxEl.style.backgroundColor = '#05080f';
      logoBoxEl.style.borderRadius = '6px';
      logoBoxEl.style.overflow = 'hidden';
      const img = document.createElement('img');
      img.src = COIN_IMAGE_URL;
      img.alt = 'DlicomApp';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      img.style.display = 'block';
      logoBoxEl.appendChild(img);
      el.appendChild(logoBoxEl);

      // Divider bar strictly separating logo from text
      dividerEl = document.createElement('div');
      dividerEl.style.flexShrink = '0';
      dividerEl.style.width = '2px';
      dividerEl.style.height = '70%';
      dividerEl.style.background = 'linear-gradient(180deg, rgba(212,175,55,0.1), rgba(212,175,55,0.85), rgba(212,175,55,0.1))';
      el.appendChild(dividerEl);

      // Column 2: sharp actual text column
      const textCol = document.createElement('div');
      textCol.style.flex = '1';
      textCol.style.minWidth = '0';
      textCol.style.display = 'flex';
      textCol.style.flexDirection = 'column';
      textCol.style.justifyContent = 'center';
      textCol.style.overflow = 'hidden';

      if (opts.eyebrow) {
        eyebrowEl = document.createElement('div');
        eyebrowEl.textContent = opts.eyebrow;
        eyebrowEl.style.color = '#67e8f9';
        eyebrowEl.style.fontWeight = '700';
        eyebrowEl.style.letterSpacing = '0.09em';
        eyebrowEl.style.lineHeight = '1.05';
        eyebrowEl.style.whiteSpace = 'nowrap';
        eyebrowEl.style.overflow = 'hidden';
        eyebrowEl.style.textOverflow = 'ellipsis';
        textCol.appendChild(eyebrowEl);
      }

      const titleEl = document.createElement('div');
      titleEl.textContent = opts.title;
      titleEl.style.color = '#ffffff';
      titleEl.style.fontWeight = '700';
      titleEl.style.lineHeight = '1.02';
      titleEl.style.letterSpacing = '0.02em';
      titleEl.style.whiteSpace = 'nowrap';
      titleEl.style.textShadow = '0 2px 10px rgba(6, 224, 220, 0.35)';
      textCol.appendChild(titleEl);

      accentBarEl = document.createElement('div');
      accentBarEl.style.height = '3px';
      accentBarEl.style.width = '58%';
      accentBarEl.style.background = 'linear-gradient(90deg, #d4af37 0%, #d4af37 64%, #06e0dc 64%, #06e0dc 100%)';
      textCol.appendChild(accentBarEl);

      if (opts.subtitle) {
        subEl = document.createElement('div');
        subEl.textContent = opts.subtitle;
        subEl.style.color = '#f3d98b';
        subEl.style.fontFamily = '"Outfit", sans-serif';
        subEl.style.fontWeight = '700';
        subEl.style.letterSpacing = '0.04em';
        subEl.style.lineHeight = '1.08';
        subEl.style.whiteSpace = 'nowrap';
        subEl.style.overflow = 'hidden';
        subEl.style.textOverflow = 'ellipsis';
        textCol.appendChild(subEl);
      }

      el.appendChild(textCol);
      this.signOverlayEl.appendChild(el);
      this.projectedSigns.push({
        kind,
        anchor,
        width,
        height,
        el,
        titleEl,
        subEl,
        eyebrowEl,
        logoBoxEl,
        dividerEl,
        accentBarEl,
        lastVisible: false,
        lastX: -9999,
        lastY: -9999,
        lastW: 0,
        lastH: 0,
      });
      return;
    }

    if (kind === 'start') {
      el.style.background = 'linear-gradient(90deg, #070b10 0%, #0f1c26 52%, #0a1815 100%)';
      el.style.borderTop = '3px solid #d4af37';
      el.style.borderBottom = '3px solid #d4af37';
      el.style.borderLeft = '2px solid rgba(6, 224, 220, 0.7)';
      el.style.borderRight = '2px solid rgba(6, 224, 220, 0.7)';
      el.style.borderRadius = '3px';

      logoBoxEl = document.createElement('div');
      logoBoxEl.style.flexShrink = '0';
      logoBoxEl.style.aspectRatio = '1 / 1';
      logoBoxEl.style.height = '72%';
      logoBoxEl.style.border = '1.5px solid #d4af37';
      logoBoxEl.style.borderRadius = '4px';
      logoBoxEl.style.overflow = 'hidden';
      const img = document.createElement('img');
      img.src = COIN_IMAGE_URL;
      img.alt = 'DlicomApp';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      img.style.display = 'block';
      logoBoxEl.appendChild(img);
      el.appendChild(logoBoxEl);

      dividerEl = document.createElement('div');
      dividerEl.style.flexShrink = '0';
      dividerEl.style.width = '1.5px';
      dividerEl.style.height = '66%';
      dividerEl.style.background = 'rgba(212,175,55,0.65)';
      el.appendChild(dividerEl);

      const textCol = document.createElement('div');
      textCol.style.flex = '1';
      textCol.style.minWidth = '0';
      textCol.style.display = 'flex';
      textCol.style.flexDirection = 'column';
      textCol.style.justifyContent = 'center';

      const titleEl = document.createElement('div');
      titleEl.textContent = opts.title; // Exact "DlicomApp"
      titleEl.style.color = '#ffffff';
      titleEl.style.fontWeight = '700';
      titleEl.style.lineHeight = '1.0';
      titleEl.style.letterSpacing = '0.03em';
      titleEl.style.whiteSpace = 'nowrap';
      textCol.appendChild(titleEl);

      if (opts.subtitle) {
        subEl = document.createElement('div');
        subEl.textContent = opts.subtitle;
        subEl.style.color = '#67e8f9';
        subEl.style.fontFamily = '"Outfit", sans-serif';
        subEl.style.fontWeight = '700';
        subEl.style.letterSpacing = '0.16em';
        subEl.style.lineHeight = '1.1';
        subEl.style.whiteSpace = 'nowrap';
        textCol.appendChild(subEl);
      }

      el.appendChild(textCol);
      this.signOverlayEl.appendChild(el);
      this.projectedSigns.push({
        kind,
        anchor,
        width,
        height,
        el,
        titleEl,
        subEl,
        eyebrowEl: null,
        logoBoxEl,
        dividerEl,
        accentBarEl: null,
        lastVisible: false,
        lastX: -9999,
        lastY: -9999,
        lastW: 0,
        lastH: 0,
      });
      return;
    }

    // Finish gate overlay
    el.style.background = 'linear-gradient(135deg, rgba(9, 13, 18, 0.96), rgba(17, 25, 34, 0.96))';
    el.style.border = '3px solid #d4af37';
    el.style.borderRadius = '3px';
    el.style.flexDirection = 'column';
    el.style.justifyContent = 'center';

    const titleEl = document.createElement('div');
    titleEl.textContent = opts.title;
    titleEl.style.color = '#f3d98b';
    titleEl.style.fontWeight = '700';
    titleEl.style.lineHeight = '1.0';
    titleEl.style.letterSpacing = '0.12em';
    titleEl.style.whiteSpace = 'nowrap';
    el.appendChild(titleEl);

    if (opts.subtitle) {
      subEl = document.createElement('div');
      subEl.textContent = opts.subtitle;
      subEl.style.color = opts.accentHex;
      subEl.style.fontFamily = '"Outfit", sans-serif';
      subEl.style.fontWeight = '700';
      subEl.style.letterSpacing = '0.09em';
      subEl.style.whiteSpace = 'nowrap';
      el.appendChild(subEl);
    }

    this.signOverlayEl.appendChild(el);
    this.projectedSigns.push({
      kind,
      anchor,
      width,
      height,
      el,
      titleEl,
      subEl,
      eyebrowEl: null,
      logoBoxEl: null,
      dividerEl: null,
      accentBarEl: null,
      lastVisible: false,
      lastX: -9999,
      lastY: -9999,
      lastW: 0,
      lastH: 0,
    });
  }

  private updateProjectedSigns(): void {
    const showSigns = this.screen === 'playing' || this.screen === 'menu';
    if (!showSigns || this.projectedSigns.length === 0) {
      if (!this.signsHiddenState) {
        this.signOverlayEl.style.visibility = 'hidden';
        this.signsHiddenState = true;
      }
      return;
    }
    if (this.signsHiddenState) {
      this.signOverlayEl.style.visibility = 'visible';
      this.signsHiddenState = false;
    }

    const viewW = this.container.clientWidth;
    const viewH = this.container.clientHeight;
    if (viewW <= 0 || viewH <= 0) return;

    for (let i = 0; i < this.projectedSigns.length; i++) {
      const s = this.projectedSigns[i];
      s.anchor.getWorldPosition(_projCenter);
      _projTL.set(_projCenter.x - s.width * 0.5, _projCenter.y + s.height * 0.5, _projCenter.z);
      _projBR.set(_projCenter.x + s.width * 0.5, _projCenter.y - s.height * 0.5, _projCenter.z);

      _projTL.project(this.camera);
      _projBR.project(this.camera);

      // Behind camera check
      if (_projTL.z > 1 || _projBR.z > 1 || _projTL.z < -1 || _projBR.z < -1) {
        if (s.lastVisible) {
          s.el.style.display = 'none';
          s.lastVisible = false;
        }
        continue;
      }

      const x1 = (_projTL.x * 0.5 + 0.5) * viewW;
      const y1 = (-_projTL.y * 0.5 + 0.5) * viewH;
      const x2 = (_projBR.x * 0.5 + 0.5) * viewW;
      const y2 = (-_projBR.y * 0.5 + 0.5) * viewH;

      const pxW = x2 - x1;
      const pxH = y2 - y1;

      if (pxW < 28 || pxH < 14 || x2 < -40 || x1 > viewW + 40 || y2 < -40 || y1 > viewH + 40) {
        if (s.lastVisible) {
          s.el.style.display = 'none';
          s.lastVisible = false;
        }
        continue;
      }

      if (!s.lastVisible) {
        s.el.style.display = 'flex';
        s.lastVisible = true;
      }

      // Skip DOM style mutations when projected rect barely moved (reduces Android layout/paint jitter!)
      const moved =
        Math.abs(x1 - s.lastX) >= 0.35 || Math.abs(y1 - s.lastY) >= 0.35;
      const resized =
        Math.abs(pxW - s.lastW) >= 0.5 || Math.abs(pxH - s.lastH) >= 0.5;

      if (moved) {
        s.lastX = x1;
        s.lastY = y1;
        s.el.style.transform = `translate3d(${x1.toFixed(1)}px, ${y1.toFixed(1)}px, 0)`;
      }
      if (resized) {
        s.lastW = pxW;
        s.lastH = pxH;
        s.el.style.width = `${pxW.toFixed(1)}px`;
        s.el.style.height = `${pxH.toFixed(1)}px`;

        if (s.kind === 'billboard') {
          const padX = Math.max(4, pxW * 0.045);
          const gap = Math.max(4, pxW * 0.036);
          s.el.style.padding = `0 ${padX.toFixed(1)}px`;
          s.el.style.gap = `${gap.toFixed(1)}px`;
          const titleSize = Math.min(pxH * 0.3, pxW * 0.102);
          s.titleEl.style.fontSize = `${Math.max(8, titleSize).toFixed(1)}px`;
          if (s.eyebrowEl) {
            s.eyebrowEl.style.fontSize = `${Math.max(5.5, pxH * 0.098).toFixed(1)}px`;
            s.eyebrowEl.style.marginBottom = `${Math.max(1, pxH * 0.03).toFixed(1)}px`;
          }
          if (s.accentBarEl) {
            s.accentBarEl.style.height = `${Math.max(1.5, pxH * 0.025).toFixed(1)}px`;
            s.accentBarEl.style.margin = `${Math.max(2, pxH * 0.045).toFixed(1)}px 0`;
          }
          if (s.subEl) {
            s.subEl.style.fontSize = `${Math.max(5.5, pxH * 0.105).toFixed(1)}px`;
          }
        } else if (s.kind === 'start') {
          const padX = Math.max(4, pxW * 0.04);
          const gap = Math.max(4, pxW * 0.032);
          s.el.style.padding = `0 ${padX.toFixed(1)}px`;
          s.el.style.gap = `${gap.toFixed(1)}px`;
          s.titleEl.style.fontSize = `${Math.max(8, Math.min(pxH * 0.44, pxW * 0.115)).toFixed(1)}px`;
          if (s.subEl) {
            s.subEl.style.fontSize = `${Math.max(5, pxH * 0.2).toFixed(1)}px`;
            s.subEl.style.marginTop = `${Math.max(1, pxH * 0.03).toFixed(1)}px`;
          }
        } else {
          s.titleEl.style.fontSize = `${Math.max(9, Math.min(pxH * 0.44, pxW * 0.16)).toFixed(1)}px`;
          if (s.subEl) {
            s.subEl.style.fontSize = `${Math.max(5.5, pxH * 0.19).toFixed(1)}px`;
            s.subEl.style.marginTop = `${Math.max(1, pxH * 0.03).toFixed(1)}px`;
          }
        }
      }
    }
  }

  /**
   * Spawns EXACTLY 2 large realistic 3D roadside DlicomApp promotional billboards per level
   * (20 total across 10 levels), elevated clear above the Jeep roof, lit by overhead LED
   * floodlights, with razor-sharp native HTML "DlicomApp" text and separate 1:1 original logo.
   */
  private buildDlicomBillboards(): void {
    const map = MAPS[this.mapId];
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x16191f,
      roughness: 0.34,
      metalness: 0.85,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.24,
      metalness: 0.9,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x333840,
      roughness: 0.92,
      metalness: 0.05,
    });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff7da });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3cc,
      transparent: true,
      opacity: map.id === 'night_city' || map.id === 'dlicom_world' || map.id === 'dark_forest' || map.id === 'moon_adventure' ? 0.14 : 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const halfW = map.roadHalfWidth;
    map.bannerPositions.forEach((bx, idx) => {
      const slot = idx === 0 ? 0 : 1;
      const by = getBaseTerrainHeight(this.mapId, bx);
      const bz = -halfW - 2.35;

      const boardGroup = new THREE.Group();
      const boardW = 7.4;
      const boardH = 3.2;
      // Bottom at 4.05m clears Jeep roof (~3.29m); top at 7.25m fits cleanly inside chase camera view!
      const boardCenterY = 5.65;

      // Twin heavy steel stanchion posts grounded with concrete plinth footers
      for (const sideX of [-2.55, 2.55]) {
        const footer = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 1.05), concreteMat);
        footer.position.set(sideX, 0.28, 0);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, boardCenterY - 0.1, 10), steelMat);
        leg.position.set(sideX, boardCenterY * 0.5, 0);
        leg.castShadow = !this.isSoftwareGl && this.preset.shadows;
        boardGroup.add(footer, leg);
      }

      // Twin cross-truss bars linking stanchions for structural realism
      for (const cy of [2.5, 4.1]) {
        const cross = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.18, 0.18), steelMat);
        cross.position.set(0, cy, -0.14);
        boardGroup.add(cross);
      }

      // Dark metallic billboard backing cabinet
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.44, boardH + 0.44, 0.36), steelMat);
      cabinet.position.set(0, boardCenterY, 0);
      cabinet.castShadow = !this.isSoftwareGl && this.preset.shadows;
      boardGroup.add(cabinet);

      // Gold perimeter trim frame bars
      const topTrim = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.5, 0.13, 0.42), goldMat);
      topTrim.position.set(0, boardCenterY + boardH * 0.5 + 0.19, 0.02);
      const botTrim = topTrim.clone();
      botTrim.position.y = boardCenterY - boardH * 0.5 - 0.19;
      boardGroup.add(topTrim, botTrim);

      // Gooseneck LED floodlight fixtures + subtle soft downward glow cones
      for (const lx of [-2.4, 0, 2.4]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.72), steelMat);
        arm.position.set(lx, boardCenterY + boardH * 0.5 + 0.24, 0.38);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.18), lampMat);
        bulb.position.set(lx, boardCenterY + boardH * 0.5 + 0.2, 0.72);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.4, 10, 1, true), beamMat);
        cone.position.set(lx, boardCenterY + boardH * 0.5 - 1.0, 0.48);
        cone.rotation.x = -0.18;
        boardGroup.add(arm, bulb, cone);
      }

      // Clean dark metallic backing face (zero distorted baked text!)
      const tex = buildPromoBillboardTexture(
        this.assets?.coinImage ?? null,
        map,
        map.bannerSubtitles[slot],
        slot,
        maxAniso,
      );
      this.billboardTextures.push(tex);
      const faceMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.28,
        roughness: 0.28,
        metalness: 0.12,
      });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(boardW, boardH), faceMat);
      face.position.set(0, boardCenterY, 0.2);
      boardGroup.add(face);

      boardGroup.position.set(bx, by - 0.2, bz);
      this.staticLevelGroup.add(boardGroup);

      // Register razor-sharp projected HTML overlay strictly aligned to face plane
      this.registerProjectedSign('billboard', face, boardW, boardH, {
        eyebrow: `OFFICIAL · LEVEL ${String(map.levelNumber).padStart(2, '0')}`,
        title: 'DlicomApp',
        subtitle: map.bannerSubtitles[slot],
        accentHex: map.accentColor,
        levelNumber: map.levelNumber,
      });
    });
  }

  /**
   * Builds a clean camera-facing DlicomApp start arch so the logo & brand name are
   * straight, upright, and clearly legible from the side-view camera (no "DLICOM START"!).
   */
  private buildStartGate(): void {
    const map = MAPS[this.mapId];
    const halfW = map.roadHalfWidth;
    const gate = new THREE.Group();
    const gx = -1.8;
    const gy = getBaseTerrainHeight(this.mapId, gx);

    const poleMat = new THREE.MeshStandardMaterial({
      color: map.id === 'night_city' || map.id === 'dlicom_world' ? 0x06e0dc : 0x1e293b,
      roughness: 0.3,
      metalness: 0.8,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.24,
      metalness: 0.88,
    });
    const poleGeo = new THREE.CylinderGeometry(0.18, 0.22, 6.4, 12);
    const poleBack = new THREE.Mesh(poleGeo, poleMat);
    poleBack.position.set(0, 3.2, -halfW - 0.15);
    poleBack.castShadow = !this.isSoftwareGl && this.preset.shadows;

    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, halfW * 1.4), poleMat);
    crossBeam.position.set(0, 6.1, -halfW + 1.8);
    gate.add(poleBack, crossBeam);

    // Subtle start line strip painted across road
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const startStrip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, halfW * 1.94), stripMat);
    startStrip.position.set(1.8, 0.03, 0);
    gate.add(startStrip);

    const signW = 6.9;
    const signH = 1.86;
    const signFrame = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.28, signH + 0.24, 0.24), poleMat);
    signFrame.position.set(0, 6.45, -halfW - 0.08);
    signFrame.castShadow = !this.isSoftwareGl && this.preset.shadows;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.32, 0.09, 0.28), goldMat);
    topBar.position.set(0, 6.45 + signH * 0.5 + 0.1, -halfW - 0.08);
    gate.add(signFrame, topBar);

    const faceMat = this.assets?.bannerTexture
      ? new THREE.MeshStandardMaterial({
          map: this.assets.bannerTexture,
          emissive: 0x06e0dc,
          emissiveMap: this.assets.bannerTexture,
          emissiveIntensity: 0.14,
          roughness: 0.3,
        })
      : new THREE.MeshStandardMaterial({ color: 0x0b121a, roughness: 0.4 });
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), faceMat);
    signFace.position.set(0, 6.45, -halfW + 0.06);
    gate.add(signFace);

    gate.position.set(gx, gy, 0);
    this.staticLevelGroup.add(gate);

    // Crisp native HTML text overlay: separate logo | DlicomApp / START LINE
    this.registerProjectedSign('start', signFace, signW, signH, {
      title: 'DlicomApp',
      subtitle: 'START LINE',
      accentHex: map.accentColor,
    });
  }

  /**
   * Builds a prominent checkered 3D finish line arch & road finish strip at every level's finishX.
   */
  private buildFinishGate(): void {
    const map = MAPS[this.mapId];
    const layout = LEVEL_LAYOUTS[this.mapId];
    const halfW = map.roadHalfWidth;
    const fx = layout.finishX;
    const fy = getBaseTerrainHeight(this.mapId, fx);

    const gate = new THREE.Group();

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x11161d,
      roughness: 0.28,
      metalness: 0.85,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: map.accentColor,
      emissive: map.accentColor,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.72,
    });

    const postGeo = new THREE.CylinderGeometry(0.24, 0.3, 7.2, 12);
    const backPost = new THREE.Mesh(postGeo, frameMat);
    backPost.position.set(0, 3.6, -halfW - 0.3);
    backPost.castShadow = !this.isSoftwareGl && this.preset.shadows;
    const ringTop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 16), accentMat);
    ringTop.rotation.x = Math.PI / 2;
    ringTop.position.set(0, 6.6, -halfW - 0.3);
    gate.add(backPost, ringTop);

    const overhead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.38, halfW * 2 + 0.8), frameMat);
    overhead.position.set(0, 7.0, 0);
    gate.add(overhead);

    // Checkered backing frame border
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    const sq = 32;
    for (let y = 0; y < c.height; y += sq) {
      for (let x = 0; x < c.width; x += sq) {
        ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#f8fafc' : '#0b0f14';
        ctx.fillRect(x, y, sq, sq);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.billboardTextures.push(tex);

    const signMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.28,
    });
    const signW = 6.4;
    const signH = 2.28;
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.44, signH + 0.36, 0.28), frameMat);
    signBoard.position.set(0, 7.25, -halfW - 0.16);
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signMat);
    signFace.position.set(0, 7.25, -halfW + 0.01);
    gate.add(signBoard, signFace);

    // Crisp native HTML text overlay for FINISH gate
    this.registerProjectedSign('finish', signFace, signW * 0.86, signH * 0.72, {
      title: 'FINISH',
      subtitle: `LEVEL ${String(map.levelNumber).padStart(2, '0')} · ${fx}M`,
      accentHex: map.accentColor,
    });

    // Checkered road finish strip painted across drivable deck
    const roadCheck = document.createElement('canvas');
    roadCheck.width = 128;
    roadCheck.height = 512;
    const rctx = roadCheck.getContext('2d')!;
    for (let y = 0; y < 512; y += 32) {
      for (let x = 0; x < 128; x += 32) {
        rctx.fillStyle = ((x / 32 + y / 32) % 2 === 0) ? '#f8fafc' : '#0f1419';
        rctx.fillRect(x, y, 32, 32);
      }
    }
    const rtex = new THREE.CanvasTexture(roadCheck);
    rtex.colorSpace = THREE.SRGBColorSpace;
    this.billboardTextures.push(rtex);
    const finishStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, halfW * 1.98),
      new THREE.MeshBasicMaterial({ map: rtex }),
    );
    finishStrip.rotation.x = -Math.PI / 2;
    finishStrip.position.set(0, 0.055, 0);
    gate.add(finishStrip);

    if (this.mapId === 'dlicom_world') {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 1.4, 42, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x06e0dc, transparent: true, opacity: 0.22 }),
      );
      beam.position.set(0, 22, -halfW - 0.3);
      gate.add(beam);
    }

    gate.position.set(fx, fy, 0);
    this.staticLevelGroup.add(gate);
  }

  /**
   * Builds visible 3D obstacle props matching every handcrafted bump/rock/ice block/log/barrier
   * in LEVEL_LAYOUTS so visuals match physics collision 1-to-1.
   */
  private buildTrackObstacles(): void {
    const map = MAPS[this.mapId];
    const layout = LEVEL_LAYOUTS[this.mapId];
    const halfW = map.roadHalfWidth;

    for (const ob of layout.obstacles) {
      const baseY = getBaseTerrainHeight(this.mapId, ob.x);
      const group = new THREE.Group();

      if (ob.kind === 'ice_block') {
        const iceMat = new THREE.MeshStandardMaterial({
          color: 0xbae6fd,
          emissive: 0x0284c7,
          emissiveIntensity: 0.16,
          roughness: 0.14,
          metalness: 0.28,
          transparent: true,
          opacity: 0.86,
        });
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(ob.width * 0.52, ob.height * 1.15, halfW * 1.35),
          iceMat,
        );
        slab.position.y = ob.height * 0.42;
        slab.rotation.z = 0.04;
        group.add(slab);
      } else if (ob.kind === 'log') {
        const barkMat = new THREE.MeshStandardMaterial({ color: 0x4d3019, roughness: 0.94 });
        const log = new THREE.Mesh(
          new THREE.CylinderGeometry(ob.height * 0.65, ob.height * 0.72, halfW * 1.9, 10),
          barkMat,
        );
        log.rotation.x = Math.PI / 2;
        log.position.y = ob.height * 0.36;
        group.add(log);
      } else if (ob.kind === 'barrier') {
        const isWorld = this.mapId === 'dlicom_world';
        const bodyMat = new THREE.MeshStandardMaterial({
          color: isWorld ? 0x101824 : 0x2a313b,
          roughness: 0.35,
          metalness: 0.78,
        });
        const stripeMat = new THREE.MeshBasicMaterial({
          color: isWorld ? 0x06e0dc : 0xf59e0b,
        });
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(ob.width * 0.48, ob.height * 1.05, halfW * 1.65),
          bodyMat,
        );
        block.position.y = ob.height * 0.4;
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(ob.width * 0.5, 0.14, halfW * 1.68),
          stripeMat,
        );
        stripe.position.y = ob.height * 0.76;
        group.add(block, stripe);
      } else if (ob.kind === 'rock') {
        const rockColor =
          this.mapId === 'desert_adventure'
            ? 0x8a5632
            : this.mapId === 'rocky_canyon'
              ? 0x6b3421
              : this.mapId === 'volcano_road'
                ? 0x261d1b
                : this.mapId === 'moon_adventure'
                  ? 0x69707a
                  : 0x4b5563;
        const rMat = new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.94 });
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(ob.height * 1.05, 1), rMat);
        rock.scale.set((ob.width * 0.45) / Math.max(0.3, ob.height), 0.72, halfW * 0.92);
        rock.position.y = ob.height * 0.25;
        group.add(rock);
      }

      if (group.children.length > 0) {
        group.position.set(ob.x, baseY, 0);
        this.staticLevelGroup.add(group);
      }
    }
  }

  /**
   * Builds 3D wooden suspension bridges (Jungle Escape), obsidian Dlicom skybridges,
   * and concrete skyscraper support columns beneath Night City rooftop road spans.
   */
  private buildTrackBridgesAndRooftops(): void {
    const map = MAPS[this.mapId];
    const layout = LEVEL_LAYOUTS[this.mapId];
    const halfW = map.roadHalfWidth;
    const isWorld = this.mapId === 'dlicom_world';

    for (const z of layout.zones) {
      if (z.type === 'bridge') {
        const timberMat = new THREE.MeshStandardMaterial({
          color: isWorld ? 0x16202e : 0x5c381f,
          roughness: isWorld ? 0.35 : 0.88,
          metalness: isWorld ? 0.78 : 0.05,
        });
        const railMat = new THREE.MeshStandardMaterial({
          color: isWorld ? 0x06e0dc : 0x8a5d36,
          emissive: isWorld ? 0x06e0dc : 0x000000,
          emissiveIntensity: isWorld ? 0.45 : 0,
          roughness: isWorld ? 0.25 : 0.78,
        });
        const step = 3.2;
        for (let bx = z.startX; bx <= z.endX; bx += step) {
          const by = getBaseTerrainHeight(this.mapId, bx);
          // Back railing post
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.85, 0.24), timberMat);
          post.position.set(bx, by + 0.88, -halfW - 0.08);
          this.staticLevelGroup.add(post);

          // Support pier descending into ravine
          if (Math.abs(bx - z.startX) < 1.5 || Math.abs(bx - z.endX) < 2.2 || (Math.floor(bx / 12) % 2 === 0)) {
            const pier = new THREE.Mesh(new THREE.BoxGeometry(0.75, 16, 0.9), timberMat);
            pier.position.set(bx, by - 8.2, -halfW + 0.3);
            this.staticLevelGroup.add(pier);
          }

          if (bx + step <= z.endX + 0.5) {
            const ny = getBaseTerrainHeight(this.mapId, bx + step);
            const midX = bx + step * 0.5;
            const midY = (by + ny) * 0.5 + 1.5;
            const dx = step;
            const dy = ny - by;
            const len = Math.sqrt(dx * dx + dy * dy);
            const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.14), railMat);
            rail.position.set(midX, midY, -halfW - 0.08);
            rail.rotation.z = Math.atan2(dy, dx);
            this.staticLevelGroup.add(rail);
          }
        }
      } else if (z.type === 'rooftop') {
        const bMat = new THREE.MeshStandardMaterial({
          color: 0x0e1826,
          roughness: 0.42,
          metalness: 0.65,
        });
        const winMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
        const len = z.endX - z.startX;
        const midX = (z.startX + z.endX) * 0.5;
        const topY = getBaseTerrainHeight(this.mapId, midX);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(len, 32, halfW * 2.02), bMat);
        tower.position.set(midX, topY - 16.5, 0);
        this.staticLevelGroup.add(tower);

        // Glowing window bands along building facade facing camera
        for (let r = 0; r < 3; r++) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(len * 0.88, 0.48, 0.12), winMat);
          strip.position.set(midX, topY - 3.2 - r * 3.8, halfW + 0.08);
          this.staticLevelGroup.add(strip);
        }
      }
    }
  }

  /**
   * Builds detailed, natural multi-part trees, rocks, cacti, palms, grass tufts,
   * and city lamps grounded flush on the hillside bank.
   */
  private markShared(mesh: THREE.Mesh, sharedGeo = true, sharedMat = true): THREE.Mesh {
    mesh.userData.sharedGeo = sharedGeo;
    mesh.userData.sharedMat = sharedMat;
    return mesh;
  }

  private disposeChunkObject(group: THREE.Group): void {
    group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (!o.userData?.sharedGeo && mesh.geometry) {
        mesh.geometry.dispose();
      }
      if (!o.userData?.sharedMat && mesh.material) {
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material.dispose();
      }
    });
  }

  private rebuildPropAssets(): void {
    if (this.propAssets) {
      this.propAssets.dispose();
      this.propAssets = null;
    }

    const map = MAPS[this.mapId];
    const isUrban = map.id === 'night_city' || map.id === 'dlicom_world';
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const trackM = <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const tuftColor = this.mapId === 'green_hills' ? 0x1c3d1e : 0x102617;
    const rockColor =
      map.propType === 'cactus' || map.propType === 'canyon'
        ? 0x8a4728
        : map.propType === 'snow_pine'
          ? 0x64748b
          : map.propType === 'volcano'
            ? 0x261d1c
            : 0x52575e;

    const lodCanopyColor =
      map.propType === 'snow_pine'
        ? 0x244642
        : map.propType === 'dark_pine'
          ? 0x0f2117
          : map.propType === 'pine'
            ? 0x1f4f23
            : map.propType === 'jungle'
              ? 0x1b6e30
              : map.propType === 'cactus'
                ? 0x3a733b
                : map.propType === 'canyon'
                  ? 0x733a27
                  : map.propType === 'volcano'
                    ? 0x241917
                    : map.propType === 'dlicom'
                      ? 0x06e0dc
                      : map.propType === 'city'
                        ? 0x67e8f9
                        : 0x686f7a;

    const pineColors =
      map.propType === 'dark_pine'
        ? [0x0c1c14, 0x102418, 0x152e1e, 0x0a1710]
        : [0x142b29, 0x193633, 0x1f403c, 0x142b29];
    const pineTiers = [0, 1, 2, 3].map((tier) => {
      const r = map.propType === 'dark_pine' ? 1.75 - tier * 0.32 : 1.9 - tier * 0.36;
      const h = map.propType === 'dark_pine' ? 2.2 : 1.8;
      return {
        geo: trackG(new THREE.ConeGeometry(r, h, 7)),
        mat: trackM(new THREE.MeshStandardMaterial({ color: pineColors[tier], roughness: 0.9 })),
        y: (map.propType === 'dark_pine' ? 2.6 : 2.0) + tier * (map.propType === 'dark_pine' ? 1.2 : 1.1),
      };
    });

    const snowMat = trackM(new THREE.MeshStandardMaterial({ color: 0xa6bad0, roughness: 0.58 }));
    const snowCaps = [0, 1, 2, 3].map((tier) => ({
      geo: trackG(new THREE.ConeGeometry((1.9 - tier * 0.36) * 0.72, 0.62, 7)),
      mat: snowMat,
      y: 2.6 + tier * 1.1,
    }));

    const greens = [0x143318, 0x1c4720, 0x265c29, 0x183d1b, 0x2c662e];
    const puffOffsets: [[number, number, number], number][] = [
      [[0, 3.6, 0], 1.68],
      [[-1.08, 3.05, 0.28], 1.28],
      [[1.0, 3.15, -0.25], 1.24],
      [[0.05, 4.55, -0.1], 1.18],
      [[-0.45, 3.9, -0.55], 1.05],
    ];
    const forestPuffs = puffOffsets.map(([pos, rad], idx) => ({
      geo: trackG(new THREE.DodecahedronGeometry(rad, 1)),
      mat: trackM(new THREE.MeshStandardMaterial({ color: greens[idx], roughness: 0.88 })),
      pos,
      scale: [1.16, 0.86, 1.02] as [number, number, number],
    }));

    this.propAssets = {
      geos,
      mats,
      grassGeo: trackG(new THREE.ConeGeometry(0.16, 0.82, 4)),
      grassMat: trackM(new THREE.MeshStandardMaterial({ color: tuftColor, roughness: 0.9 })),
      postGeo: trackG(new THREE.BoxGeometry(0.18, 1.0, 0.18)),
      postMat: trackM(
        new THREE.MeshStandardMaterial({
          color: isUrban ? 0x94a3b8 : this.mapId === 'moon_adventure' ? 0x475569 : 0x6b4a2e,
          roughness: 0.72,
          metalness: isUrban ? 0.65 : 0.05,
        }),
      ),
      rockGeo: trackG(new THREE.DodecahedronGeometry(1.0, 0)),
      mossGeo: trackG(new THREE.DodecahedronGeometry(0.75, 0)),
      rockMat: trackM(new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.94 })),
      mossMat: trackM(new THREE.MeshStandardMaterial({ color: 0x1e4a22, roughness: 0.96 })),
      lodTrunkGeo: trackG(new THREE.CylinderGeometry(0.22, 0.35, 3.0, 5)),
      lodCanopyGeo: trackG(new THREE.ConeGeometry(1.75, 4.0, 5)),
      lodBoxGeo: trackG(new THREE.BoxGeometry(1.0, 1.0, 1.0)),
      lodTrunkMat: trackM(new THREE.MeshStandardMaterial({ color: 0x452d1a, roughness: 0.95 })),
      lodCanopyMat: trackM(new THREE.MeshStandardMaterial({ color: lodCanopyColor, roughness: 0.9 })),
      pineTrunkGeo: trackG(
        new THREE.CylinderGeometry(0.18, 0.36, map.propType === 'dark_pine' ? 3.2 : 2.5, 7),
      ),
      pineTrunkMat: trackM(
        new THREE.MeshStandardMaterial({
          color: map.propType === 'dark_pine' ? 0x261a12 : 0x5c3c24,
          roughness: 0.94,
        }),
      ),
      pineTiers,
      snowCaps,
      forestBranchGeo: trackG(new THREE.CylinderGeometry(0.08, 0.14, 1.3, 5)),
      forestBranchMat: trackM(new THREE.MeshStandardMaterial({ color: 0x452d1a, roughness: 0.94 })),
      forestPuffs,
      cactusMat: trackM(new THREE.MeshStandardMaterial({ color: 0x3a733b, roughness: 0.84 })),
      cactusStemGeo: trackG(new THREE.CylinderGeometry(0.27, 0.34, 3.9, 7)),
      cactusCapGeo: trackG(new THREE.SphereGeometry(0.27, 6, 5)),
      cactusArmLGeo: trackG(new THREE.CylinderGeometry(0.18, 0.21, 1.4, 6)),
      cactusArmRGeo: trackG(new THREE.CylinderGeometry(0.18, 0.21, 1.2, 6)),
      volcanoGeo: trackG(new THREE.DodecahedronGeometry(1.45, 0)),
      volcanoMat: trackM(new THREE.MeshStandardMaterial({ color: 0x201715, roughness: 0.94 })),
      emberGeo: trackG(new THREE.BoxGeometry(0.22, 1.1, 1.1)),
      emberMat: trackM(new THREE.MeshBasicMaterial({ color: 0xf97316 })),
      canyonBaseGeo: trackG(new THREE.CylinderGeometry(0.88, 1.32, 2.5, 6)),
      canyonBandGeo: trackG(new THREE.CylinderGeometry(0.76, 0.92, 0.6, 6)),
      canyonCapGeo: trackG(new THREE.CylinderGeometry(1.38, 0.72, 0.92, 6)),
      canyonMatA: trackM(new THREE.MeshStandardMaterial({ color: 0x6b3523, roughness: 0.94 })),
      canyonMatB: trackM(new THREE.MeshStandardMaterial({ color: 0x82442c, roughness: 0.9 })),
      moonRockGeo: trackG(new THREE.DodecahedronGeometry(1.15, 0)),
      moonRockMat: trackM(new THREE.MeshStandardMaterial({ color: 0x686f7a, roughness: 0.96 })),
      moonAntGeo: trackG(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 5)),
      moonAntMat: trackM(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 })),
      moonBeaconGeo: trackG(new THREE.SphereGeometry(0.14, 6, 5)),
      moonBeaconMat: trackM(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })),
      jungleTrunkGeo: trackG(new THREE.CylinderGeometry(0.2, 0.39, 5.4, 7)),
      jungleTrunkMat: trackM(new THREE.MeshStandardMaterial({ color: 0x4d341f, roughness: 0.94 })),
      jungleFrondGeo: trackG(new THREE.BoxGeometry(2.95, 0.1, 0.68)),
      jungleFrondMatA: trackM(new THREE.MeshStandardMaterial({ color: 0x16652c, roughness: 0.8 })),
      jungleFrondMatB: trackM(new THREE.MeshStandardMaterial({ color: 0x22823a, roughness: 0.78 })),
      dlicomPillarGeo: trackG(new THREE.BoxGeometry(0.55, 5.8, 0.55)),
      dlicomTrimGeo: trackG(new THREE.BoxGeometry(0.68, 0.18, 0.68)),
      dlicomOrbGeo: trackG(new THREE.OctahedronGeometry(0.45, 0)),
      dlicomHaloGeo: trackG(new THREE.SphereGeometry(0.88, 8, 6)),
      dlicomPillarMat: trackM(new THREE.MeshStandardMaterial({ color: 0x111722, metalness: 0.88, roughness: 0.24 })),
      dlicomGoldMat: trackM(new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.22 })),
      dlicomOrbMat: trackM(new THREE.MeshBasicMaterial({ color: 0x06e0dc })),
      dlicomHaloMat: trackM(
        new THREE.MeshBasicMaterial({ color: 0x06e0dc, transparent: true, opacity: 0.16, depthWrite: false }),
      ),
      cityPoleGeo: trackG(new THREE.CylinderGeometry(0.11, 0.15, 6.2, 7)),
      cityArmGeo: trackG(new THREE.BoxGeometry(0.16, 0.14, 2.0)),
      cityLampGeo: trackG(new THREE.BoxGeometry(0.9, 0.14, 0.42)),
      cityConeGeo: trackG(new THREE.ConeGeometry(2.2, 5.2, 7, 1, true)),
      cityPoleMat: trackM(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.28 })),
      cityLampMat: trackM(new THREE.MeshBasicMaterial({ color: 0x67e8f9 })),
      cityConeMat: trackM(
        new THREE.MeshBasicMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.08,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
      dispose: () => {
        for (const g of geos) g.dispose();
        for (const m of mats) m.dispose();
      },
    };
  }

  /**
   * Builds detailed, pooled multi-part props wrapped in a true THREE.LOD node:
   * - Near distance: rich multi-part silhouettes matching each biome.
   * - Far distance (preset.lodDistance): ultra-light 1–2 mesh proxy for steady 60 FPS on Android!
   */
  private buildBiomeProp(chunkIndex: number, propIndex: number, x: number, y: number, z: number): THREE.LOD {
    const map = MAPS[this.mapId];
    const pa = this.propAssets!;
    const shadowsOn = !this.isSoftwareGl && this.preset.shadows;
    const seed = chunkIndex * 31 + propIndex * 17;
    const scale = 0.85 + seededRand(seed) * 0.42;

    const lod = new THREE.LOD();
    const near = new THREE.Group();
    const far = new THREE.Group();

    if (map.propType === 'pine' || map.propType === 'dark_pine' || map.propType === 'snow_pine') {
      const trunk = this.markShared(new THREE.Mesh(pa.pineTrunkGeo, pa.pineTrunkMat));
      trunk.position.y = map.propType === 'dark_pine' ? 1.6 : 1.25;
      trunk.castShadow = shadowsOn;
      near.add(trunk);

      if (map.propType === 'snow_pine') {
        for (let tier = 0; tier < 4; tier++) {
          const t = pa.pineTiers[tier];
          const cone = this.markShared(new THREE.Mesh(t.geo, t.mat));
          cone.position.y = t.y;
          cone.rotation.y = tier * 0.5;
          cone.castShadow = shadowsOn;
          near.add(cone);

          const sc = pa.snowCaps[tier];
          const snow = this.markShared(new THREE.Mesh(sc.geo, sc.mat));
          snow.position.y = sc.y;
          near.add(snow);
        }
      } else if (map.propType === 'dark_pine') {
        for (let tier = 0; tier < 4; tier++) {
          const t = pa.pineTiers[tier];
          const cone = this.markShared(new THREE.Mesh(t.geo, t.mat));
          cone.position.y = t.y;
          near.add(cone);
        }
      } else {
        const branchL = this.markShared(new THREE.Mesh(pa.forestBranchGeo, pa.forestBranchMat));
        branchL.position.set(-0.42, 2.35, 0.12);
        branchL.rotation.z = 0.65;
        const branchR = this.markShared(new THREE.Mesh(pa.forestBranchGeo, pa.forestBranchMat));
        branchR.position.set(0.38, 2.5, -0.1);
        branchR.rotation.z = -0.62;
        near.add(branchL, branchR);

        for (let idx = 0; idx < pa.forestPuffs.length; idx++) {
          const pf = pa.forestPuffs[idx];
          const puff = this.markShared(new THREE.Mesh(pf.geo, pf.mat));
          puff.position.set(pf.pos[0], pf.pos[1], pf.pos[2]);
          puff.scale.set(pf.scale[0], pf.scale[1], pf.scale[2]);
          puff.castShadow = shadowsOn && idx < 2;
          near.add(puff);
        }
      }

      // Far proxy: single trunk + cone
      const fTrunk = this.markShared(new THREE.Mesh(pa.lodTrunkGeo, pa.lodTrunkMat));
      fTrunk.position.y = 1.4;
      const fTop = this.markShared(new THREE.Mesh(pa.lodCanopyGeo, pa.lodCanopyMat));
      fTop.position.y = 3.8;
      far.add(fTrunk, fTop);
    } else if (map.propType === 'cactus') {
      const stem = this.markShared(new THREE.Mesh(pa.cactusStemGeo, pa.cactusMat));
      stem.position.y = 1.95;
      const cap = this.markShared(new THREE.Mesh(pa.cactusCapGeo, pa.cactusMat));
      cap.position.y = 3.9;
      const armL = this.markShared(new THREE.Mesh(pa.cactusArmLGeo, pa.cactusMat));
      armL.position.set(-0.6, 2.15, 0);
      armL.rotation.z = 0.42;
      const armR = this.markShared(new THREE.Mesh(pa.cactusArmRGeo, pa.cactusMat));
      armR.position.set(0.56, 2.55, 0);
      armR.rotation.z = -0.45;
      near.add(stem, cap, armL, armR);

      const fStem = this.markShared(new THREE.Mesh(pa.lodBoxGeo, pa.lodCanopyMat));
      fStem.scale.set(0.65, 3.8, 0.65);
      fStem.position.y = 1.9;
      far.add(fStem);
    } else if (map.propType === 'volcano') {
      const basalt = this.markShared(new THREE.Mesh(pa.volcanoGeo, pa.volcanoMat));
      basalt.scale.set(1.15, 1.9, 0.95);
      basalt.position.y = 1.25;
      const ember = this.markShared(new THREE.Mesh(pa.emberGeo, pa.emberMat));
      ember.position.set(0, 1.05, 0.52);
      near.add(basalt, ember);

      const fRock = this.markShared(new THREE.Mesh(pa.volcanoGeo, pa.volcanoMat));
      fRock.scale.set(1.15, 1.9, 0.95);
      fRock.position.y = 1.25;
      far.add(fRock);
    } else if (map.propType === 'canyon') {
      const base = this.markShared(new THREE.Mesh(pa.canyonBaseGeo, pa.canyonMatA));
      base.position.y = 1.25;
      const band = this.markShared(new THREE.Mesh(pa.canyonBandGeo, pa.canyonMatB));
      band.position.y = 2.4;
      const cap = this.markShared(new THREE.Mesh(pa.canyonCapGeo, pa.canyonMatA));
      cap.position.y = 3.0;
      near.add(base, band, cap);

      const fPillar = this.markShared(new THREE.Mesh(pa.lodBoxGeo, pa.lodCanopyMat));
      fPillar.scale.set(2.0, 3.2, 1.6);
      fPillar.position.y = 1.6;
      far.add(fPillar);
    } else if (map.propType === 'moon') {
      const rs = 0.85 + seededRand(seed + 2) * 0.45;
      const rock = this.markShared(new THREE.Mesh(pa.moonRockGeo, pa.moonRockMat));
      rock.scale.set(1.35 * rs, 0.78 * rs, rs);
      rock.position.y = 0.5;
      near.add(rock);
      if (propIndex % 3 === 0) {
        const ant = this.markShared(new THREE.Mesh(pa.moonAntGeo, pa.moonAntMat));
        ant.position.set(0.6, 1.1, 0);
        const beacon = this.markShared(new THREE.Mesh(pa.moonBeaconGeo, pa.moonBeaconMat));
        beacon.position.set(0.6, 2.25, 0);
        near.add(ant, beacon);
      }

      const fRock = this.markShared(new THREE.Mesh(pa.moonRockGeo, pa.moonRockMat));
      fRock.scale.set(1.35 * rs, 0.78 * rs, rs);
      fRock.position.y = 0.5;
      far.add(fRock);
    } else if (map.propType === 'jungle') {
      const trunk = this.markShared(new THREE.Mesh(pa.jungleTrunkGeo, pa.jungleTrunkMat));
      trunk.position.y = 2.7;
      trunk.rotation.z = (seededRand(seed + 1) - 0.5) * 0.2;
      near.add(trunk);
      const frondCount = this.preset.tier === 'low' ? 6 : 9;
      for (let f = 0; f < frondCount; f++) {
        const frond = this.markShared(
          new THREE.Mesh(pa.jungleFrondGeo, f % 2 === 0 ? pa.jungleFrondMatA : pa.jungleFrondMatB),
        );
        const a = (f / frondCount) * Math.PI * 2;
        frond.position.set(Math.cos(a) * 1.28, 5.05 + (f % 2) * 0.22, Math.sin(a) * 1.28);
        frond.rotation.y = -a;
        frond.rotation.z = f % 2 === 0 ? -0.42 : -0.22;
        near.add(frond);
      }

      const fTrunk = this.markShared(new THREE.Mesh(pa.lodTrunkGeo, pa.lodTrunkMat));
      fTrunk.scale.set(1, 1.7, 1);
      fTrunk.position.y = 2.55;
      const fTop = this.markShared(new THREE.Mesh(pa.lodCanopyGeo, pa.lodCanopyMat));
      fTop.scale.set(1.4, 0.45, 1.4);
      fTop.position.y = 5.1;
      far.add(fTrunk, fTop);
    } else if (map.propType === 'dlicom') {
      const pillar = this.markShared(new THREE.Mesh(pa.dlicomPillarGeo, pa.dlicomPillarMat));
      pillar.position.y = 2.9;
      const trim = this.markShared(new THREE.Mesh(pa.dlicomTrimGeo, pa.dlicomGoldMat));
      trim.position.y = 5.4;
      const orb = this.markShared(new THREE.Mesh(pa.dlicomOrbGeo, pa.dlicomOrbMat));
      orb.position.y = 6.2;
      const halo = this.markShared(new THREE.Mesh(pa.dlicomHaloGeo, pa.dlicomHaloMat));
      halo.position.y = 6.2;
      near.add(pillar, trim, orb, halo);

      const fPillar = this.markShared(new THREE.Mesh(pa.lodBoxGeo, pa.dlicomPillarMat));
      fPillar.scale.set(0.55, 5.8, 0.55);
      fPillar.position.y = 2.9;
      const fOrb = this.markShared(new THREE.Mesh(pa.dlicomOrbGeo, pa.dlicomOrbMat));
      fOrb.position.y = 6.2;
      far.add(fPillar, fOrb);
    } else {
      const pole = this.markShared(new THREE.Mesh(pa.cityPoleGeo, pa.cityPoleMat));
      pole.position.y = 3.1;
      const arm = this.markShared(new THREE.Mesh(pa.cityArmGeo, pa.cityPoleMat));
      arm.position.set(0, 6.1, 0.9);
      const lamp = this.markShared(new THREE.Mesh(pa.cityLampGeo, pa.cityLampMat));
      lamp.position.set(0, 6.0, 1.8);
      near.add(pole, arm, lamp);
      if (this.preset.tier !== 'low') {
        const cone = this.markShared(new THREE.Mesh(pa.cityConeGeo, pa.cityConeMat));
        cone.position.set(0, 3.4, 1.8);
        near.add(cone);
      }

      const fPole = this.markShared(new THREE.Mesh(pa.lodBoxGeo, pa.cityPoleMat));
      fPole.scale.set(0.24, 6.2, 0.24);
      fPole.position.y = 3.1;
      const fLamp = this.markShared(new THREE.Mesh(pa.cityLampGeo, pa.cityLampMat));
      fLamp.position.set(0, 6.0, 0.8);
      far.add(fPole, fLamp);
    }

    if (
      map.propType !== 'city' &&
      map.propType !== 'dlicom' &&
      map.propType !== 'moon' &&
      propIndex % 2 === 0
    ) {
      const rs = 0.75 + seededRand(seed + 4) * 0.55;
      const rock = this.markShared(new THREE.Mesh(pa.rockGeo, pa.rockMat));
      rock.scale.set(1.4 * rs, 0.65 * rs, rs);
      rock.position.set(1.6, 0.25, 0.8);
      near.add(rock);

      if (map.propType === 'pine' || map.propType === 'dark_pine' || map.propType === 'jungle') {
        const moss = this.markShared(new THREE.Mesh(pa.mossGeo, pa.mossMat));
        moss.scale.set(1.25 * rs, 0.28 * rs, 0.88 * rs);
        moss.position.set(1.6, 0.54, 0.8);
        near.add(moss);
      }
    }

    lod.addLevel(near, 0);
    lod.addLevel(far, this.preset.lodDistance);
    lod.position.set(x, y - 0.15, z);
    lod.scale.setScalar(scale);
    return lod;
  }

  private buildGrassTuft(x: number, y: number, z: number): THREE.Group {
    const pa = this.propAssets!;
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const blade = this.markShared(new THREE.Mesh(pa.grassGeo, pa.grassMat));
      blade.scale.y = 0.88 + i * 0.18;
      blade.position.set((i - 1) * 0.22, 0.3, (i % 2) * 0.15);
      blade.rotation.z = (i - 1) * 0.28;
      g.add(blade);
    }
    g.position.set(x, y - 0.05, z);
    return g;
  }

  private buildCoinMesh(): THREE.Group {
    const g = new THREE.Group();
    const rim = this.markShared(new THREE.Mesh(this.coinRimGeo, this.coinRimMat));
    g.add(rim);

    if (this.coinFaceMat) {
      const front = this.markShared(new THREE.Mesh(this.coinCapGeo, this.coinFaceMat));
      front.position.z = 0.072;
      const back = this.markShared(new THREE.Mesh(this.coinCapGeo, this.coinFaceMat));
      back.position.z = -0.072;
      back.rotation.y = Math.PI;
      g.add(front, back);
    }
    return g;
  }

  private acquireCoin(x: number, baseY: number, phase: number): CoinItem {
    let item = this.coinPool.pop();
    if (!item) {
      const group = this.buildCoinMesh();
      this.pickupGroup.add(group);
      item = { x, y: baseY, baseY, collected: false, phase, group };
    } else {
      item.x = x;
      item.y = baseY;
      item.baseY = baseY;
      item.collected = false;
      item.phase = phase;
    }
    item.group.position.set(x, baseY, 0.1);
    item.group.visible = true;
    return item;
  }

  private buildFuelCanMesh(): THREE.Group {
    const g = new THREE.Group();
    const body = this.markShared(new THREE.Mesh(this.fuelBodyGeo, this.fuelRedMat));
    body.castShadow = !this.isSoftwareGl && this.preset.shadows;
    g.add(body);

    const handle = this.markShared(new THREE.Mesh(this.fuelHandleGeo, this.fuelRedMat));
    handle.position.set(0, 0.72, 0);
    g.add(handle);

    const cap = this.markShared(new THREE.Mesh(this.fuelCapGeo, this.fuelCapMat));
    cap.position.set(0.28, 0.68, 0);
    g.add(cap);

    if (this.fuelDecalMat) {
      const decal = this.markShared(new THREE.Mesh(this.fuelDecalGeo, this.fuelDecalMat));
      decal.position.z = 0.29;
      const decalBack = this.markShared(new THREE.Mesh(this.fuelDecalGeo, this.fuelDecalMat));
      decalBack.position.z = -0.29;
      decalBack.rotation.y = Math.PI;
      g.add(decal, decalBack);
    }

    const ring = this.markShared(new THREE.Mesh(this.fuelRingGeo, this.fuelRingMat));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.7;
    g.add(ring);

    return g;
  }

  private acquireFuelCan(x: number, baseY: number, phase: number): FuelItem {
    let item = this.fuelPool.pop();
    if (!item) {
      const group = this.buildFuelCanMesh();
      this.pickupGroup.add(group);
      item = { x, y: baseY, baseY, collected: false, phase, group };
    } else {
      item.x = x;
      item.y = baseY;
      item.baseY = baseY;
      item.collected = false;
      item.phase = phase;
    }
    item.group.position.set(x, baseY, 0.1);
    item.group.visible = true;
    return item;
  }

  private buildMilestoneMarker(meters: number): THREE.Group {
    const g = new THREE.Group();
    const x = meters;
    const y = getTerrainHeight(this.mapId, x);
    const pole = this.markShared(new THREE.Mesh(this.milestonePoleGeo, this.milestonePoleMat));
    pole.position.y = 1.6;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#06e0dc';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#071633';
    ctx.fillRect(8, 8, 240, 112);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 62px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${meters}m`, 128, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    this.milestoneTextures.push(tex);
    this.milestoneMats.push(mat);

    const flag = this.markShared(new THREE.Mesh(this.milestoneFlagGeo, mat));
    flag.position.set(0.6, 2.9, 0);

    g.add(pole, flag);
    g.position.set(x, y, -MAPS[this.mapId].roadHalfWidth - 0.15);
    return g;
  }

  private updateChunksAround(focusX: number): void {
    if (!this.roadMat || !this.cliffMat || !this.trimMat || !this.shoulderMat || !this.propAssets) return;
    const currentChunk = Math.floor(focusX / CHUNK_WIDTH);
    const minChunk = currentChunk - this.preset.chunksBehind;
    const maxChunk = currentChunk + this.preset.chunksAhead;
    const shadowsOn = !this.isSoftwareGl && this.preset.shadows;

    for (let i = minChunk; i <= maxChunk; i++) {
      if (!this.chunks.has(i)) {
        const chunk = buildTerrainChunk(
          this.mapId,
          i,
          this.roadMat,
          this.cliffMat,
          this.trimMat,
          this.shoulderMat,
          this.sharedZoneMats,
          this.preset.terrainSegments,
          shadowsOn,
        );
        // Mark terrain chunk meshes as using shared materials so unloading only disposes geometry
        chunk.group.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.userData.sharedMat = true;
          }
        });

        const map = MAPS[this.mapId];
        const halfW = map.roadHalfWidth;
        const finishX = LEVEL_LAYOUTS[this.mapId].finishX;
        const isUrban = this.mapId === 'night_city' || this.mapId === 'dlicom_world';
        const isNearSign = (x: number, pad = 10.5) => {
          if (Math.abs(x + 1.8) < 8.5) return true; // Start Gate clearance
          if (Math.abs(x - finishX) < 9.5) return true; // Finish Gate clearance
          return map.bannerPositions.some((bx) => Math.abs(x - bx) < pad);
        };

        const basePropCount = isUrban ? 3 : 6;
        const propCount = Math.max(2, Math.round(basePropCount * this.preset.propDensityScale));
        for (let p = 0; p < propCount; p++) {
          const px = i * CHUNK_WIDTH + ((p + 0.5) / propCount) * CHUNK_WIDTH + (seededRand(i * 13 + p) - 0.5) * 3.5;
          if (isNearSign(px, 10.5)) continue; // Never let trees/cacti/poles hide any DlicomApp banner!
          const pz = -halfW - 3.6 - seededRand(i * 7 + p * 3) * 4.8;
          const py = getBaseTerrainHeight(this.mapId, px) + (isUrban ? 0 : 0.45);
          chunk.group.add(this.buildBiomeProp(i, p, px, py, pz));
        }

        if (this.mapId === 'green_hills' || this.mapId === 'dark_forest' || this.mapId === 'jungle_escape') {
          const tuftCount = Math.round(11 * this.preset.propDensityScale);
          for (let t = 0; t < tuftCount; t++) {
            const tx = i * CHUNK_WIDTH + seededRand(i * 23 + t * 5) * CHUNK_WIDTH;
            const ty = getBaseTerrainHeight(this.mapId, tx);
            chunk.group.add(this.buildGrassTuft(tx, ty, -halfW - 0.35 - (t % 2) * 0.45));
          }
        }

        if (this.preset.tier !== 'low') {
          for (let rp = 0; rp < 3; rp++) {
            const rx = i * CHUNK_WIDTH + rp * 12 + 4;
            if (isNearSign(rx, 6.2)) continue;
            const ry = getBaseTerrainHeight(this.mapId, rx);
            const post = this.markShared(
              new THREE.Mesh(this.propAssets.postGeo, this.propAssets.postMat),
            );
            post.position.set(rx, ry + 0.48, -halfW - 0.15);
            chunk.group.add(post);
          }
        }

        const startM = Math.ceil((i * CHUNK_WIDTH) / 100) * 100;
        for (let m = Math.max(100, startM); m < Math.min(finishX - 20, (i + 1) * CHUNK_WIDTH); m += 100) {
          if (isNearSign(m, 8.5)) continue;
          chunk.group.add(this.buildMilestoneMarker(m));
        }

        this.chunks.set(i, chunk);
        this.chunkGroup.add(chunk.group);
      }
    }

    for (const [idx, chunk] of this.chunks.entries()) {
      if (idx < minChunk - 1 || idx > maxChunk + 1) {
        this.chunkGroup.remove(chunk.group);
        this.disposeChunkObject(chunk.group);
        this.chunks.delete(idx);
      }
    }
  }

  private spawnPickupsAhead(targetX: number): void {
    if (!this.coinFaceMat) return;
    const map = MAPS[this.mapId];
    const layout = LEVEL_LAYOUTS[this.mapId];
    const maxAllowedX = layout.finishX - 8;
    const cappedTarget = Math.min(targetX, maxAllowedX);

    while (this.spawnedCoinMaxX < cappedTarget) {
      const clusterStart = this.spawnedCoinMaxX + map.coinClusterSpacing + Math.random() * 5;
      if (clusterStart >= maxAllowedX) {
        this.spawnedCoinMaxX = maxAllowedX;
        break;
      }
      const count = 4 + Math.floor(Math.random() * 3);
      const spacing = 3.0;

      for (let i = 0; i < count; i++) {
        const cx = clusterStart + i * spacing;
        if (cx >= maxAllowedX) break;
        const groundY = getBaseTerrainHeight(this.mapId, cx);
        const arcBoost = Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 1.1;
        const baseY = groundY + 1.95 + arcBoost;
        this.coins.push(this.acquireCoin(cx, baseY, i * 0.42));
      }

      this.spawnedCoinMaxX = clusterStart + count * spacing;
    }

    while (this.nextFuelX < cappedTarget) {
      let fx = this.nextFuelX;
      const hitGap = layout.gaps.find((g) => fx > g.startX - 4 && fx < g.endX + 4);
      if (hitGap) fx = hitGap.endX + 6;
      if (fx >= maxAllowedX) {
        this.nextFuelX = maxAllowedX + 20;
        break;
      }
      const groundY = getBaseTerrainHeight(this.mapId, fx);
      const baseY = groundY + 1.9;
      this.fuelCans.push(this.acquireFuelCan(fx, baseY, fx * 0.1));
      this.nextFuelX = fx + map.fuelSpacing;
    }

    const cullX = this.physics.x - 50;
    if (this.coins.length > 0) {
      let write = 0;
      for (let i = 0; i < this.coins.length; i++) {
        const c = this.coins[i];
        if (c.x < cullX) {
          c.group.visible = false;
          this.coinPool.push(c);
        } else {
          this.coins[write++] = c;
        }
      }
      this.coins.length = write;
    }
    if (this.fuelCans.length > 0) {
      let write = 0;
      for (let i = 0; i < this.fuelCans.length; i++) {
        const f = this.fuelCans[i];
        if (f.x < cullX) {
          f.group.visible = false;
          this.fuelPool.push(f);
        } else {
          this.fuelCans[write++] = f;
        }
      }
      this.fuelCans.length = write;
    }
  }

  private syncVehicleMesh(): void {
    if (!this.vehicleRig) return;
    const rig = this.vehicleRig;
    const p = this.physics;

    const bounceY =
      this.garageBounce > 0
        ? Math.sin(this.garageBounce * Math.PI * 3) * 0.25 * this.garageBounce
        : 0;

    rig.root.position.set(p.x, p.y + bounceY, 0);
    rig.root.rotation.z = p.angle;

    const rearLocalY = rig.rearMountLocalY - (rig.restHeight - p.rearCompression);
    const frontLocalY = rig.frontMountLocalY - (rig.restHeight - p.frontCompression);

    for (const rw of rig.rearWheelMeshes) {
      rw.position.y = rearLocalY;
      rw.rotation.z = p.rearWheelAngle;
    }
    for (const fw of rig.frontWheelMeshes) {
      fw.position.y = frontLocalY;
      fw.rotation.z = p.frontWheelAngle;
    }

    // Compress helical 3D coilover springs realistically
    for (const rs of rig.rearStruts) {
      const len = Math.max(0.28, rig.rearMountLocalY - rearLocalY);
      rs.scale.y = len;
      rs.position.y = rig.rearMountLocalY - len * 0.5;
    }
    for (const fs of rig.frontStruts) {
      const len = Math.max(0.28, rig.frontMountLocalY - frontLocalY);
      fs.scale.y = len;
      fs.position.y = rig.frontMountLocalY - len * 0.5;
    }

    // Brighten brake lights when braking
    const brakeGlow = this.input.brake && this.screen === 'playing' ? 3.2 : 0.85;
    for (const bMat of rig.brakeLightMats) {
      bMat.emissiveIntensity = brakeGlow;
    }

    // Animate 3D Steering Wheel + BOTH Mascot Hands physically gripping the turning wheel rim!
    if (rig.steeringWheelPivot) {
      const targetSteer =
        this.screen === 'playing'
          ? (this.input.gas ? 0.38 : this.input.brake ? -0.34 : 0) +
            Math.sin(p.x * 0.25 + this.elapsed * 2.2) * Math.min(0.32, Math.abs(p.vx) * 0.02) +
            (p.frontCompression - p.rearCompression) * 0.45
          : Math.sin(this.elapsed * 0.9) * 0.16;

      _steeringAngleCurrent.val = THREE.MathUtils.lerp(
        _steeringAngleCurrent.val,
        THREE.MathUtils.clamp(targetSteer, -0.78, 0.78),
        0.16,
      );

      if (this.vehicleId === 'dlicom_moto') {
        rig.steeringWheelPivot.rotation.y = _steeringAngleCurrent.val * 0.35;
      } else {
        rig.steeringWheelPivot.rotation.z = _steeringAngleCurrent.val;
      }

      rig.root.updateMatrixWorld(true);

      if (rig.leftArmGroup && rig.rightArmGroup && rig.leftGripLocal && rig.rightGripLocal) {
        const updateArmToGrip = (
          arm: THREE.Group,
          shoulderLocal: THREE.Vector3,
          gripLocalOnWheel: THREE.Vector3,
        ) => {
          _gripWorld.copy(gripLocalOnWheel);
          rig.steeringWheelPivot!.localToWorld(_gripWorld);
          rig.bodyGroup.worldToLocal(_gripWorld);

          arm.position.copy(shoulderLocal);
          _armDir.subVectors(_gripWorld, shoulderLocal);
          const dist = Math.max(0.15, _armDir.length());
          _armDir.normalize();
          arm.quaternion.setFromUnitVectors(_upAxis, _armDir);
          arm.scale.set(1, dist, 1);
        };

        updateArmToGrip(rig.leftArmGroup, rig.leftShoulderWorldLocal, rig.leftGripLocal);
        updateArmToGrip(rig.rightArmGroup, rig.rightShoulderWorldLocal, rig.rightGripLocal);
      }
    }

    // Subtle expressive mascot lean
    const leanTarget =
      this.screen === 'playing'
        ? this.input.gas
          ? 0.09
          : this.input.brake
            ? -0.11
            : 0
        : Math.sin(this.elapsed * 1.8) * 0.025;
    rig.mascotPivot.rotation.z = THREE.MathUtils.lerp(rig.mascotPivot.rotation.z, leanTarget, 0.16);

    const groundY = getTerrainHeight(this.mapId, p.x);
    const heightAbove = Math.max(0, p.y - groundY - rig.wheelRadius * 0.8);
    rig.contactShadow.position.set(p.x, groundY + 0.04, 0);
    const shadowScale = Math.max(0.45, 1 - heightAbove * 0.075);
    rig.contactShadow.scale.setScalar(shadowScale);
    (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.1,
      0.62 - heightAbove * 0.07,
    );

    // Keep sun shadow frustum & atmospheric sun disc tracking player smoothly
    this.sunLight.position.set(p.x + 24, p.y + 38, 22);
    this.sunLight.target.position.set(p.x, p.y, 0);
    this.skyMesh.position.set(p.x, p.y, 0);
    this.sunDiscGroup.position.set(p.x + 68, p.y + 42, -135);
  }

  private checkPickups(): void {
    const px = this.physics.x;
    const py = this.physics.y;
    const collectRadiusSq = 2.8 * 2.8;
    const coinVal = MAPS[this.mapId].coinValue;

    for (const coin of this.coins) {
      if (coin.collected) continue;
      const dx = coin.x - px;
      const dy = coin.y - py;
      if (dx * dx + dy * dy <= collectRadiusSq) {
        coin.collected = true;
        coin.group.visible = false;
        this.runCoins += coinVal;
        this.totalCoins += coinVal;
        this.callbacks.onCoinsEarned(coinVal);
        gameAudio.playCoin();

        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          this.spawnParticle(
            coin.x,
            coin.y,
            0.2,
            Math.cos(a) * 3.8 + this.physics.vx * 0.2,
            Math.sin(a) * 3.8 + 2.2,
            (Math.random() - 0.5) * 2.2,
            i % 2 === 0 ? 0xfbbf24 : 0x06e0dc,
            0.62,
            0.38,
          );
        }
      }
    }

    for (const can of this.fuelCans) {
      if (can.collected) continue;
      const dx = can.x - px;
      const dy = can.y - py;
      if (dx * dx + dy * dy <= 3.0 * 3.0) {
        can.collected = true;
        can.group.visible = false;
        this.physics.fuel = this.physics.maxFuel;
        this.physics.outOfFuelTimer = 0;
        this.lowFuelAnnounced = false;
        gameAudio.playFuel();
        this.showBanner('FUEL FULL!', 'emerald', 'Tank replenished', 1.4);

        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this.spawnParticle(
            can.x,
            can.y,
            0.25,
            Math.cos(a) * 3.5,
            Math.sin(a) * 3.5 + 2.5,
            (Math.random() - 0.5) * 2,
            i % 2 === 0 ? 0xef4444 : 0xfef08a,
            0.78,
            0.46,
          );
        }
      }
    }
  }

  private pushHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 70) return;
    this.lastHudPush = now;

    if (this.activeBanner && this.elapsed >= this.bannerExpiry) {
      this.activeBanner = null;
    }

    this.callbacks.onHudUpdate({
      distance: Math.max(0, Math.floor(this.physics.maxDistanceX)),
      finishDistance: LEVEL_LAYOUTS[this.mapId].finishX,
      bestDistance: Math.max(this.bestDistance, Math.floor(this.physics.maxDistanceX)),
      fuel: this.physics.fuel,
      maxFuel: this.physics.maxFuel,
      runCoins: this.runCoins,
      totalCoins: this.totalCoins,
      speedKmh: Math.round(Math.abs(this.physics.vx) * 3.6),
      rpmRatio: this.physics.rpmRatio,
      flips: this.physics.flipsCompleted,
      airTime: this.physics.airTime,
      runTime: this.physics.runTime,
      surfaceTag: this.physics.surfaceTag,
      gameOverReason: this.gameOverReason,
      isNewRecord: this.isNewRecord,
      banner: this.activeBanner,
      outOfFuelTimer: this.physics.outOfFuelTimer,
    });
  }

  private computeDesiredCamera(outPos: THREE.Vector3, outLook: THREE.Vector3): void {
    const p = this.physics;
    const aspect = Math.max(0.45, this.camera.aspect);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad * 0.5) * aspect);

    if (this.screen === 'garage') {
      const spanW = this.vehicleId === 'dlicom_crawler' ? 11.2 : 9.4;
      const distByW = (spanW * 0.5) / Math.tan(hFovRad * 0.5);
      const distByH = 4.6 / Math.tan(vFovRad * 0.5);
      const dist = Math.max(8.2, Math.max(distByW, distByH));
      const angle = 0.42 + Math.sin(this.garageOrbitAngle) * 0.22;
      outPos.set(
        p.x + Math.sin(angle) * dist,
        p.y + 1.4,
        Math.cos(angle) * dist,
      );
      // Offset look slightly downward so vehicle sits clearly ABOVE the bottom garage dock
      outLook.set(p.x, p.y - 0.65, 0);
      return;
    }

    if (this.screen === 'menu' || this.screen === 'levels') {
      const spanW = 14.6;
      const distByW = (spanW * 0.5) / Math.tan(hFovRad * 0.5);
      const distByH = 5.6 / Math.tan(vFovRad * 0.5);
      const dist = Math.max(12.2, Math.min(34, Math.max(distByW, distByH)));
      outPos.set(
        p.x + 1.2 + Math.sin(this.elapsed * 0.28) * 0.45,
        p.y + 2.1,
        dist,
      );
      // Frame vehicle clearly in center-upper band above bottom menu dock
      outLook.set(p.x + 0.9, p.y + 0.1, 0);
      return;
    }

    // Gameplay chase camera (~40% closer than before):
    // Shows the complete 4x4 Jeep, both wheels, mascot, animated steering wheel & door logo
    // sharply up close, while still maintaining generous road view ahead and aspect-aware fit!
    const speedNorm = Math.min(1, Math.abs(p.vx) / 26);
    const airLift = Math.min(3.8, p.airTime * 1.45);

    const desiredVisibleWidth = 15.6 + speedNorm * 4.8;
    const desiredVisibleHeight = 8.9 + airLift * 0.85;
    const distByWidth = (desiredVisibleWidth * 0.5) / Math.tan(hFovRad * 0.5);
    const distByHeight = (desiredVisibleHeight * 0.5) / Math.tan(vFovRad * 0.5);
    const zoomZ = Math.max(12.8, Math.min(34, Math.max(distByWidth, distByHeight)));

    // Vehicle sits comfortably ~34% from left edge — never cropped behind, clear view ahead!
    const lookAhead = desiredVisibleWidth * 0.16;
    const targetX = p.x + lookAhead;
    // Slight negative Y offset keeps vehicle cleanly in middle-upper zone above Brake/Gas pedals
    const targetY = p.y - 0.18 + airLift * 0.2;

    outPos.set(targetX, targetY + 1.9, zoomZ);
    outLook.set(targetX, targetY + 0.25, 0);
  }

  private snapCameraImmediate(): void {
    this.computeDesiredCamera(this.camPosCurrent, this.camLookCurrent);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;

    // Schedule next tick first so tab-hidden early exit resumes cleanly
    const scheduleNext = () => {
      if (this.isSoftwareGl) {
        this.afterDraw(this.tick);
      } else {
        this.frameId = requestAnimationFrame(this.tick);
      }
    };

    // Pause CPU/GPU work completely when the browser tab or app is backgrounded
    if (this.isTabHidden) {
      if (this.isSoftwareGl) {
        this.frameId = window.setTimeout(this.tick, 250);
      } else {
        this.frameId = requestAnimationFrame(this.tick);
      }
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const isModalIdle =
      this.screen === 'paused' ||
      this.screen === 'levels' ||
      this.screen === 'complete' ||
      this.screen === 'gameover';

    if (isModalIdle && this.settleTimer <= 0 && !this.dirtyStaticRender) {
      if (this.isSoftwareGl) {
        this.frameId = window.setTimeout(this.tick, 120);
      } else {
        this.frameId = requestAnimationFrame(this.tick);
      }
      return;
    }

    if (this.settleTimer > 0) {
      this.settleTimer = Math.max(0, this.settleTimer - dt);
    }

    this.elapsed += dt;

    if (this.garageBounce > 0) {
      this.garageBounce = Math.max(0, this.garageBounce - dt * 1.9);
    }
    if (this.screen === 'garage') {
      this.garageOrbitAngle += dt * 0.25;
    }

    if (this.screen === 'playing') {
      // Adaptive Auto FPS governor for Android devices — steps down cleanly without interrupting gameplay
      if (this.graphicsQuality === 'auto' && !this.isSoftwareGl && this.preset.tier !== 'low') {
        if (this.fpsCheckCooldown > 0) {
          this.fpsCheckCooldown -= dt;
        } else {
          this.fpsAccumTime += rawDt;
          this.fpsFrames += 1;
          if (this.fpsAccumTime >= 2.2) {
            const avgFps = this.fpsFrames / this.fpsAccumTime;
            this.fpsAccumTime = 0;
            this.fpsFrames = 0;
            if (avgFps < 40) {
              const nextTier = stepDownTier(this.preset.tier);
              if (nextTier !== this.preset.tier) {
                this.autoOverrideTier = nextTier;
                const nextPreset = resolveGraphicsPreset('auto', false, nextTier);
                this.applyGraphicsPresetLive(nextPreset, false);
              }
            }
          }
        }
      }

      const events = stepVehiclePhysics(
        this.physics,
        this.mapId,
        this.vehicleId,
        this.upgrades,
        this.input,
        dt,
        true,
        this.cachedStats,
        this.preset.physicsSubsteps,
        this.stepEventsTmp,
      );

      gameAudio.setEngineState(
        this.physics.rpmRatio,
        this.input.gas && this.physics.fuel > 0,
        !this.physics.headCrashed && !this.physics.outOfFuel,
      );

      this.updateChunksAround(this.physics.x);
      this.spawnPickupsAhead(this.physics.x + (this.preset.tier === 'low' ? 120 : 150));
      this.checkPickups();

      // Exhaust & gravel roost particles (scaled lightly on low tier)
      const emitScale = this.preset.tier === 'low' ? 0.5 : this.preset.tier === 'balanced' ? 0.78 : 1.0;
      if (this.vehicleRig && (this.input.gas || this.input.brake) && this.physics.fuel > 0) {
        if (Math.random() < (this.input.gas ? 0.6 : 0.22) * emitScale) {
          _exhaustWorld.copy(this.vehicleRig.exhaustLocal);
          _tmpQuat.setFromAxisAngle(_zAxis, this.physics.angle);
          _exhaustWorld.applyQuaternion(_tmpQuat);
          this.spawnParticle(
            this.physics.x + _exhaustWorld.x,
            this.physics.y + _exhaustWorld.y,
            _exhaustWorld.z,
            -this.physics.vx * 0.22 - 1.6,
            1.3 + Math.random() * 1.2,
            (Math.random() - 0.5) * 0.7,
            this.mapId === 'night_city' || this.mapId === 'dlicom_world' ? 0x38bdf8 : 0xdbe2ea,
            0.62,
            0.42,
          );
        }
        if (this.physics.rearGrounded && Math.abs(this.physics.vx) > 2 && Math.random() < 0.7 * emitScale) {
          const dustY = getTerrainHeight(this.mapId, this.physics.x - 1.4);
          this.spawnParticle(
            this.physics.x - 1.4,
            dustY + 0.16,
            (Math.random() - 0.5) * 1.5,
            -this.physics.vx * 0.32 - Math.random() * 2.5,
            1.8 + Math.random() * 2.2,
            (Math.random() - 0.5) * 1.2,
            MAPS[this.mapId].dustColor,
            0.72,
            0.48,
          );
        }
      }

      if (events.landedHard > 0.15) {
        gameAudio.playLanding(events.landedHard);
        // Smooth physical landing dip instead of harsh random screen shaking
        this.landingDip = Math.min(0.45, Math.max(this.landingDip, events.landedHard * 0.34));
      }
      if (events.flipped) {
        this.runCoins += FLIP_REWARD_COINS;
        this.totalCoins += FLIP_REWARD_COINS;
        this.callbacks.onCoinsEarned(FLIP_REWARD_COINS);
        this.callbacks.onFlipCompleted();
        gameAudio.playFlip();
        this.showBanner(
          events.flipped === 'backflip' ? 'BACKFLIP!' : 'FRONTFLIP!',
          'gold',
          `+${FLIP_REWARD_COINS} Coins`,
          1.8,
        );
      }

      const distM = Math.floor(this.physics.maxDistanceX);
      if (this.bestDistance > 0 && distM > this.bestDistance && !this.recordAnnounced && !events.finished) {
        this.recordAnnounced = true;
        this.isNewRecord = true;
        this.showBanner('NEW BEST!', 'cyan', `${distM}m and counting`, 1.8);
      }

      if (this.physics.fuel / this.physics.maxFuel < 0.24 && !this.lowFuelAnnounced) {
        this.lowFuelAnnounced = true;
        this.showBanner('LOW FUEL', 'red', 'Find a red jerry can', 1.6);
      }

      if (events.finished) {
        const finalDist = LEVEL_LAYOUTS[this.mapId].finishX;
        const bonusCoins = MAPS[this.mapId].completionBonus;
        const newRec = finalDist > this.bestDistance;
        this.isNewRecord = newRec;
        if (newRec) this.bestDistance = finalDist;
        this.totalCoins += bonusCoins;
        this.screen = 'complete';
        this.settleTimer = 1.25;
        this.input.gas = false;
        this.input.brake = false;
        gameAudio.setEngineState(0, false, false);
        gameAudio.playLevelComplete();

        const confettiCount = this.preset.tier === 'low' ? 14 : 24;
        for (let i = 0; i < confettiCount; i++) {
          const a = (i / confettiCount) * Math.PI * 2;
          this.spawnParticle(
            this.physics.x,
            this.physics.y + 1.8,
            (Math.random() - 0.5) * 1.4,
            Math.cos(a) * (4.5 + Math.random() * 2.5),
            Math.sin(a) * 4.5 + 5.2,
            (Math.random() - 0.5) * 3.0,
            i % 3 === 0 ? 0xd4af37 : i % 3 === 1 ? 0x06e0dc : 0x34d399,
            0.85,
            0.95,
          );
        }

        this.callbacks.onCoinsEarned(bonusCoins);
        this.callbacks.onLevelCompleted({
          distance: finalDist,
          runCoins: this.runCoins,
          bonusCoins,
          flips: this.physics.flipsCompleted,
          runTime: this.physics.runTime,
          isNewRecord: newRec,
        });
        this.pushHud(true);
      } else if (events.crashed || events.ranOutOfFuel) {
        const finalDist = Math.max(0, Math.floor(this.physics.maxDistanceX));
        const newRec = finalDist > this.bestDistance;
        this.isNewRecord = newRec;
        if (newRec) this.bestDistance = finalDist;
        this.gameOverReason = events.hazardCrash ? events.hazardCrash : events.crashed ? 'crash' : 'fuel';
        this.screen = 'gameover';
        this.settleTimer = 0.6;
        this.input.gas = false;
        this.input.brake = false;
        this.landingDip = events.crashed ? 0.36 : 0.1;
        gameAudio.setEngineState(0, false, false);
        if (events.crashed) gameAudio.playCrash();
        this.callbacks.onRunEnded({
          reason: this.gameOverReason,
          distance: finalDist,
          runCoins: this.runCoins,
          flips: this.physics.flipsCompleted,
          isNewRecord: newRec,
        });
        this.pushHud(true);
      } else {
        this.pushHud(false);
      }
    }

    // Animate spinning 3D Dlicom coins & bobbing fuel cans only during active play/menu
    if (this.screen === 'playing' || this.screen === 'menu') {
      for (let i = 0; i < this.coins.length; i++) {
        const coin = this.coins[i];
        if (coin.collected) continue;
        coin.group.rotation.y = this.elapsed * 2.1 + coin.phase;
        coin.y = coin.baseY + Math.sin(this.elapsed * 2.9 + coin.phase) * 0.2;
        coin.group.position.y = coin.y;
      }
      for (let i = 0; i < this.fuelCans.length; i++) {
        const can = this.fuelCans[i];
        if (can.collected) continue;
        can.group.rotation.y = Math.sin(this.elapsed * 1.5 + can.phase) * 0.35;
        can.y = can.baseY + Math.sin(this.elapsed * 2.6 + can.phase) * 0.2;
        can.group.position.y = can.y;
      }
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 7.0 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = p.life / p.maxLife;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.scale.setScalar(p.scale * (1 - t * 0.65));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.88 * (1 - t);
    }

    if (!isModalIdle || this.dirtyStaticRender) {
      this.syncVehicleMesh();
    }

    // Silky smooth damped chase camera (zero harsh random shaking!)
    this.computeDesiredCamera(_camTargetPos, _camLookTarget);
    const dampLambda = this.screen === 'playing' ? 6.2 : 3.6;
    this.camPosCurrent.x = THREE.MathUtils.damp(this.camPosCurrent.x, _camTargetPos.x, dampLambda, dt);
    this.camPosCurrent.y = THREE.MathUtils.damp(this.camPosCurrent.y, _camTargetPos.y, dampLambda, dt);
    this.camPosCurrent.z = THREE.MathUtils.damp(this.camPosCurrent.z, _camTargetPos.z, dampLambda, dt);

    this.camLookCurrent.x = THREE.MathUtils.damp(this.camLookCurrent.x, _camLookTarget.x, dampLambda + 1.5, dt);
    this.camLookCurrent.y = THREE.MathUtils.damp(this.camLookCurrent.y, _camLookTarget.y, dampLambda + 1.5, dt);
    this.camLookCurrent.z = THREE.MathUtils.damp(this.camLookCurrent.z, _camLookTarget.z, dampLambda + 1.5, dt);

    if (this.landingDip > 0.001) {
      this.landingDip *= Math.exp(-dt * 9.5);
    } else {
      this.landingDip = 0;
    }

    this.camera.position.set(
      this.camPosCurrent.x,
      this.camPosCurrent.y - this.landingDip,
      this.camPosCurrent.z,
    );
    this.camera.lookAt(
      this.camLookCurrent.x,
      this.camLookCurrent.y - this.landingDip * 0.5,
      this.camLookCurrent.z,
    );
    this.camera.updateMatrixWorld();

    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }
    this.updateProjectedSigns();
    this.dirtyStaticRender = false;

    scheduleNext();
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    gameAudio.setEngineState(0, false, false);

    this.clearChunksAndPickups();
    this.clearGroupDisposing(this.backdropGroup);
    this.propAssets?.dispose();
    this.propAssets = null;
    this.sharedZoneMats.dispose();

    // Dispose pooled pickup meshes & shared pickup assets
    this.coinPool.length = 0;
    this.fuelPool.length = 0;
    this.pickupGroup.clear();
    this.coinRimGeo.dispose();
    this.coinCapGeo.dispose();
    this.coinRimMat.dispose();
    this.coinFaceMat?.dispose();
    this.fuelBodyGeo.dispose();
    this.fuelHandleGeo.dispose();
    this.fuelCapGeo.dispose();
    this.fuelDecalGeo.dispose();
    this.fuelRingGeo.dispose();
    this.fuelRedMat.dispose();
    this.fuelCapMat.dispose();
    this.fuelRingMat.dispose();
    this.fuelDecalMat?.dispose();

    this.milestonePoleGeo.dispose();
    this.milestoneFlagGeo.dispose();
    this.milestonePoleMat.dispose();

    // Dispose particle pool
    if (this.particles.length > 0) {
      this.particles[0].mesh.geometry.dispose();
      for (const p of this.particles) {
        (p.mesh.material as THREE.Material).dispose();
      }
      this.particles.length = 0;
    }

    // Dispose sky dome & sun disc
    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;
    skyMat.map?.dispose();
    skyMat.dispose();
    this.skyMesh.geometry.dispose();
    this.sunDiscGroup.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        (o as THREE.Mesh).geometry.dispose();
        const m = (o as THREE.Mesh).material;
        if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
        else m.dispose();
      }
    });

    this.sunLight.shadow.map?.dispose();
    this.scene.environment?.dispose();
    this.scene.environment = null;

    this.vehicleRig?.dispose();
    this.roadMat?.dispose();
    this.shoulderMat?.dispose();
    this.cliffMat?.dispose();
    this.trimMat?.dispose();
    this.roadTex?.dispose();
    this.roadBump?.dispose();
    this.cliffTex?.dispose();
    this.cliffBump?.dispose();
    this.renderer.dispose();
    if (this.signOverlayEl.parentNode === this.container) {
      this.container.removeChild(this.signOverlayEl);
    }
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
