import { ArenaLayoutId } from './types';

/**
 * Exact Rocket League Scale Conversion:
 * 1 Unreal Unit (uu) = 1 cm = 0.3937 inches
 * 1 inch = 0.0254 meters (Three.js world unit = 1 meter = 100 uu)
 */
export const INCH_TO_METER = 0.0254;

export const ARENA_INCHES = {
  TOTAL_LENGTH: 4031.5,
  TOTAL_WIDTH: 3225.2,
  CEILING_HEIGHT: 806.3,
  CORNER_WALL_ANGLE_DEG: 45,
  CURVED_RAMP_HEIGHT: 100.79,
  GOAL_WIDTH: 702.96,
  GOAL_HEIGHT: 253.06,
  GOAL_DEPTH: 346.46,
  BALL_RADIUS: 35.93,
  BALL_DIAMETER: 71.85,
  OCTANE_LENGTH: 46.46,
  OCTANE_WIDTH: 33.15,
  OCTANE_HEIGHT: 14.24,
  DOMINUS_LENGTH: 50.37,
  DOMINUS_WIDTH: 32.79,
  DOMINUS_HEIGHT: 12.32,
} as const;

export interface ArenaLayoutMeta {
  id: ArenaLayoutId;
  label: string;
  subtitle: string;
  dimensionsLabel: string;
  shapeStyle: 'oval' | 'speedway' | 'cage' | 'dome' | 'coliseum' | 'oasis' | 'skydeck';
  halfW: number;
  halfL: number;
  ceilingH: number;
  cornerChamfer: number;
  goalHalfW: number;
  goalH: number;
  coveR: number;
}

const BASE_HALF_W = (ARENA_INCHES.TOTAL_WIDTH * INCH_TO_METER) * 0.5;
const BASE_HALF_L = (ARENA_INCHES.TOTAL_LENGTH * INCH_TO_METER) * 0.5;
const BASE_CEILING_H = ARENA_INCHES.CEILING_HEIGHT * INCH_TO_METER;
const BASE_GOAL_HALF_W = (ARENA_INCHES.GOAL_WIDTH * INCH_TO_METER) * 0.5;
const BASE_GOAL_H = ARENA_INCHES.GOAL_HEIGHT * INCH_TO_METER;
const BASE_COVE_R = ARENA_INCHES.CURVED_RAMP_HEIGHT * INCH_TO_METER;

// Ordered strictly from smallest footprint area to largest
export const ARENA_LAYOUTS: ReadonlyArray<ArenaLayoutMeta> = [
  {
    id: 'compact',
    label: '1 · القفص السريع القصير',
    subtitle: 'أصغر ملعب — قفص فولاذي مضغوط، أهداف متلاحقة واشتباكات فورية',
    dimensionsLabel: '64م × 54م',
    shapeStyle: 'cage',
    halfW: 27.0,
    halfL: 32.0,
    ceilingH: 17.5,
    cornerChamfer: 11.2,
    goalHalfW: 7.9,
    goalH: 6.0,
    coveR: 2.25,
  },
  {
    id: 'skydeck',
    label: '2 · ساحة السحاب السداسية',
    subtitle: 'منصة جوية بحلقات سداسية معلقة وزوايا حادة لارتدادات هندسية',
    dimensionsLabel: '88م × 84م',
    shapeStyle: 'skydeck',
    halfW: 42.0,
    halfL: 44.0,
    ceilingH: 21.5,
    cornerChamfer: 17.5,
    goalHalfW: 8.8,
    goalH: 6.5,
    coveR: 2.55,
  },
  {
    id: 'classic',
    label: '3 · الملعب القياسي (DFH)',
    subtitle: 'الأبعاد التنافسية الرسمية المتوازنة بأقواس سقفية مزدوجة',
    dimensionsLabel: '102م × 82م',
    shapeStyle: 'oval',
    halfW: BASE_HALF_W,
    halfL: BASE_HALF_L,
    ceilingH: BASE_CEILING_H,
    cornerChamfer: 11.52,
    goalHalfW: BASE_GOAL_HALF_W,
    goalH: BASE_GOAL_H,
    coveR: BASE_COVE_R,
  },
  {
    id: 'long',
    label: '4 · المضمار الطويل السريع',
    subtitle: 'مضمار سباق طويل ببوابات سرعة نيون لهجمات النيترو المرتدة',
    dimensionsLabel: '140م × 68م',
    shapeStyle: 'speedway',
    halfW: 34.0,
    halfL: 70.0,
    ceilingH: 22.0,
    cornerChamfer: 9.8,
    goalHalfW: 8.4,
    goalH: 6.4,
    coveR: 2.55,
  },
  {
    id: 'wide',
    label: '5 · القبة العريضة التكتيكية',
    subtitle: 'قبة مقوّسة مضلّعة بأجنحة واسعة وتمرير مفتوح بزوايا مثمنة',
    dimensionsLabel: '90م × 108م',
    shapeStyle: 'dome',
    halfW: 54.0,
    halfL: 45.0,
    ceilingH: 22.5,
    cornerChamfer: 16.5,
    goalHalfW: 9.6,
    goalH: 6.7,
    coveR: 2.65,
  },
  {
    id: 'oasis',
    label: '6 · ملعب الواحة المفتوحة',
    subtitle: 'ساحة مكشوفة السماء بأقواس نخيلية وأبراج مسلّات جانبية',
    dimensionsLabel: '120م × 90م',
    shapeStyle: 'oasis',
    halfW: 45.0,
    halfL: 60.0,
    ceilingH: 23.5,
    cornerChamfer: 13.0,
    goalHalfW: 9.2,
    goalH: 6.55,
    coveR: 2.6,
  },
  {
    id: 'grand',
    label: '7 · الإستاد الملكي الضخم',
    subtitle: 'أكبر ملعب — أعمدة كولوسيوم ملكية وأقواس نصر وسقف شاهق للطيران',
    dimensionsLabel: '136م × 102م',
    shapeStyle: 'coliseum',
    halfW: 51.0,
    halfL: 68.0,
    ceilingH: 26.0,
    cornerChamfer: 15.0,
    goalHalfW: 10.0,
    goalH: 7.0,
    coveR: 2.8,
  },
];

export function getArenaLayoutMeta(layoutId: ArenaLayoutId): ArenaLayoutMeta {
  return (
    ARENA_LAYOUTS.find((l) => l.id === layoutId) ??
    ARENA_LAYOUTS.find((l) => l.id === 'classic') ??
    ARENA_LAYOUTS[0]
  );
}

export const ARENA = {
  HALF_W: BASE_HALF_W,
  HALF_L: BASE_HALF_L,
  CORNER_CHAMFER: 11.52,
  CORNER_R: 11.52,
  GOAL_HALF_W: BASE_GOAL_HALF_W,
  GOAL_H: BASE_GOAL_H,
  GOAL_DEPTH: ARENA_INCHES.GOAL_DEPTH * INCH_TO_METER,
  COVE_R: BASE_COVE_R,
  WALL_H: BASE_CEILING_H,
  CEILING_H: BASE_CEILING_H,

  // Team colors
  BLUE_HEX: 0x0ea5e9,
  BLUE_CSS: '#0ea5e9',
  ORANGE_HEX: 0xf97316,
  ORANGE_CSS: '#f97316',
};

const BASE_BIG_BOOST_COORDS: ReadonlyArray<readonly [number, number]> = [
  [-30.72, -40.96],
  [30.72, -40.96],
  [-35.84, 0],
  [35.84, 0],
  [-30.72, 40.96],
  [30.72, 40.96],
];

const BASE_SMALL_BOOST_COORDS: ReadonlyArray<readonly [number, number]> = [
  [0, -42.4],
  [-17.8, -33.0],
  [17.8, -33.0],
  [-10.24, -28.16],
  [10.24, -28.16],
  [0, -20.48],
  [-20.48, -10.24],
  [20.48, -10.24],
  [-17.92, 0],
  [17.92, 0],
  [-26.88, 0],
  [26.88, 0],
  [-20.48, 10.24],
  [20.48, 10.24],
  [0, 20.48],
  [-10.24, 28.16],
  [10.24, 28.16],
  [-17.8, 33.0],
  [17.8, 33.0],
  [0, 42.4],
];

export const BIG_BOOST_COORDS: Array<readonly [number, number]> = BASE_BIG_BOOST_COORDS.map(
  ([x, z]) => [x, z] as const
);

export const SMALL_BOOST_COORDS: Array<readonly [number, number]> = BASE_SMALL_BOOST_COORDS.map(
  ([x, z]) => [x, z] as const
);

let activeArenaLayoutId: ArenaLayoutId = 'classic';

export function getActiveArenaLayout(): ArenaLayoutId {
  return activeArenaLayoutId;
}

export function applyArenaLayout(layoutId: ArenaLayoutId): ArenaLayoutMeta {
  const meta = getArenaLayoutMeta(layoutId);
  activeArenaLayoutId = meta.id;
  ARENA.HALF_W = meta.halfW;
  ARENA.HALF_L = meta.halfL;
  ARENA.CORNER_CHAMFER = meta.cornerChamfer;
  ARENA.CORNER_R = meta.cornerChamfer;
  ARENA.GOAL_HALF_W = meta.goalHalfW;
  ARENA.GOAL_H = meta.goalH;
  ARENA.COVE_R = meta.coveR;
  ARENA.WALL_H = meta.ceilingH;
  ARENA.CEILING_H = meta.ceilingH;

  const sx = meta.halfW / BASE_HALF_W;
  const sz = meta.halfL / BASE_HALF_L;

  BIG_BOOST_COORDS.splice(
    0,
    BIG_BOOST_COORDS.length,
    ...BASE_BIG_BOOST_COORDS.map(([x, z]) => {
      const nx = Math.round(x * sx * 100) / 100;
      const nz = Math.round(z * sz * 100) / 100;
      return [nx, nz] as const;
    })
  );

  SMALL_BOOST_COORDS.splice(
    0,
    SMALL_BOOST_COORDS.length,
    ...BASE_SMALL_BOOST_COORDS.map(([x, z]) => {
      const nx = Math.round(x * sx * 100) / 100;
      const nz = Math.round(z * sz * 100) / 100;
      return [nx, nz] as const;
    })
  );

  return meta;
}

/**
 * Signed distance helper to check if (x, z) is inside the 45-degree chamfered octagonal pitch boundary.
 * Returns negative inside, positive outside.
 */
export function pitchSignedDistance(x: number, z: number, margin = 0): number {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  const dX = ax - (ARENA.HALF_W - margin);
  const dZ = az - (ARENA.HALF_L - margin);
  const dMax = ARENA.HALF_W + ARENA.HALF_L - ARENA.CORNER_CHAMFER;
  const dDiag = (ax + az - dMax) * Math.SQRT1_2 + margin;
  return Math.max(dX, dZ, dDiag);
}

/**
 * Computes perimeter points around the 45-degree chamfered Rocket League octagonal footprint
 * in counter-clockwise order starting from (+X, +Z_corner).
 */
export function buildRoundedRectPoints(
  halfW: number,
  halfL: number,
  chamfer: number,
  cornerSegments = 8
): Array<{ x: number; z: number; nx: number; nz: number }> {
  const c = Math.min(chamfer, halfW - 1, halfL - 1);
  const pts: Array<{ x: number; z: number; nx: number; nz: number }> = [];
  const s = Math.SQRT1_2;

  const pushEdge = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    nx: number,
    nz: number,
    steps: number
  ) => {
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      pts.push({
        x: x0 + (x1 - x0) * t,
        z: z0 + (z1 - z0) * t,
        nx,
        nz,
      });
    }
  };

  // Subtle 135-degree vertex transition normal blend so cove geometry never pinches
  const pushJoint = (x: number, z: number, nx0: number, nz0: number, nx1: number, nz1: number) => {
    const mx = nx0 + nx1;
    const mz = nz0 + nz1;
    const mLen = Math.hypot(mx, mz) || 1;
    pts.push({ x, z, nx: mx / mLen, nz: mz / mLen });
  };

  // Counter-clockwise in XZ starting from (+halfW, -halfL + c) -> (+halfW, +halfL - c)
  pushEdge(halfW, -halfL + c, halfW, halfL - c, 1, 0, Math.max(4, cornerSegments));
  pushJoint(halfW, halfL - c, 1, 0, s, s);
  pushEdge(halfW, halfL - c, halfW - c, halfL, s, s, cornerSegments);
  pushJoint(halfW - c, halfL, s, s, 0, 1);

  pushEdge(halfW - c, halfL, -halfW + c, halfL, 0, 1, Math.max(4, cornerSegments));
  pushJoint(-halfW + c, halfL, 0, 1, -s, s);
  pushEdge(-halfW + c, halfL, -halfW, halfL - c, -s, s, cornerSegments);
  pushJoint(-halfW, halfL - c, -s, s, -1, 0);

  pushEdge(-halfW, halfL - c, -halfW, -halfL + c, -1, 0, Math.max(4, cornerSegments));
  pushJoint(-halfW, -halfL + c, -1, 0, -s, -s);
  pushEdge(-halfW, -halfL + c, -halfW + c, -halfL, -s, -s, cornerSegments);
  pushJoint(-halfW + c, -halfL, -s, -s, 0, -1);

  pushEdge(-halfW + c, -halfL, halfW - c, -halfL, 0, -1, Math.max(4, cornerSegments));
  pushJoint(halfW - c, -halfL, 0, -1, s, -s);
  pushEdge(halfW - c, -halfL, halfW, -halfL + c, s, -s, cornerSegments);
  pushJoint(halfW, -halfL + c, s, -s, 1, 0);

  return pts;
}

export interface PerimeterNormalSample {
  sd: number;
  hx: number;
  hz: number;
}

/**
 * Computes C1-smooth signed distance (negative inside, positive outside) and outward
 * horizontal unit normal (hx, hz) to the 45-degree chamfered octagonal arena wall footprint,
 * smoothly filleting the 8 wall-to-corner joints so fast cars never snag on seam steps.
 */
export function samplePerimeterNormal(
  x: number,
  z: number,
  out: PerimeterNormalSample
): PerimeterNormalSample {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  const sx = x < 0 ? -1 : 1;
  const sz = z < 0 ? -1 : 1;

  const dX = ax - ARENA.HALF_W;
  const dZ = az - ARENA.HALF_L;
  const dMax = ARENA.HALF_W + ARENA.HALF_L - ARENA.CORNER_CHAMFER;
  const dDiag = (ax + az - dMax) * Math.SQRT1_2;

  const k = 1.6;
  const hXZ = Math.max(0, Math.min(1, 0.5 + (0.5 * (dZ - dX)) / k));
  const sdXZ = dX + (dZ - dX) * hXZ + k * hXZ * (1 - hXZ);
  const nxXZ = 1 - hXZ;
  const nzXZ = hXZ;

  const hDiag = Math.max(0, Math.min(1, 0.5 + (0.5 * (dDiag - sdXZ)) / k));
  out.sd = sdXZ + (dDiag - sdXZ) * hDiag + k * hDiag * (1 - hDiag);

  const hxRaw = nxXZ * (1 - hDiag) + Math.SQRT1_2 * hDiag;
  const hzRaw = nzXZ * (1 - hDiag) + Math.SQRT1_2 * hDiag;
  const nLen = Math.hypot(hxRaw, hzRaw) || 1;
  out.hx = sx * (hxRaw / nLen);
  out.hz = sz * (hzRaw / nLen);
  return out;
}

export interface ArenaSurfaceSample {
  heightAbove: number; // > 0 in interior air, <= 0 penetrating surface
  sx: number;
  sy: number;
  sz: number;
  nx: number; // Inward surface unit normal pointing into arena
  ny: number;
  nz: number;
  onWallOrCove: boolean;
}

const _perimTmp: PerimeterNormalSample = { sd: 0, hx: 0, hz: 0 };

/**
 * Samples the exact 3D Rocket League driving/bounce surface (floor + 2.56m curved ramp +
 * vertical walls + 45-degree corners + goal backboards) at any world position (x, y, z).
 */
export function sampleArenaSurface(
  x: number,
  y: number,
  z: number,
  out: ArenaSurfaceSample
): ArenaSurfaceSample {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    out.heightAbove = 0;
    out.sx = 0;
    out.sy = 0;
    out.sz = 0;
    out.nx = 0;
    out.ny = 1;
    out.nz = 0;
    out.onWallOrCove = false;
    return out;
  }

  const coveR = ARENA.COVE_R; // 2.560066m (100.79 in)
  const wallSd = 0.08;
  const coveStartSd = wallSd - coveR;

  // Check if inside the recessed goal mouth below the crossbar (no cove/wall there)
  const inGoalMouth =
    Math.abs(x) < ARENA.GOAL_HALF_W - 0.06 &&
    Math.abs(z) > ARENA.HALF_L - (ARENA.COVE_R + 0.35) &&
    y < ARENA.GOAL_H - 0.06;

  if (inGoalMouth) {
    out.heightAbove = y;
    out.sx = x;
    out.sy = 0;
    out.sz = z;
    out.nx = 0;
    out.ny = 1;
    out.nz = 0;
    out.onWallOrCove = false;
    return out;
  }

  samplePerimeterNormal(x, z, _perimTmp);
  const { sd, hx, hz } = _perimTmp;

  if (sd > coveStartSd && y <= coveR) {
    // Curved floor-to-wall transition ramp
    const dsd = sd - coveStartSd;
    const dy = y - coveR;
    const d = Math.hypot(dsd, dy);
    if (d < 1e-4) {
      out.heightAbove = coveR;
      out.sx = x;
      out.sy = 0;
      out.sz = z;
      out.nx = 0;
      out.ny = 1;
      out.nz = 0;
      out.onWallOrCove = false;
      return out;
    }
    const u = dsd / d;
    const v = dy / d;
    const deltaSd = coveStartSd + u * coveR - sd;

    out.heightAbove = coveR - d;
    out.sx = x + hx * deltaSd;
    out.sy = coveR + v * coveR;
    out.sz = z + hz * deltaSd;
    out.nx = -u * hx;
    out.ny = -v;
    out.nz = -u * hz;
    out.onWallOrCove = true;
    return out;
  }

  if (y > coveR) {
    const distToWall = wallSd - sd;
    if (distToWall <= y) {
      // Closer to vertical arena wall / 45° corner wall / backboard than to floor
      out.heightAbove = distToWall;
      out.sx = x + hx * distToWall;
      out.sy = y;
      out.sz = z + hz * distToWall;
      out.nx = -hx;
      out.ny = 0;
      out.nz = -hz;
      out.onWallOrCove = true;
      return out;
    }
  }

  // Flat grass floor region
  out.heightAbove = y;
  out.sx = x;
  out.sy = 0;
  out.sz = z;
  out.nx = 0;
  out.ny = 1;
  out.nz = 0;
  out.onWallOrCove = false;
  return out;
}

export interface WheelRayHit {
  hit: boolean;
  distance: number;
  px: number;
  py: number;
  pz: number;
  nx: number;
  ny: number;
  nz: number;
}

const _raySurfTmp: ArenaSurfaceSample = {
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
 * Signed clearance to any drivable arena surface (floor, curved cove, 45-deg corners,
 * vertical walls, goal tunnel floor/walls/roof, and ceiling).
 * Positive = open interior air; <= 0 = on or inside surface.
 */
function sampleDrivableClearance(
  x: number,
  y: number,
  z: number,
  outNormal: { nx: number; ny: number; nz: number }
): number {
  const inGoalBox =
    Math.abs(x) < ARENA.GOAL_HALF_W + 0.15 &&
    Math.abs(z) > ARENA.HALF_L - 0.55 &&
    y < ARENA.GOAL_H + 0.15;

  if (inGoalBox) {
    const dFloor = y;
    const dRoof = ARENA.GOAL_H - y;
    const dSide = ARENA.GOAL_HALF_W - Math.abs(x);
    const dBack = ARENA.HALF_L + ARENA.GOAL_DEPTH - Math.abs(z);
    let minD = dFloor;
    outNormal.nx = 0;
    outNormal.ny = 1;
    outNormal.nz = 0;
    if (dRoof < minD) {
      minD = dRoof;
      outNormal.nx = 0;
      outNormal.ny = -1;
      outNormal.nz = 0;
    }
    if (dSide < minD) {
      minD = dSide;
      outNormal.nx = x >= 0 ? -1 : 1;
      outNormal.ny = 0;
      outNormal.nz = 0;
    }
    if (dBack < minD) {
      minD = dBack;
      outNormal.nx = 0;
      outNormal.ny = 0;
      outNormal.nz = z >= 0 ? -1 : 1;
    }
    return minD;
  }

  sampleArenaSurface(x, y, z, _raySurfTmp);
  const dCeil = ARENA.CEILING_H - y;
  if (dCeil < _raySurfTmp.heightAbove) {
    outNormal.nx = 0;
    outNormal.ny = -1;
    outNormal.nz = 0;
    return dCeil;
  }
  outNormal.nx = _raySurfTmp.nx;
  outNormal.ny = _raySurfTmp.ny;
  outNormal.nz = _raySurfTmp.nz;
  return _raySurfTmp.heightAbove;
}

const _rayNormTmp = { nx: 0, ny: 1, nz: 0 };

/**
 * Deterministic raycast against the arena collider for custom 4-wheel suspension.
 */
export function sampleArenaWheelRay(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  out: WheelRayHit
): WheelRayHit {
  out.hit = false;
  out.distance = maxDist;

  const steps = 4;
  const dt = maxDist / steps;
  let prevT = 0;
  let prevC = sampleDrivableClearance(ox, oy, oz, _rayNormTmp);

  if (prevC <= 0) {
    out.hit = true;
    out.distance = 0;
    out.px = ox;
    out.py = oy;
    out.pz = oz;
    out.nx = _rayNormTmp.nx;
    out.ny = _rayNormTmp.ny;
    out.nz = _rayNormTmp.nz;
    return out;
  }

  for (let i = 1; i <= steps; i++) {
    const t = i * dt;
    const px = ox + dx * t;
    const py = oy + dy * t;
    const pz = oz + dz * t;
    const c = sampleDrivableClearance(px, py, pz, _rayNormTmp);
    if (c <= 0) {
      // Binary-search refine exact ray contact distance
      let lo = prevT;
      let hi = t;
      for (let b = 0; b < 4; b++) {
        const mid = (lo + hi) * 0.5;
        const mc = sampleDrivableClearance(ox + dx * mid, oy + dy * mid, oz + dz * mid, _rayNormTmp);
        if (mc <= 0) hi = mid;
        else lo = mid;
      }
      const hitT = (lo + hi) * 0.5;
      out.px = ox + dx * hitT;
      out.py = oy + dy * hitT;
      out.pz = oz + dz * hitT;
      sampleDrivableClearance(out.px, out.py, out.pz, _rayNormTmp);
      out.hit = true;
      out.distance = hitT;
      out.nx = _rayNormTmp.nx;
      out.ny = _rayNormTmp.ny;
      out.nz = _rayNormTmp.nz;
      return out;
    }
    prevT = t;
    prevC = c;
  }

  return out;
}
