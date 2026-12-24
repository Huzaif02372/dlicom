import * as THREE from 'three';
import { LoadedGameAssets } from './assets';
import { VEHICLES } from './config';
import { UpgradeLevels, VehicleId } from './types';

export interface VehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  mascotPivot: THREE.Group;
  steeringWheelPivot: THREE.Group | null;
  leftArmGroup: THREE.Group | null;
  rightArmGroup: THREE.Group | null;
  leftGripLocal: THREE.Vector3 | null;
  rightGripLocal: THREE.Vector3 | null;
  leftShoulderWorldLocal: THREE.Vector3;
  rightShoulderWorldLocal: THREE.Vector3;
  rearWheelMeshes: THREE.Group[];
  frontWheelMeshes: THREE.Group[];
  rearStruts: THREE.Group[];
  frontStruts: THREE.Group[];
  brakeLightMats: THREE.MeshStandardMaterial[];
  rearMountLocalY: number;
  frontMountLocalY: number;
  wheelbase: number;
  wheelRadius: number;
  restHeight: number;
  exhaustLocal: THREE.Vector3;
  contactShadow: THREE.Mesh;
  dispose: () => void;
}

const _instDummy = new THREE.Object3D();

/**
 * Builds a realistic matte-black knobby 4x4 off-road tire with deep tread lugs,
 * dark metallic 5-spoke concave wheel, subtle brushed-gold beadlock ring,
 * instanced bolts/lugs (drastically fewer draw calls on Android!),
 * ventilated brake rotor, and caliper.
 */
function buildRealisticWheel(
  radius: number,
  width: number,
  accentHex: string,
  treadCount: number,
): THREE.Group {
  const wheel = new THREE.Group();

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x121417,
    roughness: 0.94,
    metalness: 0.04,
  });
  const sidewallMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e23,
    roughness: 0.86,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    roughness: 0.28,
    metalness: 0.86,
  });
  const beadlockMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.3,
    metalness: 0.82,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.35,
    metalness: 0.88,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.36,
    metalness: 0.45,
  });

  // Tire carcass
  const tireGeo = new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, width, 24);
  tireGeo.rotateX(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, rubberMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  // Sculpted tire sidewalls
  const wallGeo = new THREE.TorusGeometry(radius * 0.75, radius * 0.21, 8, 22);
  const wallFront = new THREE.Mesh(wallGeo, sidewallMat);
  wallFront.position.z = width * 0.36;
  const wallBack = wallFront.clone();
  wallBack.position.z = -width * 0.36;
  wheel.add(wallFront, wallBack);

  // Instanced alternating rugged off-road mud-terrain lugs (1 draw call instead of 28!)
  const lugGeo = new THREE.BoxGeometry(radius * 0.22, radius * 0.115, width * 0.45);
  const lugInst = new THREE.InstancedMesh(lugGeo, rubberMat, treadCount * 2);
  let li = 0;
  for (let i = 0; i < treadCount; i++) {
    const a = (i / treadCount) * Math.PI * 2;
    const zSign = i % 2 === 0 ? 0.24 : -0.24;
    const px = Math.cos(a) * (radius * 0.97);
    const py = Math.sin(a) * (radius * 0.97);

    _instDummy.position.set(px, py, width * zSign);
    _instDummy.rotation.set(i % 2 === 0 ? 0.18 : -0.18, 0, a + Math.PI / 2);
    _instDummy.scale.setScalar(1);
    _instDummy.updateMatrix();
    lugInst.setMatrixAt(li++, _instDummy.matrix);

    _instDummy.position.set(px, py, -width * zSign);
    _instDummy.rotation.set(i % 2 === 0 ? -0.18 : 0.18, 0, a + Math.PI / 2);
    _instDummy.updateMatrix();
    lugInst.setMatrixAt(li++, _instDummy.matrix);
  }
  lugInst.instanceMatrix.needsUpdate = true;
  lugInst.computeBoundingSphere();
  wheel.add(lugInst);

  // Deep-dish dark barrel
  const barrelGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.88, 18);
  barrelGeo.rotateX(Math.PI / 2);
  wheel.add(
    new THREE.Mesh(
      barrelGeo,
      new THREE.MeshStandardMaterial({ color: 0x0e1013, roughness: 0.38, metalness: 0.82 }),
    ),
  );

  // Subtle brushed-gold beadlock ring
  const beadGeo = new THREE.TorusGeometry(radius * 0.545, radius * 0.048, 8, 20);
  const beadF = new THREE.Mesh(beadGeo, beadlockMat);
  beadF.position.z = width * 0.45;
  const beadB = beadF.clone();
  beadB.position.z = -width * 0.45;
  wheel.add(beadF, beadB);

  // Instanced machined bolt heads around beadlock rings (1 draw call instead of 20!)
  const boltGeo = new THREE.CylinderGeometry(radius * 0.025, radius * 0.025, width * 0.05, 6);
  boltGeo.rotateX(Math.PI / 2);
  const boltMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.22, metalness: 0.92 });
  const boltInst = new THREE.InstancedMesh(boltGeo, boltMat, 20);
  let bi = 0;
  for (let b = 0; b < 10; b++) {
    const a = (b / 10) * Math.PI * 2;
    const bx = Math.cos(a) * radius * 0.545;
    const by = Math.sin(a) * radius * 0.545;
    _instDummy.position.set(bx, by, width * 0.49);
    _instDummy.rotation.set(0, 0, 0);
    _instDummy.scale.setScalar(1);
    _instDummy.updateMatrix();
    boltInst.setMatrixAt(bi++, _instDummy.matrix);

    _instDummy.position.set(bx, by, -width * 0.49);
    _instDummy.updateMatrix();
    boltInst.setMatrixAt(bi++, _instDummy.matrix);
  }
  boltInst.instanceMatrix.needsUpdate = true;
  boltInst.computeBoundingSphere();
  wheel.add(boltInst);

  // 5 machined dark-gunmetal spokes (instanced: 1 draw call instead of 10!)
  const spokeGeo = new THREE.BoxGeometry(radius * 0.14, radius * 0.54, width * 0.13);
  const spokeInst = new THREE.InstancedMesh(spokeGeo, rimMat, 10);
  let si = 0;
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const sx = Math.cos(a) * radius * 0.27;
    const sy = Math.sin(a) * radius * 0.27;
    _instDummy.position.set(sx, sy, width * 0.42);
    _instDummy.rotation.set(0, 0, a - Math.PI / 2);
    _instDummy.scale.setScalar(1);
    _instDummy.updateMatrix();
    spokeInst.setMatrixAt(si++, _instDummy.matrix);

    _instDummy.position.set(sx, sy, -width * 0.42);
    _instDummy.updateMatrix();
    spokeInst.setMatrixAt(si++, _instDummy.matrix);
  }
  spokeInst.instanceMatrix.needsUpdate = true;
  spokeInst.computeBoundingSphere();
  wheel.add(spokeInst);

  // Ventilated brake rotor & dark crimson caliper
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.38, radius * 0.38, width * 0.9, 16);
  rotorGeo.rotateX(Math.PI / 2);
  wheel.add(new THREE.Mesh(rotorGeo, rotorMat));

  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 0.2, radius * 0.26, width * 0.16),
    caliperMat,
  );
  caliper.position.set(-radius * 0.28, radius * 0.16, width * 0.34);
  wheel.add(caliper);

  // Gold-accented center locknut hub
  const hubGeo = new THREE.CylinderGeometry(radius * 0.17, radius * 0.2, width * 1.05, 12);
  hubGeo.rotateX(Math.PI / 2);
  wheel.add(new THREE.Mesh(hubGeo, beadlockMat));

  return wheel;
}

/**
 * Real helical 3D coil-over suspension shock absorber with telescoping chrome shaft
 * and TubeGeometry coil spring that compresses live on bumps and landings.
 */
function buildCoiloverStrut(springColor: number): THREE.Group {
  const g = new THREE.Group();

  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.95,
    roughness: 0.16,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e2228,
    metalness: 0.78,
    roughness: 0.34,
  });
  const springMat = new THREE.MeshStandardMaterial({
    color: springColor,
    metalness: 0.72,
    roughness: 0.28,
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 1, 10), shaftMat);
  g.add(shaft);

  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.48, 12), bodyMat);
  sleeve.position.y = 0.24;
  g.add(sleeve);

  const coilPoints: THREE.Vector3[] = [];
  const turns = 5;
  const segs = 40;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = t * turns * Math.PI * 2;
    coilPoints.push(
      new THREE.Vector3(Math.cos(angle) * 0.118, 0.44 - t * 0.88, Math.sin(angle) * 0.118),
    );
  }
  const coilGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPoints), 44, 0.023, 6, false);
  g.add(new THREE.Mesh(coilGeo, springMat));

  return g;
}

/**
 * Builds a proper realistic 3-spoke leather-wrapped 3D steering wheel with grip bolsters,
 * dark brushed metal spokes, and subtle gold center horn ring.
 */
function buildRealisticSteeringWheel(): THREE.Group {
  const wheelPivot = new THREE.Group();

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x121417,
    roughness: 0.72,
    metalness: 0.12,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.28,
    metalness: 0.88,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.25,
    metalness: 0.88,
  });

  // Outer leather rim (radius 0.24m so it reads boldly inside the 4x4 cabin)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.036, 10, 26), leatherMat);
  wheelPivot.add(rim);

  // Subtle gold top-center motorsport stripe on steering rim
  const stripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.039, 8, 6, 0.26),
    goldMat,
  );
  stripe.rotation.z = Math.PI * 0.5 - 0.13;
  wheelPivot.add(stripe);

  // 3 brushed metallic spokes (left, right, bottom)
  const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.028), metalMat);
  spokeL.position.set(-0.11, -0.01, 0);
  const spokeR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.028), metalMat);
  spokeR.position.set(0.11, -0.01, 0);
  const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.22, 0.028), metalMat);
  spokeB.position.set(0, -0.11, 0);
  wheelPivot.add(spokeL, spokeR, spokeB);

  // Center horn boss + gold accent ring
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.055, 16), leatherMat);
  boss.rotation.x = Math.PI / 2;
  const bossRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 8, 18), goldMat);
  bossRing.position.z = 0.03;
  wheelPivot.add(boss, bossRing);

  return wheelPivot;
}

/**
 * Builds an articulated 3D mascot driving arm (teal sleeve matching the uploaded mascot's
 * cloak + dark tactical driving glove) whose length and orientation dynamically track
 * from the mascot's shoulder to the exact grip point on the turning steering wheel rim!
 */
function buildMascotArm(): THREE.Group {
  const g = new THREE.Group();
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x0ea59a,
    roughness: 0.62,
    metalness: 0.08,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.72,
    metalness: 0.15,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x1c2026,
    roughness: 0.68,
    metalness: 0.1,
  });

  // Unit-length arm segment along +Y from 0 to 1 (scaled/oriented dynamically each frame)
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.84, 10), sleeveMat);
  sleeve.position.y = 0.42;
  g.add(sleeve);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.12, 10), cuffMat);
  cuff.position.y = 0.86;
  g.add(cuff);

  // Rounded gloved hand gripping the wheel rim
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), gloveMat);
  hand.position.y = 0.96;
  hand.scale.set(1.05, 0.95, 1.15);
  g.add(hand);

  return g;
}

/**
 * Mounts the exact original uploaded DlicomApp logo upright (1:1 proportion, zero tilt,
 * zero stretch, zero distortion) with subtle gold border onto a flat vehicle door panel.
 */
function buildUprightLogoDecal(assets: LoadedGameAssets, size: number, facingFront: boolean): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    map: assets.logoTexture,
    emissive: 0x0ea5e9,
    emissiveMap: assets.logoTexture,
    emissiveIntensity: 0.14,
    transparent: true,
    alphaTest: 0.1,
    roughness: 0.3,
    metalness: 0.18,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const geo = new THREE.PlaneGeometry(size, size);
  const mesh = new THREE.Mesh(geo, mat);
  if (!facingFront) {
    mesh.rotation.y = Math.PI;
  }
  return mesh;
}

/**
 * Builds the exact original uploaded Dlicom mascot character inside the cabin
 * (transparent background cutout preserving original face, visor, earring, scarf & pendant).
 */
function buildMascotDriver(assets: LoadedGameAssets, scale: number): THREE.Group {
  const pivot = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: assets.mascotTexture,
    emissive: 0xffffff,
    emissiveMap: assets.mascotTexture,
    emissiveIntensity: 0.32,
    transparent: true,
    alphaTest: 0.18,
    roughness: 0.58,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const planeGeo = new THREE.PlaneGeometry(1.02 * scale, 1.02 * scale);
  const frontPlane = new THREE.Mesh(planeGeo, mat);
  frontPlane.position.set(0, 0.48 * scale, 0.04);
  const backPlane = new THREE.Mesh(planeGeo, mat);
  backPlane.position.set(0, 0.48 * scale, -0.04);
  pivot.add(frontPlane, backPlane);

  return pivot;
}

/**
 * Builds realistic contoured dark leather bucket seat with side bolsters & headrest.
 */
function buildBucketSeat(): THREE.Group {
  const g = new THREE.Group();
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.78,
    metalness: 0.08,
  });
  const stitchMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.45,
    metalness: 0.5,
  });

  // Base cushion
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.5), leatherMat);
  cushion.position.set(0.08, 0.08, 0);
  // Reclined backrest
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.68, 0.48), leatherMat);
  back.position.set(-0.22, 0.44, 0);
  back.rotation.z = 0.22;
  // Bolsters
  const bolsterL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.08), leatherMat);
  bolsterL.position.set(-0.12, 0.4, 0.24);
  bolsterL.rotation.z = 0.22;
  const bolsterR = bolsterL.clone();
  bolsterR.position.z = -0.24;
  // Headrest
  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.28), leatherMat);
  headrest.position.set(-0.34, 0.9, 0);
  headrest.rotation.z = 0.18;
  // Gold headrest trim bar
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.28), stitchMat);
  trim.position.set(-0.32, 0.8, 0);

  g.add(cushion, back, bolsterL, bolsterR, headrest, trim);
  return g;
}

/**
 * Builds sculpted off-road dashboard console with glowing analog instrument cluster,
 * center console grab bar, and gear shifter.
 */
function buildDashboard(): THREE.Group {
  const g = new THREE.Group();
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0x15181d,
    roughness: 0.72,
    metalness: 0.22,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.8,
  });
  const gaugeGlow = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const gaugeCyan = new THREE.MeshBasicMaterial({ color: 0x06e0dc });

  // Main upper dash pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 1.48), dashMat);
  pad.position.set(0, 0, 0);
  g.add(pad);

  // Instrument binnacle hood over gauges
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.56), dashMat);
  hood.position.set(-0.08, 0.22, 0.34);
  g.add(hood);

  // Illuminated twin dial gauges facing driver
  const dialGeo = new THREE.CircleGeometry(0.068, 16);
  const dialA = new THREE.Mesh(dialGeo, gaugeGlow);
  dialA.rotation.y = -Math.PI / 2;
  dialA.position.set(-0.275, 0.14, 0.44);
  const dialB = new THREE.Mesh(dialGeo, gaugeCyan);
  dialB.rotation.y = -Math.PI / 2;
  dialB.position.set(-0.275, 0.14, 0.24);
  g.add(dialA, dialB);

  // Center metallic grab bar
  const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), bezelMat);
  grab.rotation.x = Math.PI / 2;
  grab.position.set(-0.28, 0.02, -0.28);
  g.add(grab);

  // Gear shift lever + gold knob
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.36, 8), bezelMat);
  stalk.position.set(-0.34, -0.14, 0.02);
  stalk.rotation.z = -0.18;
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.85 }),
  );
  knob.position.set(-0.31, 0.04, 0.02);
  g.add(stalk, knob);

  return g;
}

export function buildVehicleRig(
  vehicleId: VehicleId,
  upgrades: UpgradeLevels,
  assets: LoadedGameAssets,
): VehicleRig {
  const spec = VEHICLES[vehicleId];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const tireScale = 1 + (upgrades.tires - 1) * 0.025;
  const wheelRadius = spec.wheelRadius * tireScale;
  const halfBase = spec.wheelbase * 0.5;
  const mountLocalY = -spec.chassisHeight * 0.32;

  // Premium dark materials library (distinct roughness & metalness PBR contrast)
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.bodyColor,
    roughness: 0.26,
    metalness: 0.56,
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.35,
  });
  const matteBlackMat = new THREE.MeshStandardMaterial({
    color: 0x131619,
    roughness: 0.86,
    metalness: 0.14,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    roughness: 0.42,
    metalness: 0.82,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.26,
    metalness: 0.88,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.14,
    metalness: 0.94,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8fb8c9,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff5cc,
    emissive: 0xffdf8c,
    emissiveIntensity: 2.0,
    roughness: 0.08,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xdc2626,
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });
  const brakeLightMats = [brakeLightMat];

  const springColor = upgrades.suspension >= 4 ? 0xd4af37 : upgrades.suspension >= 2 ? 0x0ea5e9 : 0xb91c1c;

  let exhaustLocal = new THREE.Vector3(-1.9, 0.25, 0.55);
  let steeringWheelPivot: THREE.Group | null = null;
  let leftArmGroup: THREE.Group | null = null;
  let rightArmGroup: THREE.Group | null = null;
  let leftGripLocal: THREE.Vector3 | null = null;
  let rightGripLocal: THREE.Vector3 | null = null;
  let leftShoulderWorldLocal = new THREE.Vector3(-0.22, 0.72, 0.54);
  let rightShoulderWorldLocal = new THREE.Vector3(-0.22, 0.72, 0.16);

  const mascotPivot = buildMascotDriver(assets, spec.mascotScale);

  if (vehicleId === 'dlicom_buggy') {
    // ── DLICOM 4x4 OFF-ROAD JEEP ──
    // 1. Lower sculpted armored body tub (deep forest green metallic)
    const lowerShape = new THREE.Shape();
    lowerShape.moveTo(-1.88, -0.22);
    lowerShape.lineTo(1.88, -0.22);
    lowerShape.lineTo(1.98, 0.18);
    lowerShape.lineTo(1.92, 0.56);
    lowerShape.lineTo(0.84, 0.62); // long flat hood!
    lowerShape.lineTo(0.84, 0.52); // open cabin drop beltline
    lowerShape.lineTo(-1.02, 0.52);
    lowerShape.lineTo(-1.12, 0.64);
    lowerShape.lineTo(-1.86, 0.62);
    lowerShape.closePath();

    const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
      depth: 1.54,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 4,
    });
    lowerGeo.translate(0, 0, -0.77);
    const lowerHull = new THREE.Mesh(lowerGeo, paintMat);
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    bodyGroup.add(lowerHull);

    // Subtle brushed-gold side body pinstripe along upper door crease
    const stripeF = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.038, 0.02), goldMat);
    stripeF.position.set(0.42, 0.45, 0.855);
    const stripeB = stripeF.clone();
    stripeB.position.z = -0.855;
    bodyGroup.add(stripeF, stripeB);

    // 2. Matte-black steel front winch bumper + gold tow hooks + rear bumper
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 1.72), matteBlackMat);
    frontBumper.position.set(2.04, -0.02, 0);
    frontBumper.castShadow = true;
    bodyGroup.add(frontBumper);

    const winchDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.46, 12), darkMetalMat);
    winchDrum.rotation.x = Math.PI / 2;
    winchDrum.position.set(2.14, 0.06, 0);
    bodyGroup.add(winchDrum);

    const towGeo = new THREE.TorusGeometry(0.08, 0.022, 8, 12);
    const towL = new THREE.Mesh(towGeo, goldMat);
    towL.position.set(2.2, -0.06, 0.46);
    towL.rotation.y = Math.PI / 2;
    const towR = towL.clone();
    towR.position.z = -0.46;
    bodyGroup.add(towL, towR);

    const bullLoop = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 16, Math.PI), matteBlackMat);
    bullLoop.rotation.y = Math.PI / 2;
    bullLoop.position.set(2.06, 0.18, 0);
    bodyGroup.add(bullLoop);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 1.72), matteBlackMat);
    rearBumper.position.set(-1.98, -0.04, 0);
    bodyGroup.add(rearBumper);

    // Heavy skid plate & side rock slider rails
    const skid = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.14, 1.48), darkMetalMat);
    skid.position.set(0, -0.28, 0);
    bodyGroup.add(skid);

    const sliderF = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 0.18), matteBlackMat);
    sliderF.position.set(0.0, -0.22, 0.88);
    const sliderB = sliderF.clone();
    sliderB.position.z = -0.88;
    bodyGroup.add(sliderF, sliderB);

    // 3. Flared matte-black 4x4 Jeep wheel arches
    const flareGeo = new THREE.TorusGeometry(0.82, 0.09, 8, 16, Math.PI * 0.82);
    for (const [fx, fy, fz] of [
      [-halfBase, -0.04, 0.84],
      [-halfBase, -0.04, -0.84],
      [halfBase, -0.04, 0.84],
      [halfBase, -0.04, -0.84],
    ]) {
      const flare = new THREE.Mesh(flareGeo, matteBlackMat);
      flare.position.set(fx, fy, fz);
      flare.rotation.z = 0.28;
      bodyGroup.add(flare);
    }

    // 4. Open-side Realistic Driving Cabin (A/B/C pillars, tinted windshield, safari roof rack)
    const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 1.46), matteBlackMat);
    cabinFloor.position.set(-0.08, -0.14, 0);
    bodyGroup.add(cabinFloor);

    // Sloped A-pillars framing the windshield
    const pillarGeo = new THREE.CylinderGeometry(0.048, 0.052, 1.06, 10);
    const aPillarF = new THREE.Mesh(pillarGeo, matteBlackMat);
    aPillarF.position.set(0.62, 1.04, 0.74);
    aPillarF.rotation.z = 0.42;
    const aPillarB = aPillarF.clone();
    aPillarB.position.z = -0.74;
    bodyGroup.add(aPillarF, aPillarB);

    // Tinted optical windshield glass pane
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.98), glassMat);
    windshield.position.set(0.61, 1.04, 0);
    windshield.rotation.y = Math.PI / 2;
    windshield.rotation.x = -0.42;
    bodyGroup.add(windshield);

    // B-pillars & rear C-pillars (leaving wide open side window!)
    const rearPillarGeo = new THREE.BoxGeometry(0.14, 0.98, 0.1);
    const cPillarF = new THREE.Mesh(rearPillarGeo, matteBlackMat);
    cPillarF.position.set(-1.38, 1.05, 0.74);
    const cPillarB = cPillarF.clone();
    cPillarB.position.z = -0.74;
    bodyGroup.add(cPillarF, cPillarB);

    // Hardtop roof cap + safari expedition rack + LED light bar
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.1, 1.56), matteBlackMat);
    roof.position.set(-0.56, 1.54, 0);
    roof.castShadow = true;
    bodyGroup.add(roof);

    const rackRailF = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.06), darkMetalMat);
    rackRailF.position.set(-0.58, 1.66, 0.68);
    const rackRailB = rackRailF.clone();
    rackRailB.position.z = -0.68;
    bodyGroup.add(rackRailF, rackRailB);

    // Safari rack crossbars
    for (const rcx of [-1.25, -0.58, 0.1]) {
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 1.38), darkMetalMat);
      crossbar.position.set(rcx, 1.66, 0);
      bodyGroup.add(crossbar);
    }

    // Tubular diagonal roll-cage braces tucked behind the rear cabin (side window stays 100% open!)
    const cageGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.05, 8);
    const cageL = new THREE.Mesh(cageGeo, darkMetalMat);
    cageL.position.set(-1.12, 1.06, 0.62);
    cageL.rotation.z = -0.36;
    const cageR = cageL.clone();
    cageR.position.z = -0.62;
    bodyGroup.add(cageL, cageR);

    // Sculpted hood scoop + matte hood hold-down latches
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.72), matteBlackMat);
    scoop.position.set(1.28, 0.66, 0);
    bodyGroup.add(scoop);
    for (const lz of [-0.62, 0.62]) {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.06), chromeMat);
      latch.position.set(1.64, 0.62, lz);
      bodyGroup.add(latch);
    }

    // Classic 7-slot Jeep front grille panel & recessed radiator mesh
    const grilleBacking = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.18), matteBlackMat);
    grilleBacking.position.set(1.98, 0.34, 0);
    bodyGroup.add(grilleBacking);
    for (let s = -3; s <= 3; s++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.065), darkMetalMat);
      slot.position.set(1.99, 0.34, s * 0.14);
      bodyGroup.add(slot);
    }

    // Side rearview mirrors mounted cleanly at lower A-pillar base
    for (const sz of [-0.88, 0.88]) {
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.2), matteBlackMat);
      stalk.position.set(0.72, 0.74, sz);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.16), matteBlackMat);
      housing.position.set(0.7, 0.78, sz + (sz > 0 ? 0.1 : -0.1));
      bodyGroup.add(stalk, housing);
    }

    // Rubber off-road rear mudflaps
    for (const mz of [-0.62, 0.62]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.38), matteBlackMat);
      flap.position.set(-1.96, -0.26, mz);
      flap.rotation.z = 0.08;
      bodyGroup.add(flap);
    }

    const roofLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.18), headlightMat);
    roofLed.position.set(0.46, 1.64, 0);
    bodyGroup.add(roofLed);

    // 5. Realistic Cabin Interior: Twin Leather Bucket Seats + Dashboard + Gauges + Shifter
    const driverSeat = buildBucketSeat();
    driverSeat.position.set(-0.46, 0.02, 0.34);
    const passSeat = buildBucketSeat();
    passSeat.position.set(-0.46, 0.02, -0.34);
    bodyGroup.add(driverSeat, passSeat);

    const dash = buildDashboard();
    dash.position.set(0.68, 0.56, 0);
    bodyGroup.add(dash);

    // 6. Steering Column + Animated 3D Steering Wheel (angled visibly for side + 3/4 view!)
    const columnPivot = new THREE.Group();
    columnPivot.position.set(0.32, 0.88, 0.38);
    // Tilt column ergonomically upward toward driver & slightly outward so rim reads clearly from side camera
    columnPivot.rotation.set(-0.3, -Math.PI * 0.5 + 0.42, 0);
    bodyGroup.add(columnPivot);

    const columnShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.46, 10), darkMetalMat);
    columnShaft.rotation.x = Math.PI / 2;
    columnShaft.position.z = -0.22;
    columnPivot.add(columnShaft);

    steeringWheelPivot = buildRealisticSteeringWheel();
    columnPivot.add(steeringWheelPivot);

    // Exact grip markers on steering wheel rim matching driver's +Z left & -Z right shoulders
    // (because columnPivot is rotated -PI/2 around Y, local +X faces +Z toward the camera/left arm)
    leftGripLocal = new THREE.Vector3(0.24, 0.0, 0.0);
    rightGripLocal = new THREE.Vector3(-0.24, 0.0, 0.0);

    // 7. Dlicom Mascot Seated Naturally in Driver Seat + Both Arms Holding Steering Wheel!
    mascotPivot.position.set(-0.34, 0.54, 0.36);
    bodyGroup.add(mascotPivot);

    leftShoulderWorldLocal = new THREE.Vector3(-0.22, 0.8, 0.62);
    rightShoulderWorldLocal = new THREE.Vector3(-0.22, 0.8, 0.16);
    leftArmGroup = buildMascotArm();
    rightArmGroup = buildMascotArm();
    bodyGroup.add(leftArmGroup, rightArmGroup);

    // 8. Rear tailgate spare tire + classic round headlights + LED brake lights + exhaust
    const spareTire = buildRealisticWheel(0.54, 0.36, spec.accentColor, 12);
    spareTire.position.set(-2.06, 0.66, 0);
    spareTire.rotation.y = Math.PI / 2;
    bodyGroup.add(spareTire);

    const hlGeo = new THREE.CylinderGeometry(0.15, 0.17, 0.12, 16);
    hlGeo.rotateZ(Math.PI / 2);
    const hlL = new THREE.Mesh(hlGeo, headlightMat);
    hlL.position.set(1.98, 0.36, 0.48);
    const hlR = hlL.clone();
    hlR.position.z = -0.48;
    bodyGroup.add(hlL, hlR);

    const tlBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.28), brakeLightMat);
    tlBar.position.set(-1.92, 0.42, 0.56);
    const tlBarR = tlBar.clone();
    tlBarR.position.z = -0.56;
    bodyGroup.add(tlBar, tlBarR);

    // Side snorkel intake for rugged off-road authenticity
    const snorkel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.94, 10), matteBlackMat);
    snorkel.position.set(0.82, 1.02, -0.82);
    snorkel.rotation.z = 0.25;
    bodyGroup.add(snorkel);

    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.68, 12), chromeMat);
    exh.rotation.z = Math.PI / 2 - 0.16;
    exh.position.set(-1.74, 0.08, 0.68);
    bodyGroup.add(exh);
    exhaustLocal.set(-2.12, 0.14, 0.68);

    // 9. Straight, crisp, upright 1:1 DlicomApp logo decal plate cleanly on BOTH doors!
    const logoF = buildUprightLogoDecal(assets, 0.58, true);
    logoF.position.set(0.14, 0.14, 0.858);
    const logoB = buildUprightLogoDecal(assets, 0.58, false);
    logoB.position.set(0.14, 0.14, -0.858);
    bodyGroup.add(logoF, logoB);
  } else if (vehicleId === 'dlicom_moto') {
    // ── DLICOM STEALTH MOTO ──
    const engine = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.64, 0.48), darkMetalMat);
    engine.position.set(-0.08, 0.02, 0);
    engine.castShadow = true;
    bodyGroup.add(engine);

    const frameRail = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.12, 0.54), matteBlackMat);
    frameRail.position.set(0.05, 0.28, 0);
    frameRail.rotation.z = -0.22;
    bodyGroup.add(frameRail);

    const tankShape = new THREE.Shape();
    tankShape.moveTo(-0.56, 0.18);
    tankShape.lineTo(0.66, 0.26);
    tankShape.lineTo(0.9, 0.6);
    tankShape.lineTo(0.32, 0.82);
    tankShape.lineTo(-0.4, 0.52);
    tankShape.closePath();
    const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
      depth: 0.52,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 4,
    });
    tankGeo.translate(0, 0, -0.26);
    const tank = new THREE.Mesh(tankGeo, paintMat);
    tank.castShadow = true;
    bodyGroup.add(tank);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 0.42), matteBlackMat);
    seat.position.set(-0.56, 0.62, 0);
    seat.rotation.z = -0.14;
    bodyGroup.add(seat);

    const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.09, 0.36), goldMat);
    frontFender.position.set(1.08, 0.58, 0);
    frontFender.rotation.z = -0.3;
    const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.09, 0.36), goldMat);
    rearFender.position.set(-1.14, 0.72, 0);
    rearFender.rotation.z = 0.34;
    bodyGroup.add(frontFender, rearFender);

    // Animated handlebar assembly
    steeringWheelPivot = new THREE.Group();
    steeringWheelPivot.position.set(0.76, 1.04, 0);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.08, 10), chromeMat);
    bar.rotation.x = Math.PI / 2;
    steeringWheelPivot.add(bar);
    bodyGroup.add(steeringWheelPivot);

    leftGripLocal = new THREE.Vector3(0, 0, 0.48);
    rightGripLocal = new THREE.Vector3(0, 0, -0.48);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.32), headlightMat);
    hl.position.set(0.98, 0.88, 0);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.26), brakeLightMat);
    tl.position.set(-1.58, 0.86, 0);
    bodyGroup.add(hl, tl);

    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 1.25, 12), chromeMat);
    exh.rotation.z = Math.PI / 2 - 0.16;
    exh.position.set(-0.82, 0.3, 0.36);
    bodyGroup.add(exh);
    exhaustLocal.set(-1.45, 0.44, 0.36);

    const logoF = buildUprightLogoDecal(assets, 0.38, true);
    logoF.position.set(0.2, 0.5, 0.335);
    const logoB = buildUprightLogoDecal(assets, 0.38, false);
    logoB.position.set(0.2, 0.5, -0.335);
    bodyGroup.add(logoF, logoB);

    mascotPivot.position.set(-0.14, 0.62, 0.28);
    bodyGroup.add(mascotPivot);

    leftShoulderWorldLocal = new THREE.Vector3(-0.08, 0.94, 0.36);
    rightShoulderWorldLocal = new THREE.Vector3(-0.08, 0.94, -0.18);
    leftArmGroup = buildMascotArm();
    rightArmGroup = buildMascotArm();
    bodyGroup.add(leftArmGroup, rightArmGroup);
  } else {
    // ── DLICOM CRAWLER (heavy matte-black armored 4x4 with full cabin & steering wheel) ──
    const lowerShape = new THREE.Shape();
    lowerShape.moveTo(-2.02, -0.15);
    lowerShape.lineTo(1.98, -0.15);
    lowerShape.lineTo(2.12, 0.38);
    lowerShape.lineTo(1.12, 0.68);
    lowerShape.lineTo(0.84, 0.58);
    lowerShape.lineTo(-1.08, 0.58);
    lowerShape.lineTo(-1.26, 0.7);
    lowerShape.lineTo(-2.06, 0.62);
    lowerShape.closePath();

    const hullGeo = new THREE.ExtrudeGeometry(lowerShape, {
      depth: 1.72,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 4,
    });
    hullGeo.translate(0, 0, -0.86);
    const hull = new THREE.Mesh(hullGeo, paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    bodyGroup.add(hull);

    // Armored gold-trimmed lower rail & winch bumper
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.92, 0.22, 1.62), darkMetalMat);
    rail.position.set(0, -0.22, 0);
    bodyGroup.add(rail);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 1.88), matteBlackMat);
    bumper.position.set(2.12, 0.06, 0);
    bodyGroup.add(bumper);

    // Open cabin pillars, windshield, safari rack
    const pillarGeo = new THREE.CylinderGeometry(0.055, 0.06, 1.12, 10);
    const apF = new THREE.Mesh(pillarGeo, matteBlackMat);
    apF.position.set(0.68, 1.16, 0.8);
    apF.rotation.z = 0.38;
    const apB = apF.clone();
    apB.position.z = -0.8;
    bodyGroup.add(apF, apB);

    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.02), glassMat);
    windshield.position.set(0.68, 1.16, 0);
    windshield.rotation.y = Math.PI / 2;
    windshield.rotation.x = -0.38;
    bodyGroup.add(windshield);

    const cpF = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.02, 0.12), matteBlackMat);
    cpF.position.set(-1.38, 1.14, 0.8);
    const cpB = cpF.clone();
    cpB.position.z = -0.8;
    bodyGroup.add(cpF, cpB);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.12, 1.72), matteBlackMat);
    roof.position.set(-0.5, 1.66, 0);
    bodyGroup.add(roof);

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 1.32), headlightMat);
    lightBar.position.set(0.56, 1.72, 0);
    bodyGroup.add(lightBar);

    const seatD = buildBucketSeat();
    seatD.position.set(-0.42, 0.08, 0.38);
    const seatP = buildBucketSeat();
    seatP.position.set(-0.42, 0.08, -0.38);
    bodyGroup.add(seatD, seatP);

    const dash = buildDashboard();
    dash.position.set(0.72, 0.68, 0);
    bodyGroup.add(dash);

    const columnPivot = new THREE.Group();
    columnPivot.position.set(0.36, 1.0, 0.44);
    columnPivot.rotation.set(-0.3, -Math.PI * 0.5 + 0.42, 0);
    bodyGroup.add(columnPivot);

    const columnShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.46, 10), darkMetalMat);
    columnShaft.rotation.x = Math.PI / 2;
    columnShaft.position.z = -0.22;
    columnPivot.add(columnShaft);

    steeringWheelPivot = buildRealisticSteeringWheel();
    columnPivot.add(steeringWheelPivot);

    leftGripLocal = new THREE.Vector3(0.24, 0.0, 0.0);
    rightGripLocal = new THREE.Vector3(-0.24, 0.0, 0.0);

    mascotPivot.position.set(-0.32, 0.66, 0.42);
    bodyGroup.add(mascotPivot);

    leftShoulderWorldLocal = new THREE.Vector3(-0.2, 0.92, 0.68);
    rightShoulderWorldLocal = new THREE.Vector3(-0.2, 0.92, 0.22);
    leftArmGroup = buildMascotArm();
    rightArmGroup = buildMascotArm();
    bodyGroup.add(leftArmGroup, rightArmGroup);

    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.2, 12), chromeMat);
    stack.position.set(-1.58, 1.12, 0.82);
    bodyGroup.add(stack);
    exhaustLocal.set(-1.58, 1.72, 0.82);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.36), headlightMat);
    hlL.position.set(2.14, 0.38, 0.56);
    const hlR = hlL.clone();
    hlR.position.z = -0.56;
    const tlBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 1.56), brakeLightMat);
    tlBar.position.set(-2.08, 0.38, 0);
    bodyGroup.add(hlL, hlR, tlBar);

    const logoF = buildUprightLogoDecal(assets, 0.68, true);
    logoF.position.set(0.05, 0.22, 0.975);
    const logoB = buildUprightLogoDecal(assets, 0.68, false);
    logoB.position.set(0.05, 0.22, -0.975);
    bodyGroup.add(logoF, logoB);
  }

  // Wheels + real helical 3D coil-over suspension struts
  const zOffsets =
    spec.wheelCount === 2
      ? [0]
      : vehicleId === 'dlicom_crawler'
        ? [-0.98, 0.98]
        : [-0.88, 0.88];
  const tireWidth = vehicleId === 'dlicom_crawler' ? 0.56 : spec.wheelCount === 2 ? 0.34 : 0.48;
  const treadCount = vehicleId === 'dlicom_crawler' ? 16 : 14;

  const rearWheelMeshes: THREE.Group[] = [];
  const frontWheelMeshes: THREE.Group[] = [];
  const rearStruts: THREE.Group[] = [];
  const frontStruts: THREE.Group[] = [];

  for (const zOff of zOffsets) {
    const rw = buildRealisticWheel(wheelRadius, tireWidth, spec.accentColor, treadCount);
    rw.position.set(-halfBase, mountLocalY - spec.restHeight, zOff);
    root.add(rw);
    rearWheelMeshes.push(rw);

    const rs = buildCoiloverStrut(springColor);
    rs.position.set(-halfBase, mountLocalY - spec.restHeight * 0.5, zOff * 0.84);
    root.add(rs);
    rearStruts.push(rs);

    const fw = buildRealisticWheel(wheelRadius, tireWidth, spec.accentColor, treadCount);
    fw.position.set(halfBase, mountLocalY - spec.restHeight, zOff);
    root.add(fw);
    frontWheelMeshes.push(fw);

    const fs = buildCoiloverStrut(springColor);
    fs.position.set(halfBase, mountLocalY - spec.restHeight * 0.5, zOff * 0.84);
    root.add(fs);
    frontStruts.push(fs);
  }

  // Solid steel front/rear axle tubes & central differential housings on 4-wheel rigs
  if (spec.wheelCount === 4) {
    const axleLen = Math.abs(zOffsets[1] - zOffsets[0]) * 0.94;
    const axleY = mountLocalY - spec.restHeight + 0.04;
    for (const axX of [-halfBase, halfBase]) {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, axleLen, 10),
        darkMetalMat,
      );
      tube.rotation.x = Math.PI / 2;
      tube.position.set(axX, axleY, 0);
      const diff = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), darkMetalMat);
      diff.position.set(axX, axleY, 0);
      root.add(tube, diff);
    }
  }

  const shadowMat = new THREE.MeshBasicMaterial({
    map: assets.shadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadowGeo = new THREE.PlaneGeometry(spec.wheelbase * 2.08, 3.8);
  shadowGeo.rotateX(-Math.PI / 2);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);

  return {
    root,
    bodyGroup,
    mascotPivot,
    steeringWheelPivot,
    leftArmGroup,
    rightArmGroup,
    leftGripLocal,
    rightGripLocal,
    leftShoulderWorldLocal,
    rightShoulderWorldLocal,
    rearWheelMeshes,
    frontWheelMeshes,
    rearStruts,
    frontStruts,
    brakeLightMats,
    rearMountLocalY: mountLocalY,
    frontMountLocalY: mountLocalY,
    wheelbase: spec.wheelbase,
    wheelRadius,
    restHeight: spec.restHeight,
    exhaustLocal,
    contactShadow,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      contactShadow.geometry.dispose();
      (contactShadow.material as THREE.Material).dispose();
    },
  };
}
