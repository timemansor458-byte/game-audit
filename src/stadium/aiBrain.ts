import * as THREE from 'three';
import {
  BALL_RADIUS,
  BallPredictionPoint,
  BallTrajectorySummary,
  predictBallTrajectory,
} from './ball';
import { BoostPadsSystem } from './boostPads';
import { StadiumCar } from './car';
import { ARENA, BIG_BOOST_COORDS, SMALL_BOOST_COORDS } from './constants';
import { PHYSICS_CONFIG } from './physicsConfig';
import { DifficultyId } from './types';

export interface SmartAiController {
  reset: () => void;
  setDifficulty: (difficulty: DifficultyId) => void;
  setPlayerLevel: (level: number) => void;
  update: (
    dt: number,
    aiCar: StadiumCar,
    targetOpponent: StadiumCar,
    ballPos: THREE.Vector3,
    ballVel: THREE.Vector3,
    boostPads: BoostPadsSystem,
    controlsLocked: boolean,
    team?: 'blue' | 'orange',
    allyCar?: StadiumCar | null,
    ballSpin?: THREE.Vector3,
    secondOpponent?: StadiumCar | null,
    allAllies?: ReadonlyArray<StadiumCar>,
    allOpponents?: ReadonlyArray<StadiumCar>
  ) => void;
}

interface DifficultyProfile {
  thinkInterval: number;
  aimErrorMax: number;
  boostAggression: number;
  maxBoostUseRatio: number;
  allowAerials: boolean;
  allowFastAerial: boolean;
  maxAerialHeight: number;
  allowSpeedFlipKickoff: boolean;
  allowPowershotFlip: boolean;
  allowWaveDash: boolean;
  allowShadowDefense: boolean;
  maxThrottle: number;
  turnAggression: number;
}

const DIFFICULTY_PROFILES: Record<DifficultyId, DifficultyProfile> = {
  easy: {
    thinkInterval: 0.28,
    aimErrorMax: 3.1,
    boostAggression: 0.22,
    maxBoostUseRatio: 0.35,
    allowAerials: false,
    allowFastAerial: false,
    maxAerialHeight: 0,
    allowSpeedFlipKickoff: false,
    allowPowershotFlip: false,
    allowWaveDash: false,
    allowShadowDefense: false,
    maxThrottle: 0.72,
    turnAggression: 0.72,
  },
  medium: {
    thinkInterval: 0.085,
    aimErrorMax: 1.05,
    boostAggression: 0.68,
    maxBoostUseRatio: 0.8,
    allowAerials: true,
    allowFastAerial: false,
    maxAerialHeight: 3.1,
    allowSpeedFlipKickoff: false,
    allowPowershotFlip: true,
    allowWaveDash: false,
    allowShadowDefense: true,
    maxThrottle: 0.92,
    turnAggression: 0.9,
  },
  hard: {
    thinkInterval: 0.016,
    aimErrorMax: 0.18,
    boostAggression: 0.94,
    maxBoostUseRatio: 1.0,
    allowAerials: true,
    allowFastAerial: false,
    maxAerialHeight: 9.2,
    allowSpeedFlipKickoff: true,
    allowPowershotFlip: true,
    allowWaveDash: true,
    allowShadowDefense: true,
    maxThrottle: 1.0,
    turnAggression: 1.0,
  },
  impossible: {
    thinkInterval: 0, // Every physics step (0ms reaction delay)
    aimErrorMax: 0,
    boostAggression: 1.0,
    maxBoostUseRatio: 1.0,
    allowAerials: true,
    allowFastAerial: true, // Double-jump RLCS Fast Aerials + full 3D flight control
    maxAerialHeight: 19.0, // Full stadium ceiling aerial intercepts & redirects
    allowSpeedFlipKickoff: true,
    allowPowershotFlip: true,
    allowWaveDash: true,
    allowShadowDefense: true,
    maxThrottle: 1.0,
    turnAggression: 1.0,
  },
};

// Physics-exact constants synchronized with physicsConfig.ts
const MAX_NO_BOOST_SPD = PHYSICS_CONFIG.nonBoostMaxSpeed; // 15.0
const MAX_SUPERSONIC_SPD = PHYSICS_CONFIG.supersonicMaxSpeed; // 22.2
const GROUND_BOOST_ACCEL = PHYSICS_CONFIG.boostAccel; // 27.0
const ENGINE_ACCEL = PHYSICS_CONFIG.engineAccel; // 24.5
const AERIAL_BOOST_ACCEL = PHYSICS_CONFIG.aerialBoostAccel; // 20.5
const AIR_GRAVITY = PHYSICS_CONFIG.airCarGravity; // -15.8 (negative)
const BOOST_DRAIN_PER_SEC = 44.0;

// Shared zero-GC prediction buffer
const PRED_STEPS = 96;
const PRED_DT = 0.036;
const _predPoints: BallPredictionPoint[] = Array.from({ length: PRED_STEPS }, () => ({
  t: 0,
  x: 0,
  y: BALL_RADIUS,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
}));
const _predSummary: BallTrajectorySummary = {
  landX: 0,
  landZ: 0,
  timeToLand: 0,
  hasBounce: false,
};

let _cachePx = NaN;
let _cachePy = NaN;
let _cachePz = NaN;
let _cacheVx = NaN;
let _cacheVy = NaN;
let _cacheVz = NaN;
let _cacheSx = NaN;
let _cacheSy = NaN;
let _cacheSz = NaN;
let _cacheCount = 0;

function getSharedBallPrediction(
  ballPos: THREE.Vector3,
  ballVel: THREE.Vector3,
  ballSpin?: THREE.Vector3
): number {
  const sx = ballSpin ? ballSpin.x : 0;
  const sy = ballSpin ? ballSpin.y : 0;
  const sz = ballSpin ? ballSpin.z : 0;
  if (
    _cacheCount > 0 &&
    _cachePx === ballPos.x &&
    _cachePy === ballPos.y &&
    _cachePz === ballPos.z &&
    _cacheVx === ballVel.x &&
    _cacheVy === ballVel.y &&
    _cacheVz === ballVel.z &&
    _cacheSx === sx &&
    _cacheSy === sy &&
    _cacheSz === sz
  ) {
    return _cacheCount;
  }
  const n = predictBallTrajectory(
    ballPos,
    ballVel,
    PRED_STEPS,
    PRED_DT,
    _predPoints,
    _predSummary,
    ballSpin,
    2
  );
  _cachePx = ballPos.x;
  _cachePy = ballPos.y;
  _cachePz = ballPos.z;
  _cacheVx = ballVel.x;
  _cacheVy = ballVel.y;
  _cacheVz = ballVel.z;
  _cacheSx = sx;
  _cacheSy = sy;
  _cacheSz = sz;
  _cacheCount = n;
  return n;
}

// Pre-allocated scratch math vectors (zero per-frame GC)
const _aiPos = new THREE.Vector3();
const _aiFwd = new THREE.Vector3();
const _aiUp = new THREE.Vector3();
const _aiLeft = new THREE.Vector3();
const _aiVel = new THREE.Vector3();

const _oppPos = new THREE.Vector3();
const _oppFwd = new THREE.Vector3();
const _allyPos = new THREE.Vector3();
const _allyFwd = new THREE.Vector3();

const _desiredNose = new THREE.Vector3();
const _reqAccel = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

const _activeAllies: StadiumCar[] = [];
const _activeOpps: StadiumCar[] = [];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Estimates realistic minimum time (seconds) for car to cover planar distance
 * accounting for initial velocity along path, heading turn penalty, and boost.
 */
function estimateGroundArrivalTime(
  carPos: THREE.Vector3,
  carFwd: THREE.Vector3,
  carVel: THREE.Vector3,
  carBoost: number,
  targetX: number,
  targetZ: number,
  maxSpeedFactor: number
): number {
  const dx = targetX - carPos.x;
  const dz = targetZ - carPos.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.8) return 0.04;

  const ux = dx / dist;
  const uz = dz / dist;
  const fhLen = Math.hypot(carFwd.x, carFwd.z) || 1;
  const fx = carFwd.x / fhLen;
  const fz = carFwd.z / fhLen;
  const fwdDot = clamp(fx * ux + fz * uz, -1, 1);
  const turnAngle = Math.acos(fwdDot);
  const turnPenalty = turnAngle * 0.24;

  const vAlong = Math.max(0, carVel.x * ux + carVel.z * uz);
  const canBoost = carBoost > 6;
  const accel = canBoost ? GROUND_BOOST_ACCEL : ENGINE_ACCEL;
  const topSpd =
    (canBoost ? MAX_SUPERSONIC_SPD : MAX_NO_BOOST_SPD) * maxSpeedFactor;

  const effDist = Math.max(0, dist - turnAngle * 0.65);
  // Solve d = v0*t + 0.5*a*t^2 capped at topSpd
  const timeToTop = Math.max(0, (topSpd - vAlong) / accel);
  const distDuringAccel = vAlong * timeToTop + 0.5 * accel * timeToTop * timeToTop;

  if (effDist <= distDuringAccel) {
    const disc = vAlong * vAlong + 2 * accel * effDist;
    const tAccel = (-vAlong + Math.sqrt(Math.max(0, disc))) / accel;
    return turnPenalty + tAccel;
  }
  const remDist = effDist - distDuringAccel;
  return turnPenalty + timeToTop + remDist / Math.max(5, topSpd);
}

/**
 * Computes whether an aerial intercept at (tx, ty, tz) in time t is physically
 * reachable given current car position, velocity, and boost tank.
 */
function canReachAerialPoint(
  carPos: THREE.Vector3,
  carVel: THREE.Vector3,
  carFwd: THREE.Vector3,
  carBoost: number,
  tx: number,
  ty: number,
  tz: number,
  t: number,
  fastAerial: boolean
): boolean {
  if (t < 0.24 || t > 2.35) return false;
  const dx = tx - carPos.x;
  const dy = ty - carPos.y;
  const dz = tz - carPos.z;
  const horizDist = Math.hypot(dx, dz);
  const totalDist = Math.hypot(dx, dy, dz);
  if (totalDist > 34) return false;

  // Turn penalty if nose is currently facing away
  const hLen = horizDist || 1;
  const fwdH = Math.hypot(carFwd.x, carFwd.z) || 1;
  const fwdDot = (carFwd.x / fwdH) * (dx / hLen) + (carFwd.z / fwdH) * (dz / hLen);
  if (carPos.y < 0.9 && fwdDot < 0.35) return false;

  // Estimate boost duration available and vertical lift potential
  const boostSec = Math.min(t, carBoost / BOOST_DRAIN_PER_SEC);
  if (dy > 2.2 && boostSec < 0.38) return false;

  // Required vertical acceleration displacement above gravity arc
  const initJumpVy = fastAerial ? 10.6 : 6.4;
  const vy0 = carPos.y < 0.65 ? Math.max(carVel.y, 0) + initJumpVy : carVel.y;
  const gravityDrop = 0.5 * AIR_GRAVITY * t * t; // negative
  const naturalY = dy - vy0 * t - gravityDrop; // upward displacement boost must supply

  // Total impulse delta-V boost can provide in t seconds (vector norm ~ AERIAL_BOOST_ACCEL)
  // Effective boost velocity integral along climb + approach
  const neededHorizAccel =
    Math.max(0, horizDist - Math.max(0, (carVel.x * (dx / hLen) + carVel.z * (dz / hLen))) * t) /
    (0.5 * t * t);
  const neededVertAccel = Math.max(0, naturalY) / (0.5 * t * t);
  const combinedAccel = Math.hypot(neededHorizAccel, neededVertAccel);

  // Give slight margin below max AERIAL_BOOST_ACCEL (20.5) so bot doesn't fail short
  const effBoostFactor = boostSec / t;
  return combinedAccel <= AERIAL_BOOST_ACCEL * Math.min(1.0, effBoostFactor * 1.12) * 0.96;
}

export function createSmartAiController(
  initialDifficulty: DifficultyId = 'medium'
): SmartAiController {
  let difficulty: DifficultyId = initialDifficulty;
  let thinkTimer = 0;

  // Action & sequence timers
  let flipCooldown = 0;
  let kickElapsed = 0;
  let wasControlsLocked = true;
  let lastDistToBall = 999;
  let stuckTimer = 0;
  let reverseRecoveryTimer = 0;
  let turtleCooldown = 0;

  // Directional dodge sequence (kickoff speed-flip / powershot / wave-dash)
  let flipTimer = 0;
  let flipPhase = 0; // 0: off, 1: jump+tilt, 2: release, 3: dodge impulse
  let flipSteer = 0;
  let flipPitch = 1;
  let flipBoost = false;

  // RLCS Fast Aerial & 3D Flight state
  let aerialActive = false;
  let aerialElapsed = 0;
  let fastAerialStage = 0; // 0: inactive, 1: first jump+pitch up, 2: release 1 frame, 3: neutral double-jump, 4: full 3D boost flight
  let aerialTargetX = 0;
  let aerialTargetY = 3.0;
  let aerialTargetZ = 0;
  let aerialInterceptT = 0.8;
  let aerialAimGoalX = 0;
  let aerialAimGoalZ = 30;
  let aerialCooldown = 0;

  // Cached decision outputs (only refreshed on thinkInterval; impossible updates at 0ms)
  let lastThrottle = 0;
  let lastSteer = 0;
  let lastDodgePitch = 0;
  let lastJump = false;
  let lastBoost = false;
  let lastDrift = false;
  let lastRollL = false;
  let lastRollR = false;

  // Deterministic per-frame smooth error drift for lower difficulties
  let noisePhase = Math.random() * 6.283;

  const applyVirtual = (aiCar: StadiumCar) => {
    aiCar.setVirtualInput({
      throttle: lastThrottle,
      steer: lastSteer,
      dodgePitch: lastDodgePitch,
      jump: lastJump,
      boost: lastBoost,
      drift: lastDrift,
      rollLeft: lastRollL,
      rollRight: lastRollR,
    });
  };

  const resetAll = () => {
    thinkTimer = 0;
    flipCooldown = 0;
    kickElapsed = 0;
    wasControlsLocked = true;
    lastDistToBall = 999;
    stuckTimer = 0;
    reverseRecoveryTimer = 0;
    turtleCooldown = 0;

    flipTimer = 0;
    flipPhase = 0;
    flipSteer = 0;
    flipPitch = 1;
    flipBoost = false;

    aerialActive = false;
    aerialElapsed = 0;
    fastAerialStage = 0;
    aerialCooldown = 0;

    lastThrottle = 0;
    lastSteer = 0;
    lastDodgePitch = 0;
    lastJump = false;
    lastBoost = false;
    lastDrift = false;
    lastRollL = false;
    lastRollR = false;
  };

  const startDodge = (
    steerDir: number,
    pitchDir: number,
    useBoost: boolean,
    isWaveDash = false
  ) => {
    flipPhase = 1;
    flipTimer = 0;
    flipSteer = clamp(steerDir, -1, 1);
    flipPitch = clamp(pitchDir, -1, 1);
    flipBoost = useBoost;
    flipCooldown = isWaveDash ? 0.52 : 0.72;
  };

  return {
    reset: resetAll,
    setDifficulty(nextDiff: DifficultyId) {
      difficulty = nextDiff;
    },
    setPlayerLevel(_level: number) {
      // Kept for API compatibility; pro AI never artificially nerfs itself
    },
    update(
      dt: number,
      aiCar: StadiumCar,
      targetOpponent: StadiumCar,
      ballPos: THREE.Vector3,
      ballVel: THREE.Vector3,
      boostPads: BoostPadsSystem,
      controlsLocked: boolean,
      team: 'blue' | 'orange' = 'orange',
      allyCar: StadiumCar | null = null,
      ballSpin?: THREE.Vector3,
      secondOpponent: StadiumCar | null = null,
      allAllies?: ReadonlyArray<StadiumCar>,
      allOpponents?: ReadonlyArray<StadiumCar>
    ) {
      const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
      noisePhase += safeDt * 1.45;
      if (flipCooldown > 0) flipCooldown = Math.max(0, flipCooldown - safeDt);
      if (aerialCooldown > 0) aerialCooldown = Math.max(0, aerialCooldown - safeDt);
      if (turtleCooldown > 0) turtleCooldown = Math.max(0, turtleCooldown - safeDt);

      // Controls locked (kickoff countdown, replay, match ended)
      if (controlsLocked || aiCar.isDemolished()) {
        wasControlsLocked = true;
        kickElapsed = 0;
        aerialActive = false;
        fastAerialStage = 0;
        flipPhase = 0;
        lastThrottle = 0;
        lastSteer = 0;
        lastDodgePitch = 0;
        lastJump = false;
        lastBoost = false;
        lastDrift = false;
        lastRollL = false;
        lastRollR = false;
        applyVirtual(aiCar);
        return;
      }

      if (wasControlsLocked) {
        wasControlsLocked = false;
        kickElapsed = 0;
        thinkTimer = 0;
      }
      kickElapsed += safeDt;

      const prof = DIFFICULTY_PROFILES[difficulty] ?? DIFFICULTY_PROFILES.medium;

      // Read live state
      aiCar.getPose(_aiPos, _aiFwd, _aiUp);
      aiCar.getVelocity(_aiVel);
      _aiLeft.crossVectors(_aiUp, _aiFwd).normalize();
      const aiBoost = aiCar.getBoost();
      const grounded = _aiPos.y < 0.42 && _aiUp.y > 0.65;
      const forwardSpeed = _aiVel.dot(_aiFwd);
      const totalSpeed = _aiVel.length();

      // Goal coordinates (Blue defends -HALF_L, attacks +HALF_L; Orange defends +HALF_L, attacks -HALF_L)
      const atkGoalZ = team === 'blue' ? ARENA.HALF_L : -ARENA.HALF_L;
      const ownGoalZ = team === 'blue' ? -ARENA.HALF_L : ARENA.HALF_L;
      const ownDirSign = Math.sign(ownGoalZ); // -1 for Blue, +1 for Orange
      const atkDirSign = -ownDirSign;

      // Collect active allies & opponents (zero GC)
      _activeAllies.length = 0;
      if (allAllies && allAllies.length > 0) {
        for (let i = 0; i < allAllies.length; i++) {
          const c = allAllies[i];
          if (c && c !== aiCar && !c.isDemolished()) _activeAllies.push(c);
        }
      } else if (allyCar && !allyCar.isDemolished()) {
        _activeAllies.push(allyCar);
      }

      _activeOpps.length = 0;
      if (allOpponents && allOpponents.length > 0) {
        for (let i = 0; i < allOpponents.length; i++) {
          const c = allOpponents[i];
          if (c && !c.isDemolished()) _activeOpps.push(c);
        }
      } else {
        if (!targetOpponent.isDemolished()) _activeOpps.push(targetOpponent);
        if (secondOpponent && !secondOpponent.isDemolished()) _activeOpps.push(secondOpponent);
      }

      // ============================================================
      // PRIORITY 1: Directional Flip / Speed-Flip Sequence Execution
      // ============================================================
      if (flipPhase > 0) {
        flipTimer += safeDt;
        if (flipPhase === 1) {
          // Jump initiation frame(s)
          lastThrottle = 0;
          lastSteer = flipSteer;
          lastDodgePitch = flipPitch;
          lastJump = true;
          lastBoost = flipBoost && aiBoost > 1;
          lastDrift = false;
          lastRollL = false;
          lastRollR = false;
          if (flipTimer >= 0.045) {
            flipPhase = 2;
            flipTimer = 0;
          }
        } else if (flipPhase === 2) {
          // Brief jump button release (allows clean second jump dodge trigger)
          lastThrottle = 0;
          lastSteer = flipSteer;
          lastDodgePitch = flipPitch;
          lastJump = false;
          lastBoost = flipBoost && aiBoost > 1;
          lastDrift = false;
          if (flipTimer >= 0.032) {
            flipPhase = 3;
            flipTimer = 0;
          }
        } else if (flipPhase === 3) {
          // Trigger directional dodge impulse!
          lastThrottle = 0;
          lastSteer = flipSteer;
          lastDodgePitch = flipPitch;
          lastJump = true;
          lastBoost = flipBoost && aiBoost > 1;
          if (flipTimer >= 0.05) {
            flipPhase = 4;
            flipTimer = 0;
          }
        } else {
          // Ride out flip & level nose/roll right as flip completes
          lastJump = false;
          lastThrottle = 1;
          // Speed-flip boost feather only while nose points forward
          lastBoost = flipBoost && _aiFwd.dot(_aiVel) > 0 && aiBoost > 1;
          lastSteer = 0;
          lastDodgePitch = 0;
          const uLeft = _worldUp.dot(_aiLeft);
          lastRollL = uLeft > 0.14;
          lastRollR = uLeft < -0.14;
          if (flipTimer >= 0.44 || (grounded && flipTimer > 0.2)) {
            flipPhase = 0;
            flipTimer = 0;
          }
        }
        applyVirtual(aiCar);
        return;
      }

      // ============================================================
      // PRIORITY 2: Active Pro Fast-Aerial & 3D Closed-Loop Flight
      // ============================================================
      const predCount = getSharedBallPrediction(ballPos, ballVel, ballSpin);

      if (aerialActive) {
        aerialElapsed += safeDt;

        // Continuously refine aerial target along live ball trajectory
        let bestIdx = -1;
        let bestScore = Infinity;
        for (let i = 0; i < predCount; i++) {
          const pt = _predPoints[i];
          const dtRemaining = pt.t;
          if (dtRemaining < 0.08 || dtRemaining > 2.2) continue;
          const d = Math.hypot(pt.x - _aiPos.x, pt.y - _aiPos.y, pt.z - _aiPos.z);
          if (d < 22.0 && pt.y >= 1.25 && pt.y <= prof.maxAerialHeight + 1.5) {
            // Check closing time consistency
            const reqSpeed = d / dtRemaining;
            if (reqSpeed <= 26.5) {
              const score = Math.abs(reqSpeed - Math.max(12, totalSpeed)) * 0.1 + dtRemaining;
              if (score < bestScore) {
                bestScore = score;
                bestIdx = i;
              }
            }
          }
        }

        if (bestIdx >= 0) {
          const pt = _predPoints[bestIdx];
          aerialTargetX = pt.x;
          aerialTargetY = pt.y;
          aerialTargetZ = pt.z;
          aerialInterceptT = pt.t;
        }

        // Compute strike offset: hit slightly behind ball relative to enemy goal corner!
        const aimCornerX =
          aerialTargetX >= 0
            ? clamp(-ARENA.GOAL_HALF_W * 0.45, -2.5, 2.5)
            : clamp(ARENA.GOAL_HALF_W * 0.45, -2.5, 2.5);
        aerialAimGoalX = aimCornerX;
        aerialAimGoalZ = atkGoalZ;

        let sgx = aerialAimGoalX - aerialTargetX;
        let sgz = aerialAimGoalZ - aerialTargetZ;
        const sgLen = Math.hypot(sgx, sgz) || 1;
        sgx /= sgLen;
        sgz /= sgLen;

        // If on wrong side of ball, just slam it wide away from own goal!
        if (sgz * atkDirSign < -0.25) {
          sgx = Math.sign(aerialTargetX || 1);
          sgz = atkDirSign * 0.35;
          const nLen = Math.hypot(sgx, sgz) || 1;
          sgx /= nLen;
          sgz /= nLen;
        }

        const hitX = aerialTargetX - sgx * (BALL_RADIUS * 0.58);
        const hitY = aerialTargetY - 0.12;
        const hitZ = aerialTargetZ - sgz * (BALL_RADIUS * 0.58);

        const toBallDist = Math.hypot(
          ballPos.x - _aiPos.x,
          ballPos.y - _aiPos.y,
          ballPos.z - _aiPos.z
        );
        const toHitDist = Math.hypot(hitX - _aiPos.x, hitY - _aiPos.y, hitZ - _aiPos.z);

        // Abort conditions so bot recovers cleanly instead of flying into outer walls
        const ballAlreadyGrounded =
          ballPos.y < BALL_RADIUS + 0.65 && Math.abs(ballVel.y) < 3.5 && _aiPos.y > 2.4;
        const missedAndOvershot =
          aerialElapsed > 0.6 &&
          toBallDist > 6.5 &&
          (hitX - _aiPos.x) * _aiVel.x + (hitZ - _aiPos.z) * _aiVel.z < -2.5;
        const noBoostLeft = aiBoost <= 0.5 && _aiPos.y < ballPos.y - 1.5;

        if (
          aerialElapsed > 2.6 ||
          (grounded && aerialElapsed > 0.4) ||
          ballAlreadyGrounded ||
          missedAndOvershot ||
          noBoostLeft
        ) {
          aerialActive = false;
          fastAerialStage = 0;
          aerialCooldown = 0.42;
        } else {
          // Compute 3D velocity-compensated nose aim direction!
          const tRem = clamp(
            bestIdx >= 0 ? aerialInterceptT : toHitDist / Math.max(10, totalSpeed),
            0.14,
            1.6
          );
          const invT2 = 2.0 / (tRem * tRem);
          const errX = hitX - _aiPos.x - _aiVel.x * tRem;
          const errY = hitY - _aiPos.y - _aiVel.y * tRem;
          const errZ = hitZ - _aiPos.z - _aiVel.z * tRem;

          _reqAccel.set(errX * invT2, errY * invT2 - AIR_GRAVITY, errZ * invT2);
          if (_reqAccel.lengthSq() < 1e-4) {
            _reqAccel.set(hitX - _aiPos.x, hitY - _aiPos.y, hitZ - _aiPos.z);
          }
          _desiredNose.copy(_reqAccel).normalize();

          // Stage 1-3: RLCS Fast Aerial Double-Jump Takeoff!
          if (fastAerialStage === 1) {
            // Frame 0..0.11s: Hold jump + pitch nose UP + boost
            lastThrottle = 0;
            lastJump = true;
            lastBoost = aiBoost > 0.5;
            lastDodgePitch = -0.88; // Negative dodgePitch pitches nose UP!
            lastSteer = clamp(_desiredNose.dot(_aiLeft) * 2.5, -1, 1);
            lastDrift = false;
            lastRollL = false;
            lastRollR = false;
            if (aerialElapsed >= 0.115) {
              fastAerialStage = 2;
            }
          } else if (fastAerialStage === 2) {
            // 0.115..0.15s: Release jump briefly while pitching nose UP + boosting
            lastThrottle = 0;
            lastJump = false;
            lastBoost = aiBoost > 0.5;
            lastDodgePitch = -0.85;
            lastSteer = clamp(_desiredNose.dot(_aiLeft) * 2.5, -1, 1);
            lastDrift = false;
            if (aerialElapsed >= 0.152) {
              fastAerialStage = prof.allowFastAerial ? 3 : 4;
            }
          } else if (fastAerialStage === 3) {
            // 0.152..0.215s: NEUTRAL Second Jump (+5.15 m/s vertical double-jump boost without flipping!)
            lastThrottle = 0;
            lastJump = true;
            lastDodgePitch = 0; // MUST be 0 on second jump so car does double-jump instead of side/front flip!
            lastSteer = 0;
            lastBoost = aiBoost > 0.5;
            lastDrift = false;
            lastRollL = false;
            lastRollR = false;
            if (aerialElapsed >= 0.215) {
              fastAerialStage = 4;
            }
          } else {
            // Stage 4: Closed-loop 3D Proportional-Derivative Attitude Controller
            const localLeft = _desiredNose.dot(_aiLeft);
            const localUp = _desiredNose.dot(_aiUp);
            const noseDot = _aiFwd.dot(_desiredNose);

            lastThrottle = 0;
            lastJump = false;
            lastDrift = false;
            // Yaw: +localLeft -> steer > 0 turns nose LEFT (+left)
            lastSteer = clamp(localLeft * 3.4, -1, 1);
            // Pitch: +localUp -> target is ABOVE nose -> NEGATIVE dodgePitch tilts nose UP!
            lastDodgePitch = clamp(-localUp * 3.4, -1, 1);

            // Auto-level roll smoothly so lift & pitch stay predictable
            const uLeft = _worldUp.dot(_aiLeft);
            if (_aiUp.y < -0.15) {
              lastRollL = uLeft >= 0;
              lastRollR = uLeft < 0;
            } else {
              lastRollL = uLeft > 0.1;
              lastRollR = uLeft < -0.1;
            }

            // Feather boost efficiently: fire full boost when aligned, feather when correcting!
            lastBoost = aiBoost > 0.5 && noseDot > (toBallDist < 5.5 ? 0.38 : 0.62);

            // Mid-air Dodge Strike when close at peak intercept for booming pro finish!
            if (
              !prof.allowFastAerial &&
              prof.allowPowershotFlip &&
              flipCooldown <= 0 &&
              toBallDist < 2.85 &&
              aerialElapsed < 1.15 &&
              noseDot > 0.72
            ) {
              const bx = ballPos.x - _aiPos.x;
              const bz = ballPos.z - _aiPos.z;
              const bLen = Math.hypot(bx, bz) || 1;
              const steerRel = clamp(((bx / bLen) * _aiLeft.x + (bz / bLen) * _aiLeft.z) * 1.4, -1, 1);
              startDodge(steerRel, 0.85, aiBoost > 4);
              applyVirtual(aiCar);
              return;
            }
          }
          applyVirtual(aiCar);
          return;
        }
      }

      // ============================================================
      // PRIORITY 3: Airborne / Wall / Turtle Recovery + Wave-Dash
      // ============================================================
      if (!grounded && !aerialActive) {
        const uLeft = _worldUp.dot(_aiLeft);
        // Upside-down on floor ("turtle") -> tap jump to snap upright immediately
        if (_aiPos.y < 0.75 && _aiUp.y < 0.15 && turtleCooldown <= 0) {
          turtleCooldown = 0.55;
          lastThrottle = 0;
          lastSteer = 0;
          lastDodgePitch = 0;
          lastJump = true;
          lastBoost = false;
          lastDrift = false;
          lastRollL = true;
          lastRollR = false;
          applyVirtual(aiCar);
          return;
        }

        // Pro Wave-Dash on landing!
        if (
          prof.allowWaveDash &&
          flipCooldown <= 0 &&
          _aiPos.y > 0.24 &&
          _aiPos.y < 0.64 &&
          _aiVel.y < -1.2 &&
          _aiUp.y > 0.75 &&
          totalSpeed < 19.5
        ) {
          startDodge(0, 1.0, aiBoost > 8, true);
          applyVirtual(aiCar);
          return;
        }

        // Aim nose toward ball or defensive recovery & level wings!
        const recX = ballPos.x - _aiPos.x;
        const recZ = ballPos.z - _aiPos.z;
        const rLen = Math.hypot(recX, recZ) || 1;
        const ux = recX / rLen;
        const uz = recZ / rLen;

        lastThrottle = 1;
        lastJump = false;
        lastDrift = false;
        lastSteer = clamp((ux * _aiLeft.x + uz * _aiLeft.z) * 2.8, -1, 1);
        // Keep nose slightly pitched flat (_aiFwd.y -> 0) for smooth landing
        lastDodgePitch = clamp(_aiFwd.y * 2.5, -0.7, 0.7);
        lastRollL = _aiUp.y < -0.1 ? uLeft >= 0 : uLeft > 0.08;
        lastRollR = _aiUp.y < -0.1 ? uLeft < 0 : uLeft < -0.08;
        lastBoost =
          prof.boostAggression > 0.8 &&
          _aiVel.y < -4 &&
          _aiPos.y > 2.2 &&
          _aiFwd.y < -0.25 &&
          aiBoost > 25;
        applyVirtual(aiCar);
        return;
      }

      // ============================================================
      // PRIORITY 4: Ground & Tactical Decision Update (thinkInterval)
      // ============================================================
      thinkTimer -= safeDt;
      if (thinkTimer > 0 && prof.thinkInterval > 0) {
        applyVirtual(aiCar);
        return;
      }
      thinkTimer = prof.thinkInterval;

      // Wall / Corner Stuck Detection (> 1 second)
      const curBallDist = Math.hypot(ballPos.x - _aiPos.x, ballPos.z - _aiPos.z);
      const hittingWall =
        (Math.abs(_aiPos.x) > ARENA.HALF_W - 2.2 || Math.abs(_aiPos.z) > ARENA.HALF_L - 2.0 || _aiPos.y > 1.8) &&
        totalSpeed < 2.5;
      if (hittingWall || (Math.abs(curBallDist - lastDistToBall) < 0.08 && totalSpeed < 1.8)) {
        stuckTimer += Math.max(safeDt, prof.thinkInterval);
      } else {
        stuckTimer = Math.max(0, stuckTimer - safeDt * 2);
      }
      lastDistToBall = curBallDist;

      if (stuckTimer > 1.0) {
        stuckTimer = 0;
        aiCar.setSpawnPose(
          clamp(_aiPos.x * 0.4, -(ARENA.HALF_W - 3), ARENA.HALF_W - 3),
          0.1,
          clamp(_aiPos.z * 0.4, -(ARENA.HALF_L - 3), ARENA.HALF_L - 3),
          -Math.sign(_aiPos.x || 1),
          0,
          -Math.sign(_aiPos.z || 1)
        );
        aiCar.reset();
        return;
      }

      // ============================================================
      // A. KICKOFF MODE (Speed-Flip Kickoff for Hard / Impossible!)
      // ============================================================
      const isKickoffBall =
        Math.hypot(ballPos.x, ballPos.z) < 0.65 &&
        ballVel.lengthSq() < 0.08 &&
        kickElapsed < 2.8;

      if (isKickoffBall) {
        // Check if teammate is strictly closer to ball (2v2 / 3v3 / 4v4 kickoff discipline!)
        let teammateHasKickoff = false;
        const myKickDist = Math.hypot(_aiPos.x, _aiPos.z);
        for (let i = 0; i < _activeAllies.length; i++) {
          _activeAllies[i].getPose(_allyPos, _allyFwd);
          const allyDist = Math.hypot(_allyPos.x, _allyPos.z);
          if (allyDist < myKickDist - 0.8) {
            teammateHasKickoff = true;
            break;
          }
          // Tie-breaker: player slot or left-side goes!
          if (Math.abs(allyDist - myKickDist) <= 0.8 && _allyPos.x > _aiPos.x + 0.5) {
            teammateHasKickoff = true;
            break;
          }
        }

        if (teammateHasKickoff && _activeAllies.length > 0 && difficulty !== 'easy') {
          // 2nd man goes for corner big boost or cheats mid!
          const padIdx = _aiPos.x >= 0 ? (team === 'blue' ? 1 : 3) : team === 'blue' ? 0 : 2;
          const pad = BIG_BOOST_COORDS[padIdx];
          const tgtX = pad && aiBoost < 55 ? pad[0] : 0;
          const tgtZ = pad && aiBoost < 55 ? pad[1] : ownGoalZ * 0.42;
          const dx = tgtX - _aiPos.x;
          const dz = tgtZ - _aiPos.z;
          const dist = Math.hypot(dx, dz) || 1;
          const localLeft = (dx / dist) * _aiLeft.x + (dz / dist) * _aiLeft.z;
          const fwdDot = (dx / dist) * _aiFwd.x + (dz / dist) * _aiFwd.z;
          lastThrottle = prof.maxThrottle;
          lastSteer = clamp(localLeft * 3.0, -1, 1);
          lastDodgePitch = 0;
          lastJump = false;
          lastBoost = fwdDot > 0.75 && aiBoost > 12;
          lastDrift = fwdDot < 0.4 && totalSpeed > 6;
          lastRollL = false;
          lastRollR = false;
          applyVirtual(aiCar);
          return;
        }

        // Primary Kickoff Runner!
        const aimX = 0;
        const aimZ = -atkDirSign * (BALL_RADIUS * 0.65); // Approach straight through center toward enemy goal
        const dx = aimX - _aiPos.x;
        const dz = aimZ - _aiPos.z;
        const dist = Math.hypot(dx, dz) || 1;
        const ux = dx / dist;
        const uz = dz / dist;
        const localLeft = ux * _aiLeft.x + uz * _aiLeft.z;
        const fwdDot = ux * _aiFwd.x + uz * _aiFwd.z;

        // Speed-Flip Kickoff for Pro AI!
        if (
          prof.allowSpeedFlipKickoff &&
          flipCooldown <= 0 &&
          dist > 8.5 &&
          dist < 17.5 &&
          totalSpeed > 13.5 &&
          fwdDot > 0.9 &&
          kickElapsed > 0.28
        ) {
          startDodge(clamp(localLeft * 1.8 + (_aiPos.x > 0 ? -0.35 : 0.35), -0.55, 0.55), 0.9, aiBoost > 3);
          applyVirtual(aiCar);
          return;
        }

        // Final 50/50 challenge flip right at the ball!
        if (
          prof.allowPowershotFlip &&
          flipCooldown <= 0 &&
          curBallDist < 2.8 &&
          fwdDot > 0.8
        ) {
          startDodge(clamp(localLeft * 1.4, -0.45, 0.45), 1.0, false);
          applyVirtual(aiCar);
          return;
        }

        lastThrottle = prof.maxThrottle;
        lastSteer = clamp(localLeft * 3.2, -1, 1);
        lastDodgePitch = 0;
        lastJump = false;
        lastBoost =
          aiBoost > 4 &&
          prof.boostAggression > 0.4 &&
          fwdDot > 0.78 &&
          totalSpeed < MAX_SUPERSONIC_SPD - 0.5;
        lastDrift = fwdDot < 0.45 && totalSpeed > 8;
        lastRollL = false;
        lastRollR = false;
        applyVirtual(aiCar);
        return;
      }

      // ============================================================
      // B. THREAT ANALYSIS & TEAM ROLE ASSIGNMENT
      // ============================================================
      // 1) Check if ball is threatening our goal along prediction
      let threatDetected = false;
      let threatPointIdx = -1;
      for (let i = 0; i < predCount; i++) {
        const pt = _predPoints[i];
        const nearOurGoalZ =
          team === 'blue' ? pt.z <= -ARENA.HALF_L + 6.5 : pt.z >= ARENA.HALF_L - 6.5;
        if (nearOurGoalZ && Math.abs(pt.x) < ARENA.GOAL_HALF_W + 2.8) {
          threatDetected = true;
          threatPointIdx = i;
          break;
        }
      }

      // 2) Evaluate closest opponent time-to-ball
      let oppMinTime = Infinity;
      for (let i = 0; i < _activeOpps.length; i++) {
        _activeOpps[i].getPose(_oppPos, _oppFwd);
        const oppD = Math.hypot(ballPos.x - _oppPos.x, ballPos.z - _oppPos.z);
        const estT = oppD / 16.5;
        if (estT < oppMinTime) oppMinTime = estT;
      }

      // 3) Evaluate multi-car team rotation role (1st Man vs Support vs Back-Post)
      let role: 'attack' | 'support' | 'goalie' = 'attack';
      if (_activeAllies.length > 0 && difficulty !== 'easy') {
        const myArrTime = estimateGroundArrivalTime(
          _aiPos,
          _aiFwd,
          _aiVel,
          aiBoost,
          ballPos.x,
          ballPos.z,
          prof.maxThrottle
        );
        const myGoalSide =
          team === 'blue' ? _aiPos.z <= ballPos.z + 2.0 : _aiPos.z >= ballPos.z - 2.0;
        let closerAllies = 0;
        let hasGoalieBehindMe = false;

        for (let i = 0; i < _activeAllies.length; i++) {
          const ally = _activeAllies[i];
          ally.getPose(_allyPos, _allyFwd);
          const allyGoalSide =
            team === 'blue' ? _allyPos.z <= ballPos.z + 2.0 : _allyPos.z >= ballPos.z - 2.0;
          const allyDist = Math.hypot(ballPos.x - _allyPos.x, ballPos.z - _allyPos.z);
          const myDist = Math.hypot(ballPos.x - _aiPos.x, ballPos.z - _aiPos.z);
          const allyCloser =
            (allyGoalSide && !myGoalSide) ||
            (allyGoalSide === myGoalSide && allyDist < myDist - 1.5);
          if (allyCloser) closerAllies++;
          if (
            team === 'blue'
              ? _allyPos.z < _aiPos.z - 4.0
              : _allyPos.z > _aiPos.z + 4.0
          ) {
            hasGoalieBehindMe = true;
          }
        }

        if (threatDetected && (!hasGoalieBehindMe || myArrTime < 1.25)) {
          role = 'attack'; // Immediately challenge/save!
        } else if (closerAllies >= 2) {
          role = 'goalie';
        } else if (closerAllies === 1) {
          role = !hasGoalieBehindMe && !myGoalSide ? 'goalie' : 'support';
        } else {
          role = 'attack';
        }
      }

      // ============================================================
      // C. CHECK PRO AERIAL LAUNCH OPPORTUNITY (Hard / Impossible!)
      // ============================================================
      if (
        role === 'attack' &&
        prof.allowAerials &&
        aerialCooldown <= 0 &&
        aiBoost >= 18 &&
        _aiPos.y < 0.65
      ) {
        const minAerialH = BALL_RADIUS + (difficulty === 'impossible' ? 0.72 : 1.05);
        for (let i = 4; i < predCount; i++) {
          const pt = _predPoints[i];
          if (pt.y < minAerialH || pt.y > prof.maxAerialHeight) continue;
          if (pt.t > 2.1) break;

          // Verify we are goal-side or threatening enemy net / saving our own net
          const isDefensiveSave =
            threatDetected ||
            (team === 'blue' ? pt.z < -8 : pt.z > 8);
          const isGoodOffensiveAngle =
            team === 'blue' ? _aiPos.z <= pt.z + 4.0 : _aiPos.z >= pt.z - 4.0;
          if (!isDefensiveSave && !isGoodOffensiveAngle) continue;

          if (
            canReachAerialPoint(
              _aiPos,
              _aiVel,
              _aiFwd,
              aiBoost,
              pt.x,
              pt.y,
              pt.z,
              pt.t,
              prof.allowFastAerial
            )
          ) {
            aerialActive = true;
            aerialElapsed = 0;
            fastAerialStage = 1;
            aerialTargetX = pt.x;
            aerialTargetY = pt.y;
            aerialTargetZ = pt.z;
            aerialInterceptT = pt.t;
            lastThrottle = 0;
            lastJump = true;
            lastBoost = true;
            lastDodgePitch = -0.88;
            lastSteer = 0;
            lastDrift = false;
            lastRollL = false;
            lastRollR = false;
            applyVirtual(aiCar);
            return;
          }
        }
      }

      // ============================================================
      // D. COMPUTE OPTIMAL TARGET POINT BY ROLE
      // ============================================================
      let targetX = ballPos.x;
      let targetZ = ballPos.z;
      let targetIsBall = false;
      let wantPowershot = false;
      let wantBoostUrgent = false;

      if (role === 'goalie') {
        // Back-post rotation: anchor at opposite X side of our goal crease!
        const backPostX = -Math.sign(ballPos.x || 1) * (ARENA.GOAL_HALF_W * 0.65);
        const backPostZ = ownGoalZ - ownDirSign * 3.8;
        targetX = backPostX;
        targetZ = backPostZ;
        wantBoostUrgent = threatDetected;
      } else if (role === 'support') {
        // Midfield attack support / rebound shadow lane behind 1st man
        const supZ = clamp(
          ballPos.z - atkDirSign * 11.5,
          -ARENA.HALF_L + 6,
          ARENA.HALF_L - 6
        );
        const supX = clamp(-ballPos.x * 0.45, -(ARENA.HALF_W - 5), ARENA.HALF_W - 5);
        targetX = supX;
        targetZ = supZ;
        // Opportunistic big boost grab if nearby & on the way
        if (aiBoost < 42) {
          let bestPadDist = 11.5;
          for (let p = 0; p < BIG_BOOST_COORDS.length; p++) {
            if (!boostPads.isBigReady(p)) continue;
            const c = BIG_BOOST_COORDS[p];
            const d = Math.hypot(c[0] - _aiPos.x, c[1] - _aiPos.z);
            const towardOwn = (c[1] - _aiPos.z) * ownDirSign > -4;
            if (d < bestPadDist && towardOwn) {
              bestPadDist = d;
              targetX = c[0];
              targetZ = c[1];
            }
          }
        }
      } else {
        // ATTACKER / PRIMARY DEFENDER
        // Solve earliest reachable ground/low-jump intercept along trajectory!
        let bestIdx = 0;
        let foundIntercept = false;
        for (let i = 0; i < predCount; i++) {
          const pt = _predPoints[i];
          if (pt.y > BALL_RADIUS + 1.65) continue; // High balls handled by aerial or bounce wait
          const arrT = estimateGroundArrivalTime(
            _aiPos,
            _aiFwd,
            _aiVel,
            aiBoost,
            pt.x,
            pt.z,
            prof.maxThrottle
          );
          if (arrT <= pt.t + 0.08) {
            bestIdx = i;
            foundIntercept = true;
            break;
          }
        }
        if (!foundIntercept) {
          // Wait/drive toward landing spot
          bestIdx = predCount - 1;
          for (let i = 0; i < predCount; i++) {
            if (_predPoints[i].y <= BALL_RADIUS + 1.35) {
              bestIdx = i;
              break;
            }
          }
        }

        const pred = _predPoints[bestIdx];
        const bx = pred.x;
        const bz = pred.z;

        // Check whether AI is goal-side (can shoot cleanly) or wrong-side (risks own-goal!)
        const carGoalDist = Math.abs(_aiPos.z - ownGoalZ);
        const ballGoalDist = Math.abs(bz - ownGoalZ);
        const onWrongSide = carGoalDist > ballGoalDist + 1.4;

        if (onWrongSide && difficulty !== 'easy') {
          // Shadow Defense / Wide Arc around ball so we NEVER own-goal!
          if (prof.allowShadowDefense && oppMinTime < 0.85 && !threatDetected) {
            // Sprint straight to goal-side shadow lane!
            const shadowX = clamp(bx * 0.55, -(ARENA.GOAL_HALF_W + 2.5), ARENA.GOAL_HALF_W + 2.5);
            const shadowZ = clamp(
              bz + ownDirSign * 7.5,
              -ARENA.HALF_L + 2.5,
              ARENA.HALF_L - 2.5
            );
            targetX = shadowX;
            targetZ = shadowZ;
            wantBoostUrgent = true;
          } else {
            // Wide sweeping wrap-around path outside the ball
            const sideSign = _aiPos.x >= bx ? 1 : -1;
            const wrapOffset = Math.abs(bx) > ARENA.HALF_W - 4.5 ? -Math.sign(bx) * 3.8 : sideSign * 3.8;
            targetX = clamp(bx + wrapOffset, -(ARENA.HALF_W - 2.0), ARENA.HALF_W - 2.0);
            targetZ = clamp(
              bz + ownDirSign * 5.2,
              -ARENA.HALF_L + 1.5,
              ARENA.HALF_L - 1.5
            );
            wantBoostUrgent = threatDetected;
          }
        } else {
          // Clean Shot / Clear Geometry!
          targetIsBall = true;
          // Aim at opponent open goal corner (away from defender if known)
          let aimGoalX = 0;
          if (_activeOpps.length > 0 && difficulty !== 'easy') {
            _activeOpps[0].getPose(_oppPos, _oppFwd);
            aimGoalX = _oppPos.x >= 0 ? -ARENA.GOAL_HALF_W * 0.52 : ARENA.GOAL_HALF_W * 0.52;
          }
          // If clearing from our own corner, aim toward enemy corner/sidewall safely
          if (Math.abs(bz - ownGoalZ) < 12 && Math.abs(bx) > ARENA.GOAL_HALF_W) {
            aimGoalX = Math.sign(bx) * ARENA.HALF_W * 0.65;
          }

          let shotDx = aimGoalX - bx;
          let shotDz = atkGoalZ - bz;
          const shotLen = Math.hypot(shotDx, shotDz) || 1;
          shotDx /= shotLen;
          shotDz /= shotLen;

          // Offset hit point behind ball along shot vector; farther back when mis-aligned
          const toBx = bx - _aiPos.x;
          const toBz = bz - _aiPos.z;
          const toBLen = Math.hypot(toBx, toBz) || 1;
          const alignDot = clamp((toBx / toBLen) * shotDx + (toBz / toBLen) * shotDz, -1, 1);
          const behindDist = BALL_RADIUS * (alignDot > 0.72 ? 0.65 : 1.55);

          targetX = bx - shotDx * behindDist;
          targetZ = bz - shotDz * behindDist;

          // Add controlled error jitter ONLY for Easy / Medium
          if (prof.aimErrorMax > 0.01) {
            const jitterX = Math.sin(noisePhase * 1.37) * prof.aimErrorMax;
            const jitterZ = Math.cos(noisePhase * 0.91) * prof.aimErrorMax * 0.5;
            targetX += jitterX;
            targetZ += jitterZ;
          }

          wantPowershot = alignDot > 0.78 && curBallDist < 3.6 && pred.y < BALL_RADIUS + 1.1;
          wantBoostUrgent =
            threatDetected ||
            (alignDot > 0.72 && curBallDist > 4.5 && totalSpeed < MAX_SUPERSONIC_SPD - 1.0);
        }

        // Emergency Save Override: if a shot is about to enter our net, sprint directly to goal-line intercept!
        if (threatDetected && threatPointIdx >= 0) {
          const tp = _predPoints[threatPointIdx];
          if (Math.abs(_aiPos.z - tp.z) < 16) {
            targetX = tp.x;
            targetZ = tp.z;
            targetIsBall = true;
            wantBoostUrgent = true;
            wantPowershot = curBallDist < 3.2;
          }
        }
      }

      // Low-boost pad detours on Hard / Impossible when cruising (not urgent)
      if (!wantBoostUrgent && !targetIsBall && aiBoost < 38 && difficulty !== 'easy') {
        let bestPadDist = 9.0;
        for (let p = 0; p < BIG_BOOST_COORDS.length; p++) {
          if (!boostPads.isBigReady(p)) continue;
          const pad = BIG_BOOST_COORDS[p];
          const d = Math.hypot(pad[0] - _aiPos.x, pad[1] - _aiPos.z);
          if (d < bestPadDist) {
            bestPadDist = d;
            targetX = pad[0];
            targetZ = pad[1];
          }
        }
      } else if (
        difficulty === 'impossible' &&
        aiBoost < 75 &&
        !wantBoostUrgent &&
        curBallDist > 12
      ) {
        // Subtle small-pad pathing along current drive lane!
        const dirToTgtX = targetX - _aiPos.x;
        const dirToTgtZ = targetZ - _aiPos.z;
        const dirLen = Math.hypot(dirToTgtX, dirToTgtZ) || 1;
        for (let s = 0; s < SMALL_BOOST_COORDS.length; s++) {
          const pad = SMALL_BOOST_COORDS[s];
          const px = pad[0] - _aiPos.x;
          const pz = pad[1] - _aiPos.z;
          const pd = Math.hypot(px, pz);
          if (pd > 2.5 && pd < Math.min(11, dirLen * 0.6)) {
            const dot = (px / pd) * (dirToTgtX / dirLen) + (pz / pd) * (dirToTgtZ / dirLen);
            if (dot > 0.94) {
              targetX = pad[0];
              targetZ = pad[1];
              break;
            }
          }
        }
      }

      // ============================================================
      // E. GROUND STEERING, POWERSLIDE, BOOST & SHOT DODGE
      // ============================================================
      targetX = clamp(targetX, -(ARENA.HALF_W - 1.2), ARENA.HALF_W - 1.2);
      targetZ = clamp(targetZ, -(ARENA.HALF_L + ARENA.GOAL_DEPTH - 1.2), ARENA.HALF_L + ARENA.GOAL_DEPTH - 1.2);

      _toTarget.set(targetX - _aiPos.x, 0, targetZ - _aiPos.z);
      const tDist = _toTarget.length() || 1;
      _toTarget.divideScalar(tDist);

      const fwdHorizLen = Math.hypot(_aiFwd.x, _aiFwd.z) || 1;
      const fhx = _aiFwd.x / fwdHorizLen;
      const fhz = _aiFwd.z / fwdHorizLen;
      const lhx = _aiLeft.x;
      const lhz = _aiLeft.z;

      const fwdDot = clamp(fhx * _toTarget.x + fhz * _toTarget.z, -1, 1);
      const localLeft = _toTarget.x * lhx + _toTarget.z * lhz;

      // Powershot / Goal-line Save Dodge Strike!
      if (
        prof.allowPowershotFlip &&
        wantPowershot &&
        flipCooldown <= 0 &&
        curBallDist < 2.95 &&
        ballPos.y < BALL_RADIUS + 1.2 &&
        fwdDot > 0.65 &&
        totalSpeed > 8.5
      ) {
        const bx = ballPos.x - _aiPos.x;
        const bz = ballPos.z - _aiPos.z;
        const bLen = Math.hypot(bx, bz) || 1;
        const flipLeft = clamp(((bx / bLen) * lhx + (bz / bLen) * lhz) * 1.4, -0.7, 0.7);
        startDodge(flipLeft, 0.95, false);
        applyVirtual(aiCar);
        return;
      }

      // Long-chase Speed-Flip on Hard / Impossible to get supersonic with zero/low boost!
      if (
        prof.allowSpeedFlipKickoff &&
        flipCooldown <= 0 &&
        tDist > 16.5 &&
        fwdDot > 0.94 &&
        totalSpeed > 13.0 &&
        totalSpeed < MAX_SUPERSONIC_SPD - 2.2 &&
        (!targetIsBall || curBallDist > 14.5) &&
        aiBoost < 40
      ) {
        startDodge(clamp(localLeft * 1.3, -0.42, 0.42), 0.92, aiBoost > 8);
        applyVirtual(aiCar);
        return;
      }

      // Reverse half-flip / sharp turn decision
      if (fwdDot < -0.58 && tDist < 4.8) {
        // Short backup when target is directly behind bumper
        lastThrottle = -0.85;
        lastSteer = localLeft >= 0 ? -1 : 1;
        lastDrift = false;
        lastBoost = false;
      } else {
        // Crisp proportional steering + handbrake powerslide on sharp cuts!
        const steerCmd = clamp(localLeft * (3.3 * prof.turnAggression), -1, 1);
        const sharpCut = fwdDot < 0.35 && totalSpeed > 7.5 && tDist > 2.2;
        lastSteer = steerCmd;
        lastDrift = sharpCut && difficulty !== 'easy';
        // Slight throttle modulation only on super-tight turns if not drifting
        lastThrottle =
          sharpCut && !lastDrift
            ? prof.maxThrottle * 0.45
            : prof.maxThrottle;

        // Smart Boost Management (boost to supersonic, conserve once already at max supersonic!)
        const minReserve = (1 - prof.maxBoostUseRatio) * 100;
        const alreadySupersonic = forwardSpeed >= MAX_SUPERSONIC_SPD - 0.55;
        const shouldFireBoost =
          aiBoost > minReserve &&
          fwdDot > 0.8 &&
          !alreadySupersonic &&
          (wantBoostUrgent ||
            (tDist > 7.5 && prof.boostAggression > 0.3) ||
            (targetIsBall && curBallDist < 12 && forwardSpeed < 17.5));
        lastBoost = shouldFireBoost && Math.random() <= prof.boostAggression + 0.08;
      }

      lastDodgePitch = 0;
      lastJump = false;
      lastRollL = false;
      lastRollR = false;
      applyVirtual(aiCar);
    },
  };
}
