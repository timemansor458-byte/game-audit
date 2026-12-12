import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSmartAiController } from './aiBrain';
import { createArenaStructure } from './arenaStructure';
import { BALL_GRAVITY, BALL_RADIUS, BallImpactKind, CarCollisionState, createStadiumBall } from './ball';
import { createBoostPadsSystem } from './boostPads';
import { createStadiumCar, preloadAllCarModels, StadiumCar } from './car';
import {
  applyArenaLayout,
  ARENA,
  ARENA_LAYOUTS,
  ArenaSurfaceSample,
  getActiveArenaLayout,
  PerimeterNormalSample,
  sampleArenaSurface,
  samplePerimeterNormal,
} from './constants';
import { createRealisticCrowd } from './crowd';
import { GamepadPoller, GamepadPollResult } from './gamepad';
import { createGoalExplosion } from './goalExplosion';
import {
  LanMultiplayerClient,
  NetCarPacked,
  NetEventMsg,
  NetGuestInput,
  NetStateSnapshot,
} from './multiplayer';
import { PHYSICS_CONFIG } from './physicsConfig';
import { createGoalReplayRecorder, ReplayFrame } from './replay';
import {
  DEFAULT_SLOT_CUSTOMIZATIONS,
  DEFAULT_P1_BINDINGS,
  DEFAULT_P1_CUSTOMIZATION,
  DEFAULT_P1_GAMEPAD_BINDINGS,
  DEFAULT_P2_BINDINGS,
  DEFAULT_P2_CUSTOMIZATION,
  DEFAULT_P2_GAMEPAD_BINDINGS,
  PersistedGameSettings,
} from './settings';
import { createTurfAndField } from './turfAndField';
import {
  ArenaLayoutId,
  ArenaThemeId,
  AtmospherePresetId,
  CameraPresetId,
  CarCustomization,
  CarHudState,
  CarModelId,
  CrowdMoodId,
  DifficultyId,
  DualCarHudState,
  GameModeId,
  GamepadBindings,
  GoalExplosionId,
  KeyBindings,
  KickoffStep,
  LanSlotInfo,
  LoadingProgressState,
  LobbyMemberInfo,
  LobbyOverlayMemberPos,
  LobbyOverlayScreenPos,
  MatchEventBanner,
  MatchPhase,
  MatchSizeId,
  MatchState,
  MatchStats,
  OnboardingStepInfo,
  PerfStats,
  PlayerMatchStat,
  QualityPresetId,
  ReplayAngleId,
  ReplayHudState,
  SlotIndex,
  SplitScreenLayout,
  StadiumController,
  StartLanMatchConfig,
  StartMatchConfig,
  WeatherPresetId,
} from './types';
import { createWeatherSystem } from './weather';

interface AtmosphereConfig {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  floodIntensity: number;
  exposure: number;
}

const ATMOSPHERES: Record<AtmospherePresetId, AtmosphereConfig> = {
  morning: {
    skyTop: new THREE.Color('#2563eb'),
    skyHorizon: new THREE.Color('#fde68a'),
    fogColor: new THREE.Color('#f7c98e'),
    fogDensity: 0.00105,
    sunColor: new THREE.Color('#fff2d6'),
    sunIntensity: 2.35,
    sunPos: new THREE.Vector3(84, 76, -64),
    hemiSky: new THREE.Color('#a5d8ff'),
    hemiGround: new THREE.Color('#22542b'),
    hemiIntensity: 0.52,
    floodIntensity: 0.72,
    exposure: 0.96,
  },
  golden: {
    skyTop: new THREE.Color('#13294d'),
    skyHorizon: new THREE.Color('#eb934c'),
    fogColor: new THREE.Color('#bc784e'),
    fogDensity: 0.00138,
    sunColor: new THREE.Color('#ffd39e'),
    sunIntensity: 2.22,
    sunPos: new THREE.Vector3(96, 68, -78),
    hemiSky: new THREE.Color('#7ca8e6'),
    hemiGround: new THREE.Color('#15331d'),
    hemiIntensity: 0.44,
    floodIntensity: 1.45,
    exposure: 0.98,
  },
  daylight: {
    skyTop: new THREE.Color('#1757ab'),
    skyHorizon: new THREE.Color('#b0daf7'),
    fogColor: new THREE.Color('#95c5e6'),
    fogDensity: 0.00110,
    sunColor: new THREE.Color('#fff5e4'),
    sunIntensity: 2.28,
    sunPos: new THREE.Vector3(76, 122, 56),
    hemiSky: new THREE.Color('#9ad0ff'),
    hemiGround: new THREE.Color('#194222'),
    hemiIntensity: 0.48,
    floodIntensity: 0.50,
    exposure: 0.95,
  },
  evening: {
    skyTop: new THREE.Color('#141838'),
    skyHorizon: new THREE.Color('#c2410c'),
    fogColor: new THREE.Color('#4a2944'),
    fogDensity: 0.00150,
    sunColor: new THREE.Color('#ff9e64'),
    sunIntensity: 1.95,
    sunPos: new THREE.Vector3(-86, 40, -70),
    hemiSky: new THREE.Color('#6474c8'),
    hemiGround: new THREE.Color('#182a1d'),
    hemiIntensity: 0.42,
    floodIntensity: 2.15,
    exposure: 1.00,
  },
  night: {
    skyTop: new THREE.Color('#030712'),
    skyHorizon: new THREE.Color('#10203a'),
    fogColor: new THREE.Color('#091324'),
    fogDensity: 0.00168,
    sunColor: new THREE.Color('#e8f2ff'),
    sunIntensity: 1.85,
    sunPos: new THREE.Vector3(-68, 98, 68),
    hemiSky: new THREE.Color('#3b5b8c'),
    hemiGround: new THREE.Color('#0c1f12'),
    hemiIntensity: 0.38,
    floodIntensity: 2.45,
    exposure: 1.04,
  },
};

const _orbitalSkyTint = new THREE.Color('#040814');
const _orbitalHorizTint = new THREE.Color('#0c1c3b');
const _orbitalFogTint = new THREE.Color('#071022');
const _cyberSkyTint = new THREE.Color('#07091c');
const _cyberHorizTint = new THREE.Color('#23124d');
const _cyberFogTint = new THREE.Color('#0c1028');

const KICKOFF_FORMATIONS: ReadonlyArray<{
  blue: readonly [number, number];
  orange: readonly [number, number];
}> = [
  { blue: [-20.48, -25.60], orange: [20.48, 25.60] },
  { blue: [2.56, -38.40], orange: [-2.56, 38.40] },
  { blue: [0, -46.08], orange: [0, 46.08] },
  { blue: [20.48, -25.60], orange: [-20.48, 25.60] },
  { blue: [-2.56, -38.40], orange: [2.56, 38.40] },
];

const CAMERA_PRESETS: Record<
  Exclude<CameraPresetId, 'chase'>,
  { pos: THREE.Vector3; target: THREE.Vector3; autoRotate: boolean }
> = {
  orbit: {
    pos: new THREE.Vector3(64, 34, 72),
    target: new THREE.Vector3(0, 1.8, 0),
    autoRotate: true,
  },
  broadcast: {
    pos: new THREE.Vector3(74, 28, 0),
    target: new THREE.Vector3(0, 1.8, 0),
    autoRotate: false,
  },
  pitch: {
    pos: new THREE.Vector3(-14, 2.2, -32),
    target: new THREE.Vector3(0, 2.8, 38),
    autoRotate: false,
  },
  goal: {
    pos: new THREE.Vector3(0, 3.8, -(ARENA.HALF_L + 3.8)),
    target: new THREE.Vector3(0, 2.0, 18),
    autoRotate: false,
  },
  stands: {
    pos: new THREE.Vector3(-52, 14.5, 28),
    target: new THREE.Vector3(0, 1.5, 0),
    autoRotate: false,
  },
};

const syncCameraPresetsToArena = () => {
  const sx = ARENA.HALF_W / 40.96;
  const sz = ARENA.HALF_L / 51.2;
  const sy = ARENA.CEILING_H / 20.48;
  CAMERA_PRESETS.orbit.pos.set(64 * sx, 34 * sy, 72 * sz);
  CAMERA_PRESETS.broadcast.pos.set(74 * sx, 28 * sy, 0);
  CAMERA_PRESETS.pitch.pos.set(-14 * sx, 2.2 * Math.max(0.85, sy), -32 * sz);
  CAMERA_PRESETS.pitch.target.set(0, 2.8, 38 * sz);
  CAMERA_PRESETS.goal.pos.set(0, 3.8, -(ARENA.HALF_L + 3.8));
  CAMERA_PRESETS.goal.target.set(0, 2.0, 18 * sz);
  CAMERA_PRESETS.stands.pos.set(-52 * sx, 14.5 * sy, 28 * sz);
};


// Pre-allocated scratch vectors for 60-120fps zero-GC render/physics loops
const _carPos = new THREE.Vector3();
const _carFwd = new THREE.Vector3();
const _carVel = new THREE.Vector3();
const _carUp = new THREE.Vector3(0, 1, 0);
const _aiPos = new THREE.Vector3();
const _aiFwd = new THREE.Vector3();
const _aiVel = new THREE.Vector3();
const _aiUp = new THREE.Vector3(0, 1, 0);
const _camUp = new THREE.Vector3(0, 1, 0);
const _worldUpVec = new THREE.Vector3(0, 1, 0);
const _camPerim: PerimeterNormalSample = { sd: 0, hx: 0, hz: 0 };
const _camSurf: ArenaSurfaceSample = {
  heightAbove: 0,
  sx: 0,
  sy: 0,
  sz: 0,
  nx: 0,
  ny: 1,
  nz: 0,
  onWallOrCove: false,
};
const _ballPos = new THREE.Vector3();
const _ballVel = new THREE.Vector3();
const _ballSpin = new THREE.Vector3();
const _carHorizFwd = new THREE.Vector3();
const _carHorizVel = new THREE.Vector3();
const _desiredDirXZ = new THREE.Vector3(0, 0, 1);
const _chaseCamPos = new THREE.Vector3();
const _chaseTarget = new THREE.Vector3();
const _carFocus = new THREE.Vector3();
const _toCarFromCam = new THREE.Vector3();
const _toBallFromCam = new THREE.Vector3();
const _camLookDir = new THREE.Vector3();
const _kickoffCamPos = new THREE.Vector3();
const _kickoffTarget = new THREE.Vector3();
const _goalFocus = new THREE.Vector3();
const _goalCamPos = new THREE.Vector3();
const _goalLookPos = new THREE.Vector3();
const _shakeVec = new THREE.Vector3();
const _demoOrigin = new THREE.Vector3();
const _repQuat = new THREE.Quaternion();
const _repCarFwd = new THREE.Vector3();
const _repCarSide = new THREE.Vector3();
const _repCamPos = new THREE.Vector3();
const _repTarget = new THREE.Vector3();
const _repBallDir = new THREE.Vector3();
const _repSideDir = new THREE.Vector3();
const _repPerim: PerimeterNormalSample = { sd: 0, hx: 0, hz: 0 };
const _prevInspectCarPos = new THREE.Vector3();
const _inspectDelta = new THREE.Vector3();
const _themeSkyTop = new THREE.Color();
const _themeSkyHoriz = new THREE.Color();
const _themeFogCol = new THREE.Color();
const _themeSunCol = new THREE.Color();
const _themeHemiSky = new THREE.Color();
const _themeHemiGround = new THREE.Color();
const KICKOFF_FORMATIONS_2V2: ReadonlyArray<
  readonly [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]]
> = [
  [[-20.48, -25.60], [2.56, -38.40], [20.48, 25.60], [-2.56, 38.40]],
  [[20.48, -25.60], [-2.56, -38.40], [-20.48, 25.60], [2.56, 38.40]],
  [[0, -46.08], [-16.0, -28.0], [0, 46.08], [16.0, 28.0]],
  [[-10.24, -36.0], [10.24, -36.0], [10.24, 36.0], [-10.24, 36.0]],
];
const KICKOFF_FORMATIONS_3V3: ReadonlyArray<
  readonly [
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
  ]
> = [
  [[-20.48, -25.60], [20.48, -25.60], [0, -46.08], [20.48, 25.60], [-20.48, 25.60], [0, 46.08]],
  [[-2.56, -38.40], [20.48, -25.60], [2.56, -38.40], [2.56, 38.40], [-20.48, 25.60], [-2.56, 38.40]],
  [[0, -46.08], [-20.48, -25.60], [2.56, -38.40], [0, 46.08], [20.48, 25.60], [-2.56, 38.40]],
  [[-10.24, -34.0], [10.24, -34.0], [0, -46.08], [10.24, 34.0], [-10.24, 34.0], [0, 46.08]],
];
const KICKOFF_FORMATIONS_4V4: ReadonlyArray<
  readonly [
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
  ]
> = [
  [
    [-20.48, -25.60],
    [20.48, -25.60],
    [-2.56, -38.40],
    [2.56, -38.40],
    [20.48, 25.60],
    [-20.48, 25.60],
    [2.56, 38.40],
    [-2.56, 38.40],
  ],
  [
    [-16.0, -28.0],
    [16.0, -28.0],
    [-8.0, -40.0],
    [8.0, -40.0],
    [16.0, 28.0],
    [-16.0, 28.0],
    [8.0, 40.0],
    [-8.0, 40.0],
  ],
  [
    [0, -34.0],
    [-20.48, -25.60],
    [20.48, -25.60],
    [0, -46.08],
    [0, 34.0],
    [20.48, 25.60],
    [-20.48, 25.60],
    [0, 46.08],
  ],
];

const _replaySample: ReplayFrame = {
  t: 0,
  scorerSlot: 0,
  touchTeam: null,
  cars: Array.from({ length: 8 }, () => ({
    x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, rw: 1, fx: 0, fy: 0, fz: 0, fw: 1, fpy: 0, boost: 0, speed: 0, steer: 0, demo: false,
  })),
  ball: {
    x: 0,
    y: BALL_RADIUS,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
    lastTouchTeam: null,
  },
};

const _replayVelSample: ReplayFrame = {
  t: 0,
  scorerSlot: 0,
  touchTeam: null,
  cars: Array.from({ length: 8 }, () => ({
    x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, rw: 1, fx: 0, fy: 0, fz: 0, fw: 1, fpy: 0, boost: 0, speed: 0, steer: 0, demo: false,
  })),
  ball: {
    x: 0,
    y: BALL_RADIUS,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
    lastTouchTeam: null,
  },
};

const makeColState = (): CarCollisionState => ({
  x: 0,
  y: 0,
  z: 0,
  lx: -1,
  ly: 0,
  lz: 0,
  ux: 0,
  uy: 1,
  uz: 0,
  fx: 0,
  fy: 0,
  fz: -1,
  vx: 0,
  vy: 0,
  vz: 0,
  speed: 0,
  supersonicTime: 0,
  isFlipping: false,
  isJumping: false,
  isBoosting: false,
  demolished: false,
  hitboxHalfW: PHYSICS_CONFIG.carHalfWidth,
  hitboxHalfL: PHYSICS_CONFIG.carHalfLength,
  hitboxHalfH: PHYSICS_CONFIG.carHalfHeight,
});

const _colStates: CarCollisionState[] = Array.from({ length: 8 }, makeColState);
const _carColState = _colStates[0];
const _aiColState = _colStates[4];
const _activeColCars: CarCollisionState[] = [];
const _activeColSlotMap: number[] = [];
const _blueActiveCarsBuf: StadiumCar[] = [];
const _orangeActiveCarsBuf: StadiumCar[] = [];

const _pad1Res: GamepadPollResult = {
  connected: false,
  name: '',
  throttle: 0,
  steer: 0,
  dodgePitch: 0,
  jump: false,
  boost: false,
  drift: false,
  rollLeft: false,
  rollRight: false,
  ballCamEdge: false,
  pauseEdge: false,
};

const _pad2Res: GamepadPollResult = {
  connected: false,
  name: '',
  throttle: 0,
  steer: 0,
  dodgePitch: 0,
  jump: false,
  boost: false,
  drift: false,
  rollLeft: false,
  rollRight: false,
  ballCamEdge: false,
  pauseEdge: false,
};

const _satAxes = Array.from({ length: 7 }, () => ({ x: 0, y: 0, z: 0 }));

function createDefaultHud(): CarHudState {
  return {
    speedKmh: 0,
    braking: false,
    drifting: false,
    reversing: false,
    headlightsOn: true,
    boost: 33,
    boosting: false,
    supersonic: false,
    airborne: false,
    flipping: false,
    demolished: false,
    respawnSec: 0,
  };
}

const _defaultExplosionState = { active: false, shakeIntensity: 0 };
const _nokiaWeatherState = { skyDim: 0, fogBoost: 0, floodBoost: 0, lightningFlash: 0 };
const _spectatorFallbackHud: CarHudState = createDefaultHud();
const _obbHitOut: {
  collided: boolean;
  bumped: boolean;
  relSpeed: number;
  demolishedBy: 'a' | 'b' | null;
  contactX: number;
  contactY: number;
  contactZ: number;
} = {
  collided: false,
  bumped: false,
  relSpeed: 0,
  demolishedBy: null,
  contactX: 0,
  contactY: 0,
  contactZ: 0,
};
const _dualHudOut: { p1: CarHudState; p2: CarHudState } = {
  p1: _spectatorFallbackHud,
  p2: _spectatorFallbackHud,
};
const _vehicleAudioOut: {
  speedKmh: number;
  boosting: boolean;
  brakingSkid: boolean;
} = {
  speedKmh: 0,
  boosting: false,
  brakingSkid: false,
};

function resolveCarVsCarObb(
  carA: StadiumCar,
  a: CarCollisionState,
  carB: StadiumCar,
  b: CarCollisionState,
  opposing: boolean,
  canApplyBump: boolean
): typeof _obbHitOut {
  if (a.demolished || b.demolished) {
    _obbHitOut.collided = false;
    _obbHitOut.bumped = false;
    _obbHitOut.relSpeed = 0;
    _obbHitOut.demolishedBy = null;
    _obbHitOut.contactX = 0;
    _obbHitOut.contactY = 0;
    _obbHitOut.contactZ = 0;
    return _obbHitOut;
  }

  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  // Fast bounding sphere early-out (padded for 1.70x scale car hitboxes)
  if (dx * dx + dy * dy + dz * dz > 13.0) {
    _obbHitOut.collided = false;
    _obbHitOut.bumped = false;
    _obbHitOut.relSpeed = 0;
    _obbHitOut.demolishedBy = null;
    _obbHitOut.contactX = 0;
    _obbHitOut.contactY = 0;
    _obbHitOut.contactZ = 0;
    return _obbHitOut;
  }

  const hWa = a.hitboxHalfW ?? PHYSICS_CONFIG.carHalfWidth;
  const hHa = a.hitboxHalfH ?? PHYSICS_CONFIG.carHalfHeight;
  const hLa = a.hitboxHalfL ?? PHYSICS_CONFIG.carHalfLength;

  const hWb = b.hitboxHalfW ?? PHYSICS_CONFIG.carHalfWidth;
  const hHb = b.hitboxHalfH ?? PHYSICS_CONFIG.carHalfHeight;
  const hLb = b.hitboxHalfL ?? PHYSICS_CONFIG.carHalfLength;

  // Test 6 local box face normals + horizontal center-to-center axis
  _satAxes[0].x = a.lx; _satAxes[0].y = a.ly; _satAxes[0].z = a.lz;
  _satAxes[1].x = a.ux; _satAxes[1].y = a.uy; _satAxes[1].z = a.uz;
  _satAxes[2].x = a.fx; _satAxes[2].y = a.fy; _satAxes[2].z = a.fz;
  _satAxes[3].x = b.lx; _satAxes[3].y = b.ly; _satAxes[3].z = b.lz;
  _satAxes[4].x = b.ux; _satAxes[4].y = b.uy; _satAxes[4].z = b.uz;
  _satAxes[5].x = b.fx; _satAxes[5].y = b.fy; _satAxes[5].z = b.fz;
  const hDist = Math.hypot(dx, dz) || 1;
  _satAxes[6].x = dx / hDist; _satAxes[6].y = 0; _satAxes[6].z = dz / hDist;

  let minOverlap = Infinity;
  let bestNx = 0;
  let bestNy = 0;
  let bestNz = 0;

  for (let i = 0; i < 7; i++) {
    const ax = _satAxes[i].x;
    const ay = _satAxes[i].y;
    const az = _satAxes[i].z;

    const rA =
      hWa * Math.abs(ax * a.lx + ay * a.ly + az * a.lz) +
      hHa * Math.abs(ax * a.ux + ay * a.uy + az * a.uz) +
      hLa * Math.abs(ax * a.fx + ay * a.fy + az * a.fz);

    const rB =
      hWb * Math.abs(ax * b.lx + ay * b.ly + az * b.lz) +
      hHb * Math.abs(ax * b.ux + ay * b.uy + az * b.uz) +
      hLb * Math.abs(ax * b.fx + ay * b.fy + az * b.fz);

    const centerProj = dx * ax + dy * ay + dz * az;
    const overlap = rA + rB - Math.abs(centerProj);
    if (overlap <= 0) {
      _obbHitOut.collided = false;
      _obbHitOut.bumped = false;
      _obbHitOut.relSpeed = 0;
      _obbHitOut.demolishedBy = null;
      _obbHitOut.contactX = 0;
      _obbHitOut.contactY = 0;
      _obbHitOut.contactZ = 0;
      return _obbHitOut;
    }

    if (overlap < minOverlap) {
      minOverlap = overlap;
      const sign = centerProj >= 0 ? 1 : -1;
      bestNx = ax * sign;
      bestNy = ay * sign;
      bestNz = az * sign;
    }
  }

  const contactX = (a.x + b.x) * 0.5;
  const contactY = (a.y + b.y) * 0.5 + 0.24;
  const contactZ = (a.z + b.z) * 0.5;

  // Separate both overlapping OBBs immediately along minimum penetration normal
  const push = minOverlap * 0.54;
  carA.nudgePosition(bestNx * push, bestNy * push, bestNz * push);
  carB.nudgePosition(-bestNx * push, -bestNy * push, -bestNz * push);

  // Direction vectors from A -> B and B -> A
  const abDist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
  const toBx = (b.x - a.x) / abDist;
  const toBy = (b.y - a.y) / abDist;
  const toBz = (b.z - a.z) / abDist;

  const aDotTarget = a.fx * toBx + a.fy * toBy + a.fz * toBz;
  const bDotTarget = -(b.fx * toBx + b.fy * toBy + b.fz * toBz);

  const aSuperReady =
    opposing &&
    (a.supersonicTime ?? 0) >= PHYSICS_CONFIG.supersonicHoldTime &&
    aDotTarget > PHYSICS_CONFIG.demoForwardDot;
  const bSuperReady =
    opposing &&
    (b.supersonicTime ?? 0) >= PHYSICS_CONFIG.supersonicHoldTime &&
    bDotTarget > PHYSICS_CONFIG.demoForwardDot;

  if (aSuperReady && (!bSuperReady || a.speed >= b.speed)) {
    _obbHitOut.collided = true;
    _obbHitOut.bumped = false;
    _obbHitOut.relSpeed = Math.abs(a.speed);
    _obbHitOut.demolishedBy = 'a';
    _obbHitOut.contactX = contactX;
    _obbHitOut.contactY = contactY;
    _obbHitOut.contactZ = contactZ;
    return _obbHitOut;
  }
  if (bSuperReady) {
    _obbHitOut.collided = true;
    _obbHitOut.bumped = false;
    _obbHitOut.relSpeed = Math.abs(b.speed);
    _obbHitOut.demolishedBy = 'b';
    _obbHitOut.contactX = contactX;
    _obbHitOut.contactY = contactY;
    _obbHitOut.contactZ = contactZ;
    return _obbHitOut;
  }

  const relVx = a.vx - b.vx;
  const relVy = a.vy - b.vy;
  const relVz = a.vz - b.vz;
  const relSpeed = Math.hypot(relVx, relVy, relVz);
  const relDot = relVx * bestNx + relVy * bestNy + relVz * bestNz;

  if (canApplyBump && (relDot < -0.3 || relSpeed > 1.5)) {
    const aApproach = a.vx * toBx + a.vy * toBy + a.vz * toBz;
    const bApproach = -(b.vx * toBx + b.vy * toBy + b.vz * toBz);
    const peakImpact = Math.max(relSpeed, Math.abs(relDot), Math.max(aApproach, bApproach));
    const impactScale = THREE.MathUtils.clamp(peakImpact / 16.0, 0.45, 1.25);
    const knockMag = PHYSICS_CONFIG.bumpForce * impactScale;
    const upPop = THREE.MathUtils.clamp(
      impactScale * PHYSICS_CONFIG.bumpUpwardImpulse,
      1.0,
      3.2
    );

    if (aApproach > bApproach + 1.4) {
      // Car A nudged Car B: firm realistic push without catapulting across the arena
      carB.applyCarBump(toBx * knockMag, upPop, toBz * knockMag);
      carA.applyImpactDamping(PHYSICS_CONFIG.bumpAttackerRetain);
    } else if (bApproach > aApproach + 1.4) {
      // Car B nudged Car A: firm realistic push without catapulting across the arena
      carA.applyCarBump(-toBx * knockMag, upPop, -toBz * knockMag);
      carB.applyImpactDamping(PHYSICS_CONFIG.bumpAttackerRetain);
    } else {
      // Mutual collision: crisp separation knockback
      carA.applyCarBump(bestNx * knockMag * 0.68, upPop * 0.72, bestNz * knockMag * 0.68);
      carB.applyCarBump(-bestNx * knockMag * 0.68, upPop * 0.72, -bestNz * knockMag * 0.68);
      carA.applyImpactDamping(0.88);
      carB.applyImpactDamping(0.88);
    }
    _obbHitOut.collided = true;
    _obbHitOut.bumped = true;
    _obbHitOut.relSpeed = relSpeed;
    _obbHitOut.demolishedBy = null;
    _obbHitOut.contactX = contactX;
    _obbHitOut.contactY = contactY;
    _obbHitOut.contactZ = contactZ;
    return _obbHitOut;
  }

  _obbHitOut.collided = true;
  _obbHitOut.bumped = false;
  _obbHitOut.relSpeed = relSpeed;
  _obbHitOut.demolishedBy = null;
  _obbHitOut.contactX = contactX;
  _obbHitOut.contactY = contactY;
  _obbHitOut.contactZ = contactZ;
  return _obbHitOut;
}

function rampDampVec3(
  curr: THREE.Vector3,
  prevTarget: THREE.Vector3,
  currTarget: THREE.Vector3,
  lambda: number,
  dt: number
) {
  if (!Number.isFinite(dt) || dt <= 1e-5) {
    prevTarget.copy(currTarget);
    return;
  }
  const safeDt = Math.min(0.05, dt);
  if (!Number.isFinite(curr.x) || !Number.isFinite(curr.y) || !Number.isFinite(curr.z)) {
    curr.copy(currTarget);
    prevTarget.copy(currTarget);
    return;
  }
  const u = lambda * safeDt;
  const decay = Math.exp(-u);
  const alpha = 1 - decay;
  // Exact analytical integration for a linearly moving target T(s) = T_prev + (T_curr - T_prev)*(s/dt)
  // Makes steady-state follow lag (v / lambda) invariant to frame-time dt jitter.
  const k = u > 1e-3 ? 1 - alpha - alpha / u : -0.5 * u + (u * u) / 6;
  const dx = currTarget.x - prevTarget.x;
  const dy = currTarget.y - prevTarget.y;
  const dz = currTarget.z - prevTarget.z;
  curr.x = decay * curr.x + alpha * currTarget.x + k * dx;
  curr.y = decay * curr.y + alpha * currTarget.y + k * dy;
  curr.z = decay * curr.z + alpha * currTarget.z + k * dz;
  prevTarget.copy(currTarget);
}

interface ChaseCamRigState {
  anchor: THREE.Vector3;
  prevCarPos: THREE.Vector3;
  dirXZ: THREE.Vector3;
  lastBallDirXZ: THREE.Vector3;
  pitch: number;
  ballCam: boolean;
  targetLook: THREE.Vector3;
  prevCamGoal: THREE.Vector3;
  prevLookGoal: THREE.Vector3;
  prevSpeedPull: number;
  initialized: boolean;
}

export function mountStadiumScene(
  container: HTMLElement,
  options?: {
    initialSettings?: PersistedGameSettings & StartMatchConfig;
    startInMenu?: boolean;
    onLoadingProgress?: (state: LoadingProgressState) => void;
    onContextLostChange?: (lost: boolean) => void;
    onCarHudUpdate?: (hud: CarHudState) => void;
    onDualHudUpdate?: (dual: DualCarHudState) => void;
    onVehicleAudioUpdate?: (state: { speedKmh: number; boosting: boolean; brakingSkid: boolean }) => void;
    onBallImpact?: (intensity: number, kind?: BallImpactKind) => void;
    onCarBump?: (intensity: number) => void;
    onCarLand?: (impactSpeed: number) => void;
    onBallRoll?: (speedMps: number) => void;
    onSupersonic?: () => void;
    onBoostPickup?: (isBig: boolean) => void;
    onJumpFlip?: (isFlip: boolean) => void;
    onDemolition?: (attacker: 'blue' | 'orange') => void;
    onGoalScored?: (
      side: 'blue' | 'orange',
      explosionStyle?: GoalExplosionId,
      scorerName?: string,
      assisterName?: string,
      scorerSlot?: SlotIndex,
      assisterSlot?: SlotIndex | null
    ) => void;
    onKickoffTick?: (step: KickoffStep) => void;
    onClockTick?: (secondsLeft: number) => void;
    onMatchStateUpdate?: (state: MatchState) => void;
    onStatsUpdate?: (stats: MatchStats) => void;
    onMatchEvent?: (ev: MatchEventBanner) => void;
    onMatchEnd?: (winner: 'blue' | 'orange') => void;
    onReplayStateUpdate?: (replay: ReplayHudState) => void;
    onReplayProgress?: (progress: number) => void;
    onBallCamChange?: (playerIndex: 1 | 2, enabled: boolean) => void;
    onPauseRequested?: () => void;
    onNearGoalCheer?: (intensity: number) => void;
    onWeatherIntensityChange?: (rainIntensity: number) => void;
    onOnboardingChange?: (info: OnboardingStepInfo) => void;
    onSceneTransition?: (
      scene: 'menu' | 'match' | 'replay' | 'kickoff' | 'onboarding' | 'ended'
    ) => void;
    onReplayGoalBurst?: (
      scoringTeam?: 'blue' | 'orange',
      explosionStyle?: GoalExplosionId,
      scorerName?: string,
      assisterName?: string
    ) => void;
    onPerfStatsUpdate?: (stats: PerfStats) => void;
    onLobbyOverlayUpdate?: (info: LobbyOverlayScreenPos) => void;
  }
): StadiumController {
  const initCfg = options?.initialSettings;
  let activeQuality: QualityPresetId = initCfg?.quality ?? 'medium';
  let activeDifficulty: DifficultyId = initCfg?.difficulty ?? 'medium';
  let activeGameMode: GameModeId = initCfg?.gameMode ?? '1p';
  let activeMatchSize: MatchSizeId = initCfg?.matchSize ?? '1v1';
  let activeSplitLayout: SplitScreenLayout = initCfg?.splitLayout ?? 'split';
  const rawTheme = initCfg?.arenaTheme as string | undefined;
  let activeArenaTheme: ArenaThemeId =
    rawTheme === 'cyber' || rawTheme === 'sunset' || rawTheme === 'orbital'
      ? rawTheme
      : 'orbital';
  let targetAtmosphere: AtmospherePresetId =
    initCfg?.atmosphere && ATMOSPHERES[initCfg.atmosphere] ? initCfg.atmosphere : 'golden';
  let p1Bindings: KeyBindings = { ...(initCfg?.p1Bindings ?? DEFAULT_P1_BINDINGS) };
  let p2Bindings: KeyBindings = { ...(initCfg?.p2Bindings ?? DEFAULT_P2_BINDINGS) };
  let p1GamepadBindings: GamepadBindings = {
    ...(initCfg?.p1GamepadBindings ?? DEFAULT_P1_GAMEPAD_BINDINGS),
  };
  let p2GamepadBindings: GamepadBindings = {
    ...(initCfg?.p2GamepadBindings ?? DEFAULT_P2_GAMEPAD_BINDINGS),
  };
  let userCameraFov = THREE.MathUtils.clamp(initCfg?.cameraFov ?? 58, 50, 85);
  let userCameraDistance = THREE.MathUtils.clamp(initCfg?.cameraDistance ?? 4.4, 3.4, 7.5);
  let userCameraHeight = THREE.MathUtils.clamp(initCfg?.cameraHeight ?? 1.62, 1.0, 2.8);
  let userCameraAngleDeg = THREE.MathUtils.clamp(initCfg?.cameraAngle ?? -4, -18, 0);
  let userCameraStiffness = THREE.MathUtils.clamp(initCfg?.cameraStiffness ?? 0.65, 0.2, 1.0);
  let userCameraShake = initCfg?.cameraShake !== false;
  let userAutoBallCam = Boolean(initCfg?.autoBallCam);
  let userSteerSensitivity = THREE.MathUtils.clamp(initCfg?.steerSensitivity ?? 1.0, 0.5, 1.8);
  let userAerialSensitivity = THREE.MathUtils.clamp(initCfg?.aerialSensitivity ?? 1.0, 0.5, 1.8);
  let userInvertAirPitch = Boolean(initCfg?.invertAirPitch);
  let userGamepadDeadzone = THREE.MathUtils.clamp(initCfg?.gamepadDeadzone ?? 0.14, 0.02, 0.35);

  // Software WebGL guard
  const isSoftwareGl = (() => {
    try {
      const probeCanvas = document.createElement('canvas');
      const gl =
        probeCanvas.getContext('webgl2') ||
        probeCanvas.getContext('webgl') ||
        (probeCanvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  })();

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const isNokiaInit = activeQuality === 'nokia';
  const isLowOrNokiaInit = activeQuality === 'low' || isNokiaInit;
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      Boolean(window.matchMedia?.('(pointer: coarse)').matches));
  const renderer = (() => {
    // Hardware MSAA on high-DPI mobile tile GPUs wastes huge bandwidth; disable AA on touch devices and low/nokia
    const preferAA = !isSoftwareGl && !isLowOrNokiaInit && !isTouchDevice;
    const prefPower: WebGLPowerPreference = isTouchDevice
      ? 'high-performance'
      : isNokiaInit
        ? 'low-power'
        : 'high-performance';
    const prefPrecision = isNokiaInit ? 'mediump' : 'highp';
    const attempts: Array<() => THREE.WebGLRenderer> = [
      () =>
        new THREE.WebGLRenderer({
          antialias: preferAA,
          alpha: false,
          stencil: false,
          preserveDrawingBuffer: false,
          precision: prefPrecision,
          powerPreference: prefPower,
        }),
      () =>
        new THREE.WebGLRenderer({
          antialias: false,
          alpha: false,
          stencil: false,
          preserveDrawingBuffer: false,
          precision: prefPrecision,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        }),
      () => {
        const canvas = document.createElement('canvas');
        const ctxOpts: WebGLContextAttributes = {
          alpha: false,
          antialias: false,
          depth: true,
          stencil: false,
          preserveDrawingBuffer: false,
          powerPreference: isTouchDevice ? 'default' : (isNokiaInit ? 'low-power' : 'default'),
          failIfMajorPerformanceCaveat: false,
        };
        const ctx =
          canvas.getContext('webgl2', ctxOpts) ||
          canvas.getContext('webgl', ctxOpts) ||
          (canvas.getContext('experimental-webgl', ctxOpts) as WebGLRenderingContext | null);
        if (!ctx) {
          throw new Error('WebGL context unavailable in browser');
        }
        return new THREE.WebGLRenderer({
          canvas,
          context: ctx,
          antialias: false,
          stencil: false,
          preserveDrawingBuffer: false,
          precision: prefPrecision,
          failIfMajorPerformanceCaveat: false,
        });
      },
    ];
    let lastErr: unknown;
    for (const make of attempts) {
      try {
        return make();
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('WebGLRenderer initialization failed');
  })();
  renderer.setClearColor(0x090d14, 1);
  renderer.setSize(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)), false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = isNokiaInit ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = ATMOSPHERES[targetAtmosphere].exposure;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const arenaFog = new THREE.FogExp2(
    ATMOSPHERES[targetAtmosphere].fogColor.getHex(),
    ATMOSPHERES[targetAtmosphere].fogDensity
  );
  scene.fog = isLowOrNokiaInit ? null : arenaFog;

  // Environment Reflection (single baked PMREM across all presets so metallic car paints & steel stay vivid)
  let envTex: THREE.Texture | null = null;
  const ensureEnvTex = (): THREE.Texture | null => {
    if (envTex) return envTex;
    try {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
      roomEnv.dispose();
      pmremGenerator.dispose();
    } catch {
      envTex = null;
    }
    return envTex;
  };
  const syncSceneEnvironment = (q: QualityPresetId) => {
    const disableEnv = q === 'nokia';
    if (disableEnv) {
      scene.environment = null;
      scene.environmentIntensity = 0;
    } else {
      scene.environment = ensureEnvTex();
      // Subtle balanced studio IBL so metallic car paints shimmer naturally without bright white reflections
      scene.environmentIntensity =
        q === 'low'
          ? 0.22
          : q === 'medium'
            ? isTouchDevice
              ? 0.25
              : 0.30
            : q === 'high'
              ? 0.35
              : 0.38;
    }
  };
  syncSceneEnvironment(activeQuality);

  // Unified Asset LoadingManager + Safe Timeout Fallback
  let loadReady = false;
  let loadProgressEmitted = -1;
  const emitLoadState = (pct: number, ready: boolean) => {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    if (!ready && clamped === loadProgressEmitted) return;
    loadProgressEmitted = clamped;
    if (ready) {
      loadReady = true;
      syncLoopScheduling(false);
      if (menuIdle && !documentHidden && !renderSuspended) {
        renderStaticFrame(true);
      }
    }
    options?.onLoadingProgress?.({ progress: clamped, ready });
  };
  emitLoadState(8, false);

  const loadingManager = new THREE.LoadingManager(
    () => {
      emitLoadState(100, true);
    },
    (_url, loaded, total) => {
      if (loadReady) return;
      const pct = total > 0 ? 15 + (loaded / total) * 85 : 70;
      emitLoadState(pct, false);
    },
    () => {
      // Never lock loading overlay if an optional GLB fails
    }
  );
  if (!isLowOrNokiaInit && !isTouchDevice) {
    void preloadAllCarModels(loadingManager);
  }
  const loadSafetyTimer = window.setTimeout(() => {
    if (!loadReady) emitLoadState(100, true);
  }, 14000);

  const computeResponsiveBaseFov = (aspect: number) => {
    const refAspect = 16 / 9;
    const base = THREE.MathUtils.clamp(userCameraFov - 2, 48, 84);
    if (!Number.isFinite(aspect) || aspect <= 0) return base;
    if (aspect < refAspect) {
      // Narrower screens (4:3, tablets, split view): widen vertical FOV smoothly so horizontal view stays playable
      return THREE.MathUtils.clamp(base * Math.pow(refAspect / aspect, 0.34), base, Math.min(95, base + 14));
    }
    // Ultra-wide mobile screens (20:9, 21:9): slightly tighten vertical FOV to keep car & ball proportions consistent
    return THREE.MathUtils.clamp(base * Math.pow(refAspect / aspect, 0.16), Math.max(45, base - 5), base);
  };
  let BASE_FOV = computeResponsiveBaseFov(width / Math.max(1, height));
  let BOOST_FOV = Math.min(102, BASE_FOV + 7);
  const camera = new THREE.PerspectiveCamera(BASE_FOV, width / Math.max(1, height), 0.68, 540);
  const cameraP2 = new THREE.PerspectiveCamera(BASE_FOV, width / Math.max(1, height), 0.68, 540);
  camera.layers.enable(0);
  camera.layers.enable(1);
  camera.layers.disable(2);
  cameraP2.layers.enable(0);
  cameraP2.layers.enable(2);
  cameraP2.layers.disable(1);

  // Direct hardware ACESFilmic rendering across all tiers (avoids heavy multi-pass HalfFloat bloom lag & NaN black-frame flashes on Ultra)

  // Apply initial arena layout dimensions before generating turf/arena/crowd/boostPads
  const initialArenaLayout: ArenaLayoutId =
    initCfg?.arenaLayout && ARENA_LAYOUTS.some((l) => l.id === initCfg.arenaLayout)
      ? initCfg.arenaLayout
      : 'classic';
  applyArenaLayout(initialArenaLayout);
  syncCameraPresetsToArena();

  // Build World Modules (skip heavy GLB assets on low-quality / Nokia / touch-medium budget phones)
  const maxHwAnisotropy = renderer.capabilities.getMaxAnisotropy() || 4;
  const maxAnisotropy = Math.min(
    activeQuality === 'ultra'
      ? (isTouchDevice ? 8 : 16)
      : activeQuality === 'high' || activeQuality === 'medium'
        ? (isTouchDevice ? 4 : 6)
        : isNokiaInit
          ? 1
          : 2,
    maxHwAnisotropy
  );
  const skipExtPropsInit = isLowOrNokiaInit || (isTouchDevice && activeQuality === 'medium');
  let turfSystem = createTurfAndField(maxAnisotropy, activeQuality, isTouchDevice);
  let arenaSystem = createArenaStructure(maxAnisotropy, loadingManager, skipExtPropsInit, isTouchDevice);
  let crowdSystem = createRealisticCrowd(arenaSystem.seatSlots, loadingManager, isNokiaInit, isTouchDevice);

  turfSystem.setQuality(activeQuality);
  arenaSystem.setQuality(activeQuality);
  crowdSystem.setQuality(activeQuality);
  turfSystem.setTheme(activeArenaTheme);
  arenaSystem.setTheme(activeArenaTheme);

  const firstKickoff = KICKOFF_FORMATIONS[0];
  const slotCustomizations: CarCustomization[] = [
    { ...(initCfg?.p1Custom ?? DEFAULT_P1_CUSTOMIZATION) },
    { ...DEFAULT_SLOT_CUSTOMIZATIONS[1] },
    { ...DEFAULT_SLOT_CUSTOMIZATIONS[2] },
    { ...DEFAULT_SLOT_CUSTOMIZATIONS[3] },
    { ...(initCfg?.p2Custom ?? DEFAULT_P2_CUSTOMIZATION) },
    { ...DEFAULT_SLOT_CUSTOMIZATIONS[5] },
    { ...DEFAULT_SLOT_CUSTOMIZATIONS[6] },
    { ...DEFAULT_SLOT_CUSTOMIZATIONS[7] },
  ];
  let localP1Custom: CarCustomization = { ...slotCustomizations[0] };
  let localP2Custom: CarCustomization = { ...slotCustomizations[4] };

  const carSystem = createStadiumCar(maxAnisotropy, {
    team: 'blue',
    spawnPos: [firstKickoff.blue[0], 0, firstKickoff.blue[1]],
    spawnForward: [-firstKickoff.blue[0], 0, -firstKickoff.blue[1]],
    lowPolyMode: false,
    initialQuality: activeQuality,
    loadingManager,
    initialBindings: p1Bindings,
    initialCustomization: slotCustomizations[0],
    onJumpFlip: (isFlip) => {
      if (onboardingActive) {
        if (isFlip) onboardingFlipSeen = true;
        else onboardingJumpSeen = true;
      }
      options?.onJumpFlip?.(isFlip);
    },
    onLand: (impactSpeed) => options?.onCarLand?.(impactSpeed),
  });
  const blue2CarSystem = createStadiumCar(maxAnisotropy, {
    team: 'blue',
    spawnPos: [10.24, 0, -36],
    spawnForward: [-10.24, 0, 36],
    isAi: true,
    lowPolyMode: false,
    initialQuality: activeQuality,
    loadingManager,
    initialBindings: p1Bindings,
    initialCustomization: slotCustomizations[1],
  });
  const blue3CarSystem = createStadiumCar(maxAnisotropy, {
    team: 'blue',
    spawnPos: [-10.24, 0, -36],
    spawnForward: [10.24, 0, 36],
    isAi: true,
    lowPolyMode: false,
    initialQuality: activeQuality,
    loadingManager,
    initialBindings: p1Bindings,
    initialCustomization: slotCustomizations[2],
  });
  const blue4CarSystem = createStadiumCar(maxAnisotropy, {
    team: 'blue',
    spawnPos: [0, 0, -46],
    spawnForward: [0, 0, 46],
    isAi: true,
    lowPolyMode: false,
    initialQuality: activeQuality,
    loadingManager,
    initialBindings: p1Bindings,
    initialCustomization: slotCustomizations[3],
  });
  const aiCarSystem = createStadiumCar(maxAnisotropy, {
    team: 'orange',
    spawnPos: [firstKickoff.orange[0], 0, firstKickoff.orange[1]],
    spawnForward: [-firstKickoff.orange[0], 0, -firstKickoff.orange[1]],
    isAi: activeGameMode === '1p',
    lowPolyMode: false,
    initialQuality: activeQuality,
    loadingManager,
    initialBindings: p2Bindings,
    initialCustomization: slotCustomizations[4],
  });
  const orange2CarSystem = createStadiumCar(maxAnisotropy, {
    team: 'orange',
    spawnPos: [-10.24, 0, 36],
    spawnForward: [10.24, 0, -36],
    isAi: true,
    lowPolyMode: false,
    initialQuality: activeQuality,
    loadingManager,
    initialBindings: p1Bindings,
    initialCustomization: slotCustomizations[5],
  });
  const orange3CarSystem = createStadiumCar(maxAnisotropy, {
    team: 'orange',
    spawnPos: [10.24, 0, 36],
    spawnForward: [-10.24, 0, -36],
    isAi: true,
    lowPolyMode: false,
    initialQuality: activeQuality,
    loadingManager,
    initialBindings: p1Bindings,
    initialCustomization: slotCustomizations[6],
  });
  const orange4CarSystem = createStadiumCar(maxAnisotropy, {
    team: 'orange',
    spawnPos: [0, 0, 46],
    spawnForward: [0, 0, -46],
    isAi: true,
    lowPolyMode: false,
    initialQuality: activeQuality,
    loadingManager,
    initialBindings: p1Bindings,
    initialCustomization: slotCustomizations[7],
  });

  const carSlots: StadiumCar[] = [
    carSystem,
    blue2CarSystem,
    blue3CarSystem,
    blue4CarSystem,
    aiCarSystem,
    orange2CarSystem,
    orange3CarSystem,
    orange4CarSystem,
  ];
  for (const c of carSlots) {
    c.setQuality(activeQuality);
    c.setControlTuning?.({
      steerSensitivity: userSteerSensitivity,
      aerialSensitivity: userAerialSensitivity,
      invertAirPitch: userInvertAirPitch,
    });
  }
  const aiBrains = Array.from({ length: 8 }, () => createSmartAiController(activeDifficulty));
  const isGoalExplosionStyle = (v: unknown): v is GoalExplosionId =>
    v === 'classic' ||
    v === 'singularity' ||
    v === 'lightning' ||
    v === 'dragon_nova' ||
    v === 'golden_wave' ||
    v === 'sky_squadron' ||
    v === 'phoenix_nova' ||
    v === 'galaxy_vortex' ||
    v === 'cyber_pulse' ||
    v === 'frost_shatter';
  const getSlotExplosion = (slotIdx: number): GoalExplosionId => {
    const exp = slotCustomizations[slotIdx]?.goalExplosion;
    return isGoalExplosionStyle(exp) ? exp : 'classic';
  };
  const getSlotSkyText = (slotIdx: number): string => {
    const t = slotCustomizations[slotIdx]?.skyText?.trim();
    return t || getSlotDisplayName(slotIdx);
  };
  let goalFovPunch = 0;

  let onboardingActive = false;
  let onboardingStepIdx = 0;
  let onboardingDoneHold = 0;
  let onboardingTimeScale = 1.0;
  let onboardingBallTouched = false;
  let onboardingStepFlashTimer = 0;
  let onboardingStepElapsed = 0;
  let onboardingPhase: 'autopilot' | 'cue' | 'payoff' | 'flash' = 'autopilot';
  let onboardingPayoffTimer = 0;
  let onboardingSteerChoice: -1 | 1 = -1;
  let onboardingSaveTriggered = false;
  let onboardingSteerSeen = false;
  let onboardingBoostSeen = false;
  let onboardingJumpSeen = false;
  let onboardingFlipSeen = false;
  let onboardingTurtleRecovered = false;
  const _carUpVec = new THREE.Vector3(0, 1, 0);
  let airGravityScale = 1.0;
  let menuIdle = Boolean(options?.startInMenu);
  let splashShowcase = Boolean(options?.startInMenu);

  // LAN Multiplayer Network State (supports up to 8 players 4v4 + Team Select)
  let lanRole: 'host' | 'guest' | null = null;
  let lanClient: LanMultiplayerClient | null = null;
  let lanMyClientId = '';
  let lanMySlot: SlotIndex | null = null;
  let lanSlots: LanSlotInfo[] = [];
  let lanBotEnabled = true;
  let lanRemoteHumanCount = 1;
  let lanRemotePlayers: PlayerMatchStat[] | undefined;
  let spectateTargetMode: 'free' | 'ball' | SlotIndex = 'free';
  let renderSuspended = false;
  let documentHidden = typeof document !== 'undefined' ? document.hidden : false;
  let menuInteracting = false;
  let menuPointerDown = false;
  let menuCamSettleFrames = 0;
  let lastLobbyOverlayEmitAt = -1;
  const _prevMenuCamPos = new THREE.Vector3();
  const _prevMenuTarget = new THREE.Vector3();
  let menuIdleSettleTimer = 0;
  let perfStatsEnabled = Boolean(initCfg?.showPerformanceStats);
  let perfSampleStart = performance.now();
  let perfFrameCount = 0;
  let perfCpuMsAccum = 0;
  let dynDprFactor = 1.0;
  let fpsSampleTime = 0;
  let fpsSampleFrames = 0;
  let lastDprAdjustAt = -10;
  let lastDprDownAt = -100;
  let lowFpsStreak = 0;
  let highFpsStreak = 0;
  let shouldRunLoop = () => false;
  let syncLoopScheduling = (_resetGap = false) => {};
  let renderStaticFrame = (_snapAtmosphere = false) => {};
  const lanSlotInputs: Array<NetGuestInput | null> = new Array(8).fill(null);
  const lanSlotInputAt = new Float64Array(8);
  const lanSlotPings: number[] = new Array(8).fill(0);
  const hasActiveRemoteHumans = () =>
    lanRole === 'host' &&
    (lanRemoteHumanCount > 1 ||
      lanSlots.some((s) => !s.isBot && s.playerId && s.playerId !== lanMyClientId));
  let lanLatestSnap: NetStateSnapshot | null = null;
  let lanSnapReceivedAt = 0;
  let lanHostPaused = false;
  let lanGuestPauseZeroSent = false;

  // Pre-allocated Guest VAR Goal Replay Snapshot Ring Buffer (smooth 60/120fps slerp/lerp playback)
  const GUEST_REPLAY_BUF_CAP = 16;
  interface GuestReplayBufCar extends NetCarPacked {
    active: boolean;
  }
  interface GuestReplayBufEntry {
    valid: boolean;
    recvAtMs: number;
    hostTimeMs: number;
    seq: number;
    replayTime: number;
    replayGoalSec: number;
    replayTouchSec: number;
    replayProg: number;
    replaySlow: boolean;
    replayAngle: ReplayAngleId;
    cars: GuestReplayBufCar[];
    ball: {
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      qx: number;
      qy: number;
      qz: number;
      qw: number;
      visible: boolean;
      touch: 'blue' | 'orange' | null;
    };
  }
  const makeGuestReplayCar = (): GuestReplayBufCar => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    rw: 1,
    fx: 0,
    fy: 0,
    fz: 0,
    fw: 1,
    vx: 0,
    vy: 0,
    vz: 0,
    speed: 0,
    boost: 0,
    steer: 0,
    demo: false,
    respSec: 0,
    boosting: false,
    airborne: false,
    flipping: false,
  });
  const guestReplayBuf: GuestReplayBufEntry[] = Array.from({ length: GUEST_REPLAY_BUF_CAP }, () => ({
    valid: false,
    recvAtMs: 0,
    hostTimeMs: 0,
    seq: 0,
    replayTime: 0,
    replayGoalSec: 0,
    replayTouchSec: -1,
    replayProg: 0,
    replaySlow: false,
    replayAngle: 'scorer' as ReplayAngleId,
    cars: Array.from({ length: 8 }, makeGuestReplayCar),
    ball: {
      x: 0,
      y: BALL_RADIUS,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      qx: 0,
      qy: 0,
      qz: 0,
      qw: 1,
      visible: true,
      touch: null,
    },
  }));
  let guestReplayBufHead = 0;
  let guestReplayBufCount = 0;
  let guestReplayPlayMs = 0;
  let guestSmoothedReplayDelayMs = 108;
  let guestLiveBufHead = 0;
  let guestLiveBufCount = 0;
  let guestLivePlayMs = 0;
  let guestSmoothedLiveDelayMs = 64;
  let guestSelfPlayMs = 0;
  let guestSmoothedSelfDelayMs = 34;
  let guestNetLastRecvMs = 0;
  let guestNetJitterMs = 10;
  // Smoothed (host clock - local clock) offset, snapshot spacing and recent worst lateness
  let guestClockOffsetMs = Number.NaN;
  let guestNetIntervalMs = 25;
  let guestNetLateMs = 8;
  const guestLiveBuf: GuestReplayBufEntry[] = Array.from({ length: GUEST_REPLAY_BUF_CAP }, () => ({
    valid: false,
    recvAtMs: 0,
    hostTimeMs: 0,
    seq: 0,
    replayTime: 0,
    replayGoalSec: 0,
    replayTouchSec: -1,
    replayProg: 0,
    replaySlow: false,
    replayAngle: 'scorer' as ReplayAngleId,
    cars: Array.from({ length: 8 }, makeGuestReplayCar),
    ball: {
      x: 0,
      y: BALL_RADIUS,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      qx: 0,
      qy: 0,
      qz: 0,
      qw: 1,
      visible: true,
      touch: null,
    },
  }));
  const _guestBallVisOffset = new THREE.Vector3();
  const _guestSelfCarsPool: GuestReplayBufCar[] = Array.from({ length: 8 }, makeGuestReplayCar);
  const _guestSelfLocalHint = { steer: 0, boost: false, drift: false };

  const resetGuestBallVisOffset = () => {
    _guestBallVisOffset.set(0, 0, 0);
  };
  const _guestInterpCars: GuestReplayBufCar[] = Array.from({ length: 8 }, makeGuestReplayCar);
  const _guestLiveCars: GuestReplayBufCar[] = Array.from({ length: 8 }, makeGuestReplayCar);
  const _guestInterpBall = {
    x: 0,
    y: BALL_RADIUS,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
    visible: true,
    touch: null as 'blue' | 'orange' | null,
    replayTime: 0,
    replayGoalSec: 0,
    replayTouchSec: -1,
    replayProg: 0,
    replaySlow: false,
    replayAngle: 'scorer' as ReplayAngleId,
  };
  const _guestLiveBall = {
    x: 0,
    y: BALL_RADIUS,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
    visible: true,
    touch: null as 'blue' | 'orange' | null,
  };
  const _gRepQuatA = new THREE.Quaternion();
  const _gRepQuatB = new THREE.Quaternion();
  const _gRepQuatOut = new THREE.Quaternion();

  const clearGuestLiveNetBuf = () => {
    guestLiveBufHead = 0;
    guestLiveBufCount = 0;
    guestLivePlayMs = 0;
    guestSmoothedLiveDelayMs = 64;
    guestSelfPlayMs = 0;
    guestSmoothedSelfDelayMs = 34;
    guestClockOffsetMs = Number.NaN;
    guestNetIntervalMs = 25;
    guestNetLateMs = 8;
    for (let k = 0; k < GUEST_REPLAY_BUF_CAP; k++) {
      guestLiveBuf[k].valid = false;
    }
  };

  const clearGuestReplayNetBuf = () => {
    guestReplayBufHead = 0;
    guestReplayBufCount = 0;
    guestReplayPlayMs = 0;
    guestSmoothedReplayDelayMs = 108;
    for (let k = 0; k < GUEST_REPLAY_BUF_CAP; k++) {
      guestReplayBuf[k].valid = false;
    }
  };

  const copySnapIntoEntry = (snap: NetStateSnapshot, recvAtMs: number, dst: GuestReplayBufEntry) => {
    dst.valid = true;
    dst.recvAtMs = recvAtMs;
    dst.hostTimeMs = typeof snap.t === 'number' && Number.isFinite(snap.t) ? snap.t : recvAtMs;
    dst.seq = snap.seq;
    dst.replayTime = typeof snap.match.replayTime === 'number' ? snap.match.replayTime : 0;
    dst.replayGoalSec = typeof snap.match.replayGoalSec === 'number' ? snap.match.replayGoalSec : 0;
    dst.replayTouchSec = typeof snap.match.replayTouchSec === 'number' ? snap.match.replayTouchSec : -1;
    dst.replayProg = snap.match.replayProg;
    dst.replaySlow = snap.match.replaySlow;
    dst.replayAngle = snap.match.replayAngle;
    for (let i = 0; i < 8; i++) {
      const sc = snap.cars[i];
      const dc = dst.cars[i];
      if (!sc) {
        dc.active = false;
        continue;
      }
      dc.active = true;
      dc.x = sc.x;
      dc.y = sc.y;
      dc.z = sc.z;
      dc.rx = sc.rx;
      dc.ry = sc.ry;
      dc.rz = sc.rz;
      dc.rw = sc.rw;
      dc.fx = sc.fx;
      dc.fy = sc.fy;
      dc.fz = sc.fz;
      dc.fw = sc.fw;
      dc.vx = sc.vx;
      dc.vy = sc.vy;
      dc.vz = sc.vz;
      dc.speed = sc.speed;
      dc.boost = sc.boost;
      dc.steer = sc.steer;
      dc.demo = sc.demo;
      dc.respSec = sc.respSec;
      dc.boosting = sc.boosting;
      dc.airborne = sc.airborne;
      dc.flipping = sc.flipping;
    }
    dst.ball.x = snap.ball.x;
    dst.ball.y = snap.ball.y;
    dst.ball.z = snap.ball.z;
    dst.ball.vx = snap.ball.vx;
    dst.ball.vy = snap.ball.vy;
    dst.ball.vz = snap.ball.vz;
    dst.ball.qx = snap.ball.qx;
    dst.ball.qy = snap.ball.qy;
    dst.ball.qz = snap.ball.qz;
    dst.ball.qw = snap.ball.qw;
    dst.ball.visible = snap.ball.visible;
    dst.ball.touch = snap.ball.touch ?? null;
  };

  const pushGuestReplayNetSnap = (snap: NetStateSnapshot, recvAtMs: number) => {
    const newest = getNewestEntry(guestReplayBuf, guestReplayBufHead, guestReplayBufCount);
    if (newest) {
      const resetGap =
        (typeof snap.t === 'number' && Number.isFinite(snap.t) && snap.t + 300 < newest.hostTimeMs) ||
        (typeof snap.match.replayTime === 'number' && snap.match.replayTime + 0.4 < newest.replayTime) ||
        newest.seq - snap.seq > 30;
      if (resetGap) {
        clearGuestReplayNetBuf();
      } else if (snap.seq <= newest.seq) {
        return;
      }
    }
    const idx = guestReplayBufHead;
    guestReplayBufHead = (guestReplayBufHead + 1) % GUEST_REPLAY_BUF_CAP;
    if (guestReplayBufCount < GUEST_REPLAY_BUF_CAP) guestReplayBufCount++;
    const dst = guestReplayBuf[idx];
    copySnapIntoEntry(snap, recvAtMs, dst);
    const prevLatest = guestReplayBufCount > 1 ? newest : null;
    if (prevLatest && dst.hostTimeMs <= prevLatest.hostTimeMs) {
      dst.hostTimeMs = prevLatest.hostTimeMs + 1;
    }
  };

  const pushGuestLiveNetSnap = (snap: NetStateSnapshot, recvAtMs: number) => {
    const newest = getNewestEntry(guestLiveBuf, guestLiveBufHead, guestLiveBufCount);
    if (newest) {
      const resetGap =
        (typeof snap.t === 'number' &&
          Number.isFinite(snap.t) &&
          (snap.t + 400 < newest.hostTimeMs || snap.t - newest.hostTimeMs > 600)) ||
        newest.seq - snap.seq > 30;
      if (resetGap) {
        clearGuestLiveNetBuf();
      } else if (snap.seq <= newest.seq) {
        // Drop stale/out-of-order packets so unordered DataChannels never invert buffer time order
        return;
      }
    }
    const idx = guestLiveBufHead;
    guestLiveBufHead = (guestLiveBufHead + 1) % GUEST_REPLAY_BUF_CAP;
    if (guestLiveBufCount < GUEST_REPLAY_BUF_CAP) guestLiveBufCount++;
    const dst = guestLiveBuf[idx];
    copySnapIntoEntry(snap, recvAtMs, dst);
    const prevLatest = guestLiveBufCount > 1 ? newest : null;
    if (prevLatest && dst.hostTimeMs <= prevLatest.hostTimeMs) {
      dst.hostTimeMs = prevLatest.hostTimeMs + 1;
    }

    const offsetSample = dst.hostTimeMs - recvAtMs;
    if (!Number.isFinite(guestClockOffsetMs) || Math.abs(offsetSample - guestClockOffsetMs) > 250) {
      guestClockOffsetMs = offsetSample;
    } else {
      const diff = offsetSample - guestClockOffsetMs;
      guestClockOffsetMs += diff * (diff > 0 ? 0.25 : 0.04);
    }
    const lateMs = Math.max(0, guestClockOffsetMs - offsetSample);
    guestNetLateMs = Math.min(120, Math.max(lateMs, guestNetLateMs * 0.985));
    if (prevLatest) {
      const gapMs = dst.hostTimeMs - prevLatest.hostTimeMs;
      if (gapMs > 4 && gapMs < 120) guestNetIntervalMs += (gapMs - guestNetIntervalMs) * 0.1;
    }
  };

  const hermiteSample = (
    p0: number,
    v0: number,
    p1: number,
    v1: number,
    alpha: number,
    spanSec: number
  ) => {
    const lin = THREE.MathUtils.lerp(p0, p1, alpha);
    if (spanSec <= 0.0001 || spanSec > 0.25) return lin;
    const vChord = (p1 - p0) / spanSec;
    const dev = Math.abs(v0 - vChord) + Math.abs(v1 - vChord);
    const devLimit = Math.abs(vChord) * 1.35 + 3.5;
    // Continuous smoothstep blend instead of binary threshold flip (prevents 1-frame interpolation pop)
    const devBlend = 1 - THREE.MathUtils.smoothstep(dev / Math.max(0.001, devLimit), 0.72, 1.32);
    const signBlend = THREE.MathUtils.smoothstep(v0 * v1, -3.5, 0.25);
    const hermiteWeight = devBlend * signBlend;
    if (hermiteWeight <= 0.001) return lin;
    const t2 = alpha * alpha;
    const t3 = t2 * alpha;
    const h =
      (2 * t3 - 3 * t2 + 1) * p0 +
      (t3 - 2 * t2 + alpha) * (v0 * spanSec) +
      (-2 * t3 + 3 * t2) * p1 +
      (t3 - t2) * (v1 * spanSec);
    const lo = Math.min(p0, p1);
    const hi = Math.max(p0, p1);
    const pad = (hi - lo) * 0.08 + 0.025;
    const clampedH = THREE.MathUtils.clamp(h, lo - pad, hi + pad);
    return hermiteWeight >= 0.999 ? clampedH : THREE.MathUtils.lerp(lin, clampedH, hermiteWeight);
  };

  const getNewestEntry = (buf: GuestReplayBufEntry[], head: number, count: number) => {
    if (count <= 0) return null;
    const newestIdx = (head - 1 + GUEST_REPLAY_BUF_CAP) % GUEST_REPLAY_BUF_CAP;
    return buf[newestIdx].valid ? buf[newestIdx] : null;
  };

  const sampleGuestBuffer = (
    buf: GuestReplayBufEntry[],
    head: number,
    count: number,
    targetMs: number,
    outCars: GuestReplayBufCar[],
    outBall: typeof _guestLiveBall,
    writeReplaySample: boolean,
    useHostClock = false,
    onlySlotIndex: number | null = null
  ): boolean => {
    if (count === 0) return false;
    const oldestIdx = (head - count + GUEST_REPLAY_BUF_CAP) % GUEST_REPLAY_BUF_CAP;
    let entryA = buf[oldestIdx];
    let entryB = entryA;
    let extrapSec = 0;
    const maxExtrap = onlySlotIndex !== null ? 0.065 : writeReplaySample ? 0.06 : 0.055;
    const timeOf = (e: GuestReplayBufEntry) => (useHostClock ? e.hostTimeMs : e.recvAtMs);
    if (count > 1) {
      const newestIdx = (head - 1 + GUEST_REPLAY_BUF_CAP) % GUEST_REPLAY_BUF_CAP;
      const newest = buf[newestIdx];
      const newestTime = timeOf(newest);
      if (targetMs >= newestTime) {
        entryA = newest;
        entryB = newest;
        extrapSec = THREE.MathUtils.clamp((targetMs - newestTime) * 0.001, 0, maxExtrap);
      } else if (targetMs <= timeOf(entryA)) {
        entryB = entryA;
      } else {
        for (let step = 0; step < count - 1; step++) {
          const idx0 = (oldestIdx + step) % GUEST_REPLAY_BUF_CAP;
          const idx1 = (oldestIdx + step + 1) % GUEST_REPLAY_BUF_CAP;
          const e0 = buf[idx0];
          const e1 = buf[idx1];
          const t0 = timeOf(e0);
          const t1 = timeOf(e1);
          if (e0.valid && e1.valid && targetMs >= t0 && targetMs <= t1) {
            entryA = e0;
            entryB = e1;
            break;
          }
        }
      }
    }
    const timeA = timeOf(entryA);
    const timeB = timeOf(entryB);
    const spanMs = Math.max(0.001, timeB - timeA);
    const spanSec = spanMs * 0.001;
    const alpha = entryA === entryB ? 1 : THREE.MathUtils.clamp((targetMs - timeA) / spanMs, 0, 1);
    const simSpanSec = writeReplaySample && entryA !== entryB ? entryB.replayTime - entryA.replayTime : 0;
    const hermiteSpanSec = writeReplaySample && simSpanSec > 0.0001 ? simSpanSec : spanSec;
    const useHermite = entryA !== entryB && hermiteSpanSec > 0.0001 && hermiteSpanSec <= 0.25;
    const extrapScale = writeReplaySample && entryB.replaySlow ? 0.30 : 1.0;
    const dampedExtrap = extrapSec * Math.exp(-4.5 * extrapSec);

    if (onlySlotIndex === null) {
      if (writeReplaySample) {
        const baseRepT = THREE.MathUtils.lerp(entryA.replayTime, entryB.replayTime, alpha);
        _guestInterpBall.replayTime =
          baseRepT + dampedExtrap * (entryB.replaySlow ? 0.30 : 1.0);
        _guestInterpBall.replaySlow = alpha < 0.5 ? entryA.replaySlow : entryB.replaySlow;
        _guestInterpBall.replayAngle = alpha < 0.5 ? entryA.replayAngle : entryB.replayAngle;
        _guestInterpBall.replayProg = THREE.MathUtils.lerp(entryA.replayProg, entryB.replayProg, alpha);
        _guestInterpBall.replayGoalSec = entryB.replayGoalSec;
        _guestInterpBall.replayTouchSec = entryB.replayTouchSec;
      }

      const ballExtrap = dampedExtrap * extrapScale;
      const ballAirborne = entryB.ball.y > BALL_RADIUS + 0.08 || Math.abs(entryB.ball.vy) > 0.25;
      if (useHermite) {
        outBall.x = hermiteSample(entryA.ball.x, entryA.ball.vx, entryB.ball.x, entryB.ball.vx, alpha, hermiteSpanSec);
        outBall.y = Math.max(
          BALL_RADIUS,
          hermiteSample(entryA.ball.y, entryA.ball.vy, entryB.ball.y, entryB.ball.vy, alpha, hermiteSpanSec)
        );
        outBall.z = hermiteSample(entryA.ball.z, entryA.ball.vz, entryB.ball.z, entryB.ball.vz, alpha, hermiteSpanSec);
        outBall.vx = THREE.MathUtils.lerp(entryA.ball.vx, entryB.ball.vx, alpha);
        outBall.vy = THREE.MathUtils.lerp(entryA.ball.vy, entryB.ball.vy, alpha);
        outBall.vz = THREE.MathUtils.lerp(entryA.ball.vz, entryB.ball.vz, alpha);
      } else {
        // C1 continuous gravity-aware extrapolation (no 0.72 velocity drop kink)
        const gravY = ballAirborne ? PHYSICS_CONFIG.ballGravity * 0.5 * ballExtrap * ballExtrap : 0;
        outBall.x = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(entryA.ball.x, entryB.ball.x, alpha) + entryB.ball.vx * ballExtrap,
          -(ARENA.HALF_W - BALL_RADIUS),
          ARENA.HALF_W - BALL_RADIUS
        );
        outBall.y = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(entryA.ball.y, entryB.ball.y, alpha) + entryB.ball.vy * ballExtrap + gravY,
          BALL_RADIUS,
          ARENA.CEILING_H - BALL_RADIUS
        );
        outBall.z = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(entryA.ball.z, entryB.ball.z, alpha) + entryB.ball.vz * ballExtrap,
          -(ARENA.HALF_L + ARENA.GOAL_DEPTH - BALL_RADIUS),
          ARENA.HALF_L + ARENA.GOAL_DEPTH - BALL_RADIUS
        );
        outBall.vx = THREE.MathUtils.lerp(entryA.ball.vx, entryB.ball.vx, alpha);
        outBall.vy =
          THREE.MathUtils.lerp(entryA.ball.vy, entryB.ball.vy, alpha) +
          (ballAirborne ? PHYSICS_CONFIG.ballGravity * ballExtrap : 0);
        outBall.vz = THREE.MathUtils.lerp(entryA.ball.vz, entryB.ball.vz, alpha);
      }
      _gRepQuatA.set(entryA.ball.qx, entryA.ball.qy, entryA.ball.qz, entryA.ball.qw).normalize();
      _gRepQuatB.set(entryB.ball.qx, entryB.ball.qy, entryB.ball.qz, entryB.ball.qw).normalize();
      if (_gRepQuatA.dot(_gRepQuatB) < 0) {
        _gRepQuatB.set(-_gRepQuatB.x, -_gRepQuatB.y, -_gRepQuatB.z, -_gRepQuatB.w);
      }
      _gRepQuatOut.copy(_gRepQuatA).slerp(_gRepQuatB, alpha);
      outBall.qx = _gRepQuatOut.x;
      outBall.qy = _gRepQuatOut.y;
      outBall.qz = _gRepQuatOut.z;
      outBall.qw = _gRepQuatOut.w;
      outBall.visible = alpha < 0.5 ? entryA.ball.visible : entryB.ball.visible;
      outBall.touch = alpha < 0.5 ? entryA.ball.touch : entryB.ball.touch;

      if (writeReplaySample) {
        _replaySample.ball.x = outBall.x;
        _replaySample.ball.y = outBall.y;
        _replaySample.ball.z = outBall.z;
        _replaySample.ball.vx = outBall.vx;
        _replaySample.ball.vy = outBall.vy;
        _replaySample.ball.vz = outBall.vz;
        _replaySample.ball.qx = outBall.qx;
        _replaySample.ball.qy = outBall.qy;
        _replaySample.ball.qz = outBall.qz;
        _replaySample.ball.qw = outBall.qw;
        _replaySample.ball.lastTouchTeam = outBall.touch;
      }
    }

    const startSlot = onlySlotIndex !== null ? onlySlotIndex : 0;
    const endSlot = onlySlotIndex !== null ? onlySlotIndex + 1 : 8;
    for (let i = startSlot; i < endSlot; i++) {
      const ca = entryA.cars[i];
      const cb = entryB.cars[i];
      const out = outCars[i];
      if (!ca.active && !cb.active) {
        out.active = false;
        continue;
      }
      const srcA = ca.active ? ca : cb;
      const srcB = cb.active ? cb : ca;
      out.active = true;
      const demoNow = alpha < 0.5 ? srcA.demo : srcB.demo;
      const allowCarHermite = useHermite && !srcA.demo && !srcB.demo;
      const carAirOrSlopeY =
        srcA.airborne ||
        srcB.airborne ||
        Math.abs(srcA.y - srcB.y) > 0.03 ||
        Math.abs(srcA.vy) > 0.45 ||
        Math.abs(srcB.vy) > 0.45;
      if (allowCarHermite) {
        out.x = hermiteSample(srcA.x, srcA.vx, srcB.x, srcB.vx, alpha, hermiteSpanSec);
        out.y = Math.max(
          0,
          carAirOrSlopeY
            ? hermiteSample(srcA.y, srcA.vy, srcB.y, srcB.vy, alpha, hermiteSpanSec)
            : THREE.MathUtils.lerp(srcA.y, srcB.y, alpha)
        );
        out.z = hermiteSample(srcA.z, srcA.vz, srcB.z, srcB.vz, alpha, hermiteSpanSec);
      } else {
        const carExtrap = demoNow ? 0 : dampedExtrap * extrapScale;
        const extrapAirY = srcB.airborne || srcB.y > 0.08 || Math.abs(srcB.vy) > 0.6;
        const carGravY =
          srcB.airborne && carExtrap > 0
            ? 0.5 * PHYSICS_CONFIG.airCarGravity * airGravityScale * carExtrap * carExtrap
            : 0;
        out.x = THREE.MathUtils.lerp(srcA.x, srcB.x, alpha) + srcB.vx * carExtrap;
        out.y = Math.max(
          0,
          THREE.MathUtils.lerp(srcA.y, srcB.y, alpha) +
            (extrapAirY ? srcB.vy * carExtrap + carGravY : 0)
        );
        out.z = THREE.MathUtils.lerp(srcA.z, srcB.z, alpha) + srcB.vz * carExtrap;
      }
      out.vx = THREE.MathUtils.lerp(srcA.vx, srcB.vx, alpha);
      out.vy = THREE.MathUtils.lerp(srcA.vy, srcB.vy, alpha);
      out.vz = THREE.MathUtils.lerp(srcA.vz, srcB.vz, alpha);
      out.speed = THREE.MathUtils.lerp(srcA.speed, srcB.speed, alpha);
      out.boost = THREE.MathUtils.lerp(srcA.boost, srcB.boost, alpha);
      out.steer = THREE.MathUtils.lerp(srcA.steer, srcB.steer, alpha);

      _gRepQuatA.set(srcA.rx, srcA.ry, srcA.rz, srcA.rw).normalize();
      _gRepQuatB.set(srcB.rx, srcB.ry, srcB.rz, srcB.rw).normalize();
      if (_gRepQuatA.dot(_gRepQuatB) < 0) {
        _gRepQuatB.set(-_gRepQuatB.x, -_gRepQuatB.y, -_gRepQuatB.z, -_gRepQuatB.w);
      }
      _gRepQuatOut.copy(_gRepQuatA).slerp(_gRepQuatB, alpha);
      out.rx = _gRepQuatOut.x;
      out.ry = _gRepQuatOut.y;
      out.rz = _gRepQuatOut.z;
      out.rw = _gRepQuatOut.w;

      _gRepQuatA.set(srcA.fx, srcA.fy, srcA.fz, srcA.fw).normalize();
      _gRepQuatB.set(srcB.fx, srcB.fy, srcB.fz, srcB.fw).normalize();
      if (_gRepQuatA.dot(_gRepQuatB) < 0) {
        _gRepQuatB.set(-_gRepQuatB.x, -_gRepQuatB.y, -_gRepQuatB.z, -_gRepQuatB.w);
      }
      _gRepQuatOut.copy(_gRepQuatA).slerp(_gRepQuatB, alpha);
      out.fx = _gRepQuatOut.x;
      out.fy = _gRepQuatOut.y;
      out.fz = _gRepQuatOut.z;
      out.fw = _gRepQuatOut.w;

      out.demo = demoNow;
      out.respSec = alpha < 0.5 ? srcA.respSec : srcB.respSec;
      out.boosting = alpha < 0.5 ? srcA.boosting : srcB.boosting;
      out.airborne = alpha < 0.5 ? srcA.airborne : srcB.airborne;
      out.flipping = alpha < 0.5 ? srcA.flipping : srcB.flipping;

      if (writeReplaySample) {
        const rcOut = _replaySample.cars[i];
        rcOut.x = out.x;
        rcOut.y = out.y;
        rcOut.z = out.z;
        rcOut.rx = out.rx;
        rcOut.ry = out.ry;
        rcOut.rz = out.rz;
        rcOut.rw = out.rw;
        rcOut.fx = out.fx;
        rcOut.fy = out.fy;
        rcOut.fz = out.fz;
        rcOut.fw = out.fw;
        rcOut.fpy = 0;
        rcOut.boost = THREE.MathUtils.clamp(out.boost, 0, 1);
        rcOut.speed = out.speed;
        rcOut.steer = out.steer;
        rcOut.demo = out.demo;
      }
    }
    return true;
  };

  const sampleGuestReplayNetBuf = (targetMs: number): boolean =>
    sampleGuestBuffer(
      guestReplayBuf,
      guestReplayBufHead,
      guestReplayBufCount,
      targetMs,
      _guestInterpCars,
      _guestInterpBall,
      true,
      true
    );

  const sampleGuestLiveNetBuf = (targetMs: number): boolean =>
    sampleGuestBuffer(
      guestLiveBuf,
      guestLiveBufHead,
      guestLiveBufCount,
      targetMs,
      _guestLiveCars,
      _guestLiveBall,
      false,
      true
    );

  const sampleGuestSelfNetBuf = (targetMs: number, slotIdx: number): boolean =>
    sampleGuestBuffer(
      guestLiveBuf,
      guestLiveBufHead,
      guestLiveBufCount,
      targetMs,
      _guestSelfCarsPool,
      _guestLiveBall,
      false,
      true,
      slotIdx
    );

  let lanGoalBannerActive: 'blue' | 'orange' | null = null;
  let lanLastGoalBanner: 'blue' | 'orange' | null = null;
  let lanLastMatchWinner: 'blue' | 'orange' | null = null;
  let lanSyncAccum = 0;
  let lanSyncSeq = 0;
  let lanPrevKickoff: KickoffStep = null;
  let lanGuestCarInitialized = false;
  let lanLastGuestStatsKey = '';
  let lanLastGuestPlayersRef: PlayerMatchStat[] | undefined;
  let lanLastInputSent = 0;
  let lanInputSeq = 0;
  let lanGuestJumpSeq = 0;
  let lanPrevGuestJumpHeld = false;
  const guestLocalKeys = new Set<string>();

  const guestLocalVirtual = {
    throttle: 0,
    steer: 0,
    dodgePitch: undefined as number | undefined,
    jump: false,
    boost: false,
    drift: false,
    rollLeft: false,
    rollRight: false,
  };

  let activePlayerName = initCfg?.playerName || 'أنت';
  let activeLang: 'ar' | 'en' = 'ar';

  const isSlotInMatchSize = (idx: number, size: MatchSizeId) => {
    if (size === '1v1') return idx === 0 || idx === 4;
    if (size === '2v2') return idx === 0 || idx === 1 || idx === 4 || idx === 5;
    if (size === '3v3') return idx <= 2 || (idx >= 4 && idx <= 6);
    return idx >= 0 && idx < 8;
  };

  const isSlotActive = (idx: number) => {
    if (onboardingActive) {
      return idx === 0 || (idx === 4 && onboardingStepIdx === 2);
    }
    if (lanRole !== null) {
      if (!isSlotInMatchSize(idx, activeMatchSize)) return false;
      const slot = lanSlots[idx];
      if (!slot) return true;
      if (!slot.isBot || lanBotEnabled) return true;
      const hasAnyHuman = lanSlots.some((s) => !s.isBot && s.playerId);
      return !hasAnyHuman && (idx === 0 || idx === 4);
    }
    return activeGameMode === 'freeplay'
      ? idx === 0
      : isSlotInMatchSize(idx, activeMatchSize);
  };
  const activeSlotMask: boolean[] = [true, false, false, false, true, false, false, false];
  const syncInactiveSlotVisibility = () => {
    let activeCount = 0;
    for (let i = 0; i < 8; i++) {
      const act = isSlotActive(i);
      activeSlotMask[i] = act;
      if (act) activeCount++;
    }
    const useCrowdLod = activeCount >= 6 && !menuIdle;
    const localSlot = lanRole !== null ? (lanMySlot ?? 0) : 0;
    const secondLocalSlot = activeGameMode === '2p' && lanRole === null ? 4 : -1;
    for (let i = 0; i < 8; i++) {
      const act = activeSlotMask[i];
      carSlots[i].fxGroup.visible = act;
      if (!act) {
        carSlots[i].group.visible = false;
      } else {
        carSlots[i].group.visible = !carSlots[i].isDemolished();
        const isLocalCar = i === localSlot || i === secondLocalSlot;
        carSlots[i].setCrowdLod(useCrowdLod && !isLocalCar);
      }
    }
  };

  const ballSystem = createStadiumBall(maxAnisotropy, activeQuality, isTouchDevice);
  ballSystem.setQuality(activeQuality);
  let boostPadsSystem = createBoostPadsSystem();
  boostPadsSystem.setQuality(activeQuality);
  const goalExplosion = createGoalExplosion();
  goalExplosion.setQuality(activeQuality);
  const replayRecorder = createGoalReplayRecorder();

  const weatherSystem = createWeatherSystem(activeQuality);
  weatherSystem.setPreset(initCfg?.weather ?? 'clear');
  let lastRainSoundSent = -1;
  let nearGoalCheerCooldown = 0;

  // Rocket League / PUBG-Style 3D Dual-Car Lobby Stage (Left = Primary Player, Right = Friend Spot)
  const showroomStageGroup = new THREE.Group();
  const showroomDeckGeo = new THREE.CylinderGeometry(4.75, 5.15, 0.14, 48);
  const showroomDeckMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0x0f172a,
    emissiveIntensity: 0.25,
    metalness: 0.22,
    roughness: 0.56,
  });
  const showroomDeckMesh = new THREE.Mesh(showroomDeckGeo, showroomDeckMat);
  showroomDeckMesh.position.y = -0.05;
  showroomDeckMesh.receiveShadow = true;

  const showroomTrimGeo = new THREE.TorusGeometry(4.82, 0.075, 10, 56);
  showroomTrimGeo.rotateX(Math.PI / 2);
  const showroomTrimMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.85,
    roughness: 0.28,
  });
  const showroomTrimMesh = new THREE.Mesh(showroomTrimGeo, showroomTrimMat);
  showroomTrimMesh.position.y = 0.042;

  const showroomInnerRingGeo = new THREE.RingGeometry(1.58, 1.72, 44);
  showroomInnerRingGeo.rotateX(-Math.PI / 2);
  const showroomInnerRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const showroomInnerRingMesh = new THREE.Mesh(showroomInnerRingGeo, showroomInnerRingMat);
  showroomInnerRingMesh.position.set(-1.78, 0.045, 0.24);

  const showroomPartnerRingGeo = new THREE.RingGeometry(1.58, 1.72, 44);
  showroomPartnerRingGeo.rotateX(-Math.PI / 2);
  const showroomPartnerRingMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const showroomPartnerRingMesh = new THREE.Mesh(showroomPartnerRingGeo, showroomPartnerRingMat);
  showroomPartnerRingMesh.position.set(1.50, 0.045, -0.12);

  showroomStageGroup.add(
    showroomDeckMesh,
    showroomTrimMesh,
    showroomInnerRingMesh,
    showroomPartnerRingMesh
  );
  showroomStageGroup.visible = Boolean(options?.startInMenu);
  scene.add(showroomStageGroup);

  scene.add(turfSystem.group);
  scene.add(arenaSystem.group);
  scene.add(crowdSystem.group);
  scene.add(boostPadsSystem.group);
  for (const c of carSlots) {
    scene.add(c.group);
    scene.add(c.fxGroup);
  }
  scene.add(ballSystem.group);
  scene.add(goalExplosion.group);
  scene.add(weatherSystem.group);

  // Zero-GC Pooled Metallic Bump Spark Particle Burst System (works in Low/Nokia mode too)
  const SPARK_COUNT = isNokiaInit ? 16 : isLowOrNokiaInit ? 28 : 64;
  const sparkGeo = new THREE.OctahedronGeometry(0.08, 0);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_COUNT);
  sparkMesh.frustumCulled = false;
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(sparkMesh);

  const spPx = new Float32Array(SPARK_COUNT);
  const spPy = new Float32Array(SPARK_COUNT);
  const spPz = new Float32Array(SPARK_COUNT);
  const spVx = new Float32Array(SPARK_COUNT);
  const spVy = new Float32Array(SPARK_COUNT);
  const spVz = new Float32Array(SPARK_COUNT);
  const spLife = new Float32Array(SPARK_COUNT);
  const spMaxLife = new Float32Array(SPARK_COUNT);
  const spDummy = new THREE.Object3D();
  const spColor = new THREE.Color();
  let sparkCursor = 0;
  let hasActiveSparks = false;

  spDummy.position.set(0, -30, 0);
  spDummy.scale.setScalar(0.001);
  spDummy.updateMatrix();
  for (let i = 0; i < SPARK_COUNT; i++) {
    sparkMesh.setMatrixAt(i, spDummy.matrix);
    spColor.setHex(0xfbbf24);
    sparkMesh.setColorAt(i, spColor);
  }
  sparkMesh.instanceMatrix.needsUpdate = true;

  const triggerBumpSparks = (wx: number, wy: number, wz: number, relSpd: number) => {
    const maxSparks = activeQuality === 'nokia' ? 6 : activeQuality === 'low' ? 10 : 20;
    const baseSparks = activeQuality === 'nokia' ? 4 : 8;
    const count = Math.min(maxSparks, baseSparks + Math.floor(relSpd * 0.6));
    hasActiveSparks = true;
    for (let s = 0; s < count; s++) {
      const idx = sparkCursor;
      sparkCursor = (sparkCursor + 1) % SPARK_COUNT;
      const theta = Math.random() * Math.PI * 2;
      const speedSpk = 4.5 + Math.random() * 10.5;
      spPx[idx] = wx + (Math.random() - 0.5) * 0.25;
      spPy[idx] = Math.max(0.08, wy + (Math.random() - 0.5) * 0.2);
      spPz[idx] = wz + (Math.random() - 0.5) * 0.25;
      spVx[idx] = Math.cos(theta) * speedSpk;
      spVy[idx] = 2.5 + Math.random() * 6.5;
      spVz[idx] = Math.sin(theta) * speedSpk;
      spMaxLife[idx] = 0.24 + Math.random() * 0.22;
      spLife[idx] = spMaxLife[idx];
      spColor.setHex(s % 3 === 0 ? 0xffffff : s % 3 === 1 ? 0xfbbf24 : 0xf97316);
      sparkMesh.setColorAt(idx, spColor);
    }
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  };

  const stepBumpSparks = (dt: number) => {
    if (!hasActiveSparks) return;
    let dirty = false;
    let anyAlive = false;
    for (let i = 0; i < SPARK_COUNT; i++) {
      if (spLife[i] <= 0) continue;
      dirty = true;
      spLife[i] -= dt;
      if (spLife[i] <= 0) {
        spLife[i] = 0;
        spDummy.position.set(0, -30, 0);
        spDummy.scale.setScalar(0.001);
        spDummy.updateMatrix();
        sparkMesh.setMatrixAt(i, spDummy.matrix);
        continue;
      }
      anyAlive = true;
      const age = 1 - spLife[i] / spMaxLife[i];
      spVy[i] -= 18.0 * dt;
      spPx[i] += spVx[i] * dt;
      spPy[i] = Math.max(0.05, spPy[i] + spVy[i] * dt);
      spPz[i] += spVz[i] * dt;
      spDummy.position.set(spPx[i], spPy[i], spPz[i]);
      spDummy.rotation.set(age * 8 + i, age * 6, 0);
      spDummy.scale.setScalar(Math.max(0.001, (1 - age) * 1.15));
      spDummy.updateMatrix();
      sparkMesh.setMatrixAt(i, spDummy.matrix);
    }
    hasActiveSparks = anyAlive;
    if (dirty) {
      sparkMesh.instanceMatrix.needsUpdate = true;
    }
  };

  // Zero-GC Pooled 3D "BOOM!" Word Billboard & Shockwave Ring for Demolitions
  const boomCanvas = document.createElement('canvas');
  boomCanvas.width = isLowOrNokiaInit ? 256 : 512;
  boomCanvas.height = isLowOrNokiaInit ? 128 : 256;
  const boomCtx = boomCanvas.getContext('2d');
  if (boomCtx) {
    if (isLowOrNokiaInit) boomCtx.scale(0.5, 0.5);
    boomCtx.clearRect(0, 0, 512, 256);
    const rad = boomCtx.createRadialGradient(256, 128, 18, 256, 128, 230);
    rad.addColorStop(0, 'rgba(255, 240, 120, 0.92)');
    rad.addColorStop(0.45, 'rgba(249, 115, 22, 0.65)');
    rad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    boomCtx.fillStyle = rad;
    boomCtx.fillRect(0, 0, 512, 256);

    // Jagged comic starburst behind BOOM!
    boomCtx.save();
    boomCtx.translate(256, 128);
    boomCtx.beginPath();
    const spikes = 16;
    for (let s = 0; s < spikes * 2; s++) {
      const ang = (s / (spikes * 2)) * Math.PI * 2;
      const rx = s % 2 === 0 ? 215 : 138;
      const ry = s % 2 === 0 ? 105 : 64;
      const px = Math.cos(ang) * rx;
      const py = Math.sin(ang) * ry;
      if (s === 0) boomCtx.moveTo(px, py);
      else boomCtx.lineTo(px, py);
    }
    boomCtx.closePath();
    boomCtx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    boomCtx.fill();
    boomCtx.lineWidth = 7;
    boomCtx.strokeStyle = '#fbbf24';
    boomCtx.stroke();
    boomCtx.restore();

    boomCtx.font = '900 italic 112px "Arial Black", Impact, sans-serif';
    boomCtx.textAlign = 'center';
    boomCtx.textBaseline = 'middle';
    boomCtx.lineJoin = 'round';
    boomCtx.lineWidth = 18;
    boomCtx.strokeStyle = '#090d14';
    boomCtx.strokeText('BOOM!', 256, 132);
    const txtGrad = boomCtx.createLinearGradient(0, 74, 0, 186);
    txtGrad.addColorStop(0, '#fef08a');
    txtGrad.addColorStop(0.5, '#fb923c');
    txtGrad.addColorStop(1, '#ef4444');
    boomCtx.fillStyle = txtGrad;
    boomCtx.fillText('BOOM!', 256, 132);
  }
  const boomTex = new THREE.CanvasTexture(boomCanvas);
  boomTex.colorSpace = THREE.SRGBColorSpace;
  boomTex.needsUpdate = true;

  const boomRingGeo = new THREE.RingGeometry(0.45, 0.95, isNokiaInit ? 12 : 24);
  boomRingGeo.rotateX(-Math.PI / 2);

  interface BoomPoolEntry {
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    ring: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    life: number;
    maxLife: number;
    baseY: number;
  }
  const BOOM_POOL_SIZE = 4;
  const boomPool: BoomPoolEntry[] = [];
  for (let b = 0; b < BOOM_POOL_SIZE; b++) {
    const mat = new THREE.SpriteMaterial({
      map: boomTex,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 30;
    sprite.visible = false;
    scene.add(sprite);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(boomRingGeo, ringMat);
    ring.visible = false;
    scene.add(ring);

    boomPool.push({ sprite, mat, ring, ringMat, life: 0, maxLife: 1.35, baseY: 0 });
  }
  let boomPoolCursor = 0;
  let hasActiveBooms = false;

  const spawnBoomText = (x: number, y: number, z: number) => {
    hasActiveBooms = true;
    const entry = boomPool[boomPoolCursor];
    boomPoolCursor = (boomPoolCursor + 1) % BOOM_POOL_SIZE;
    entry.maxLife = 1.35;
    entry.life = entry.maxLife;
    entry.baseY = Math.max(1.1, y);
    entry.sprite.position.set(x, entry.baseY, z);
    entry.sprite.scale.set(2.2, 1.1, 1);
    entry.mat.opacity = 1;
    entry.sprite.visible = true;

    entry.ring.position.set(x, Math.max(0.14, y - 0.3), z);
    entry.ring.scale.setScalar(1.0);
    entry.ringMat.opacity = 0.92;
    entry.ring.visible = true;
  };

  const stepBoomEffects = (dt: number) => {
    if (!hasActiveBooms) return;
    let anyAlive = false;
    for (let i = 0; i < BOOM_POOL_SIZE; i++) {
      const entry = boomPool[i];
      if (entry.life <= 0) continue;
      entry.life = Math.max(0, entry.life - dt);
      if (entry.life <= 0) {
        entry.sprite.visible = false;
        entry.ring.visible = false;
        entry.mat.opacity = 0;
        entry.ringMat.opacity = 0;
        continue;
      }
      anyAlive = true;
      const age = 1 - entry.life / entry.maxLife;
      const pop = age < 0.16 ? 0.55 + (age / 0.16) * 1.15 : 1.7 - (age - 0.16) * 0.25;
      const wScale = 4.5 * pop;
      const hScale = 2.25 * pop;
      entry.sprite.scale.set(wScale, hScale, 1);
      entry.sprite.position.y = entry.baseY + age * 2.4;
      entry.mat.opacity = age < 0.65 ? 1 : Math.max(0, 1 - (age - 0.65) / 0.35);

      const ringScale = 1.0 + age * 8.5;
      entry.ring.scale.setScalar(ringScale);
      entry.ringMat.opacity = Math.max(0, (1 - age) * (1 - age) * 0.85);
    }
    hasActiveBooms = anyAlive;
  };

  const clearTransientEffects = () => {
    goalExplosion.stop();
    goalFovPunch = 0;
    celebrationTimer = 0;
    singularityPullTimer = 0;
    lanGoalBannerActive = null;
    hasActiveSparks = false;
    hasActiveBooms = false;
    spLife.fill(0);
    spDummy.position.set(0, -30, 0);
    spDummy.scale.setScalar(0.001);
    spDummy.updateMatrix();
    for (let i = 0; i < SPARK_COUNT; i++) {
      sparkMesh.setMatrixAt(i, spDummy.matrix);
    }
    sparkMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < BOOM_POOL_SIZE; i++) {
      const entry = boomPool[i];
      entry.life = 0;
      entry.sprite.visible = false;
      entry.ring.visible = false;
      entry.mat.opacity = 0;
      entry.ringMat.opacity = 0;
    }
    deactivateWinnerPodium();
  };

  // --- Post-Match Rocket League-Style Winner's Circle Podium System ---
  const podiumGroup = new THREE.Group();
  podiumGroup.visible = false;
  scene.add(podiumGroup);

  const podiumFloorRingGeo = new THREE.RingGeometry(4.6, 5.15, 48);
  podiumFloorRingGeo.rotateX(-Math.PI / 2);
  const podiumFloorRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });
  const podiumFloorRing = new THREE.Mesh(podiumFloorRingGeo, podiumFloorRingMat);
  podiumFloorRing.position.set(0, 0.055, 0.25);
  podiumGroup.add(podiumFloorRing);

  const podiumMvpRingGeo = new THREE.RingGeometry(1.75, 2.18, 36);
  podiumMvpRingGeo.rotateX(-Math.PI / 2);
  const podiumMvpRingMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    toneMapped: false,
  });
  const podiumMvpRing = new THREE.Mesh(podiumMvpRingGeo, podiumMvpRingMat);
  podiumMvpRing.position.set(0, 0.068, 0.8);
  podiumGroup.add(podiumMvpRing);

  const podiumGlowDiscGeo = new THREE.CircleGeometry(7.2, 40);
  podiumGlowDiscGeo.rotateX(-Math.PI / 2);
  const podiumGlowDiscMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    toneMapped: false,
  });
  const podiumGlowDisc = new THREE.Mesh(podiumGlowDiscGeo, podiumGlowDiscMat);
  podiumGlowDisc.position.set(0, 0.04, 0.25);
  podiumGroup.add(podiumGlowDisc);

  // Glowing 3D Gold MVP Crown + Halo Badge Sprite
  const mvpCrownGroup = new THREE.Group();
  podiumGroup.add(mvpCrownGroup);
  const crownGoldMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    toneMapped: false,
  });
  const crownBandGeo = new THREE.CylinderGeometry(0.42, 0.34, 0.18, 12, 1, true);
  const crownBandMesh = new THREE.Mesh(crownBandGeo, crownGoldMat);
  mvpCrownGroup.add(crownBandMesh);
  const crownSpikeGeo = new THREE.ConeGeometry(0.11, 0.28, 4);
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(crownSpikeGeo, crownGoldMat);
    spike.position.set(Math.cos(a) * 0.36, 0.18, Math.sin(a) * 0.36);
    spike.rotation.y = -a;
    mvpCrownGroup.add(spike);
  }
  const mvpBadgeCanvas = document.createElement('canvas');
  mvpBadgeCanvas.width = 256;
  mvpBadgeCanvas.height = 96;
  const mvpCtx = mvpBadgeCanvas.getContext('2d');
  if (mvpCtx) {
    mvpCtx.clearRect(0, 0, 256, 96);
    const grad = mvpCtx.createLinearGradient(16, 12, 240, 84);
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(0.5, '#fef08a');
    grad.addColorStop(1, '#d97706');
    mvpCtx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    mvpCtx.strokeStyle = grad;
    mvpCtx.lineWidth = 6;
    mvpCtx.beginPath();
    mvpCtx.roundRect(22, 16, 212, 64, 18);
    mvpCtx.fill();
    mvpCtx.stroke();
    mvpCtx.fillStyle = '#fef08a';
    mvpCtx.font = '900 38px "Barlow Condensed", "Cairo", sans-serif';
    mvpCtx.textAlign = 'center';
    mvpCtx.textBaseline = 'middle';
    mvpCtx.fillText('★ MVP ★', 128, 50);
  }
  const mvpBadgeTex = new THREE.CanvasTexture(mvpBadgeCanvas);
  mvpBadgeTex.colorSpace = THREE.SRGBColorSpace;
  const mvpBadgeMat = new THREE.SpriteMaterial({
    map: mvpBadgeTex,
    transparent: true,
    depthTest: false,
    toneMapped: false,
  });
  const mvpBadgeSprite = new THREE.Sprite(mvpBadgeMat);
  mvpBadgeSprite.scale.set(2.35, 0.88, 1);
  mvpBadgeSprite.position.set(0, 0.82, 0);
  mvpBadgeSprite.renderOrder = 25;
  mvpCrownGroup.add(mvpBadgeSprite);

  // 3D Falling Confetti InstancedMesh (lightweight ribbons, reduced on Nokia/Low, zero per-frame alloc)
  const CONFETTI_COUNT = isNokiaInit ? 36 : isLowOrNokiaInit ? 64 : 140;
  const confettiGeo = new THREE.PlaneGeometry(0.18, 0.34);
  const confettiMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, CONFETTI_COUNT);
  confettiMesh.frustumCulled = false;
  podiumGroup.add(confettiMesh);

  const confX = new Float32Array(CONFETTI_COUNT);
  const confY = new Float32Array(CONFETTI_COUNT);
  const confZ = new Float32Array(CONFETTI_COUNT);
  const confVy = new Float32Array(CONFETTI_COUNT);
  const confPhase = new Float32Array(CONFETTI_COUNT);
  const confSpin = new Float32Array(CONFETTI_COUNT);
  const _confDummy = new THREE.Object3D();
  const _confColor = new THREE.Color();

  interface PodiumCarEntry {
    slot: number;
    baseX: number;
    baseZ: number;
    yaw: number;
    isMvp: boolean;
    phase: number;
    cycleDur: number;
    trickKind: number; // 0: barrel roll, 1: backflip, 2: frontflip, 3: nose-stand twist
    boostOffset: number;
  }
  let podiumActive = false;
  let podiumWinnerTeam: 'blue' | 'orange' | null = null;
  let podiumElapsed = 0;
  let podiumFireworkCooldown = 0.25;
  const podiumEntries: PodiumCarEntry[] = [];
  const _podiumPose = {
    x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, rw: 1,
    fx: 0, fy: 0, fz: 0, fw: 1, fpy: 0,
    boost: 0, speed: 0, steer: 0, demo: false,
  };
  const _podiumEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _podiumRootQ = new THREE.Quaternion();
  const _podiumFlipQ = new THREE.Quaternion();
  const _podiumFwPos = new THREE.Vector3();

  function deactivateWinnerPodium() {
    if (!podiumActive && !podiumGroup.visible) return;
    podiumActive = false;
    podiumWinnerTeam = null;
    podiumElapsed = 0;
    podiumEntries.length = 0;
    podiumGroup.visible = false;
    for (let i = 0; i < 8; i++) {
      carSlots[i].fxGroup.visible = true;
    }
  }

  function activateWinnerPodium(winner: 'blue' | 'orange') {
    podiumActive = true;
    podiumWinnerTeam = winner;
    podiumElapsed = 0;
    podiumFireworkCooldown = 0.2;
    podiumEntries.length = 0;
    podiumGroup.visible = true;

    const teamTint = winner === 'blue' ? 0x38bdf8 : 0xf97316;
    const discTint = winner === 'blue' ? 0x0284c7 : 0xea580c;
    podiumFloorRingMat.color.setHex(teamTint);
    podiumGlowDiscMat.color.setHex(discTint);

    const startSlot = winner === 'blue' ? 0 : 4;
    const winningSlots: number[] = [];
    for (let i = startSlot; i < startSlot + 4; i++) {
      if (isSlotActive(i)) winningSlots.push(i);
    }
    if (winningSlots.length === 0) winningSlots.push(startSlot);

    // Pick highest-scoring player on winning team as MVP (fallback to local stats / remote player stats)
    const getPoints = (slotIdx: number) => {
      if (lanRole === 'guest' && lanRemotePlayers) {
        const rp = lanRemotePlayers.find((p) => p.slotIndex === slotIdx);
        if (rp) return rp.points * 100 + rp.goals * 10 + rp.saves;
      }
      const st = slotStats[slotIdx];
      return st.points * 100 + st.goals * 10 + st.saves;
    };
    winningSlots.sort((a, b) => getPoints(b) - getPoints(a));

    // Symmetric V-formation with MVP front-and-center facing +Z camera
    const count = winningSlots.length;
    const ringScale = count === 1 ? 0.85 : count === 2 ? 1.15 : count === 3 ? 1.48 : 1.85;
    podiumFloorRing.scale.setScalar(ringScale);
    podiumGlowDisc.scale.setScalar(ringScale);

    const xOffsets =
      count === 1
        ? [0]
        : count === 2
          ? [0, 3.35]
          : count === 3
            ? [0, -3.55, 3.55]
            : [0, -3.35, 3.35, -6.55];
    const zOffsets =
      count === 1
        ? [0.6]
        : count === 2
          ? [0.75, -0.35]
          : count === 3
            ? [0.85, -0.35, -0.35]
            : [0.95, -0.15, -0.15, -1.25];
    // For 2v2, center pair nicely while keeping MVP slightly forward & prominent
    if (count === 2) {
      xOffsets[0] = -1.15;
      xOffsets[1] = 2.05;
    } else if (count === 4) {
      xOffsets[0] = -0.8;
      xOffsets[1] = -3.85;
      xOffsets[2] = 2.35;
      xOffsets[3] = 5.35;
      zOffsets[0] = 0.95;
      zOffsets[1] = -0.2;
      zOffsets[2] = -0.1;
      zOffsets[3] = -1.15;
    }

    podiumMvpRing.position.set(xOffsets[0], 0.06, zOffsets[0]);

    for (let k = 0; k < count; k++) {
      const slot = winningSlots[k];
      const bx = xOffsets[k];
      const bz = zOffsets[k];
      const yaw = Math.atan2(-bx * 0.42, 11.5 - bz); // face camera with slight hero inward angle
      podiumEntries.push({
        slot,
        baseX: bx,
        baseZ: bz,
        yaw,
        isMvp: k === 0,
        phase: k * 0.68 + Math.random() * 0.4,
        cycleDur: 1.95 + Math.random() * 0.55,
        trickKind: (k + Math.floor(Math.random() * 4)) % 4,
        boostOffset: Math.random() * Math.PI * 2,
      });
    }

    // Seed confetti ribbons with winning team palette + gold & white
    const palette =
      winner === 'blue'
        ? [0x38bdf8, 0x0ea5e9, 0xfacc15, 0xffffff, 0x7dd3fc]
        : [0xf97316, 0xfb923c, 0xfacc15, 0xffffff, 0xfef08a];
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      confX[i] = (Math.random() - 0.5) * 18;
      confY[i] = 1.5 + Math.random() * 11;
      confZ[i] = -6 + Math.random() * 12;
      confVy[i] = 1.4 + Math.random() * 1.9;
      confPhase[i] = Math.random() * Math.PI * 2;
      confSpin[i] = (Math.random() > 0.5 ? 1 : -1) * (3.2 + Math.random() * 4.5);
      _confColor.setHex(palette[i % palette.length]);
      confettiMesh.setColorAt(i, _confColor);
    }
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;

    ballSystem.setVisible(false);
    boostPadsSystem.group.visible = false;
    for (let i = 0; i < 8; i++) {
      const isWinnerCar = winningSlots.includes(i);
      carSlots[i].group.visible = isWinnerCar;
      carSlots[i].fxGroup.visible = isWinnerCar;
      slotMarkerMeshes[i].visible = false;
    }
    refreshAllNameplates(true);
  }

  function updateWinnerPodium(dt: number, winner: 'blue' | 'orange', applyCamera = true) {
    if (!podiumActive || podiumWinnerTeam !== winner) {
      activateWinnerPodium(winner);
    }
    podiumElapsed += dt;
    const t = podiumElapsed;

    ballSystem.setVisible(false);
    boostPadsSystem.group.visible = false;
    for (let i = 0; i < 8; i++) {
      const isWinnerCar = podiumEntries.some((e) => e.slot === i);
      if (!isWinnerCar) {
        carSlots[i].group.visible = false;
        carSlots[i].fxGroup.visible = false;
        nameSpriteCache[i].sprite.visible = false;
        slotMarkerMeshes[i].visible = false;
      }
    }

    // Pulse floor rings
    const ringPulse = 1 + Math.sin(t * 4.2) * 0.03;
    podiumMvpRing.scale.setScalar(ringPulse);
    podiumMvpRingMat.opacity = 0.72 + Math.sin(t * 5.0) * 0.22;

    // Animate winning cars with automatic randomized celebratory jumps, flips/barrel rolls & rocket boost flames
    for (let k = 0; k < podiumEntries.length; k++) {
      const e = podiumEntries[k];
      const localT = (t + e.phase) % e.cycleDur;
      const u = localT / e.cycleDur; // 0..1

      let y = 0;
      let pitch = 0;
      let roll = 0;
      let yawExtra = 0;
      let boostFlame = 0;
      const steerWiggle = Math.sin(t * 4.8 + e.phase) * 0.42;

      if (u < 0.56) {
        // Parabolic celebratory jump arc
        const ju = u / 0.56;
        const jumpH = e.isMvp ? 2.15 : 1.7;
        y = 4 * jumpH * ju * (1 - ju);
        const spinEase = THREE.MathUtils.smoothstep(ju, 0.06, 0.92);
        if (e.trickKind === 0) {
          // Mid-air 360° barrel roll
          roll = spinEase * Math.PI * 2;
          pitch = -Math.sin(ju * Math.PI) * 0.28;
        } else if (e.trickKind === 1) {
          // Backflip
          pitch = -spinEase * Math.PI * 2;
        } else if (e.trickKind === 2) {
          // Frontflip + twist
          pitch = spinEase * Math.PI * 2;
          yawExtra = Math.sin(ju * Math.PI) * 0.45;
        } else {
          // Nose-up rocket spin (classic Rocket League celebration!)
          pitch = -Math.sin(ju * Math.PI) * 1.15;
          yawExtra = spinEase * Math.PI * 2;
        }
        boostFlame = ju > 0.08 && ju < 0.88 ? 0.85 + Math.sin(t * 28 + e.boostOffset) * 0.15 : 0.2;
      } else {
        // Grounded hype bounce & revving boost flames
        const gu = (u - 0.56) / 0.44;
        const revBurst = Math.sin(gu * Math.PI * 2 + e.boostOffset);
        pitch = revBurst > 0.25 ? -0.06 * revBurst : 0;
        boostFlame = revBurst > 0.15 ? 0.55 + revBurst * 0.4 : 0.0;
      }

      _podiumEuler.set(0, e.yaw + yawExtra, 0);
      _podiumRootQ.setFromEuler(_podiumEuler);
      _podiumEuler.set(pitch, 0, roll);
      _podiumFlipQ.setFromEuler(_podiumEuler);

      _podiumPose.x = e.baseX;
      _podiumPose.y = y;
      _podiumPose.z = e.baseZ;
      _podiumPose.rx = _podiumRootQ.x;
      _podiumPose.ry = _podiumRootQ.y;
      _podiumPose.rz = _podiumRootQ.z;
      _podiumPose.rw = _podiumRootQ.w;
      _podiumPose.fx = _podiumFlipQ.x;
      _podiumPose.fy = _podiumFlipQ.y;
      _podiumPose.fz = _podiumFlipQ.z;
      _podiumPose.fw = _podiumFlipQ.w;
      _podiumPose.fpy = 0;
      _podiumPose.boost = boostFlame;
      _podiumPose.speed = boostFlame > 0.2 ? 18 : 2;
      _podiumPose.steer = steerWiggle;
      _podiumPose.demo = false;

      carSlots[e.slot].applyReplayPose(_podiumPose, dt);

      // Update floating nameplate above each winning car
      const hasLabel = getCarNameplateLabel(e.slot).length > 0;
      nameSpriteCache[e.slot].sprite.visible = hasLabel;
      slotMarkerMeshes[e.slot].visible = false;
      if (hasLabel) {
        nameSpriteCache[e.slot].sprite.position.set(e.baseX, y + (e.isMvp ? 1.85 : 1.55), e.baseZ);
      }

      if (e.isMvp) {
        mvpCrownGroup.position.set(
          e.baseX,
          y + 2.35 + Math.sin(t * 4.5) * 0.12,
          e.baseZ
        );
        crownBandMesh.rotation.y = t * 1.9;
        mvpCrownGroup.rotation.y = Math.sin(t * 1.6) * 0.35;
      }
    }

    // Update falling 3D confetti ribbons
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      confY[i] -= confVy[i] * dt;
      if (confY[i] < 0.08) {
        confY[i] = 9.5 + Math.random() * 3.5;
        confX[i] = (Math.random() - 0.5) * 18;
        confZ[i] = -6 + Math.random() * 12;
      }
      const swayX = confX[i] + Math.sin(t * 2.4 + confPhase[i]) * 0.55;
      const swayZ = confZ[i] + Math.cos(t * 1.9 + confPhase[i]) * 0.45;
      _confDummy.position.set(swayX, confY[i], swayZ);
      _confDummy.rotation.set(
        t * confSpin[i] * 0.7 + confPhase[i],
        t * confSpin[i],
        Math.sin(t * 3 + confPhase[i]) * 0.8
      );
      _confDummy.scale.set(1, 1, 1);
      _confDummy.updateMatrix();
      confettiMesh.setMatrixAt(i, _confDummy.matrix);
    }
    confettiMesh.instanceMatrix.needsUpdate = true;

    // Periodic stadium fireworks bursts behind the Winner's Circle
    podiumFireworkCooldown -= dt;
    if (podiumFireworkCooldown <= 0) {
      podiumFireworkCooldown = 1.05 + Math.random() * 0.85;
      const fxX = (Math.random() - 0.5) * 20;
      const fxY = 4.6 + Math.random() * 4.8;
      const fxZ = -10.5 - Math.random() * 7.5;
      _podiumFwPos.set(fxX, fxY, fxZ);
      triggerBumpSparks(fxX, fxY, fxZ, activeQuality === 'nokia' || activeQuality === 'low' ? 14 : 26);
      if (Math.random() < 0.48 && activeQuality !== 'nokia') {
        goalExplosion.trigger(winner, _podiumFwPos, 'classic', undefined, true);
      }
    }

    if (!applyCamera) return;

    // Low-angle cinematic Winner's Circle camera framing the lineup, MVP crown & lowered Jumbotron
    const count = podiumEntries.length;
    const baseDist = count <= 1 ? 8.2 : count === 2 ? 9.6 : count === 3 ? 11.2 : 13.0;
    const swayX = Math.sin(t * 0.34) * (count <= 2 ? 1.55 : 2.15);
    const camY = 1.52 + Math.sin(t * 0.48) * 0.14;
    const targetY = 1.65;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, swayX, 3.6, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, camY, 3.6, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, baseDist, 3.6, dt);
    controls.target.x = THREE.MathUtils.damp(controls.target.x, 0, 5.2, dt);
    controls.target.y = THREE.MathUtils.damp(controls.target.y, targetY, 5.2, dt);
    controls.target.z = THREE.MathUtils.damp(controls.target.z, -0.35, 5.2, dt);
    const wantFov = BASE_FOV - 5;
    if (Math.abs(camera.fov - wantFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, wantFov, 3.6, dt);
      camera.updateProjectionMatrix();
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(controls.target);
  }

  const carBumpCooldown = new Float32Array(64);

  // Floating Car Team Indicator Diamonds (Blue sky diamond for Blue team 0..3, Orange for Orange team 4..7)
  const aiMarkerGeo = new THREE.OctahedronGeometry(0.15, 0);
  const blueMarkerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
  });
  const aiMarkerMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.9,
  });
  const slotMarkerMeshes: THREE.Mesh[] = Array.from({ length: 8 }, (_, idx) => {
    const m = new THREE.Mesh(aiMarkerGeo, idx < 4 ? blueMarkerMat : aiMarkerMat);
    m.visible = false;
    scene.add(m);
    return m;
  });
  const aiMarkerMesh = slotMarkerMeshes[4];

  // Floating 3D Player Nameplates above each car
  const nameSpriteCache: Array<{
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    tex: THREE.CanvasTexture;
    canvas: HTMLCanvasElement;
    lastKey: string;
  }> = [];

  const nameplateResScale = isLowOrNokiaInit ? 0.5 : 1;
  for (let i = 0; i < 8; i++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(256 * nameplateResScale);
    canvas.height = Math.round(64 * nameplateResScale);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.85, 0.46, 1);
    sprite.renderOrder = 25;
    sprite.visible = false;
    scene.add(sprite);
    nameSpriteCache.push({ sprite, mat, tex, canvas, lastKey: '' });
  }

  const updateNameplateTexture = (idx: number, label: string, team: 'blue' | 'orange') => {
    const entry = nameSpriteCache[idx];
    const key = `${team}|${label}`;
    if (!entry || entry.lastKey === key) return;
    entry.lastKey = key;
    const ctx = entry.canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
    if (nameplateResScale !== 1) ctx.scale(nameplateResScale, nameplateResScale);
    const isSelfBadge = label === 'أنت';
    ctx.fillStyle = isSelfBadge
      ? 'rgba(12, 34, 64, 0.92)'
      : team === 'blue'
        ? 'rgba(8, 24, 48, 0.86)'
        : 'rgba(46, 20, 6, 0.86)';
    ctx.strokeStyle = isSelfBadge ? '#fbbf24' : team === 'blue' ? '#38bdf8' : '#fb923c';
    ctx.lineWidth = isSelfBadge ? 4.5 : 4;
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 44, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSelfBadge ? '#fef08a' : '#f8fafc';
    ctx.font = 'bold 25px "Cairo", "Tajawal", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const trimmed = label.length > 14 ? `${label.slice(0, 13)}…` : label;
    ctx.fillText(trimmed, 128, 33);
    ctx.restore();
    entry.tex.needsUpdate = true;
  };

  syncInactiveSlotVisibility();

  // Classic Rocket League-style Car-Cam 3D White Ball Indicator Arrow (with crisp dark border)
  const createClassicArrowGeo = (outset: number, depth: number, bevel: number) => {
    const shape = new THREE.Shape();
    const tipZ = 0.34 + outset * 1.45;
    const wingX = 0.255 + outset * 1.35;
    const wingBaseZ = 0.025 + outset * 0.15;
    const shaftHalfW = 0.092 + outset;
    const tailZ = -0.275 - outset;

    shape.moveTo(0, tipZ);
    shape.lineTo(wingX, wingBaseZ);
    shape.lineTo(shaftHalfW, wingBaseZ);
    shape.lineTo(shaftHalfW, tailZ);
    shape.lineTo(-shaftHalfW, tailZ);
    shape.lineTo(-shaftHalfW, wingBaseZ);
    shape.lineTo(-wingX, wingBaseZ);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 1,
    });
    // Map 2D +Y to 3D +Z (arrow forward direction) and center thickness on Y=0
    geo.rotateX(Math.PI / 2);
    geo.computeBoundingBox();
    if (geo.boundingBox) {
      const midY = (geo.boundingBox.min.y + geo.boundingBox.max.y) * 0.5;
      geo.translate(0, -midY, 0);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const arrowBodyGeo = createClassicArrowGeo(0, 0.032, 0.006);
  const arrowOutlineGeo = createClassicArrowGeo(0.022, 0.014, 0.004);

  const arrowOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x0a0f18,
    toneMapped: false,
  });

  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });

  const buildClassicArrowGroup = () => {
    const grp = new THREE.Group();
    const outlineMesh = new THREE.Mesh(arrowOutlineGeo, arrowOutlineMat);
    outlineMesh.renderOrder = 2;
    const bodyMesh = new THREE.Mesh(arrowBodyGeo, arrowMat);
    bodyMesh.renderOrder = 3;
    grp.add(outlineMesh, bodyMesh);
    grp.rotation.order = 'YXZ';
    grp.visible = false;
    scene.add(grp);
    return grp;
  };

  const arrowGroupP1 = buildClassicArrowGroup();
  const arrowGroupP2 = buildClassicArrowGroup();

  const _arrowTargetQuat = new THREE.Quaternion();
  const _arrowTargetEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const setGroupLayer = (grp: THREE.Group, layer: number) => {
    if (grp.layers.mask !== 1 << layer) {
      grp.layers.set(layer);
      for (let i = 0; i < grp.children.length; i++) {
        grp.children[i].layers.set(layer);
      }
    }
  };
  const updateBallPointerArrow = (
    arrowGroup: THREE.Group,
    car: StadiumCar,
    ballPos: THREE.Vector3,
    dt: number,
    _elapsed: number,
    layer: number
  ) => {
    setGroupLayer(arrowGroup, layer);
    car.getPose(_carPos, _carFwd, _carUp);
    if (!car.isDemolished()) {
      _carPos.copy(car.group.position);
      _carUp.set(0, 1, 0).applyQuaternion(car.group.quaternion).normalize();
    }
    arrowGroup.position.set(
      _carPos.x + _carUp.x * 0.34,
      _carPos.y + Math.max(0.88, _carUp.y * 0.96 + 0.16),
      _carPos.z + _carUp.z * 0.34
    );
    const dx = ballPos.x - arrowGroup.position.x;
    const dy = ballPos.y - arrowGroup.position.y;
    const dz = ballPos.z - arrowGroup.position.z;
    const horizDist = Math.hypot(dx, dz);
    const yaw = horizDist > 0.08 ? Math.atan2(dx, dz) : arrowGroup.rotation.y;
    const elevPitch = THREE.MathUtils.clamp(-Math.atan2(dy, Math.max(0.65, horizDist)), -1.18, 0.45);
    _arrowTargetEuler.set(elevPitch, yaw, 0, 'YXZ');
    _arrowTargetQuat.setFromEuler(_arrowTargetEuler);
    if (isSoftwareGl || dt <= 0) {
      arrowGroup.quaternion.copy(_arrowTargetQuat);
    } else {
      arrowGroup.quaternion.slerp(_arrowTargetQuat, 1 - Math.exp(-28 * dt));
    }
    arrowGroup.scale.setScalar(1.0);
  };

  // Chase camera rigs for P1 and P2
  carSystem.getPose(_carPos, _carFwd);
  aiCarSystem.getPose(_aiPos, _aiFwd);
  const camRigP1: ChaseCamRigState = {
    anchor: _carPos.clone(),
    prevCarPos: _carPos.clone(),
    dirXZ: new THREE.Vector3(_carFwd.x, 0, _carFwd.z).normalize(),
    lastBallDirXZ: new THREE.Vector3(_carFwd.x, 0, _carFwd.z).normalize(),
    pitch: 0,
    ballCam: true,
    targetLook: new THREE.Vector3(0, 0.8, 0),
    prevCamGoal: new THREE.Vector3(_carPos.x - _carFwd.x * 4.4, 1.65, _carPos.z - _carFwd.z * 4.4),
    prevLookGoal: new THREE.Vector3(0, 0.8, 0),
    prevSpeedPull: 0,
    initialized: false,
  };
  const camRigP2: ChaseCamRigState = {
    anchor: _aiPos.clone(),
    prevCarPos: _aiPos.clone(),
    dirXZ: new THREE.Vector3(_aiFwd.x, 0, _aiFwd.z).normalize(),
    lastBallDirXZ: new THREE.Vector3(_aiFwd.x, 0, _aiFwd.z).normalize(),
    pitch: 0,
    ballCam: true,
    targetLook: new THREE.Vector3(0, 0.8, 0),
    prevCamGoal: new THREE.Vector3(_aiPos.x - _aiFwd.x * 4.4, 1.65, _aiPos.z - _aiFwd.z * 4.4),
    prevLookGoal: new THREE.Vector3(0, 0.8, 0),
    prevSpeedPull: 0,
    initialized: false,
  };

  camera.position.set(
    _carPos.x - _carFwd.x * 4.4,
    1.65,
    _carPos.z - _carFwd.z * 4.4
  );

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.minDistance = 1.8;
  controls.maxDistance = 155;
  controls.minPolarAngle = 0.06;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.target.set(0, 1.2, 0);
  controls.autoRotate = false;
  controls.enabled = Boolean(options?.startInMenu);
  controls.update();

  // Procedural Sky Dome Shader
  const skyUniforms = {
    uTopColor: { value: ATMOSPHERES[targetAtmosphere].skyTop.clone() },
    uHorizonColor: { value: ATMOSPHERES[targetAtmosphere].skyHorizon.clone() },
  };
  const skyGeo = new THREE.SphereGeometry(460, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      varying vec3 vLocalDir;
      void main() {
        float h = clamp(normalize(vLocalDir).y, 0.0, 1.0);
        float curve = sqrt(h);
        vec3 col = mix(uHorizonColor, uTopColor, curve);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.renderOrder = -100;
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  // Lighting Rig
  const keyLight = new THREE.DirectionalLight(
    ATMOSPHERES[targetAtmosphere].sunColor,
    ATMOSPHERES[targetAtmosphere].sunIntensity
  );
  keyLight.position.copy(ATMOSPHERES[targetAtmosphere].sunPos);
  keyLight.castShadow = !isSoftwareGl && activeQuality !== 'low' && activeQuality !== 'nokia';
  const initShadowRes = activeQuality === 'ultra' ? (isTouchDevice ? 896 : 1280) : activeQuality === 'high' ? 1024 : 768;
  keyLight.shadow.mapSize.width = initShadowRes;
  keyLight.shadow.mapSize.height = initShadowRes;
  keyLight.shadow.radius = 2.0;
  keyLight.shadow.camera.near = 5;
  keyLight.shadow.camera.far = 220;
  keyLight.shadow.camera.left = -64;
  keyLight.shadow.camera.right = 64;
  keyLight.shadow.camera.top = 64;
  keyLight.shadow.camera.bottom = -64;
  keyLight.shadow.bias = -0.0008;
  keyLight.shadow.normalBias = 0.04;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(
    ATMOSPHERES[targetAtmosphere].hemiSky,
    ATMOSPHERES[targetAtmosphere].hemiGround,
    ATMOSPHERES[targetAtmosphere].hemiIntensity
  );
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0x9bc4ff, 0.50);
  rimLight.position.set(-55, 45, 60);
  scene.add(rimLight);

  const syncKeyLightShadowBounds = () => {
    const baseSpan = Math.max(ARENA.HALF_W, ARENA.HALF_L);
    const shadowBound = isTouchDevice
      ? Math.min(48, Math.max(38, baseSpan))
      : Math.max(46, baseSpan + 4);
    keyLight.shadow.camera.left = -shadowBound;
    keyLight.shadow.camera.right = shadowBound;
    keyLight.shadow.camera.top = shadowBound;
    keyLight.shadow.camera.bottom = -shadowBound;
    keyLight.shadow.camera.far = Math.max(185, shadowBound * 3.0);
    keyLight.shadow.camera.updateProjectionMatrix();
  };
  syncKeyLightShadowBounds();

  let lastAppliedAniso = -1;
  let anisoBatchToken = 0;
  const applyTextureAnisotropy = (q: QualityPresetId, immediate = false) => {
    const targetAniso = Math.min(
      q === 'ultra'
        ? (isTouchDevice ? 8 : 16)
        : q === 'high' || q === 'medium'
          ? (isTouchDevice ? 4 : 6)
          : q === 'nokia'
            ? 1
            : 2,
      maxHwAnisotropy
    );
    if (targetAniso === lastAppliedAniso) return;
    lastAppliedAniso = targetAniso;
    const token = ++anisoBatchToken;

    const uniquePending: THREE.Texture[] = [];
    const seen = new Set<THREE.Texture>();
    const collectTex = (t: THREE.Texture | null | undefined) => {
      if (!t || seen.has(t)) return;
      seen.add(t);
      if (t.anisotropy !== targetAniso) {
        t.anisotropy = targetAniso;
        if (immediate) {
          t.needsUpdate = true;
        } else {
          uniquePending.push(t);
        }
      }
    };
    scene.traverse((obj) => {
      const matProp = (obj as THREE.Mesh).material;
      if (!matProp) return;
      const mats = Array.isArray(matProp) ? matProp : [matProp];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        collectTex(std.map);
        collectTex(std.normalMap);
        collectTex(std.roughnessMap);
        collectTex(std.bumpMap);
        collectTex(std.metalnessMap);
        collectTex(std.emissiveMap);
      }
    });

    if (!immediate && uniquePending.length > 0) {
      let cursor = 0;
      const flushChunk = () => {
        if (disposed || token !== anisoBatchToken) return;
        const end = Math.min(cursor + 4, uniquePending.length);
        for (; cursor < end; cursor++) {
          uniquePending[cursor].needsUpdate = true;
        }
        if (cursor < uniquePending.length) {
          requestAnimationFrame(flushChunk);
        }
      };
      requestAnimationFrame(flushChunk);
    }
  };

  const computeAdaptiveMaxDpr = (): number => {
    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const globalCap = Math.min(rawDpr, 1.5);
    if (isSoftwareGl) {
      return Math.min(globalCap, 0.85);
    }
    const w = container.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 960);
    const h = container.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 540);
    const effW = Math.max(w, h);
    const effH = Math.min(w, h);
    const nav = typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number })
      : undefined;
    const lowMem = typeof nav?.deviceMemory === 'number' && nav.deviceMemory <= 3;
    const lowCpu = typeof nav?.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4;
    if (isTouchDevice) {
      if (effW <= 740 || effH <= 380 || lowMem || lowCpu) {
        return Math.min(globalCap, 1.0);
      }
      return Math.min(globalCap, 1.25);
    }
    return globalCap;
  };

  const getTierBaseDpr = (q: QualityPresetId): number => {
    const adaptiveCap = computeAdaptiveMaxDpr();
    const cap =
      q === 'nokia'
        ? isTouchDevice
          ? 0.50
          : 0.68
        : q === 'low'
          ? isTouchDevice
            ? 0.72
            : 0.86
          : q === 'medium'
            ? isTouchDevice
              ? 1.04
              : 1.32
            : q === 'high'
              ? isTouchDevice
                ? 1.08
                : 1.35
              : isTouchDevice
                ? 1.25
                : 1.5;
    return Math.min(adaptiveCap, cap);
  };

  const computeTargetPixelRatio = (q: QualityPresetId) => {
    const baseDpr = getTierBaseDpr(q);
    const minDpr =
      q === 'nokia'
        ? 0.33
        : q === 'low'
          ? 0.52
          : q === 'medium'
            ? (isTouchDevice ? 0.74 : 0.80)
            : q === 'ultra'
              ? (isTouchDevice ? 0.85 : 1.00)
              : (isTouchDevice ? 0.80 : 0.85);
    return isSoftwareGl
      ? Math.min(baseDpr, q === 'nokia' ? 0.50 : 0.85)
      : Math.min(baseDpr, Math.max(Math.min(baseDpr, minDpr), baseDpr * dynDprFactor));
  };

  const syncDynamicPixelRatio = () => {
    const pixelRatio = computeTargetPixelRatio(activeQuality);
    if (Math.abs(renderer.getPixelRatio() - pixelRatio) > 0.035) {
      renderer.setPixelRatio(pixelRatio);
    }
  };

  const applyRendererQuality = (q: QualityPresetId) => {
    const isNokia = q === 'nokia';
    const isLowOrNokia = q === 'low' || isNokia;
    const disableShadows = isSoftwareGl || isLowOrNokia || (isTouchDevice && q === 'medium');
    const disableRim = isSoftwareGl || isLowOrNokia || (isTouchDevice && q === 'medium');

    renderer.toneMapping = isNokia ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;

    const pixelRatio = computeTargetPixelRatio(q);

    // Avoid micro-resizing the WebGL backbuffer (prevents black-frame flicker & FBO stalls)
    if (Math.abs(renderer.getPixelRatio() - pixelRatio) > 0.035) {
      renderer.setPixelRatio(pixelRatio);
    }
    const wantShadows = !disableShadows;
    if (renderer.shadowMap.enabled !== wantShadows) {
      renderer.shadowMap.enabled = wantShadows;
    }
    // Keep shadowMap.type consistent to avoid full-scene WebGL shader recompilation stalls when switching presets
    if (renderer.shadowMap.type !== THREE.PCFShadowMap) {
      renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    keyLight.castShadow = wantShadows;
    rimLight.visible = !disableRim;
    showroomDeckMesh.receiveShadow = wantShadows;
    if (disableShadows && keyLight.shadow.map) {
      keyLight.shadow.map.dispose();
      keyLight.shadow.map = null;
    }
    showroomDeckMat.metalness = isLowOrNokia ? 0.12 : 0.18;
    showroomDeckMat.envMapIntensity = isNokia ? 0 : q === 'low' ? 0.18 : 0.30;
    showroomDeckMat.color.setHex(0x1e293b);

    const targetShadowRes =
      q === 'ultra'
        ? isTouchDevice
          ? 896
          : 1280
        : q === 'high'
          ? isTouchDevice
            ? 768
            : 1024
          : 512;
    const shadowRes = Math.min(targetShadowRes, renderer.capabilities.maxTextureSize || 2048);
    if (!disableShadows && keyLight.shadow.mapSize.width !== shadowRes) {
      keyLight.shadow.mapSize.set(shadowRes, shadowRes);
      if (keyLight.shadow.map) {
        keyLight.shadow.map.dispose();
        keyLight.shadow.map = null;
      }
      keyLight.shadow.needsUpdate = true;
    }

    applyTextureAnisotropy(q, false);
  };
  applyRendererQuality(activeQuality);

  if (!isSoftwareGl && !isLowOrNokiaInit) {
    try {
      carSlots[0].group.visible = true;
      carSlots[0].fxGroup.visible = true;
      carSlots[0].setFxWarmup?.(true);
      // Pre-compile all 11 goal explosion ShaderMaterials & sub-groups at boot to eliminate first-goal freeze
      goalExplosion.warmup();
      renderer.compile(scene, camera);
    } catch {
      // Safe continue
    } finally {
      goalExplosion.stop();
      carSlots[0].setFxWarmup?.(false);
      syncInactiveSlotVisibility();
    }
  } else {
    syncInactiveSlotVisibility();
  }

  // Context Loss Listeners
  let isWebglContextLost = false;
  const handleContextLost = (e: Event) => {
    e.preventDefault();
    isWebglContextLost = true;
    cancelScheduledFrame();
    options?.onContextLostChange?.(true);
  };
  const handleContextRestored = () => {
    isWebglContextLost = false;
    lastAppliedAniso = -1;
    if (keyLight.shadow.map) {
      keyLight.shadow.map.dispose();
      keyLight.shadow.map = null;
    }
    keyLight.shadow.needsUpdate = true;
    envTex?.dispose();
    envTex = null;
    syncSceneEnvironment(activeQuality);
    applyRendererQuality(activeQuality);
    if (!isSoftwareGl && activeQuality !== 'low' && activeQuality !== 'nokia') {
      try {
        carSlots[0].group.visible = true;
        carSlots[0].fxGroup.visible = true;
        carSlots[0].setFxWarmup?.(true);
        goalExplosion.warmup();
        renderer.compile(scene, camera);
      } catch {
        // Safe continue
      } finally {
        goalExplosion.stop();
        carSlots[0].setFxWarmup?.(false);
        syncInactiveSlotVisibility();
      }
    }
    options?.onContextLostChange?.(false);
    syncLoopScheduling(true);
    if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
      renderStaticFrame(true);
    }
  };
  renderer.debug.checkShaderErrors = false;
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

  // Match & Scene State
  let paused = false;
  let activePreset: CameraPresetId = 'chase';
  let chaseUserInspecting = false;
  let inspectPointerDown = false;
  let inspectIdleTimer = 0;
  let camTransitionActive = false;
  const desiredCamPos = new THREE.Vector3().copy(camera.position);
  const desiredTarget = new THREE.Vector3().copy(controls.target);
  let userCrowdMood: CrowdMoodId = 'calm';
  let celebrationTimer = 0;
  let singularityPullTimer = 0;
  let singularityOutZ = 1;
  let kickoffTimer = menuIdle ? 0 : 1.65;

  const applyGoalOutwardBlast = (center: THREE.Vector3, outZ: number, forceMult = 1.0) => {
    const GOAL_EXPLOSION_RADIUS = 88.0;
    for (let i = 0; i < 8; i++) {
      if (!isSlotActive(i)) continue;
      carSlots[i].getPose(_demoOrigin, _aiFwd);
      const dxB = _demoOrigin.x - center.x;
      const dzB = _demoOrigin.z - center.z;
      const dist = Math.hypot(dxB, Math.max(0.25, _demoOrigin.y + 0.5 - center.y), dzB) || 0.01;
      const tFall = Math.max(0, 1 - dist / GOAL_EXPLOSION_RADIUS);
      const falloff = Math.pow(tFall, 1.2);

      let hx = dxB;
      let hz = dzB;
      const hLen = Math.hypot(hx, hz);
      if (hLen < 0.2) {
        hx = i % 2 === 0 ? -0.25 : 0.25;
        hz = outZ;
      } else {
        hx /= hLen;
        hz /= hLen;
      }

      const nearScoredGoal = dist < 26.0 || _demoOrigin.z * -outZ > ARENA.HALF_L - 22.0;
      if (nearScoredGoal) {
        hz = outZ * Math.max(0.62, Math.abs(hz)) + (hz * outZ > 0 ? hz * 0.25 : 0);
        const nLen = Math.hypot(hx, hz) || 1;
        hx /= nLen;
        hz /= nLen;
      }

      const hMag = (20.0 + 24.0 * falloff) * forceMult;
      const vMag = Math.max(5.5, 7.5 + 12.5 * falloff) * forceMult;
      carSlots[i].applyExplosionImpulse(hx * hMag, vMag, hz * hMag, Math.max(0.32, falloff) * forceMult);
    }
  };
  let goBannerTimer = 0;
  let lastKickoffStep: KickoffStep = null;

  const rebuildArenaLayout = (nextLayout: ArenaLayoutId) => {
    const normalized: ArenaLayoutId = ARENA_LAYOUTS.some((l) => l.id === nextLayout) ? nextLayout : 'classic';
    if (getActiveArenaLayout() === normalized) return;
    applyArenaLayout(normalized);
    syncCameraPresetsToArena();
    scene.remove(turfSystem.group, arenaSystem.group, crowdSystem.group, boostPadsSystem.group);
    turfSystem.dispose();
    arenaSystem.dispose();
    crowdSystem.dispose();
    boostPadsSystem.dispose();

    const curAniso = Math.min(
      activeQuality === 'ultra'
        ? (isTouchDevice ? 8 : 16)
        : activeQuality === 'high' || activeQuality === 'medium'
          ? (isTouchDevice ? 4 : 8)
          : activeQuality === 'nokia'
            ? 1
            : 2,
      maxHwAnisotropy
    );
    const skipExtProps =
      activeQuality === 'low' ||
      activeQuality === 'nokia' ||
      (isTouchDevice && activeQuality === 'medium');
    turfSystem = createTurfAndField(curAniso, activeQuality, isTouchDevice);
    arenaSystem = createArenaStructure(curAniso, loadingManager, skipExtProps, isTouchDevice);
    crowdSystem = createRealisticCrowd(
      arenaSystem.seatSlots,
      loadingManager,
      activeQuality === 'nokia'
    );
    boostPadsSystem = createBoostPadsSystem();

    turfSystem.setQuality(activeQuality);
    arenaSystem.setQuality(activeQuality);
    crowdSystem.setQuality(activeQuality);
    boostPadsSystem.setQuality(activeQuality);
    turfSystem.setTheme(activeArenaTheme);
    arenaSystem.setTheme(activeArenaTheme);
    scene.add(turfSystem.group, arenaSystem.group, crowdSystem.group, boostPadsSystem.group);
    syncKeyLightShadowBounds();
    arenaSystem.setJumbotronDrop(jumboDropCurrent);
    syncJumbotronScore();
  };

  let matchIntroActive = false;
  let matchIntroDur = 4.1;
  let jumboDropCurrent = 0;
  let jumboDropVel = 0;
  let matchEndedElapsed = 0;
  const _introCamPos = new THREE.Vector3();
  const _introTarget = new THREE.Vector3();
  const _endJumboCamPos = new THREE.Vector3();
  const _endJumboTarget = new THREE.Vector3();
  const _endPodiumCamPos = new THREE.Vector3();
  const _endPodiumTarget = new THREE.Vector3();

  let matchDurationSec = initCfg?.matchDurationSec ?? 180;
  let matchPhase: MatchPhase = 'playing';
  let timeRemainingSec = matchDurationSec;
  let overtimeElapsedSec = 0;
  let blueScore = 0;
  let orangeScore = 0;
  let zeroSecondActive = false;
  let overtimeBannerTimer = 0;
  let matchWinner: 'blue' | 'orange' | null = null;
  let lastTickBeepSec = -1;
  let lastEmittedKey = '';

  // Live Match Stats & Shot/Save Tracking
  let blueShots = 0;
  let orangeShots = 0;
  let blueSaves = 0;
  let orangeSaves = 0;
  let blueDemos = 0;
  let orangeDemos = 0;
  let bluePoints = 0;
  let orangePoints = 0;
  let eventBannerSeq = 1;

  interface SlotStatCounter {
    goals: number;
    assists: number;
    shots: number;
    saves: number;
    demos: number;
    points: number;
  }
  const makeEmptySlotStat = (): SlotStatCounter => ({
    goals: 0,
    assists: 0,
    shots: 0,
    saves: 0,
    demos: 0,
    points: 0,
  });
  const slotStats: SlotStatCounter[] = Array.from({ length: 8 }, makeEmptySlotStat);

  let lastTouchTeam: 'blue' | 'orange' | null = null;
  let lastTouchSlot: SlotIndex = 0;
  let lastTouchTime = -99;
  let prevTouchTeam: 'blue' | 'orange' | null = null;
  let prevTouchSlot: SlotIndex | null = null;
  let prevTouchTime = -99;
  let shotTargetTeam: 'blue' | 'orange' | null = null; // defending goal threatened
  let shotCooldown = 0;
  let saveCooldown = 0;

  const getSlotDisplayName = (idx: number): string => {
    if (lanRole !== null && lanSlots[idx]) {
      return lanSlots[idx].playerName || (idx < 4 ? 'أزرق' : 'برتقالي');
    }
    if (activeGameMode === 'freeplay') {
      return idx === 0 ? activePlayerName : '';
    }
    if (activeGameMode === '2p') {
      if (idx === 0) return 'اللاعب 1';
      if (idx < 4) return `حليف أزرق ${idx} (AI)`;
      if (idx === 4) return 'اللاعب 2';
      return `خصم ${idx - 3} (AI)`;
    }
    if (idx === 0) return activePlayerName;
    if (idx < 4) return `حليف أزرق ${idx} (AI)`;
    if (idx === 4) return 'الخصم (AI)';
    return `خصم ${idx - 3} (AI)`;
  };

  const getCarNameplateLabel = (idx: number): string => {
    if (lanRole !== null) {
      return lanSlots[idx]?.playerName || (idx < 4 ? 'أزرق' : 'برتقالي');
    }
    if (activeGameMode === 'freeplay') {
      return idx === 0 ? activePlayerName || 'أنت' : '';
    }
    if (activeGameMode === '2p') {
      if (idx === 0) return 'اللاعب 1';
      if (idx < 4) return `حليف أزرق ${idx}`;
      if (idx === 4) return 'اللاعب 2';
      return `خصم ${idx - 3}`;
    }
    if (idx === 0) return activePlayerName || 'أنت';
    if (idx < 4) return `حليف أزرق ${idx}`;
    if (idx === 4) return 'الخصم';
    return `خصم ${idx - 3}`;
  };

  const getLocalViewerSlot = (): number | null => {
    if (lanRole !== null) return lanMySlot;
    if (activeGameMode === '1p' || activeGameMode === 'freeplay') return 0;
    return null;
  };

  const refreshAllNameplates = (forReplay = replayActive) => {
    const localViewerSlot = getLocalViewerSlot();
    for (let i = 0; i < 8; i++) {
      const team: 'blue' | 'orange' = i < 4 ? 'blue' : 'orange';
      const baseLabel = getCarNameplateLabel(i);
      const spriteLabel =
        forReplay && localViewerSlot !== null && i === localViewerSlot
          ? 'أنت'
          : baseLabel;
      updateNameplateTexture(i, spriteLabel, team);
      carSlots[i].setDefaultPlateText(baseLabel || getSlotDisplayName(i));
    }
  };
  refreshAllNameplates(false);

  const buildPlayersStats = (): PlayerMatchStat[] => {
    const list: PlayerMatchStat[] = [];
    for (let i = 0; i < 8; i++) {
      if (!isSlotActive(i)) continue;
      const slotIdx = i as SlotIndex;
      const s = slotStats[i];
      const meta = lanRole !== null ? lanSlots[i] : undefined;
      const isBot =
        lanRole !== null
          ? meta
            ? meta.isBot
            : true
          : activeGameMode === 'freeplay'
            ? false
            : activeGameMode === '2p'
              ? i !== 0 && i !== 4
              : i !== 0;
      const isLocalHuman =
        (lanRole !== null && i === lanMySlot) ||
        (lanRole === null && (i === 0 || (activeGameMode === '2p' && i === 4)));
      const resolvedPing = isBot
        ? 0
        : isLocalHuman
          ? (lanClient?.getPingMs() ?? 0)
          : (lanClient?.getP2PPeerPing(meta?.playerId) ??
            (lanSlotPings[i] > 0 ? lanSlotPings[i] : Math.max(8, lanClient?.getPingMs() ?? 16)));
      list.push({
        slotIndex: slotIdx,
        name: getSlotDisplayName(i),
        team: i < 4 ? 'blue' : 'orange',
        isBot,
        goals: s.goals,
        assists: s.assists,
        shots: s.shots,
        saves: s.saves,
        demos: s.demos,
        points: s.points,
        pingMs: resolvedPing,
      });
    }
    return list;
  };

  const makeEmptyNetCar = () => ({
    x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, rw: 1,
    fx: 0, fy: 0, fz: 0, fw: 1, vx: 0, vy: 0, vz: 0,
    speed: 0, boost: 33, steer: 0, demo: false, respSec: 0,
    boosting: false, airborne: false, flipping: false,
  });

  const _netCarPool = Array.from({ length: 8 }, makeEmptyNetCar);
  const _netBallQuatPose = {
    x: 0, y: BALL_RADIUS, z: 0, vx: 0, vy: 0, vz: 0,
    qx: 0, qy: 0, qz: 0, qw: 1, lastTouchTeam: null as 'blue' | 'orange' | null,
  };

  const _netAcks = [0, 0, 0, 0, 0, 0, 0, 0];
  const _netSnap: NetStateSnapshot = {
    seq: 0,
    t: 0,
    acks: _netAcks,
    cars: _netCarPool.map((c) => c),
    ball: { x: 0, y: BALL_RADIUS, z: 0, vx: 0, vy: 0, vz: 0, qx: 0, qy: 0, qz: 0, qw: 1, visible: true, touch: null },
    match: {
      phase: 'playing', rem: 180, ot: 0, blue: 0, orange: 0, zero: false, otBanner: false,
      winner: null, kickoff: null, replay: false, replayTeam: null, replayScorerSlot: 0,
      replayExplosionSlot: 0, replayAssisterSlot: null, replayScorerName: '', replayAssisterName: '',
      replayExplosion: 'classic', replaySkyText: '', replayProg: 0,
      replayAngle: 'scorer', replaySlow: false, goalBanner: null, paused: false,
    },
    stats: {
      blueGoals: 0, orangeGoals: 0, blueShots: 0, orangeShots: 0,
      blueSaves: 0, orangeSaves: 0, blueDemos: 0, orangeDemos: 0,
      bluePoints: 0, orangePoints: 0, mvp: 'blue', players: [],
    },
    pads: [],
  };

  const _netGuestPayload: NetGuestInput = {
    throttle: 0,
    steer: 0,
    dodgePitch: undefined,
    jumpHeld: false,
    jumpSeq: 0,
    boost: false,
    drift: false,
    rollLeft: false,
    rollRight: false,
    seq: 0,
  };

  const emitStats = () => {
    const mvp: 'blue' | 'orange' =
      bluePoints > orangePoints
        ? 'blue'
        : orangePoints > bluePoints
          ? 'orange'
          : blueScore >= orangeScore
            ? 'blue'
            : 'orange';
    options?.onStatsUpdate?.({
      blueGoals: blueScore,
      orangeGoals: orangeScore,
      blueShots,
      orangeShots,
      blueSaves,
      orangeSaves,
      blueDemos,
      orangeDemos,
      bluePoints,
      orangePoints,
      mvp,
      players: lanRole === 'guest' ? lanRemotePlayers ?? buildPlayersStats() : buildPlayersStats(),
    });
  };
  emitStats();

  const fireMatchEvent = (
    team: 'blue' | 'orange',
    kind: 'shot' | 'save' | 'demo',
    label: string,
    playerName?: string,
    isEpicSave?: boolean
  ) => {
    options?.onMatchEvent?.({
      id: eventBannerSeq++,
      team,
      kind,
      label,
      playerName,
      isEpicSave,
    });
    if (lanRole === 'host') {
      lanClient?.sendMatchEvent({
        kind: 'event',
        eventKind: kind,
        playerName,
        isEpicSave,
        team,
        label,
      });
    }
  };

  const formatJumboClock = (sec: number): string => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const syncJumbotronScore = () => {
    let clockText: string;
    let statusText: string;
    if (activeGameMode === 'freeplay') {
      clockText = 'FREE';
      statusText = 'FREEPLAY';
    } else if (matchPhase === 'ended') {
      clockText = 'FINAL';
      statusText =
        matchWinner === 'blue'
          ? 'BLUE WINS!'
          : matchWinner === 'orange'
            ? 'ORANGE WINS!'
            : 'FULL TIME';
    } else if (matchPhase === 'overtime') {
      clockText = `+${formatJumboClock(overtimeElapsedSec)}`;
      statusText = 'OVERTIME';
    } else {
      clockText = formatJumboClock(Math.ceil(Math.max(0, timeRemainingSec - 1e-5)));
      statusText =
        matchIntroActive && kickoffTimer > 0
          ? 'KICKOFF'
          : zeroSecondActive
            ? '0:00 PLAY'
            : 'LIVE MATCH';
    }
    arenaSystem.updateJumbotronScore(
      blueScore,
      orangeScore,
      clockText,
      statusText,
      matchPhase === 'ended' ? matchWinner : null
    );
  };

  const updateJumbotronRig = (dt: number) => {
    let targetDrop = 0;
    if (!menuIdle && !splashShowcase) {
      if (matchPhase === 'ended') {
        targetDrop = 1;
      } else if (matchIntroActive && kickoffTimer > 0) {
        const p = THREE.MathUtils.clamp(1 - kickoffTimer / matchIntroDur, 0, 1);
        if (p < 0.46) {
          targetDrop = 1;
        } else if (p < 0.90) {
          targetDrop = 1 - THREE.MathUtils.smoothstep((p - 0.46) / 0.44, 0, 1);
        } else {
          targetDrop = 0;
        }
      }
    }

    // Second-order spring-damper suspension: authentic hydraulic descent with subtle cable settle cushion,
    // crisp retraction back into ceiling dock before kickoff GO!
    const isDescending = targetDrop > jumboDropCurrent;
    const stiffness = isDescending ? 30.0 : 36.0;
    const damping = isDescending ? 8.2 : 11.4;
    const stepDt = Math.min(dt, 0.05);
    const accel = (targetDrop - jumboDropCurrent) * stiffness - jumboDropVel * damping;
    jumboDropVel += accel * stepDt;
    jumboDropCurrent += jumboDropVel * stepDt;

    if (
      targetDrop === 0 &&
      Math.abs(jumboDropCurrent) < 0.002 &&
      Math.abs(jumboDropVel) < 0.01
    ) {
      jumboDropCurrent = 0;
      jumboDropVel = 0;
    }

    arenaSystem.setJumbotronDrop(
      jumboDropCurrent,
      jumboDropVel,
      matchPhase === 'ended' ? matchWinner : null
    );
  };

  const updateMatchEndDirector = (dt: number, winner: 'blue' | 'orange') => {
    matchEndedElapsed += dt;
    // Stage 1 (0..3.6s): Jumbotron drops down from ceiling with strobes & hero camera sweep showing final score
    // Stage 2 (3.6..5.1s): Smooth broadcast crane swoop from lowered Jumbotron to Winner's Circle Podium
    // Stage 3 (5.1s+): Extended Winner's Circle celebration with car tricks, boost flames, fireworks & MVP crown
    const STAGE1_JUMBO_SEC = 3.6;
    const STAGE2_SWOOP_SEC = 5.1;
    const inSwoopOrPodium = matchEndedElapsed >= STAGE1_JUMBO_SEC;

    if (matchEndedElapsed >= STAGE2_SWOOP_SEC) {
      updateWinnerPodium(dt, winner, true);
      return;
    }

    updateWinnerPodium(dt, winner, false);

    const jumboY = arenaSystem.getJumbotronY();
    const camSweepX = THREE.MathUtils.clamp(5.2, 2.5, ARENA.HALF_W - 4.0);
    const sweepZStart = Math.min(20.5, ARENA.HALF_L - 3.2);
    const sweepZEnd = Math.min(16.2, ARENA.HALF_L - 3.8);
    const jumboCamY = THREE.MathUtils.clamp(jumboY - 0.65, 4.2, ARENA.CEILING_H - 1.4);

    if (!inSwoopOrPodium) {
      const t1 = THREE.MathUtils.smoothstep(matchEndedElapsed / STAGE1_JUMBO_SEC, 0, 1);
      const wantX = THREE.MathUtils.lerp(-camSweepX, camSweepX * 0.65, t1);
      const wantY = THREE.MathUtils.lerp(jumboCamY + 1.5, jumboCamY - 0.2, t1);
      const wantZ = THREE.MathUtils.lerp(sweepZStart, sweepZEnd, Math.sin(t1 * Math.PI * 0.5));
      _endJumboCamPos.set(wantX, Math.min(wantY, ARENA.CEILING_H - 1.2), wantZ);
      _endJumboTarget.set(0, jumboY, 0);

      // Smoothly transition from final play camera into the Jumbotron showcase arc during the first 0.55s
      const blendIn = matchEndedElapsed < 0.55 ? 6.8 : 14.0;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _endJumboCamPos.x, blendIn, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _endJumboCamPos.y, blendIn, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _endJumboCamPos.z, blendIn, dt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, _endJumboTarget.x, blendIn, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, _endJumboTarget.y, blendIn, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, _endJumboTarget.z, blendIn, dt);

      const wantFov1 = THREE.MathUtils.lerp(BASE_FOV - 5, BASE_FOV - 8, t1);
      if (Math.abs(camera.fov - wantFov1) > 0.04) {
        camera.fov = THREE.MathUtils.damp(camera.fov, wantFov1, 5.5, dt);
        camera.updateProjectionMatrix();
      }
      camera.up.set(0, 1, 0);
      camera.lookAt(controls.target);
      return;
    }

    // Stage 2: Smooth broadcast crane swoop down from ceiling Jumbotron to Winner's Circle Podium
    const t2 = THREE.MathUtils.smoothstep(
      (matchEndedElapsed - STAGE1_JUMBO_SEC) / (STAGE2_SWOOP_SEC - STAGE1_JUMBO_SEC),
      0,
      1
    );
    _endJumboCamPos.set(camSweepX * 0.65, Math.min(jumboCamY - 0.2, ARENA.CEILING_H - 1.2), sweepZEnd);
    _endJumboTarget.set(0, jumboY, 0);

    const count = podiumEntries.length;
    const baseDist = count <= 1 ? 8.2 : count === 2 ? 9.6 : count === 3 ? 11.2 : 13.0;
    const swayX = Math.sin(podiumElapsed * 0.34) * (count <= 2 ? 1.55 : 2.15);
    const camY = 1.52 + Math.sin(podiumElapsed * 0.48) * 0.14;
    _endPodiumCamPos.set(swayX, camY, baseDist);
    _endPodiumTarget.set(0, 1.65, -0.35);

    camera.position.lerpVectors(_endJumboCamPos, _endPodiumCamPos, t2);
    controls.target.lerpVectors(_endJumboTarget, _endPodiumTarget, t2);
    const wantFov2 = THREE.MathUtils.lerp(BASE_FOV - 8, BASE_FOV - 5, t2);
    if (Math.abs(camera.fov - wantFov2) > 0.04) {
      camera.fov = wantFov2;
      camera.updateProjectionMatrix();
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(controls.target);
  };

  const emitMatchState = (force = false) => {
    const dispRem = Math.ceil(Math.max(0, timeRemainingSec - 1e-5));
    const dispOt = Math.floor(overtimeElapsedSec);
    const otBanner = overtimeBannerTimer > 0;
    const isLan = lanRole !== null;
    const lanHasRemotePlayers = hasActiveRemoteHumans();
    const resolvedHostPaused =
      lanRole === 'host' ? paused : lanRole === 'guest' ? lanHostPaused : paused;
    const key = `${matchPhase}|${dispRem}|${dispOt}|${blueScore}|${orangeScore}|${zeroSecondActive}|${otBanner}|${matchWinner}|${paused}|${resolvedHostPaused}|${activeGameMode}|${activeDifficulty}|${isLan}|${lanRole}|${lanHasRemotePlayers}`;
    if (!force && key === lastEmittedKey) return;
    lastEmittedKey = key;
    syncJumbotronScore();
    options?.onMatchStateUpdate?.({
      phase: matchPhase,
      timeRemainingSec,
      overtimeElapsedSec,
      durationSec: matchDurationSec,
      blueScore,
      orangeScore,
      zeroSecondActive,
      overtimeBanner: otBanner,
      winner: matchWinner,
      paused,
      gameMode: activeGameMode,
      difficulty: activeDifficulty,
      isLanMatch: isLan,
      lanRole,
      lanHasRemotePlayers,
      hostPaused: resolvedHostPaused,
    });
  };
  emitMatchState(true);

  const emitKickoffStep = (step: KickoffStep) => {
    if (step !== lastKickoffStep) {
      lastKickoffStep = step;
      if (step !== null) {
        crowdSystem.triggerCountdownPulse(step);
      }
      options?.onKickoffTick?.(step);
    }
  };
  if (menuIdle) {
    emitKickoffStep(null);
  } else {
    emitKickoffStep(3);
  }

  let kickoffFormationIdx = 0;
  const scaleKickoffCoord = (x: number, z: number): [number, number] => {
    const sx = ARENA.HALF_W / 40.96;
    const sz = ARENA.HALF_L / 51.2;
    const cx = THREE.MathUtils.clamp(x * sx, -(ARENA.HALF_W - 6.0), ARENA.HALF_W - 6.0);
    const cz = THREE.MathUtils.clamp(z * sz, -(ARENA.HALF_L - 4.5), ARENA.HALF_L - 4.5);
    return [cx, cz];
  };
  const applyKickoffFormation = (advance: boolean) => {
    if (activeMatchSize === '4v4') {
      kickoffFormationIdx = advance
        ? (kickoffFormationIdx + 1) % KICKOFF_FORMATIONS_4V4.length
        : 0;
      const f4 = KICKOFF_FORMATIONS_4V4[kickoffFormationIdx];
      for (let i = 0; i < 8; i++) {
        const [sx, sz] = scaleKickoffCoord(f4[i][0], f4[i][1]);
        carSlots[i].setSpawnPose(sx, 0, sz, -sx, 0, -sz);
      }
    } else if (activeMatchSize === '3v3') {
      kickoffFormationIdx = advance
        ? (kickoffFormationIdx + 1) % KICKOFF_FORMATIONS_3V3.length
        : 0;
      const f3 = KICKOFF_FORMATIONS_3V3[kickoffFormationIdx];
      const map3: readonly [number, number, number, number, number, number] = [0, 1, 2, 4, 5, 6];
      for (let k = 0; k < 6; k++) {
        const [sx, sz] = scaleKickoffCoord(f3[k][0], f3[k][1]);
        carSlots[map3[k]].setSpawnPose(sx, 0, sz, -sx, 0, -sz);
      }
      carSlots[3].setSpawnPose(-8, 0, -44, 8, 0, 44);
      carSlots[7].setSpawnPose(8, 0, 44, -8, 0, -44);
    } else if (activeMatchSize === '2v2') {
      kickoffFormationIdx = advance
        ? (kickoffFormationIdx + 1) % KICKOFF_FORMATIONS_2V2.length
        : 0;
      const f2 = KICKOFF_FORMATIONS_2V2[kickoffFormationIdx];
      const map2: readonly [number, number, number, number] = [0, 1, 4, 5];
      for (let k = 0; k < 4; k++) {
        const [sx, sz] = scaleKickoffCoord(f2[k][0], f2[k][1]);
        carSlots[map2[k]].setSpawnPose(sx, 0, sz, -sx, 0, -sz);
      }
      carSlots[2].setSpawnPose(-10, 0, -42, 10, 0, 42);
      carSlots[3].setSpawnPose(10, 0, -42, -10, 0, 42);
      carSlots[6].setSpawnPose(10, 0, 42, -10, 0, -42);
      carSlots[7].setSpawnPose(-10, 0, 42, 10, 0, -42);
    } else {
      kickoffFormationIdx = advance
        ? (kickoffFormationIdx + 1) % KICKOFF_FORMATIONS.length
        : 0;
      const f = KICKOFF_FORMATIONS[kickoffFormationIdx];
      const [bx0, bz0] = scaleKickoffCoord(f.blue[0], f.blue[1]);
      const [ox0, oz0] = scaleKickoffCoord(f.orange[0], f.orange[1]);
      carSlots[0].setSpawnPose(bx0, 0, bz0, -bx0, 0, -bz0);
      carSlots[4].setSpawnPose(ox0, 0, oz0, -ox0, 0, -oz0);
      for (let b = 1; b < 4; b++) {
        carSlots[b].setSpawnPose((b - 2) * 8, 0, -44, 0, 0, 1);
      }
      for (let o = 5; o < 8; o++) {
        carSlots[o].setSpawnPose((o - 6) * 8, 0, 44, 0, 0, -1);
      }
    }
  };

  let lobbyMembers: LobbyMemberInfo[] = [];
  const SHOWROOM_FRIEND_SLOTS: readonly number[] = [4, 1, 5, 2, 6, 3, 7];
  const _lobbyProjVec = new THREE.Vector3();
  let lastLobbyOverlayKey = '';
  let lastLobbyOverlayCamHash = '';
  let lastMenuBgUpdateAt = -1;

  const getShowroomSpots = (totalVisualSpots: number): ReadonlyArray<readonly [number, number, number, number]> => {
    if (totalVisualSpots <= 2) {
      return [
        [-1.78, 0.24, 0.34, 0.94],
        [1.50, -0.12, -0.36, 0.933],
      ];
    }
    if (totalVisualSpots <= 4) {
      return [
        [-1.25, 0.65, 0.20, 0.98],
        [1.25, 0.65, -0.20, 0.98],
        [-3.40, -0.95, 0.36, 0.93],
        [3.40, -0.95, -0.36, 0.93],
      ];
    }
    return [
      [-1.30, 0.95, 0.16, 0.987],
      [1.30, 0.95, -0.16, 0.987],
      [-3.65, 0.38, 0.32, 0.947],
      [3.65, 0.38, -0.32, 0.947],
      [-2.35, -1.75, 0.22, 0.975],
      [2.35, -1.75, -0.22, 0.975],
      [-4.65, -2.05, 0.38, 0.925],
      [4.65, -2.05, -0.38, 0.925],
    ];
  };

  const projectWorldToPct = (wx: number, wy: number, wz: number) => {
    _lobbyProjVec.set(wx, wy, wz).project(camera);
    const visible = _lobbyProjVec.z > -1 && _lobbyProjVec.z < 1;
    const xPct = Math.round(THREE.MathUtils.clamp((_lobbyProjVec.x * 0.5 + 0.5) * 100, 6, 94) * 2) / 2;
    const yPct = Math.round(THREE.MathUtils.clamp((-_lobbyProjVec.y * 0.5 + 0.5) * 100, 12, 86) * 2) / 2;
    return { xPct, yPct, visible };
  };

  const emitLobbyOverlayPositions = (force = false) => {
    if (!options?.onLobbyOverlayUpdate || !menuIdle || splashShowcase) return;
    const cw = container.clientWidth || 0;
    const ch = container.clientHeight || 0;
    const camHash = `${Math.round(camera.position.x * 100)}_${Math.round(camera.position.y * 100)}_${Math.round(camera.position.z * 100)}|${Math.round(controls.target.x * 100)}_${Math.round(controls.target.y * 100)}_${Math.round(controls.target.z * 100)}|${cw}x${ch}|${lobbyMembers.map((m) => m.id).join(',')}`;
    if (!force && camHash === lastLobbyOverlayCamHash) return;
    lastLobbyOverlayCamHash = camHash;
    camera.updateMatrixWorld();
    const activeMembers = lobbyMembers.slice(0, 7);
    const hasInviteSpot = activeMembers.length < 7;
    const totalSpots = Math.min(8, 1 + activeMembers.length + (hasInviteSpot ? 1 : 0));
    const spots = getShowroomSpots(totalSpots);

    const selfSpot = spots[0];
    const selfPos = projectWorldToPct(selfSpot[0], 1.50, selfSpot[1]);

    const memberScreenPositions: LobbyOverlayMemberPos[] = [];
    for (let mIdx = 0; mIdx < activeMembers.length; mIdx++) {
      const m = activeMembers[mIdx];
      if (!m || m.id === 'self') continue;
      const spot = spots[mIdx + 1] ?? spots[spots.length - 1];
      const pos2d = projectWorldToPct(spot[0], 1.50, spot[1]);
      memberScreenPositions.push({
        id: m.id,
        name: m.name,
        role: m.role,
        xPct: pos2d.xPct,
        yPct: pos2d.yPct,
        visible: pos2d.visible,
      });
    }

    const inviteSpot = hasInviteSpot ? spots[1 + activeMembers.length] : spots[spots.length - 1];
    const invitePos = hasInviteSpot
      ? projectWorldToPct(inviteSpot[0], 1.38, inviteSpot[1])
      : { xPct: 50, yPct: 50, visible: false };
    const partnerPos =
      activeMembers.length > 0 && memberScreenPositions[0]
        ? {
            xPct: memberScreenPositions[0].xPct,
            yPct: memberScreenPositions[0].yPct,
            visible: memberScreenPositions[0].visible,
          }
        : invitePos;

    let key = `${selfPos.xPct},${selfPos.yPct},${selfPos.visible ? 1 : 0}|${invitePos.xPct},${invitePos.yPct},${invitePos.visible ? 1 : 0}`;
    for (let k = 0; k < memberScreenPositions.length; k++) {
      const mp = memberScreenPositions[k];
      key += `|${mp.id}:${mp.xPct},${mp.yPct},${mp.visible ? 1 : 0}`;
    }
    if (key === lastLobbyOverlayKey) return;
    lastLobbyOverlayKey = key;
    options.onLobbyOverlayUpdate({
      selfScreenPos: selfPos,
      partnerScreenPos: partnerPos,
      memberScreenPositions,
      inviteSpotScreenPos: invitePos,
    });
  };

  const resetMenuCamera = () => {
    camTransitionActive = false;
    menuInteracting = false;
    chaseUserInspecting = false;
    inspectPointerDown = false;
    goalFovPunch = 0;
    controls.autoRotate = false;
    camera.up.set(0, 1, 0);
    if (Math.abs(camera.fov - BASE_FOV) > 0.01) {
      camera.fov = BASE_FOV;
      camera.updateProjectionMatrix();
    }
    const carCount = splashShowcase ? 1 : 1 + Math.min(7, lobbyMembers.length);
    if (carCount <= 2) {
      camera.position.set(0.48, 1.88, 6.85);
      controls.target.set(0.32, 0.70, 0);
    } else if (carCount <= 4) {
      camera.position.set(0, 2.28, 8.2);
      controls.target.set(0, 0.65, -0.15);
    } else if (carCount <= 6) {
      camera.position.set(0, 2.75, 9.7);
      controls.target.set(0, 0.72, -0.35);
    } else {
      camera.position.set(0, 3.18, 11.25);
      controls.target.set(0, 0.78, -0.45);
    }
    syncOrbitControlsState();
    camera.lookAt(controls.target);
    controls.update();
  };

  const placeMenuShowroomPose = () => {
    showroomStageGroup.visible = true;
    boostPadsSystem.group.visible = false;
    ballSystem.setVisible(false);
    const activeMembers = splashShowcase ? [] : lobbyMembers.slice(0, 7);
    const hasInviteSpot = !splashShowcase && activeMembers.length < 7;
    const totalVisualSpots = splashShowcase
      ? 1
      : Math.min(8, 1 + activeMembers.length + (hasInviteSpot ? 1 : 0));
    const spots = getShowroomSpots(totalVisualSpots);
    const deckScale =
      totalVisualSpots <= 2 ? 1.0 : totalVisualSpots <= 4 ? 1.24 : 1.56;
    showroomDeckMesh.scale.set(deckScale, 1, deckScale);
    showroomTrimMesh.scale.set(deckScale, 1, deckScale);

    showroomInnerRingMesh.visible = !splashShowcase;
    showroomInnerRingMesh.position.set(spots[0][0], 0.038, spots[0][1]);
    showroomPartnerRingMesh.visible = hasInviteSpot || (!splashShowcase && activeMembers.length > 0);
    const partnerRingSpot = hasInviteSpot
      ? spots[1 + activeMembers.length]
      : spots[1] ?? spots[0];
    showroomPartnerRingMesh.position.set(partnerRingSpot[0], 0.038, partnerRingSpot[1]);
    showroomPartnerRingMat.color.setHex(hasInviteSpot ? 0xfbbf24 : 0x34d399);

    const useMenuLod = activeMembers.length >= 2;
    const usedSlots = new Set<number>([0]);

    const p1Snap = { ...localP1Custom };
    slotCustomizations[0] = p1Snap;
    carSlots[0].setIsBotSlot(false);
    carSlots[0].setTeamColorOverride(false);
    carSlots[0].setCrowdLod(false);
    carSlots[0].setCustomization(p1Snap);
    carSlots[0].setDefaultPlateText(p1Snap.plateText || activePlayerName || 'أنت');
    if (splashShowcase) {
      carSlots[0].setSpawnPose(0, 0.03, 0, -0.46, 0, 0.89);
    } else {
      carSlots[0].setSpawnPose(spots[0][0], 0.03, spots[0][1], spots[0][2], 0, spots[0][3]);
    }
    carSlots[0].reset();
    carSlots[0].group.visible = true;
    carSlots[0].fxGroup.visible = false;
    void carSlots[0].waitForModel(p1Snap.model).then(() => {
      if (!disposed && menuIdle) {
        carSlots[0].setCustomization(localP1Custom);
        if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
          renderStaticFrame(false);
        }
      }
    });

    for (let mIdx = 0; mIdx < activeMembers.length; mIdx++) {
      const m = activeMembers[mIdx];
      const slotIdx = SHOWROOM_FRIEND_SLOTS[mIdx];
      const spot = spots[mIdx + 1] ?? spots[spots.length - 1];
      usedSlots.add(slotIdx);
      const memberCustom = { ...m.custom };
      slotCustomizations[slotIdx] = memberCustom;
      carSlots[slotIdx].setIsBotSlot(false);
      carSlots[slotIdx].setTeamColorOverride(false);
      carSlots[slotIdx].setCrowdLod(useMenuLod);
      carSlots[slotIdx].setCustomization(memberCustom);
      carSlots[slotIdx].setDefaultPlateText(memberCustom.plateText || m.name);
      carSlots[slotIdx].setSpawnPose(spot[0], 0.03, spot[1], spot[2], 0, spot[3]);
      carSlots[slotIdx].reset();
      carSlots[slotIdx].group.visible = true;
      carSlots[slotIdx].fxGroup.visible = false;
      void carSlots[slotIdx].waitForModel(memberCustom.model).then(() => {
        if (!disposed && menuIdle && lobbyMembers[mIdx]?.id === m.id) {
          carSlots[slotIdx].setCustomization(m.custom);
          if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
            renderStaticFrame(false);
          }
        }
      });
    }

    for (let i = 1; i < 8; i++) {
      if (!usedSlots.has(i)) {
        carSlots[i].setCrowdLod(false);
        carSlots[i].group.visible = false;
        carSlots[i].fxGroup.visible = false;
      }
    }

    if (!splashShowcase) {
      resetMenuCamera();
      emitLobbyOverlayPositions(true);
    }
  };
  if (menuIdle) {
    placeMenuShowroomPose();
  }

  const resetAllCarsAndBrains = () => {
    for (let i = 0; i < 8; i++) {
      carSlots[i].reset();
      aiBrains[i].reset();
    }
    syncInactiveSlotVisibility();
  };

  const getLocalControlledSlot = (): number | null => {
    if (lanRole !== null) return lanMySlot;
    return 0;
  };

  const resetCamRig = (rig: ChaseCamRigState, car: StadiumCar) => {
    car.getPose(_carPos, _carFwd);
    rig.anchor.copy(_carPos);
    rig.prevCarPos.copy(_carPos);
    rig.dirXZ.set(_carFwd.x, 0, _carFwd.z);
    if (rig.dirXZ.lengthSq() < 0.001) rig.dirXZ.set(0, 0, 1);
    else rig.dirXZ.normalize();
    rig.lastBallDirXZ.copy(rig.dirXZ);
    rig.pitch = 0;
    rig.prevSpeedPull = 0;
    rig.initialized = false;
  };

  const startKickoff = (withCountdown: boolean, isMatchIntro = false) => {
    const primaryIdx = getLocalControlledSlot() ?? 0;
    resetCamRig(camRigP1, carSlots[primaryIdx]);
    resetCamRig(camRigP2, carSlots[4]);
    chaseUserInspecting = false;
    shotTargetTeam = null;
    lastTouchTeam = null;
    lastTouchTime = -99;
    prevTouchTeam = null;
    prevTouchSlot = null;
    prevTouchTime = -99;
    ballSystem.setTouchTeam(null);
    if (withCountdown && isMatchIntro) {
      matchIntroActive = true;
      matchIntroDur = 4.1;
      kickoffTimer = matchIntroDur;
      goBannerTimer = 0;
      jumboDropCurrent = 0;
      jumboDropVel = 0;
      arenaSystem.setJumbotronDrop(0, 0, null);
      emitKickoffStep(null);
      syncJumbotronScore();
    } else if (withCountdown) {
      matchIntroActive = false;
      kickoffTimer = 1.65;
      goBannerTimer = 0;
      emitKickoffStep(3);
    } else {
      matchIntroActive = false;
      kickoffTimer = 0;
      goBannerTimer = 0;
      if (Math.abs(camera.fov - BASE_FOV) > 0.05) {
        camera.fov = BASE_FOV;
        camera.updateProjectionMatrix();
      }
      emitKickoffStep(null);
    }
  };

  const endMatch = (winner: 'blue' | 'orange') => {
    matchPhase = 'ended';
    matchWinner = winner;
    matchEndedElapsed = 0;
    zeroSecondActive = false;
    overtimeBannerTimer = 0;
    crowdSystem.setMood('hype');
    crowdSystem.triggerWave();
    for (const c of carSlots) c.clearInputs();
    activePreset = 'chase';
    controls.enabled = false;
    chaseUserInspecting = false;
    activateWinnerPodium(winner);
    options?.onMatchEnd?.(winner);
    emitStats();
    emitMatchState(true);
  };

  const enterOvertime = () => {
    options?.onSceneTransition?.('kickoff');
    matchPhase = 'overtime';
    overtimeElapsedSec = 0;
    zeroSecondActive = false;
    overtimeBannerTimer = 2.6;
    applyKickoffFormation(true);
    resetAllCarsAndBrains();
    ballSystem.reset();
    boostPadsSystem.reset();
    replayRecorder.clear();
    ballSystem.setVisible(true);
    crowdSystem.setMood('hype');
    startKickoff(true);
    emitMatchState(true);
  };

  // Goal Instant Replay State (7-second capture + 1.5s post-goal celebration + decisive-shot slow-mo)
  let replayActive = false;
  const replayCarDemoState: boolean[] = new Array<boolean>(8).fill(false);
  let replayScoringTeam: 'blue' | 'orange' | null = null;
  let replayScorerSlot: SlotIndex = 0;
  let replayExplosionSlot: SlotIndex = 0;
  let replayAssisterSlot: SlotIndex | null = null;
  let replayScorerName = '';
  let replayAssisterName = '';
  let replayDuration = 0;
  let replayGoalMomentSec = 0;
  let exactGoalSimClock = 0;
  let replayDecisiveShotSec = -1;
  let replayTime = 0;
  let postGoalRecordTimer = 0;
  let replayEndGoalBurstFired = false;
  let lastReplayAngle: ReplayAngleId = 'scorer';
  let lastReplayEmitClock = -1;
  let replayWallClockSec = 0;
  let lastEmittedReplayKey = '';
  let replayJustStartedCameraCut = false;
  let replayCamSide: 1 | -1 = 1;
  let replayCelebrationDur = 2.55;
  let replayEntryProgress = 0;

  const getReplayExplosionTailSec = (style: GoalExplosionId): number => {
    if (style === 'sky_squadron') return 5.25;
    if (
      style === 'singularity' ||
      style === 'dragon_nova' ||
      style === 'phoenix_nova' ||
      style === 'galaxy_vortex'
    ) {
      return 4.25;
    }
    if (style === 'golden_wave') return 3.9;
    return 3.85;
  };

  let replayLastDirX = 0;
  let replayLastDirZ = 1;
  const _replayFocusPos = new THREE.Vector3();
  let replayFocusInit = false;

  // Smooth 0..1 bell strictly centered on the decisive scoring touch (Rocket League VAR slow-mo punch!)
  const getReplayTouchSlowMoWeight = (tSec: number): number => {
    if (replayGoalMomentSec <= 0) return 0;
    const touchSec =
      replayDecisiveShotSec > 0.12 && replayDecisiveShotSec < replayGoalMomentSec - 0.05
        ? replayDecisiveShotSec
        : Math.max(0.25, replayGoalMomentSec - 0.45);
    const start = touchSec - 0.24;
    const end = Math.min(replayGoalMomentSec - 0.02, touchSec + 0.36);
    if (end <= start || tSec < start || tSec > end) return 0;
    if (tSec <= touchSec) {
      return THREE.MathUtils.smoothstep((tSec - start) / Math.max(0.05, touchSec - start), 0, 1);
    }
    return THREE.MathUtils.smoothstep((end - tSec) / Math.max(0.05, end - touchSec), 0, 1);
  };

  const isReplaySlowMoAt = (tSec: number, effectiveEndSec: number): boolean => {
    if (effectiveEndSec <= 0 || replayGoalMomentSec <= 0) return false;
    return getReplayTouchSlowMoWeight(tSec) > 0.08;
  };

  const updateCinematicReplayCamera = (
    dt: number,
    angle: ReplayAngleId,
    overallProg: number,
    sx: number,
    sy: number,
    sz: number,
    sqx: number,
    sqy: number,
    sqz: number,
    sqw: number,
    bx: number,
    by: number,
    bz: number,
    bvx: number,
    bvy: number,
    bvz: number,
    snapCut: boolean
  ) => {
    const goalZ = replayScoringTeam === 'blue' ? ARENA.HALF_L : -ARENA.HALF_L;
    const inward = replayScoringTeam === 'blue' ? -1 : 1; // from goal line toward midfield
    const activeExpStyle = getSlotExplosion(replayExplosionSlot);
    const isSkyNameExp = activeExpStyle === 'sky_squadron';
    let desiredFov = BASE_FOV;

    const safeSx = Number.isFinite(sx) ? sx : 0;
    const safeSy = Number.isFinite(sy) ? sy : 0.6;
    const safeSz = Number.isFinite(sz) ? sz : 0;
    const safeBx = Number.isFinite(bx) ? bx : 0;
    const safeBy = Number.isFinite(by) ? by : 1.0;
    const safeBz = Number.isFinite(bz) ? bz : goalZ * 0.5;
    const safeBvx = Number.isFinite(bvx) ? bvx : 0;
    const safeBvy = Number.isFinite(bvy) ? bvy : 0;
    const safeBvz = Number.isFinite(bvz) ? bvz : -inward;

    // Suppress unused quaternion warning cleanly if fallback needed
    void sqx;
    void sqy;
    void sqz;
    void sqw;

    if (angle === 'scorer') {
      // Authentic Rocket League Goal Replay: smooth Ball-Cam directly behind the scorer's car!
      // Follows (scorer -> ball) sightline so flips, aerials & spins NEVER whip or disorient the camera.
      const toBallX = safeBx - safeSx;
      const toBallZ = safeBz - safeSz;
      const horizDist = Math.hypot(toBallX, toBallZ);

      let dirX = replayLastDirX;
      let dirZ = replayLastDirZ;
      if (horizDist > 0.75) {
        dirX = toBallX / horizDist;
        dirZ = toBallZ / horizDist;
      } else {
        const bSpeedXZ = Math.hypot(safeBvx, safeBvz);
        if (bSpeedXZ > 0.6) {
          dirX = safeBvx / bSpeedXZ;
          dirZ = safeBvz / bSpeedXZ;
        } else {
          dirX = 0;
          dirZ = -inward;
        }
      }

      if (snapCut) {
        replayLastDirX = dirX;
        replayLastDirZ = dirZ;
      } else {
        const dirBlend = 1 - Math.exp(-8.5 * Math.max(dt, 0.001));
        replayLastDirX = THREE.MathUtils.lerp(replayLastDirX, dirX, dirBlend);
        replayLastDirZ = THREE.MathUtils.lerp(replayLastDirZ, dirZ, dirBlend);
        const norm = Math.hypot(replayLastDirX, replayLastDirZ);
        if (norm > 1e-4) {
          replayLastDirX /= norm;
          replayLastDirZ /= norm;
        } else {
          replayLastDirX = 0;
          replayLastDirZ = -inward;
        }
      }

      // Slightly wider distance than gameplay chase cam, with cinematic tight slow-mo zoom right on the decisive scoring touch!
      const touchW = getReplayTouchSlowMoWeight(replayTime);
      const backDist =
        THREE.MathUtils.clamp(5.2 + Math.min(1.6, safeSy * 0.25), 5.0, 6.8) - touchW * 1.35;
      const liftY =
        THREE.MathUtils.clamp(1.95 + Math.max(0, safeBy - safeSy) * 0.14, 1.75, 3.3) - touchW * 0.34;

      _repCamPos.set(
        safeSx - replayLastDirX * backDist + replayCamSide * touchW * 0.95,
        Math.max(0.85, safeSy + liftY),
        safeSz - replayLastDirZ * backDist
      );

      // Look smoothly through the scorer's car directly at the ball (tighter on the ball contact during slow-mo!)
      const ballBias = THREE.MathUtils.clamp(
        0.72 + Math.min(0.20, horizDist * 0.015) + touchW * 0.14,
        0.72,
        0.96
      );
      _repTarget.set(
        THREE.MathUtils.lerp(safeSx, safeBx, ballBias),
        Math.max(0.65, THREE.MathUtils.lerp(safeSy + 0.52, safeBy + safeBvy * 0.025, ballBias)),
        THREE.MathUtils.lerp(safeSz, safeBz, ballBias)
      );
      desiredFov = BASE_FOV + 2 - touchW * 9.5;
    } else if (angle === 'broadcast') {
      // Smooth elevated Rocket League Director-Cam behind the ball toward the target goal
      const toGoalX = -safeBx;
      const toGoalZ = goalZ - safeBz;
      const toGoalLen = Math.hypot(toGoalX, toGoalZ);
      const gDirX = toGoalLen > 0.5 ? toGoalX / toGoalLen : 0;
      const gDirZ = toGoalLen > 0.5 ? toGoalZ / toGoalLen : -inward;
      _repCamPos.set(
        safeBx - gDirX * 11.5 + replayCamSide * 3.8,
        Math.max(3.4, safeBy + 3.0),
        safeBz - gDirZ * 11.5
      );
      _repTarget.set(
        THREE.MathUtils.lerp(safeBx, 0, 0.22),
        Math.max(1.0, safeBy + 0.35),
        THREE.MathUtils.lerp(safeBz, goalZ, 0.22)
      );
      desiredFov = BASE_FOV;
    } else {
      // At goal explosion: smoothly pull camera back from the scored goal all the way to the opposite end of the pitch
      // so the full stadium and the entire 3D goal explosion are framed cleanly without cropping.
      const startP = Math.min(0.78, replayEntryProgress);
      const fallbackProg = THREE.MathUtils.clamp(
        (overallProg - startP) / Math.max(0.15, 1 - startP),
        0,
        1
      );
      const expElapsed =
        replayTime >= replayGoalMomentSec
          ? Math.max(0, replayTime - replayGoalMomentSec)
          : fallbackProg * getReplayExplosionTailSec(activeExpStyle);

      const gfX = Number.isFinite(_goalFocus.x) ? _goalFocus.x : safeBx;
      const gfY = Number.isFinite(_goalFocus.y) ? _goalFocus.y : safeBy;
      const gfZ = Number.isFinite(_goalFocus.z) ? _goalFocus.z : goalZ;
      const zFocal = Math.sign(goalZ) * Math.min(Math.abs(gfZ), ARENA.HALF_L) * 0.94;
      const expCenterX = isSkyNameExp
        ? 0
        : THREE.MathUtils.clamp(gfX, -ARENA.GOAL_HALF_W * 0.65, ARENA.GOAL_HALF_W * 0.65);

      const pullBackT = THREE.MathUtils.smoothstep(expElapsed / 1.15, 0, 1);
      const startCamZ = goalZ + inward * Math.min(20.0, ARENA.HALF_L * 0.38);
      const oppEndZ = inward * Math.max(8.0, ARENA.HALF_L - 3.6);
      const camZ = THREE.MathUtils.lerp(startCamZ, oppEndZ, pullBackT);

      const maxCamY = Math.max(5.5, ARENA.CEILING_H - 2.0);
      const endCamY = THREE.MathUtils.clamp(ARENA.CEILING_H * 0.48, 7.2, Math.min(11.4, maxCamY));
      const camY = THREE.MathUtils.lerp(4.8, endCamY, pullBackT);

      const sideSpan = isSkyNameExp ? 0 : replayCamSide * THREE.MathUtils.lerp(2.4, 4.8, pullBackT);
      const camX = THREE.MathUtils.clamp(expCenterX * 0.35 + sideSpan, -(ARENA.HALF_W - 2.6), ARENA.HALF_W - 2.6);

      const targetZ = isSkyNameExp ? zFocal + inward * 7.6 : zFocal + inward * 1.4;
      const baseTargetY = isSkyNameExp
        ? Math.min(8.0, Math.max(5.2, ARENA.CEILING_H * 0.40))
        : THREE.MathUtils.clamp(Math.max(4.4, gfY + 1.8), 4.2, ARENA.CEILING_H * 0.42);
      const targetY = THREE.MathUtils.lerp(Math.max(3.6, gfY + 1.2), baseTargetY, pullBackT);

      const aspect = Math.max(0.45, Number.isFinite(camera.aspect) ? camera.aspect : 1.77);
      const arenaFovBoost = aspect < 1.1 ? THREE.MathUtils.clamp((1.1 - aspect) * 26, 0, 16) : 0;
      desiredFov = THREE.MathUtils.clamp(BASE_FOV + 2 + arenaFovBoost, 48, 78);

      _repCamPos.set(camX, camY, camZ);
      _repTarget.set(expCenterX, targetY, targetZ);
    }

    if (!Number.isFinite(_repCamPos.x) || !Number.isFinite(_repCamPos.y) || !Number.isFinite(_repCamPos.z)) {
      _repCamPos.set(replayCamSide * 11, 4.6, goalZ + inward * 18);
    }
    if (!Number.isFinite(_repTarget.x) || !Number.isFinite(_repTarget.y) || !Number.isFinite(_repTarget.z)) {
      _repTarget.set(0, 4.0, goalZ + inward * 3);
    }

    samplePerimeterNormal(_repCamPos.x, _repCamPos.z, _repPerim);
    if (Number.isFinite(_repPerim.sd) && _repPerim.sd > -0.85) {
      const push = _repPerim.sd + 0.85;
      _repCamPos.x -= _repPerim.hx * push;
      _repCamPos.z -= _repPerim.hz * push;
    }
    _repCamPos.y = THREE.MathUtils.clamp(_repCamPos.y, 1.4, ARENA.CEILING_H - 1.2);

    if (_repCamPos.distanceToSquared(_repTarget) < 0.09) {
      _repCamPos.z += inward * 6.0;
      _repCamPos.y = Math.max(_repCamPos.y, 3.2);
    }

    const forceSnap =
      isSoftwareGl ||
      snapCut ||
      !Number.isFinite(camera.position.x) ||
      !Number.isFinite(camera.position.y) ||
      !Number.isFinite(camera.position.z) ||
      !Number.isFinite(controls.target.x) ||
      !Number.isFinite(controls.target.y) ||
      !Number.isFinite(controls.target.z);

    if (forceSnap) {
      camera.position.copy(_repCamPos);
      controls.target.copy(_repTarget);
    } else {
      // Smooth Rocket League replay damping (swift pullback from scoring goal to opposite end at explosion)
      const posLambda = angle === 'goalpost' ? 5.2 : angle === 'broadcast' ? 6.5 : 11.5;
      const tgtLambda = angle === 'goalpost' ? 8.5 : 14.0;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _repCamPos.x, posLambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _repCamPos.y, posLambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _repCamPos.z, posLambda, dt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, _repTarget.x, tgtLambda, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, _repTarget.y, tgtLambda, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, _repTarget.z, tgtLambda, dt);
    }

    if (camera.position.distanceToSquared(controls.target) < 0.04) {
      camera.position.copy(_repCamPos);
      controls.target.copy(_repTarget);
    }

    camera.up.set(0, 1, 0);
    camera.lookAt(controls.target);
    const fovWithPunch = Number.isFinite(desiredFov + goalFovPunch * 0.85)
      ? THREE.MathUtils.clamp(desiredFov + goalFovPunch * 0.85, 34, 84)
      : BASE_FOV;
    if (Math.abs(camera.fov - fovWithPunch) > 0.005 || !Number.isFinite(camera.fov)) {
      camera.fov = forceSnap ? fovWithPunch : THREE.MathUtils.damp(camera.fov, fovWithPunch, 6.2, dt);
      if (!Number.isFinite(camera.fov)) camera.fov = BASE_FOV;
      camera.updateProjectionMatrix();
    }
  };

  const emitReplayState = (
    force: boolean,
    progress = 0,
    angleId: ReplayAngleId = 'scorer',
    slowMo = false
  ) => {
    options?.onReplayProgress?.(progress);
    const resolvedScorerName = replayScorerName || getSlotDisplayName(replayScorerSlot);
    const resolvedAssisterName = replayAssisterName || undefined;
    const key = `${replayActive ? 1 : 0}|${replayScoringTeam ?? ''}|${replayScorerSlot}|${replayAssisterSlot ?? ''}|${resolvedScorerName}|${resolvedAssisterName ?? ''}|${angleId}|${slowMo ? 1 : 0}`;
    if (!force && key === lastEmittedReplayKey) {
      return;
    }
    lastEmittedReplayKey = key;
    lastReplayEmitClock = replayTime;
    options?.onReplayStateUpdate?.({
      active: replayActive,
      scoringTeam: replayScoringTeam,
      scorerName: resolvedScorerName,
      scorerSlot: replayScorerSlot,
      assisterName: resolvedAssisterName,
      assisterSlot: replayAssisterSlot,
      progress,
      angleId,
      slowMo,
    });
  };

  const finishGoalSequence = () => {
    options?.onSceneTransition?.('kickoff');
    clearTransientEffects();
    replayActive = false;
    replayScoringTeam = null;
    replayExplosionSlot = 0;
    replayScorerName = '';
    replayAssisterSlot = null;
    replayAssisterName = '';
    replayDuration = 0;
    replayGoalMomentSec = 0;
    exactGoalSimClock = 0;
    replayDecisiveShotSec = -1;
    replayTime = 0;
    replayWallClockSec = 0;
    postGoalRecordTimer = 0;
    replayEndGoalBurstFired = false;
    lastReplayAngle = 'scorer';
    lastEmittedReplayKey = '';
    replayFocusInit = false;
    replayJustStartedCameraCut = false;
    carBumpCooldown.fill(0);
    replayRecorder.clear();
    replayCarDemoState.fill(false);
    for (const c of carSlots) c.clearTrail();
    refreshAllNameplates(false);
    camera.up.set(0, 1, 0);
    if (Math.abs(camera.fov - BASE_FOV) > 0.05) {
      camera.fov = BASE_FOV;
      camera.updateProjectionMatrix();
    }
    emitReplayState(true, 0, 'scorer', false);

    if (activeGameMode === 'freeplay') {
      applyKickoffFormation(false);
      resetAllCarsAndBrains();
      ballSystem.reset();
      boostPadsSystem.reset();
      ballSystem.setVisible(true);
      crowdSystem.setMood(userCrowdMood);
      startKickoff(false);
    } else if (matchPhase === 'overtime') {
      endMatch(blueScore >= orangeScore ? 'blue' : 'orange');
    } else if (matchPhase === 'playing' && timeRemainingSec <= 0) {
      if (blueScore !== orangeScore) {
        endMatch(blueScore > orangeScore ? 'blue' : 'orange');
      } else {
        enterOvertime();
      }
    } else {
      applyKickoffFormation(true);
      resetAllCarsAndBrains();
      ballSystem.reset();
      boostPadsSystem.reset();
      ballSystem.setVisible(true);
      crowdSystem.setMood(userCrowdMood);
      startKickoff(true);
    }
  };

  const canManualCarOrbit = () =>
    activePreset === 'chase' &&
    !camRigP1.ballCam &&
    !menuIdle &&
    !paused &&
    !replayActive &&
    celebrationTimer <= 0 &&
    kickoffTimer <= 0 &&
    matchPhase !== 'ended' &&
    !(activeGameMode === '2p' && activeSplitLayout === 'split') &&
    !(lanRole === 'host' && lanMySlot === null) &&
    !(lanRole === 'guest' && lanMySlot === null);

  const syncOrbitControlsState = () => {
    if (menuIdle) {
      const nextEnabled = !splashShowcase;
      controls.enabled = nextEnabled;
      controls.enableZoom = true;
      controls.enablePan = false;
      controls.minDistance = 3.2;
      controls.maxDistance = 12.5;
      controls.minPolarAngle = 0.14;
      controls.maxPolarAngle = Math.PI * 0.48;
      if (!nextEnabled) {
        menuPointerDown = false;
      }
      inspectPointerDown = false;
      return;
    }
    menuPointerDown = false;
    if (activePreset !== 'chase') {
      const nextEnabled = !paused && !replayActive;
      controls.enabled = nextEnabled;
      controls.enableZoom = true;
      controls.enablePan = true;
      controls.minDistance = 1.8;
      controls.maxDistance = 155;
      controls.minPolarAngle = 0.06;
      controls.maxPolarAngle = Math.PI * 0.56;
      if (!nextEnabled) {
        inspectPointerDown = false;
      }
      return;
    }
    const allowCarOrbit = canManualCarOrbit();
    controls.enabled = allowCarOrbit;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 8.5;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI * 0.49;
    if (!allowCarOrbit) {
      chaseUserInspecting = false;
      inspectPointerDown = false;
    }
  };
  syncOrbitControlsState();

  const onControlsStart = () => {
    if (menuIdle) {
      camTransitionActive = false;
      if (!splashShowcase) {
        if (menuIdleSettleTimer) {
          window.clearTimeout(menuIdleSettleTimer);
          menuIdleSettleTimer = 0;
        }
        menuPointerDown = true;
        menuCamSettleFrames = 0;
        menuInteracting = true;
        syncLoopScheduling(true);
      }
      return;
    }
    if (!canManualCarOrbit()) return;
    const primaryCar =
      lanRole === 'guest' || lanRole === 'host'
        ? lanMySlot !== null
          ? carSlots[lanMySlot]
          : null
        : carSystem;
    if (!primaryCar) return;
    primaryCar.getPose(_carPos, _carFwd);
    _prevInspectCarPos.copy(_carPos);
    controls.target.set(_carPos.x, _carPos.y + 0.48, _carPos.z);
    chaseUserInspecting = true;
    inspectPointerDown = true;
    inspectIdleTimer = 0;
  };
  const onControlsEnd = () => {
    if (menuIdle) {
      menuPointerDown = false;
      menuCamSettleFrames = 0;
      if (menuIdleSettleTimer) window.clearTimeout(menuIdleSettleTimer);
      menuIdleSettleTimer = window.setTimeout(() => {
        menuIdleSettleTimer = 0;
        menuInteracting = false;
        emitLobbyOverlayPositions(true);
        syncLoopScheduling(false);
      }, 2400);
      return;
    }
    inspectPointerDown = false;
    inspectIdleTimer = 0;
  };
  const onCanvasWheel = () => {
    if (!menuIdle || splashShowcase) return;
    if (menuIdleSettleTimer) window.clearTimeout(menuIdleSettleTimer);
    menuCamSettleFrames = 0;
    menuInteracting = true;
    syncLoopScheduling(true);
    menuIdleSettleTimer = window.setTimeout(() => {
      menuIdleSettleTimer = 0;
      if (!menuPointerDown) {
        menuInteracting = false;
        emitLobbyOverlayPositions(true);
        syncLoopScheduling(false);
      }
    }, 1400);
  };
  const onWindowPointerRelease = () => {
    if (menuPointerDown) {
      menuPointerDown = false;
      menuCamSettleFrames = 0;
      if (menuIdleSettleTimer) window.clearTimeout(menuIdleSettleTimer);
      menuIdleSettleTimer = window.setTimeout(() => {
        menuIdleSettleTimer = 0;
        menuInteracting = false;
        emitLobbyOverlayPositions(true);
        syncLoopScheduling(false);
      }, 2400);
    }
    inspectPointerDown = false;
  };
  const onVisibilityChange = () => {
    documentHidden = typeof document !== 'undefined' ? document.hidden : false;
    if (documentHidden) {
      menuPointerDown = false;
      inspectPointerDown = false;
      syncLoopScheduling(false);
    } else {
      syncLoopScheduling(true);
      if (!shouldRunLoop() && !renderSuspended) {
        renderStaticFrame(false);
      }
    }
  };
  controls.addEventListener('start', onControlsStart);
  controls.addEventListener('end', onControlsEnd);
  renderer.domElement.addEventListener('wheel', onCanvasWheel, { passive: true });
  window.addEventListener('pointerup', onWindowPointerRelease);
  window.addEventListener('pointercancel', onWindowPointerRelease);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  // Rebindable Keyboard Dispatch for P1 + P2 + Pause
  const isBoundKey = (b: KeyBindings, code: string) =>
    code === b.throttleFwd ||
    code === b.throttleBack ||
    code === b.steerLeft ||
    code === b.steerRight ||
    code === b.jump ||
    code === b.boost ||
    code === b.drift ||
    code === b.rollLeft ||
    code === b.rollRight;

  // Backward-compatible bonus steering keys in 1P / Free Play mode when P1 hasn't bound Arrows
  const isBonusArrowKeyFor1P = (code: string) =>
    (activeGameMode === '1p' || activeGameMode === 'freeplay') &&
    !isBoundKey(p1Bindings, code) &&
    (code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight');

  const mapBonusArrowToP1 = (code: string) => {
    if (code === 'ArrowUp') return p1Bindings.throttleFwd;
    if (code === 'ArrowDown') return p1Bindings.throttleBack;
    if (code === 'ArrowLeft') return p1Bindings.steerLeft;
    if (code === 'ArrowRight') return p1Bindings.steerRight;
    return code;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.repeat) {
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!menuIdle && matchPhase !== 'ended') {
        e.preventDefault();
        options?.onPauseRequested?.();
      }
      return;
    }

    if (menuIdle || paused) return;

    if (onboardingActive) {
      if (e.code === p1Bindings.ballCam) {
        camRigP1.ballCam = !camRigP1.ballCam;
        syncOrbitControlsState();
        options?.onBallCamChange?.(1, camRigP1.ballCam);
      }
      if (onboardingPhase === 'cue' && onboardingDoneHold <= 0 && onboardingStepFlashTimer <= 0) {
        const reqAction = ONBOARDING_SCRIPT[onboardingStepIdx]?.action;
        const isLeftKey = e.code === p1Bindings.steerLeft || e.code === 'ArrowLeft';
        const isRightKey = e.code === p1Bindings.steerRight || e.code === 'ArrowRight';
        const isDriveKey =
          isBoundKey(p1Bindings, e.code) || isBonusArrowKeyFor1P(e.code);
        const isRecoveryCueOnly = onboardingStepIdx === 4 && !onboardingTurtleRecovered;
        const matched =
          isDriveKey &&
          (isRecoveryCueOnly
            ? e.code === p1Bindings.jump
            : (reqAction === 'steer' && (isLeftKey || isRightKey)) ||
              (reqAction === 'boost' && e.code === p1Bindings.boost) ||
              ((reqAction === 'jump' || reqAction === 'flip') && e.code === p1Bindings.jump) ||
              (reqAction === 'save' && (e.code === p1Bindings.boost || e.code === p1Bindings.jump)) ||
              e.code === p1Bindings.throttleFwd ||
              e.code === 'ArrowUp');
        if (matched) {
          if (reqAction === 'steer') {
            onboardingSteerChoice = isLeftKey ? 1 : -1;
            onboardingSteerSeen = true;
          }
          triggerOnboardingRequiredAction();
        }
      }
      if (e.code === p1Bindings.steerLeft || e.code === p1Bindings.steerRight || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        onboardingSteerSeen = true;
      }
      if (e.code === p1Bindings.boost) onboardingBoostSeen = true;
      if (e.code === p1Bindings.jump) onboardingJumpSeen = true;
      // Fall through so keyboard controls work freely for the player!
    }

    if (e.code === p1Bindings.ballCam && (!onboardingActive || onboardingStepIdx === 2)) {
      camRigP1.ballCam = !camRigP1.ballCam;
      syncOrbitControlsState();
      options?.onBallCamChange?.(1, camRigP1.ballCam);
      if (onboardingActive && onboardingStepIdx === 2 && camRigP1.ballCam && !onboardingBallCamSeen) {
        onboardingBallCamSeen = true;
        triggerOnboardingRequiredAction();
      }
    }

    if (activeGameMode === '2p' && lanRole === null && e.code === p2Bindings.ballCam) {
      camRigP2.ballCam = !camRigP2.ballCam;
      options?.onBallCamChange?.(2, camRigP2.ballCam);
    }

    if (lanRole === 'guest') {
      if (lanMySlot === null) return;
      if (isBoundKey(p1Bindings, e.code)) {
        if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
        guestLocalKeys.add(e.code);
      } else if (isBonusArrowKeyFor1P(e.code)) {
        e.preventDefault();
        guestLocalKeys.add(mapBonusArrowToP1(e.code));
      }
      return;
    }

    if (lanRole === 'host') {
      if (lanMySlot === null) return;
      const hostCar = carSlots[lanMySlot];
      if (isBoundKey(p1Bindings, e.code)) {
        if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
        hostCar.setKeyInput(e.code, true);
      } else if (isBonusArrowKeyFor1P(e.code)) {
        e.preventDefault();
        hostCar.setKeyInput(mapBonusArrowToP1(e.code), true);
      }
      return;
    }

    if (isBoundKey(p1Bindings, e.code)) {
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      carSystem.setKeyInput(e.code, true);
    } else if (isBonusArrowKeyFor1P(e.code)) {
      e.preventDefault();
      carSystem.setKeyInput(mapBonusArrowToP1(e.code), true);
    }

    if (activeGameMode === '2p' && isBoundKey(p2Bindings, e.code)) {
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      aiCarSystem.setKeyInput(e.code, true);
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (lanRole === 'guest') {
      if (isBoundKey(p1Bindings, e.code)) guestLocalKeys.delete(e.code);
      else if (isBonusArrowKeyFor1P(e.code)) guestLocalKeys.delete(mapBonusArrowToP1(e.code));
      return;
    }
    if (lanRole === 'host') {
      if (lanMySlot !== null) {
        const hostCar = carSlots[lanMySlot];
        if (isBoundKey(p1Bindings, e.code)) hostCar.setKeyInput(e.code, false);
        else if (isBonusArrowKeyFor1P(e.code)) hostCar.setKeyInput(mapBonusArrowToP1(e.code), false);
      }
      return;
    }
    if (isBoundKey(p1Bindings, e.code)) {
      carSystem.setKeyInput(e.code, false);
    } else if (isBonusArrowKeyFor1P(e.code)) {
      carSystem.setKeyInput(mapBonusArrowToP1(e.code), false);
    }
    if (activeGameMode === '2p' && isBoundKey(p2Bindings, e.code)) {
      aiCarSystem.setKeyInput(e.code, false);
    }
  };

  const onBlur = () => {
    menuPointerDown = false;
    inspectPointerDown = false;
    guestLocalKeys.clear();
    guestLocalVirtual.throttle = 0;
    guestLocalVirtual.steer = 0;
    guestLocalVirtual.dodgePitch = undefined;
    guestLocalVirtual.jump = false;
    guestLocalVirtual.boost = false;
    guestLocalVirtual.drift = false;
    guestLocalVirtual.rollLeft = false;
    guestLocalVirtual.rollRight = false;
    carSystem.clearInputs();
    if (lanRole === 'host' && lanMySlot !== null) carSlots[lanMySlot].clearInputs();
    if (activeGameMode === '2p') aiCarSystem.clearInputs();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  let lastCanvasW = Math.max(1, Math.round(width));
  let lastCanvasH = Math.max(1, Math.round(height));

  const handleResize = () => {
    const rawW = container.clientWidth || window.innerWidth;
    const rawH = container.clientHeight || window.innerHeight;
    const w = Math.max(1, Math.round(rawW));
    const h = Math.max(1, Math.round(rawH));
    if (w <= 1 || h <= 1) return;
    const targetDpr = computeTargetPixelRatio(activeQuality);
    const dprChanged = Math.abs(renderer.getPixelRatio() - targetDpr) > 0.04;
    const sizeChanged = w !== lastCanvasW || h !== lastCanvasH;
    if (!sizeChanged && !dprChanged) return;

    const aspect = w / h;
    BASE_FOV = computeResponsiveBaseFov(aspect);
    BOOST_FOV = BASE_FOV + 7;
    camera.aspect = aspect;
    camera.fov = THREE.MathUtils.clamp(camera.fov, BASE_FOV - 10, BOOST_FOV + 15);
    if (menuIdle || splashShowcase) {
      camera.fov = BASE_FOV;
    }
    camera.updateProjectionMatrix();
    cameraP2.aspect = aspect;
    cameraP2.fov = BASE_FOV;
    cameraP2.updateProjectionMatrix();
    if (dprChanged) {
      renderer.setPixelRatio(targetDpr);
    }
    renderer.setSize(w, h, false);
    lastCanvasW = w;
    lastCanvasH = h;
    if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
      renderStaticFrame(false);
    }
  };
  window.addEventListener('resize', handleResize);
  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
  resizeObserver?.observe(container);

  // Gamepad Pollers
  const padPollerP1 = new GamepadPoller();
  const padPollerP2 = new GamepadPoller();
  let pad1PrevActive = false;
  let pad2PrevActive = false;
  let pad1NonZeroSent = false;
  let pad2NonZeroSent = false;

  // HUD State (throttled to 5Hz = every 0.2s)
  let lastHudEmitTime = -0.2;
  let prevHudP1: CarHudState = createDefaultHud();
  let prevHudP2: CarHudState = createDefaultHud();
  const slotHuds: CarHudState[] = Array.from({ length: 8 }, createDefaultHud);
  let hudP1: CarHudState = slotHuds[0];
  let hudP2: CarHudState = slotHuds[4];

  let prevPrimarySupersonic = false;

  const clampCameraToArenaAndGoals = (camPos: THREE.Vector3, anchorPos: THREE.Vector3) => {
    const inGoalSpanX = Math.abs(camPos.x) < ARENA.GOAL_HALF_W + 0.65;
    const anchorNearGoal =
      Math.abs(anchorPos.x) < ARENA.GOAL_HALF_W + 0.55 &&
      Math.abs(anchorPos.z) > ARENA.HALF_L - 3.6 &&
      anchorPos.y < ARENA.GOAL_H + 0.35;
    const camInGoalDepth = Math.abs(camPos.z) > ARENA.HALF_L - 0.95;

    if (
      (inGoalSpanX && camInGoalDepth && camPos.y < ARENA.GOAL_H + 0.75) ||
      (anchorNearGoal && camInGoalDepth)
    ) {
      camPos.x = THREE.MathUtils.clamp(
        camPos.x,
        -(ARENA.GOAL_HALF_W - 0.58),
        ARENA.GOAL_HALF_W - 0.58
      );
      camPos.z = THREE.MathUtils.clamp(
        camPos.z,
        -(ARENA.HALF_L + ARENA.GOAL_DEPTH - 0.45),
        ARENA.HALF_L + ARENA.GOAL_DEPTH - 0.45
      );
      // Smooth ceiling dip under the goal roof/net instead of a hard sudden snap
      const depthT = THREE.MathUtils.smoothstep(Math.abs(camPos.z), ARENA.HALF_L - 2.2, ARENA.HALF_L + 0.4);
      const maxGoalY = THREE.MathUtils.lerp(ARENA.GOAL_H + 0.4, ARENA.GOAL_H - 0.68, depthT);
      camPos.y = THREE.MathUtils.clamp(camPos.y, 0.46, Math.max(0.85, maxGoalY));
      return;
    }

    samplePerimeterNormal(camPos.x, camPos.z, _camPerim);
    if (_camPerim.sd > -0.65) {
      const push = _camPerim.sd + 0.65;
      camPos.x -= _camPerim.hx * push;
      camPos.z -= _camPerim.hz * push;
    }
    if (anchorNearGoal && Math.abs(camPos.z) > ARENA.HALF_L - 5.2 && Math.abs(camPos.x) < ARENA.GOAL_HALF_W + 1.2) {
      const barT = THREE.MathUtils.smoothstep(Math.abs(anchorPos.z), ARENA.HALF_L - 3.4, ARENA.HALF_L + 0.3);
      const safeBarY = THREE.MathUtils.lerp(ARENA.CEILING_H - 0.72, ARENA.GOAL_H - 0.58, barT);
      camPos.y = THREE.MathUtils.clamp(camPos.y, 0.46, Math.max(1.1, safeBarY));
    } else {
      camPos.y = THREE.MathUtils.clamp(camPos.y, 0.46, ARENA.CEILING_H - 0.72);
    }
  };

  // Competitive Rocket League Chase / Ball Cam Rig (shared by P1 & P2 viewports)
  const updateChaseCameraRig = (
    cam: THREE.PerspectiveCamera,
    rig: ChaseCamRigState,
    car: StadiumCar,
    hud: CarHudState,
    dt: number,
    setOrbitTargetToo: boolean,
    smoothBlendReturn = false
  ) => {
    car.getPose(_carPos, _carFwd, _carUp);
    if (!car.isDemolished()) {
      _carPos.copy(car.group.position);
      _carFwd.set(0, 0, 1).applyQuaternion(car.group.quaternion).normalize();
      _carUp.set(0, 1, 0).applyQuaternion(car.group.quaternion).normalize();
    }
    car.getVelocity(_carVel);
    const contSpeedKmh = Math.max(hud.speedKmh * 0.25, _carVel.length() * 3.6);
    const rawSpeedPull = Math.min(0.82, (contSpeedKmh / 95) * 0.82);

    const stiffnessT = THREE.MathUtils.clamp((userCameraStiffness - 0.2) / 0.8, 0, 1);
    const isTeleport = rig.initialized && _carPos.distanceToSquared(rig.prevCarPos) > 42.0;
    if (!rig.initialized || isTeleport || isSoftwareGl) {
      rig.anchor.copy(_carPos);
      rig.prevCarPos.copy(_carPos);
      rig.prevSpeedPull = rawSpeedPull;
    } else {
      rig.prevSpeedPull = THREE.MathUtils.damp(rig.prevSpeedPull, rawSpeedPull, 12.0, dt);
      const anchorLambda = THREE.MathUtils.lerp(18.0, 28.0, stiffnessT);
      rampDampVec3(rig.anchor, rig.prevCarPos, _carPos, anchorLambda, dt);
    }
    const speedPull = rig.prevSpeedPull;

    // Wide, continuous blend into the goal pocket (eliminates harsh jumps under the crossbar/net)
    const goalXBlend = 1 - THREE.MathUtils.smoothstep(Math.abs(rig.anchor.x), ARENA.GOAL_HALF_W - 0.3, ARENA.GOAL_HALF_W + 1.8);
    const goalYBlend = 1 - THREE.MathUtils.smoothstep(rig.anchor.y, ARENA.GOAL_H - 0.3, ARENA.GOAL_H + 1.4);
    const goalZBlend = THREE.MathUtils.smoothstep(Math.abs(rig.anchor.z), ARENA.HALF_L - 5.2, ARENA.HALF_L - 0.2);
    const goalZoneBlend = goalXBlend * goalYBlend * goalZBlend;

    const carInGoal =
      Math.abs(rig.anchor.x) < ARENA.GOAL_HALF_W + 0.2 &&
      Math.abs(rig.anchor.z) > ARENA.HALF_L - 1.4 &&
      rig.anchor.y < ARENA.GOAL_H + 0.1;

    if (!carInGoal && goalZoneBlend < 0.3) {
      sampleArenaSurface(rig.anchor.x, rig.anchor.y, rig.anchor.z, _camSurf);
    } else {
      _camSurf.onWallOrCove = false;
      _camSurf.nx = 0;
      _camSurf.ny = 1;
      _camSurf.nz = 0;
      _camSurf.heightAbove = rig.anchor.y;
    }

    const onWallLike = !carInGoal && goalZoneBlend < 0.3 && _camSurf.onWallOrCove && _camSurf.heightAbove < 2.4;
    const wallFactor = onWallLike ? THREE.MathUtils.smoothstep(0.88, 0.22, _camSurf.ny) : 0;

    // Blend camera up smoothly between world up, car up, and inward wall normal when on walls
    const upBlend = THREE.MathUtils.smoothstep(_carUp.y, -0.25, 0.65) * 0.18 * (1 - goalZoneBlend);
    _camUp.copy(_worldUpVec).lerp(_carUp, upBlend);
    if (wallFactor > 0.01) {
      _camUp.x += _camSurf.nx * wallFactor * 0.48;
      _camUp.y += _camSurf.ny * wallFactor * 0.48;
      _camUp.z += _camSurf.nz * wallFactor * 0.48;
    }
    if (_camUp.lengthSq() > 1e-6) _camUp.normalize();
    else _camUp.set(0, 1, 0);

    _carHorizFwd.set(_carFwd.x, 0, _carFwd.z);
    if (_carHorizFwd.lengthSq() < 0.04) {
      _carHorizFwd.copy(rig.dirXZ);
    } else {
      _carHorizFwd.normalize();
    }

    if (rig.ballCam || celebrationTimer > 0) {
      const lookX = celebrationTimer > 0 ? _goalFocus.x : _ballPos.x;
      const lookY = celebrationTimer > 0 ? Math.max(2.2, _goalFocus.y + 1.2) : _ballPos.y;
      const lookZ = celebrationTimer > 0 ? _goalFocus.z * 0.94 : _ballPos.z;
      const dx = lookX - _carPos.x;
      const dz = lookZ - _carPos.z;
      const horizDist = Math.hypot(dx, dz);

      if (horizDist > 0.32) {
        _desiredDirXZ.set(dx / horizDist, 0, dz / horizDist);
        const overheadBlend = THREE.MathUtils.smoothstep(horizDist, 0.5, 2.8);
        _desiredDirXZ.lerpVectors(rig.lastBallDirXZ, _desiredDirXZ, overheadBlend);
        if (_desiredDirXZ.lengthSq() > 1e-6) _desiredDirXZ.normalize();
        else _desiredDirXZ.copy(rig.lastBallDirXZ);
        if (horizDist > 1.85) {
          rig.lastBallDirXZ.copy(_desiredDirXZ);
        }
      } else {
        _desiredDirXZ.copy(rig.lastBallDirXZ);
      }

      const stiffFactor = 0.55 + userCameraStiffness * 0.9;
      const ballDirRate = (horizDist < 2.4 ? 7.8 : 13.5) * stiffFactor;
      const dirAlpha = isSoftwareGl ? 1 : 1 - Math.exp(-ballDirRate * dt);
      rig.dirXZ.lerp(_desiredDirXZ, dirAlpha);
      if (rig.dirXZ.lengthSq() > 1e-6) rig.dirXZ.normalize();
      else rig.dirXZ.copy(_desiredDirXZ);

      const maxPitch = THREE.MathUtils.lerp(0.68, 0.32, goalZoneBlend);
      const rawPitch = Math.atan2(lookY - (_carPos.y + 0.65), Math.max(horizDist, 2.4));
      const clampedPitch = THREE.MathUtils.clamp(rawPitch, -0.52, maxPitch);
      rig.pitch = isSoftwareGl
        ? clampedPitch
        : THREE.MathUtils.damp(rig.pitch, clampedPitch, 10.5 * stiffFactor, dt);
    } else {
      car.getVelocity(_carVel);
      _carHorizVel.set(_carVel.x, 0, _carVel.z);
      const hSpeed = _carHorizVel.length();
      if (hSpeed > 2.2 && _carHorizVel.dot(_carHorizFwd) > 1.9 && goalZoneBlend < 0.4) {
        _carHorizVel.divideScalar(hSpeed);
        _desiredDirXZ.lerpVectors(_carHorizFwd, _carHorizVel, 0.28);
        if (_desiredDirXZ.lengthSq() > 1e-6) _desiredDirXZ.normalize();
        else _desiredDirXZ.copy(_carHorizFwd);
      } else {
        _desiredDirXZ.copy(_carHorizFwd);
      }
      const stiffFactor = 0.55 + userCameraStiffness * 0.9;
      const dirAlpha = isSoftwareGl ? 1 : 1 - Math.exp(-15.5 * stiffFactor * dt);
      rig.dirXZ.lerp(_desiredDirXZ, dirAlpha);
      if (rig.dirXZ.lengthSq() > 1e-6) rig.dirXZ.normalize();
      else rig.dirXZ.copy(_desiredDirXZ);
      const carPitchTarget = THREE.MathUtils.clamp(
        _carFwd.y * 0.42 - 0.04,
        -0.28,
        THREE.MathUtils.lerp(0.32, 0.12, goalZoneBlend)
      );
      rig.pitch = isSoftwareGl
        ? carPitchTarget
        : THREE.MathUtils.damp(rig.pitch, carPitchTarget, 10.5 * stiffFactor, dt);
    }

    const baseDist = Math.max(2.9, userCameraDistance - 0.08);
    const goalDist = Math.max(2.5, userCameraDistance - 1.25);
    const camDist =
      THREE.MathUtils.lerp(baseDist, goalDist, goalZoneBlend) +
      speedPull * THREE.MathUtils.lerp(0.96, 0.32, goalZoneBlend);
    const angleBiasRad = THREE.MathUtils.degToRad(userCameraAngleDeg + 4);
    const normalHeight = THREE.MathUtils.clamp(
      userCameraHeight + speedPull * 0.08 - (rig.pitch + angleBiasRad * 0.4) * 0.34,
      0.85,
      3.15
    );
    const goalSafeHeight = THREE.MathUtils.clamp(ARENA.GOAL_H - rig.anchor.y - 1.08, 0.56, 1.02);
    let camHeight = THREE.MathUtils.lerp(normalHeight, goalSafeHeight, goalZoneBlend);

    if (wallFactor > 0.15) {
      camHeight += wallFactor * 0.35;
    }

    _chaseCamPos
      .copy(rig.anchor)
      .addScaledVector(rig.dirXZ, -camDist)
      .addScaledVector(_camUp, camHeight);

    // Crossbar line-of-sight clearance: if camera is on one side of the goal line and car on the other,
    // smoothly dip camera below crossbar height so the top net/crossbar never obscures the car!
    const crossesGoalLine =
      Math.abs(rig.anchor.x) < ARENA.GOAL_HALF_W + 0.9 &&
      ((Math.abs(_chaseCamPos.z) > ARENA.HALF_L - 0.7 && Math.abs(rig.anchor.z) < ARENA.HALF_L + 1.2) ||
        (Math.abs(rig.anchor.z) > ARENA.HALF_L - 0.7 && Math.abs(_chaseCamPos.z) < ARENA.HALF_L + 1.2));
    if (crossesGoalLine && _chaseCamPos.y > ARENA.GOAL_H - 0.72) {
      _chaseCamPos.y = THREE.MathUtils.lerp(_chaseCamPos.y, ARENA.GOAL_H - 0.82, 0.85);
    }

    // Prevent wall / cove camera squishing
    if (wallFactor > 0.12) {
      const offX = _chaseCamPos.x - rig.anchor.x;
      const offY = _chaseCamPos.y - rig.anchor.y;
      const offZ = _chaseCamPos.z - rig.anchor.z;
      const inwardDot = offX * _camSurf.nx + offY * _camSurf.ny + offZ * _camSurf.nz;
      const minInward = 1.55 * wallFactor;
      if (inwardDot < minInward) {
        const pushIn = minInward - inwardDot;
        _chaseCamPos.x += _camSurf.nx * pushIn;
        _chaseCamPos.y += _camSurf.ny * pushIn;
        _chaseCamPos.z += _camSurf.nz * pushIn;
      }
    }

    clampCameraToArenaAndGoals(_chaseCamPos, rig.anchor);

    // Guarantee minimum camera-to-car clearance inside corners & goal nets WITHOUT ever flipping in front of the car
    _toCarFromCam.copy(rig.anchor).sub(_chaseCamPos);
    const curCamDist = _toCarFromCam.length();
    const minClearDist = THREE.MathUtils.lerp(3.15, 2.25, goalZoneBlend);
    if (curCamDist < minClearDist) {
      const need = minClearDist - curCamDist;
      if (goalZoneBlend > 0.2 || carInGoal) {
        // Slide camera laterally toward the open goal center + slightly up, never slamming past the car!
        const lateralSign = rig.anchor.x >= 0 ? -1 : 1;
        _chaseCamPos.x += lateralSign * need * 0.85;
        _chaseCamPos.y = Math.min(_chaseCamPos.y + need * 0.22, ARENA.GOAL_H - 0.65);
      } else if (wallFactor > 0.12) {
        _chaseCamPos.x += _camSurf.nx * need * 0.85;
        _chaseCamPos.y += Math.max(0.4, _camSurf.ny) * need * 0.55;
        _chaseCamPos.z += _camSurf.nz * need * 0.85;
      } else {
        const sideSign = rig.anchor.x >= 0 ? -1 : 1;
        _chaseCamPos.x += (-rig.dirXZ.z * sideSign * 0.65 + rig.dirXZ.x * -0.45) * need;
        _chaseCamPos.z += (rig.dirXZ.x * sideSign * 0.65 + rig.dirXZ.z * -0.45) * need;
        _chaseCamPos.y += 0.38;
      }
      clampCameraToArenaAndGoals(_chaseCamPos, rig.anchor);
    }

    if (rig.ballCam) {
      _carFocus.copy(rig.anchor).addScaledVector(_camUp, THREE.MathUtils.lerp(0.56, 0.38, goalZoneBlend));
      _toCarFromCam.copy(_carFocus).sub(_chaseCamPos);
      if (_toCarFromCam.lengthSq() > 1e-6) _toCarFromCam.normalize();
      else _toCarFromCam.copy(rig.dirXZ);

      _toBallFromCam.copy(_ballPos).sub(_chaseCamPos);
      if (goalZoneBlend > 0.25 && _ballPos.y > ARENA.GOAL_H - 0.45) {
        _toBallFromCam.y = Math.min(_toBallFromCam.y, ARENA.GOAL_H - 0.38 - _chaseCamPos.y);
      }
      if (_toBallFromCam.lengthSq() > 1e-6) _toBallFromCam.normalize();
      else _toBallFromCam.copy(_toCarFromCam);

      const dotCB = THREE.MathUtils.clamp(_toCarFromCam.dot(_toBallFromCam), -1, 1);
      const angCB = Math.acos(dotCB);
      const ballBlend = angCB > 0.001 ? Math.min(0.68, 0.245 / angCB) : 0.68;
      _camLookDir.copy(_toCarFromCam).lerp(_toBallFromCam, ballBlend).normalize();
      _chaseTarget.copy(_chaseCamPos).addScaledVector(_camLookDir, 12.0);
      _chaseTarget.y += Math.tan(angleBiasRad) * 3.2;
    } else {
      _chaseTarget
        .copy(rig.anchor)
        .addScaledVector(rig.dirXZ, 7.2)
        .addScaledVector(
          _camUp,
          THREE.MathUtils.lerp(1.12, 0.72, goalZoneBlend) + Math.tan(rig.pitch + angleBiasRad) * 3.8
        );
      _chaseTarget.y = Math.max(0.35, _chaseTarget.y);
      if (goalZoneBlend > 0.25) {
        _chaseTarget.y = Math.min(_chaseTarget.y, ARENA.GOAL_H - 0.42);
      }
    }

    if (isSoftwareGl || isTeleport) {
      cam.position.copy(_chaseCamPos);
      rig.targetLook.copy(_chaseTarget);
      rig.prevCamGoal.copy(_chaseCamPos);
      rig.prevLookGoal.copy(_chaseTarget);
      rig.initialized = true;
    } else {
      if (!rig.initialized) {
        rig.prevCamGoal.copy(_chaseCamPos);
        rig.prevLookGoal.copy(_chaseTarget);
        rig.initialized = true;
      }
      if (smoothBlendReturn || goalZoneBlend > 0.01 || crossesGoalLine) {
        const posLambda = smoothBlendReturn ? 9.5 : 14.5;
        const lookLambda = smoothBlendReturn ? 12.0 : 18.0;
        rampDampVec3(cam.position, rig.prevCamGoal, _chaseCamPos, posLambda, dt);
        rampDampVec3(rig.targetLook, rig.prevLookGoal, _chaseTarget, lookLambda, dt);
      } else {
        const followLambda = THREE.MathUtils.lerp(11.5, 28.0, stiffnessT);
        rampDampVec3(cam.position, rig.prevCamGoal, _chaseCamPos, followLambda, dt);
        rampDampVec3(rig.targetLook, rig.prevLookGoal, _chaseTarget, followLambda * 1.18, dt);
      }
    }

    cam.up.set(0, 1, 0);
    cam.lookAt(rig.targetLook);
    if (setOrbitTargetToo) {
      controls.target.copy(rig.targetLook);
    }

    const shakePunch = userCameraShake ? goalFovPunch : 0;
    const targetFov =
      (hud.boosting
        ? BOOST_FOV
        : BASE_FOV + Math.max(0, (contSpeedKmh - 56) / 48) * 5.0) +
      shakePunch;
    if (Math.abs(cam.fov - targetFov) > 0.005) {
      cam.fov = THREE.MathUtils.damp(cam.fov, targetFov, 8.5, dt);
      cam.updateProjectionMatrix();
    }
  };

  // Glowing 3D pulsing target ring on the turf for Pro Interactive Training Drills
  const obGuideGeo = new THREE.RingGeometry(1.55, 2.15, 28);
  obGuideGeo.rotateX(-Math.PI / 2);
  const obGuideMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });
  const onboardingGuideRing = new THREE.Mesh(obGuideGeo, obGuideMat);
  onboardingGuideRing.position.set(0, 0.1, 0);
  onboardingGuideRing.visible = false;
  onboardingGuideRing.renderOrder = 10;
  scene.add(onboardingGuideRing);

  // Glowing 3D Checkpoint Rings (Stage 1) & Vertical Aerial Target Ring (Stage 4) for FTUE Tutorial
  const obCheckpointGeo = new THREE.TorusGeometry(2.15, 0.14, 10, 28);
  const obCheckpointMats = [
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, toneMapped: false }),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9, toneMapped: false }),
  ];
  const onboardingCheckpointRings = obCheckpointMats.map((mat) => {
    const mesh = new THREE.Mesh(obCheckpointGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 11;
    scene.add(mesh);
    return mesh;
  });
  const obCheckpointCoords: Array<{ x: number; z: number }> = [
    { x: -4.2, z: -8.5 },
    { x: 0.0, z: 1.5 },
  ];
  const obCheckpointsHit = [false, false];

  const obAerialRingGeo = new THREE.TorusGeometry(2.15, 0.14, 12, 32);
  const obAerialRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.9,
    toneMapped: false,
  });
  const onboardingAerialRing = new THREE.Mesh(obAerialRingGeo, obAerialRingMat);
  onboardingAerialRing.visible = false;
  onboardingAerialRing.renderOrder = 11;
  scene.add(onboardingAerialRing);

  let onboardingBallCamSeen = false;

  const hideAllOnboardingRings = () => {
    onboardingGuideRing.visible = false;
    onboardingAerialRing.visible = false;
    for (const r of onboardingCheckpointRings) r.visible = false;
  };

  const ONBOARDING_SCRIPT: ReadonlyArray<{
    action: OnboardingStepInfo['requiredAction'];
    steerDirection?: 'left' | 'right';
    title: { ar: string; en: string };
    instruction: { ar: string; en: string };
    hint: { ar: string; en: string };
  }> = [
    {
      action: 'steer',
      steerDirection: 'right',
      title: {
        ar: '1/5 · القيادة والنيترو',
        en: '1/5 · Driving & Boost',
      },
      instruction: {
        ar: 'قد عبر الحلقات المضيئة، التقط النيترو وأسكن الكرة داخل المرمى!',
        en: 'Drive through the glowing rings, grab boost, and smash the ball into the goal!',
      },
      hint: { ar: 'توجيه + نيترو', en: 'Steer + Boost' },
    },
    {
      action: 'flip',
      title: {
        ar: '2/5 · القفز والشقلبة',
        en: '2/5 · Jump & Flip Shot',
      },
      instruction: {
        ar: 'اقفز واضغط القفز مرتين للأمام لتسديد الكرة المرتدة بقوة داخل الشباك!',
        en: 'Jump and Double-Jump flip forward to strike the bouncing ball into the net!',
      },
      hint: { ar: 'قفز ×2 (Flip)', en: 'Double Jump' },
    },
    {
      action: 'ballCam',
      title: {
        ar: '3/5 · كاميرا الكرة والتصدي',
        en: '3/5 · Ball Cam & Epic Save',
      },
      instruction: {
        ar: 'اضغط زر كاميرا الكرة لمتابعة التسديدة ثم انطلق بالنيترو للتصدي!',
        en: 'Toggle Ball Cam to lock onto the incoming shot, then boost to save it!',
      },
      hint: { ar: 'كاميرا الكرة', en: 'Ball Cam' },
    },
    {
      action: 'jump',
      title: {
        ar: '4/5 · الطيران والضربة الهوائية',
        en: '4/5 · Aerial Flight & Strike',
      },
      instruction: {
        ar: 'اقفز، ثم اسحب للخلف/للأسفل (عصا التوجيه للأسفل أو زر S / ↓) لرفع مقدمة السيارة للأعلى واضغط النيترو للطيران!',
        en: 'Jump, pull BACK/DOWN (stick down / S / ↓) to lift your nose upward, and hold Boost to fly and score!',
      },
      hint: { ar: 'قفز + رفع المقدمة للخلف + نيترو', en: 'Jump + Pull Back + Boost' },
    },
    {
      action: 'jump',
      title: {
        ar: '5/5 · تعديل السيارة عند الانقلاب',
        en: '5/5 · Upside-Down Recovery',
      },
      instruction: {
        ar: 'سيارتك مقلوبة على ظهرها! اضغط زر القفز الآن لتتجلس فوراً على عجلاتها ثم سدد الكرة!',
        en: 'Your car is upside down! Press JUMP now to flip right onto your wheels, then score!',
      },
      hint: { ar: 'قفز لتعديل السيارة', en: 'Press Jump to Flip Upright' },
    },
  ];

  const emitOnboardingStep = (completed = false) => {
    const spec = ONBOARDING_SCRIPT[Math.min(onboardingStepIdx, ONBOARDING_SCRIPT.length - 1)];
    const langKey = activeLang === 'en' ? 'en' : 'ar';
    const stepFlash = onboardingActive && !completed && onboardingStepFlashTimer > 0;
    const isCue = onboardingActive && !completed && onboardingDoneHold <= 0 && !stepFlash && onboardingPhase === 'cue';

    // Dynamic sub-step button highlight & prompt text
    let reqAction: OnboardingStepInfo['requiredAction'] = spec.action;
    let instructionText = spec.instruction[langKey];
    let hintText = spec.hint[langKey];
    let waiting = isCue;

    if (onboardingStepIdx === 0 && !completed && !stepFlash) {
      if (obCheckpointsHit[0] && obCheckpointsHit[1]) {
        reqAction = 'boost';
        waiting = true;
        instructionText =
          langKey === 'en'
            ? 'Hold BOOST and smash the stationary ball into the open Orange goal!'
            : 'اضغط النيترو بقوة وأسكن الكرة داخل المرمى البرتقالي المفتوح!';
        hintText = langKey === 'en' ? 'Hold Boost' : 'نيترو (Boost)';
      } else {
        waiting = true;
      }
    } else if (onboardingStepIdx === 2 && !completed && !stepFlash) {
      if (!onboardingBallCamSeen) {
        reqAction = 'ballCam';
        waiting = true;
      } else {
        reqAction = 'save';
        waiting = true;
        instructionText =
          langKey === 'en'
            ? 'Ball Cam locked! Boost across the goal line and SAVE the shot!'
            : 'تم القفل على الكرة! اندفع بالنيترو وتصدَّ للكرة قبل خط المرمى!';
        hintText = langKey === 'en' ? 'Boost + Jump' : 'نيترو + قفز';
      }
    } else if (onboardingStepIdx === 4 && !completed && !stepFlash) {
      if (!onboardingTurtleRecovered) {
        reqAction = 'jump';
        waiting = true;
      } else {
        reqAction = 'boost';
        waiting = true;
        instructionText =
          langKey === 'en'
            ? 'Back on your wheels! Now boost into the ball and smash it into the goal!'
            : 'ممتاز! عادت سيارتك على عجلاتها — الآن اندفع بالنيترو وأسكن الكرة المرمى!';
        hintText = langKey === 'en' ? 'Hold Boost' : 'نيترو + تسديد';
      }
    }

    options?.onOnboardingChange?.({
      active: onboardingActive,
      stepIndex: onboardingStepIdx,
      totalSteps: ONBOARDING_SCRIPT.length,
      title: spec.title[langKey],
      instruction: instructionText,
      actionHint: hintText,
      requiredAction: reqAction,
      steerDirection: spec.steerDirection,
      waitingForAction: waiting,
      inSlowMoCue: isCue,
      stepCompletedFlash: stepFlash,
      completed,
    });
  };

  const triggerOnboardingRequiredAction = () => {
    if (!onboardingActive || onboardingPhase !== 'cue' || onboardingDoneHold > 0 || onboardingStepFlashTimer > 0) {
      return;
    }
    // Stage 3 stays paused/slow-mo until player toggles Ball Cam ON
    if (onboardingStepIdx === 2 && !onboardingBallCamSeen) {
      return;
    }
    onboardingPhase = 'payoff';
    onboardingPayoffTimer = 0;
    onboardingTimeScale = 1.0;
    camera.fov = BASE_FOV;
    camera.updateProjectionMatrix();
    emitOnboardingStep(false);
  };

  const setupOnboardingStepPose = (idx: number) => {
    onboardingStepIdx = idx;
    onboardingBallTouched = false;
    onboardingSaveTriggered = false;
    onboardingSteerSeen = false;
    onboardingBoostSeen = false;
    onboardingJumpSeen = false;
    onboardingFlipSeen = false;
    onboardingBallCamSeen = false;
    onboardingTurtleRecovered = false;
    onboardingSteerChoice = -1;
    onboardingStepFlashTimer = 0;
    onboardingStepElapsed = 0;
    obCheckpointsHit[0] = false;
    obCheckpointsHit[1] = false;
    onboardingPhase = 'cue';
    onboardingPayoffTimer = 0;
    onboardingTimeScale = idx === 2 ? 0.14 : idx === 4 ? 0.36 : 0.45;

    for (const c of carSlots) {
      c.clearInputs();
    }
    hideAllOnboardingRings();
    syncInactiveSlotVisibility();

    if (idx === 0) {
      // Stage 1: Driving & Boost — 2 glowing checkpoint rings across boost pad into stationary ball
      camRigP1.ballCam = false;
      options?.onBallCamChange?.(1, false);
      const ballZ = Math.min(18.0, ARENA.HALF_L - 18.0);
      ballSystem.setState(0, BALL_RADIUS, ballZ, 0, 0, 0);
      carSlots[0].setSpawnPose(3.2, 0, -18.5, -0.32, 0, 0.94);
      carSlots[0].reset();
      carSlots[0].setBoostAmount(45);
      obCheckpointCoords[0] = { x: -3.6, z: -8.0 };
      obCheckpointCoords[1] = { x: 0.0, z: 3.0 };
      for (let i = 0; i < 2; i++) {
        onboardingCheckpointRings[i].position.set(obCheckpointCoords[i].x, 1.45, obCheckpointCoords[i].z);
        onboardingCheckpointRings[i].scale.setScalar(1);
        onboardingCheckpointRings[i].visible = true;
        obCheckpointMats[i].color.setHex(i === 0 ? 0x38bdf8 : 0xf59e0b);
        obCheckpointMats[i].opacity = 0.9;
      }
      obGuideMat.color.setHex(0x38bdf8);
    } else if (idx === 1) {
      // Stage 2: Jump & Flip Shot — bouncing/slightly airborne ball toward open Orange goal
      camRigP1.ballCam = true;
      options?.onBallCamChange?.(1, true);
      const ballZ = Math.min(20.0, ARENA.HALF_L - 16.5);
      ballSystem.setState(0, 1.7, ballZ, 0, 3.6, 1.0);
      carSlots[0].setSpawnPose(0, 0, ballZ - 14.5, 0, 0, 1);
      carSlots[0].reset();
      carSlots[0].setBoostAmount(100);
      obGuideMat.color.setHex(0xa855f7);
    } else if (idx === 2) {
      // Stage 3: Ball Cam & Epic Save — start with Ball Cam OFF, highlight toggle, then save incoming shot!
      camRigP1.ballCam = false;
      options?.onBallCamChange?.(1, false);
      const blueZ = -ARENA.HALF_L;
      ballSystem.setState(4.2, 1.55, blueZ + 27.5, -2.2, 2.0, -14.2);
      carSlots[0].setSpawnPose(-7.0, 0, blueZ + 8.5, 0.35, 0, -0.94);
      carSlots[0].reset();
      carSlots[0].setBoostAmount(100);
      carSlots[4].setSpawnPose(6.2, 0, blueZ + 32.0, -0.25, 0, -0.97);
      carSlots[4].reset();
      carSlots[4].setBoostAmount(60);
      obGuideMat.color.setHex(0xf43f5e);
    } else if (idx === 3) {
      // Stage 4: Aerial Strike — high floating ball inside glowing vertical target ring
      camRigP1.ballCam = true;
      options?.onBallCamChange?.(1, true);
      const ballZ = Math.max(12.0, ARENA.HALF_L - 11.5);
      ballSystem.setState(0, 4.35, ballZ, 0, 0, 0);
      carSlots[0].setSpawnPose(0, 0, ballZ - 17.5, 0, 0, 1);
      carSlots[0].reset();
      carSlots[0].setBoostAmount(100);
      onboardingAerialRing.position.set(0, 4.35, ballZ);
      onboardingAerialRing.visible = true;
      obGuideMat.color.setHex(0x22d3ee);
    } else {
      // Stage 5: Upside-Down Recovery — spawn car on its roof facing Orange goal with ball ahead!
      camRigP1.ballCam = true;
      options?.onBallCamChange?.(1, true);
      const ballZ = Math.max(10.0, ARENA.HALF_L - 14.5);
      ballSystem.setState(0, BALL_RADIUS, ballZ, 0, 0, 0);
      if (carSlots[0].setUpsideDownPose) {
        carSlots[0].setUpsideDownPose(0, ballZ - 11.5, 0, 0, 1);
      } else {
        carSlots[0].setSpawnPose(0, 0, ballZ - 11.5, 0, 0, 1);
        carSlots[0].reset();
      }
      carSlots[0].setBoostAmount(100);
      obGuideMat.color.setHex(0xfbbf24);
    }

    ballSystem.setVisible(true);
    resetCamRig(camRigP1, carSlots[0]);
    emitOnboardingStep(false);
  };

  const updateOnboardingDirector = (rawDt: number) => {
    if (!onboardingActive) {
      hideAllOnboardingRings();
      return;
    }

    ballSystem.getPosition(_ballPos);
    carSlots[0].getPose(_carPos, _carFwd, _carUpVec);
    const showGuide = onboardingDoneHold <= 0 && onboardingStepFlashTimer <= 0;
    onboardingGuideRing.visible = showGuide;
    if (showGuide) {
      onboardingGuideRing.position.set(_ballPos.x, 0.1, _ballPos.z);
      const pulse = 1.0 + Math.sin(onboardingStepElapsed * 6.5) * 0.14 + Math.min(0.8, _ballPos.y * 0.12);
      onboardingGuideRing.scale.setScalar(pulse);
      obGuideMat.opacity = 0.55 + Math.sin(onboardingStepElapsed * 6.5) * 0.25;
    }

    // Stage 1: Animate & detect 3D glowing checkpoint rings
    if (onboardingStepIdx === 0 && showGuide) {
      for (let i = 0; i < 2; i++) {
        const ring = onboardingCheckpointRings[i];
        if (obCheckpointsHit[i]) {
          ring.visible = false;
          continue;
        }
        ring.visible = true;
        const p = 1.0 + Math.sin(onboardingStepElapsed * 5.2 + i * 1.4) * 0.08;
        ring.scale.setScalar(p);
        const dx = _carPos.x - obCheckpointCoords[i].x;
        const dz = _carPos.z - obCheckpointCoords[i].z;
        if (dx * dx + dz * dz <= 3.6 * 3.6) {
          obCheckpointsHit[i] = true;
          ring.visible = false;
          carSlots[0].setBoostAmount(100);
          triggerBumpSparks(obCheckpointCoords[i].x, 1.3, obCheckpointCoords[i].z, 22);
          emitOnboardingStep(false);
        }
      }
    } else {
      for (const r of onboardingCheckpointRings) r.visible = false;
    }

    // Stage 4: Pulse vertical aerial target ring & hover ball gently until player touches it
    if (onboardingStepIdx === 3 && showGuide) {
      if (!onboardingBallTouched) {
        const hoverY = 4.35 + Math.sin(onboardingStepElapsed * 2.4) * 0.22;
        const targetZ = Math.max(12.0, ARENA.HALF_L - 11.5);
        ballSystem.setState(0, hoverY, targetZ, 0, 0, 0);
        carSlots[0].setBoostAmount(100);
        onboardingAerialRing.position.set(0, hoverY, targetZ);
        onboardingAerialRing.visible = true;
        onboardingAerialRing.rotation.z = onboardingStepElapsed * 1.25;
        const s = 1.0 + Math.sin(onboardingStepElapsed * 5.5) * 0.08;
        onboardingAerialRing.scale.setScalar(s);
      } else {
        onboardingAerialRing.visible = false;
      }
    } else {
      onboardingAerialRing.visible = false;
    }

    // Stage 5: Detect when car successfully recovers upright onto wheels after jumping from upside-down!
    if (onboardingStepIdx === 4 && showGuide && !onboardingTurtleRecovered && _carUpVec.y >= 0.72) {
      onboardingTurtleRecovered = true;
      triggerBumpSparks(_carPos.x, 0.7, _carPos.z, 20);
      emitOnboardingStep(false);
    }

    if (onboardingDoneHold > 0) {
      onboardingDoneHold -= rawDt;
      const goalScale = onboardingDoneHold > 1.7 ? 0.34 : 1.0;
      onboardingTimeScale = THREE.MathUtils.damp(onboardingTimeScale, goalScale, 10.0, rawDt);
      if (onboardingDoneHold <= 0) {
        onboardingDoneHold = 0;
        onboardingActive = false;
        hideAllOnboardingRings();
        onboardingTimeScale = 1.0;
        syncInactiveSlotVisibility();
        for (const b of aiBrains) b.setDifficulty(activeDifficulty);
        emitOnboardingStep(true);
      }
      return;
    }

    if (onboardingStepFlashTimer > 0) {
      onboardingPhase = 'flash';
      // Slow-motion celebration right after completing each drill!
      const flashScale = onboardingStepFlashTimer > 1.22 ? 0.34 : 1.0;
      onboardingTimeScale = THREE.MathUtils.damp(onboardingTimeScale, flashScale, 12.0, rawDt);
      onboardingStepFlashTimer -= rawDt;
      if (onboardingStepFlashTimer <= 0) {
        onboardingStepFlashTimer = 0;
        onboardingTimeScale = 1.0;
        if (onboardingStepIdx < ONBOARDING_SCRIPT.length - 1) {
          setupOnboardingStepPose(onboardingStepIdx + 1);
        }
      }
      return;
    }

    onboardingStepElapsed += rawDt;

    if (onboardingPhase === 'cue') {
      if (onboardingStepIdx === 2 && !onboardingBallCamSeen) {
        // Hold super-slow-mo while highlighting Ball Cam toggle button until player presses it
        onboardingTimeScale = 0.08;
        if (_ballPos.z < -ARENA.HALF_L + 20.0) {
          ballSystem.setState(4.2, 1.55, -ARENA.HALF_L + 27.5, -2.2, 2.0, -14.2);
        }
        return;
      }
      onboardingTimeScale = onboardingStepIdx === 4 ? 0.36 : 0.45;
      if (onboardingStepIdx === 1 && onboardingStepElapsed > 1.1) {
        triggerOnboardingRequiredAction();
      }
      return;
    }

    if (onboardingPhase === 'payoff') {
      onboardingTimeScale = 1.0;
      onboardingPayoffTimer += rawDt;

      if (onboardingStepIdx === 2 && !onboardingSaveTriggered && onboardingPayoffTimer > 7.5) {
        setupOnboardingStepPose(2);
      } else if (onboardingStepIdx !== 2 && onboardingPayoffTimer > 18.0) {
        setupOnboardingStepPose(onboardingStepIdx);
      }
    }
  };

  const updateOnboardingAiInputs = (_stepDt: number) => {
    if (!isSlotActive(4)) return;
    carSlots[4].setVirtualInput({
      throttle: 0,
      steer: 0,
      jump: false,
      boost: false,
      drift: false,
      rollLeft: false,
      rollRight: false,
    });
  };

  const updateOnboardingProgress = (enteredGoal: 'blue' | 'orange' | null) => {
    if (!onboardingActive || onboardingDoneHold > 0) return;

    if (onboardingStepIdx === 2) {
      if (enteredGoal === 'blue') {
        setupOnboardingStepPose(2);
      }
      return;
    }

    if (enteredGoal === 'orange' && onboardingBallTouched && onboardingStepFlashTimer <= 0) {
      ballSystem.getPosition(_ballPos);
      const obExp = getSlotExplosion(0);
      goalExplosion.trigger('blue', _ballPos, obExp, getSlotSkyText(0));
      goalFovPunch = obExp === 'classic' ? 9.5 : 12.0;
      crowdSystem.setMood('hype');
      crowdSystem.triggerWave();
      options?.onGoalScored?.('blue', obExp, getSlotDisplayName(0));

      if (onboardingStepIdx >= ONBOARDING_SCRIPT.length - 1) {
        fireMatchEvent(
          'blue',
          'shot',
          activeLang === 'en' ? 'TRAINING COMPLETE! ★★★' : 'أنهيت التدريب بنجاح! ★★★',
          getSlotDisplayName(0),
          true
        );
        onboardingDoneHold = 2.6;
        emitOnboardingStep(false);
      } else {
        onboardingStepFlashTimer = 1.95;
        emitOnboardingStep(false);
      }
    } else if (enteredGoal === 'blue' && onboardingStepFlashTimer <= 0) {
      setupOnboardingStepPose(onboardingStepIdx);
    }
  };

  let disposed = false;
  let frameId = 0;
  let loopScheduled = false;
  let simClockSec = 0;
  let physicsSimClockSec = 0;
  // High-precision 120Hz physics step (90Hz on low/nokia) halves collision tunneling & ball-car overlap jitter
  const getFixedPhysicsDt = () =>
    activeQuality === 'nokia' || activeQuality === 'low' ? 1 / 90 : 1 / 120;
  let physicsAccum = 0;
  let aiAccum = 0;
  let replaySampleAccum = 0;
  const clock = new THREE.Clock();

  function cancelScheduledFrame() {
    loopScheduled = false;
    if (frameId) {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      frameId = 0;
    }
  }

  function scheduleNextFrame() {
    if (disposed || loopScheduled) return;
    loopScheduled = true;
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext | null;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function stepFixedPhysics(stepDt: number) {
    physicsSimClockSec += stepDt;
    // 1. Kickoff countdown cadence (pro broadcast intro on initial match start, snappy 1.65s after goals)
    if (kickoffTimer > 0) {
      kickoffTimer = Math.max(0, kickoffTimer - stepDt);
      if (matchIntroActive) {
        if (kickoffTimer > 2.25) {
          emitKickoffStep(null);
        } else if (kickoffTimer > 1.5) {
          emitKickoffStep(3);
        } else if (kickoffTimer > 0.75) {
          emitKickoffStep(2);
        } else if (kickoffTimer > 0) {
          emitKickoffStep(1);
        } else {
          matchIntroActive = false;
          goBannerTimer = 0.68;
          emitKickoffStep('go');
          syncJumbotronScore();
        }
      } else if (kickoffTimer > 1.1) {
        emitKickoffStep(3);
      } else if (kickoffTimer > 0.55) {
        emitKickoffStep(2);
      } else if (kickoffTimer > 0) {
        emitKickoffStep(1);
      } else {
        goBannerTimer = 0.65;
        emitKickoffStep('go');
      }
    } else if (goBannerTimer > 0) {
      goBannerTimer = Math.max(0, goBannerTimer - stepDt);
      if (goBannerTimer <= 0) {
        emitKickoffStep(null);
      }
    }

    if (shotCooldown > 0) shotCooldown = Math.max(0, shotCooldown - stepDt);
    if (saveCooldown > 0) saveCooldown = Math.max(0, saveCooldown - stepDt);
    if (nearGoalCheerCooldown > 0) nearGoalCheerCooldown = Math.max(0, nearGoalCheerCooldown - stepDt);

    const controlsLocked = kickoffTimer > 0 || replayActive || matchPhase === 'ended';

    ballSystem.getPosition(_ballPos);
    ballSystem.getVelocity(_ballVel);
    ballSystem.getSpin(_ballSpin);

    // Reactive Crowd Threat Detection (crowd behind threatened goal stands & cheers!)
    if (!replayActive && celebrationTimer <= 0 && kickoffTimer <= 0 && matchPhase !== 'ended') {
      const distBlueGoal = Math.abs(-ARENA.HALF_L - _ballPos.z);
      const distOrangeGoal = Math.abs(ARENA.HALF_L - _ballPos.z);
      let threatIntensity = 0;
      let threatSide: 'blue' | 'orange' | null = null;
      if (distBlueGoal < 24 && Math.abs(_ballPos.x) < 22) {
        const prox = 1 - distBlueGoal / 24;
        const speedToward = Math.max(0, -_ballVel.z) / 22;
        threatIntensity = Math.min(1, prox * 0.72 + speedToward * 0.45);
        threatSide = 'blue';
      } else if (distOrangeGoal < 24 && Math.abs(_ballPos.x) < 22) {
        const prox = 1 - distOrangeGoal / 24;
        const speedToward = Math.max(0, _ballVel.z) / 22;
        threatIntensity = Math.min(1, prox * 0.72 + speedToward * 0.45);
        threatSide = 'orange';
      }
      crowdSystem.setGoalThreat(threatIntensity, threatSide);
      if (threatIntensity > 0.52 && nearGoalCheerCooldown <= 0) {
        nearGoalCheerCooldown = 2.4;
        options?.onNearGoalCheer?.(threatIntensity);
        if (lanRole === 'host') {
          lanClient?.sendMatchEvent({ kind: 'cheer', val: threatIntensity });
        }
      }
    } else {
      crowdSystem.setGoalThreat(0, null);
    }

    // 2. Match Clock & Overtime / Zero-Second Rule (skipped in Free Play)
    if (overtimeBannerTimer > 0) {
      overtimeBannerTimer = Math.max(0, overtimeBannerTimer - stepDt);
    }
    if (activeGameMode === 'freeplay') {
      // Infinite boost in Free Play — always locked at 100%
      carSlots[0].setBoostAmount(100);
    } else if (onboardingActive) {
      if (carSlots[0].getBoost() < 100) {
        carSlots[0].addBoost(75 * stepDt);
      }
      if (onboardingStepIdx === 2 && carSlots[4].getBoost() < 100) {
        carSlots[4].addBoost(30 * stepDt);
      }
    } else if (matchPhase !== 'ended' && !replayActive && kickoffTimer <= 0 && celebrationTimer <= 0) {
      if (matchPhase === 'playing') {
        if (!zeroSecondActive) {
          const clockRate = timeRemainingSec > 0 && timeRemainingSec <= 1.0 ? 0.58 : 1.0;
          timeRemainingSec = Math.max(0, timeRemainingSec - stepDt * clockRate);
          if (timeRemainingSec > 0 && timeRemainingSec <= 10) {
            const secCeil = Math.ceil(Math.max(0, timeRemainingSec - 1e-5));
            if (secCeil !== lastTickBeepSec && secCeil >= 1 && secCeil <= 10) {
              lastTickBeepSec = secCeil;
              crowdSystem.triggerCountdownPulse(secCeil);
              options?.onClockTick?.(secCeil);
              if (lanRole === 'host') lanClient?.sendMatchEvent({ kind: 'clock', val: secCeil });
            }
          }
          if (timeRemainingSec <= 0) {
            zeroSecondActive = true;
          }
        }
        const ballSettledAtZero =
          _ballPos.y <= BALL_RADIUS + 0.14 ||
          (_ballPos.y <= BALL_RADIUS + 0.24 && Math.abs(_ballVel.y) < 1.25);
        if (zeroSecondActive && ballSettledAtZero) {
          if (blueScore !== orangeScore) {
            endMatch(blueScore > orangeScore ? 'blue' : 'orange');
          } else {
            enterOvertime();
          }
        }
      } else if (matchPhase === 'overtime') {
        overtimeElapsedSec += stepDt;
      }
    }
    emitMatchState(false);

    if (replayActive) {
      return;
    }

    // 3. Previous states are already snapshotted by the fixed-timestep caller loop before stepFixedPhysics.

    // 4. Remote Guest Inputs & Car Kinematics across all active slots (AI runs decoupled in runAiStep)
    if (!onboardingActive && lanRole === 'host') {
      const inputNowMs = performance.now();
      for (let i = 0; i < 8; i++) {
        if (!isSlotActive(i)) continue;
        const slotMeta = lanSlots[i];
        const car = carSlots[i];
        if (slotMeta && !slotMeta.isBot && slotMeta.playerId) {
          if (slotMeta.playerId === lanMyClientId || lanMySlot === i) {
            // Driven by Host local keyboard/gamepad/virtual inputs directly
          } else {
            const gInp = lanSlotInputs[i];
            if (gInp) {
              const inputAgeMs = inputNowMs - lanSlotInputAt[i];
              if (inputAgeMs > 1250) {
                car.clearInputs();
              } else if (inputAgeMs > 720) {
                const decay = Math.max(0, 1 - (inputAgeMs - 720) / 530);
                car.setVirtualInput({
                  throttle: gInp.throttle * decay,
                  steer: gInp.steer * decay,
                  dodgePitch: gInp.dodgePitch,
                  jump: false,
                  boost: false,
                  drift: false,
                  rollLeft: false,
                  rollRight: false,
                });
              } else {
                car.setVirtualInput({
                  throttle: gInp.throttle,
                  steer: gInp.steer,
                  dodgePitch: gInp.dodgePitch,
                  jump: gInp.jumpHeld,
                  boost: gInp.boost,
                  drift: Boolean(gInp.drift),
                  rollLeft: Boolean(gInp.rollLeft),
                  rollRight: Boolean(gInp.rollRight),
                });
                car.triggerJumpSeq(gInp.jumpSeq);
              }
            } else {
              car.clearInputs();
            }
          }
        } else if (!lanBotEnabled) {
          car.clearInputs();
        }
      }
    }

    for (let i = 0; i < 8; i++) {
      if (!isSlotActive(i)) continue;
      slotHuds[i] = carSlots[i].update(stepDt, controlsLocked);
    }
    if (activeGameMode === 'freeplay') {
      carSlots[0].setBoostAmount(100);
      slotHuds[0].boost = 100;
    }
    hudP1 = lanRole === 'host' && lanMySlot !== null ? slotHuds[lanMySlot] : slotHuds[0];
    hudP2 = slotHuds[4];

    carSlots[0].getPose(_carPos, _carFwd, _carUp);
    carSlots[4].getPose(_aiPos, _aiFwd, _aiUp);

    // 5. Boost Pads Collection across all active cars
    boostPadsSystem.stepTimers(stepDt, simClockSec);
    for (let i = 0; i < 8; i++) {
      if (!isSlotActive(i) || carSlots[i].isDemolished()) continue;
      carSlots[i].getPose(_demoOrigin, _aiFwd);
      const pickup = boostPadsSystem.tryCollect(
        _demoOrigin.x,
        _demoOrigin.y,
        _demoOrigin.z,
        carSlots[i].getBoost(),
        _aiFwd.x,
        _aiFwd.z
      );
      if (pickup) {
        carSlots[i].addBoost(pickup.amountAdded);
        slotHuds[i].boost = Math.round(carSlots[i].getBoost() * 10) / 10;
        const isLocalEar =
          (lanRole === null && (i === 0 || (activeGameMode === '2p' && i === 4))) ||
          (lanRole === 'host' && i === lanMySlot);
        if (isLocalEar) {
          options?.onBoostPickup?.(pickup.isBig);
        }
        if (lanRole === 'host') {
          lanClient?.sendMatchEvent({ kind: 'pickup', flag: pickup.isBig, scorerSlot: i });
        }
      }
    }
    hudP1 = lanRole === 'host' && lanMySlot !== null ? slotHuds[lanMySlot] : slotHuds[0];
    hudP2 = slotHuds[4];

    if (matchPhase === 'ended') {
      return;
    }

    // 6. Full 3D OBB Car-vs-Car Collision, Physical Bump & Supersonic (>0.5s) Demolition
    for (let k = 0; k < 64; k++) {
      if (carBumpCooldown[k] > 0) carBumpCooldown[k] = Math.max(0, carBumpCooldown[k] - stepDt);
    }

    _activeColCars.length = 0;
    _activeColSlotMap.length = 0;
    for (let i = 0; i < 8; i++) {
      if (!isSlotActive(i)) continue;
      carSlots[i].getCollisionState(_colStates[i]);
      _activeColCars.push(_colStates[i]);
      _activeColSlotMap.push(i);
    }

    for (let aIdx = 0; aIdx < _activeColSlotMap.length; aIdx++) {
      const i = _activeColSlotMap[aIdx];
      for (let bIdx = aIdx + 1; bIdx < _activeColSlotMap.length; bIdx++) {
        const j = _activeColSlotMap[bIdx];
        const teamA: 'blue' | 'orange' = i < 4 ? 'blue' : 'orange';
        const teamB: 'blue' | 'orange' = j < 4 ? 'blue' : 'orange';
        const opposing = teamA !== teamB;
        const pairKey = i * 8 + j;
        const canApplyBump = carBumpCooldown[pairKey] <= 0;

        const carHit = resolveCarVsCarObb(
          carSlots[i],
          _colStates[i],
          carSlots[j],
          _colStates[j],
          opposing,
          canApplyBump
        );
        if (!carHit.collided) continue;

        if (opposing && carHit.demolishedBy === 'a') {
          const respX = (_colStates[j].x >= 0 ? 1 : -1) * Math.min(ARENA.HALF_W - 7.5, Math.max(10, ARENA.HALF_W * 0.56));
          const respZ = (teamB === 'orange' ? 1 : -1) * Math.min(ARENA.HALF_L - 8.5, Math.max(12, ARENA.HALF_L * 0.62));
          carSlots[j].demolish(respX, respZ);
          _demoOrigin.set(_colStates[j].x, _colStates[j].y + 0.35, _colStates[j].z);
          goalExplosion.trigger(teamA, _demoOrigin, 'classic', undefined, true);
          spawnBoomText(_demoOrigin.x, _demoOrigin.y + 0.75, _demoOrigin.z);
          triggerBumpSparks(carHit.contactX, carHit.contactY, carHit.contactZ, 26);
          slotStats[i].demos += 1;
          slotStats[i].points += 150;
          if (teamA === 'blue') {
            blueDemos += 1;
            bluePoints += 150;
          } else {
            orangeDemos += 1;
            orangePoints += 150;
          }
          fireMatchEvent(teamA, 'demo', 'تفجير خارق! +150');
          emitStats();
          options?.onDemolition?.(teamA);
          if (lanRole === 'host') {
            lanClient?.sendMatchEvent({
              kind: 'demo',
              team: teamA,
              x: _demoOrigin.x,
              y: _demoOrigin.y + 0.75,
              z: _demoOrigin.z,
            });
          }
        } else if (opposing && carHit.demolishedBy === 'b') {
          const respX = (_colStates[i].x >= 0 ? 1 : -1) * Math.min(ARENA.HALF_W - 7.5, Math.max(10, ARENA.HALF_W * 0.56));
          const respZ = (teamA === 'orange' ? 1 : -1) * Math.min(ARENA.HALF_L - 8.5, Math.max(12, ARENA.HALF_L * 0.62));
          carSlots[i].demolish(respX, respZ);
          _demoOrigin.set(_colStates[i].x, _colStates[i].y + 0.35, _colStates[i].z);
          goalExplosion.trigger(teamB, _demoOrigin, 'classic', undefined, true);
          spawnBoomText(_demoOrigin.x, _demoOrigin.y + 0.75, _demoOrigin.z);
          triggerBumpSparks(carHit.contactX, carHit.contactY, carHit.contactZ, 26);
          slotStats[j].demos += 1;
          slotStats[j].points += 150;
          if (teamB === 'blue') {
            blueDemos += 1;
            bluePoints += 150;
          } else {
            orangeDemos += 1;
            orangePoints += 150;
          }
          fireMatchEvent(teamB, 'demo', 'تفجير خارق! +150');
          emitStats();
          options?.onDemolition?.(teamB);
          if (lanRole === 'host') {
            lanClient?.sendMatchEvent({
              kind: 'demo',
              team: teamB,
              x: _demoOrigin.x,
              y: _demoOrigin.y + 0.75,
              z: _demoOrigin.z,
            });
          }
        } else if (carHit.bumped) {
          carBumpCooldown[pairKey] = 0.14;
          triggerBumpSparks(carHit.contactX, carHit.contactY, carHit.contactZ, carHit.relSpeed);
          const imp = THREE.MathUtils.clamp(carHit.relSpeed / 16, 0.25, 0.92);
          options?.onCarBump?.(imp);
          if (lanRole === 'host' && imp > 0.25) {
            lanClient?.sendMatchEvent({
              kind: 'impact',
              val: imp,
              x: carHit.contactX,
              y: carHit.contactY,
              z: carHit.contactZ,
            });
          }
        }
      }
    }

    if (celebrationTimer > 0) {
      if (singularityPullTimer > 0) {
        singularityPullTimer = Math.max(0, singularityPullTimer - stepDt);
        const zFocal = _goalFocus.z * 0.94;
        const centerY = Math.max(1.8, _goalFocus.y);

        // Phase 1 (0..0.8s): Pull nearby active cars inward toward the black hole center
        for (let i = 0; i < 8; i++) {
          if (!isSlotActive(i) || carSlots[i].isDemolished()) continue;
          carSlots[i].getPose(_demoOrigin, _aiFwd);
          const dx = _goalFocus.x - _demoOrigin.x;
          const dy = centerY - _demoOrigin.y;
          const dz = zFocal - _demoOrigin.z;
          const dist = Math.hypot(dx, dy, dz) || 0.01;
          if (dist < 56.0) {
            const falloff = Math.pow(1 - dist / 56.0, 1.15);
            const pullAcc = (22.0 + 38.0 * falloff) * stepDt;
            const inv = 1 / dist;
            const swirlX = -dz * inv * 6.5 * stepDt;
            const swirlZ = dx * inv * 6.5 * stepDt;
            carSlots[i].applyCarBump(
              dx * inv * pullAcc + swirlX,
              Math.max(0, dy * inv * pullAcc + 3.2 * falloff * stepDt),
              dz * inv * pullAcc + swirlZ
            );
            if (dist < 2.6) {
              carSlots[i].applyImpactDamping(0.84);
            }
          }
        }

        // Pull the ball visibly straight into the Singularity black sphere core
        ballSystem.getPosition(_ballPos);
        const pullLerp = 1 - Math.exp(-7.5 * stepDt);
        const nx = THREE.MathUtils.lerp(_ballPos.x, _goalFocus.x, pullLerp);
        const ny = THREE.MathUtils.lerp(_ballPos.y, centerY + 0.6, pullLerp);
        const nz = THREE.MathUtils.lerp(_ballPos.z, zFocal, pullLerp);
        ballSystem.setState(nx, ny, nz, 0, 0, 0);

        if (singularityPullTimer <= 0) {
          // Phase 2 (>= 0.8s): Reverse cosmic explosion blasting everyone violently outward!
          ballSystem.setVisible(false);
          goalFovPunch = 15.5;
          applyGoalOutwardBlast(_goalFocus, singularityOutZ, 1.32);
        }
      }
      if (postGoalRecordTimer > 0) {
        postGoalRecordTimer = Math.max(0, postGoalRecordTimer - stepDt);
        replayRecorder.pushFrame(
          stepDt,
          (carsOut) => {
            for (let i = 0; i < 8; i++) {
              if (activeSlotMask[i]) carSlots[i].writeReplayPose(carsOut[i]);
            }
          },
          (bOut) => {
            ballSystem.writeReplayPose(bOut, lastTouchTeam);
            bOut.vx = 0;
            bOut.vy = 0;
            bOut.vz = 0;
            if (singularityPullTimer <= 0) {
              bOut.x = _goalFocus.x;
              bOut.y = _goalFocus.y;
              bOut.z = _goalFocus.z;
            }
          },
          replayScorerSlot
        );
      }
      return;
    }

    // 7. Fixed-Timestep 3D Two-Body Ball Physics + Shots / Saves Stats
    const ballRes = ballSystem.update(
      stepDt,
      _activeColCars,
      (localCarIdx, dvx, dvy, dvz, nudgeX, nudgeY, nudgeZ) => {
        const slotIdx = _activeColSlotMap[localCarIdx];
        if (slotIdx === undefined) return;
        if (nudgeX !== 0 || nudgeY !== 0 || nudgeZ !== 0) {
          carSlots[slotIdx].nudgePosition(nudgeX, nudgeY, nudgeZ);
        }
        if (dvx !== 0 || dvy !== 0 || dvz !== 0) {
          carSlots[slotIdx].applyCarBump(dvx, dvy, dvz);
        }
      }
    );

    if (ballRes.wallImpact) {
      arenaSystem.triggerWallRipple(
        ballRes.wallImpact.x,
        ballRes.wallImpact.y,
        ballRes.wallImpact.z,
        ballRes.wallImpact.strength,
        lastTouchTeam
      );
      if (lanRole === 'host' && ballRes.wallImpact.strength > 0.14) {
        lanClient?.sendMatchEvent({
          kind: 'wall',
          x: ballRes.wallImpact.x,
          y: ballRes.wallImpact.y,
          z: ballRes.wallImpact.z,
          val: ballRes.wallImpact.strength,
          team: lastTouchTeam ?? undefined,
        });
      }
    }

    if (ballRes.impactIntensity > 0.05) {
      options?.onBallImpact?.(ballRes.impactIntensity, ballRes.impactKind);
      if (lanRole === 'host' && ballRes.impactIntensity > 0.12) {
        ballSystem.getPosition(_ballPos);
        lanClient?.sendMatchEvent({
          kind: 'impact',
          val: ballRes.impactIntensity,
          x: _ballPos.x,
          y: _ballPos.y,
          z: _ballPos.z,
        });
      }
    }
    options?.onBallRoll?.(ballRes.rollingSpeed);

    let substepTouchTeam: 'blue' | 'orange' | null = null;
    if (ballRes.touchedCarIndex >= 0 && ballRes.touchedCarIndex < _activeColSlotMap.length) {
      const touchedSlot = _activeColSlotMap[ballRes.touchedCarIndex] as SlotIndex;
      const toucherTeam: 'blue' | 'orange' = touchedSlot < 4 ? 'blue' : 'orange';
      substepTouchTeam = toucherTeam;
      if (lastTouchTeam !== null && touchedSlot !== lastTouchSlot) {
        prevTouchSlot = lastTouchSlot;
        prevTouchTeam = lastTouchTeam;
        prevTouchTime = lastTouchTime;
      }
      lastTouchTeam = toucherTeam;
      ballSystem.setTouchTeam(toucherTeam);
      lastTouchSlot = touchedSlot;
      lastTouchTime = simClockSec;
      slotStats[touchedSlot].points += 2;
      if (toucherTeam === 'blue') bluePoints += 2;
      else orangePoints += 2;

      ballSystem.getPosition(_ballPos);
      ballSystem.getVelocity(_ballVel);

      if (shotTargetTeam === toucherTeam && saveCooldown <= 0) {
        const clearedAway =
          (toucherTeam === 'blue' && _ballVel.z > -2.2) ||
          (toucherTeam === 'orange' && _ballVel.z < 2.2);
        if (clearedAway) {
          saveCooldown = 1.8;
          shotTargetTeam = null;
          slotStats[touchedSlot].saves += 1;
          slotStats[touchedSlot].points += 75;
          if (toucherTeam === 'blue') {
            blueSaves += 1;
            bluePoints += 75;
          } else {
            orangeSaves += 1;
            orangePoints += 75;
          }
          const saverName = getCarNameplateLabel(touchedSlot) || getSlotDisplayName(touchedSlot);
          const isEpic = Math.hypot(_ballVel.x, _ballVel.y, _ballVel.z) > 13.5 || Math.abs(_ballPos.z) > ARENA.HALF_L - 4.8;
          fireMatchEvent(
            toucherTeam,
            'save',
            isEpic ? 'تصدي أسطوري! +75' : 'تصدي مهم! +75',
            saverName,
            isEpic
          );
          emitStats();
        }
      }

      if (shotCooldown <= 0) {
        const targetGoalZ = toucherTeam === 'blue' ? ARENA.HALF_L : -ARENA.HALF_L;
        const dzGoal = targetGoalZ - _ballPos.z;
        const speedTowardGoal = toucherTeam === 'blue' ? _ballVel.z : -_ballVel.z;
        if (speedTowardGoal > 10.5 && dzGoal * _ballVel.z > 0) {
          const eta = Math.abs(dzGoal) / speedTowardGoal;
          if (eta > 0.08 && eta < 2.15) {
            const predX = _ballPos.x + _ballVel.x * eta;
            const predY = _ballPos.y + _ballVel.y * eta + 0.5 * BALL_GRAVITY * eta * eta;
            if (Math.abs(predX) <= ARENA.GOAL_HALF_W + 1.2 && predY >= -0.5 && predY <= ARENA.GOAL_H + 1.4) {
              shotCooldown = 1.9;
              shotTargetTeam = toucherTeam === 'blue' ? 'orange' : 'blue';
              slotStats[touchedSlot].shots += 1;
              slotStats[touchedSlot].points += 50;
              if (toucherTeam === 'blue') {
                blueShots += 1;
                bluePoints += 50;
              } else {
                orangeShots += 1;
                orangePoints += 50;
              }
              fireMatchEvent(toucherTeam, 'shot', 'تسديدة على المرمى! +50');
              emitStats();
            }
          }
        }
      }
    }

    if (shotTargetTeam === 'blue' && _ballPos.z > -15) shotTargetTeam = null;
    if (shotTargetTeam === 'orange' && _ballPos.z < 15) shotTargetTeam = null;

    // 8. Record circular 7-second Replay Buffer frame at uniform cadence (or exact goal boundary)
    if (kickoffTimer <= 0) {
      replaySampleAccum += stepDt;
      if (replaySampleAccum >= 1 / 120 || Boolean(ballRes.enteredGoal)) {
        const sampleDt = Math.max(replaySampleAccum, 0.0001);
        replaySampleAccum = 0;
        replayRecorder.pushFrame(
          sampleDt,
          (carsOut) => {
            for (let i = 0; i < 8; i++) {
              if (activeSlotMask[i]) carSlots[i].writeReplayPose(carsOut[i]);
            }
          },
          (bOut) => ballSystem.writeReplayPose(bOut, lastTouchTeam),
          lastTouchSlot,
          substepTouchTeam
        );
      }
    }

    // 9. Goal Scoring & Celebration Trigger (keeps recording 1.5s post-goal for replay!)
    if (onboardingActive) {
      if (ballRes.touchedCarIndex === 0) {
        onboardingBallTouched = true;
        // Stage 4: give a clean empowering aerial tap toward goal if player hits it mid-air
        if (onboardingStepIdx === 3) {
          carSlots[0].getPose(_carPos, _carFwd);
          ballSystem.getPosition(_ballPos);
          ballSystem.getVelocity(_ballVel);
          if ((_carPos.y > 0.65 || slotHuds[0].airborne) && _ballVel.z > 2.0) {
            triggerBumpSparks(_ballPos.x, _ballPos.y, _ballPos.z, 26);
          }
        }
      }
      if (slotHuds[0].boosting) onboardingBoostSeen = true;
      if (slotHuds[0].airborne) onboardingJumpSeen = true;

      if (onboardingBallTouched && onboardingStepFlashTimer <= 0 && onboardingDoneHold <= 0) {
        ballSystem.getPosition(_ballPos);
        ballSystem.getVelocity(_ballVel);
        carSlots[0].getPose(_carPos, _carFwd);
        if (
          onboardingStepIdx === 2 &&
          !onboardingSaveTriggered &&
          (_ballVel.z > 1.2 || (Math.abs(_ballPos.x) > ARENA.GOAL_HALF_W + 2.2 && _ballPos.z > -ARENA.HALF_L + 1.2))
        ) {
          onboardingSaveTriggered = true;
          goalExplosion.trigger('blue', _carPos, 'classic', undefined, true);
          triggerBumpSparks(_ballPos.x, _ballPos.y, _ballPos.z, 30);
          crowdSystem.setMood('hype');
          crowdSystem.triggerWave();
          fireMatchEvent(
            'blue',
            'save',
            activeLang === 'en' ? 'EPIC SAVE!' : 'تصدي أسطوري!',
            getSlotDisplayName(0),
            true
          );
          onboardingStepFlashTimer = 1.95;
          emitOnboardingStep(false);
        }
        // Stages 1, 2, and 4 complete when the ball crosses into the Orange goal in updateOnboardingProgress!
      }
      updateOnboardingProgress(ballRes.enteredGoal);
      return;
    }

    if (ballRes.enteredGoal) {
      const scoringTeam: 'blue' | 'orange' = ballRes.enteredGoal === 'blue' ? 'orange' : 'blue';
      const scorerTeamMatchesTouch = (lastTouchSlot < 4 ? 'blue' : 'orange') === scoringTeam;
      const resolvedScorerSlot: SlotIndex = scorerTeamMatchesTouch
        ? lastTouchSlot
        : scoringTeam === 'blue'
          ? 0
          : 4;
      const explosionOwnerSlot: SlotIndex =
        lastTouchTime >= 0 ? lastTouchSlot : resolvedScorerSlot;
      const resolvedAssisterSlot: SlotIndex | null =
        prevTouchSlot !== null &&
        prevTouchSlot !== resolvedScorerSlot &&
        (prevTouchSlot < 4 ? 'blue' : 'orange') === scoringTeam &&
        prevTouchTeam === scoringTeam &&
        simClockSec - prevTouchTime <= 7.0
          ? prevTouchSlot
          : null;
      replayScorerSlot = resolvedScorerSlot;
      replayExplosionSlot = explosionOwnerSlot;
      replayScorerName = getSlotDisplayName(resolvedScorerSlot);
      replayAssisterSlot = resolvedAssisterSlot;
      replayAssisterName =
        resolvedAssisterSlot !== null ? getSlotDisplayName(resolvedAssisterSlot) : '';
      slotStats[resolvedScorerSlot].goals += 1;
      slotStats[resolvedScorerSlot].points += 200;

      if (resolvedAssisterSlot !== null) {
        slotStats[resolvedAssisterSlot].assists += 1;
        slotStats[resolvedAssisterSlot].points += 100;
        if (scoringTeam === 'blue') bluePoints += 100;
        else orangePoints += 100;
        fireMatchEvent(scoringTeam, 'shot', `تمريرة حاسمة: ${replayAssisterName} +100`);
      }

      if (scoringTeam === 'blue') {
        blueScore += 1;
        bluePoints += 200;
        if (lastTouchTeam === 'blue' && shotCooldown <= 0.1) {
          blueShots += 1;
          slotStats[resolvedScorerSlot].shots += 1;
        }
      } else {
        orangeScore += 1;
        orangePoints += 200;
        if (lastTouchTeam === 'orange' && shotCooldown <= 0.1) {
          orangeShots += 1;
          slotStats[resolvedScorerSlot].shots += 1;
        }
      }
      shotTargetTeam = null;
      emitMatchState(true);
      emitStats();

      replayScoringTeam = scoringTeam;
      replayDuration = 0;
      exactGoalSimClock = replayRecorder.getSimClock();

      const scorerExplosion: GoalExplosionId = getSlotExplosion(explosionOwnerSlot);
      const scorerSkyText = getSlotSkyText(explosionOwnerSlot);
      ballSystem.getPosition(_ballPos);
      const outZ = ballRes.enteredGoal === 'blue' ? 1 : -1;
      const isSingularityGoal = scorerExplosion === 'singularity';
      ballSystem.setVisible(isSingularityGoal);
      goalExplosion.trigger(scoringTeam, _ballPos, scorerExplosion, scorerSkyText);
      goalFovPunch = isSingularityGoal ? 3.5 : scorerExplosion === 'classic' ? 9.5 : 13.5;

      _goalFocus.copy(_ballPos);
      replayCamSide = _ballPos.x >= 0 ? -1 : 1;
      _goalCamPos.set(
        THREE.MathUtils.clamp(_ballPos.x + replayCamSide * 10.5, -(ARENA.HALF_W - 6), ARENA.HALF_W - 6),
        4.3,
        _ballPos.z + outZ * 18.0
      );

      if (isSingularityGoal) {
        singularityPullTimer = 0.8;
        singularityOutZ = outZ;
      } else {
        singularityPullTimer = 0;
        applyGoalOutwardBlast(_ballPos, outZ, 1.0);
      }

      crowdSystem.setMood('hype');
      crowdSystem.setGoalThreat(0, null);
      crowdSystem.triggerWave();
      const isSkySquadronGoal = scorerExplosion === 'sky_squadron';
      const isLongGoal =
        isSingularityGoal ||
        scorerExplosion === 'dragon_nova' ||
        scorerExplosion === 'phoenix_nova' ||
        scorerExplosion === 'galaxy_vortex';
      postGoalRecordTimer = 3.2;
      replayCelebrationDur =
        activeGameMode === 'freeplay'
          ? isSkySquadronGoal
            ? 5.2
            : isLongGoal
              ? 4.6
              : 4.1
          : isSkySquadronGoal
            ? 5.8
            : isLongGoal
              ? 5.15
              : 4.65;
      celebrationTimer = replayCelebrationDur;
      lanGoalBannerActive = scoringTeam;
      options?.onGoalScored?.(
        scoringTeam,
        scorerExplosion,
        replayScorerName,
        replayAssisterName || undefined,
        resolvedScorerSlot,
        resolvedAssisterSlot
      );
      if (lanRole === 'host') {
        lanClient?.sendMatchEvent({
          kind: 'goal',
          team: scoringTeam,
          x: Math.round(_ballPos.x * 100) * 0.01,
          y: Math.round(_ballPos.y * 100) * 0.01,
          z: Math.round(_ballPos.z * 100) * 0.01,
          explosion: scorerExplosion,
          skyText: scorerSkyText,
          label: replayScorerName,
          scorerSlot: resolvedScorerSlot,
          assisterSlot: resolvedAssisterSlot,
          assisterName: replayAssisterName || undefined,
        });
      }
    }
  }

  const aiElevatedTimers = new Float32Array(8);
  const _aiGuardPos = new THREE.Vector3();
  const _aiGuardFwd = new THREE.Vector3();
  const _aiGuardUp = new THREE.Vector3();
  const _aiGuardVel = new THREE.Vector3();
  const guardAiCarOnPitch = (slotIdx: number, aiDt: number, controlsLocked: boolean) => {
    const botCar = carSlots[slotIdx];
    if (controlsLocked || botCar.isDemolished()) {
      aiElevatedTimers[slotIdx] = 0;
      return;
    }
    botCar.getPose(_aiGuardPos, _aiGuardFwd, _aiGuardUp);
    botCar.getVelocity(_aiGuardVel);
    const outOfBounds =
      !Number.isFinite(_aiGuardPos.x) ||
      !Number.isFinite(_aiGuardPos.y) ||
      !Number.isFinite(_aiGuardPos.z) ||
      Math.abs(_aiGuardPos.x) > ARENA.HALF_W + 1.8 ||
      Math.abs(_aiGuardPos.z) > ARENA.HALF_L + ARENA.GOAL_DEPTH + 1.8 ||
      _aiGuardPos.y < -1.5 ||
      _aiGuardPos.y > ARENA.CEILING_H + 1.8;

    // Rescue elevated or wall-stuck bots if wedged/stationary for longer than 1 second
    const isTrulyStuckHighOrWall = (_aiGuardPos.y > 1.8 || Math.abs(_aiGuardPos.x) > ARENA.HALF_W - 2.2 || Math.abs(_aiGuardPos.z) > ARENA.HALF_L - 2.0) && _aiGuardVel.lengthSq() < 2.5;
    if (isTrulyStuckHighOrWall) {
      aiElevatedTimers[slotIdx] += aiDt;
    } else if (_aiGuardPos.y < 1.1 && _aiGuardUp.y > 0.78) {
      aiElevatedTimers[slotIdx] = 0;
    }

    if (outOfBounds || aiElevatedTimers[slotIdx] > 1.0) {
      aiElevatedTimers[slotIdx] = 0;
      const safeX = Number.isFinite(_aiGuardPos.x)
        ? THREE.MathUtils.clamp(_aiGuardPos.x * 0.5, -(ARENA.HALF_W - 4.2), ARENA.HALF_W - 4.2)
        : 0;
      const safeZ = Number.isFinite(_aiGuardPos.z)
        ? THREE.MathUtils.clamp(_aiGuardPos.z * 0.5, -(ARENA.HALF_L - 4.5), ARENA.HALF_L - 4.5)
        : slotIdx < 4
          ? -10
          : 10;
      const toX = _ballPos.x - safeX;
      const toZ = _ballPos.z - safeZ;
      const len = Math.hypot(toX, toZ) || 1;
      botCar.setSpawnPose(safeX, 0.1, safeZ, toX / len, 0, toZ / len);
      botCar.reset();
      aiBrains[slotIdx].reset();
    }
  };

  function runAiStep(aiDt: number) {
    const controlsLocked = kickoffTimer > 0 || replayActive || matchPhase === 'ended';
    ballSystem.getPosition(_ballPos);
    ballSystem.getVelocity(_ballVel);
    ballSystem.getSpin(_ballSpin);

    if (onboardingActive) {
      updateOnboardingAiInputs(aiDt);
      return;
    }

    _blueActiveCarsBuf.length = 0;
    _orangeActiveCarsBuf.length = 0;
    for (let i = 0; i < 4; i++) {
      if (isSlotActive(i)) _blueActiveCarsBuf.push(carSlots[i]);
    }
    for (let i = 4; i < 8; i++) {
      if (isSlotActive(i)) _orangeActiveCarsBuf.push(carSlots[i]);
    }

    if (lanRole === 'host') {
      if (!lanBotEnabled) return;
      for (let i = 0; i < 8; i++) {
        if (!isSlotActive(i)) continue;
        if (i === lanMySlot) continue;
        const slotMeta = lanSlots[i];
        if (slotMeta && ((!slotMeta.isBot && slotMeta.playerId) || (lanMyClientId && slotMeta.playerId === lanMyClientId))) {
          continue;
        }
        const team: 'blue' | 'orange' = i < 4 ? 'blue' : 'orange';
        const allies = team === 'blue' ? _blueActiveCarsBuf : _orangeActiveCarsBuf;
        const opps = team === 'blue' ? _orangeActiveCarsBuf : _blueActiveCarsBuf;
        const primaryOpp = opps[0] ?? carSlots[team === 'blue' ? 4 : 0];
        let firstAlly: StadiumCar | null = null;
        for (let k = 0; k < allies.length; k++) {
          if (allies[k] !== carSlots[i]) {
            firstAlly = allies[k];
            break;
          }
        }
        const secondOpp = opps.length > 1 ? opps[1] : null;
        aiBrains[i].update(
          aiDt,
          carSlots[i],
          primaryOpp,
          _ballPos,
          _ballVel,
          boostPadsSystem,
          controlsLocked,
          team,
          firstAlly,
          _ballSpin,
          secondOpp,
          allies,
          opps
        );
        guardAiCarOnPitch(i, aiDt, controlsLocked);
      }
    } else if (activeGameMode === '1p' || activeGameMode === '2p') {
      for (let i = 0; i < 8; i++) {
        if (i === 0 || (activeGameMode === '2p' && i === 4) || !isSlotActive(i)) continue;
        const team: 'blue' | 'orange' = i < 4 ? 'blue' : 'orange';
        const allies = team === 'blue' ? _blueActiveCarsBuf : _orangeActiveCarsBuf;
        const opps = team === 'blue' ? _orangeActiveCarsBuf : _blueActiveCarsBuf;
        const primaryOpp = opps[0] ?? carSlots[team === 'blue' ? 4 : 0];
        let firstAlly: StadiumCar | null = null;
        for (let k = 0; k < allies.length; k++) {
          if (allies[k] !== carSlots[i]) {
            firstAlly = allies[k];
            break;
          }
        }
        const secondOpp = opps.length > 1 ? opps[1] : null;
        aiBrains[i].update(
          aiDt,
          carSlots[i],
          primaryOpp,
          _ballPos,
          _ballVel,
          boostPadsSystem,
          controlsLocked,
          team,
          firstAlly,
          _ballSpin,
          secondOpp,
          allies,
          opps
        );
        guardAiCarOnPitch(i, aiDt, controlsLocked);
      }
    }
  }

  const updateSpectateCamera = (dt: number, elapsed: number) => {
    if (typeof spectateTargetMode === 'number' && isSlotActive(spectateTargetMode)) {
      updateChaseCameraRig(
        camera,
        camRigP1,
        carSlots[spectateTargetMode],
        slotHuds[spectateTargetMode],
        dt,
        true
      );
      return;
    }
    if (spectateTargetMode === 'ball') {
      const followSide = _ballPos.x >= 0 ? -16 : 16;
      const camX = THREE.MathUtils.clamp(_ballPos.x + followSide, -(ARENA.HALF_W - 2), ARENA.HALF_W - 2);
      const camZ = THREE.MathUtils.clamp(
        _ballPos.z - Math.sign(_ballPos.z || 1) * 15,
        -(ARENA.HALF_L - 1.5),
        ARENA.HALF_L - 1.5
      );
      camera.position.x = THREE.MathUtils.damp(camera.position.x, camX, 4.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, Math.max(6.5, _ballPos.y + 4.8), 4.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, camZ, 4.2, dt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, _ballPos.x, 8.0, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, Math.max(0.9, _ballPos.y), 8.0, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, _ballPos.z, 8.0, dt);
      camera.up.set(0, 1, 0);
      camera.lookAt(controls.target);
      return;
    }
    const orbitA = elapsed * 0.18;
    const camX = Math.cos(orbitA) * Math.min(52, ARENA.HALF_W + 10);
    const camZ = THREE.MathUtils.clamp(
      _ballPos.z * 0.45 + Math.sin(orbitA) * Math.min(34, ARENA.HALF_L - 12),
      -(ARENA.HALF_L - 1.5),
      ARENA.HALF_L - 1.5
    );
    camera.position.x = THREE.MathUtils.damp(camera.position.x, camX, 2.8, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, 20, 2.8, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, camZ, 2.8, dt);
    controls.target.x = THREE.MathUtils.damp(controls.target.x, _ballPos.x * 0.65, 5.0, dt);
    controls.target.y = THREE.MathUtils.damp(controls.target.y, Math.max(0.8, _ballPos.y * 0.6), 5.0, dt);
    controls.target.z = THREE.MathUtils.damp(controls.target.z, _ballPos.z * 0.65, 5.0, dt);
    camera.up.set(0, 1, 0);
    camera.lookAt(controls.target);
  };

  const broadcastHostSnapshot = () => {
    if (!hasActiveRemoteHumans() || !lanClient) return;
    _netSnap.seq = ++lanSyncSeq;
    _netSnap.t = Math.round((replayActive ? replayWallClockSec : physicsSimClockSec) * 1000);
    for (let k = 0; k < 8; k++) {
      _netAcks[k] = lanSlotInputs[k]?.seq ?? 0;
    }
    // Divide (not multiply by 0.01/0.001) to avoid IEEE-754 18-digit JSON strings like 1.1400000000000001
    const q2 = (v: number) => Math.round(v * 100) / 100;
    const q3 = (v: number) => Math.round(v * 1000) / 1000;
    const lookDt = 0.025;
    const hasVelLook =
      replayActive &&
      replayDuration > 0 &&
      replayRecorder.sampleAt(Math.min(replayTime + lookDt, replayDuration), _replayVelSample, activeSlotMask);
    for (let i = 0; i < 8; i++) {
      if (!isSlotActive(i)) {
        _netSnap.cars[i] = null;
        continue;
      }
      const nc = _netCarPool[i];
      _netSnap.cars[i] = nc;
      if (replayActive) {
        const rc = _replaySample.cars[i];
        const rcNext = hasVelLook ? _replayVelSample.cars[i] : null;
        nc.x = q3(rc.x);
        nc.y = q3(rc.y);
        nc.z = q3(rc.z);
        if (rcNext && !rc.demo && !rcNext.demo) {
          nc.vx = q3((rcNext.x - rc.x) / lookDt);
          nc.vy = q3((rcNext.y - rc.y) / lookDt);
          nc.vz = q3((rcNext.z - rc.z) / lookDt);
        } else {
          nc.vx = 0;
          nc.vy = 0;
          nc.vz = 0;
        }
        nc.rx = q3(rc.rx);
        nc.ry = q3(rc.ry);
        nc.rz = q3(rc.rz);
        nc.rw = q3(rc.rw);
        nc.fx = q3(rc.fx);
        nc.fy = q3(rc.fy);
        nc.fz = q3(rc.fz);
        nc.fw = q3(rc.fw);
        nc.speed = q3(rc.speed);
        nc.boost = Math.round(rc.boost * 10) / 10;
        nc.steer = q2(rc.steer);
        nc.demo = Boolean(rc.demo);
        nc.respSec = 0;
        nc.boosting = rc.boost > 0.25 && rc.speed > 4.0 && !rc.demo;
        nc.airborne = rc.y > 0.35;
        nc.flipping = false;
      } else {
        carSlots[i].writeNetworkState(nc);
        nc.x = q3(nc.x);
        nc.y = q3(nc.y);
        nc.z = q3(nc.z);
        nc.vx = q3(nc.vx);
        nc.vy = q3(nc.vy);
        nc.vz = q3(nc.vz);
        nc.rx = q3(nc.rx);
        nc.ry = q3(nc.ry);
        nc.rz = q3(nc.rz);
        nc.rw = q3(nc.rw);
        nc.fx = q3(nc.fx);
        nc.fy = q3(nc.fy);
        nc.fz = q3(nc.fz);
        nc.fw = q3(nc.fw);
        nc.speed = q3(nc.speed);
        nc.steer = q2(nc.steer);
      }
    }
    if (replayActive) {
      const rb = _replaySample.ball;
      _netSnap.ball.x = q3(rb.x);
      _netSnap.ball.y = q3(rb.y);
      _netSnap.ball.z = q3(rb.z);
      _netSnap.ball.vx = q3(rb.vx);
      _netSnap.ball.vy = q3(rb.vy);
      _netSnap.ball.vz = q3(rb.vz);
      _netSnap.ball.qx = q3(rb.qx);
      _netSnap.ball.qy = q3(rb.qy);
      _netSnap.ball.qz = q3(rb.qz);
      _netSnap.ball.qw = q3(rb.qw);
      _netSnap.ball.visible = replayTime < replayGoalMomentSec;
      _netSnap.ball.touch = rb.lastTouchTeam ?? lastTouchTeam;
    } else {
      ballSystem.getPosition(_ballPos);
      ballSystem.getVelocity(_ballVel);
      ballSystem.writeReplayPose(_netBallQuatPose);
      _netSnap.ball.x = q3(_ballPos.x);
      _netSnap.ball.y = q3(_ballPos.y);
      _netSnap.ball.z = q3(_ballPos.z);
      _netSnap.ball.vx = q3(_ballVel.x);
      _netSnap.ball.vy = q3(_ballVel.y);
      _netSnap.ball.vz = q3(_ballVel.z);
      _netSnap.ball.qx = q3(_netBallQuatPose.qx);
      _netSnap.ball.qy = q3(_netBallQuatPose.qy);
      _netSnap.ball.qz = q3(_netBallQuatPose.qz);
      _netSnap.ball.qw = q3(_netBallQuatPose.qw);
      _netSnap.ball.visible = ballSystem.group.visible;
      _netSnap.ball.touch = lastTouchTeam;
    }

    _netSnap.match.phase = matchPhase;
    _netSnap.match.rem = q2(timeRemainingSec);
    _netSnap.match.ot = q2(overtimeElapsedSec);
    _netSnap.match.blue = blueScore;
    _netSnap.match.orange = orangeScore;
    _netSnap.match.zero = zeroSecondActive;
    _netSnap.match.otBanner = overtimeBannerTimer > 0;
    _netSnap.match.winner = matchWinner;
    _netSnap.match.kickoff = lastKickoffStep;
    _netSnap.match.replay = replayActive;
    _netSnap.match.replayTeam = replayScoringTeam;
    _netSnap.match.replayScorerSlot = replayScorerSlot;
    _netSnap.match.replayExplosionSlot = replayExplosionSlot;
    _netSnap.match.replayAssisterSlot = replayAssisterSlot;
    _netSnap.match.replayScorerName = replayActive ? replayScorerName : '';
    _netSnap.match.replayAssisterName = replayActive ? replayAssisterName : '';
    _netSnap.match.replayExplosion = replayActive ? getSlotExplosion(replayExplosionSlot) : undefined;
    _netSnap.match.replaySkyText = replayActive ? getSlotSkyText(replayExplosionSlot) : '';
    const syncExpTail = getReplayExplosionTailSec(getSlotExplosion(replayExplosionSlot));
    const effEndSync = replayGoalMomentSec + syncExpTail;
    _netSnap.match.replayProg = effEndSync > 0 ? q3(Math.min(1, replayTime / effEndSync)) : 0;
    _netSnap.match.replayTime = q3(replayTime);
    _netSnap.match.replayGoalSec = q3(replayGoalMomentSec);
    _netSnap.match.replayTouchSec = q3(replayDecisiveShotSec);
    _netSnap.match.replayAngle = lastReplayAngle;
    _netSnap.match.replaySlow = replayActive ? getReplayTouchSlowMoWeight(replayTime) > 0.08 : false;
    _netSnap.match.goalBanner = lanGoalBannerActive;
    _netSnap.match.paused = paused;

    _netSnap.stats.blueGoals = blueScore;
    _netSnap.stats.orangeGoals = orangeScore;
    _netSnap.stats.blueShots = blueShots;
    _netSnap.stats.orangeShots = orangeShots;
    _netSnap.stats.blueSaves = blueSaves;
    _netSnap.stats.orangeSaves = orangeSaves;
    _netSnap.stats.blueDemos = blueDemos;
    _netSnap.stats.orangeDemos = orangeDemos;
    _netSnap.stats.bluePoints = bluePoints;
    _netSnap.stats.orangePoints = orangePoints;
    _netSnap.stats.mvp = bluePoints >= orangePoints ? 'blue' : 'orange';
    _netSnap.stats.players =
      (lanSyncSeq & 15) === 1 || replayActive || matchPhase === 'ended' || paused
        ? buildPlayersStats()
        : undefined;
    _netSnap.pads = boostPadsSystem.getPackedMask();

    void lastReplayEmitClock;
    lanClient.sendStateSync(_netSnap);
  };

  function tick() {
    loopScheduled = false;
    if (disposed || !shouldRunLoop()) return;
    const tickStartMs = perfStatsEnabled ? performance.now() : 0;
    try {
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = clock.getElapsedTime();
      syncOrbitControlsState();

    // Poll Hardware Gamepads cleanly every frame (Pause edge works even while paused!)
    padPollerP1.poll(0, _pad1Res, p1GamepadBindings, userGamepadDeadzone);
    if (_pad1Res.pauseEdge && !menuIdle && matchPhase !== 'ended') {
      options?.onPauseRequested?.();
    }
    if (!menuIdle && !paused) {
      if (_pad1Res.connected) {
        pad1PrevActive = true;
        const p1HasInput =
          Math.abs(_pad1Res.throttle) > 0.02 ||
          Math.abs(_pad1Res.steer) > 0.02 ||
          Math.abs(_pad1Res.dodgePitch) > 0.02 ||
          _pad1Res.jump ||
          _pad1Res.boost ||
          _pad1Res.drift ||
          _pad1Res.rollLeft ||
          _pad1Res.rollRight;

        if (onboardingActive) {
          if (onboardingPhase === 'cue' && onboardingDoneHold <= 0 && onboardingStepFlashTimer <= 0) {
            const reqAction = ONBOARDING_SCRIPT[onboardingStepIdx]?.action;
            const padMatch =
              (reqAction === 'steer' && Math.abs(_pad1Res.steer) > 0.28) ||
              (reqAction === 'boost' && _pad1Res.boost) ||
              ((reqAction === 'jump' || reqAction === 'flip') && _pad1Res.jump) ||
              (reqAction === 'save' && (_pad1Res.boost || _pad1Res.jump));
            if (padMatch) {
              if (reqAction === 'steer') {
                onboardingSteerChoice = _pad1Res.steer >= 0 ? 1 : -1;
              }
              triggerOnboardingRequiredAction();
            }
          }
        } else if (p1HasInput || pad1NonZeroSent) {
          pad1NonZeroSent = p1HasInput;
          const nextDodgePitch = Math.abs(_pad1Res.dodgePitch) > 0.02 ? _pad1Res.dodgePitch : undefined;
          if (lanRole === 'guest') {
            if (lanMySlot !== null) {
              guestLocalVirtual.throttle = p1HasInput ? _pad1Res.throttle : 0;
              guestLocalVirtual.steer = p1HasInput ? _pad1Res.steer : 0;
              guestLocalVirtual.dodgePitch = nextDodgePitch;
              guestLocalVirtual.jump = _pad1Res.jump;
              guestLocalVirtual.boost = _pad1Res.boost;
              guestLocalVirtual.drift = _pad1Res.drift;
              guestLocalVirtual.rollLeft = _pad1Res.rollLeft;
              guestLocalVirtual.rollRight = _pad1Res.rollRight;
            }
          } else {
            const targetIdx = lanRole === 'host' ? lanMySlot : 0;
            if (targetIdx !== null) {
              carSlots[targetIdx].setVirtualInput({
                throttle: p1HasInput ? _pad1Res.throttle : 0,
                steer: p1HasInput ? _pad1Res.steer : 0,
                dodgePitch: nextDodgePitch,
                jump: _pad1Res.jump,
                boost: _pad1Res.boost,
                drift: _pad1Res.drift,
                rollLeft: _pad1Res.rollLeft,
                rollRight: _pad1Res.rollRight,
              });
            }
          }
        }
        if (_pad1Res.ballCamEdge && !onboardingActive) {
          camRigP1.ballCam = !camRigP1.ballCam;
          syncOrbitControlsState();
          options?.onBallCamChange?.(1, camRigP1.ballCam);
        }
      } else if (pad1PrevActive) {
        pad1PrevActive = false;
        if (pad1NonZeroSent && !onboardingActive) {
          pad1NonZeroSent = false;
          if (lanRole === 'guest') {
            guestLocalVirtual.throttle = 0;
            guestLocalVirtual.steer = 0;
            guestLocalVirtual.dodgePitch = undefined;
            guestLocalVirtual.jump = false;
            guestLocalVirtual.boost = false;
            guestLocalVirtual.drift = false;
            guestLocalVirtual.rollLeft = false;
            guestLocalVirtual.rollRight = false;
          } else {
            const targetIdx = lanRole === 'host' ? lanMySlot : 0;
            if (targetIdx !== null) {
              carSlots[targetIdx].setVirtualInput({
                throttle: 0,
                steer: 0,
                dodgePitch: undefined,
                jump: false,
                boost: false,
                drift: false,
                rollLeft: false,
                rollRight: false,
              });
            }
          }
        }
      }

      if (activeGameMode === '2p' && lanRole === null) {
        padPollerP2.poll(1, _pad2Res, p2GamepadBindings, userGamepadDeadzone);
        if (_pad2Res.connected) {
          pad2PrevActive = true;
          const p2HasInput =
            Math.abs(_pad2Res.throttle) > 0.02 ||
            Math.abs(_pad2Res.steer) > 0.02 ||
            Math.abs(_pad2Res.dodgePitch) > 0.02 ||
            _pad2Res.jump ||
            _pad2Res.boost ||
            _pad2Res.drift ||
            _pad2Res.rollLeft ||
            _pad2Res.rollRight;
          if (p2HasInput || pad2NonZeroSent) {
            pad2NonZeroSent = p2HasInput;
            const nextDodgePitch2 = Math.abs(_pad2Res.dodgePitch) > 0.02 ? _pad2Res.dodgePitch : undefined;
            aiCarSystem.setVirtualInput({
              throttle: p2HasInput ? _pad2Res.throttle : 0,
              steer: p2HasInput ? _pad2Res.steer : 0,
              dodgePitch: nextDodgePitch2,
              jump: _pad2Res.jump,
              boost: _pad2Res.boost,
              drift: _pad2Res.drift,
              rollLeft: _pad2Res.rollLeft,
              rollRight: _pad2Res.rollRight,
            });
          }
          if (_pad2Res.ballCamEdge) {
            camRigP2.ballCam = !camRigP2.ballCam;
            options?.onBallCamChange?.(2, camRigP2.ballCam);
          }
        } else if (pad2PrevActive) {
          pad2PrevActive = false;
          if (pad2NonZeroSent) {
            pad2NonZeroSent = false;
            aiCarSystem.setVirtualInput({
              throttle: 0,
              steer: 0,
              dodgePitch: undefined,
              jump: false,
              boost: false,
              drift: false,
              rollLeft: false,
              rollRight: false,
            });
          }
        }
      }
    }

    // Menu Idle Showcase vs Active/Paused Gameplay
    let activeReplayAngle: ReplayAngleId = 'scorer';
    let replayAngleChanged = false;
    let explosionState = _defaultExplosionState;

    if (menuIdle) {
      showroomStageGroup.visible = true;
      boostPadsSystem.group.visible = false;
      ballSystem.setVisible(false);
      const activeMembers = splashShowcase ? [] : lobbyMembers.slice(0, 7);
      const hasInviteSpot = !splashShowcase && activeMembers.length < 7;
      showroomInnerRingMesh.visible = !splashShowcase;
      showroomPartnerRingMesh.visible = hasInviteSpot || (!splashShowcase && activeMembers.length > 0);
      if (!splashShowcase) {
        showroomPartnerRingMat.color.setHex(hasInviteSpot ? 0xfbbf24 : 0x34d399);
        showroomPartnerRingMat.opacity = hasInviteSpot
          ? 0.35 + Math.sin(elapsed * 3.0) * 0.2
          : 0.68;
      }
      carSlots[0].group.visible = true;
      carSlots[0].fxGroup.visible = false;
      for (let i = 1; i < 8; i++) {
        const showIdx = SHOWROOM_FRIEND_SLOTS.indexOf(i);
        const visibleFriend = !splashShowcase && showIdx >= 0 && showIdx < activeMembers.length;
        carSlots[i].group.visible = visibleFriend;
        carSlots[i].fxGroup.visible = false;
      }
      if (splashShowcase) {
        // Rocket League Start Screen: Player's customized 3D car centered on showroom turntable
        const spAngle = Math.sin(elapsed * 0.22) * 0.42 - 0.12;
        const spDist = 5.25;
        camera.position.set(
          Math.sin(spAngle) * spDist,
          1.46 + Math.sin(elapsed * 0.36) * 0.08,
          Math.cos(spAngle) * spDist
        );
        controls.target.set(0, 0.68, 0);
        camera.up.set(0, 1, 0);
        camera.lookAt(controls.target);
      } else {
        controls.autoRotate = false;
        _prevMenuCamPos.copy(camera.position);
        _prevMenuTarget.copy(controls.target);
        controls.update();
        if (lastLobbyOverlayEmitAt < 0 || elapsed - lastLobbyOverlayEmitAt >= 0.05) {
          lastLobbyOverlayEmitAt = elapsed;
          emitLobbyOverlayPositions();
        }
        if (!menuPointerDown && !camTransitionActive) {
          const camMovedSq = camera.position.distanceToSquared(_prevMenuCamPos);
          const targetMovedSq = controls.target.distanceToSquared(_prevMenuTarget);
          if (camMovedSq < 1e-6 && targetMovedSq < 1e-6) {
            menuCamSettleFrames += 1;
            if (menuCamSettleFrames >= 6) {
              menuCamSettleFrames = 0;
              if (menuIdleSettleTimer) {
                window.clearTimeout(menuIdleSettleTimer);
                menuIdleSettleTimer = 0;
              }
              menuInteracting = false;
              emitLobbyOverlayPositions(true);
              syncLoopScheduling(false);
            }
          } else {
            menuCamSettleFrames = 0;
          }
        } else {
          menuCamSettleFrames = 0;
        }
      }
      if (arrowGroupP1.visible || arrowGroupP2.visible) {
        for (const m of slotMarkerMeshes) m.visible = false;
        for (const entry of nameSpriteCache) entry.sprite.visible = false;
        arrowGroupP1.visible = false;
        arrowGroupP2.visible = false;
      }
      if (!splashShowcase && (lastMenuBgUpdateAt < 0 || elapsed - lastMenuBgUpdateAt >= 0.066)) {
        const bgDt = lastMenuBgUpdateAt < 0 ? dt : Math.min(0.12, elapsed - lastMenuBgUpdateAt);
        lastMenuBgUpdateAt = elapsed;
        turfSystem.update(elapsed);
        arenaSystem.update(elapsed);
        if (activeQuality !== 'nokia' && activeQuality !== 'low') {
          crowdSystem.update(bgDt, elapsed);
        }
      }
    } else if (lanRole === 'guest') {
      showroomStageGroup.visible = false;
      boostPadsSystem.group.visible = true;
      lanHostPaused = Boolean(lanLatestSnap?.match.paused);
      const effDt = lanHostPaused ? 0 : dt;
      simClockSec += effDt;

      // Aggregate Guest inputs & stream to Host at unified 30Hz cadence (plus immediate edges)
      let guestThrottle = 0;
      let guestSteer = 0;
      let guestDodge: number | undefined = undefined;
      let guestJump = false;
      let guestBoost = false;
      let guestDrift = false;
      let guestRollLeft = false;
      let guestRollRight = false;

      const guestInputSuppressed = paused || lanHostPaused;
      if (lanMySlot !== null && !guestInputSuppressed) {
        lanGuestPauseZeroSent = false;
        const fwdK = guestLocalKeys.has(p1Bindings.throttleFwd) ? 1 : 0;
        const backK = guestLocalKeys.has(p1Bindings.throttleBack) ? 1 : 0;
        const leftK = guestLocalKeys.has(p1Bindings.steerLeft) ? 1 : 0;
        const rightK = guestLocalKeys.has(p1Bindings.steerRight) ? 1 : 0;
        guestJump = guestLocalKeys.has(p1Bindings.jump) || guestLocalVirtual.jump;
        guestBoost = guestLocalKeys.has(p1Bindings.boost) || guestLocalVirtual.boost;
        guestDrift = guestLocalKeys.has(p1Bindings.drift) || guestLocalVirtual.drift;
        guestRollLeft = guestLocalKeys.has(p1Bindings.rollLeft) || guestLocalVirtual.rollLeft;
        guestRollRight = guestLocalKeys.has(p1Bindings.rollRight) || guestLocalVirtual.rollRight;
        const jumpRising = guestJump && !lanPrevGuestJumpHeld;
        lanPrevGuestJumpHeld = guestJump;
        if (jumpRising) lanGuestJumpSeq += 1;

        guestThrottle = THREE.MathUtils.clamp(fwdK - backK + guestLocalVirtual.throttle, -1, 1);
        guestSteer = THREE.MathUtils.clamp(leftK - rightK + guestLocalVirtual.steer, -1, 1);
        guestDodge =
          guestLocalVirtual.dodgePitch !== undefined
            ? Math.round(guestLocalVirtual.dodgePitch * 100) / 100
            : undefined;
        const inputChanged =
          guestBoost !== _netGuestPayload.boost ||
          guestDrift !== _netGuestPayload.drift ||
          guestRollLeft !== _netGuestPayload.rollLeft ||
          guestRollRight !== _netGuestPayload.rollRight ||
          guestDodge !== _netGuestPayload.dodgePitch ||
          Math.abs(guestSteer - _netGuestPayload.steer) > 0.025 ||
          Math.abs(guestThrottle - _netGuestPayload.throttle) > 0.04;

        _netGuestPayload.slotIndex = lanMySlot;
        _netGuestPayload.throttle = Math.round(guestThrottle * 100) / 100;
        _netGuestPayload.steer = Math.round(guestSteer * 100) / 100;
        _netGuestPayload.dodgePitch = guestDodge;
        _netGuestPayload.jumpHeld = guestJump;
        _netGuestPayload.jumpSeq = lanGuestJumpSeq;
        _netGuestPayload.boost = guestBoost;
        _netGuestPayload.drift = guestDrift;
        _netGuestPayload.rollLeft = guestRollLeft;
        _netGuestPayload.rollRight = guestRollRight;

        const hasActiveDriveInput =
          Math.abs(guestThrottle) > 0.04 ||
          Math.abs(guestSteer) > 0.04 ||
          guestJump ||
          guestBoost ||
          guestDrift ||
          guestRollLeft ||
          guestRollRight;
        const sendCadence = hasActiveDriveInput ? 1 / 60 : 0.04;
        const minChangeGap = 0.008;
        const sinceLast = elapsed - lanLastInputSent;
        if (jumpRising || (inputChanged && sinceLast >= minChangeGap) || sinceLast >= sendCadence) {
          lanLastInputSent = elapsed;
          _netGuestPayload.seq = ++lanInputSeq;
          lanClient?.sendGuestInput(_netGuestPayload);
        }
      } else if (lanMySlot !== null && guestInputSuppressed && !lanGuestPauseZeroSent) {
        lanPrevGuestJumpHeld = false;
        _netGuestPayload.slotIndex = lanMySlot;
        _netGuestPayload.throttle = 0;
        _netGuestPayload.steer = 0;
        _netGuestPayload.dodgePitch = undefined;
        _netGuestPayload.jumpHeld = false;
        _netGuestPayload.jumpSeq = lanGuestJumpSeq;
        _netGuestPayload.boost = false;
        _netGuestPayload.drift = false;
        _netGuestPayload.rollLeft = false;
        _netGuestPayload.rollRight = false;
        _netGuestPayload.seq = ++lanInputSeq;
        lanLastInputSent = elapsed;
        lanClient?.sendGuestInput(_netGuestPayload);
        lanGuestPauseZeroSent = true;
      }

      // Check replay transitions before running local prediction vs replay pose playback
      let prevGuestReplay = replayActive;
      if (lanLatestSnap) {
        const snap = lanLatestSnap;
        prevGuestReplay = replayActive;
        replayActive = snap.match.replay;
        if (!prevGuestReplay && replayActive) {
          clearGuestLiveNetBuf();
          resetGuestBallVisOffset();
          goalExplosion.stop();
          replayCarDemoState.fill(false);
          for (const c of carSlots) c.clearTrail();
          guestReplayPlayMs = 0;
          replayFocusInit = false;
          replayJustStartedCameraCut = true;
          refreshAllNameplates(true);
          options?.onSceneTransition?.('replay');
        } else if (prevGuestReplay && !replayActive) {
          clearGuestReplayNetBuf();
          clearGuestLiveNetBuf();
          resetGuestBallVisOffset();
          replayCarDemoState.fill(false);
          for (const c of carSlots) c.clearTrail();
          replayFocusInit = false;
          replayJustStartedCameraCut = false;
          lastEmittedReplayKey = '';
          refreshAllNameplates(false);
          if (snap.match.phase !== 'ended') {
            options?.onSceneTransition?.('kickoff');
          }
        }
      }

      const guestMatchPhase = lanLatestSnap ? lanLatestSnap.match.phase : matchPhase;
      const justStartedKickoff = Boolean(
        lanLatestSnap && lanLatestSnap.match.kickoff === 3 && lanPrevKickoff !== 3
      );
      lanPrevKickoff = lanLatestSnap ? lanLatestSnap.match.kickoff : null;

      // Guest car is strictly kinematic on the Guest client (no local physics/gravity/suspension fighting Host snapshots)
      physicsAccum = 0;

      // Apply latest authoritative snapshot: interpolate & lightly extrapolate all cars (including Guest's kinematic car) smoothly over the Host stream
      if (lanLatestSnap) {
        const snap = lanLatestSnap;
        const nowMs = performance.now();
        const frameDeltaMs = lanHostPaused ? 0 : Math.min(80, Math.max(0, rawDt * 1000));

        let useGuestReplayInterp = false;
        if (replayActive) {
          const newestRep = getNewestEntry(guestReplayBuf, guestReplayBufHead, guestReplayBufCount);
          if (newestRep) {
            const rawTargetDelay = THREE.MathUtils.clamp(105 + guestNetJitterMs * 1.25, 95, 200);
            guestSmoothedReplayDelayMs = THREE.MathUtils.damp(
              guestSmoothedReplayDelayMs,
              rawTargetDelay,
              1.6,
              rawDt
            );
            const desiredMs = newestRep.hostTimeMs - guestSmoothedReplayDelayMs;
            const errMs = desiredMs - guestReplayPlayMs;
            if (guestReplayPlayMs <= 0 || Math.abs(errMs) > 360) {
              guestReplayPlayMs = newestRep.hostTimeMs - Math.min(48, guestSmoothedReplayDelayMs * 0.5);
            } else if (!lanHostPaused) {
              const adjMs = THREE.MathUtils.clamp(
                errMs * Math.min(0.16, rawDt * 2.8),
                -0.08 * frameDeltaMs,
                0.10 * frameDeltaMs
              );
              guestReplayPlayMs = Math.max(guestReplayPlayMs, guestReplayPlayMs + frameDeltaMs + adjMs);
            }
            useGuestReplayInterp = sampleGuestReplayNetBuf(guestReplayPlayMs);
          }
        }

        let useGuestLiveInterp = false;
        let useGuestSelfInterp = false;
        if (!replayActive) {
          const newestLive = getNewestEntry(guestLiveBuf, guestLiveBufHead, guestLiveBufCount);
          if (newestLive) {
            const rawTargetDelay = THREE.MathUtils.clamp(guestNetIntervalMs * 2 + guestNetLateMs, 60, 180);
            // Grow the buffer quickly when the network stutters, shrink it slowly
            guestSmoothedLiveDelayMs = THREE.MathUtils.damp(
              guestSmoothedLiveDelayMs,
              rawTargetDelay,
              rawTargetDelay > guestSmoothedLiveDelayMs ? 8 : 0.7,
              rawDt
            );
            const desiredMs = nowMs + guestClockOffsetMs - guestSmoothedLiveDelayMs;
            const errMs = desiredMs - guestLivePlayMs;
            if (guestLivePlayMs <= 0 || Math.abs(errMs) > 250) {
              guestLivePlayMs = desiredMs;
            } else if (!lanHostPaused) {
              const adjMs = THREE.MathUtils.clamp(
                errMs * Math.min(0.15, rawDt * 2.5),
                -0.07 * frameDeltaMs,
                0.10 * frameDeltaMs
              );
              guestLivePlayMs = Math.max(guestLivePlayMs, guestLivePlayMs + frameDeltaMs + adjMs);
            }
            guestLivePlayMs = Math.min(guestLivePlayMs, newestLive.hostTimeMs + 55);
            useGuestLiveInterp = sampleGuestLiveNetBuf(guestLivePlayMs);

            if (lanMySlot !== null && guestMatchPhase !== 'ended') {
              const rawSelfTargetDelay = THREE.MathUtils.clamp(
                guestNetIntervalMs + guestNetLateMs * 0.9 + 6,
                36,
                130
              );
              guestSmoothedSelfDelayMs = THREE.MathUtils.damp(
                guestSmoothedSelfDelayMs,
                rawSelfTargetDelay,
                rawSelfTargetDelay > guestSmoothedSelfDelayMs ? 8 : 0.7,
                rawDt
              );
              const desiredSelfMs = nowMs + guestClockOffsetMs - guestSmoothedSelfDelayMs;
              const selfErrMs = desiredSelfMs - guestSelfPlayMs;
              if (guestSelfPlayMs <= 0 || Math.abs(selfErrMs) > 250) {
                guestSelfPlayMs = desiredSelfMs;
              } else if (!lanHostPaused) {
                const selfAdjMs = THREE.MathUtils.clamp(
                  selfErrMs * Math.min(0.22, rawDt * 3.4),
                  -0.09 * frameDeltaMs,
                  0.14 * frameDeltaMs
                );
                guestSelfPlayMs = Math.max(
                  guestSelfPlayMs,
                  guestSelfPlayMs + frameDeltaMs + selfAdjMs
                );
              }
              guestSelfPlayMs = Math.min(guestSelfPlayMs, newestLive.hostTimeMs + 65);
              useGuestSelfInterp = sampleGuestSelfNetBuf(guestSelfPlayMs, lanMySlot);
            }
          }
        }

        const rawAgeSec = replayActive || lanHostPaused
          ? 0
          : Math.min(0.12, Math.max(0, (nowMs - lanSnapReceivedAt) * 0.001));
        const netRttSec = Math.min(0.16, Math.max(0, (lanClient?.getPingMs?.() ?? 0) * 0.001));
        const netHalfRttSec = netRttSec * 0.5;
        const liveCarLead = lanHostPaused || replayActive || useGuestLiveInterp ? 0 : Math.min(0.12, rawAgeSec + netHalfRttSec * 0.5);
        const liveSelfLead = lanHostPaused || replayActive || useGuestSelfInterp ? 0 : Math.min(0.10, rawAgeSec + netHalfRttSec * 0.4);
        const liveBallLead = lanHostPaused || replayActive || useGuestLiveInterp ? 0 : Math.min(0.14, rawAgeSec + netHalfRttSec * 0.5);
        const guestReplaySlow = useGuestReplayInterp ? _guestInterpBall.replaySlow : snap.match.replaySlow;
        const guestReplayDt = effDt * (guestReplaySlow ? 0.30 : 1.0);
        const forceSelfSnap = !lanGuestCarInitialized || justStartedKickoff || (prevGuestReplay && !replayActive);
        _guestSelfLocalHint.steer = guestSteer;
        _guestSelfLocalHint.boost = guestBoost;
        _guestSelfLocalHint.drift = guestDrift;

        for (let i = 0; i < 8; i++) {
          const isSelfCar = i === lanMySlot && !replayActive && snap.match.phase !== 'ended';
          const interpReplayCar = useGuestReplayInterp && _guestInterpCars[i].active ? _guestInterpCars[i] : null;
          const interpSelfCar = isSelfCar && useGuestSelfInterp && _guestSelfCarsPool[i].active ? _guestSelfCarsPool[i] : null;
          const interpLiveCar = !replayActive && !isSelfCar && useGuestLiveInterp && _guestLiveCars[i].active ? _guestLiveCars[i] : null;
          const snapCar = interpReplayCar ?? interpSelfCar ?? interpLiveCar ?? snap.cars[i];
          if (isSlotActive(i) && snapCar) {
            const prevDemo = replayCarDemoState[i];
            const nowDemo = Boolean(snapCar.demo);
            if (replayActive) {
              replayCarDemoState[i] = nowDemo;
              if (!prevDemo && nowDemo && !lanHostPaused) {
                const victimTeam: 'blue' | 'orange' = i < 4 ? 'blue' : 'orange';
                const attackerTeam: 'blue' | 'orange' = victimTeam === 'blue' ? 'orange' : 'blue';
                _demoOrigin.set(snapCar.x, Math.max(0.35, snapCar.y + 0.35), snapCar.z);
                goalExplosion.trigger(attackerTeam, _demoOrigin, 'classic', undefined, true);
                spawnBoomText(_demoOrigin.x, _demoOrigin.y + 0.75, _demoOrigin.z);
                triggerBumpSparks(_demoOrigin.x, _demoOrigin.y, _demoOrigin.z, 26);
                options?.onDemolition?.(attackerTeam);
              }
            } else {
              replayCarDemoState[i] = false;
            }

            if (isSelfCar) {
              lanGuestCarInitialized = true;
              slotHuds[i] = carSlots[i].applyNetworkPose(
                snapCar,
                effDt,
                liveSelfLead,
                _guestSelfLocalHint,
                false,
                useGuestSelfInterp,
                forceSelfSnap
              );
            } else if (replayActive && useGuestReplayInterp) {
              carSlots[i].applyReplayPose(_replaySample.cars[i], guestReplayDt);
              slotHuds[i].speedKmh = Math.round(Math.abs(_replaySample.cars[i].speed) * 3.6);
              slotHuds[i].boost = _replaySample.cars[i].boost * 100;
              slotHuds[i].boosting = _replaySample.cars[i].boost > 0.25;
              slotHuds[i].demolished = _replaySample.cars[i].demo;
            } else {
              slotHuds[i] = carSlots[i].applyNetworkPose(
                snapCar,
                effDt,
                liveCarLead,
                undefined,
                replayActive,
                !replayActive && useGuestLiveInterp,
                justStartedKickoff
              );
            }
          } else {
            replayCarDemoState[i] = false;
            carSlots[i].group.visible = false;
          }
        }
        hudP1 = lanMySlot !== null ? slotHuds[lanMySlot] : createDefaultHud();
        hudP2 = slotHuds[4];

        if (replayActive && useGuestReplayInterp) {
          _guestBallVisOffset.set(0, 0, 0);
          ballSystem.applyReplayPose(_replaySample.ball, guestReplayDt);
          ballSystem.setVisible(_guestInterpBall.visible);
        } else {
          const rb =
            useGuestReplayInterp
              ? _guestInterpBall
              : !replayActive && useGuestLiveInterp
                ? _guestLiveBall
                : snap.ball;
          // Decay any transient visual deflection cleanly back to Host's authoritative ball state
          if (effDt > 0) {
            _guestBallVisOffset.multiplyScalar(Math.exp(-11.0 * Math.min(0.05, effDt)));
            if (_guestBallVisOffset.lengthSq() < 0.0001) _guestBallVisOffset.set(0, 0, 0);
          }
          let dispBx = rb.x + _guestBallVisOffset.x;
          let dispBy = rb.y + _guestBallVisOffset.y;
          let dispBz = rb.z + _guestBallVisOffset.z;
          // Visual-only OBB separation guard on Guest: separates visual ball mesh without mutating predicted car velocity/position (prevents time-skew Ghost Hits)
          if (
            !replayActive &&
            !lanHostPaused &&
            rb.visible &&
            lanMySlot !== null &&
            matchPhase !== 'ended' &&
            celebrationTimer <= 0 &&
            !carSlots[lanMySlot].isDemolished()
          ) {
            const cs = _colStates[lanMySlot];
            carSlots[lanMySlot].getCollisionState(cs);
            const flipArcY = cs.flipArcY ?? 0.24;
            const halfW = cs.hitboxHalfW ?? PHYSICS_CONFIG.carHalfWidth;
            const halfH = cs.hitboxHalfH ?? PHYSICS_CONFIG.carHalfHeight;
            const halfL = cs.hitboxHalfL ?? PHYSICS_CONFIG.carHalfLength;
            const cx = cs.x + cs.ux * flipArcY;
            const cy = cs.y + cs.uy * flipArcY;
            const cz = cs.z + cs.uz * flipArcY;
            const relCx = dispBx - cx;
            const relCy = dispBy - cy;
            const relCz = dispBz - cz;
            const localX = THREE.MathUtils.clamp(relCx * cs.lx + relCy * cs.ly + relCz * cs.lz, -halfW, halfW);
            const localY = THREE.MathUtils.clamp(relCx * cs.ux + relCy * cs.uy + relCz * cs.uz, -halfH, halfH);
            const localZ = THREE.MathUtils.clamp(relCx * cs.fx + relCy * cs.fy + relCz * cs.fz, -halfL, halfL);
            const nearX = cx + cs.lx * localX + cs.ux * localY + cs.fx * localZ;
            const nearY = cy + cs.ly * localX + cs.uy * localY + cs.fy * localZ;
            const nearZ = cz + cs.lz * localX + cs.uz * localY + cs.fz * localZ;
            const ndx = dispBx - nearX;
            const ndy = dispBy - nearY;
            const ndz = dispBz - nearZ;
            const distSq = ndx * ndx + ndy * ndy + ndz * ndz;
            const minClearDist = BALL_RADIUS + 0.03;
            if (distSq < minClearDist * minClearDist) {
              const dist = Math.sqrt(distSq);
              let nx = 0;
              let ny = 0.25;
              let nz = 1;
              if (dist > 0.001) {
                nx = ndx / dist;
                ny = ndy / dist;
                nz = ndz / dist;
              } else {
                const cLen = Math.hypot(relCx, relCy, relCz);
                if (cLen > 0.001) {
                  nx = relCx / cLen;
                  ny = relCy / cLen;
                  nz = relCz / cLen;
                } else {
                  nx = cs.fx;
                  ny = Math.max(0.25, cs.fy);
                  nz = cs.fz;
                  const nLen = Math.hypot(nx, ny, nz) || 1;
                  nx /= nLen;
                  ny /= nLen;
                  nz /= nLen;
                }
              }
              const pen = minClearDist - dist;
              const targetBx = THREE.MathUtils.clamp(
                dispBx + nx * pen,
                -(ARENA.HALF_W - BALL_RADIUS),
                ARENA.HALF_W - BALL_RADIUS
              );
              const targetBy = THREE.MathUtils.clamp(
                dispBy + ny * pen,
                BALL_RADIUS,
                ARENA.CEILING_H - BALL_RADIUS
              );
              const targetBz = THREE.MathUtils.clamp(
                dispBz + nz * pen,
                -(ARENA.HALF_L + ARENA.GOAL_DEPTH - BALL_RADIUS),
                ARENA.HALF_L + ARENA.GOAL_DEPTH - BALL_RADIUS
              );
              _guestBallVisOffset.x = THREE.MathUtils.clamp(targetBx - rb.x, -3.0, 3.0);
              _guestBallVisOffset.y = THREE.MathUtils.clamp(targetBy - rb.y, -1.8, 3.0);
              _guestBallVisOffset.z = THREE.MathUtils.clamp(targetBz - rb.z, -3.0, 3.0);
              dispBx = rb.x + _guestBallVisOffset.x;
              dispBy = Math.max(BALL_RADIUS, rb.y + _guestBallVisOffset.y);
              dispBz = rb.z + _guestBallVisOffset.z;
            }
          }
          ballSystem.applyNetworkPose(
            dispBx,
            dispBy,
            dispBz,
            rb.vx,
            rb.vy,
            rb.vz,
            rb.qx,
            rb.qy,
            rb.qz,
            rb.qw,
            rb.visible,
            effDt,
            rb.touch ?? null,
            liveBallLead,
            replayActive,
            !replayActive && useGuestLiveInterp
          );
        }
        boostPadsSystem.applyPackedMask(snap.pads);

        if (useGuestReplayInterp) {
          replayTime = _guestInterpBall.replayTime;
        } else if (typeof snap.match.replayTime === 'number') {
          replayTime = snap.match.replayTime;
        }
        if (typeof snap.match.replayGoalSec === 'number') replayGoalMomentSec = snap.match.replayGoalSec;
        if (typeof snap.match.replayTouchSec === 'number') replayDecisiveShotSec = snap.match.replayTouchSec;

        const prevGuestPhase = matchPhase;
        matchPhase = snap.match.phase;
        if (matchPhase !== 'ended') {
          matchEndedElapsed = 0;
        } else if (prevGuestPhase !== 'ended') {
          matchEndedElapsed = 0;
        }
        timeRemainingSec = snap.match.rem;
        overtimeElapsedSec = snap.match.ot;
        blueScore = snap.match.blue;
        orangeScore = snap.match.orange;
        zeroSecondActive = snap.match.zero;
        overtimeBannerTimer = snap.match.otBanner ? 1 : 0;
        matchWinner = snap.match.winner;
        if (matchPhase === 'ended' && prevGuestPhase !== 'ended') {
          syncJumbotronScore();
        }
        replayScoringTeam = snap.match.replayTeam;
        replayScorerSlot =
          snap.match.replayScorerSlot !== undefined
            ? snap.match.replayScorerSlot
            : replayScoringTeam === 'orange'
              ? 4
              : 0;
        replayExplosionSlot =
          snap.match.replayExplosionSlot !== undefined
            ? snap.match.replayExplosionSlot
            : replayScorerSlot;
        replayAssisterSlot = snap.match.replayAssisterSlot ?? null;
        replayScorerName = replayActive
          ? snap.match.replayScorerName || getSlotDisplayName(replayScorerSlot)
          : '';
        replayAssisterName = replayActive
          ? snap.match.replayAssisterName ||
            (replayAssisterSlot !== null && replayAssisterSlot !== undefined
              ? getSlotDisplayName(replayAssisterSlot)
              : '')
          : '';
        const repBallVisible = useGuestReplayInterp ? _guestInterpBall.visible : snap.ball.visible;
        const repBallX = useGuestReplayInterp ? _guestInterpBall.x : snap.ball.x;
        const repBallY = useGuestReplayInterp ? _guestInterpBall.y : snap.ball.y;
        const repBallZ = useGuestReplayInterp ? _guestInterpBall.z : snap.ball.z;
        const guestExpStyle = isGoalExplosionStyle(snap.match.replayExplosion)
          ? snap.match.replayExplosion
          : getSlotExplosion(replayExplosionSlot);
        if (!replayActive || repBallVisible) {
          replayEndGoalBurstFired = false;
        } else if (replayActive && !repBallVisible && !replayEndGoalBurstFired && replayScoringTeam) {
          replayEndGoalBurstFired = true;
          _ballPos.set(repBallX, repBallY, repBallZ);
          _goalFocus.copy(_ballPos);
          const guestSkyText = snap.match.replaySkyText || getSlotSkyText(replayExplosionSlot);
          goalExplosion.trigger(replayScoringTeam, _ballPos, guestExpStyle, guestSkyText);
          goalFovPunch = guestExpStyle === 'classic' ? 8.5 : 12.0;
          options?.onReplayGoalBurst?.(
            replayScoringTeam,
            guestExpStyle,
            replayScorerName,
            replayAssisterName || undefined
          );
        }
        const guestEffEnd = replayGoalMomentSec + getReplayExplosionTailSec(guestExpStyle);
        const effReplayProg =
          useGuestReplayInterp && guestEffEnd > 0
            ? Math.min(1, _guestInterpBall.replayTime / guestEffEnd)
            : useGuestReplayInterp
              ? _guestInterpBall.replayProg
              : snap.match.replayProg;
        const effReplayAngle = useGuestReplayInterp ? _guestInterpBall.replayAngle : snap.match.replayAngle;
        replayAngleChanged = effReplayAngle !== lastReplayAngle;
        if (replayAngleChanged && effReplayAngle === 'goalpost') {
          replayEntryProgress = effReplayProg;
          replayCamSide = repBallX >= 0 ? -1 : 1;
        }
        if ((replayAngleChanged || replayJustStartedCameraCut) && effReplayAngle === 'scorer') {
          replayCamSide = repBallX >= 0 ? -1 : 1;
        }
        lastReplayAngle = effReplayAngle;
        activeReplayAngle = effReplayAngle;
        lanGoalBannerActive = snap.match.goalBanner;
        if (lanGoalBannerActive && lanGoalBannerActive !== lanLastGoalBanner) {
          lanLastGoalBanner = lanGoalBannerActive;
          replayCamSide = snap.ball.x >= 0 ? -1 : 1;
          _goalFocus.set(
            snap.ball.x,
            Math.max(1.0, snap.ball.y),
            lanGoalBannerActive === 'blue' ? ARENA.HALF_L : -ARENA.HALF_L
          );
          const outZ = lanGoalBannerActive === 'blue' ? -1 : 1;
          _goalCamPos.set(
            THREE.MathUtils.clamp(_goalFocus.x + replayCamSide * 10.5, -(ARENA.HALF_W - 6), ARENA.HALF_W - 6),
            4.3,
            _goalFocus.z + outZ * 18.0
          );
          replayCelebrationDur = 4.9;
          celebrationTimer = 4.9;
        } else if (!lanGoalBannerActive) {
          lanLastGoalBanner = null;
          if (!replayActive) celebrationTimer = 0;
        }

        blueShots = snap.stats.blueShots;
        orangeShots = snap.stats.orangeShots;
        blueSaves = snap.stats.blueSaves;
        orangeSaves = snap.stats.orangeSaves;
        blueDemos = snap.stats.blueDemos;
        orangeDemos = snap.stats.orangeDemos;
        bluePoints = snap.stats.bluePoints;
        orangePoints = snap.stats.orangePoints;
        if (Array.isArray(snap.stats.players)) {
          lanRemotePlayers = snap.stats.players;
        }

        emitKickoffStep(snap.match.kickoff);
        emitMatchState(false);
        const guestStatsKey = `${blueScore}|${orangeScore}|${blueShots}|${orangeShots}|${blueSaves}|${orangeSaves}|${blueDemos}|${orangeDemos}|${bluePoints}|${orangePoints}`;
        if (guestStatsKey !== lanLastGuestStatsKey || lanRemotePlayers !== lanLastGuestPlayersRef) {
          lanLastGuestStatsKey = guestStatsKey;
          lanLastGuestPlayersRef = lanRemotePlayers;
          emitStats();
        }
        if (replayActive || prevGuestReplay !== replayActive) {
          const guestEffEndUi =
            replayGoalMomentSec +
            getReplayExplosionTailSec(
              isGoalExplosionStyle(snap.match.replayExplosion)
                ? snap.match.replayExplosion
                : getSlotExplosion(replayExplosionSlot)
            );
          const uiProg =
            useGuestReplayInterp && guestEffEndUi > 0
              ? Math.min(1, _guestInterpBall.replayTime / guestEffEndUi)
              : useGuestReplayInterp
                ? _guestInterpBall.replayProg
                : snap.match.replayProg;
          emitReplayState(
            replayAngleChanged || prevGuestReplay !== replayActive,
            uiProg,
            activeReplayAngle,
            guestReplaySlow
          );
        }

        if (matchWinner && matchWinner !== lanLastMatchWinner) {
          lanLastMatchWinner = matchWinner;
          options?.onMatchEnd?.(matchWinner);
        } else if (!matchWinner) {
          lanLastMatchWinner = null;
        }
      }

      if (!lanHostPaused && celebrationTimer > 0) {
        celebrationTimer = Math.max(0, celebrationTimer - effDt);
      }
      explosionState = goalExplosion.update(effDt);
      stepBumpSparks(effDt);
      stepBoomEffects(effDt);
      if (!replayActive && celebrationTimer <= 0 && ballSystem.group.children[0]) {
        _ballPos.copy(ballSystem.group.children[0].position);
      } else {
        ballSystem.getPosition(_ballPos);
      }

      const guestLocalViewer = getLocalViewerSlot();
      for (let i = 0; i < 8; i++) {
        const active = isSlotActive(i);
        slotMarkerMeshes[i].layers.set(0);
        nameSpriteCache[i].sprite.layers.set(0);
        const hasLabel = getCarNameplateLabel(i).length > 0 || (replayActive && guestLocalViewer !== null && i === guestLocalViewer);
        const showName =
          active &&
          (replayActive ? !replayCarDemoState[i] : (i !== lanMySlot && !carSlots[i].isDemolished())) &&
          hasLabel;
        const showDiamond = active && i !== lanMySlot && !replayActive && !carSlots[i].isDemolished() && !showName;
        slotMarkerMeshes[i].visible = showDiamond;
        nameSpriteCache[i].sprite.visible = showName;
        if (showDiamond || showName) {
          if (replayActive) {
            _aiPos.copy(carSlots[i].group.position);
          } else {
            carSlots[i].getPose(_aiPos, _aiFwd);
          }
          if (showDiamond) {
            slotMarkerMeshes[i].position.set(_aiPos.x, _aiPos.y + 1.12 + Math.sin(elapsed * 4.5 + i) * 0.04, _aiPos.z);
            slotMarkerMeshes[i].rotation.y = elapsed * 2.2;
          }
          if (showName) {
            nameSpriteCache[i].sprite.position.set(_aiPos.x, _aiPos.y + 1.52, _aiPos.z);
          }
        }
      }

      const guestHudChanged =
        hudP1.speedKmh !== prevHudP1.speedKmh ||
        hudP1.braking !== prevHudP1.braking ||
        hudP1.drifting !== prevHudP1.drifting ||
        hudP1.reversing !== prevHudP1.reversing ||
        hudP1.boosting !== prevHudP1.boosting ||
        hudP1.supersonic !== prevHudP1.supersonic ||
        hudP1.boost !== prevHudP1.boost ||
        hudP1.airborne !== prevHudP1.airborne ||
        hudP1.flipping !== prevHudP1.flipping ||
        hudP1.demolished !== prevHudP1.demolished ||
        hudP1.respawnSec !== prevHudP1.respawnSec;

      const liveGuestAudioAllowed =
        !paused &&
        !lanHostPaused &&
        !replayActive &&
        matchPhase !== 'ended' &&
        !hudP1.demolished;
      if (liveGuestAudioAllowed) {
        _vehicleAudioOut.speedKmh = hudP1.speedKmh;
        _vehicleAudioOut.boosting = hudP1.boosting;
        _vehicleAudioOut.brakingSkid = (hudP1.braking || hudP1.drifting) && !hudP1.airborne;
      } else {
        _vehicleAudioOut.speedKmh = 0;
        _vehicleAudioOut.boosting = false;
        _vehicleAudioOut.brakingSkid = false;
      }
      options?.onVehicleAudioUpdate?.(_vehicleAudioOut);

      const guestBoostStep =
        Math.abs(hudP1.boost - prevHudP1.boost) >= 2.5 ||
        (hudP1.boost <= 0 && prevHudP1.boost > 0) ||
        (hudP1.boost >= 100 && prevHudP1.boost < 100);
      const guestBoostHot =
        hudP1.boost !== prevHudP1.boost || hudP1.boosting !== prevHudP1.boosting || hudP1.boosting;
      const guestHudInterval = guestBoostStep ? 0 : guestBoostHot ? 0.045 : 0.25;
      if (guestHudChanged && (guestBoostStep || elapsed - lastHudEmitTime >= guestHudInterval)) {
        prevHudP1 = { ...hudP1 };
        lastHudEmitTime = elapsed;
        options?.onCarHudUpdate?.(prevHudP1);
        _dualHudOut.p1 = prevHudP1;
        _dualHudOut.p2 = hudP2;
        options?.onDualHudUpdate?.(_dualHudOut);
      }

      const guestCar = lanMySlot !== null ? carSlots[lanMySlot] : null;
      const showArrowGuest =
        Boolean(guestCar) &&
        activePreset === 'chase' &&
        !camRigP1.ballCam &&
        !replayActive &&
        !lanGoalBannerActive &&
        !chaseUserInspecting &&
        !guestCar!.isDemolished();
      arrowGroupP1.visible = showArrowGuest;
      arrowGroupP2.visible = false;
      if (showArrowGuest && guestCar) {
        updateBallPointerArrow(arrowGroupP1, guestCar, _ballPos, effDt, elapsed, 0);
      }

      if (replayActive) {
        const scorerGrp = carSlots[replayScorerSlot].group;
        const rawSx = scorerGrp.position.x;
        const rawSy = scorerGrp.position.y;
        const rawSz = scorerGrp.position.z;
        const camSnapCut =
          !replayFocusInit ||
          replayJustStartedCameraCut ||
          (replayAngleChanged && activeReplayAngle !== 'goalpost');
        if (camSnapCut) {
          _replayFocusPos.set(rawSx, rawSy, rawSz);
          replayFocusInit = true;
        } else {
          _replayFocusPos.x = THREE.MathUtils.damp(_replayFocusPos.x, rawSx, 14.0, effDt);
          _replayFocusPos.y = THREE.MathUtils.damp(_replayFocusPos.y, rawSy, 14.0, effDt);
          _replayFocusPos.z = THREE.MathUtils.damp(_replayFocusPos.z, rawSz, 14.0, effDt);
        }
        _repQuat.copy(scorerGrp.quaternion);
        ballSystem.getVelocity(_ballVel);
        const camExpStyle = isGoalExplosionStyle(lanLatestSnap?.match.replayExplosion)
          ? lanLatestSnap!.match.replayExplosion
          : getSlotExplosion(replayExplosionSlot);
        const camEffEnd = replayGoalMomentSec + getReplayExplosionTailSec(camExpStyle);
        const camProg =
          camEffEnd > 0
            ? Math.min(1, replayTime / camEffEnd)
            : lanLatestSnap?.match.replayProg ?? 0;
        updateCinematicReplayCamera(
          effDt,
          activeReplayAngle,
          camProg,
          _replayFocusPos.x,
          _replayFocusPos.y,
          _replayFocusPos.z,
          _repQuat.x,
          _repQuat.y,
          _repQuat.z,
          _repQuat.w,
          _ballPos.x,
          _ballPos.y,
          _ballPos.z,
          _ballVel.x,
          _ballVel.y,
          _ballVel.z,
          camSnapCut
        );
        replayJustStartedCameraCut = false;
      } else if (matchPhase === 'ended') {
        const winnerTeam: 'blue' | 'orange' =
          matchWinner ?? (blueScore >= orangeScore ? 'blue' : 'orange');
        updateMatchEndDirector(effDt, winnerTeam);
      } else if (!guestCar) {
        updateSpectateCamera(effDt, elapsed);
      } else if (activePreset === 'chase') {
        if (chaseUserInspecting && canManualCarOrbit()) {
          guestCar.getPose(_carPos, _carFwd);
          _inspectDelta.copy(_carPos).sub(_prevInspectCarPos);
          camera.position.add(_inspectDelta);
          controls.target.add(_inspectDelta);
          _prevInspectCarPos.copy(_carPos);
          controls.update();

          samplePerimeterNormal(camera.position.x, camera.position.z, _camPerim);
          if (_camPerim.sd > -0.58) {
            const push = _camPerim.sd + 0.58;
            camera.position.x -= _camPerim.hx * push;
            camera.position.z -= _camPerim.hz * push;
          }
          camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.38, ARENA.CEILING_H - 0.65);

          if (!inspectPointerDown) {
            inspectIdleTimer += effDt;
            if (inspectIdleTimer > 2.6) chaseUserInspecting = false;
          }
        } else {
          // Keep full chase camera on the car during goal explosion & post-goal free driving!
          updateChaseCameraRig(camera, camRigP1, guestCar, hudP1, effDt, true, false);
        }
      }

      boostPadsSystem.stepTimers(effDt, elapsed);
      boostPadsSystem.updateVisuals(elapsed);
      turfSystem.update(elapsed);
      updateJumbotronRig(effDt);
      arenaSystem.update(elapsed);
      if (activeQuality !== 'nokia' && activeQuality !== 'low') {
        crowdSystem.update(effDt, elapsed);
      }
      if (activePreset !== 'chase') {
        controls.update();
      }
    } else if (!paused) {
      showroomStageGroup.visible = false;
      boostPadsSystem.group.visible = true;

      if (onboardingActive) {
        updateOnboardingDirector(dt);
      }
      if (menuIdle) {
        turfSystem.update(elapsed);
        updateJumbotronRig(dt);
        arenaSystem.update(elapsed);
        renderLightingAndViewport(dt, elapsed, false, 0);
        return;
      }
      const timeScale = onboardingActive ? onboardingTimeScale : 1.0;
      const simDt = dt * timeScale;
      simClockSec += simDt;

      // Smooth Adaptive DPR scaler (safe cooldowns prevent touch backbuffer flicker while protecting High/Ultra FPS)
      const dprCooldown = activeQuality === 'nokia' ? 2.4 : isTouchDevice ? 6.0 : activeQuality === 'low' ? 6.0 : 10.0;
      if (
        !paused &&
        !renderSuspended &&
        !isSoftwareGl &&
        kickoffTimer <= 0 &&
        !replayActive &&
        celebrationTimer <= 0 &&
        elapsed > (activeQuality === 'nokia' ? 1.0 : 12) &&
        elapsed - lastDprAdjustAt >= dprCooldown
      ) {
        fpsSampleTime += rawDt;
        fpsSampleFrames += 1;
        const sampleWindow = activeQuality === 'nokia' ? 0.7 : 1.8;
        if (fpsSampleTime >= sampleWindow) {
          const avgFps = fpsSampleFrames / fpsSampleTime;
          const minDprFactor =
            activeQuality === 'nokia'
              ? 0.62
              : activeQuality === 'low'
                ? 0.68
                : activeQuality === 'ultra'
                  ? (isTouchDevice ? 0.72 : 0.75)
                  : (isTouchDevice ? 0.74 : 0.75);
          const lowFpsThresh = activeQuality === 'nokia' ? 32 : isTouchDevice ? 38 : 34;
          const neededLowStreak = activeQuality === 'nokia' ? 1 : isTouchDevice ? 2 : 3;
          if (avgFps < lowFpsThresh && dynDprFactor > minDprFactor) {
            lowFpsStreak += 1;
            highFpsStreak = 0;
            if (lowFpsStreak >= neededLowStreak) {
              dynDprFactor = Math.max(minDprFactor, dynDprFactor * 0.85);
              syncDynamicPixelRatio();
              lastDprAdjustAt = elapsed;
              lastDprDownAt = elapsed;
              lowFpsStreak = 0;
            }
          } else if (avgFps >= 57 && dynDprFactor < 1.0 && elapsed - lastDprDownAt > 45) {
            highFpsStreak += 1;
            lowFpsStreak = 0;
            if (highFpsStreak >= 2) {
              dynDprFactor = Math.min(1.0, dynDprFactor * 1.06);
              syncDynamicPixelRatio();
              lastDprAdjustAt = elapsed;
              highFpsStreak = 0;
            }
          } else {
            lowFpsStreak = 0;
            highFpsStreak = 0;
          }
          fpsSampleTime = 0;
          fpsSampleFrames = 0;
        }
      } else {
        fpsSampleTime = 0;
        fpsSampleFrames = 0;
      }

      // Fixed-Timestep Accumulator + Decoupled AI Step + Render Interpolation
      const physicsStepDt = getFixedPhysicsDt();
      const aiStepDt =
        activeQuality === 'nokia'
          ? 1 / 16
          : activeQuality === 'low'
            ? 1 / 24
            : activeQuality === 'medium'
              ? 1 / 30
              : isTouchDevice
                ? 1 / 35
                : 1 / 45;
      if (!replayActive) {
        const clampedAiDt = Math.min(rawDt, PHYSICS_CONFIG.maxFrameDt) * timeScale;
        aiAccum = Math.min(aiAccum + clampedAiDt, aiStepDt * 2);
        while (aiAccum >= aiStepDt) {
          runAiStep(aiStepDt);
          aiAccum -= aiStepDt;
        }
      }

      if (!replayActive && celebrationTimer <= 0) {
        const clampedDt = Math.min(rawDt, PHYSICS_CONFIG.maxFrameDt) * timeScale;
        const maxSubSteps = activeQuality === 'nokia' ? 5 : 8;
        physicsAccum = Math.min(physicsAccum + clampedDt, physicsStepDt * maxSubSteps);
        let subSteps = 0;
        while (physicsAccum >= physicsStepDt && subSteps < maxSubSteps) {
          for (let i = 0; i < 8; i++) {
            if (isSlotActive(i)) carSlots[i].snapshotPrevState();
          }
          ballSystem.snapshotPrevState();
          stepFixedPhysics(physicsStepDt);
          physicsAccum -= physicsStepDt;
          subSteps++;
          if (replayActive || celebrationTimer > 0) {
            physicsAccum = 0;
            break;
          }
        }
        if (!replayActive && celebrationTimer <= 0) {
          const alpha = THREE.MathUtils.clamp(physicsAccum / physicsStepDt, 0, 1);
          for (let i = 0; i < 8; i++) {
            if (isSlotActive(i)) {
              carSlots[i].applyRenderInterpolation(alpha);
              carSlots[i].updateVisuals(simDt);
            }
          }
          ballSystem.applyRenderInterpolation(alpha, simDt);
        }
      } else if (celebrationTimer > 0) {
        celebrationTimer -= simDt;
        const clampedDt = Math.min(rawDt, PHYSICS_CONFIG.maxFrameDt) * timeScale;
        const maxSubSteps = activeQuality === 'nokia' ? 5 : 8;
        physicsAccum = Math.min(physicsAccum + clampedDt, physicsStepDt * maxSubSteps);
        let celSubSteps = 0;
        while (physicsAccum >= physicsStepDt && celSubSteps < maxSubSteps) {
          for (let i = 0; i < 8; i++) {
            if (isSlotActive(i)) carSlots[i].snapshotPrevState();
          }
          ballSystem.snapshotPrevState();
          stepFixedPhysics(physicsStepDt);
          physicsAccum -= physicsStepDt;
          celSubSteps++;
        }
        const alpha = THREE.MathUtils.clamp(physicsAccum / physicsStepDt, 0, 1);
        for (let i = 0; i < 8; i++) {
          if (isSlotActive(i)) {
            carSlots[i].applyRenderInterpolation(alpha);
            carSlots[i].updateVisuals(simDt);
          }
        }
        ballSystem.applyRenderInterpolation(alpha, simDt);
        hudP1 = lanRole === 'host' && lanMySlot !== null ? slotHuds[lanMySlot] : slotHuds[0];
        hudP2 = slotHuds[4];

        if (postGoalRecordTimer <= 0 && replayDuration <= 0 && replayScoringTeam) {
          replayDuration = replayRecorder.freezeClip(10.5, activeSlotMask);
          replayGoalMomentSec =
            replayDuration > 0
              ? Math.max(0.35, replayRecorder.mapSimTimeToClip(exactGoalSimClock))
              : 0;
          replayDecisiveShotSec =
            replayScoringTeam && replayDuration > 0
              ? replayRecorder.getDecisiveShotTime(replayScoringTeam, replayGoalMomentSec - 0.04)
              : -1;
        }

        if (celebrationTimer <= 0) {
          celebrationTimer = 0;
          lanGoalBannerActive = null;
          if (postGoalRecordTimer > 0) {
            postGoalRecordTimer = 0;
            replayDuration = replayRecorder.freezeClip(10.5, activeSlotMask);
            replayGoalMomentSec =
              replayDuration > 0
                ? Math.max(0.35, replayRecorder.mapSimTimeToClip(exactGoalSimClock))
                : 0;
            replayDecisiveShotSec =
              replayScoringTeam && replayDuration > 0
                ? replayRecorder.getDecisiveShotTime(replayScoringTeam, replayGoalMomentSec - 0.04)
                : -1;
          }
          if (replayDuration >= 0.75 && replayScoringTeam) {
            options?.onSceneTransition?.('replay');
            goalExplosion.stop();
            replayActive = true;
            replayTime = 0;
            replayWallClockSec = 0;
            replayEndGoalBurstFired = false;
            replayEntryProgress = 0.6;
            lastReplayAngle = 'scorer';
            replayAngleChanged = true;
            replayFocusInit = false;
            replayJustStartedCameraCut = true;
            replayCarDemoState.fill(false);
            for (const c of carSlots) c.clearTrail();
            refreshAllNameplates(true);
            ballSystem.setVisible(true);
            for (const m of slotMarkerMeshes) m.visible = false;
            if (replayRecorder.sampleAt(0, _replaySample, activeSlotMask)) {
              for (let i = 0; i < 8; i++) {
                if (isSlotActive(i)) {
                  carSlots[i].applyReplayPose(_replaySample.cars[i], 0);
                }
              }
              ballSystem.applyReplayPose(_replaySample.ball, 0);
              ballSystem.setVisible(0 < replayGoalMomentSec);
              _ballPos.set(_replaySample.ball.x, _replaySample.ball.y, _replaySample.ball.z);
            }
            lanSyncAccum = 0.1;
            emitReplayState(true, 0, 'scorer', false);
          } else {
            finishGoalSequence();
          }
        }
      } else if (replayActive) {
        if (!replayScoringTeam || !Number.isFinite(replayDuration) || replayDuration < 0.75) {
          finishGoalSequence();
        } else {
          replayWallClockSec += dt;
          const replayExpTail = getReplayExplosionTailSec(getSlotExplosion(replayExplosionSlot));
          const effectiveEnd = replayGoalMomentSec + replayExpTail;
          const touchSlowW = getReplayTouchSlowMoWeight(replayTime);
          const slowMo = touchSlowW > 0.08;
          const safeDt = Math.max(dt, 1 / 240);
          const speedScale = THREE.MathUtils.lerp(1.0, 0.30, touchSlowW);
          const playbackDt = safeDt * speedScale;
          replayTime += playbackDt;
          const progress = effectiveEnd > 0 ? Math.min(1, replayTime / effectiveEnd) : 1;

          if (replayRecorder.sampleAt(Math.min(replayTime, replayDuration), _replaySample, activeSlotMask)) {
            for (let i = 0; i < 8; i++) {
              if (isSlotActive(i)) {
                const prevDemo = replayCarDemoState[i];
                const nowDemo = Boolean(_replaySample.cars[i].demo);
                replayCarDemoState[i] = nowDemo;
                carSlots[i].applyReplayPose(_replaySample.cars[i], playbackDt);
                if (!prevDemo && nowDemo) {
                  const victimTeam: 'blue' | 'orange' = i < 4 ? 'blue' : 'orange';
                  const attackerTeam: 'blue' | 'orange' = victimTeam === 'blue' ? 'orange' : 'blue';
                  const attackerSlot = attackerTeam === 'blue' ? 0 : 4;
                  _demoOrigin.set(
                    _replaySample.cars[i].x,
                    Math.max(0.35, _replaySample.cars[i].y + 0.35),
                    _replaySample.cars[i].z
                  );
                  goalExplosion.trigger(attackerTeam, _demoOrigin, 'classic', undefined, true);
                  spawnBoomText(_demoOrigin.x, _demoOrigin.y + 0.75, _demoOrigin.z);
                  triggerBumpSparks(_demoOrigin.x, _demoOrigin.y, _demoOrigin.z, 26);
                  options?.onDemolition?.(attackerTeam);
                }
              } else {
                replayCarDemoState[i] = false;
              }
            }
            ballSystem.applyReplayPose(_replaySample.ball, playbackDt);
            ballSystem.setVisible(replayTime < replayGoalMomentSec);
            _ballPos.set(_replaySample.ball.x, _replaySample.ball.y, _replaySample.ball.z);
          }

          if (replayTime >= replayGoalMomentSec && !replayEndGoalBurstFired && replayScoringTeam) {
            replayEndGoalBurstFired = true;
            ballSystem.setVisible(false);
            _goalFocus.copy(_ballPos);
            const repExp = getSlotExplosion(replayExplosionSlot);
            const repSkyText = getSlotSkyText(replayExplosionSlot);
            goalExplosion.trigger(replayScoringTeam, _ballPos, repExp, repSkyText);
            goalFovPunch = repExp === 'classic' ? 2.2 : 3.2;
            options?.onReplayGoalBurst?.(
              replayScoringTeam,
              repExp,
              replayScorerName,
              replayAssisterName || undefined
            );
          }

          // Stay on Scorer Ball-Cam until the ball enters the goal, then immediately cut dead-center onto the 3D Goal Explosion!
          const nextAngle: ReplayAngleId =
            replayTime < Math.max(0.35, replayGoalMomentSec) ? 'scorer' : 'goalpost';
          activeReplayAngle = nextAngle;
          replayAngleChanged = activeReplayAngle !== lastReplayAngle;
          if (replayAngleChanged && activeReplayAngle === 'goalpost') {
            replayEntryProgress = progress;
          }
          lastReplayAngle = activeReplayAngle;
          emitReplayState(replayAngleChanged, progress, activeReplayAngle, slowMo);

          if (
            !Number.isFinite(replayTime) ||
            replayTime >= Math.max(effectiveEnd + 0.15, 0.25) ||
            replayTime > 18.0
          ) {
            finishGoalSequence();
          }
        }
      }

      const fxDt = onboardingActive ? dt * onboardingTimeScale : dt;
      explosionState = goalExplosion.update(fxDt);
      stepBumpSparks(fxDt);
      stepBoomEffects(fxDt);

      const isTwoPlayerSplitLive =
        lanRole === null && activeGameMode === '2p' && activeSplitLayout === 'split' && !replayActive;
      for (let i = 0; i < 8; i++) {
        const active = isSlotActive(i);
        const demo = carSlots[i].isDemolished();
        const isLocalSingleTag =
          (lanRole !== null && i === lanMySlot) ||
          (lanRole === null && activeGameMode !== '2p' && i === 0);

        if (isTwoPlayerSplitLive && (i === 0 || i === 4)) {
          const targetLayer = i === 0 ? 2 : 1;
          slotMarkerMeshes[i].layers.set(targetLayer);
          nameSpriteCache[i].sprite.layers.set(targetLayer);
        } else {
          slotMarkerMeshes[i].layers.set(0);
          nameSpriteCache[i].sprite.layers.set(0);
        }

        const localViewer = getLocalViewerSlot();
        const hasLabel = getCarNameplateLabel(i).length > 0 || (replayActive && localViewer !== null && i === localViewer);
        const showName =
          active &&
          (replayActive ? !replayCarDemoState[i] : (!demo && (isTwoPlayerSplitLive ? true : !isLocalSingleTag))) &&
          hasLabel;
        const showDiamond =
          active &&
          !replayActive &&
          !demo &&
          !showName &&
          (isTwoPlayerSplitLive ? true : !isLocalSingleTag);
        slotMarkerMeshes[i].visible = showDiamond;
        nameSpriteCache[i].sprite.visible = showName;
        if (showDiamond || showName) {
          if (replayActive) {
            _aiPos.copy(carSlots[i].group.position);
          } else {
            carSlots[i].getPose(_aiPos, _aiFwd);
          }
          if (showDiamond) {
            slotMarkerMeshes[i].position.set(_aiPos.x, _aiPos.y + 1.12 + Math.sin(elapsed * 4.5 + i) * 0.04, _aiPos.z);
            slotMarkerMeshes[i].rotation.y = elapsed * 2.2;
          }
          if (showName) {
            nameSpriteCache[i].sprite.position.set(_aiPos.x, _aiPos.y + 1.52, _aiPos.z);
          }
        }
      }

      // Broadcast authoritative Host Snapshot at steady 40Hz (1v1/2v2) or 30Hz (3v3/4v4) cadence
      if (hasActiveRemoteHumans() && lanClient) {
        lanSyncAccum += rawDt;
        const syncCadence = activeMatchSize === '1v1' || activeMatchSize === '2v2' ? 1 / 40 : 1 / 30;
        if (lanSyncAccum >= syncCadence) {
          lanSyncAccum = Math.max(0, Math.min(syncCadence * 0.5, lanSyncAccum - syncCadence));
          broadcastHostSnapshot();
        }
      } else {
        lanSyncAccum = 0;
      }

      const activePrimaryHud =
        lanRole === 'host'
          ? lanMySlot !== null
            ? slotHuds[lanMySlot]
            : _spectatorFallbackHud
          : hudP1;

      const changed1 =
        activePrimaryHud.speedKmh !== prevHudP1.speedKmh ||
        activePrimaryHud.braking !== prevHudP1.braking ||
        activePrimaryHud.drifting !== prevHudP1.drifting ||
        activePrimaryHud.reversing !== prevHudP1.reversing ||
        activePrimaryHud.boosting !== prevHudP1.boosting ||
        activePrimaryHud.supersonic !== prevHudP1.supersonic ||
        activePrimaryHud.boost !== prevHudP1.boost ||
        activePrimaryHud.airborne !== prevHudP1.airborne ||
        activePrimaryHud.flipping !== prevHudP1.flipping ||
        activePrimaryHud.demolished !== prevHudP1.demolished ||
        activePrimaryHud.respawnSec !== prevHudP1.respawnSec;

      const changed2 =
        activeGameMode === '2p' &&
        (hudP2.speedKmh !== prevHudP2.speedKmh ||
          hudP2.boost !== prevHudP2.boost ||
          hudP2.boosting !== prevHudP2.boosting ||
          hudP2.supersonic !== prevHudP2.supersonic ||
          hudP2.demolished !== prevHudP2.demolished ||
          hudP2.respawnSec !== prevHudP2.respawnSec);

      const isNowSupersonic =
        !replayActive &&
        celebrationTimer <= 0 &&
        activePrimaryHud.supersonic;
      if (isNowSupersonic && !prevPrimarySupersonic) {
        options?.onSupersonic?.();
      }
      prevPrimarySupersonic = isNowSupersonic;

      if (paused || replayActive || celebrationTimer > 0) {
        options?.onBallRoll?.(0);
      }

      const liveHostAudioAllowed =
        !paused &&
        !replayActive &&
        matchPhase !== 'ended' &&
        !activePrimaryHud.demolished;
      if (liveHostAudioAllowed) {
        _vehicleAudioOut.speedKmh = activePrimaryHud.speedKmh;
        _vehicleAudioOut.boosting = activePrimaryHud.boosting;
        _vehicleAudioOut.brakingSkid =
          (activePrimaryHud.braking || activePrimaryHud.drifting) &&
          !activePrimaryHud.airborne;
      } else {
        _vehicleAudioOut.speedKmh = 0;
        _vehicleAudioOut.boosting = false;
        _vehicleAudioOut.brakingSkid = false;
      }
      options?.onVehicleAudioUpdate?.(_vehicleAudioOut);

      const boostStep =
        Math.abs(activePrimaryHud.boost - prevHudP1.boost) >= (activeQuality === 'nokia' ? 5 : 2.5) ||
        (activePrimaryHud.boost <= 0 && prevHudP1.boost > 0) ||
        (activePrimaryHud.boost >= 100 && prevHudP1.boost < 100) ||
        (activeGameMode === '2p' &&
          (Math.abs(hudP2.boost - prevHudP2.boost) >= (activeQuality === 'nokia' ? 5 : 2.5) ||
            (hudP2.boost <= 0 && prevHudP2.boost > 0) ||
            (hudP2.boost >= 100 && prevHudP2.boost < 100)));
      const boostHot =
        activePrimaryHud.boost !== prevHudP1.boost ||
        activePrimaryHud.boosting !== prevHudP1.boosting ||
        activePrimaryHud.boosting ||
        (activeGameMode === '2p' &&
          (hudP2.boost !== prevHudP2.boost || hudP2.boosting !== prevHudP2.boosting || hudP2.boosting));
      const hudEmitInterval = boostStep
        ? 0
        : boostHot
          ? (activeQuality === 'nokia' ? 0.085 : 0.045)
          : (activeQuality === 'nokia' ? 0.32 : 0.25);
      if ((changed1 || changed2) && (boostStep || elapsed - lastHudEmitTime >= hudEmitInterval)) {
        prevHudP1 = { ...activePrimaryHud };
        prevHudP2 = { ...hudP2 };
        lastHudEmitTime = elapsed;
        options?.onCarHudUpdate?.(prevHudP1);
        _dualHudOut.p1 = prevHudP1;
        _dualHudOut.p2 = prevHudP2;
        options?.onDualHudUpdate?.(_dualHudOut);
      }

      // Update Car-Cam Ball Direction Arrows (use render-interpolated ball pose during live play)
      if (!replayActive && celebrationTimer <= 0 && ballSystem.group.children[0]) {
        _ballPos.copy(ballSystem.group.children[0].position);
      } else {
        ballSystem.getPosition(_ballPos);
      }
      const primaryIdx = lanRole === 'host' ? lanMySlot : 0;
      const localCar = primaryIdx !== null ? carSlots[primaryIdx] : null;
      const isTwoPlayerSplitArrow =
        activeGameMode === '2p' &&
        lanRole === null &&
        activeSplitLayout === 'split';
      const showArrow1 =
        Boolean(localCar) &&
        activePreset === 'chase' &&
        !camRigP1.ballCam &&
        !replayActive &&
        celebrationTimer <= 0 &&
        !chaseUserInspecting &&
        !localCar!.isDemolished();
      arrowGroupP1.visible = showArrow1;
      if (showArrow1 && localCar) {
        updateBallPointerArrow(
          arrowGroupP1,
          localCar,
          _ballPos,
          dt,
          elapsed,
          isTwoPlayerSplitArrow ? 1 : 0
        );
      }

      const showArrow2 =
        isTwoPlayerSplitArrow &&
        activePreset === 'chase' &&
        !camRigP2.ballCam &&
        !replayActive &&
        celebrationTimer <= 0 &&
        !aiCarSystem.isDemolished();
      arrowGroupP2.visible = showArrow2;
      if (showArrow2) {
        updateBallPointerArrow(arrowGroupP2, aiCarSystem, _ballPos, dt, elapsed, 2);
      }

      // Refresh primary poses for camera block (synced to render-interpolated group poses)
      const activePrimaryCar = localCar ?? carSystem;
      activePrimaryCar.getPose(_carPos, _carFwd, _carUp);
      if (!activePrimaryCar.isDemolished()) {
        _carPos.copy(activePrimaryCar.group.position);
        _carFwd.set(0, 0, 1).applyQuaternion(activePrimaryCar.group.quaternion).normalize();
        _carUp.set(0, 1, 0).applyQuaternion(activePrimaryCar.group.quaternion).normalize();
      }
      aiCarSystem.getPose(_aiPos, _aiFwd, _aiUp);
      if (!aiCarSystem.isDemolished()) {
        _aiPos.copy(aiCarSystem.group.position);
        _aiFwd.set(0, 0, 1).applyQuaternion(aiCarSystem.group.quaternion).normalize();
        _aiUp.set(0, 1, 0).applyQuaternion(aiCarSystem.group.quaternion).normalize();
      }

      // Camera Choreography
      if (replayActive) {
        const scorerPose =
          _replaySample.cars[replayScorerSlot] ??
          (replayScoringTeam === 'orange' ? _replaySample.cars[4] : _replaySample.cars[0]);
        const bPose = _replaySample.ball;
        const replayExpTail = getReplayExplosionTailSec(getSlotExplosion(replayExplosionSlot));
        const effectiveEnd = replayGoalMomentSec + replayExpTail;
        const replayProg = effectiveEnd > 0 ? Math.min(1, replayTime / effectiveEnd) : 1;

        // Smart Rocket League Replay Director: focus on the assister during the pass setup,
        // or whichever active player is closest to the ball/goal early in the play, then smoothly glide onto the scorer!
        let targetCarX = scorerPose.x;
        let targetCarY = scorerPose.y;
        let targetCarZ = scorerPose.z;
        const assistPose =
          replayAssisterSlot !== null &&
          replayAssisterSlot !== replayScorerSlot &&
          isSlotActive(replayAssisterSlot)
            ? _replaySample.cars[replayAssisterSlot]
            : null;
        const timeBeforeGoal = replayGoalMomentSec - replayTime;

        if (assistPose && !assistPose.demo && timeBeforeGoal > 0.55) {
          const handoffSec =
            replayDecisiveShotSec > 0
              ? Math.max(0.45, replayDecisiveShotSec - 0.55)
              : Math.max(0.45, replayGoalMomentSec * 0.46);
          const blendToScorer = THREE.MathUtils.smoothstep(
            (replayTime - (handoffSec - 0.35)) / 0.7,
            0,
            1
          );
          targetCarX = THREE.MathUtils.lerp(assistPose.x, scorerPose.x, blendToScorer);
          targetCarY = THREE.MathUtils.lerp(assistPose.y, scorerPose.y, blendToScorer);
          targetCarZ = THREE.MathUtils.lerp(assistPose.z, scorerPose.z, blendToScorer);
        } else if (timeBeforeGoal > 0.85) {
          const goalZRef = replayScoringTeam === 'blue' ? ARENA.HALF_L : -ARENA.HALF_L;
          const scorerBallDist = Math.hypot(scorerPose.x - bPose.x, scorerPose.z - bPose.z);
          let bestIdx = -1;
          let bestScore = scorerBallDist + Math.abs(scorerPose.z - goalZRef) * 0.18;
          for (let ci = 0; ci < 8; ci++) {
            if (ci === replayScorerSlot || !isSlotActive(ci)) continue;
            const cp = _replaySample.cars[ci];
            if (!cp || cp.demo) continue;
            const dBall = Math.hypot(cp.x - bPose.x, cp.z - bPose.z);
            const dGoal = Math.abs(cp.z - goalZRef);
            const weighted = dBall + dGoal * 0.18;
            if (dBall < scorerBallDist * 0.68 && weighted < bestScore) {
              bestScore = weighted;
              bestIdx = ci;
            }
          }
          if (bestIdx >= 0) {
            const cp = _replaySample.cars[bestIdx];
            const handoffW = THREE.MathUtils.smoothstep((1.45 - timeBeforeGoal) / 0.6, 0, 1);
            targetCarX = THREE.MathUtils.lerp(cp.x, scorerPose.x, handoffW);
            targetCarY = THREE.MathUtils.lerp(cp.y, scorerPose.y, handoffW);
            targetCarZ = THREE.MathUtils.lerp(cp.z, scorerPose.z, handoffW);
          }
        }

        const hostCamSnapCut = !replayFocusInit || replayJustStartedCameraCut;
        if (hostCamSnapCut) {
          _replayFocusPos.set(targetCarX, targetCarY, targetCarZ);
          replayFocusInit = true;
        } else {
          _replayFocusPos.x = THREE.MathUtils.damp(_replayFocusPos.x, targetCarX, 6.2, dt);
          _replayFocusPos.y = THREE.MathUtils.damp(_replayFocusPos.y, targetCarY, 6.2, dt);
          _replayFocusPos.z = THREE.MathUtils.damp(_replayFocusPos.z, targetCarZ, 6.2, dt);
        }

        updateCinematicReplayCamera(
          dt,
          activeReplayAngle,
          replayProg,
          _replayFocusPos.x,
          _replayFocusPos.y,
          _replayFocusPos.z,
          scorerPose.rx,
          scorerPose.ry,
          scorerPose.rz,
          scorerPose.rw,
          bPose.x,
          bPose.y,
          bPose.z,
          bPose.vx,
          bPose.vy,
          bPose.vz,
          hostCamSnapCut
        );
        replayJustStartedCameraCut = false;
      } else if (activePreset === 'chase') {
        if (matchPhase === 'ended') {
          const winnerTeam: 'blue' | 'orange' =
            matchWinner ?? (blueScore >= orangeScore ? 'blue' : 'orange');
          updateMatchEndDirector(dt, winnerTeam);
        } else if (celebrationTimer > 0) {
          // Rocket League Post-Goal Freedom: keep chase cam immediately locked to player's car so player sees the explosion, gets launched, and retains FULL control!
          const primaryCar = lanRole === 'host' && lanMySlot !== null ? carSlots[lanMySlot] : carSystem;
          updateChaseCameraRig(camera, camRigP1, primaryCar, hudP1, dt, true, false);
          if (activeGameMode === '2p' && lanRole === null && activeSplitLayout === 'split') {
            updateChaseCameraRig(cameraP2, camRigP2, aiCarSystem, hudP2, dt, false, false);
          }
        } else if (kickoffTimer > 0) {
          const primaryCar = lanRole === 'host' && lanMySlot !== null ? carSlots[lanMySlot] : carSystem;
          primaryCar.getPose(_carPos, _carFwd);
          _carHorizFwd.set(_carFwd.x, 0, _carFwd.z);
          if (_carHorizFwd.lengthSq() > 1e-6) _carHorizFwd.normalize();
          else _carHorizFwd.set(0, 0, 1);

          if (matchIntroActive) {
            const p = THREE.MathUtils.clamp(1 - kickoffTimer / matchIntroDur, 0, 1);
            const jumboY = arenaSystem.getJumbotronY();
            // Compute exact final chase-cam kickoff pose behind player's car
            _kickoffCamPos
              .copy(_carPos)
              .addScaledVector(_carHorizFwd, -4.15)
              .addScaledVector(_worldUpVec, 1.56);
            _kickoffTarget
              .copy(_carPos)
              .addScaledVector(_carHorizFwd, 6.5)
              .addScaledVector(_worldUpVec, 1.18);

            const maxSweepX = Math.min(10.5, ARENA.HALF_W - 3.0);
            const sweepZStart = Math.min(19.2, ARENA.HALF_L - 3.2);
            const sweepZEnd = Math.min(15.2, ARENA.HALF_L - 4.0);

            if (p < 0.48) {
              // Phase 1: Pro broadcast arc sweeping past the descending Jumbotron over midfield
              const t1 = THREE.MathUtils.smoothstep(p / 0.48, 0, 1);
              const camX = THREE.MathUtils.lerp(-maxSweepX, maxSweepX * 0.52, t1);
              const camZ = THREE.MathUtils.lerp(sweepZStart, sweepZEnd, Math.sin(t1 * Math.PI * 0.5));
              const camY = THREE.MathUtils.lerp(jumboY + 2.2, jumboY - 0.55, t1);
              _introCamPos.set(camX, Math.min(camY, ARENA.CEILING_H - 1.2), camZ);
              _introTarget.set(0, THREE.MathUtils.lerp(jumboY + 0.25, jumboY - 0.1, t1), 0);
              camera.position.copy(_introCamPos);
              controls.target.copy(_introTarget);
              const wantFov = THREE.MathUtils.lerp(BASE_FOV - 7, BASE_FOV - 3, t1);
              if (Math.abs(camera.fov - wantFov) > 0.04) {
                camera.fov = wantFov;
                camera.updateProjectionMatrix();
              }
            } else {
              // Phase 2: Smooth swoop down from the retracting Jumbotron into chase cam before GO!
              const t2 = THREE.MathUtils.smoothstep((p - 0.48) / 0.44, 0, 1);
              const startX = maxSweepX * 0.52;
              const startY = Math.min(jumboY - 0.55, ARENA.CEILING_H - 1.2);
              const startZ = sweepZEnd;
              _introCamPos.set(startX, startY, startZ).lerp(_kickoffCamPos, t2);
              _introCamPos.y += Math.sin(t2 * Math.PI) * 1.9;
              _introTarget.set(0, jumboY * (1 - t2 * 0.55), 0).lerp(_kickoffTarget, t2);
              camera.position.copy(_introCamPos);
              controls.target.copy(_introTarget);
              const wantFov = THREE.MathUtils.lerp(BASE_FOV - 3, BASE_FOV, t2);
              if (Math.abs(camera.fov - wantFov) > 0.04) {
                camera.fov = wantFov;
                camera.updateProjectionMatrix();
              }
            }
            camera.up.set(0, 1, 0);
            camera.lookAt(controls.target);
            resetCamRig(camRigP1, primaryCar);
          } else {
            const kp = THREE.MathUtils.smoothstep(1 - kickoffTimer / 1.65, 0, 1);
            const backDist = THREE.MathUtils.lerp(4.85, 4.15, kp);
            const heightOffset = THREE.MathUtils.lerp(1.85, 1.56, kp);
            _kickoffCamPos
              .copy(_carPos)
              .addScaledVector(_carHorizFwd, -backDist)
              .addScaledVector(_worldUpVec, heightOffset);
            _kickoffTarget
              .copy(_carPos)
              .addScaledVector(_carHorizFwd, 6.5)
              .addScaledVector(_worldUpVec, 1.18);
            _kickoffTarget.lerp(_ballPos, (1 - kp) * 0.22);
            camera.position.copy(_kickoffCamPos);
            controls.target.copy(_kickoffTarget);
            camera.up.set(0, 1, 0);
            camera.lookAt(_kickoffTarget);
            resetCamRig(camRigP1, primaryCar);
          }

          const backDist = 4.35;
          const heightOffset = 1.65;
          const kp = THREE.MathUtils.smoothstep(1 - kickoffTimer / (matchIntroActive ? matchIntroDur : 1.65), 0, 1);

          if (activeGameMode === '2p' && activeSplitLayout === 'split') {
            _carHorizFwd.set(_aiFwd.x, 0, _aiFwd.z);
            if (_carHorizFwd.lengthSq() > 1e-6) _carHorizFwd.normalize();
            else _carHorizFwd.set(0, 0, -1);
            cameraP2.position
              .copy(_aiPos)
              .addScaledVector(_carHorizFwd, -backDist)
              .addScaledVector(_worldUpVec, heightOffset);
            _kickoffTarget
              .copy(_aiPos)
              .addScaledVector(_carHorizFwd, 6.5)
              .addScaledVector(_worldUpVec, 1.18);
            _kickoffTarget.lerp(_ballPos, (1 - kp) * 0.22);
            cameraP2.up.set(0, 1, 0);
            cameraP2.lookAt(_kickoffTarget);
            resetCamRig(camRigP2, aiCarSystem);
          }
        } else if (chaseUserInspecting && canManualCarOrbit()) {
          const primaryCar = lanRole === 'host' && lanMySlot !== null ? carSlots[lanMySlot] : carSystem;
          primaryCar.getPose(_carPos, _carFwd);
          _inspectDelta.copy(_carPos).sub(_prevInspectCarPos);
          camera.position.add(_inspectDelta);
          controls.target.add(_inspectDelta);
          _prevInspectCarPos.copy(_carPos);
          controls.update();

          samplePerimeterNormal(camera.position.x, camera.position.z, _camPerim);
          if (_camPerim.sd > -0.58) {
            const push = _camPerim.sd + 0.58;
            camera.position.x -= _camPerim.hx * push;
            camera.position.z -= _camPerim.hz * push;
          }
          camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.38, ARENA.CEILING_H - 0.65);

          if (!inspectPointerDown) {
            inspectIdleTimer += dt;
            if (inspectIdleTimer > 2.6) chaseUserInspecting = false;
          }
        } else if (activeGameMode === '2p' && activeSplitLayout === 'shared') {
          const midX = (_carPos.x + _aiPos.x + _ballPos.x) / 3;
          const midZ = (_carPos.z + _aiPos.z + _ballPos.z) / 3;
          const spread = Math.max(
            _carPos.distanceTo(_aiPos),
            _carPos.distanceTo(_ballPos),
            _aiPos.distanceTo(_ballPos)
          );
          const camX = THREE.MathUtils.clamp(36 + spread * 0.45, 42, 76);
          const camY = THREE.MathUtils.clamp(14 + spread * 0.3, 14, 32);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, camX, 4.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, camY, 4.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, THREE.MathUtils.clamp(midZ * 0.65, -28, 28), 4.5, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, midX * 0.45, 6.0, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, Math.max(0.8, _ballPos.y * 0.55), 6.0, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, midZ * 0.85, 6.0, dt);
          camera.up.set(0, 1, 0);
          camera.lookAt(controls.target);
        } else if (onboardingActive && onboardingPhase === 'cue') {
          // Close hype slow-mo zoom camera during onboarding cue moment
          _carHorizFwd.set(_carFwd.x, 0, _carFwd.z);
          if (_carHorizFwd.lengthSq() < 1e-4) _carHorizFwd.set(0, 0, 1);
          else _carHorizFwd.normalize();
          const sideSign = onboardingStepIdx === 4 ? -1 : 1;
          _kickoffCamPos
            .copy(_carPos)
            .addScaledVector(_carHorizFwd, -3.5)
            .addScaledVector(_worldUpVec, 1.15);
          _kickoffCamPos.x += -_carHorizFwd.z * sideSign * 1.45;
          _kickoffCamPos.z += _carHorizFwd.x * sideSign * 1.45;
          _kickoffTarget.lerpVectors(_carPos, _ballPos, 0.48);
          _kickoffTarget.y = Math.max(0.75, _kickoffTarget.y);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _kickoffCamPos.x, 12.0, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _kickoffCamPos.y, 12.0, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _kickoffCamPos.z, 12.0, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _kickoffTarget.x, 14.0, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _kickoffTarget.y, 14.0, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _kickoffTarget.z, 14.0, dt);
          camera.up.set(0, 1, 0);
          camera.lookAt(controls.target);
          if (Math.abs(camera.fov - 48) > 0.1) {
            camera.fov = THREE.MathUtils.damp(camera.fov, 48, 10.0, dt);
            camera.updateProjectionMatrix();
          }
        } else if (lanRole === 'host' && lanMySlot === null) {
          updateSpectateCamera(dt, elapsed);
        } else {
          const primaryCar = lanRole === 'host' && lanMySlot !== null ? carSlots[lanMySlot] : carSystem;
          updateChaseCameraRig(camera, camRigP1, primaryCar, hudP1, dt, true);
          if (activeGameMode === '2p' && lanRole === null && activeSplitLayout === 'split') {
            updateChaseCameraRig(cameraP2, camRigP2, aiCarSystem, hudP2, dt, false);
          }
        }
      } else if (camTransitionActive) {
        if (isSoftwareGl) {
          camera.position.copy(desiredCamPos);
          controls.target.copy(desiredTarget);
          camTransitionActive = false;
        } else {
          const lambda = 4.6;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, lambda, dt);
          camera.up.set(0, 1, 0);
          camera.lookAt(controls.target);
          if (
            camera.position.distanceToSquared(desiredCamPos) < 0.04 &&
            controls.target.distanceToSquared(desiredTarget) < 0.02
          ) {
            camTransitionActive = false;
          }
        }
      }

      boostPadsSystem.updateVisuals(elapsed);
      turfSystem.update(elapsed);
      updateJumbotronRig(dt);
      arenaSystem.update(elapsed);
      if (activeQuality !== 'nokia' && activeQuality !== 'low') {
        crowdSystem.update(dt, elapsed);
      }
      if (activePreset !== 'chase' && !camTransitionActive) {
        controls.update();
      }
    } else {
      showroomStageGroup.visible = false;
      boostPadsSystem.group.visible = true;
      options?.onBallRoll?.(0);
      _vehicleAudioOut.speedKmh = 0;
      _vehicleAudioOut.boosting = false;
      _vehicleAudioOut.brakingSkid = false;
      options?.onVehicleAudioUpdate?.(_vehicleAudioOut);
      if (lanRole === 'host' && hasActiveRemoteHumans() && lanClient) {
        lanSyncAccum += rawDt;
        if (lanSyncAccum >= 0.1) {
          lanSyncAccum = 0;
          broadcastHostSnapshot();
        }
      } else {
        lanSyncAccum = 0;
      }
    }

      const freezeSceneVisuals = lanRole === 'guest' ? lanHostPaused : paused;
      renderLightingAndViewport(
        freezeSceneVisuals ? 0 : dt,
        elapsed,
        false,
        freezeSceneVisuals ? 0 : explosionState.shakeIntensity
      );

      if (perfStatsEnabled) {
        const nowMs = performance.now();
        perfFrameCount += 1;
        perfCpuMsAccum += nowMs - tickStartMs;
        const windowMs = nowMs - perfSampleStart;
        if (windowMs >= 450) {
          const fps = Math.round((perfFrameCount * 1000) / windowMs);
          const frameMs = Math.round((perfCpuMsAccum / perfFrameCount) * 10) / 10;
          const drawCalls = renderer.info.render.calls;
          options?.onPerfStatsUpdate?.({ fps, drawCalls, frameMs });
          perfSampleStart = nowMs;
          perfFrameCount = 0;
          perfCpuMsAccum = 0;
        }
      }
    } catch (err) {
      console.error('[StadiumScene tick error]', err);
    }

    if (!disposed && shouldRunLoop()) {
      scheduleNextFrame();
    }
  }

  function renderLightingAndViewport(
    dt: number,
    elapsed: number,
    snapAtmosphere: boolean,
    shakeIntensity: number
  ) {
    // Indoor/Roofed Arena Atmosphere Update (zero rain & zero wet turf)
    const wState =
      activeQuality === 'nokia'
        ? _nokiaWeatherState
        : weatherSystem.update(dt, elapsed, camera.position);
    turfSystem.setWetness(0);
    if (lastRainSoundSent !== 0) {
      lastRainSoundSent = 0;
      options?.onWeatherIntensityChange?.(0);
    }

    const atm = ATMOSPHERES[targetAtmosphere];
    const blend = snapAtmosphere || isSoftwareGl ? 1 : 1 - Math.exp(-3.2 * dt);

    let targetFogDensity = atm.fogDensity;
    let targetSunIntensity = atm.sunIntensity;
    let targetHemiIntensity = atm.hemiIntensity;
    let targetExposure = atm.exposure;
    let targetFloodIntensity = atm.floodIntensity;

    _themeSkyTop.copy(atm.skyTop);
    _themeSkyHoriz.copy(atm.skyHorizon);
    _themeFogCol.copy(atm.fogColor);
    _themeSunCol.copy(atm.sunColor);
    _themeHemiSky.copy(atm.hemiSky);
    _themeHemiGround.copy(atm.hemiGround);

    if (activeArenaTheme === 'orbital') {
      const tintAmt = targetAtmosphere === 'night' ? 0.65 : 0.35;
      _themeSkyTop.lerp(_orbitalSkyTint, tintAmt);
      _themeSkyHoriz.lerp(_orbitalHorizTint, tintAmt);
      _themeFogCol.lerp(_orbitalFogTint, tintAmt);
      targetFogDensity = atm.fogDensity * 0.82;
      targetFloodIntensity = Math.max(atm.floodIntensity, 2.45);
    } else if (activeArenaTheme === 'cyber') {
      const tintAmt = targetAtmosphere === 'night' ? 0.65 : 0.34;
      _themeSkyTop.lerp(_cyberSkyTint, tintAmt);
      _themeSkyHoriz.lerp(_cyberHorizTint, tintAmt);
      _themeFogCol.lerp(_cyberFogTint, tintAmt);
      targetFloodIntensity = Math.max(atm.floodIntensity, 2.75);
    }

    if (wState.skyDim > 0.01 || wState.fogBoost > 0.01) {
      _themeSkyTop.lerp(_themeFogCol, wState.skyDim * 0.25);
      _themeSkyHoriz.lerp(_themeFogCol, wState.skyDim * 0.20 + wState.fogBoost * 0.12);
      targetFogDensity += wState.fogBoost * 0.0020;
      targetSunIntensity *= 1 - wState.skyDim * 0.35;
      targetFloodIntensity += wState.floodBoost * 1.15;
    }
    if (wState.lightningFlash > 0.02) {
      targetSunIntensity += wState.lightningFlash * 4.5;
      targetHemiIntensity += wState.lightningFlash * 0.85;
    }

    if (activeQuality === 'nokia') {
      targetHemiIntensity = Math.max(targetHemiIntensity * 1.18, 0.95);
      targetSunIntensity *= 1.08;
      rimLight.intensity = 0;
    } else if (activeQuality === 'low') {
      // Fast mode: balanced, natural stadium lighting without enabling shadows, rimLight, or fog
      targetHemiIntensity = Math.max(targetHemiIntensity * 1.26, 1.05);
      targetSunIntensity *= 1.12;
      targetExposure = atm.exposure * 1.04;
      rimLight.intensity = 0;
    } else if (isTouchDevice && activeQuality === 'medium') {
      targetHemiIntensity = Math.max(targetHemiIntensity * 1.10, 0.82);
      rimLight.intensity = 0;
    } else {
      rimLight.intensity = 0.50;
    }

    skyUniforms.uTopColor.value.lerp(_themeSkyTop, blend);
    skyUniforms.uHorizonColor.value.lerp(_themeSkyHoriz, blend);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(_themeFogCol, blend);
      scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetFogDensity, blend);
    }
    keyLight.color.lerp(_themeSunCol, blend);
    keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, targetSunIntensity, blend);
    keyLight.position.lerp(atm.sunPos, blend);
    hemiLight.color.lerp(_themeHemiSky, blend);
    hemiLight.groundColor.lerp(_themeHemiGround, blend);
    hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, targetHemiIntensity, blend);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(
      renderer.toneMappingExposure,
      targetExposure,
      blend
    );
    const floodDiff = arenaSystem.floodlightMaterials[0]
      ? Math.abs(arenaSystem.floodlightMaterials[0].emissiveIntensity - targetFloodIntensity)
      : 0;
    if (snapAtmosphere || floodDiff > 0.002) {
      for (const fMat of arenaSystem.floodlightMaterials) {
        fMat.emissiveIntensity = THREE.MathUtils.lerp(
          fMat.emissiveIntensity,
          targetFloodIntensity,
          blend
        );
      }
    }

    // Render Single OR Dual Split-Screen Scissor Viewports
    const w = Math.max(1, Math.round(container.clientWidth || window.innerWidth));
    const h = Math.max(1, Math.round(container.clientHeight || window.innerHeight));
    const isSplitActive =
      activeGameMode === '2p' &&
      activeSplitLayout === 'split' &&
      !menuIdle &&
      !replayActive &&
      (celebrationTimer <= 0 || replayCelebrationDur - celebrationTimer >= 0.85) &&
      matchPhase !== 'ended' &&
      activePreset === 'chase' &&
      !chaseUserInspecting;

    turfSystem.setUltraReflective(activeQuality === 'ultra');

    if (goalFovPunch > 0.01) {
      goalFovPunch = THREE.MathUtils.damp(goalFovPunch, 0, 4.4, dt);
      if (goalFovPunch < 0.02) goalFovPunch = 0;
    }

    const shakeAmt = shakeIntensity * 0.92;
    if (shakeAmt > 0.002) {
      _shakeVec.set(
        (Math.random() - 0.5) * shakeAmt,
        (Math.random() - 0.5) * shakeAmt * 0.72,
        (Math.random() - 0.5) * shakeAmt
      );
      camera.position.add(_shakeVec);
    } else {
      _shakeVec.set(0, 0, 0);
    }

    if (
      !Number.isFinite(camera.position.x) ||
      !Number.isFinite(camera.position.y) ||
      !Number.isFinite(camera.position.z) ||
      !Number.isFinite(controls.target.x) ||
      !Number.isFinite(controls.target.y) ||
      !Number.isFinite(controls.target.z)
    ) {
      camera.position.set(0, 12, 34);
      controls.target.set(0, 1, 0);
      camera.up.set(0, 1, 0);
      camera.lookAt(controls.target);
    }

    const canRenderGl = !isWebglContextLost && !renderSuspended && !documentHidden;
    if (canRenderGl && isSplitActive) {
      const halfW = Math.floor(w / 2);
      const halfAspect = Math.max(0.2, halfW / Math.max(1, h));
      if (Math.abs(camera.aspect - halfAspect) > 0.002) {
        camera.aspect = halfAspect;
        camera.updateProjectionMatrix();
      }
      if (Math.abs(cameraP2.aspect - halfAspect) > 0.002) {
        cameraP2.aspect = halfAspect;
        cameraP2.updateProjectionMatrix();
      }

      renderer.setScissorTest(true);

      // Left Viewport = Player 2 (Orange)
      skyDome.position.copy(cameraP2.position);
      renderer.setViewport(0, 0, halfW, h);
      renderer.setScissor(0, 0, halfW, h);
      renderer.render(scene, cameraP2);

      // Right Viewport = Player 1 (Blue)
      skyDome.position.copy(camera.position);
      renderer.setViewport(halfW, 0, w - halfW, h);
      renderer.setScissor(halfW, 0, w - halfW, h);
      renderer.render(scene, camera);

      renderer.setScissorTest(false);
    } else if (canRenderGl) {
      const fullAspect = Math.max(0.2, w / Math.max(1, h));
      if (Math.abs(camera.aspect - fullAspect) > 0.002) {
        camera.aspect = fullAspect;
        camera.updateProjectionMatrix();
      }
      skyDome.position.copy(camera.position);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, w, h);
      renderer.render(scene, camera);
    }

    if (shakeAmt > 0.002) {
      camera.position.sub(_shakeVec);
    }
  }

  shouldRunLoop = () => {
    if (disposed || documentHidden) return false;
    const keepLanAlive = lanRole !== null && !menuIdle;
    if (renderSuspended && !keepLanAlive) return false;
    if (menuIdle) {
      return loadReady && (menuInteracting || camTransitionActive);
    }
    if (paused && lanRole === null) {
      return false;
    }
    return true;
  };

  renderStaticFrame = (snapAtmosphere = false) => {
    if (disposed || documentHidden || renderSuspended) return;
    const elapsed = clock.getElapsedTime();
    syncOrbitControlsState();
    if (menuIdle) {
      showroomStageGroup.visible = true;
      boostPadsSystem.group.visible = false;
      ballSystem.setVisible(false);
      const activeMembers = splashShowcase ? [] : lobbyMembers.slice(0, 7);
      const hasInviteSpot = !splashShowcase && activeMembers.length < 7;
      showroomInnerRingMesh.visible = !splashShowcase;
      showroomPartnerRingMesh.visible = hasInviteSpot || (!splashShowcase && activeMembers.length > 0);
      carSlots[0].group.visible = true;
      carSlots[0].fxGroup.visible = false;
      for (let i = 1; i < 8; i++) {
        const showIdx = SHOWROOM_FRIEND_SLOTS.indexOf(i);
        const visibleFriend = !splashShowcase && showIdx >= 0 && showIdx < activeMembers.length;
        carSlots[i].group.visible = visibleFriend;
        carSlots[i].fxGroup.visible = false;
      }
      if (splashShowcase) {
        const spAngle = Math.sin(elapsed * 0.22) * 0.42 - 0.12;
        const spDist = 5.25;
        camera.position.set(
          Math.sin(spAngle) * spDist,
          1.46 + Math.sin(elapsed * 0.36) * 0.08,
          Math.cos(spAngle) * spDist
        );
        controls.target.set(0, 0.68, 0);
        camera.up.set(0, 1, 0);
        camera.lookAt(controls.target);
      } else {
        if (snapAtmosphere) {
          resetMenuCamera();
        } else {
          controls.autoRotate = false;
          camera.up.set(0, 1, 0);
          if (Math.abs(camera.fov - BASE_FOV) > 0.01) {
            camera.fov = BASE_FOV;
            camera.updateProjectionMatrix();
          }
          controls.update();
        }
        emitLobbyOverlayPositions();
      }
      for (const m of slotMarkerMeshes) m.visible = false;
      for (const entry of nameSpriteCache) entry.sprite.visible = false;
      arrowGroupP1.visible = false;
      arrowGroupP2.visible = false;
    }
    renderLightingAndViewport(0, elapsed, snapAtmosphere, 0);
  };

  syncLoopScheduling = (resetGap = false) => {
    if (shouldRunLoop()) {
      if (!loopScheduled) {
        if (resetGap) {
          clock.getDelta();
          physicsAccum = 0;
          aiAccum = 0;
        }
        scheduleNextFrame();
      }
    } else {
      cancelScheduledFrame();
    }
  };

  const performEnterMenuShowcase = () => {
    physicsAccum = 0;
    physicsSimClockSec = 0;
    replaySampleAccum = 0;
    menuPointerDown = false;
    inspectPointerDown = false;
    clearGuestReplayNetBuf();
    clearGuestLiveNetBuf();
    resetGuestBallVisOffset();
    clearTransientEffects();
    carSlots[0].setPreviewBoost?.(false);
    slotCustomizations[0] = { ...localP1Custom };
    carSlots[0].setCustomization(localP1Custom);
    showroomTrimMat.color.setHex(0x38bdf8);
    showroomTrimMat.emissive.setHex(0x0ea5e9);
    onboardingActive = false;
    onboardingDoneHold = 0;
    onboardingTimeScale = 1.0;
    for (const b of aiBrains) b.setDifficulty(activeDifficulty);
    lanClient?.setMatchHandlers({});
    lanRole = null;
    lanMyClientId = '';
    lanMySlot = null;
    lanSlots = [];
    lanRemoteHumanCount = 1;
    lanRemotePlayers = undefined;
    lanClient = null;
    spectateTargetMode = 'free';
    lanSlotInputs.fill(null);
    lanSlotInputAt.fill(0);
    lanSlotPings.fill(0);
    lanLatestSnap = null;
    lanSnapReceivedAt = 0;
    guestNetLastRecvMs = 0;
    guestNetJitterMs = 10;
    lanSyncAccum = 0;
    lanSyncSeq = 0;
    lanInputSeq = 0;
    lanGuestJumpSeq = 0;
    lanPrevGuestJumpHeld = false;
    guestLocalKeys.clear();
    guestLocalVirtual.throttle = 0;
    guestLocalVirtual.steer = 0;
    guestLocalVirtual.dodgePitch = undefined;
    guestLocalVirtual.jump = false;
    guestLocalVirtual.boost = false;
    guestLocalVirtual.drift = false;
    guestLocalVirtual.rollLeft = false;
    guestLocalVirtual.rollRight = false;
    lanPrevKickoff = null;
    lanGuestCarInitialized = false;
    lanLastGuestStatsKey = '';
    lanLastGuestPlayersRef = undefined;
    lanGoalBannerActive = null;
    lanLastGoalBanner = null;
    lanHostPaused = false;
    lanGuestPauseZeroSent = false;
    hideAllOnboardingRings();
    options?.onSceneTransition?.('menu');
    menuIdle = true;
    paused = false;
    controls.enabled = true;
    replayActive = false;
    replayScoringTeam = null;
    replayScorerSlot = 0;
    replayExplosionSlot = 0;
    replayScorerName = '';
    replayDuration = 0;
    replayGoalMomentSec = 0;
    replayTime = 0;
    postGoalRecordTimer = 0;
    replayEndGoalBurstFired = false;
    carBumpCooldown.fill(0);
    celebrationTimer = 0;
    matchEndedElapsed = 0;
    kickoffTimer = 0;
    goBannerTimer = 0;
    emitKickoffStep(null);
    emitReplayState(true, 0, 'scorer', false);
    applyKickoffFormation(false);
    for (const c of carSlots) {
      c.clearInputs();
      c.setTeamColorOverride(false);
    }
    for (let i = 0; i < 8; i++) {
      if (i === 0) {
        carSlots[0].setIsBotSlot(false);
        slotCustomizations[0] = { ...localP1Custom };
        carSlots[0].setCustomization(localP1Custom);
      } else {
        const showIdx = SHOWROOM_FRIEND_SLOTS.indexOf(i);
        const hasMember = showIdx >= 0 && showIdx < lobbyMembers.length;
        carSlots[i].setIsBotSlot(hasMember ? false : i === 4 ? activeGameMode === '1p' : true);
        const fallbackCustom = hasMember
          ? lobbyMembers[showIdx].custom
          : i === 4
            ? localP2Custom
            : DEFAULT_SLOT_CUSTOMIZATIONS[i];
        slotCustomizations[i] = { ...fallbackCustom };
        carSlots[i].setCustomization(fallbackCustom);
      }
    }
    resetAllCarsAndBrains();
    refreshAllNameplates();
    boostPadsSystem.reset();
    placeMenuShowroomPose();
    resetMenuCamera();
    syncLoopScheduling(false);
    if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
      renderStaticFrame(true);
    }
    emitMatchState(true);
  };

  tick();

  return {
    setCameraPreset(preset: CameraPresetId) {
      activePreset = preset;
      if (preset === 'chase') {
        chaseUserInspecting = false;
        controls.autoRotate = false;
        camTransitionActive = false;
        syncOrbitControlsState();
        return;
      }
      const cfg = CAMERA_PRESETS[preset];
      desiredCamPos.copy(cfg.pos);
      desiredTarget.copy(cfg.target);
      camTransitionActive = true;
      controls.autoRotate = !isSoftwareGl && cfg.autoRotate;
      syncOrbitControlsState();
      syncLoopScheduling(true);
    },
    setBallCam(enabled: boolean, playerIndex: 1 | 2 = 1) {
      if (lanRole !== null || playerIndex === 1) {
        camRigP1.ballCam = enabled;
        syncOrbitControlsState();
        if (onboardingActive && onboardingStepIdx === 2 && enabled && !onboardingBallCamSeen) {
          onboardingBallCamSeen = true;
          triggerOnboardingRequiredAction();
        }
        return;
      }
      camRigP2.ballCam = enabled;
    },
    setCameraSettings(cfg) {
      if (typeof cfg.cameraFov === 'number' && Number.isFinite(cfg.cameraFov)) {
        userCameraFov = THREE.MathUtils.clamp(cfg.cameraFov, 50, 85);
      }
      if (typeof cfg.cameraDistance === 'number' && Number.isFinite(cfg.cameraDistance)) {
        userCameraDistance = THREE.MathUtils.clamp(cfg.cameraDistance, 3.4, 7.5);
      }
      if (typeof cfg.cameraHeight === 'number' && Number.isFinite(cfg.cameraHeight)) {
        userCameraHeight = THREE.MathUtils.clamp(cfg.cameraHeight, 1.0, 2.8);
      }
      if (typeof cfg.cameraAngle === 'number' && Number.isFinite(cfg.cameraAngle)) {
        userCameraAngleDeg = THREE.MathUtils.clamp(cfg.cameraAngle, -18, 0);
      }
      if (typeof cfg.cameraStiffness === 'number' && Number.isFinite(cfg.cameraStiffness)) {
        userCameraStiffness = THREE.MathUtils.clamp(cfg.cameraStiffness, 0.2, 1.0);
      }
      if (typeof cfg.cameraShake === 'boolean') {
        userCameraShake = cfg.cameraShake;
      }
      if (typeof cfg.autoBallCam === 'boolean') {
        userAutoBallCam = cfg.autoBallCam;
      }
      const w = container.clientWidth || window.innerWidth || 1280;
      const h = container.clientHeight || window.innerHeight || 720;
      BASE_FOV = computeResponsiveBaseFov(w / Math.max(1, h));
      BOOST_FOV = Math.min(102, BASE_FOV + 7);
      camera.fov = BASE_FOV;
      camera.updateProjectionMatrix();
      cameraP2.fov = BASE_FOV;
      cameraP2.updateProjectionMatrix();
      if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
        renderStaticFrame(false);
      }
    },
    setControlSettings(cfg) {
      if (typeof cfg.steerSensitivity === 'number' && Number.isFinite(cfg.steerSensitivity)) {
        userSteerSensitivity = THREE.MathUtils.clamp(cfg.steerSensitivity, 0.5, 1.8);
      }
      if (typeof cfg.aerialSensitivity === 'number' && Number.isFinite(cfg.aerialSensitivity)) {
        userAerialSensitivity = THREE.MathUtils.clamp(cfg.aerialSensitivity, 0.5, 1.8);
      }
      if (typeof cfg.invertAirPitch === 'boolean') {
        userInvertAirPitch = cfg.invertAirPitch;
      }
      if (typeof cfg.gamepadDeadzone === 'number' && Number.isFinite(cfg.gamepadDeadzone)) {
        userGamepadDeadzone = THREE.MathUtils.clamp(cfg.gamepadDeadzone, 0.02, 0.35);
      }
      for (const c of carSlots) {
        c.setControlTuning?.({
          steerSensitivity: userSteerSensitivity,
          aerialSensitivity: userAerialSensitivity,
          invertAirPitch: userInvertAirPitch,
        });
      }
    },
    setAtmosphere(atmosphere: AtmospherePresetId) {
      targetAtmosphere = atmosphere;
      if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
        renderStaticFrame(true);
      }
    },
    setWeather(weather: WeatherPresetId) {
      weatherSystem.setPreset(weather);
      if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
        renderStaticFrame(true);
      }
    },
    setArenaTheme(theme: ArenaThemeId) {
      const normalized =
        (theme as string) === 'champions' ? 'orbital' : theme;
      activeArenaTheme = normalized;
      turfSystem.setTheme(normalized);
      arenaSystem.setTheme(normalized);
      if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
        renderStaticFrame(true);
      }
    },
    setArenaLayout(layout: ArenaLayoutId) {
      if (!menuIdle) return; // Lock arena switching mid-match
      rebuildArenaLayout(layout);
      applyKickoffFormation(false);
      placeMenuShowroomPose();
      if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
        renderStaticFrame(true);
      }
    },
    setCrowdMood(mood: CrowdMoodId) {
      userCrowdMood = mood;
      crowdSystem.setMood(mood);
    },
    setQuality(quality: QualityPresetId) {
      if (quality === activeQuality) return;
      activeQuality = quality;
      dynDprFactor = 1.0;
      fpsSampleTime = 0;
      fpsSampleFrames = 0;
      const isLowOrNokia = quality === 'nokia' || quality === 'low';
      syncSceneEnvironment(quality);
      scene.fog = isLowOrNokia ? null : arenaFog;
      applyRendererQuality(quality);
      const qTarget = quality;
      requestAnimationFrame(() => {
        if (disposed || activeQuality !== qTarget) return;
        turfSystem.setQuality(qTarget);
        arenaSystem.setQuality(qTarget);
        ballSystem.setQuality(qTarget);
        goalExplosion.setQuality(qTarget);
        requestAnimationFrame(() => {
          if (disposed || activeQuality !== qTarget) return;
          crowdSystem.setQuality(qTarget);
          boostPadsSystem.setQuality(qTarget);
          boostPadsSystem.updateVisuals(clock.getElapsedTime(), true);
          weatherSystem.setQuality(qTarget);
          for (const c of carSlots) {
            c.setQuality(qTarget);
          }
          syncInactiveSlotVisibility();
          if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
            renderStaticFrame(true);
          }
        });
      });
    },
    setPerfStatsEnabled(enabled: boolean) {
      perfStatsEnabled = enabled;
      perfSampleStart = performance.now();
      perfFrameCount = 0;
      perfCpuMsAccum = 0;
      if (enabled) {
        options?.onPerfStatsUpdate?.({
          fps: 0,
          drawCalls: renderer.info.render.calls,
          frameMs: 0,
        });
      }
    },
    setDifficulty(difficulty: DifficultyId) {
      activeDifficulty = difficulty;
      for (const b of aiBrains) b.setDifficulty(difficulty);
      emitMatchState(true);
    },
    setPlayerLevel(level: number) {
      for (const b of aiBrains) b.setPlayerLevel(level);
    },
    setGameMode(mode: GameModeId, splitLayout?: SplitScreenLayout) {
      activeGameMode = mode;
      if (splitLayout) activeSplitLayout = splitLayout;
      aiCarSystem.clearInputs();
      emitMatchState(true);
    },
    setPaused(nextPaused: boolean) {
      paused = nextPaused;
      if (paused) {
        if (lanRole === 'host' && lanMySlot !== null) {
          carSlots[lanMySlot].clearInputs();
        } else if (lanRole === 'guest') {
          guestLocalKeys.clear();
          guestLocalVirtual.throttle = 0;
          guestLocalVirtual.steer = 0;
          guestLocalVirtual.dodgePitch = undefined;
          guestLocalVirtual.jump = false;
          guestLocalVirtual.boost = false;
          guestLocalVirtual.drift = false;
          guestLocalVirtual.rollLeft = false;
          guestLocalVirtual.rollRight = false;
          if (lanMySlot !== null) {
            carSlots[lanMySlot].clearInputs();
            _netGuestPayload.slotIndex = lanMySlot;
            _netGuestPayload.throttle = 0;
            _netGuestPayload.steer = 0;
            _netGuestPayload.dodgePitch = undefined;
            _netGuestPayload.jumpHeld = false;
            _netGuestPayload.jumpSeq = lanGuestJumpSeq;
            _netGuestPayload.boost = false;
            _netGuestPayload.drift = false;
            _netGuestPayload.rollLeft = false;
            _netGuestPayload.rollRight = false;
            _netGuestPayload.seq = ++lanInputSeq;
            lanLastInputSent = clock.getElapsedTime();
            lanClient?.sendGuestInput(_netGuestPayload);
            lanGuestPauseZeroSent = true;
          }
        } else if (lanRole === null) {
          carSystem.clearInputs();
          aiCarSystem.clearInputs();
        }
      } else if (lanRole === 'guest') {
        lanGuestPauseZeroSent = false;
      }
      syncLoopScheduling(!paused);
      emitMatchState(true);
      if (lanRole === 'host') {
        lanSyncAccum = 0;
        broadcastHostSnapshot();
      }
    },
    setRenderSuspended(suspended: boolean) {
      renderSuspended = suspended;
      syncLoopScheduling(!suspended);
      if (!suspended && !shouldRunLoop() && !documentHidden) {
        renderStaticFrame(true);
      }
    },
    setKeyBindings(p1: KeyBindings, p2: KeyBindings) {
      p1Bindings = { ...p1 };
      p2Bindings = { ...p2 };
      for (let i = 0; i < 8; i++) {
        carSlots[i].setKeyBindings(i === 4 && lanRole === null ? p2Bindings : p1Bindings);
      }
    },
    setGamepadBindings(p1: GamepadBindings, p2: GamepadBindings) {
      p1GamepadBindings = { ...p1 };
      p2GamepadBindings = { ...p2 };
    },
    setCarCustomization(playerIndex: 1 | 2, custom: CarCustomization) {
      const snap = { ...custom };
      if (playerIndex === 1) {
        localP1Custom = snap;
      } else {
        localP2Custom = snap;
      }
      if (lanRole !== null) {
        if (playerIndex === 1 && lanMySlot !== null) {
          slotCustomizations[lanMySlot] = snap;
          carSlots[lanMySlot].setIsBotSlot(false);
          carSlots[lanMySlot].setCustomization(snap);
          carSlots[lanMySlot].setDefaultPlateText(
            snap.plateText || lanSlots[lanMySlot]?.playerName || activePlayerName || 'أنت'
          );
          if (lanSlots[lanMySlot]) {
            lanSlots[lanMySlot].custom = snap;
          }
          void carSlots[lanMySlot].waitForModel(snap.model).then(() => {
            if (!disposed && lanRole !== null && lanMySlot !== null) {
              carSlots[lanMySlot].setCustomization(slotCustomizations[lanMySlot]);
              if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
                renderStaticFrame(false);
              }
            }
          });
        }
        if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
          renderStaticFrame(false);
        }
        return;
      }
      if (playerIndex === 1) {
        slotCustomizations[0] = snap;
        carSystem.setIsBotSlot(false);
        carSystem.setCustomization(snap);
        carSystem.setDefaultPlateText(snap.plateText || activePlayerName || 'أنت');
        void carSystem.waitForModel(snap.model).then(() => {
          if (!disposed && lanRole === null) {
            carSystem.setCustomization(localP1Custom);
            if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
              renderStaticFrame(false);
            }
          }
        });
      } else if (!(menuIdle && lobbyMembers.length > 0)) {
        slotCustomizations[4] = snap;
        aiCarSystem.setCustomization(snap);
        aiCarSystem.setDefaultPlateText(snap.plateText || 'اللاعب 2');
        void aiCarSystem.waitForModel(snap.model).then(() => {
          if (!disposed && lanRole === null && !(menuIdle && lobbyMembers.length > 0)) {
            aiCarSystem.setCustomization(localP2Custom);
            if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
              renderStaticFrame(false);
            }
          }
        });
      }
      if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
        renderStaticFrame(false);
      }
    },
    setPlayerName(name: string) {
      activePlayerName = name.trim() || 'أنت';
      refreshAllNameplates();
    },
    triggerWave() {
      crowdSystem.triggerWave();
    },
    setAutoRotate(enabled: boolean) {
      controls.autoRotate = !isSoftwareGl && enabled;
    },
    setHeadlights(on: boolean) {
      for (const c of carSlots) c.setHeadlights(on);
    },
    setAirGravityScale(scale: number) {
      airGravityScale = THREE.MathUtils.clamp(scale, 0.25, 2.0);
      for (const c of carSlots) c.setAirGravityScale(airGravityScale);
    },
    getAirGravityScale() {
      return airGravityScale;
    },
    resetCar() {
      if (menuIdle || lanRole === 'guest') return;
      if (onboardingActive) {
        setupOnboardingStepPose(onboardingStepIdx);
        return;
      }
      if (matchPhase === 'ended') {
        this.startNewMatch();
        return;
      }
      paused = false;
      replayActive = false;
      replayScoringTeam = null;
      replayDuration = 0;
      replayRecorder.clear();
      refreshAllNameplates(false);
      emitReplayState(true, 0, 'scorer', false);
      celebrationTimer = 0;
      singularityPullTimer = 0;
      applyKickoffFormation(false);
      resetAllCarsAndBrains();
      ballSystem.reset();
      boostPadsSystem.reset();
      ballSystem.setVisible(true);
      crowdSystem.setMood(userCrowdMood);
      startKickoff(false);
      emitMatchState(true);
    },
    resetFreeplayBall() {
      if (menuIdle || lanRole !== null) return;
      celebrationTimer = 0;
      replayActive = false;
      lastTouchTeam = null;
      lastTouchTime = -99;
      prevTouchTeam = null;
      prevTouchSlot = null;
      prevTouchTime = -99;
      refreshAllNameplates(false);
      ballSystem.reset();
      ballSystem.setVisible(true);
    },
    cycleSpectateTarget(): string {
      const optionsOrder: Array<'free' | 'ball' | SlotIndex> = ['free', 'ball'];
      for (let i = 0; i < 8; i++) {
        if (isSlotActive(i)) optionsOrder.push(i as SlotIndex);
      }
      const curIdx = optionsOrder.indexOf(spectateTargetMode);
      const nextMode = optionsOrder[(curIdx + 1) % optionsOrder.length];
      spectateTargetMode = nextMode;
      if (typeof nextMode === 'number') {
        resetCamRig(camRigP1, carSlots[nextMode]);
        return `مشاهدة: ${getSlotDisplayName(nextMode)}`;
      }
      if (nextMode === 'ball') return 'متابعة الكرة';
      return 'كاميرا حرة للملعب';
    },
    startNewMatch(config?: StartMatchConfig) {
      lanClient?.setMatchHandlers({});
      lanRole = null;
      lanClient = null;
      lanMyClientId = '';
      lanMySlot = null;
      lanSlots = [];
      lanRemotePlayers = undefined;
      spectateTargetMode = 'free';
      lanSlotInputs.fill(null);
      lanSlotInputAt.fill(0);
      lanSlotPings.fill(0);
      lanLatestSnap = null;
      lanGoalBannerActive = null;

      physicsAccum = 0;
      physicsSimClockSec = 0;
      replaySampleAccum = 0;
      clearGuestReplayNetBuf();
      clearGuestLiveNetBuf();
      resetGuestBallVisOffset();
      clearTransientEffects();
      if (config?.durationSec && config.durationSec > 0) {
        matchDurationSec = config.durationSec;
      }
      if (config?.gameMode) {
        activeGameMode = config.gameMode;
      }
      if (config?.matchSize) {
        activeMatchSize = config.matchSize;
      }
      if (config?.difficulty) {
        activeDifficulty = config.difficulty;
        for (const b of aiBrains) b.setDifficulty(activeDifficulty);
      }
      if (config?.splitLayout) {
        activeSplitLayout = config.splitLayout;
      }
      if (config?.arenaTheme) {
        this.setArenaTheme(config.arenaTheme);
      }
      if (config?.arenaLayout) {
        rebuildArenaLayout(config.arenaLayout);
      }

      carSlots[0].setKeyBindings(p1Bindings);
      aiCarSystem.setKeyBindings(p2Bindings);
      for (let i = 0; i < 8; i++) {
        const isBotSlot = i === 0 ? false : i === 4 ? activeGameMode === '1p' : true;
        const baseCustom =
          i === 0 ? localP1Custom : i === 4 ? localP2Custom : DEFAULT_SLOT_CUSTOMIZATIONS[i];
        slotCustomizations[i] = { ...baseCustom };
        carSlots[i].setIsBotSlot(isBotSlot);
        carSlots[i].setTeamColorOverride(false);
        carSlots[i].setCustomization(baseCustom);
      }
      onboardingActive = false;
      onboardingTimeScale = 1.0;
      for (const b of aiBrains) b.setDifficulty(activeDifficulty);
      camera.fov = BASE_FOV;
      camera.updateProjectionMatrix();
      if (userAutoBallCam) {
        camRigP1.ballCam = true;
        camRigP2.ballCam = true;
        options?.onBallCamChange?.(1, true);
        if (activeGameMode === '2p') options?.onBallCamChange?.(2, true);
      }
      menuIdle = false;
      splashShowcase = false;
      showroomStageGroup.visible = false;
      boostPadsSystem.group.visible = true;
      syncInactiveSlotVisibility();
      options?.onSceneTransition?.('match');
      paused = false;
      activePreset = 'chase';
      controls.enabled = false;
      controls.autoRotate = false;
      chaseUserInspecting = false;
      inspectPointerDown = false;

      replayActive = false;
      replayScoringTeam = null;
      replayScorerSlot = 0;
      replayExplosionSlot = 0;
      replayAssisterSlot = null;
      replayScorerName = '';
      replayAssisterName = '';
      replayDuration = 0;
      replayGoalMomentSec = 0;
      replayTime = 0;
      postGoalRecordTimer = 0;
      replayEndGoalBurstFired = false;
      carBumpCooldown.fill(0);
      replayRecorder.clear();
      emitReplayState(true, 0, 'scorer', false);

      matchPhase = 'playing';
      matchEndedElapsed = 0;
      timeRemainingSec = matchDurationSec;
      overtimeElapsedSec = 0;
      blueScore = 0;
      orangeScore = 0;
      blueShots = 0;
      orangeShots = 0;
      blueSaves = 0;
      orangeSaves = 0;
      blueDemos = 0;
      orangeDemos = 0;
      bluePoints = 0;
      orangePoints = 0;
      for (const st of slotStats) {
        st.goals = 0;
        st.assists = 0;
        st.shots = 0;
        st.saves = 0;
        st.demos = 0;
        st.points = 0;
      }
      zeroSecondActive = false;
      overtimeBannerTimer = 0;
      matchWinner = null;
      lastTickBeepSec = -1;
      celebrationTimer = 0;

      applyKickoffFormation(false);
      resetAllCarsAndBrains();
      refreshAllNameplates();
      ballSystem.reset();
      boostPadsSystem.reset();
      ballSystem.setVisible(true);
      crowdSystem.setMood(userCrowdMood);
      startKickoff(activeGameMode !== 'freeplay', activeGameMode !== 'freeplay');
      syncLoopScheduling(true);
      emitStats();
      emitMatchState(true);
    },
    startLanMatch(cfg: StartLanMatchConfig, clientUnknown: unknown) {
      physicsAccum = 0;
      physicsSimClockSec = 0;
      replaySampleAccum = 0;
      clearTransientEffects();
      const client = clientUnknown as LanMultiplayerClient;
      onboardingActive = false;
      lanRole = cfg.role;
      lanClient = client;
      lanMyClientId = cfg.myClientId;
      lanMySlot = cfg.mySlot;
      lanSlots = cfg.slots.map((s) => ({ ...s, custom: { ...s.custom } }));
      activeMatchSize = cfg.matchSize;
      lanBotEnabled = cfg.botFill !== false;
      lanRemoteHumanCount =
        typeof cfg.playerCount === 'number'
          ? cfg.playerCount
          : Math.max(1, lanSlots.filter((s) => !s.isBot && s.playerId).length);
      lanRemotePlayers = undefined;
      spectateTargetMode = 'free';
      lanSlotInputs.fill(null);
      lanSlotInputAt.fill(0);
      lanSlotPings.fill(0);
      lanLatestSnap = null;
      lanSnapReceivedAt = 0;
      clearGuestReplayNetBuf();
      clearGuestLiveNetBuf();
      resetGuestBallVisOffset();
      guestNetLastRecvMs = 0;
      guestNetJitterMs = 10;
      lanSyncAccum = 0;
      lanPrevKickoff = null;
      lanGuestCarInitialized = false;
      lanLastGuestStatsKey = '';
      lanLastGuestPlayersRef = undefined;
      lanGoalBannerActive = null;
      lanLastGoalBanner = null;
      lanLastMatchWinner = null;
      lanSyncSeq = 0;
      lanInputSeq = 0;
      lanGuestJumpSeq = 0;
      lanPrevGuestJumpHeld = false;
      guestLocalKeys.clear();
      guestLocalVirtual.throttle = 0;
      guestLocalVirtual.steer = 0;
      guestLocalVirtual.dodgePitch = undefined;
      guestLocalVirtual.jump = false;
      guestLocalVirtual.boost = false;
      guestLocalVirtual.drift = false;
      guestLocalVirtual.rollLeft = false;
      guestLocalVirtual.rollRight = false;

      activeGameMode = '1p';
      matchDurationSec = cfg.durationSec;
      this.setArenaTheme(cfg.arenaTheme);
      if (cfg.arenaLayout) {
        rebuildArenaLayout(cfg.arenaLayout);
      }
      for (const c of carSlots) c.setKeyBindings(p1Bindings);
      for (let i = 0; i < 8; i++) {
        carSlots[i].setTeamColorOverride(false);
        if (lanSlots[i]) {
          const isBotSlot = Boolean(lanSlots[i].isBot);
          const snap = { ...lanSlots[i].custom };
          carSlots[i].setIsBotSlot(isBotSlot);
          slotCustomizations[i] = snap;
          carSlots[i].setCustomization(snap);
          carSlots[i].setDefaultPlateText(snap.plateText || lanSlots[i].playerName);
          if (!isBotSlot) {
            void carSlots[i].waitForModel(snap.model).then(() => {
              if (!disposed && lanRole !== null) {
                carSlots[i].setCustomization(slotCustomizations[i]);
              }
            });
          }
        }
      }

      camera.fov = BASE_FOV;
      camera.updateProjectionMatrix();
      if (userAutoBallCam) {
        camRigP1.ballCam = true;
        options?.onBallCamChange?.(1, true);
      }
      menuIdle = false;
      splashShowcase = false;
      options?.onSceneTransition?.('match');
      paused = false;
      activePreset = 'chase';
      controls.enabled = false;
      controls.autoRotate = false;
      chaseUserInspecting = false;
      inspectPointerDown = false;
      lanHostPaused = false;
      lanGuestPauseZeroSent = false;
      replayActive = false;
      replayScoringTeam = null;
      replayScorerSlot = 0;
      replayExplosionSlot = 0;
      replayAssisterSlot = null;
      replayScorerName = '';
      replayAssisterName = '';
      replayDuration = 0;
      replayGoalMomentSec = 0;
      replayTime = 0;
      postGoalRecordTimer = 0;
      replayEndGoalBurstFired = false;
      carBumpCooldown.fill(0);
      replayRecorder.clear();
      emitReplayState(true, 0, 'scorer', false);

      matchPhase = 'playing';
      matchEndedElapsed = 0;
      timeRemainingSec = matchDurationSec;
      overtimeElapsedSec = 0;
      blueScore = 0;
      orangeScore = 0;
      blueShots = 0;
      orangeShots = 0;
      blueSaves = 0;
      orangeSaves = 0;
      blueDemos = 0;
      orangeDemos = 0;
      bluePoints = 0;
      orangePoints = 0;
      for (const st of slotStats) {
        st.goals = 0;
        st.assists = 0;
        st.shots = 0;
        st.saves = 0;
        st.demos = 0;
        st.points = 0;
      }
      zeroSecondActive = false;
      overtimeBannerTimer = 0;
      matchWinner = null;
      lastTickBeepSec = -1;
      celebrationTimer = 0;

      applyKickoffFormation(false);
      resetAllCarsAndBrains();
      for (let i = 0; i < 8; i++) {
        carSlots[i].clearInputs();
        carSlots[i].resetNetworkJumpSeq();
      }
      showroomStageGroup.visible = false;
      boostPadsSystem.group.visible = true;
      syncInactiveSlotVisibility();
      lanSnapReceivedAt = performance.now();
      refreshAllNameplates();
      ballSystem.reset();
      boostPadsSystem.reset();
      ballSystem.setVisible(true);
      crowdSystem.setMood(userCrowdMood);
      if (cfg.role === 'host') {
        startKickoff(true, true);
        if (hasActiveRemoteHumans()) {
          lanSyncAccum = 0;
          broadcastHostSnapshot();
        }
      } else {
        kickoffTimer = 0;
        goBannerTimer = 0;
        emitKickoffStep(null);
        if (lanMySlot !== null) {
          updateChaseCameraRig(camera, camRigP1, carSlots[lanMySlot], hudP1, 0.1, false, false);
        }
      }
      emitStats();
      syncLoopScheduling(true);
      emitMatchState(true);

      client.setMatchHandlers({
        onGuestInput: (inp) => {
          if (lanRole === 'host' && inp.slotIndex !== undefined && inp.slotIndex >= 0 && inp.slotIndex < 8) {
            const prev = lanSlotInputs[inp.slotIndex];
            const nowMs = performance.now();
            const prevAt = lanSlotInputAt[inp.slotIndex];
            const staleGap = nowMs - prevAt > 800;
            const wrappedOrRestarted = Boolean(prev && prev.seq - inp.seq > 30);
            if (prev && !staleGap && !wrappedOrRestarted && inp.seq <= prev.seq) return;
            lanSlotInputs[inp.slotIndex] = inp;
            lanSlotInputAt[inp.slotIndex] = nowMs;
            if (typeof inp.ping === 'number' && Number.isFinite(inp.ping) && inp.ping > 0) {
              lanSlotPings[inp.slotIndex] = Math.round(inp.ping);
            }
          }
        },
        onStateSync: (snap) => {
          if (lanRole === 'guest') {
            const nowMs = performance.now();
            const staleGap = nowMs - lanSnapReceivedAt > 900;
            const timeRestart = Boolean(
              lanLatestSnap &&
                typeof snap.t === 'number' &&
                Number.isFinite(snap.t) &&
                typeof lanLatestSnap.t === 'number' &&
                Number.isFinite(lanLatestSnap.t) &&
                snap.t + 300 < lanLatestSnap.t
            );
            const matchRestarted = Boolean(
              lanLatestSnap && lanLatestSnap.match.phase === 'ended' && snap.match.phase !== 'ended'
            );
            const seqReset = Boolean(lanLatestSnap && lanLatestSnap.seq - snap.seq > 30);
            const resetStream = staleGap || timeRestart || matchRestarted || seqReset;
            if (!lanLatestSnap || resetStream || snap.seq > lanLatestSnap.seq) {
              if (resetStream) {
                guestNetLastRecvMs = 0;
                resetGuestBallVisOffset();
              } else if (guestNetLastRecvMs > 0) {
                const iat = nowMs - guestNetLastRecvMs;
                const expectedIat = activeMatchSize === '1v1' || activeMatchSize === '2v2' ? 25 : 33.3;
                const dev = Math.abs(iat - expectedIat);
                guestNetJitterMs = guestNetJitterMs * 0.86 + Math.min(85, dev) * 0.14;
              }
              guestNetLastRecvMs = nowMs;
              lanLatestSnap = snap;
              lanSnapReceivedAt = nowMs;
              if (snap.match.replay) {
                if (resetStream) clearGuestReplayNetBuf();
                pushGuestReplayNetSnap(snap, nowMs);
              } else {
                if (resetStream) clearGuestLiveNetBuf();
                pushGuestLiveNetSnap(snap, nowMs);
              }
            }
          }
        },
        onMatchEvent: (evt: NetEventMsg) => {
          if (lanRole !== 'guest') return;
          if (evt.kind === 'goal' && evt.team) {
            if (typeof evt.x === 'number' && typeof evt.y === 'number' && typeof evt.z === 'number') {
              _ballPos.set(evt.x, evt.y, evt.z);
            } else {
              ballSystem.getPosition(_ballPos);
            }
            const expStyle = isGoalExplosionStyle(evt.explosion) ? evt.explosion : 'classic';
            goalExplosion.trigger(evt.team, _ballPos, expStyle, evt.skyText);
            goalFovPunch = expStyle === 'classic' ? 9.5 : 13.5;
            crowdSystem.setMood('hype');
            crowdSystem.triggerWave();
            const gScorerSlot =
              typeof evt.scorerSlot === 'number' && evt.scorerSlot >= 0 && evt.scorerSlot <= 7
                ? (evt.scorerSlot as SlotIndex)
                : undefined;
            const gAssisterSlot =
              typeof evt.assisterSlot === 'number' && evt.assisterSlot >= 0 && evt.assisterSlot <= 7
                ? (evt.assisterSlot as SlotIndex)
                : null;
            options?.onGoalScored?.(
              evt.team,
              expStyle,
              evt.label,
              evt.assisterName,
              gScorerSlot,
              gAssisterSlot
            );
          } else if (evt.kind === 'demo' && evt.team) {
            const bx = typeof evt.x === 'number' ? evt.x : 0;
            const by = typeof evt.y === 'number' ? evt.y : 1.4;
            const bz = typeof evt.z === 'number' ? evt.z : 0;
            spawnBoomText(bx, by, bz);
            if (typeof evt.x === 'number' && typeof evt.z === 'number') {
              _demoOrigin.set(bx, Math.max(0.35, by - 0.5), bz);
              goalExplosion.trigger(evt.team, _demoOrigin, 'classic', undefined, true);
              triggerBumpSparks(bx, Math.max(0.25, by - 0.4), bz, 26);
            }
            options?.onDemolition?.(evt.team);
          } else if (evt.kind === 'wall') {
            if (typeof evt.x === 'number' && typeof evt.y === 'number' && typeof evt.z === 'number') {
              arenaSystem.triggerWallRipple(
                evt.x,
                evt.y,
                evt.z,
                typeof evt.val === 'number' ? evt.val : 0.45,
                evt.team ?? null
              );
            }
          } else if (evt.kind === 'impact' && typeof evt.val === 'number') {
            let att = 1;
            if (typeof evt.x === 'number' && typeof evt.z === 'number' && lanMySlot !== null) {
              carSlots[lanMySlot].getPose(_demoOrigin, _aiFwd);
              const dist = Math.hypot(
                evt.x - _demoOrigin.x,
                (evt.y ?? 0) - _demoOrigin.y,
                evt.z - _demoOrigin.z
              );
              att = THREE.MathUtils.clamp(1 - Math.max(0, dist - 14) / 48, 0.08, 1);
            }
            const scaled = evt.val * att;
            if (scaled > 0.08) {
              options?.onBallImpact?.(scaled);
            }
          } else if (evt.kind === 'pickup') {
            if (evt.scorerSlot === undefined || evt.scorerSlot === lanMySlot) {
              options?.onBoostPickup?.(Boolean(evt.flag));
            }
          } else if (evt.kind === 'clock' && typeof evt.val === 'number') {
            crowdSystem.triggerCountdownPulse(evt.val);
            options?.onClockTick?.(evt.val);
          } else if (evt.kind === 'cheer' && typeof evt.val === 'number') {
            options?.onNearGoalCheer?.(evt.val);
          } else if (evt.kind === 'event' && evt.team && evt.label) {
            options?.onMatchEvent?.({
              id: eventBannerSeq++,
              team: evt.team,
              kind: evt.eventKind ?? (evt.label.includes('تصدي') ? 'save' : evt.label.includes('تفجير') ? 'demo' : 'shot'),
              label: evt.label,
              playerName: evt.playerName,
              isEpicSave: evt.isEpicSave,
            });
          }
        },
      });
    },
    updateLanRoster(
      slots: LanSlotInfo[],
      mySlot: SlotIndex | null,
      notice?: string,
      playerCount?: number,
      myClientId?: string
    ) {
      if (lanRole === null) return;
      if (myClientId) {
        lanMyClientId = myClientId;
      }
      const prevSlot = lanMySlot;
      const prevBotFlags = lanSlots.map((s) => Boolean(s?.isBot));
      const prevPlayerIds = lanSlots.map((s) => s?.playerId ?? null);
      if (prevSlot !== null && prevSlot !== mySlot) {
        carSlots[prevSlot].clearInputs();
      }
      // Clear any residual AI virtual inputs on the newly claimed player slot so the car never drives itself
      if (mySlot !== null && mySlot !== prevSlot) {
        carSlots[mySlot].clearInputs();
      }
      lanMySlot = mySlot;
      lanSlots = slots.map((s) => ({ ...s, custom: { ...s.custom } }));
      if (typeof playerCount === 'number') {
        lanRemoteHumanCount = playerCount;
      } else {
        lanRemoteHumanCount = Math.max(lanRemoteHumanCount, lanSlots.filter((s) => !s.isBot && s.playerId).length);
      }
      for (let i = 0; i < 8; i++) {
        if (lanSlots[i]) {
          const isBotSlot = Boolean(lanSlots[i].isBot) && i !== mySlot;
          const playerChanged = prevPlayerIds[i] !== (lanSlots[i].playerId ?? null);
          if ((prevBotFlags[i] && !isBotSlot) || playerChanged) {
            carSlots[i].clearInputs();
            carSlots[i].resetNetworkJumpSeq();
            lanSlotInputs[i] = null;
            lanSlotInputAt[i] = 0;
            lanSlotPings[i] = 0;
            // Place a newly joined human cleanly upright in their own half if joining mid-match
            if (
              lanRole === 'host' &&
              !isBotSlot &&
              !replayActive &&
              matchPhase !== 'ended' &&
              celebrationTimer <= 0 &&
              (prevBotFlags[i] || !prevPlayerIds[i])
            ) {
              const defX = ((i % 4) - 1.5) * 6.5;
              const defZ = (i < 4 ? -1 : 1) * Math.min(ARENA.HALF_L - 10, 26);
              carSlots[i].setSpawnPose(defX, 0, defZ, 0, 0, i < 4 ? 1 : -1);
              carSlots[i].reset();
            }
          }
          const snap = { ...lanSlots[i].custom };
          carSlots[i].setIsBotSlot(isBotSlot);
          slotCustomizations[i] = snap;
          carSlots[i].setCustomization(snap);
          carSlots[i].setDefaultPlateText(snap.plateText || lanSlots[i].playerName);
          if (!isBotSlot) {
            void carSlots[i].waitForModel(snap.model).then(() => {
              if (!disposed && lanRole !== null) {
                carSlots[i].setCustomization(slotCustomizations[i]);
              }
            });
          }
          if (isBotSlot) {
            lanSlotInputs[i] = null;
            lanSlotPings[i] = 0;
          }
        }
      }
      if (mySlot !== null && mySlot !== prevSlot) {
        resetCamRig(camRigP1, carSlots[mySlot]);
      }
      syncInactiveSlotVisibility();
      refreshAllNameplates();
      emitStats();
      emitMatchState(true);
      if (notice) {
        options?.onMatchEvent?.({
          id: eventBannerSeq++,
          team: mySlot !== null && mySlot >= 4 ? 'orange' : 'blue',
          kind: 'shot',
          label: notice,
        });
      }
    },
    exitLanMatch() {
      lanClient?.setMatchHandlers({});
      lanRole = null;
      lanMyClientId = '';
      lanMySlot = null;
      lanSlots = [];
      lanRemoteHumanCount = 1;
      lanRemotePlayers = undefined;
      lanClient = null;
      lanSlotInputs.fill(null);
      lanSlotInputAt.fill(0);
      lanSlotPings.fill(0);
      lanLatestSnap = null;
      lanSnapReceivedAt = 0;
      clearGuestReplayNetBuf();
      clearGuestLiveNetBuf();
      resetGuestBallVisOffset();
      guestNetLastRecvMs = 0;
      guestNetJitterMs = 10;
      lanSyncAccum = 0;
      lanSyncSeq = 0;
      lanInputSeq = 0;
      lanGuestJumpSeq = 0;
      lanPrevGuestJumpHeld = false;
      guestLocalKeys.clear();
      guestLocalVirtual.throttle = 0;
      guestLocalVirtual.steer = 0;
      guestLocalVirtual.dodgePitch = undefined;
      guestLocalVirtual.jump = false;
      guestLocalVirtual.boost = false;
      guestLocalVirtual.drift = false;
      guestLocalVirtual.rollLeft = false;
      guestLocalVirtual.rollRight = false;
      lanPrevKickoff = null;
      lanGuestCarInitialized = false;
      lanGoalBannerActive = null;
      lanLastGuestStatsKey = '';
      lanLastGuestPlayersRef = undefined;
      lanHostPaused = false;
      lanGuestPauseZeroSent = false;
      emitMatchState(true);
    },
    skipReplay() {
      // ONLY Free Play allows skipping VAR Goal Replay
      if (activeGameMode !== 'freeplay' || !replayActive || menuIdle || lanRole !== null) {
        return;
      }
      finishGoalSequence();
    },
    startOnboarding() {
      physicsAccum = 0;
      replaySampleAccum = 0;
      clearTransientEffects();
      lanClient?.setMatchHandlers({});
      lanRole = null;
      lanMyClientId = '';
      lanMySlot = null;
      lanSlots = [];
      lanRemotePlayers = undefined;
      lanClient = null;
      lanSlotInputs.fill(null);
      lanSlotInputAt.fill(0);
      lanLatestSnap = null;
      lanSnapReceivedAt = 0;
      clearGuestReplayNetBuf();
      clearGuestLiveNetBuf();
      guestNetLastRecvMs = 0;
      lanGoalBannerActive = null;
      lanHostPaused = false;
      lanGuestPauseZeroSent = false;

      showroomStageGroup.visible = false;
      boostPadsSystem.group.visible = true;
      onboardingActive = true;
      onboardingDoneHold = 0;
      onboardingTimeScale = 1.0;
      activeGameMode = '1p';
      activeMatchSize = '1v1';
      menuIdle = false;
      splashShowcase = false;
      options?.onSceneTransition?.('onboarding');
      paused = false;
      activePreset = 'chase';
      controls.enabled = false;
      controls.autoRotate = false;
      chaseUserInspecting = false;
      inspectPointerDown = false;
      replayActive = false;
      replayExplosionSlot = 0;
      celebrationTimer = 0;
      kickoffTimer = 0;
      goBannerTimer = 0;
      matchPhase = 'playing';
      matchEndedElapsed = 0;
      matchWinner = null;
      blueScore = 0;
      orangeScore = 0;
      camera.fov = BASE_FOV;
      camera.updateProjectionMatrix();
      emitKickoffStep(null);
      emitReplayState(true, 0, 'scorer', false);

      for (const c of carSlots) c.setTeamColorOverride(false);
      syncInactiveSlotVisibility();
      refreshAllNameplates();
      boostPadsSystem.reset();
      crowdSystem.setMood('hype');
      setupOnboardingStepPose(0);
      syncLoopScheduling(true);
      emitMatchState(true);
    },
    restartOnboardingStep() {
      if (!onboardingActive) return;
      setupOnboardingStepPose(onboardingStepIdx);
    },
    nextOnboardingStep() {
      if (!onboardingActive || onboardingDoneHold > 0) return;
      onboardingStepFlashTimer = 0;
      if (onboardingStepIdx < ONBOARDING_SCRIPT.length - 1) {
        setupOnboardingStepPose(onboardingStepIdx + 1);
      } else {
        onboardingActive = false;
        onboardingDoneHold = 0;
        onboardingTimeScale = 1.0;
        for (const b of aiBrains) b.setDifficulty(activeDifficulty);
        syncInactiveSlotVisibility();
        options?.onOnboardingChange?.({
          active: false,
          stepIndex: onboardingStepIdx,
          totalSteps: ONBOARDING_SCRIPT.length,
          title: '',
          instruction: '',
          actionHint: '',
          requiredAction: 'save',
          waitingForAction: false,
          inSlowMoCue: false,
          stepCompletedFlash: false,
          completed: true,
        });
        this.enterMenuShowcase();
      }
    },
    stopOnboarding() {
      if (!onboardingActive) return;
      onboardingActive = false;
      onboardingDoneHold = 0;
      onboardingStepFlashTimer = 0;
      onboardingTimeScale = 1.0;
      for (const b of aiBrains) b.setDifficulty(activeDifficulty);
      syncInactiveSlotVisibility();
      options?.onOnboardingChange?.({
        active: false,
        stepIndex: onboardingStepIdx,
        totalSteps: ONBOARDING_SCRIPT.length,
        title: '',
        instruction: '',
        actionHint: '',
        requiredAction: 'steer',
        waitingForAction: false,
        inSlowMoCue: false,
        stepCompletedFlash: false,
        completed: true,
      });
      this.enterMenuShowcase();
    },
    setVirtualInput(input) {
      if (menuIdle || paused) return;
      if (onboardingActive) {
        const steerVal = input.steer ?? 0;
        if (Math.abs(steerVal) > 0.2) onboardingSteerSeen = true;
        if (input.boost) onboardingBoostSeen = true;
        if (input.jump) onboardingJumpSeen = true;
        if (onboardingPhase === 'cue' && onboardingDoneHold <= 0 && onboardingStepFlashTimer <= 0) {
          const reqAction = ONBOARDING_SCRIPT[onboardingStepIdx]?.action;
          const isRecoveryCueOnly = onboardingStepIdx === 4 && !onboardingTurtleRecovered;
          const anyDriveInput = isRecoveryCueOnly
            ? Boolean(input.jump)
            : Math.abs(input.throttle ?? 0) > 0.15 ||
              Math.abs(steerVal) > 0.2 ||
              Boolean(input.boost) ||
              Boolean(input.jump);
          if (anyDriveInput) {
            if (reqAction === 'steer' && Math.abs(steerVal) > 0.2) {
              onboardingSteerChoice = steerVal >= 0 ? 1 : -1;
            }
            triggerOnboardingRequiredAction();
          }
        }
        carSystem.setVirtualInput(input);
        return;
      }
      if (lanRole === 'guest') {
        if (lanMySlot === null) return;
        if (input.throttle !== undefined) guestLocalVirtual.throttle = input.throttle;
        if (input.steer !== undefined) guestLocalVirtual.steer = input.steer;
        if (input.dodgePitch !== undefined || 'dodgePitch' in input) {
          guestLocalVirtual.dodgePitch = input.dodgePitch;
        }
        if (input.jump !== undefined) guestLocalVirtual.jump = input.jump;
        if (input.boost !== undefined) guestLocalVirtual.boost = input.boost;
        if (input.drift !== undefined) guestLocalVirtual.drift = input.drift;
        if (input.rollLeft !== undefined) guestLocalVirtual.rollLeft = input.rollLeft;
        if (input.rollRight !== undefined) guestLocalVirtual.rollRight = input.rollRight;
      } else if (lanRole === 'host') {
        if (lanMySlot === null) return;
        carSlots[lanMySlot].setVirtualInput(input);
      } else {
        carSystem.setVirtualInput(input);
      }
    },
    enterMenuShowcase() {
      performEnterMenuShowcase();
    },
    setSplashShowcase(active: boolean) {
      splashShowcase = active;
      if (menuIdle) {
        placeMenuShowroomPose();
        if (!active) {
          resetMenuCamera();
        } else {
          controls.autoRotate = false;
        }
        syncOrbitControlsState();
        syncLoopScheduling(false);
        if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
          renderStaticFrame(true);
        }
      }
    },
    setLobbyMembers(members: LobbyMemberInfo[]) {
      lobbyMembers = members.slice(0, 7).map((m) => ({
        id: m.id,
        name: m.name,
        role: m.role,
        custom: { ...m.custom },
      }));
      if (lobbyMembers.length === 0) {
        carSlots[4].setIsBotSlot(activeGameMode === '1p');
        slotCustomizations[4] = { ...localP2Custom };
        carSlots[4].setCustomization(localP2Custom);
        for (let idx = 0; idx < SHOWROOM_FRIEND_SLOTS.length; idx++) {
          carSlots[SHOWROOM_FRIEND_SLOTS[idx]].setCrowdLod(false);
        }
      }
      if (menuIdle) {
        placeMenuShowroomPose();
        if (!shouldRunLoop() && !documentHidden && !renderSuspended) {
          renderStaticFrame(false);
        }
      }
    },
    setLobbyPartner(partner: { name: string; custom: CarCustomization } | null) {
      this.setLobbyMembers?.(
        partner ? [{ id: 'partner', name: partner.name, role: 'guest', custom: partner.custom }] : []
      );
    },
    setLanguage(lang: 'ar' | 'en') {
      activeLang = lang;
      if (onboardingActive) {
        emitOnboardingStep(false);
      }
    },
    captureScreenshotDataUrl(mimeType = 'image/png', quality = 0.92): string | null {
      if (disposed || isWebglContextLost || renderer.getContext().isContextLost()) {
        return null;
      }
      try {
        renderLightingAndViewport(0, clock.getElapsedTime(), false, 0);
        return renderer.domElement.toDataURL(mimeType, quality);
      } catch {
        return null;
      }
    },
    dispose() {
      disposed = true;
      lanClient?.setMatchHandlers({});
      clearTimeout(loadSafetyTimer);
      clearTimeout(menuIdleSettleTimer);
      cancelScheduledFrame();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointerup', onWindowPointerRelease);
      window.removeEventListener('pointercancel', onWindowPointerRelease);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('end', onControlsEnd);
      renderer.domElement.removeEventListener('wheel', onCanvasWheel);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      obGuideGeo.dispose();
      obGuideMat.dispose();
      obCheckpointGeo.dispose();
      for (const m of obCheckpointMats) m.dispose();
      obAerialRingGeo.dispose();
      obAerialRingMat.dispose();
      podiumFloorRingGeo.dispose();
      podiumFloorRingMat.dispose();
      podiumMvpRingGeo.dispose();
      podiumMvpRingMat.dispose();
      podiumGlowDiscGeo.dispose();
      podiumGlowDiscMat.dispose();
      crownGoldMat.dispose();
      crownBandGeo.dispose();
      crownSpikeGeo.dispose();
      mvpBadgeTex.dispose();
      mvpBadgeMat.dispose();
      confettiGeo.dispose();
      confettiMat.dispose();
      aiMarkerGeo.dispose();
      blueMarkerMat.dispose();
      aiMarkerMat.dispose();
      for (const entry of nameSpriteCache) {
        entry.tex.dispose();
        entry.mat.dispose();
      }
      arrowBodyGeo.dispose();
      arrowOutlineGeo.dispose();
      arrowOutlineMat.dispose();
      arrowMat.dispose();
      turfSystem.dispose();
      arenaSystem.dispose();
      crowdSystem.dispose();
      boostPadsSystem.dispose();
      for (const c of carSlots) c.dispose();
      ballSystem.dispose();
      goalExplosion.dispose();
      weatherSystem.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      boomTex.dispose();
      boomRingGeo.dispose();
      for (const b of boomPool) {
        b.mat.dispose();
        b.ringMat.dispose();
      }
      skyGeo.dispose();
      skyMat.dispose();
      showroomDeckGeo.dispose();
      showroomDeckMat.dispose();
      showroomTrimGeo.dispose();
      showroomTrimMat.dispose();
      showroomInnerRingGeo.dispose();
      showroomInnerRingMat.dispose();
      showroomPartnerRingGeo.dispose();
      showroomPartnerRingMat.dispose();
      envTex?.dispose();
      const wasLost = renderer.getContext().isContextLost();
      renderer.dispose();
      if (!wasLost) {
        try {
          renderer.forceContextLoss();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
