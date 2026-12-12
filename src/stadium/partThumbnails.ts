import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createSharedWheelGeometries } from './carModels3D';
import {
  addPartMesh,
  CarPartMaterials,
  createAirfoilGeo,
  createAutomotiveBodyGeo,
  createCamberedSplitterGeo,
  createRoofTopperSystem,
  createSculptedGlassCanopyGeo,
  createSharedAutomotiveKit,
} from './carParts3D';
import { createTireTreadTexture } from './car';
import { createAutomotiveDetailTextures } from './textures';
import { detectDefaultQuality } from './settings';
import { waitUntilThumbnailWorkResumed } from './thumbnailScheduler';
import {
  BoostColorId,
  ChassisTrimStyleId,
  ExhaustStyleId,
  GoalExplosionId,
  PaintFinishId,
  QualityPresetId,
  TopperStyleId,
  WheelFinishId,
  WheelStyleId,
} from './types';

let activeStudioQuality: QualityPresetId | null = null;
function resolveStudioQuality(): QualityPresetId {
  return activeStudioQuality ?? detectDefaultQuality();
}

export interface PartThumbnailMap {
  paintFinishes: Record<PaintFinishId, string>;
  chassisTrims: Record<ChassisTrimStyleId, string>;
  exhaustStyles: Record<ExhaustStyleId, string>;
  boostColors: Record<BoostColorId, string>;
  wheelStyles: Record<WheelStyleId, string>;
  wheelFinishes: Record<WheelFinishId, string>;
  topperStyles: Record<TopperStyleId, string>;
  goalExplosions: Record<GoalExplosionId, string>;
}

let cachedParts: PartThumbnailMap | null = null;
const dynamicRimCache = new Map<string, string>();
const dynamicPaintCache = new Map<string, string>();

interface Studio3DContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  envTex: THREE.Texture | null;
  autoTex: ReturnType<typeof createAutomotiveDetailTextures>;
  tireTex: ReturnType<typeof createTireTreadTexture>;
  contextLost: boolean;
}

let studioCtx: Studio3DContext | null = null;
let studioFailed = false;
let studioIdleDisposeTimer: number | null = null;

function disposeStudioContext(): void {
  if (studioIdleDisposeTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(studioIdleDisposeTimer);
    studioIdleDisposeTimer = null;
  }
  const ctx = studioCtx;
  studioCtx = null;
  if (!ctx) return;
  try {
    ctx.envTex?.dispose();
    ctx.autoTex.carbonMap.dispose();
    ctx.autoTex.carbonBumpMap.dispose();
    ctx.autoTex.grilleMap.dispose();
    ctx.autoTex.grilleBumpMap.dispose();
    ctx.autoTex.rotorMap.dispose();
    ctx.autoTex.rotorBumpMap.dispose();
    ctx.autoTex.paintFlakeBumpMap.dispose();
    ctx.tireTex.map.dispose();
    ctx.tireTex.bumpMap.dispose();
    const wasLost = ctx.renderer.getContext().isContextLost();
    ctx.renderer.dispose();
    if (!wasLost) {
      ctx.renderer.forceContextLoss();
    }
  } catch {
    // ignore cleanup errors
  }
}

function scheduleStudioIdleDispose(): void {
  if (typeof window === 'undefined') return;
  if (studioIdleDisposeTimer !== null) {
    window.clearTimeout(studioIdleDisposeTimer);
  }
  const disposeDelayMs = isTouchMobile() ? 900 : 1500;
  studioIdleDisposeTimer = window.setTimeout(() => {
    studioIdleDisposeTimer = null;
    disposeStudioContext();
  }, disposeDelayMs);
}

function isTouchMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)')?.matches === true
  );
}

function encodePartFast(canvas: HTMLCanvasElement): string {
  try {
    const webp = canvas.toDataURL('image/webp', 0.78);
    if (webp.startsWith('data:image/webp')) return webp;
  } catch {
    // Fallback
  }
  try {
    return canvas.toDataURL('image/jpeg', 0.82);
  } catch {
    return canvas.toDataURL('image/png');
  }
}

function getStudioContext(): Studio3DContext | null {
  if (typeof document === 'undefined' || studioFailed) return null;
  if (studioCtx && !studioCtx.contextLost) return studioCtx;

  const touchMobile = isTouchMobile();
  const qTier = resolveStudioQuality();
  const isNokiaTier = qTier === 'nokia';
  const isHighOrUltra = qTier === 'high' || qTier === 'ultra';
  const useEnv = !touchMobile && isHighOrUltra;
  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: !touchMobile && isHighOrUltra,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = isNokiaTier ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isNokiaTier ? 1.25 : touchMobile ? 1.44 : 1.28;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070d19');

    let envTex: THREE.Texture | null = null;
    if (useEnv) {
      const pmremGen = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTex = pmremGen.fromScene(roomEnv, 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = qTier === 'ultra' ? 1.15 : 0.95;
      roomEnv.dispose();
      pmremGen.dispose();
    }

    const hemi = new THREE.HemisphereLight('#e0f2fe', '#090e1a', useEnv ? 1.35 : 1.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff8eb', useEnv ? 2.75 : 3.2);
    key.position.set(4.5, 6.5, 5.2);
    scene.add(key);

    const rim = new THREE.DirectionalLight('#38bdf8', useEnv ? 2.05 : 2.35);
    rim.position.set(-5.0, 3.2, -3.8);
    scene.add(rim);

    const kick = new THREE.DirectionalLight('#fb923c', 0.95);
    kick.position.set(3.2, 1.8, -4.5);
    scene.add(kick);

    const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 40);
    const maxAniso = touchMobile || !isHighOrUltra ? 1 : 2;
    const autoTex = createAutomotiveDetailTextures(maxAniso);
    const tireTex = createTireTreadTexture(maxAniso);

    const ctx: Studio3DContext = {
      renderer,
      scene,
      camera,
      envTex,
      autoTex,
      tireTex,
      contextLost: false,
    };

    renderer.debug.checkShaderErrors = false;
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      ctx.contextLost = true;
      studioCtx = null;
    });

    studioCtx = ctx;
    return ctx;
  } catch {
    studioFailed = true;
    return null;
  }
}

function renderStudioScene(
  width: number,
  height: number,
  buildFn: (
    root: THREE.Group,
    camera: THREE.PerspectiveCamera,
    ctx: Studio3DContext,
    track: <T extends { dispose: () => void }>(item: T) => T
  ) => void
): string | null {
  const ctx = getStudioContext();
  if (!ctx) return null;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  ctx.scene.add(root);

  const qTier = resolveStudioQuality();
  const resScale =
    qTier === 'nokia' ? 0.62 : qTier === 'low' ? 0.72 : qTier === 'medium' ? 0.84 : 1.0;
  const effWidth = Math.max(96, Math.round(width * resScale));
  const effHeight = Math.max(64, Math.round(height * resScale));
  try {
    ctx.renderer.setSize(effWidth, effHeight, false);
    ctx.camera.aspect = effWidth / Math.max(1, effHeight);
    ctx.camera.updateProjectionMatrix();

    if (ctx.contextLost || ctx.renderer.getContext().isContextLost()) {
      ctx.contextLost = true;
      studioCtx = null;
      return null;
    }
    buildFn(root, ctx.camera, ctx, track);
    ctx.renderer.render(ctx.scene, ctx.camera);
    if (ctx.contextLost || ctx.renderer.getContext().isContextLost()) return null;
    return encodePartFast(ctx.renderer.domElement);
  } catch {
    return null;
  } finally {
    ctx.scene.remove(root);
    for (const d of disposables) {
      d.dispose();
    }
    if (!asyncPartsPromise) {
      scheduleStudioIdleDispose();
    }
  }
}

function makeStudioMaterials(
  ctx: Studio3DContext,
  track: <T extends { dispose: () => void }>(item: T) => T,
  opts: {
    bodyColor?: string;
    accentColor?: string;
    paintFinish?: PaintFinishId;
    wheelColor?: string;
    wheelFinish?: WheelFinishId;
    neonColor?: string;
  } = {}
): CarPartMaterials {
  const finish = opts.paintFinish ?? 'metallic';
  const baseCol = new THREE.Color(opts.bodyColor ?? '#1d4ed8');
  let metalness = 0.78;
  let roughness = 0.18;
  let clearcoat = 1.0;
  let clearcoatRoughness = 0.05;
  let iridescence = 0;
  const qTier = resolveStudioQuality();
  const isHighOrUltra = qTier === 'high' || qTier === 'ultra';
  let bumpMap: THREE.Texture | null = isHighOrUltra ? ctx.autoTex.paintFlakeBumpMap : null;
  let bumpScale = 0.004;

  if (finish === 'gloss') {
    metalness = 0.35;
    roughness = 0.14;
    clearcoat = 1.0;
    clearcoatRoughness = 0.04;
    bumpMap = null;
  } else if (finish === 'matte') {
    metalness = 0.12;
    roughness = 0.78;
    clearcoat = 0;
    bumpMap = null;
  } else if (finish === 'pearl') {
    metalness = 0.65;
    roughness = 0.14;
    clearcoat = 1.0;
    clearcoatRoughness = 0.04;
    iridescence = 1.0;
  } else if (finish === 'chrome') {
    baseCol.lerp(new THREE.Color('#f8fafc'), 0.72);
    metalness = 1.0;
    roughness = 0.04;
    clearcoat = 1.0;
    clearcoatRoughness = 0.02;
    bumpMap = null;
  }

  const paintMat = track(
    isHighOrUltra
      ? new THREE.MeshPhysicalMaterial({
          color: baseCol,
          metalness,
          roughness,
          clearcoat,
          clearcoatRoughness,
          iridescence,
          iridescenceIOR: 1.38,
          iridescenceThicknessRange: [180, 520],
          bumpMap,
          bumpScale,
          envMapIntensity: 1.35,
        })
      : new THREE.MeshStandardMaterial({
          color: baseCol,
          metalness: qTier === 'nokia' ? Math.min(0.45, metalness) : metalness,
          roughness,
          envMapIntensity: 0,
        })
  );

  const stripeMat = track(
    isHighOrUltra
      ? new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(opts.accentColor ?? '#38bdf8'),
          metalness: 0.6,
          roughness: 0.18,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
        })
      : new THREE.MeshStandardMaterial({
          color: new THREE.Color(opts.accentColor ?? '#38bdf8'),
          metalness: 0.55,
          roughness: 0.22,
        })
  );

  const carbonMat = track(
    new THREE.MeshStandardMaterial({
      map: ctx.autoTex.carbonMap,
      bumpMap: isHighOrUltra ? ctx.autoTex.carbonBumpMap : null,
      bumpScale: 0.012,
      color: 0xffffff,
      roughness: 0.4,
      metalness: 0.36,
    })
  );

  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b192c,
      metalness: 0.15,
      roughness: 0.08,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      envMapIntensity: isHighOrUltra ? 1.4 : 0,
    })
  );

  const wf = opts.wheelFinish ?? 'alloy';
  const rimCol = new THREE.Color(
    opts.wheelColor ?? (wf === 'gold' ? '#fbbf24' : wf === 'carbon' ? '#334155' : '#e2e8f0')
  );
  const alloyMat = track(
    new THREE.MeshStandardMaterial({
      color: rimCol,
      map: wf === 'carbon' ? ctx.autoTex.carbonMap : null,
      metalness: wf === 'carbon' ? 0.45 : wf === 'gold' ? 0.96 : 0.92,
      roughness: wf === 'carbon' ? 0.38 : wf === 'gold' ? 0.14 : 0.17,
      envMapIntensity: 1.45,
    })
  );

  const darkAlloyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10151e,
      metalness: 0.85,
      roughness: 0.36,
    })
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      map: ctx.tireTex.map,
      bumpMap: ctx.tireTex.bumpMap,
      bumpScale: 0.028,
      color: 0x262930,
      roughness: 0.84,
      metalness: 0.05,
    })
  );

  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.neonColor ?? '#e0f2fe',
      emissive: opts.neonColor ?? '#38bdf8',
      emissiveIntensity: 1.85,
      roughness: 0.14,
    })
  );

  const brakeLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 1.65,
      roughness: 0.18,
    })
  );

  const grilleMat = track(
    new THREE.MeshStandardMaterial({
      map: ctx.autoTex.grilleMap,
      bumpMap: ctx.autoTex.grilleBumpMap,
      bumpScale: 0.025,
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.68,
    })
  );

  const rotorMat = track(
    new THREE.MeshStandardMaterial({
      map: ctx.autoTex.rotorMap,
      bumpMap: ctx.autoTex.rotorBumpMap,
      bumpScale: 0.022,
      color: 0xdbeafe,
      metalness: 0.9,
      roughness: 0.25,
    })
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.98,
      roughness: 0.06,
      envMapIntensity: 1.55,
    })
  );

  return {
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
}

function addStudioFloor(
  root: THREE.Group,
  track: <T extends { dispose: () => void }>(item: T) => T,
  accentHex = '#38bdf8',
  radius = 1.45,
  y = 0
) {
  const discGeo = track(new THREE.CylinderGeometry(radius, radius * 1.06, 0.06, 48));
  const discMat = track(
    new THREE.MeshStandardMaterial({
      color: '#0b1220',
      roughness: 0.32,
      metalness: 0.72,
    })
  );
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.y = y - 0.03;
  root.add(disc);

  const ringGeo = track(new THREE.RingGeometry(radius * 0.96, radius * 1.01, 56));
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    })
  );
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = y + 0.002;
  root.add(ring);
}

// ============================================================================
// 2D Canvas Fallback Helpers (used only if WebGL is completely unavailable)
// ============================================================================
function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  return [c, ctx];
}

function fallbackPaint2D(finish: PaintFinishId, baseHex: string): string {
  const pair = makeCanvas(200, 128);
  if (!pair) return '';
  const [canvas, ctx] = pair;
  ctx.fillStyle = '#070d19';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const grad = ctx.createRadialGradient(84, 46, 6, 100, 64, 50);
  grad.addColorStop(0, finish === 'matte' ? baseHex : '#ffffff');
  grad.addColorStop(0.35, finish === 'chrome' ? '#cbd5e1' : baseHex);
  grad.addColorStop(1, '#09101f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(100, 64, 44, 0, Math.PI * 2);
  ctx.fill();
  return canvas.toDataURL('image/png');
}

// ============================================================================
// 1. 3D Sculpted Automotive Paint Speedshape Preview
// ============================================================================
export function renderPaintFinishPreview(finish: PaintFinishId, baseHex = '#1d4ed8'): string {
  const key = `${finish}|${baseHex.toLowerCase()}`;
  const hit = dynamicPaintCache.get(key);
  if (hit) return hit;

  const url = renderStudioScene(220, 136, (root, camera, ctx, track) => {
    const mats = makeStudioMaterials(ctx, track, {
      bodyColor: baseHex,
      accentColor: '#f8fafc',
      paintFinish: finish,
    });

    addStudioFloor(root, track, finish === 'pearl' ? '#c084fc' : '#38bdf8', 0.92, 0);

    // Sculpted automotive speedshape frog (curved fender + sculpted hood + twin aero crease)
    const speedshapeGeo = track(
      createAutomotiveBodyGeo(
        [
          { z: -0.78, sillW: 0.44, beltW: 0.48, deckW: 0.38, sillY: 0.04, beltY: 0.22, deckY: 0.34, crownY: 0.42 },
          { z: -0.25, sillW: 0.52, beltW: 0.56, deckW: 0.42, sillY: 0.04, beltY: 0.34, deckY: 0.48, crownY: 0.56 },
          { z: 0.32, sillW: 0.5, beltW: 0.54, deckW: 0.4, sillY: 0.04, beltY: 0.24, deckY: 0.35, crownY: 0.42 },
          { z: 0.78, sillW: 0.4, beltW: 0.44, deckW: 0.32, sillY: 0.04, beltY: 0.14, deckY: 0.2, crownY: 0.24 },
        ],
        { frontZ: 9, rearZ: -9, frontR: 0.1, rearR: 0.1, openWheel: true }
      )
    );
    const bodyMesh = new THREE.Mesh(speedshapeGeo, mats.paintMat);
    root.add(bodyMesh);

    const trimGeo = track(new THREE.BoxGeometry(0.92, 0.032, 1.48));
    const trimBase = new THREE.Mesh(trimGeo, mats.carbonMat);
    trimBase.position.y = 0.025;
    root.add(trimBase);

    const accentStripeGeo = track(new THREE.BoxGeometry(0.11, 0.015, 0.75));
    const accentStripe = new THREE.Mesh(accentStripeGeo, mats.stripeMat);
    accentStripe.position.set(0, 0.42, 0.22);
    accentStripe.rotation.x = 0.22;
    root.add(accentStripe);

    camera.position.set(1.18, 0.86, 1.32);
    camera.lookAt(0, 0.25, 0.04);
  });

  const result = url || fallbackPaint2D(finish, baseHex);
  dynamicPaintCache.set(key, result);
  return result;
}

// ============================================================================
// 2. 3D Forged Wheel + Tire + Rotor + Brembo Caliper Preview
// ============================================================================
export function renderWheelPreview(
  style: WheelStyleId,
  rimColor = '#d1d5db',
  finish: WheelFinishId = 'alloy'
): string {
  const effectiveRim =
    finish === 'gold' && rimColor.toLowerCase() === '#d1d5db'
      ? '#fbbf24'
      : finish === 'carbon' && rimColor.toLowerCase() === '#d1d5db'
        ? '#334155'
        : rimColor;
  const key = `${style}|${effectiveRim.toLowerCase()}|${finish}`;
  const hit = dynamicRimCache.get(key);
  if (hit) return hit;

  const url = renderStudioScene(200, 200, (root, camera, ctx, track) => {
    const mats = makeStudioMaterials(ctx, track, {
      wheelColor: effectiveRim,
      wheelFinish: finish,
      accentColor: finish === 'gold' ? '#fbbf24' : '#38bdf8',
    });

    addStudioFloor(root, track, finish === 'gold' ? '#fbbf24' : '#38bdf8', 0.65, -0.46);

    const wheelGroup = new THREE.Group();
    const steerPivot = new THREE.Group();
    const spinPivot = new THREE.Group();
    steerPivot.add(spinPivot);
    wheelGroup.add(steerPivot);

    const disposables: Array<{ dispose: () => void }> = [];
    const wheelGeos = createSharedWheelGeometries(disposables);
    const casters: THREE.Mesh[] = [];
    const { rimGroups } = wheelGeos.attachWheelVisuals(steerPivot, spinPivot, {
      outSign: 1,
      radius: 0.46,
      width: 0.37,
      includeTire: true,
      includeBrakes: true,
      includeStockSport: true,
      mats,
      castShadow: false,
      shadowCasterMeshes: casters,
    });
    for (const d of disposables) track(d);

    (Object.keys(rimGroups) as WheelStyleId[]).forEach((k) => {
      const g = rimGroups[k];
      if (g) g.visible = k === style;
    });

    // Angle wheel toward camera so spokes, stepped lip, brake caliper & tread grooves shine
    wheelGroup.rotation.y = -0.34;
    wheelGroup.rotation.z = 0.05;
    root.add(wheelGroup);

    camera.position.set(1.26, 0.24, 0.62);
    camera.lookAt(0.05, -0.02, 0);
  });

  const result = url || '';
  dynamicRimCache.set(key, result);
  return result;
}

// ============================================================================
// 3. 3D Rocket League Aero Body Trim Kits Preview
// ============================================================================
function renderChassisTrimPreview(kit: ChassisTrimStyleId): string {
  const url = renderStudioScene(240, 144, (root, camera, ctx, track) => {
    const isNeon = kit === 'cyber_neon';
    const isWide = kit === 'gt_wide';
    const isCarbon = kit === 'carbon_aero';
    const accent = isNeon ? '#22d3ee' : isWide ? '#fb923c' : '#38bdf8';

    const mats = makeStudioMaterials(ctx, track, {
      bodyColor: isWide ? '#1d4ed8' : isNeon ? '#0f172a' : '#0284c7',
      accentColor: accent,
      paintFinish: 'metallic',
      wheelColor: isWide ? '#fbbf24' : '#e2e8f0',
      wheelFinish: isWide ? 'gold' : 'alloy',
      neonColor: '#22d3ee',
    });

    addStudioFloor(root, track, accent, 2.35, 0);

    const carGroup = new THREE.Group();
    const bodyStations = [
      { z: -2.18, sillW: 0.94, beltW: 1.0, deckW: 0.88, sillY: 0.22, beltY: 0.64, deckY: 0.9, crownY: 0.94 },
      { z: -1.34, sillW: 0.98, beltW: 1.06, deckW: 0.92, sillY: 0.2, beltY: 0.68, deckY: 0.94, crownY: 0.98 },
      { z: 0.0, sillW: 0.95, beltW: 1.01, deckW: 0.9, sillY: 0.19, beltY: 0.64, deckY: 0.88, crownY: 0.92 },
      { z: 1.34, sillW: 0.98, beltW: 1.04, deckW: 0.9, sillY: 0.2, beltY: 0.62, deckY: 0.84, crownY: 0.88 },
      { z: 2.2, sillW: 0.86, beltW: 0.92, deckW: 0.78, sillY: 0.21, beltY: 0.44, deckY: 0.6, crownY: 0.64 },
    ];
    const canopyStations = [
      { z: -1.62, baseW: 0.82, roofW: 0.64, baseY: 0.9, roofY: 1.24, crownY: 1.29 },
      { z: -0.62, baseW: 0.84, roofW: 0.68, baseY: 0.9, roofY: 1.29, crownY: 1.34 },
      { z: 0.2, baseW: 0.84, roofW: 0.68, baseY: 0.88, roofY: 1.27, crownY: 1.32 },
      { z: 1.05, baseW: 0.78, roofW: 0.6, baseY: 0.8, roofY: 0.92, crownY: 0.96 },
    ];

    const bodyGeo = track(createAutomotiveBodyGeo(bodyStations, { frontZ: 1.34, rearZ: -1.34, frontR: 0.44, rearR: 0.48 }));
    const glassGeo = track(createSculptedGlassCanopyGeo(canopyStations));
    const casters: THREE.Mesh[] = [];
    addPartMesh(carGroup, bodyGeo, mats.paintMat, casters, false);
    addPartMesh(carGroup, glassGeo, mats.glassMat, casters, false);

    const autoKit = createSharedAutomotiveKit(track);
    autoKit.addGreenhousePillarsAndRoof(carGroup, mats, casters, false, canopyStations);
    autoKit.addHeadlightCluster(carGroup, mats, casters, false, 0.66, 0.52, 2.15, 0.95, 0.24, true);
    autoKit.addTaillightCluster(carGroup, mats, casters, false, 0.64, 0.78, -2.18, 'lightbar');

    // Add 4 3D wheels
    const wheelDisposables: Array<{ dispose: () => void }> = [];
    const wheelGeos = createSharedWheelGeometries(wheelDisposables);
    const wheelCoords: Array<[number, number, number, number, number]> = [
      [0.98, 0.43, 1.34, 0.43, 0.34],
      [-0.98, 0.43, 1.34, 0.43, 0.34],
      [1.02, 0.47, -1.34, 0.47, 0.4],
      [-1.02, 0.47, -1.34, 0.47, 0.4],
    ];
    for (const [wx, wy, wz, wr, ww] of wheelCoords) {
      const sp = new THREE.Group();
      sp.position.set(wx, wy, wz);
      const spin = new THREE.Group();
      sp.add(spin);
      carGroup.add(sp);
      const { rimGroups } = wheelGeos.attachWheelVisuals(sp, spin, {
        outSign: Math.sign(wx),
        radius: wr,
        width: ww,
        includeTire: true,
        includeBrakes: true,
        includeStockSport: true,
        mats,
        castShadow: false,
        shadowCasterMeshes: casters,
      });
      (Object.keys(rimGroups) as WheelStyleId[]).forEach((k) => {
        const g = rimGroups[k];
        if (g) g.visible = k === (isWide ? 'forged_star' : 'turbine');
      });
    }
    for (const d of wheelDisposables) track(d);

    // Apply exact Aero Body Kit visuals
    if (isCarbon || isWide || isNeon) {
      const splitMat = isWide ? mats.stripeMat : mats.carbonMat;
      addPartMesh(carGroup, track(createCamberedSplitterGeo(isWide ? 1.2 : 1.14, 0.5, 0.065)), splitMat, casters, false, 0, 0.155, 2.24);
      autoKit.addSideSkirts(carGroup, mats, casters, false, isWide ? 1.1 : 1.05, 0.205, 1.08, splitMat);
      autoKit.addCanards(carGroup, mats, casters, false, 1.02, 0.29, 2.24);
      autoKit.addRearDiffuser(carGroup, mats, casters, false, 0.2, -2.26, 1.12);
      autoKit.addAirfoilWing(
        carGroup,
        mats,
        track,
        casters,
        false,
        isWide ? 2.46 : 2.38,
        isWide ? 1.4 : 1.44,
        -2.26,
        0.5,
        0.78,
        isWide || isNeon ? mats.stripeMat : mats.carbonMat,
        0.24,
        true
      );
    }

    if (isWide) {
      autoKit.addWheelArches(carGroup, mats, casters, false, 1.12, 1.34, -1.34, 0.47, 0.51, mats.stripeMat, true);
    }

    if (isCarbon) {
      const scoopGeo = track(new THREE.BoxGeometry(0.32, 0.11, 0.52));
      addPartMesh(carGroup, scoopGeo, mats.carbonMat, casters, false, 0, 1.34, -0.32);
    }

    if (isNeon) {
      const railGeo = track(new THREE.CylinderGeometry(0.032, 0.032, 2.68, 8));
      railGeo.rotateX(Math.PI / 2);
      for (const sx of [-1.05, 1.05]) {
        addPartMesh(carGroup, railGeo, mats.headlightMat, casters, false, sx, 0.205, 0);
      }
      const frontBarGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 8));
      frontBarGeo.rotateZ(Math.PI / 2);
      addPartMesh(carGroup, frontBarGeo, mats.headlightMat, casters, false, 0, 0.2, 2.25);
      const wingNeonGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 2.3, 8));
      wingNeonGeo.rotateZ(Math.PI / 2);
      addPartMesh(carGroup, wingNeonGeo, mats.headlightMat, casters, false, 0, 1.42, -2.04);
    }

    carGroup.scale.setScalar(0.56);
    root.add(carGroup);

    camera.position.set(2.15, 0.88, 2.32);
    camera.lookAt(0, 0.34, 0.05);
  });

  return url || '';
}

// ============================================================================
// 4. 3D Rear Diffuser + LED Taillight + Thruster Exhausts Preview
// ============================================================================
function renderExhaustStylePreview(style: ExhaustStyleId): string {
  const url = renderStudioScene(240, 144, (root, camera, ctx, track) => {
    const mats = makeStudioMaterials(ctx, track, {
      bodyColor: '#1e293b',
      accentColor: '#fb923c',
      paintFinish: 'metallic',
    });
    addStudioFloor(root, track, '#f97316', 1.4, 0);

    // Sculpted rear bumper fascia + LED taillights + carbon diffuser
    const bumperGeo = track(new THREE.BoxGeometry(1.88, 0.44, 0.38));
    const bumper = new THREE.Mesh(bumperGeo, mats.paintMat);
    bumper.position.set(0, 0.56, 0.14);
    root.add(bumper);

    const diffPlateGeo = track(new THREE.BoxGeometry(1.56, 0.14, 0.34));
    const diffPlate = new THREE.Mesh(diffPlateGeo, mats.carbonMat);
    diffPlate.position.set(0, 0.24, 0.06);
    root.add(diffPlate);

    const diffFinGeo = track(new THREE.BoxGeometry(0.034, 0.16, 0.36));
    for (const fx of [-0.58, -0.34, -0.12, 0.12, 0.34, 0.58]) {
      const fin = new THREE.Mesh(diffFinGeo, mats.darkAlloyMat);
      fin.position.set(fx, 0.23, 0.04);
      root.add(fin);
    }

    const tailGeo = track(new THREE.BoxGeometry(0.48, 0.06, 0.08));
    const tailBridgeGeo = track(new THREE.BoxGeometry(1.58, 0.032, 0.06));
    for (const sx of [-0.58, 0.58]) {
      const t = new THREE.Mesh(tailGeo, mats.brakeLightMat);
      t.position.set(sx, 0.68, -0.05);
      root.add(t);
    }
    const tb = new THREE.Mesh(tailBridgeGeo, mats.brakeLightMat);
    tb.position.set(0, 0.68, -0.055);
    root.add(tb);

    const plasmaMat = track(
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
      })
    );
    const coreMat = track(
      new THREE.MeshBasicMaterial({
        color: '#fffbeb',
      })
    );

    const addPipe = (x: number, y: number, z: number, rOuter: number, sides = 20, collarMat: THREE.Material = mats.carbonMat) => {
      const pipeGeo = track(new THREE.CylinderGeometry(rOuter, rOuter * 1.12, 0.34, sides));
      pipeGeo.rotateX(Math.PI / 2);
      const pipe = new THREE.Mesh(pipeGeo, collarMat);
      pipe.position.set(x, y, z);
      root.add(pipe);

      const lipGeo = track(new THREE.TorusGeometry(rOuter * 0.94, rOuter * 0.14, 10, sides));
      const lip = new THREE.Mesh(lipGeo, mats.chromeMat);
      lip.position.set(x, y, z - 0.17);
      if (sides === 6) lip.rotation.z = Math.PI / 6;
      root.add(lip);

      const boreGeo = track(new THREE.CylinderGeometry(rOuter * 0.7, rOuter * 0.7, 0.1, sides));
      boreGeo.rotateX(Math.PI / 2);
      const bore = new THREE.Mesh(boreGeo, plasmaMat);
      bore.position.set(x, y, z - 0.13);
      root.add(bore);

      const flameGeo = track(new THREE.ConeGeometry(rOuter * 0.52, 0.24, 14));
      flameGeo.rotateX(-Math.PI / 2);
      const flame = new THREE.Mesh(flameGeo, coreMat);
      flame.position.set(x, y, z - 0.25);
      root.add(flame);
    };

    if (style === 'dual') {
      addPipe(-0.38, 0.38, -0.05, 0.14);
      addPipe(0.38, 0.38, -0.05, 0.14);
    } else if (style === 'quad') {
      addPipe(-0.62, 0.38, -0.05, 0.115, 20, mats.alloyMat);
      addPipe(-0.36, 0.38, -0.05, 0.115, 20, mats.carbonMat);
      addPipe(0.36, 0.38, -0.05, 0.115, 20, mats.carbonMat);
      addPipe(0.62, 0.38, -0.05, 0.115, 20, mats.alloyMat);
    } else if (style === 'center_hex') {
      addPipe(0, 0.38, -0.08, 0.23, 6, mats.carbonMat);
    } else if (style === 'side_burner') {
      addPipe(-0.74, 0.38, -0.05, 0.15, 20, mats.stripeMat);
      addPipe(0.74, 0.38, -0.05, 0.15, 20, mats.stripeMat);
    } else {
      // twin_titan
      addPipe(-0.36, 0.38, -0.08, 0.19, 20, mats.stripeMat);
      addPipe(0.36, 0.38, -0.08, 0.19, 20, mats.stripeMat);
    }

    camera.position.set(0.62, 0.56, -1.58);
    camera.lookAt(0, 0.4, -0.05);
  });

  return url || '';
}

// ============================================================================
// 5. 3D Rocket Boost Thruster Flame + Mach Shockwave Rings Preview
// ============================================================================
function renderBoostColorPreview(colorId: BoostColorId): string {
  const url = renderStudioScene(200, 124, (root, camera, ctx, track) => {
    const palettes: Record<BoostColorId, { core: string; mid: string; outer: string }> = {
      fire: { core: '#fffbeb', mid: '#fb923c', outer: '#ea580c' },
      blue: { core: '#e0f2fe', mid: '#38bdf8', outer: '#1d4ed8' },
      purple: { core: '#fae8ff', mid: '#c084fc', outer: '#7e22ce' },
      emerald: { core: '#dcfce7', mid: '#4ade80', outer: '#047857' },
    };
    const pal = palettes[colorId];
    const mats = makeStudioMaterials(ctx, track, { accentColor: pal.mid });
    addStudioFloor(root, track, pal.mid, 1.35, -0.35);

    // Titanium nozzle assembly
    const nozzleGeo = track(new THREE.CylinderGeometry(0.16, 0.21, 0.34, 20));
    nozzleGeo.rotateZ(Math.PI / 2);
    const nozzle = new THREE.Mesh(nozzleGeo, mats.carbonMat);
    nozzle.position.set(0.65, 0.05, 0);
    root.add(nozzle);

    const lipGeo = track(new THREE.TorusGeometry(0.165, 0.025, 10, 22));
    lipGeo.rotateY(Math.PI / 2);
    const lip = new THREE.Mesh(lipGeo, mats.chromeMat);
    lip.position.set(0.48, 0.05, 0);
    root.add(lip);

    // Multi-layered glowing plasma plume
    const outerConeGeo = track(new THREE.ConeGeometry(0.24, 1.38, 22, 1, true));
    outerConeGeo.rotateZ(Math.PI / 2);
    const outerMat = track(
      new THREE.MeshBasicMaterial({
        color: pal.outer,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const outerCone = new THREE.Mesh(outerConeGeo, outerMat);
    outerCone.position.set(-0.22, 0.05, 0);
    root.add(outerCone);

    const midConeGeo = track(new THREE.ConeGeometry(0.16, 1.05, 18));
    midConeGeo.rotateZ(Math.PI / 2);
    const midMat = track(
      new THREE.MeshBasicMaterial({
        color: pal.mid,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const midCone = new THREE.Mesh(midConeGeo, midMat);
    midCone.position.set(-0.04, 0.05, 0);
    root.add(midCone);

    const coreConeGeo = track(new THREE.ConeGeometry(0.085, 0.64, 16));
    coreConeGeo.rotateZ(Math.PI / 2);
    const coreMat = track(new THREE.MeshBasicMaterial({ color: pal.core }));
    const coreCone = new THREE.Mesh(coreConeGeo, coreMat);
    coreCone.position.set(0.18, 0.05, 0);
    root.add(coreCone);

    // Shockwave Mach diamonds / torus rings
    for (let i = 0; i < 3; i++) {
      const rGeo = track(new THREE.TorusGeometry(0.18 + i * 0.04, 0.016, 8, 24));
      rGeo.rotateY(Math.PI / 2);
      const rMat = track(
        new THREE.MeshBasicMaterial({
          color: i === 0 ? pal.core : pal.mid,
          transparent: true,
          opacity: 0.85 - i * 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.position.set(0.25 - i * 0.26, 0.05, 0);
      root.add(ring);
    }

    camera.position.set(-0.15, 0.36, 1.42);
    camera.lookAt(0.02, 0.05, 0);
  });

  return url || '';
}

// ============================================================================
// 6. 3D Goal Explosions Mini-Arena Diorama Preview
// ============================================================================
export function renderGoalExplosionPreview(id: GoalExplosionId): string {
  const url = renderStudioScene(240, 144, (root, camera, ctx, track) => {
    const palettes: Record<GoalExplosionId, { accent: string; core: string; mid: string; outer: string }> = {
      classic: { accent: '#fb923c', core: '#fffbeb', mid: '#fb923c', outer: '#ea580c' },
      lightning: { accent: '#38bdf8', core: '#e0f2fe', mid: '#38bdf8', outer: '#1d4ed8' },
      singularity: { accent: '#c084fc', core: '#05030a', mid: '#c084fc', outer: '#6d28d9' },
      golden_wave: { accent: '#fbbf24', core: '#fffbeb', mid: '#fbbf24', outer: '#b45309' },
      dragon_nova: { accent: '#f97316', core: '#fef08a', mid: '#f97316', outer: '#dc2626' },
      sky_squadron: { accent: '#38bdf8', core: '#ffffff', mid: '#38bdf8', outer: '#f59e0b' },
      phoenix_nova: { accent: '#ff5500', core: '#fef08a', mid: '#f97316', outer: '#dc2626' },
      galaxy_vortex: { accent: '#a855f7', core: '#e0f2fe', mid: '#8b5cf6', outer: '#f472b6' },
      cyber_pulse: { accent: '#00f5d4', core: '#e0f2fe', mid: '#00f5d4', outer: '#f72585' },
      frost_shatter: { accent: '#38bdf8', core: '#ffffff', mid: '#7dd3fc', outer: '#0284c7' },
    };
    const pal = palettes[id];
    const mats = makeStudioMaterials(ctx, track, { accentColor: pal.accent });
    addStudioFloor(root, track, pal.accent, 1.65, 0);

    // Mini stadium goal frame behind explosion
    const postMat = track(
      new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        emissive: pal.accent,
        emissiveIntensity: 0.45,
        metalness: 0.85,
        roughness: 0.2,
      })
    );
    const postGeo = track(new THREE.CylinderGeometry(0.04, 0.04, 0.92, 12));
    for (const px of [-0.92, 0.92]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, 0.46, -0.45);
      root.add(post);
    }
    const barGeo = track(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 12));
    barGeo.rotateZ(Math.PI / 2);
    const crossbar = new THREE.Mesh(barGeo, postMat);
    crossbar.position.set(0, 0.92, -0.45);
    root.add(crossbar);

    const cy = 0.46;

    if (id === 'singularity') {
      const bhGeo = track(new THREE.SphereGeometry(0.28, 24, 24));
      const bhMat = track(new THREE.MeshBasicMaterial({ color: '#030208' }));
      const bh = new THREE.Mesh(bhGeo, bhMat);
      bh.position.set(0, cy, 0);
      root.add(bh);

      const haloGeo = track(new THREE.TorusGeometry(0.32, 0.025, 10, 32));
      const haloMat = track(new THREE.MeshBasicMaterial({ color: '#e879f9' }));
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(0, cy, 0);
      root.add(halo);

      for (let i = 0; i < 3; i++) {
        const ringGeo = track(new THREE.TorusGeometry(0.46 + i * 0.14, 0.018, 8, 36));
        const ringMat = track(
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? '#c084fc' : '#818cf8',
            transparent: true,
            opacity: 0.85 - i * 0.2,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const r = new THREE.Mesh(ringGeo, ringMat);
        r.position.set(0, cy, 0);
        r.rotation.set(Math.PI * 0.38 + i * 0.22, i * 0.4, 0.3);
        root.add(r);
      }
    } else if (id === 'lightning') {
      const coreGeo = track(new THREE.SphereGeometry(0.22, 20, 20));
      const core = new THREE.Mesh(coreGeo, track(new THREE.MeshBasicMaterial({ color: '#e0f2fe' })));
      core.position.set(0, cy, 0);
      root.add(core);

      const boltMat = track(
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const pts = [
          new THREE.Vector3(0, cy, 0),
          new THREE.Vector3(Math.cos(a) * 0.32, cy + Math.sin(a) * 0.28 + 0.08, 0.14),
          new THREE.Vector3(Math.cos(a + 0.18) * 0.56, cy + Math.sin(a + 0.18) * 0.44 - 0.06, -0.08),
          new THREE.Vector3(Math.cos(a) * 0.82, cy + Math.sin(a) * 0.58, 0.1),
        ];
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = track(new THREE.TubeGeometry(curve, 12, 0.022, 6, false));
        root.add(new THREE.Mesh(tubeGeo, boltMat));
      }
    } else if (id === 'golden_wave') {
      const coreGeo = track(new THREE.SphereGeometry(0.24, 24, 24));
      const core = new THREE.Mesh(coreGeo, track(new THREE.MeshBasicMaterial({ color: '#fffbeb' })));
      core.position.set(0, cy, 0);
      root.add(core);

      for (let i = 0; i < 4; i++) {
        const wGeo = track(new THREE.TorusGeometry(0.34 + i * 0.18, 0.026 - i * 0.004, 10, 36));
        const wMat = track(
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? '#fbbf24' : '#fef08a',
            transparent: true,
            opacity: 0.9 - i * 0.16,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const wave = new THREE.Mesh(wGeo, wMat);
        wave.position.set(0, cy, 0);
        wave.rotation.set(Math.PI * 0.42, i * 0.18, 0);
        root.add(wave);
      }
    } else if (id === 'dragon_nova') {
      // Central fiery plasma pillar + twin spiraling flame dragons with horned/winged glowing-eyed heads
      const pillarGeo = track(new THREE.CylinderGeometry(0.11, 0.28, 1.25, 14, 1, true));
      pillarGeo.translate(0, 0.62, 0);
      const pillarMat = track(
        new THREE.MeshBasicMaterial({
          color: '#fb923c',
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      root.add(new THREE.Mesh(pillarGeo, pillarMat));

      const dragonBodyMat = track(
        new THREE.MeshStandardMaterial({
          color: '#f97316',
          emissive: '#ea580c',
          emissiveIntensity: 1.6,
          roughness: 0.25,
          metalness: 0.45,
        })
      );
      const dragonEyeMat = track(new THREE.MeshBasicMaterial({ color: '#fef08a' }));
      const snoutGeo = track(new THREE.ConeGeometry(0.11, 0.34, 5));
      snoutGeo.rotateX(Math.PI / 2);
      const hornGeo = track(new THREE.ConeGeometry(0.032, 0.26, 4));
      const eyeGeo = track(new THREE.OctahedronGeometry(0.028, 0));

      for (let d = 0; d < 2; d++) {
        const phase = d * Math.PI;
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 16; k++) {
          const u = k / 16;
          const a = phase + u * Math.PI * 2.5;
          const rad = 0.22 + Math.sin(u * Math.PI * 0.85) * 0.32;
          pts.push(new THREE.Vector3(Math.cos(a) * rad, 0.1 + u * 0.96, Math.sin(a) * rad * 0.75));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = track(new THREE.TubeGeometry(curve, 24, 0.052, 8, false));
        root.add(new THREE.Mesh(tubeGeo, dragonBodyMat));

        const topPt = pts[pts.length - 1];
        const head = new THREE.Group();
        head.add(new THREE.Mesh(snoutGeo, dragonBodyMat));
        for (const sx of [-1, 1]) {
          const horn = new THREE.Mesh(hornGeo, dragonEyeMat);
          horn.position.set(sx * 0.06, 0.08, -0.06);
          horn.rotation.set(-0.7, 0, -sx * 0.45);
          const eye = new THREE.Mesh(eyeGeo, dragonEyeMat);
          eye.position.set(sx * 0.05, 0.025, 0.08);
          head.add(horn, eye);
        }
        head.position.copy(topPt);
        head.lookAt(topPt.x * 0.5, topPt.y + 0.18, topPt.z + 0.25);
        root.add(head);
      }
    } else if (id === 'sky_squadron') {
      // Sculpted flying rocket-cars sweeping horizontally across sky leaving rainbow smoke banner
      const bannerGeo = track(new THREE.PlaneGeometry(1.15, 0.24));
      const bannerCanvas = document.createElement('canvas');
      bannerCanvas.width = 256;
      bannerCanvas.height = 64;
      const bctx = bannerCanvas.getContext('2d');
      if (bctx) {
        bctx.fillStyle = 'rgba(56,189,248,0.18)';
        bctx.fillRect(0, 0, 256, 64);
        bctx.fillStyle = '#ffffff';
        bctx.font = '900 32px sans-serif';
        bctx.textAlign = 'center';
        bctx.textBaseline = 'middle';
        bctx.fillText('SKY VIP', 128, 34);
      }
      const bTex = track(new THREE.CanvasTexture(bannerCanvas));
      bTex.colorSpace = THREE.SRGBColorSpace;
      const banner = new THREE.Mesh(
        bannerGeo,
        track(
          new THREE.MeshBasicMaterial({
            map: bTex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        )
      );
      banner.position.set(-0.1, 0.72, 0.05);
      root.add(banner);

      const carBodyGeo = track(new THREE.BoxGeometry(0.14, 0.055, 0.28));
      const wingGeo = track(new THREE.BoxGeometry(0.32, 0.02, 0.12));
      for (let i = 0; i < 3; i++) {
        const yPos = 0.56 + i * 0.16;
        const xEnd = 0.42 + (i % 2) * 0.16;
        const trailGeo = track(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(-0.72, yPos - 0.22, -0.2),
              new THREE.Vector3(-0.1, yPos - 0.04, 0.08),
              new THREE.Vector3(xEnd, yPos, 0.22),
            ]),
            14,
            0.022,
            6,
            false
          )
        );
        root.add(
          new THREE.Mesh(
            trailGeo,
            track(
              new THREE.MeshBasicMaterial({
                color: i === 1 ? '#fde047' : '#38bdf8',
                transparent: true,
                opacity: 0.88,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
              })
            )
          )
        );
        const jet = new THREE.Group();
        jet.add(new THREE.Mesh(carBodyGeo, mats.chromeMat));
        jet.add(new THREE.Mesh(wingGeo, mats.stripeMat));
        jet.position.set(xEnd, yPos, 0.22);
        jet.rotation.y = Math.PI * 0.42;
        root.add(jet);
      }
    } else if (id === 'phoenix_nova') {
      const phMat = track(
        new THREE.MeshBasicMaterial({
          color: '#ff5500',
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const wingGeo = track(new THREE.BoxGeometry(0.68, 0.04, 0.24));
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(wingGeo, phMat);
        wing.position.set(sx * 0.38, 0.62, 0.08);
        wing.rotation.z = sx * 0.42;
        root.add(wing);
      }
      const core = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.14, 0.52, 6)),
        track(new THREE.MeshBasicMaterial({ color: '#fef08a' }))
      );
      core.position.set(0, 0.56, 0.08);
      root.add(core);
    } else if (id === 'galaxy_vortex') {
      const bh = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.18, 16, 16)),
        track(new THREE.MeshBasicMaterial({ color: '#e0f2fe' }))
      );
      bh.position.set(0, cy, 0);
      root.add(bh);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, cy, 0),
          new THREE.Vector3(Math.cos(a + 0.6) * 0.34, cy + 0.08, Math.sin(a + 0.6) * 0.28),
          new THREE.Vector3(Math.cos(a + 1.4) * 0.72, cy + 0.14, Math.sin(a + 1.4) * 0.56),
        ]);
        const arm = new THREE.Mesh(
          track(new THREE.TubeGeometry(curve, 16, 0.025, 6, false)),
          track(
            new THREE.MeshBasicMaterial({
              color: i % 2 === 0 ? '#a855f7' : '#38bdf8',
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          )
        );
        root.add(arm);
      }
    } else if (id === 'cyber_pulse') {
      const holo = new THREE.Mesh(
        track(new THREE.IcosahedronGeometry(0.48, 1)),
        track(
          new THREE.MeshBasicMaterial({
            color: '#00f5d4',
            wireframe: true,
            transparent: true,
            opacity: 0.9,
          })
        )
      );
      holo.position.set(0, cy + 0.05, 0);
      root.add(holo);
      const boxGeo = track(new THREE.BoxGeometry(0.1, 0.1, 0.1));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const c = new THREE.Mesh(
          boxGeo,
          track(new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#f72585' : '#00f5d4' }))
        );
        c.position.set(Math.cos(a) * 0.58, cy + Math.sin(a * 2) * 0.22, Math.sin(a) * 0.25);
        root.add(c);
      }
    } else if (id === 'frost_shatter') {
      const iceMat = track(
        new THREE.MeshStandardMaterial({
          color: '#e0f2fe',
          emissive: '#0284c7',
          emissiveIntensity: 1.1,
          roughness: 0.1,
          metalness: 0.25,
        })
      );
      const spireGeo = track(new THREE.ConeGeometry(0.09, 0.65, 5));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const sp = new THREE.Mesh(spireGeo, iceMat);
        sp.position.set(Math.cos(a) * 0.34, 0.32, Math.sin(a) * 0.24);
        sp.rotation.set(Math.sin(a) * 0.4, a, -Math.cos(a) * 0.4);
        root.add(sp);
      }
    } else {
      // classic shockwave + shard burst
      const coreGeo = track(new THREE.SphereGeometry(0.24, 20, 20));
      const core = new THREE.Mesh(coreGeo, track(new THREE.MeshBasicMaterial({ color: '#ffffff' })));
      core.position.set(0, cy, 0);
      root.add(core);

      const glowGeo = track(new THREE.SphereGeometry(0.42, 20, 20));
      const glow = new THREE.Mesh(
        glowGeo,
        track(
          new THREE.MeshBasicMaterial({
            color: '#fb923c',
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        )
      );
      glow.position.set(0, cy, 0);
      root.add(glow);

      const ringGeo = track(new THREE.TorusGeometry(0.58, 0.025, 10, 32));
      const ring = new THREE.Mesh(
        ringGeo,
        track(
          new THREE.MeshBasicMaterial({
            color: '#38bdf8',
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        )
      );
      ring.position.set(0, cy, 0);
      ring.rotation.x = Math.PI * 0.35;
      root.add(ring);

      const shardGeo = track(new THREE.ConeGeometry(0.035, 0.2, 6));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const sh = new THREE.Mesh(shardGeo, track(new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#fb923c' : '#fde047' })));
        sh.position.set(Math.cos(a) * 0.45, cy + Math.sin(a) * 0.35, 0.15);
        sh.rotation.z = a - Math.PI / 2;
        root.add(sh);
      }
    }

    camera.position.set(0.35, 0.72, 1.98);
    camera.lookAt(0, 0.44, -0.08);
  });

  return url || '';
}

export function renderTopperStylePreview(style: TopperStyleId): string {
  const url = renderStudioScene(200, 136, (root, camera, ctx, track) => {
    const mats = makeStudioMaterials(ctx, track, {
      bodyColor: '#0284c7',
      accentColor: '#38bdf8',
      paintFinish: 'metallic',
    });
    const roofPlateGeo = track(new THREE.BoxGeometry(0.95, 0.06, 0.95));
    const roofPlate = new THREE.Mesh(roofPlateGeo, mats.paintMat);
    roofPlate.position.y = -0.03;
    root.add(roofPlate);
    addStudioFloor(root, track, '#38bdf8', 0.85, -0.06);

    const localDisposables: Array<{ dispose: () => void }> = [];
    const topperSys = createRoofTopperSystem(mats, localDisposables, [], false);
    for (const d of localDisposables) track(d);
    topperSys.setStyle(style);
    topperSys.root.position.set(0, 0, 0);
    topperSys.root.rotation.y = 0.35;
    topperSys.root.scale.setScalar(1.35);
    root.add(topperSys.root);

    camera.position.set(0.76, 0.62, 1.14);
    camera.lookAt(0, 0.22, 0);
  });

  return url || '';
}

export function createEmptyPartThumbnails(): PartThumbnailMap {
  return {
    paintFinishes: { gloss: '', matte: '', metallic: '', pearl: '', chrome: '' },
    chassisTrims: { stock: '', carbon_aero: '', gt_wide: '', cyber_neon: '' },
    exhaustStyles: { dual: '', quad: '', center_hex: '', side_burner: '', twin_titan: '' },
    boostColors: { fire: '', blue: '', purple: '', emerald: '' },
    wheelStyles: { sport: '', turbine: '', aero_blade: '', forged_star: '', crown_gold: '' },
    wheelFinishes: { alloy: '', gold: '', carbon: '' },
    topperStyles: {
      none: '',
      turbo_fin: '',
      propeller: '',
      viking_horns: '',
      halo: '',
      crown: '',
      baseball_cap: '',
      top_hat: '',
      cowboy_hat: '',
      wizard_hat: '',
      sombrero: '',
      mohawk: '',
      devil_horns: '',
      party_hat: '',
      police_siren: '',
      fez_hat: '',
      shemagh_agal: '',
      cat_ears: '',
      shark_fin: '',
      chef_hat: '',
      pirate_hat: '',
      royal_turban: '',
      astronaut_helmet: '',
      samurai_helmet: '',
      flame_crown: '',
    },
    goalExplosions: {
      classic: '',
      lightning: '',
      singularity: '',
      golden_wave: '',
      dragon_nova: '',
      sky_squadron: '',
      phoenix_nova: '',
      galaxy_vortex: '',
      cyber_pulse: '',
      frost_shatter: '',
    },
  };
}

let livePartialParts: PartThumbnailMap | null = null;
const partProgressListeners = new Set<(partial: PartThumbnailMap) => void>();

export function getCachedPartThumbnails(): PartThumbnailMap | null {
  return cachedParts ?? livePartialParts;
}

let asyncPartsPromise: Promise<PartThumbnailMap> | null = null;

function snapshotPartThumbs(src: PartThumbnailMap): PartThumbnailMap {
  return {
    paintFinishes: { ...src.paintFinishes },
    chassisTrims: { ...src.chassisTrims },
    exhaustStyles: { ...src.exhaustStyles },
    boostColors: { ...src.boostColors },
    wheelStyles: { ...src.wheelStyles },
    wheelFinishes: { ...src.wheelFinishes },
    topperStyles: { ...src.topperStyles },
    goalExplosions: { ...src.goalExplosions },
  };
}

export function loadAndRenderPartThumbnailsAsync(
  onProgress?: (partial: PartThumbnailMap) => void,
  quality?: QualityPresetId
): Promise<PartThumbnailMap> {
  if (quality) activeStudioQuality = quality;
  if (cachedParts) {
    return Promise.resolve(cachedParts);
  }
  if (onProgress) {
    partProgressListeners.add(onProgress);
    if (livePartialParts) {
      onProgress(livePartialParts);
    }
  }
  if (asyncPartsPromise) {
    return asyncPartsPromise;
  }

  asyncPartsPromise = (async () => {
    const touchMobile = isTouchMobile();
    const qTier = resolveStudioQuality();
    const isLowOrNokia = qTier === 'nokia' || qTier === 'low';
    const out = createEmptyPartThumbnails();
    livePartialParts = snapshotPartThumbs(out);
    const yieldFrame = () =>
      waitUntilThumbnailWorkResumed(isLowOrNokia ? 34 : touchMobile ? 28 : qTier === 'medium' ? 20 : 14);

    // Render VIP showcase categories first (explosions, rims, body kits) so Redeem & Garage populate immediately
    const tasks: Array<() => void> = [
      () => { out.goalExplosions.classic = renderGoalExplosionPreview('classic'); },
      () => { out.goalExplosions.lightning = renderGoalExplosionPreview('lightning'); },
      () => { out.goalExplosions.singularity = renderGoalExplosionPreview('singularity'); },
      () => { out.goalExplosions.golden_wave = renderGoalExplosionPreview('golden_wave'); },
      () => { out.goalExplosions.dragon_nova = renderGoalExplosionPreview('dragon_nova'); },
      () => { out.goalExplosions.sky_squadron = renderGoalExplosionPreview('sky_squadron'); },
      () => { out.goalExplosions.phoenix_nova = renderGoalExplosionPreview('phoenix_nova'); },
      () => { out.goalExplosions.galaxy_vortex = renderGoalExplosionPreview('galaxy_vortex'); },
      () => { out.goalExplosions.cyber_pulse = renderGoalExplosionPreview('cyber_pulse'); },
      () => { out.goalExplosions.frost_shatter = renderGoalExplosionPreview('frost_shatter'); },
      () => { out.wheelStyles.crown_gold = renderWheelPreview('crown_gold', '#fbbf24', 'gold'); },
      () => { out.wheelStyles.turbine = renderWheelPreview('turbine', '#d1d5db', 'alloy'); },
      () => { out.wheelStyles.forged_star = renderWheelPreview('forged_star', '#d1d5db', 'alloy'); },
      () => { out.wheelStyles.aero_blade = renderWheelPreview('aero_blade', '#d1d5db', 'alloy'); },
      () => { out.wheelStyles.sport = renderWheelPreview('sport', '#d1d5db', 'alloy'); },
      () => { out.chassisTrims.carbon_aero = renderChassisTrimPreview('carbon_aero'); },
      () => { out.chassisTrims.gt_wide = renderChassisTrimPreview('gt_wide'); },
      () => { out.chassisTrims.cyber_neon = renderChassisTrimPreview('cyber_neon'); },
      () => { out.chassisTrims.stock = renderChassisTrimPreview('stock'); },
      () => { out.paintFinishes.gloss = renderPaintFinishPreview('gloss'); },
      () => { out.paintFinishes.matte = renderPaintFinishPreview('matte'); },
      () => { out.paintFinishes.metallic = renderPaintFinishPreview('metallic'); },
      () => { out.paintFinishes.pearl = renderPaintFinishPreview('pearl'); },
      () => { out.paintFinishes.chrome = renderPaintFinishPreview('chrome'); },
      () => { out.exhaustStyles.dual = renderExhaustStylePreview('dual'); },
      () => { out.exhaustStyles.quad = renderExhaustStylePreview('quad'); },
      () => { out.exhaustStyles.center_hex = renderExhaustStylePreview('center_hex'); },
      () => { out.exhaustStyles.side_burner = renderExhaustStylePreview('side_burner'); },
      () => { out.exhaustStyles.twin_titan = renderExhaustStylePreview('twin_titan'); },
      () => { out.boostColors.fire = renderBoostColorPreview('fire'); },
      () => { out.boostColors.blue = renderBoostColorPreview('blue'); },
      () => { out.boostColors.purple = renderBoostColorPreview('purple'); },
      () => { out.boostColors.emerald = renderBoostColorPreview('emerald'); },
      () => { out.wheelFinishes.alloy = renderWheelPreview('forged_star', '#d1d5db', 'alloy'); },
      () => { out.wheelFinishes.gold = renderWheelPreview('crown_gold', '#fbbf24', 'gold'); },
      () => { out.wheelFinishes.carbon = renderWheelPreview('aero_blade', '#334155', 'carbon'); },
      () => { out.topperStyles.none = renderTopperStylePreview('none'); },
      () => { out.topperStyles.turbo_fin = renderTopperStylePreview('turbo_fin'); },
      () => { out.topperStyles.propeller = renderTopperStylePreview('propeller'); },
      () => { out.topperStyles.viking_horns = renderTopperStylePreview('viking_horns'); },
      () => { out.topperStyles.halo = renderTopperStylePreview('halo'); },
      () => { out.topperStyles.crown = renderTopperStylePreview('crown'); },
      () => { out.topperStyles.baseball_cap = renderTopperStylePreview('baseball_cap'); },
      () => { out.topperStyles.top_hat = renderTopperStylePreview('top_hat'); },
      () => { out.topperStyles.cowboy_hat = renderTopperStylePreview('cowboy_hat'); },
      () => { out.topperStyles.wizard_hat = renderTopperStylePreview('wizard_hat'); },
      () => { out.topperStyles.sombrero = renderTopperStylePreview('sombrero'); },
      () => { out.topperStyles.mohawk = renderTopperStylePreview('mohawk'); },
      () => { out.topperStyles.devil_horns = renderTopperStylePreview('devil_horns'); },
      () => { out.topperStyles.party_hat = renderTopperStylePreview('party_hat'); },
      () => { out.topperStyles.police_siren = renderTopperStylePreview('police_siren'); },
      () => { out.topperStyles.fez_hat = renderTopperStylePreview('fez_hat'); },
      () => { out.topperStyles.shemagh_agal = renderTopperStylePreview('shemagh_agal'); },
      () => { out.topperStyles.cat_ears = renderTopperStylePreview('cat_ears'); },
      () => { out.topperStyles.shark_fin = renderTopperStylePreview('shark_fin'); },
      () => { out.topperStyles.chef_hat = renderTopperStylePreview('chef_hat'); },
      () => { out.topperStyles.pirate_hat = renderTopperStylePreview('pirate_hat'); },
      () => { out.topperStyles.royal_turban = renderTopperStylePreview('royal_turban'); },
      () => { out.topperStyles.astronaut_helmet = renderTopperStylePreview('astronaut_helmet'); },
      () => { out.topperStyles.samurai_helmet = renderTopperStylePreview('samurai_helmet'); },
      () => { out.topperStyles.flame_crown = renderTopperStylePreview('flame_crown'); },
    ];

    try {
      for (let i = 0; i < tasks.length; i++) {
        tasks[i]();
        if ((i + 1) % 8 === 0 || i + 1 === tasks.length) {
          const snap = snapshotPartThumbs(out);
          livePartialParts = snap;
          partProgressListeners.forEach((cb) => cb(snap));
        }
        await yieldFrame();
      }

      cachedParts = out;
      livePartialParts = out;
      partProgressListeners.forEach((cb) => cb(out));
      partProgressListeners.clear();
      return out;
    } finally {
      disposeStudioContext();
    }
  })();

  return asyncPartsPromise;
}

export function getPartThumbnails(): PartThumbnailMap {
  if (cachedParts) return cachedParts;

  cachedParts = {
    paintFinishes: {
      gloss: renderPaintFinishPreview('gloss'),
      matte: renderPaintFinishPreview('matte'),
      metallic: renderPaintFinishPreview('metallic'),
      pearl: renderPaintFinishPreview('pearl'),
      chrome: renderPaintFinishPreview('chrome'),
    },
    chassisTrims: {
      stock: renderChassisTrimPreview('stock'),
      carbon_aero: renderChassisTrimPreview('carbon_aero'),
      gt_wide: renderChassisTrimPreview('gt_wide'),
      cyber_neon: renderChassisTrimPreview('cyber_neon'),
    },
    exhaustStyles: {
      dual: renderExhaustStylePreview('dual'),
      quad: renderExhaustStylePreview('quad'),
      center_hex: renderExhaustStylePreview('center_hex'),
      side_burner: renderExhaustStylePreview('side_burner'),
      twin_titan: renderExhaustStylePreview('twin_titan'),
    },
    boostColors: {
      fire: renderBoostColorPreview('fire'),
      blue: renderBoostColorPreview('blue'),
      purple: renderBoostColorPreview('purple'),
      emerald: renderBoostColorPreview('emerald'),
    },
    wheelStyles: {
      sport: renderWheelPreview('sport', '#d1d5db', 'alloy'),
      turbine: renderWheelPreview('turbine', '#d1d5db', 'alloy'),
      aero_blade: renderWheelPreview('aero_blade', '#d1d5db', 'alloy'),
      forged_star: renderWheelPreview('forged_star', '#d1d5db', 'alloy'),
      crown_gold: renderWheelPreview('crown_gold', '#fbbf24', 'gold'),
    },
    wheelFinishes: {
      alloy: renderWheelPreview('forged_star', '#d1d5db', 'alloy'),
      gold: renderWheelPreview('crown_gold', '#fbbf24', 'gold'),
      carbon: renderWheelPreview('aero_blade', '#334155', 'carbon'),
    },
    topperStyles: {
      none: renderTopperStylePreview('none'),
      turbo_fin: renderTopperStylePreview('turbo_fin'),
      propeller: renderTopperStylePreview('propeller'),
      viking_horns: renderTopperStylePreview('viking_horns'),
      halo: renderTopperStylePreview('halo'),
      crown: renderTopperStylePreview('crown'),
      baseball_cap: renderTopperStylePreview('baseball_cap'),
      top_hat: renderTopperStylePreview('top_hat'),
      cowboy_hat: renderTopperStylePreview('cowboy_hat'),
      wizard_hat: renderTopperStylePreview('wizard_hat'),
      sombrero: renderTopperStylePreview('sombrero'),
      mohawk: renderTopperStylePreview('mohawk'),
      devil_horns: renderTopperStylePreview('devil_horns'),
      party_hat: renderTopperStylePreview('party_hat'),
      police_siren: renderTopperStylePreview('police_siren'),
      fez_hat: renderTopperStylePreview('fez_hat'),
      shemagh_agal: renderTopperStylePreview('shemagh_agal'),
      cat_ears: renderTopperStylePreview('cat_ears'),
      shark_fin: renderTopperStylePreview('shark_fin'),
      chef_hat: renderTopperStylePreview('chef_hat'),
      pirate_hat: renderTopperStylePreview('pirate_hat'),
      royal_turban: renderTopperStylePreview('royal_turban'),
      astronaut_helmet: renderTopperStylePreview('astronaut_helmet'),
      samurai_helmet: renderTopperStylePreview('samurai_helmet'),
      flame_crown: renderTopperStylePreview('flame_crown'),
    },
    goalExplosions: {
      classic: renderGoalExplosionPreview('classic'),
      lightning: renderGoalExplosionPreview('lightning'),
      singularity: renderGoalExplosionPreview('singularity'),
      golden_wave: renderGoalExplosionPreview('golden_wave'),
      dragon_nova: renderGoalExplosionPreview('dragon_nova'),
      sky_squadron: renderGoalExplosionPreview('sky_squadron'),
      phoenix_nova: renderGoalExplosionPreview('phoenix_nova'),
      galaxy_vortex: renderGoalExplosionPreview('galaxy_vortex'),
      cyber_pulse: renderGoalExplosionPreview('cyber_pulse'),
      frost_shatter: renderGoalExplosionPreview('frost_shatter'),
    },
  };

  disposeStudioContext();
  return cachedParts;
}
