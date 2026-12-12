import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getSharedDracoLoader } from './car';
import { ARENA, buildRoundedRectPoints, getActiveArenaLayout, getArenaLayoutMeta } from './constants';
import {
  createConcreteTexture,
  createGoalNetTexture,
  createHexWallTexture,
  createHoloBoardTexture,
  createJumbotronTexture,
  createPlanetRingTexture,
  createPlanetTexture,
  createRibbonBannerTexture,
  createWallBannerTexture,
  drawJumbotronScore,
} from './textures';

import { ArenaThemeId, QualityPresetId } from './types';

export interface SeatSlot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  azim: number;
  teamBias: 'blue' | 'orange' | 'neutral';
}

export interface ArenaStructure {
  group: THREE.Group;
  seatSlots: SeatSlot[];
  floodlightMaterials: THREE.MeshStandardMaterial[];
  setTheme: (theme: ArenaThemeId) => void;
  setQuality: (quality: QualityPresetId) => void;
  setMirrorPassHidden: (hidden: boolean) => void;
  triggerWallRipple: (
    x: number,
    y: number,
    z: number,
    intensity?: number,
    team?: 'blue' | 'orange' | null
  ) => void;
  setJumbotronDrop: (
    drop01: number,
    dropVel?: number,
    winnerTeam?: 'blue' | 'orange' | null
  ) => void;
  getJumbotronY: () => number;
  updateJumbotronScore: (
    blueScore: number,
    orangeScore: number,
    clockText: string,
    statusText: string,
    highlightWinner?: 'blue' | 'orange' | null
  ) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Computes an outward-offset point along the rounded-corner stadium perimeter.
 */
function offsetPerimeter(
  pts: Array<{ x: number; z: number; nx: number; nz: number }>,
  offset: number
): Array<{ x: number; z: number; nx: number; nz: number }> {
  return pts.map((p) => ({
    x: p.x + p.nx * offset,
    z: p.z + p.nz * offset,
    nx: p.nx,
    nz: p.nz,
  }));
}

/**
 * Helper to create a swept ribbon/wall strip between two 3D profiles along a closed or open polyline.
 */
function buildSweptRingGeometry(
  ringPts: Array<{ x: number; z: number; nx: number; nz: number }>,
  profile: Array<{ offset: number; y: number }>,
  skipFn?: (x: number, z: number) => boolean
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const cols = profile.length;
  const n = ringPts.length;

  // Build cumulative arc length for clean UVs
  const arcLen: number[] = [0];
  for (let i = 1; i < n; i++) {
    const dx = ringPts[i].x - ringPts[i - 1].x;
    const dz = ringPts[i].z - ringPts[i - 1].z;
    arcLen.push(arcLen[i - 1] + Math.hypot(dx, dz));
  }
  const totalLen = arcLen[n - 1] || 1;

  for (let i = 0; i < n; i++) {
    const p = ringPts[i];
    const u = (arcLen[i] / totalLen) * 12;
    for (let j = 0; j < cols; j++) {
      const prof = profile[j];
      positions.push(p.x + p.nx * prof.offset, prof.y, p.z + p.nz * prof.offset);
      uvs.push(u, j / (cols - 1));
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const p0 = ringPts[i];
    const p1 = ringPts[i + 1];
    const midX = (p0.x + p1.x) * 0.5;
    const midZ = (p0.z + p1.z) * 0.5;
    if (skipFn && skipFn(midX, midZ)) continue;

    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function normalizeForMerge(
  src: THREE.BufferGeometry,
  matrix?: THREE.Matrix4
): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  if (matrix) g.applyMatrix4(matrix);
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  for (const attrName of ['position', 'normal', 'uv'] as const) {
    const attr = g.getAttribute(attrName);
    if (attr && (attr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
      const itemSize = attr.itemSize;
      const arr = new Float32Array(attr.count * itemSize);
      for (let i = 0; i < attr.count; i++) {
        arr[i * itemSize] = attr.getX(i);
        if (itemSize >= 2) arr[i * itemSize + 1] = attr.getY(i);
        if (itemSize >= 3) arr[i * itemSize + 2] = attr.getZ(i);
      }
      g.setAttribute(attrName, new THREE.BufferAttribute(arr, itemSize));
    }
  }
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  if (!g.getAttribute('uv')) {
    const count = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return g;
}

function mergeBucket(
  parts: THREE.BufferGeometry[],
  material: THREE.Material,
  targetGroup: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  opts?: { receiveShadow?: boolean; castShadow?: boolean; renderOrder?: number }
): THREE.Mesh | null {
  if (parts.length === 0) return null;
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) return null;
  merged.computeBoundingSphere();
  disposables.push(merged);
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = opts?.castShadow ?? false;
  mesh.receiveShadow = opts?.receiveShadow ?? false;
  if (opts?.renderOrder !== undefined) mesh.renderOrder = opts.renderOrder;
  targetGroup.add(mesh);
  return mesh;
}

/**
 * Builds the complete Rocket League arena enclosure, recessed goals, multi-tiered stadium bowl,
 * floodlight towers, cantilevered roof trusses, jumbotron, and surrounding parkland horizon.
 */
export function createArenaStructure(
  maxAnisotropy: number,
  loadingManager?: THREE.LoadingManager,
  skipExternalProps = false,
  isTouchDevice = false
): ArenaStructure {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const floodlightMaterials: THREE.MeshStandardMaterial[] = [];
  const shadowReceivers: THREE.Mesh[] = [];

  // Shared static geometry buckets per material (collapsed to 1 draw call per bucket!)
  const darkSteelParts: THREE.BufferGeometry[] = [];
  const brushedAlumParts: THREE.BufferGeometry[] = [];
  const blueNeonParts: THREE.BufferGeometry[] = [];
  const orangeNeonParts: THREE.BufferGeometry[] = [];
  const hexGlassParts: THREE.BufferGeometry[] = [];
  const concreteParts: THREE.BufferGeometry[] = [];
  const teamAmakParts: THREE.BufferGeometry[] = [];
  const ztPartnerParts: THREE.BufferGeometry[] = [];
  const goalFloorParts: THREE.BufferGeometry[] = [];
  const floodLedParts: THREE.BufferGeometry[] = [];
  const jumboScreenParts: THREE.BufferGeometry[] = [];
  const cableParts: THREE.BufferGeometry[] = [];
  const _mergeDummy = new THREE.Object3D();
  const _parentDummy = new THREE.Object3D();
  const _composedMat = new THREE.Matrix4();
  const goalNetEntries: Array<{
    mesh: THREE.Mesh;
    pbrMat: THREE.MeshStandardMaterial;
    basicMat: THREE.MeshBasicMaterial;
  }> = [];

  const activeLayoutMeta = getArenaLayoutMeta(getActiveArenaLayout());
  const shapeStyle = activeLayoutMeta.shapeStyle;

  const basePerimeter = buildRoundedRectPoints(ARENA.HALF_W, ARENA.HALF_L, ARENA.CORNER_R, 12);
  // Close the ring cleanly
  const closedPerimeter = [...basePerimeter, basePerimeter[0]];

  // Skip wall segments directly inside the two goal openings
  const isGoalOpening = (x: number, z: number) =>
    Math.abs(x) < ARENA.GOAL_HALF_W + 0.1 && Math.abs(z) > ARENA.HALF_L - 0.7;

  // Skip lower-bowl concrete risers, seats, ribbon, and concourse inside/behind the recessed goal tunnels
  const isGoalCutout = (x: number, z: number) =>
    Math.abs(x) < ARENA.GOAL_HALF_W + 2.4 && Math.abs(z) > ARENA.HALF_L - 1.2;

  // Materials
  const hexWallTex = createHexWallTexture(maxAnisotropy);
  const concreteTex = createConcreteTexture(maxAnisotropy, false);
  const ribbonTex = createRibbonBannerTexture(maxAnisotropy);
  const jumbotronTex = createJumbotronTexture(maxAnisotropy);
  const blueNetTex = createGoalNetTexture('rgba(56, 189, 248, 0.72)', maxAnisotropy);
  const orangeNetTex = createGoalNetTexture('rgba(251, 146, 60, 0.72)', maxAnisotropy);
  disposables.push(hexWallTex, concreteTex, ribbonTex, jumbotronTex, blueNetTex, orangeNetTex);

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x161c26,
    metalness: 0.85,
    roughness: 0.32,
  });
  const darkSteelFastMat = new THREE.MeshLambertMaterial({ color: 0x161c26 });
  const brushedAlumMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.86,
    roughness: 0.24,
  });
  const brushedAlumFastMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    color: 0x9aa4b2,
    roughness: 0.88,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const concreteFastMat = new THREE.MeshLambertMaterial({
    map: concreteTex,
    color: 0x9aa4b2,
    side: THREE.DoubleSide,
  });
  const coveRampMat = new THREE.MeshStandardMaterial({
    color: 0x1c2636,
    metalness: 0.72,
    roughness: 0.32,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const coveRampFastMat = new THREE.MeshLambertMaterial({
    color: 0x1c2636,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const blueNeonFastMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const orangeNeonFastMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  disposables.push(
    darkSteelFastMat,
    brushedAlumFastMat,
    concreteFastMat,
    coveRampFastMat,
    blueNeonFastMat,
    orangeNeonFastMat
  );

  // Hexagonal Force-Field Glass Material with Ball-Impact Energy Ripple Shader (Walls, Coves, Backboards, Ceiling)
  const wallRippleUniforms = {
    uRippleTime: { value: 0 },
    uRippleEnabled: { value: 1 },
    uHasActiveRipple: { value: 0 },
    uImpacts: {
      value: [
        new THREE.Vector4(0, -100, 0, -99),
        new THREE.Vector4(0, -100, 0, -99),
        new THREE.Vector4(0, -100, 0, -99),
        new THREE.Vector4(0, -100, 0, -99),
      ],
    },
    uImpactCols: {
      value: [
        new THREE.Color(0x00f0ff),
        new THREE.Color(0x00f0ff),
        new THREE.Color(0x00f0ff),
        new THREE.Color(0x00f0ff),
      ],
    },
    uImpactStrengths: {
      value: [1.0, 1.0, 1.0, 1.0],
    },
  };

  const attachArenaRippleShader = (mat: THREE.MeshStandardMaterial, boostMul: number, alphaBoost: number) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRippleTime = wallRippleUniforms.uRippleTime;
      shader.uniforms.uRippleEnabled = wallRippleUniforms.uRippleEnabled;
      shader.uniforms.uHasActiveRipple = wallRippleUniforms.uHasActiveRipple;
      shader.uniforms.uImpacts = wallRippleUniforms.uImpacts;
      shader.uniforms.uImpactCols = wallRippleUniforms.uImpactCols;
      shader.uniforms.uImpactStrengths = wallRippleUniforms.uImpactStrengths;

      shader.vertexShader =
        `varying vec3 vWallWorldPos;\n` +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vWallWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

      shader.fragmentShader =
        `uniform float uRippleTime;
        uniform float uRippleEnabled;
        uniform float uHasActiveRipple;
        uniform vec4 uImpacts[4];
        uniform vec3 uImpactCols[4];
        uniform float uImpactStrengths[4];
        varying vec3 vWallWorldPos;\n` +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          if (uRippleEnabled > 0.5 && uHasActiveRipple > 0.5) {
            float rippleBoost = 0.0;
            vec3 rippleTint = vec3(0.0);
            for (int i = 0; i < 4; i++) {
              float age = uRippleTime - uImpacts[i].w;
              if (age >= 0.0 && age < 0.95) {
                float str = uImpactStrengths[i];
                float dist = distance(vWallWorldPos, uImpacts[i].xyz);
                float waveR = age * (13.5 + str * 4.5);
                float _r1 = (dist - waveR) / 1.35;
                float _r2 = (dist - waveR * 0.52) / 0.85;
                float ring = exp(-(_r1 * _r1));
                float innerRing = exp(-(_r2 * _r2)) * 0.55;
                float core = exp(-dist * 0.42) * max(0.0, 1.0 - age * 1.9);
                float fade = 1.0 - age / 0.95;
                float hexPulse = 0.72 + 0.28 * sin(vWallWorldPos.x * 2.8 + vWallWorldPos.y * 2.8 + vWallWorldPos.z * 2.8);
                float pulse = (ring * 1.65 + innerRing + core * 1.25) * fade * str * hexPulse;
                rippleBoost += pulse;
                rippleTint += uImpactCols[i] * pulse;
              }
            }
            totalEmissiveRadiance += rippleTint * ${boostMul.toFixed(2)};
            diffuseColor.a = clamp(diffuseColor.a + rippleBoost * ${alphaBoost.toFixed(2)}, 0.0, 0.96);
          }`
        );
    };
  };

  attachArenaRippleShader(coveRampMat, 1.45, 0.0);

  const hexGlassMat = new THREE.MeshStandardMaterial({
    map: hexWallTex,
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.34,
    roughness: 0.18,
    metalness: 0.3,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  attachArenaRippleShader(hexGlassMat, 2.25, 0.48);

  const hexGlassBasicMat = new THREE.MeshBasicMaterial({
    map: hexWallTex,
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const blueNeonMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.85,
    roughness: 0.18,
    metalness: 0.35,
  });
  const orangeNeonMat = new THREE.MeshStandardMaterial({
    color: 0xfb923c,
    emissive: 0xf97316,
    emissiveIntensity: 1.85,
    roughness: 0.18,
    metalness: 0.35,
  });
  disposables.push(
    darkSteelMat,
    brushedAlumMat,
    concreteMat,
    coveRampMat,
    hexGlassMat,
    hexGlassBasicMat,
    blueNeonMat,
    orangeNeonMat
  );

  // -------------------------------------------------------------------------
  // 1. ROCKET LEAGUE CURVED COVE BASE + TRANSLUCENT HEX WALL + TOP RING BEAM
  // -------------------------------------------------------------------------
  const coveProfile: Array<{ offset: number; y: number }> = [];
  const coveSteps = 8;
  const coveR = ARENA.COVE_R;
  const coveStartSd = 0.08 - coveR; // -2.48m
  for (let s = 0; s <= coveSteps; s++) {
    const a = (s / coveSteps) * (Math.PI / 2);
    coveProfile.push({
      offset: coveStartSd + Math.sin(a) * coveR,
      y: 0.02 + (1 - Math.cos(a)) * coveR,
    });
  }
  const coveGeo = buildSweptRingGeometry(closedPerimeter, coveProfile, isGoalOpening);
  const coveMesh: THREE.Mesh = new THREE.Mesh(coveGeo, coveRampMat);
  coveMesh.receiveShadow = true;
  shadowReceivers.push(coveMesh);
  group.add(coveMesh);
  disposables.push(coveGeo);

  // Translucent Hex Force-Field Glass Wall + Backboards (merged into 1 hexGlassMat draw call)
  const ceilH = ARENA.CEILING_H;
  const glassWallGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: 0.08, y: coveR - 0.04 },
      { offset: 0.08, y: ceilH },
    ],
    isGoalOpening
  );
  hexGlassParts.push(normalizeForMerge(glassWallGeo));
  glassWallGeo.dispose();

  // Backboard Hex Glass Panels above both goals (y=GOAL_H+0.28m .. CEILING_H)
  const backboardH = ceilH - (ARENA.GOAL_H + 0.28);
  const backboardGeo = new THREE.PlaneGeometry(ARENA.GOAL_HALF_W * 2, backboardH);
  for (const side of [-1, 1] as const) {
    _mergeDummy.position.set(0, ARENA.GOAL_H + 0.28 + backboardH * 0.5, side * (ARENA.HALF_L + 0.08));
    _mergeDummy.rotation.set(0, side === 1 ? Math.PI : 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    hexGlassParts.push(normalizeForMerge(backboardGeo, _mergeDummy.matrix));
  }
  backboardGeo.dispose();

  // Upper Arena Crown Ring Beam (continuous all 360° above walls & goals)
  const crownGeo = buildSweptRingGeometry(closedPerimeter, [
    { offset: 0.06, y: ceilH - 0.12 },
    { offset: 1.0, y: ceilH + 0.35 },
    { offset: 1.0, y: ceilH + 0.95 },
    { offset: 0.06, y: ceilH + 0.5 },
  ]);
  darkSteelParts.push(normalizeForMerge(crownGeo));
  crownGeo.dispose();

  // Rocket League Visible Enclosed Translucent Hex Ceiling Dome + Truss Grid & Central Halo Ring
  const ceilHexTex = hexWallTex.clone();
  ceilHexTex.wrapS = THREE.RepeatWrapping;
  ceilHexTex.wrapT = THREE.RepeatWrapping;
  ceilHexTex.repeat.set(0.18, 0.18);
  ceilHexTex.needsUpdate = true;

  const ceilShape = new THREE.Shape();
  basePerimeter.forEach((p, idx) => {
    if (idx === 0) ceilShape.moveTo(p.x, -p.z);
    else ceilShape.lineTo(p.x, -p.z);
  });
  ceilShape.closePath();
  const ceilGeo = new THREE.ShapeGeometry(ceilShape, 1);
  ceilGeo.rotateX(Math.PI / 2);
  const ceilMat = new THREE.MeshStandardMaterial({
    map: ceilHexTex,
    color: 0x93c5fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.28,
    roughness: 0.24,
    metalness: 0.25,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  attachArenaRippleShader(ceilMat, 2.35, 0.52);
  disposables.push(ceilHexTex, ceilGeo, ceilMat);
  const ceilMesh = new THREE.Mesh(ceilGeo, ceilMat);
  ceilMesh.position.y = ceilH;
  ceilMesh.renderOrder = 3;
  // Oasis arena features an open-sky pergola ceiling instead of a closed glass canopy
  ceilMesh.visible = shapeStyle !== 'oasis';
  group.add(ceilMesh);

  // Overhead Structural Steel Ceiling Truss Grid (merged into darkSteelParts)
  const ceilBeamZGeo = new THREE.BoxGeometry(0.46, 0.58, Math.max(12, ARENA.HALF_L * 2 - 4));
  const ceilBeamXGeo = new THREE.BoxGeometry(Math.max(12, ARENA.HALF_W * 2 - 4), 0.58, 0.46);
  const maxBeamX = Math.max(10, ARENA.HALF_W - 6);
  const maxBeamZ = Math.max(12, ARENA.HALF_L - 6);
  const ceilBeamZOffsets = [-maxBeamX, -maxBeamX * 0.5, 0, maxBeamX * 0.5, maxBeamX];
  const ceilBeamXOffsets = [
    -maxBeamZ,
    -maxBeamZ * 0.66,
    -maxBeamZ * 0.33,
    0,
    maxBeamZ * 0.33,
    maxBeamZ * 0.66,
    maxBeamZ,
  ];
  for (const bx of ceilBeamZOffsets) {
    _mergeDummy.position.set(bx, ceilH + 0.34, 0);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    darkSteelParts.push(normalizeForMerge(ceilBeamZGeo, _mergeDummy.matrix));
  }
  for (const bz of ceilBeamXOffsets) {
    _mergeDummy.position.set(0, ceilH + 0.34, bz);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    darkSteelParts.push(normalizeForMerge(ceilBeamXGeo, _mergeDummy.matrix));
  }
  ceilBeamZGeo.dispose();
  ceilBeamXGeo.dispose();

  // Distinct Architectural Landmarks per Arena Shape Style (100% merged into existing material buckets = 0 extra draw calls!)
  if (shapeStyle === 'oasis') {
    // Open-sky desert pavilion: curved palm-rib side arches (open central sky!) + 4 stepped corner obelisks
    const sideArchGeo = new THREE.TorusGeometry(ARENA.HALF_W * 0.42, 0.55, 6, 14, Math.PI * 0.46);
    const archCount = 6;
    for (let i = 0; i < archCount; i++) {
      const bz = -maxBeamZ * 0.85 + (i / (archCount - 1)) * (maxBeamZ * 1.7);
      for (const sx of [-1, 1]) {
        _mergeDummy.position.set(sx * (ARENA.HALF_W + 1.8), ceilH * 0.62, bz);
        _mergeDummy.rotation.set(0, sx > 0 ? Math.PI : 0, 0);
        _mergeDummy.scale.set(1.0, 0.95, 1.0);
        _mergeDummy.updateMatrix();
        concreteParts.push(normalizeForMerge(sideArchGeo, _mergeDummy.matrix));

        _mergeDummy.position.set(sx * (ARENA.HALF_W + 1.5), ceilH * 0.6, bz);
        _mergeDummy.scale.set(0.96, 0.91, 0.34);
        _mergeDummy.updateMatrix();
        (bz < 0 ? blueNeonParts : orangeNeonParts).push(normalizeForMerge(sideArchGeo, _mergeDummy.matrix));
      }
    }
    sideArchGeo.dispose();

    const obeliskBase = new THREE.CylinderGeometry(1.4, 2.6, ceilH + 10.5, 4);
    const obeliskCap = new THREE.ConeGeometry(1.5, 4.2, 4);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const ox = sx * (ARENA.HALF_W + 5.5);
        const oz = sz * (ARENA.HALF_L - ARENA.CORNER_CHAMFER * 0.25);
        _mergeDummy.position.set(ox, (ceilH + 10.5) * 0.5, oz);
        _mergeDummy.rotation.set(0, Math.PI / 4, 0);
        _mergeDummy.scale.set(1, 1, 1);
        _mergeDummy.updateMatrix();
        concreteParts.push(normalizeForMerge(obeliskBase, _mergeDummy.matrix));

        _mergeDummy.position.set(ox, ceilH + 12.6, oz);
        _mergeDummy.updateMatrix();
        (sz < 0 ? blueNeonParts : orangeNeonParts).push(normalizeForMerge(obeliskCap, _mergeDummy.matrix));
      }
    }
    obeliskBase.dispose();
    obeliskCap.dispose();
  } else if (shapeStyle === 'speedway') {
    // Motorsport drag-speedway: twin longitudinal rails + 7 glowing chevron speed-gates overhead + side aero fins
    const railGeo = new THREE.BoxGeometry(1.2, 0.9, ARENA.HALF_L * 1.9);
    for (const sx of [-1, 1]) {
      _mergeDummy.position.set(sx * ARENA.HALF_W * 0.46, ceilH + 1.25, 0);
      _mergeDummy.rotation.set(0, 0, 0);
      _mergeDummy.scale.set(1, 1, 1);
      _mergeDummy.updateMatrix();
      brushedAlumParts.push(normalizeForMerge(railGeo, _mergeDummy.matrix));
    }
    railGeo.dispose();

    const chevArm = new THREE.BoxGeometry(ARENA.HALF_W * 0.58, 0.55, 0.85);
    const neonArm = new THREE.BoxGeometry(ARENA.HALF_W * 0.54, 0.28, 0.34);
    const gateCount = 7;
    for (let i = 0; i < gateCount; i++) {
      const gz = -ARENA.HALF_L * 0.78 + (i / (gateCount - 1)) * (ARENA.HALF_L * 1.56);
      const isBlueHalf = gz < 0;
      const pointDir = isBlueHalf ? 1 : -1;
      for (const sx of [-1, 1]) {
        _mergeDummy.position.set(sx * ARENA.HALF_W * 0.25, ceilH + 0.65, gz);
        _mergeDummy.rotation.set(0, sx * pointDir * 0.38, 0);
        _mergeDummy.scale.set(1, 1, 1);
        _mergeDummy.updateMatrix();
        darkSteelParts.push(normalizeForMerge(chevArm, _mergeDummy.matrix));

        _mergeDummy.position.set(sx * ARENA.HALF_W * 0.25, ceilH + 0.25, gz);
        _mergeDummy.updateMatrix();
        (isBlueHalf ? blueNeonParts : orangeNeonParts).push(normalizeForMerge(neonArm, _mergeDummy.matrix));
      }
    }
    chevArm.dispose();
    neonArm.dispose();
  } else if (shapeStyle === 'cage') {
    // Industrial Steel Thunder-Cage: dense diamond wall cross-bracing + overhead gantry trusses + vertical corner neon pillars
    const cageStrutGeo = new THREE.BoxGeometry(0.34, Math.hypot(ceilH - coveR, 8.5), 0.34);
    for (let i = 0; i < basePerimeter.length; i += 2) {
      const p = basePerimeter[i];
      if (isGoalOpening(p.x, p.z)) continue;
      const yaw = Math.atan2(p.nx, p.nz);
      _mergeDummy.position.set(p.x + p.nx * 0.48, coveR + (ceilH - coveR) * 0.5, p.z + p.nz * 0.48);
      _mergeDummy.scale.set(1, 1, 1);
      _mergeDummy.rotation.set(0, yaw, 0.42);
      _mergeDummy.updateMatrix();
      brushedAlumParts.push(normalizeForMerge(cageStrutGeo, _mergeDummy.matrix));
      _mergeDummy.rotation.set(0, yaw, -0.42);
      _mergeDummy.updateMatrix();
      darkSteelParts.push(normalizeForMerge(cageStrutGeo, _mergeDummy.matrix));
    }
    cageStrutGeo.dispose();

    const catwalkGeo = new THREE.BoxGeometry(ARENA.HALF_W * 1.88, 0.9, 1.4);
    for (const gz of [-ARENA.HALF_L * 0.48, 0, ARENA.HALF_L * 0.48]) {
      _mergeDummy.position.set(0, ceilH + 0.55, gz);
      _mergeDummy.rotation.set(0, 0, 0);
      _mergeDummy.scale.set(1, 1, 1);
      _mergeDummy.updateMatrix();
      darkSteelParts.push(normalizeForMerge(catwalkGeo, _mergeDummy.matrix));
    }
    catwalkGeo.dispose();

    const cornerBarGeo = new THREE.BoxGeometry(0.42, ceilH - 1.2, 0.42);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        _mergeDummy.position.set(
          sx * (ARENA.HALF_W - ARENA.CORNER_CHAMFER * 0.45),
          ceilH * 0.5,
          sz * (ARENA.HALF_L - ARENA.CORNER_CHAMFER * 0.45)
        );
        _mergeDummy.rotation.set(0, 0, 0);
        _mergeDummy.scale.set(1, 1, 1);
        _mergeDummy.updateMatrix();
        (sz < 0 ? blueNeonParts : orangeNeonParts).push(normalizeForMerge(cornerBarGeo, _mergeDummy.matrix));
      }
    }
    cornerBarGeo.dispose();
  } else if (shapeStyle === 'dome') {
    // Wide Tactical Geodesic Dome: 5 transverse + 2 giant diagonal intersecting arches + high circular oculus ring
    const domeSpan = ARENA.HALF_W * 2.04;
    const domeArchGeo = new THREE.TorusGeometry(domeSpan * 0.5, 0.62, 6, 28, Math.PI);
    const domeNeonGeo = new THREE.TorusGeometry(domeSpan * 0.5 - 0.55, 0.22, 6, 28, Math.PI);
    const zSlices = [-maxBeamZ * 0.78, -maxBeamZ * 0.39, 0, maxBeamZ * 0.39, maxBeamZ * 0.78];
    for (const bz of zSlices) {
      const archScaleY = 0.28 - Math.abs(bz / (maxBeamZ || 1)) * 0.08;
      _mergeDummy.position.set(0, ceilH - 0.4, bz);
      _mergeDummy.rotation.set(0, 0, 0);
      _mergeDummy.scale.set(1, archScaleY, 1);
      _mergeDummy.updateMatrix();
      brushedAlumParts.push(normalizeForMerge(domeArchGeo, _mergeDummy.matrix));

      if (bz !== 0) {
        (bz < 0 ? blueNeonParts : orangeNeonParts).push(normalizeForMerge(domeNeonGeo, _mergeDummy.matrix));
      }
    }
    // 2 grand diagonal ribs forming a geodesic X over the vault
    for (const ang of [-0.58, 0.58]) {
      _mergeDummy.position.set(0, ceilH - 0.3, 0);
      _mergeDummy.rotation.set(0, ang, 0);
      _mergeDummy.scale.set(1.06, 0.3, 1);
      _mergeDummy.updateMatrix();
      darkSteelParts.push(normalizeForMerge(domeArchGeo, _mergeDummy.matrix));
    }
    domeArchGeo.dispose();
    domeNeonGeo.dispose();

    const oculusGeo = new THREE.TorusGeometry(19.0, 0.7, 6, 24);
    oculusGeo.rotateX(Math.PI / 2);
    oculusGeo.translate(0, ceilH + domeSpan * 0.135, 0);
    brushedAlumParts.push(normalizeForMerge(oculusGeo));
    oculusGeo.dispose();
  } else if (shapeStyle === 'coliseum') {
    // Grand Royal Coliseum: monumental outer colonnade + upper crown ring beam + giant triumphal arches over both goals
    const colH = ceilH + 8.5;
    const colGeo = new THREE.CylinderGeometry(1.15, 1.55, colH, 8);
    const capGeo = new THREE.BoxGeometry(3.4, 1.2, 3.4);
    for (let i = 0; i < basePerimeter.length; i += 3) {
      const p = basePerimeter[i];
      if (isGoalOpening(p.x, p.z)) continue;
      const cx = p.x + p.nx * 14.5;
      const cz = p.z + p.nz * 14.5;
      _mergeDummy.position.set(cx, colH * 0.5, cz);
      _mergeDummy.rotation.set(0, 0, 0);
      _mergeDummy.scale.set(1, 1, 1);
      _mergeDummy.updateMatrix();
      concreteParts.push(normalizeForMerge(colGeo, _mergeDummy.matrix));

      _mergeDummy.position.set(cx, colH + 0.5, cz);
      _mergeDummy.updateMatrix();
      brushedAlumParts.push(normalizeForMerge(capGeo, _mergeDummy.matrix));
    }
    colGeo.dispose();
    capGeo.dispose();

    // Giant royal triumphal goal arches framing Blue & Orange ends
    const triumphGeo = new THREE.TorusGeometry(ARENA.HALF_W * 0.72, 1.15, 6, 24, Math.PI);
    const triumphNeon = new THREE.TorusGeometry(ARENA.HALF_W * 0.72 - 1.1, 0.34, 6, 24, Math.PI);
    for (const sz of [-1, 1]) {
      _mergeDummy.position.set(0, ceilH * 0.36, sz * (ARENA.HALF_L + 3.8));
      _mergeDummy.rotation.set(0, 0, 0);
      _mergeDummy.scale.set(1, 0.78, 1);
      _mergeDummy.updateMatrix();
      concreteParts.push(normalizeForMerge(triumphGeo, _mergeDummy.matrix));
      (sz < 0 ? blueNeonParts : orangeNeonParts).push(normalizeForMerge(triumphNeon, _mergeDummy.matrix));
    }
    triumphGeo.dispose();
    triumphNeon.dispose();
  } else if (shapeStyle === 'skydeck') {
    // Floating Hexagonal Skydeck: double concentric hex halos + 6 radial suspension spokes + 6 angled exterior wing pylons
    const outerR = Math.min(ARENA.HALF_W, ARENA.HALF_L) * 0.76;
    const innerR = outerR * 0.56;
    const hexOuter = new THREE.TorusGeometry(outerR, 0.58, 6, 6);
    hexOuter.rotateX(Math.PI / 2);
    hexOuter.translate(0, ceilH + 1.4, 0);
    brushedAlumParts.push(normalizeForMerge(hexOuter));
    hexOuter.dispose();

    const hexInner = new THREE.TorusGeometry(innerR, 0.42, 6, 6);
    hexInner.rotateX(Math.PI / 2);
    hexInner.translate(0, ceilH + 0.65, 0);
    blueNeonParts.push(normalizeForMerge(hexInner));
    hexInner.dispose();

    const hexMidNeon = new THREE.TorusGeometry(outerR * 0.94, 0.24, 6, 6);
    hexMidNeon.rotateX(Math.PI / 2);
    hexMidNeon.translate(0, ceilH + 0.95, 0);
    orangeNeonParts.push(normalizeForMerge(hexMidNeon));
    hexMidNeon.dispose();

    const spokeGeo = new THREE.BoxGeometry(0.45, 0.45, outerR - innerR + 1.0);
    const pylonGeo = new THREE.BoxGeometry(1.6, ceilH + 9.0, 4.2);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const midR = (outerR + innerR) * 0.5;
      _mergeDummy.position.set(Math.sin(a) * midR, ceilH + 1.0, Math.cos(a) * midR);
      _mergeDummy.rotation.set(0, a, 0);
      _mergeDummy.scale.set(1, 1, 1);
      _mergeDummy.updateMatrix();
      darkSteelParts.push(normalizeForMerge(spokeGeo, _mergeDummy.matrix));

      const pr = Math.max(ARENA.HALF_W, ARENA.HALF_L) + 6.5;
      _mergeDummy.position.set(Math.sin(a) * pr, ceilH * 0.52, Math.cos(a) * pr);
      _mergeDummy.rotation.set(0, a, -0.22);
      _mergeDummy.updateMatrix();
      brushedAlumParts.push(normalizeForMerge(pylonGeo, _mergeDummy.matrix));
    }
    spokeGeo.dispose();
    pylonGeo.dispose();
  } else {
    // Classic Official DFH Oval: signature twin longitudinal sweeping roof arches spanning Blue -> Orange goal
    const spanL = ARENA.HALF_L * 1.92;
    const classicArch = new THREE.TorusGeometry(spanL * 0.5, 0.72, 6, 28, Math.PI);
    classicArch.rotateY(Math.PI / 2);
    for (const sx of [-1, 1]) {
      _mergeDummy.position.set(sx * (ARENA.HALF_W * 0.62), ceilH - 0.6, 0);
      _mergeDummy.rotation.set(0, 0, sx * 0.14);
      _mergeDummy.scale.set(1, 0.19, 1);
      _mergeDummy.updateMatrix();
      brushedAlumParts.push(normalizeForMerge(classicArch, _mergeDummy.matrix));
    }
    classicArch.dispose();
  }

  // Central Ceiling Sky-Halo Steel Ring + Neon Split Perimeter Ceiling Rail
  const haloFrameGeo = new THREE.TorusGeometry(11.5, 0.36, 10, 56);
  haloFrameGeo.rotateX(Math.PI / 2);
  haloFrameGeo.translate(0, ceilH + 0.16, 0);
  brushedAlumParts.push(normalizeForMerge(haloFrameGeo));
  haloFrameGeo.dispose();

  const haloBlueGeo = new THREE.TorusGeometry(11.5, 0.16, 8, 28, Math.PI);
  haloBlueGeo.rotateX(Math.PI / 2);
  haloBlueGeo.rotateY(Math.PI);
  haloBlueGeo.translate(0, ceilH - 0.04, 0);
  blueNeonParts.push(normalizeForMerge(haloBlueGeo));
  haloBlueGeo.dispose();

  const haloOrangeGeo = new THREE.TorusGeometry(11.5, 0.16, 8, 28, Math.PI);
  haloOrangeGeo.rotateX(Math.PI / 2);
  haloOrangeGeo.translate(0, ceilH - 0.04, 0);
  orangeNeonParts.push(normalizeForMerge(haloOrangeGeo));
  haloOrangeGeo.dispose();

  const ceilBlueRailGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: 0.12, y: ceilH - 0.16 },
      { offset: 0.12, y: ceilH + 0.04 },
    ],
    (x, z) => z > 0.2
  );
  blueNeonParts.push(normalizeForMerge(ceilBlueRailGeo));
  ceilBlueRailGeo.dispose();

  const ceilOrangeRailGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: 0.12, y: ceilH - 0.16 },
      { offset: 0.12, y: ceilH + 0.04 },
    ],
    (x, z) => z < -0.2
  );
  orangeNeonParts.push(normalizeForMerge(ceilOrangeRailGeo));
  ceilOrangeRailGeo.dispose();

  // High-Wall Illuminated Arena LED Signage ("تيم عمك" & "ZT شراكة قوة فتاكة" with ZT first)
  const teamAmakTex = createWallBannerTexture('team_amak', maxAnisotropy);
  const ztPartnerTex = createWallBannerTexture('zt_partnership', maxAnisotropy);
  const bannerGeo = new THREE.PlaneGeometry(17.6, 4.4);
  const bannerFrameGeo = new THREE.BoxGeometry(18.2, 4.9, 0.42);
  const teamAmakMat = new THREE.MeshBasicMaterial({
    map: teamAmakTex,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  const ztPartnerMat = new THREE.MeshBasicMaterial({
    map: ztPartnerTex,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  disposables.push(teamAmakTex, ztPartnerTex, teamAmakMat, ztPartnerMat);

  const bannerZ = Math.min(15.5, Math.max(8.5, (ARENA.HALF_L - ARENA.CORNER_CHAMFER) * 0.52));
  const wallBannerPlacements: Array<{
    x: number;
    y: number;
    z: number;
    ry: number;
    kind: 'team_amak' | 'zt_partnership';
    team: 'blue' | 'orange';
  }> = [
    { x: -(ARENA.HALF_W + 0.32), y: 15.2, z: -bannerZ, ry: Math.PI / 2, kind: 'zt_partnership', team: 'blue' },
    { x: -(ARENA.HALF_W + 0.32), y: 15.2, z: bannerZ, ry: Math.PI / 2, kind: 'team_amak', team: 'orange' },
    { x: ARENA.HALF_W + 0.32, y: 15.2, z: bannerZ, ry: -Math.PI / 2, kind: 'zt_partnership', team: 'orange' },
    { x: ARENA.HALF_W + 0.32, y: 15.2, z: -bannerZ, ry: -Math.PI / 2, kind: 'team_amak', team: 'blue' },
    { x: 0, y: 15.8, z: -(ARENA.HALF_L + 0.34), ry: 0, kind: 'team_amak', team: 'blue' },
    { x: 0, y: 15.8, z: ARENA.HALF_L + 0.34, ry: Math.PI, kind: 'zt_partnership', team: 'orange' },
  ];

  for (const bp of wallBannerPlacements) {
    _parentDummy.position.set(bp.x, bp.y, bp.z);
    _parentDummy.rotation.set(0, bp.ry, 0);
    _parentDummy.scale.set(1, 1, 1);
    _parentDummy.updateMatrix();

    darkSteelParts.push(normalizeForMerge(bannerFrameGeo, _parentDummy.matrix));

    _mergeDummy.position.set(0, 0, 0.34);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    (bp.kind === 'zt_partnership' ? ztPartnerParts : teamAmakParts).push(
      normalizeForMerge(bannerGeo, _composedMat)
    );

    _mergeDummy.position.set(0, 0, -0.09);
    _mergeDummy.scale.set(1.015, 1.03, 0.45);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    (bp.team === 'blue' ? blueNeonParts : orangeNeonParts).push(
      normalizeForMerge(bannerFrameGeo, _composedMat)
    );
  }
  bannerGeo.dispose();
  bannerFrameGeo.dispose();

  const teamAmakMesh = mergeBucket(teamAmakParts, teamAmakMat, group, disposables);
  const ztPartnerMesh = mergeBucket(ztPartnerParts, ztPartnerMat, group, disposables);

  // Split Team-Colored Neon Rim Strips right at cove top + cove floor edge + mid-wall structural energy rail
  const blueRimGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: 0.02, y: coveR - 0.08 },
      { offset: 0.02, y: coveR + 0.18 },
    ],
    (x, z) => z > 0.2 || isGoalOpening(x, z)
  );
  const orangeRimGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: 0.02, y: coveR - 0.08 },
      { offset: 0.02, y: coveR + 0.18 },
    ],
    (x, z) => z < -0.2 || isGoalOpening(x, z)
  );
  const blueFloorTrimGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: coveStartSd + 0.01, y: 0.025 },
      { offset: coveStartSd + 0.2, y: 0.045 },
    ],
    (x, z) => z > 0.2 || isGoalOpening(x, z)
  );
  const orangeFloorTrimGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: coveStartSd + 0.01, y: 0.025 },
      { offset: coveStartSd + 0.2, y: 0.045 },
    ],
    (x, z) => z < -0.2 || isGoalOpening(x, z)
  );
  const midRailY = ceilH * 0.5;
  const blueMidRailGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: 0.1, y: midRailY - 0.1 },
      { offset: 0.1, y: midRailY + 0.1 },
    ],
    (x, z) => z > 0.2 || isGoalOpening(x, z)
  );
  const orangeMidRailGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: 0.1, y: midRailY - 0.1 },
      { offset: 0.1, y: midRailY + 0.1 },
    ],
    (x, z) => z < -0.2 || isGoalOpening(x, z)
  );
  const midSteelBeltGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: 0.14, y: midRailY - 0.3 },
      { offset: 0.38, y: midRailY - 0.3 },
      { offset: 0.38, y: midRailY + 0.3 },
      { offset: 0.14, y: midRailY + 0.3 },
    ],
    isGoalOpening
  );
  blueNeonParts.push(
    normalizeForMerge(blueRimGeo),
    normalizeForMerge(blueFloorTrimGeo),
    normalizeForMerge(blueMidRailGeo)
  );
  orangeNeonParts.push(
    normalizeForMerge(orangeRimGeo),
    normalizeForMerge(orangeFloorTrimGeo),
    normalizeForMerge(orangeMidRailGeo)
  );
  darkSteelParts.push(normalizeForMerge(midSteelBeltGeo));
  blueRimGeo.dispose();
  orangeRimGeo.dispose();
  blueFloorTrimGeo.dispose();
  orangeFloorTrimGeo.dispose();
  blueMidRailGeo.dispose();
  orangeMidRailGeo.dispose();
  midSteelBeltGeo.dispose();

  // Vertical Exterior Steel Ribs + Team-Colored Energy Pylon Strips along the arena glass wall
  const ribHeight = ceilH - coveR + 0.7;
  const ribCenterY = coveR + (ceilH - coveR) * 0.5;
  const ribGeo = new THREE.BoxGeometry(0.36, ribHeight, 0.56);
  const pylonLightGeo = new THREE.BoxGeometry(0.14, ribHeight * 0.94, 0.14);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < basePerimeter.length; i += 2) {
    const p = basePerimeter[i];
    if (isGoalOpening(p.x, p.z)) continue;
    const yaw = Math.atan2(p.nx, p.nz);
    dummy.position.set(p.x + p.nx * 0.52, ribCenterY, p.z + p.nz * 0.52);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    darkSteelParts.push(normalizeForMerge(ribGeo, dummy.matrix));

    if (i % 4 === 0) {
      dummy.position.set(p.x + p.nx * 0.22, ribCenterY, p.z + p.nz * 0.22);
      dummy.updateMatrix();
      (p.z <= 0 ? blueNeonParts : orangeNeonParts).push(
        normalizeForMerge(pylonLightGeo, dummy.matrix)
      );
    }
  }
  ribGeo.dispose();
  pylonLightGeo.dispose();

  // -------------------------------------------------------------------------
  // 2. TWO RECESSED ROCKET LEAGUE GOALS (-Z Blue, +Z Orange)
  // -------------------------------------------------------------------------
  const gFloorMat = new THREE.MeshStandardMaterial({
    color: 0x0b1018,
    roughness: 0.68,
    metalness: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(gFloorMat);

  const buildGoal = (side: -1 | 1) => {
    const isBlue = side === -1;
    const neonParts = isBlue ? blueNeonParts : orangeNeonParts;
    const netTex = isBlue ? blueNetTex : orangeNetTex;

    const gw = ARENA.GOAL_HALF_W;
    const gh = ARENA.GOAL_H;
    const gd = ARENA.GOAL_DEPTH;

    _parentDummy.position.set(0, 0, side * ARENA.HALF_L);
    _parentDummy.rotation.set(0, side === 1 ? Math.PI : 0, 0);
    _parentDummy.scale.set(1, 1, 1);
    _parentDummy.updateMatrix();

    // Beveled outer portal frame using ExtrudeGeometry
    const frameShape = new THREE.Shape();
    frameShape.moveTo(-gw - 0.62, 0);
    frameShape.lineTo(-gw - 0.62, gh + 0.62);
    frameShape.lineTo(gw + 0.62, gh + 0.62);
    frameShape.lineTo(gw + 0.62, 0);
    frameShape.lineTo(gw, 0);
    frameShape.lineTo(gw, gh);
    frameShape.lineTo(-gw, gh);
    frameShape.lineTo(-gw, 0);
    frameShape.closePath();

    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      depth: 0.7,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    _mergeDummy.position.set(0, 0, -0.35);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    darkSteelParts.push(normalizeForMerge(frameGeo, _composedMat));
    frameGeo.dispose();

    // Inner glowing portal rim + luminous goal-line LED threshold strip
    const trimGeo = new THREE.BoxGeometry(0.22, gh, 0.26);
    _mergeDummy.position.set(-gw + 0.08, gh * 0.5, 0.16);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    neonParts.push(normalizeForMerge(trimGeo, _composedMat));

    _mergeDummy.position.set(gw - 0.08, gh * 0.5, 0.16);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    neonParts.push(normalizeForMerge(trimGeo, _composedMat));
    trimGeo.dispose();

    const topTrimGeo = new THREE.BoxGeometry(gw * 2, 0.22, 0.26);
    _mergeDummy.position.set(0, gh - 0.08, 0.16);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    neonParts.push(normalizeForMerge(topTrimGeo, _composedMat));
    topTrimGeo.dispose();

    const goalLineLedGeo = new THREE.PlaneGeometry(gw * 2, 0.24);
    goalLineLedGeo.rotateX(-Math.PI / 2);
    _mergeDummy.position.set(0, 0.02, 0.0);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    neonParts.push(normalizeForMerge(goalLineLedGeo, _composedMat));
    goalLineLedGeo.dispose();

    // Recessed Goal Floor (merged across both goals)
    const gFloorGeo = new THREE.PlaneGeometry(gw * 2, gd);
    gFloorGeo.rotateX(-Math.PI / 2);
    _mergeDummy.position.set(0, 0.015, -gd * 0.5);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    goalFloorParts.push(normalizeForMerge(gFloorGeo, _composedMat));
    gFloorGeo.dispose();

    // Translucent Hexagonal Energy Goal Net (all 4 sides merged into 1 mesh per goal!)
    const netMat = new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      opacity: 0.9,
      emissive: isBlue ? 0x0ea5e9 : 0xf97316,
      emissiveIntensity: 0.68,
      roughness: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const netBasicMat = new THREE.MeshBasicMaterial({
      map: netTex,
      color: isBlue ? 0x7dd3fc : 0xfdba74,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposables.push(netMat, netBasicMat);

    const netParts: THREE.BufferGeometry[] = [];
    const backNetGeo = new THREE.PlaneGeometry(gw * 2, gh);
    _mergeDummy.position.set(0, gh * 0.5, -gd);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    netParts.push(normalizeForMerge(backNetGeo, _composedMat));
    backNetGeo.dispose();

    const sideNetGeo = new THREE.PlaneGeometry(gd, gh);
    _mergeDummy.position.set(-gw, gh * 0.5, -gd * 0.5);
    _mergeDummy.rotation.set(0, Math.PI / 2, 0);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    netParts.push(normalizeForMerge(sideNetGeo, _composedMat));

    _mergeDummy.position.set(gw, gh * 0.5, -gd * 0.5);
    _mergeDummy.rotation.set(0, -Math.PI / 2, 0);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    netParts.push(normalizeForMerge(sideNetGeo, _composedMat));
    sideNetGeo.dispose();

    const roofNetGeo = new THREE.PlaneGeometry(gw * 2, gd);
    roofNetGeo.rotateX(Math.PI / 2);
    _mergeDummy.position.set(0, gh, -gd * 0.5);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    netParts.push(normalizeForMerge(roofNetGeo, _composedMat));
    roofNetGeo.dispose();

    const goalNetMesh = mergeBucket(netParts, netMat, group, disposables);
    if (goalNetMesh) {
      goalNetEntries.push({ mesh: goalNetMesh, pbrMat: netMat, basicMat: netBasicMat });
    }

    // Rear structural goal cage frame bars
    const rearPostGeo = new THREE.BoxGeometry(0.24, gh + 0.24, 0.24);
    _mergeDummy.position.set(-gw, gh * 0.5, -gd);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    brushedAlumParts.push(normalizeForMerge(rearPostGeo, _composedMat));

    _mergeDummy.position.set(gw, gh * 0.5, -gd);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    brushedAlumParts.push(normalizeForMerge(rearPostGeo, _composedMat));
    rearPostGeo.dispose();

    const rearCrossGeo = new THREE.BoxGeometry(gw * 2 + 0.24, 0.24, 0.24);
    _mergeDummy.position.set(0, gh, -gd);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    brushedAlumParts.push(normalizeForMerge(rearCrossGeo, _composedMat));
    rearCrossGeo.dispose();
  };

  buildGoal(-1);
  buildGoal(1);
  const gFloorMesh = mergeBucket(goalFloorParts, gFloorMat, group, disposables, { receiveShadow: true });
  if (gFloorMesh) shadowReceivers.push(gFloorMesh);

  // -------------------------------------------------------------------------
  // 3. MULTI-TIERED STADIUM BOWL & SEAT SLOT GENERATION
  // -------------------------------------------------------------------------
  const seatSlots: SeatSlot[] = [];
  const allSeatTransforms: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
  const cBlueSeat = new THREE.Color('#0c4a6e');
  const cOrangeSeat = new THREE.Color('#7c2d12');
  const cNeutralSeat = new THREE.Color('#1e293b');
  const seatDummy = new THREE.Object3D();

  // Helper to build stepped risers AND populate accurate seat positions
  const buildTier = (
    startOffset: number,
    startY: number,
    rows: number,
    rowDepth: number,
    rowRise: number,
    isUpper: boolean
  ) => {
    const profile: Array<{ offset: number; y: number }> = [];
    profile.push({ offset: startOffset, y: startY - 1.4 });
    for (let r = 0; r < rows; r++) {
      const off = startOffset + r * rowDepth;
      const y = startY + r * rowRise;
      profile.push({ offset: off, y });
      profile.push({ offset: off + rowDepth, y });
    }
    const endOff = startOffset + rows * rowDepth;
    const endY = startY + (rows - 1) * rowRise + 1.6;
    profile.push({ offset: endOff, y: endY });
    profile.push({ offset: endOff + 0.8, y: endY });
    profile.push({ offset: endOff + 0.8, y: 0 });

    const tierGeo = buildSweptRingGeometry(
      closedPerimeter,
      profile,
      isUpper ? undefined : isGoalCutout
    );
    concreteParts.push(normalizeForMerge(tierGeo));
    tierGeo.dispose();

    for (let r = 0; r < rows; r++) {
      const rowOff = startOffset + r * rowDepth + rowDepth * 0.52;
      const rowY = startY + r * rowRise;
      const ring = offsetPerimeter(basePerimeter, rowOff);

      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        const count = Math.max(1, Math.floor(segLen / 1.35));

        for (let k = 0; k < count; k++) {
          if (i % 7 === 0 && k === 0) continue;

          const t = (k + 0.5) / count;
          const sx = a.x + (b.x - a.x) * t;
          const sz = a.z + (b.z - a.z) * t;
          if (!isUpper && isGoalCutout(sx, sz)) continue;
          const nx = a.nx + (b.nx - a.nx) * t;
          const nz = a.nz + (b.nz - a.nz) * t;

          const inwardYaw = Math.atan2(-sx * 0.65 - nx * 28, -sz * 0.65 - nz * 28);

          seatDummy.position.set(sx, rowY + 0.14, sz);
          seatDummy.rotation.set(0, inwardYaw, 0);
          seatDummy.scale.set(1, 1, 1);
          seatDummy.updateMatrix();

          const teamBias: 'blue' | 'orange' | 'neutral' =
            sz < -8 ? 'blue' : sz > 8 ? 'orange' : 'neutral';
          const seatColor =
            teamBias === 'blue'
              ? cBlueSeat
              : teamBias === 'orange'
                ? cOrangeSeat
                : cNeutralSeat;

          allSeatTransforms.push({ m: seatDummy.matrix.clone(), c: seatColor });

          const hash = Math.abs(Math.sin(sx * 12.9898 + sz * 78.233 + r * 37.7)) % 1;
          const occThreshold = isUpper ? 0.68 : 0.80;
          if (hash < occThreshold) {
            seatSlots.push({
              x: sx,
              y: rowY + 0.24,
              z: sz,
              yaw: inwardYaw,
              azim: Math.atan2(sz, sx),
              teamBias,
            });
          }
        }
      }
    }
  };

  // Lower bowl (8 rows) & Upper bowl (8 rows) -> 1 merged concrete mesh + 1 single seat InstancedMesh
  buildTier(3.5, 1.6, 8, 1.0, 0.52, false);
  buildTier(13.5, 6.8, 8, 1.05, 0.68, true);

  const seatGeo = new THREE.BoxGeometry(0.38, 0.28, 0.36);
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.08,
  });
  disposables.push(seatGeo, seatMat);
  const seatInst = new THREE.InstancedMesh(seatGeo, seatMat, allSeatTransforms.length);
  allSeatTransforms.forEach((st, idx) => {
    seatInst.setMatrixAt(idx, st.m);
    seatInst.setColorAt(idx, st.c);
  });
  seatInst.instanceMatrix.needsUpdate = true;
  if (seatInst.instanceColor) seatInst.instanceColor.needsUpdate = true;
  seatInst.computeBoundingSphere();
  group.add(seatInst);

  // Mid Concourse Walkway + Glowing LED Perimeter Ribbon Fascia (skip over goal cutout)
  const ribbonGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: 11.2, y: 5.2 },
      { offset: 11.2, y: 6.3 },
    ],
    isGoalCutout
  );
  const ribbonMat = new THREE.MeshStandardMaterial({
    map: ribbonTex,
    emissiveMap: ribbonTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.2,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  group.add(ribbonMesh);
  disposables.push(ribbonGeo, ribbonMat);

  // Concourse deck connecting lower top to upper front (merged into concreteParts!)
  const concourseGeo = buildSweptRingGeometry(
    closedPerimeter,
    [
      { offset: 11.3, y: 5.2 },
      { offset: 13.5, y: 5.2 },
      { offset: 13.5, y: 6.8 },
    ],
    isGoalCutout
  );
  concreteParts.push(normalizeForMerge(concourseGeo));
  concourseGeo.dispose();

  // -------------------------------------------------------------------------
  // 4. CANTILEVERED STADIUM ROOF CANOPY & STEEL ARCH TRUSSES (above CEILING_H)
  // -------------------------------------------------------------------------
  const roofGeo = buildSweptRingGeometry(closedPerimeter, [
    { offset: 9.5, y: ceilH + 4.5 },
    { offset: 24.0, y: ceilH + 3.0 },
    { offset: 24.4, y: ceilH + 2.1 },
    { offset: 9.5, y: ceilH + 3.7 },
  ]);
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x161c26,
    metalness: 0.72,
    roughness: 0.38,
    side: THREE.DoubleSide,
  });
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = false;
  group.add(roofMesh);
  disposables.push(roofGeo, roofMat);

  // Radial cantilever roof truss ribs around the stadium (merged into brushedAlumParts)
  const trussGeo = new THREE.BoxGeometry(0.6, 0.95, 15.0);
  for (let i = 0; i < basePerimeter.length; i += 4) {
    const p = basePerimeter[i];
    dummy.position.set(p.x + p.nx * 16.5, ceilH + 3.6, p.z + p.nz * 16.5);
    dummy.rotation.set(0, Math.atan2(p.nx, p.nz), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    brushedAlumParts.push(normalizeForMerge(trussGeo, dummy.matrix));
  }
  trussGeo.dispose();

  // -------------------------------------------------------------------------
  // 5. 4 CORNER FLOODLIGHT TOWERS (Merged into shared material buckets)
  // -------------------------------------------------------------------------
  const pylonGeo = new THREE.CylinderGeometry(0.6, 1.0, 22, 8);
  const boomGeo = new THREE.BoxGeometry(0.85, 0.85, 5.8);
  const panelFrameGeo = new THREE.BoxGeometry(8.2, 4.1, 0.65);
  const ledFaceGeo = new THREE.PlaneGeometry(7.5, 3.5);

  const cornerCoords: Array<[number, number]> = [
    [-(ARENA.HALF_W + 12), -(ARENA.HALF_L + 12)],
    [ARENA.HALF_W + 12, -(ARENA.HALF_L + 12)],
    [-(ARENA.HALF_W + 12), ARENA.HALF_L + 12],
    [ARENA.HALF_W + 12, ARENA.HALF_L + 12],
  ];

  const floodY = ceilH + 10.0;
  const lightShaftGroup = new THREE.Group();
  lightShaftGroup.visible = false;
  group.add(lightShaftGroup);
  const shaftGeo = new THREE.ConeGeometry(16.5, 58, 16, 1, true);
  shaftGeo.translate(0, -29, 0);
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.005,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(shaftMat);

  const sharedFloodLedMat = new THREE.MeshStandardMaterial({
    color: 0xfff7ed,
    emissive: 0xfff3d6,
    emissiveIntensity: 1.45,
    roughness: 0.15,
  });
  floodlightMaterials.push(sharedFloodLedMat);
  disposables.push(sharedFloodLedMat);

  const shaftParts: THREE.BufferGeometry[] = [];

  for (const [tx, tz] of cornerCoords) {
    const yaw = Math.atan2(-tx, -tz);
    _parentDummy.position.set(tx, 0, tz);
    _parentDummy.rotation.set(0, yaw, 0);
    _parentDummy.scale.set(1, 1, 1);
    _parentDummy.updateMatrix();

    _mergeDummy.position.set(0, floodY - 11.5, 0);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    darkSteelParts.push(normalizeForMerge(pylonGeo, _composedMat));

    _mergeDummy.position.set(0, floodY - 0.6, 2.5);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    brushedAlumParts.push(normalizeForMerge(boomGeo, _composedMat));

    _mergeDummy.position.set(0, floodY, 4.9);
    _mergeDummy.rotation.set(0.36, 0, 0);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    darkSteelParts.push(normalizeForMerge(panelFrameGeo, _composedMat));

    _mergeDummy.position.set(0, floodY, 5.25);
    _mergeDummy.rotation.set(0.36, 0, 0);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    floodLedParts.push(normalizeForMerge(ledFaceGeo, _composedMat));

    // Volumetric Floodlight Shaft Cone (active in Ultra mode, merged into 1 draw call!)
    const sx = tx + Math.sin(yaw) * 5.2;
    const sz = tz + Math.cos(yaw) * 5.2;
    _mergeDummy.position.set(sx, floodY - 0.6, sz);
    _mergeDummy.lookAt(0, 1.5, 0);
    _mergeDummy.rotateX(-Math.PI / 2);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    shaftParts.push(normalizeForMerge(shaftGeo, _mergeDummy.matrix));
  }
  pylonGeo.dispose();
  boomGeo.dispose();
  panelFrameGeo.dispose();
  ledFaceGeo.dispose();
  shaftGeo.dispose();

  const floodLedMesh = mergeBucket(floodLedParts, sharedFloodLedMat, group, disposables);
  mergeBucket(shaftParts, shaftMat, lightShaftGroup, disposables);

  // -------------------------------------------------------------------------
  // 6. OVERHEAD HANGING PRO BROADCAST JUMBOTRON SCOREBOARD (Composite Hoist Rig)
  // -------------------------------------------------------------------------
  const jumboStowedY = ceilH + 9.4;
  const jumboLoweredY = Math.min(10.0, Math.max(6.8, ceilH * 0.44));
  const jumboAnchorY = ceilH + 11.8;
  let jumboDropState = 0;
  let jumboVelState = 0;
  let jumboWinnerState: 'blue' | 'orange' | null = null;
  let lastJumboKey = '';

  const jumboRigGroup = new THREE.Group();
  jumboRigGroup.position.set(0, jumboStowedY, 0);
  group.add(jumboRigGroup);

  // Core steel cabinet + upper winch spider hub + lower projector bezel
  const jumboCoreParts: THREE.BufferGeometry[] = [];
  const jumboCoreBox = new THREE.BoxGeometry(11.1, 5.3, 11.1);
  _mergeDummy.position.set(0, 0, 0);
  _mergeDummy.rotation.set(0, 0, 0);
  _mergeDummy.scale.set(1, 1, 1);
  _mergeDummy.updateMatrix();
  jumboCoreParts.push(normalizeForMerge(jumboCoreBox, _mergeDummy.matrix));
  jumboCoreBox.dispose();

  const spiderHubGeo = new THREE.BoxGeometry(4.2, 0.82, 4.2);
  _mergeDummy.position.set(0, 3.62, 0);
  _mergeDummy.updateMatrix();
  jumboCoreParts.push(normalizeForMerge(spiderHubGeo, _mergeDummy.matrix));
  spiderHubGeo.dispose();

  const underPodGeo = new THREE.CylinderGeometry(2.6, 2.1, 0.45, 16);
  _mergeDummy.position.set(0, -2.92, 0);
  _mergeDummy.updateMatrix();
  jumboCoreParts.push(normalizeForMerge(underPodGeo, _mergeDummy.matrix));
  underPodGeo.dispose();

  mergeBucket(jumboCoreParts, darkSteelMat, jumboRigGroup, disposables);

  // 4 HD LED screen faces
  const jumboScreenMat = new THREE.MeshStandardMaterial({
    map: jumbotronTex,
    emissiveMap: jumbotronTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.98,
    roughness: 0.2,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  const screenGeo = new THREE.PlaneGeometry(10.35, 4.5);
  disposables.push(jumboScreenMat);

  for (let i = 0; i < 4; i++) {
    if (i === 0) {
      _mergeDummy.position.set(0, 0, 5.6);
      _mergeDummy.rotation.set(0, 0, 0);
    } else if (i === 1) {
      _mergeDummy.position.set(0, 0, -5.6);
      _mergeDummy.rotation.set(0, Math.PI, 0);
    } else if (i === 2) {
      _mergeDummy.position.set(5.6, 0, 0);
      _mergeDummy.rotation.set(0, Math.PI / 2, 0);
    } else {
      _mergeDummy.position.set(-5.6, 0, 0);
      _mergeDummy.rotation.set(0, -Math.PI / 2, 0);
    }
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    jumboScreenParts.push(normalizeForMerge(screenGeo, _mergeDummy.matrix));
  }
  screenGeo.dispose();
  const jumboScreenMesh = mergeBucket(jumboScreenParts, jumboScreenMat, jumboRigGroup, disposables);

  // Brushed aluminum crown collars, corner bumper columns & angled upper truss arms
  const jumboAlumParts: THREE.BufferGeometry[] = [];
  const jumboRingGeo = new THREE.BoxGeometry(11.85, 0.56, 11.85);
  for (const ry of [2.72, -2.72]) {
    _mergeDummy.position.set(0, ry, 0);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    jumboAlumParts.push(normalizeForMerge(jumboRingGeo, _mergeDummy.matrix));
  }
  jumboRingGeo.dispose();

  const cornerPillarGeo = new THREE.BoxGeometry(0.56, 6.15, 0.56);
  for (const [cx, cz] of [
    [-5.62, -5.62],
    [5.62, -5.62],
    [-5.62, 5.62],
    [5.62, 5.62],
  ]) {
    _mergeDummy.position.set(cx, 0, cz);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    jumboAlumParts.push(normalizeForMerge(cornerPillarGeo, _mergeDummy.matrix));

    const trussCurve = new THREE.LineCurve3(
      new THREE.Vector3(cx * 0.84, 2.9, cz * 0.84),
      new THREE.Vector3(Math.sign(cx) * 1.8, 3.65, Math.sign(cz) * 1.8)
    );
    const trussGeo = new THREE.TubeGeometry(trussCurve, 1, 0.16, 6, false);
    jumboAlumParts.push(normalizeForMerge(trussGeo));
    trussGeo.dispose();
  }
  cornerPillarGeo.dispose();
  mergeBucket(jumboAlumParts, brushedAlumMat, jumboRigGroup, disposables);

  // Dynamic Emissive LED Beacon & Rim Lighting System (corner strobes + crown LED strips + under-ring)
  const jumboBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.1,
  });
  disposables.push(jumboBeaconMat);

  const jumboBeaconParts: THREE.BufferGeometry[] = [];
  const trimBarGeo = new THREE.BoxGeometry(11.98, 0.14, 11.98);
  for (const ty of [2.42, -2.42]) {
    _mergeDummy.position.set(0, ty, 0);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    jumboBeaconParts.push(normalizeForMerge(trimBarGeo, _mergeDummy.matrix));
  }
  trimBarGeo.dispose();

  const beaconDomeGeo = new THREE.SphereGeometry(0.32, 10, 8);
  for (const [bx, bz] of [
    [-5.65, -5.65],
    [5.65, -5.65],
    [-5.65, 5.65],
    [5.65, 5.65],
  ]) {
    _mergeDummy.position.set(bx, 3.18, bz);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 0.8, 1);
    _mergeDummy.updateMatrix();
    jumboBeaconParts.push(normalizeForMerge(beaconDomeGeo, _mergeDummy.matrix));
  }
  beaconDomeGeo.dispose();

  const underGlowRingGeo = new THREE.TorusGeometry(2.15, 0.11, 8, 24);
  _mergeDummy.position.set(0, -3.15, 0);
  _mergeDummy.rotation.set(Math.PI / 2, 0, 0);
  _mergeDummy.scale.set(1, 1, 1);
  _mergeDummy.updateMatrix();
  jumboBeaconParts.push(normalizeForMerge(underGlowRingGeo, _mergeDummy.matrix));
  underGlowRingGeo.dispose();

  mergeBucket(jumboBeaconParts, jumboBeaconMat, jumboRigGroup, disposables);

  // Overhead Ceiling Docking Winch Gantry + Spinning Winch Drums + Tension Cables
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.82, roughness: 0.36 });
  disposables.push(cableMat);
  const cableAnchorZ = Math.max(14, ARENA.HALF_L * 0.58);
  const cableAnchors: Array<[number, number]> = [
    [-(ARENA.HALF_W + 5), -cableAnchorZ],
    [ARENA.HALF_W + 5, -cableAnchorZ],
    [-(ARENA.HALF_W + 5), cableAnchorZ],
    [ARENA.HALF_W + 5, cableAnchorZ],
  ];
  for (const [ax, az] of cableAnchors) {
    const start = new THREE.Vector3(Math.sign(ax) * 5.0, jumboAnchorY, Math.sign(az) * 5.0);
    const end = new THREE.Vector3(ax, ceilH + 4.3, az);
    const curve = new THREE.LineCurve3(start, end);
    const cGeo = new THREE.TubeGeometry(curve, 2, 0.11, 6, false);
    cableParts.push(normalizeForMerge(cGeo));
    cGeo.dispose();
  }

  // Ceiling gantry frame bars around winch anchors
  const gantryCrossGeo = new THREE.BoxGeometry(10.6, 0.45, 0.55);
  for (const gz of [-5.0, 5.0]) {
    _mergeDummy.position.set(0, jumboAnchorY, gz);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    cableParts.push(normalizeForMerge(gantryCrossGeo, _mergeDummy.matrix));
  }
  gantryCrossGeo.dispose();
  const cableMesh = mergeBucket(cableParts, cableMat, group, disposables);

  // Rotating ceiling cable winch drums (spin dynamically during descent/retraction)
  const winchDrumGroup = new THREE.Group();
  winchDrumGroup.position.set(0, jumboAnchorY, 0);
  const winchDrumGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.9, 12);
  winchDrumGeo.rotateZ(Math.PI / 2);
  const winchDrums: THREE.Mesh[] = [];
  for (const [wx, wz] of [
    [-5.0, -5.0],
    [5.0, -5.0],
    [-5.0, 5.0],
    [5.0, 5.0],
  ]) {
    const dm = new THREE.Mesh(winchDrumGeo, brushedAlumMat);
    dm.position.set(wx, 0, wz);
    winchDrumGroup.add(dm);
    winchDrums.push(dm);
  }
  disposables.push(winchDrumGeo);
  group.add(winchDrumGroup);

  // 8 vertical + stabilizer hoist cables stretching seamlessly from roof winches to lowered scoreboard
  const jumboHoistGroup = new THREE.Group();
  jumboHoistGroup.position.set(0, jumboAnchorY, 0);
  const hoistParts: THREE.BufferGeometry[] = [];
  const hoistUnitGeo = new THREE.CylinderGeometry(0.095, 0.095, 1.0, 6);
  for (const [hx, hz] of [
    [-5.0, -5.0],
    [5.0, -5.0],
    [-5.0, 5.0],
    [5.0, 5.0],
    [-1.7, -1.7],
    [1.7, -1.7],
    [-1.7, 1.7],
    [1.7, 1.7],
  ]) {
    _mergeDummy.position.set(hx, -0.5, hz);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    hoistParts.push(normalizeForMerge(hoistUnitGeo, _mergeDummy.matrix));
  }
  hoistUnitGeo.dispose();
  mergeBucket(hoistParts, cableMat, jumboHoistGroup, disposables);
  jumboHoistGroup.scale.y = 0.05;
  jumboHoistGroup.visible = false;
  group.add(jumboHoistGroup);

  // -------------------------------------------------------------------------
  // 7. ULTRA ATMOSPHERIC FLOATING DUST / SPARK PARTICLES
  // -------------------------------------------------------------------------
  const dustCount = 180;
  const dustPositions = new Float32Array(dustCount * 3);
  let dustSeed = 61923;
  const dustRand = () => {
    dustSeed = (dustSeed * 1664525 + 1013904223) >>> 0;
    return dustSeed / 4294967296;
  };
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (dustRand() * 2 - 1) * (ARENA.HALF_W - 1.5);
    dustPositions[i * 3 + 1] = 1.2 + dustRand() * (ceilH - 2.2);
    dustPositions[i * 3 + 2] = (dustRand() * 2 - 1) * (ARENA.HALF_L - 1.5);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xbae6fd,
    size: 0.22,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.visible = false;
  group.add(dustPoints);
  disposables.push(dustGeo, dustMat);

  // -------------------------------------------------------------------------
  // 8. THREE DISTINCT EXTERIOR STADIUM ENVIRONMENTS (hidden in Low / Nokia mode)
  // -------------------------------------------------------------------------
  let isDisposed = false;
  const exteriorRoot = new THREE.Group();
  group.add(exteriorRoot);

  const cyberExteriorGroup = new THREE.Group();
  const sunsetExteriorGroup = new THREE.Group();
  const orbitalExteriorGroup = new THREE.Group();
  exteriorRoot.add(cyberExteriorGroup, sunsetExteriorGroup, orbitalExteriorGroup);

  // Shared exterior ground plane & promenade ring (inside exteriorRoot so Low hides heavy horizon)
  const worldGroundGeo = new THREE.CircleGeometry(520, 48);
  worldGroundGeo.rotateX(-Math.PI / 2);
  const worldGroundMat = new THREE.MeshStandardMaterial({
    color: 0x111722,
    roughness: 0.92,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: 4,
    polygonOffsetUnits: 4,
  });
  const worldGround = new THREE.Mesh(worldGroundGeo, worldGroundMat);
  worldGround.position.y = -0.38;
  worldGround.receiveShadow = false;
  exteriorRoot.add(worldGround);
  disposables.push(worldGroundGeo, worldGroundMat);

  const plazaRingGeo = buildSweptRingGeometry(closedPerimeter, [
    { offset: 22.0, y: -0.22 },
    { offset: 32.0, y: -0.22 },
  ]);
  const plazaRingMat = new THREE.MeshStandardMaterial({
    color: 0x1e2634,
    roughness: 0.85,
    metalness: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: 3,
    polygonOffsetUnits: 3,
  });
  const plazaRing = new THREE.Mesh(plazaRingGeo, plazaRingMat);
  plazaRing.receiveShadow = false;
  exteriorRoot.add(plazaRing);
  disposables.push(plazaRingGeo, plazaRingMat);

  // --- THEME A: NEON TOKYO (Instanced Skyscrapers + Glowing Windows + Holo Billboards) ---
  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  towerGeo.translate(0, 0.5, 0);
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x0b101b,
    roughness: 0.35,
    metalness: 0.72,
  });
  const winGeo = new THREE.PlaneGeometry(1, 1);
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  disposables.push(towerGeo, towerMat, winGeo, winMat);

  const towerCount = 44;
  const towerInst = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);
  const winMatrices: THREE.Matrix4[] = [];
  const winColors: THREE.Color[] = [];
  const cCyan = new THREE.Color('#00f0ff');
  const cMagenta = new THREE.Color('#ff2a6d');
  const cNeonOrange = new THREE.Color('#ff7b00');

  for (let i = 0; i < towerCount; i++) {
    const a = (i / towerCount) * Math.PI * 2 + 0.06;
    const rad = 115 + (i % 4) * 28 + ((i * 17) % 15);
    const bx = Math.cos(a) * rad * 0.94;
    const bz = Math.sin(a) * rad * 1.16;
    const bw = 11 + (i % 5) * 3.5;
    const bd = 11 + ((i + 2) % 4) * 3.5;
    const bh = 34 + ((i * 29) % 58);
    const yaw = -a + Math.PI * 0.5;

    dummy.position.set(bx, -0.2, bz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(bw, bh, bd);
    dummy.updateMatrix();
    towerInst.setMatrixAt(i, dummy.matrix);

    const stripes = 4 + (i % 3);
    for (let s = 0; s < stripes; s++) {
      const wy = 8 + (s / stripes) * (bh - 10);
      const nx = Math.sin(yaw);
      const nz = Math.cos(yaw);
      dummy.position.set(bx + nx * (bd * 0.5 + 0.12), wy, bz + nz * (bd * 0.5 + 0.12));
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(bw * 0.74, 1.15, 1);
      dummy.updateMatrix();
      winMatrices.push(dummy.matrix.clone());
      winColors.push((i + s) % 3 === 0 ? cCyan : (i + s) % 3 === 1 ? cMagenta : cNeonOrange);
    }
  }
  towerInst.instanceMatrix.needsUpdate = true;
  towerInst.computeBoundingSphere();
  cyberExteriorGroup.add(towerInst);

  const winInst = new THREE.InstancedMesh(winGeo, winMat, winMatrices.length);
  winMatrices.forEach((m, idx) => {
    winInst.setMatrixAt(idx, m);
    winInst.setColorAt(idx, winColors[idx]);
  });
  winInst.instanceMatrix.needsUpdate = true;
  if (winInst.instanceColor) winInst.instanceColor.needsUpdate = true;
  winInst.computeBoundingSphere();
  cyberExteriorGroup.add(winInst);

  // Floating Holographic Scoreboards above both goals
  const holoBlueTex = createHoloBoardTexture(true);
  const holoOrangeTex = createHoloBoardTexture(false);
  const holoGeo = new THREE.PlaneGeometry(24, 9);
  const holoBlueMat = new THREE.MeshBasicMaterial({
    map: holoBlueTex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const holoOrangeMat = new THREE.MeshBasicMaterial({
    map: holoOrangeTex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const holoBlueMesh = new THREE.Mesh(holoGeo, holoBlueMat);
  holoBlueMesh.position.set(0, ceilH + 7.5, -(ARENA.HALF_L + 14));
  const holoOrangeMesh = new THREE.Mesh(holoGeo, holoOrangeMat);
  holoOrangeMesh.position.set(0, ceilH + 7.5, ARENA.HALF_L + 14);
  holoOrangeMesh.rotation.y = Math.PI;
  cyberExteriorGroup.add(holoBlueMesh, holoOrangeMesh);
  disposables.push(holoBlueTex, holoOrangeTex, holoGeo, holoBlueMat, holoOrangeMat);

  // --- THEME B: SOLAR OASIS (Sandstone Desert Monoliths & Pyramids + Oasis Park) ---
  const monoGeo = new THREE.CylinderGeometry(3.2, 8.8, 1, 4);
  monoGeo.rotateY(Math.PI / 4);
  monoGeo.translate(0, 0.5, 0);
  const monoMat = new THREE.MeshStandardMaterial({
    color: 0xb48a5a,
    roughness: 0.88,
    metalness: 0.08,
  });
  const capGeo = new THREE.OctahedronGeometry(2.8, 0);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.6,
  });
  disposables.push(monoGeo, monoMat, capGeo, capMat);

  const monoCount = 24;
  const monoInst = new THREE.InstancedMesh(monoGeo, monoMat, monoCount);
  const capInst = new THREE.InstancedMesh(capGeo, capMat, monoCount);
  for (let i = 0; i < monoCount; i++) {
    const a = (i / monoCount) * Math.PI * 2 + 0.12;
    const rad = 148 + (i % 4) * 32;
    const mx = Math.cos(a) * rad * 0.95;
    const mz = Math.sin(a) * rad * 1.15;
    const mh = 22 + ((i * 19) % 32);
    const mw = 1.1 + (i % 3) * 0.42;

    dummy.position.set(mx, -0.2, mz);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(mw, mh, mw);
    dummy.updateMatrix();
    monoInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(mx, mh + 3.2, mz);
    dummy.rotation.set(0, a + i, 0);
    dummy.scale.set(1, 1.35, 1);
    dummy.updateMatrix();
    capInst.setMatrixAt(i, dummy.matrix);
  }
  monoInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  monoInst.computeBoundingSphere();
  capInst.computeBoundingSphere();
  sunsetExteriorGroup.add(monoInst, capInst);

  // --- THEME C: ORBITAL ZERO-G (Rotating Ringed Planet + Instanced Starfield + Floating Space Rings) ---
  const starGeo = new THREE.IcosahedronGeometry(0.65, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const starCount = 580;
  const starInst = new THREE.InstancedMesh(starGeo, starMat, starCount);
  const starColorPalette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#bae6fd'),
    new THREE.Color('#fde68a'),
    new THREE.Color('#93c5fd'),
  ];
  let starSeed = 204811;
  const starRand = () => {
    starSeed = (starSeed * 1664525 + 1013904223) >>> 0;
    return starSeed / 4294967296;
  };
  for (let i = 0; i < starCount; i++) {
    const theta = starRand() * Math.PI * 2;
    const phi = Math.acos(0.05 + starRand() * 0.92); // upper hemisphere & horizon
    const r = 260 + starRand() * 110;
    dummy.position.set(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi) - 10,
      r * Math.sin(phi) * Math.sin(theta)
    );
    dummy.rotation.set(0, 0, 0);
    const sc = 0.55 + starRand() * 1.1;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    starInst.setMatrixAt(i, dummy.matrix);
    starInst.setColorAt(i, starColorPalette[i % starColorPalette.length]);
  }
  starInst.instanceMatrix.needsUpdate = true;
  if (starInst.instanceColor) starInst.instanceColor.needsUpdate = true;
  starInst.computeBoundingSphere();
  orbitalExteriorGroup.add(starInst);
  disposables.push(starGeo, starMat);

  const planetTex = createPlanetTexture();
  const planetRingTex = createPlanetRingTexture();
  const planetGeo = new THREE.SphereGeometry(86, 40, 28);
  const planetMat = new THREE.MeshStandardMaterial({
    map: planetTex,
    roughness: 0.72,
    metalness: 0.08,
    emissive: 0x0a2540,
    emissiveIntensity: 0.35,
  });
  const planetMesh = new THREE.Mesh(planetGeo, planetMat);
  planetMesh.position.set(-135, 68, -210);

  const planetRingGeo = new THREE.RingGeometry(112, 206, 64);
  planetRingGeo.rotateX(-Math.PI / 2);
  const planetRingMat = new THREE.MeshBasicMaterial({
    map: planetRingTex,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const planetRingMesh = new THREE.Mesh(planetRingGeo, planetRingMat);
  planetRingMesh.rotation.set(0.32, 0.25, -0.28);
  planetMesh.add(planetRingMesh);
  orbitalExteriorGroup.add(planetMesh);
  disposables.push(planetTex, planetRingTex, planetGeo, planetMat, planetRingGeo, planetRingMat);

  // Zero-G Floating Space Station Rings orbiting outer perimeter
  const orbitRingGeo = new THREE.TorusGeometry(96, 0.55, 8, 72);
  orbitRingGeo.rotateX(Math.PI / 2);
  const orbitRingMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x2563eb,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.8,
  });
  const orbitRingA = new THREE.Mesh(orbitRingGeo, orbitRingMat);
  orbitRingA.position.y = ceilH + 6;
  orbitRingA.rotation.x = 0.08;
  const orbitRingB = new THREE.Mesh(orbitRingGeo, orbitRingMat);
  orbitRingB.position.y = ceilH + 14;
  orbitRingB.scale.setScalar(1.22);
  orbitRingB.rotation.z = -0.09;
  orbitalExteriorGroup.add(orbitRingA, orbitRingB);
  disposables.push(orbitRingGeo, orbitRingMat);

  // -------------------------------------------------------------------------
  // 9. ARCHITECTURAL DETAIL LAYERS (Merged directly into main material buckets!)
  // -------------------------------------------------------------------------
  const spotLensParts: THREE.BufferGeometry[] = [];

  // Exterior Flying Buttress Diagonal Struts along glass ribs
  const buttressGeo = new THREE.BoxGeometry(0.46, 16.5, 0.72);
  for (let i = 0; i < basePerimeter.length; i += 4) {
    const p = basePerimeter[i];
    if (isGoalOpening(p.x, p.z)) continue;
    const yaw = Math.atan2(p.nx, p.nz);
    dummy.position.set(p.x + p.nx * 3.8, 11.4, p.z + p.nz * 3.8);
    dummy.rotation.set(0, yaw, 0);
    dummy.rotateX(-0.38);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    brushedAlumParts.push(normalizeForMerge(buttressGeo, dummy.matrix));
  }
  buttressGeo.dispose();

  // 4 Monumental Corner Stadium Pylon Spires with Glowing Beacon Caps
  const spireBaseGeo = new THREE.CylinderGeometry(1.1, 2.2, 34, 6);
  const spireRingGeo = new THREE.TorusGeometry(1.5, 0.2, 8, 24);
  spireRingGeo.rotateX(Math.PI / 2);
  const cornerSpireCoords: Array<[number, number, boolean]> = [
    [-(ARENA.HALF_W + 4.5), -(ARENA.HALF_L + 4.5), true],
    [ARENA.HALF_W + 4.5, -(ARENA.HALF_L + 4.5), true],
    [-(ARENA.HALF_W + 4.5), ARENA.HALF_L + 4.5, false],
    [ARENA.HALF_W + 4.5, ARENA.HALF_L + 4.5, false],
  ];
  for (const [cx, cz, isBlueCorner] of cornerSpireCoords) {
    _parentDummy.position.set(cx, 0, cz);
    _parentDummy.rotation.set(0, 0, 0);
    _parentDummy.scale.set(1, 1, 1);
    _parentDummy.updateMatrix();

    _mergeDummy.position.set(0, 17, 0);
    _mergeDummy.rotation.set(0, 0, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    darkSteelParts.push(normalizeForMerge(spireBaseGeo, _composedMat));

    const beaconParts = isBlueCorner ? blueNeonParts : orangeNeonParts;
    _mergeDummy.position.set(0, 26, 0);
    _mergeDummy.scale.set(1, 1, 1);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    beaconParts.push(normalizeForMerge(spireRingGeo, _composedMat));

    _mergeDummy.position.set(0, 32, 0);
    _mergeDummy.scale.setScalar(0.8);
    _mergeDummy.updateMatrix();
    _composedMat.multiplyMatrices(_parentDummy.matrix, _mergeDummy.matrix);
    beaconParts.push(normalizeForMerge(spireRingGeo, _composedMat));
  }
  spireBaseGeo.dispose();
  spireRingGeo.dispose();

  // Ceiling Overhead Stadium Spotlight Pods (mounted along truss intersections)
  const spotCanGeo = new THREE.CylinderGeometry(0.48, 0.64, 0.95, 10);
  const spotLensGeo = new THREE.CircleGeometry(0.55, 12);
  spotLensGeo.rotateX(Math.PI / 2);
  const spotLensMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  disposables.push(spotLensMat);
  for (const bx of [-maxBeamX, 0, maxBeamX]) {
    for (const bz of [-maxBeamZ, -maxBeamZ * 0.34, maxBeamZ * 0.34, maxBeamZ]) {
      dummy.position.set(bx, ceilH + 0.12, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      darkSteelParts.push(normalizeForMerge(spotCanGeo, dummy.matrix));

      dummy.position.set(bx, ceilH - 0.36, bz);
      dummy.updateMatrix();
      spotLensParts.push(normalizeForMerge(spotLensGeo, dummy.matrix));
    }
  }
  spotCanGeo.dispose();
  spotLensGeo.dispose();

  // Goal Tunnel Architectural Rib Arches
  const archBarGeo = new THREE.BoxGeometry(ARENA.GOAL_HALF_W * 2 + 0.8, 0.34, 0.36);
  const archSideGeo = new THREE.BoxGeometry(0.36, ARENA.GOAL_H + 0.4, 0.36);
  for (const side of [-1, 1] as const) {
    const glowParts = side === -1 ? blueNeonParts : orangeNeonParts;
    for (const depthOff of [1.8, 3.8, 5.8]) {
      const gz = side * (ARENA.HALF_L + depthOff);
      _mergeDummy.position.set(0, ARENA.GOAL_H + 0.16, gz);
      _mergeDummy.rotation.set(0, 0, 0);
      _mergeDummy.scale.set(1, 1, 1);
      _mergeDummy.updateMatrix();
      darkSteelParts.push(normalizeForMerge(archBarGeo, _mergeDummy.matrix));

      _mergeDummy.position.set(0, ARENA.GOAL_H - 0.04, gz);
      _mergeDummy.scale.set(0.96, 0.38, 0.42);
      _mergeDummy.updateMatrix();
      glowParts.push(normalizeForMerge(archBarGeo, _mergeDummy.matrix));

      for (const sx of [-1, 1]) {
        _mergeDummy.position.set(sx * (ARENA.GOAL_HALF_W + 0.25), ARENA.GOAL_H * 0.5, gz);
        _mergeDummy.scale.set(1, 1, 1);
        _mergeDummy.updateMatrix();
        brushedAlumParts.push(normalizeForMerge(archSideGeo, _mergeDummy.matrix));
      }
    }
  }
  archBarGeo.dispose();
  archSideGeo.dispose();

  // Flush ALL static stadium buckets together into unified merged draw calls!
  const darkSteelMesh = mergeBucket(darkSteelParts, darkSteelMat, group, disposables);
  const brushedAlumMesh = mergeBucket(brushedAlumParts, brushedAlumMat, group, disposables);
  const blueNeonMesh = mergeBucket(blueNeonParts, blueNeonMat, group, disposables);
  const orangeNeonMesh = mergeBucket(orangeNeonParts, orangeNeonMat, group, disposables);
  const concreteMesh = mergeBucket(concreteParts, concreteMat, group, disposables);
  const hexGlassMesh = mergeBucket(hexGlassParts, hexGlassMat, group, disposables, { renderOrder: 4 });
  mergeBucket(spotLensParts, spotLensMat, group, disposables);

  // Optional Parkland & Skyline GLB props (sub-meshes grouped by material for minimal InstancedMesh count!)
  interface NormalizedPropAsset {
    geometry: THREE.BufferGeometry;
    material: THREE.Material | THREE.Material[];
  }

  const normalizeGlbPropParts = (
    root: THREE.Group,
    targetHeight: number,
    emissiveBoost?: { matMatch: RegExp; color: number; intensity: number }
  ): NormalizedPropAsset[] => {
    root.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    const totalBox = new THREE.Box3();
    const partBox = new THREE.Box3();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && !/collider/i.test(mesh.name)) {
        meshes.push(mesh);
        partBox.setFromObject(mesh);
        totalBox.union(partBox);
      }
    });
    if (meshes.length === 0 || totalBox.isEmpty()) return [];

    const rawH = Math.max(0.001, totalBox.max.y - totalBox.min.y);
    const scale = targetHeight / rawH;
    const cx = (totalBox.min.x + totalBox.max.x) * 0.5;
    const minY = totalBox.min.y;
    const cz = (totalBox.min.z + totalBox.max.z) * 0.5;

    const clonedMatCache = new Map<string, THREE.Material>();
    const getClonedMat = (m: THREE.Material): { key: string; mat: THREE.Material } => {
      const srcStd = m as THREE.MeshStandardMaterial;
      const key = `${srcStd.map?.uuid ?? 'nomap'}|${srcStd.color?.getHexString?.() ?? 'fff'}|${srcStd.roughness ?? 0.5}|${srcStd.metalness ?? 0}|${srcStd.transparent ? srcStd.opacity : 1}|${srcStd.name ?? ''}`;
      const existing = clonedMatCache.get(key);
      if (existing) return { key, mat: existing };

      const c = m.clone();
      const std = c as THREE.MeshStandardMaterial;
      if (std.map) std.map.colorSpace = THREE.SRGBColorSpace;
      if (std.emissiveMap) std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      if (std.transparent && std.opacity >= 0.98) {
        std.alphaTest = Math.max(std.alphaTest || 0, 0.35);
        std.transparent = false;
        std.depthWrite = true;
      }
      if (emissiveBoost && emissiveBoost.matMatch.test(std.name || '')) {
        std.emissive = new THREE.Color(emissiveBoost.color);
        std.emissiveIntensity = emissiveBoost.intensity;
      }
      std.needsUpdate = true;
      disposables.push(c);
      if (std.map) disposables.push(std.map);
      if (std.normalMap) disposables.push(std.normalMap);
      if (std.roughnessMap) disposables.push(std.roughnessMap);
      if (std.metalnessMap) disposables.push(std.metalnessMap);
      clonedMatCache.set(key, c);
      return { key, mat: c };
    };

    const groupedByMat = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
    const standaloneParts: NormalizedPropAsset[] = [];

    for (const mesh of meshes) {
      if (Array.isArray(mesh.material)) {
        const geo = mesh.geometry.clone();
        geo.applyMatrix4(mesh.matrixWorld);
        geo.translate(-cx, -minY, -cz);
        geo.scale(scale, scale, scale);
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        disposables.push(geo);
        standaloneParts.push({
          geometry: geo,
          material: mesh.material.map((m) => getClonedMat(m).mat),
        });
      } else {
        const { key, mat } = getClonedMat(mesh.material);
        const geo = normalizeForMerge(mesh.geometry, mesh.matrixWorld);
        geo.translate(-cx, -minY, -cz);
        geo.scale(scale, scale, scale);
        let entry = groupedByMat.get(key);
        if (!entry) {
          entry = { mat, geos: [] };
          groupedByMat.set(key, entry);
        }
        entry.geos.push(geo);
      }
    }

    const parts: NormalizedPropAsset[] = [...standaloneParts];
    for (const entry of groupedByMat.values()) {
      const merged = entry.geos.length === 1 ? entry.geos[0] : mergeGeometries(entry.geos, false);
      if (entry.geos.length > 1) entry.geos.forEach((g) => g.dispose());
      if (merged) {
        merged.computeVertexNormals();
        merged.computeBoundingBox();
        merged.computeBoundingSphere();
        disposables.push(merged);
        parts.push({ geometry: merged, material: entry.mat });
      }
    }
    return parts;
  };

  let externalPropsLoadStarted = false;
  const loadExternalPropsOnce = () => {
    if (externalPropsLoadStarted || isDisposed) return;
    externalPropsLoadStarted = true;

    const propLoader = new GLTFLoader(loadingManager);
    propLoader.setDRACOLoader(getSharedDracoLoader());

    const loadPropUrl = (url: string) =>
      new Promise<THREE.Group | null>((resolve) => {
        propLoader.load(
          url,
          (gltf) => resolve(gltf.scene),
          undefined,
          () => resolve(null)
        );
      });

    void Promise.all([
      loadPropUrl('/models/stadium/tree1.glb'),
      loadPropUrl('/models/stadium/tree2.glb'),
      loadPropUrl('/models/stadium/streetlight.glb'),
      loadPropUrl('/models/stadium/lamp_stand.glb'),
      loadPropUrl('/models/stadium/bench.glb'),
      loadPropUrl('/models/stadium/building1.glb'),
      loadPropUrl('/models/stadium/building2.glb'),
    ]).then(([t1Scene, t2Scene, streetScene, lampScene, benchScene, b1Scene, b2Scene]) => {
      const disposeRawScene = (sc: THREE.Group | null, keepTextures: boolean) => {
        if (!sc) return;
        sc.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (m.isMesh) {
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats) {
              if (!mat) continue;
              if (!keepTextures) {
                const std = mat as THREE.MeshStandardMaterial;
                std.map?.dispose();
                std.normalMap?.dispose();
                std.roughnessMap?.dispose();
                std.metalnessMap?.dispose();
              }
              mat.dispose();
            }
          }
        });
      };

      if (isDisposed) {
        [t1Scene, t2Scene, streetScene, lampScene, benchScene, b1Scene, b2Scene].forEach((s) =>
          disposeRawScene(s, false)
        );
        return;
      }

      const t1 = t1Scene ? normalizeGlbPropParts(t1Scene, 5.8) : [];
      const t2 = t2Scene ? normalizeGlbPropParts(t2Scene, 6.8) : [];
      const street = streetScene
        ? normalizeGlbPropParts(streetScene, 4.6, { matMatch: /light/i, color: 0xffe4a0, intensity: 2.0 })
        : [];
      const lamp = lampScene
        ? normalizeGlbPropParts(lampScene, 1.9, { matMatch: /lamp|light|glass/i, color: 0xfef3c7, intensity: 0.7 })
        : [];
      const bench = benchScene ? normalizeGlbPropParts(benchScene, 0.65) : [];
      const bldg1 = b1Scene ? normalizeGlbPropParts(b1Scene, 36.0) : [];
      const bldg2 = b2Scene ? normalizeGlbPropParts(b2Scene, 42.0) : [];

      [t1Scene, t2Scene, streetScene, lampScene, benchScene, b1Scene, b2Scene].forEach((s) =>
        disposeRawScene(s, true)
      );

      const spawnInstanced = (
        targetGroup: THREE.Group,
        assets: NormalizedPropAsset[],
        transforms: THREE.Matrix4[]
      ) => {
        if (assets.length === 0 || transforms.length === 0) return;
        for (const asset of assets) {
          const inst = new THREE.InstancedMesh(asset.geometry, asset.material, transforms.length);
          for (let i = 0; i < transforms.length; i++) {
            inst.setMatrixAt(i, transforms[i]);
          }
          inst.instanceMatrix.needsUpdate = true;
          inst.castShadow = false;
          inst.receiveShadow = false;
          inst.computeBoundingSphere();
          targetGroup.add(inst);
        }
      };

      const t1Mats: THREE.Matrix4[] = [];
      const t2Mats: THREE.Matrix4[] = [];
      const treeCount = 64;
      for (let i = 0; i < treeCount; i++) {
        const a = (i / treeCount) * Math.PI * 2 + Math.sin(i * 3.1) * 0.05;
        const rad = 112 + (i % 5) * 10;
        const tx = Math.cos(a) * rad * 0.92;
        const tz = Math.sin(a) * rad * 1.12;
        const s = 1.0 + ((i * 73) % 32) / 100;
        dummy.position.set(tx, -0.15, tz);
        dummy.rotation.set(0, i * 1.13, 0);
        dummy.scale.set(s, s * (0.9 + (i % 3) * 0.11), s);
        dummy.updateMatrix();
        if (i % 2 === 0 || t2.length === 0) t1Mats.push(dummy.matrix.clone());
        else t2Mats.push(dummy.matrix.clone());
      }
      spawnInstanced(sunsetExteriorGroup, t1, t1Mats);
      spawnInstanced(sunsetExteriorGroup, t2, t2Mats);

      const streetMats: THREE.Matrix4[] = [];
      const lampMats: THREE.Matrix4[] = [];
      const benchMats: THREE.Matrix4[] = [];
      const perimLen = basePerimeter.length;
      for (let i = 0; i < perimLen; i += 4) {
        const p = basePerimeter[i];
        const yaw = Math.atan2(p.nx, p.nz);
        dummy.position.set(p.x + p.nx * 28.0, -0.1, p.z + p.nz * 28.0);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        streetMats.push(dummy.matrix.clone());

        dummy.position.set(p.x + p.nx * 24.5, -0.1, p.z + p.nz * 24.5);
        dummy.rotation.set(0, yaw + Math.PI, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampMats.push(dummy.matrix.clone());

        if (i % 8 === 0) {
          dummy.position.set(p.x + p.nx * 26.2, -0.1, p.z + p.nz * 26.2);
          dummy.rotation.set(0, yaw + Math.PI / 2, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          benchMats.push(dummy.matrix.clone());
        }
      }
      spawnInstanced(sunsetExteriorGroup, street, streetMats);
      spawnInstanced(sunsetExteriorGroup, lamp, lampMats);
      spawnInstanced(sunsetExteriorGroup, bench, benchMats);

      // High-Detail 3D City Skyline Buildings (building1.glb & building2.glb)
      const b1Mats: THREE.Matrix4[] = [];
      const b2Mats: THREE.Matrix4[] = [];
      const bldgCount = 24;
      for (let i = 0; i < bldgCount; i++) {
        const a = (i / bldgCount) * Math.PI * 2 + 0.14;
        const rad = 148 + (i % 3) * 24;
        const bx = Math.cos(a) * rad * 0.94;
        const bz = Math.sin(a) * rad * 1.14;
        const s = 0.85 + (i % 4) * 0.24;
        dummy.position.set(bx, -0.2, bz);
        dummy.rotation.set(0, -a + Math.PI * 0.5, 0);
        dummy.scale.set(s, s * (0.9 + (i % 3) * 0.22), s);
        dummy.updateMatrix();
        if (i % 2 === 0 || bldg2.length === 0) b1Mats.push(dummy.matrix.clone());
        else b2Mats.push(dummy.matrix.clone());
      }
      spawnInstanced(cyberExteriorGroup, bldg1, b1Mats);
      spawnInstanced(cyberExteriorGroup, bldg2, b2Mats);
      spawnInstanced(sunsetExteriorGroup, bldg1, b1Mats.slice(0, 8));
      spawnInstanced(sunsetExteriorGroup, bldg2, b2Mats.slice(0, 8));
    });
  };

  let currentTheme: ArenaThemeId = 'orbital';
  let currentQuality: QualityPresetId = 'medium';
  let lastElapsed = 0;
  let nextRippleSlot = 0;

  const syncThemeAndQuality = () => {
    const isNokia = currentQuality === 'nokia';
    const isLow = currentQuality === 'low' || isNokia;
    const isMedium = currentQuality === 'medium';
    const isFastShaderTier = isLow || isMedium;
    const isHighOrUltra = currentQuality === 'high' || currentQuality === 'ultra';
    const isUltra = currentQuality === 'ultra';

    const needsExternalProps = currentTheme === 'cyber' || currentTheme === 'sunset';
    if (needsExternalProps && !skipExternalProps && !isLow && !(isTouchDevice && isMedium)) {
      loadExternalPropsOnce();
    }

    exteriorRoot.visible = !isLow;
    cyberExteriorGroup.visible = !isLow && currentTheme === 'cyber';
    sunsetExteriorGroup.visible = !isLow && currentTheme === 'sunset';
    orbitalExteriorGroup.visible = !isLow && currentTheme === 'orbital';

    // Hide huge transparent ceiling canopy on low/nokia and touch-medium to save full-screen transparent overdraw
    ceilMesh.visible = shapeStyle !== 'oasis' && !isLow && !(isTouchDevice && isMedium);
    if (teamAmakMesh) teamAmakMesh.visible = true;
    if (ztPartnerMesh) ztPartnerMesh.visible = true;
    if (hexGlassMesh) {
      hexGlassMesh.material = isFastShaderTier ? hexGlassBasicMat : hexGlassMat;
    }
    for (const netE of goalNetEntries) {
      netE.mesh.visible = true;
      netE.mesh.material = isFastShaderTier ? netE.basicMat : netE.pbrMat;
    }
    seatInst.visible = !isLow;
    ribbonMesh.visible = !isNokia;
    roofMesh.visible = !isLow;
    if (floodLedMesh) floodLedMesh.visible = true;
    jumboRigGroup.visible = true;
    if (jumboScreenMesh) jumboScreenMesh.visible = true;
    if (cableMesh) cableMesh.visible = !isLow;
    if (brushedAlumMesh) brushedAlumMesh.visible = true;
    if (concreteMesh) concreteMesh.visible = true;

    ceilMat.opacity = isUltra ? 0.27 : isHighOrUltra ? 0.24 : 0.20;
    lightShaftGroup.visible = isUltra;
    dustPoints.visible = isUltra;
    wallRippleUniforms.uRippleEnabled.value = isLow || (isTouchDevice && isMedium) ? 0 : 1;

    const enableShadowReceivers = !isLow && !(isTouchDevice && isMedium);
    for (const m of shadowReceivers) {
      m.receiveShadow = enableShadowReceivers;
    }

    // Eliminate PMREM IBL on matte architectural surfaces across all tiers; keep subtle realistic reflections on steel/glass
    const heroEnv = isLow ? 0 : isMedium ? 0.24 : 0.42;
    darkSteelMat.metalness = isLow ? 0.24 : 0.72;
    darkSteelMat.roughness = isLow ? 0.52 : 0.38;
    darkSteelMat.envMapIntensity = heroEnv;

    brushedAlumMat.metalness = isLow ? 0.28 : 0.74;
    brushedAlumMat.roughness = isLow ? 0.48 : 0.34;
    brushedAlumMat.envMapIntensity = heroEnv;
    brushedAlumMat.color.setHex(0x64748b);

    concreteMat.metalness = 0.04;
    concreteMat.envMapIntensity = 0;
    seatMat.envMapIntensity = 0;
    coveRampMat.envMapIntensity = isLow ? 0 : isMedium ? 0.14 : 0.22;
    hexGlassMat.metalness = 0.18;
    hexGlassMat.envMapIntensity = isHighOrUltra ? 0.22 : 0;
    ceilMat.metalness = 0.15;
    ceilMat.envMapIntensity = isHighOrUltra ? 0.16 : 0;
    roofMat.metalness = isLow ? 0.20 : 0.56;
    roofMat.roughness = 0.46;
    roofMat.envMapIntensity = isHighOrUltra ? 0.18 : 0;
    ribbonMat.metalness = isLow ? 0.1 : 0.2;
    ribbonMat.envMapIntensity = 0;
    cableMat.metalness = isLow ? 0.28 : 0.8;
    cableMat.envMapIntensity = 0;
    cableMat.color.setHex(0x475569);
    blueNeonMat.metalness = isLow ? 0.15 : 0.35;
    blueNeonMat.envMapIntensity = 0;
    orangeNeonMat.metalness = isLow ? 0.15 : 0.35;
    orangeNeonMat.envMapIntensity = 0;
    worldGroundMat.metalness = 0.04;
    worldGroundMat.envMapIntensity = 0;
    plazaRingMat.metalness = 0.1;
    plazaRingMat.envMapIntensity = 0;
    planetMat.envMapIntensity = 0;
    orbitRingMat.envMapIntensity = 0;

    if (currentTheme === 'cyber') {
      darkSteelMat.color.setHex(0x161c26);
      coveRampMat.color.setHex(isLow ? 0x1e293b : 0x111827);
      coveRampMat.roughness = isLow ? 0.42 : 0.18;
      coveRampMat.metalness = isLow ? 0.28 : 0.85;
      hexGlassMat.color.setHex(0x00f0ff);
      hexGlassMat.opacity = 0.34;
      hexGlassBasicMat.color.setHex(0x00f0ff);
      ceilMat.color.setHex(0x22d3ee);
      ceilMat.emissive.setHex(0x06b6d4);
      concreteMat.color.setHex(0x475569);
      roofMat.color.setHex(0x0f172a);
      worldGroundMat.color.setHex(0x070a14);
      plazaRingMat.color.setHex(0x111827);
      blueNeonMat.color.setHex(0x00f0ff);
      blueNeonMat.emissive.setHex(0x00d8f0);
      blueNeonMat.emissiveIntensity = 2.1;
      orangeNeonMat.color.setHex(0xff2a6d);
      orangeNeonMat.emissive.setHex(0xff1a62);
      orangeNeonMat.emissiveIntensity = 2.1;
      shaftMat.color.setHex(0x67e8f9);
      dustMat.color.setHex(0x22d3ee);
    } else if (currentTheme === 'sunset') {
      darkSteelMat.color.setHex(0x1e1c1a);
      coveRampMat.color.setHex(isLow ? 0x3b3129 : 0x2c241e);
      coveRampMat.roughness = isLow ? 0.48 : 0.36;
      coveRampMat.metalness = isLow ? 0.24 : 0.62;
      hexGlassMat.color.setHex(0xfde68a);
      hexGlassMat.opacity = 0.28;
      hexGlassBasicMat.color.setHex(0xfde68a);
      ceilMat.color.setHex(0xfde68a);
      ceilMat.emissive.setHex(0xf59e0b);
      concreteMat.color.setHex(0xb8aa96);
      roofMat.color.setHex(0x28211d);
      worldGroundMat.color.setHex(0x302216);
      plazaRingMat.color.setHex(0x463526);
      blueNeonMat.color.setHex(0x1e90ff);
      blueNeonMat.emissive.setHex(0x1d4ed8);
      blueNeonMat.emissiveIntensity = 1.75;
      orangeNeonMat.color.setHex(0xffaa00);
      orangeNeonMat.emissive.setHex(0xf59e0b);
      orangeNeonMat.emissiveIntensity = 1.75;
      shaftMat.color.setHex(0xfde68a);
      dustMat.color.setHex(0xfcd34d);
    } else {
      darkSteelMat.color.setHex(0x161c26);
      coveRampMat.color.setHex(isLow ? 0x283244 : 0x1f2735);
      coveRampMat.roughness = isLow ? 0.42 : 0.24;
      coveRampMat.metalness = isLow ? 0.28 : 0.82;
      hexGlassMat.color.setHex(0x93c5fd);
      hexGlassMat.opacity = 0.31;
      hexGlassBasicMat.color.setHex(0x93c5fd);
      ceilMat.color.setHex(0x93c5fd);
      ceilMat.emissive.setHex(0x3b82f6);
      concreteMat.color.setHex(0x74859c);
      roofMat.color.setHex(0x131b2b);
      worldGroundMat.color.setHex(0x060b14);
      plazaRingMat.color.setHex(0x192233);
      blueNeonMat.color.setHex(0x0ea5e9);
      blueNeonMat.emissive.setHex(0x2563eb);
      blueNeonMat.emissiveIntensity = 1.9;
      orangeNeonMat.color.setHex(0xf97316);
      orangeNeonMat.emissive.setHex(0xea580c);
      orangeNeonMat.emissiveIntensity = 1.9;
      shaftMat.color.setHex(0xbfdbfe);
      dustMat.color.setHex(0x93c5fd);
    }

    // Per-arena distinctive structural palette (zero extra draw calls!)
    if (shapeStyle === 'oasis') {
      // Warm sandstone desert colosseum
      concreteMat.color.setHex(0xc8a97e);
      coveRampMat.color.setHex(isLow ? 0x6b4e32 : 0x573d26);
      darkSteelMat.color.setHex(0x3b2c1e);
      roofMat.color.setHex(0x4a3520);
      hexGlassMat.color.setHex(0xfde68a);
      hexGlassBasicMat.color.setHex(0xfde68a);
      worldGroundMat.color.setHex(0x6d4b2a);
      plazaRingMat.color.setHex(0x8a643d);
      seatMat.color.setHex(0x7c5330);
    } else if (shapeStyle === 'cage') {
      // Industrial dark gunmetal & hazard amber street cage
      concreteMat.color.setHex(0x3f434c);
      coveRampMat.color.setHex(isLow ? 0x262930 : 0x1a1d23);
      darkSteelMat.color.setHex(0x18191e);
      roofMat.color.setHex(0x1e2026);
      hexGlassMat.color.setHex(0xfacc15);
      hexGlassBasicMat.color.setHex(0xfacc15);
      ceilMat.color.setHex(0xfde047);
      ceilMat.emissive.setHex(0xd97706);
      worldGroundMat.color.setHex(0x121317);
      plazaRingMat.color.setHex(0x272a33);
      seatMat.color.setHex(0x2e313b);
    } else if (shapeStyle === 'skydeck') {
      // Bright high-altitude glacier silver-blue sky platform
      concreteMat.color.setHex(0x9ec5e8);
      coveRampMat.color.setHex(isLow ? 0x2a4e73 : 0x1e3c5c);
      darkSteelMat.color.setHex(0x1d3552);
      roofMat.color.setHex(0x2c527a);
      hexGlassMat.color.setHex(0x7dd3fc);
      hexGlassBasicMat.color.setHex(0x7dd3fc);
      ceilMat.color.setHex(0xe0f2fe);
      ceilMat.emissive.setHex(0x38bdf8);
      worldGroundMat.color.setHex(0x10243d);
      plazaRingMat.color.setHex(0x24466b);
      seatMat.color.setHex(0x35608c);
    } else if (shapeStyle === 'speedway') {
      // Motorsport carbon-slate & racing crimson
      concreteMat.color.setHex(0x525763);
      coveRampMat.color.setHex(isLow ? 0x22252e : 0x151820);
      darkSteelMat.color.setHex(0x12141a);
      roofMat.color.setHex(0x1f1419);
      hexGlassMat.color.setHex(0xf87171);
      hexGlassBasicMat.color.setHex(0xf87171);
      ceilMat.color.setHex(0xfca5a5);
      ceilMat.emissive.setHex(0xdc2626);
      orangeNeonMat.color.setHex(0xff3b3b);
      orangeNeonMat.emissive.setHex(0xdc2626);
      worldGroundMat.color.setHex(0x0d0f14);
      plazaRingMat.color.setHex(0x24191e);
      seatMat.color.setHex(0x332229);
    } else if (shapeStyle === 'dome') {
      // Royal violet-indigo cyber tactical dome
      concreteMat.color.setHex(0x5b4b8a);
      coveRampMat.color.setHex(isLow ? 0x2d2152 : 0x1f163b);
      darkSteelMat.color.setHex(0x191230);
      roofMat.color.setHex(0x261b47);
      hexGlassMat.color.setHex(0xc084fc);
      hexGlassBasicMat.color.setHex(0xc084fc);
      ceilMat.color.setHex(0xe879f9);
      ceilMat.emissive.setHex(0x9333ea);
      orangeNeonMat.color.setHex(0xf472b6);
      orangeNeonMat.emissive.setHex(0xdb2777);
      worldGroundMat.color.setHex(0x0d091c);
      plazaRingMat.color.setHex(0x251a45);
      seatMat.color.setHex(0x3a2a66);
    } else if (shapeStyle === 'coliseum') {
      // Grand Royal Coliseum — marble ivory & champagne gold
      concreteMat.color.setHex(0xd1c7b2);
      coveRampMat.color.setHex(isLow ? 0x1a4738 : 0x12362a);
      darkSteelMat.color.setHex(0x2b2416);
      roofMat.color.setHex(0x3a2f18);
      hexGlassMat.color.setHex(0xfef08a);
      hexGlassBasicMat.color.setHex(0xfef08a);
      ceilMat.color.setHex(0xfef08a);
      ceilMat.emissive.setHex(0xca8a04);
      orangeNeonMat.color.setHex(0xfacc15);
      orangeNeonMat.emissive.setHex(0xca8a04);
      worldGroundMat.color.setHex(0x0d261d);
      plazaRingMat.color.setHex(0x4a3d22);
      seatMat.color.setHex(0x194d3b);
    } else {
      // Classic DFH emerald championship stadium
      seatMat.color.setHex(0x1e3a52);
      worldGroundMat.color.setHex(0x0d2614);
      plazaRingMat.color.setHex(0x1d3b26);
    }

    // Swap merged static stadium architecture to fast Lambert/Basic shaders on Nokia preset (Adreno 306)
    darkSteelFastMat.color.copy(darkSteelMat.color);
    brushedAlumFastMat.color.copy(brushedAlumMat.color);
    concreteFastMat.color.copy(concreteMat.color);
    coveRampFastMat.color.copy(coveRampMat.color);
    blueNeonFastMat.color.copy(blueNeonMat.color);
    orangeNeonFastMat.color.copy(orangeNeonMat.color);

    if (darkSteelMesh) darkSteelMesh.material = isNokia ? darkSteelFastMat : darkSteelMat;
    if (brushedAlumMesh) brushedAlumMesh.material = isNokia ? brushedAlumFastMat : brushedAlumMat;
    if (concreteMesh) concreteMesh.material = isNokia ? concreteFastMat : concreteMat;
    coveMesh.material = isNokia ? coveRampFastMat : coveRampMat;
    if (blueNeonMesh) blueNeonMesh.material = isNokia ? blueNeonFastMat : blueNeonMat;
    if (orangeNeonMesh) orangeNeonMesh.material = isNokia ? orangeNeonFastMat : orangeNeonMat;
  };
  syncThemeAndQuality();

  return {
    group,
    seatSlots,
    floodlightMaterials,
    setTheme(theme: ArenaThemeId) {
      currentTheme = theme;
      syncThemeAndQuality();
    },
    setQuality(quality: QualityPresetId) {
      currentQuality = quality;
      syncThemeAndQuality();
    },
    setMirrorPassHidden(hidden: boolean) {
      if (hidden) {
        lightShaftGroup.visible = false;
        dustPoints.visible = false;
      } else {
        const isUltra = currentQuality === 'ultra';
        lightShaftGroup.visible = isUltra;
        dustPoints.visible = isUltra;
      }
    },
    triggerWallRipple(
      x: number,
      y: number,
      z: number,
      intensity = 1,
      team?: 'blue' | 'orange' | null
    ) {
      if (
        currentQuality === 'nokia' ||
        currentQuality === 'low' ||
        (isTouchDevice && currentQuality === 'medium') ||
        intensity <= 0.04
      ) {
        return;
      }
      const idx = nextRippleSlot;
      nextRippleSlot = (nextRippleSlot + 1) % 4;
      wallRippleUniforms.uImpacts.value[idx].set(x, y, z, lastElapsed);
      wallRippleUniforms.uHasActiveRipple.value = 1;
      wallRippleUniforms.uImpactStrengths.value[idx] = Math.min(1.35, Math.max(0.45, intensity * 1.15));
      const useBlue = team ? team === 'blue' : z < 0;
      if (currentTheme === 'cyber') {
        wallRippleUniforms.uImpactCols.value[idx].setHex(useBlue ? 0x00f0ff : 0xff2a6d);
      } else if (currentTheme === 'sunset') {
        wallRippleUniforms.uImpactCols.value[idx].setHex(useBlue ? 0x38bdf8 : 0xffaa00);
      } else {
        wallRippleUniforms.uImpactCols.value[idx].setHex(useBlue ? 0x38bdf8 : 0xff5a1f);
      }
    },
    setJumbotronDrop(drop01: number, dropVel = 0, winnerTeam: 'blue' | 'orange' | null = null) {
      const clamped = THREE.MathUtils.clamp(drop01, -0.02, 1.06);
      jumboDropState = THREE.MathUtils.clamp(drop01, 0, 1);
      jumboVelState = dropVel;
      jumboWinnerState = winnerTeam;

      const curY = jumboStowedY + (jumboLoweredY - jumboStowedY) * clamped;
      jumboRigGroup.position.y = curY;
      jumboRigGroup.rotation.x = THREE.MathUtils.clamp(dropVel * 0.015, -0.04, 0.04);
      jumboScreenMat.emissiveIntensity = 0.98 + jumboDropState * 0.42;

      const hoistLen = jumboAnchorY - (curY + 3.05);
      if (hoistLen > 0.12 && jumboDropState > 0.004) {
        jumboHoistGroup.visible = true;
        jumboHoistGroup.scale.y = hoistLen;
      } else {
        jumboHoistGroup.visible = false;
      }

      const drumSpin = clamped * 18.0;
      for (let i = 0; i < winchDrums.length; i++) {
        winchDrums[i].rotation.x = drumSpin;
      }
    },
    getJumbotronY() {
      return jumboRigGroup.position.y;
    },
    updateJumbotronScore(
      blueScore: number,
      orangeScore: number,
      clockText: string,
      statusText: string,
      highlightWinner: 'blue' | 'orange' | null = null
    ) {
      const key = `${blueScore}|${orangeScore}|${clockText}|${statusText}|${highlightWinner ?? ''}`;
      if (key === lastJumboKey) return;
      lastJumboKey = key;
      const canvas = jumbotronTex.image as HTMLCanvasElement | undefined;
      if (!canvas) return;
      drawJumbotronScore(canvas, blueScore, orangeScore, clockText, statusText, highlightWinner);
      jumbotronTex.needsUpdate = true;
    },
    update(elapsed: number) {
      lastElapsed = elapsed;
      if (jumboDropState > 0.01) {
        jumboRigGroup.rotation.y = Math.sin(elapsed * 0.55) * 0.024 * jumboDropState;
        const isMoving = Math.abs(jumboVelState) > 0.04;
        if (jumboWinnerState) {
          jumboBeaconMat.color.setHex(jumboWinnerState === 'blue' ? 0x38bdf8 : 0xfb923c);
          jumboBeaconMat.emissive.setHex(jumboWinnerState === 'blue' ? 0x38bdf8 : 0xfb923c);
          jumboBeaconMat.emissiveIntensity = 1.65 + Math.sin(elapsed * 8.0) * 0.55;
        } else if (isMoving) {
          const strobe = Math.sin(elapsed * 18.0) > 0 ? 2.1 : 0.45;
          jumboBeaconMat.color.setHex(0xfbbf24);
          jumboBeaconMat.emissive.setHex(0xf59e0b);
          jumboBeaconMat.emissiveIntensity = strobe;
        } else {
          jumboBeaconMat.color.setHex(0x38bdf8);
          jumboBeaconMat.emissive.setHex(0x22d3ee);
          jumboBeaconMat.emissiveIntensity = 1.35 + Math.sin(elapsed * 3.8) * 0.25;
        }
      } else {
        if (jumboRigGroup.rotation.y !== 0) jumboRigGroup.rotation.y = 0;
        jumboBeaconMat.emissiveIntensity = 0.7;
      }
      if (currentQuality === 'nokia' || currentQuality === 'low') {
        wallRippleUniforms.uHasActiveRipple.value = 0;
        return;
      }
      wallRippleUniforms.uRippleTime.value = elapsed;
      let anyActive = false;
      const impacts = wallRippleUniforms.uImpacts.value;
      for (let i = 0; i < 4; i++) {
        const age = elapsed - impacts[i].w;
        if (age >= 0 && age < 0.96) {
          anyActive = true;
          break;
        }
      }
      wallRippleUniforms.uHasActiveRipple.value = anyActive ? 1 : 0;
      ribbonTex.offset.x = (elapsed * 0.035) % 1;

      if (currentTheme === 'cyber') {
        holoBlueMesh.position.y = ceilH + 7.5 + Math.sin(elapsed * 1.4) * 0.45;
        holoOrangeMesh.position.y = ceilH + 7.5 + Math.cos(elapsed * 1.4) * 0.45;
      } else if (currentTheme === 'orbital') {
        planetMesh.rotation.y = elapsed * 0.018;
        orbitRingA.rotation.y = elapsed * 0.065;
        orbitRingB.rotation.y = -elapsed * 0.045;
      }

      if (dustPoints.visible) {
        dustPoints.rotation.y = elapsed * 0.015;
        dustPoints.position.y = Math.sin(elapsed * 0.45) * 0.35;
      }
    },
    dispose() {
      isDisposed = true;
      disposables.forEach((d) => d.dispose());
    },
  };
}
