import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinnedScene } from 'three/addons/utils/SkeletonUtils.js';
import { CarCollisionState } from './ball';
import { ARENA, ArenaSurfaceSample, sampleArenaSurface, sampleArenaWheelRay, WheelRayHit } from './constants';
import { NetCarPacked } from './multiplayer';
import { PHYSICS_CONFIG } from './physicsConfig';
import { ReplayCarPose } from './replay';
import {
  DEFAULT_P1_BINDINGS,
  DEFAULT_P1_CUSTOMIZATION,
  DEFAULT_P2_CUSTOMIZATION,
  getCarCatalogItem,
} from './settings';
import {
  buildAllProceduralCarModels,
  CAR_ANCHOR_PROFILES,
  createSharedWheelGeometries,
  ProceduralWheelUnit,
} from './carModels3D';
import { CarPartMaterials, createRoofTopperSystem, mergeStaticGroupByMaterial, RoofTopperSystem } from './carParts3D';
import {
  AntennaFlagSystem,
  CarDecalSystem,
  collectCarSurfaceMeshes,
  computeExactAntennaMount,
  computeExactTopperMount,
  computeExactTrimAnchors,
  createAntennaFlagSystem,
  createCarDecalSystem,
  TrimAnchorWheelSpec,
} from './carCosmetics3D';
import { createAutomotiveDetailTextures } from './textures';
import {
  BoostColorId,
  CarCustomization,
  CarHudState,
  CarModelId,
  ChassisTrimStyleId,
  GarageFocusArea,
  KeyBindings,
  QualityPresetId,
  WheelStyleId,
} from './types';

export { PHYSICS_CONFIG };

const _glbBoxScratch = new THREE.Box3();
const _glbSizeScratch = new THREE.Vector3();
const _glbCenterScratch = new THREE.Vector3();

export interface VirtualCarInput {
  throttle: number; // -1..1
  steer: number; // -1..1
  dodgePitch?: number; // -1..1 optional explicit flip pitch override (for mobile analog stick)
  jump: boolean;
  boost: boolean;
  drift?: boolean;
  rollLeft?: boolean;
  rollRight?: boolean;
}

export interface CarReconDeltaOverride {
  dx: number;
  dy: number;
  dz: number;
  dvx: number;
  dvy: number;
  dvz: number;
  rotAngle: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  shiftOut?: { sx: number; sy: number; sz: number; svx: number; svy: number; svz: number };
}

export interface StadiumCar {
  group: THREE.Group;
  fxGroup: THREE.Group;
  setHeadlights: (on: boolean) => void;
  getHeadlights: () => boolean;
  getBoost: () => number;
  addBoost: (amount: number) => void;
  setKeyBindings: (bindings: KeyBindings) => void;
  setCustomization: (custom: CarCustomization) => void;
  setTeamColorOverride: (enabled: boolean) => void;
  setIsBotSlot: (isBot: boolean) => void;
  setCrowdLod: (enabled: boolean) => void;
  setQuality: (quality: QualityPresetId) => void;
  setDefaultPlateText: (text: string) => void;
  setKeyInput: (code: string, pressed: boolean) => void;
  clearInputs: () => void;
  setVirtualInput: (input: Partial<VirtualCarInput>) => void;
  setControlTuning?: (cfg: {
    steerSensitivity?: number;
    aerialSensitivity?: number;
    invertAirPitch?: boolean;
  }) => void;
  setSpawnPose: (
    x: number,
    y: number,
    z: number,
    fwdX: number,
    fwdY: number,
    fwdZ: number
  ) => void;
  setUpsideDownPose?: (
    x: number,
    z: number,
    fwdX: number,
    fwdY: number,
    fwdZ: number
  ) => void;
  reset: () => void;
  snapshotPrevState: () => void;
  applyRenderInterpolation: (alpha: number) => void;
  update: (dt: number, controlsLocked?: boolean) => CarHudState;
  updateVisuals: (dt: number) => void;
  setFxWarmup?: (warming: boolean) => void;
  getPose: (outPos: THREE.Vector3, outForward: THREE.Vector3, outUp?: THREE.Vector3) => void;
  getVelocity: (outVel: THREE.Vector3) => void;
  getSimPose: (outPos: THREE.Vector3, outQuat: THREE.Quaternion, outVel: THREE.Vector3) => void;
  getCollisionState: (out: CarCollisionState) => void;
  demolish: (respawnX: number, respawnZ: number) => void;
  isDemolished: () => boolean;
  writeReplayPose: (out: ReplayCarPose) => void;
  applyReplayPose: (pose: ReplayCarPose, dt: number) => void;
  clearTrail: () => void;
  triggerJumpSeq: (seq: number) => void;
  resetNetworkJumpSeq: () => void;
  writeNetworkState: (out: NetCarPacked) => void;
  applyNetworkPose: (
    pose: NetCarPacked,
    dt: number,
    leadSec?: number,
    localHint?: { steer?: number; boost?: boolean; drift?: boolean },
    replayMode?: boolean,
    interpMode?: boolean,
    forceSnap?: boolean
  ) => CarHudState;
  decayReconOffset: (dt: number) => void;
  reconcileNetworkPose: (
    pose: NetCarPacked,
    dt: number,
    leadSec?: number,
    forceTight?: boolean,
    forceSnap?: boolean,
    ackOverride?: CarReconDeltaOverride
  ) => CarHudState;
  applyImpactDamping: (scale: number) => void;
  applyCarBump: (dvx: number, dvy: number, dvz: number) => void;
  nudgePosition: (dx: number, dy: number, dz: number) => void;
  setLinearVelocity: (vx: number, vy: number, vz: number) => void;
  setBoostAmount: (amount: number) => void;
  setAirGravityScale: (scale: number) => void;
  getAirGravityScale: () => number;
  applyExplosionImpulse: (vx: number, vy: number, vz: number, tumbleScale?: number) => void;
  setPreviewBoost?: (active: boolean) => void;
  getPartFocusWorld?: (area: GarageFocusArea, outTarget: THREE.Vector3, outCamPos: THREE.Vector3) => void;
  waitForModel: (modelId?: CarModelId) => Promise<void>;
  dispose: () => void;
}

type WheelUnit = ProceduralWheelUnit;

interface CarModelSpec {
  url: string;
  fallbackUrl?: string;
  rotateY: number;
  targetLength: number;
  accentNodePattern?: RegExp;
  bodyMatPattern?: RegExp;
  accentMatPattern?: RegExp;
  rimMatPattern?: RegExp;
  tireMatPattern?: RegExp;
  glassMatPattern?: RegExp;
  keepStockWheels?: boolean;
}

const ENTITY_SCALE = 1.70;
const CAR_PIVOT_Y = 0.195 * ENTITY_SCALE; // 0.3315 m
const CAR_VIS_SCALE = (1.180084 * ENTITY_SCALE) / 4.35;

const CAR_MODEL_SPECS: Partial<Record<CarModelId, CarModelSpec>> = {
  octane: {
    url: '/models/octane/scene.gltf',
    rotateY: -Math.PI / 2,
    targetLength: 1.1801 * ENTITY_SCALE,
  },
  dominus: {
    url: '/models/dominus.glb',
    rotateY: 0,
    targetLength: 1.2794 * ENTITY_SCALE,
    accentNodePattern: /Wedge_(Chin|Fang|Fin|Louvre)/i,
  },
  fennec: {
    url: '/models/fennec.glb',
    rotateY: 0,
    targetLength: 1.1801 * ENTITY_SCALE,
    accentNodePattern: /Rally_(RoofScoop|SkidPlate|TailVent|QuarterVent)/i,
  },
  cyclone: {
    url: '/models/cyclone.glb',
    rotateY: 0,
    targetLength: 1.2794 * ENTITY_SCALE,
    accentNodePattern: /Endurance_(Fin|Spine|Splitter|Endplate|ChannelVane|LightDivider)/i,
  },
  veneno: {
    url: '/models/veneno.glb',
    rotateY: 0,
    targetLength: 1.2794 * ENTITY_SCALE,
    accentNodePattern: /Hypercar_(WingTip|Scoop|Strake|Pylon)/i,
  },
  ferrari_458_vip: {
    url: '/models/vip/ferrari.glb',
    rotateY: Math.PI,
    targetLength: 1.2794 * ENTITY_SCALE,
    bodyMatPattern: /^Body_Color$/i,
    accentMatPattern: /^_0098_DodgerBlue$/i,
    rimMatPattern: /^(metal_chrome|rim_|centre|nuts)/i,
    tireMatPattern: /^Tires$/i,
    glassMatPattern: /^(Glass_Gray|Projector_Glass)$/i,
  },
  milk_truck_vip: {
    url: '/models/vip/milk_truck.glb',
    rotateY: 0,
    targetLength: 1.32 * ENTITY_SCALE,
    bodyMatPattern: /^truck$/i,
    accentMatPattern: /^window_trim$/i,
    tireMatPattern: /^wheels$/i,
    glassMatPattern: /^glass$/i,
    keepStockWheels: true,
  },
  techno_buggy_vip: {
    url: '/models/vip/buggy.glb',
    rotateY: 0,
    targetLength: 1.26 * ENTITY_SCALE,
    bodyMatPattern: /^Material_20$/i,
    accentMatPattern: /^(Material_26|Material_23)$/i,
    rimMatPattern: /^Material_22$/i,
    tireMatPattern: /^Material_27$/i,
    keepStockWheels: true,
  },
  toy_car_vip: {
    url: '/models/vip/toy_car.glb',
    rotateY: 0,
    targetLength: 1.25 * ENTITY_SCALE,
    bodyMatPattern: /^ToyCar$/i,
    glassMatPattern: /^Glass$/i,
    keepStockWheels: true,
  },
  concept_hyper_vip: {
    url: '/models/vip/car_concept.glb',
    rotateY: 0,
    targetLength: 1.28 * ENTITY_SCALE,
    bodyMatPattern: /^Paint 1/i,
    accentMatPattern: /^Paint 2/i,
    rimMatPattern: /^Rim[12]$/i,
    tireMatPattern: /^Tire/i,
    glassMatPattern: /^Glass$/i,
  },
  classic_roadster_vip: {
    url: '/models/vip/babylon_car.glb',
    rotateY: Math.PI / 2,
    targetLength: 1.22 * ENTITY_SCALE,
    bodyMatPattern: /^carMat$/i,
    tireMatPattern: /^wheelMat$/i,
    keepStockWheels: true,
  },
  aero_stunt_vip: {
    url: '/models/vip/aerobatic_plane.glb',
    rotateY: 0,
    targetLength: 1.05 * ENTITY_SCALE,
    bodyMatPattern: /^mtl_aerobatic_plane41$/i,
    keepStockWheels: true,
  },
  pirate_galleon_vip: {
    url: '/models/vip/pirate_ship.glb',
    rotateY: -Math.PI / 2,
    targetLength: 1.24 * ENTITY_SCALE,
    bodyMatPattern: /^black$/i,
    accentMatPattern: /^brown$/i,
    keepStockWheels: true,
  },
};

// Module-level singleton DRACOLoader + shared GLTF/GLB cache with automatic retries
let sharedDracoLoader: DRACOLoader | null = null;
export function getSharedDracoLoader(): DRACOLoader {
  if (!sharedDracoLoader) {
    sharedDracoLoader = new DRACOLoader();
    sharedDracoLoader.setDecoderPath('/draco/');
    sharedDracoLoader.preload();
  }
  return sharedDracoLoader;
}

const cachedCarGltfPromises = new Map<CarModelId, Promise<GLTF | null>>();
function loadSharedCarGltf(
  modelId: CarModelId,
  loadingManager?: THREE.LoadingManager
): Promise<GLTF | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const spec = CAR_MODEL_SPECS[modelId];
  if (!spec) return Promise.resolve(null);
  const existing = cachedCarGltfPromises.get(modelId);
  if (existing) return existing;

  const urls = spec.fallbackUrl ? [spec.url, spec.fallbackUrl] : [spec.url];
  const attemptLoad = (urlIdx: number, retriesLeft: number): Promise<GLTF | null> =>
    new Promise<GLTF | null>((resolve) => {
      const gltfLoader = new GLTFLoader(loadingManager);
      gltfLoader.setCrossOrigin('anonymous');
      gltfLoader.setDRACOLoader(getSharedDracoLoader());
      gltfLoader.load(
        urls[urlIdx],
        (gltf) => resolve(gltf),
        undefined,
        () => {
          if (retriesLeft > 0) {
            window.setTimeout(() => {
              void attemptLoad(urlIdx, retriesLeft - 1).then(resolve);
            }, 350);
          } else if (urlIdx + 1 < urls.length) {
            void attemptLoad(urlIdx + 1, 1).then(resolve);
          } else {
            cachedCarGltfPromises.delete(modelId);
            resolve(null);
          }
        }
      );
    });

  const promise = attemptLoad(0, 2);
  cachedCarGltfPromises.set(modelId, promise);
  return promise;
}

export async function preloadAllCarModels(loadingManager?: THREE.LoadingManager): Promise<void> {
  const ids: CarModelId[] = ['octane', 'dominus', 'fennec', 'cyclone', 'veneno'];
  await Promise.all(ids.map((id) => loadSharedCarGltf(id, loadingManager)));
}

export function createTireTreadTexture(
  maxAnisotropy: number,
  lowRes = false
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = lowRes ? 256 : 512;
  const h = lowRes ? 128 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#14171c';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(0, 56, w, h - 112);

  ctx.strokeStyle = '#090b0e';
  ctx.lineWidth = 7;
  for (let x = -32; x < w + 32; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, h * 0.5);
    ctx.lineTo(x + 14, 62);
    ctx.moveTo(x, h * 0.5);
    ctx.lineTo(x + 14, h - 62);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 32);
  ctx.lineTo(w, 32);
  ctx.moveTo(0, h - 32);
  ctx.lineTo(w, h - 32);
  ctx.stroke();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(3, 1);
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  // Share single canvas texture for tire diffuse + tread bump height to halve upload/VRAM
  const bumpMap = map;

  return { map, bumpMap };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 24, w * 0.5, h * 0.5, w * 0.52);
  grad.addColorStop(0, 'rgba(3, 10, 6, 0.78)');
  grad.addColorStop(0.55, 'rgba(3, 10, 6, 0.42)');
  grad.addColorStop(1, 'rgba(3, 10, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFireEmberTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(s * 0.5, s * 0.5, 4, s * 0.5, s * 0.5, s * 0.5);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 225, 160, 0.92)');
  grad.addColorStop(0.62, 'rgba(255, 175, 95, 0.55)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface SharedCarAssets {
  tireTex: ReturnType<typeof createTireTreadTexture>;
  autoTex: ReturnType<typeof createAutomotiveDetailTextures>;
  shadowTex: THREE.CanvasTexture;
  fireEmberTex: THREE.CanvasTexture;
  shadowGeo: THREE.PlaneGeometry;
  tailHousingGeo: THREE.BoxGeometry;
  tailClusterGeo: THREE.BoxGeometry;
  tailUpperBarGeo: THREE.BoxGeometry;
  tailBridgeGeo: THREE.BoxGeometry;
  reverseGeo: THREE.BoxGeometry;
  rearDiffPlateGeo: THREE.BoxGeometry;
  rearDiffFinGeo: THREE.BoxGeometry;
  exhaustOuterGeo: THREE.CylinderGeometry;
  exhaustShroudGeo: THREE.CylinderGeometry;
  exhaustLipGeo: THREE.TorusGeometry;
  exhaustCoreGeo: THREE.CircleGeometry;
  exhaustTurbineRingGeo: THREE.TorusGeometry;
  hexExhaustGeo: THREE.CylinderGeometry;
  hexLipGeo: THREE.TorusGeometry;
  titanExhaustGeo: THREE.CylinderGeometry;
  titanLipGeo: THREE.TorusGeometry;
  plateFrameGeo: THREE.BoxGeometry;
  plateFaceGeo: THREE.PlaneGeometry;
  outerFlameGeo: THREE.CylinderGeometry;
  midFlameGeo: THREE.CylinderGeometry;
  innerFlameGeo: THREE.CylinderGeometry;
  shockRingGeo: THREE.TorusGeometry;
  trailGeo: THREE.PlaneGeometry;
  flipPartGeo: THREE.OctahedronGeometry;
  flipBurstRingGeo: THREE.TorusGeometry;
  smokeGeo: THREE.SphereGeometry;
  skidGeo: THREE.PlaneGeometry;
}

let cachedSharedCarAssetsHi: SharedCarAssets | null = null;
let cachedSharedCarAssetsLo: SharedCarAssets | null = null;
function getSharedCarAssets(maxAnisotropy: number, lowRes = false): SharedCarAssets {
  if (lowRes && cachedSharedCarAssetsLo) return cachedSharedCarAssetsLo;
  if (!lowRes && cachedSharedCarAssetsHi) return cachedSharedCarAssetsHi;

  const shadowGeo = new THREE.PlaneGeometry(1.18 * ENTITY_SCALE, 2.1 * ENTITY_SCALE);
  shadowGeo.rotateX(-Math.PI / 2);

  const exhaustOuterGeo = new THREE.CylinderGeometry(0.125, 0.13, 0.34, 14);
  exhaustOuterGeo.rotateX(Math.PI / 2);
  const exhaustShroudGeo = new THREE.CylinderGeometry(0.15, 0.16, 0.22, 14);
  exhaustShroudGeo.rotateX(Math.PI / 2);
  const exhaustCoreGeo = new THREE.CircleGeometry(0.105, 14);
  exhaustCoreGeo.rotateY(Math.PI);

  const hexExhaustGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.36, 6);
  hexExhaustGeo.rotateX(Math.PI / 2);
  const titanExhaustGeo = new THREE.CylinderGeometry(0.165, 0.17, 0.42, 16);
  titanExhaustGeo.rotateX(Math.PI / 2);

  const outerFlameGeo = new THREE.CylinderGeometry(0.11, 0.015, 1.45, 14, 8, true);
  outerFlameGeo.translate(0, -0.725, 0);
  outerFlameGeo.rotateX(Math.PI / 2);

  const midFlameGeo = new THREE.CylinderGeometry(0.08, 0.01, 1.05, 10, 1, true);
  midFlameGeo.translate(0, -0.525, 0);
  midFlameGeo.rotateX(Math.PI / 2);

  const innerFlameGeo = new THREE.CylinderGeometry(0.055, 0.006, 0.68, 8, 1, true);
  innerFlameGeo.translate(0, -0.34, 0);
  innerFlameGeo.rotateX(Math.PI / 2);

  const skidGeo = new THREE.PlaneGeometry(0.16 * ENTITY_SCALE, 0.44 * ENTITY_SCALE);
  skidGeo.rotateX(-Math.PI / 2);

  const built: SharedCarAssets = {
    tireTex: createTireTreadTexture(maxAnisotropy, lowRes),
    autoTex: createAutomotiveDetailTextures(maxAnisotropy, lowRes),
    shadowTex: createContactShadowTexture(),
    fireEmberTex: createFireEmberTexture(),
    shadowGeo,
    tailHousingGeo: new THREE.BoxGeometry(0.42, 0.14, 0.08),
    tailClusterGeo: new THREE.BoxGeometry(0.36, 0.07, 0.05),
    tailUpperBarGeo: new THREE.BoxGeometry(0.38, 0.03, 0.05),
    tailBridgeGeo: new THREE.BoxGeometry(0.76, 0.035, 0.04),
    reverseGeo: new THREE.BoxGeometry(0.44, 0.045, 0.04),
    rearDiffPlateGeo: new THREE.BoxGeometry(1.42, 0.22, 0.16),
    rearDiffFinGeo: new THREE.BoxGeometry(0.05, 0.24, 0.22),
    exhaustOuterGeo,
    exhaustShroudGeo,
    exhaustLipGeo: new THREE.TorusGeometry(0.125, 0.022, 8, 16),
    exhaustCoreGeo,
    exhaustTurbineRingGeo: new THREE.TorusGeometry(0.085, 0.014, 6, 14),
    hexExhaustGeo,
    hexLipGeo: new THREE.TorusGeometry(0.175, 0.026, 6, 6),
    titanExhaustGeo,
    titanLipGeo: new THREE.TorusGeometry(0.165, 0.026, 8, 16),
    plateFrameGeo: new THREE.BoxGeometry(0.92, 0.24, 0.04),
    plateFaceGeo: new THREE.PlaneGeometry(0.84, 0.21),
    outerFlameGeo,
    midFlameGeo,
    innerFlameGeo,
    shockRingGeo: new THREE.TorusGeometry(0.11, 0.016, 6, 14),
    trailGeo: new THREE.PlaneGeometry(0.44, 0.44),
    flipPartGeo: new THREE.OctahedronGeometry(0.14, 0),
    flipBurstRingGeo: new THREE.TorusGeometry(0.55, 0.042, 6, 20),
    smokeGeo: new THREE.SphereGeometry(0.14, 8, 6),
    skidGeo,
  };
  if (lowRes) cachedSharedCarAssetsLo = built;
  else cachedSharedCarAssetsHi = built;
  return built;
}

interface BoostPalette {
  core: THREE.Color;
  mid: THREE.Color;
  outer: THREE.Color;
  lightHex: number;
}

const BOOST_PALETTES: Record<BoostColorId, BoostPalette> = {
  fire: {
    core: new THREE.Color(0xfff5d6),
    mid: new THREE.Color(0xff9f1c),
    outer: new THREE.Color(0xe63946),
    lightHex: 0xff7718,
  },
  blue: {
    core: new THREE.Color(0xe0f7ff),
    mid: new THREE.Color(0x38bdf8),
    outer: new THREE.Color(0x1d4ed8),
    lightHex: 0x38bdf8,
  },
  purple: {
    core: new THREE.Color(0xf5d0fe),
    mid: new THREE.Color(0xc084fc),
    outer: new THREE.Color(0x7e22ce),
    lightHex: 0xc084fc,
  },
  emerald: {
    core: new THREE.Color(0xdcfce7),
    mid: new THREE.Color(0x4ade80),
    outer: new THREE.Color(0x047857),
    lightHex: 0x4ade80,
  },
};

// Pre-allocated scratch math helpers (zero GC in render loop)
const _trailDummy = new THREE.Object3D();
const _trailColor = new THREE.Color();
const _steerQuat = new THREE.Quaternion();
const _airQuat = new THREE.Quaternion();
const _alignQuat = new THREE.Quaternion();
const _flipQuat = new THREE.Quaternion();
const _flipAxis = new THREE.Vector3();
const _suspEuler = new THREE.Euler();
const _suspQuat = new THREE.Quaternion();
const _basisMat = new THREE.Matrix4();
const _surfNormal = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _tmpUp = new THREE.Vector3();
const _tmpAxis = new THREE.Vector3();
const _tmpContactN = new THREE.Vector3();
const _dodgeFwd = new THREE.Vector3();
const _dodgeLeft = new THREE.Vector3();
const _jumpPushDir = new THREE.Vector3();
const _wallNormal = new THREE.Vector3();
const _targetAngVel = new THREE.Vector3();
const _levelAxis = new THREE.Vector3();
const _exWorld = new THREE.Vector3();
const _interpPos = new THREE.Vector3();
const _interpQuat = new THREE.Quaternion();
const _identityQuat = new THREE.Quaternion();
const _colQuat = new THREE.Quaternion();
const _effLeft = new THREE.Vector3();
const _effUp = new THREE.Vector3();
const _effFwd = new THREE.Vector3();
const _focusTargetLocal = new THREE.Vector3();
const _focusCamLocal = new THREE.Vector3();
const _carSurf: ArenaSurfaceSample = {
  heightAbove: 0,
  sx: 0,
  sy: 0,
  sz: 0,
  nx: 0,
  ny: 1,
  nz: 0,
  onWallOrCove: false,
};
const _wheelRayHit: WheelRayHit = {
  hit: false,
  distance: 0,
  px: 0,
  py: 0,
  pz: 0,
  nx: 0,
  ny: 1,
  nz: 0,
};
const _avgWheelNormal = new THREE.Vector3();
const _wheelHardpoints: ReadonlyArray<readonly [number, number, number]> = [
  [-0.34 * ENTITY_SCALE, 0.16 * ENTITY_SCALE, 0.4 * ENTITY_SCALE],
  [0.34 * ENTITY_SCALE, 0.16 * ENTITY_SCALE, 0.4 * ENTITY_SCALE],
  [-0.34 * ENTITY_SCALE, 0.16 * ENTITY_SCALE, -0.4 * ENTITY_SCALE],
  [0.34 * ENTITY_SCALE, 0.16 * ENTITY_SCALE, -0.4 * ENTITY_SCALE],
];
const WHEEL_REST_LEN = 0.22 * ENTITY_SCALE;
const WHEEL_RAY_RADIUS = 0.14 * ENTITY_SCALE;
const WHEEL_MAX_RAY = WHEEL_REST_LEN + WHEEL_RAY_RADIUS;
const SUSP_STIFFNESS = 190.0;
const SUSP_DAMPING = 24.0;
const STICKY_GRAVITY = Math.abs(PHYSICS_CONFIG.groundGlueForce);
const JUMP_IMPULSE = PHYSICS_CONFIG.jumpImpulse;
const DOUBLE_JUMP_IMPULSE = PHYSICS_CONFIG.doubleJumpImpulse;
const JUMP_HOLD_ACCEL = PHYSICS_CONFIG.holdJumpForce;
const JUMP_HOLD_MAX_TIME = PHYSICS_CONFIG.holdJumpDuration;
const FLIP_WINDOW_TIME = PHYSICS_CONFIG.dodgeWindow;

export function createStadiumCar(
  maxAnisotropy: number,
  options?: {
    onJumpFlip?: (isFlip: boolean) => void;
    onLand?: (impactSpeed: number) => void;
    team?: 'blue' | 'orange';
    spawnPos?: [number, number, number];
    spawnForward?: [number, number, number];
    isAi?: boolean;
    lowPolyMode?: boolean;
    initialQuality?: QualityPresetId;
    loadingManager?: THREE.LoadingManager;
    initialBindings?: KeyBindings;
    initialCustomization?: CarCustomization;
    defaultPlateText?: string;
  }
): StadiumCar {
  const isOrange = options?.team === 'orange';
  let isAi = Boolean(options?.isAi);
  const lowPolyMode = false;
  let currentQuality: QualityPresetId =
    options?.initialQuality ?? 'medium';
  const shadowCasterMeshes: THREE.Mesh[] = [];
  let spawnX = options?.spawnPos?.[0] ?? 0;
  let spawnY = options?.spawnPos?.[1] ?? 0;
  let spawnZ = options?.spawnPos?.[2] ?? (isOrange ? 64 : -64);
  let spawnFwdX = options?.spawnForward?.[0] ?? 0;
  let spawnFwdY = options?.spawnForward?.[1] ?? 0;
  let spawnFwdZ = options?.spawnForward?.[2] ?? (isOrange ? -1 : 1);

  let activeBindings: KeyBindings = { ...(options?.initialBindings ?? DEFAULT_P1_BINDINGS) };
  let activeCustom: CarCustomization = {
    ...(options?.initialCustomization ??
      (isOrange ? DEFAULT_P2_CUSTOMIZATION : DEFAULT_P1_CUSTOMIZATION)),
  };
  let cachedCarPhysics = getCarCatalogItem(activeCustom.model).physics;
  let teamColorOverride = false;
  let steerSensitivity = 1.0;
  let aerialSensitivity = 1.0;
  let invertAirPitch = false;
  const getActiveBodyColorHex = () =>
    teamColorOverride ? (isOrange ? '#ea580c' : '#0b57c4') : activeCustom.bodyColor;
  let fallbackPlateText = (options?.defaultPlateText ?? '').trim();

  const root = new THREE.Group();
  const flipPivot = new THREE.Group();
  flipPivot.position.set(0, CAR_PIVOT_Y, 0);
  root.add(flipPivot);

  const chassisGroup = new THREE.Group();
  chassisGroup.position.set(0, -CAR_PIVOT_Y, 0);
  flipPivot.add(chassisGroup);

  const proceduralScaleGroup = new THREE.Group();
  proceduralScaleGroup.scale.setScalar(CAR_VIS_SCALE);
  chassisGroup.add(proceduralScaleGroup);

  const fxGroup = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const shared = getSharedCarAssets(
    maxAnisotropy,
    currentQuality === 'nokia' || currentQuality === 'low'
  );
  const { tireTex, autoTex, shadowTex, fireEmberTex } = shared;

  const initPhysicalCoat = !isAi && (currentQuality === 'high' || currentQuality === 'ultra');
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(activeCustom.bodyColor),
    metalness: 0.72,
    roughness: 0.2,
    clearcoat: initPhysicalCoat ? 1.0 : 0,
    clearcoatRoughness: 0.06,
    bumpMap: initPhysicalCoat ? autoTex.paintFlakeBumpMap : null,
    bumpScale: 0.004,
    envMapIntensity: initPhysicalCoat ? 1.35 : 0.66,
  });

  const stripeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(activeCustom.accentColor),
    metalness: 0.45,
    roughness: 0.16,
    clearcoat: initPhysicalCoat ? 0.55 : 0,
    clearcoatRoughness: 0.06,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    map: autoTex.carbonMap,
    bumpMap: initPhysicalCoat ? autoTex.carbonBumpMap : null,
    bumpScale: 0.012,
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.34,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b192c,
    metalness: 0.08,
    roughness: 0.03,
    clearcoat: initPhysicalCoat ? 1.0 : 0,
    clearcoatRoughness: 0.02,
    reflectivity: 0.96,
    transparent: initPhysicalCoat,
    opacity: initPhysicalCoat ? 0.48 : 1.0,
    depthWrite: !initPhysicalCoat,
    envMapIntensity: initPhysicalCoat ? 1.35 : 0.68,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.3,
  });

  const darkAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x11151d,
    metalness: 0.85,
    roughness: 0.38,
  });

  const grilleMat = new THREE.MeshStandardMaterial({
    map: autoTex.grilleMap,
    bumpMap: autoTex.grilleBumpMap,
    bumpScale: 0.025,
    color: 0xffffff,
    roughness: 0.55,
    metalness: 0.65,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    map: autoTex.rotorMap,
    bumpMap: autoTex.rotorBumpMap,
    bumpScale: 0.02,
    color: 0xdbeafe,
    metalness: 0.88,
    roughness: 0.28,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.98,
    roughness: 0.08,
    envMapIntensity: 1.45,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    map: tireTex.map,
    bumpMap: tireTex.bumpMap,
    bumpScale: 0.028,
    color: 0x262930,
    roughness: 0.84,
    metalness: 0.05,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0xbae6fd,
    emissiveIntensity: 1.45,
    roughness: 0.14,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 1.35,
    roughness: 0.18,
  });

  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xffffff,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  const thrusterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  const cyberWingBladeMat = new THREE.MeshStandardMaterial({
    map: autoTex.carbonMap,
    color: 0x1e293b,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    metalness: 0.72,
    roughness: 0.24,
  });

  disposables.push(
    paintMat,
    stripeMat,
    carbonMat,
    glassMat,
    alloyMat,
    darkAlloyMat,
    grilleMat,
    rotorMat,
    chromeMat,
    tireMat,
    headlightMat,
    brakeLightMat,
    reverseLightMat,
    thrusterMat,
    cyberWingBladeMat
  );

  // 1. Contact Shadow (lightweight soft ground occlusion under car)
  const { shadowGeo } = shared;
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.015;
  root.add(shadowMesh);
  disposables.push(shadowMat);

  const sharedWheelGeos = createSharedWheelGeometries(disposables);
  const wheelPartMats: CarPartMaterials = {
    paintMat,
    stripeMat,
    carbonMat,
    glassMat,
    alloyMat,
    darkAlloyMat,
    tireMat,
    headlightMat,
    brakeLightMat,
    grilleMat,
    rotorMat,
    chromeMat,
  };

  // 2. Sculpted Multi-Part 3D Rocket League Cars & Alloy Wheels (Lazy per-model built on demand)
  const {
    setActiveChassis,
    setActiveTrimKit,
    setWheelStyle,
    proceduralWheelsGroup,
    wheels,
  } = buildAllProceduralCarModels(
    {
      paintMat,
      stripeMat,
      carbonMat,
      glassMat,
      alloyMat,
      darkAlloyMat,
      tireMat,
      headlightMat,
      brakeLightMat,
      grilleMat,
      rotorMat,
      chromeMat,
    },
    proceduralScaleGroup,
    currentQuality !== 'low' && currentQuality !== 'nokia',
    shadowCasterMeshes,
    disposables,
    sharedWheelGeos
  );

  // 2b. Dedicated Cosmetics Group (stays visible on BOTH procedural & GLB cars, immune to team color override)
  const cosmeticsScaleGroup = new THREE.Group();
  cosmeticsScaleGroup.scale.setScalar(CAR_VIS_SCALE);
  chassisGroup.add(cosmeticsScaleGroup);

  let topperSys: RoofTopperSystem | null = null;
  const ensureTopperSys = (): RoofTopperSystem => {
    if (!topperSys) {
      topperSys = createRoofTopperSystem(
        {
          paintMat,
          stripeMat,
          carbonMat,
          glassMat,
          alloyMat,
          darkAlloyMat,
          tireMat,
          headlightMat,
          brakeLightMat,
          grilleMat,
          rotorMat,
          chromeMat,
        },
        disposables,
        shadowCasterMeshes,
        false
      );
      cosmeticsScaleGroup.add(topperSys.root);
    }
    return topperSys;
  };

  let antennaSys: AntennaFlagSystem | null = null;
  const ensureAntennaSys = (): AntennaFlagSystem => {
    if (!antennaSys) {
      antennaSys = createAntennaFlagSystem(disposables);
      cosmeticsScaleGroup.add(antennaSys.root);
    }
    return antennaSys;
  };

  let decalSys: CarDecalSystem | null = null;
  const ensureDecalSys = (): CarDecalSystem => {
    if (!decalSys) {
      decalSys = createCarDecalSystem(disposables);
      cosmeticsScaleGroup.add(decalSys.root);
    }
    return decalSys;
  };

  let lastAntennaAnchorX = 0.72;
  let lastAntennaAnchorY = 0.78;
  let lastAntennaAnchorZ = -1.78;
  let activeProceduralChassis: THREE.Group | null = null;

  const syncCosmeticsAnchors = () => {
    const modelId = activeCustom.model;
    const loadedEntry = glbEntries.get(modelId) ?? null;
    const baseAnchor = CAR_ANCHOR_PROFILES[modelId];
    const invVis = 1 / CAR_VIS_SCALE;
    const anchorNoseZ = loadedEntry ? loadedEntry.maxZ * invVis - 0.14 : baseAnchor.noseZ;
    const anchorTailZ = loadedEntry ? loadedEntry.minZ * invVis + 0.06 : baseAnchor.tailZ;
    const anchorMidZ = loadedEntry ? (anchorNoseZ + anchorTailZ) * 0.5 : baseAnchor.midZ;
    const anchorWidthScale = loadedEntry
      ? THREE.MathUtils.clamp((loadedEntry.maxX * invVis) / 1.02, 0.88, 1.15)
      : baseAnchor.widthScale;
    const anchorSkirtX = loadedEntry ? anchorWidthScale * 0.99 : baseAnchor.skirtX;
    const anchorSkirtZScale = loadedEntry
      ? THREE.MathUtils.clamp((anchorNoseZ - anchorTailZ) / 4.25, 0.80, 1.15)
      : baseAnchor.skirtZScale;
    const useAnchorRoof =
      modelId === 'ferrari_458_vip' ||
      modelId === 'techno_buggy_vip' ||
      modelId === 'aero_stunt_vip' ||
      modelId === 'pirate_galleon_vip';
    const baseRoofY =
      loadedEntry && !useAnchorRoof ? loadedEntry.maxY * invVis : baseAnchor.roofY;
    const anchorDeckY =
      loadedEntry && !useAnchorRoof ? loadedEntry.maxY * invVis * 0.62 : baseAnchor.deckY;

    // GLB cars sit directly at glbHolder (y = 0); procedural 4x4 models lift via proceduralScaleGroup.position.y
    cosmeticsScaleGroup.position.y = loadedEntry ? 0 : proceduralScaleGroup.position.y;

    const needsTopperFit = Boolean(topperSys && (activeCustom.topperStyle ?? 'none') !== 'none');
    const needsAntennaFit = Boolean(antennaSys && (activeCustom.antennaId ?? 'none') !== 'none');
    const needsDecalFit = Boolean(decalSys && (activeCustom.decalStyle ?? 'none') !== 'none');
    let surfaceMeshes: THREE.Mesh[] = [];
    const surfaceCacheKey = `${modelId}_${loadedEntry ? 'glb' : 'proc'}`;

    if (needsTopperFit || needsAntennaFit || needsDecalFit) {
      chassisGroup.updateMatrixWorld(true);
      if (loadedEntry) {
        const exclude = new Set<THREE.Object3D>([
          ...loadedEntry.stockWheelGroups,
          ...loadedEntry.customWheelGroups,
        ]);
        surfaceMeshes = collectCarSurfaceMeshes(loadedEntry.group, exclude);
      } else if (activeProceduralChassis) {
        surfaceMeshes = collectCarSurfaceMeshes(activeProceduralChassis);
      }
    }

    if (topperSys) {
      const topperStyle = activeCustom.topperStyle ?? 'none';
      if (topperStyle !== 'none') {
        const mount = computeExactTopperMount({
          cacheKey: surfaceCacheKey,
          modelId,
          topperStyle,
          baseRoofY,
          baseRoofZ: baseAnchor.roofZ,
          widthScale: anchorWidthScale,
          surfaceMeshes,
          cosmeticsWorldMatrix: cosmeticsScaleGroup.matrixWorld,
        });
        topperSys.root.position.set(0, mount.y, mount.z);
        topperSys.root.rotation.set(mount.pitch, 0, 0);
        topperSys.root.scale.setScalar(mount.scale);
      }
    }

    const baseAntX = anchorWidthScale * 0.68;
    const baseAntY = anchorDeckY - 0.02;
    const baseAntZ = anchorTailZ + 0.24;
    if (needsAntennaFit && surfaceMeshes.length > 0) {
      const antMount = computeExactAntennaMount({
        cacheKey: surfaceCacheKey,
        baseX: baseAntX,
        baseY: baseAntY,
        baseZ: baseAntZ,
        surfaceMeshes,
        cosmeticsWorldMatrix: cosmeticsScaleGroup.matrixWorld,
      });
      lastAntennaAnchorX = antMount.x;
      lastAntennaAnchorY = antMount.y;
      lastAntennaAnchorZ = antMount.z;
    } else {
      lastAntennaAnchorX = baseAntX;
      lastAntennaAnchorY = baseAntY;
      lastAntennaAnchorZ = baseAntZ;
    }
    if (antennaSys) {
      antennaSys.root.position.set(lastAntennaAnchorX, lastAntennaAnchorY, lastAntennaAnchorZ);
    }

    if (decalSys && needsDecalFit) {
      decalSys.fitToAnchor({
        cacheKey: surfaceCacheKey,
        modelId,
        hasHood: baseAnchor.hasHood,
        hoodY: baseAnchor.hoodY,
        hoodZ: baseAnchor.hoodZ,
        hoodPitch: baseAnchor.hoodPitch ?? -0.08,
        hasRoof: baseAnchor.hasRoof,
        roofY: baseRoofY,
        roofZ: baseAnchor.roofZ,
        midZ: anchorMidZ,
        noseZ: anchorNoseZ,
        tailZ: anchorTailZ,
        skirtX: anchorSkirtX,
        sillY: baseAnchor.sillY,
        deckY: anchorDeckY,
        widthScale: anchorWidthScale,
        skirtZScale: anchorSkirtZScale,
        frontWheelZ: baseAnchor.frontWheelZ,
        frontWheelR: baseAnchor.frontWheelR,
        rearWheelZ: baseAnchor.rearWheelZ,
        rearWheelR: baseAnchor.rearWheelR,
        openWheel: baseAnchor.openWheel,
        surfaceMeshes,
        cosmeticsWorldMatrix: cosmeticsScaleGroup.matrixWorld,
      });
    }
  };

  // 3. Rear Sculpted LED Taillight Housings, Carbon Diffuser & Rocket League Thruster Exhausts (shared static geometries)
  const {
    tailHousingGeo,
    tailClusterGeo,
    tailUpperBarGeo,
    tailBridgeGeo,
    reverseGeo,
    rearDiffPlateGeo,
    rearDiffFinGeo,
    exhaustOuterGeo,
    exhaustShroudGeo,
    exhaustLipGeo,
    exhaustCoreGeo,
    exhaustTurbineRingGeo,
    hexExhaustGeo,
    hexLipGeo,
    titanExhaustGeo,
    titanLipGeo,
    plateFrameGeo,
    plateFaceGeo,
    outerFlameGeo,
    midFlameGeo,
    innerFlameGeo,
    shockRingGeo,
    trailGeo,
    flipPartGeo,
    flipBurstRingGeo,
    smokeGeo,
    skidGeo,
  } = shared;

  const rearFixtures = new THREE.Group();
  rearFixtures.scale.setScalar(CAR_VIS_SCALE);
  chassisGroup.add(rearFixtures);
  for (const sx of [-0.56, 0.56]) {
    const housing = new THREE.Mesh(tailHousingGeo, darkAlloyMat);
    housing.position.set(sx, 0.82, -1.965);
    const cluster = new THREE.Mesh(tailClusterGeo, brakeLightMat);
    cluster.position.set(sx, 0.805, -1.985);
    const upperBar = new THREE.Mesh(tailUpperBarGeo, brakeLightMat);
    upperBar.position.set(sx, 0.855, -1.988);
    rearFixtures.add(housing, cluster, upperBar);
  }
  const tailBridge = new THREE.Mesh(tailBridgeGeo, brakeLightMat);
  tailBridge.position.set(0, 0.82, -2.0);
  const reverseStrip = new THREE.Mesh(reverseGeo, reverseLightMat);
  reverseStrip.position.set(0, 0.68, -2.0);
  const rearDiffPlate = new THREE.Mesh(rearDiffPlateGeo, carbonMat);
  rearDiffPlate.position.set(0, 0.32, -1.96);
  rearFixtures.add(tailBridge, reverseStrip, rearDiffPlate);
  for (const fx of [-0.54, -0.32, -0.11, 0.11, 0.32, 0.54]) {
    const fin = new THREE.Mesh(rearDiffFinGeo, darkAlloyMat);
    fin.position.set(fx, 0.31, -1.98);
    rearFixtures.add(fin);
  }
  mergeStaticGroupByMaterial(rearFixtures, disposables, shadowCasterMeshes);

  const exhaustPods: THREE.Group[] = [];
  const quadExtraBarrels: THREE.Mesh[] = [];
  const titanBarrels: THREE.Group[] = [];
  const dualBarrels: THREE.Group[] = [];
  const exhaustCores: THREE.Mesh[] = [];
  const exhaustDecoMeshes: THREE.Object3D[] = [];
  for (const ex of [-0.34, 0.34]) {
    const pod = new THREE.Group();
    pod.scale.setScalar(CAR_VIS_SCALE);
    const dualGrp = new THREE.Group();
    const shroud = new THREE.Mesh(exhaustShroudGeo, darkAlloyMat);
    shroud.position.z = 0.04;
    const barrel = new THREE.Mesh(exhaustOuterGeo, carbonMat);
    const lip = new THREE.Mesh(exhaustLipGeo, chromeMat);
    lip.position.z = -0.18;
    const turbRing = new THREE.Mesh(exhaustTurbineRingGeo, alloyMat);
    turbRing.position.z = -0.13;
    dualGrp.add(shroud, barrel, lip, turbRing);

    const core = new THREE.Mesh(exhaustCoreGeo, thrusterMat);
    core.position.z = -0.155;

    const extraQuad = new THREE.Mesh(exhaustOuterGeo, alloyMat);
    extraQuad.scale.setScalar(0.84);
    extraQuad.position.set((ex < 0 ? -1 : 1) * 0.28, 0, 0.02);
    const extraQuadLip = new THREE.Mesh(exhaustLipGeo, chromeMat);
    extraQuadLip.position.z = -0.18;
    extraQuad.add(extraQuadLip);
    extraQuad.visible = false;

    const titanGrp = new THREE.Group();
    const titanPipe = new THREE.Mesh(titanExhaustGeo, stripeMat);
    const titanCollar = new THREE.Mesh(exhaustShroudGeo, carbonMat);
    titanCollar.scale.setScalar(1.22);
    titanCollar.position.z = 0.06;
    const titanTip = new THREE.Mesh(titanLipGeo, chromeMat);
    titanTip.position.z = -0.22;
    titanGrp.add(titanCollar, titanPipe, titanTip);
    titanGrp.visible = false;

    pod.add(dualGrp, core, extraQuad, titanGrp);
    pod.position.set(ex * CAR_VIS_SCALE, 0.56 * CAR_VIS_SCALE, -2.04 * CAR_VIS_SCALE);
    chassisGroup.add(pod);
    exhaustPods.push(pod);
    dualBarrels.push(dualGrp);
    quadExtraBarrels.push(extraQuad);
    titanBarrels.push(titanGrp);
    exhaustCores.push(core);
    exhaustDecoMeshes.push(shroud, barrel, lip, turbRing, core, extraQuad, extraQuadLip, titanPipe, titanCollar, titanTip);
  }
  const centerHexPod = new THREE.Group();
  centerHexPod.scale.setScalar(CAR_VIS_SCALE);
  const centerHexBody = new THREE.Mesh(hexExhaustGeo, carbonMat);
  centerHexPod.add(centerHexBody);
  const centerHexCollar = new THREE.Mesh(hexLipGeo, chromeMat);
  centerHexCollar.position.z = -0.19;
  centerHexCollar.rotation.z = Math.PI / 6;
  centerHexPod.add(centerHexCollar);
  const centerHexInnerRing = new THREE.Mesh(exhaustTurbineRingGeo, stripeMat);
  centerHexInnerRing.scale.setScalar(1.4);
  centerHexInnerRing.position.z = -0.14;
  centerHexPod.add(centerHexInnerRing);
  const centerHexCore = new THREE.Mesh(exhaustCoreGeo, thrusterMat);
  centerHexCore.scale.setScalar(1.45);
  centerHexCore.position.z = -0.16;
  centerHexPod.add(centerHexCore);
  centerHexPod.position.set(0, 0.56 * CAR_VIS_SCALE, -2.04 * CAR_VIS_SCALE);
  centerHexPod.visible = false;
  chassisGroup.add(centerHexPod);
  exhaustPods.push(centerHexPod);
  exhaustDecoMeshes.push(centerHexBody, centerHexCollar, centerHexInnerRing, centerHexCore);

  // 3B. Custom 3D License Plate (Rear & Front) showing Player Name or Custom Tag
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 64;
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  plateTex.anisotropy = maxAnisotropy;
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.34,
    metalness: 0.22,
    emissive: 0x0f172a,
    emissiveIntensity: 0.35,
  });
  const plateGroup = new THREE.Group();
  plateGroup.scale.setScalar(CAR_VIS_SCALE);
  const rearPlateFrame = new THREE.Mesh(plateFrameGeo, darkAlloyMat);
  const rearPlateFace = new THREE.Mesh(plateFaceGeo, plateMat);
  rearPlateFace.position.z = -0.025;
  rearPlateFace.rotation.y = Math.PI;
  plateGroup.add(rearPlateFrame, rearPlateFace);
  plateGroup.position.set(0, 0.56 * CAR_VIS_SCALE, -2.18 * CAR_VIS_SCALE);
  chassisGroup.add(plateGroup);
  disposables.push(plateTex, plateMat);

  let lastRenderedPlateKey = '';
  const refreshPlateTexture = () => {
    const raw = (activeCustom.plateText || fallbackPlateText || (isOrange ? 'ORANGE' : 'CHAMPION')).trim();
    const label = raw.slice(0, 12) || 'CHAMP';
    const accentHex = activeCustom.accentColor || (isOrange ? '#fb923c' : '#38bdf8');
    const key = `${label}|${accentHex}|${isOrange ? 'o' : 'b'}`;
    if (key === lastRenderedPlateKey) return;
    lastRenderedPlateKey = key;

    const ctx = plateCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 256, 64);

    // Metallic dark plate background + crisp border
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 250, 58);

    // Side team & accent stripe band
    ctx.fillStyle = isOrange ? '#ea580c' : '#0284c7';
    ctx.fillRect(5, 5, 26, 54);
    ctx.fillStyle = accentHex;
    ctx.fillRect(31, 5, 6, 54);

    // Top mini corner bolts
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(46, 10, 5, 5);
    ctx.fillRect(240, 10, 5, 5);

    // Bold Centered Plate Text (supports Arabic & Latin)
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px "Cairo", "Tajawal", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 144, 34, 198);
    plateTex.needsUpdate = true;
  };
  refreshPlateTexture();

  const initPal = BOOST_PALETTES[activeCustom.boostColor];
  const flameUniforms = {
    uTime: { value: 0 },
    uBoost: { value: 0 },
    uCoreCol: { value: initPal.core.clone() },
    uMidCol: { value: initPal.mid.clone() },
    uOuterCol: { value: initPal.outer.clone() },
  };

  const outerFlameMat = new THREE.ShaderMaterial({
    uniforms: flameUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
    vertexShader: `
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float tail = 1.0 - uv.y;
        vec3 pos = position;
        float waveA = sin(uTime * 48.0 + pos.z * 4.8 + uv.x * 6.283);
        float waveB = cos(uTime * 39.0 + pos.z * 3.9);
        pos.x += waveA * 0.045 * tail * (0.3 + uBoost * 0.7);
        pos.y += waveB * 0.045 * tail * (0.3 + uBoost * 0.7);
        float pulse = 1.0 + sin(uTime * 62.0 + pos.z * 8.5) * 0.1 * tail;
        pos.xy *= pulse;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBoost;
      uniform vec3 uCoreCol;
      uniform vec3 uMidCol;
      uniform vec3 uOuterCol;
      varying vec2 vUv;
      void main() {
        float y = vUv.y;
        float streaks = sin(vUv.x * 25.132 + uTime * 22.0) * 0.14
                      + sin(y * 18.0 + uTime * 42.0) * 0.18;
        float coreMask = smoothstep(0.02, 0.28, y);
        float intensity = clamp(y * 1.15 + streaks * (1.0 - y * 0.3), 0.0, 1.0);
        vec3 col = mix(uOuterCol, uMidCol, smoothstep(0.06, 0.45, y));
        col = mix(col, uCoreCol, smoothstep(0.58, 0.95, y));
        float alpha = coreMask * intensity * uBoost * 0.72;
        gl_FragColor = vec4(col * (0.95 + uBoost * 0.45), alpha);
      }
    `,
  });

  const midFlameMat = new THREE.MeshBasicMaterial({
    color: initPal.mid,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
  });

  const innerFlameMat = new THREE.MeshBasicMaterial({
    color: initPal.core,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
  });

  const shockRingMat = new THREE.MeshBasicMaterial({
    color: initPal.core,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: true,
  });

  const flameMeshes: THREE.Mesh[] = [];
  const midFlameMeshes: THREE.Mesh[] = [];
  const innerFlameMeshes: THREE.Mesh[] = [];
  const shockRings: Array<{ mesh: THREE.Mesh; sideIdx: number; phaseOffset: number }> = [];

  for (let sideIdx = 0; sideIdx < exhaustPods.length; sideIdx++) {
    const pod = exhaustPods[sideIdx];
    const flame = new THREE.Mesh(outerFlameGeo, outerFlameMat);
    flame.position.z = -0.16;
    flame.visible = false;

    const mid = new THREE.Mesh(midFlameGeo, midFlameMat);
    mid.position.z = -0.15;
    mid.visible = false;

    const inner = new THREE.Mesh(innerFlameGeo, innerFlameMat);
    inner.position.z = -0.14;
    inner.visible = false;

    pod.add(flame, mid, inner);
    flameMeshes.push(flame);
    midFlameMeshes.push(mid);
    innerFlameMeshes.push(inner);

    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(shockRingGeo, shockRingMat);
      ring.visible = false;
      pod.add(ring);
      shockRings.push({ mesh: ring, sideIdx, phaseOffset: r / 3 });
    }
  }
  disposables.push(outerFlameMat, midFlameMat, innerFlameMat, shockRingMat);

  const TRAIL_COUNT = 36;
  const trailMat = new THREE.MeshBasicMaterial({
    map: fireEmberTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
  const trailInst = new THREE.InstancedMesh(trailGeo, trailMat, TRAIL_COUNT);
  trailInst.frustumCulled = false;
  trailInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fxGroup.add(trailInst);
  disposables.push(trailMat);

  const trPx = new Float32Array(TRAIL_COUNT);
  const trPy = new Float32Array(TRAIL_COUNT);
  const trPz = new Float32Array(TRAIL_COUNT);
  const trVx = new Float32Array(TRAIL_COUNT);
  const trVy = new Float32Array(TRAIL_COUNT);
  const trVz = new Float32Array(TRAIL_COUNT);
  const trLife = new Float32Array(TRAIL_COUNT);
  const trMaxLife = new Float32Array(TRAIL_COUNT);
  const trSize = new Float32Array(TRAIL_COUNT);
  const trActive = new Uint8Array(TRAIL_COUNT);
  let trailCursor = 0;
  let trailActiveCount = 0;
  let trailEmitAcc = 0;

  // Pooled 3D Flip Burst Particle + Shockwave Ring System (zero GC during gameplay)
  const FLIP_PARTICLE_COUNT = 24;
  const flipPartMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const flipPartInst = new THREE.InstancedMesh(flipPartGeo, flipPartMat, FLIP_PARTICLE_COUNT);
  flipPartInst.frustumCulled = false;
  flipPartInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fxGroup.add(flipPartInst);

  const flipBurstRingMats = [
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  ];
  const flipBurstRings = flipBurstRingMats.map((m) => {
    const mesh = new THREE.Mesh(flipBurstRingGeo, m);
    mesh.visible = false;
    fxGroup.add(mesh);
    return { mesh, mat: m, life: 0, maxLife: 0.36 };
  });
  disposables.push(flipPartMat, ...flipBurstRingMats);

  const fpPx = new Float32Array(FLIP_PARTICLE_COUNT);
  const fpPy = new Float32Array(FLIP_PARTICLE_COUNT);
  const fpPz = new Float32Array(FLIP_PARTICLE_COUNT);
  const fpVx = new Float32Array(FLIP_PARTICLE_COUNT);
  const fpVy = new Float32Array(FLIP_PARTICLE_COUNT);
  const fpVz = new Float32Array(FLIP_PARTICLE_COUNT);
  const fpLife = new Float32Array(FLIP_PARTICLE_COUNT);
  const fpMaxLife = new Float32Array(FLIP_PARTICLE_COUNT);
  const fpSize = new Float32Array(FLIP_PARTICLE_COUNT);
  const fpActive = new Uint8Array(FLIP_PARTICLE_COUNT);
  let flipPartCursor = 0;
  let flipActiveCount = 0;

  // Pooled Soft Camera-Fading Exhaust & Drift Smoke (disabled automatically on 'low'/'nokia')
  const SMOKE_COUNT = 42;
  const smokeUniforms = {
    uOpacity: { value: 0.14 },
  };
  const smokeMat = new THREE.ShaderMaterial({
    uniforms: smokeUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vInstCol;
      void main() {
        #ifdef USE_INSTANCING_COLOR
          vInstCol = instanceColor;
        #else
          vInstCol = vec3(0.84, 0.89, 0.95);
        #endif
        vec4 localPos = vec4(position, 1.0);
        vec3 localNormal = normal;
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          localNormal = mat3(instanceMatrix) * localNormal;
        #endif
        vec4 wp = modelMatrix * localPos;
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * localNormal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vInstCol;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float facing = abs(dot(normalize(vNormalW), viewDir));
        float softEdge = pow(max(facing, 0.0001), 2.2);
        float camDist = length(cameraPosition - vWorldPos);
        float camFade = smoothstep(2.6, 6.2, camDist);
        float alpha = uOpacity * softEdge * camFade;
        if (alpha <= 0.004) discard;
        gl_FragColor = vec4(vInstCol, alpha);
      }
    `,
  });
  const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_COUNT);
  smokeInst.frustumCulled = false;
  smokeInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fxGroup.add(smokeInst);
  disposables.push(smokeMat);

  const smPx = new Float32Array(SMOKE_COUNT);
  const smPy = new Float32Array(SMOKE_COUNT);
  const smPz = new Float32Array(SMOKE_COUNT);
  const smVx = new Float32Array(SMOKE_COUNT);
  const smVy = new Float32Array(SMOKE_COUNT);
  const smVz = new Float32Array(SMOKE_COUNT);
  const smLife = new Float32Array(SMOKE_COUNT);
  const smMaxLife = new Float32Array(SMOKE_COUNT);
  const smSize = new Float32Array(SMOKE_COUNT);
  const smKind = new Uint8Array(SMOKE_COUNT); // 0 = exhaust smoke, 1 = brake/drift tire smoke
  const smActive = new Uint8Array(SMOKE_COUNT);
  let smokeCursor = 0;
  let smokeActiveCount = 0;
  let smokeEmitAcc = 0;
  let tireSmokeEmitAcc = 0;
  const cachedSmokeColor = new THREE.Color('#cbd5e1');
  const cachedTireSmokeColor = new THREE.Color('#e2e8f0');
  for (let i = 0; i < SMOKE_COUNT; i++) {
    smokeInst.setColorAt(i, cachedSmokeColor);
  }
  if (smokeInst.instanceColor) smokeInst.instanceColor.needsUpdate = true;

  // Pooled Turf Brake & Drift Skidmarks (ground decals)
  const SKID_COUNT = 48;
  const skidMat = new THREE.MeshBasicMaterial({
    color: 0x0b0f14,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const skidInst = new THREE.InstancedMesh(skidGeo, skidMat, SKID_COUNT);
  skidInst.frustumCulled = false;
  skidInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fxGroup.add(skidInst);
  disposables.push(skidMat);

  const skPx = new Float32Array(SKID_COUNT);
  const skPy = new Float32Array(SKID_COUNT);
  const skPz = new Float32Array(SKID_COUNT);
  const skYaw = new Float32Array(SKID_COUNT);
  const skLife = new Float32Array(SKID_COUNT);
  const skMaxLife = new Float32Array(SKID_COUNT);
  const skActive = new Uint8Array(SKID_COUNT);
  let skidCursor = 0;
  let skidActiveCount = 0;
  let skidEmitAcc = 0;

  const clearSmokeAndSkids = () => {
    smLife.fill(0);
    smActive.fill(0);
    smokeActiveCount = 0;
    skLife.fill(0);
    skActive.fill(0);
    skidActiveCount = 0;
    for (let i = 0; i < SMOKE_COUNT; i++) {
      _trailDummy.position.set(0, -30, 0);
      _trailDummy.scale.setScalar(0.001);
      _trailDummy.updateMatrix();
      smokeInst.setMatrixAt(i, _trailDummy.matrix);
    }
    smokeInst.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < SKID_COUNT; i++) {
      _trailDummy.position.set(0, -30, 0);
      _trailDummy.scale.setScalar(0.001);
      _trailDummy.updateMatrix();
      skidInst.setMatrixAt(i, _trailDummy.matrix);
    }
    skidInst.instanceMatrix.needsUpdate = true;
  };

  const stepSmokeAndSkidDecay = (dt: number, allowSmoke: boolean, allowTireSkids: boolean) => {
    if (allowSmoke && smokeActiveCount > 0) {
      let smokeDirty = false;
      for (let i = 0; i < SMOKE_COUNT; i++) {
        if (!smActive[i]) continue;
        smokeDirty = true;
        smLife[i] -= dt;
        if (smLife[i] <= 0) {
          smLife[i] = 0;
          smActive[i] = 0;
          smokeActiveCount = Math.max(0, smokeActiveCount - 1);
          _trailDummy.position.set(0, -30, 0);
          _trailDummy.scale.setScalar(0.001);
          _trailDummy.updateMatrix();
          smokeInst.setMatrixAt(i, _trailDummy.matrix);
          continue;
        }
        const age = 1 - smLife[i] / smMaxLife[i];
        const dragSm = Math.exp(-3.4 * dt);
        smVx[i] *= dragSm;
        smVz[i] *= dragSm;
        smPx[i] += smVx[i] * dt;
        smPy[i] += smVy[i] * dt;
        smPz[i] += smVz[i] * dt;
        const sc = smSize[i] * (0.62 + age * 0.60) * (1 - age * 0.42);
        _trailDummy.position.set(smPx[i], smPy[i], smPz[i]);
        _trailDummy.rotation.set(age * 1.4 + i, age * 2.0 + i, age * 0.9);
        _trailDummy.scale.setScalar(Math.max(0.001, sc));
        _trailDummy.updateMatrix();
        smokeInst.setMatrixAt(i, _trailDummy.matrix);
        _trailColor.copy(smKind[i] === 1 ? cachedTireSmokeColor : cachedSmokeColor);
        _trailColor.multiplyScalar(1 - age * 0.55);
        smokeInst.setColorAt(i, _trailColor);
      }
      if (smokeDirty) {
        smokeInst.instanceMatrix.needsUpdate = true;
        if (smokeInst.instanceColor) smokeInst.instanceColor.needsUpdate = true;
      }
    }

    if (allowTireSkids && skidActiveCount > 0) {
      let skidDirty = false;
      for (let i = 0; i < SKID_COUNT; i++) {
        if (!skActive[i]) continue;
        skidDirty = true;
        skLife[i] -= dt;
        if (skLife[i] <= 0) {
          skLife[i] = 0;
          skActive[i] = 0;
          skidActiveCount = Math.max(0, skidActiveCount - 1);
          _trailDummy.position.set(0, -30, 0);
          _trailDummy.scale.setScalar(0.001);
          _trailDummy.updateMatrix();
          skidInst.setMatrixAt(i, _trailDummy.matrix);
          continue;
        }
        const fade = Math.min(1, skLife[i] / 0.8);
        _trailDummy.position.set(skPx[i], skPy[i], skPz[i]);
        _trailDummy.rotation.set(0, skYaw[i], 0);
        _trailDummy.scale.set(1, 1, fade);
        _trailDummy.updateMatrix();
        skidInst.setMatrixAt(i, _trailDummy.matrix);
      }
      if (skidDirty) {
        skidInst.instanceMatrix.needsUpdate = true;
      }
    }
  };

  const clearFlipParticles = () => {
    fpLife.fill(0);
    fpActive.fill(0);
    flipActiveCount = 0;
    for (let i = 0; i < FLIP_PARTICLE_COUNT; i++) {
      _trailDummy.position.set(0, -25, 0);
      _trailDummy.scale.setScalar(0.001);
      _trailDummy.updateMatrix();
      flipPartInst.setMatrixAt(i, _trailDummy.matrix);
    }
    flipPartInst.instanceMatrix.needsUpdate = true;
    for (const r of flipBurstRings) {
      r.life = 0;
      r.mesh.visible = false;
      r.mat.opacity = 0;
    }
  };

  const clearTrail = () => {
    trLife.fill(0);
    trActive.fill(0);
    trailActiveCount = 0;
    for (let i = 0; i < TRAIL_COUNT; i++) {
      _trailDummy.position.set(0, -20, 0);
      _trailDummy.scale.setScalar(0.001);
      _trailDummy.updateMatrix();
      trailInst.setMatrixAt(i, _trailDummy.matrix);
    }
    trailInst.instanceMatrix.needsUpdate = true;
    clearFlipParticles();
    clearSmokeAndSkids();
    trailInst.visible = false;
    flipPartInst.visible = false;
    smokeInst.visible = false;
    skidInst.visible = false;
  };
  clearTrail();

  // 4. Shared Cached Real 3D GLTF/GLB Car Models (Octane, Dominus, Fennec, Cyclone, Veneno)
  const glbHolder = new THREE.Group();
  glbHolder.visible = false;
  chassisGroup.add(glbHolder);

  type WingPartRole = 'blade' | 'endplate' | 'pylon';
  interface StockWingItem {
    mesh: THREE.Mesh;
    origMats: THREE.Material | THREE.Material[];
    role: WingPartRole;
  }

  interface GlbModelEntry {
    group: THREE.Group;
    wheels: WheelUnit[];
    stockWheelGroups: THREE.Group[];
    customWheelGroups: THREE.Group[];
    customRimLists: Record<Exclude<WheelStyleId, 'sport'>, THREE.Group[]>;
    bodyMats: THREE.MeshStandardMaterial[];
    paintMats: THREE.MeshStandardMaterial[];
    rimMats: THREE.MeshStandardMaterial[];
    hasBuiltInWing: boolean;
    stockWingItems: StockWingItem[];
    exhaustX: number;
    exhaustY: number;
    exhaustZ: number;
    plateY: number;
    plateZ: number;
    minZ: number;
    maxZ: number;
    maxX: number;
    maxY: number;
    wheelSpec?: TrimAnchorWheelSpec;
    propellerObj?: THREE.Object3D | null;
  }

  const glbEntries = new Map<CarModelId, GlbModelEntry>();
  const loadingModelPromises = new Map<CarModelId, Promise<void>>();
  let disposed = false;
  let exhaustLocalX = 0.34 * CAR_VIS_SCALE;
  let exhaustLocalY = 0.56 * CAR_VIS_SCALE;
  let exhaustLocalZ = -2.04 * CAR_VIS_SCALE;

  const ensureModelLoaded = (modelId: CarModelId): Promise<void> => {
    if (glbEntries.has(modelId) || disposed) {
      return Promise.resolve();
    }
    const spec = CAR_MODEL_SPECS[modelId];
    if (!spec) return Promise.resolve();
    const pending = loadingModelPromises.get(modelId);
    if (pending) return pending;

    const p = loadSharedCarGltf(modelId, options?.loadingManager).then((gltf) => {
      loadingModelPromises.delete(modelId);
      if (!gltf || disposed || glbEntries.has(modelId)) return;

      const entryGroup = new THREE.Group();
      entryGroup.visible = false;
      glbHolder.add(entryGroup);

      let hasSkinned = false;
      gltf.scene.traverse((obj) => {
        if ((obj as THREE.SkinnedMesh).isSkinnedMesh) hasSkinned = true;
      });
      const model = hasSkinned ? cloneSkinnedScene(gltf.scene) : gltf.scene.clone(true);
      const strayNodes: THREE.Object3D[] = [];
      model.traverse((obj) => {
        const isFabricObj =
          modelId === 'toy_car_vip' &&
          (/fabric/i.test(obj.name) ||
            ((obj as THREE.Mesh).isMesh &&
              (Array.isArray((obj as THREE.Mesh).material)
                ? ((obj as THREE.Mesh).material as THREE.Material[]).some((m) =>
                    /fabric/i.test(m?.name || '')
                  )
                : /fabric/i.test(((obj as THREE.Mesh).material as THREE.Material | null)?.name || ''))));
        if (
          (obj as THREE.Camera).isCamera ||
          (obj as THREE.Light).isLight ||
          /^light$/i.test(obj.name) ||
          isFabricObj
        ) {
          strayNodes.push(obj);
        }
      });
      for (const strayObj of strayNodes) {
        if ((strayObj as THREE.Mesh).isMesh) {
          strayObj.visible = false;
          strayObj.castShadow = false;
        }
        strayObj.removeFromParent();
      }
      if (spec.rotateY !== 0) model.rotation.y = spec.rotateY;
      model.updateMatrixWorld(true);

      _glbBoxScratch.setFromObject(model);
      _glbBoxScratch.getSize(_glbSizeScratch);
      const scaleFactor = _glbSizeScratch.z > 0.001 ? spec.targetLength / _glbSizeScratch.z : 1;
      model.scale.setScalar(scaleFactor);
      model.updateMatrixWorld(true);

      _glbBoxScratch.setFromObject(model);
      _glbBoxScratch.getCenter(_glbCenterScratch);
      model.position.x -= _glbCenterScratch.x;
      model.position.z -= _glbCenterScratch.z;
      model.position.y -= _glbBoxScratch.min.y;
      model.updateMatrixWorld(true);

      const finalBox = new THREE.Box3().setFromObject(model);
      const halfW = (finalBox.max.x - finalBox.min.x) * 0.5;
      const minZ = finalBox.min.z;

      const bodyMats: THREE.MeshStandardMaterial[] = [];
      const paintMats: THREE.MeshStandardMaterial[] = [];
      const rimMats: THREE.MeshStandardMaterial[] = [];
      const allowGlbPhysical = !isAi && (currentQuality === 'high' || currentQuality === 'ultra');

      const upgradeToPhysical = (src: THREE.MeshStandardMaterial) => {
        const phys = new THREE.MeshPhysicalMaterial({
          name: src.name,
          color: src.color.clone(),
          map: src.map,
          normalMap: src.normalMap,
          normalScale: src.normalScale?.clone(),
          roughnessMap: src.roughnessMap,
          metalnessMap: src.metalnessMap,
          aoMap: src.aoMap,
          aoMapIntensity: src.aoMapIntensity,
          emissive: src.emissive.clone(),
          emissiveMap: src.emissiveMap,
          emissiveIntensity: src.emissiveIntensity,
          roughness: src.roughness,
          metalness: src.metalness,
          envMapIntensity: src.envMapIntensity,
          side: src.side,
        });
        disposables.push(phys);
        return phys;
      };

      model.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const isAccentNode = Boolean(spec.accentNodePattern && spec.accentNodePattern.test(mesh.name));
          const isWheelNode =
            /wheel/i.test(mesh.name) &&
            !/(brake|spring|tyre|tire|tread|rubber|glass|window)/i.test(mesh.name);
          const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const clonedMats = srcMats.map((m) => {
            const cloned = m.clone();
            disposables.push(cloned);
            if (cloned instanceof THREE.MeshStandardMaterial) {
              const matName = cloned.name || '';
              if (cloned.map) cloned.map.colorSpace = THREE.SRGBColorSpace;
              if (cloned.emissiveMap) cloned.emissiveMap.colorSpace = THREE.SRGBColorSpace;
              const isGlass =
                /Window|Glass|Windshield/i.test(matName) ||
                Boolean(spec.glassMatPattern && spec.glassMatPattern.test(matName));
              if (!isGlass && !cloned.alphaMap && cloned.opacity >= 0.99) {
                cloned.transparent = false;
                cloned.opacity = 1;
                cloned.alphaTest = 0;
                cloned.depthWrite = true;
              }
              const isBodyPaint =
                matName === 'Octane_Body' ||
                matName === 'Wedge_Paint' ||
                matName === 'Paint_SatinGraphite' ||
                Boolean(spec.bodyMatPattern && spec.bodyMatPattern.test(matName));
              const isAccentPaint =
                matName === 'Paint' ||
                (isAccentNode && /Trim_Black|Carbon_Dark/i.test(matName)) ||
                Boolean(spec.accentMatPattern && spec.accentMatPattern.test(matName));
              const isTire =
                /tyre|tire|rubber|tread/i.test(matName) ||
                /tyre|tire|rubber|tread/i.test(mesh.name) ||
                Boolean(spec.tireMatPattern && spec.tireMatPattern.test(matName));
              const isRim =
                /rim|alloy|wheel_disc|endurance_discdark|metal_brushed/i.test(matName) ||
                Boolean(spec.rimMatPattern && (spec.rimMatPattern.test(matName) || spec.rimMatPattern.test(mesh.name))) ||
                (isWheelNode && !isTire && !isGlass);

              if (isBodyPaint) {
                const matOut = allowGlbPhysical ? upgradeToPhysical(cloned) : cloned;
                const activeHex = getActiveBodyColorHex();
                if (matOut.map) {
                  const paintUniform = { value: new THREE.Color(activeHex) };
                  matOut.userData.paintTintUniform = paintUniform;
                  matOut.color.setHex(0xffffff);
                  matOut.customProgramCacheKey = () => 'glb-lum-paint-tint-v1';
                  matOut.onBeforeCompile = (shader) => {
                    shader.uniforms.uPaintTint = paintUniform;
                    shader.fragmentShader =
                      'uniform vec3 uPaintTint;\n' +
                      shader.fragmentShader.replace(
                        '#include <map_fragment>',
                        `#include <map_fragment>
                        float _texLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                        float _tintMask = smoothstep(0.06, 0.24, _texLum);
                        vec3 _tinted = uPaintTint * mix(0.32, 1.32, _texLum);
                        diffuseColor.rgb = mix(diffuseColor.rgb, _tinted, _tintMask * 0.88);`
                      );
                  };
                } else {
                  matOut.color.set(activeHex);
                }
                matOut.metalness = 0.85;
                matOut.roughness = 0.16;
                if (matOut instanceof THREE.MeshPhysicalMaterial) {
                  matOut.clearcoat = 1.0;
                  matOut.clearcoatRoughness = 0.08;
                }
                matOut.envMapIntensity = allowGlbPhysical ? 1.15 : 0.72;
                matOut.bumpMap =
                  currentQuality === 'high' || currentQuality === 'ultra'
                    ? autoTex.paintFlakeBumpMap
                    : null;
                matOut.bumpScale = 0.008;
                matOut.needsUpdate = true;
                bodyMats.push(matOut);
                return matOut;
              } else if (isAccentPaint) {
                const matOut = allowGlbPhysical ? upgradeToPhysical(cloned) : cloned;
                matOut.color.set(activeCustom.accentColor);
                matOut.metalness = 0.65;
                matOut.roughness = 0.16;
                if (matOut instanceof THREE.MeshPhysicalMaterial) {
                  matOut.clearcoat = 0.92;
                  matOut.clearcoatRoughness = 0.12;
                }
                matOut.envMapIntensity = allowGlbPhysical ? 1.05 : 0.68;
                matOut.needsUpdate = true;
                paintMats.push(matOut);
                return matOut;
              } else if (isGlass) {
                cloned.color.setHex(0x0b192c);
                cloned.metalness = 0.14;
                cloned.roughness = 0.05;
                cloned.transparent = false;
                cloned.opacity = 1;
                cloned.depthWrite = true;
                cloned.envMapIntensity = 1.1;
              } else if (isTire) {
                cloned.metalness = 0.04;
                cloned.roughness = 0.82;
                cloned.bumpMap = tireTex.bumpMap;
                cloned.bumpScale = 0.03;
                cloned.envMapIntensity = 0.35;
              } else if (isRim) {
                if (!cloned.emissiveMap && /^Rim[12]$/i.test(matName)) {
                  cloned.emissive.setHex(0x000000);
                  cloned.emissiveIntensity = 0;
                }
                cloned.metalness = 0.92;
                cloned.roughness = 0.18;
                cloned.envMapIntensity = 1.0;
                rimMats.push(cloned);
              }
              cloned.needsUpdate = true;
            }
            return cloned;
          });
          mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
          mesh.castShadow = currentQuality !== 'low' && currentQuality !== 'nokia';
          mesh.receiveShadow = false;
          shadowCasterMeshes.push(mesh);
        }
      });

      entryGroup.add(model);
      root.updateMatrixWorld(true);
      entryGroup.updateMatrixWorld(true);

      const stockWingItems: StockWingItem[] = [];
      let hasBuiltInWing = Boolean(CAR_ANCHOR_PROFILES[modelId]?.hasBuiltInWing);

      if (modelId === 'veneno') {
        model.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          const m = obj as THREE.Mesh;
          if (!/Hypercar_(Wing|WingTip|Pylon)/i.test(m.name)) return;
          const role: WingPartRole = /WingTip/i.test(m.name)
            ? 'endplate'
            : /Pylon/i.test(m.name)
              ? 'pylon'
              : 'blade';
          stockWingItems.push({ mesh: m, origMats: m.material, role });
        });
        hasBuiltInWing = hasBuiltInWing || stockWingItems.length > 0;
      } else if (modelId === 'octane') {
        const invEntryForWing = new THREE.Matrix4().copy(entryGroup.matrixWorld).invert();
        const relWingMat = new THREE.Matrix4();
        const sizeZ = finalBox.max.z - finalBox.min.z;
        const zThresh = finalBox.min.z + sizeZ * 0.20;
        const yThresh = finalBox.max.y * 0.71;
        const endplateXThresh = halfW * 0.62;
        const tmpV0 = new THREE.Vector3();
        const tmpV1 = new THREE.Vector3();
        const tmpV2 = new THREE.Vector3();
        const tmpCentroid = new THREE.Vector3();

        const octaneMeshes: THREE.Mesh[] = [];
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && /Octane_(Paint|Octane Body|Octane Chassis)/i.test(obj.name)) {
            octaneMeshes.push(obj as THREE.Mesh);
          }
        });

        for (const mesh of octaneMeshes) {
          const geo = mesh.geometry;
          const posAttr = geo.getAttribute('position');
          if (!posAttr) continue;
          const idxAttr = geo.getIndex();
          const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(posAttr.count / 3);
          if (triCount <= 0) continue;

          relWingMat.multiplyMatrices(invEntryForWing, mesh.matrixWorld);
          const isBodyMesh = /Octane Body/i.test(mesh.name);
          const isChassisMesh = /Octane Chassis/i.test(mesh.name);

          const bodyIndices: number[] = [];
          const wingBladeIndices: number[] = [];
          const wingEndplateIndices: number[] = [];
          const wingPylonIndices: number[] = [];

          for (let t = 0; t < triCount; t++) {
            const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
            const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
            const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;
            tmpV0.fromBufferAttribute(posAttr, i0);
            tmpV1.fromBufferAttribute(posAttr, i1);
            tmpV2.fromBufferAttribute(posAttr, i2);
            tmpCentroid
              .copy(tmpV0)
              .add(tmpV1)
              .add(tmpV2)
              .multiplyScalar(1 / 3)
              .applyMatrix4(relWingMat);

            if (tmpCentroid.z < zThresh && tmpCentroid.y > yThresh) {
              if (isChassisMesh) {
                wingPylonIndices.push(i0, i1, i2);
              } else if (isBodyMesh && Math.abs(tmpCentroid.x) > endplateXThresh) {
                wingEndplateIndices.push(i0, i1, i2);
              } else {
                wingBladeIndices.push(i0, i1, i2);
              }
            } else {
              bodyIndices.push(i0, i1, i2);
            }
          }

          const hasWingTris =
            wingBladeIndices.length > 0 ||
            wingEndplateIndices.length > 0 ||
            wingPylonIndices.length > 0;
          if (!hasWingTris || bodyIndices.length === 0) continue;

          // Replace original mesh geometry with a cloned BufferGeometry keeping only body triangles (never mutating shared GLTF cache)
          const bodyGeo = geo.clone();
          bodyGeo.setIndex(bodyIndices);
          bodyGeo.computeBoundingBox();
          bodyGeo.computeBoundingSphere();
          disposables.push(bodyGeo);
          mesh.geometry = bodyGeo;

          const spawnWingMesh = (indices: number[], role: WingPartRole) => {
            if (indices.length === 0 || !mesh.parent) return;
            const wGeo = geo.clone();
            wGeo.setIndex(indices);
            wGeo.computeBoundingBox();
            wGeo.computeBoundingSphere();
            disposables.push(wGeo);
            const wMesh = new THREE.Mesh(wGeo, mesh.material);
            wMesh.name = `${mesh.name}_Wing_${role}`;
            wMesh.position.copy(mesh.position);
            wMesh.rotation.copy(mesh.rotation);
            wMesh.scale.copy(mesh.scale);
            wMesh.castShadow = mesh.castShadow;
            wMesh.receiveShadow = mesh.receiveShadow;
            mesh.parent.add(wMesh);
            if (wMesh.castShadow) shadowCasterMeshes.push(wMesh);
            stockWingItems.push({ mesh: wMesh, origMats: wMesh.material, role });
          };

          spawnWingMesh(wingBladeIndices, 'blade');
          spawnWingMesh(wingEndplateIndices, 'endplate');
          spawnWingMesh(wingPylonIndices, 'pylon');
        }
        hasBuiltInWing = hasBuiltInWing || stockWingItems.length > 0;
      }

      const entryWheels: WheelUnit[] = [];
      const stockWheelGroups: THREE.Group[] = [];
      const customWheelGroups: THREE.Group[] = [];
      const customRimLists: Record<Exclude<WheelStyleId, 'sport'>, THREE.Group[]> = {
        turbine: [],
        aero_blade: [],
        forged_star: [],
        crown_gold: [],
      };

      const mountGlbCornerCustomWheels = (
        steerPivot: THREE.Group,
        spinPivot: THREE.Group,
        wCenter: THREE.Vector3,
        wSize: THREE.Vector3,
        partsToWrap: THREE.Object3D[]
      ) => {
        const stockGrp = new THREE.Group();
        spinPivot.add(stockGrp);
        stockGrp.updateMatrixWorld(true);
        for (const p of partsToWrap) {
          stockGrp.attach(p);
        }
        stockWheelGroups.push(stockGrp);

        const customGrp = new THREE.Group();
        customGrp.visible = false;
        spinPivot.add(customGrp);
        customWheelGroups.push(customGrp);

        const radius = Math.max(0.08, wSize.y * 0.5);
        const width = Math.min(Math.max(0.14, wSize.x * 0.92), radius * 0.88);
        const outSign = wCenter.x >= 0 ? 1 : -1;
        const { rimGroups } = sharedWheelGeos.attachWheelVisuals(steerPivot, customGrp, {
          outSign,
          radius,
          width,
          includeTire: true,
          includeBrakes: false,
          includeStockSport: false,
          mats: wheelPartMats,
          castShadow: currentQuality !== 'low' && currentQuality !== 'nokia',
          shadowCasterMeshes,
        });
        for (const k of ['turbine', 'aero_blade', 'forged_star', 'crown_gold'] as const) {
          const g = rimGroups[k];
          if (g) customRimLists[k].push(g);
        }
        return radius;
      };

      // Measure GLB wheel AABBs in entryGroup-local space so root yaw rotation never inflates wheel width/radius
      entryGroup.updateMatrixWorld(true);
      const invEntryWorld = new THREE.Matrix4().copy(entryGroup.matrixWorld).invert();
      const relMeshMat = new THREE.Matrix4();
      const localMeshBox = new THREE.Box3();
      const measureInEntrySpace = (objs: THREE.Object3D[], outBox: THREE.Box3) => {
        outBox.makeEmpty();
        for (const rootObj of objs) {
          rootObj.traverse((node) => {
            const m = node as THREE.Mesh;
            if (!m.isMesh || !m.geometry) return;
            if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
            if (!m.geometry.boundingBox) return;
            relMeshMat.multiplyMatrices(invEntryWorld, m.matrixWorld);
            localMeshBox.copy(m.geometry.boundingBox).applyMatrix4(relMeshMat);
            outBox.union(localMeshBox);
          });
        }
      };

      if (modelId === 'octane') {
        const wheelNodes: Array<{ obj: THREE.Object3D; isFront: boolean }> = [];
        model.traverse((obj) => {
          if (
            obj.children.length > 0 &&
            obj.name.includes('Dieci') &&
            (obj.name.includes('FR') ||
              obj.name.includes('FL') ||
              obj.name.includes('BR') ||
              obj.name.includes('BL'))
          ) {
            wheelNodes.push({
              obj,
              isFront: obj.name.includes('FR') || obj.name.includes('FL'),
            });
          }
        });

        const wBox = new THREE.Box3();
        const wCenter = new THREE.Vector3();
        const wSize = new THREE.Vector3();
        for (const { obj: wheelObj, isFront } of wheelNodes) {
          measureInEntrySpace([wheelObj], wBox);
          wBox.getCenter(wCenter);
          wBox.getSize(wSize);

          const steerPivot = new THREE.Group();
          steerPivot.position.copy(wCenter);
          entryGroup.add(steerPivot);
          steerPivot.updateMatrixWorld(true);

          const spinPivot = new THREE.Group();
          steerPivot.add(spinPivot);
          spinPivot.updateMatrixWorld(true);
          const radius = mountGlbCornerCustomWheels(steerPivot, spinPivot, wCenter, wSize, [wheelObj]);

          entryWheels.push({
            steerPivot,
            spinPivot,
            radius,
            isFront,
          });
        }
      } else if (modelId === 'ferrari_458_vip') {
        const cornerNodes: Array<{ obj: THREE.Object3D; isFront: boolean }> = [];
        model.traverse((obj) => {
          if (/^wheel_(fl|fr|rl|rr)$/i.test(obj.name)) {
            cornerNodes.push({
              obj,
              isFront: /_f[lr]$/i.test(obj.name),
            });
          }
        });

        const wBox = new THREE.Box3();
        const wCenter = new THREE.Vector3();
        const wSize = new THREE.Vector3();
        for (const { obj: wheelNode, isFront } of cornerNodes) {
          const spinParts: THREE.Object3D[] = [];
          wheelNode.traverse((child) => {
            if ((child as THREE.Mesh).isMesh && !/brake/i.test(child.name)) {
              spinParts.push(child);
            }
          });
          if (spinParts.length === 0) continue;
          measureInEntrySpace(spinParts, wBox);
          wBox.getCenter(wCenter);
          wBox.getSize(wSize);

          const steerPivot = new THREE.Group();
          steerPivot.position.copy(wCenter);
          entryGroup.add(steerPivot);
          steerPivot.updateMatrixWorld(true);

          const spinPivot = new THREE.Group();
          steerPivot.add(spinPivot);
          spinPivot.updateMatrixWorld(true);
          const radius = mountGlbCornerCustomWheels(steerPivot, spinPivot, wCenter, wSize, spinParts);

          entryWheels.push({
            steerPivot,
            spinPivot,
            radius,
            isFront,
          });
        }
      } else if (modelId === 'milk_truck_vip') {
        const axleNodes: THREE.Object3D[] = [];
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && /^Wheels(\.\d+)?$/i.test(obj.name)) {
            axleNodes.push(obj);
          }
        });
        const wBox = new THREE.Box3();
        const wCenter = new THREE.Vector3();
        const wSize = new THREE.Vector3();
        for (const axleMesh of axleNodes) {
          measureInEntrySpace([axleMesh], wBox);
          wBox.getCenter(wCenter);
          wBox.getSize(wSize);

          const steerPivot = new THREE.Group();
          steerPivot.position.copy(wCenter);
          entryGroup.add(steerPivot);
          steerPivot.updateMatrixWorld(true);

          const spinPivot = new THREE.Group();
          steerPivot.add(spinPivot);
          spinPivot.updateMatrixWorld(true);
          const stockGrp = new THREE.Group();
          spinPivot.add(stockGrp);
          stockGrp.updateMatrixWorld(true);
          stockGrp.attach(axleMesh);
          stockWheelGroups.push(stockGrp);

          entryWheels.push({
            steerPivot,
            spinPivot,
            radius: Math.max(0.08, wSize.y * 0.5),
            isFront: wCenter.z > 0,
          });
        }
      } else if (modelId === 'concept_hyper_vip') {
        const cornerNodes: Array<{ obj: THREE.Object3D; isFront: boolean }> = [];
        model.traverse((obj) => {
          if (/^Wheel(Front|Rear)(L|R)$/i.test(obj.name)) {
            cornerNodes.push({
              obj,
              isFront: /^WheelFront/i.test(obj.name),
            });
          }
        });
        const wBox = new THREE.Box3();
        const wCenter = new THREE.Vector3();
        const wSize = new THREE.Vector3();
        for (const { obj: wheelNode, isFront } of cornerNodes) {
          const spinParts: THREE.Object3D[] = [];
          wheelNode.traverse((child) => {
            if ((child as THREE.Mesh).isMesh && !/Brake/i.test(child.name)) {
              spinParts.push(child);
            }
          });
          if (spinParts.length === 0) continue;
          measureInEntrySpace(spinParts, wBox);
          wBox.getCenter(wCenter);
          wBox.getSize(wSize);

          const steerPivot = new THREE.Group();
          steerPivot.position.copy(wCenter);
          entryGroup.add(steerPivot);
          steerPivot.updateMatrixWorld(true);

          const spinPivot = new THREE.Group();
          steerPivot.add(spinPivot);
          spinPivot.updateMatrixWorld(true);
          const radius = mountGlbCornerCustomWheels(steerPivot, spinPivot, wCenter, wSize, spinParts);

          entryWheels.push({
            steerPivot,
            spinPivot,
            radius,
            isFront,
          });
        }
      } else if (modelId === 'classic_roadster_vip') {
        const cornerNodes: Array<{ obj: THREE.Object3D; isFront: boolean }> = [];
        model.traverse((obj) => {
          if (/^wheel(RF|RB|LF|LB)$/i.test(obj.name)) {
            cornerNodes.push({
              obj,
              isFront: /^wheel(RF|LF)$/i.test(obj.name),
            });
          }
        });
        const wBox = new THREE.Box3();
        const wCenter = new THREE.Vector3();
        const wSize = new THREE.Vector3();
        for (const { obj: wheelNode, isFront } of cornerNodes) {
          const spinParts: THREE.Object3D[] = [];
          wheelNode.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              spinParts.push(child);
            }
          });
          if (spinParts.length === 0) continue;
          measureInEntrySpace(spinParts, wBox);
          wBox.getCenter(wCenter);
          wBox.getSize(wSize);

          const steerPivot = new THREE.Group();
          steerPivot.position.copy(wCenter);
          entryGroup.add(steerPivot);
          steerPivot.updateMatrixWorld(true);

          const spinPivot = new THREE.Group();
          steerPivot.add(spinPivot);
          spinPivot.updateMatrixWorld(true);

          const stockGrp = new THREE.Group();
          spinPivot.add(stockGrp);
          stockGrp.updateMatrixWorld(true);
          for (const p of spinParts) {
            stockGrp.attach(p);
          }
          stockWheelGroups.push(stockGrp);

          entryWheels.push({
            steerPivot,
            spinPivot,
            radius: Math.max(0.08, wSize.y * 0.5),
            isFront,
          });
        }
      } else if (modelId === 'techno_buggy_vip') {
        const clusterMap = new Map<string, THREE.Object3D[]>();
        const mBox = new THREE.Box3();
        const mCenter = new THREE.Vector3();
        model.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          if (!/^(body_115|body_113|body_114|body_111|body_72)(\.\d+)?$/i.test(obj.name)) return;
          measureInEntrySpace([obj], mBox);
          mBox.getCenter(mCenter);
          if (Math.abs(mCenter.x) < 0.25 || mCenter.y > 0.35 * ENTITY_SCALE) return;
          const side = mCenter.x >= 0 ? 'L' : 'R';
          const axle = mCenter.z > 0.35 ? 'F' : mCenter.z < -0.35 ? 'R' : 'M';
          const key = `${side}_${axle}`;
          const list = clusterMap.get(key) ?? [];
          list.push(obj);
          clusterMap.set(key, list);
        });

        const wBox = new THREE.Box3();
        const wCenter = new THREE.Vector3();
        const wSize = new THREE.Vector3();
        clusterMap.forEach((parts, key) => {
          measureInEntrySpace(parts, wBox);
          wBox.getCenter(wCenter);
          wBox.getSize(wSize);

          const steerPivot = new THREE.Group();
          steerPivot.position.copy(wCenter);
          entryGroup.add(steerPivot);
          steerPivot.updateMatrixWorld(true);

          const spinPivot = new THREE.Group();
          steerPivot.add(spinPivot);
          spinPivot.updateMatrixWorld(true);

          const stockGrp = new THREE.Group();
          spinPivot.add(stockGrp);
          stockGrp.updateMatrixWorld(true);
          for (const p of parts) {
            stockGrp.attach(p);
          }
          stockWheelGroups.push(stockGrp);

          entryWheels.push({
            steerPivot,
            spinPivot,
            radius: Math.max(0.08, wSize.y * 0.5),
            isFront: key.endsWith('_F'),
          });
        });
      } else {
        // Group all wheel sub-meshes per corner (FL, FR, RL, RR), excluding fixed brake/spring parts
        const cornerGroups: Record<'FL' | 'FR' | 'RL' | 'RR', THREE.Object3D[]> = {
          FL: [],
          FR: [],
          RL: [],
          RR: [],
        };
        model.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          if (/(brake|spring)/i.test(obj.name)) return;
          const m = obj.name.match(/_Wheel_(FL|FR|RL|RR)_/i);
          if (m) {
            const corner = m[1].toUpperCase() as 'FL' | 'FR' | 'RL' | 'RR';
            cornerGroups[corner].push(obj);
          }
        });

        const wBox = new THREE.Box3();
        const wCenter = new THREE.Vector3();
        const wSize = new THREE.Vector3();

        for (const corner of ['FL', 'FR', 'RL', 'RR'] as const) {
          const parts = cornerGroups[corner];
          if (parts.length === 0) continue;
          measureInEntrySpace(parts, wBox);
          wBox.getCenter(wCenter);
          wBox.getSize(wSize);

          const steerPivot = new THREE.Group();
          steerPivot.position.copy(wCenter);
          entryGroup.add(steerPivot);
          steerPivot.updateMatrixWorld(true);

          const spinPivot = new THREE.Group();
          steerPivot.add(spinPivot);
          spinPivot.updateMatrixWorld(true);
          const radius = mountGlbCornerCustomWheels(steerPivot, spinPivot, wCenter, wSize, parts);

          entryWheels.push({
            steerPivot,
            spinPivot,
            radius,
            isFront: corner === 'FL' || corner === 'FR',
          });
        }
      }

      const invVisWheel = 1 / CAR_VIS_SCALE;
      const frontWheels = entryWheels.filter((w) => w.isFront);
      const rearWheels = entryWheels.filter((w) => !w.isFront);
      const avgFrontX =
        frontWheels.length > 0
          ? frontWheels.reduce((s, w) => s + Math.abs(w.steerPivot.position.x), 0) / frontWheels.length
          : halfW * 0.85;
      const avgFrontY =
        frontWheels.length > 0
          ? frontWheels.reduce((s, w) => s + w.steerPivot.position.y, 0) / frontWheels.length
          : 0.34 * ENTITY_SCALE;
      const avgFrontZ =
        frontWheels.length > 0
          ? frontWheels.reduce((s, w) => s + w.steerPivot.position.z, 0) / frontWheels.length
          : finalBox.max.z * 0.62;
      const avgFrontR =
        frontWheels.length > 0
          ? frontWheels.reduce((s, w) => s + w.radius, 0) / frontWheels.length
          : 0.24 * ENTITY_SCALE;
      const avgRearX =
        rearWheels.length > 0
          ? rearWheels.reduce((s, w) => s + Math.abs(w.steerPivot.position.x), 0) / rearWheels.length
          : halfW * 0.85;
      const avgRearY =
        rearWheels.length > 0
          ? rearWheels.reduce((s, w) => s + w.steerPivot.position.y, 0) / rearWheels.length
          : 0.34 * ENTITY_SCALE;
      const avgRearZ =
        rearWheels.length > 0
          ? rearWheels.reduce((s, w) => s + w.steerPivot.position.z, 0) / rearWheels.length
          : finalBox.min.z * 0.62;
      const avgRearR =
        rearWheels.length > 0
          ? rearWheels.reduce((s, w) => s + w.radius, 0) / rearWheels.length
          : 0.25 * ENTITY_SCALE;

      const propellerObj =
        modelId === 'aero_stunt_vip' ? model.getObjectByName('Propellor_Joint.9') ?? null : null;

      // Probe exact rear bumper surface on the loaded GLB body so exhausts & license plate never float
      entryGroup.updateMatrixWorld(true);
      invEntryWorld.copy(entryGroup.matrixWorld).invert();
      const stockWheelMeshSet = new Set<THREE.Object3D>();
      for (const sw of stockWheelGroups) {
        sw.traverse((node) => stockWheelMeshSet.add(node));
      }
      const stockWingMeshSet = new Set<THREE.Object3D>(stockWingItems.map((w) => w.mesh));
      const bodyProbeMeshes: THREE.Mesh[] = [];
      model.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        if (stockWheelMeshSet.has(obj) || stockWingMeshSet.has(obj)) return;
        if (/wheel|tyre|tire/i.test(obj.name)) return;
        bodyProbeMeshes.push(obj as THREE.Mesh);
      });

      const rearRaycaster = new THREE.Raycaster();
      const rayOrigLocal = new THREE.Vector3();
      const rayDirWorld = new THREE.Vector3(0, 0, 1)
        .transformDirection(entryGroup.matrixWorld)
        .normalize();
      const rayHitLocal = new THREE.Vector3();
      const maxRearDepthZ = minZ + (finalBox.max.z - minZ) * 0.36;

      const probeRearSurface = (xLocal: number, yLocal: number): THREE.Vector3 | null => {
        if (bodyProbeMeshes.length === 0) return null;
        rayOrigLocal.set(xLocal, yLocal, minZ - 0.25).applyMatrix4(entryGroup.matrixWorld);
        rearRaycaster.set(rayOrigLocal, rayDirWorld);
        const hits = rearRaycaster.intersectObjects(bodyProbeMeshes, false);
        if (hits.length === 0) return null;
        rayHitLocal.copy(hits[0].point).applyMatrix4(invEntryWorld);
        if (rayHitLocal.z > maxRearDepthZ) return null;
        return rayHitLocal.clone();
      };

      const defaultExX =
        modelId === 'octane' ? 0.145 * ENTITY_SCALE : Math.min(0.145 * ENTITY_SCALE, halfW * 0.34);
      const defaultExY =
        (modelId === 'octane'
          ? 0.175
          : modelId === 'aero_stunt_vip'
            ? 0.34
            : modelId === 'pirate_galleon_vip'
              ? 0.42
              : 0.14) * ENTITY_SCALE;
      let resolvedExY = defaultExY;
      let resolvedExZ = minZ + (modelId === 'octane' ? 0.025 : 0.016) * ENTITY_SCALE;

      if (modelId !== 'octane') {
        const exHeights =
          modelId === 'aero_stunt_vip'
            ? [0.24, 0.29, 0.34, 0.39]
            : modelId === 'pirate_galleon_vip'
              ? [0.32, 0.38, 0.44, 0.50]
              : [0.10, 0.13, 0.16, 0.19, 0.23, 0.27];
        const exSamples: THREE.Vector3[] = [];
        for (const hf of exHeights) {
          const yProbe = hf * ENTITY_SCALE;
          if (yProbe > finalBox.max.y * 0.78) continue;
          for (const xProbe of [-defaultExX, defaultExX]) {
            const h = probeRearSurface(xProbe, yProbe);
            if (h) exSamples.push(h);
          }
        }
        if (exSamples.length > 0) {
          const minExZ = Math.min(...exSamples.map((p) => p.z));
          const rearCluster = exSamples.filter((p) => p.z <= minExZ + 0.09 * ENTITY_SCALE);
          rearCluster.sort(
            (a, b) => Math.abs(a.y - defaultExY) - Math.abs(b.y - defaultExY) || a.z - b.z
          );
          const chosenEx = rearCluster[0];
          resolvedExY = chosenEx.y;
          resolvedExZ = chosenEx.z + 0.022 * ENTITY_SCALE;
        }
      }

      const defaultPlateY = (modelId === 'octane' ? 0.285 : 0.21) * ENTITY_SCALE;
      let resolvedPlateY = defaultPlateY;
      let resolvedPlateZ = minZ - (modelId === 'octane' ? 0.012 : 0.022) * ENTITY_SCALE;

      if (modelId !== 'octane') {
        const plateSamples: THREE.Vector3[] = [];
        for (const hf of [0.16, 0.19, 0.22, 0.25, 0.28, 0.32, 0.36]) {
          const yProbe = hf * ENTITY_SCALE;
          if (yProbe > finalBox.max.y * 0.78) continue;
          const h = probeRearSurface(0, yProbe);
          if (h) plateSamples.push(h);
        }
        if (plateSamples.length > 0) {
          const minPlZ = Math.min(...plateSamples.map((p) => p.z));
          const rearCluster = plateSamples.filter((p) => p.z <= minPlZ + 0.07 * ENTITY_SCALE);
          rearCluster.sort(
            (a, b) =>
              Math.abs(a.y - 0.22 * ENTITY_SCALE) - Math.abs(b.y - 0.22 * ENTITY_SCALE) ||
              a.z - b.z
          );
          const chosenPl = rearCluster[0];
          resolvedPlateY = chosenPl.y;
          resolvedPlateZ = chosenPl.z - 0.012 * ENTITY_SCALE;
        }
      }

      const entry: GlbModelEntry = {
        group: entryGroup,
        wheels: entryWheels,
        stockWheelGroups,
        customWheelGroups,
        customRimLists,
        bodyMats,
        paintMats,
        rimMats,
        hasBuiltInWing,
        stockWingItems,
        exhaustX: defaultExX,
        exhaustY: resolvedExY,
        exhaustZ: resolvedExZ,
        plateY: resolvedPlateY,
        plateZ: resolvedPlateZ,
        minZ,
        maxZ: finalBox.max.z,
        maxX: halfW,
        maxY: finalBox.max.y,
        propellerObj,
        wheelSpec: {
          frontX: avgFrontX * invVisWheel,
          frontY: avgFrontY * invVisWheel,
          frontZ: avgFrontZ * invVisWheel,
          frontR: avgFrontR * invVisWheel,
          rearX: avgRearX * invVisWheel,
          rearY: avgRearY * invVisWheel,
          rearZ: avgRearZ * invVisWheel,
          rearR: avgRearR * invVisWheel,
        },
      };
      glbEntries.set(modelId, entry);
      applyCustomizationMaterials();
    });

    loadingModelPromises.set(modelId, p);
    return p;
  };

  const updateWheelMotion = (steerRad: number, spinSpeed: number, dtSec: number) => {
    const loaded = glbEntries.get(activeCustom.model);
    if (loaded?.propellerObj) {
      loaded.propellerObj.rotation.z += (12 + Math.abs(spinSpeed) * 0.45) * dtSec;
    }
    const useGlbWheels = Boolean(loaded && loaded.wheels.length > 0);
    const activeWheels = useGlbWheels ? loaded!.wheels : wheels;
    const scale = useGlbWheels ? 1 : CAR_VIS_SCALE;
    for (const w of activeWheels) {
      if (w.isFront) w.steerPivot.rotation.y = steerRad;
      const r = Math.max(0.08, w.radius * scale);
      w.spinPivot.rotation.x += (spinSpeed * dtSec) / r;
    }
  };

  const applyChassisVisibility = () => {
    const modelId = activeCustom.model;
    void ensureModelLoaded(modelId);
    const loadedEntry = glbEntries.get(modelId) ?? null;

    glbEntries.forEach((entry, id) => {
      entry.group.visible = id === modelId;
    });

    const hasGlb = Boolean(loadedEntry);
    glbHolder.visible = hasGlb;

    const isOctane = modelId === 'octane';
    const isDom = modelId === 'dominus';
    const isFen = modelId === 'fennec';
    const isCyc = modelId === 'cyclone';
    const isVen = modelId === 'veneno';
    const isBrk = modelId === 'breakout';
    const isMerc = modelId === 'merc';
    const isTak = modelId === 'takumi';
    const isSca = modelId === 'scarab';
    const isJag = modelId === 'jager';
    const isMan = modelId === 'mantis';
    const isRip = modelId === 'ripper';
    const isViper = modelId === 'viper_acr';
    const isHuracan = modelId === 'huracan_gt3';
    const isGtr = modelId === 'gtr_nismo';
    const isMustang = modelId === 'mustang_dark';
    const isRaptor = modelId === 'raptor_baja';
    const isMonza = modelId === 'monza_lmp';
    const isCountach = modelId === 'countach_88';
    const isImpreza = modelId === 'impreza_wrc';
    const isChiron = modelId === 'bugatti_chiron';
    const isCorvette = modelId === 'corvette_z06';
    const isValkyrie = modelId === 'valkyrie_amr';
    const isPorsche918 = modelId === 'porsche_918';
    const isPhantom = modelId === 'phantom_gt';
    const isHyperion = modelId === 'hyperion_x';
    const isSolaris = modelId === 'solaris_f1';
    const isObsidian = modelId === 'obsidian_apex';
    const isRubicon = modelId === 'rubicon_4x4';
    const isGoliath = modelId === 'goliath_6x6';
    const isDefender = modelId === 'defender_safari';
    const isWrangler = modelId === 'wrangler_titan';
    const isBronco = modelId === 'bronco_baja';
    const isHummer = modelId === 'hummer_atlas';

    const activeTrimStyle = activeCustom.chassisTrimStyle ?? 'stock';
    const showProceduralBody = !hasGlb;
    proceduralScaleGroup.visible = showProceduralBody || (hasGlb && activeTrimStyle !== 'stock');
    activeProceduralChassis = setActiveChassis(showProceduralBody ? modelId : null);
    proceduralWheelsGroup.visible = showProceduralBody;

    const liftMeters =
      !hasGlb && (isWrangler || isBronco || isHummer)
        ? 0.095 * ENTITY_SCALE
        : !hasGlb && (isRubicon || isGoliath || isDefender || isRaptor)
          ? 0.056 * ENTITY_SCALE
          : 0;
    const liftBodyUnits = liftMeters / CAR_VIS_SCALE;
    proceduralScaleGroup.position.y = liftMeters;
    proceduralWheelsGroup.position.y = liftBodyUnits > 0 ? -liftBodyUnits : 0;

    // Distinct per-archetype wheel track width, wheelbase & tire scale (grounded flush on y=0)
    if (!hasGlb && wheels.length >= 4) {
      let fx = 0.98;
      let fz = 1.34;
      let fs = 1.0;
      let rx = 1.01;
      let rz = -1.34;
      let rs = 1.0;
      if (isSca) {
        fx = 1.24; fz = 1.02; fs = 1.34; rx = 1.28; rz = -1.04; rs = 1.36;
      } else if (isSolaris) {
        fx = 1.26; fz = 1.48; fs = 1.06; rx = 1.32; rz = -1.36; rs = 1.26;
      } else if (isMan) {
        fx = 1.22; fz = 1.42; fs = 1.08; rx = 1.28; rz = -1.34; rs = 1.24;
      } else if (isWrangler || isHummer) {
        fx = 1.16; fz = 1.36; fs = 1.28; rx = 1.18; rz = -1.34; rs = 1.28;
      } else if (isGoliath) {
        fx = 1.14; fz = 1.42; fs = 1.2; rx = 1.16; rz = -1.16; rs = 1.18;
      } else if (isBronco || isRaptor || isDefender || isRubicon) {
        fx = 1.1; fz = 1.36; fs = 1.18; rx = 1.12; rz = -1.34; rs = 1.18;
      } else if (isRip || isMustang) {
        fx = 0.98; fz = 1.4; fs = 0.9; rx = 1.09; rz = -1.34; rs = 1.22;
      } else if (isHyperion) {
        fx = 0.94; fz = 1.38; fs = 0.84; rx = 0.98; rz = -1.34; rs = 0.88;
      } else if (isMerc) {
        fx = 1.05; fz = 1.42; fs = 1.08; rx = 1.07; rz = -1.38; rs = 1.08;
      } else if (isHuracan) {
        // Tracked Cyber Tank — tuck wheels neatly inside armored caterpillar track pods
        fx = 0.96; fz = 1.18; fs = 0.78; rx = 0.96; rz = -1.18; rs = 0.78;
      } else if (isViper) {
        // Land-Speed Jet Dragster — sleek front runners, massive wide rear drag slicks
        fx = 0.88; fz = 1.56; fs = 0.86; rx = 1.24; rz = -1.48; rs = 1.22;
      } else if (isValkyrie) {
        // Stealth Delta Hover-Craft — low tucked hover wheels under wide flying wing
        fx = 0.92; fz = 1.26; fs = 0.76; rx = 0.98; rz = -1.26; rs = 0.8;
      } else if (isBrk || isCountach || isMonza) {
        fx = 1.02; fz = 1.38; fs = 0.96; rx = 1.09; rz = -1.34; rs = 1.08;
      }
      wheels[0].steerPivot.position.set(fx, 0.43 * fs, fz);
      wheels[0].steerPivot.scale.setScalar(fs);
      wheels[1].steerPivot.position.set(-fx, 0.43 * fs, fz);
      wheels[1].steerPivot.scale.setScalar(fs);
      wheels[2].steerPivot.position.set(rx, 0.47 * rs, rz);
      wheels[2].steerPivot.scale.setScalar(rs);
      wheels[3].steerPivot.position.set(-rx, 0.47 * rs, rz);
      wheels[3].steerPivot.scale.setScalar(rs);
    }

    const trimStyle = activeCustom.chassisTrimStyle ?? 'stock';
    const baseAnchor = CAR_ANCHOR_PROFILES[modelId];
    const invVis = 1 / CAR_VIS_SCALE;
    const anchorNoseZ = loadedEntry ? loadedEntry.maxZ * invVis - 0.14 : baseAnchor.noseZ;
    const anchorTailZ = loadedEntry ? loadedEntry.minZ * invVis + 0.06 : baseAnchor.tailZ;
    const anchorMidZ = loadedEntry ? (anchorNoseZ + anchorTailZ) * 0.5 : baseAnchor.midZ;
    const anchorWidthScale = loadedEntry
      ? THREE.MathUtils.clamp((loadedEntry.maxX * invVis) / 1.02, 0.88, 1.15)
      : baseAnchor.widthScale;
    const anchorWingZ = loadedEntry ? loadedEntry.minZ * invVis + 0.04 : baseAnchor.wingZ;
    const anchorRoofY = loadedEntry ? loadedEntry.maxY * invVis - 0.02 : baseAnchor.roofY;
    const anchorDeckY = loadedEntry ? loadedEntry.maxY * invVis * 0.62 : baseAnchor.deckY;
    const isOpenWheelCar = Boolean(baseAnchor.openWheel);

    const tk = setActiveTrimKit(trimStyle);
    if (tk) {
      chassisGroup.updateMatrixWorld(true);
      let trimSurfaceMeshes: THREE.Mesh[] = [];
      if (loadedEntry) {
        const exclude = new Set<THREE.Object3D>([
          ...loadedEntry.stockWheelGroups,
          ...loadedEntry.customWheelGroups,
        ]);
        trimSurfaceMeshes = collectCarSurfaceMeshes(loadedEntry.group, exclude);
      } else if (activeProceduralChassis) {
        trimSurfaceMeshes = collectCarSurfaceMeshes(activeProceduralChassis);
      }

      const trimWheelSpec: TrimAnchorWheelSpec = loadedEntry?.wheelSpec
        ? loadedEntry.wheelSpec
        : {
            frontX: baseAnchor.archX,
            frontY: baseAnchor.frontWheelY - liftBodyUnits,
            frontZ: baseAnchor.frontWheelZ,
            frontR: baseAnchor.frontWheelR,
            rearX: baseAnchor.archX,
            rearY: baseAnchor.rearWheelY - liftBodyUnits,
            rearZ: baseAnchor.rearWheelZ,
            rearR: baseAnchor.rearWheelR,
          };

      const fittedTrim = computeExactTrimAnchors({
        cacheKey: `${modelId}_${loadedEntry ? 'glb' : 'proc'}`,
        modelId,
        noseZ: anchorNoseZ,
        tailZ: anchorTailZ,
        midZ: anchorMidZ,
        widthScale: anchorWidthScale,
        sillY: baseAnchor.sillY,
        deckY: anchorDeckY,
        roofY: anchorRoofY,
        roofZ: baseAnchor.roofZ,
        hoodY: baseAnchor.hoodY,
        hoodZ: baseAnchor.hoodZ,
        hoodPitch: baseAnchor.hoodPitch ?? -0.08,
        wingZ: anchorWingZ,
        wingSpanScale: baseAnchor.wingSpanScale,
        wingHeightScale: baseAnchor.wingHeightScale,
        hasRoof: baseAnchor.hasRoof,
        hasHood: baseAnchor.hasHood,
        openWheel: isOpenWheelCar,
        wheels: trimWheelSpec,
        surfaceMeshes: trimSurfaceMeshes,
        trimWorldMatrix: proceduralScaleGroup.matrixWorld,
      });

      tk.frontAero.position.set(0, fittedTrim.frontY, fittedTrim.frontZ);
      tk.frontAero.scale.set(fittedTrim.frontWidthScale, 1, 1);

      tk.sideSkirts.position.set(0, fittedTrim.sideY, fittedTrim.sideMidZ);
      tk.sideSkirts.scale.set(fittedTrim.sideX, 1, fittedTrim.sideZScale);

      tk.rearDiffuser.position.set(0, fittedTrim.rearY, fittedTrim.rearZ);
      tk.rearDiffuser.scale.set(fittedTrim.rearWidthScale, 1, 1);

      const hasBuiltInWing = loadedEntry
        ? loadedEntry.hasBuiltInWing
        : Boolean(baseAnchor.hasBuiltInWing);

      tk.rearWing.visible = !hasBuiltInWing;
      if (!hasBuiltInWing) {
        tk.rearWing.position.set(0, fittedTrim.wingY, fittedTrim.wingZ);
        tk.rearWing.rotation.set(fittedTrim.wingPitch, 0, 0);
        tk.rearWing.scale.set(fittedTrim.wingSpanScale, fittedTrim.wingHeightScale, 1);
      }

      if (tk.roofPart) {
        tk.roofPart.visible = baseAnchor.hasRoof;
        tk.roofPart.position.set(0, fittedTrim.roofY, fittedTrim.roofZ);
        tk.roofPart.rotation.set(fittedTrim.roofPitch, 0, 0);
      }
      if (tk.hoodPart) {
        tk.hoodPart.visible = baseAnchor.hasHood;
        tk.hoodPart.position.set(0, fittedTrim.hoodY, fittedTrim.hoodZ);
        tk.hoodPart.rotation.set(fittedTrim.hoodPitch, 0, 0);
      }
      if (tk.archFL && tk.archFR && tk.archRL && tk.archRR) {
        tk.archFL.visible = fittedTrim.archShowFront;
        tk.archFR.visible = fittedTrim.archShowFront;
        tk.archRL.visible = fittedTrim.archShowRear;
        tk.archRR.visible = fittedTrim.archShowRear;
        if (fittedTrim.archShowFront) {
          tk.archFL.position.set(-fittedTrim.archFrontX, fittedTrim.archFrontY, fittedTrim.archFrontZ);
          tk.archFR.position.set(fittedTrim.archFrontX, fittedTrim.archFrontY, fittedTrim.archFrontZ);
          tk.archFL.scale.setScalar(fittedTrim.archFrontScale);
          tk.archFR.scale.setScalar(fittedTrim.archFrontScale);
        }
        if (fittedTrim.archShowRear) {
          tk.archRL.position.set(-fittedTrim.archRearX, fittedTrim.archRearY, fittedTrim.archRearZ);
          tk.archRR.position.set(fittedTrim.archRearX, fittedTrim.archRearY, fittedTrim.archRearZ);
          tk.archRL.scale.setScalar(fittedTrim.archRearScale);
          tk.archRR.scale.setScalar(fittedTrim.archRearScale);
        }
      }
    }

    const resolveWingTrimMaterial = (
      role: WingPartRole,
      origMat: THREE.Material | THREE.Material[],
      trim: ChassisTrimStyleId
    ): THREE.Material | THREE.Material[] => {
      if (trim === 'stock') return origMat;
      if (trim === 'carbon_aero') {
        return role === 'pylon' ? darkAlloyMat : carbonMat;
      }
      if (trim === 'gt_wide') {
        return role === 'blade' ? stripeMat : role === 'endplate' ? carbonMat : darkAlloyMat;
      }
      return role === 'blade'
        ? cyberWingBladeMat
        : role === 'endplate'
          ? headlightMat
          : darkAlloyMat;
    };

    if (loadedEntry && loadedEntry.stockWingItems.length > 0) {
      for (const item of loadedEntry.stockWingItems) {
        item.mesh.material = resolveWingTrimMaterial(item.role, item.origMats, trimStyle);
      }
    }
    if (activeProceduralChassis) {
      activeProceduralChassis.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && obj.userData.stockWingRole) {
          const m = obj as THREE.Mesh;
          const orig = (m.userData.stockOrigMat as THREE.Material | THREE.Material[]) ?? m.material;
          m.material = resolveWingTrimMaterial(
            m.userData.stockWingRole as WingPartRole,
            orig,
            trimStyle
          );
        }
      });
    }

    proceduralScaleGroup.traverse((obj) => {
      if (obj.userData.nokiaHide) {
        obj.visible = true;
      }
    });
    for (const deco of exhaustDecoMeshes) {
      deco.visible = true;
    }

    const exStyle = activeCustom.exhaustStyle ?? 'dual';
    const isCenterHex = exStyle === 'center_hex';
    const isQuad = exStyle === 'quad';
    const isSideBurner = exStyle === 'side_burner';
    const isTitan = exStyle === 'twin_titan';
    const hideStockOctanePods = Boolean(loadedEntry && modelId === 'octane' && exStyle === 'dual');
    exhaustPods[0].visible = !isCenterHex;
    exhaustPods[1].visible = !isCenterHex;
    centerHexPod.visible = isCenterHex;
    for (let i = 0; i < 2; i++) {
      dualBarrels[i].visible = !isTitan && !hideStockOctanePods;
      quadExtraBarrels[i].visible = isQuad;
      titanBarrels[i].visible = isTitan;
      exhaustPods[i].rotation.y = isSideBurner ? (i === 0 ? 0.34 : -0.34) : 0;
    }

    // Every procedural car builds its own tailored taillights & diffuser in carModels3D.ts; keep generic rearFixtures hidden to prevent overlapping duplicate lights/fins.
    rearFixtures.visible = false;
    const hidePlateForModel =
      modelId === 'techno_buggy_vip' ||
      modelId === 'aero_stunt_vip' ||
      modelId === 'pirate_galleon_vip';
    plateGroup.visible =
      !hidePlateForModel &&
      (hasGlb || !(isSca || isViper || isHuracan || isValkyrie || isSolaris || isMan));
    const podVisScale = hasGlb ? CAR_VIS_SCALE * 0.68 : CAR_VIS_SCALE * 0.86;
    exhaustPods[0].scale.setScalar(podVisScale);
    exhaustPods[1].scale.setScalar(podVisScale);
    centerHexPod.scale.setScalar(podVisScale);
    plateGroup.scale.setScalar(hasGlb ? CAR_VIS_SCALE * 0.78 : CAR_VIS_SCALE);

    const setProcRear = (
      fxY: number,
      fxZ: number,
      exX: number,
      exY: number,
      exZ: number,
      plY: number,
      plZ: number
    ) => {
      const sideSpread = isSideBurner ? exX * 1.48 : exX;
      exhaustLocalX = isCenterHex ? 0 : sideSpread * CAR_VIS_SCALE;
      exhaustLocalY = exY * CAR_VIS_SCALE;
      exhaustLocalZ = exZ * CAR_VIS_SCALE;
      rearFixtures.position.set(0, fxY * CAR_VIS_SCALE, fxZ * CAR_VIS_SCALE);
      exhaustPods[0].position.set(-sideSpread * CAR_VIS_SCALE, exhaustLocalY, exhaustLocalZ);
      exhaustPods[1].position.set(sideSpread * CAR_VIS_SCALE, exhaustLocalY, exhaustLocalZ);
      centerHexPod.position.set(0, exhaustLocalY, exhaustLocalZ);
      plateGroup.position.set(0, plY * CAR_VIS_SCALE, plZ * CAR_VIS_SCALE);
    };

    if (loadedEntry) {
      const baseEx = isSideBurner ? loadedEntry.exhaustX * 1.32 : loadedEntry.exhaustX;
      exhaustLocalX = isCenterHex ? 0 : baseEx;
      exhaustLocalY = loadedEntry.exhaustY;
      exhaustLocalZ = loadedEntry.exhaustZ;
      exhaustPods[0].position.set(-baseEx, exhaustLocalY, exhaustLocalZ);
      exhaustPods[1].position.set(baseEx, exhaustLocalY, exhaustLocalZ);
      centerHexPod.position.set(0, exhaustLocalY, exhaustLocalZ);
      plateGroup.position.set(0, loadedEntry.plateY, loadedEntry.plateZ);
    } else if (
      isDom ||
      isBrk ||
      isPhantom ||
      isObsidian ||
      isMonza ||
      isChiron ||
      isCorvette ||
      isPorsche918
    ) {
      setProcRear(-0.04, -0.28, 0.56, 0.44, -2.32, 0.54, -2.36);
    } else if (isViper) {
      setProcRear(-0.04, -0.28, 0.72, 0.56, -2.24, 0.54, -2.36);
    } else if (isHuracan) {
      setProcRear(-0.04, -0.28, 0.52, 0.54, -1.98, 0.54, -2.02);
    } else if (isValkyrie) {
      setProcRear(-0.04, -0.28, 0.92, 0.56, -2.38, 0.54, -2.36);
    } else if (isSolaris) {
      setProcRear(-0.08, -0.24, 0.24, 0.44, -2.28, 0.5, -2.32);
    } else if (isFen || isHyperion || isImpreza) {
      setProcRear(0.08, -0.14, 0.54, 0.44, -2.14, 0.58, -2.2);
    } else if (isWrangler || isBronco || isHummer) {
      setProcRear(0.42, -0.22, 0.6, 0.52, -2.3, 0.64, -2.34);
    } else if (isGoliath) {
      setProcRear(0.34, -0.44, 0.6, 0.5, -2.54, 0.64, -2.56);
    } else if (isRubicon || isDefender) {
      setProcRear(0.34, -0.22, 0.58, 0.48, -2.22, 0.6, -2.24);
    } else if (isMerc || isRaptor) {
      setProcRear(0.24, -0.2, 0.58, 0.46, -2.28, 0.66, -2.32);
    } else if (isSca) {
      setProcRear(-0.06, 0.34, 0.48, 1.12, -1.28, 0.52, -1.26);
    } else if (isMan) {
      setProcRear(-0.12, -0.34, 0.28, 0.44, -2.38, 0.46, -2.4);
    } else if (isCyc || isJag || isCountach) {
      setProcRear(-0.04, -0.26, 0.54, 0.44, -2.26, 0.54, -2.32);
    } else if (isVen || isRip) {
      setProcRear(0.0, -0.3, 0.58, 0.46, -2.28, 0.6, -2.31);
    } else if (isTak || isGtr || isMustang) {
      setProcRear(0.02, -0.16, 0.56, 0.44, -2.18, 0.56, -2.22);
    } else {
      setProcRear(0, 0, 0.52, 0.48, -2.08, 0.56, -2.16);
    }

    // Re-anchor hats, flags, and surface-conforming decals AFTER chassis & lift are active
    syncCosmeticsAnchors();
  };

  const applyCustomizationMaterials = () => {
    const isNokiaQ = currentQuality === 'nokia';
    const isLowQ = currentQuality === 'low' || isNokiaQ;
    const isMedQ = currentQuality === 'medium';
    const allowClearcoat = !isAi && (currentQuality === 'high' || currentQuality === 'ultra');
    const allowIridescence = !isAi && (currentQuality === 'high' || currentQuality === 'ultra');

    const prevPaintClearcoat = paintMat.clearcoat > 0;
    const prevPaintIrid = paintMat.iridescence > 0;

    paintMat.color.set(getActiveBodyColorHex());
    stripeMat.color.set(activeCustom.accentColor);

    const finish = activeCustom.paintFinish ?? 'gloss';
    if (finish === 'matte') {
      paintMat.metalness = isNokiaQ ? 0.12 : 0.16;
      paintMat.roughness = 0.78;
      paintMat.clearcoat = 0;
      paintMat.clearcoatRoughness = 0.2;
      paintMat.iridescence = 0;
      paintMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.55 : 0.78;
    } else if (finish === 'metallic') {
      paintMat.metalness = isNokiaQ ? 0.20 : isLowQ ? 0.34 : 0.90;
      paintMat.roughness = isNokiaQ ? 0.46 : isLowQ ? 0.34 : 0.24;
      paintMat.clearcoat = allowClearcoat ? 0.85 : 0;
      paintMat.clearcoatRoughness = 0.14;
      paintMat.iridescence = 0;
      paintMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.68 : 0.86;
    } else if (finish === 'pearl') {
      paintMat.metalness = isNokiaQ ? 0.18 : isLowQ ? 0.28 : 0.62;
      paintMat.roughness = isNokiaQ ? 0.38 : isLowQ ? 0.26 : 0.16;
      paintMat.clearcoat = allowClearcoat ? 0.92 : 0;
      paintMat.clearcoatRoughness = 0.14;
      paintMat.iridescence = allowIridescence ? 0.85 : 0;
      paintMat.iridescenceIOR = 1.45;
      paintMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.68 : 0.86;
    } else if (finish === 'chrome') {
      paintMat.metalness = isNokiaQ ? 0.22 : isLowQ ? 0.36 : 0.96;
      paintMat.roughness = isNokiaQ ? 0.34 : isLowQ ? 0.22 : 0.09;
      paintMat.clearcoat = allowClearcoat ? 0.92 : 0;
      paintMat.clearcoatRoughness = 0.12;
      paintMat.iridescence = 0;
      paintMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.76 : 0.92;
    } else {
      paintMat.metalness = isNokiaQ ? 0.18 : isLowQ ? 0.30 : 0.70;
      paintMat.roughness = isNokiaQ ? 0.42 : isLowQ ? 0.30 : 0.22;
      paintMat.clearcoat = allowClearcoat ? 0.92 : 0;
      paintMat.clearcoatRoughness = 0.14;
      paintMat.iridescence = 0;
      paintMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.66 : 0.85;
    }
    if ((paintMat.clearcoat > 0) !== prevPaintClearcoat || (paintMat.iridescence > 0) !== prevPaintIrid) {
      paintMat.needsUpdate = true;
    }

    stripeMat.metalness = isNokiaQ ? 0.14 : isLowQ ? 0.22 : 0.45;
    stripeMat.roughness = isNokiaQ ? 0.36 : 0.24;
    stripeMat.clearcoat = allowClearcoat ? 0.55 : 0;
    stripeMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.62 : 1.0;

    glassMat.metalness = isNokiaQ ? 0.12 : isLowQ ? 0.20 : 0.48;
    glassMat.roughness = isNokiaQ ? 0.32 : isLowQ ? 0.18 : 0.08;
    glassMat.clearcoat = allowClearcoat ? 1.0 : 0;
    glassMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.68 : 1.0;

    darkAlloyMat.metalness = isNokiaQ ? 0.16 : isLowQ ? 0.28 : 0.85;
    darkAlloyMat.roughness = isNokiaQ ? 0.56 : isLowQ ? 0.44 : 0.32;
    darkAlloyMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.55 : 1.0;

    chromeMat.metalness = isNokiaQ ? 0.24 : isLowQ ? 0.36 : 0.98;
    chromeMat.roughness = isNokiaQ ? 0.34 : isLowQ ? 0.22 : 0.08;
    chromeMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.72 : 1.1;

    rotorMat.metalness = isNokiaQ ? 0.18 : isLowQ ? 0.30 : 0.88;
    rotorMat.roughness = isNokiaQ ? 0.42 : 0.26;
    rotorMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.45 : 1.0;

    grilleMat.metalness = isNokiaQ ? 0.14 : isLowQ ? 0.24 : 0.65;
    grilleMat.roughness = isNokiaQ ? 0.54 : 0.42;
    grilleMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.35 : 1.0;

    carbonMat.metalness = isNokiaQ ? 0.12 : isLowQ ? 0.18 : 0.34;
    carbonMat.roughness = isNokiaQ ? 0.54 : 0.42;
    carbonMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.35 : 1.0;

    cyberWingBladeMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.55 : 1.0;

    const customWheelCol = activeCustom.wheelColor;
    const defaultRimHex =
      activeCustom.wheelFinish === 'gold'
        ? '#f59e0b'
        : activeCustom.wheelFinish === 'carbon'
          ? '#2a313e'
          : '#d1d5db';
    alloyMat.color.set(customWheelCol || defaultRimHex);
    alloyMat.roughness =
      activeCustom.wheelFinish === 'carbon'
        ? 0.52
        : activeCustom.wheelFinish === 'gold'
          ? (isNokiaQ ? 0.28 : 0.14)
          : (isNokiaQ ? 0.34 : 0.18);
    alloyMat.metalness = isNokiaQ
      ? (activeCustom.wheelFinish === 'carbon' ? 0.14 : 0.22)
      : isLowQ
        ? (activeCustom.wheelFinish === 'carbon' ? 0.22 : 0.35)
        : (activeCustom.wheelFinish === 'carbon' ? 0.45 : 0.94);
    alloyMat.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.65 : 1.05;
    const wheelStyle = activeCustom.wheelStyle ?? 'sport';
    setWheelStyle(wheelStyle);

    // Sync team-color-proof cosmetics (toppers, world flags/antennas, decals)
    const topperStyle = activeCustom.topperStyle ?? 'none';
    if (topperStyle !== 'none' || topperSys) {
      ensureTopperSys().setStyle(topperStyle);
    }
    const antennaId = activeCustom.antennaId ?? 'none';
    if (antennaId !== 'none' || antennaSys) {
      ensureAntennaSys().setAntenna(antennaId);
    }
    const decalStyle = activeCustom.decalStyle ?? 'none';
    const decalColor = activeCustom.decalColor ?? '#ffffff';
    if (decalStyle !== 'none' || decalSys) {
      ensureDecalSys().setDecal(decalStyle, decalColor);
    }

    const glbClearcoatValue =
      !isAi && !isLowQ
        ? finish === 'matte'
          ? 0
          : finish === 'chrome' || finish === 'pearl' || finish === 'gloss'
            ? 0.96
            : 0.9
        : 0;
    const glbClearcoatRough = finish === 'chrome' ? 0.08 : 0.12;
    const glbEnvIntensity = isLowQ
      ? 0
      : Math.max(paintMat.envMapIntensity, isMedQ ? 0.88 : 1.15);

    glbEntries.forEach((entry, entryModelId) => {
      const keepStockOnly = Boolean(CAR_MODEL_SPECS[entryModelId]?.keepStockWheels);
      const useStockGlbWheels = wheelStyle === 'sport' || keepStockOnly;
      for (const sg of entry.stockWheelGroups) sg.visible = useStockGlbWheels;
      for (const cg of entry.customWheelGroups) cg.visible = !useStockGlbWheels;
      for (const k of ['turbine', 'aero_blade', 'forged_star', 'crown_gold'] as const) {
        const activeRim = !keepStockOnly && k === wheelStyle;
        for (const rg of entry.customRimLists[k]) rg.visible = activeRim;
      }
      const desiredBump = allowClearcoat ? autoTex.paintFlakeBumpMap : null;
      for (const m of entry.bodyMats) {
        const tintUniform = m.userData.paintTintUniform as { value: THREE.Color } | undefined;
        if (tintUniform && m.map) {
          tintUniform.value.set(getActiveBodyColorHex());
          m.color.setHex(0xffffff);
        } else {
          m.color.set(getActiveBodyColorHex());
        }
        m.metalness = finish === 'matte' ? paintMat.metalness : Math.max(paintMat.metalness, isLowQ ? 0.34 : 0.82);
        m.roughness = finish === 'matte' ? paintMat.roughness : Math.min(paintMat.roughness, isLowQ ? 0.34 : 0.18);
        let needsShaderSync = m.bumpMap !== desiredBump;
        if (m instanceof THREE.MeshPhysicalMaterial) {
          if ((m.clearcoat > 0) !== (glbClearcoatValue > 0) || (m.iridescence > 0) !== (paintMat.iridescence > 0)) {
            needsShaderSync = true;
          }
          m.clearcoat = glbClearcoatValue;
          m.clearcoatRoughness = glbClearcoatRough;
          m.iridescence = paintMat.iridescence;
          m.iridescenceIOR = paintMat.iridescenceIOR;
        }
        m.envMapIntensity = glbEnvIntensity;
        m.bumpMap = desiredBump;
        if (needsShaderSync) {
          m.needsUpdate = true;
        }
      }
      for (const m of entry.paintMats) {
        m.color.set(activeCustom.accentColor);
        m.metalness = isLowQ ? 0.25 : 0.65;
        m.roughness = 0.2;
        let paintShaderSync = false;
        if (m instanceof THREE.MeshPhysicalMaterial) {
          paintShaderSync = (m.clearcoat > 0) !== (glbClearcoatValue > 0);
          m.clearcoat = glbClearcoatValue;
        }
        m.envMapIntensity = isLowQ ? 0 : isMedQ ? 0.82 : 1.08;
        if (paintShaderSync) {
          m.needsUpdate = true;
        }
      }
      for (const m of entry.rimMats) {
        m.color.set(customWheelCol || defaultRimHex);
        m.roughness = alloyMat.roughness;
        m.metalness = alloyMat.metalness;
        m.envMapIntensity = alloyMat.envMapIntensity;
      }
    });

    const pal = BOOST_PALETTES[activeCustom.boostColor];
    flameUniforms.uCoreCol.value.copy(pal.core);
    flameUniforms.uMidCol.value.copy(pal.mid);
    flameUniforms.uOuterCol.value.copy(pal.outer);
    midFlameMat.color.copy(pal.mid);
    innerFlameMat.color.copy(pal.core);
    shockRingMat.color.copy(pal.core);
    thrusterMat.color.copy(pal.mid);
    thrusterMat.emissive.copy(pal.outer);
    cachedSmokeColor.set(activeCustom.exhaustSmokeColor || '#cbd5e1');

    refreshPlateTexture();
    applyChassisVisibility();
  };

  void ensureModelLoaded(activeCustom.model);

  // 5. Kinematics, 3D Air Control, Double-Tap Flip & Respawn
  const keys = new Set<string>();
  const virtualInput: VirtualCarInput = {
    throttle: 0,
    steer: 0,
    dodgePitch: undefined,
    jump: false,
    boost: false,
    drift: false,
    rollLeft: false,
    rollRight: false,
  };
  let headlightsOn = false;
  let previewBoostActive = false;

  const pos = new THREE.Vector3(spawnX, spawnY, spawnZ);
  const forward = new THREE.Vector3(spawnFwdX, spawnFwdY, spawnFwdZ).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const left = new THREE.Vector3().crossVectors(up, forward).normalize();
  const vel = new THREE.Vector3();

  let onSurface = true;
  let groundedWheels = 4;
  let stickyActive = true;
  let isSupersonic = false;
  let supersonicTime = 0;
  let airJumpAvailable = false;
  let leftGroundViaJump = false;
  let jumpHoldActive = false;
  let jumpHoldTimer = 0;
  let wallContactGraceTimer = 0;
  const jumpHoldAxis = new THREE.Vector3(0, 1, 0);
  let canFlipTimer = 0;
  let flipTimer = 0;
  let flipPowerTimer = 0;
  const flipDuration = PHYSICS_CONFIG.flipDuration;
  let flipProgress = 0;
  let flipCancelled = false;
  let flipPitchDir = 0;
  let flipRollDir = 0;
  let dodgeDirX = 0;
  let dodgeDirY = 0;
  let dodgeDirZ = 1;
  let prevJumpPressed = false;
  let jumpEdgeLatched = false;
  let lastNetworkJumpSeq = 0;
  let wasRemoteFlipping = false;
  let jumpGraceTimer = 0;
  let coyoteTimer = 0;
  let airborneTime = 0;
  let airGravityScale = 1.0;
  let pitchLockedFromTakeoff = false;
  let takeoffPitchBlockSign = 0;
  let dodgeHangTimer = 0;
  let autoFlipTimer = 0;
  let autoFlipDir = 1;
  let stuckUprightTimer = 0;
  const angularVelocity = new THREE.Vector3();
  let airPitchVel = 0;
  let airYawVel = 0;
  let airRollVel = 0;
  let explTumbleTimer = 0;
  let explTumbleAxisX = 1;
  let explTumbleAxisZ = 0;
  let explTumbleRate = 0;
  let suspClock = 0;
  let chassisBounceY = 0;
  let chassisBounceVel = 0;
  let chassisImpactPitch = 0;

  const emitFlipBurst = (
    originX: number,
    originY: number,
    originZ: number,
    fwdX: number,
    fwdY: number,
    fwdZ: number,
    upX: number,
    upY: number,
    upZ: number,
    leftX: number,
    leftY: number,
    leftZ: number,
    boostCol: BoostColorId
  ) => {
    const pal = BOOST_PALETTES[boostCol];
    const spawnCount = 18;
    for (let s = 0; s < spawnCount; s++) {
      const idx = flipPartCursor;
      flipPartCursor = (flipPartCursor + 1) % FLIP_PARTICLE_COUNT;
      const ang = (s / spawnCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      const radialSpd = 2.6 + Math.random() * 5.8;
      const backJet = 2.0 + Math.random() * 4.4;
      const cA = Math.cos(ang);
      const sA = Math.sin(ang);

      fpPx[idx] = originX + leftX * cA * 0.21 + upX * (0.13 + sA * 0.10) - fwdX * 0.12;
      fpPy[idx] = Math.max(0.05, originY + leftY * cA * 0.21 + upY * (0.13 + sA * 0.10) - fwdY * 0.12);
      fpPz[idx] = originZ + leftZ * cA * 0.21 + upZ * (0.13 + sA * 0.10) - fwdZ * 0.12;

      fpVx[idx] = leftX * cA * radialSpd + upX * (0.55 + sA * radialSpd * 0.55) - fwdX * backJet;
      fpVy[idx] = leftY * cA * radialSpd + upY * (0.55 + sA * radialSpd * 0.55) - fwdY * backJet;
      fpVz[idx] = leftZ * cA * radialSpd + upZ * (0.55 + sA * radialSpd * 0.55) - fwdZ * backJet;

      fpMaxLife[idx] = 0.28 + Math.random() * 0.22;
      fpLife[idx] = fpMaxLife[idx];
      fpSize[idx] = 0.85 + Math.random() * 0.95;
      if (!fpActive[idx]) {
        fpActive[idx] = 1;
        flipActiveCount++;
      }
    }

    for (let rIdx = 0; rIdx < flipBurstRings.length; rIdx++) {
      const ring = flipBurstRings[rIdx];
      ring.maxLife = rIdx === 0 ? 0.32 : 0.42;
      ring.life = ring.maxLife;
      ring.mesh.visible = true;
      ring.mesh.position.set(
        originX - fwdX * (0.10 + rIdx * 0.13),
        Math.max(0.08, originY + 0.14),
        originZ - fwdZ * (0.10 + rIdx * 0.13)
      );
      ring.mesh.lookAt(
        ring.mesh.position.x + fwdX,
        ring.mesh.position.y + fwdY,
        ring.mesh.position.z + fwdZ
      );
      ring.mesh.scale.setScalar(0.55);
      ring.mat.color.copy(rIdx === 0 ? pal.core : pal.mid);
      ring.mat.opacity = 0.92;
    }
  };

  const stepFlipParticles = (dt: number, boostCol: BoostColorId) => {
    if (flipActiveCount > 0) {
      const pal = BOOST_PALETTES[boostCol];
      let flipPartDirty = false;
      for (let i = 0; i < FLIP_PARTICLE_COUNT; i++) {
        if (!fpActive[i]) continue;
        flipPartDirty = true;
        fpLife[i] -= dt;
        if (fpLife[i] <= 0) {
          fpLife[i] = 0;
          fpActive[i] = 0;
          flipActiveCount = Math.max(0, flipActiveCount - 1);
          _trailDummy.position.set(0, -25, 0);
          _trailDummy.scale.setScalar(0.001);
          _trailDummy.updateMatrix();
          flipPartInst.setMatrixAt(i, _trailDummy.matrix);
          continue;
        }

        const ageNorm = 1 - fpLife[i] / fpMaxLife[i];
        const dragP = Math.exp(-4.2 * dt);
        fpVx[i] *= dragP;
        fpVz[i] *= dragP;
        fpVy[i] = fpVy[i] * dragP + 0.7 * dt;

        fpPx[i] += fpVx[i] * dt;
        fpPy[i] = Math.max(0.05, fpPy[i] + fpVy[i] * dt);
        fpPz[i] += fpVz[i] * dt;

        const s = fpSize[i] * (ageNorm < 0.2 ? 0.9 + ageNorm * 2.5 : Math.max(0.001, 1.4 * (1 - ageNorm)));
        _trailDummy.position.set(fpPx[i], fpPy[i], fpPz[i]);
        _trailDummy.rotation.set(ageNorm * 7 + i, ageNorm * 5.5, ageNorm * 4);
        _trailDummy.scale.setScalar(Math.max(0.001, s));
        _trailDummy.updateMatrix();
        flipPartInst.setMatrixAt(i, _trailDummy.matrix);

        if (ageNorm < 0.35) {
          _trailColor.setHex(0xffffff).lerp(pal.core, ageNorm / 0.35);
        } else {
          _trailColor.copy(pal.core).lerp(pal.outer, (ageNorm - 0.35) / 0.65);
        }
        flipPartInst.setColorAt(i, _trailColor);
      }
      if (flipPartDirty) {
        flipPartInst.instanceMatrix.needsUpdate = true;
        if (flipPartInst.instanceColor) flipPartInst.instanceColor.needsUpdate = true;
      }
    }

    for (let rIdx = 0; rIdx < flipBurstRings.length; rIdx++) {
      const ring = flipBurstRings[rIdx];
      if (ring.life <= 0) continue;
      ring.life = Math.max(0, ring.life - dt);
      if (ring.life <= 0) {
        ring.mesh.visible = false;
        ring.mat.opacity = 0;
      } else {
        const age = 1 - ring.life / ring.maxLife;
        const sc = 0.65 + age * (rIdx === 0 ? 2.2 : 2.8);
        ring.mesh.scale.setScalar(sc);
        ring.mat.opacity = (1 - age) * (1 - age) * 0.9;
      }
    }
  };

  let demolished = false;
  let respawnTimer = 0;
  let pendingRespawnX = 0;
  let pendingRespawnZ = 0;

  let speed = 0;
  let steerAngle = 0;
  let pitchAngle = 0;
  let rollAngle = 0;
  let boost = 33;
  let boostVisual = 0;
  let boostClock = 0;
  let visThrottleInput = 0;
  let visBoosting = false;
  let visBrakingOn = false;
  let visDrifting = false;
  let visReversing = false;
  let visIsGaragePreviewBoost = false;
  let visNormalMaxSpeed: number = PHYSICS_CONFIG.nonBoostMaxSpeed;

  const prevRootPos = new THREE.Vector3(spawnX, spawnY, spawnZ);
  const prevRootQuat = new THREE.Quaternion();
  const currRootPos = new THREE.Vector3(spawnX, spawnY, spawnZ);
  const currRootQuat = new THREE.Quaternion();
  const prevFlipQuat = new THREE.Quaternion();
  const currFlipQuat = new THREE.Quaternion();
  const reconOffset = new THREE.Vector3();

  const reorthogonalizeBasis = () => {
    if (
      !Number.isFinite(up.x) ||
      !Number.isFinite(up.y) ||
      !Number.isFinite(up.z) ||
      up.lengthSq() < 1e-8
    ) {
      up.set(0, 1, 0);
    } else {
      up.normalize();
    }
    if (!Number.isFinite(forward.x) || !Number.isFinite(forward.y) || !Number.isFinite(forward.z)) {
      forward.set(0, 0, 1);
    }
    left.crossVectors(up, forward);
    if (left.lengthSq() < 1e-6) {
      if (Math.abs(up.x) < 0.9) _tmpAxis.set(1, 0, 0);
      else _tmpAxis.set(0, 0, 1);
      left.crossVectors(up, _tmpAxis);
    }
    left.normalize();
    forward.crossVectors(left, up).normalize();
  };

  const safeAlignUp = (targetUp: THREE.Vector3) => {
    const lenSq = targetUp.lengthSq();
    if (!Number.isFinite(lenSq) || lenSq < 1e-8) return;
    _tmpAxis.copy(targetUp).divideScalar(Math.sqrt(lenSq));
    reorthogonalizeBasis();
    const d = THREE.MathUtils.clamp(up.dot(_tmpAxis), -1, 1);
    if (d < -0.999) {
      _alignQuat.setFromAxisAngle(left, Math.PI);
      forward.applyQuaternion(_alignQuat);
      up.copy(_tmpAxis);
    } else {
      _alignQuat.setFromUnitVectors(up, _tmpAxis);
      forward.applyQuaternion(_alignQuat);
      up.copy(_tmpAxis);
    }
    reorthogonalizeBasis();
  };

  // Rate-limited smooth surface alignment so curved coves & corner seams never snap or whip vel violently
  const smoothAlignUp = (targetUp: THREE.Vector3, maxAngleRad: number) => {
    const lenSq = targetUp.lengthSq();
    if (!Number.isFinite(lenSq) || lenSq < 1e-8) {
      _alignQuat.identity();
      return;
    }
    _tmpAxis.copy(targetUp).divideScalar(Math.sqrt(lenSq));
    reorthogonalizeBasis();
    const d = THREE.MathUtils.clamp(up.dot(_tmpAxis), -1, 1);
    if (d > 0.99998) {
      _alignQuat.identity();
      return;
    }
    const angle = Math.acos(d);
    if (angle <= maxAngleRad) {
      safeAlignUp(_tmpAxis);
      return;
    }
    const t = maxAngleRad / angle;
    if (d < -0.999) {
      _alignQuat.setFromAxisAngle(left, maxAngleRad);
    } else {
      _alignQuat.setFromUnitVectors(up, _tmpAxis);
      _alignQuat.slerp(_identityQuat, 1 - t);
      _alignQuat.normalize();
    }
    up.applyQuaternion(_alignQuat);
    forward.applyQuaternion(_alignQuat);
    reorthogonalizeBasis();
  };

  const syncRootTransform = () => {
    reorthogonalizeBasis();
    _basisMat.makeBasis(left, up, forward);
    currRootPos.copy(pos);
    currRootQuat.setFromRotationMatrix(_basisMat);
    root.position.copy(currRootPos).add(reconOffset);
    root.quaternion.copy(currRootQuat);
  };

  const setHeadlights = (_on: boolean) => {
    headlightsOn = false;
  };
  setHeadlights(false);

  const reset = () => {
    demolished = false;
    respawnTimer = 0;
    root.visible = true;
    pos.set(spawnX, spawnY, spawnZ);
    forward.set(spawnFwdX, spawnFwdY, spawnFwdZ).normalize();
    up.set(0, 1, 0);
    left.crossVectors(up, forward).normalize();
    vel.set(0, 0, 0);
    onSurface = true;
    groundedWheels = 4;
    stickyActive = true;
    isSupersonic = false;
    supersonicTime = 0;
    airJumpAvailable = false;
    leftGroundViaJump = false;
    jumpHoldActive = false;
    jumpHoldTimer = 0;
    wallContactGraceTimer = 0;
    jumpHoldAxis.set(0, 1, 0);
    canFlipTimer = 0;
    flipTimer = 0;
    flipPowerTimer = 0;
    flipProgress = 0;
    flipCancelled = false;
    flipPitchDir = 0;
    flipRollDir = 0;
    dodgeDirX = forward.x;
    dodgeDirY = 0;
    dodgeDirZ = forward.z;
    prevJumpPressed = false;
    jumpEdgeLatched = false;
    jumpGraceTimer = 0;
    coyoteTimer = 0;
    airborneTime = 0;
    pitchLockedFromTakeoff = false;
    takeoffPitchBlockSign = 0;
    dodgeHangTimer = 0;
    autoFlipTimer = 0;
    autoFlipDir = 1;
    stuckUprightTimer = 0;
    angularVelocity.set(0, 0, 0);
    airPitchVel = 0;
    airYawVel = 0;
    airRollVel = 0;
    explTumbleTimer = 0;
    suspClock = 0;
    chassisBounceY = 0;
    chassisBounceVel = 0;
    chassisImpactPitch = 0;
    prevFlipQuat.identity();
    currFlipQuat.identity();
    flipPivot.quaternion.identity();
    flipPivot.position.y = CAR_PIVOT_Y;
    speed = 0;
    steerAngle = 0;
    pitchAngle = 0;
    rollAngle = 0;
    boost = 33;
    boostVisual = 0;
    visThrottleInput = 0;
    visBoosting = false;
    visBrakingOn = false;
    visDrifting = false;
    visReversing = false;
    visIsGaragePreviewBoost = false;
    shadowMat.opacity = 0.85;
    clearTrail();
    reconOffset.set(0, 0, 0);
    syncRootTransform();
    prevRootPos.copy(currRootPos);
    prevRootQuat.copy(currRootQuat);
  };
  reset();
  applyCustomizationMaterials();

  const snapshotPrevState = () => {
    prevRootPos.copy(currRootPos);
    prevRootQuat.copy(currRootQuat);
    prevFlipQuat.copy(currFlipQuat);
  };

  let lastRenderAlpha = 1;
  const applyRenderInterpolation = (alpha: number) => {
    if (demolished) return;
    const smoothAlpha = THREE.MathUtils.clamp(alpha, 0, 1);
    lastRenderAlpha = smoothAlpha;
    _interpPos.lerpVectors(prevRootPos, currRootPos, smoothAlpha).add(reconOffset);
    _interpPos.y = Math.max(0, _interpPos.y);
    _interpQuat.copy(prevRootQuat).slerp(currRootQuat, smoothAlpha);
    root.position.copy(_interpPos);
    root.quaternion.copy(_interpQuat);
    _interpQuat.copy(prevFlipQuat).slerp(currFlipQuat, smoothAlpha);
    flipPivot.quaternion.copy(_interpQuat);
  };

  const _hudOut: CarHudState = {
    speedKmh: 0,
    braking: false,
    drifting: false,
    reversing: false,
    headlightsOn: false,
    boost: 33,
    boosting: false,
    supersonic: false,
    airborne: false,
    flipping: false,
    demolished: false,
    respawnSec: 0,
  };

  const update = (dt: number, controlsLocked = false): CarHudState => {
    if (!Number.isFinite(dt) || dt <= 0) {
      _hudOut.speedKmh = Math.round(Math.abs(speed) * 3.6);
      _hudOut.braking = false;
      _hudOut.drifting = false;
      _hudOut.reversing = false;
      _hudOut.headlightsOn = headlightsOn;
      _hudOut.boost = Math.round(boost * 10) / 10;
      _hudOut.boosting = false;
      _hudOut.supersonic = isSupersonic;
      _hudOut.airborne = !onSurface;
      _hudOut.flipping = flipTimer > 0;
      _hudOut.demolished = demolished;
      _hudOut.respawnSec = demolished ? Math.ceil(respawnTimer) : 0;
      return _hudOut;
    }

    const hasBadVec =
      !Number.isFinite(pos.x) ||
      !Number.isFinite(pos.y) ||
      !Number.isFinite(pos.z) ||
      !Number.isFinite(vel.x) ||
      !Number.isFinite(vel.y) ||
      !Number.isFinite(vel.z) ||
      !Number.isFinite(angularVelocity.x) ||
      !Number.isFinite(angularVelocity.y) ||
      !Number.isFinite(angularVelocity.z) ||
      !Number.isFinite(up.x) ||
      !Number.isFinite(up.y) ||
      !Number.isFinite(up.z) ||
      !Number.isFinite(forward.x) ||
      !Number.isFinite(forward.y) ||
      !Number.isFinite(forward.z) ||
      !Number.isFinite(flipPivot.quaternion.x) ||
      !Number.isFinite(flipPivot.quaternion.w);

    const inAnyGoalPocket =
      Math.abs(pos.x) < ARENA.GOAL_HALF_W + 0.5 &&
      Math.abs(pos.z) >= ARENA.HALF_L - 1.0 &&
      Math.abs(pos.z) <= ARENA.HALF_L + ARENA.GOAL_DEPTH + 1.2 &&
      pos.y >= -0.8 &&
      pos.y <= ARENA.GOAL_H + 0.8;

    const cornerLimit = ARENA.HALF_W + ARENA.HALF_L - ARENA.CORNER_CHAMFER + 2.4;
    const escapedArena =
      !demolished &&
      !inAnyGoalPocket &&
      (Math.abs(pos.x) > ARENA.HALF_W + 1.8 ||
        Math.abs(pos.z) > ARENA.HALF_L + 1.8 ||
        pos.y < -1.2 ||
        pos.y > ARENA.CEILING_H + 1.8 ||
        Math.abs(pos.x) + Math.abs(pos.z) > cornerLimit);

    if (hasBadVec || escapedArena) {
      let rx = Number.isFinite(pos.x)
        ? THREE.MathUtils.clamp(pos.x, -(ARENA.HALF_W - 3.0), ARENA.HALF_W - 3.0)
        : 0;
      let rz = Number.isFinite(pos.z)
        ? THREE.MathUtils.clamp(pos.z, -(ARENA.HALF_L - 3.0), ARENA.HALF_L - 3.0)
        : 0;
      const safeCornerMax = ARENA.HALF_W + ARENA.HALF_L - ARENA.CORNER_CHAMFER - 4.0;
      const sumXZ = Math.abs(rx) + Math.abs(rz);
      if (sumXZ > safeCornerMax && sumXZ > 1e-4) {
        const shrink = safeCornerMax / sumXZ;
        rx *= shrink;
        rz *= shrink;
      }
      const ry = Number.isFinite(pos.y)
        ? THREE.MathUtils.clamp(pos.y, 0.12, Math.max(1.0, ARENA.CEILING_H - 2.0))
        : 0.25;
      pos.set(rx, escapedArena && pos.y < -0.5 ? 0.25 : ry, rz);
      vel.set(0, 0, 0);
      angularVelocity.set(0, 0, 0);
      up.set(0, 1, 0);
      forward.set(-rx, 0, -rz);
      if (forward.lengthSq() < 1e-4) forward.set(0, 0, 1);
      else forward.normalize();
      reorthogonalizeBasis();
      onSurface = pos.y <= 0.35;
      stickyActive = false;
      flipTimer = 0;
      flipProgress = 0;
      jumpHoldActive = false;
      prevFlipQuat.identity();
      currFlipQuat.identity();
      flipPivot.quaternion.identity();
      flipPivot.position.y = CAR_PIVOT_Y;
      chassisBounceY = 0;
      chassisBounceVel = 0;
      if (!demolished) root.visible = true;
      syncRootTransform();
      prevRootPos.copy(currRootPos);
      prevRootQuat.copy(currRootQuat);
    }

    if (demolished) {
      respawnTimer = Math.max(0, respawnTimer - dt);
      if (respawnTimer <= 0 && !controlsLocked) {
        demolished = false;
        root.visible = true;
        let rx = Number.isFinite(pendingRespawnX)
          ? THREE.MathUtils.clamp(pendingRespawnX, -(ARENA.HALF_W - 4.5), ARENA.HALF_W - 4.5)
          : 0;
        let rz = Number.isFinite(pendingRespawnZ)
          ? THREE.MathUtils.clamp(pendingRespawnZ, -(ARENA.HALF_L - 4.5), ARENA.HALF_L - 4.5)
          : 0;
        const safeDiag = ARENA.HALF_W + ARENA.HALF_L - ARENA.CORNER_CHAMFER - 5.5;
        const diagSum = Math.abs(rx) + Math.abs(rz);
        if (diagSum > safeDiag && diagSum > 1e-4) {
          const s = safeDiag / diagSum;
          rx *= s;
          rz *= s;
        }
        pos.set(rx, 0, rz);
        forward.set(-rx, 0, -rz * 0.45);
        if (forward.lengthSq() < 1e-6) forward.set(0, 0, 1);
        else forward.normalize();
        up.set(0, 1, 0);
        left.crossVectors(up, forward).normalize();
        vel.set(0, 0, 0);
        angularVelocity.set(0, 0, 0);
        dodgeHangTimer = 0;
        autoFlipTimer = 0;
        stuckUprightTimer = 0;
        speed = 0;
        boost = 33;
        onSurface = true;
        groundedWheels = 4;
        stickyActive = true;
        isSupersonic = false;
        supersonicTime = 0;
        airJumpAvailable = false;
        leftGroundViaJump = false;
        jumpHoldActive = false;
        jumpHoldTimer = 0;
        wallContactGraceTimer = 0;
        jumpHoldAxis.set(0, 1, 0);
        flipTimer = 0;
        flipPowerTimer = 0;
        flipProgress = 0;
        flipCancelled = false;
        prevJumpPressed = false;
        jumpEdgeLatched = false;
        jumpGraceTimer = 0;
        coyoteTimer = 0;
        airborneTime = 0;
        pitchLockedFromTakeoff = false;
        takeoffPitchBlockSign = 0;
        airPitchVel = 0;
        airYawVel = 0;
        airRollVel = 0;
        explTumbleTimer = 0;
        chassisBounceY = 0;
        chassisBounceVel = 0;
        chassisImpactPitch = 0;
        prevFlipQuat.identity();
        currFlipQuat.identity();
        flipPivot.quaternion.identity();
        flipPivot.position.y = CAR_PIVOT_Y;
        clearTrail();
        syncRootTransform();
        prevRootPos.copy(currRootPos);
        prevRootQuat.copy(currRootQuat);
      }
      _hudOut.speedKmh = 0;
      _hudOut.braking = false;
      _hudOut.drifting = false;
      _hudOut.reversing = false;
      _hudOut.headlightsOn = headlightsOn;
      _hudOut.boost = 0;
      _hudOut.boosting = false;
      _hudOut.supersonic = false;
      _hudOut.airborne = false;
      _hudOut.flipping = false;
      _hudOut.demolished = true;
      _hudOut.respawnSec = Math.ceil(respawnTimer);
      return _hudOut;
    }

    const fwdKey = !controlsLocked && keys.has(activeBindings.throttleFwd) ? 1 : 0;
    const backKey = !controlsLocked && keys.has(activeBindings.throttleBack) ? 1 : 0;
    const leftKey = !controlsLocked && keys.has(activeBindings.steerLeft) ? 1 : 0;
    const rightKey = !controlsLocked && keys.has(activeBindings.steerRight) ? 1 : 0;
    const rollLKey = !controlsLocked && (keys.has(activeBindings.rollLeft) || Boolean(virtualInput.rollLeft));
    const rollRKey = !controlsLocked && (keys.has(activeBindings.rollRight) || Boolean(virtualInput.rollRight));

    const wantsJump = !controlsLocked && (keys.has(activeBindings.jump) || virtualInput.jump);
    const jumpEdge = !controlsLocked && ((wantsJump && !prevJumpPressed) || jumpEdgeLatched);
    jumpEdgeLatched = false;
    prevJumpPressed = wantsJump;

    const wantsBoost = !controlsLocked && (keys.has(activeBindings.boost) || virtualInput.boost);
    const isGaragePreviewBoost = previewBoostActive && controlsLocked;
    const boosting = (wantsBoost && boost > 0.25) || isGaragePreviewBoost;
    const wantsDrift =
      !controlsLocked && (keys.has(activeBindings.drift) || Boolean(virtualInput.drift));

    const throttleInput = controlsLocked
      ? 0
      : THREE.MathUtils.clamp(fwdKey - backKey + virtualInput.throttle, -1, 1);
    const steerInput = controlsLocked
      ? 0
      : THREE.MathUtils.clamp(leftKey - rightKey + virtualInput.steer, -1, 1);

    const carStats = cachedCarPhysics;
    const normalMaxSpeed = PHYSICS_CONFIG.nonBoostMaxSpeed * carStats.topSpeedMul;
    const supersonicMaxSpeed = PHYSICS_CONFIG.supersonicMaxSpeed * carStats.topSpeedMul;
    const maxRevSpeed = PHYSICS_CONFIG.maxReverseSpeed * carStats.topSpeedMul;
    const halfW = carStats.hitboxHalfW;
    const halfL = carStats.hitboxHalfL;
    const halfH = Math.min(carStats.hitboxHalfH, CAR_PIVOT_Y);

    if (boosting && !isGaragePreviewBoost) {
      const baseBoostDrain = !onSurface ? 49.0 : 41.0;
      boost = Math.max(0, boost - baseBoostDrain * carStats.boostBurnMul * dt);
    } else if (isGaragePreviewBoost) {
      boost = 100;
    }

    const prevSpeed = vel.dot(forward);
    const isActiveBraking =
      (throttleInput < -0.08 && prevSpeed > 0.4 && !boosting) ||
      (throttleInput > 0.08 && prevSpeed < -0.4);
    const drifting = wantsDrift && onSurface && Math.abs(prevSpeed) > 1.2;

    // Authentic Rocket League Steering: immediate, predictable, no double-damped sluggishness
    const speedRatio = Math.min(1, Math.abs(prevSpeed) / PHYSICS_CONFIG.supersonicThreshold);
    const maxSteer = drifting ? 0.78 : THREE.MathUtils.lerp(0.68, 0.40, speedRatio);
    const effSteerSense = isAi ? 1.0 : steerSensitivity;
    const scaledSteerInput = THREE.MathUtils.clamp(steerInput * effSteerSense, -1, 1);
    const shapedSteer =
      Math.abs(scaledSteerInput) >= 0.99
        ? scaledSteerInput
        : Math.sign(scaledSteerInput) *
          (0.86 * Math.abs(scaledSteerInput) + 0.14 * scaledSteerInput * scaledSteerInput);
    const targetSteer = onSurface ? shapedSteer * maxSteer : 0;
    steerAngle = THREE.MathUtils.damp(
      steerAngle,
      targetSteer,
      21.0 * carStats.turnGripMul * (0.78 + 0.22 * effSteerSense),
      dt
    );

    let clampHitSurface = false;
    _tmpContactN.set(0, 1, 0);

    const computeEffectiveAxes = () => {
      reorthogonalizeBasis();
      _basisMat.makeBasis(left, up, forward);
      _colQuat.setFromRotationMatrix(_basisMat);
      if (flipTimer > 0 || currFlipQuat.w < 0.9999) {
        _colQuat.multiply(currFlipQuat);
      }
      _effLeft.set(1, 0, 0).applyQuaternion(_colQuat);
      _effUp.set(0, 1, 0).applyQuaternion(_colQuat);
      _effFwd.set(0, 0, 1).applyQuaternion(_colQuat);
    };

    const clampCarToArenaBounds = (allowSurfaceNormalClear: boolean) => {
      clampHitSurface = false;
      computeEffectiveAxes();
      const boxCenterOff = flipTimer > 0 ? flipPivot.position.y : CAR_PIVOT_Y;
      const cx = pos.x + up.x * boxCenterOff;
      const cy = pos.y + up.y * boxCenterOff;
      const cz = pos.z + up.z * boxCenterOff;

      const projHalfY =
        halfW * Math.abs(_effLeft.y) +
        CAR_PIVOT_Y * Math.abs(_effUp.y) +
        halfL * Math.abs(_effFwd.y);

      const inGoalTunnel =
        Math.abs(cx) < ARENA.GOAL_HALF_W - 0.14 &&
        Math.abs(cz) > ARENA.HALF_L - 0.55 &&
        cy < ARENA.GOAL_H - 0.14;

      if (!inGoalTunnel) {
        sampleArenaSurface(cx, cy, cz, _carSurf);
      }

      // 1. Flat-Floor Anti-Sink & Flip-Bumper Clearance (never clips front/rear bumper or roof below y = 0)
      if (inGoalTunnel || !_carSurf.onWallOrCove) {
        if (cy < projHalfY) {
          pos.y += projHalfY - cy;
          if (vel.y < 0) vel.y = 0;
          if (jumpGraceTimer <= 0 && vel.y <= 0.8) {
            clampHitSurface = true;
            _tmpContactN.set(0, 1, 0);
          }
        } else if (pos.y < 0) {
          pos.y = 0;
          if (vel.y < 0) vel.y = 0;
        }
      } else if (pos.y < 0) {
        pos.y = 0;
        if (vel.y < 0) vel.y = 0;
      }

      // 2. Goalpost Rounded Cylinder & Crossbar Deflection (prevents snagging at wall-to-goalmouth seams)
      if (Math.abs(cz) > ARENA.HALF_L - 1.1 && cy < ARENA.GOAL_H + 0.35) {
        const postRad = halfW * 0.85 + 0.24;
        const postZ = Math.sign(cz || 1) * ARENA.HALF_L;
        for (const sx of [-1, 1] as const) {
          const postX = sx * ARENA.GOAL_HALF_W;
          const dxP = cx - postX;
          const dzP = cz - postZ;
          const dSq = dxP * dxP + dzP * dzP;
          if (dSq < postRad * postRad && dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const pnx = dxP / d;
            const pnz = dzP / d;
            const pushP = postRad - d;
            pos.x += pnx * pushP;
            pos.z += pnz * pushP;
            if (allowSurfaceNormalClear) {
              const vn = vel.x * pnx + vel.z * pnz;
              if (vn < 0) {
                vel.x -= vn * pnx;
                vel.z -= vn * pnz;
              }
            }
          }
        }
        if (Math.abs(cx) <= ARENA.GOAL_HALF_W) {
          const barRad = Math.max(halfH, CAR_PIVOT_Y) * 0.85 + 0.22;
          const dyB = cy - ARENA.GOAL_H;
          const dzB = cz - postZ;
          const dSqB = dyB * dyB + dzB * dzB;
          if (dSqB < barRad * barRad && dSqB > 1e-6) {
            const dB = Math.sqrt(dSqB);
            const bny = dyB / dB;
            const bnz = dzB / dB;
            const pushB = barRad - dB;
            pos.y += bny * pushB;
            pos.z += bnz * pushB;
            if (allowSurfaceNormalClear) {
              const vnB = vel.y * bny + vel.z * bnz;
              if (vnB < 0) {
                vel.y -= vnB * bny;
                vel.z -= vnB * bnz;
              }
            }
          }
        }
      }

      // 3. Goal Tunnel vs Main Arena Walls / 45° Corners / Coves / Ceiling
      const c2x = pos.x + up.x * boxCenterOff;
      const c2y = pos.y + up.y * boxCenterOff;
      const c2z = pos.z + up.z * boxCenterOff;
      const inGoalTunnel2 =
        Math.abs(c2x) < ARENA.GOAL_HALF_W - 0.14 &&
        Math.abs(c2z) > ARENA.HALF_L - 0.55 &&
        c2y < ARENA.GOAL_H - 0.14;

      if (inGoalTunnel2) {
        const projHalfX =
          halfW * Math.abs(_effLeft.x) + halfH * Math.abs(_effUp.x) + halfL * Math.abs(_effFwd.x);
        const projHalfZ =
          halfW * Math.abs(_effLeft.z) + halfH * Math.abs(_effUp.z) + halfL * Math.abs(_effFwd.z);
        const maxGX = ARENA.GOAL_HALF_W - projHalfX;
        const maxGZ = ARENA.HALF_L + ARENA.GOAL_DEPTH - projHalfZ;
        const maxGY = ARENA.GOAL_H - projHalfY;
        if (Math.abs(c2x) > maxGX) {
          const pushX = Math.sign(c2x) * maxGX - c2x;
          pos.x += pushX;
          if (vel.x * Math.sign(c2x) > 0) vel.x = 0;
        }
        if (Math.abs(c2z) > maxGZ) {
          const pushZ = Math.sign(c2z) * maxGZ - c2z;
          pos.z += pushZ;
          if (vel.z * Math.sign(c2z) > 0) vel.z = 0;
        }
        if (c2y > maxGY) {
          pos.y -= c2y - maxGY;
          if (vel.y > 0) vel.y = 0;
        }
      } else {
        // Hard Ceiling Clamp
        const maxCeilCy = ARENA.CEILING_H - projHalfY;
        if (c2y > maxCeilCy) {
          pos.y -= c2y - maxCeilCy;
          if (vel.y > 0) vel.y = 0;
        }

        // Exact Arena Surface Clamp (reuse initial sample when center unchanged)
        if (inGoalTunnel || c2x !== cx || c2y !== cy || c2z !== cz) {
          sampleArenaSurface(c2x, c2y, c2z, _carSurf);
        }
        const surfAlignDot = Math.abs(
          _effUp.x * _carSurf.nx + _effUp.y * _carSurf.ny + _effUp.z * _carSurf.nz
        );
        const tangentScale =
          onSurface && _carSurf.onWallOrCove
            ? THREE.MathUtils.lerp(1.0, 0.16, THREE.MathUtils.smoothstep(surfAlignDot, 0.35, 0.88))
            : 1.0;
        const reqClear =
          halfW *
            tangentScale *
            Math.abs(_effLeft.x * _carSurf.nx + _effLeft.y * _carSurf.ny + _effLeft.z * _carSurf.nz) +
          CAR_PIVOT_Y *
            Math.abs(_effUp.x * _carSurf.nx + _effUp.y * _carSurf.ny + _effUp.z * _carSurf.nz) +
          halfL *
            tangentScale *
            Math.abs(_effFwd.x * _carSurf.nx + _effFwd.y * _carSurf.ny + _effFwd.z * _carSurf.nz);

        if (_carSurf.heightAbove < reqClear) {
          const push = reqClear - _carSurf.heightAbove;
          pos.x += _carSurf.nx * push;
          pos.y += _carSurf.ny * push;
          pos.z += _carSurf.nz * push;
          const vDotNCheck = vel.x * _carSurf.nx + vel.y * _carSurf.ny + vel.z * _carSurf.nz;
          if (jumpGraceTimer <= 0 && vDotNCheck <= 0.8) {
            clampHitSurface = true;
            _tmpContactN.set(_carSurf.nx, _carSurf.ny, _carSurf.nz);
          }
          if (allowSurfaceNormalClear) {
            const vDotN = vel.x * _carSurf.nx + vel.y * _carSurf.ny + vel.z * _carSurf.nz;
            if (vDotN < 0) {
              vel.x -= vDotN * _carSurf.nx;
              vel.y -= vDotN * _carSurf.ny;
              vel.z -= vDotN * _carSurf.nz;
            }
          }
        }
      }

      // Final hard floor safeguard so tires never dip below y = 0 when upright
      if (_effUp.y > 0.78 && pos.y < 0) {
        pos.y = 0;
        if (vel.y < 0) vel.y = 0;
        if (jumpGraceTimer <= 0) {
          clampHitSurface = true;
          _tmpContactN.set(0, 1, 0);
        }
      }
    };

    const dodgePitchInput =
      fwdKey === 0 && backKey === 0 && virtualInput.dodgePitch !== undefined
        ? THREE.MathUtils.clamp(virtualInput.dodgePitch, -1, 1)
        : throttleInput;

    const triggerDirectionalDodge = () => {
      airJumpAvailable = false;
      canFlipTimer = 0;
      jumpHoldActive = false;
      flipTimer = flipDuration;
      flipPowerTimer = flipDuration + 0.04;
      flipProgress = 0;
      flipCancelled = false;
      currFlipQuat.identity();
      prevFlipQuat.identity();
      flipPivot.quaternion.identity();
      angularVelocity.set(0, 0, 0);
      airPitchVel = 0;
      airRollVel = 0;
      airYawVel = 0;
      takeoffPitchBlockSign = Math.abs(throttleInput) > 0.14 ? Math.sign(throttleInput) : 0;
      pitchLockedFromTakeoff = takeoffPitchBlockSign !== 0;

      const absSteer = Math.abs(steerInput);
      const absDodgePitch = Math.abs(dodgePitchInput);
      const hasSteer = absSteer > 0.24;
      const isPureSideFlip = absSteer > 0.56 && absDodgePitch < 0.38;
      const isStrongBack = dodgePitchInput < -0.24;

      if (isPureSideFlip) {
        flipPitchDir = 0;
        flipRollDir = Math.sign(steerInput);
      } else if (isStrongBack) {
        flipPitchDir = -1;
        flipRollDir = hasSteer ? Math.sign(steerInput) : 0;
      } else {
        flipPitchDir = 1;
        flipRollDir = hasSteer ? Math.sign(steerInput) : 0;
      }

      // Compute dodge direction directly from car's Local Forward & Local Right (-left)
      // (Flattened gently when near floor, and strictly cleared away from wall/ceiling normals so wall-flips push off cleanly)
      sampleArenaSurface(pos.x, pos.y, pos.z, _carSurf);
      const nearFloor = pos.y < 1.1 && up.y > 0.45;
      const nearWallCove =
        !nearFloor &&
        (_carSurf.onWallOrCove || up.y < 0.72) &&
        _carSurf.heightAbove < 1.35 &&
        _carSurf.nx * _carSurf.nx + _carSurf.ny * _carSurf.ny + _carSurf.nz * _carSurf.nz > 0.25;
      const nearCeil = pos.y > ARENA.CEILING_H - 1.35 && up.y < 0;

      _dodgeFwd.copy(forward);
      _dodgeLeft.copy(left);
      if (nearFloor) {
        _dodgeFwd.y = 0;
        _dodgeLeft.y = 0;
      } else if (nearWallCove) {
        _wallNormal.set(_carSurf.nx, _carSurf.ny, _carSurf.nz).normalize();
        const fIn = _dodgeFwd.dot(_wallNormal);
        if (fIn < 0) _dodgeFwd.addScaledVector(_wallNormal, -fIn);
        const lIn = _dodgeLeft.dot(_wallNormal);
        if (lIn < 0) _dodgeLeft.addScaledVector(_wallNormal, -lIn);
      } else if (nearCeil) {
        _dodgeFwd.y = Math.min(0, _dodgeFwd.y);
        _dodgeLeft.y = Math.min(0, _dodgeLeft.y);
      }
      if (_dodgeFwd.lengthSq() < 0.01) {
        _dodgeFwd.set(-up.x, nearFloor ? 0 : -up.y, -up.z);
      }
      if (_dodgeFwd.lengthSq() < 0.01) _dodgeFwd.set(0, 0, 1);
      else _dodgeFwd.normalize();

      if (_dodgeLeft.lengthSq() < 0.01) {
        _dodgeLeft.crossVectors(_worldUp, _dodgeFwd);
      }
      if (_dodgeLeft.lengthSq() < 0.01) _dodgeLeft.set(1, 0, 0);
      else _dodgeLeft.normalize();

      // Rocket League Dodge Rule: Zero downward/vertical drop for 0.16s, with crisp floor clearance pop near turf
      if (nearWallCove) {
        if (vel.y < 0) vel.y = 0;
        dodgeHangTimer = PHYSICS_CONFIG.dodgeHangDuration * 0.45;
      } else {
        vel.y = nearFloor ? Math.max(vel.y, PHYSICS_CONFIG.dodgeFloorPopVel) : 0;
        dodgeHangTimer = PHYSICS_CONFIG.dodgeHangDuration;
      }
      if (nearFloor && pos.y < 0.5 && up.y > 0.45) {
        pos.y = 0.5;
        jumpGraceTimer = Math.max(jumpGraceTimer, 0.24);
      }

      let dx = 0;
      let dy = 0;
      let dz = 0;
      if (isPureSideFlip) {
        dx = _dodgeLeft.x * flipRollDir;
        dy = _dodgeLeft.y * flipRollDir;
        dz = _dodgeLeft.z * flipRollDir;
      } else if (isStrongBack) {
        dx = -_dodgeFwd.x;
        dy = -_dodgeFwd.y;
        dz = -_dodgeFwd.z;
        if (hasSteer) {
          dx += _dodgeLeft.x * flipRollDir * 0.72;
          dy += _dodgeLeft.y * flipRollDir * 0.72;
          dz += _dodgeLeft.z * flipRollDir * 0.72;
        }
      } else {
        dx = _dodgeFwd.x;
        dy = _dodgeFwd.y;
        dz = _dodgeFwd.z;
        if (hasSteer) {
          dx += _dodgeLeft.x * flipRollDir * 0.72;
          dy += _dodgeLeft.y * flipRollDir * 0.72;
          dz += _dodgeLeft.z * flipRollDir * 0.72;
        }
      }

      const dLen = Math.hypot(dx, dy, dz) || 1;
      let dirX = dx / dLen;
      let dirY = nearFloor ? 0 : dy / dLen;
      let dirZ = dz / dLen;
      if (nearWallCove) {
        const dIn = dirX * _wallNormal.x + dirY * _wallNormal.y + dirZ * _wallNormal.z;
        if (dIn < 0.25) {
          const add = 0.25 - dIn;
          dirX += _wallNormal.x * add;
          dirY += _wallNormal.y * add;
          dirZ += _wallNormal.z * add;
          const nLen = Math.hypot(dirX, dirY, dirZ) || 1;
          dirX /= nLen;
          dirY /= nLen;
          dirZ /= nLen;
        }
      } else if (nearCeil && dirY > -0.2) {
        dirY = -0.25;
        const nLen = Math.hypot(dirX, dirY, dirZ) || 1;
        dirX /= nLen;
        dirY /= nLen;
        dirZ /= nLen;
      }

      dodgeDirX = dirX;
      dodgeDirY = dirY;
      dodgeDirZ = dirZ;

      const dodgeBurst = PHYSICS_CONFIG.dodgeImpulse * carStats.accelMul;
      vel.x += dirX * dodgeBurst;
      vel.y += dirY * dodgeBurst;
      vel.z += dirZ * dodgeBurst;

      if (nearWallCove) {
        vel.addScaledVector(_wallNormal, 2.8);
        pos.addScaledVector(_wallNormal, 0.18);
        jumpGraceTimer = Math.max(jumpGraceTimer, 0.18);
      } else if (nearCeil) {
        vel.y = Math.min(vel.y, -2.8);
        pos.y = Math.min(pos.y, ARENA.CEILING_H - 0.35);
        jumpGraceTimer = Math.max(jumpGraceTimer, 0.18);
      }

      const flipCap = supersonicMaxSpeed;
      const horizSpd = Math.hypot(vel.x, vel.z);
      if (horizSpd > flipCap) {
        const s = flipCap / horizSpd;
        vel.x *= s;
        vel.z *= s;
      }

      if (currentQuality !== 'nokia' && currentQuality !== 'low') {
        emitFlipBurst(
          pos.x,
          pos.y,
          pos.z,
          forward.x,
          forward.y,
          forward.z,
          up.x,
          up.y,
          up.z,
          left.x,
          left.y,
          left.z,
          activeCustom.boostColor
        );
      }
      options?.onJumpFlip?.(true);
    };

    // Check Turtle / Wall / Ceiling Surface State
    sampleArenaSurface(pos.x, pos.y, pos.z, _carSurf);
    const onCeilingNow = pos.y >= ARENA.CEILING_H - 0.6 && up.y < -0.22;
    const nearWallOrCoveSurface =
      _carSurf.onWallOrCove && _carSurf.ny < 0.84 && _carSurf.heightAbove < 0.65;
    const surfUpDot = up.x * _carSurf.nx + up.y * _carSurf.ny + up.z * _carSurf.nz;
    const isTurtledNearGround =
      !onCeilingNow &&
      _carSurf.heightAbove < 1.35 &&
      (up.y < 0.25 || (_carSurf.ny > 0.55 && surfUpDot < 0.28)) &&
      vel.lengthSq() < 28 * 28;
    if (onSurface && (nearWallOrCoveSurface || onCeilingNow)) {
      wallContactGraceTimer = 0.18;
    } else if (wallContactGraceTimer > 0) {
      wallContactGraceTimer = Math.max(0, wallContactGraceTimer - dt);
    }
    if (coyoteTimer > 0) {
      coyoteTimer = Math.max(0, coyoteTimer - dt);
    }

    // 1. First Jump + 0.2s Hold + Wall/Ceiling Separation Push + Double Jump / Directional Dodge + Auto-Flip
    if (jumpEdge) {
      if (isTurtledNearGround && (!onSurface || up.y < 0.22)) {
        // Auto-Flip: Lift off roof/side & rotate cleanly onto wheels even while sliding
        onSurface = false;
        groundedWheels = 0;
        stickyActive = false;
        leftGroundViaJump = false;
        airJumpAvailable = true;
        flipTimer = 0;
        jumpHoldActive = false;
        jumpGraceTimer = 0.26;
        vel.y = Math.max(vel.y, 6.8);
        pos.y = Math.max(pos.y + 0.14, _carSurf.sy + 0.26);
        autoFlipTimer = PHYSICS_CONFIG.autoFlipDuration;
        autoFlipDir = steerInput !== 0 ? -Math.sign(steerInput) : rollRKey ? -1 : 1;
        angularVelocity.copy(forward).multiplyScalar(autoFlipDir * (Math.PI / PHYSICS_CONFIG.autoFlipDuration));
        options?.onJumpFlip?.(false);
      } else if (
        onSurface ||
        (!leftGroundViaJump &&
          (coyoteTimer > 0 || (wallContactGraceTimer > 0 && (nearWallOrCoveSurface || onCeilingNow))))
      ) {
        // First Jump: push off cleanly along surface normal (especially outward from walls/coves & downward from ceiling)
        const isWallOrCeilTakeoff = nearWallOrCoveSurface || onCeilingNow || up.y < 0.65;
        if (onCeilingNow) {
          _jumpPushDir.set(0, -1, 0);
        } else if (
          nearWallOrCoveSurface &&
          _carSurf.nx * _carSurf.nx + _carSurf.ny * _carSurf.ny + _carSurf.nz * _carSurf.nz > 0.25
        ) {
          _jumpPushDir.set(_carSurf.nx, _carSurf.ny, _carSurf.nz).normalize();
        } else {
          _jumpPushDir.copy(up).normalize();
        }

        onSurface = false;
        groundedWheels = 0;
        stickyActive = false;
        airJumpAvailable = true;
        leftGroundViaJump = true;
        coyoteTimer = 0;
        wallContactGraceTimer = 0;
        canFlipTimer = FLIP_WINDOW_TIME;
        jumpHoldActive = true;
        jumpHoldTimer = 0;
        jumpGraceTimer = isWallOrCeilTakeoff ? 0.22 : 0.18;
        airborneTime = 0;
        chassisBounceY = Math.max(0, chassisBounceY);
        chassisBounceVel = 0;
        angularVelocity.set(0, 0, 0);
        takeoffPitchBlockSign = 0;
        pitchLockedFromTakeoff = false;

        const vn = vel.dot(_jumpPushDir);
        if (vn < 0) vel.addScaledVector(_jumpPushDir, -vn);
        const pushImpulse = isWallOrCeilTakeoff ? JUMP_IMPULSE * 1.22 : JUMP_IMPULSE;
        vel.addScaledVector(_jumpPushDir, pushImpulse);
        pos.addScaledVector(_jumpPushDir, isWallOrCeilTakeoff ? 0.18 : 0.1);
        if (isWallOrCeilTakeoff) {
          smoothAlignUp(_jumpPushDir, 0.35);
        }
        jumpHoldAxis.copy(_jumpPushDir);
        options?.onJumpFlip?.(false);
      } else if (airJumpAvailable && (!leftGroundViaJump || canFlipTimer > 0) && flipTimer <= 0) {
        const hasDodgeDir = Math.abs(dodgePitchInput) > 0.22 || Math.abs(steerInput) > 0.22;
        if (hasDodgeDir) {
          // Directional 360° Dodge / Flip
          triggerDirectionalDodge();
        } else {
          // Neutral Double Jump (no direction held) -> cancel sink & deliver crisp upward boost
          airJumpAvailable = false;
          canFlipTimer = 0;
          jumpHoldActive = false;
          jumpGraceTimer = Math.max(jumpGraceTimer, 0.12);
          _jumpPushDir.copy(up).lerp(_worldUp, 0.65).normalize();
          const vn = vel.dot(_jumpPushDir);
          if (vn < -1.0) {
            vel.addScaledVector(_jumpPushDir, -(vn + 1.0) * 0.9);
          }
          vel.addScaledVector(_jumpPushDir, PHYSICS_CONFIG.doubleJumpImpulse);
          options?.onJumpFlip?.(false);
        }
      }
    }

    if (jumpHoldActive) {
      if (wantsJump && jumpHoldTimer < JUMP_HOLD_MAX_TIME && !onSurface) {
        vel.addScaledVector(jumpHoldAxis, JUMP_HOLD_ACCEL * dt);
        jumpHoldTimer += dt;
      } else {
        jumpHoldActive = false;
      }
    }

    if (jumpGraceTimer > 0) jumpGraceTimer = Math.max(0, jumpGraceTimer - dt);
    if (!onSurface && leftGroundViaJump && canFlipTimer > 0) {
      canFlipTimer = Math.max(0, canFlipTimer - dt);
      if (canFlipTimer <= 0) airJumpAvailable = false;
    }
    if (flipPowerTimer > 0) flipPowerTimer = Math.max(0, flipPowerTimer - dt);

    // 2. Custom 4-Wheel Raycast Suspension Probe (Spring-Damper + Surface Normal Sampling)
    groundedWheels = 0;
    _avgWheelNormal.set(0, 0, 0);
    let suspNetAccel = 0;

    const clearlyMidAir =
      !onSurface &&
      pos.y > 1.25 &&
      pos.y < ARENA.CEILING_H - 1.4 &&
      Math.abs(pos.x) < ARENA.HALF_W - 2.6 &&
      Math.abs(pos.z) < ARENA.HALF_L - 2.6;

    if (jumpGraceTimer <= 0 && explTumbleTimer <= 0 && autoFlipTimer <= 0 && !clearlyMidAir) {
      left.crossVectors(up, forward).normalize();
      for (let wIdx = 0; wIdx < 4; wIdx++) {
        const [hx, hy, hz] = _wheelHardpoints[wIdx];
        const rayOx = pos.x + left.x * hx + up.x * hy + forward.x * hz;
        const rayOy = pos.y + left.y * hx + up.y * hy + forward.y * hz;
        const rayOz = pos.z + left.z * hx + up.z * hy + forward.z * hz;

        sampleArenaWheelRay(
          rayOx,
          rayOy,
          rayOz,
          -up.x,
          -up.y,
          -up.z,
          WHEEL_MAX_RAY,
          _wheelRayHit
        );

        if (_wheelRayHit.hit) {
          groundedWheels += 1;
          _avgWheelNormal.x += _wheelRayHit.nx;
          _avgWheelNormal.y += _wheelRayHit.ny;
          _avgWheelNormal.z += _wheelRayHit.nz;

          const suspLen = Math.max(0, _wheelRayHit.distance - WHEEL_RAY_RADIUS);
          const compression = Math.max(0, WHEEL_REST_LEN - suspLen);
          const velAlongUp = vel.dot(up);
          const springF = SUSP_STIFFNESS * compression - SUSP_DAMPING * velAlongUp;
          if (springF > 0) {
            suspNetAccel += springF * 0.25;
          }
        }
      }
    }

    // Authoritative 4-Wheel Raycast Grounded State Check
    if (onSurface && groundedWheels === 0) {
      sampleArenaSurface(pos.x, pos.y, pos.z, _carSurf);
      const surfDot = up.x * _carSurf.nx + up.y * _carSurf.ny + up.z * _carSurf.nz;
      if (_carSurf.heightAbove > 0.36 || surfDot < 0.25) {
        onSurface = false;
        stickyActive = false;
        airJumpAvailable = true;
        leftGroundViaJump = false;
        coyoteTimer = 0.095;
        canFlipTimer = FLIP_WINDOW_TIME;
      }
    }

    if (onSurface) {
      // Grounded State: Low Center of Mass below chassis prevents roll-over on sharp turns/landings
      stuckUprightTimer = 0;
      angularVelocity.set(0, 0, 0);
      reorthogonalizeBasis();
      let vFwd = vel.dot(forward);
      let vLeft = vel.dot(left);

      if (isGaragePreviewBoost) {
        vel.set(0, 0, 0);
        speed = 0;
        vFwd = 0;
        vLeft = 0;
      } else {
        if (boosting) {
          const boostAccel =
            (vFwd < 0 ? PHYSICS_CONFIG.brakeDecel : PHYSICS_CONFIG.boostAccel * (1 - (vFwd / supersonicMaxSpeed) * 0.16)) *
            carStats.accelMul;
          vFwd = Math.min(supersonicMaxSpeed, vFwd + boostAccel * dt);
        } else if (throttleInput > 0.04) {
          if (vFwd < -0.1) {
            vFwd += PHYSICS_CONFIG.brakeDecel * throttleInput * dt;
          } else if (vFwd > normalMaxSpeed) {
            vFwd = Math.max(normalMaxSpeed, vFwd - PHYSICS_CONFIG.rollingDrag * 0.65 * dt);
          } else {
            const accel =
              PHYSICS_CONFIG.engineAccel *
              carStats.accelMul *
              (1 - (vFwd / normalMaxSpeed) * 0.25);
            vFwd = Math.min(normalMaxSpeed, vFwd + accel * throttleInput * dt);
          }
        } else if (throttleInput < -0.04) {
          if (vFwd > 0.15) {
            vFwd = Math.max(0, vFwd - PHYSICS_CONFIG.brakeDecel * Math.abs(throttleInput) * dt);
          } else {
            vFwd = Math.max(
              -maxRevSpeed,
              vFwd + PHYSICS_CONFIG.reverseAccel * carStats.accelMul * throttleInput * dt
            );
          }
        } else {
          // Immediate strong rolling drag on throttle release (heavy planted steel feel)
          vFwd *= Math.exp(-PHYSICS_CONFIG.rollingDrag * dt);
          if (Math.abs(vFwd) < 0.04) vFwd = 0;
        }

        // Lateral Friction (Sharp Cornering Grip) vs Powerslide (Drift)
        vLeft *= Math.exp((drifting ? -3.1 : -34.0 * carStats.turnGripMul) * dt);

        if (Math.abs(vFwd) > 0.08 || (drifting && Math.abs(steerInput) > 0.10)) {
          const absSpd = Math.abs(vFwd);
          const speedAuthority = THREE.MathUtils.smoothstep(absSpd, 0.10, 2.0);
          const rlCurvature = THREE.MathUtils.lerp(
            4.05,
            2.35,
            Math.pow(Math.min(1, absSpd / supersonicMaxSpeed), 0.82)
          );
          const maxAngVel = (drifting ? 4.30 : rlCurvature) * carStats.turnGripMul;
          const steerNorm =
            Math.sign(steerAngle) * Math.min(1, Math.abs(steerAngle) / Math.max(0.16, maxSteer));
          const dirSign = vFwd >= -0.05 ? 1 : -1;
          const angularVel =
            steerNorm *
            maxAngVel *
            (drifting ? 0.65 + 0.35 * speedAuthority : speedAuthority) *
            dirSign;
          _steerQuat.setFromAxisAngle(up, angularVel * dt);
          forward.applyQuaternion(_steerQuat);
          reorthogonalizeBasis();
        }

        vel.copy(forward).multiplyScalar(vFwd).addScaledVector(left, vLeft);
      }

      // Supersonic State Hysteresis & Hold Timer
      const enterThresh = PHYSICS_CONFIG.supersonicThreshold * carStats.topSpeedMul;
      const exitThresh = PHYSICS_CONFIG.supersonicExitThreshold * carStats.topSpeedMul;
      if (!isSupersonic && boosting && vFwd >= enterThresh) {
        isSupersonic = true;
      } else if (isSupersonic && vFwd < exitThresh) {
        isSupersonic = false;
      }
      if (isSupersonic) {
        supersonicTime += dt;
      } else {
        supersonicTime = 0;
      }

      // Sticky Wheels: Rock-solid planted contact across flat grass & curved coves/walls (no jitter)
      sampleArenaSurface(pos.x, pos.y, pos.z, _carSurf);
      const onCurvedCove = _carSurf.onWallOrCove && _carSurf.ny > 0.10;
      const ceilingStall = up.y < -0.25 && vel.length() < (boosting ? 3.0 : 4.2);
      const wallStall = up.y < 0.44 && vel.length() < (boosting ? 2.5 : 3.8);
      const surfAlignDot = up.x * _carSurf.nx + up.y * _carSurf.ny + up.z * _carSurf.nz;
      const closeContact =
        _carSurf.heightAbove <= 0.34 && surfAlignDot > (onCurvedCove ? 0.26 : 0.42);
      stickyActive =
        (groundedWheels >= 2 || closeContact) &&
        jumpGraceTimer <= 0 &&
        !ceilingStall &&
        !wallStall;

      const onFlatGround =
        !_carSurf.onWallOrCove &&
        Math.abs(_carSurf.nx) < 0.02 &&
        Math.abs(_carSurf.nz) < 0.02 &&
        _carSurf.ny > 0.99;

      if (stickyActive) {
        if (!onFlatGround) {
          // Gently hug curved coves & walls without fighting flat turf suspension
          vel.addScaledVector(up, PHYSICS_CONFIG.groundGlueForce * 0.55 * dt);
          if (suspNetAccel > 0 && _carSurf.heightAbove < 0.04) {
            vel.addScaledVector(up, Math.min(STICKY_GRAVITY * 0.4, suspNetAccel * 0.5) * dt);
          }
          if (up.y < 0.85) {
            vel.y += PHYSICS_CONFIG.carGravity * 0.14 * dt;
          }
        }
      } else {
        vel.y += PHYSICS_CONFIG.carGravity * dt;
        if (up.y < 0.44 && vel.length() < (boosting ? 2.5 : 3.6)) {
          onSurface = false;
          airJumpAvailable = true;
          leftGroundViaJump = false;
          coyoteTimer = 0.095;
          canFlipTimer = FLIP_WINDOW_TIME;
        }
      }

      pos.addScaledVector(vel, dt);

      const insideGoalTunnel =
        Math.abs(pos.x) < ARENA.GOAL_HALF_W - 0.25 &&
        Math.abs(pos.z) > ARENA.HALF_L - 0.8 &&
        pos.y < ARENA.GOAL_H - 0.22;

      if (insideGoalTunnel) {
        pos.y = 0;
        vel.y = 0;
        if (up.y < 0.99) {
          safeAlignUp(_worldUp);
        }
        clampCarToArenaBounds(true);
        shadowMat.opacity = 0.85;
      } else if (up.y < -0.35 && pos.y >= ARENA.CEILING_H - 0.38 && stickyActive) {
        pos.y = ARENA.CEILING_H - 0.04;
        if (vel.y > 0) vel.y = 0;
        _surfNormal.set(0, -1, 0);
        safeAlignUp(_surfNormal);
        clampCarToArenaBounds(true);
        shadowMat.opacity = 0.14;
      } else {
        if (vel.lengthSq() >= 1e-8) {
          sampleArenaSurface(pos.x, pos.y, pos.z, _carSurf);
        }
        _surfNormal.set(_carSurf.nx, _carSurf.ny, _carSurf.nz);
        const surfLenSq = _surfNormal.lengthSq();
        const alignMin = _carSurf.onWallOrCove && _carSurf.ny > 0.10 ? 0.18 : 0.26;
        const attachDist = _carSurf.onWallOrCove && vel.lengthSq() > 14 ? 0.56 : 0.44;

        if (
          jumpGraceTimer <= 0 &&
          flipTimer <= 0 &&
          autoFlipTimer <= 0 &&
          _carSurf.heightAbove <= attachDist &&
          surfLenSq > 0.5 &&
          up.dot(_surfNormal) > alignMin
        ) {
          if (_carSurf.heightAbove < 0.05 || !_carSurf.onWallOrCove) {
            pos.set(_carSurf.sx, _carSurf.sy, _carSurf.sz);
          } else {
            const pull = Math.min(1, (_carSurf.heightAbove < 0.24 ? 36 : 26) * dt);
            pos.x = THREE.MathUtils.lerp(pos.x, _carSurf.sx, pull);
            pos.y = THREE.MathUtils.lerp(pos.y, _carSurf.sy, pull);
            pos.z = THREE.MathUtils.lerp(pos.z, _carSurf.sz, pull);
          }
          if (!_carSurf.onWallOrCove && _surfNormal.y > 0.99) {
            safeAlignUp(_worldUp);
            vel.y = 0;
          } else {
            smoothAlignUp(_surfNormal, _carSurf.onWallOrCove ? 22 * dt : 28 * dt);
            vel.applyQuaternion(_alignQuat);
            vel.addScaledVector(_surfNormal, -vel.dot(_surfNormal));
          }
          clampCarToArenaBounds(true);
          shadowMat.opacity = 0.85;
        } else if (pos.y >= ARENA.CEILING_H - 0.38 && stickyActive && up.y < -0.2) {
          pos.y = ARENA.CEILING_H - 0.04;
          _surfNormal.set(0, -1, 0);
          smoothAlignUp(_surfNormal, 24 * dt);
          vel.addScaledVector(_surfNormal, -vel.dot(_surfNormal));
          clampCarToArenaBounds(true);
          shadowMat.opacity = 0.14;
        } else {
          onSurface = false;
          stickyActive = false;
          airJumpAvailable = true;
          leftGroundViaJump = false;
          coyoteTimer = 0.095;
          canFlipTimer = FLIP_WINDOW_TIME;
          clampCarToArenaBounds(false);
        }
      }
    } else {
      airborneTime += dt;
      stickyActive = false;
      if (pitchLockedFromTakeoff) {
        const released = Math.abs(throttleInput) <= 0.14;
        const reversed =
          takeoffPitchBlockSign !== 0 && throttleInput * takeoffPitchBlockSign < -0.14;
        const clearedTakeoffZone = airborneTime > 0.22 && pos.y > 0.85;
        if (released || reversed || clearedTakeoffZone || boosting) {
          pitchLockedFromTakeoff = false;
          takeoffPitchBlockSign = 0;
        }
      }

      if (boosting) {
        const aerialMaxSpeed = supersonicMaxSpeed * 0.92;
        const accelScale =
          forward.y > 0.45 && vel.y > 9.5
            ? THREE.MathUtils.clamp(1.0 - (vel.y - 9.5) / 14.0, 0.35, 1.0)
            : 1.0;
        vel.addScaledVector(forward, PHYSICS_CONFIG.aerialBoostAccel * accelScale * carStats.accelMul * dt);
        if (vel.y > 12.0) {
          vel.y = THREE.MathUtils.damp(vel.y, Math.min(vel.y, 16.5), 1.8, dt);
        }
        const sp = vel.length();
        if (sp > aerialMaxSpeed) vel.multiplyScalar(aerialMaxSpeed / sp);
        if (sp >= PHYSICS_CONFIG.supersonicThreshold * carStats.topSpeedMul) {
          isSupersonic = true;
        }
      } else {
        const airDrag = Math.exp(-0.22 * dt);
        vel.x *= airDrag;
        vel.z *= airDrag;
        if (vel.length() < PHYSICS_CONFIG.supersonicExitThreshold * carStats.topSpeedMul) {
          isSupersonic = false;
        }
      }
      if (isSupersonic) {
        supersonicTime += dt;
      } else {
        supersonicTime = 0;
      }

      sampleArenaSurface(pos.x, pos.y, pos.z, _carSurf);

      // Smooth angularDamping in air + responsive aerial pitch/yaw/roll integration
      const angResp = 1 - Math.exp(-PHYSICS_CONFIG.airAngularResponse * dt);
      const angDamp = Math.exp(-PHYSICS_CONFIG.airAngularDamping * dt);

      if (autoFlipTimer > 0) {
        autoFlipTimer = Math.max(0, autoFlipTimer - dt);
        _flipAxis.crossVectors(up, _worldUp);
        const axisLenSq = _flipAxis.lengthSq();
        if (axisLenSq > 0.025 && up.y > -0.94) {
          _flipAxis.multiplyScalar(1 / Math.sqrt(axisLenSq));
        } else {
          _flipAxis.copy(forward).multiplyScalar(autoFlipDir).normalize();
        }
        const remAngle = Math.acos(THREE.MathUtils.clamp(up.y, -1, 1));
        const rate = THREE.MathUtils.clamp(remAngle / Math.max(0.055, autoFlipTimer + 0.03), 5.5, 16.0);
        angularVelocity.copy(_flipAxis).multiplyScalar(rate);
        vel.y = Math.max(vel.y, 2.2);
        if (up.y > 0.92 || autoFlipTimer <= 0) {
          autoFlipTimer = 0;
          smoothAlignUp(_worldUp, 0.35);
          angularVelocity.multiplyScalar(0.12);
        }
      } else if (explTumbleTimer > 0) {
        explTumbleTimer = Math.max(0, explTumbleTimer - dt);
        _flipAxis.set(explTumbleAxisX, 0.25, explTumbleAxisZ).normalize();
        angularVelocity.copy(_flipAxis).multiplyScalar(explTumbleRate);
        explTumbleRate *= Math.exp(-0.9 * dt);
      } else {
        const airPitchInput = !isAi && invertAirPitch ? -dodgePitchInput : dodgePitchInput;
        const wantsBackPitch = airPitchInput < -0.05;
        const canForwardPitch =
          airPitchInput > 0.05 &&
          (isAi ? forward.y > 0.14 : pos.y > 0.62 || airborneTime > 0.18 || forward.y > 0.16);
        const canPitch = flipTimer <= 0 && (!pitchLockedFromTakeoff || wantsBackPitch);
        let pitchCmd = canPitch
          ? wantsBackPitch || canForwardPitch
            ? airPitchInput
            : 0
          : 0;
        // Softly cap backward aerial tilt near vertical skyward (~80 deg) so player never flips onto back unintentionally
        if (pitchCmd < 0 && up.y < 0.16 && forward.y > 0.25) {
          pitchCmd = 0;
        }

        const useAltAirRoll = wantsDrift && !rollLKey && !rollRKey;
        const yawCmd = flipTimer <= 0 && !useAltAirRoll ? steerInput : 0;
        const rollKeyDir = (rollLKey ? 1 : 0) - (rollRKey ? 1 : 0);
        const rollCmd =
          flipTimer <= 0
            ? rollKeyDir !== 0
              ? -rollKeyDir
              : useAltAirRoll
                ? steerInput
                : 0
            : 0;

        const hasAirSteerInput =
          Math.abs(pitchCmd) > 0.05 || Math.abs(yawCmd) > 0.05 || Math.abs(rollCmd) > 0.05;

        if (flipTimer > 0) {
          angularVelocity.multiplyScalar(angDamp);
        } else if (hasAirSteerInput) {
          const effAirSense = isAi ? 1.0 : aerialSensitivity;
          const targetPitchVel = pitchCmd * PHYSICS_CONFIG.airPitchSpeed * carStats.airControlMul * effAirSense;
          const targetYawVel = yawCmd * PHYSICS_CONFIG.airYawSpeed * carStats.airControlMul * effAirSense;
          const targetRollVel = rollCmd * PHYSICS_CONFIG.airRollSpeed * carStats.airControlMul * effAirSense;
          _targetAngVel
            .set(0, 0, 0)
            .addScaledVector(left, targetPitchVel)
            .addScaledVector(up, targetYawVel)
            .addScaledVector(forward, targetRollVel);
          angularVelocity.lerp(_targetAngVel, angResp);
          // Prevent accidental turf nose-dive only within the first 0.14s at low altitude
          if (!isAi && !canForwardPitch) {
            const pitchAlongLeft = angularVelocity.dot(left);
            if (pitchAlongLeft > 0) {
              angularVelocity.addScaledVector(left, -pitchAlongLeft * (1 - Math.exp(-14.0 * dt)));
            }
          }
        } else {
          // Controls released in air: crisp angular damping, gentle auto-level only near landing
          angularVelocity.multiplyScalar(angDamp);
          if (!isAi && !boosting && up.y > -0.25 && _carSurf.heightAbove < 1.8) {
            _levelAxis.crossVectors(up, _worldUp);
            if (_levelAxis.lengthSq() < 1e-5 && up.y < 0) {
              _levelAxis.copy(forward);
            }
            angularVelocity.addScaledVector(_levelAxis, PHYSICS_CONFIG.autoLevelTorque * dt);
          }
        }
      }

      // Integrate angularVelocity cleanly without direct rotation/quaternion snapping
      const angSpeed = angularVelocity.length();
      if (angSpeed > 1e-5 && flipTimer <= 0) {
        _tmpAxis.copy(angularVelocity).divideScalar(angSpeed);
        _airQuat.setFromAxisAngle(_tmpAxis, angSpeed * dt);
        forward.applyQuaternion(_airQuat);
        up.applyQuaternion(_airQuat);
        left.applyQuaternion(_airQuat);
      }
      reorthogonalizeBasis();
      airPitchVel = angularVelocity.dot(left);
      airYawVel = angularVelocity.dot(up);
      airRollVel = angularVelocity.dot(forward);

      // Clamp downward velocity for 0.16s during directional dodge (preserving floor pop lift)
      if (dodgeHangTimer > 0) {
        dodgeHangTimer = Math.max(0, dodgeHangTimer - dt);
        if (vel.y < 0) vel.y = 0;
      } else {
        vel.y += PHYSICS_CONFIG.airCarGravity * airGravityScale * dt;
        if (boosting && forward.y > 0.12) {
          vel.y += PHYSICS_CONFIG.airBoostAntiGravity * forward.y * dt;
        }
      }
      pos.addScaledVector(vel, dt);

      // Advance 360° Air Dodge-Flip orientation BEFORE clamping bounds so rotated bumpers/roof NEVER clip into floor/walls
      if (flipTimer > 0) {
        flipTimer = Math.max(0, flipTimer - dt);
        const softStall =
          flipPitchDir !== 0 && flipProgress > 0.22 && flipProgress < 0.85 && throttleInput * flipPitchDir < -0.82;
        flipCancelled = false;
        const rateMul = softStall ? 0.38 : 1.0;
        flipProgress = Math.min(1, flipProgress + (dt / flipDuration) * rateMul);
        const p = flipProgress;
        const smoothP = p * p * (3 - 2 * p);
        const eased = THREE.MathUtils.lerp(p, smoothP, 0.35);
        const flipAngle = eased * Math.PI * 2;
        _flipAxis.set(flipPitchDir, 0, -flipRollDir);
        if (_flipAxis.lengthSq() < 0.01) _flipAxis.set(1, 0, 0);
        else _flipAxis.normalize();
        currFlipQuat.setFromAxisAngle(_flipAxis, flipAngle);

        const arcLift = Math.sin(Math.PI * eased);
        flipPivot.position.y = CAR_PIVOT_Y + arcLift * 0.14;

        if (flipTimer <= 0 || flipProgress >= 1) {
          if (flipCancelled || flipProgress < 0.96) {
            reorthogonalizeBasis();
            _basisMat.makeBasis(left, up, forward);
            _colQuat.setFromRotationMatrix(_basisMat).multiply(currFlipQuat);
            left.set(1, 0, 0).applyQuaternion(_colQuat);
            up.set(0, 1, 0).applyQuaternion(_colQuat);
            forward.set(0, 0, 1).applyQuaternion(_colQuat);
            reorthogonalizeBasis();
          }
          flipTimer = 0;
          flipProgress = 0;
          flipCancelled = false;
          angularVelocity.set(0, 0, 0);
          airPitchVel = 0;
          airYawVel = 0;
          airRollVel = 0;
          prevFlipQuat.identity();
          currFlipQuat.identity();
          flipPivot.position.y = CAR_PIVOT_Y;
        }
        flipPivot.quaternion.copy(currFlipQuat);
      } else {
        currFlipQuat.slerp(_flipQuat.identity(), 1 - Math.exp(-24 * dt));
        flipPivot.quaternion.copy(currFlipQuat);
        flipPivot.position.y = THREE.MathUtils.damp(flipPivot.position.y, CAR_PIVOT_Y, 24, dt);
      }

      clampCarToArenaBounds(false);
      sampleArenaSurface(pos.x, pos.y, pos.z, _carSurf);

      // Ceiling Landing / Contact
      const maxAirY = ARENA.CEILING_H - 0.04;
      if (pos.y >= maxAirY) {
        pos.y = maxAirY;
        if (up.y < -0.55 && vel.y >= 0 && vel.length() > 4.0 && jumpGraceTimer <= 0 && flipTimer <= 0) {
          onSurface = true;
          groundedWheels = 4;
          stickyActive = true;
          airJumpAvailable = true;
          leftGroundViaJump = false;
          canFlipTimer = FLIP_WINDOW_TIME;
          flipTimer = 0;
          dodgeHangTimer = 0;
          autoFlipTimer = 0;
          angularVelocity.set(0, 0, 0);
          _surfNormal.set(0, -1, 0);
          safeAlignUp(_surfNormal);
          vel.y = 0;
        } else if (vel.y > 0) {
          vel.y = 0;
        }
      }

      shadowMat.opacity = Math.max(0.12, 0.85 - Math.max(0, _carSurf.heightAbove) * 0.3);

      const rayTouch = groundedWheels >= 2 && jumpGraceTimer <= 0 && autoFlipTimer <= 0 && flipTimer <= 0;
      const surfaceTouching =
        jumpGraceTimer <= 0 &&
        flipTimer <= 0 &&
        (_carSurf.heightAbove <= 0.12 || clampHitSurface || rayTouch);
      if (surfaceTouching) {
        if (rayTouch && _avgWheelNormal.lengthSq() > 0.1) {
          _surfNormal.copy(_avgWheelNormal);
        } else if (_carSurf.heightAbove <= 0.12) {
          _surfNormal.set(_carSurf.nx, _carSurf.ny, _carSurf.nz);
        } else {
          _surfNormal.copy(_tmpContactN);
        }
        if (_surfNormal.lengthSq() < 1e-6) _surfNormal.set(0, 1, 0);
        else _surfNormal.normalize();

        const vDotN = vel.dot(_surfNormal);
        const uprightForSurface = up.dot(_surfNormal);
        const wallCarrySpeed = _surfNormal.y >= 0.25 || vel.length() >= 4.2 || boosting || vDotN < -1.0;

        if (wallCarrySpeed && (_surfNormal.y > 0.25 || uprightForSurface > 0.36) && uprightForSurface > 0.38) {
          // Smoothly attach to surface when landing from a small height so chassis never snaps abruptly
          if (_carSurf.heightAbove <= 0.28 && uprightForSurface > 0.62) {
            if (_carSurf.heightAbove <= 0.05) {
              pos.set(_carSurf.sx, _carSurf.sy, _carSurf.sz);
            } else {
              const landPull = Math.min(1, 38 * dt);
              pos.x = THREE.MathUtils.lerp(pos.x, _carSurf.sx, landPull);
              pos.y = THREE.MathUtils.lerp(pos.y, _carSurf.sy, landPull);
              pos.z = THREE.MathUtils.lerp(pos.z, _carSurf.sz, landPull);
              if (!_carSurf.onWallOrCove && pos.y < _carSurf.sy) {
                pos.y = _carSurf.sy;
              }
            }
          }
          onSurface = true;
          groundedWheels = 4;
          stickyActive = true;
          airJumpAvailable = true;
          leftGroundViaJump = false;
          canFlipTimer = FLIP_WINDOW_TIME;
          airborneTime = 0;
          pitchLockedFromTakeoff = false;
          takeoffPitchBlockSign = 0;
          dodgeHangTimer = 0;
          autoFlipTimer = 0;
          angularVelocity.set(0, 0, 0);
          airPitchVel = 0;
          airYawVel = 0;
          airRollVel = 0;
          currFlipQuat.identity();
          flipPivot.quaternion.identity();
          flipPivot.position.y = CAR_PIVOT_Y;

          safeAlignUp(_surfNormal);

          if (vDotN < 0) {
            const impactDown = Math.max(0, -vDotN);
            const dip = Math.min(PHYSICS_CONFIG.landingVisualDip, impactDown * 0.011);
            chassisBounceY = Math.min(chassisBounceY, -dip);
            chassisBounceVel = -Math.min(2.2, impactDown * 0.16);
            chassisImpactPitch += Math.min(1.4, impactDown * 0.07);
            vel.addScaledVector(_surfNormal, -vDotN); // Zero normal velocity cleanly: no rebound jitter
            if (impactDown > 1.8) {
              options?.onLand?.(impactDown);
            }
          }
          clampCarToArenaBounds(true);
          shadowMat.opacity = 0.85;
        } else {
          // Landed on side/bumper/roof against floor or wall: damped cleanly via angularVelocity
          if (vDotN < 0) {
            const impactSpd = -vDotN;
            vel.addScaledVector(_surfNormal, impactSpd);
            if (impactSpd > 2.2) {
              const rRate = -(left.dot(_surfNormal)) * Math.min(3.4, impactSpd * 0.32);
              angularVelocity.addScaledVector(forward, rRate);
              if (isAi) {
                const pRate = (forward.dot(_surfNormal)) * Math.min(2.8, impactSpd * 0.28);
                angularVelocity.addScaledVector(left, pRate);
              }
            }
          }
          if (_surfNormal.y > 0.7) {
            const roofDrag = Math.exp(-3.8 * dt);
            vel.x *= roofDrag;
            vel.z *= roofDrag;
            const standingOnEnd = Math.abs(forward.y) > 0.42 && Math.abs(up.y) < 0.6;
            if (explTumbleTimer <= 0 && autoFlipTimer <= 0 && (up.y > -0.58 || standingOnEnd)) {
              const tipRate = standingOnEnd || up.y > -0.1 ? 14.0 : 6.4;
              _levelAxis.crossVectors(up, _worldUp);
              angularVelocity.addScaledVector(_levelAxis, tipRate * dt * 2.2);
              angularVelocity.multiplyScalar(Math.exp(-5.0 * dt));
            }
          }
          clampCarToArenaBounds(true);
        }
      }

      // Gentle progressive auto-upright assist if car gets stuck upside-down or wedged on its side
      if (
        !onSurface &&
        pos.y < 1.6 &&
        vel.lengthSq() < 24 &&
        flipTimer <= 0 &&
        autoFlipTimer <= 0 &&
        explTumbleTimer <= 0
      ) {
        sampleArenaSurface(pos.x, pos.y, pos.z, _carSurf);
        const surfUpDot = up.x * _carSurf.nx + up.y * _carSurf.ny + up.z * _carSurf.nz;
        if (_carSurf.heightAbove < 0.78 && _carSurf.ny > 0.65 && surfUpDot < 0.62) {
          stuckUprightTimer += dt;
          if (stuckUprightTimer >= 0.48) {
            vel.y = Math.max(vel.y, 1.35);
            pos.y = Math.max(pos.y, 0.28);
            _levelAxis.crossVectors(up, _worldUp);
            if (_levelAxis.lengthSq() < 1e-4) {
              _levelAxis.copy(forward);
            } else {
              _levelAxis.normalize();
            }
            angularVelocity.addScaledVector(_levelAxis, 9.5 * dt);
            const angSp = angularVelocity.length();
            if (angSp > 4.4) {
              angularVelocity.multiplyScalar(4.4 / angSp);
            }
          }
        } else {
          stuckUprightTimer = Math.max(0, stuckUprightTimer - dt * 2.0);
        }
      } else {
        stuckUprightTimer = Math.max(0, stuckUprightTimer - dt * 2.0);
      }
    }

    // Settle flipPivot cleanly if still blending back on ground/air
    if (!onSurface && flipTimer <= 0 && currFlipQuat.w < 0.9999) {
      currFlipQuat.slerp(_flipQuat.identity(), 1 - Math.exp(-24 * dt));
      flipPivot.quaternion.copy(currFlipQuat);
      flipPivot.position.y = THREE.MathUtils.damp(flipPivot.position.y, CAR_PIVOT_Y, 24, dt);
    } else if (onSurface && flipTimer <= 0) {
      currFlipQuat.identity();
      flipPivot.quaternion.identity();
      flipPivot.position.y = CAR_PIVOT_Y;
    }

    speed = vel.dot(forward);
    syncRootTransform();

    const reversing = speed < -0.35 || (throttleInput < -0.1 && speed <= 0.2);
    visThrottleInput = throttleInput;
    visBoosting = boosting;
    visBrakingOn = isActiveBraking;
    visDrifting = drifting;
    visReversing = reversing;
    visIsGaragePreviewBoost = isGaragePreviewBoost;
    visNormalMaxSpeed = normalMaxSpeed;

    _hudOut.speedKmh = Math.round(Math.abs(speed) * 3.6);
    _hudOut.braking = isActiveBraking;
    _hudOut.drifting = drifting;
    _hudOut.reversing = reversing;
    _hudOut.headlightsOn = headlightsOn;
    _hudOut.boost = Math.round(boost * 10) / 10;
    _hudOut.boosting = boosting;
    _hudOut.supersonic = isSupersonic || Math.abs(speed) >= PHYSICS_CONFIG.supersonicThreshold;
    _hudOut.airborne = !onSurface;
    _hudOut.flipping = flipTimer > 0;
    _hudOut.demolished = false;
    _hudOut.respawnSec = 0;
    return _hudOut;
  };

  const updateVisuals = (dt: number) => {
    if (!Number.isFinite(dt) || dt <= 0) return;

    const isNokiaQ = currentQuality === 'nokia';
    const isLowQ = currentQuality === 'low' || isNokiaQ;

    if (!demolished) {
      // Critically-Damped Spring Suspension Compression (single-step on Nokia, sub-stepped on higher tiers)
      if (isNokiaQ) {
        const sDt = Math.min(dt, 0.033);
        chassisBounceVel += (-180.0 * chassisBounceY - 26.8 * chassisBounceVel) * sDt;
        chassisBounceY = THREE.MathUtils.clamp(
          chassisBounceY + chassisBounceVel * sDt,
          -PHYSICS_CONFIG.landingVisualDip,
          0.035
        );
      } else {
        let remSpringDt = Math.min(dt, 0.06);
        while (remSpringDt > 1e-5) {
          const sDt = Math.min(remSpringDt, 1 / 90);
          chassisBounceVel += (-180.0 * chassisBounceY - 26.8 * chassisBounceVel) * sDt;
          chassisBounceY = THREE.MathUtils.clamp(
            chassisBounceY + chassisBounceVel * sDt,
            -PHYSICS_CONFIG.landingVisualDip,
            0.035
          );
          remSpringDt -= sDt;
        }
      }
      if (Math.abs(chassisBounceY) < 0.0005 && Math.abs(chassisBounceVel) < 0.01) {
        chassisBounceY = 0;
        chassisBounceVel = 0;
      }
      chassisImpactPitch *= Math.exp(-10.5 * dt);

      suspClock += dt;
      const accelPitch =
        flipTimer > 0
          ? 0
          : visBrakingOn && speed > 0.5
            ? 0.052
            : visBoosting
              ? -0.056
              : visThrottleInput > 0.1
                ? -0.034 * visThrottleInput
                : 0;
      const lowComRollScale = 1 + PHYSICS_CONFIG.centerOfMassYOffset * 3.5;
      const targetRoll =
        flipTimer > 0 ? 0 : -steerAngle * (speed / visNormalMaxSpeed) * 0.12 * Math.max(0.35, lowComRollScale);
      pitchAngle = THREE.MathUtils.damp(pitchAngle, accelPitch, 11.0, dt);
      rollAngle = THREE.MathUtils.damp(rollAngle, targetRoll, 14.0, dt);
      chassisGroup.rotation.set(pitchAngle + chassisImpactPitch * 0.055, 0, rollAngle);
      chassisGroup.position.y = -CAR_PIVOT_Y + chassisBounceY;

      // Wheel Articulation (keep wheels stationary during Garage boost preview)
      const effectiveWheelSpeed = visIsGaragePreviewBoost ? 0 : speed;
      updateWheelMotion(steerAngle, effectiveWheelSpeed, dt);

      // Rear Red Brake/Stop Lights & Reverse Lights
      const targetBrakeEmissive = visBrakingOn ? 6.2 : 1.35;
      brakeLightMat.emissiveIntensity = THREE.MathUtils.damp(
        brakeLightMat.emissiveIntensity,
        targetBrakeEmissive,
        18,
        dt
      );
      reverseLightMat.emissiveIntensity = THREE.MathUtils.damp(
        reverseLightMat.emissiveIntensity,
        visReversing ? 3.5 : 0.0,
        16,
        dt
      );
    }

    // Rocket Thruster Glow + Volumetric Multi-Layer Nitro Fire
    const pal = BOOST_PALETTES[activeCustom.boostColor];
    boostClock += dt;

    // Lightweight cosmetic animations (propeller spin, floating halo bob, ultra-optimized flag flutter)
    if (topperSys && topperSys.root.visible) {
      const tStyle = activeCustom.topperStyle ?? 'none';
      if (tStyle === 'propeller') {
        topperSys.propellerRotor.rotation.y += dt * (7.5 + Math.abs(speed) * 0.65);
      } else if (tStyle === 'halo') {
        topperSys.haloRing.position.y = 0.29 + Math.sin(boostClock * 3.2) * 0.032;
        topperSys.haloRing.rotation.y += dt * 1.1;
      }
    }
    if (antennaSys && antennaSys.root.visible) {
      const isLowFlagQ = currentQuality === 'nokia' || currentQuality === 'low';
      antennaSys.update(dt, demolished ? 0 : speed, steerAngle, isLowFlagQ);
    }
    const activeBoostingNow = !demolished && visBoosting;
    boostVisual = THREE.MathUtils.damp(boostVisual, activeBoostingNow ? 1 : 0, activeBoostingNow ? 26 : 14, dt);

    const thrusterGlow = activeBoostingNow
      ? 5.5 + Math.sin(boostClock * 48) * 1.1
      : !demolished && visThrottleInput > 0.1
        ? 1.5 + (speed / visNormalMaxSpeed) * 2.0
        : 0.5;
    thrusterMat.emissiveIntensity = THREE.MathUtils.damp(
      thrusterMat.emissiveIntensity,
      thrusterGlow,
      12,
      dt
    );

    flameUniforms.uTime.value = boostClock;
    flameUniforms.uBoost.value = boostVisual;

    const allowShockRings = currentQuality === 'high' || currentQuality === 'ultra';
    const showFlame = boostVisual > 0.02;
    if (showFlame || flameMeshes[0]?.visible) {
      const flicker = 0.92 + Math.sin(boostClock * 64) * 0.1 + Math.cos(boostClock * 93) * 0.06;
      const flameScaleZ = (0.35 + boostVisual * 0.68) * flicker;
      const flameScaleXY = 0.62 + boostVisual * 0.34;
      for (let i = 0; i < flameMeshes.length; i++) {
        flameMeshes[i].visible = showFlame;
        flameMeshes[i].scale.set(flameScaleXY, flameScaleXY, flameScaleZ);
        midFlameMeshes[i].visible = showFlame && !isLowQ;
        midFlameMeshes[i].scale.set(flameScaleXY * 0.92, flameScaleXY * 0.92, flameScaleZ * 0.9);
        innerFlameMeshes[i].visible = showFlame && !isLowQ;
        innerFlameMeshes[i].scale.set(flameScaleXY * 0.85, flameScaleXY * 0.85, flameScaleZ * 0.85);
      }
      midFlameMat.opacity = boostVisual * 0.54;
      innerFlameMat.opacity = boostVisual * 0.74;
      if (allowShockRings || shockRings[0]?.mesh.visible) {
        shockRingMat.opacity = boostVisual * 0.5;
        for (const sr of shockRings) {
          const showRing = showFlame && allowShockRings;
          sr.mesh.visible = showRing;
          if (showRing) {
            const phase = (boostClock * 4.4 + sr.phaseOffset) % 1;
            sr.mesh.position.z = -0.2 - phase * 1.2 * flameScaleZ;
            const ringScale = (0.55 + phase * 0.75) * (1 - phase * 0.55) * boostVisual;
            sr.mesh.scale.setScalar(Math.max(0.05, ringScale));
          }
        }
      }
    }

    const allowBoostTrail = !isNokiaQ;
    if (allowBoostTrail && activeBoostingNow) {
      const emitStep =
        currentQuality === 'low'
          ? 0.052
          : currentQuality === 'medium'
            ? 0.038
            : currentQuality === 'ultra'
              ? 0.024
              : 0.028;
      const trailSides = [-1, 1];
      trailEmitAcc += dt;
      while (trailEmitAcc >= emitStep) {
        trailEmitAcc -= emitStep;
        for (const sideSign of trailSides) {
          const idx = trailCursor;
          trailCursor = (trailCursor + 1) % TRAIL_COUNT;

          const lx = sideSign * exhaustLocalX;
          const ly = exhaustLocalY + chassisBounceY;
          const lz = exhaustLocalZ - 0.05;
          _exWorld.set(
            pos.x + left.x * lx + up.x * ly + forward.x * lz,
            pos.y + left.y * lx + up.y * ly + forward.y * lz,
            pos.z + left.z * lx + up.z * ly + forward.z * lz
          );

          trPx[idx] = _exWorld.x + (Math.random() - 0.5) * 0.04;
          trPy[idx] = Math.max(0.05, _exWorld.y + (Math.random() - 0.5) * 0.04);
          trPz[idx] = _exWorld.z + (Math.random() - 0.5) * 0.04;

          const backSpd = 3.2 + Math.random() * 2.8;
          const liftSpd = 0.25 + Math.random() * 0.7;
          const jitter = (Math.random() - 0.5) * 0.75;
          trVx[idx] = -forward.x * backSpd + up.x * liftSpd + left.x * jitter;
          trVy[idx] = -forward.y * backSpd + up.y * liftSpd + left.y * jitter;
          trVz[idx] = -forward.z * backSpd + up.z * liftSpd + left.z * jitter;

          trMaxLife[idx] = 0.22 + Math.random() * 0.12;
          trLife[idx] = trMaxLife[idx];
          trSize[idx] = 0.62 + Math.random() * 0.42;
          if (!trActive[idx]) {
            trActive[idx] = 1;
            trailActiveCount++;
          }
        }
      }
    } else {
      trailEmitAcc = 0;
    }

    if (allowBoostTrail && trailActiveCount > 0) {
      let trailDirty = false;
      for (let i = 0; i < TRAIL_COUNT; i++) {
        if (!trActive[i]) continue;
        trailDirty = true;
        trLife[i] -= dt;
        if (trLife[i] <= 0) {
          trLife[i] = 0;
          trActive[i] = 0;
          trailActiveCount = Math.max(0, trailActiveCount - 1);
          _trailDummy.position.set(0, -20, 0);
          _trailDummy.scale.setScalar(0.001);
          _trailDummy.updateMatrix();
          trailInst.setMatrixAt(i, _trailDummy.matrix);
          continue;
        }

        const ageNorm = 1 - trLife[i] / trMaxLife[i];
        const dragP = Math.exp(-3.4 * dt);
        trVx[i] *= dragP;
        trVz[i] *= dragP;
        trVy[i] += 1.0 * dt;

        trPx[i] += trVx[i] * dt;
        trPy[i] = Math.max(0.05, trPy[i] + trVy[i] * dt);
        trPz[i] += trVz[i] * dt;

        const s =
          trSize[i] *
          (ageNorm < 0.2 ? 0.65 + ageNorm * 1.4 : 0.95 * (1 - (ageNorm - 0.2) / 0.8));
        _trailDummy.position.set(trPx[i], trPy[i], trPz[i]);
        _trailDummy.rotation.set(ageNorm * 4 + i, ageNorm * 3.5, 0);
        _trailDummy.scale.setScalar(Math.max(0.001, s));
        _trailDummy.updateMatrix();
        trailInst.setMatrixAt(i, _trailDummy.matrix);

        if (ageNorm < 0.35) {
          _trailColor.copy(pal.core).lerp(pal.mid, ageNorm / 0.35);
        } else {
          _trailColor.copy(pal.mid).lerp(pal.outer, (ageNorm - 0.35) / 0.65);
        }
        trailInst.setColorAt(i, _trailColor);
      }
      if (trailDirty) {
        trailInst.instanceMatrix.needsUpdate = true;
        if (trailInst.instanceColor) trailInst.instanceColor.needsUpdate = true;
      }
    }

    // Custom Exhaust Smoke & Tire Smoke + Skidmarks (disabled on 'low' and 'nokia')
    const allowSmoke = !isLowQ;
    const allowTireSkids = !isLowQ;
    const smokeIntensity = Math.max(0, Math.min(3, activeCustom.exhaustSmokeIntensity ?? 2));
    const exStyleNow = activeCustom.exhaustStyle ?? 'dual';
    if (allowSmoke) {
      smokeUniforms.uOpacity.value = THREE.MathUtils.clamp(0.05 + (smokeIntensity / 3) * 0.13, 0.04, 0.18);
    }

    const emitExhaustSmoke =
      allowSmoke &&
      smokeIntensity > 0.05 &&
      !demolished &&
      ((!isAi && currentQuality !== 'medium') || activeBoostingNow || currentQuality === 'ultra');

    if (emitExhaustSmoke) {
      const throttleMag = Math.max(Math.abs(visThrottleInput), activeBoostingNow ? 1.0 : 0.35);
      const qSmokeScale = currentQuality === 'medium' ? 1.75 : currentQuality === 'ultra' ? 0.95 : 1.15;
      const smokeInterval =
        ((0.082 * qSmokeScale) /
          (0.45 + smokeIntensity * 0.50) /
          (0.65 + throttleMag * 0.70));
      smokeEmitAcc += dt;
      const nozzleOffsets =
        exStyleNow === 'center_hex'
          ? [0]
          : exStyleNow === 'quad'
            ? [-1.32, -0.82, 0.82, 1.32]
            : [-1, 1];
      const styleSizeMul =
        exStyleNow === 'twin_titan'
          ? 1.14
          : exStyleNow === 'center_hex'
            ? 1.10
            : exStyleNow === 'quad'
              ? 0.76
              : 1.0;

      while (smokeEmitAcc >= smokeInterval) {
        smokeEmitAcc -= smokeInterval;
        for (const sideMul of nozzleOffsets) {
          const idx = smokeCursor;
          smokeCursor = (smokeCursor + 1) % SMOKE_COUNT;
          const lx = sideMul * exhaustLocalX;
          const ly = exhaustLocalY + chassisBounceY;
          const lz = exhaustLocalZ - 0.14;
          _exWorld.set(
            pos.x + left.x * lx + up.x * ly + forward.x * lz,
            pos.y + left.y * lx + up.y * ly + forward.y * lz,
            pos.z + left.z * lx + up.z * ly + forward.z * lz
          );
          smPx[idx] = _exWorld.x + (Math.random() - 0.5) * 0.04;
          smPy[idx] = Math.max(0.08, _exWorld.y + (Math.random() - 0.5) * 0.04);
          smPz[idx] = _exWorld.z + (Math.random() - 0.5) * 0.04;
          const backS = (1.6 + throttleMag * 2.0 + Math.random() * 0.8) * (0.72 + smokeIntensity * 0.14);
          const sideOut =
            exStyleNow === 'side_burner' ? Math.sign(sideMul) * (1.1 + smokeIntensity * 0.2) : 0;
          smVx[idx] = -forward.x * backS + left.x * sideOut + vel.x * 0.20 + (Math.random() - 0.5) * 0.35;
          smVy[idx] = 0.16 + smokeIntensity * 0.05 + Math.random() * 0.16;
          smVz[idx] = -forward.z * backS + left.z * sideOut + vel.z * 0.20 + (Math.random() - 0.5) * 0.35;
          smMaxLife[idx] = (0.28 + smokeIntensity * 0.08) * (exStyleNow === 'twin_titan' ? 1.12 : 1.0);
          smLife[idx] = smMaxLife[idx];
          smSize[idx] = (0.18 + smokeIntensity * 0.11) * styleSizeMul * (activeBoostingNow ? 1.12 : 1.0);
          smKind[idx] = 0;
          if (!smActive[idx]) {
            smActive[idx] = 1;
            smokeActiveCount++;
          }
        }
      }
    } else {
      smokeEmitAcc = 0;
    }

    const tireSmokeActive =
      !demolished && allowTireSkids && onSurface && up.y > 0.6 && (visBrakingOn || visDrifting) && Math.abs(speed) > 4.2;
    if (tireSmokeActive) {
      tireSmokeEmitAcc += dt;
      const tStep = currentQuality === 'ultra' ? 0.085 : currentQuality === 'medium' ? 0.14 : 0.10;
      while (tireSmokeEmitAcc >= tStep) {
        tireSmokeEmitAcc -= tStep;
        for (const sideSign of [-1, 1]) {
          const idx = smokeCursor;
          smokeCursor = (smokeCursor + 1) % SMOKE_COUNT;
          const wx = sideSign * 0.54 * ENTITY_SCALE;
          const wz = -0.42 * ENTITY_SCALE;
          smPx[idx] = pos.x + left.x * wx + forward.x * wz;
          smPy[idx] = Math.max(0.08, pos.y + 0.10);
          smPz[idx] = pos.z + left.z * wx + forward.z * wz;
          smVx[idx] = vel.x * 0.12 + (Math.random() - 0.5) * 0.65;
          smVy[idx] = 0.22 + Math.random() * 0.20;
          smVz[idx] = vel.z * 0.12 + (Math.random() - 0.5) * 0.65;
          smMaxLife[idx] = 0.34;
          smLife[idx] = 0.34;
          smSize[idx] = 0.34 + Math.random() * 0.16;
          smKind[idx] = 1;
          if (!smActive[idx]) {
            smActive[idx] = 1;
            smokeActiveCount++;
          }
        }
      }

      skidEmitAcc += dt;
      const skidStep = currentQuality === 'medium' ? 0.072 : 0.036;
      if (skidEmitAcc >= skidStep) {
        skidEmitAcc = 0;
        const headingYaw = Math.atan2(forward.x, forward.z);
        for (const sideSign of [-1, 1]) {
          const sIdx = skidCursor;
          skidCursor = (skidCursor + 1) % SKID_COUNT;
          const wx = sideSign * 0.52 * ENTITY_SCALE;
          const wz = -0.42 * ENTITY_SCALE;
          skPx[sIdx] = pos.x + left.x * wx + forward.x * wz;
          skPy[sIdx] = Math.max(0.022, pos.y + 0.022);
          skPz[sIdx] = pos.z + left.z * wx + forward.z * wz;
          skYaw[sIdx] = headingYaw;
          skMaxLife[sIdx] = currentQuality === 'ultra' ? 4.2 : 2.6;
          skLife[sIdx] = skMaxLife[sIdx];
          if (!skActive[sIdx]) {
            skActive[sIdx] = 1;
            skidActiveCount++;
          }
        }
      }
    } else {
      tireSmokeEmitAcc = 0;
      skidEmitAcc = 0;
    }

    stepSmokeAndSkidDecay(dt, allowSmoke, allowTireSkids);

    if (!isLowQ) {
      stepFlipParticles(dt, activeCustom.boostColor);
    }
    trailInst.visible = trailActiveCount > 0;
    flipPartInst.visible = !isLowQ && flipActiveCount > 0;
    smokeInst.visible = !isLowQ && smokeActiveCount > 0;
    skidInst.visible = !isLowQ && skidActiveCount > 0;
  };

  return {
    group: root,
    fxGroup,
    setHeadlights,
    getHeadlights: () => headlightsOn,
    getBoost: () => boost,
    addBoost(amount: number) {
      boost = Math.min(100, boost + amount);
    },
    setKeyBindings(bindings: KeyBindings) {
      activeBindings = { ...bindings };
    },
    setCustomization(custom: CarCustomization) {
      activeCustom = { ...custom };
      cachedCarPhysics = getCarCatalogItem(activeCustom.model).physics;
      applyCustomizationMaterials();
    },
    setIsBotSlot(isBot: boolean) {
      if (isAi === isBot) return;
      isAi = isBot;
      const enableDetailMaps = currentQuality === 'high' || currentQuality === 'ultra';
      const transparentGlass = enableDetailMaps && !isAi;
      if (glassMat.transparent !== transparentGlass) {
        glassMat.transparent = transparentGlass;
        glassMat.opacity = transparentGlass ? 0.48 : 1.0;
        glassMat.depthWrite = !transparentGlass;
        glassMat.needsUpdate = true;
      }
      applyCustomizationMaterials();
    },
    setCrowdLod(enabled: boolean) {
      const isLowQ = currentQuality === 'low' || currentQuality === 'nokia';
      const cast = !isLowQ && !enabled;
      for (const m of shadowCasterMeshes) {
        m.castShadow = cast;
      }
      if (enabled) {
        smokeInst.visible = false;
        skidInst.visible = false;
        flipPartInst.visible = false;
        for (const r of flipBurstRings) r.mesh.visible = false;
        if (glassMat.transparent) {
          glassMat.transparent = false;
          glassMat.opacity = 1.0;
          glassMat.depthWrite = true;
          glassMat.needsUpdate = true;
        }
      } else {
        const enableDetailMaps = currentQuality === 'high' || currentQuality === 'ultra';
        const transparentGlass = enableDetailMaps && !isAi;
        if (glassMat.transparent !== transparentGlass) {
          glassMat.transparent = transparentGlass;
          glassMat.opacity = transparentGlass ? 0.48 : 1.0;
          glassMat.depthWrite = !transparentGlass;
          glassMat.needsUpdate = true;
        }
      }
    },
    setQuality(quality: QualityPresetId) {
      currentQuality = quality;
      const isNokiaQ = quality === 'nokia';
      const isLowQ = quality === 'low' || isNokiaQ;
      const isHigh = quality === 'high';
      const isUltra = quality === 'ultra';
      const enableDetailMaps = isHigh || isUltra;
      const cast = !isLowQ;
      for (const m of shadowCasterMeshes) {
        m.castShadow = cast;
      }
      if (isLowQ) {
        clearSmokeAndSkids();
        clearFlipParticles();
      }
      trailInst.visible = !isNokiaQ && trailActiveCount > 0;
      flipPartInst.visible = !isLowQ && flipActiveCount > 0;
      if (isLowQ) {
        for (const r of flipBurstRings) r.mesh.visible = false;
      }
      smokeInst.visible = !isLowQ && smokeActiveCount > 0;
      skidInst.visible = !isLowQ && skidActiveCount > 0;

      // Make windshield opaque dark gloss on nokia/low/medium and AI bots to eliminate transparent car sorting & refraction cost
      const transparentGlass = enableDetailMaps && !isAi;
      glassMat.transparent = transparentGlass;
      glassMat.opacity = transparentGlass ? 0.48 : 1.0;
      glassMat.depthWrite = !transparentGlass;
      glassMat.needsUpdate = true;

      tireMat.bumpScale = isUltra ? 0.04 : 0.032;
      const nextTireBump = enableDetailMaps ? tireTex.bumpMap : null;
      if (tireMat.bumpMap !== nextTireBump) {
        tireMat.bumpMap = nextTireBump;
        tireMat.needsUpdate = true;
      }
      const nextPaintBump = enableDetailMaps ? autoTex.paintFlakeBumpMap : null;
      if (paintMat.bumpMap !== nextPaintBump) {
        paintMat.bumpMap = nextPaintBump;
        paintMat.needsUpdate = true;
      }
      const nextCarbonBump = enableDetailMaps ? autoTex.carbonBumpMap : null;
      if (carbonMat.bumpMap !== nextCarbonBump) {
        carbonMat.bumpMap = nextCarbonBump;
        carbonMat.needsUpdate = true;
      }
      const nextGrilleBump = enableDetailMaps ? autoTex.grilleBumpMap : null;
      if (grilleMat.bumpMap !== nextGrilleBump) {
        grilleMat.bumpMap = nextGrilleBump;
        grilleMat.needsUpdate = true;
      }
      const nextRotorBump = enableDetailMaps ? autoTex.rotorBumpMap : null;
      if (rotorMat.bumpMap !== nextRotorBump) {
        rotorMat.bumpMap = nextRotorBump;
        rotorMat.needsUpdate = true;
      }
      applyCustomizationMaterials();
      applyChassisVisibility();
    },
    setDefaultPlateText(text: string) {
      fallbackPlateText = text.trim();
      refreshPlateTexture();
    },
    setKeyInput(code: string, pressed: boolean) {
      if (pressed) {
        if (code === activeBindings.jump && !keys.has(code)) {
          jumpEdgeLatched = true;
        }
        keys.add(code);
      } else {
        keys.delete(code);
      }
    },
    clearInputs() {
      keys.clear();
      jumpEdgeLatched = false;
      virtualInput.throttle = 0;
      virtualInput.steer = 0;
      virtualInput.dodgePitch = undefined;
      virtualInput.jump = false;
      virtualInput.boost = false;
      virtualInput.drift = false;
      virtualInput.rollLeft = false;
      virtualInput.rollRight = false;
    },
    setVirtualInput(input: Partial<VirtualCarInput>) {
      if (input.throttle !== undefined) virtualInput.throttle = input.throttle;
      if (input.steer !== undefined) virtualInput.steer = input.steer;
      if ('dodgePitch' in input) virtualInput.dodgePitch = input.dodgePitch;
      if (input.jump !== undefined) {
        if (input.jump && !virtualInput.jump) {
          jumpEdgeLatched = true;
        }
        virtualInput.jump = input.jump;
      }
      if (input.boost !== undefined) virtualInput.boost = input.boost;
      if (input.drift !== undefined) virtualInput.drift = input.drift;
      if (input.rollLeft !== undefined) virtualInput.rollLeft = input.rollLeft;
      if (input.rollRight !== undefined) virtualInput.rollRight = input.rollRight;
    },
    setSpawnPose(x: number, y: number, z: number, fwdX: number, fwdY: number, fwdZ: number) {
      spawnX = x;
      spawnY = y;
      spawnZ = z;
      const len = Math.hypot(fwdX, fwdY, fwdZ) || 1;
      spawnFwdX = fwdX / len;
      spawnFwdY = fwdY / len;
      spawnFwdZ = fwdZ / len;
    },
    setUpsideDownPose(x: number, z: number, fwdX: number, fwdY: number, fwdZ: number) {
      spawnX = x;
      spawnY = 0;
      spawnZ = z;
      const len = Math.hypot(fwdX, fwdY, fwdZ) || 1;
      spawnFwdX = fwdX / len;
      spawnFwdY = fwdY / len;
      spawnFwdZ = fwdZ / len;
      reset();
      pos.set(x, 0.44, z);
      forward.set(spawnFwdX, spawnFwdY, spawnFwdZ).normalize();
      up.set(0, -1, 0);
      left.crossVectors(up, forward).normalize();
      onSurface = false;
      groundedWheels = 0;
      stickyActive = false;
      airJumpAvailable = false;
      leftGroundViaJump = false;
      syncRootTransform();
      prevRootPos.copy(currRootPos);
      prevRootQuat.copy(currRootQuat);
    },
    reset,
    snapshotPrevState,
    applyRenderInterpolation,
    update,
    updateVisuals,
    setFxWarmup(warming: boolean) {
      if (flameMeshes[0]) flameMeshes[0].visible = warming;
      if (midFlameMeshes[0]) midFlameMeshes[0].visible = warming;
      if (innerFlameMeshes[0]) innerFlameMeshes[0].visible = warming;
      if (shockRings[0]) shockRings[0].mesh.visible = warming;
      if (flipBurstRings[0]) flipBurstRings[0].mesh.visible = warming && currentQuality !== 'nokia' && currentQuality !== 'low';
    },
    getPose(outPos: THREE.Vector3, outForward: THREE.Vector3, outUp?: THREE.Vector3) {
      outPos.copy(pos);
      outForward.copy(forward);
      if (outUp) outUp.copy(up);
    },
    getVelocity(outVel: THREE.Vector3) {
      outVel.copy(vel);
    },
    getSimPose(outPos: THREE.Vector3, outQuat: THREE.Quaternion, outVel: THREE.Vector3) {
      outPos.copy(pos);
      outQuat.copy(currRootQuat);
      outVel.copy(vel);
    },
    getCollisionState(out: CarCollisionState) {
      out.x = pos.x;
      out.y = pos.y;
      out.z = pos.z;
      const isTiltedFlip = flipTimer > 0 || currFlipQuat.w < 0.9999;
      if (isTiltedFlip) {
        reorthogonalizeBasis();
        _basisMat.makeBasis(left, up, forward);
        _colQuat.setFromRotationMatrix(_basisMat).multiply(currFlipQuat);
        _effLeft.set(1, 0, 0).applyQuaternion(_colQuat);
        _effUp.set(0, 1, 0).applyQuaternion(_colQuat);
        _effFwd.set(0, 0, 1).applyQuaternion(_colQuat);
        out.lx = _effLeft.x;
        out.ly = _effLeft.y;
        out.lz = _effLeft.z;
        out.ux = _effUp.x;
        out.uy = _effUp.y;
        out.uz = _effUp.z;
        out.fx = _effFwd.x;
        out.fy = _effFwd.y;
        out.fz = _effFwd.z;
      } else {
        out.lx = left.x;
        out.ly = left.y;
        out.lz = left.z;
        out.ux = up.x;
        out.uy = up.y;
        out.uz = up.z;
        out.fx = forward.x;
        out.fy = forward.y;
        out.fz = forward.z;
      }
      out.flipArcY = 0.24 + (flipPivot.position.y - CAR_PIVOT_Y);
      out.vx = vel.x;
      out.vy = vel.y;
      out.vz = vel.z;
      out.speed = speed;
      out.supersonicTime = supersonicTime;
      out.isFlipping = flipTimer > 0 || flipPowerTimer > 0;
      out.isJumping = !onSurface && flipTimer <= 0 && flipPowerTimer <= 0 && (jumpGraceTimer > 0 || vel.y > 1.8);
      out.dodgeDirX = dodgeDirX;
      out.dodgeDirY = dodgeDirY;
      out.dodgeDirZ = dodgeDirZ;
      out.isBoosting = boostVisual > 0.35;
      out.demolished = demolished;
      const stats = cachedCarPhysics;
      out.hitPowerMul = stats.hitPowerMul;
      out.hitboxHalfW = stats.hitboxHalfW;
      out.hitboxHalfL = stats.hitboxHalfL;
      out.hitboxHalfH = stats.hitboxHalfH;
    },
    demolish(respawnX: number, respawnZ: number) {
      demolished = true;
      respawnTimer = 3.0;
      pendingRespawnX = respawnX;
      pendingRespawnZ = respawnZ;
      root.visible = false;
      vel.set(0, 0, 0);
      speed = 0;
      isSupersonic = false;
      supersonicTime = 0;
      clearTrail();
    },
    isDemolished: () => demolished,
    writeReplayPose(out: ReplayCarPose) {
      out.x = pos.x;
      out.y = pos.y;
      out.z = pos.z;
      out.rx = currRootQuat.x;
      out.ry = currRootQuat.y;
      out.rz = currRootQuat.z;
      out.rw = currRootQuat.w;
      out.fx = currFlipQuat.x;
      out.fy = currFlipQuat.y;
      out.fz = currFlipQuat.z;
      out.fw = currFlipQuat.w;
      out.fpy = flipPivot.position.y;
      out.boost = demolished ? 0 : boostVisual;
      out.speed = demolished ? 0 : speed;
      out.steer = steerAngle;
      out.demo = demolished;
    },
    clearTrail,
    applyReplayPose(pose: ReplayCarPose, dt: number) {
      const wasDemo = demolished;
      demolished = pose.demo;
      if (pose.demo) {
        if (!wasDemo) clearTrail();
        root.visible = false;
        for (let i = 0; i < flameMeshes.length; i++) {
          flameMeshes[i].visible = false;
          midFlameMeshes[i].visible = false;
          innerFlameMeshes[i].visible = false;
        }
        for (const sr of shockRings) sr.mesh.visible = false;
        shadowMat.opacity = 0;
        return;
      }
      const jumpSq =
        (pose.x - pos.x) ** 2 +
        (pose.y - pos.y) ** 2 +
        (pose.z - pos.z) ** 2;
      if (jumpSq > 16 || wasDemo) clearTrail();
      root.visible = true;
      pos.set(pose.x, pose.y, pose.z);
      currRootQuat.set(pose.rx, pose.ry, pose.rz, pose.rw).normalize();
      currFlipQuat.set(pose.fx, pose.fy, pose.fz, pose.fw).normalize();
      speed = pose.speed;
      steerAngle = pose.steer;
      root.position.copy(pos);
      root.quaternion.copy(currRootQuat);
      flipPivot.quaternion.copy(currFlipQuat);
      chassisGroup.rotation.set(0, 0, 0);
      chassisGroup.position.y = -CAR_PIVOT_Y;
      flipPivot.position.y = pose.fpy > 0 ? pose.fpy : CAR_PIVOT_Y;

      updateWheelMotion(pose.steer, pose.speed, dt);

      const pal = BOOST_PALETTES[activeCustom.boostColor];
      boostClock += dt;
      const bv = pose.boost;
      const isNokiaQ = currentQuality === 'nokia';
      const isLowQ = currentQuality === 'low' || isNokiaQ;
      flameUniforms.uTime.value = boostClock;
      flameUniforms.uBoost.value = bv;
      const showFlame = bv > 0.04;
      const allowShockRings = currentQuality === 'high' || currentQuality === 'ultra';
      const flicker = 0.92 + Math.sin(boostClock * 64) * 0.1;
      const fScaleZ = (0.35 + bv * 0.68) * flicker;
      const fScaleXY = 0.62 + bv * 0.34;
      for (let i = 0; i < flameMeshes.length; i++) {
        flameMeshes[i].visible = showFlame;
        flameMeshes[i].scale.set(fScaleXY, fScaleXY, fScaleZ);
        midFlameMeshes[i].visible = showFlame && !isLowQ;
        midFlameMeshes[i].scale.set(fScaleXY * 0.92, fScaleXY * 0.92, fScaleZ * 0.9);
        innerFlameMeshes[i].visible = showFlame && !isLowQ;
        innerFlameMeshes[i].scale.set(fScaleXY * 0.85, fScaleXY * 0.85, fScaleZ * 0.85);
      }
      midFlameMat.opacity = bv * 0.54;
      innerFlameMat.opacity = bv * 0.74;
      if (allowShockRings || shockRings[0]?.mesh.visible) {
        shockRingMat.opacity = bv * 0.5;
        for (const sr of shockRings) {
          const showRing = showFlame && allowShockRings;
          sr.mesh.visible = showRing;
          if (showRing) {
            const phase = (boostClock * 4.4 + sr.phaseOffset) % 1;
            sr.mesh.position.z = -0.2 - phase * 1.2 * fScaleZ;
            sr.mesh.scale.setScalar(Math.max(0.05, (0.55 + phase * 0.75) * (1 - phase * 0.55) * bv));
          }
        }
      }
      thrusterMat.emissiveIntensity = bv > 0.1 ? 5.2 : 1.0;
      shadowMat.opacity = Math.max(0.15, 0.85 - Math.max(0, pose.y) * 0.30);
      if (!isLowQ) {
        stepFlipParticles(dt, activeCustom.boostColor);
        stepSmokeAndSkidDecay(dt, true, true);
      }
      trailInst.visible = !isNokiaQ && trailActiveCount > 0;
      flipPartInst.visible = !isLowQ && flipActiveCount > 0;
      smokeInst.visible = !isLowQ && smokeActiveCount > 0;
      skidInst.visible = !isLowQ && skidActiveCount > 0;
    },
    triggerJumpSeq(seq: number) {
      if (seq > lastNetworkJumpSeq) {
        lastNetworkJumpSeq = seq;
        jumpEdgeLatched = true;
      }
    },
    resetNetworkJumpSeq() {
      lastNetworkJumpSeq = 0;
    },
    writeNetworkState(out: NetCarPacked) {
      out.x = pos.x;
      out.y = pos.y;
      out.z = pos.z;
      out.rx = currRootQuat.x;
      out.ry = currRootQuat.y;
      out.rz = currRootQuat.z;
      out.rw = currRootQuat.w;
      out.fx = currFlipQuat.x;
      out.fy = currFlipQuat.y;
      out.fz = currFlipQuat.z;
      out.fw = currFlipQuat.w;
      out.vx = vel.x;
      out.vy = vel.y;
      out.vz = vel.z;
      out.speed = speed;
      out.boost = Math.round(boost * 10) / 10;
      out.steer = steerAngle;
      out.demo = demolished;
      out.respSec = demolished ? Math.ceil(respawnTimer) : 0;
      out.boosting = boostVisual > 0.35;
      out.airborne = !onSurface;
      out.flipping = flipTimer > 0;
    },
    applyNetworkPose(
      pose: NetCarPacked,
      dt: number,
      leadSec = 0.028,
      localHint?: { steer?: number; boost?: boolean; drift?: boolean },
      replayMode = false,
      interpMode = false,
      forceSnap = false
    ): CarHudState {
      const wasDemo = demolished;
      demolished = pose.demo;
      root.visible = !pose.demo;
      reconOffset.set(0, 0, 0);
      chassisBounceY = 0;
      chassisBounceVel = 0;
      chassisImpactPitch = 0;
      pitchAngle = 0;
      rollAngle = 0;
      chassisGroup.rotation.set(0, 0, 0);
      chassisGroup.position.y = -CAR_PIVOT_Y;
      flipPivot.position.y = CAR_PIVOT_Y;
      onSurface = !pose.airborne;
      if (pose.demo) {
        if (!wasDemo) clearTrail();
        _hudOut.speedKmh = 0;
        _hudOut.braking = false;
        _hudOut.drifting = false;
        _hudOut.reversing = false;
        _hudOut.headlightsOn = headlightsOn;
        _hudOut.boost = 0;
        _hudOut.boosting = false;
        _hudOut.supersonic = false;
        _hudOut.airborne = false;
        _hudOut.flipping = false;
        _hudOut.demolished = true;
        _hudOut.respawnSec = pose.respSec;
        return _hudOut;
      }

      if (
        !Number.isFinite(pose.x) ||
        !Number.isFinite(pose.y) ||
        !Number.isFinite(pose.z) ||
        !Number.isFinite(pose.vx) ||
        !Number.isFinite(pose.vy) ||
        !Number.isFinite(pose.vz) ||
        !Number.isFinite(pose.rx) ||
        !Number.isFinite(pose.ry) ||
        !Number.isFinite(pose.rz) ||
        !Number.isFinite(pose.rw) ||
        !Number.isFinite(pose.fx) ||
        !Number.isFinite(pose.fy) ||
        !Number.isFinite(pose.fz) ||
        !Number.isFinite(pose.fw)
      ) {
        return _hudOut;
      }

      const verticalActive = pose.airborne || pose.y > 0.08 || Math.abs(pose.vy) > 0.6;
      // Advance visual pose smoothly by velocity between raw snapshots only when not driven by a jitter buffer
      if (!replayMode && !interpMode && dt > 0) {
        const safeStepDt = Math.min(0.05, dt);
        pos.x += vel.x * safeStepDt;
        if (verticalActive) {
          pos.y = Math.max(0, pos.y + vel.y * safeStepDt);
        }
        pos.z += vel.z * safeStepDt;
      }

      const clampedLead = replayMode || interpMode ? 0 : THREE.MathUtils.clamp(leadSec, 0, 0.12);
      const airGravTerm =
        pose.airborne && clampedLead > 0
          ? 0.5 * PHYSICS_CONFIG.airCarGravity * airGravityScale * clampedLead * clampedLead
          : 0;
      const predX = pose.x + pose.vx * clampedLead;
      const predY = Math.max(0, verticalActive ? pose.y + pose.vy * clampedLead + airGravTerm : pose.y);
      const predZ = pose.z + pose.vz * clampedLead;
      const dx = predX - pos.x;
      const dy = predY - pos.y;
      const dz = predZ - pos.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      const doSnap = forceSnap || wasDemo || distSq > 144;
      const safeDt = Math.max(0.001, Math.min(0.05, dt > 0 ? dt : 0.016));

      if (doSnap) {
        pos.set(predX, predY, predZ);
        _interpQuat.set(pose.rx, pose.ry, pose.rz, pose.rw);
        if (_interpQuat.lengthSq() > 1e-6) _interpQuat.normalize();
        else _interpQuat.identity();
        currRootQuat.copy(_interpQuat);
        _interpQuat.set(pose.fx, pose.fy, pose.fz, pose.fw);
        if (_interpQuat.lengthSq() > 1e-6) _interpQuat.normalize();
        else _interpQuat.identity();
        currFlipQuat.copy(_interpQuat);
        flipPivot.quaternion.copy(_interpQuat);
        clearTrail();
      } else {
        const posLambda = replayMode ? 48.0 : interpMode ? 36.0 : 18.0;
        const rotLambda = replayMode ? 48.0 : interpMode ? 38.0 : 20.0;
        const flipLambda = replayMode ? 48.0 : interpMode ? 42.0 : 26.0;
        const posBlend = 1 - Math.exp(-posLambda * safeDt);
        pos.x = THREE.MathUtils.lerp(pos.x, predX, posBlend);
        pos.y = Math.max(0, THREE.MathUtils.lerp(pos.y, predY, posBlend));
        pos.z = THREE.MathUtils.lerp(pos.z, predZ, posBlend);

        _interpQuat.set(pose.rx, pose.ry, pose.rz, pose.rw);
        if (_interpQuat.lengthSq() > 1e-6) _interpQuat.normalize();
        else _interpQuat.identity();
        if (currRootQuat.dot(_interpQuat) < 0) {
          _interpQuat.set(-_interpQuat.x, -_interpQuat.y, -_interpQuat.z, -_interpQuat.w);
        }
        currRootQuat.slerp(_interpQuat, 1 - Math.exp(-rotLambda * safeDt));

        _interpQuat.set(pose.fx, pose.fy, pose.fz, pose.fw);
        if (_interpQuat.lengthSq() > 1e-6) _interpQuat.normalize();
        else _interpQuat.identity();
        if (flipPivot.quaternion.dot(_interpQuat) < 0) {
          _interpQuat.set(-_interpQuat.x, -_interpQuat.y, -_interpQuat.z, -_interpQuat.w);
        }
        flipPivot.quaternion.slerp(_interpQuat, 1 - Math.exp(-flipLambda * safeDt));
        currFlipQuat.copy(flipPivot.quaternion);
      }

      vel.set(pose.vx, pose.vy, pose.vz);
      speed = pose.speed;
      boost = pose.boost;
      const effectiveSteer =
        localHint?.steer !== undefined && Math.abs(localHint.steer) > 0.05
          ? localHint.steer * 0.46
          : pose.steer;
      steerAngle = effectiveSteer;

      currRootPos.copy(pos);
      prevRootPos.copy(pos);
      prevRootQuat.copy(currRootQuat);
      prevFlipQuat.copy(currFlipQuat);
      root.position.copy(pos);
      root.quaternion.copy(currRootQuat);

      forward.set(0, 0, 1).applyQuaternion(currRootQuat).normalize();
      up.set(0, 1, 0).applyQuaternion(currRootQuat).normalize();
      left.crossVectors(up, forward).normalize();

      updateWheelMotion(effectiveSteer, pose.speed, dt);

      const pal = BOOST_PALETTES[activeCustom.boostColor];
      boostClock += dt;
      const effectiveBoost =
        pose.boosting || (Boolean(localHint?.boost) && pose.boost > 0);
      boostVisual = THREE.MathUtils.damp(boostVisual, effectiveBoost ? 1 : 0, 22, dt);
      const bv = boostVisual;
      const isNokiaQ = currentQuality === 'nokia';
      const isLowQ = currentQuality === 'low' || isNokiaQ;
      flameUniforms.uTime.value = boostClock;
      flameUniforms.uBoost.value = bv;
      const showFlame = bv > 0.04;
      const allowShockRings = (currentQuality === 'high' || currentQuality === 'ultra') && !isAi;
      const flicker = 0.92 + Math.sin(boostClock * 64) * 0.1;
      const fScaleZ = (0.35 + bv * 0.68) * flicker;
      const fScaleXY = 0.62 + bv * 0.34;
      for (let i = 0; i < flameMeshes.length; i++) {
        flameMeshes[i].visible = showFlame;
        flameMeshes[i].scale.set(fScaleXY, fScaleXY, fScaleZ);
        midFlameMeshes[i].visible = showFlame && !isLowQ;
        midFlameMeshes[i].scale.set(fScaleXY * 0.92, fScaleXY * 0.92, fScaleZ * 0.9);
        innerFlameMeshes[i].visible = showFlame && !isLowQ;
        innerFlameMeshes[i].scale.set(fScaleXY * 0.85, fScaleXY * 0.85, fScaleZ * 0.85);
      }
      midFlameMat.opacity = bv * 0.54;
      innerFlameMat.opacity = bv * 0.74;
      shockRingMat.opacity = bv * 0.5;
      for (const sr of shockRings) {
        const showRing = showFlame && allowShockRings;
        sr.mesh.visible = showRing;
        if (showRing) {
          const phase = (boostClock * 4.4 + sr.phaseOffset) % 1;
          sr.mesh.position.z = -0.2 - phase * 1.2 * fScaleZ;
          sr.mesh.scale.setScalar(Math.max(0.05, (0.55 + phase * 0.75) * (1 - phase * 0.55) * bv));
        }
      }
      thrusterMat.emissiveIntensity = bv > 0.1 ? 5.2 : 1.0;
      shadowMat.opacity = Math.max(0.15, 0.85 - Math.max(0, pos.y) * 0.30);

      if (!isLowQ) {
        if (pose.flipping && !wasRemoteFlipping) {
          emitFlipBurst(
            pos.x,
            pos.y,
            pos.z,
            forward.x,
            forward.y,
            forward.z,
            up.x,
            up.y,
            up.z,
            left.x,
            left.y,
            left.z,
            activeCustom.boostColor
          );
        }
        stepFlipParticles(dt, activeCustom.boostColor);
        stepSmokeAndSkidDecay(dt, true, true);
      }
      trailInst.visible = currentQuality !== 'nokia' && trailActiveCount > 0;
      flipPartInst.visible = !isLowQ && flipActiveCount > 0;
      smokeInst.visible = !isLowQ && smokeActiveCount > 0;
      skidInst.visible = !isLowQ && skidActiveCount > 0;
      wasRemoteFlipping = pose.flipping;

      _hudOut.speedKmh = Math.round(Math.abs(pose.speed) * 3.6);
      _hudOut.braking = false;
      _hudOut.drifting = Boolean(localHint?.drift && !pose.airborne);
      _hudOut.reversing = pose.speed < -0.5;
      _hudOut.headlightsOn = headlightsOn;
      _hudOut.boost = pose.boost;
      _hudOut.boosting = effectiveBoost;
      _hudOut.supersonic = Math.abs(pose.speed) >= PHYSICS_CONFIG.supersonicThreshold;
      _hudOut.airborne = pose.airborne;
      _hudOut.flipping = pose.flipping;
      _hudOut.demolished = false;
      _hudOut.respawnSec = 0;
      return _hudOut;
    },
    decayReconOffset(dt: number) {
      if (reconOffset.lengthSq() <= 0.000001) {
        if (reconOffset.x !== 0 || reconOffset.y !== 0 || reconOffset.z !== 0) {
          reconOffset.set(0, 0, 0);
        }
        return;
      }
      const safeDt = Math.max(0.001, Math.min(0.05, dt));
      reconOffset.multiplyScalar(Math.exp(-12.5 * safeDt));
      if (reconOffset.lengthSq() < 0.000016) {
        reconOffset.set(0, 0, 0);
      }
    },
    reconcileNetworkPose(
      pose: NetCarPacked,
      dt: number,
      leadSec = 0.04,
      forceTight = false,
      forceSnap = false,
      ackOverride?: CarReconDeltaOverride
    ): CarHudState {
      const wasDemo = demolished;
      if (pose.demo) {
        demolished = true;
        root.visible = false;
        vel.set(0, 0, 0);
        speed = 0;
        if (!wasDemo) clearTrail();
        _hudOut.speedKmh = 0;
        _hudOut.braking = false;
        _hudOut.drifting = false;
        _hudOut.reversing = false;
        _hudOut.headlightsOn = headlightsOn;
        _hudOut.boost = 0;
        _hudOut.boosting = false;
        _hudOut.supersonic = false;
        _hudOut.airborne = false;
        _hudOut.flipping = false;
        _hudOut.demolished = true;
        _hudOut.respawnSec = pose.respSec;
        return _hudOut;
      }

      if (
        !Number.isFinite(pose.x) ||
        !Number.isFinite(pose.y) ||
        !Number.isFinite(pose.z) ||
        !Number.isFinite(pose.vx) ||
        !Number.isFinite(pose.vy) ||
        !Number.isFinite(pose.vz) ||
        !Number.isFinite(pose.rx) ||
        !Number.isFinite(pose.ry) ||
        !Number.isFinite(pose.rz) ||
        !Number.isFinite(pose.rw)
      ) {
        return _hudOut;
      }

      let doSnap = forceSnap;
      if (wasDemo) {
        demolished = false;
        respawnTimer = 0;
        root.visible = true;
        doSnap = true;
      } else {
        demolished = false;
        root.visible = true;
      }

      const clampedLead = THREE.MathUtils.clamp(leadSec, 0, 0.14);
      const predX = pose.x + pose.vx * clampedLead;
      const airGravTerm = pose.airborne
        ? 0.5 * PHYSICS_CONFIG.airCarGravity * airGravityScale * clampedLead * clampedLead
        : 0;
      const predY = Math.max(0, pose.y + pose.vy * clampedLead + airGravTerm);
      const predZ = pose.z + pose.vz * clampedLead;

      const dx = ackOverride && !doSnap ? ackOverride.dx : predX - pos.x;
      const dy = ackOverride && !doSnap ? ackOverride.dy : predY - pos.y;
      const dz = ackOverride && !doSnap ? ackOverride.dz : predZ - pos.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (ackOverride?.shiftOut) {
        ackOverride.shiftOut.sx = 0;
        ackOverride.shiftOut.sy = 0;
        ackOverride.shiftOut.sz = 0;
        ackOverride.shiftOut.svx = 0;
        ackOverride.shiftOut.svy = 0;
        ackOverride.shiftOut.svz = 0;
      }

      if (doSnap || distSq > 81) {
        const snapX = ackOverride && !doSnap ? pos.x + dx : predX;
        const snapY = Math.max(0, ackOverride && !doSnap ? pos.y + dy : predY);
        const snapZ = ackOverride && !doSnap ? pos.z + dz : predZ;
        if (ackOverride?.shiftOut) {
          ackOverride.shiftOut.sx = snapX - pos.x;
          ackOverride.shiftOut.sy = snapY - pos.y;
          ackOverride.shiftOut.sz = snapZ - pos.z;
          ackOverride.shiftOut.svx = ackOverride && !doSnap ? ackOverride.dvx : pose.vx - vel.x;
          ackOverride.shiftOut.svy = ackOverride && !doSnap ? ackOverride.dvy : pose.vy - vel.y;
          ackOverride.shiftOut.svz = ackOverride && !doSnap ? ackOverride.dvz : pose.vz - vel.z;
        }
        reconOffset.set(0, 0, 0);
        pos.set(snapX, snapY, snapZ);
        vel.set(pose.vx, pose.vy, pose.vz);
        speed = pose.speed;
        boost = pose.boost;
        currRootQuat.set(pose.rx, pose.ry, pose.rz, pose.rw).normalize();
        forward.set(0, 0, 1).applyQuaternion(currRootQuat).normalize();
        up.set(0, 1, 0).applyQuaternion(currRootQuat).normalize();
        left.crossVectors(up, forward).normalize();
        angularVelocity.set(0, 0, 0);
        flipTimer = 0;
        flipPowerTimer = 0;
        jumpHoldActive = false;
        dodgeHangTimer = 0;
        autoFlipTimer = 0;
        explTumbleTimer = 0;
        onSurface = predY <= 0.35;
        groundedWheels = onSurface ? 4 : 0;
        stickyActive = onSurface;
        currRootPos.copy(pos);
        prevRootPos.copy(pos);
        prevRootQuat.copy(currRootQuat);
        root.position.copy(pos);
        root.quaternion.copy(currRootQuat);
        currFlipQuat.identity();
        prevFlipQuat.identity();
        flipPivot.quaternion.identity();
        clearTrail();
      } else {
        const safeDt = Math.max(0.016, dt);
        const speedMag = Math.hypot(pose.vx, pose.vy, pose.vz);
        const localSpeedSq = vel.lengthSq();
        const localSpeedMag = Math.sqrt(localSpeedSq);
        const dist = Math.sqrt(distSq);
        const stationaryClean = !forceTight && speedMag < 0.60 && localSpeedSq < 0.50 && dist < 0.55;
        // Generous steady-drive deadzone so 1-2 frame net phase jitter never causes back-and-forth rubber-banding
        const posThreshold = ackOverride
          ? forceTight
            ? 0.14
            : 0.85 + Math.min(0.55, speedMag * 0.022)
          : forceTight
            ? 0.16
            : 0.95 + Math.min(0.65, speedMag * 0.026);

        if (!stationaryClean && dist > posThreshold) {
          const blend = ackOverride
            ? forceTight
              ? 0.62
              : 0.16
            : 1 - Math.exp(-(forceTight ? 10.5 : 3.0) * safeDt);
          const corrScale = forceTight ? blend : ((dist - posThreshold) / dist) * blend;
          const sx = dx * corrScale;
          const sy = dy * corrScale;
          const sz = dz * corrScale;
          const prevY = pos.y;
          pos.x += sx;
          pos.y = Math.max(0, pos.y + sy);
          pos.z += sz;
          const actualSy = pos.y - prevY;
          prevRootPos.x += sx;
          prevRootPos.y = Math.max(0, prevRootPos.y + actualSy);
          prevRootPos.z += sz;
          currRootPos.copy(pos);
          // Absorb correction into reconOffset so chassis visuals glide smoothly instead of jumping
          reconOffset.x = THREE.MathUtils.clamp(reconOffset.x - sx, -1.6, 1.6);
          reconOffset.y = THREE.MathUtils.clamp(reconOffset.y - actualSy, -0.85, 0.85);
          reconOffset.z = THREE.MathUtils.clamp(reconOffset.z - sz, -1.6, 1.6);
          if (ackOverride?.shiftOut) {
            ackOverride.shiftOut.sx = sx;
            ackOverride.shiftOut.sy = actualSy;
            ackOverride.shiftOut.sz = sz;
          }
        }

        const dvx = ackOverride ? ackOverride.dvx : pose.vx - vel.x;
        const dvy = ackOverride ? ackOverride.dvy : pose.vy - vel.y;
        const dvz = ackOverride ? ackOverride.dvz : pose.vz - vel.z;
        const dvSq = dvx * dvx + dvy * dvy + dvz * dvz;
        // Detect real collision / wall bounce / flip impulses rather than steady-drive acceleration lag
        const dirDot =
          speedMag > 2.5 && localSpeedMag > 2.5
            ? (pose.vx * vel.x + pose.vy * vel.y + pose.vz * vel.z) / (speedMag * localSpeedMag)
            : 1;
        const majorVelMismatch =
          forceTight ||
          dist > 2.4 ||
          dirDot < 0.25 ||
          dvSq > (ackOverride ? 9.5 : 13.5);
        if (!stationaryClean && majorVelMismatch) {
          const velBlend = ackOverride
            ? forceTight
              ? 0.58
              : 0.20
            : 1 - Math.exp(-THREE.MathUtils.clamp(1.6 + Math.sqrt(dvSq) * 0.40, 1.6, 6.2) * safeDt);
          const svx = dvx * velBlend;
          const svy = dvy * velBlend;
          const svz = dvz * velBlend;
          vel.x += svx;
          vel.y += svy;
          vel.z += svz;
          speed = vel.dot(forward);
          if (ackOverride?.shiftOut) {
            ackOverride.shiftOut.svx = svx;
            ackOverride.shiftOut.svy = svy;
            ackOverride.shiftOut.svz = svz;
          }
        }

        _interpQuat.set(pose.rx, pose.ry, pose.rz, pose.rw).normalize();
        const angleDiff = ackOverride ? ackOverride.rotAngle : currRootQuat.angleTo(_interpQuat);
        const rotThreshold = ackOverride ? (forceTight ? 0.08 : 0.28) : forceTight ? 0.10 : 0.35;
        if (!stationaryClean && angleDiff > rotThreshold) {
          const baseRotBlend = ackOverride
            ? forceTight
              ? 0.58
              : 0.28
            : 1 - Math.exp(-(forceTight ? 10.5 : 5.0) * safeDt);
          const rotBlend = forceTight
            ? baseRotBlend
            : ((angleDiff - rotThreshold) / angleDiff) * baseRotBlend;
          if (ackOverride) {
            _colQuat.set(ackOverride.qx, ackOverride.qy, ackOverride.qz, ackOverride.qw).normalize();
            if (_colQuat.dot(_interpQuat) < 0) {
              _interpQuat.set(-_interpQuat.x, -_interpQuat.y, -_interpQuat.z, -_interpQuat.w);
            }
            _flipQuat.copy(_colQuat).invert();
            _alignQuat.copy(_interpQuat).multiply(_flipQuat).normalize();
            _airQuat.identity().slerp(_alignQuat, rotBlend).normalize();
            currRootQuat.premultiply(_airQuat).normalize();
            prevRootQuat.premultiply(_airQuat).normalize();
          } else {
            if (currRootQuat.dot(_interpQuat) < 0) {
              _interpQuat.set(-_interpQuat.x, -_interpQuat.y, -_interpQuat.z, -_interpQuat.w);
            }
            currRootQuat.slerp(_interpQuat, rotBlend);
            prevRootQuat.slerp(_interpQuat, rotBlend);
          }
          forward.set(0, 0, 1).applyQuaternion(currRootQuat).normalize();
          up.set(0, 1, 0).applyQuaternion(currRootQuat).normalize();
          left.crossVectors(up, forward).normalize();
        }

        if (pose.boost > boost + 2.5 || Math.abs(pose.boost - boost) > 8.0) {
          boost = pose.boost;
        }
      }

      isSupersonic = Math.abs(speed) >= PHYSICS_CONFIG.supersonicThreshold;
      _hudOut.speedKmh = Math.round(Math.abs(speed) * 3.6);
      _hudOut.braking = visBrakingOn;
      _hudOut.drifting = visDrifting;
      _hudOut.reversing = visReversing;
      _hudOut.headlightsOn = headlightsOn;
      _hudOut.boost = Math.round(boost * 10) / 10;
      _hudOut.boosting = visBoosting;
      _hudOut.supersonic = isSupersonic;
      _hudOut.airborne = !onSurface;
      _hudOut.flipping = flipTimer > 0;
      _hudOut.demolished = false;
      _hudOut.respawnSec = 0;
      return _hudOut;
    },
    applyImpactDamping(scale: number) {
      vel.multiplyScalar(scale);
      speed *= scale;
    },
    applyCarBump(dvx: number, dvy: number, dvz: number) {
      vel.x += dvx;
      vel.y += dvy;
      vel.z += dvz;
      if (dvy > 1.2) {
        onSurface = false;
      }
      if (!onSurface || dvy > 1.2) {
        const bumpMag = Math.hypot(dvx, dvy, dvz);
        if (bumpMag > 2.5) {
          const rBump = THREE.MathUtils.clamp((left.x * dvx + left.z * dvz) * 0.35, -4.5, 4.5);
          const pBump = THREE.MathUtils.clamp(-(forward.x * dvx + forward.z * dvz) * 0.25, -3.5, 3.5);
          angularVelocity.addScaledVector(forward, rBump).addScaledVector(left, pBump);
        }
      }
      speed = vel.dot(forward);
    },
    nudgePosition(dx: number, dy: number, dz: number) {
      if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dz)) return;
      let nx = THREE.MathUtils.clamp(pos.x + dx, -(ARENA.HALF_W - 0.35), ARENA.HALF_W - 0.35);
      const ny = THREE.MathUtils.clamp(pos.y + dy, 0, ARENA.CEILING_H - 0.25);
      const inGoalCorridor =
        Math.abs(nx) < ARENA.GOAL_HALF_W - 0.35 && ny < ARENA.GOAL_H - 0.25;
      const maxZ = inGoalCorridor
        ? ARENA.HALF_L + ARENA.GOAL_DEPTH - 0.35
        : ARENA.HALF_L - 0.35;
      let nz = THREE.MathUtils.clamp(pos.z + dz, -maxZ, maxZ);
      if (Math.abs(nz) <= ARENA.HALF_L) {
        const maxDiag = ARENA.HALF_W + ARENA.HALF_L - ARENA.CORNER_CHAMFER - 0.35;
        const diagSum = Math.abs(nx) + Math.abs(nz);
        if (diagSum > maxDiag) {
          const excess = (diagSum - maxDiag) * 0.5;
          nx -= Math.sign(nx || 1) * excess;
          nz -= Math.sign(nz || 1) * excess;
        }
      }
      pos.set(nx, ny, nz);
      syncRootTransform();
    },
    setLinearVelocity(vx: number, vy: number, vz: number) {
      vel.set(vx, vy, vz);
      speed = vel.dot(forward);
    },
    setBoostAmount(amount: number) {
      boost = THREE.MathUtils.clamp(amount, 0, 100);
    },
    setAirGravityScale(scale: number) {
      airGravityScale = THREE.MathUtils.clamp(scale, 0.25, 2.0);
    },
    getAirGravityScale() {
      return airGravityScale;
    },
    applyExplosionImpulse(vx: number, vy: number, vz: number, tumbleScale = 0) {
      onSurface = false;
      groundedWheels = 0;
      stickyActive = false;
      airJumpAvailable = true;
      leftGroundViaJump = false;
      canFlipTimer = 1.25;
      jumpHoldActive = false;
      jumpHoldTimer = 0;
      jumpGraceTimer = 0.26;
      airborneTime = 0;
      pitchLockedFromTakeoff = false;
      takeoffPitchBlockSign = 0;
      dodgeHangTimer = 0;
      autoFlipTimer = 0;
      flipTimer = 0;
      pos.y = Math.min(ARENA.CEILING_H - 0.35, Math.max(pos.y, 0.22));
      vel.x = vel.x * 0.15 + vx;
      vel.y = Math.max(vel.y * 0.2, 0) + vy;
      vel.z = vel.z * 0.15 + vz;
      if (tumbleScale > 0.05) {
        const hLen = Math.hypot(vx, vz) || 1;
        explTumbleAxisX = vz / hLen;
        explTumbleAxisZ = -vx / hLen;
        explTumbleRate = 7.4 * tumbleScale;
        explTumbleTimer = 0.78;
        angularVelocity.set(explTumbleAxisX, 0.25, explTumbleAxisZ).normalize().multiplyScalar(explTumbleRate);
      } else {
        angularVelocity.set(0, 0, 0);
      }
      syncRootTransform();
    },
    setPreviewBoost(active: boolean) {
      previewBoostActive = active;
    },
    setControlTuning(cfg: {
      steerSensitivity?: number;
      aerialSensitivity?: number;
      invertAirPitch?: boolean;
    }) {
      if (typeof cfg.steerSensitivity === 'number' && Number.isFinite(cfg.steerSensitivity)) {
        steerSensitivity = THREE.MathUtils.clamp(cfg.steerSensitivity, 0.5, 1.8);
      }
      if (typeof cfg.aerialSensitivity === 'number' && Number.isFinite(cfg.aerialSensitivity)) {
        aerialSensitivity = THREE.MathUtils.clamp(cfg.aerialSensitivity, 0.5, 1.8);
      }
      if (typeof cfg.invertAirPitch === 'boolean') {
        invertAirPitch = cfg.invertAirPitch;
      }
    },
    setTeamColorOverride(enabled: boolean) {
      if (teamColorOverride !== enabled) {
        teamColorOverride = enabled;
        applyCustomizationMaterials();
      }
    },
    getPartFocusWorld(area: GarageFocusArea, outTarget: THREE.Vector3, outCamPos: THREE.Vector3) {
      root.updateMatrixWorld(true);
      const modelId = activeCustom.model;
      const anchor = CAR_ANCHOR_PROFILES[modelId];
      const loadedEntry = glbEntries.get(modelId) ?? null;
      const liftY = proceduralScaleGroup.position.y;
      const camScale = ENTITY_SCALE / 1.45;

      if (area === 'wheels') {
        const glbFront = loadedEntry?.wheels.find((w) => w.isFront && w.steerPivot.position.x > 0);
        const wx = glbFront ? glbFront.steerPivot.position.x : anchor.frontWheelX * CAR_VIS_SCALE;
        const wy = glbFront ? glbFront.steerPivot.position.y : anchor.frontWheelY * CAR_VIS_SCALE;
        const wz = glbFront ? glbFront.steerPivot.position.z : anchor.frontWheelZ * CAR_VIS_SCALE;
        _focusTargetLocal.set(wx, wy, wz);
        _focusCamLocal.set(wx + 0.96 * camScale, wy + 0.24 * camScale, wz + 0.64 * camScale);
      } else if (area === 'spoiler') {
        const wingY = loadedEntry
          ? loadedEntry.maxY * 0.78
          : (anchor.deckY + 0.42 * anchor.wingHeightScale) * CAR_VIS_SCALE + liftY;
        const wingZ = loadedEntry ? loadedEntry.minZ + 0.08 * camScale : anchor.wingZ * CAR_VIS_SCALE;
        _focusTargetLocal.set(0, wingY, wingZ);
        _focusCamLocal.set(-0.98 * camScale, wingY + 0.44 * camScale, wingZ - 1.32 * camScale);
      } else if (area === 'exhaust') {
        _focusTargetLocal.set(0, exhaustLocalY, exhaustLocalZ);
        _focusCamLocal.set(-0.78 * camScale, exhaustLocalY + 0.34 * camScale, exhaustLocalZ - 1.24 * camScale);
      } else if (area === 'roof') {
        const useAnchorRoof =
          modelId === 'ferrari_458_vip' ||
          modelId === 'techno_buggy_vip' ||
          modelId === 'aero_stunt_vip' ||
          modelId === 'pirate_galleon_vip';
        const roofY =
          loadedEntry && !useAnchorRoof
            ? Math.min(loadedEntry.maxY - 0.03 * camScale, anchor.roofY * CAR_VIS_SCALE + liftY)
            : anchor.roofY * CAR_VIS_SCALE + liftY;
        const roofZ = anchor.roofZ * CAR_VIS_SCALE;
        _focusTargetLocal.set(0, roofY + 0.22 * camScale, roofZ);
        _focusCamLocal.set(1.22 * camScale, roofY + 0.76 * camScale, roofZ + 1.12 * camScale);
      } else if (area === 'antenna') {
        const ax = lastAntennaAnchorX * CAR_VIS_SCALE;
        const ay = (lastAntennaAnchorY + 0.96) * CAR_VIS_SCALE + liftY;
        const az = (lastAntennaAnchorZ - 0.28) * CAR_VIS_SCALE;
        _focusTargetLocal.set(ax * 0.55, ay, az);
        _focusCamLocal.set(ax + 1.38 * camScale, ay + 0.36 * camScale, az - 1.38 * camScale);
      } else {
        // 'default' | 'paint' -> 360 full-car overview
        const pullBack =
          (modelId === 'pirate_galleon_vip' || modelId === 'aero_stunt_vip' ? 1.24 : 1.0) * camScale;
        const targetY =
          (modelId === 'pirate_galleon_vip'
            ? 0.44
            : modelId === 'milk_truck_vip' || modelId === 'techno_buggy_vip'
              ? 0.34
              : liftY > 0.02 * camScale
                ? 0.30
                : 0.24) * camScale;
        outTarget.set(0, targetY, 0);
        outCamPos.set(
          2.08 * pullBack,
          (liftY > 0.02 * camScale ? 0.98 : 0.88) * (pullBack > camScale ? 1.18 : 1) * camScale,
          2.38 * pullBack
        );
        return;
      }

      root.localToWorld(outTarget.copy(_focusTargetLocal));
      root.localToWorld(outCamPos.copy(_focusCamLocal));
    },
    async waitForModel(modelId?: CarModelId) {
      await ensureModelLoaded(modelId ?? activeCustom.model);
    },
    dispose() {
      disposed = true;
      disposables.forEach((d) => d.dispose());
    },
  };
}
