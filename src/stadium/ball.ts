import * as THREE from 'three';
import { ARENA, ArenaSurfaceSample, sampleArenaSurface } from './constants';
import { PHYSICS_CONFIG } from './physicsConfig';
import { ReplayBallPose } from './replay';
import type { QualityPresetId } from './types';

export { PHYSICS_CONFIG };
export const BALL_RADIUS = 35.93 * 0.0254 * 1.78; // ~1.625 m (large arcade ball radius / ~3.25 m diameter, perfectly proportioned with 1.70x cars)
export const MAX_BALL_SPEED = 60.0; // Authentic Rocket League speed cap (6000 uu/s = 60.0 m/s)
export const BALL_GRAVITY = PHYSICS_CONFIG.ballGravity; // -15.0 m/s² (floatier than heavy cars)

const BALL_MASS = 30.0;
const CAR_MASS = 180.0;
const INV_BALL_MASS = 1 / BALL_MASS;
const INV_CAR_MASS = 1 / CAR_MASS;
const TOTAL_INV_MASS = INV_BALL_MASS + INV_CAR_MASS;

export interface CarCollisionState {
  x: number;
  y: number;
  z: number;
  lx: number;
  ly: number;
  lz: number;
  ux: number;
  uy: number;
  uz: number;
  fx: number;
  fy: number;
  fz: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  supersonicTime?: number;
  isFlipping: boolean;
  isJumping?: boolean;
  dodgeDirX?: number;
  dodgeDirY?: number;
  dodgeDirZ?: number;
  isBoosting?: boolean;
  demolished?: boolean;
  hitPowerMul?: number;
  hitboxHalfW?: number;
  hitboxHalfL?: number;
  hitboxHalfH?: number;
  flipArcY?: number;
}

export type BallImpactKind = 'car' | 'wall' | 'post' | 'turf';

export interface BallWallImpact {
  x: number;
  y: number;
  z: number;
  strength: number;
}

export interface BallUpdateResult {
  impactIntensity: number; // 0..1 when hit by car or wall
  impactKind: BallImpactKind;
  rollingSpeed: number; // ground rolling speed m/s for soft grass roll audio
  enteredGoal: 'blue' | 'orange' | null;
  touchedCarIndex: number; // -1 if none, 0 or 1 if touched this step
  wallImpact: BallWallImpact | null;
}

export interface BallPredictionPoint {
  t: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface BallTrajectorySummary {
  landX: number;
  landZ: number;
  timeToLand: number;
  hasBounce: boolean;
}

export type BallCarImpactCallback = (
  carIndex: number,
  dvx: number,
  dvy: number,
  dvz: number,
  nudgeX: number,
  nudgeY: number,
  nudgeZ: number
) => void;

export interface StadiumBall {
  group: THREE.Group;
  reset: () => void;
  setState: (nx: number, ny: number, nz: number, nvx: number, nvy: number, nvz: number) => void;
  snapshotPrevState: () => void;
  applyRenderInterpolation: (alpha: number, dtOverride?: number) => void;
  update: (
    dt: number,
    cars: CarCollisionState | CarCollisionState[],
    onCarImpact?: BallCarImpactCallback
  ) => BallUpdateResult;
  getPosition: (out: THREE.Vector3) => void;
  getVelocity: (out: THREE.Vector3) => void;
  getSpin: (out: THREE.Vector3) => void;
  writeReplayPose: (out: ReplayBallPose, lastTouchTeam?: 'blue' | 'orange' | null) => void;
  applyReplayPose: (pose: ReplayBallPose, dt?: number) => void;
  setVisible: (visible: boolean) => void;
  setTouchTeam: (team: 'blue' | 'orange' | null) => void;
  applyNetworkPose: (
    nx: number,
    ny: number,
    nz: number,
    nvx: number,
    nvy: number,
    nvz: number,
    nqx: number,
    nqy: number,
    nqz: number,
    nqw: number,
    visible: boolean,
    dt: number,
    touchTeam?: 'blue' | 'orange' | null,
    leadSec?: number,
    replayMode?: boolean,
    interpMode?: boolean
  ) => void;
  setQuality: (quality: QualityPresetId) => void;
  dispose: () => void;
}

const _predSurf: ArenaSurfaceSample = {
  heightAbove: 0,
  sx: 0,
  sy: 0,
  sz: 0,
  nx: 0,
  ny: 1,
  nz: 0,
  onWallOrCove: false,
};

/**
 * Predicts future 3D ball trajectory including gravity, Magnus spin curve, wall/ceiling adhesion,
 * floor bounce, and curved cove & wall rebounds.
 * Uses pre-allocated output points array for zero-GC execution in AI updates.
 */
export function predictBallTrajectory(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  steps: number,
  stepDt: number,
  outPoints: BallPredictionPoint[],
  summary?: BallTrajectorySummary,
  spin?: THREE.Vector3,
  substepsPerPoint = 1
): number {
  let px = pos.x;
  let py = pos.y;
  let pz = pos.z;
  let vx = vel.x;
  let vy = vel.y;
  let vz = vel.z;
  let wx = spin ? spin.x : 0;
  let wy = spin ? spin.y : 0;
  let wz = spin ? spin.z : 0;
  const hasSpin = Boolean(spin && (wx !== 0 || wy !== 0 || wz !== 0));

  const count = Math.min(steps, outPoints.length);
  const subs = Math.max(1, Math.min(4, Math.round(substepsPerPoint)));
  const subDt = stepDt / subs;
  let foundLand = py <= BALL_RADIUS + 0.05 && vy <= 0.25;
  let landX = px;
  let landZ = pz;
  let timeToLand = 0;
  let hasBounce = false;

  const applyTangentialFriction = (nx: number, ny: number, nz: number, normalImp: number, frictionMu: number) => {
    const rCrossWx = (ny * wz - nz * wy) * BALL_RADIUS;
    const rCrossWy = (nz * wx - nx * wz) * BALL_RADIUS;
    const rCrossWz = (nx * wy - ny * wx) * BALL_RADIUS;
    const rvx = vx - rCrossWx;
    const rvy = vy - rCrossWy;
    const rvz = vz - rCrossWz;
    const vn = rvx * nx + rvy * ny + rvz * nz;
    const tx = rvx - vn * nx;
    const ty = rvy - vn * ny;
    const tz = rvz - vn * nz;
    const tMag = Math.hypot(tx, ty, tz);
    if (tMag < 1e-4) return;
    const jMag = Math.min((tMag / 3.5), frictionMu * Math.max(0.25, normalImp));
    const ux = tx / tMag;
    const uy = ty / tMag;
    const uz = tz / tMag;
    vx -= jMag * ux;
    vy -= jMag * uy;
    vz -= jMag * uz;
    const torqueScale = (2.5 / BALL_RADIUS) * jMag;
    wx += (ny * uz - nz * uy) * torqueScale;
    wy += (nz * ux - nx * uz) * torqueScale;
    wz += (nx * uy - ny * ux) * torqueScale;
  };

  for (let i = 0; i < count; i++) {
    for (let sub = 0; sub < subs; sub++) {
      let gravScale = 1.0;
      const nearArenaWallOrCeiling =
        Math.abs(px) > ARENA.HALF_W - 6.8 ||
        Math.abs(pz) > ARENA.HALF_L - 6.8 ||
        py > ARENA.CEILING_H - BALL_RADIUS - 1.0;
      if (nearArenaWallOrCeiling) {
        sampleArenaSurface(px, py, pz, _predSurf);
        const onWallZone = _predSurf.onWallOrCove && _predSurf.heightAbove < BALL_RADIUS + 0.72;
        const onCeilingZone = py >= ARENA.CEILING_H - BALL_RADIUS - 0.75 && vy > -2.5;
        if (onWallZone || onCeilingZone) {
          gravScale = PHYSICS_CONFIG.ballWallGravityScale;
        }
      }
      vy += BALL_GRAVITY * gravScale * subDt;

      const onGround = py <= BALL_RADIUS + 0.02;
      if (!onGround && hasSpin) {
        const magnusK = 0.012;
        let ax = magnusK * (wy * vz - wz * vy);
        let ay = magnusK * (wz * vx - wx * vz);
        let az = magnusK * (wx * vy - wy * vx);
        const aMag = Math.hypot(ax, ay, az);
        if (aMag > 2.4) {
          const s = 2.4 / aMag;
          ax *= s;
          ay *= s;
          az *= s;
        }
        vx += ax * subDt;
        vy += ay * subDt;
        vz += az * subDt;
      }

      const dampXZ = onGround ? Math.exp(-0.46 * subDt) : Math.exp(-0.04 * subDt);
      vx *= dampXZ;
      vz *= dampXZ;

      if (hasSpin) {
        const spinDecay = onGround ? Math.exp(-0.85 * subDt) : Math.exp(-0.18 * subDt);
        wx *= spinDecay;
        wy *= spinDecay;
        wz *= spinDecay;
      }

      px += vx * subDt;
      py += vy * subDt;
      pz += vz * subDt;

      if (py < BALL_RADIUS) {
        py = BALL_RADIUS;
        if (!foundLand) {
          foundLand = true;
          landX = px;
          landZ = pz;
          timeToLand = i * stepDt + (sub + 1) * subDt;
        }
        if (vy < -1.15) {
          const normalImp = Math.abs(vy) * 1.4;
          vy = -vy * 0.48;
          if (hasSpin) applyTangentialFriction(0, 1, 0, normalImp, 0.34);
          hasBounce = true;
        } else {
          vy = 0;
          if (hasSpin) applyTangentialFriction(0, 1, 0, 0.8, 0.36);
        }
      }

      const inGoalBox =
        Math.abs(px) < ARENA.GOAL_HALF_W - BALL_RADIUS * 0.25 &&
        Math.abs(pz) > ARENA.HALF_L - BALL_RADIUS &&
        py < ARENA.GOAL_H - BALL_RADIUS * 0.25;

      if (inGoalBox) {
        px = THREE.MathUtils.clamp(
          px,
          -(ARENA.GOAL_HALF_W - BALL_RADIUS),
          ARENA.GOAL_HALF_W - BALL_RADIUS
        );
        const maxGZ = ARENA.HALF_L + ARENA.GOAL_DEPTH - BALL_RADIUS;
        if (Math.abs(pz) > maxGZ) {
          pz = Math.sign(pz) * maxGZ;
          vz = -vz * 0.42;
        }
      } else {
        sampleArenaSurface(px, py, pz, _predSurf);
        if (_predSurf.heightAbove < BALL_RADIUS) {
          px = _predSurf.sx + _predSurf.nx * BALL_RADIUS;
          py = Math.max(BALL_RADIUS, _predSurf.sy + _predSurf.ny * BALL_RADIUS);
          pz = _predSurf.sz + _predSurf.nz * BALL_RADIUS;

          const vDotN = vx * _predSurf.nx + vy * _predSurf.ny + vz * _predSurf.nz;
          if (vDotN < 0) {
            const isCurvedCove = _predSurf.onWallOrCove && _predSurf.ny > 0.12 && _predSurf.ny < 0.94;
            const restitution = isCurvedCove ? 0.46 : 0.52;
            const factor = 1 + restitution;
            vx -= factor * vDotN * _predSurf.nx;
            vy -= factor * vDotN * _predSurf.ny;
            vz -= factor * vDotN * _predSurf.nz;
            if (hasSpin) {
              applyTangentialFriction(_predSurf.nx, _predSurf.ny, _predSurf.nz, Math.abs(vDotN) * 1.4, 0.28);
            }
            hasBounce = true;
          }
        }

        const maxY = ARENA.CEILING_H - BALL_RADIUS;
        if (py > maxY) {
          py = maxY;
          if (vy > 0) vy = -vy * 0.45;
        }
      }

      const spdSq = vx * vx + vy * vy + vz * vz;
      if (spdSq > MAX_BALL_SPEED * MAX_BALL_SPEED) {
        const s = MAX_BALL_SPEED / Math.sqrt(spdSq);
        vx *= s;
        vy *= s;
        vz *= s;
      }
    }

    const pt = outPoints[i];
    pt.t = (i + 1) * stepDt;
    pt.x = px;
    pt.y = py;
    pt.z = pz;
    pt.vx = vx;
    pt.vy = vy;
    pt.vz = vz;
  }

  if (summary) {
    summary.landX = foundLand ? landX : px;
    summary.landZ = foundLand ? landZ : pz;
    summary.timeToLand = foundLand ? timeToLand : count * stepDt;
    summary.hasBounce = hasBounce;
  }
  return count;
}

function createBallTextures(
  maxAnisotropy: number,
  resTier: 'low' | 'hd' | 'ultra' = 'hd'
): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = resTier === 'low' ? 512 : resTier === 'ultra' ? 2048 : 1024;
  const h = resTier === 'low' ? 256 : resTier === 'ultra' ? 1024 : 512;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rctx = rc.getContext('2d')!;

  // Rich brushed aerospace titanium-silver base + matte-satin roughness map
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#1e293b');
  baseGrad.addColorStop(0.14, '#cbd5e1');
  baseGrad.addColorStop(0.5, '#e2e8f0');
  baseGrad.addColorStop(0.86, '#cbd5e1');
  baseGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  rctx.fillStyle = 'rgb(112,112,112)';
  rctx.fillRect(0, 0, w, h);

  // Subtle metallic micro-grain on HD / Ultra
  if (resTier !== 'low') {
    let seed = 44219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rand() - 0.5) * 11;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
  }

  // Hexagonal stealth-carbon armor mosaic tiled across the sphere
  const hexR = w / 28;
  const hexH = Math.sqrt(3) * hexR;
  const drawHexPath = (target: CanvasRenderingContext2D, cx: number, cy: number, rad: number) => {
    target.beginPath();
    for (let s = 0; s < 6; s++) {
      const a = (Math.PI / 3) * s;
      const hx = cx + Math.cos(a) * rad;
      const hy = cy + Math.sin(a) * rad;
      if (s === 0) target.moveTo(hx, hy);
      else target.lineTo(hx, hy);
    }
    target.closePath();
  };

  for (let col = -1; col <= 30; col++) {
    const cx = col * (hexR * 1.5);
    const offsetY = (col & 1) === 0 ? 0 : hexH * 0.5;
    for (let row = -1; row <= Math.ceil(h / hexH) + 1; row++) {
      const cy = row * hexH + offsetY;
      const hash = ((col * 73 + row * 139) & 7);
      const isCarbon = hash < 3;
      const isGunmetal = hash === 3 || hash === 4;

      drawHexPath(ctx, cx, cy, hexR * 0.93);
      if (isCarbon) {
        ctx.fillStyle = '#0f172a';
      } else if (isGunmetal) {
        ctx.fillStyle = '#334155';
      } else {
        ctx.fillStyle = '#cbd5e1';
      }
      ctx.fill();

      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = Math.max(1.5, w / 420);
      ctx.stroke();

      // Inner chamfer highlight
      drawHexPath(ctx, cx, cy, hexR * 0.82);
      ctx.strokeStyle = isCarbon
        ? 'rgba(148, 163, 184, 0.14)'
        : 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = Math.max(1, w / 760);
      ctx.stroke();

      // Matching surface roughness + bump relief
      drawHexPath(rctx, cx, cy, hexR * 0.91);
      rctx.fillStyle = isCarbon ? 'rgb(185,185,185)' : isGunmetal ? 'rgb(138,138,138)' : 'rgb(76,76,76)';
      rctx.fill();
      rctx.strokeStyle = 'rgb(225,225,225)';
      rctx.lineWidth = Math.max(1.5, w / 420);
      rctx.stroke();
    }
  }

  // Dual tournament circuit stripes flanking the 3D seam zones (sky cyan & solar orange)
  const drawCircuitBand = (yCenter: number, bandH: number, colLeft: string, colRight: string) => {
    ctx.fillStyle = '#060a12';
    ctx.fillRect(0, yCenter - bandH * 0.85, w, bandH * 1.7);
    ctx.fillStyle = colLeft;
    ctx.fillRect(0, yCenter - bandH * 0.35, w * 0.5, bandH * 0.7);
    ctx.fillStyle = colRight;
    ctx.fillRect(w * 0.5, yCenter - bandH * 0.35, w * 0.5, bandH * 0.7);

    rctx.fillStyle = 'rgb(52,52,52)';
    rctx.fillRect(0, yCenter - bandH * 0.5, w, bandH);
  };
  drawCircuitBand(h * 0.5, h * 0.036, '#38bdf8', '#fb923c');

  // Vertical circuit channels along u = 0, 0.25, 0.5, 0.75 (framed cleanly by 3D torus bands)
  const seamUs = [0, 0.25, 0.5, 0.75, 1.0];
  for (let i = 0; i < seamUs.length; i++) {
    const sx = seamUs[i] * w;
    const sw = w * 0.018;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(sx - sw * 0.9, 0, sw * 1.8, h);
    ctx.fillStyle = i % 2 === 0 ? '#0ea5e9' : '#f97316';
    ctx.fillRect(sx - sw * 0.22, 0, sw * 0.44, h);
  }

  // Pole armor caps
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, w, h * 0.065);
  ctx.fillRect(0, h * 0.935, w, h * 0.065);

  // Separate Brand Emblem Medallions placed inside clean octant centers
  // (completely unobstructed by 3D seam bands or pole hubs!)
  type BallEmblemKind = 'kinetix' | 'zt' | 'taime';
  const drawOctantMedallion = (
    u: number,
    yFrac: number,
    kind: BallEmblemKind
  ) => {
    const cx = u * w;
    const cy = yFrac * h;
    // Compensate slightly for latitude cos narrowing near yFrac = 0.33 / 0.67
    const latCompX = 1.14;
    const rad = h * 0.165;

    const drawFramedBadge = (accentPrimary: string, accentSecondary: string, bgTop: string, bgBottom: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(latCompX, 1);

      // Outer armored octagonal shield
      const drawShieldPoly = (target: CanvasRenderingContext2D, r: number) => {
        target.beginPath();
        for (let k = 0; k < 8; k++) {
          const ang = (Math.PI / 8) + (k * Math.PI) / 4;
          const x = Math.cos(ang) * r;
          const y = Math.sin(ang) * r;
          if (k === 0) target.moveTo(x, y);
          else target.lineTo(x, y);
        }
        target.closePath();
      };

      // Deep dark recessed bevel frame
      drawShieldPoly(ctx, rad * 1.08);
      ctx.fillStyle = '#050811';
      ctx.fill();
      ctx.strokeStyle = accentPrimary;
      ctx.lineWidth = Math.max(2, rad * 0.065);
      ctx.stroke();

      // Inner brushed metallic gradient plaque
      drawShieldPoly(ctx, rad * 0.93);
      const grad = ctx.createLinearGradient(0, -rad, 0, rad);
      grad.addColorStop(0, bgTop);
      grad.addColorStop(0.55, bgBottom);
      grad.addColorStop(1, '#050912');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = accentSecondary;
      ctx.lineWidth = Math.max(1.2, rad * 0.025);
      ctx.stroke();

      // Matching bump/gloss medallion contrast
      rctx.save();
      rctx.translate(cx, cy);
      rctx.scale(latCompX, 1);
      drawShieldPoly(rctx, rad * 1.05);
      rctx.fillStyle = 'rgb(215,215,215)';
      rctx.fill();
      drawShieldPoly(rctx, rad * 0.92);
      rctx.fillStyle = 'rgb(55,55,55)';
      rctx.fill();
      rctx.restore();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (kind === 'kinetix') {
        // KINETIX Studio Logo alone on this face
        // Kinetic lightning chevron emblem
        ctx.save();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(-rad * 0.24, -rad * 0.56);
        ctx.lineTo(-rad * 0.05, -rad * 0.56);
        ctx.lineTo(-rad * 0.05, -rad * 0.34);
        ctx.lineTo(rad * 0.16, -rad * 0.56);
        ctx.lineTo(rad * 0.33, -rad * 0.56);
        ctx.lineTo(rad * 0.07, -rad * 0.28);
        ctx.lineTo(rad * 0.34, -rad * 0.02);
        ctx.lineTo(rad * 0.15, -rad * 0.02);
        ctx.lineTo(-rad * 0.05, -rad * 0.22);
        ctx.lineTo(-rad * 0.05, -rad * 0.02);
        ctx.lineTo(-rad * 0.24, -rad * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Divider bar
        ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.fillRect(-rad * 0.56, rad * 0.05, rad * 1.12, Math.max(1.5, rad * 0.025));

        ctx.font = `900 ${Math.round(rad * 0.34)}px "Barlow Condensed", "Arial Black", sans-serif`;
        ctx.fillStyle = '#f8fafc';
        ctx.fillText('KINETIX', 0, rad * 0.29);

        ctx.font = `800 ${Math.round(rad * 0.16)}px "Barlow Condensed", sans-serif`;
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText('STUDIO', 0, rad * 0.55);
      } else if (kind === 'zt') {
        // ZT Emblem alone on this face
        // Cyber diamond accent ring
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
        ctx.lineWidth = Math.max(1.5, rad * 0.03);
        ctx.beginPath();
        ctx.moveTo(0, -rad * 0.62);
        ctx.lineTo(rad * 0.62, 0);
        ctx.lineTo(0, rad * 0.62);
        ctx.lineTo(-rad * 0.62, 0);
        ctx.closePath();
        ctx.stroke();

        ctx.font = `italic 900 ${Math.round(rad * 0.84)}px "Barlow Condensed", "Arial Black", sans-serif`;
        ctx.fillStyle = '#022c22';
        ctx.fillText('ZT', rad * 0.04, rad * 0.02);
        const ztGrad = ctx.createLinearGradient(0, -rad * 0.45, 0, rad * 0.45);
        ztGrad.addColorStop(0, '#ecfdf5');
        ztGrad.addColorStop(0.5, '#34d399');
        ztGrad.addColorStop(1, '#059669');
        ctx.fillStyle = ztGrad;
        ctx.fillText('ZT', 0, -rad * 0.02);

        ctx.font = `800 ${Math.round(rad * 0.17)}px "Barlow Condensed", sans-serif`;
        ctx.fillStyle = '#a7f3d0';
        ctx.fillText('EDITION', 0, rad * 0.55);
      } else {
        // TAIME Emblem alone on this face
        // Crown crest above TAIME wordmark
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(-rad * 0.34, -rad * 0.16);
        ctx.lineTo(-rad * 0.38, -rad * 0.46);
        ctx.lineTo(-rad * 0.16, -rad * 0.30);
        ctx.lineTo(0, -rad * 0.56);
        ctx.lineTo(rad * 0.16, -rad * 0.30);
        ctx.lineTo(rad * 0.38, -rad * 0.46);
        ctx.lineTo(rad * 0.34, -rad * 0.16);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
        ctx.fillRect(-rad * 0.56, -rad * 0.06, rad * 1.12, Math.max(1.5, rad * 0.025));

        ctx.font = `900 ${Math.round(rad * 0.40)}px "Barlow Condensed", "Arial Black", sans-serif`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText('TAIME', 0, rad * 0.21);

        ctx.font = `800 ${Math.round(rad * 0.17)}px "Barlow Condensed", sans-serif`;
        ctx.fillStyle = '#fdba74';
        ctx.fillText('LEAGUE', 0, rad * 0.51);
      }

      ctx.restore();
    };

    if (kind === 'kinetix') {
      drawFramedBadge('#38bdf8', 'rgba(125,211,252,0.75)', '#0c2340', '#071324');
    } else if (kind === 'zt') {
      drawFramedBadge('#10b981', 'rgba(110,231,183,0.75)', '#072a24', '#051514');
    } else {
      drawFramedBadge('#f97316', 'rgba(253,186,116,0.8)', '#381507', '#180904');
    }
  };

  // Three separate brands on separate faces (plus opposite-hemisphere mirrors so each stays clearly visible as the ball spins)
  drawOctantMedallion(0.125, 0.33, 'kinetix');
  drawOctantMedallion(0.625, 0.67, 'kinetix');

  drawOctantMedallion(0.375, 0.33, 'zt');
  drawOctantMedallion(0.875, 0.67, 'zt');

  drawOctantMedallion(0.625, 0.33, 'taime');
  drawOctantMedallion(0.125, 0.67, 'taime');

  drawOctantMedallion(0.875, 0.33, 'taime');
  drawOctantMedallion(0.375, 0.67, 'kinetix');

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  // Reuse identical grayscale roughness canvas texture as bumpMap
  const bumpMap = roughnessMap;

  return { map, roughnessMap, bumpMap };
}

function createBallShadowTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(s * 0.5, s * 0.5, 10, s * 0.5, s * 0.5, s * 0.5);
  grad.addColorStop(0, 'rgba(3, 12, 6, 0.72)');
  grad.addColorStop(0.55, 'rgba(3, 12, 6, 0.34)');
  grad.addColorStop(1, 'rgba(3, 12, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Pre-allocated scratch math objects (zero GC)
const _spinAxis = new THREE.Vector3();
const _deltaQuat = new THREE.Quaternion();
const _prevQuat = new THREE.Quaternion();
const _currQuat = new THREE.Quaternion();
const _interpQuat = new THREE.Quaternion();
const _ballSurf: ArenaSurfaceSample = {
  heightAbove: 0,
  sx: 0,
  sy: 0,
  sz: 0,
  nx: 0,
  ny: 1,
  nz: 0,
  onWallOrCove: false,
};

export function createStadiumBall(
  maxAnisotropy: number,
  initialQuality: QualityPresetId = 'medium',
  isTouchDevice = false
): StadiumBall {
  const radius = BALL_RADIUS;
  const root = new THREE.Group();
  const ballSpinGroup = new THREE.Group();
  root.add(ballSpinGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  const isLowTier = initialQuality === 'nokia' || initialQuality === 'low';
  const ballTexTier: 'low' | 'hd' | 'ultra' = isLowTier
    ? 'low'
    : initialQuality === 'ultra' && !isTouchDevice
      ? 'ultra'
      : 'hd';
  const { map, roughnessMap, bumpMap } = createBallTextures(maxAnisotropy, ballTexTier);
  const shadowTex = createBallShadowTexture();
  disposables.push(map, roughnessMap, shadowTex);

  const sphereGeo = new THREE.SphereGeometry(
    radius,
    isLowTier || isTouchDevice ? 32 : 40,
    isLowTier || isTouchDevice ? 22 : 28
  );
  const goalHoloUniforms = {
    uGoalHalfL: { value: ARENA.HALF_L },
    uGoalHalfW: { value: ARENA.GOAL_HALF_W },
    uGoalH: { value: ARENA.GOAL_H },
    uGoalCrossActive: { value: 0 },
    uGoalGlowColor: { value: new THREE.Color(0x38bdf8) },
    uGoalAnimTime: { value: 0 },
  };
  const sphereMat = new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    bumpMap,
    bumpScale: 0.035,
    metalness: 0.58,
    roughness: 0.42,
    envMapIntensity: 1.25,
  });
  sphereMat.onBeforeCompile = (shader) => {
    shader.uniforms.uGoalHalfL = goalHoloUniforms.uGoalHalfL;
    shader.uniforms.uGoalHalfW = goalHoloUniforms.uGoalHalfW;
    shader.uniforms.uGoalH = goalHoloUniforms.uGoalH;
    shader.uniforms.uGoalCrossActive = goalHoloUniforms.uGoalCrossActive;
    shader.uniforms.uGoalGlowColor = goalHoloUniforms.uGoalGlowColor;
    shader.uniforms.uGoalAnimTime = goalHoloUniforms.uGoalAnimTime;

    shader.vertexShader =
      `varying vec3 vBallWorldPos;\n` +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vBallWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader =
      `uniform float uGoalHalfL;
      uniform float uGoalHalfW;
      uniform float uGoalH;
      uniform float uGoalCrossActive;
      uniform vec3 uGoalGlowColor;
      uniform float uGoalAnimTime;
      varying vec3 vBallWorldPos;\n` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float absBallZ = abs(vBallWorldPos.z);
        float insideOpening = step(abs(vBallWorldPos.x), uGoalHalfW) * step(vBallWorldPos.y, uGoalH);
        float inCrossedSlice = smoothstep(uGoalHalfL - 0.008, uGoalHalfL + 0.008, absBallZ) * insideOpening;
        float _gz = (absBallZ - uGoalHalfL) / 0.026;
        float goalSliceRing = exp(-(_gz * _gz)) * insideOpening * step(uGoalHalfL - 0.06, absBallZ);
        float holoPulse = 0.78 + 0.22 * sin(vBallWorldPos.y * 28.0 - uGoalAnimTime * 11.0);
        float holoMask = uGoalCrossActive * inCrossedSlice;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(uGoalGlowColor, vec3(1.0), 0.28), holoMask * 0.72);
        totalEmissiveRadiance += uGoalGlowColor * holoMask * (1.18 * holoPulse);
        totalEmissiveRadiance += vec3(1.0, 0.99, 0.96) * (uGoalCrossActive * goalSliceRing * 2.8);`
      );
  };
  const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
  sphereMesh.castShadow = true;
  sphereMesh.receiveShadow = true;
  ballSpinGroup.add(sphereMesh);
  disposables.push(sphereGeo, sphereMat);

  const bandGeo = new THREE.TorusGeometry(radius * 0.996, 0.016 * 1.45, 10, 48);
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.88,
    roughness: 0.24,
  });
  const bandXY = new THREE.Mesh(bandGeo, bandMat);
  const bandXZ = new THREE.Mesh(bandGeo, bandMat);
  bandXZ.rotation.x = Math.PI / 2;
  const bandYZ = new THREE.Mesh(bandGeo, bandMat);
  bandYZ.rotation.y = Math.PI / 2;
  ballSpinGroup.add(bandXY, bandXZ, bandYZ);
  disposables.push(bandGeo, bandMat);

  const hubGeo = new THREE.CylinderGeometry(0.11 * 1.45, 0.13 * 1.45, 0.03 * 1.45, 8);
  const hubGlowGeo = new THREE.CylinderGeometry(0.055 * 1.45, 0.055 * 1.45, 0.035 * 1.45, 8);
  const hubGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  disposables.push(hubGeo, hubGlowGeo, hubGlowMat);

  const hubInset = 0.006 * 1.45;
  const poles: Array<[number, number, number, number, number, number]> = [
    [0, radius - hubInset, 0, 0, 0, 0],
    [0, -(radius - hubInset), 0, Math.PI, 0, 0],
    [radius - hubInset, 0, 0, 0, 0, -Math.PI / 2],
    [-(radius - hubInset), 0, 0, 0, 0, Math.PI / 2],
    [0, 0, radius - hubInset, Math.PI / 2, 0, 0],
    [0, 0, -(radius - hubInset), -Math.PI / 2, 0, 0],
  ];
  const hubGroups: THREE.Group[] = [];
  for (const [px, py, pz, rx, ry, rz] of poles) {
    const hubGroup = new THREE.Group();
    const outer = new THREE.Mesh(hubGeo, bandMat);
    const inner = new THREE.Mesh(hubGlowGeo, hubGlowMat);
    hubGroup.add(outer, inner);
    hubGroup.position.set(px, py, pz);
    hubGroup.rotation.set(rx, ry, rz);
    ballSpinGroup.add(hubGroup);
    hubGroups.push(hubGroup);
  }

  const shadowGeo = new THREE.PlaneGeometry(radius * 2.5, radius * 2.5);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  root.add(shadowMesh);
  disposables.push(shadowGeo, shadowMat);

  // Rocket League White Ground Target Ring + Shrinking Altitude Drop Gauge that bend up curved stadium corners & coves
  const IND_SEGS = 44;
  const IND_VERT_COUNT = (IND_SEGS + 1) * 2;
  const indCos = new Float32Array(IND_SEGS + 1);
  const indSin = new Float32Array(IND_SEGS + 1);
  const indIndices: number[] = [];
  for (let i = 0; i <= IND_SEGS; i++) {
    const a = (i / IND_SEGS) * Math.PI * 2;
    indCos[i] = Math.cos(a);
    indSin[i] = Math.sin(a);
    if (i < IND_SEGS) {
      const i0 = i * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      indIndices.push(i0, i2, i1, i2, i3, i1);
    }
  }

  const indicatorOuterPositions = new Float32Array(IND_VERT_COUNT * 3);
  const indicatorOuterGeo = new THREE.BufferGeometry();
  const indicatorOuterPosAttr = new THREE.BufferAttribute(indicatorOuterPositions, 3);
  indicatorOuterPosAttr.setUsage(THREE.DynamicDrawUsage);
  indicatorOuterGeo.setAttribute('position', indicatorOuterPosAttr);
  indicatorOuterGeo.setIndex(indIndices);
  const indicatorOuterMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const indicatorOuterMesh = new THREE.Mesh(indicatorOuterGeo, indicatorOuterMat);
  indicatorOuterMesh.frustumCulled = false;
  indicatorOuterMesh.renderOrder = 6;
  root.add(indicatorOuterMesh);

  const indicatorInnerPositions = new Float32Array(IND_VERT_COUNT * 3);
  const indicatorInnerGeo = new THREE.BufferGeometry();
  const indicatorInnerPosAttr = new THREE.BufferAttribute(indicatorInnerPositions, 3);
  indicatorInnerPosAttr.setUsage(THREE.DynamicDrawUsage);
  indicatorInnerGeo.setAttribute('position', indicatorInnerPosAttr);
  indicatorInnerGeo.setIndex(indIndices);
  const indicatorInnerMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const indicatorInnerMesh = new THREE.Mesh(indicatorInnerGeo, indicatorInnerMat);
  indicatorInnerMesh.frustumCulled = false;
  indicatorInnerMesh.renderOrder = 6;
  root.add(indicatorInnerMesh);

  const indicatorDotGeo = new THREE.CircleGeometry(0.11, 20);
  indicatorDotGeo.rotateX(-Math.PI / 2);
  const indicatorDotMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const indicatorDotMesh = new THREE.Mesh(indicatorDotGeo, indicatorDotMat);
  indicatorDotMesh.renderOrder = 6;
  root.add(indicatorDotMesh);

  const _indBallSurf: ArenaSurfaceSample = {
    heightAbove: 0,
    sx: 0,
    sy: 0,
    sz: 0,
    nx: 0,
    ny: 1,
    nz: 0,
    onWallOrCove: false,
  };
  const _indVertSurf: ArenaSurfaceSample = {
    heightAbove: 0,
    sx: 0,
    sy: 0,
    sz: 0,
    nx: 0,
    ny: 1,
    nz: 0,
    onWallOrCove: false,
  };
  const _indWorldUp = new THREE.Vector3(0, 1, 0);
  const _indSurfNorm = new THREE.Vector3(0, 1, 0);

  disposables.push(
    indicatorOuterGeo,
    indicatorOuterMat,
    indicatorInnerGeo,
    indicatorInnerMat,
    indicatorDotGeo,
    indicatorDotMat
  );

  const _goalBlueCol = new THREE.Color(0x38bdf8);
  const _goalOrangeCol = new THREE.Color(0xfb923c);
  const _neutralCol = new THREE.Color(0xe2e8f0);
  const _trailCol = new THREE.Color(0xe2e8f0);
  const _trailDir = new THREE.Vector3();
  const _trailRight = new THREE.Vector3();
  const _trailUp = new THREE.Vector3();
  let holoClock = 0;
  let trailEnabled = true;
  let isNokiaBall = false;
  let isLowBall = false;
  let trailFrameCounter = 0;

  // Dynamic Team-Colored Ball Comet Ribbon Trail (Zero-GC pre-allocated buffers)
  const TRAIL_SEGS = 20;
  const trailPts = Array.from({ length: TRAIL_SEGS }, () => new THREE.Vector3(0, radius, 0));
  let trailTouchTeam: 'blue' | 'orange' | null = null;
  let trailRecordTimer = 0;
  let trailAlphaSmooth = 0;

  // Crossed double-ribbon (4 verts per segment: horizontal pair + vertical pair)
  const trailVertCount = TRAIL_SEGS * 4;
  const trailPositions = new Float32Array(trailVertCount * 3);
  const trailColors = new Float32Array(trailVertCount * 4);
  const trailIndices: number[] = [];
  for (let i = 0; i < TRAIL_SEGS - 1; i++) {
    const a0 = i * 4;
    const b0 = (i + 1) * 4;
    trailIndices.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
    trailIndices.push(a0 + 2, b0 + 2, a0 + 3, b0 + 2, b0 + 3, a0 + 3);
  }
  const trailGeo = new THREE.BufferGeometry();
  const trailPosAttr = new THREE.BufferAttribute(trailPositions, 3);
  trailPosAttr.setUsage(THREE.DynamicDrawUsage);
  const trailColAttr = new THREE.BufferAttribute(trailColors, 4);
  trailColAttr.setUsage(THREE.DynamicDrawUsage);
  trailGeo.setAttribute('position', trailPosAttr);
  trailGeo.setAttribute('color', trailColAttr);
  trailGeo.setIndex(trailIndices);

  const trailMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.frustumCulled = false;
  trailMesh.renderOrder = 7;
  root.add(trailMesh);

  // Subtle glowing team halo shell hugging the ball on medium+ speed touches
  const auraGeo = new THREE.SphereGeometry(radius * 1.07, 24, 18);
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.renderOrder = 7;
  ballSpinGroup.add(auraMesh);
  disposables.push(trailGeo, trailMat, auraGeo, auraMat);

  const resetTrailAt = (bx: number, by: number, bz: number) => {
    for (let i = 0; i < TRAIL_SEGS; i++) {
      trailPts[i].set(bx, by, bz);
    }
    trailAlphaSmooth = 0;
    trailMesh.visible = false;
    auraMat.opacity = 0;
  };

  const setTouchTeamInternal = (team: 'blue' | 'orange' | null) => {
    trailTouchTeam = team;
    if (team === 'blue') {
      hubGlowMat.color.setHex(0x38bdf8);
      hubGlowMat.emissive.setHex(0x0ea5e9);
      auraMat.color.copy(_goalBlueCol);
    } else if (team === 'orange') {
      hubGlowMat.color.setHex(0xfb923c);
      hubGlowMat.emissive.setHex(0xf97316);
      auraMat.color.copy(_goalOrangeCol);
    } else {
      hubGlowMat.color.setHex(0x38bdf8);
      hubGlowMat.emissive.setHex(0x0ea5e9);
      auraMat.color.copy(_neutralCol);
    }
  };

  const updateBallTrail = (
    bx: number,
    by: number,
    bz: number,
    bvx: number,
    bvy: number,
    bvz: number,
    dt: number
  ) => {
    if (!trailEnabled) {
      trailMesh.visible = false;
      auraMat.opacity = 0;
      return;
    }
    const speed = Math.hypot(bvx, bvy, bvz);
    trailPts[0].set(bx, by, bz);
    trailRecordTimer += Math.max(dt, 0);
    const stepSec = isNokiaBall ? 0.045 : 0.016;
    if (trailRecordTimer >= stepSec) {
      const steps = Math.min(isNokiaBall ? 2 : 4, Math.floor(trailRecordTimer / stepSec));
      trailRecordTimer -= steps * stepSec;
      for (let s = 0; s < steps; s++) {
        for (let i = TRAIL_SEGS - 1; i > 0; i--) {
          trailPts[i].copy(trailPts[i - 1]);
        }
      }
    }

    const hasTeam = trailTouchTeam !== null;
    const minSpeed = hasTeam ? 2.4 : 13.5;
    const targetAlpha =
      speed > minSpeed
        ? THREE.MathUtils.clamp((speed - minSpeed) / (hasTeam ? 15.0 : 22.0), 0.12, 1.0)
        : 0;
    trailAlphaSmooth = THREE.MathUtils.damp(trailAlphaSmooth, targetAlpha, 12, Math.max(dt, 0.008));

    if (trailAlphaSmooth <= 0.015) {
      trailMesh.visible = false;
      auraMat.opacity = 0;
      return;
    }

    trailMesh.visible = true;
    if (isLowBall && (++trailFrameCounter & 1) === 1) {
      return;
    }
    const baseCol =
      trailTouchTeam === 'blue'
        ? _goalBlueCol
        : trailTouchTeam === 'orange'
          ? _goalOrangeCol
          : _neutralCol;
    auraMat.color.copy(baseCol);
    auraMat.opacity = (hasTeam ? 0.34 : 0.14) * trailAlphaSmooth;

    const baseHalfW = radius * (hasTeam ? 0.72 : 0.44);
    for (let i = 0; i < TRAIL_SEGS; i++) {
      const t = i / (TRAIL_SEGS - 1);
      const fade = Math.pow(1 - t, 1.45) * trailAlphaSmooth;
      const w = baseHalfW * (1 - t * 0.92);

      if (i < TRAIL_SEGS - 1) {
        _trailDir.subVectors(trailPts[i], trailPts[i + 1]);
      } else {
        _trailDir.subVectors(trailPts[i - 1], trailPts[i]);
      }
      if (_trailDir.lengthSq() < 1e-6) {
        _trailDir.set(bvx, bvy, bvz);
      }
      if (_trailDir.lengthSq() < 1e-6) {
        _trailDir.set(0, 0, 1);
      } else {
        _trailDir.normalize();
      }

      if (Math.abs(_trailDir.y) < 0.92) {
        _trailRight.set(-_trailDir.z, 0, _trailDir.x).normalize();
      } else {
        _trailRight.set(1, 0, 0);
      }
      _trailUp.crossVectors(_trailRight, _trailDir).normalize();

      const p = trailPts[i];
      const vBase = i * 4 * 3;
      trailPositions[vBase] = p.x + _trailRight.x * w;
      trailPositions[vBase + 1] = p.y + _trailRight.y * w;
      trailPositions[vBase + 2] = p.z + _trailRight.z * w;
      trailPositions[vBase + 3] = p.x - _trailRight.x * w;
      trailPositions[vBase + 4] = p.y - _trailRight.y * w;
      trailPositions[vBase + 5] = p.z - _trailRight.z * w;

      trailPositions[vBase + 6] = p.x + _trailUp.x * w;
      trailPositions[vBase + 7] = p.y + _trailUp.y * w;
      trailPositions[vBase + 8] = p.z + _trailUp.z * w;
      trailPositions[vBase + 9] = p.x - _trailUp.x * w;
      trailPositions[vBase + 10] = p.y - _trailUp.y * w;
      trailPositions[vBase + 11] = p.z - _trailUp.z * w;

      // Bright core near head, rich saturated team color along tail
      _trailCol.copy(baseCol).lerp(_neutralCol, Math.max(0, 0.45 - t * 1.1));
      const cBase = i * 4 * 4;
      const alpha = fade * (hasTeam ? 0.85 : 0.48);
      for (let k = 0; k < 4; k++) {
        trailColors[cBase + k * 4] = _trailCol.r;
        trailColors[cBase + k * 4 + 1] = _trailCol.g;
        trailColors[cBase + k * 4 + 2] = _trailCol.b;
        trailColors[cBase + k * 4 + 3] = alpha;
      }
    }
    trailPosAttr.needsUpdate = true;
    trailColAttr.needsUpdate = true;
  };

  const projectRingToArena = (
    positions: Float32Array,
    attr: THREE.BufferAttribute,
    cx: number,
    cz: number,
    innerR: number,
    outerR: number,
    liftOff: number,
    inGoalCenter: boolean
  ) => {
    const goalClampX = ARENA.GOAL_HALF_W - 0.08;
    const goalStartZ = ARENA.HALF_L - 0.08;
    for (let i = 0; i <= IND_SEGS; i++) {
      const c = indCos[i];
      const s = indSin[i];

      let vx0 = cx + c * innerR;
      const vz0 = cz + s * innerR;
      if (inGoalCenter && Math.abs(vz0) > goalStartZ) {
        vx0 = THREE.MathUtils.clamp(vx0, -goalClampX, goalClampX);
      }
      sampleArenaSurface(vx0, 0.04, vz0, _indVertSurf);
      const b0 = i * 6;
      positions[b0] = _indVertSurf.sx + _indVertSurf.nx * liftOff;
      positions[b0 + 1] = _indVertSurf.sy + _indVertSurf.ny * liftOff;
      positions[b0 + 2] = _indVertSurf.sz + _indVertSurf.nz * liftOff;

      let vx1 = cx + c * outerR;
      const vz1 = cz + s * outerR;
      if (inGoalCenter && Math.abs(vz1) > goalStartZ) {
        vx1 = THREE.MathUtils.clamp(vx1, -goalClampX, goalClampX);
      }
      sampleArenaSurface(vx1, 0.04, vz1, _indVertSurf);
      positions[b0 + 3] = _indVertSurf.sx + _indVertSurf.nx * liftOff;
      positions[b0 + 4] = _indVertSurf.sy + _indVertSurf.ny * liftOff;
      positions[b0 + 5] = _indVertSurf.sz + _indVertSurf.nz * liftOff;
    }
    attr.needsUpdate = true;
  };

  let prevIndBx = 1e9;
  let prevIndBy = 1e9;
  let prevIndBz = 1e9;

  const updateGroundIndicators = (bx: number, by: number, bz: number) => {
    sampleArenaSurface(bx, Math.min(by, ARENA.COVE_R + 0.1), bz, _indBallSurf);
    const heightAboveGround = Math.max(0, by - radius);
    const shadowScale = Math.max(0.45, 1 - heightAboveGround * 0.12);
    shadowMesh.position.set(
      _indBallSurf.sx + _indBallSurf.nx * 0.024,
      _indBallSurf.sy + _indBallSurf.ny * 0.024,
      _indBallSurf.sz + _indBallSurf.nz * 0.024
    );
    _indSurfNorm.set(_indBallSurf.nx, _indBallSurf.ny, _indBallSurf.nz).normalize();
    shadowMesh.quaternion.setFromUnitVectors(_indWorldUp, _indSurfNorm);
    shadowMesh.scale.setScalar(shadowScale);
    shadowMat.opacity = Math.max(0.18, 0.85 - heightAboveGround * 0.12);

    const moved =
      Math.abs(bx - prevIndBx) + Math.abs(by - prevIndBy) + Math.abs(bz - prevIndBz) > 0.0025;
    const inGoalCenter = Math.abs(bx) < ARENA.GOAL_HALF_W - 0.12;

    indicatorOuterMesh.position.set(0, 0, 0);
    indicatorOuterMat.opacity = Math.max(0.5, 0.94 - heightAboveGround * 0.04);

    const innerScale = Math.max(0.16, 0.94 - heightAboveGround / 12);
    indicatorInnerMesh.position.set(0, 0, 0);
    indicatorInnerMat.opacity = heightAboveGround > 0.14 ? 0.85 : 0.42;

    if (moved) {
      prevIndBx = bx;
      prevIndBy = by;
      prevIndBz = bz;
      projectRingToArena(
        indicatorOuterPositions,
        indicatorOuterPosAttr,
        bx,
        bz,
        radius * 0.86,
        radius * 1.02,
        0.038,
        inGoalCenter
      );
      if (indicatorInnerMesh.visible) {
        projectRingToArena(
          indicatorInnerPositions,
          indicatorInnerPosAttr,
          bx,
          bz,
          radius * 0.66 * innerScale,
          radius * 0.8 * innerScale,
          0.042,
          inGoalCenter
        );
      }
    }

    indicatorDotMesh.position.set(
      _indBallSurf.sx + _indBallSurf.nx * 0.044,
      _indBallSurf.sy + _indBallSurf.ny * 0.044,
      _indBallSurf.sz + _indBallSurf.nz * 0.044
    );
    indicatorDotMesh.quaternion.copy(shadowMesh.quaternion);
    indicatorDotMesh.visible = heightAboveGround > 0.18;

    // Rocket League Partial-Goal Holographic Wrap: always synced to active ARENA dimensions
    goalHoloUniforms.uGoalHalfL.value = ARENA.HALF_L;
    goalHoloUniforms.uGoalHalfW.value = ARENA.GOAL_HALF_W;
    goalHoloUniforms.uGoalH.value = ARENA.GOAL_H;
    const inGoalMouth =
      Math.abs(bx) < ARENA.GOAL_HALF_W + radius * 0.02 &&
      by < ARENA.GOAL_H + radius * 0.02 &&
      Math.abs(bz) + radius > ARENA.HALF_L + 0.005;
    goalHoloUniforms.uGoalCrossActive.value = inGoalMouth ? 1 : 0;
    goalHoloUniforms.uGoalGlowColor.value.copy(bz < 0 ? _goalBlueCol : _goalOrangeCol);
  };

  // Physics State (with 3D angular spin & fixed-step interpolation previous state)
  let x = 0;
  let y = radius;
  let z = 0;
  let vx = 0;
  let vy = 0;
  let vz = 0;
  let wx = 0;
  let wy = 0;
  let wz = 0;
  let prevX = 0;
  let prevY = radius;
  let prevZ = 0;
  let goalCooldown = 0;
  let wasInGoal = false;
  const flipHitCooldown = new Array<number>(8).fill(0);
  const carImpactAudioCooldown = new Array<number>(8).fill(0);

  const clampBallSpeed = () => {
    const spSq = vx * vx + vy * vy + vz * vz;
    if (spSq > MAX_BALL_SPEED * MAX_BALL_SPEED) {
      const scale = MAX_BALL_SPEED / Math.sqrt(spSq);
      vx *= scale;
      vy *= scale;
      vz *= scale;
    }
    const wSq = wx * wx + wy * wy + wz * wz;
    const maxSpin = 28.0;
    if (wSq > maxSpin * maxSpin) {
      const s = maxSpin / Math.sqrt(wSq);
      wx *= s;
      wy *= s;
      wz *= s;
    }
  };

  /**
   * Transfers true physical tangential friction & 3D spin torque on any contact (car, wall, ground).
   */
  const applyContactFrictionTorque = (
    nx: number,
    ny: number,
    nz: number,
    surfVx: number,
    surfVy: number,
    surfVz: number,
    normalImpulseMag: number,
    frictionMu: number
  ) => {
    const rx = -radius * nx;
    const ry = -radius * ny;
    const rz = -radius * nz;

    const rvx = vx - surfVx;
    const rvy = vy - surfVy;
    const rvz = vz - surfVz;

    // Surface point velocity v_contact = rvel + (omega x r)
    const vcx = rvx + (wy * rz - wz * ry);
    const vcy = rvy + (wz * rx - wx * rz);
    const vcz = rvz + (wx * ry - wy * rx);

    const vcDotN = vcx * nx + vcy * ny + vcz * nz;
    const tx = vcx - vcDotN * nx;
    const ty = vcy - vcDotN * ny;
    const tz = vcz - vcDotN * nz;
    const slip = Math.hypot(tx, ty, tz);
    if (slip < 0.001) return;

    const dirX = tx / slip;
    const dirY = ty / slip;
    const dirZ = tz / slip;

    // Solid/thick sphere tangential effective mass factor (1 + 5/2 = 3.5)
    const invEffMass = 3.5;
    const maxCoulomb = frictionMu * Math.max(0.25, normalImpulseMag);
    const jt = Math.min(maxCoulomb, slip / invEffMass);

    vx -= dirX * jt;
    vy -= dirY * jt;
    vz -= dirZ * jt;

    // Torque impulse r x J_t divided by I = (2/5) * R^2 => factor = 2.5 / R^2
    const jtx = -dirX * jt;
    const jty = -dirY * jt;
    const jtz = -dirZ * jt;
    const torqueFactor = 2.5 / (radius * radius);
    wx += (ry * jtz - rz * jty) * torqueFactor;
    wy += (rz * jtx - rx * jtz) * torqueFactor;
    wz += (rx * jty - ry * jtx) * torqueFactor;
  };

  const reset = () => {
    x = 0;
    y = radius;
    z = 0;
    vx = 0;
    vy = 0;
    vz = 0;
    wx = 0;
    wy = 0;
    wz = 0;
    prevX = x;
    prevY = y;
    prevZ = z;
    wasInGoal = false;
    goalCooldown = 0;
    flipHitCooldown.fill(0);
    root.visible = true;
    _prevQuat.identity();
    _currQuat.identity();
    ballSpinGroup.position.set(x, y, z);
    ballSpinGroup.quaternion.identity();
    setTouchTeamInternal(null);
    resetTrailAt(x, y, z);
    updateGroundIndicators(x, y, z);
  };
  reset();

  const snapshotPrevState = () => {
    prevX = x;
    prevY = y;
    prevZ = z;
    _prevQuat.copy(_currQuat);
  };

  let lastRenderTrailSec = performance.now() * 0.001;
  const applyRenderInterpolation = (alpha: number, dtOverride?: number) => {
    const ix = THREE.MathUtils.lerp(prevX, x, alpha);
    const iy = THREE.MathUtils.lerp(prevY, y, alpha);
    const iz = THREE.MathUtils.lerp(prevZ, z, alpha);
    _interpQuat.copy(_prevQuat).slerp(_currQuat, alpha);

    let renderDt: number;
    if (dtOverride !== undefined) {
      renderDt = Math.min(0.05, Math.max(0.001, dtOverride));
    } else {
      const nowS = performance.now() * 0.001;
      renderDt = Math.min(0.05, Math.max(0.001, nowS - lastRenderTrailSec));
      lastRenderTrailSec = nowS;
    }

    ballSpinGroup.position.set(ix, iy, iz);
    ballSpinGroup.quaternion.copy(_interpQuat);
    updateGroundIndicators(ix, iy, iz);
    updateBallTrail(ix, iy, iz, vx, vy, vz, renderDt);
  };

  const _wallImpactOut: BallWallImpact = { x: 0, y: 0, z: 0, strength: 0 };
  const _ballResult: BallUpdateResult = {
    impactIntensity: 0,
    impactKind: 'turf',
    rollingSpeed: 0,
    enteredGoal: null,
    touchedCarIndex: -1,
    wallImpact: null,
  };

  const update = (
    dt: number,
    carsInput: CarCollisionState | CarCollisionState[],
    onCarImpact?: BallCarImpactCallback
  ): BallUpdateResult => {
    let impactIntensity = 0;
    let impactKind: BallImpactKind = 'turf';
    let enteredGoal: 'blue' | 'orange' | null = null;
    let touchedCarIndex = -1;
    let wallImpact: BallWallImpact | null = null;

    if (goalCooldown > 0) goalCooldown = Math.max(0, goalCooldown - dt);
    holoClock += dt;
    goalHoloUniforms.uGoalAnimTime.value = holoClock;
    for (let i = 0; i < flipHitCooldown.length; i++) {
      if (flipHitCooldown[i] > 0) flipHitCooldown[i] = Math.max(0, flipHitCooldown[i] - dt);
      if (carImpactAudioCooldown[i] > 0) {
        carImpactAudioCooldown[i] = Math.max(0, carImpactAudioCooldown[i] - dt);
      }
    }

    // 1. Gravity (Weakened + Surface-Hugging on Curved Walls & Ceiling like Rocket League), Magnus Curve, & Drag
    let ballGravScale = 1.0;
    const nearArenaWallOrCeiling =
      Math.abs(x) > ARENA.HALF_W - 6.8 ||
      Math.abs(z) > ARENA.HALF_L - 6.8 ||
      y > ARENA.CEILING_H - radius - 1.0;
    if (nearArenaWallOrCeiling) {
      sampleArenaSurface(x, y, z, _ballSurf);
      const onWallZone = _ballSurf.onWallOrCove && _ballSurf.heightAbove < radius + 0.72;
      const onCeilingZone = y >= ARENA.CEILING_H - radius - 0.75 && vy > -2.5;
      if (onWallZone || onCeilingZone) {
        ballGravScale = PHYSICS_CONFIG.ballWallGravityScale;
      }
    }
    vy += BALL_GRAVITY * ballGravScale * dt;

    const onGround = y <= radius + 0.02;
    if (!onGround) {
      // Aerodynamic Magnus Force: a = k * (omega x v)
      const magnusK = 0.012;
      let ax = magnusK * (wy * vz - wz * vy);
      let ay = magnusK * (wz * vx - wx * vz);
      let az = magnusK * (wx * vy - wy * vx);
      const aMag = Math.hypot(ax, ay, az);
      if (aMag > 2.4) {
        const s = 2.4 / aMag;
        ax *= s;
        ay *= s;
        az *= s;
      }
      vx += ax * dt;
      vy += ay * dt;
      vz += az * dt;
    }

    const dampXZ = onGround ? Math.exp(-0.46 * dt) : Math.exp(-0.04 * dt);
    vx *= dampXZ;
    vz *= dampXZ;

    const spinDecay = onGround ? Math.exp(-0.85 * dt) : Math.exp(-0.18 * dt);
    wx *= spinDecay;
    wy *= spinDecay;
    wz *= spinDecay;

    if (Math.hypot(vx, vz) < 0.025 && onGround) {
      vx = 0;
      vz = 0;
    }

    x += vx * dt;
    y += vy * dt;
    z += vz * dt;

    // Ground bounce & real rolling/spin friction
    if (y < radius) {
      y = radius;
      if (vy < -1.15) {
        const normalImpulse = Math.abs(vy) * 1.4;
        if (vy < -1.35) {
          const turfImp = Math.min(0.65, (Math.abs(vy) - 0.85) / 9.2);
          if (turfImp > impactIntensity) {
            impactIntensity = turfImp;
            impactKind = 'turf';
          }
        }
        vy = -vy * 0.48;
        applyContactFrictionTorque(0, 1, 0, 0, 0, 0, normalImpulse, 0.34);
      } else {
        vy = 0;
        applyContactFrictionTorque(0, 1, 0, 0, 0, 0, 0.8, 0.36);
      }
    }

    // 2. Two-Body Car Box Collider vs Ball Sphere Collision
    const cars = Array.isArray(carsInput) ? carsInput : [carsInput];
    const effRadius = radius;

    for (let carIdx = 0; carIdx < cars.length; carIdx++) {
      const car = cars[carIdx];
      if (car.demolished) continue;

      const halfW = car.hitboxHalfW ?? PHYSICS_CONFIG.carHalfWidth;
      const halfL = car.hitboxHalfL ?? PHYSICS_CONFIG.carHalfLength;
      const halfH = car.hitboxHalfH ?? PHYSICS_CONFIG.carHalfHeight;
      const coreW = halfW;
      const coreL = halfL;
      const arcOffY = car.flipArcY ?? 0.24;

      const cx = car.x + car.ux * arcOffY;
      const cy = car.y + car.uy * arcOffY;
      const cz = car.z + car.uz * arcOffY;
      const dxW = x - cx;
      const dyW = y - cy;
      const dzW = z - cz;

      const localX = dxW * car.lx + dyW * car.ly + dzW * car.lz;
      const localY = dxW * car.ux + dyW * car.uy + dzW * car.uz;
      const localZ = dxW * car.fx + dyW * car.fy + dzW * car.fz;

      const clampedX = THREE.MathUtils.clamp(localX, -coreW, coreW);
      const clampedZ = THREE.MathUtils.clamp(localZ, -coreL, coreL);
      const clampedY = THREE.MathUtils.clamp(localY, -halfH, halfH);

      const diffLX = localX - clampedX;
      const diffLY = localY - clampedY;
      const diffLZ = localZ - clampedZ;
      const distSq = diffLX * diffLX + diffLY * diffLY + diffLZ * diffLZ;

      if (distSq < effRadius * effRadius) {
        touchedCarIndex = carIdx;
        const dist = Math.sqrt(distSq);
        let nLX = 0;
        let nLY = 0.25;
        let nLZ = 1;
        let penetration = effRadius - dist;

        if (dist > 0.0001) {
          nLX = diffLX / dist;
          nLY = diffLY / dist;
          nLZ = diffLZ / dist;
        } else {
          const penX = coreW - Math.abs(localX);
          const penZ = coreL - Math.abs(localZ);
          if (penX < penZ) {
            nLX = Math.sign(localX) || 1;
            nLY = 0.22;
            nLZ = 0;
            penetration = effRadius + penX;
          } else {
            nLX = 0;
            nLY = 0.24;
            nLZ = Math.sign(localZ) || 1;
            penetration = effRadius + penZ;
          }
        }

        const centeredOnRoof =
          Math.abs(localX) < halfW * 0.68 && Math.abs(localZ) < halfL * 0.72;
        const ballDroppingOntoRoof = y - radius > car.y + 0.25 && centeredOnRoof;
        if (car.uy > 0.65 && !ballDroppingOntoRoof) {
          const hLen = Math.hypot(nLX, nLZ);
          if (hLen < 0.08) {
            nLX = Math.sign(localX) * 0.25;
            nLZ = localZ >= -0.1 ? 1 : -1;
          }
          const newHLen = Math.hypot(nLX, nLZ) || 1;
          const maxVert = newHLen * 0.35;
          if (nLY > maxVert) {
            nLY = maxVert;
          }
          const nLen = Math.hypot(nLX, nLY, nLZ) || 1;
          nLX /= nLen;
          nLY /= nLen;
          nLZ /= nLen;
        }

        const nWX = nLX * car.lx + nLY * car.ux + nLZ * car.fx;
        const nWY = nLX * car.ly + nLY * car.uy + nLZ * car.fy;
        const nWZ = nLX * car.lz + nLY * car.uz + nLZ * car.fz;

        const totalSep = penetration + 0.002;
        const ballShare = INV_BALL_MASS / TOTAL_INV_MASS; // ~0.857
        const carShare = INV_CAR_MASS / TOTAL_INV_MASS;   // ~0.143
        const rawBallY = y + nWY * totalSep * ballShare;
        const blockedDown = Math.max(0, radius - rawBallY);

        x += nWX * totalSep * ballShare;
        y = Math.max(radius, rawBallY);
        z += nWZ * totalSep * ballShare;

        let carNudgeX = -nWX * totalSep * carShare;
        let carNudgeY = -nWY * totalSep * carShare + blockedDown;
        let carNudgeZ = -nWZ * totalSep * carShare;
        if (blockedDown > 0.002) {
          const hMag = Math.hypot(nWX, nWZ);
          if (hMag > 0.03) {
            carNudgeX -= (nWX / hMag) * (totalSep * 0.55 + blockedDown * 0.6);
            carNudgeZ -= (nWZ / hMag) * (totalSep * 0.55 + blockedDown * 0.6);
          }
        }

        let carDvx = 0;
        let carDvy = 0;
        let carDvz = 0;

        // Shot Assist / Direction Bias:
        // When flipping (e.g. side-flip!), bias toward the actual dodge vector rather than always car.forward!
        let aimX = car.fx;
        let aimY = car.fy;
        let aimZ = car.fz;
        if (car.isFlipping) {
          const hasDodgeVec =
            car.dodgeDirX !== undefined &&
            car.dodgeDirZ !== undefined &&
            Math.hypot(car.dodgeDirX, car.dodgeDirZ) > 0.2;
          if (hasDodgeVec) {
            aimX = car.dodgeDirX!;
            aimY = car.dodgeDirY ?? 0;
            aimZ = car.dodgeDirZ!;
          } else {
            const vH = Math.hypot(car.vx, car.vz);
            if (vH > 1.2) {
              aimX = car.vx / vH;
              aimY = 0;
              aimZ = car.vz / vH;
            }
          }
        }

        let hitNX = nWX;
        let hitNY = nWY;
        let hitNZ = nWZ;
        const aimDotN = aimX * nWX + aimY * nWY + aimZ * nWZ;
        // Preserve true angled contact normal on normal hits; only apply directional bias on active dodge-flips!
        if (car.isFlipping && aimDotN > 0.02) {
          const ffLen = Math.hypot(aimX, aimY * 0.35, aimZ) || 1;
          const ffX = aimX / ffLen;
          const ffY = (aimY * 0.35) / ffLen;
          const ffZ = aimZ / ffLen;
          const assistBias = 0.48;
          hitNX = nWX * (1 - assistBias) + ffX * assistBias;
          hitNY = nWY * (1 - assistBias) + ffY * assistBias;
          hitNZ = nWZ * (1 - assistBias) + ffZ * assistBias;
          const hLen = Math.hypot(hitNX, hitNY, hitNZ) || 1;
          hitNX /= hLen;
          hitNY /= hLen;
          hitNZ /= hLen;
        } else if (!car.isFlipping && aimDotN > 0.12 && car.speed > 2.5) {
          const ffLen = Math.hypot(aimX, aimY * 0.3, aimZ) || 1;
          const assistBias = 0.06;
          hitNX = nWX * (1 - assistBias) + (aimX / ffLen) * assistBias;
          hitNY = nWY * (1 - assistBias) + ((aimY * 0.3) / ffLen) * assistBias;
          hitNZ = nWZ * (1 - assistBias) + (aimZ / ffLen) * assistBias;
          const hLen = Math.hypot(hitNX, hitNY, hitNZ) || 1;
          hitNX /= hLen;
          hitNY /= hLen;
          hitNZ /= hLen;
        }

        const relVx = vx - car.vx;
        const relVy = vy - car.vy;
        const relVz = vz - car.vz;
        const geomRelAlongN = relVx * nWX + relVy * nWY + relVz * nWZ;
        const relAlongN = relVx * hitNX + relVy * hitNY + relVz * hitNZ;

        if (relAlongN < 0 || geomRelAlongN < 0) {
          const effRelAlongN = Math.min(relAlongN, geomRelAlongN);
          const impactSpeed = Math.abs(effRelAlongN);
          const carSpeedMag = Math.hypot(car.vx, car.vy, car.vz);
          const hitMul = car.hitPowerMul ?? 1.0;
          const isPowerHit = car.isFlipping || Boolean(car.isBoosting) || Math.abs(car.speed) > 18;

          const strikeAlign = Math.abs(aimX * hitNX + aimY * hitNY + aimZ * hitNZ);
          const anglePower = THREE.MathUtils.lerp(0.65, 1.0, THREE.MathUtils.clamp(strikeAlign, 0, 1));

          const isAirborneTouch = !onGround || y > radius + 0.42 || Math.abs(car.vy) > 1.8;
          const softTouch =
            !car.isFlipping &&
            !car.isJumping &&
            (!car.isBoosting ? impactSpeed < 5.6 : isAirborneTouch && impactSpeed < 7.2);
          const speedRatio = THREE.MathUtils.smoothstep(impactSpeed, 3.0, 14.0);
          const baseRestitution = softTouch
            ? THREE.MathUtils.lerp(0.0, 0.03, THREE.MathUtils.clamp((impactSpeed - 2.0) / 4.2, 0, 1))
            : THREE.MathUtils.lerp(0.14, 0.48, speedRatio);
          const restitution = THREE.MathUtils.clamp(
            baseRestitution +
              (car.isFlipping
                ? 0.12
                : Boolean(car.isJumping)
                  ? 0.06
                  : Boolean(car.isBoosting) && !softTouch
                    ? 0.04
                    : 0),
            0.0,
            0.58
          );

          const approachScale = softTouch
            ? isAirborneTouch
              ? THREE.MathUtils.lerp(0.46, 0.68, THREE.MathUtils.clamp(carSpeedMag / 16.0, 0, 1))
              : THREE.MathUtils.lerp(0.55, 0.78, THREE.MathUtils.clamp(carSpeedMag / 16.0, 0, 1))
            : THREE.MathUtils.lerp(0.84, 1.04, THREE.MathUtils.smoothstep(carSpeedMag, 1.5, 18.0));
          const jMag =
            (-(1 + restitution) * effRelAlongN * approachScale * anglePower * hitMul) / TOTAL_INV_MASS;
          const ballDvNorm = jMag * INV_BALL_MASS;
          const carDvNorm = jMag * INV_CAR_MASS;

          vx += hitNX * ballDvNorm;
          vy += hitNY * ballDvNorm;
          vz += hitNZ * ballDvNorm;

          if (softTouch && onGround && localZ > 0 && impactSpeed < 4.5 && carSpeedMag > 0.6) {
            const cradle = 1 - Math.exp(-9.0 * dt);
            vx += (car.vx * 1.04 - vx) * cradle * 0.45;
            vz += (car.vz * 1.04 - vz) * cradle * 0.45;
          } else if (softTouch && isAirborneTouch && !onGround && carSpeedMag > 1.2) {
            // Aerial cushion: softly match car trajectory + gentle lift so air-dribbles stay close to the nose
            const airCradle = 1 - Math.exp(-10.5 * dt);
            vx += (car.vx * 1.02 - vx) * airCradle * 0.52;
            vz += (car.vz * 1.02 - vz) * airCradle * 0.52;
            vy += (Math.max(car.vy + 1.15, vy) - vy) * airCradle * 0.42;
          }

          // Heavy car keeps ~95% of its momentum when striking the lighter ball
          const recoilScale = Math.max(0.05, (1 - PHYSICS_CONFIG.ballCarMomentumRetain) / 0.143);
          carDvx -= hitNX * carDvNorm * recoilScale;
          carDvy -= hitNY * carDvNorm * recoilScale;
          carDvz -= hitNZ * carDvNorm * recoilScale;

          applyContactFrictionTorque(
            hitNX,
            hitNY,
            hitNZ,
            car.vx,
            car.vy,
            car.vz,
            ballDvNorm,
            impactSpeed < 3.0 ? 0.34 : isPowerHit ? 0.24 : 0.28
          );

          if (car.isFlipping && flipHitCooldown[carIdx] <= 0) {
            flipHitCooldown[carIdx] = 0.24;
            const sX = aimX * 0.84 + hitNX * 0.16;
            const sZ = aimZ * 0.84 + hitNZ * 0.16;
            const sLen = Math.hypot(sX, sZ) || 1;
            const strikeX = sX / sLen;
            const strikeZ = sZ / sLen;
            const flipImpulse =
              (12.2 + Math.min(12.5, carSpeedMag * 0.44 + impactSpeed * 0.32)) *
              anglePower *
              hitMul;
            vx += strikeX * flipImpulse;
            vz += strikeZ * flipImpulse;
            vy += THREE.MathUtils.clamp(3.0 + carSpeedMag * 0.14, 2.8, 6.8);
            const flipRecoil = 1 - PHYSICS_CONFIG.ballCarMomentumRetain;
            carDvx -= strikeX * flipImpulse * flipRecoil;
            carDvz -= strikeZ * flipImpulse * flipRecoil;
          } else if (car.isJumping && flipHitCooldown[carIdx] <= 0) {
            flipHitCooldown[carIdx] = 0.20;
            const jumpPop = (3.8 + Math.min(4.8, carSpeedMag * 0.22)) * anglePower * hitMul;
            vx += hitNX * jumpPop;
            vz += hitNZ * jumpPop;
            vy += THREE.MathUtils.clamp(2.2 + carSpeedMag * 0.08, 2.0, 4.2);
          } else if (Boolean(car.isBoosting) && !softTouch && impactSpeed > 4.0) {
            const boostPop = Math.min(1.1, impactSpeed * 0.09) * anglePower * hitMul;
            vx += hitNX * boostPop;
            vz += hitNZ * boostPop;
          }

          if (
            nLZ > 0.32 &&
            (impactSpeed > 6.5 || car.isFlipping || Boolean(car.isJumping) || Boolean(car.isBoosting)) &&
            Math.abs(car.uy) > 0.6
          ) {
            vy = Math.max(vy, Math.min(2.6, impactSpeed * 0.15 * anglePower));
          }
          vy = Math.min(vy, car.isFlipping ? 17.5 : car.isJumping ? 14.5 : 13.0);

          if ((impactSpeed >= 0.85 || car.isFlipping || Boolean(car.isJumping)) && carImpactAudioCooldown[carIdx] <= 0) {
            carImpactAudioCooldown[carIdx] = 0.14;
            const carImp = Math.min(
              1,
              Math.max(0.16, (impactSpeed + (car.isFlipping ? 5.0 : car.isJumping ? 2.5 : 0)) / 12.5)
            );
            if (carImp >= impactIntensity) {
              impactIntensity = carImp;
              impactKind = 'car';
            }
          }
        } else {
          if (car.isFlipping && flipHitCooldown[carIdx] <= 0) {
            const sideOrFwdAlign = aimX * nWX + aimZ * nWZ;
            if (Math.abs(localX) > halfW * 0.35 || localZ > -0.25 || sideOrFwdAlign > 0.05) {
              flipHitCooldown[carIdx] = 0.24;
              const hitMul = car.hitPowerMul ?? 1.0;
              const sX = aimX * 0.85 + nWX * 0.15;
              const sZ = aimZ * 0.85 + nWZ * 0.15;
              const sLen = Math.hypot(sX, sZ) || 1;
              const strikeX = sX / sLen;
              const strikeZ = sZ / sLen;
              const carSpd = Math.hypot(car.vx, car.vy, car.vz);
              const flickImpulse = (11.2 + Math.min(11.0, carSpd * 0.44)) * hitMul;
              vx += strikeX * flickImpulse;
              vz += strikeZ * flickImpulse;
              vy = Math.min(17.5, vy + THREE.MathUtils.clamp(2.8 + carSpd * 0.12, 2.6, 6.2));
              carDvx -= strikeX * flickImpulse * 0.12;
              carDvz -= strikeZ * flickImpulse * 0.12;
              if (carImpactAudioCooldown[carIdx] <= 0) {
                carImpactAudioCooldown[carIdx] = 0.18;
                if (0.84 >= impactIntensity) {
                  impactIntensity = 0.84;
                  impactKind = 'car';
                }
              }
            }
          } else if (
            localY > halfH * 0.2 &&
            Math.abs(localX) < halfW + 0.16 &&
            Math.abs(localZ) < halfL + 0.16
          ) {
            const carry = 1 - Math.exp(-16.0 * dt);
            vx += (car.vx - vx) * carry * 0.9;
            vz += (car.vz - vz) * carry * 0.9;
          } else if (penetration > 0.012) {
            // Even when moving at similar speed, eliminate any lingering car-ball inward creep
            const pushCancel = Math.max(0, -geomRelAlongN);
            if (pushCancel > 0.05) {
              vx += nWX * pushCancel * 0.65;
              vy += nWY * pushCancel * 0.65;
              vz += nWZ * pushCancel * 0.65;
              carDvx -= nWX * pushCancel * 0.25;
              carDvy -= nWY * pushCancel * 0.25;
              carDvz -= nWZ * pushCancel * 0.25;
            }
          }
        }

        onCarImpact?.(carIdx, carDvx, carDvy, carDvz, carNudgeX, carNudgeY, carNudgeZ);
      }
    }

    // 3. Goalpost Pillars Collision
    const postRadius = 0.22;
    const minPostDist = radius + postRadius;
    if (Math.abs(z) > ARENA.HALF_L - minPostDist - 0.2 && y < ARENA.GOAL_H + radius) {
      for (const sx of [-1, 1]) {
        const px = sx * ARENA.GOAL_HALF_W;
        const pz = Math.sign(z || 1) * ARENA.HALF_L;
        const dxP = x - px;
        const dzP = z - pz;
        const dSq = dxP * dxP + dzP * dzP;
        if (dSq < minPostDist * minPostDist && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const nx = dxP / d;
          const nz = dzP / d;
          x = px + nx * minPostDist;
          z = pz + nz * minPostDist;
          const vDotN = vx * nx + vz * nz;
          if (vDotN < 0) {
            const j = -1.52 * vDotN;
            vx += j * nx;
            vz += j * nz;
            applyContactFrictionTorque(nx, 0, nz, 0, 0, 0, j, 0.35);
            const postImp = Math.min(0.85, Math.abs(vDotN) / 12);
            if (postImp > impactIntensity) {
              impactIntensity = postImp;
              impactKind = 'post';
            }
          }
        }
      }
    }

    // 3b. Horizontal Goal Crossbar Collision (capsule along X at y = GOAL_H, z = ±HALF_L)
    if (Math.abs(x) <= ARENA.GOAL_HALF_W && Math.abs(z) > ARENA.HALF_L - minPostDist - 0.2) {
      const bz = Math.sign(z || 1) * ARENA.HALF_L;
      const dyB = y - ARENA.GOAL_H;
      const dzB = z - bz;
      const dSq = dyB * dyB + dzB * dzB;
      if (dSq < minPostDist * minPostDist && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const ny = dyB / d;
        const nz = dzB / d;
        y = ARENA.GOAL_H + ny * minPostDist;
        z = bz + nz * minPostDist;
        const vDotN = vy * ny + vz * nz;
        if (vDotN < 0) {
          const j = -1.52 * vDotN;
          vy += j * ny;
          vz += j * nz;
          applyContactFrictionTorque(0, ny, nz, 0, 0, 0, j, 0.35);
          const barImp = Math.min(0.88, Math.abs(vDotN) / 12);
          if (barImp > impactIntensity) {
            impactIntensity = barImp;
            impactKind = 'post';
          }
        }
      }
    }

    // 4. Goal Tunnel & Arena Wall / Cove Rebounds (with real spin friction!)
    const inGoalWidth = Math.abs(x) < ARENA.GOAL_HALF_W - 0.06;
    const pastGoalLine = Math.abs(z) > ARENA.HALF_L - radius - 0.45;
    const underCrossbar = y < ARENA.GOAL_H - 0.06;

    if (inGoalWidth && pastGoalLine && underCrossbar) {
      // Trigger goal when the ball crosses the goal plane (epsilon tolerance prevents fast/edge misses)
      if (!wasInGoal && Math.abs(z) >= ARENA.HALF_L + radius * 0.96 && goalCooldown <= 0) {
        wasInGoal = true;
        goalCooldown = 4.0;
        enteredGoal = z < 0 ? 'blue' : 'orange';
      }

      const maxGX = ARENA.GOAL_HALF_W - radius * 0.9;
      if (Math.abs(x) > maxGX) {
        x = Math.sign(x) * maxGX;
        vx = -vx * 0.42;
      }
      const maxGZ = ARENA.HALF_L + ARENA.GOAL_DEPTH - radius * 0.95;
      if (Math.abs(z) > maxGZ) {
        z = Math.sign(z) * maxGZ;
        vz = -vz * 0.42;
        const netImp = Math.min(0.9, Math.abs(vz) / 10);
        if (netImp > impactIntensity) {
          impactIntensity = netImp;
          impactKind = 'wall';
        }
      }
      const maxGY = ARENA.GOAL_H - radius * 0.92;
      if (y > maxGY) {
        y = maxGY;
        vy = -Math.abs(vy) * 0.42;
      }
    } else {
      if (Math.abs(z) < ARENA.HALF_L - 0.6) {
        wasInGoal = false;
      }

      sampleArenaSurface(x, y, z, _ballSurf);
      if (_ballSurf.heightAbove < radius) {
        x = _ballSurf.sx + _ballSurf.nx * radius;
        y = Math.max(radius, _ballSurf.sy + _ballSurf.ny * radius);
        z = _ballSurf.sz + _ballSurf.nz * radius;

        const vDotN = vx * _ballSurf.nx + vy * _ballSurf.ny + vz * _ballSurf.nz;
        if (vDotN < 0) {
          const isCurvedCove = _ballSurf.onWallOrCove && _ballSurf.ny > 0.12 && _ballSurf.ny < 0.94;
          const restitution = isCurvedCove ? 0.46 : 0.52;
          const factor = 1 + restitution;
          const jWall = -factor * vDotN;
          vx += jWall * _ballSurf.nx;
          vy += jWall * _ballSurf.ny;
          vz += jWall * _ballSurf.nz;

          applyContactFrictionTorque(
            _ballSurf.nx,
            _ballSurf.ny,
            _ballSurf.nz,
            0,
            0,
            0,
            jWall,
            isCurvedCove ? 0.2 : 0.3
          );

          if (!isCurvedCove && Math.abs(vDotN) > 1.8) {
            const wallImp = Math.min(0.85, Math.abs(vDotN) / 12);
            if (wallImp > impactIntensity) {
              impactIntensity = wallImp;
              impactKind = _ballSurf.onWallOrCove ? 'wall' : 'turf';
            }
          }
          if (_ballSurf.onWallOrCove && Math.abs(vDotN) > 0.9 && _ballSurf.sy > 0.15) {
            _wallImpactOut.x = _ballSurf.sx;
            _wallImpactOut.y = _ballSurf.sy;
            _wallImpactOut.z = _ballSurf.sz;
            _wallImpactOut.strength = Math.min(1, Math.max(0.28, Math.abs(vDotN) / 11));
            wallImpact = _wallImpactOut;
          }
        }
      }

      const maxArenaY = ARENA.CEILING_H - radius;
      if (y > maxArenaY) {
        y = maxArenaY;
        if (vy > 0) {
          const hitSpeed = vy;
          const jCeil = 1.45 * hitSpeed;
          vy = -hitSpeed * 0.45;
          applyContactFrictionTorque(0, -1, 0, 0, 0, 0, jCeil, 0.25);
          if (hitSpeed > 0.9) {
            const ceilImp = Math.min(0.82, hitSpeed / 11);
            if (ceilImp > impactIntensity) {
              impactIntensity = ceilImp;
              impactKind = 'wall';
            }
            _wallImpactOut.x = x;
            _wallImpactOut.y = ARENA.CEILING_H;
            _wallImpactOut.z = z;
            _wallImpactOut.strength = Math.min(1, Math.max(0.35, hitSpeed / 10));
            wallImpact = _wallImpactOut;
          }
        }
      }
    }

    // 4b. Final Post-Boundary Car-Ball Separation Constraint (stops wall/floor/pinch tunneling inside ball)
    for (let carIdx = 0; carIdx < cars.length; carIdx++) {
      const car = cars[carIdx];
      if (car.demolished) continue;

      const halfW = car.hitboxHalfW ?? PHYSICS_CONFIG.carHalfWidth;
      const halfL = car.hitboxHalfL ?? PHYSICS_CONFIG.carHalfLength;
      const halfH = car.hitboxHalfH ?? PHYSICS_CONFIG.carHalfHeight;
      const arcOffY = car.flipArcY ?? 0.24;

      const cx = car.x + car.ux * arcOffY;
      const cy = car.y + car.uy * arcOffY;
      const cz = car.z + car.uz * arcOffY;
      const dxW = x - cx;
      const dyW = y - cy;
      const dzW = z - cz;

      const localX = dxW * car.lx + dyW * car.ly + dzW * car.lz;
      const localY = dxW * car.ux + dyW * car.uy + dzW * car.uz;
      const localZ = dxW * car.fx + dyW * car.fy + dzW * car.fz;

      const clampedX = THREE.MathUtils.clamp(localX, -halfW, halfW);
      const clampedY = THREE.MathUtils.clamp(localY, -halfH, halfH);
      const clampedZ = THREE.MathUtils.clamp(localZ, -halfL, halfL);

      const diffLX = localX - clampedX;
      const diffLY = localY - clampedY;
      const diffLZ = localZ - clampedZ;
      const distSq = diffLX * diffLX + diffLY * diffLY + diffLZ * diffLZ;

      if (distSq < (effRadius - 0.008) * (effRadius - 0.008)) {
        const dist = Math.sqrt(distSq);
        let nLX = 0;
        let nLY = 0.25;
        let nLZ = 1;
        let remPen = effRadius - dist + 0.004;

        if (dist > 0.0001) {
          nLX = diffLX / dist;
          nLY = diffLY / dist;
          nLZ = diffLZ / dist;
        } else {
          const penX = halfW - Math.abs(localX);
          const penZ = halfL - Math.abs(localZ);
          if (penX < penZ) {
            nLX = Math.sign(localX) || 1;
            nLY = 0.22;
            nLZ = 0;
            remPen = effRadius + penX + 0.004;
          } else {
            nLX = 0;
            nLY = 0.24;
            nLZ = Math.sign(localZ) || 1;
            remPen = effRadius + penZ + 0.004;
          }
        }

        const nWX = nLX * car.lx + nLY * car.ux + nLZ * car.fx;
        const nWY = nLX * car.ly + nLY * car.uy + nLZ * car.fy;
        const nWZ = nLX * car.lz + nLY * car.uz + nLZ * car.fz;

        const prevBx = x;
        const prevBy = y;
        const prevBz = z;
        const maxX = ARENA.HALF_W - radius;
        const maxZ = ARENA.HALF_L + ARENA.GOAL_DEPTH - radius;
        const ballTryX = THREE.MathUtils.clamp(x + nWX * remPen * 0.45, -maxX, maxX);
        const ballTryY = THREE.MathUtils.clamp(y + nWY * remPen * 0.45, radius, ARENA.CEILING_H - radius);
        const ballTryZ = THREE.MathUtils.clamp(z + nWZ * remPen * 0.45, -maxZ, maxZ);
        const movedAlongN =
          (ballTryX - prevBx) * nWX + (ballTryY - prevBy) * nWY + (ballTryZ - prevBz) * nWZ;
        x = ballTryX;
        y = ballTryY;
        z = ballTryZ;

        const carSep = Math.max(0, remPen - Math.max(0, movedAlongN));
        const relAlongN = (vx - car.vx) * nWX + (vy - car.vy) * nWY + (vz - car.vz) * nWZ;
        let dvx = 0;
        let dvy = 0;
        let dvz = 0;
        if (relAlongN < 0) {
          const fixSpeed = -relAlongN;
          vx += nWX * fixSpeed * 0.45;
          vy += nWY * fixSpeed * 0.45;
          vz += nWZ * fixSpeed * 0.45;
          dvx = -nWX * fixSpeed * 0.55;
          dvy = -nWY * fixSpeed * 0.55;
          dvz = -nWZ * fixSpeed * 0.55;
        }
        onCarImpact?.(
          carIdx,
          dvx,
          dvy,
          dvz,
          -nWX * carSep,
          -nWY * carSep,
          -nWZ * carSep
        );
        if (touchedCarIndex < 0) touchedCarIndex = carIdx;
      }
    }

    // 5. Enforce Max Ball Speed Cap, Finite/Arena-Bounds Safety, & Update 3D Spin Quaternion
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(z) ||
      !Number.isFinite(vx) ||
      !Number.isFinite(vy) ||
      !Number.isFinite(vz) ||
      !Number.isFinite(wx) ||
      !Number.isFinite(wy) ||
      !Number.isFinite(wz)
    ) {
      x = 0;
      y = radius;
      z = 0;
      vx = 0;
      vy = 0;
      vz = 0;
      wx = 0;
      wy = 0;
      wz = 0;
      _currQuat.identity();
      resetTrailAt(x, y, z);
    } else {
      const inGoalCorridor =
        Math.abs(x) < ARENA.GOAL_HALF_W + 0.5 &&
        Math.abs(z) >= ARENA.HALF_L - 1.0 &&
        Math.abs(z) <= ARENA.HALF_L + ARENA.GOAL_DEPTH + 0.8;
      if (
        !inGoalCorridor &&
        (Math.abs(x) > ARENA.HALF_W + 1.2 ||
          Math.abs(z) > ARENA.HALF_L + 1.2 ||
          y < -0.5 ||
          y > ARENA.CEILING_H + 1.2)
      ) {
        x = THREE.MathUtils.clamp(x, -(ARENA.HALF_W - radius), ARENA.HALF_W - radius);
        y = THREE.MathUtils.clamp(y, radius, ARENA.CEILING_H - radius);
        z = THREE.MathUtils.clamp(z, -(ARENA.HALF_L - radius), ARENA.HALF_L - radius);
        vx *= 0.25;
        vy = 0;
        vz *= 0.25;
      }
    }

    clampBallSpeed();

    const groundSpeed = Math.hypot(vx, vz);
    const wMag = Math.hypot(wx, wy, wz);
    if (wMag > 0.01) {
      _spinAxis.set(wx / wMag, wy / wMag, wz / wMag);
      _deltaQuat.setFromAxisAngle(_spinAxis, wMag * dt);
      _currQuat.premultiply(_deltaQuat).normalize();
    } else if (groundSpeed > 0.03 && onGround) {
      _spinAxis.set(vz / groundSpeed, 0, -vx / groundSpeed);
      _deltaQuat.setFromAxisAngle(_spinAxis, (groundSpeed * dt) / radius);
      _currQuat.premultiply(_deltaQuat).normalize();
    }
    if (
      !Number.isFinite(_currQuat.x) ||
      !Number.isFinite(_currQuat.y) ||
      !Number.isFinite(_currQuat.z) ||
      !Number.isFinite(_currQuat.w) ||
      _currQuat.lengthSq() < 1e-6
    ) {
      _currQuat.identity();
    }

    ballSpinGroup.position.set(x, y, z);
    ballSpinGroup.quaternion.copy(_currQuat);
    updateGroundIndicators(x, y, z);

    const rollingSpeed = onGround && groundSpeed > 0.6 ? groundSpeed : 0;
    _ballResult.impactIntensity = impactIntensity;
    _ballResult.impactKind = impactKind;
    _ballResult.rollingSpeed = rollingSpeed;
    _ballResult.enteredGoal = enteredGoal;
    _ballResult.touchedCarIndex = touchedCarIndex;
    _ballResult.wallImpact = wallImpact;
    return _ballResult;
  };

  return {
    group: root,
    reset,
    setState(nx: number, ny: number, nz: number, nvx: number, nvy: number, nvz: number) {
      x = Number.isFinite(nx) ? nx : 0;
      y = Number.isFinite(ny) ? Math.max(radius, ny) : radius;
      z = Number.isFinite(nz) ? nz : 0;
      vx = Number.isFinite(nvx) ? nvx : 0;
      vy = Number.isFinite(nvy) ? nvy : 0;
      vz = Number.isFinite(nvz) ? nvz : 0;
      wx = 0;
      wy = 0;
      wz = 0;
      wasInGoal = false;
      goalCooldown = 0;
      prevX = nx;
      prevY = ny;
      prevZ = nz;
      _prevQuat.copy(_currQuat);
      root.visible = true;
      ballSpinGroup.position.set(x, y, z);
      setTouchTeamInternal(null);
      resetTrailAt(x, y, z);
      updateGroundIndicators(x, y, z);
    },
    snapshotPrevState,
    applyRenderInterpolation,
    update,
    getPosition(out: THREE.Vector3) {
      out.set(x, y, z);
    },
    getVelocity(out: THREE.Vector3) {
      out.set(vx, vy, vz);
    },
    getSpin(out: THREE.Vector3) {
      out.set(wx, wy, wz);
    },
    writeReplayPose(out: ReplayBallPose, lastTouchTeam: 'blue' | 'orange' | null = null) {
      out.x = x;
      out.y = y;
      out.z = z;
      out.vx = vx;
      out.vy = vy;
      out.vz = vz;
      out.qx = _currQuat.x;
      out.qy = _currQuat.y;
      out.qz = _currQuat.z;
      out.qw = _currQuat.w;
      out.lastTouchTeam = lastTouchTeam;
    },
    applyReplayPose(pose: ReplayBallPose, dt = 0.016) {
      root.visible = true;
      setTouchTeamInternal(pose.lastTouchTeam ?? null);
      const jumpSq =
        (pose.x - ballSpinGroup.position.x) ** 2 +
        (pose.y - ballSpinGroup.position.y) ** 2 +
        (pose.z - ballSpinGroup.position.z) ** 2;
      if (jumpSq > 16 || dt <= 0) resetTrailAt(pose.x, pose.y, pose.z);
      x = pose.x;
      y = pose.y;
      z = pose.z;
      vx = pose.vx;
      vy = pose.vy;
      vz = pose.vz;
      _currQuat.set(pose.qx, pose.qy, pose.qz, pose.qw).normalize();
      holoClock += dt;
      goalHoloUniforms.uGoalAnimTime.value = holoClock;
      ballSpinGroup.position.set(x, y, z);
      ballSpinGroup.quaternion.copy(_currQuat);
      updateGroundIndicators(x, y, z);
      updateBallTrail(x, y, z, vx, vy, vz, dt);
    },
    applyNetworkPose(
      nx: number,
      ny: number,
      nz: number,
      nvx: number,
      nvy: number,
      nvz: number,
      nqx: number,
      nqy: number,
      nqz: number,
      nqw: number,
      visible: boolean,
      dt: number,
      touchTeam: 'blue' | 'orange' | null = null,
      leadSec = 0,
      replayMode = false,
      interpMode = false
    ) {
      root.visible = visible;
      if (touchTeam !== undefined) setTouchTeamInternal(touchTeam);
      if (
        !Number.isFinite(nx) ||
        !Number.isFinite(ny) ||
        !Number.isFinite(nz) ||
        !Number.isFinite(nvx) ||
        !Number.isFinite(nvy) ||
        !Number.isFinite(nvz) ||
        !Number.isFinite(nqx) ||
        !Number.isFinite(nqy) ||
        !Number.isFinite(nqz) ||
        !Number.isFinite(nqw)
      ) {
        return;
      }

      if (!replayMode && !interpMode && dt > 0) {
        x += vx * dt;
        if (y > BALL_RADIUS + 0.12) {
          vy += BALL_GRAVITY * dt;
        }
        y = Math.max(BALL_RADIUS, y + vy * dt);
        z += vz * dt;
      }

      const clampedLead = replayMode || interpMode ? 0 : THREE.MathUtils.clamp(leadSec, 0, 0.14);
      const tx = THREE.MathUtils.clamp(
        nx + nvx * clampedLead,
        -(ARENA.HALF_W - BALL_RADIUS),
        ARENA.HALF_W - BALL_RADIUS
      );
      let ty = ny + nvy * clampedLead;
      if (!replayMode && !interpMode && ny > BALL_RADIUS + 0.12) {
        ty += 0.5 * BALL_GRAVITY * clampedLead * clampedLead;
      }
      if (ty < BALL_RADIUS) {
        ty = BALL_RADIUS + (BALL_RADIUS - ty) * 0.65;
      }
      ty = THREE.MathUtils.clamp(ty, BALL_RADIUS, ARENA.CEILING_H - BALL_RADIUS);
      const tz = THREE.MathUtils.clamp(
        nz + nvz * clampedLead,
        -(ARENA.HALF_L + ARENA.GOAL_DEPTH - BALL_RADIUS),
        ARENA.HALF_L + ARENA.GOAL_DEPTH - BALL_RADIUS
      );

      const dx = tx - x;
      const dy = ty - y;
      const dz = tz - z;
      if (interpMode) {
        if (dx * dx + dy * dy + dz * dz > 144) {
          resetTrailAt(nx, ny, nz);
        }
        x = nx;
        y = Math.max(BALL_RADIUS, ny);
        z = nz;
        _currQuat.set(nqx, nqy, nqz, nqw);
        if (_currQuat.lengthSq() > 1e-6) _currQuat.normalize();
        else _currQuat.identity();
      } else {
        if (dx * dx + dy * dy + dz * dz > 144) {
          x = tx;
          y = ty;
          z = tz;
          resetTrailAt(x, y, z);
        } else {
          const lambda = replayMode ? 42.0 : 16.0;
          const blend = 1 - Math.exp(-lambda * Math.max(0.001, dt));
          x = THREE.MathUtils.lerp(x, tx, blend);
          y = THREE.MathUtils.lerp(y, ty, blend);
          z = THREE.MathUtils.lerp(z, tz, blend);
        }
        if (!replayMode && dt > 0) {
          const groundSpeed = Math.hypot(nvx, nvz);
          if (groundSpeed > 0.05) {
            _spinAxis.set(nvz / groundSpeed, 0, -nvx / groundSpeed);
            _deltaQuat.setFromAxisAngle(_spinAxis, (groundSpeed * dt) / radius);
            _currQuat.premultiply(_deltaQuat).normalize();
          }
        }
        _deltaQuat.set(nqx, nqy, nqz, nqw).normalize();
        if (_currQuat.dot(_deltaQuat) < 0) {
          _deltaQuat.set(-_deltaQuat.x, -_deltaQuat.y, -_deltaQuat.z, -_deltaQuat.w);
        }
        _currQuat.slerp(
          _deltaQuat,
          1 - Math.exp(-(replayMode ? 42.0 : 18.0) * Math.max(0.001, dt))
        );
      }
      vx = nvx;
      vy = nvy;
      vz = nvz;
      holoClock += dt;
      goalHoloUniforms.uGoalAnimTime.value = holoClock;
      ballSpinGroup.position.set(x, y, z);
      ballSpinGroup.quaternion.copy(_currQuat);
      updateGroundIndicators(x, y, z);
      updateBallTrail(x, y, z, vx, vy, vz, dt);
    },
    setTouchTeam(team: 'blue' | 'orange' | null) {
      setTouchTeamInternal(team);
    },
    setVisible(visible: boolean) {
      root.visible = visible;
    },
    setQuality(quality: QualityPresetId) {
      const isNokia = quality === 'nokia';
      const isLowOrNokia = quality === 'low' || isNokia;
      const isMed = quality === 'medium';
      const isHighOrUltra = quality === 'high' || quality === 'ultra';
      const cast = !isLowOrNokia;
      isNokiaBall = isNokia;
      isLowBall = quality === 'low';
      trailEnabled = !isNokia;
      if (isNokia) {
        trailMesh.visible = false;
      }
      sphereMesh.castShadow = cast;
      sphereMesh.receiveShadow = cast;
      sphereMat.metalness = isNokia ? 0.14 : isLowOrNokia ? 0.28 : 0.58;
      sphereMat.roughness = isNokia ? 0.52 : 0.34;
      bandMat.metalness = isNokia ? 0.18 : isLowOrNokia ? 0.32 : 0.88;
      sphereMat.bumpMap = isHighOrUltra ? bumpMap : null;
      sphereMat.roughnessMap = isHighOrUltra ? roughnessMap : null;
      sphereMat.envMapIntensity =
        quality === 'ultra'
          ? 0.92
          : quality === 'high'
            ? 0.85
            : quality === 'medium'
              ? 0.58
              : 0;
      bandMat.envMapIntensity = isLowOrNokia ? 0 : isMed ? 0.55 : 0.9;
      sphereMat.bumpScale =
        quality === 'ultra'
          ? 0.05
          : quality === 'high'
            ? 0.042
            : 0.032;
      shadowMat.opacity = cast ? 0.78 : 0.88;
      bandXY.visible = !isLowOrNokia;
      bandXZ.visible = !isNokia;
      bandYZ.visible = !isLowOrNokia;
      for (const h of hubGroups) h.visible = isHighOrUltra;
      auraMesh.visible = !isLowOrNokia;
      indicatorInnerMesh.visible = !isNokia;
      indicatorDotMesh.visible = true;
      sphereMat.needsUpdate = true;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
