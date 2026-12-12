import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TopperStyleId } from './types';

export interface CarPartMaterials {
  paintMat: THREE.Material;
  stripeMat: THREE.Material;
  carbonMat: THREE.Material;
  glassMat: THREE.Material;
  alloyMat: THREE.Material;
  darkAlloyMat: THREE.Material;
  tireMat: THREE.Material;
  headlightMat: THREE.Material;
  brakeLightMat: THREE.Material;
  grilleMat: THREE.Material;
  rotorMat: THREE.Material;
  chromeMat: THREE.Material;
}

export type TrackGeoFn = <T extends THREE.BufferGeometry>(g: T) => T;

export interface BodyStation {
  z: number;
  sillW: number;
  beltW: number;
  deckW: number;
  sillY: number;
  beltY: number;
  deckY: number;
  crownY: number;
}

export interface CanopyStation {
  z: number;
  baseW: number;
  roofW: number;
  baseY: number;
  roofY: number;
  crownY: number;
}

export interface WheelWellSpec {
  frontZ: number;
  rearZ: number;
  frontR: number;
  rearR: number;
  openWheel?: boolean;
  recessX?: number;
}

export function addPartMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  shadowCasters: THREE.Mesh[],
  castShadow: boolean,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  castThisShadow = false
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx !== 0 || ry !== 0 || rz !== 0) m.rotation.set(rx, ry, rz);
  if (castThisShadow) {
    m.castShadow = castShadow;
    shadowCasters.push(m);
  }
  parent.add(m);
  return m;
}

/**
 * Generates an aerodynamic NACA-inspired airfoil wing profile extruded across `span`.
 */
export function createAirfoilGeo(span: number, chord: number, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(chord * 0.5, 0);
  shape.bezierCurveTo(chord * 0.25, thickness * 0.65, -chord * 0.15, thickness * 0.45, -chord * 0.5, thickness * 0.08);
  shape.lineTo(-chord * 0.5, -thickness * 0.06);
  shape.bezierCurveTo(-chord * 0.15, -thickness * 0.22, chord * 0.25, -thickness * 0.3, chord * 0.5, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: Math.min(0.014, thickness * 0.22),
    bevelSize: Math.min(0.012, thickness * 0.2),
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -span * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createCamberedSplitterGeo(halfW: number, depth: number, thickness: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-halfW, 0);
  s.lineTo(-halfW * 0.88, depth * 0.68);
  s.quadraticCurveTo(0, depth * 1.06, halfW * 0.88, depth * 0.68);
  s.lineTo(halfW, 0);
  s.lineTo(halfW * 0.9, -depth * 0.1);
  s.lineTo(-halfW * 0.9, -depth * 0.1);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.3,
    bevelSize: 0.014,
    bevelSegments: 1,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-detail single-draw-call tire geometry:
 * 16-point contoured profile (rim-protector bead + convex sidewall + 3 rain-tread channels)
 * merged with 18 radial shoulder tread blocks.
 */
export function createSculptedTireGeo(
  radius: number,
  width: number,
  rRim: number,
  trackGeo?: TrackGeoFn
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const wallH = Math.max(0.03, radius - rRim);
  const grooveR = radius - Math.min(0.013, wallH * 0.085);
  const shoulderR = radius * 0.972;
  const midWallR = THREE.MathUtils.lerp(rRim, radius, 0.54);

  const lathePts = [
    new THREE.Vector2(rRim * 0.96, -hw * 0.84),
    new THREE.Vector2(rRim * 1.03, -hw * 0.90),
    new THREE.Vector2(midWallR, -hw * 1.01),
    new THREE.Vector2(shoulderR, -hw * 0.91),
    new THREE.Vector2(radius, -hw * 0.72),
    new THREE.Vector2(radius, -hw * 0.42),
    new THREE.Vector2(grooveR, -hw * 0.36),
    new THREE.Vector2(grooveR, -hw * 0.28),
    new THREE.Vector2(radius, -hw * 0.22),
    new THREE.Vector2(radius, -hw * 0.06),
    new THREE.Vector2(grooveR, -hw * 0.025),
    new THREE.Vector2(grooveR, hw * 0.025),
    new THREE.Vector2(radius, hw * 0.06),
    new THREE.Vector2(radius, hw * 0.22),
    new THREE.Vector2(grooveR, hw * 0.28),
    new THREE.Vector2(grooveR, hw * 0.36),
    new THREE.Vector2(radius, hw * 0.42),
    new THREE.Vector2(radius, hw * 0.72),
    new THREE.Vector2(shoulderR, hw * 0.91),
    new THREE.Vector2(midWallR, hw * 1.01),
    new THREE.Vector2(rRim * 1.03, hw * 0.90),
    new THREE.Vector2(rRim * 0.96, hw * 0.84),
  ];

  const baseTire = new THREE.LatheGeometry(lathePts, 28);
  baseTire.rotateZ(Math.PI / 2);

  const parts: THREE.BufferGeometry[] = [baseTire];
  const blockCount = 18;
  const blockArc = (Math.PI * 2 * radius) / blockCount;
  const lugW = Math.max(0.02, width * 0.16);
  const lugH = Math.max(0.008, wallH * 0.075);
  const lugL = Math.max(0.028, blockArc * 0.46);
  const lugBase = new THREE.BoxGeometry(lugW, lugH, lugL);

  for (let i = 0; i < blockCount; i++) {
    const a = (i / blockCount) * Math.PI * 2;
    for (const side of [-1, 1]) {
      const lug = lugBase.clone();
      lug.rotateX(a);
      const rLug = radius - lugH * 0.22;
      lug.translate(side * hw * 0.76, Math.cos(a) * rLug, Math.sin(a) * rLug);
      parts.push(lug);
    }
  }
  lugBase.dispose();

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  merged.computeVertexNormals();
  return trackGeo ? trackGeo(merged) : merged;
}

function catmullRom1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function interpolateStations(raw: ReadonlyArray<BodyStation>, samplesPerSpan = 6): BodyStation[] {
  if (raw.length < 2) return [...raw];
  const out: BodyStation[] = [];
  const n = raw.length;
  for (let i = 0; i < n - 1; i++) {
    const s0 = raw[Math.max(0, i - 1)];
    const s1 = raw[i];
    const s2 = raw[i + 1];
    const s3 = raw[Math.min(n - 1, i + 2)];
    const steps = Math.max(1, samplesPerSpan);
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const z = THREE.MathUtils.lerp(s1.z, s2.z, t);
      const blend = 0.78;
      const sampleField = (fn: (s: BodyStation) => number) => {
        const lin = THREE.MathUtils.lerp(fn(s1), fn(s2), t);
        const cr = catmullRom1D(fn(s0), fn(s1), fn(s2), fn(s3), t);
        return Math.max(0.05, THREE.MathUtils.lerp(lin, cr, blend));
      };
      out.push({
        z,
        sillW: sampleField((s) => s.sillW),
        beltW: sampleField((s) => s.beltW),
        deckW: sampleField((s) => s.deckW),
        sillY: sampleField((s) => s.sillY),
        beltY: sampleField((s) => s.beltY),
        deckY: sampleField((s) => s.deckY),
        crownY: sampleField((s) => s.crownY),
      });
    }
  }
  out.push({ ...raw[n - 1] });
  return out;
}

function interpolateCanopyStations(raw: ReadonlyArray<CanopyStation>, samplesPerSpan = 4): CanopyStation[] {
  if (raw.length < 2) return [...raw];
  const out: CanopyStation[] = [];
  const n = raw.length;
  for (let i = 0; i < n - 1; i++) {
    const s0 = raw[Math.max(0, i - 1)];
    const s1 = raw[i];
    const s2 = raw[i + 1];
    const s3 = raw[Math.min(n - 1, i + 2)];
    const steps = Math.max(1, samplesPerSpan);
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const sampleField = (fn: (s: CanopyStation) => number) => {
        const lin = THREE.MathUtils.lerp(fn(s1), fn(s2), t);
        const cr = catmullRom1D(fn(s0), fn(s1), fn(s2), fn(s3), t);
        return Math.max(0.05, THREE.MathUtils.lerp(lin, cr, 0.8));
      };
      out.push({
        z: THREE.MathUtils.lerp(s1.z, s2.z, t),
        baseW: sampleField((s) => s.baseW),
        roofW: sampleField((s) => s.roofW),
        baseY: sampleField((s) => s.baseY),
        roofY: sampleField((s) => s.roofY),
        crownY: sampleField((s) => s.crownY),
      });
    }
  }
  out.push({ ...raw[n - 1] });
  return out;
}

/**
 * Helper: builds an indexed smooth loft tube + separately shaded front/rear convex bumper caps
 * so shared longitudinal surface normals stay silky-smooth (zero flat-shaded boxy facets!).
 */
function buildSmoothIndexedLoft(rings: number[][][]): THREE.BufferGeometry {
  const numRings = rings.length;
  const ringPts = rings[0].length;
  const stride = ringPts + 1; // duplicate seam column so UVs wrap seamlessly without tearing

  const shellPos: number[] = [];
  const shellUv: number[] = [];
  const shellIdx: number[] = [];

  for (let i = 0; i < numRings; i++) {
    const ring = rings[i];
    for (let j = 0; j < ringPts; j++) {
      const p = ring[j];
      shellPos.push(p[0], p[1], p[2]);
      shellUv.push(p[3], p[4]);
    }
    // Seam closure vertex matches index 0 coordinates with u = 1.0
    const p0 = ring[0];
    shellPos.push(p0[0], p0[1], p0[2]);
    shellUv.push(1.0, p0[4]);
  }

  for (let i = 0; i < numRings - 1; i++) {
    const rowA = i * stride;
    const rowB = (i + 1) * stride;
    for (let j = 0; j < ringPts; j++) {
      const a = rowA + j;
      const b = rowB + j;
      const c = rowB + j + 1;
      const d = rowA + j + 1;
      shellIdx.push(a, b, d, b, c, d);
    }
  }

  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(shellPos, 3));
  shellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shellUv, 2));
  shellGeo.setIndex(shellIdx);
  shellGeo.computeVertexNormals();

  // Weld normal across the j=0 / j=ringPts seam so bottom edge has continuous normal
  const normAttr = shellGeo.attributes.normal;
  for (let i = 0; i < numRings; i++) {
    const a = i * stride;
    const b = i * stride + ringPts;
    const nx = normAttr.getX(a) + normAttr.getX(b);
    const ny = normAttr.getY(a) + normAttr.getY(b);
    const nz = normAttr.getZ(a) + normAttr.getZ(b);
    const len = Math.hypot(nx, ny, nz) || 1;
    normAttr.setXYZ(a, nx / len, ny / len, nz / len);
    normAttr.setXYZ(b, nx / len, ny / len, nz / len);
  }
  normAttr.needsUpdate = true;

  // Build gently domed front & rear end-caps separately (preserves crisp nose/tail silhouette)
  const capCoords: number[] = [];
  const capUvs: number[] = [];
  const capIndices: number[] = [];
  let capVertOffset = 0;

  const addCap = (ring: number[][], flip: boolean, zBulge: number) => {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const p of ring) {
      cx += p[0];
      cy += p[1];
      cz += p[2];
    }
    cx /= ring.length;
    cy /= ring.length;
    cz = cz / ring.length + zBulge;

    const centerIdx = capVertOffset++;
    capCoords.push(cx, cy, cz);
    capUvs.push(0.5, 0.5);

    const startRingIdx = capVertOffset;
    for (let j = 0; j < ring.length; j++) {
      const p = ring[j];
      capCoords.push(p[0], p[1], p[2]);
      capUvs.push(p[3], p[4]);
      capVertOffset++;
    }

    for (let j = 0; j < ring.length; j++) {
      const i0 = startRingIdx + j;
      const i1 = startRingIdx + ((j + 1) % ring.length);
      if (flip) {
        capIndices.push(centerIdx, i1, i0);
      } else {
        capIndices.push(centerIdx, i0, i1);
      }
    }
  };

  // Ring winds clockwise when viewed from +Z, so rear cap (-Z normal) uses flip=false and front cap (+Z normal) uses flip=true.
  addCap(rings[0], false, -0.008);
  addCap(rings[numRings - 1], true, 0.008);

  const capGeo = new THREE.BufferGeometry();
  capGeo.setAttribute('position', new THREE.Float32BufferAttribute(capCoords, 3));
  capGeo.setAttribute('uv', new THREE.Float32BufferAttribute(capUvs, 2));
  capGeo.setIndex(capIndices);
  capGeo.computeVertexNormals();

  const merged = mergeGeometries([shellGeo, capGeo], false);
  shellGeo.dispose();
  capGeo.dispose();
  return merged;
}

/**
 * High-resolution Catmull-Rom sculpted automotive body loft WITH carved wheel-well arch recesses.
 */
export function createAutomotiveBodyGeo(
  rawStations: ReadonlyArray<BodyStation>,
  wells: WheelWellSpec = { frontZ: 1.34, rearZ: -1.34, frontR: 0.44, rearR: 0.48 }
): THREE.BufferGeometry {
  const stations = interpolateStations(rawStations, 6);
  const recessTarget = wells.recessX ?? 0.56;

  const evalWheelCut = (z: number): number => {
    if (wells.openWheel) return 0;
    const fHalf = wells.frontR * 1.18;
    const rHalf = wells.rearR * 1.18;
    let cut = 0;
    const df = Math.abs(z - wells.frontZ);
    if (df < fHalf) {
      const q = 1 - (df / fHalf) * (df / fHalf);
      cut = Math.max(cut, Math.pow(q, 0.72));
    }
    const dr = Math.abs(z - wells.rearZ);
    if (dr < rHalf) {
      const q = 1 - (dr / rHalf) * (dr / rHalf);
      cut = Math.max(cut, Math.pow(q, 0.72));
    }
    return cut;
  };

  const nStations = Math.max(1, stations.length - 1);
  const getRing = (s: BodyStation, si: number): number[][] => {
    const cut = evalWheelCut(s.z);
    const archTopY = Math.max(s.sillY + 0.04, 0.8 * cut);

    const underW = THREE.MathUtils.lerp(s.sillW * 0.84, Math.min(s.sillW, recessTarget), cut * 0.96);
    const sillW = THREE.MathUtils.lerp(s.sillW, Math.min(s.sillW, recessTarget), cut);
    const lowW = THREE.MathUtils.lerp(THREE.MathUtils.lerp(s.sillW, s.beltW, 0.58), Math.min(s.beltW, recessTarget + 0.05), cut * 0.94);
    const beltW = THREE.MathUtils.lerp(s.beltW, Math.min(s.beltW, recessTarget + 0.14), cut * 0.55);

    const underY = Math.max(0.14, s.sillY - 0.04 + cut * 0.42);
    const sillY = Math.max(s.sillY, s.sillY + cut * 0.48);
    const lowY = Math.max(THREE.MathUtils.lerp(s.sillY, s.beltY, 0.46), archTopY * 0.88);
    const beltY = s.beltY;

    const shoulderW = THREE.MathUtils.lerp(s.beltW, s.deckW, 0.34);
    const shoulderY = THREE.MathUtils.lerp(s.beltY, s.deckY, 0.44);
    const creaseW = THREE.MathUtils.lerp(s.beltW, s.deckW, 0.68);
    const creaseY = THREE.MathUtils.lerp(s.beltY, s.deckY, 0.78);
    const domeW = s.deckW * 0.52;
    const domeY = THREE.MathUtils.lerp(s.deckY, s.crownY, 0.74);
    const v = si / nStations;

    return [
      [-underW, underY, s.z, 0.0, v],
      [-sillW, sillY, s.z, 0.07, v],
      [-lowW, lowY, s.z, 0.14, v],
      [-beltW, beltY, s.z, 0.21, v],
      [-shoulderW, shoulderY, s.z, 0.28, v],
      [-creaseW, creaseY, s.z, 0.34, v],
      [-s.deckW, s.deckY, s.z, 0.40, v],
      [-domeW, domeY, s.z, 0.45, v],
      [0, s.crownY, s.z, 0.5, v],
      [domeW, domeY, s.z, 0.55, v],
      [s.deckW, s.deckY, s.z, 0.60, v],
      [creaseW, creaseY, s.z, 0.66, v],
      [shoulderW, shoulderY, s.z, 0.72, v],
      [beltW, beltY, s.z, 0.79, v],
      [lowW, lowY, s.z, 0.86, v],
      [sillW, sillY, s.z, 0.93, v],
      [underW, underY, s.z, 1.0, v],
    ];
  };

  const rings = stations.map(getRing);
  return buildSmoothIndexedLoft(rings);
}

/**
 * Smooth 11-point cabin glass loft (silky curved reflective glass over real interior cockpit).
 */
export function createSculptedGlassCanopyGeo(rawStations: ReadonlyArray<CanopyStation>): THREE.BufferGeometry {
  const stations = interpolateCanopyStations(rawStations, 4);
  const nStations = Math.max(1, stations.length - 1);
  const getRing = (s: CanopyStation, si: number): number[][] => {
    const lowW = THREE.MathUtils.lerp(s.baseW, s.roofW, 0.34);
    const lowY = THREE.MathUtils.lerp(s.baseY, s.roofY, 0.38);
    const midW = THREE.MathUtils.lerp(s.baseW, s.roofW, 0.72);
    const midY = THREE.MathUtils.lerp(s.baseY, s.roofY, 0.76);
    const domeW = s.roofW * 0.52;
    const domeY = THREE.MathUtils.lerp(s.roofY, s.crownY, 0.74);
    const v = si / nStations;
    return [
      [-s.baseW, s.baseY, s.z, 0.0, v],
      [-lowW, lowY, s.z, 0.14, v],
      [-midW, midY, s.z, 0.25, v],
      [-s.roofW, s.roofY, s.z, 0.35, v],
      [-domeW, domeY, s.z, 0.43, v],
      [0, s.crownY, s.z, 0.5, v],
      [domeW, domeY, s.z, 0.57, v],
      [s.roofW, s.roofY, s.z, 0.65, v],
      [midW, midY, s.z, 0.75, v],
      [lowW, lowY, s.z, 0.86, v],
      [s.baseW, s.baseY, s.z, 1.0, v],
    ];
  };

  const rings = stations.map(getRing);
  return buildSmoothIndexedLoft(rings);
}

/**
 * Shared reusable primitive parts cache per procedural fleet builder so multiple cars reuse geometries safely.
 */
export function createBeveledRectGeo(w: number, h: number, d: number, r = 0.015): THREE.BufferGeometry {
  const safeR = Math.min(r, w * 0.42, h * 0.42);
  const hw = Math.max(0.004, w * 0.5 - safeR);
  const hh = Math.max(0.004, h * 0.5 - safeR);
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh - safeR);
  s.lineTo(hw, -hh - safeR);
  s.quadraticCurveTo(hw + safeR, -hh - safeR, hw + safeR, -hh);
  s.lineTo(hw + safeR, hh);
  s.quadraticCurveTo(hw + safeR, hh + safeR, hw, hh + safeR);
  s.lineTo(-hw, hh + safeR);
  s.quadraticCurveTo(-hw - safeR, hh + safeR, -hw - safeR, hh);
  s.lineTo(-hw - safeR, -hh);
  s.quadraticCurveTo(-hw - safeR, -hh - safeR, -hw, -hh - safeR);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: Math.min(0.012, d * 0.3),
    bevelSize: Math.min(0.012, safeR * 0.8),
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -d * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function createSharedAutomotiveKit(trackGeo: TrackGeoFn) {
  const makeBeveledRect = (w: number, h: number, d: number, r = 0.015) =>
    trackGeo(createBeveledRectGeo(w, h, d, r));

  // Sculpted beveled cockpit interior pieces (zero blocky cubes)
  const seatBaseGeo = makeBeveledRect(0.29, 0.08, 0.35, 0.024);
  const seatBackGeo = makeBeveledRect(0.27, 0.38, 0.075, 0.028);
  const seatBolsterGeo = makeBeveledRect(0.06, 0.33, 0.14, 0.018);
  const headrestGeo = makeBeveledRect(0.16, 0.12, 0.07, 0.026);
  const seatStripeGeo = makeBeveledRect(0.13, 0.31, 0.082, 0.014);
  const dashGeo = makeBeveledRect(1.06, 0.15, 0.28, 0.032);
  const gaugeClusterGeo = makeBeveledRect(0.25, 0.085, 0.055, 0.016);
  const steeringWheelGeo = trackGeo(new THREE.TorusGeometry(0.115, 0.017, 6, 16));
  const steeringColGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.028, 0.22, 8));
  steeringColGeo.rotateX(Math.PI / 2);
  const centerConsoleGeo = makeBeveledRect(0.15, 0.14, 0.85, 0.024);
  const cockpitTubGeo = makeBeveledRect(1.14, 0.055, 1.32, 0.02);
  const rollTubeGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 1.0, 8));

  // Underbody floorpan, driveshaft spine, door handles, body moldings & wipers
  const underbodyUnitGeo = makeBeveledRect(1.0, 0.06, 1.0, 0.025);
  const driveshaftSpineGeo = makeBeveledRect(0.22, 0.065, 1.0, 0.02);
  const doorHandleGeo = makeBeveledRect(0.032, 0.038, 0.2, 0.009);
  const doorCreaseGeo = makeBeveledRect(0.024, 0.034, 1.0, 0.008);
  const wiperArmGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.01, 0.42, 6));
  wiperArmGeo.rotateZ(Math.PI / 2);
  const wiperBladeGeo = makeBeveledRect(0.36, 0.016, 0.018, 0.005);

  // Window pillars & cambered curved roof skin helper primitives
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.031, 1.0, 10));
  pillarGeo.rotateX(Math.PI / 2);
  const roofPanelGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.5, -0.014);
    s.quadraticCurveTo(0, 0.028, 0.5, -0.014);
    s.lineTo(0.49, -0.028);
    s.quadraticCurveTo(0, 0.012, -0.49, -0.028);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 1.0,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 2,
      curveSegments: 10,
    });
    g.translate(0, 0, -0.5);
    g.computeVertexNormals();
    return trackGeo(g);
  })();

  // Wheel arch liner (enclosed black inner tub + bulkhead backing) & contoured fender flare + suspension arms
  const wheelHouseGeo = trackGeo(new THREE.CylinderGeometry(0.49, 0.49, 0.44, 20, 1, false, 0, Math.PI));
  wheelHouseGeo.rotateZ(Math.PI / 2);
  const wheelBackWallGeo = trackGeo(new THREE.CylinderGeometry(0.485, 0.485, 0.04, 18, 1, false, 0, Math.PI));
  wheelBackWallGeo.rotateZ(Math.PI / 2);
  const lowerArmGeo = makeBeveledRect(0.54, 0.032, 0.09, 0.008);
  const strutTubeGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.03, 0.32, 8));
  const fenderFlareGeo = trackGeo(new THREE.TorusGeometry(0.49, 0.052, 8, 22, Math.PI * 1.08));
  fenderFlareGeo.rotateY(Math.PI / 2);
  const archVentGeo = makeBeveledRect(0.05, 0.17, 0.15, 0.012);

  // Front fascia: sculpted honeycomb grille + intercooler + tie-rod struts + brake ducts
  const grilleFrameGeo = makeBeveledRect(1.0, 0.25, 0.07, 0.028);
  const grilleCoreGeo = makeBeveledRect(0.92, 0.19, 0.045, 0.018);
  const intercoolerGeo = makeBeveledRect(0.68, 0.15, 0.055, 0.012);
  const tieRodGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.2, 6));
  const brakeDuctGeo = makeBeveledRect(0.24, 0.12, 0.11, 0.02);

  // Multi-part Headlight & Taillight modules (beveled housings & clear lenses)
  const hlBezelGeo = makeBeveledRect(0.38, 0.105, 0.1, 0.022);
  const hlProjectorGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.04, 0.06, 12));
  hlProjectorGeo.rotateX(Math.PI / 2);
  const hlDrlGeo = makeBeveledRect(0.35, 0.022, 0.038, 0.006);
  const hlLensGeo = makeBeveledRect(0.39, 0.11, 0.026, 0.02);

  const tlBezelGeo = makeBeveledRect(0.44, 0.115, 0.09, 0.022);
  const tlLedSegGeo = makeBeveledRect(0.11, 0.052, 0.042, 0.01);
  const tlQuadRingGeo = trackGeo(new THREE.TorusGeometry(0.046, 0.014, 6, 14));

  // Rear diffuser fins + teardrop aero mirror + sculpted side skirt + spoiler pylons
  const diffuserPlateGeo = makeBeveledRect(1.26, 0.12, 0.24, 0.02);
  const diffuserFinGeo = makeBeveledRect(0.026, 0.14, 0.32, 0.008);
  const mirrorStalkGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.02, 0.12, 8));
  mirrorStalkGeo.rotateZ(Math.PI / 2);
  const mirrorShellGeo = makeBeveledRect(0.15, 0.07, 0.11, 0.024);
  const sideSkirtGeo = makeBeveledRect(0.12, 0.07, 2.15, 0.018);
  const skirtWingletGeo = makeBeveledRect(0.036, 0.15, 0.26, 0.01);
  const wingEndplateGeo = makeBeveledRect(0.032, 0.26, 0.46, 0.014);
  const wingPylonGeo = makeBeveledRect(0.032, 1.0, 0.15, 0.008);
  const canardGeo = makeBeveledRect(0.16, 0.022, 0.24, 0.008);

  // V8 Blower & Mid-Engine Bay & Offroad Baja / Jeep Safari parts
  const blowerBaseGeo = makeBeveledRect(0.42, 0.19, 0.56, 0.025);
  const blowerScoopGeo = makeBeveledRect(0.36, 0.13, 0.44, 0.028);
  const blowerValveGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 14));
  blowerValveGeo.rotateX(Math.PI / 2);
  const pulleyGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.045, 14));
  pulleyGeo.rotateX(Math.PI / 2);

  const engineBlockGeo = makeBeveledRect(0.56, 0.16, 0.78, 0.02);
  const valveCoverGeo = makeBeveledRect(0.15, 0.08, 0.68, 0.018);
  const braceBarGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8));
  braceBarGeo.rotateZ(Math.PI / 2);
  const engineLouverGeo = makeBeveledRect(0.82, 0.028, 0.11, 0.006);

  // Offroad / Baja / Tall 4x4 Jeep Safari Parts
  const bullBarGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.036, 8, 18, Math.PI));
  const bullBarLowerGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 1.54, 10));
  bullBarLowerGeo.rotateZ(Math.PI / 2);
  const towHookGeo = trackGeo(new THREE.TorusGeometry(0.055, 0.016, 6, 12));
  const skidPlateGeo = makeBeveledRect(0.96, 0.06, 0.4, 0.015);
  const lightbarBodyGeo = makeBeveledRect(1.16, 0.085, 0.12, 0.02);
  const lightbarLedGeo = makeBeveledRect(1.06, 0.052, 0.04, 0.01);
  const roofRackRailGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 1.48, 8));
  roofRackRailGeo.rotateX(Math.PI / 2);
  const roofRackCrossGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1.24, 8));
  roofRackCrossGeo.rotateZ(Math.PI / 2);
  const rockSliderGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 1.62, 10));
  rockSliderGeo.rotateX(Math.PI / 2);
  const snorkelVertGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.048, 0.72, 10));
  const jeepSlotGeo = makeBeveledRect(0.085, 0.28, 0.04, 0.014);
  const jeepHlBezelGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.06, 20));
  jeepHlBezelGeo.rotateX(Math.PI / 2);
  const jeepRoundHlGeo = trackGeo(new THREE.TorusGeometry(0.108, 0.018, 8, 22));
  const jeepHlOrbGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 20));
  jeepHlOrbGeo.rotateX(Math.PI / 2);
  const spareTireGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 28));
  spareTireGeo.rotateX(Math.PI / 2);
  const spareRimGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.275, 22));
  spareRimGeo.rotateX(Math.PI / 2);
  const spareHubGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.29, 14));
  spareHubGeo.rotateX(Math.PI / 2);
  const mudflapGeo = makeBeveledRect(0.28, 0.24, 0.03, 0.01);

  // Open-wheel Wishbone & Halo
  const wishboneGeo = makeBeveledRect(0.52, 0.024, 0.044, 0.008);
  const haloArchGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.03, 8, 16, Math.PI));
  haloArchGeo.rotateX(Math.PI / 2);

  // Fitted Front & Rear Bumpers + Exhaust Tips + Glass Seals + Mirrors
  const bumperBeamGeo = makeBeveledRect(1.0, 0.19, 0.15, 0.036);
  const bumperValanceGeo = makeBeveledRect(0.96, 0.075, 0.16, 0.018);
  const bumperCornerIntakeGeo = makeBeveledRect(0.22, 0.13, 0.11, 0.022);
  const bumperPlatePocketGeo = makeBeveledRect(0.46, 0.13, 0.045, 0.012);
  const bumperTowEyeGeo = trackGeo(new THREE.TorusGeometry(0.036, 0.011, 6, 12));
  const exhaustBezelGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.062, 0.11, 14));
  exhaustBezelGeo.rotateX(Math.PI / 2);
  const exhaustBoreGeo = trackGeo(new THREE.CylinderGeometry(0.039, 0.039, 0.118, 12));
  exhaustBoreGeo.rotateX(Math.PI / 2);
  const mirrorLensGeo = makeBeveledRect(0.112, 0.046, 0.014, 0.008);
  const rearviewMirrorGeo = makeBeveledRect(0.16, 0.042, 0.032, 0.01);
  const windowSealGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 1.0, 8));
  windowSealGeo.rotateX(Math.PI / 2);

  return {
    addCockpitInterior(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      opts: { centerZ?: number; floorY?: number; scale?: number; singleSeat?: boolean; hasRollCage?: boolean } = {}
    ) {
      const cz = opts.centerZ ?? -0.1;
      const fy = opts.floorY ?? 0.56;
      const sc = opts.scale ?? 1.0;

      const tub = addPartMesh(group, cockpitTubGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, fy - 0.02, cz - 0.06);
      tub.scale.set(sc, sc, sc);

      const dash = addPartMesh(group, dashGeo, mats.carbonMat, shadowCasters, castShadow, 0, fy + 0.24 * sc, cz + 0.52 * sc);
      dash.scale.set(sc, sc, sc);
      const gauge = addPartMesh(group, gaugeClusterGeo, mats.headlightMat, shadowCasters, castShadow, opts.singleSeat ? 0 : -0.24 * sc, fy + 0.32 * sc, cz + 0.41 * sc, -0.25, 0, 0);
      gauge.scale.set(sc, sc, sc);
      // Center telemetry HUD display
      const centerHud = addPartMesh(group, gaugeClusterGeo, mats.stripeMat, shadowCasters, castShadow, 0, fy + 0.30 * sc, cz + 0.45 * sc, -0.2, 0, 0);
      centerHud.scale.set(sc * 0.65, sc * 0.85, sc);

      const steerX = opts.singleSeat ? 0 : -0.26 * sc;
      const stWheel = addPartMesh(group, steeringWheelGeo, mats.darkAlloyMat, shadowCasters, castShadow, steerX, fy + 0.27 * sc, cz + 0.30 * sc, -0.35, 0, 0);
      stWheel.scale.set(sc, sc, sc);
      addPartMesh(group, steeringColGeo, mats.chromeMat, shadowCasters, castShadow, steerX, fy + 0.24 * sc, cz + 0.40 * sc, 0.35, 0, 0);

      if (!opts.singleSeat) {
        addPartMesh(group, centerConsoleGeo, mats.carbonMat, shadowCasters, castShadow, 0, fy + 0.08 * sc, cz + 0.05 * sc).scale.set(sc, sc, sc);
      }

      const seatXs = opts.singleSeat ? [0] : [-0.26 * sc, 0.26 * sc];
      for (const sx of seatXs) {
        addPartMesh(group, seatBaseGeo, mats.darkAlloyMat, shadowCasters, castShadow, sx, fy + 0.05 * sc, cz - 0.14 * sc).scale.set(sc, sc, sc);
        addPartMesh(group, seatBackGeo, mats.darkAlloyMat, shadowCasters, castShadow, sx, fy + 0.26 * sc, cz - 0.31 * sc, -0.22, 0, 0).scale.set(sc, sc, sc);
        addPartMesh(group, seatStripeGeo, mats.stripeMat, shadowCasters, castShadow, sx, fy + 0.27 * sc, cz - 0.302 * sc, -0.22, 0, 0).scale.set(sc, sc, sc);
        addPartMesh(group, headrestGeo, mats.stripeMat, shadowCasters, castShadow, sx, fy + 0.48 * sc, cz - 0.36 * sc, -0.15, 0, 0).scale.set(sc, sc, sc);
        for (const bx of [-0.14 * sc, 0.14 * sc]) {
          addPartMesh(group, seatBolsterGeo, mats.carbonMat, shadowCasters, castShadow, sx + bx, fy + 0.24 * sc, cz - 0.26 * sc, -0.22, 0, 0).scale.set(sc, sc, sc);
        }
      }

      if (opts.hasRollCage !== false) {
        // B-pillar roll-hoop + rear diagonal bars
        for (const rx of [-0.46 * sc, 0.46 * sc]) {
          const post = addPartMesh(group, rollTubeGeo, mats.stripeMat, shadowCasters, castShadow, rx, fy + 0.34 * sc, cz - 0.52 * sc);
          post.scale.set(1, 0.54 * sc, 1);
          const diag = addPartMesh(group, rollTubeGeo, mats.chromeMat, shadowCasters, castShadow, rx * 0.9, fy + 0.32 * sc, cz - 0.72 * sc, 0.78, 0, 0);
          diag.scale.set(0.9, 0.65 * sc, 0.9);
        }
        const topBar = addPartMesh(group, rollTubeGeo, mats.stripeMat, shadowCasters, castShadow, 0, fy + 0.59 * sc, cz - 0.52 * sc, 0, 0, Math.PI / 2);
        topBar.scale.set(1, 0.92 * sc, 1);
      }
    },

    addGreenhousePillarsAndRoof(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      cStations: ReadonlyArray<CanopyStation>,
      opts: { roofMat?: THREE.Material; pillarMat?: THREE.Material } = {}
    ) {
      if (cStations.length < 3) return;
      const roofMat = opts.roofMat ?? mats.paintMat;
      const pillarMat = opts.pillarMat ?? mats.carbonMat;

      const sRear = cStations[0];
      const sMidA = cStations[Math.floor(cStations.length * 0.42)];
      const sMidB = cStations[Math.floor(cStations.length * 0.65)];
      const sFront = cStations[cStations.length - 1];

      // Solid painted roof panel connecting top window pillars
      const roofLen = Math.max(0.45, Math.abs(sMidB.z - sMidA.z) + 0.32);
      const roofW = Math.min(sMidA.roofW, sMidB.roofW) * 1.96;
      const roofY = (sMidA.crownY + sMidB.crownY) * 0.5 + 0.008;
      const roofZ = (sMidA.z + sMidB.z) * 0.5;
      const roof = addPartMesh(group, roofPanelGeo, roofMat, shadowCasters, castShadow, 0, roofY, roofZ, 0, 0, 0, true);
      roof.scale.set(roofW, 1, roofLen);

      // Helper to place angled 3D pillar / weatherstrip segment between two points
      const addPillarBetween = (
        x1: number, y1: number, z1: number,
        x2: number, y2: number, z2: number,
        thickness = 1.0,
        geo: THREE.BufferGeometry = pillarGeo,
        mat: THREE.Material = pillarMat
      ) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const dz = z2 - z1;
        const len = Math.hypot(dx, dy, dz);
        if (len < 0.05) return;
        const m = new THREE.Mesh(geo, mat);
        m.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
        m.lookAt(x2, y2, z2);
        m.scale.set(thickness, thickness, len);
        group.add(m);
      };

      const bZ = THREE.MathUtils.lerp(sMidA.z, sMidB.z, 0.45);
      const bBaseW = THREE.MathUtils.lerp(sMidA.baseW, sMidB.baseW, 0.45);
      const bRoofW = THREE.MathUtils.lerp(sMidA.roofW, sMidB.roofW, 0.45);
      const bBaseY = THREE.MathUtils.lerp(sMidA.baseY, sMidB.baseY, 0.45);
      const bRoofY = THREE.MathUtils.lerp(sMidA.roofY, sMidB.roofY, 0.45);
      const qZ = THREE.MathUtils.lerp(sRear.z, sMidA.z, 0.52);
      const qBaseW = THREE.MathUtils.lerp(sRear.baseW, sMidA.baseW, 0.52);
      const qRoofW = THREE.MathUtils.lerp(sRear.roofW, sMidA.roofW, 0.52);
      const qBaseY = THREE.MathUtils.lerp(sRear.baseY, sMidA.baseY, 0.52);
      const qRoofY = THREE.MathUtils.lerp(sRear.roofY, sMidA.roofY, 0.52);

      for (const side of [-1, 1]) {
        // A-pillar (front windshield frame)
        addPillarBetween(
          side * sFront.baseW, sFront.baseY, sFront.z,
          side * sMidB.roofW, sMidB.roofY, sMidB.z,
          1.08
        );
        // B-pillar (door window center frame)
        addPillarBetween(side * bBaseW, bBaseY, bZ, side * bRoofW, bRoofY, bZ, 0.9);
        // Rear-quarter window mullion
        addPillarBetween(side * qBaseW, qBaseY, qZ, side * qRoofW, qRoofY, qZ, 0.68, windowSealGeo, mats.darkAlloyMat);
        // C-pillar (rear fastback / hatch frame)
        addPillarBetween(
          side * sRear.baseW, sRear.baseY, sRear.z,
          side * sMidA.roofW, sMidA.roofY, sMidA.z,
          1.15
        );
        // Roof rail trim
        addPillarBetween(
          side * sMidA.roofW, sMidA.roofY, sMidA.z,
          side * sMidB.roofW, sMidB.roofY, sMidB.z,
          0.95
        );
        // Beltline window-sill black rubber weatherstrip seals
        addPillarBetween(
          side * sFront.baseW, sFront.baseY + 0.008, sFront.z,
          side * bBaseW, bBaseY + 0.008, bZ,
          1.0,
          windowSealGeo,
          mats.darkAlloyMat
        );
        addPillarBetween(
          side * bBaseW, bBaseY + 0.008, bZ,
          side * sRear.baseW, sRear.baseY + 0.008, sRear.z,
          1.0,
          windowSealGeo,
          mats.darkAlloyMat
        );
      }

      // Windshield upper/lower header frit bars + rear glass header trim + interior rearview mirror
      addPillarBetween(-sMidB.roofW, sMidB.roofY, sMidB.z, sMidB.roofW, sMidB.roofY, sMidB.z, 0.92, windowSealGeo, mats.darkAlloyMat);
      addPillarBetween(-sFront.baseW, sFront.baseY, sFront.z, sFront.baseW, sFront.baseY, sFront.z, 0.95, windowSealGeo, mats.darkAlloyMat);
      addPillarBetween(-sMidA.roofW, sMidA.roofY, sMidA.z, sMidA.roofW, sMidA.roofY, sMidA.z, 0.92, windowSealGeo, mats.darkAlloyMat);
      addPillarBetween(-sRear.baseW, sRear.baseY, sRear.z, sRear.baseW, sRear.baseY, sRear.z, 0.9, windowSealGeo, mats.darkAlloyMat);
      addPartMesh(group, rearviewMirrorGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, sMidB.roofY - 0.055, sMidB.z + 0.04, 0.14, 0, 0);
    },

    addWheelArches(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      archX: number,
      frontZ: number,
      rearZ: number,
      frontR: number,
      rearR: number,
      flareMat: THREE.Material = mats.paintMat,
      addVents = true,
      chassisLiftY = 0
    ) {
      const specs = [
        { z: frontZ, r: frontR },
        { z: rearZ, r: rearR },
      ];
      for (const sp of specs) {
        const sScale = sp.r / 0.45;
        const archCenterY = sp.r * 0.96 - chassisLiftY * 0.35;
        for (const side of [-1, 1]) {
          // Deep black inner wheel-house arch liner tub
          const liner = addPartMesh(
            group,
            wheelHouseGeo,
            mats.darkAlloyMat,
            shadowCasters,
            castShadow,
            side * (archX - 0.19),
            archCenterY,
            sp.z
          );
          liner.scale.set(1.0, sScale, sScale);

          // Solid inner wheel-well bulkhead wall (eliminates see-through gaps behind tires)
          const backWall = addPartMesh(
            group,
            wheelBackWallGeo,
            mats.darkAlloyMat,
            shadowCasters,
            castShadow,
            side * Math.max(0.5, archX - 0.38),
            archCenterY - 0.02,
            sp.z
          );
          backWall.scale.set(1.0, sScale * 1.02, sScale * 1.02);

          // Lower control-arm wishbone & coilover strut linking chassis to wheel knuckle
          addPartMesh(
            group,
            lowerArmGeo,
            mats.alloyMat,
            shadowCasters,
            castShadow,
            side * (archX - 0.34),
            Math.max(0.22, archCenterY - 0.12),
            sp.z,
            0,
            side * 0.14,
            side * -0.06
          );
          addPartMesh(
            group,
            strutTubeGeo,
            mats.stripeMat,
            shadowCasters,
            castShadow,
            side * (archX - 0.28),
            archCenterY + 0.06,
            sp.z,
            0,
            0,
            side * -0.18
          );

          // Sculpted fender flare lip around arch opening
          const flare = addPartMesh(
            group,
            fenderFlareGeo,
            flareMat,
            shadowCasters,
            castShadow,
            side * archX,
            archCenterY,
            sp.z,
            0,
            0,
            0,
            true
          );
          flare.scale.set(1.05, sScale, sScale);

          if (addVents) {
            const vZ = sp.z > 0 ? sp.z - sp.r * 1.15 : sp.z + sp.r * 1.15;
            addPartMesh(group, archVentGeo, mats.carbonMat, shadowCasters, castShadow, side * (archX - 0.02), archCenterY - 0.04, vZ);
          }
        }
      }
    },

    addUnderbodyAndSuspension(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      bStations: ReadonlyArray<BodyStation>,
      wells: WheelWellSpec
    ) {
      if (bStations.length < 2) return;
      let minZ = Infinity;
      let maxZ = -Infinity;
      let minSillY = Infinity;
      let minSillW = Infinity;
      for (const s of bStations) {
        if (s.z < minZ) minZ = s.z;
        if (s.z > maxZ) maxZ = s.z;
        if (s.sillY < minSillY) minSillY = s.sillY;
        if (s.sillW < minSillW) minSillW = s.sillW;
      }
      const len = Math.max(1.2, maxZ - minZ - 0.28);
      const centerZ = (minZ + maxZ) * 0.5;
      const panW = wells.openWheel ? minSillW * 1.15 : Math.max(0.92, minSillW * 1.56);
      const panY = Math.max(0.14, minSillY - 0.008);

      const floorPan = addPartMesh(group, underbodyUnitGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, panY, centerZ);
      floorPan.scale.set(panW, 1.0, len);

      const spine = addPartMesh(group, driveshaftSpineGeo, mats.carbonMat, shadowCasters, castShadow, 0, panY + 0.018, centerZ);
      spine.scale.set(1.0, 1.0, len * 0.88);
    },

    addDoorsAndWipers(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      bStations: ReadonlyArray<BodyStation>,
      cStations: ReadonlyArray<CanopyStation> | null,
      openWheel = false
    ) {
      if (!openWheel && bStations.length >= 3) {
        // Interpolate mid-door waist & sill around z = 0.08
        const targetZ = 0.05;
        let closest = bStations[0];
        let bestDist = Infinity;
        for (const s of bStations) {
          const d = Math.abs(s.z - targetZ);
          if (d < bestDist) {
            bestDist = d;
            closest = s;
          }
        }
        const handleY = THREE.MathUtils.lerp(closest.beltY, closest.deckY, 0.32);
        const handleX = THREE.MathUtils.lerp(closest.beltW, closest.deckW, 0.32) + 0.008;
        const creaseY = THREE.MathUtils.lerp(closest.sillY, closest.beltY, 0.65);
        const creaseX = THREE.MathUtils.lerp(closest.sillW, closest.beltW, 0.65) + 0.006;

        for (const side of [-1, 1]) {
          addPartMesh(group, doorHandleGeo, mats.darkAlloyMat, shadowCasters, castShadow, side * handleX, handleY, -0.18);
          const crease = addPartMesh(group, doorCreaseGeo, mats.carbonMat, shadowCasters, castShadow, side * creaseX, creaseY, 0.02);
          crease.scale.set(1, 1, 1.45);
        }
      }

      if (cStations && cStations.length >= 2) {
        const sFront = cStations[cStations.length - 1];
        const cowlY = sFront.baseY + 0.02;
        const cowlZ = sFront.z - 0.02;
        for (const wx of [-0.26, 0.16]) {
          addPartMesh(group, wiperArmGeo, mats.darkAlloyMat, shadowCasters, castShadow, wx, cowlY, cowlZ, 0.2, 0.18, 0.08);
          addPartMesh(group, wiperBladeGeo, mats.carbonMat, shadowCasters, castShadow, wx + 0.06, cowlY + 0.02, cowlZ - 0.04, 0.2, 0.18, 0.08);
        }
      }
    },

    addFrontFascia(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      opts: { y: number; z: number; width: number; height?: number; hasTieRods?: boolean; hasIntercooler?: boolean }
    ) {
      const h = opts.height ?? 1.0;
      const frame = addPartMesh(group, grilleFrameGeo, mats.carbonMat, shadowCasters, castShadow, 0, opts.y, opts.z - 0.01);
      frame.scale.set(opts.width, h, 1);

      const mesh = addPartMesh(group, grilleCoreGeo, mats.grilleMat, shadowCasters, castShadow, 0, opts.y, opts.z + 0.015);
      mesh.scale.set(opts.width, h, 1);

      if (opts.hasIntercooler !== false) {
        const ic = addPartMesh(group, intercoolerGeo, mats.alloyMat, shadowCasters, castShadow, 0, opts.y - 0.01, opts.z - 0.005);
        ic.scale.set(opts.width * 0.95, h * 0.9, 1);
      }

      for (const sx of [-1, 1]) {
        const duct = addPartMesh(group, brakeDuctGeo, mats.darkAlloyMat, shadowCasters, castShadow, sx * (opts.width * 0.62), opts.y - 0.02, opts.z - 0.03, 0, sx * 0.16, 0);
        duct.scale.set(1, h, 1);
        if (opts.hasTieRods !== false) {
          addPartMesh(group, tieRodGeo, mats.chromeMat, shadowCasters, castShadow, sx * (opts.width * 0.36), opts.y - 0.08, opts.z + 0.07, -0.28, 0, 0);
        }
      }
    },

    addHeadlightCluster(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      x: number,
      y: number,
      z: number,
      widthScale = 1.0,
      sweepAngle = 0.24,
      twinProjectors = true
    ) {
      for (const side of [-1, 1]) {
        const bezel = addPartMesh(group, hlBezelGeo, mats.darkAlloyMat, shadowCasters, castShadow, side * x, y, z - 0.02, 0, side * -sweepAngle, 0);
        bezel.scale.set(widthScale, 1, 1);

        const p1 = addPartMesh(group, hlProjectorGeo, mats.headlightMat, shadowCasters, castShadow, side * (x - 0.06 * widthScale), y + 0.008, z + 0.01, 0, side * -sweepAngle, 0);
        p1.scale.setScalar(0.95);
        if (twinProjectors) {
          addPartMesh(group, hlProjectorGeo, mats.headlightMat, shadowCasters, castShadow, side * (x + 0.06 * widthScale), y + 0.012, z, 0, side * -sweepAngle, 0);
        }

        const drl = addPartMesh(group, hlDrlGeo, mats.headlightMat, shadowCasters, castShadow, side * x, y - 0.036, z + 0.022, 0, side * -sweepAngle, side * -0.06);
        drl.scale.set(widthScale, 1, 1);

        const lens = addPartMesh(group, hlLensGeo, mats.glassMat, shadowCasters, castShadow, side * x, y, z + 0.036, 0, side * -sweepAngle, 0);
        lens.scale.set(widthScale, 1, 1);
      }
    },

    addTaillightCluster(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      x: number,
      y: number,
      z: number,
      style: 'segmented' | 'quad_rings' | 'lightbar' = 'segmented'
    ) {
      if (style === 'lightbar') {
        const barBg = addPartMesh(group, tlBezelGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, y, z + 0.02);
        barBg.scale.set(x * 4.4, 0.72, 1);
        const barLed = addPartMesh(group, tlLedSegGeo, mats.brakeLightMat, shadowCasters, castShadow, 0, y, z - 0.015);
        barLed.scale.set(x * 16.5, 0.55, 1);
        return;
      }

      for (const side of [-1, 1]) {
        addPartMesh(group, tlBezelGeo, mats.darkAlloyMat, shadowCasters, castShadow, side * x, y, z + 0.02, 0, side * 0.1, 0);
        if (style === 'quad_rings') {
          for (const dx of [-0.1, 0.1]) {
            addPartMesh(group, tlQuadRingGeo, mats.brakeLightMat, shadowCasters, castShadow, side * (x + dx), y, z - 0.02, 0, side * 0.1, 0);
          }
        } else {
          for (const dx of [-0.13, 0, 0.13]) {
            addPartMesh(group, tlLedSegGeo, mats.brakeLightMat, shadowCasters, castShadow, side * (x + dx), y, z - 0.02, 0, side * 0.1, 0);
          }
        }
      }
    },

    addRearDiffuser(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      y: number,
      z: number,
      widthScale = 1.0
    ) {
      const plate = addPartMesh(group, diffuserPlateGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, y, z, 0.18, 0, 0);
      plate.scale.set(widthScale, 1, 1);
      for (const fx of [-0.52, -0.32, -0.11, 0.11, 0.32, 0.52]) {
        addPartMesh(group, diffuserFinGeo, mats.carbonMat, shadowCasters, castShadow, fx * widthScale, y - 0.01, z - 0.03, 0.18, 0, 0);
      }
    },

    addAeroMirrors(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      x: number,
      y: number,
      z: number,
      shellMat: THREE.Material = mats.paintMat
    ) {
      for (const side of [-1, 1]) {
        addPartMesh(group, mirrorStalkGeo, mats.carbonMat, shadowCasters, castShadow, side * (x - 0.05), y - 0.02, z, 0, 0, side * 0.25);
        addPartMesh(group, mirrorShellGeo, shellMat, shadowCasters, castShadow, side * (x + 0.02), y + 0.01, z - 0.03, 0, side * -0.15, 0);
        addPartMesh(group, mirrorLensGeo, mats.chromeMat, shadowCasters, castShadow, side * (x + 0.024), y + 0.01, z - 0.082, 0, side * -0.15, 0);
      }
    },

    addBumpers(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      bStations: ReadonlyArray<BodyStation>,
      opts: { bumperMat?: THREE.Material; skipFront?: boolean; skipRear?: boolean } = {}
    ) {
      if (bStations.length < 2) return;
      let frontSt = bStations[0];
      let rearSt = bStations[0];
      for (const s of bStations) {
        if (s.z > frontSt.z) frontSt = s;
        if (s.z < rearSt.z) rearSt = s;
      }
      const bumperMat = opts.bumperMat ?? mats.paintMat;

      if (!opts.skipFront) {
        const fW = THREE.MathUtils.clamp(frontSt.sillW * 1.92, 1.32, 1.98);
        const fY = THREE.MathUtils.clamp(frontSt.sillY + 0.11, 0.25, 0.56);
        const fZ = frontSt.z + 0.025;

        const fBeam = addPartMesh(group, bumperBeamGeo, bumperMat, shadowCasters, castShadow, 0, fY, fZ, 0, 0, 0, true);
        fBeam.scale.set(fW, 1, 1);

        const fVal = addPartMesh(group, bumperValanceGeo, mats.carbonMat, shadowCasters, castShadow, 0, fY - 0.11, fZ + 0.01);
        fVal.scale.set(fW * 0.96, 1, 1);

        for (const sx of [-1, 1]) {
          addPartMesh(
            group,
            bumperCornerIntakeGeo,
            mats.darkAlloyMat,
            shadowCasters,
            castShadow,
            sx * (fW * 0.37),
            fY + 0.01,
            fZ + 0.032,
            0,
            sx * 0.24,
            0
          );
        }
        addPartMesh(group, bumperTowEyeGeo, mats.stripeMat, shadowCasters, castShadow, fW * 0.24, fY - 0.02, fZ + 0.085, 0, 0, 0);
      }

      if (!opts.skipRear) {
        const rW = THREE.MathUtils.clamp(rearSt.sillW * 1.94, 1.38, 2.02);
        const rY = THREE.MathUtils.clamp(rearSt.sillY + 0.13, 0.27, 0.62);
        const rZ = rearSt.z - 0.025;

        const rBeam = addPartMesh(group, bumperBeamGeo, bumperMat, shadowCasters, castShadow, 0, rY, rZ, 0, 0, 0, true);
        rBeam.scale.set(rW, 1.04, 1);

        const rVal = addPartMesh(group, bumperValanceGeo, mats.carbonMat, shadowCasters, castShadow, 0, rY - 0.11, rZ - 0.012);
        rVal.scale.set(rW * 0.96, 1, 1);

        addPartMesh(group, bumperPlatePocketGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, rY + 0.02, rZ - 0.068);
        for (const sx of [-1, 1]) {
          addPartMesh(
            group,
            bumperCornerIntakeGeo,
            mats.darkAlloyMat,
            shadowCasters,
            castShadow,
            sx * (rW * 0.38),
            rY + 0.01,
            rZ - 0.03,
            0,
            sx * -0.22,
            0
          );
          const exX = sx * (rW * 0.24);
          const exY = Math.max(0.18, rY - 0.115);
          const exZ = rZ - 0.075;
          addPartMesh(group, exhaustBezelGeo, mats.chromeMat, shadowCasters, castShadow, exX, exY, exZ);
          addPartMesh(group, exhaustBoreGeo, mats.darkAlloyMat, shadowCasters, castShadow, exX, exY, exZ - 0.004);
        }
      }
    },

    addSideSkirts(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      x: number,
      y: number,
      zLenScale = 1.0,
      skirtMat: THREE.Material = mats.carbonMat
    ) {
      for (const side of [-1, 1]) {
        const sk = addPartMesh(group, sideSkirtGeo, skirtMat, shadowCasters, castShadow, side * x, y, 0);
        sk.scale.set(1, 1, zLenScale);
        addPartMesh(group, skirtWingletGeo, mats.stripeMat, shadowCasters, castShadow, side * (x + 0.03), y + 0.07, -0.84 * zLenScale);
      }
    },

    addAirfoilWing(
      group: THREE.Group,
      mats: CarPartMaterials,
      track: TrackGeoFn,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      span: number,
      y: number,
      z: number,
      chord = 0.38,
      pylonSpread = 0.62,
      wingMat: THREE.Material = mats.carbonMat,
      pitchRad = 0.18,
      swanNeck = false
    ) {
      const tagWing = (mesh: THREE.Mesh, role: 'blade' | 'endplate' | 'pylon') => {
        if (z < -0.5) {
          mesh.userData.stockWingRole = role;
          mesh.userData.stockOrigMat = mesh.material;
        }
        return mesh;
      };
      const bladeGeo = track(createAirfoilGeo(span, chord, 0.068));
      tagWing(addPartMesh(group, bladeGeo, wingMat, shadowCasters, castShadow, 0, y, z, pitchRad, 0, 0, true), 'blade');
      for (const sx of [-1, 1]) {
        tagWing(addPartMesh(group, wingEndplateGeo, mats.carbonMat, shadowCasters, castShadow, sx * (span * 0.5), y - 0.02, z - 0.02, pitchRad * 0.4, 0, 0), 'endplate');
        const pylonH = Math.max(0.18, y - 0.68);
        const pylon = tagWing(
          addPartMesh(
            group,
            wingPylonGeo,
            mats.darkAlloyMat,
            shadowCasters,
            castShadow,
            sx * pylonSpread,
            y - pylonH * 0.5 - (swanNeck ? -0.02 : 0.01),
            z + (swanNeck ? 0.14 : 0.04),
            swanNeck ? 0.36 : -0.18,
            0,
            0
          ),
          'pylon'
        );
        pylon.scale.set(1, pylonH, 1);
      }
    },

    addSuperchargerBlower(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      y: number,
      z: number
    ) {
      addPartMesh(group, blowerBaseGeo, mats.alloyMat, shadowCasters, castShadow, 0, y, z, 0, 0, 0, true);
      addPartMesh(group, blowerScoopGeo, mats.chromeMat, shadowCasters, castShadow, 0, y + 0.14, z + 0.03, 0, 0, 0, true);
      addPartMesh(group, pulleyGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, y - 0.01, z + 0.29);
      for (const vx of [-0.1, 0, 0.1]) {
        addPartMesh(group, blowerValveGeo, mats.brakeLightMat, shadowCasters, castShadow, vx, y + 0.14, z + 0.25);
      }
    },

    addRearEngineBay(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      y: number,
      z: number,
      louverCount = 3
    ) {
      addPartMesh(group, engineBlockGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, y, z);
      for (const vx of [-0.18, 0.18]) {
        addPartMesh(group, valveCoverGeo, mats.stripeMat, shadowCasters, castShadow, vx, y + 0.06, z, 0, 0, vx * 1.2);
      }
      addPartMesh(group, braceBarGeo, mats.chromeMat, shadowCasters, castShadow, 0, y + 0.12, z, 0, 0.36, 0);
      addPartMesh(group, braceBarGeo, mats.chromeMat, shadowCasters, castShadow, 0, y + 0.12, z, 0, -0.36, 0);
      for (let i = 0; i < louverCount; i++) {
        addPartMesh(group, engineLouverGeo, mats.carbonMat, shadowCasters, castShadow, 0, y + 0.14 - i * 0.025, z + 0.28 - i * 0.24, 0.22, 0, 0);
      }
    },

    addBajaOffroadKit(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      opts: { spareY?: number; spareZ?: number; roofBarY?: number; roofBarZ?: number; bullZ?: number }
    ) {
      if (opts.bullZ !== undefined) {
        addPartMesh(group, bullBarGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, 0.42, opts.bullZ, -0.25, 0, 0);
        addPartMesh(group, skidPlateGeo, mats.alloyMat, shadowCasters, castShadow, 0, 0.23, opts.bullZ - 0.1, -0.35, 0, 0);
      }
      if (opts.roofBarY !== undefined && opts.roofBarZ !== undefined) {
        addPartMesh(group, lightbarBodyGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, opts.roofBarY, opts.roofBarZ);
        addPartMesh(group, lightbarLedGeo, mats.headlightMat, shadowCasters, castShadow, 0, opts.roofBarY, opts.roofBarZ + 0.045);
      }
      if (opts.spareY !== undefined && opts.spareZ !== undefined) {
        addPartMesh(group, spareTireGeo, mats.tireMat, shadowCasters, castShadow, 0, opts.spareY, opts.spareZ, -0.58, 0, 0, true);
        addPartMesh(group, spareRimGeo, mats.alloyMat, shadowCasters, castShadow, 0, opts.spareY, opts.spareZ, -0.58, 0, 0);
      }
      for (const side of [-1, 1]) {
        addPartMesh(group, mudflapGeo, mats.darkAlloyMat, shadowCasters, castShadow, side * 0.96, 0.26, -1.78, 0.12, 0, 0);
      }
    },

    addJeepSafariKit(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      opts: {
        roofY: number;
        roofZ: number;
        bullZ: number;
        grilleY: number;
        grilleZ: number;
        spareY: number;
        spareZ: number;
        chassisLiftY?: number;
        hasSnorkel?: boolean;
        hasSevenSlot?: boolean;
        hasRoofRack?: boolean;
        liftedCoils?: boolean;
      }
    ) {
      const liftY = opts.chassisLiftY ?? 0;

      // Heavy steel tubular front bullbar + lower bumper beam + recovery tow hooks + aluminum bash skid plate
      addPartMesh(group, bullBarGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, 0.58, opts.bullZ, -0.18, 0, 0, true);
      addPartMesh(group, bullBarLowerGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, 0.45, opts.bullZ - 0.02, 0, 0, 0, true);
      addPartMesh(group, skidPlateGeo, mats.alloyMat, shadowCasters, castShadow, 0, 0.31, opts.bullZ - 0.12, -0.4, 0, 0);
      for (const sx of [-0.52, 0.52]) {
        addPartMesh(group, towHookGeo, mats.stripeMat, shadowCasters, castShadow, sx, 0.44, opts.bullZ + 0.05, Math.PI * 0.35, 0, 0);
      }

      // Exposed lifted 4x4 coilover springs & solid differential axles aligned with grounded wheel hubs
      if (opts.liftedCoils !== false) {
        const axleDiffGeo = trackGeo(new THREE.SphereGeometry(0.14, 12, 10));
        const coilSpringGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.34 + liftY, 10));
        const controlArmGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.62, 8));
        controlArmGeo.rotateZ(Math.PI / 2);
        for (const wz of [1.34, -1.34]) {
          const hubWorldY = wz > 0 ? 0.43 : 0.47;
          const axleY = hubWorldY - liftY;
          addPartMesh(group, bullBarLowerGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, axleY, wz);
          addPartMesh(group, axleDiffGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, axleY, wz);
          for (const sx of [-1, 1]) {
            addPartMesh(group, coilSpringGeo, mats.stripeMat, shadowCasters, castShadow, sx * 0.72, axleY + (0.34 + liftY) * 0.48, wz, 0, 0, sx * -0.14);
            addPartMesh(group, controlArmGeo, mats.alloyMat, shadowCasters, castShadow, sx * 0.52, axleY + 0.04, wz + (wz > 0 ? -0.18 : 0.18), 0, sx * 0.35, 0);
          }
        }
      }

      // 7-Slot Jeep Signature Vertical Grille + Circular Halo Projectors (set proud of solid front end-cap)
      if (opts.hasSevenSlot !== false) {
        for (let s = -3; s <= 3; s++) {
          addPartMesh(group, jeepSlotGeo, mats.grilleMat, shadowCasters, castShadow, s * 0.135, opts.grilleY, opts.grilleZ + 0.032);
        }
      }
      for (const sx of [-0.72, 0.72]) {
        addPartMesh(group, jeepHlBezelGeo, mats.darkAlloyMat, shadowCasters, castShadow, sx, opts.grilleY + 0.02, opts.grilleZ + 0.014);
        addPartMesh(group, jeepHlOrbGeo, mats.headlightMat, shadowCasters, castShadow, sx, opts.grilleY + 0.02, opts.grilleZ + 0.032);
        addPartMesh(group, jeepRoundHlGeo, mats.chromeMat, shadowCasters, castShadow, sx, opts.grilleY + 0.02, opts.grilleZ + 0.044);
      }

      // Tubular Rock-Slider Side Steps
      for (const sx of [-1.04, 1.04]) {
        addPartMesh(group, rockSliderGeo, mats.darkAlloyMat, shadowCasters, castShadow, sx, 0.36, 0.0, 0, 0, 0, true);
      }

      // Curved Roof Expedition Rack + Twin Crossbars + High-Power LED Lightbar (only when roof rack is enabled)
      if (opts.hasRoofRack !== false) {
        for (const sx of [-0.62, 0.62]) {
          addPartMesh(group, roofRackRailGeo, mats.darkAlloyMat, shadowCasters, castShadow, sx, opts.roofY + 0.05, opts.roofZ - 0.12);
        }
        for (const cz of [-0.72, -0.25, 0.22, 0.55]) {
          addPartMesh(group, roofRackCrossGeo, mats.carbonMat, shadowCasters, castShadow, 0, opts.roofY + 0.05, opts.roofZ + cz);
        }
        addPartMesh(group, lightbarBodyGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, opts.roofY + 0.08, opts.roofZ + 0.66, 0, 0, 0, true);
        addPartMesh(group, lightbarLedGeo, mats.headlightMat, shadowCasters, castShadow, 0, opts.roofY + 0.08, opts.roofZ + 0.725);
      }

      // Safari A-Pillar Snorkel Intake
      if (opts.hasSnorkel) {
        addPartMesh(group, snorkelVertGeo, mats.carbonMat, shadowCasters, castShadow, 0.88, opts.roofY - 0.25, opts.roofZ + 0.72, -0.26, 0, 0);
      }

      // Full-Size Tailgate Spare Tire + Rear Heavy-Duty Step Bumper + Recovery Hooks + Steel Mudflaps
      addPartMesh(group, spareTireGeo, mats.tireMat, shadowCasters, castShadow, 0, opts.spareY, opts.spareZ, 0, 0, 0, true);
      addPartMesh(group, spareRimGeo, mats.alloyMat, shadowCasters, castShadow, 0, opts.spareY, opts.spareZ - 0.01);
      addPartMesh(group, spareHubGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, opts.spareY, opts.spareZ - 0.015);
      addPartMesh(group, bullBarLowerGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, 0.44, opts.spareZ + 0.1, 0, 0, 0, true);
      for (const side of [-1, 1]) {
        addPartMesh(group, towHookGeo, mats.stripeMat, shadowCasters, castShadow, side * 0.52, 0.43, opts.spareZ + 0.05, -Math.PI * 0.35, 0, 0);
        addPartMesh(group, mudflapGeo, mats.darkAlloyMat, shadowCasters, castShadow, side * 0.96, 0.32 - liftY * 0.4, -2.14, 0.08, 0, 0);
      }
    },

    addFormulaSuspensionAndHalo(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      haloY: number,
      haloZ: number,
      frontZ = 1.34,
      rearZ = -1.34
    ) {
      addPartMesh(group, haloArchGeo, mats.carbonMat, shadowCasters, castShadow, 0, haloY, haloZ, -0.08, 0, 0);
      addPartMesh(group, rollTubeGeo, mats.carbonMat, shadowCasters, castShadow, 0, haloY - 0.08, haloZ + 0.30, -0.45, 0, 0).scale.set(1.2, 0.28, 1.2);
      for (const side of [-1, 1]) {
        for (const wz of [frontZ, rearZ]) {
          addPartMesh(group, wishboneGeo, mats.carbonMat, shadowCasters, castShadow, side * 0.68, 0.44, wz + 0.12, 0, side * -0.22, 0);
          addPartMesh(group, wishboneGeo, mats.carbonMat, shadowCasters, castShadow, side * 0.68, 0.36, wz - 0.12, 0, side * 0.22, 0);
        }
      }
    },

    addCanards(
      group: THREE.Group,
      mats: CarPartMaterials,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      x: number,
      y: number,
      z: number
    ) {
      for (const side of [-1, 1]) {
        addPartMesh(group, canardGeo, mats.carbonMat, shadowCasters, castShadow, side * x, y, z, 0, side * 0.18, side * 0.12);
      }
    },

    addV12TwinTurboBay(
      group: THREE.Group,
      mats: CarPartMaterials,
      track: TrackGeoFn,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      y: number,
      z: number
    ) {
      const turboHousingGeo = track(new THREE.TorusGeometry(0.095, 0.036, 8, 16));
      const intakePlenumGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 0.68, 12));
      intakePlenumGeo.rotateX(Math.PI / 2);
      const headerPipeGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 0.42, 8));
      headerPipeGeo.rotateZ(Math.PI / 2);
      const glassCoverGeo = makeBeveledRect(0.84, 0.025, 0.88, 0.012);

      // Recessed dark engine tub + twin illuminated valve banks
      addPartMesh(group, engineBlockGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, y - 0.02, z);
      for (const sx of [-0.21, 0.21]) {
        addPartMesh(group, valveCoverGeo, mats.stripeMat, shadowCasters, castShadow, sx, y + 0.06, z, 0, 0, sx * 0.9);
        addPartMesh(group, turboHousingGeo, mats.chromeMat, shadowCasters, castShadow, sx * 1.15, y + 0.11, z - 0.34, 0, Math.PI / 2, 0);
        for (let r = -2; r <= 2; r++) {
          addPartMesh(group, headerPipeGeo, mats.alloyMat, shadowCasters, castShadow, sx * 0.65, y + 0.07, z + r * 0.12, 0, 0, sx * -0.45);
        }
      }
      addPartMesh(group, intakePlenumGeo, mats.chromeMat, shadowCasters, castShadow, 0, y + 0.13, z + 0.02);
      addPartMesh(group, braceBarGeo, mats.stripeMat, shadowCasters, castShadow, 0, y + 0.18, z + 0.05, 0, 0.42, 0);
      addPartMesh(group, braceBarGeo, mats.stripeMat, shadowCasters, castShadow, 0, y + 0.18, z + 0.05, 0, -0.42, 0);
      addPartMesh(group, glassCoverGeo, mats.glassMat, shadowCasters, castShadow, 0, y + 0.21, z, 0.08, 0, 0);
    },

    addPlasmaReactorBay(
      group: THREE.Group,
      mats: CarPartMaterials,
      track: TrackGeoFn,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      y: number,
      z: number
    ) {
      const reactorRingGeo = track(new THREE.TorusGeometry(0.18, 0.032, 10, 20));
      reactorRingGeo.rotateX(Math.PI / 2);
      const reactorCoreGeo = track(new THREE.CylinderGeometry(0.12, 0.14, 0.14, 16));
      const coolingFinGeo = makeBeveledRect(0.034, 0.11, 0.72, 0.008);

      addPartMesh(group, engineBlockGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, y, z);
      for (const rz of [z + 0.18, z - 0.18]) {
        addPartMesh(group, reactorRingGeo, mats.chromeMat, shadowCasters, castShadow, 0, y + 0.11, rz);
        addPartMesh(group, reactorCoreGeo, mats.headlightMat, shadowCasters, castShadow, 0, y + 0.09, rz);
      }
      for (const fx of [-0.34, -0.24, 0.24, 0.34]) {
        addPartMesh(group, coolingFinGeo, mats.stripeMat, shadowCasters, castShadow, fx, y + 0.12, z);
      }
    },

    addActiveBiplaneWing(
      group: THREE.Group,
      mats: CarPartMaterials,
      track: TrackGeoFn,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      span: number,
      y: number,
      z: number,
      mainMat: THREE.Material = mats.carbonMat,
      accentMat: THREE.Material = mats.stripeMat
    ) {
      const mainBlade = track(createAirfoilGeo(span, 0.44, 0.068));
      const upperFlap = track(createAirfoilGeo(span * 0.96, 0.22, 0.044));
      const endplateShape = new THREE.Shape();
      endplateShape.moveTo(-0.34, -0.14);
      endplateShape.lineTo(0.28, -0.06);
      endplateShape.lineTo(0.32, 0.24);
      endplateShape.lineTo(-0.24, 0.26);
      endplateShape.closePath();
      const endGeo = track(new THREE.ExtrudeGeometry(endplateShape, {
        depth: 0.034,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 1,
      }));
      endGeo.translate(0, 0, -0.017);
      endGeo.rotateY(Math.PI / 2);
      endGeo.computeVertexNormals();

      const tagWing = (mesh: THREE.Mesh, role: 'blade' | 'endplate' | 'pylon') => {
        if (z < -0.5) {
          mesh.userData.stockWingRole = role;
          mesh.userData.stockOrigMat = mesh.material;
        }
        return mesh;
      };
      const trimStripGeo = makeBeveledRect(0.042, 0.028, 0.48, 0.008);
      tagWing(addPartMesh(group, mainBlade, mainMat, shadowCasters, castShadow, 0, y, z, 0.18, 0, 0, true), 'blade');
      tagWing(addPartMesh(group, upperFlap, accentMat, shadowCasters, castShadow, 0, y + 0.15, z - 0.11, 0.34, 0, 0, true), 'blade');
      for (const sx of [-1, 1]) {
        tagWing(addPartMesh(group, endGeo, mats.carbonMat, shadowCasters, castShadow, sx * (span * 0.5), y + 0.03, z - 0.04), 'endplate');
        tagWing(addPartMesh(group, trimStripGeo, mats.brakeLightMat, shadowCasters, castShadow, sx * (span * 0.506), y + 0.12, z - 0.04, 0.15, 0, 0), 'endplate');
        const pylonH = Math.max(0.22, y - 0.66);
        const pylon = tagWing(
          addPartMesh(
            group,
            wingPylonGeo,
            mats.chromeMat,
            shadowCasters,
            castShadow,
            sx * (span * 0.28),
            y - pylonH * 0.5 + 0.02,
            z + 0.16,
            0.38,
            0,
            0
          ),
          'pylon'
        );
        pylon.scale.set(1.15, pylonH, 1.15);
      }
    },

    addExposedPushrodSuspension(
      group: THREE.Group,
      mats: CarPartMaterials,
      track: TrackGeoFn,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      frontZ = 1.34,
      rearZ = -1.34
    ) {
      const coilGeo = track(new THREE.CylinderGeometry(0.034, 0.034, 0.3, 10));
      const armGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8));
      armGeo.rotateZ(Math.PI / 2);
      for (const side of [-1, 1]) {
        for (const wz of [frontZ, rearZ]) {
          addPartMesh(group, armGeo, mats.chromeMat, shadowCasters, castShadow, side * 0.68, 0.44, wz + 0.1, 0, side * -0.24, side * 0.08);
          addPartMesh(group, armGeo, mats.carbonMat, shadowCasters, castShadow, side * 0.68, 0.35, wz - 0.1, 0, side * 0.24, side * -0.06);
          addPartMesh(group, coilGeo, mats.stripeMat, shadowCasters, castShadow, side * 0.56, 0.5, wz, 0, 0, side * -0.58);
        }
      }
    },

    addAeroButtresses(
      group: THREE.Group,
      mats: CarPartMaterials,
      track: TrackGeoFn,
      shadowCasters: THREE.Mesh[],
      castShadow: boolean,
      y: number,
      z: number
    ) {
      const buttressGeo = makeBeveledRect(0.08, 0.24, 0.86, 0.018);
      const finBladeGeo = makeBeveledRect(0.048, 0.14, 0.6, 0.014);
      for (const side of [-1, 1]) {
        addPartMesh(group, buttressGeo, mats.paintMat, shadowCasters, castShadow, side * 0.66, y, z, -0.24, side * 0.08, 0, true);
        addPartMesh(group, finBladeGeo, mats.stripeMat, shadowCasters, castShadow, side * 0.68, y + 0.08, z - 0.06, -0.24, side * 0.08, 0);
      }
    },
  };
}

export interface TopperMountProfile {
  /** Half-width of the hat's contact base (in local topper units before scaling). */
  footprintX: number;
  /** Half-length (front/back) of the hat's contact base (in local topper units before scaling). */
  footprintZ: number;
  /** Extra vertical offset above the highest roof surface sample (in car-local units). */
  yOffset: number;
  /** Longitudinal offset along car roof (+Z = forward, -Z = backward). */
  zOffset: number;
  /** Per-hat visual scale multiplier so narrow/huge hats all feel proportional. */
  scaleMul: number;
  /** Extra X-axis pitch in radians (+ tilts forward/down, - tilts back/up). */
  pitch: number;
}

export const TOPPER_MOUNT_PROFILES: Record<Exclude<TopperStyleId, 'none'>, TopperMountProfile> = {
  turbo_fin:        { footprintX: 0.14, footprintZ: 0.30, yOffset: -0.008, zOffset: -0.04, scaleMul: 1.02, pitch: 0.0 },
  propeller:        { footprintX: 0.24, footprintZ: 0.24, yOffset:  0.004, zOffset:  0.00, scaleMul: 1.00, pitch: 0.0 },
  viking_horns:     { footprintX: 0.24, footprintZ: 0.24, yOffset:  0.008, zOffset:  0.00, scaleMul: 1.04, pitch: 0.0 },
  halo:             { footprintX: 0.14, footprintZ: 0.14, yOffset:  0.005, zOffset: -0.02, scaleMul: 1.04, pitch: 0.0 },
  crown:            { footprintX: 0.22, footprintZ: 0.22, yOffset:  0.008, zOffset:  0.00, scaleMul: 1.06, pitch: 0.0 },
  baseball_cap:     { footprintX: 0.25, footprintZ: 0.32, yOffset:  0.016, zOffset: -0.04, scaleMul: 1.04, pitch: -0.08 },
  top_hat:          { footprintX: 0.36, footprintZ: 0.36, yOffset:  0.018, zOffset: -0.02, scaleMul: 0.96, pitch: -0.02 },
  cowboy_hat:       { footprintX: 0.38, footprintZ: 0.40, yOffset:  0.024, zOffset: -0.02, scaleMul: 0.96, pitch: -0.04 },
  wizard_hat:       { footprintX: 0.38, footprintZ: 0.38, yOffset:  0.022, zOffset: -0.03, scaleMul: 0.96, pitch: -0.03 },
  sombrero:         { footprintX: 0.44, footprintZ: 0.44, yOffset:  0.030, zOffset: -0.02, scaleMul: 0.92, pitch: -0.02 },
  mohawk:           { footprintX: 0.08, footprintZ: 0.34, yOffset:  0.002, zOffset: -0.02, scaleMul: 1.04, pitch: 0.0 },
  devil_horns:      { footprintX: 0.22, footprintZ: 0.12, yOffset:  0.006, zOffset:  0.04, scaleMul: 1.08, pitch: 0.0 },
  party_hat:        { footprintX: 0.21, footprintZ: 0.21, yOffset:  0.010, zOffset:  0.00, scaleMul: 1.02, pitch: 0.0 },
  police_siren:     { footprintX: 0.38, footprintZ: 0.10, yOffset:  0.012, zOffset:  0.02, scaleMul: 0.98, pitch: 0.0 },
  fez_hat:          { footprintX: 0.24, footprintZ: 0.24, yOffset:  0.010, zOffset:  0.00, scaleMul: 1.04, pitch: 0.0 },
  shemagh_agal:     { footprintX: 0.28, footprintZ: 0.32, yOffset:  0.022, zOffset:  0.02, scaleMul: 1.00, pitch: -0.03 },
  cat_ears:         { footprintX: 0.27, footprintZ: 0.08, yOffset:  0.008, zOffset:  0.04, scaleMul: 1.06, pitch: 0.0 },
  shark_fin:        { footprintX: 0.08, footprintZ: 0.28, yOffset: -0.006, zOffset: -0.03, scaleMul: 1.08, pitch: 0.0 },
  chef_hat:         { footprintX: 0.22, footprintZ: 0.22, yOffset:  0.010, zOffset:  0.00, scaleMul: 1.02, pitch: 0.0 },
  pirate_hat:       { footprintX: 0.36, footprintZ: 0.22, yOffset:  0.020, zOffset:  0.00, scaleMul: 0.96, pitch: -0.02 },
  royal_turban:     { footprintX: 0.26, footprintZ: 0.26, yOffset:  0.014, zOffset:  0.00, scaleMul: 1.02, pitch: 0.0 },
  astronaut_helmet: { footprintX: 0.26, footprintZ: 0.26, yOffset:  0.008, zOffset:  0.00, scaleMul: 0.98, pitch: 0.0 },
  samurai_helmet:   { footprintX: 0.34, footprintZ: 0.34, yOffset:  0.024, zOffset:  0.02, scaleMul: 0.98, pitch: -0.04 },
  flame_crown:      { footprintX: 0.23, footprintZ: 0.23, yOffset:  0.008, zOffset:  0.00, scaleMul: 1.06, pitch: 0.0 },
};

export interface RoofTopperSystem {
  root: THREE.Group;
  groups: Record<Exclude<TopperStyleId, 'none'>, THREE.Group>;
  propellerRotor: THREE.Group;
  haloRing: THREE.Group;
  setStyle: (style: TopperStyleId) => void;
}

export function createRoofTopperSystem(
  mats: CarPartMaterials,
  disposables: Array<{ dispose: () => void }>,
  shadowCasters: THREE.Mesh[],
  castShadow: boolean
): RoofTopperSystem {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.94,
      roughness: 0.16,
      emissive: 0x78350f,
      emissiveIntensity: 0.25,
    })
  );
  const ivoryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.12,
      roughness: 0.34,
    })
  );

  const root = new THREE.Group();

  // 1. Turbo F1 Airbox Dorsal Fin
  const turboFinGrp = new THREE.Group();
  turboFinGrp.visible = false;
  const finBaseGeo = trackGeo(createBeveledRectGeo(0.28, 0.07, 0.66, 0.018));
  const finScoopGeo = trackGeo(createBeveledRectGeo(0.22, 0.17, 0.44, 0.025));
  const finBladeGeo = trackGeo(createBeveledRectGeo(0.036, 0.24, 0.54, 0.01));
  const finLipGeo = trackGeo(createBeveledRectGeo(0.24, 0.17, 0.04, 0.01));
  const finHoleGeo = trackGeo(createBeveledRectGeo(0.16, 0.11, 0.05, 0.008));
  addPartMesh(turboFinGrp, finBaseGeo, mats.carbonMat, shadowCasters, castShadow, 0, 0.032, -0.02);
  addPartMesh(turboFinGrp, finScoopGeo, mats.paintMat, shadowCasters, castShadow, 0, 0.12, 0.02, 0.08, 0, 0, true);
  addPartMesh(turboFinGrp, finBladeGeo, mats.carbonMat, shadowCasters, castShadow, 0, 0.22, -0.14, -0.26, 0, 0, true);
  addPartMesh(turboFinGrp, finLipGeo, mats.stripeMat, shadowCasters, castShadow, 0, 0.14, 0.24);
  addPartMesh(turboFinGrp, finHoleGeo, mats.grilleMat, shadowCasters, castShadow, 0, 0.14, 0.255);
  root.add(turboFinGrp);

  // 2. Spinning Propeller Cap
  const propellerGrp = new THREE.Group();
  propellerGrp.visible = false;
  const capRingGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.045, 20));
  const capDomeGeo = trackGeo(new THREE.SphereGeometry(0.24, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52));
  const capMastGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.028, 0.11, 10));
  const bladeGeo = trackGeo(createBeveledRectGeo(0.46, 0.016, 0.078, 0.006));
  const spinnerGeo = trackGeo(new THREE.ConeGeometry(0.048, 0.075, 14));
  addPartMesh(propellerGrp, capRingGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, 0.02, 0);
  addPartMesh(propellerGrp, capDomeGeo, mats.stripeMat, shadowCasters, castShadow, 0, 0.035, 0, 0, 0, 0, true);
  addPartMesh(propellerGrp, capMastGeo, mats.chromeMat, shadowCasters, castShadow, 0, 0.27, 0);

  const propellerRotor = new THREE.Group();
  propellerRotor.position.set(0, 0.325, 0);
  addPartMesh(propellerRotor, bladeGeo, mats.headlightMat, shadowCasters, castShadow, 0.21, 0, 0, 0.24, 0, 0);
  addPartMesh(propellerRotor, bladeGeo, mats.headlightMat, shadowCasters, castShadow, -0.21, 0, 0, -0.24, 0, 0);
  addPartMesh(propellerRotor, spinnerGeo, goldMat, shadowCasters, castShadow, 0, 0.03, 0);
  propellerGrp.add(propellerRotor);
  root.add(propellerGrp);

  // 3. Sculpted Viking Helmet & Curved Horns
  const vikingGrp = new THREE.Group();
  vikingGrp.visible = false;
  const helmDomeGeo = trackGeo(new THREE.SphereGeometry(0.24, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.54));
  const helmBandGeo = trackGeo(new THREE.TorusGeometry(0.24, 0.026, 8, 22));
  helmBandGeo.rotateX(Math.PI / 2);
  const helmCrestGeo = trackGeo(createBeveledRectGeo(0.048, 0.06, 0.44, 0.015));
  const hornBaseGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.068, 0.12, 12));
  const hornMidGeo = trackGeo(new THREE.CylinderGeometry(0.038, 0.054, 0.18, 12));
  const hornTipGeo = trackGeo(new THREE.ConeGeometry(0.038, 0.19, 12));
  addPartMesh(vikingGrp, helmBandGeo, mats.chromeMat, shadowCasters, castShadow, 0, 0.026, 0);
  addPartMesh(vikingGrp, helmDomeGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, 0.02, 0, 0, 0, 0, true);
  addPartMesh(vikingGrp, helmCrestGeo, goldMat, shadowCasters, castShadow, 0, 0.25, 0);
  for (const s of [-1, 1]) {
    addPartMesh(vikingGrp, hornBaseGeo, mats.chromeMat, shadowCasters, castShadow, s * 0.22, 0.14, 0.01, 0, 0, s * -1.15);
    addPartMesh(vikingGrp, hornMidGeo, ivoryMat, shadowCasters, castShadow, s * 0.34, 0.22, 0.02, 0.08, 0, s * -0.62, true);
    addPartMesh(vikingGrp, hornTipGeo, ivoryMat, shadowCasters, castShadow, s * 0.40, 0.37, 0.04, 0.18, 0, s * -0.14, true);
  }
  root.add(vikingGrp);

  // 4. Floating Neon Angel Halo
  const haloGrp = new THREE.Group();
  haloGrp.visible = false;
  const emitterPuckGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.035, 16));
  const emitterRingGeo = trackGeo(new THREE.TorusGeometry(0.12, 0.016, 8, 20));
  emitterRingGeo.rotateX(Math.PI / 2);
  addPartMesh(haloGrp, emitterPuckGeo, mats.darkAlloyMat, shadowCasters, castShadow, 0, 0.018, 0);
  addPartMesh(haloGrp, emitterRingGeo, mats.headlightMat, shadowCasters, castShadow, 0, 0.036, 0);

  const haloRing = new THREE.Group();
  haloRing.position.set(0, 0.29, 0);
  const haloMainGeo = trackGeo(new THREE.TorusGeometry(0.29, 0.034, 12, 32));
  haloMainGeo.rotateX(Math.PI / 2);
  const haloCoreGeo = trackGeo(new THREE.TorusGeometry(0.29, 0.014, 8, 32));
  haloCoreGeo.rotateX(Math.PI / 2);
  const haloOrbGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
  addPartMesh(haloRing, haloMainGeo, mats.headlightMat, shadowCasters, castShadow, 0, 0, 0);
  addPartMesh(haloRing, haloCoreGeo, mats.stripeMat, shadowCasters, castShadow, 0, 0.024, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addPartMesh(haloRing, haloOrbGeo, goldMat, shadowCasters, castShadow, Math.cos(a) * 0.29, 0, Math.sin(a) * 0.29);
  }
  haloGrp.add(haloRing);
  root.add(haloGrp);

  // 5. Royal Champion Crown
  const crownGrp = new THREE.Group();
  crownGrp.visible = false;
  const crownBaseGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.11, 18));
  const crownCushionGeo = trackGeo(new THREE.SphereGeometry(0.20, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const crownSpikeGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.21, 6));
  const crownOrbGeo = trackGeo(new THREE.SphereGeometry(0.028, 10, 10));
  const crownGemGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
  addPartMesh(crownGrp, crownBaseGeo, goldMat, shadowCasters, castShadow, 0, 0.055, 0, 0, 0, 0, true);
  addPartMesh(crownGrp, crownCushionGeo, mats.stripeMat, shadowCasters, castShadow, 0, 0.055, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = Math.cos(a) * 0.215;
    const rz = Math.sin(a) * 0.215;
    const tiltX = Math.sin(a) * 0.18;
    const tiltZ = -Math.cos(a) * 0.18;
    addPartMesh(crownGrp, crownSpikeGeo, goldMat, shadowCasters, castShadow, rx, 0.19, rz, tiltX, 0, tiltZ, true);
    addPartMesh(crownGrp, crownOrbGeo, goldMat, shadowCasters, castShadow, rx * 1.12, 0.295, rz * 1.12);
    addPartMesh(
      crownGrp,
      crownGemGeo,
      i % 2 === 0 ? mats.headlightMat : mats.brakeLightMat,
      shadowCasters,
      castShadow,
      Math.cos(a) * 0.235,
      0.068,
      Math.sin(a) * 0.235
    );
  }
  root.add(crownGrp);

  // 6. Sport Baseball Cap (polished with curved visor, front crest & side stripe)
  const baseballCapGrp = new THREE.Group();
  baseballCapGrp.visible = false;
  const bCapRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.48, metalness: 0.1 }));
  const bCapBrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.16 }));
  const bCapTrimGeo = trackGeo(new THREE.TorusGeometry(0.258, 0.018, 6, 20));
  bCapTrimGeo.rotateX(Math.PI / 2);
  addPartMesh(baseballCapGrp, trackGeo(new THREE.SphereGeometry(0.265, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54)), bCapRedMat, shadowCasters, castShadow, 0, 0.008, -0.02);
  addPartMesh(baseballCapGrp, bCapTrimGeo, bCapBrimMat, shadowCasters, castShadow, 0, 0.02, -0.02);
  const bVisorGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.25, 0.024, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84));
  const bvp = bVisorGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bvp.count; i++) {
    const vx = bvp.getX(i);
    bvp.setY(i, bvp.getY(i) - vx * vx * 0.55);
  }
  bVisorGeo.computeVertexNormals();
  addPartMesh(baseballCapGrp, bVisorGeo, bCapBrimMat, shadowCasters, castShadow, 0, 0.026, 0.18, 0.12, 0, 0);
  addPartMesh(baseballCapGrp, trackGeo(createBeveledRectGeo(0.14, 0.09, 0.024, 0.008)), ivoryMat, shadowCasters, castShadow, 0, 0.125, 0.225, -0.32, 0, 0);
  addPartMesh(baseballCapGrp, trackGeo(new THREE.OctahedronGeometry(0.028, 0)), goldMat, shadowCasters, castShadow, 0, 0.128, 0.238);
  addPartMesh(baseballCapGrp, trackGeo(new THREE.SphereGeometry(0.036, 8, 6)), ivoryMat, shadowCasters, castShadow, 0, 0.275, -0.02);
  root.add(baseballCapGrp);

  // 7. Gentleman Top Hat (curved brim, satin ribbon & gold buckle)
  const topHatGrp = new THREE.Group();
  topHatGrp.visible = false;
  const feltDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.08 }));
  const ribbonRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.22 }));
  const thBrimGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.39, 0.028, 20));
  const thp = thBrimGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < thp.count; i++) {
    const tx = thp.getX(i);
    thp.setY(i, thp.getY(i) + tx * tx * 0.38);
  }
  thBrimGeo.computeVertexNormals();
  addPartMesh(topHatGrp, thBrimGeo, feltDarkMat, shadowCasters, castShadow, 0, 0.018, 0);
  const thEdgeGeo = trackGeo(new THREE.TorusGeometry(0.38, 0.014, 6, 20));
  thEdgeGeo.rotateX(Math.PI / 2);
  addPartMesh(topHatGrp, thEdgeGeo, goldMat, shadowCasters, castShadow, 0, 0.024, 0);
  addPartMesh(topHatGrp, trackGeo(new THREE.CylinderGeometry(0.255, 0.215, 0.40, 20)), feltDarkMat, shadowCasters, castShadow, 0, 0.218, 0);
  addPartMesh(topHatGrp, trackGeo(new THREE.CylinderGeometry(0.23, 0.224, 0.075, 20)), ribbonRedMat, shadowCasters, castShadow, 0, 0.072, 0);
  addPartMesh(topHatGrp, trackGeo(createBeveledRectGeo(0.095, 0.068, 0.026, 0.008)), goldMat, shadowCasters, castShadow, 0, 0.072, 0.225);
  addPartMesh(topHatGrp, trackGeo(new THREE.BoxGeometry(0.052, 0.036, 0.032)), feltDarkMat, shadowCasters, castShadow, 0, 0.072, 0.226);
  root.add(topHatGrp);

  // 8. Western Cowboy Hat (pinched crown crease, double braided band & star buckle)
  const cowboyGrp = new THREE.Group();
  cowboyGrp.visible = false;
  const leatherMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.62, metalness: 0.08 }));
  const bandMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.46, metalness: 0.16 }));
  const brimGeo = trackGeo(new THREE.CylinderGeometry(0.44, 0.44, 0.028, 20));
  const bp = brimGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bp.count; i++) {
    const bx = bp.getX(i);
    const bz = bp.getZ(i);
    bp.setY(i, bp.getY(i) + bx * bx * 0.72 - bz * bz * 0.14);
  }
  brimGeo.computeVertexNormals();
  addPartMesh(cowboyGrp, brimGeo, leatherMat, shadowCasters, castShadow, 0, 0.026, 0);
  addPartMesh(cowboyGrp, trackGeo(new THREE.CylinderGeometry(0.185, 0.23, 0.25, 16)), leatherMat, shadowCasters, castShadow, 0, 0.145, 0);
  for (const s of [-1, 1]) {
    addPartMesh(cowboyGrp, trackGeo(new THREE.SphereGeometry(0.115, 10, 8)), leatherMat, shadowCasters, castShadow, s * 0.075, 0.245, 0);
  }
  addPartMesh(cowboyGrp, trackGeo(new THREE.CylinderGeometry(0.232, 0.232, 0.054, 16)), bandMat, shadowCasters, castShadow, 0, 0.064, 0);
  const cbCordGeo = trackGeo(new THREE.TorusGeometry(0.234, 0.011, 6, 18));
  cbCordGeo.rotateX(Math.PI / 2);
  addPartMesh(cowboyGrp, cbCordGeo, goldMat, shadowCasters, castShadow, 0, 0.09, 0);
  addPartMesh(cowboyGrp, trackGeo(createBeveledRectGeo(0.095, 0.066, 0.032, 0.008)), goldMat, shadowCasters, castShadow, 0, 0.064, 0.228);
  root.add(cowboyGrp);

  // 9. Mystic Wizard Hat (curved starry cone, crescent & gold trim)
  const wizardGrp = new THREE.Group();
  wizardGrp.visible = false;
  const wizMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.48, metalness: 0.22 }));
  const wizGlowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.3 }));
  addPartMesh(wizardGrp, trackGeo(new THREE.CylinderGeometry(0.41, 0.43, 0.03, 20)), wizMat, shadowCasters, castShadow, 0, 0.016, 0);
  const wizRimGeo = trackGeo(new THREE.TorusGeometry(0.415, 0.016, 6, 20));
  wizRimGeo.rotateX(Math.PI / 2);
  addPartMesh(wizardGrp, wizRimGeo, goldMat, shadowCasters, castShadow, 0, 0.024, 0);
  addPartMesh(wizardGrp, trackGeo(new THREE.ConeGeometry(0.235, 0.46, 16)), wizMat, shadowCasters, castShadow, 0, 0.225, -0.02, -0.18, 0, 0.08);
  addPartMesh(wizardGrp, trackGeo(new THREE.ConeGeometry(0.098, 0.26, 12)), wizMat, shadowCasters, castShadow, 0.045, 0.46, -0.11, -0.48, 0, 0.24);
  addPartMesh(wizardGrp, trackGeo(new THREE.CylinderGeometry(0.236, 0.236, 0.058, 16)), goldMat, shadowCasters, castShadow, 0, 0.058, 0);
  addPartMesh(wizardGrp, trackGeo(new THREE.OctahedronGeometry(0.048, 0)), wizGlowMat, shadowCasters, castShadow, 0, 0.24, 0.16);
  addPartMesh(wizardGrp, trackGeo(new THREE.OctahedronGeometry(0.032, 0)), goldMat, shadowCasters, castShadow, 0.14, 0.19, 0.09);
  addPartMesh(wizardGrp, trackGeo(new THREE.OctahedronGeometry(0.03, 0)), goldMat, shadowCasters, castShadow, -0.14, 0.29, 0.04);
  addPartMesh(wizardGrp, trackGeo(new THREE.SphereGeometry(0.036, 8, 8)), wizGlowMat, shadowCasters, castShadow, 0.08, 0.56, -0.19);
  root.add(wizardGrp);

  // 10. Fiesta Sombrero (woven rings + dangling pom-poms)
  const sombreroGrp = new THREE.Group();
  sombreroGrp.visible = false;
  const strawMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.68, metalness: 0.06 }));
  const fiestaGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.48, metalness: 0.1 }));
  const somBrimGeo = trackGeo(new THREE.CylinderGeometry(0.50, 0.45, 0.038, 20));
  addPartMesh(sombreroGrp, somBrimGeo, strawMat, shadowCasters, castShadow, 0, 0.034, 0);
  addPartMesh(sombreroGrp, trackGeo(new THREE.TorusGeometry(0.485, 0.028, 7, 20)), ribbonRedMat, shadowCasters, castShadow, 0, 0.054, 0, Math.PI / 2, 0, 0);
  addPartMesh(sombreroGrp, trackGeo(new THREE.TorusGeometry(0.35, 0.016, 6, 20)), fiestaGreenMat, shadowCasters, castShadow, 0, 0.056, 0, Math.PI / 2, 0, 0);
  addPartMesh(sombreroGrp, trackGeo(new THREE.ConeGeometry(0.22, 0.36, 16)), strawMat, shadowCasters, castShadow, 0, 0.20, 0);
  addPartMesh(sombreroGrp, trackGeo(new THREE.CylinderGeometry(0.205, 0.22, 0.06, 16)), fiestaGreenMat, shadowCasters, castShadow, 0, 0.078, 0);
  addPartMesh(sombreroGrp, trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.04, 14)), ribbonRedMat, shadowCasters, castShadow, 0, 0.195, 0);
  const pomGeo = trackGeo(new THREE.SphereGeometry(0.032, 7, 6));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addPartMesh(sombreroGrp, pomGeo, i % 2 === 0 ? ivoryMat : goldMat, shadowCasters, castShadow, Math.cos(a) * 0.47, 0.012, Math.sin(a) * 0.47);
  }
  root.add(sombreroGrp);

  // 11. Punk Neon Mohawk (layered dual-tone spikes + studded rail)
  const mohawkGrp = new THREE.Group();
  mohawkGrp.visible = false;
  const mohawkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0x831843, emissiveIntensity: 0.42, roughness: 0.32, metalness: 0.18 }));
  const spikeMohawkGeo = trackGeo(new THREE.ConeGeometry(0.06, 0.31, 6));
  for (let i = 0; i < 6; i++) {
    const zPos = 0.29 - i * 0.116;
    const hScale = i === 1 || i === 2 ? 1.24 : i === 5 ? 0.8 : 1.02;
    const m = addPartMesh(mohawkGrp, spikeMohawkGeo, mohawkMat, shadowCasters, castShadow, 0, 0.145 * hScale, zPos, -0.22 - i * 0.04, 0, 0);
    m.scale.set(0.68, hScale, 1.05);
  }
  addPartMesh(mohawkGrp, trackGeo(createBeveledRectGeo(0.11, 0.038, 0.74, 0.009)), mats.darkAlloyMat, shadowCasters, castShadow, 0, 0.019, 0);
  const studGeo = trackGeo(new THREE.ConeGeometry(0.016, 0.025, 5));
  for (let i = 0; i < 5; i++) {
    const zPos = 0.24 - i * 0.12;
    addPartMesh(mohawkGrp, studGeo, mats.chromeMat, shadowCasters, castShadow, 0.058, 0.028, zPos, 0, 0, -Math.PI * 0.45);
    addPartMesh(mohawkGrp, studGeo, mats.chromeMat, shadowCasters, castShadow, -0.058, 0.028, zPos, 0, 0, Math.PI * 0.45);
  }
  root.add(mohawkGrp);

  // 12. Fiery Devil Horns (dark alloy collars + glowing curved horns)
  const devilGrp = new THREE.Group();
  devilGrp.visible = false;
  const devilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.58, roughness: 0.24, metalness: 0.28 }));
  const dCollarGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.105, 0.042, 12));
  const dBaseGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.078, 0.15, 12));
  const dTipGeo = trackGeo(new THREE.ConeGeometry(0.056, 0.27, 12));
  for (const s of [-1, 1]) {
    addPartMesh(devilGrp, dCollarGeo, mats.darkAlloyMat, shadowCasters, castShadow, s * 0.17, 0.02, 0.02);
    addPartMesh(devilGrp, dBaseGeo, devilMat, shadowCasters, castShadow, s * 0.19, 0.075, 0.02, -0.18, 0, s * -0.45);
    addPartMesh(devilGrp, dTipGeo, devilMat, shadowCasters, castShadow, s * 0.265, 0.24, -0.025, -0.35, 0, s * -0.1);
  }
  root.add(devilGrp);

  // 13. Birthday Party Hat (striped festive cone + gold pom-pom rim)
  const partyGrp = new THREE.Group();
  partyGrp.visible = false;
  const partyCyanMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.32, metalness: 0.2 }));
  addPartMesh(partyGrp, trackGeo(new THREE.ConeGeometry(0.215, 0.45, 16)), partyCyanMat, shadowCasters, castShadow, 0, 0.225, 0);
  addPartMesh(partyGrp, trackGeo(new THREE.TorusGeometry(0.21, 0.028, 7, 18)), goldMat, shadowCasters, castShadow, 0, 0.026, 0, Math.PI / 2, 0, 0);
  addPartMesh(partyGrp, trackGeo(new THREE.TorusGeometry(0.145, 0.018, 6, 16)), mohawkMat, shadowCasters, castShadow, 0, 0.155, 0, Math.PI / 2, 0, 0);
  addPartMesh(partyGrp, trackGeo(new THREE.TorusGeometry(0.088, 0.016, 6, 14)), goldMat, shadowCasters, castShadow, 0, 0.285, 0, Math.PI / 2, 0, 0);
  addPartMesh(partyGrp, trackGeo(new THREE.SphereGeometry(0.068, 10, 8)), mohawkMat, shadowCasters, castShadow, 0, 0.46, 0);
  root.add(partyGrp);

  // 14. Glowing Police Siren Lightbar (chrome end-caps + mounting feet)
  const policeGrp = new THREE.Group();
  policeGrp.visible = false;
  const sirenRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.65, roughness: 0.15, metalness: 0.1 }));
  const sirenBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.65, roughness: 0.15, metalness: 0.1 }));
  addPartMesh(policeGrp, trackGeo(createBeveledRectGeo(0.82, 0.048, 0.20, 0.01)), mats.darkAlloyMat, shadowCasters, castShadow, 0, 0.036, 0);
  for (const s of [-1, 1]) {
    addPartMesh(policeGrp, trackGeo(createBeveledRectGeo(0.08, 0.032, 0.18, 0.006)), mats.chromeMat, shadowCasters, castShadow, s * 0.34, 0.014, 0);
    addPartMesh(policeGrp, trackGeo(createBeveledRectGeo(0.042, 0.115, 0.175, 0.01)), mats.chromeMat, shadowCasters, castShadow, s * 0.39, 0.105, 0);
  }
  addPartMesh(policeGrp, trackGeo(createBeveledRectGeo(0.15, 0.115, 0.175, 0.01)), ivoryMat, shadowCasters, castShadow, 0, 0.105, 0);
  addPartMesh(policeGrp, trackGeo(createBeveledRectGeo(0.29, 0.115, 0.175, 0.016)), sirenRedMat, shadowCasters, castShadow, -0.225, 0.105, 0);
  addPartMesh(policeGrp, trackGeo(createBeveledRectGeo(0.29, 0.115, 0.175, 0.016)), sirenBlueMat, shadowCasters, castShadow, 0.225, 0.105, 0);
  root.add(policeGrp);

  // 15. Classic Eastern Fez (طربوش - gold cord + thicker tassel)
  const fezGrp = new THREE.Group();
  fezGrp.visible = false;
  const fezMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.56, metalness: 0.08 }));
  addPartMesh(fezGrp, trackGeo(new THREE.CylinderGeometry(0.19, 0.245, 0.30, 18)), fezMat, shadowCasters, castShadow, 0, 0.15, 0);
  const fezRimGeo = trackGeo(new THREE.TorusGeometry(0.244, 0.014, 6, 18));
  fezRimGeo.rotateX(Math.PI / 2);
  addPartMesh(fezGrp, fezRimGeo, goldMat, shadowCasters, castShadow, 0, 0.018, 0);
  addPartMesh(fezGrp, trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.20, 6)), goldMat, shadowCasters, castShadow, 0.095, 0.30, 0, 0, 0, Math.PI * 0.48);
  addPartMesh(fezGrp, trackGeo(new THREE.CylinderGeometry(0.022, 0.042, 0.22, 8)), feltDarkMat, shadowCasters, castShadow, 0.22, 0.19, 0, 0, 0, -0.22);
  addPartMesh(fezGrp, trackGeo(new THREE.SphereGeometry(0.034, 8, 6)), goldMat, shadowCasters, castShadow, 0, 0.305, 0);
  root.add(fezGrp);

  // 16. Traditional Arab Shemagh & Agal (شماغ وعقال - draped cloth + gold accent + twin cords)
  const shemaghGrp = new THREE.Group();
  shemaghGrp.visible = false;
  addPartMesh(shemaghGrp, trackGeo(new THREE.SphereGeometry(0.265, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)), ivoryMat, shadowCasters, castShadow, 0, 0.02, 0);
  addPartMesh(shemaghGrp, trackGeo(new THREE.CylinderGeometry(0.275, 0.37, 0.15, 16, 1, false, Math.PI * 0.55, Math.PI * 0.9)), ribbonRedMat, shadowCasters, castShadow, 0, 0.068, -0.05);
  addPartMesh(shemaghGrp, trackGeo(new THREE.CylinderGeometry(0.268, 0.35, 0.055, 16, 1, false, Math.PI * 0.58, Math.PI * 0.84)), ivoryMat, shadowCasters, castShadow, 0, 0.09, -0.055);
  const agal1 = trackGeo(new THREE.TorusGeometry(0.245, 0.032, 8, 22));
  agal1.rotateX(Math.PI / 2);
  addPartMesh(shemaghGrp, agal1, feltDarkMat, shadowCasters, castShadow, 0, 0.15, 0);
  addPartMesh(shemaghGrp, agal1, feltDarkMat, shadowCasters, castShadow, 0, 0.205, 0);
  for (const s of [-1, 1]) {
    addPartMesh(shemaghGrp, trackGeo(new THREE.CylinderGeometry(0.015, 0.022, 0.18, 6)), feltDarkMat, shadowCasters, castShadow, s * 0.055, 0.11, -0.29, 0.42, 0, s * 0.12);
    addPartMesh(shemaghGrp, trackGeo(new THREE.SphereGeometry(0.022, 6, 6)), goldMat, shadowCasters, castShadow, s * 0.07, 0.035, -0.34);
  }
  root.add(shemaghGrp);

  // 17. Neon Cat Ears (أذني قطط نيون)
  const catEarsGrp = new THREE.Group();
  catEarsGrp.visible = false;
  const catInnerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.75, roughness: 0.25, metalness: 0.15 }));
  const catBandGeo = trackGeo(new THREE.TorusGeometry(0.28, 0.026, 8, 20, Math.PI));
  addPartMesh(catEarsGrp, catBandGeo, feltDarkMat, shadowCasters, castShadow, 0, 0.01, 0);
  const earOuterGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.27, 4));
  const earInnerGeo = trackGeo(new THREE.ConeGeometry(0.068, 0.18, 4));
  for (const s of [-1, 1]) {
    const eo = addPartMesh(catEarsGrp, earOuterGeo, feltDarkMat, shadowCasters, castShadow, s * 0.20, 0.27, 0, 0.08, s * 0.22, s * -0.28);
    eo.scale.set(1.05, 1, 0.52);
    const ei = addPartMesh(catEarsGrp, earInnerGeo, catInnerMat, shadowCasters, castShadow, s * 0.20, 0.255, 0.028, 0.08, s * 0.22, s * -0.28);
    ei.scale.set(1.0, 1, 0.35);
  }
  root.add(catEarsGrp);

  // 18. Shark Fin (زعنفة القرش)
  const sharkFinGrp = new THREE.Group();
  sharkFinGrp.visible = false;
  const sharkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.35 }));
  const sharkLightMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.25 }));
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.quadraticCurveTo(0.12, 0.24, -0.18, 0.46);
  finShape.quadraticCurveTo(-0.08, 0.22, -0.34, 0);
  finShape.closePath();
  const sharkGeo = trackGeo(new THREE.ExtrudeGeometry(finShape, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.014, bevelSegments: 2 }));
  sharkGeo.translate(0.14, 0, -0.0275);
  sharkGeo.rotateY(Math.PI / 2);
  addPartMesh(sharkFinGrp, sharkGeo, sharkMat, shadowCasters, castShadow, 0, 0.01, 0.05);
  addPartMesh(sharkFinGrp, trackGeo(createBeveledRectGeo(0.12, 0.026, 0.56, 0.01)), sharkLightMat, shadowCasters, castShadow, 0, 0.012, -0.02);
  root.add(sharkFinGrp);

  // 19. Master Chef Hat (قبعة الشيف)
  const chefHatGrp = new THREE.Group();
  chefHatGrp.visible = false;
  const chefWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78, metalness: 0.02 }));
  addPartMesh(chefHatGrp, trackGeo(new THREE.CylinderGeometry(0.24, 0.22, 0.16, 18)), chefWhiteMat, shadowCasters, castShadow, 0, 0.08, 0);
  addPartMesh(chefHatGrp, trackGeo(new THREE.CylinderGeometry(0.225, 0.225, 0.032, 18)), ribbonRedMat, shadowCasters, castShadow, 0, 0.028, 0);
  addPartMesh(chefHatGrp, trackGeo(new THREE.SphereGeometry(0.21, 14, 12)), chefWhiteMat, shadowCasters, castShadow, 0, 0.28, 0);
  const puffGeo = trackGeo(new THREE.SphereGeometry(0.135, 10, 10));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPartMesh(chefHatGrp, puffGeo, chefWhiteMat, shadowCasters, castShadow, Math.cos(a) * 0.165, 0.255, Math.sin(a) * 0.165);
  }
  root.add(chefHatGrp);

  // 20. Pirate Captain Hat (قبعة القبطان)
  const pirateHatGrp = new THREE.Group();
  pirateHatGrp.visible = false;
  const pirateBaseGeo = trackGeo(new THREE.SphereGeometry(0.23, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55));
  addPartMesh(pirateHatGrp, pirateBaseGeo, feltDarkMat, shadowCasters, castShadow, 0, 0.02, 0);
  const bicornFront = trackGeo(createBeveledRectGeo(0.74, 0.24, 0.055, 0.02));
  addPartMesh(pirateHatGrp, bicornFront, feltDarkMat, shadowCasters, castShadow, 0, 0.145, 0.15, -0.22, 0, 0);
  addPartMesh(pirateHatGrp, bicornFront, feltDarkMat, shadowCasters, castShadow, 0, 0.135, -0.15, 0.22, 0, 0);
  addPartMesh(pirateHatGrp, trackGeo(createBeveledRectGeo(0.76, 0.036, 0.068, 0.01)), goldMat, shadowCasters, castShadow, 0, 0.265, 0.125, -0.22, 0, 0);
  // Skull & crossbones emblem
  addPartMesh(pirateHatGrp, trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), ivoryMat, shadowCasters, castShadow, 0, 0.155, 0.195);
  addPartMesh(pirateHatGrp, trackGeo(new THREE.BoxGeometry(0.15, 0.02, 0.02)), ivoryMat, shadowCasters, castShadow, 0, 0.12, 0.19, 0, 0, 0.5);
  addPartMesh(pirateHatGrp, trackGeo(new THREE.BoxGeometry(0.15, 0.02, 0.02)), ivoryMat, shadowCasters, castShadow, 0, 0.12, 0.19, 0, 0, -0.5);
  root.add(pirateHatGrp);

  // 21. Royal Turban (عمامة ملكية)
  const royalTurbanGrp = new THREE.Group();
  royalTurbanGrp.visible = false;
  const turbanSilkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4, metalness: 0.22 }));
  const emeraldGemMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.75, roughness: 0.15, metalness: 0.35 }));
  addPartMesh(royalTurbanGrp, trackGeo(new THREE.SphereGeometry(0.26, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)), turbanSilkMat, shadowCasters, castShadow, 0, 0.06, 0);
  for (let i = 0; i < 3; i++) {
    const fold = trackGeo(new THREE.TorusGeometry(0.25 - i * 0.022, 0.068, 8, 20));
    fold.rotateX(Math.PI / 2);
    addPartMesh(royalTurbanGrp, fold, i === 1 ? ivoryMat : turbanSilkMat, shadowCasters, castShadow, 0, 0.075 + i * 0.078, 0, (i - 1) * 0.14, 0, i % 2 === 0 ? 0.12 : -0.12);
  }
  addPartMesh(royalTurbanGrp, trackGeo(new THREE.CylinderGeometry(0.06, 0.05, 0.032, 10)), goldMat, shadowCasters, castShadow, 0, 0.19, 0.275, Math.PI / 2, 0, 0);
  addPartMesh(royalTurbanGrp, trackGeo(new THREE.OctahedronGeometry(0.048, 0)), emeraldGemMat, shadowCasters, castShadow, 0, 0.19, 0.295);
  const plume = addPartMesh(royalTurbanGrp, trackGeo(new THREE.ConeGeometry(0.055, 0.24, 6)), ivoryMat, shadowCasters, castShadow, 0, 0.34, 0.24, -0.28, 0, 0);
  plume.scale.set(0.45, 1, 1);
  root.add(royalTurbanGrp);

  // 22. Astronaut Helmet (خوذة رائد الفضاء)
  const astroGrp = new THREE.Group();
  astroGrp.visible = false;
  const visorGoldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.28, metalness: 0.96, roughness: 0.08 }));
  addPartMesh(astroGrp, trackGeo(new THREE.CylinderGeometry(0.24, 0.27, 0.065, 18)), mats.darkAlloyMat, shadowCasters, castShadow, 0, 0.032, 0);
  addPartMesh(astroGrp, trackGeo(new THREE.SphereGeometry(0.265, 18, 14)), ivoryMat, shadowCasters, castShadow, 0, 0.24, -0.01);
  addPartMesh(astroGrp, trackGeo(new THREE.SphereGeometry(0.238, 16, 12, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.22, Math.PI * 0.56)), visorGoldMat, shadowCasters, castShadow, 0, 0.24, 0.055, 0, Math.PI * 0.5, 0);
  // Side comm pods & mini antenna
  for (const s of [-1, 1]) {
    addPartMesh(astroGrp, trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.055, 10)), mats.darkAlloyMat, shadowCasters, castShadow, s * 0.265, 0.24, -0.02, 0, 0, Math.PI / 2);
  }
  addPartMesh(astroGrp, trackGeo(new THREE.CylinderGeometry(0.012, 0.016, 0.19, 6)), mats.chromeMat, shadowCasters, castShadow, 0.275, 0.36, -0.02);
  addPartMesh(astroGrp, trackGeo(new THREE.SphereGeometry(0.026, 8, 6)), sirenRedMat, shadowCasters, castShadow, 0.275, 0.46, -0.02);
  root.add(astroGrp);

  // 23. Samurai Kabuto Helmet (خوذة الساموراي)
  const samuraiGrp = new THREE.Group();
  samuraiGrp.visible = false;
  const kabutoMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.72 }));
  const lacquerRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.26, metalness: 0.42 }));
  addPartMesh(samuraiGrp, trackGeo(new THREE.SphereGeometry(0.255, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)), kabutoMat, shadowCasters, castShadow, 0, 0.06, 0);
  // Layered neck guard (shikoro)
  addPartMesh(samuraiGrp, trackGeo(new THREE.CylinderGeometry(0.26, 0.36, 0.08, 16, 1, false, Math.PI * 0.45, Math.PI * 1.1)), lacquerRedMat, shadowCasters, castShadow, 0, 0.085, -0.02);
  addPartMesh(samuraiGrp, trackGeo(new THREE.CylinderGeometry(0.30, 0.41, 0.065, 16, 1, false, Math.PI * 0.45, Math.PI * 1.1)), kabutoMat, shadowCasters, castShadow, 0, 0.036, -0.03);
  // Front visor (mabizashi)
  addPartMesh(samuraiGrp, trackGeo(createBeveledRectGeo(0.36, 0.028, 0.14, 0.008)), lacquerRedMat, shadowCasters, castShadow, 0, 0.085, 0.24, 0.26, 0, 0);
  // Iconic golden crescent horns (kuwagata)
  addPartMesh(samuraiGrp, trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.032, 12)), goldMat, shadowCasters, castShadow, 0, 0.20, 0.245, Math.PI / 2, 0, 0);
  for (const s of [-1, 1]) {
    addPartMesh(samuraiGrp, trackGeo(createBeveledRectGeo(0.065, 0.28, 0.02, 0.006)), goldMat, shadowCasters, castShadow, s * 0.14, 0.30, 0.23, -0.1, 0, s * -0.58);
    addPartMesh(samuraiGrp, trackGeo(new THREE.ConeGeometry(0.036, 0.20, 5)), goldMat, shadowCasters, castShadow, s * 0.255, 0.45, 0.21, -0.1, 0, s * -0.22);
  }
  root.add(samuraiGrp);

  // 24. Legendary Flame Crown (تاج اللهب الأسطوري)
  const flameCrownGrp = new THREE.Group();
  flameCrownGrp.visible = false;
  const flameOuterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.35, roughness: 0.2, metalness: 0.15 }));
  const flameCoreMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.65, roughness: 0.15, metalness: 0.1 }));
  addPartMesh(flameCrownGrp, trackGeo(new THREE.CylinderGeometry(0.25, 0.22, 0.085, 18)), mats.darkAlloyMat, shadowCasters, castShadow, 0, 0.042, 0);
  const fcRing = trackGeo(new THREE.TorusGeometry(0.245, 0.02, 8, 22));
  fcRing.rotateX(Math.PI / 2);
  addPartMesh(flameCrownGrp, fcRing, goldMat, shadowCasters, castShadow, 0, 0.082, 0);
  const fOuterGeo = trackGeo(new THREE.ConeGeometry(0.072, 0.34, 6));
  const fInnerGeo = trackGeo(new THREE.ConeGeometry(0.044, 0.22, 6));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const h = i % 2 === 0 ? 1.18 : 0.85;
    const rx = Math.cos(a) * 0.21;
    const rz = Math.sin(a) * 0.21;
    const fo = addPartMesh(flameCrownGrp, fOuterGeo, flameOuterMat, shadowCasters, castShadow, rx, 0.09 + 0.15 * h, rz, Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22);
    fo.scale.set(1, h, 0.72);
    if (i % 2 === 0) {
      addPartMesh(flameCrownGrp, fInnerGeo, flameCoreMat, shadowCasters, castShadow, rx * 0.88, 0.18, rz * 0.88, Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12);
    }
  }
  addPartMesh(flameCrownGrp, trackGeo(new THREE.OctahedronGeometry(0.075, 0)), flameCoreMat, shadowCasters, castShadow, 0, 0.16, 0);
  root.add(flameCrownGrp);

  const rotorSkip = new Set<THREE.Object3D>([propellerRotor]);
  const haloSkip = new Set<THREE.Object3D>([haloRing]);
  mergeStaticGroupByMaterial(turboFinGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(propellerRotor, disposables, shadowCasters);
  mergeStaticGroupByMaterial(propellerGrp, disposables, shadowCasters, undefined, rotorSkip);
  mergeStaticGroupByMaterial(vikingGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(haloRing, disposables, shadowCasters);
  mergeStaticGroupByMaterial(haloGrp, disposables, shadowCasters, undefined, haloSkip);
  mergeStaticGroupByMaterial(crownGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(baseballCapGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(topHatGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(cowboyGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(wizardGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(sombreroGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(mohawkGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(devilGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(partyGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(policeGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(fezGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(shemaghGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(catEarsGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(sharkFinGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(chefHatGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(pirateHatGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(royalTurbanGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(astroGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(samuraiGrp, disposables, shadowCasters);
  mergeStaticGroupByMaterial(flameCrownGrp, disposables, shadowCasters);

  const groups: Record<Exclude<TopperStyleId, 'none'>, THREE.Group> = {
    turbo_fin: turboFinGrp,
    propeller: propellerGrp,
    viking_horns: vikingGrp,
    halo: haloGrp,
    crown: crownGrp,
    baseball_cap: baseballCapGrp,
    top_hat: topHatGrp,
    cowboy_hat: cowboyGrp,
    wizard_hat: wizardGrp,
    sombrero: sombreroGrp,
    mohawk: mohawkGrp,
    devil_horns: devilGrp,
    party_hat: partyGrp,
    police_siren: policeGrp,
    fez_hat: fezGrp,
    shemagh_agal: shemaghGrp,
    cat_ears: catEarsGrp,
    shark_fin: sharkFinGrp,
    chef_hat: chefHatGrp,
    pirate_hat: pirateHatGrp,
    royal_turban: royalTurbanGrp,
    astronaut_helmet: astroGrp,
    samurai_helmet: samuraiGrp,
    flame_crown: flameCrownGrp,
  };

  // Ground every single topper's exact lowest vertex to local y = 0 so no brim, visor,
  // pom-pom, neck guard, or collar hangs below the roof anchor plane.
  const normBox = new THREE.Box3();
  (Object.keys(groups) as Array<Exclude<TopperStyleId, 'none'>>).forEach((k) => {
    const grp = groups[k];
    const prevVis = grp.visible;
    grp.visible = true;
    grp.updateMatrixWorld(true);
    normBox.setFromObject(grp);
    if (Number.isFinite(normBox.min.y)) {
      grp.position.y -= normBox.min.y;
    }
    grp.visible = prevVis;
  });

  const setStyle = (style: TopperStyleId) => {
    root.visible = style !== 'none';
    (Object.keys(groups) as Array<Exclude<TopperStyleId, 'none'>>).forEach((k) => {
      groups[k].visible = k === style;
    });
  };

  return {
    root,
    groups,
    propellerRotor,
    haloRing,
    setStyle,
  };
}

export interface UnifiedTrimPartSpec {
  geo: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  color: THREE.Color;
  roughness: number;
  metalness: number;
  tag: number; // 0=static PBR, 1=accent, 2=headlight, 3=brakeLight, 4=reverseLight, 5=thruster, 6=carbon, 7=plate
  emissive?: number;
  map?: THREE.Texture | null;
  roughnessMap?: THREE.Texture | null;
  metalnessMap?: THREE.Texture | null;
  sampledColors?: Float32Array | null;
}

const _texSampleCache = new WeakMap<object, { data: Uint8ClampedArray; w: number; h: number } | null>();
const _tmpSampColor = new THREE.Color();

function getTexturePixelBuffer(
  tex: THREE.Texture | null | undefined
): { data: Uint8ClampedArray; w: number; h: number } | null {
  if (!tex || !tex.image || typeof document === 'undefined') return null;
  const imgObj = tex.image as object & {
    naturalWidth?: number;
    naturalHeight?: number;
    width?: number;
    height?: number;
  };
  const imgW = imgObj.naturalWidth || imgObj.width || 0;
  const imgH = imgObj.naturalHeight || imgObj.height || 0;
  if (imgW <= 0 || imgH <= 0) return null;

  let cached = _texSampleCache.get(imgObj);
  if (cached === undefined) {
    try {
      const sampleSize = 256;
      const c = document.createElement('canvas');
      c.width = sampleSize;
      c.height = sampleSize;
      const ctx = c.getContext('2d');
      if (!ctx) {
        _texSampleCache.set(imgObj, null);
        return null;
      }
      ctx.drawImage(imgObj as CanvasImageSource, 0, 0, sampleSize, sampleSize);
      const imgData = ctx.getImageData(0, 0, sampleSize, sampleSize);
      cached = { data: imgData.data, w: sampleSize, h: sampleSize };
      _texSampleCache.set(imgObj, cached);
    } catch {
      _texSampleCache.set(imgObj, null);
      return null;
    }
  }
  return cached ?? null;
}

export function sampleTextureColorsForGeo(
  geo: THREE.BufferGeometry,
  tex: THREE.Texture | null | undefined,
  tintColor: THREE.Color
): Float32Array | null {
  if (!tex) return null;
  const cached = getTexturePixelBuffer(tex);
  if (!cached) return null;

  const posAttr = geo.getAttribute('position');
  if (!posAttr) return null;
  const vCount = posAttr.count;
  const uvAttr = geo.getAttribute('uv');
  const out = new Float32Array(vCount * 3);
  const { data, w, h } = cached;
  const tr = tintColor.r;
  const tg = tintColor.g;
  const tb = tintColor.b;
  const flipY = tex.flipY;

  for (let i = 0; i < vCount; i++) {
    const uRaw = uvAttr ? uvAttr.getX(i) : 0.5;
    const vRaw = uvAttr ? uvAttr.getY(i) : 0.5;
    const u = ((uRaw % 1) + 1) % 1;
    const v = ((vRaw % 1) + 1) % 1;
    const vSample = flipY ? 1 - v : v;
    const px = Math.min(w - 1, Math.max(0, Math.floor(u * (w - 1))));
    const py = Math.min(h - 1, Math.max(0, Math.floor(vSample * (h - 1))));
    const idx = (py * w + px) * 4;
    _tmpSampColor.setRGB(data[idx] / 255, data[idx + 1] / 255, data[idx + 2] / 255, THREE.SRGBColorSpace);
    out[i * 3] = _tmpSampColor.r * tr;
    out[i * 3 + 1] = _tmpSampColor.g * tg;
    out[i * 3 + 2] = _tmpSampColor.b * tb;
  }
  return out;
}

export function sampleMetallicRoughnessForGeo(
  geo: THREE.BufferGeometry,
  roughTex: THREE.Texture | null | undefined,
  metalTex: THREE.Texture | null | undefined,
  baseRoughness: number,
  baseMetalness: number
): Float32Array | null {
  const rBuf = roughTex ? getTexturePixelBuffer(roughTex) : null;
  const mBuf = metalTex ? getTexturePixelBuffer(metalTex) : null;
  if (!rBuf && !mBuf) return null;

  const posAttr = geo.getAttribute('position');
  if (!posAttr) return null;
  const vCount = posAttr.count;
  const uvAttr = geo.getAttribute('uv');
  const out = new Float32Array(vCount * 2);
  const rFlipY = roughTex?.flipY ?? false;
  const mFlipY = metalTex?.flipY ?? false;

  for (let i = 0; i < vCount; i++) {
    const uRaw = uvAttr ? uvAttr.getX(i) : 0.5;
    const vRaw = uvAttr ? uvAttr.getY(i) : 0.5;
    const u = ((uRaw % 1) + 1) % 1;
    const v = ((vRaw % 1) + 1) % 1;

    let rough = baseRoughness;
    if (rBuf) {
      const vSample = rFlipY ? 1 - v : v;
      const px = Math.min(rBuf.w - 1, Math.max(0, Math.floor(u * (rBuf.w - 1))));
      const py = Math.min(rBuf.h - 1, Math.max(0, Math.floor(vSample * (rBuf.h - 1))));
      const idx = (py * rBuf.w + px) * 4;
      rough = baseRoughness * (rBuf.data[idx + 1] / 255);
    }

    let metal = baseMetalness;
    if (mBuf) {
      const vSample = mFlipY ? 1 - v : v;
      const px = Math.min(mBuf.w - 1, Math.max(0, Math.floor(u * (mBuf.w - 1))));
      const py = Math.min(mBuf.h - 1, Math.max(0, Math.floor(vSample * (mBuf.h - 1))));
      const idx = (py * mBuf.w + px) * 4;
      metal = baseMetalness * (mBuf.data[idx + 2] / 255);
    }

    out[i * 2] = THREE.MathUtils.clamp(rough, 0.04, 1.0);
    out[i * 2 + 1] = THREE.MathUtils.clamp(metal, 0.0, 1.0);
  }
  return out;
}

export function normalizeGeoForMerge(
  srcGeo: THREE.BufferGeometry,
  matrix?: THREE.Matrix4
): THREE.BufferGeometry {
  const base = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  const posAttr = base.getAttribute('position');
  const vCount = posAttr ? posAttr.count : 0;

  if (!base.getAttribute('normal') && vCount > 0) {
    base.computeVertexNormals();
  }
  const normAttr = base.getAttribute('normal');
  const uvAttr = base.getAttribute('uv');

  const posArr = new Float32Array(vCount * 3);
  const normArr = new Float32Array(vCount * 3);
  const uvArr = new Float32Array(vCount * 2);

  if (posAttr) {
    for (let i = 0; i < vCount; i++) {
      posArr[i * 3] = posAttr.getX(i);
      posArr[i * 3 + 1] = posAttr.getY(i);
      posArr[i * 3 + 2] = posAttr.getZ(i);
    }
  }
  if (normAttr) {
    for (let i = 0; i < vCount; i++) {
      normArr[i * 3] = normAttr.getX(i);
      normArr[i * 3 + 1] = normAttr.getY(i);
      normArr[i * 3 + 2] = normAttr.getZ(i);
    }
  } else {
    for (let i = 0; i < vCount; i++) normArr[i * 3 + 1] = 1;
  }
  if (uvAttr) {
    for (let i = 0; i < vCount; i++) {
      uvArr[i * 2] = uvAttr.getX(i);
      uvArr[i * 2 + 1] = uvAttr.getY(i);
    }
  }

  base.dispose();

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

  if (matrix) {
    out.applyMatrix4(matrix);
    if (matrix.determinant() < 0 && vCount >= 3) {
      const p = out.getAttribute('position').array as Float32Array;
      const n = out.getAttribute('normal').array as Float32Array;
      const u = out.getAttribute('uv').array as Float32Array;
      for (let i = 0; i + 2 < vCount; i += 3) {
        const i1 = i + 1;
        const i2 = i + 2;
        for (let k = 0; k < 3; k++) {
          const tp = p[i1 * 3 + k];
          p[i1 * 3 + k] = p[i2 * 3 + k];
          p[i2 * 3 + k] = tp;
          const tn = n[i1 * 3 + k];
          n[i1 * 3 + k] = n[i2 * 3 + k];
          n[i2 * 3 + k] = tn;
        }
        for (let k = 0; k < 2; k++) {
          const tu = u[i1 * 2 + k];
          u[i1 * 2 + k] = u[i2 * 2 + k];
          u[i2 * 2 + k] = tu;
        }
      }
    }
  }
  return out;
}

export function mergePaintGeometries(
  parts: Array<{ geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }>
): THREE.BufferGeometry {
  if (parts.length === 0) return new THREE.BufferGeometry();
  const normalized = parts.map((p) => normalizeGeoForMerge(p.geo, p.matrix));
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  return merged ?? new THREE.BufferGeometry();
}

export function mergeStaticGroupByMaterial(
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowCasterMeshes: THREE.Mesh[],
  keepSeparateSet?: Set<THREE.Object3D>,
  skipObjects?: Set<THREE.Object3D>
): void {
  group.updateMatrixWorld(true);
  const invGroupWorld = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  interface Bucket {
    mat: THREE.Material;
    castShadow: boolean;
    isKeep: boolean;
    wingRole: string;
    meshes: THREE.Mesh[];
  }
  const buckets = new Map<string, Bucket>();

  const collect = (node: THREE.Object3D) => {
    if (skipObjects?.has(node)) return;
    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      if (!Array.isArray(mesh.material) && mesh.geometry && mesh.geometry.getAttribute('position')) {
        const isKeep = Boolean(keepSeparateSet?.has(mesh) || mesh.userData.nokiaKeepWheel);
        const wingRole = (mesh.userData.stockWingRole as string | undefined) ?? '';
        const key = `${mesh.material.uuid}|${mesh.castShadow ? 1 : 0}|${isKeep ? 'k' : 'h'}|${wingRole}`;
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            mat: mesh.material,
            castShadow: mesh.castShadow,
            isKeep,
            wingRole,
            meshes: [],
          };
          buckets.set(key, bucket);
        }
        bucket.meshes.push(mesh);
      }
    }
    const children = node.children;
    for (let i = 0; i < children.length; i++) {
      collect(children[i]);
    }
  };
  collect(group);

  const removedSet = new Set<THREE.Mesh>();
  const addedShadowMeshes: THREE.Mesh[] = [];

  buckets.forEach((bucket) => {
    if (bucket.meshes.length <= 1) return;
    const normalized: THREE.BufferGeometry[] = [];
    for (let i = 0; i < bucket.meshes.length; i++) {
      const mesh = bucket.meshes[i];
      relMatrix.multiplyMatrices(invGroupWorld, mesh.matrixWorld);
      normalized.push(normalizeGeoForMerge(mesh.geometry, relMatrix));
    }
    const mergedGeo = mergeGeometries(normalized, false);
    for (let i = 0; i < normalized.length; i++) normalized[i].dispose();
    if (!mergedGeo) return;

    disposables.push(mergedGeo);
    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.mat);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = false;
    if (bucket.wingRole) {
      mergedMesh.userData.stockWingRole = bucket.wingRole;
      mergedMesh.userData.stockOrigMat = bucket.mat;
    }
    if (bucket.isKeep) {
      if (bucket.meshes.some((m) => m.userData.nokiaKeepWheel)) {
        mergedMesh.userData.nokiaKeepWheel = true;
      }
      keepSeparateSet?.add(mergedMesh);
    } else {
      mergedMesh.userData.nokiaHide = true;
    }

    for (let i = 0; i < bucket.meshes.length; i++) {
      const oldMesh = bucket.meshes[i];
      oldMesh.parent?.remove(oldMesh);
      removedSet.add(oldMesh);
    }
    group.add(mergedMesh);
    if (bucket.castShadow) {
      addedShadowMeshes.push(mergedMesh);
    }
  });

  if (removedSet.size > 0) {
    let writeIdx = 0;
    for (let i = 0; i < shadowCasterMeshes.length; i++) {
      const m = shadowCasterMeshes[i];
      if (!removedSet.has(m)) {
        shadowCasterMeshes[writeIdx++] = m;
      }
    }
    shadowCasterMeshes.length = writeIdx;
  }
  for (let i = 0; i < addedShadowMeshes.length; i++) {
    shadowCasterMeshes.push(addedShadowMeshes[i]);
  }

  // Prune empty non-skipped child groups left behind after merging
  const pruneEmpty = (node: THREE.Object3D): boolean => {
    if (skipObjects?.has(node)) return false;
    if ((node as THREE.Mesh).isMesh) return false;
    for (let i = node.children.length - 1; i >= 0; i--) {
      const child = node.children[i];
      if (pruneEmpty(child)) {
        node.remove(child);
      }
    }
    return node !== group && node.children.length === 0;
  };
  pruneEmpty(group);
}

export function bakeUnifiedPartsGeometry(parts: UnifiedTrimPartSpec[]): THREE.BufferGeometry {
  if (parts.length === 0) return new THREE.BufferGeometry();
  const normalized: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const g = normalizeGeoForMerge(part.geo, part.matrix);
    const vCount = g.getAttribute('position').count;
    if (vCount <= 0) {
      g.dispose();
      continue;
    }
    const colors = new Float32Array(vCount * 3);
    const pbrTags = new Float32Array(vCount * 4);
    const cr = part.color.r;
    const cg = part.color.g;
    const cb = part.color.b;
    const sampled =
      part.sampledColors && part.sampledColors.length === vCount * 3
        ? part.sampledColors
        : part.map
          ? sampleTextureColorsForGeo(g, part.map, part.color)
          : null;
    const sampledPbr =
      part.roughnessMap || part.metalnessMap
        ? sampleMetallicRoughnessForGeo(g, part.roughnessMap, part.metalnessMap, part.roughness, part.metalness)
        : null;
    const useSampled = Boolean(sampled && sampled.length === vCount * 3);
    const useSampledPbr = Boolean(sampledPbr && sampledPbr.length === vCount * 2);
    const em = part.emissive ?? 0;

    for (let i = 0; i < vCount; i++) {
      if (useSampled && sampled) {
        colors[i * 3] = sampled[i * 3];
        colors[i * 3 + 1] = sampled[i * 3 + 1];
        colors[i * 3 + 2] = sampled[i * 3 + 2];
      } else {
        colors[i * 3] = cr;
        colors[i * 3 + 1] = cg;
        colors[i * 3 + 2] = cb;
      }
      if (useSampledPbr && sampledPbr) {
        pbrTags[i * 4] = sampledPbr[i * 2];
        pbrTags[i * 4 + 1] = sampledPbr[i * 2 + 1];
      } else {
        pbrTags[i * 4] = part.roughness;
        pbrTags[i * 4 + 1] = part.metalness;
      }
      pbrTags[i * 4 + 2] = part.tag;
      pbrTags[i * 4 + 3] = em;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('aPbrTag', new THREE.BufferAttribute(pbrTags, 4));
    normalized.push(g);
  }
  if (normalized.length === 0) return new THREE.BufferGeometry();
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  return merged ?? new THREE.BufferGeometry();
}

export interface UnifiedTrimUniforms {
  uAccentColor: { value: THREE.Color };
  uHeadlightCol: { value: THREE.Color };
  uBrakeCol: { value: THREE.Color };
  uBrakeGlow: { value: number };
  uReverseGlow: { value: number };
  uThrusterCol: { value: THREE.Color };
  uThrusterEmissive: { value: THREE.Color };
  uThrusterGlow: { value: number };
  uMaxMetalness: { value: number };
  uPlateMap: { value: THREE.Texture | null };
}

export interface UnifiedWheelUniforms {
  uRimColor: { value: THREE.Color };
  uRimRough: { value: number };
  uRimMetal: { value: number };
  uMaxMetalness: { value: number };
  uAccentColor: { value: THREE.Color };
}

export function createUnifiedTrimMaterial(
  plateMap: THREE.Texture,
  envMapIntensity: number
): { mat: THREE.MeshStandardMaterial; uniforms: UnifiedTrimUniforms } {
  const uniforms: UnifiedTrimUniforms = {
    uAccentColor: { value: new THREE.Color('#38bdf8') },
    uHeadlightCol: { value: new THREE.Color(0xbae6fd) },
    uBrakeCol: { value: new THREE.Color(0xef4444) },
    uBrakeGlow: { value: 1.35 },
    uReverseGlow: { value: 0.0 },
    uThrusterCol: { value: new THREE.Color(0x38bdf8) },
    uThrusterEmissive: { value: new THREE.Color(0x0ea5e9) },
    uThrusterGlow: { value: 1.2 },
    uMaxMetalness: { value: 1.0 },
    uPlateMap: { value: plateMap },
  };

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1.0,
    metalness: 1.0,
    envMapIntensity,
  });
  mat.customProgramCacheKey = () => 'unified-car-trim-v2';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      `attribute vec4 aPbrTag;\nvarying vec4 vPbrTag;\nvarying vec2 vCarUv;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvPbrTag = aPbrTag;\nvCarUv = uv;\n`
      );
    shader.fragmentShader =
      `uniform vec3 uAccentColor;\nuniform vec3 uHeadlightCol;\nuniform vec3 uBrakeCol;\nuniform float uBrakeGlow;\nuniform float uReverseGlow;\nuniform vec3 uThrusterCol;\nuniform vec3 uThrusterEmissive;\nuniform float uThrusterGlow;\nuniform float uMaxMetalness;\nuniform sampler2D uPlateMap;\nvarying vec4 vPbrTag;\nvarying vec2 vCarUv;\n` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float cTag = vPbrTag.z;
          if (cTag > 0.5 && cTag < 1.5) {
            diffuseColor.rgb = uAccentColor;
          } else if (cTag > 1.5 && cTag < 2.5) {
            diffuseColor.rgb = vec3(0.75, 0.90, 0.99);
          } else if (cTag > 2.5 && cTag < 3.5) {
            diffuseColor.rgb = vec3(0.32, 0.015, 0.015);
          } else if (cTag > 3.5 && cTag < 4.5) {
            diffuseColor.rgb = vec3(0.78, 0.82, 0.88);
          } else if (cTag > 4.5 && cTag < 5.5) {
            diffuseColor.rgb = uThrusterCol;
          } else if (cTag > 5.5 && cTag < 6.5) {
            float weave = 0.88 + 0.12 * sin(vCarUv.x * 48.0) * sin(vCarUv.y * 48.0);
            diffuseColor.rgb *= weave;
          } else if (cTag > 6.5 && cTag < 7.5) {
            diffuseColor.rgb = texture2D(uPlateMap, vCarUv).rgb;
          }`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>\nroughnessFactor = clamp(vPbrTag.x, 0.04, 1.0);`
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>\nmetalnessFactor = min(clamp(vPbrTag.y, 0.0, 1.0), uMaxMetalness);`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float eTag = vPbrTag.z;
          if (eTag > 1.5 && eTag < 2.5) {
            totalEmissiveRadiance += uHeadlightCol * 1.45;
          } else if (eTag > 2.5 && eTag < 3.5) {
            totalEmissiveRadiance += uBrakeCol * uBrakeGlow;
          } else if (eTag > 3.5 && eTag < 4.5) {
            totalEmissiveRadiance += vec3(1.0) * uReverseGlow;
          } else if (eTag > 4.5 && eTag < 5.5) {
            totalEmissiveRadiance += uThrusterEmissive * uThrusterGlow;
          } else if (eTag > 6.5 && eTag < 7.5) {
            totalEmissiveRadiance += diffuseColor.rgb * 0.35;
          } else if (vPbrTag.w > 0.01) {
            totalEmissiveRadiance += diffuseColor.rgb * vPbrTag.w;
          }`
        );
  };
  return { mat, uniforms };
}

export function createUnifiedWheelMaterial(
  envMapIntensity: number
): { mat: THREE.MeshStandardMaterial; uniforms: UnifiedWheelUniforms } {
  const uniforms: UnifiedWheelUniforms = {
    uRimColor: { value: new THREE.Color(0xd1d5db) },
    uRimRough: { value: 0.18 },
    uRimMetal: { value: 0.94 },
    uMaxMetalness: { value: 1.0 },
    uAccentColor: { value: new THREE.Color('#38bdf8') },
  };

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1.0,
    metalness: 1.0,
    envMapIntensity,
  });
  mat.customProgramCacheKey = () => 'unified-car-wheel-v2';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      `attribute vec4 aPbrTag;\nvarying vec4 vPbrTag;\nvarying vec2 vWheelUv;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvPbrTag = aPbrTag;\nvWheelUv = uv;\n`
      );
    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimRough;\nuniform float uRimMetal;\nuniform float uMaxMetalness;\nuniform vec3 uAccentColor;\nvarying vec4 vPbrTag;\nvarying vec2 vWheelUv;\n` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float wTag = vPbrTag.z;
          if (wTag < 0.5) {
            float tread = 0.92 + 0.08 * sin(vWheelUv.x * 75.398 + sin(vWheelUv.y * 12.566));
            diffuseColor.rgb *= tread;
          } else if (wTag > 0.5 && wTag < 1.5) {
            diffuseColor.rgb = uRimColor;
          } else if (wTag > 2.5 && wTag < 3.5) {
            diffuseColor.rgb = uAccentColor;
          }`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = (vPbrTag.z > 0.5 && vPbrTag.z < 1.5) ? clamp(uRimRough, 0.04, 1.0) : clamp(vPbrTag.x, 0.04, 1.0);`
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
          metalnessFactor = min((vPbrTag.z > 0.5 && vPbrTag.z < 1.5) ? clamp(uRimMetal, 0.0, 1.0) : clamp(vPbrTag.y, 0.0, 1.0), uMaxMetalness);`
        );
  };
  return { mat, uniforms };
}

