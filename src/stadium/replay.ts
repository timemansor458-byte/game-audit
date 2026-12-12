import * as THREE from 'three';
import type { SlotIndex } from './types';

export interface ReplayCarPose {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  rw: number;
  fx: number;
  fy: number;
  fz: number;
  fw: number;
  fpy: number;
  boost: number;
  speed: number;
  steer: number;
  demo: boolean;
}

export interface ReplayBallPose {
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
  lastTouchTeam: 'blue' | 'orange' | null;
}

export interface ReplayFrame {
  t: number;
  scorerSlot: SlotIndex;
  touchTeam: 'blue' | 'orange' | null;
  cars: ReplayCarPose[];
  ball: ReplayBallPose;
}

function makeEmptyCarPose(): ReplayCarPose {
  return {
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
    fpy: 0,
    boost: 0,
    speed: 0,
    steer: 0,
    demo: false,
  };
}

function makeEmptyBallPose(): ReplayBallPose {
  return {
    x: 0,
    y: 2.95,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
    lastTouchTeam: null,
  };
}

function makeEmptyFrame(): ReplayFrame {
  return {
    t: 0,
    scorerSlot: 0,
    touchTeam: null,
    cars: Array.from({ length: 8 }, makeEmptyCarPose),
    ball: makeEmptyBallPose(),
  };
}

// Pre-allocated scratch quaternions for zero-GC slerp interpolation during replay playback
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();

function hermiteAxis(
  p0: number,
  v0: number,
  p1: number,
  v1: number,
  alpha: number,
  spanSec: number
): number {
  if (spanSec <= 0.0005 || spanSec > 0.25) return THREE.MathUtils.lerp(p0, p1, alpha);
  const vChord = (p1 - p0) / spanSec;
  if (
    v0 * v1 < -0.25 ||
    Math.abs(v0 - vChord) + Math.abs(v1 - vChord) > Math.abs(vChord) * 0.85 + 2.2
  ) {
    return THREE.MathUtils.lerp(p0, p1, alpha);
  }
  const t2 = alpha * alpha;
  const t3 = t2 * alpha;
  const h =
    (2 * t3 - 3 * t2 + 1) * p0 +
    (t3 - 2 * t2 + alpha) * (v0 * spanSec) +
    (-2 * t3 + 3 * t2) * p1 +
    (t3 - t2) * (v1 * spanSec);
  const lo = Math.min(p0, p1);
  const hi = Math.max(p0, p1);
  const pad = (hi - lo) * 0.03 + 0.008;
  return THREE.MathUtils.clamp(h, lo - pad, hi + pad);
}

function slerpCarPose(
  prev: ReplayCarPose | null,
  a: ReplayCarPose,
  b: ReplayCarPose,
  next: ReplayCarPose | null,
  dtPrevToB: number,
  dtAToNext: number,
  spanSec: number,
  alpha: number,
  out: ReplayCarPose
) {
  const canCurve =
    prev !== null &&
    next !== null &&
    !prev.demo &&
    !a.demo &&
    !b.demo &&
    !next.demo &&
    spanSec >= 0.003 &&
    spanSec < 0.08 &&
    dtPrevToB >= 0.004 &&
    dtAToNext >= 0.004;
  if (canCurve) {
    const vAx = (b.x - prev.x) / dtPrevToB;
    const vBx = (next.x - a.x) / dtAToNext;
    const vAy = (b.y - prev.y) / dtPrevToB;
    const vBy = (next.y - a.y) / dtAToNext;
    const vAz = (b.z - prev.z) / dtPrevToB;
    const vBz = (next.z - a.z) / dtAToNext;
    out.x = hermiteAxis(a.x, vAx, b.x, vBx, alpha, spanSec);
    out.y = Math.max(0, hermiteAxis(a.y, vAy, b.y, vBy, alpha, spanSec));
    out.z = hermiteAxis(a.z, vAz, b.z, vBz, alpha, spanSec);
  } else {
    out.x = THREE.MathUtils.lerp(a.x, b.x, alpha);
    out.y = Math.max(0, THREE.MathUtils.lerp(a.y, b.y, alpha));
    out.z = THREE.MathUtils.lerp(a.z, b.z, alpha);
  }

  _qA.set(a.rx, a.ry, a.rz, a.rw).normalize();
  _qB.set(b.rx, b.ry, b.rz, b.rw).normalize();
  if (_qA.dot(_qB) < 0) _qB.set(-_qB.x, -_qB.y, -_qB.z, -_qB.w);
  _qOut.copy(_qA).slerp(_qB, alpha);
  out.rx = _qOut.x;
  out.ry = _qOut.y;
  out.rz = _qOut.z;
  out.rw = _qOut.w;

  _qA.set(a.fx, a.fy, a.fz, a.fw).normalize();
  _qB.set(b.fx, b.fy, b.fz, b.fw).normalize();
  if (_qA.dot(_qB) < 0) _qB.set(-_qB.x, -_qB.y, -_qB.z, -_qB.w);
  _qOut.copy(_qA).slerp(_qB, alpha);
  out.fx = _qOut.x;
  out.fy = _qOut.y;
  out.fz = _qOut.z;
  out.fw = _qOut.w;

  out.fpy = THREE.MathUtils.lerp(a.fpy, b.fpy, alpha);
  out.boost = THREE.MathUtils.lerp(a.boost, b.boost, alpha);
  out.speed = THREE.MathUtils.lerp(a.speed, b.speed, alpha);
  out.steer = THREE.MathUtils.lerp(a.steer, b.steer, alpha);
  out.demo = alpha < 0.5 ? a.demo : b.demo;
}

function slerpBallPose(
  a: ReplayBallPose,
  b: ReplayBallPose,
  alpha: number,
  spanSec: number,
  out: ReplayBallPose
) {
  if (spanSec > 0.0001 && spanSec < 0.25) {
    out.x = hermiteAxis(a.x, a.vx, b.x, b.vx, alpha, spanSec);
    out.y = Math.max(0, hermiteAxis(a.y, a.vy, b.y, b.vy, alpha, spanSec));
    out.z = hermiteAxis(a.z, a.vz, b.z, b.vz, alpha, spanSec);
  } else {
    out.x = THREE.MathUtils.lerp(a.x, b.x, alpha);
    out.y = THREE.MathUtils.lerp(a.y, b.y, alpha);
    out.z = THREE.MathUtils.lerp(a.z, b.z, alpha);
  }
  out.vx = THREE.MathUtils.lerp(a.vx, b.vx, alpha);
  out.vy = THREE.MathUtils.lerp(a.vy, b.vy, alpha);
  out.vz = THREE.MathUtils.lerp(a.vz, b.vz, alpha);

  _qA.set(a.qx, a.qy, a.qz, a.qw).normalize();
  _qB.set(b.qx, b.qy, b.qz, b.qw).normalize();
  if (_qA.dot(_qB) < 0) _qB.set(-_qB.x, -_qB.y, -_qB.z, -_qB.w);
  _qOut.copy(_qA).slerp(_qB, alpha);
  out.qx = _qOut.x;
  out.qy = _qOut.y;
  out.qz = _qOut.z;
  out.qw = _qOut.w;
  out.lastTouchTeam = alpha < 0.5 ? a.lastTouchTeam : b.lastTouchTeam;
}

export interface GoalReplayRecorder {
  clear: () => void;
  getSimClock: () => number;
  pushFrame: (
    dt: number,
    writeCars: (cars: ReplayCarPose[]) => void,
    writeBall: (out: ReplayBallPose) => void,
    scorerSlot?: SlotIndex,
    touchedTeam?: 'blue' | 'orange' | null
  ) => void;
  freezeClip: (maxClipDurationSec?: number, activeMask?: readonly boolean[]) => number;
  mapSimTimeToClip: (simTimeSec: number) => number;
  getDecisiveShotTime: (scoringTeam: 'blue' | 'orange', beforeTimeSec: number) => number;
  getDuration: () => number;
  sampleAt: (clipTimeSec: number, out: ReplayFrame, activeMask?: readonly boolean[]) => boolean;
}

/**
 * Zero-GC circular buffer recorder for 10.5-second Rocket League goal replays (supports 8 cars at 120Hz sampling).
 */
export function createGoalReplayRecorder(): GoalReplayRecorder {
  const MAX_FRAMES = 1320; // 11 seconds at 120Hz sampling precision
  const ring: ReplayFrame[] = Array.from({ length: MAX_FRAMES }, makeEmptyFrame);
  const clip: ReplayFrame[] = Array.from({ length: MAX_FRAMES }, makeEmptyFrame);

  let head = 0;
  let count = 0;
  let simClock = 0;
  let clipCount = 0;
  let clipDuration = 0;
  let clipStartSimTime = 0;

  const copyPose = (src: ReplayCarPose, dst: ReplayCarPose) => {
    dst.x = src.x;
    dst.y = src.y;
    dst.z = src.z;
    dst.rx = src.rx;
    dst.ry = src.ry;
    dst.rz = src.rz;
    dst.rw = src.rw;
    dst.fx = src.fx;
    dst.fy = src.fy;
    dst.fz = src.fz;
    dst.fw = src.fw;
    dst.fpy = src.fpy;
    dst.boost = src.boost;
    dst.speed = src.speed;
    dst.steer = src.steer;
    dst.demo = src.demo;
  };

  const copyBall = (src: ReplayBallPose, dst: ReplayBallPose) => {
    dst.x = src.x;
    dst.y = src.y;
    dst.z = src.z;
    dst.vx = src.vx;
    dst.vy = src.vy;
    dst.vz = src.vz;
    dst.qx = src.qx;
    dst.qy = src.qy;
    dst.qz = src.qz;
    dst.qw = src.qw;
    dst.lastTouchTeam = src.lastTouchTeam;
  };

  const clear = () => {
    head = 0;
    count = 0;
    simClock = 0;
    clipCount = 0;
    clipDuration = 0;
    clipStartSimTime = 0;
  };

  const pushFrame = (
    dt: number,
    writeCars: (cars: ReplayCarPose[]) => void,
    writeBall: (out: ReplayBallPose) => void,
    scorerSlot: SlotIndex = 0,
    touchedTeam: 'blue' | 'orange' | null = null
  ) => {
    simClock += Math.max(dt, 0.0001);
    const slot = ring[head];
    slot.t = simClock;
    slot.scorerSlot = scorerSlot;
    slot.touchTeam = touchedTeam;
    writeCars(slot.cars);
    writeBall(slot.ball);
    head = (head + 1) % MAX_FRAMES;
    if (count < MAX_FRAMES) count++;
  };

  const freezeClip = (maxClipDurationSec = 7.0, activeMask?: readonly boolean[]): number => {
    if (count < 2) {
      clipCount = 0;
      clipDuration = 0;
      return 0;
    }

    const oldestIdx = (head - count + MAX_FRAMES) % MAX_FRAMES;
    const latestIdx = (head - 1 + MAX_FRAMES) % MAX_FRAMES;
    const latestTime = ring[latestIdx].t;
    const cutoffTime = latestTime - maxClipDurationSec;

    let outIdx = 0;
    let firstT = 0;
    for (let i = 0; i < count; i++) {
      const idx = (oldestIdx + i) % MAX_FRAMES;
      const src = ring[idx];
      if (src.t < cutoffTime && i < count - 2) continue;
      if (outIdx === 0) firstT = src.t;
      const dst = clip[outIdx++];
      dst.t = src.t - firstT;
      dst.scorerSlot = src.scorerSlot;
      dst.touchTeam = src.touchTeam;
      for (let c = 0; c < 8; c++) {
        if (!activeMask || activeMask[c]) {
          copyPose(src.cars[c], dst.cars[c]);
        }
      }
      copyBall(src.ball, dst.ball);
    }

    clipCount = outIdx;
    clipStartSimTime = firstT;
    clipDuration = clipCount > 1 ? clip[clipCount - 1].t : 0;
    return clipDuration;
  };

  const mapSimTimeToClip = (simTimeSec: number): number => {
    if (clipCount < 2 || clipDuration <= 0) return 0;
    return THREE.MathUtils.clamp(simTimeSec - clipStartSimTime, 0, clipDuration);
  };

  const getDecisiveShotTime = (scoringTeam: 'blue' | 'orange', beforeTimeSec: number): number => {
    let anyTouchTime = -1;
    for (let i = clipCount - 1; i >= 0; i--) {
      const f = clip[i];
      if (f.t > beforeTimeSec) continue;
      if (f.touchTeam === scoringTeam) {
        return f.t;
      }
      if (anyTouchTime < 0 && f.touchTeam !== null) {
        anyTouchTime = f.t;
      }
    }
    return anyTouchTime;
  };

  const sampleAt = (
    clipTimeSec: number,
    out: ReplayFrame,
    activeMask?: readonly boolean[]
  ): boolean => {
    if (clipCount < 2 || clipDuration <= 0) return false;
    const t = THREE.MathUtils.clamp(clipTimeSec, 0, clipDuration);

    let lo = 0;
    let hi = clipCount - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (clip[mid].t <= t) lo = mid;
      else hi = mid;
    }

    const fA = clip[lo];
    const fB = clip[hi];
    const fPrev = lo > 0 ? clip[lo - 1] : null;
    const fNext = hi + 1 < clipCount ? clip[hi + 1] : null;
    const span = fB.t - fA.t;
    const dtPrevToB = fPrev ? fB.t - fPrev.t : 0;
    const dtAToNext = fNext ? fNext.t - fA.t : 0;
    const alpha = span > 0.00001 ? THREE.MathUtils.clamp((t - fA.t) / span, 0, 1) : 0;

    out.t = t;
    out.scorerSlot = fB.scorerSlot;
    out.touchTeam = alpha < 0.5 ? fA.touchTeam : fB.touchTeam;
    for (let c = 0; c < 8; c++) {
      if (!activeMask || activeMask[c]) {
        slerpCarPose(
          fPrev ? fPrev.cars[c] : null,
          fA.cars[c],
          fB.cars[c],
          fNext ? fNext.cars[c] : null,
          dtPrevToB,
          dtAToNext,
          span,
          alpha,
          out.cars[c]
        );
      }
    }
    slerpBallPose(fA.ball, fB.ball, alpha, span, out.ball);
    return true;
  };

  return {
    clear,
    getSimClock: () => simClock,
    pushFrame,
    freezeClip,
    mapSimTimeToClip,
    getDecisiveShotTime,
    getDuration: () => clipDuration,
    sampleAt,
  };
}
