import * as THREE from 'three';
import { BIG_BOOST_COORDS, SMALL_BOOST_COORDS } from './constants';
import { QualityPresetId } from './types';

export interface BoostPickupResult {
  amountAdded: number;
  isBig: boolean;
}

export interface BoostPadsSystem {
  group: THREE.Group;
  setQuality: (quality: QualityPresetId) => void;
  reset: () => void;
  tryCollect: (
    carX: number,
    carY: number,
    carZ: number,
    currentBoost: number,
    fwdX?: number,
    fwdZ?: number
  ) => BoostPickupResult | null;
  isBigReady: (index: number) => boolean;
  getPackedMask: () => number[];
  applyPackedMask: (mask: number[]) => void;
  stepTimers: (dt: number, elapsed?: number) => void;
  updateVisuals: (elapsed: number, force?: boolean) => void;
  update: (
    dt: number,
    elapsed: number,
    carX: number,
    carY: number,
    carZ: number,
    currentBoost: number,
    fwdX?: number,
    fwdZ?: number
  ) => BoostPickupResult | null;
  dispose: () => void;
}

// Pre-allocated scratch math helpers (zero GC)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _cReady = new THREE.Color(0xffb32c);
const _cEmpty = new THREE.Color(0x222c3d);

const BIG_RESPAWN_TIME = 10.0;
const SMALL_RESPAWN_TIME = 4.0;

/**
 * Attaches a camera-facing spherical billboard transform to a MeshBasicMaterial
 * so all InstancedMesh quads smoothly face every camera (main, split-screen, replay)
 * in a single lightweight GPU draw call.
 */
function makeSphericalBillboardMaterial(opts: {
  map: THREE.Texture;
  blending?: THREE.Blending;
  opacity?: number;
}): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    map: opts.map,
    transparent: true,
    opacity: opts.opacity ?? 1,
    blending: opts.blending ?? THREE.NormalBlending,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });
  mat.customProgramCacheKey = () => 'rl-boost-spherical-billboard-v2';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 mvPosition = vec4( 0.0, 0.0, 0.0, 1.0 );
      float bScaleX = 1.0;
      float bScaleY = 1.0;
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
        bScaleX = length( instanceMatrix[ 0 ].xyz );
        bScaleY = length( instanceMatrix[ 1 ].xyz );
      #endif
      mvPosition = modelViewMatrix * mvPosition;
      mvPosition.xy += transformed.xy * vec2( bScaleX, bScaleY );
      gl_Position = projectionMatrix * mvPosition;
      `
    );
  };
  return mat;
}

/**
 * Cylindrical Y-axis billboard for the upward Rocket League boost light pillar.
 * Keeps the vertical energy column standing upright on the pad while rotating around Y toward camera.
 */
function makeVerticalBeamBillboardMaterial(map: THREE.Texture): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  mat.customProgramCacheKey = () => 'rl-boost-vertical-beam-v2';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 localCenter = vec4( 0.0, 0.0, 0.0, 1.0 );
      float bScaleX = 1.0;
      float bScaleY = 1.0;
      #ifdef USE_INSTANCING
        localCenter = instanceMatrix * localCenter;
        bScaleX = length( instanceMatrix[ 0 ].xyz );
        bScaleY = length( instanceMatrix[ 1 ].xyz );
      #endif
      vec4 worldCenter = modelMatrix * localCenter;
      vec3 toCam = normalize( vec3( cameraPosition.x - worldCenter.x, 0.0, cameraPosition.z - worldCenter.z ) + vec3( 0.0, 0.0, 0.0001 ) );
      vec3 rightDir = vec3( toCam.z, 0.0, -toCam.x );
      vec3 worldVert = worldCenter.xyz + rightDir * ( transformed.x * bScaleX ) + vec3( 0.0, transformed.y * bScaleY, 0.0 );
      vec4 mvPosition = viewMatrix * vec4( worldVert, 1.0 );
      gl_Position = projectionMatrix * mvPosition;
      `
    );
  };
  return mat;
}

/**
 * Sleek Rocket League metallic boost socket base plate (distinct dark housing with golden rim indicator for big 100% boost!).
 */
function createMetalPadBaseTexture(isBig: boolean): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s * 0.5;
  const cy = s * 0.5;

  ctx.clearRect(0, 0, s, s);

  // Soft ground contact shadow
  const shadowGrad = ctx.createRadialGradient(cx, cy, s * 0.22, cx, cy, s * 0.49);
  shadowGrad.addColorStop(0, 'rgba(3, 6, 12, 0.9)');
  shadowGrad.addColorStop(0.72, 'rgba(3, 6, 12, 0.48)');
  shadowGrad.addColorStop(1, 'rgba(3, 6, 12, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.49, 0, Math.PI * 2);
  ctx.fill();

  const outerR = s * 0.42;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = cx + Math.cos(a) * outerR;
    const y = cy + Math.sin(a) * outerR;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const bezelGrad = ctx.createLinearGradient(0, 0, s, s);
  bezelGrad.addColorStop(0, isBig ? '#b45309' : '#475569');
  bezelGrad.addColorStop(0.5, isBig ? '#78350f' : '#1e293b');
  bezelGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bezelGrad;
  ctx.fill();
  ctx.lineWidth = isBig ? 6 : 4;
  ctx.strokeStyle = isBig ? '#fbbf24' : '#64748b';
  ctx.stroke();

  // Recessed inner dark emitter well
  const wellGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, s * 0.30);
  wellGrad.addColorStop(0, isBig ? '#1c1002' : '#05080f');
  wellGrad.addColorStop(0.8, isBig ? '#381c02' : '#0b1220');
  wellGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = wellGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.30, 0, Math.PI * 2);
  ctx.fill();

  // Distinct warning chevrons / amber lights on Big Boost Pads so they stand out instantly!
  if (isBig) {
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const x0 = cx + Math.cos(a) * (s * 0.23);
      const y0 = cy + Math.sin(a) * (s * 0.23);
      const x1 = cx + Math.cos(a) * (s * 0.35);
      const y1 = cy + Math.sin(a) * (s * 0.35);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }

  // Corner rivets
  const boltCount = isBig ? 8 : 4;
  ctx.fillStyle = isBig ? '#fde68a' : '#94a3b8';
  for (let i = 0; i < boltCount; i++) {
    const a = (i / boltCount) * Math.PI * 2;
    const bx = cx + Math.cos(a) * (s * 0.36);
    const by = cy + Math.sin(a) * (s * 0.36);
    ctx.beginPath();
    ctx.arc(bx, by, isBig ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rocket League glowing floor emitter ring texture.
 */
function createPadLedGlowTexture(isBig: boolean): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s * 0.5;
  const cy = s * 0.5;

  ctx.clearRect(0, 0, s, s);

  const outer = ctx.createRadialGradient(cx, cy, s * 0.05, cx, cy, s * 0.48);
  outer.addColorStop(0, isBig ? 'rgba(255, 240, 180, 0.99)' : 'rgba(255, 250, 230, 0.95)');
  outer.addColorStop(0.3, isBig ? 'rgba(255, 170, 20, 0.88)' : 'rgba(255, 210, 120, 0.78)');
  outer.addColorStop(0.65, isBig ? 'rgba(255, 95, 0, 0.42)' : 'rgba(255, 160, 45, 0.25)');
  outer.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, s, s);

  const segs = isBig ? 6 : 8;
  const gap = isBig ? 0.12 : 0.14;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = isBig ? 16 : 11;
  ctx.lineCap = 'round';
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2 + gap;
    const a1 = ((i + 1) / segs) * Math.PI * 2 - gap;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.25, a0, a1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-res Rocket League 100% Full Boost Plasma Orb Image (512x512 CanvasTexture).
 */
function createRocketLeagueBigOrbTexture(): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s * 0.5;
  const cy = s * 0.5;

  ctx.clearRect(0, 0, s, s);

  // Large radiant amber glow bloom (instantly distinguishes 100% water/boost from small pads!)
  const outerBloom = ctx.createRadialGradient(cx, cy, s * 0.1, cx, cy, s * 0.49);
  outerBloom.addColorStop(0, 'rgba(255, 210, 80, 0.95)');
  outerBloom.addColorStop(0.32, 'rgba(255, 135, 10, 0.65)');
  outerBloom.addColorStop(0.68, 'rgba(255, 75, 0, 0.22)');
  outerBloom.addColorStop(1, 'rgba(255, 50, 0, 0)');
  ctx.fillStyle = outerBloom;
  ctx.fillRect(0, 0, s, s);

  // Golden outer energy ring with 4 glowing satellite flares
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 235, 150, 0.75)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const fx = cx + Math.cos(a) * (s * 0.36);
    const fy = cy + Math.sin(a) * (s * 0.36);
    ctx.beginPath();
    ctx.arc(fx, fy, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Main glowing plasma sphere body
  const sphereR = s * 0.27;
  const sphereGrad = ctx.createRadialGradient(
    cx - sphereR * 0.22,
    cy - sphereR * 0.22,
    sphereR * 0.06,
    cx,
    cy,
    sphereR
  );
  sphereGrad.addColorStop(0, '#ffffff');
  sphereGrad.addColorStop(0.22, '#fff7d6');
  sphereGrad.addColorStop(0.52, '#ffb703');
  sphereGrad.addColorStop(0.82, '#fb8500');
  sphereGrad.addColorStop(1, '#d90429');

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, sphereR, 0, Math.PI * 2);
  ctx.fillStyle = sphereGrad;
  ctx.fill();
  ctx.clip();

  // Swirling internal energy rings
  ctx.strokeStyle = 'rgba(255, 252, 230, 0.65)';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx + sphereR * 0.2, cy + sphereR * 0.2, sphereR * 0.75, Math.PI * 0.9, Math.PI * 1.7);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 220, 100, 0.7)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx - sphereR * 0.2, cy - sphereR * 0.15, sphereR * 0.7, -0.2, Math.PI * 0.5);
  ctx.stroke();
  ctx.restore();

  // Specular flare
  const fx = cx - sphereR * 0.25;
  const fy = cy - sphereR * 0.26;
  const flareGrad = ctx.createRadialGradient(fx, fy, 1, fx, fy, sphereR * 0.6);
  flareGrad.addColorStop(0, 'rgba(255, 255, 255, 0.99)');
  flareGrad.addColorStop(0.4, 'rgba(255, 250, 220, 0.75)');
  flareGrad.addColorStop(1, 'rgba(255, 200, 80, 0)');
  ctx.fillStyle = flareGrad;
  ctx.beginPath();
  ctx.arc(fx, fy, sphereR * 0.6, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rocket League Small (+12%) Golden Boost Orb Image (256x256 CanvasTexture).
 */
function createRocketLeagueSmallOrbTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s * 0.5;
  const cy = s * 0.5;

  ctx.clearRect(0, 0, s, s);

  // Compact golden aura
  const aura = ctx.createRadialGradient(cx, cy, s * 0.08, cx, cy, s * 0.46);
  aura.addColorStop(0, 'rgba(255, 235, 140, 0.85)');
  aura.addColorStop(0.45, 'rgba(255, 160, 30, 0.45)');
  aura.addColorStop(1, 'rgba(255, 100, 0, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, s, s);

  const r = s * 0.24;
  const grad = ctx.createRadialGradient(cx - r * 0.18, cy - r * 0.22, r * 0.08, cx, cy, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, '#ffea85');
  grad.addColorStop(0.72, '#f59e0b');
  grad.addColorStop(1, '#c2410c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.25, cy - r * 0.28, r * 0.22, r * 0.14, -0.45, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rocket League Big Pad vertical holographic energy light beam sprite texture.
 */
function createVerticalBeamTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  const vGrad = ctx.createLinearGradient(0, h, 0, 0);
  vGrad.addColorStop(0, 'rgba(255, 225, 130, 0.95)');
  vGrad.addColorStop(0.25, 'rgba(255, 165, 35, 0.6)');
  vGrad.addColorStop(0.68, 'rgba(255, 110, 10, 0.22)');
  vGrad.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  hGrad.addColorStop(0.2, 'rgba(255, 255, 255, 0.5)');
  hGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  hGrad.addColorStop(0.8, 'rgba(255, 255, 255, 0.5)');
  hGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Pickup burst radial shockwave ring texture.
 */
function createBurstRingTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s * 0.5;
  const cy = s * 0.5;

  const grad = ctx.createRadialGradient(cx, cy, s * 0.2, cx, cy, s * 0.48);
  grad.addColorStop(0, 'rgba(255, 240, 160, 0)');
  grad.addColorStop(0.42, 'rgba(255, 230, 130, 0.95)');
  grad.addColorStop(0.65, 'rgba(255, 150, 20, 0.6)');
  grad.addColorStop(1, 'rgba(255, 90, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBoostPadsSystem(): BoostPadsSystem {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const bigCount = BIG_BOOST_COORDS.length;
  const smallCount = SMALL_BOOST_COORDS.length;

  const bigTimers = new Float32Array(bigCount);
  const bigPopScale = new Float32Array(bigCount).fill(1);
  const bigBurst = new Float32Array(bigCount);

  const smallTimers = new Float32Array(smallCount);
  const smallPopScale = new Float32Array(smallCount).fill(1);
  const smallBurst = new Float32Array(smallCount);

  // High-resolution procedural Rocket League pickup & distinct 100% vs 12% boost sprites
  const bigBaseTex = createMetalPadBaseTexture(true);
  const smallBaseTex = createMetalPadBaseTexture(false);
  const bigLedTex = createPadLedGlowTexture(true);
  const smallLedTex = createPadLedGlowTexture(false);
  const bigOrbTex = createRocketLeagueBigOrbTexture();
  const smallOrbTex = createRocketLeagueSmallOrbTexture();
  const beamTex = createVerticalBeamTexture();
  const burstTex = createBurstRingTexture();
  disposables.push(
    bigBaseTex,
    smallBaseTex,
    bigLedTex,
    smallLedTex,
    bigOrbTex,
    smallOrbTex,
    beamTex,
    burstTex
  );

  // 1. Metallic Ground Pad Bases (distinct amber/golden bezel for 100% Big Boost vs steel for small pads)
  const bigBaseGeo = new THREE.PlaneGeometry(2.10, 2.10);
  bigBaseGeo.rotateX(-Math.PI / 2);
  const bigBaseMat = new THREE.MeshBasicMaterial({
    map: bigBaseTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const smallBaseGeo = new THREE.PlaneGeometry(1.24, 1.24);
  smallBaseGeo.rotateX(-Math.PI / 2);
  const smallBaseMat = new THREE.MeshBasicMaterial({
    map: smallBaseTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // 2. Floor LED Glow Rings
  const bigPadGlowGeo = new THREE.PlaneGeometry(2.02, 2.02);
  bigPadGlowGeo.rotateX(-Math.PI / 2);
  const bigPadGlowMat = new THREE.MeshBasicMaterial({
    map: bigLedTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const smallPadGlowGeo = new THREE.PlaneGeometry(1.20, 1.20);
  smallPadGlowGeo.rotateX(-Math.PI / 2);
  const smallPadGlowMat = new THREE.MeshBasicMaterial({
    map: smallLedTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  // 3. Camera-facing Billboard Boost Orb Images (Noticeably larger + taller for 100% Big Boost!)
  const bigOrbGeo = new THREE.PlaneGeometry(1.45, 1.45);
  const bigOrbMat = makeSphericalBillboardMaterial({
    map: bigOrbTex,
    blending: THREE.NormalBlending,
    opacity: 1,
  });

  const smallOrbGeo = new THREE.PlaneGeometry(0.65, 0.65);
  const smallOrbMat = makeSphericalBillboardMaterial({
    map: smallOrbTex,
    blending: THREE.NormalBlending,
    opacity: 0.98,
  });

  // 4. Tall, majestic golden vertical light beam for Big 100% Boost Stations
  const beamGeo = new THREE.PlaneGeometry(1.25, 2.20);
  beamGeo.translate(0, 1.10, 0);
  const beamMat = makeVerticalBeamBillboardMaterial(beamTex);

  // 5. Pickup Burst Ring Image
  const burstGeo = new THREE.PlaneGeometry(1.6, 1.6);
  burstGeo.rotateX(-Math.PI / 2);
  const burstMat = new THREE.MeshBasicMaterial({
    map: burstTex,
    color: 0xffd166,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  disposables.push(
    bigBaseGeo,
    bigBaseMat,
    smallBaseGeo,
    smallBaseMat,
    bigPadGlowGeo,
    bigPadGlowMat,
    smallPadGlowGeo,
    smallPadGlowMat,
    bigOrbGeo,
    bigOrbMat,
    smallOrbGeo,
    smallOrbMat,
    beamGeo,
    beamMat,
    burstGeo,
    burstMat
  );

  const bigBaseInst = new THREE.InstancedMesh(bigBaseGeo, bigBaseMat, bigCount);
  const bigPadGlowInst = new THREE.InstancedMesh(bigPadGlowGeo, bigPadGlowMat, bigCount);
  const bigBeamInst = new THREE.InstancedMesh(beamGeo, beamMat, bigCount);
  const bigOrbInst = new THREE.InstancedMesh(bigOrbGeo, bigOrbMat, bigCount);

  const smallBaseInst = new THREE.InstancedMesh(smallBaseGeo, smallBaseMat, smallCount);
  const smallPadGlowInst = new THREE.InstancedMesh(smallPadGlowGeo, smallPadGlowMat, smallCount);
  const smallOrbInst = new THREE.InstancedMesh(smallOrbGeo, smallOrbMat, smallCount);
  const burstInst = new THREE.InstancedMesh(burstGeo, burstMat, bigCount + smallCount);

  bigBaseInst.frustumCulled = false;
  bigPadGlowInst.frustumCulled = false;
  bigBeamInst.frustumCulled = false;
  bigOrbInst.frustumCulled = false;
  smallBaseInst.frustumCulled = false;
  smallPadGlowInst.frustumCulled = false;
  smallOrbInst.frustumCulled = false;
  burstInst.frustumCulled = false;

  bigBaseInst.renderOrder = 1;
  smallBaseInst.renderOrder = 1;
  bigPadGlowInst.renderOrder = 2;
  smallPadGlowInst.renderOrder = 2;
  bigBeamInst.renderOrder = 3;
  bigOrbInst.renderOrder = 4;
  smallOrbInst.renderOrder = 4;
  burstInst.renderOrder = 5;

  group.add(
    bigBaseInst,
    smallBaseInst,
    bigPadGlowInst,
    smallPadGlowInst,
    bigBeamInst,
    bigOrbInst,
    smallOrbInst,
    burstInst
  );

  let visualQuality: QualityPresetId = 'medium';
  let lastVisualSyncElapsed = -10;
  let padsVisualDirty = true;
  let lastHadPadColorChange = true;
  let burstEnabledByQuality = true;

  const syncStaticBases = () => {
    for (let i = 0; i < bigCount; i++) {
      const [bx, bz] = BIG_BOOST_COORDS[i];
      _dummy.position.set(bx, 0.022, bz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      bigBaseInst.setMatrixAt(i, _dummy.matrix);
    }
    bigBaseInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < smallCount; i++) {
      const [sx, sz] = SMALL_BOOST_COORDS[i];
      _dummy.position.set(sx, 0.018, sz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      smallBaseInst.setMatrixAt(i, _dummy.matrix);
    }
    smallBaseInst.instanceMatrix.needsUpdate = true;
  };

  const syncInstances = (elapsed: number, force = false) => {
    const syncInterval =
      visualQuality === 'nokia'
        ? 0.075
        : visualQuality === 'low'
          ? 0.045
          : visualQuality === 'medium'
            ? 0.028
            : visualQuality === 'high'
              ? 0.016
              : 0;
    if (!force && syncInterval > 0 && !padsVisualDirty && elapsed - lastVisualSyncElapsed < syncInterval) {
      return;
    }
    lastVisualSyncElapsed = elapsed;
    padsVisualDirty = false;

    const showBeam = bigBeamInst.visible;
    let anyBurstActive = false;
    let anyCoolingBig = false;

    // Big (+100%) boost stations (distinctly larger orb + tall light beam)
    for (let i = 0; i < bigCount; i++) {
      const [bx, bz] = BIG_BOOST_COORDS[i];
      const s = bigPopScale[i];
      if (bigTimers[i] > 0) anyCoolingBig = true;
      const readyRatio = bigTimers[i] > 0 ? 1 - bigTimers[i] / BIG_RESPAWN_TIME : 1;

      _dummy.position.set(bx, 0.032, bz);
      _dummy.rotation.set(0, elapsed * 0.45 + i, 0);
      _dummy.scale.setScalar(0.68 + readyRatio * 0.32);
      _dummy.updateMatrix();
      bigPadGlowInst.setMatrixAt(i, _dummy.matrix);
      _color.copy(_cEmpty).lerp(_cReady, bigTimers[i] > 0 ? 0.18 + readyRatio * 0.42 : 1);
      bigPadGlowInst.setColorAt(i, _color);

      if (s <= 0.005) {
        _dummy.position.set(bx, -5, bz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        bigOrbInst.setMatrixAt(i, _dummy.matrix);
        if (showBeam) bigBeamInst.setMatrixAt(i, _dummy.matrix);
      } else {
        const pulse = 1 + Math.sin(elapsed * 3.4 + i * 1.1) * 0.06;
        const bob = Math.sin(elapsed * 2.4 + i * 1.1) * 0.08;

        _dummy.position.set(bx, 0.72 + bob, bz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(s * pulse);
        _dummy.updateMatrix();
        bigOrbInst.setMatrixAt(i, _dummy.matrix);

        if (showBeam) {
          _dummy.position.set(bx, 0.025, bz);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(s, s * (0.95 + Math.sin(elapsed * 3.6 + i) * 0.08), s);
          _dummy.updateMatrix();
          bigBeamInst.setMatrixAt(i, _dummy.matrix);
        }
      }

      if (burstEnabledByQuality) {
        if (bigBurst[i] > 0) {
          anyBurstActive = true;
          const prog = 1 - bigBurst[i];
          _dummy.position.set(bx, 0.07 + prog * 0.18, bz);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(0.7 + prog * 1.9);
          _dummy.updateMatrix();
        } else {
          _dummy.position.set(bx, -5, bz);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
        }
        burstInst.setMatrixAt(i, _dummy.matrix);
      }
    }

    bigOrbInst.instanceMatrix.needsUpdate = true;
    if (showBeam) bigBeamInst.instanceMatrix.needsUpdate = true;
    bigPadGlowInst.instanceMatrix.needsUpdate = true;

    let anyCoolingSmall = false;
    // Small (+12%) boost pads (smaller discreet golden orb)
    for (let i = 0; i < smallCount; i++) {
      const [sx, sz] = SMALL_BOOST_COORDS[i];
      const s = smallPopScale[i];
      if (smallTimers[i] > 0) anyCoolingSmall = true;
      const readyRatio = smallTimers[i] > 0 ? 1 - smallTimers[i] / SMALL_RESPAWN_TIME : 1;

      _dummy.position.set(sx, 0.026, sz);
      _dummy.rotation.set(0, -elapsed * 0.55 + i, 0);
      _dummy.scale.setScalar(0.62 + readyRatio * 0.38);
      _dummy.updateMatrix();
      smallPadGlowInst.setMatrixAt(i, _dummy.matrix);
      _color.copy(_cEmpty).lerp(_cReady, smallTimers[i] > 0 ? 0.16 + readyRatio * 0.40 : 1);
      smallPadGlowInst.setColorAt(i, _color);

      if (s <= 0.005) {
        _dummy.position.set(sx, -5, sz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        smallOrbInst.setMatrixAt(i, _dummy.matrix);
      } else {
        const pulse = 1 + Math.sin(elapsed * 4.0 + i * 0.7) * 0.05;
        const bob = Math.sin(elapsed * 3.1 + i * 0.7) * 0.032;
        _dummy.position.set(sx, 0.30 + bob, sz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(s * pulse);
        _dummy.updateMatrix();
        smallOrbInst.setMatrixAt(i, _dummy.matrix);
      }

      if (burstEnabledByQuality) {
        if (smallBurst[i] > 0) {
          anyBurstActive = true;
          const prog = 1 - smallBurst[i];
          _dummy.position.set(sx, 0.05 + prog * 0.14, sz);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(0.5 + prog * 1.3);
          _dummy.updateMatrix();
        } else {
          _dummy.position.set(sx, -5, sz);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
        }
        burstInst.setMatrixAt(bigCount + i, _dummy.matrix);
      }
    }

    smallOrbInst.instanceMatrix.needsUpdate = true;
    smallPadGlowInst.instanceMatrix.needsUpdate = true;

    burstInst.visible = burstEnabledByQuality && anyBurstActive;
    if (burstInst.visible) {
      burstInst.instanceMatrix.needsUpdate = true;
    }

    const hasColorChange = anyCoolingBig || anyCoolingSmall || force || lastHadPadColorChange;
    if (hasColorChange) {
      if (bigPadGlowInst.instanceColor) bigPadGlowInst.instanceColor.needsUpdate = true;
      if (smallPadGlowInst.instanceColor) smallPadGlowInst.instanceColor.needsUpdate = true;
    }
    lastHadPadColorChange = anyCoolingBig || anyCoolingSmall;
  };

  const reset = () => {
    bigTimers.fill(0);
    bigPopScale.fill(1);
    bigBurst.fill(0);
    smallTimers.fill(0);
    smallPopScale.fill(1);
    smallBurst.fill(0);
    padsVisualDirty = true;
    syncStaticBases();
    syncInstances(0, true);
  };
  reset();

  const tryCollect = (
    carX: number,
    carY: number,
    carZ: number,
    currentBoost: number,
    fwdX = 0,
    fwdZ = 1
  ): BoostPickupResult | null => {
    if (currentBoost >= 99.9 || carY >= 2.25 || carY < -0.5) return null;

    // Normalize horizontal car spine vector for front/rear bumper coverage (+/- 0.72m)
    const fLen = Math.hypot(fwdX, fwdZ);
    const fx = fLen > 0.001 ? fwdX / fLen : 0;
    const fz = fLen > 0.001 ? fwdZ / fLen : 1;

    for (let i = 0; i < bigCount; i++) {
      if (bigTimers[i] > 0) continue;
      const [bx, bz] = BIG_BOOST_COORDS[i];
      const t = Math.max(-0.72, Math.min(0.72, (bx - carX) * fx + (bz - carZ) * fz));
      const dx = carX + fx * t - bx;
      const dz = carZ + fz * t - bz;
      if (dx * dx + dz * dz < 1.85 * 1.85) {
        bigTimers[i] = BIG_RESPAWN_TIME;
        bigPopScale[i] = 0;
        bigBurst[i] = 1;
        padsVisualDirty = true;
        return { amountAdded: 100 - currentBoost, isBig: true };
      }
    }

    for (let i = 0; i < smallCount; i++) {
      if (smallTimers[i] > 0) continue;
      const [sx, sz] = SMALL_BOOST_COORDS[i];
      const t = Math.max(-0.72, Math.min(0.72, (sx - carX) * fx + (sz - carZ) * fz));
      const dx = carX + fx * t - sx;
      const dz = carZ + fz * t - sz;
      if (dx * dx + dz * dz < 1.42 * 1.42) {
        smallTimers[i] = SMALL_RESPAWN_TIME;
        smallPopScale[i] = 0;
        smallBurst[i] = 1;
        padsVisualDirty = true;
        return { amountAdded: Math.min(12, 100 - currentBoost), isBig: false };
      }
    }
    return null;
  };

  const stepTimers = (dt: number, _elapsed?: number) => {
    for (let i = 0; i < bigCount; i++) {
      if (bigBurst[i] > 0) {
        bigBurst[i] = Math.max(0, bigBurst[i] - dt * 2.8);
        padsVisualDirty = true;
      }
      if (bigTimers[i] > 0) {
        bigTimers[i] = Math.max(0, bigTimers[i] - dt);
        bigPopScale[i] = 0;
        if (bigTimers[i] === 0) padsVisualDirty = true;
      } else if (bigPopScale[i] < 0.999) {
        bigPopScale[i] = THREE.MathUtils.damp(bigPopScale[i], 1, 14, dt);
        if (bigPopScale[i] >= 0.999) bigPopScale[i] = 1;
        padsVisualDirty = true;
      }
    }

    for (let i = 0; i < smallCount; i++) {
      if (smallBurst[i] > 0) {
        smallBurst[i] = Math.max(0, smallBurst[i] - dt * 3.2);
        padsVisualDirty = true;
      }
      if (smallTimers[i] > 0) {
        smallTimers[i] = Math.max(0, smallTimers[i] - dt);
        smallPopScale[i] = 0;
        if (smallTimers[i] === 0) padsVisualDirty = true;
      } else if (smallPopScale[i] < 0.999) {
        smallPopScale[i] = THREE.MathUtils.damp(smallPopScale[i], 1, 16, dt);
        if (smallPopScale[i] >= 0.999) smallPopScale[i] = 1;
        padsVisualDirty = true;
      }
    }
  };

  const updateVisuals = (elapsed: number, force = false) => {
    syncInstances(elapsed, force);
  };

  const update = (
    dt: number,
    elapsed: number,
    carX: number,
    carY: number,
    carZ: number,
    currentBoost: number,
    fwdX = 0,
    fwdZ = 1
  ): BoostPickupResult | null => {
    stepTimers(dt, elapsed);
    const pickup = tryCollect(carX, carY, carZ, currentBoost, fwdX, fwdZ);
    syncInstances(elapsed, Boolean(pickup));
    return pickup;
  };

  const _packedMask2: number[] = [0, 0];
  const _packedMaskFull: number[] = new Array(bigCount + smallCount).fill(1);
  const getPackedMask = (): number[] => {
    if (bigCount <= 30 && smallCount <= 30) {
      let bigMask = 0;
      for (let i = 0; i < bigCount; i++) {
        if (bigTimers[i] <= 0) bigMask |= 1 << i;
      }
      let smallMask = 0;
      for (let i = 0; i < smallCount; i++) {
        if (smallTimers[i] <= 0) smallMask |= 1 << i;
      }
      _packedMask2[0] = bigMask;
      _packedMask2[1] = smallMask;
      return _packedMask2;
    }
    _packedMaskFull.length = bigCount + smallCount;
    for (let i = 0; i < bigCount; i++) _packedMaskFull[i] = bigTimers[i] <= 0 ? 1 : 0;
    for (let i = 0; i < smallCount; i++) _packedMaskFull[bigCount + i] = smallTimers[i] <= 0 ? 1 : 0;
    return _packedMaskFull;
  };

  const applyPackedMask = (mask: number[]) => {
    if (!Array.isArray(mask)) return;
    if (mask.length === 2 && bigCount <= 30 && smallCount <= 30) {
      const bigMask = mask[0] | 0;
      const smallMask = mask[1] | 0;
      for (let i = 0; i < bigCount; i++) {
        const ready = (bigMask & (1 << i)) !== 0;
        if (!ready && bigTimers[i] <= 0) {
          bigTimers[i] = BIG_RESPAWN_TIME;
          bigPopScale[i] = 0;
          bigBurst[i] = 1;
          padsVisualDirty = true;
        } else if (ready && bigTimers[i] > 0) {
          bigTimers[i] = 0;
          padsVisualDirty = true;
        }
      }
      for (let i = 0; i < smallCount; i++) {
        const ready = (smallMask & (1 << i)) !== 0;
        if (!ready && smallTimers[i] <= 0) {
          smallTimers[i] = SMALL_RESPAWN_TIME;
          smallPopScale[i] = 0;
          smallBurst[i] = 1;
          padsVisualDirty = true;
        } else if (ready && smallTimers[i] > 0) {
          smallTimers[i] = 0;
          padsVisualDirty = true;
        }
      }
      return;
    }
    if (mask.length < bigCount + smallCount) return;
    for (let i = 0; i < bigCount; i++) {
      const ready = mask[i] === 1;
      if (!ready && bigTimers[i] <= 0) {
        bigTimers[i] = BIG_RESPAWN_TIME;
        bigPopScale[i] = 0;
        bigBurst[i] = 1;
        padsVisualDirty = true;
      } else if (ready && bigTimers[i] > 0) {
        bigTimers[i] = 0;
        padsVisualDirty = true;
      }
    }
    for (let i = 0; i < smallCount; i++) {
      const ready = mask[bigCount + i] === 1;
      if (!ready && smallTimers[i] <= 0) {
        smallTimers[i] = SMALL_RESPAWN_TIME;
        smallPopScale[i] = 0;
        smallBurst[i] = 1;
        padsVisualDirty = true;
      } else if (ready && smallTimers[i] > 0) {
        smallTimers[i] = 0;
        padsVisualDirty = true;
      }
    }
  };

  return {
    group,
    setQuality(quality: QualityPresetId) {
      visualQuality = quality;
      const isNokia = quality === 'nokia';
      const isLow = quality === 'low' || isNokia;
      bigBeamInst.visible = !isNokia;
      burstEnabledByQuality = !isLow;
      padsVisualDirty = true;
      lastHadPadColorChange = true;
    },
    reset,
    tryCollect,
    isBigReady: (index: number) => bigTimers[index] <= 0,
    getPackedMask,
    applyPackedMask,
    stepTimers,
    updateVisuals,
    update,
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
