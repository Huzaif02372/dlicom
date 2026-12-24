import { MAPS, VEHICLES } from './config';
import {
  LEVEL_LAYOUTS,
  SurfaceType,
  findActiveGap,
  getSurfaceAt,
  getSurfacePhysicsModifiers,
} from './levels';
import { getBaseTerrainHeight, getTerrainHeight, getTerrainNormal } from './terrain';
import { InputState, MapId, UpgradeLevels, VehicleId } from './types';

export interface PhysicsState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  rearCompression: number;
  frontCompression: number;
  rearWheelAngle: number;
  frontWheelAngle: number;
  rearGrounded: boolean;
  frontGrounded: boolean;
  fuel: number;
  maxFuel: number;
  rpmRatio: number;
  airTime: number;
  airRotationAccum: number;
  flipsCompleted: number;
  runTime: number;
  outOfFuelTimer: number;
  surfaceTag: SurfaceType;
  headCrashed: boolean;
  outOfFuel: boolean;
  finished: boolean;
  hazardCrash: 'lava' | 'pit' | null;
  lastLandingImpact: number;
  maxDistanceX: number;
}

export interface ComputedStats {
  enginePower: number;
  grip: number;
  suspensionStiffness: number;
  suspensionDamping: number;
  maxFuel: number;
  topSpeed: number;
  airTorque: number;
}

export function computeVehicleStats(
  vehicleId: VehicleId,
  upgrades: UpgradeLevels,
): ComputedStats {
  const v = VEHICLES[vehicleId];
  return {
    enginePower: v.baseEngine * (1 + (upgrades.engine - 1) * 0.16),
    grip: v.baseGrip * (1 + (upgrades.tires - 1) * 0.15),
    suspensionStiffness: 68 * v.baseSuspension * (1 + (upgrades.suspension - 1) * 0.14),
    suspensionDamping: 11.5 * v.baseSuspension * (1 + (upgrades.suspension - 1) * 0.16),
    maxFuel: v.baseFuel + (upgrades.fuel - 1) * 26,
    topSpeed: v.baseSpeed * (1 + (upgrades.speed - 1) * 0.12),
    airTorque: v.airTorque * (1 + (upgrades.speed - 1) * 0.08),
  };
}

export function createInitialPhysicsState(
  mapId: MapId,
  vehicleId: VehicleId,
  upgrades: UpgradeLevels,
): PhysicsState {
  const v = VEHICLES[vehicleId];
  const stats = computeVehicleStats(vehicleId, upgrades);
  const startX = LEVEL_LAYOUTS[mapId].startX;
  const groundY = getTerrainHeight(mapId, startX);
  const mountY = -v.chassisHeight * 0.32;
  const tireScale = 1 + (upgrades.tires - 1) * 0.025;
  const effRadius = v.wheelRadius * tireScale;
  const restComp = 0.16;
  return {
    x: startX,
    y: groundY + effRadius - mountY + v.restHeight - restComp,
    vx: 0,
    vy: 0,
    angle: 0,
    omega: 0,
    rearCompression: restComp,
    frontCompression: restComp,
    rearWheelAngle: 0,
    frontWheelAngle: 0,
    rearGrounded: true,
    frontGrounded: true,
    fuel: stats.maxFuel,
    maxFuel: stats.maxFuel,
    rpmRatio: 0,
    airTime: 0,
    airRotationAccum: 0,
    flipsCompleted: 0,
    runTime: 0,
    outOfFuelTimer: 0,
    surfaceTag: 'normal',
    headCrashed: false,
    outOfFuel: false,
    finished: false,
    hazardCrash: null,
    lastLandingImpact: 0,
    maxDistanceX: 0,
  };
}

export interface StepEvents {
  landedHard: number; // 0..1 intensity
  flipped: 'backflip' | 'frontflip' | null;
  crashed: boolean;
  hazardCrash: 'lava' | 'pit' | null;
  ranOutOfFuel: boolean;
  finished: boolean;
}

const _normalTmp = { nx: 0, ny: 1 };

export function stepVehiclePhysics(
  state: PhysicsState,
  mapId: MapId,
  vehicleId: VehicleId,
  upgrades: UpgradeLevels,
  input: InputState,
  dt: number,
  activePlay: boolean,
  cachedStats?: ComputedStats,
  substeps = 4,
  outEvents?: StepEvents,
): StepEvents {
  const events: StepEvents = outEvents ?? {
    landedHard: 0,
    flipped: null,
    crashed: false,
    hazardCrash: null,
    ranOutOfFuel: false,
    finished: false,
  };
  events.landedHard = 0;
  events.flipped = null;
  events.crashed = false;
  events.hazardCrash = null;
  events.ranOutOfFuel = false;
  events.finished = false;

  if (!activePlay || state.headCrashed || state.outOfFuel || state.finished || state.hazardCrash) {
    state.rpmRatio = Math.max(0, state.rpmRatio - dt * 2.5);
    return events;
  }

  const map = MAPS[mapId];
  const layout = LEVEL_LAYOUTS[mapId];
  const v = VEHICLES[vehicleId];
  const stats = cachedStats ?? computeVehicleStats(vehicleId, upgrades);

  const hasFuel = state.fuel > 0;
  const gas = hasFuel && input.gas;
  const brake = input.brake && (hasFuel || state.vx > 0.2);

  // Run timer starts once player leaves start gate or presses a pedal
  const movedOnce = state.maxDistanceX > 1.0 || gas || brake;
  if (movedOnce) {
    state.runTime += dt;
  }

  // Fuel consumption scaled by level difficulty
  if (hasFuel && movedOnce) {
    const baseDrain = gas ? 4.2 : brake ? 2.3 : 0.95;
    state.fuel = Math.max(0, state.fuel - baseDrain * map.fuelDrainMult * dt);
  }

  // Determine active surface modifiers (ice, mud, bridge, rooftop, boost strip)
  const surface = getSurfaceAt(mapId, state.x);
  state.surfaceTag = surface;
  const surfaceMod = getSurfacePhysicsModifiers(surface);

  const safeSubsteps = substeps < 2 ? 2 : substeps;
  const h = dt / safeSubsteps;
  const halfBase = v.wheelbase * 0.5;
  const mountY = -v.chassisHeight * 0.32;
  const tireScale = 1 + (upgrades.tires - 1) * 0.025;
  const wheelRadius = v.wheelRadius * tireScale;
  const maxTravel = 0.85;
  const restLen = v.restHeight;
  const inertia = 1.65 * v.mass;

  const wasAirborne = !state.rearGrounded && !state.frontGrounded;
  const prevVy = state.vy;

  for (let s = 0; s < safeSubsteps; s++) {
    const cos = Math.cos(state.angle);
    const sin = Math.sin(state.angle);

    let fx = 0;
    let fy = -map.gravity;
    let torque = 0;

    let rearG = false;
    let frontG = false;
    let rearComp = 0;
    let frontComp = 0;

    for (let wi = 0; wi < 2; wi++) {
      const localX = wi === 0 ? -halfBase : halfBase;
      const mx = state.x + localX * cos - mountY * sin;
      const my = state.y + localX * sin + mountY * cos;

      const restWx = mx + restLen * sin;
      const restWy = my - restLen * cos;

      const groundY = getTerrainHeight(mapId, restWx);
      const { nx, ny } = getTerrainNormal(mapId, restWx, _normalTmp);

      const wheelBottomY = restWy - wheelRadius;
      const penetration = groundY - wheelBottomY;

      if (penetration > 0) {
        const comp = Math.min(maxTravel, penetration);
        if (wi === 0) {
          rearG = true;
          rearComp = comp;
        } else {
          frontG = true;
          frontComp = comp;
        }

        const rx = restWx - state.x;
        const ry = restWy - state.y;
        const vpx = state.vx - state.omega * ry;
        const vpy = state.vy + state.omega * rx;
        const vNormal = vpx * nx + vpy * ny;

        const springF = Math.max(
          0,
          (stats.suspensionStiffness * comp - stats.suspensionDamping * vNormal) / v.mass,
        );
        fx += nx * springF;
        fy += ny * springF;
        torque += (rx * ny * springF - ry * nx * springF) / inertia;

        if (penetration > maxTravel) {
          const push = (penetration - maxTravel) * 0.55;
          state.y += push;
          if (state.vy < 0) state.vy *= 0.4;
        }

        const tx = ny;
        const ty = -nx;
        const vTangent = vpx * tx + vpy * ty;

        let driveAccel = 0;
        const gripFactor = map.grip * surfaceMod.gripMult * stats.grip;

        if (gas) {
          const speedRatio = Math.max(0, state.vx / stats.topSpeed);
          const torqueCurve = Math.max(0.24, 1 - speedRatio * 0.74);
          const bias = v.wheelCount === 2 ? (wi === 0 ? 1.45 : 0.2) : wi === 0 ? 1.15 : 0.74;
          driveAccel =
            (stats.enginePower * torqueCurve * gripFactor * bias) / (2 * v.mass) +
            surfaceMod.boostAccel * 0.5;
          torque += (wi === 0 ? 1 : 0) * (v.wheelCount === 2 ? 2.3 : 1.05) * (1 - speedRatio * 0.5);
        } else if (brake) {
          if (vTangent > 0.6) {
            driveAccel = -Math.min(vTangent * 16, 26 * gripFactor);
            torque -= v.wheelCount === 2 ? 1.4 : 0.6;
          } else if (hasFuel) {
            const revFactor = Math.max(0.15, 1 + state.vx / (stats.topSpeed * 0.45));
            driveAccel = -(stats.enginePower * 0.62 * gripFactor * revFactor) / (2 * v.mass);
          }
        } else {
          driveAccel = -vTangent * 1.35 * surfaceMod.dragMult;
        }

        // Extra viscous drag inside deep mud pools (Jungle Escape / Forest Challenge)
        if (surfaceMod.dragMult > 1.2 && vTangent > 0) {
          driveAccel -= vTangent * (surfaceMod.dragMult - 1.0) * 0.65;
        }

        const maxTan = 40 * Math.max(0.65, gripFactor);
        driveAccel = Math.max(-maxTan, Math.min(maxTan, driveAccel));
        fx += tx * driveAccel;
        fy += ty * driveAccel;
      }
    }

    if (!rearG && !frontG) {
      if (gas) {
        torque += stats.airTorque;
      } else if (brake) {
        torque -= stats.airTorque;
      }
      fx -= state.vx * 0.055;
      fy -= state.vy * 0.035;
      state.omega *= 1 - map.airDamping * h;
    } else {
      state.omega *= 1 - 2.65 * h;
    }

    state.vx += fx * h;
    state.vy += fy * h;
    state.omega += torque * h;

    state.vx = Math.max(-14, Math.min(stats.topSpeed * 1.2, state.vx));
    state.vy = Math.max(-36, Math.min(34, state.vy));
    state.omega = Math.max(-9.5, Math.min(9.5, state.omega));

    state.x += state.vx * h;
    state.y += state.vy * h;
    state.angle += state.omega * h;

    if (state.x < -12) {
      state.x = -12;
      if (state.vx < 0) state.vx = 0;
    }

    if (!gas && !brake && rearG && frontG && Math.abs(state.vx) < 0.25 && state.x < 10) {
      state.vx = 0;
    }

    state.rearGrounded = rearG;
    state.frontGrounded = frontG;
    state.rearCompression = rearComp;
    state.frontCompression = frontComp;
  }

  // Wheel visual spin
  const wheelSpin = (state.vx / Math.max(0.3, v.wheelRadius)) * dt;
  const targetSpin = gas
    ? Math.max(wheelSpin, 9.5 * dt * (1 + (upgrades.engine - 1) * 0.08))
    : brake && hasFuel && state.vx <= 0.4
      ? Math.min(wheelSpin, -6.5 * dt)
      : wheelSpin;
  state.rearWheelAngle -= targetSpin;
  state.frontWheelAngle -= v.wheelCount === 4 ? targetSpin : wheelSpin;

  const speedRatio = Math.abs(state.vx) / Math.max(8, stats.topSpeed);
  const desiredRpm = gas
    ? Math.min(1.15, 0.35 + speedRatio * 0.78)
    : brake
      ? Math.min(0.85, 0.2 + speedRatio * 0.5)
      : Math.min(0.65, speedRatio * 0.55);
  state.rpmRatio += (desiredRpm - state.rpmRatio) * Math.min(1, dt * 8);

  // Air time & Flip detection
  const nowAirborne = !state.rearGrounded && !state.frontGrounded;
  if (nowAirborne) {
    state.airTime += dt;
    state.airRotationAccum += state.omega * dt;
    const fullTurn = Math.PI * 1.82;
    if (state.airRotationAccum >= fullTurn) {
      state.airRotationAccum -= Math.PI * 2;
      state.flipsCompleted += 1;
      events.flipped = 'backflip';
    } else if (state.airRotationAccum <= -fullTurn) {
      state.airRotationAccum += Math.PI * 2;
      state.flipsCompleted += 1;
      events.flipped = 'frontflip';
    }
  } else {
    if (wasAirborne && prevVy < -6.5) {
      events.landedHard = Math.min(1, Math.abs(prevVy) / 22);
    }
    state.airTime = 0;
    state.airRotationAccum = 0;
  }

  // Distance record capped at finish line
  if (state.x > state.maxDistanceX) {
    state.maxDistanceX = Math.min(layout.finishX, state.x);
  }

  // Finish Line check!
  if (state.x >= layout.finishX) {
    state.finished = true;
    state.maxDistanceX = layout.finishX;
    events.finished = true;
    return events;
  }

  // Lava pit hazard check (only triggers when vehicle physically sinks INTO a lava pit!)
  const activeGap = findActiveGap(mapId, state.x);
  if (activeGap && activeGap.lethal) {
    const lipY = getBaseTerrainHeight(mapId, activeGap.startX);
    const lavaSurfaceY = lipY - activeGap.depth + 1.35;
    if (state.y - wheelRadius < lavaSurfaceY && state.x > activeGap.startX + 1.1 && state.x < activeGap.endX - 1.1) {
      state.hazardCrash = 'lava';
      events.hazardCrash = 'lava';
      events.crashed = true;
      return events;
    }
  }

  // Driver head crash detection
  const cos = Math.cos(state.angle);
  const sin = Math.sin(state.angle);
  const headX = state.x + v.headOffsetX * cos - v.headOffsetY * sin;
  const headY = state.y + v.headOffsetX * sin + v.headOffsetY * cos;
  const headGroundY = getTerrainHeight(mapId, headX);

  const invertedAngle = Math.abs(Math.atan2(Math.sin(state.angle), Math.cos(state.angle)));
  if (headY < headGroundY + 0.28 && invertedAngle > 1.25) {
    state.headCrashed = true;
    events.crashed = true;
    return events;
  }

  // Out of fuel grace timer
  if (state.fuel <= 0) {
    if (Math.abs(state.vx) < 0.75) {
      state.outOfFuelTimer += dt;
      if (state.outOfFuelTimer >= 2.2) {
        state.outOfFuel = true;
        events.ranOutOfFuel = true;
      }
    } else {
      state.outOfFuelTimer = Math.max(0, state.outOfFuelTimer - dt * 1.5);
    }
  } else {
    state.outOfFuelTimer = 0;
  }

  return events;
}
