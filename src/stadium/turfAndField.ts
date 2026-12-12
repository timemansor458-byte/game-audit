import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ARENA,
  BIG_BOOST_COORDS,
  SMALL_BOOST_COORDS,
  buildRoundedRectPoints,
  getActiveArenaLayout,
  pitchSignedDistance,
} from './constants';
import { createTurfTextures, TurfTextures } from './textures';

import { ArenaThemeId, QualityPresetId } from './types';

export interface TurfSystem {
  group: THREE.Group;
  setQuality: (quality: QualityPresetId) => void;
  setTheme: (theme: ArenaThemeId) => void;
  setWetness: (wetness: number) => void;
  setUltraReflective: (active: boolean) => void;
  setMirrorPassHidden: (hidden: boolean) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Builds a multi-blade tapered grass tuft geometry (3 angled blades in one tuft)
 * pivoted at bottom-center (y = 0) for ultra-lush 3D turf closeups.
 */
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  const angles = [0.25, Math.PI * 0.55];

  for (let i = 0; i < 2; i++) {
    const g = new THREE.PlaneGeometry(0.065, 0.095, 1, 1);
    g.translate(0, 0.0475, 0);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const t = y / 0.095;
      pos.setX(v, pos.getX(v) * (1 - t * 0.86));
      pos.setZ(v, pos.getZ(v) + t * 0.018);
    }
    g.rotateY(angles[i]);
    g.computeVertexNormals();
    blades.push(g);
  }

  const merged = mergeGeometries(blades, false);
  blades.forEach((b) => b.dispose());
  return merged;
}

/**
 * Creates the Rocket League rounded-corner lush green grass field, 3D swaying instanced grass tufts,
 * and flush metallic boost-pad floor plates.
 */
export function createTurfAndField(
  maxAnisotropy: number,
  initialQuality: QualityPresetId = 'medium',
  isTouchDevice = false
): TurfSystem {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Rounded-corner flat pitch ShapeGeometry with exact world-to-UV projection
  const perimeter = buildRoundedRectPoints(ARENA.HALF_W, ARENA.HALF_L, ARENA.CORNER_R, 14);
  const shape = new THREE.Shape();
  perimeter.forEach((p, idx) => {
    // Shape is in XY, we rotateX(-PI/2) so shape Y maps to -Z
    if (idx === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  });
  shape.closePath();

  const pitchGeo = new THREE.ShapeGeometry(shape, 1);
  pitchGeo.rotateX(-Math.PI / 2);

  // Recompute planar UVs across [-HALF_W..+HALF_W] x [-HALF_L..+HALF_L]
  const posAttr = pitchGeo.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i);
    const wz = posAttr.getZ(i);
    uvArr[i * 2] = (wx + ARENA.HALF_W) / (ARENA.HALF_W * 2);
    // flipY=true on CanvasTexture -> v=1 is top of canvas (-Z), v=0 is bottom (+Z)
    uvArr[i * 2 + 1] = 1 - (wz + ARENA.HALF_L) / (ARENA.HALF_L * 2);
  }
  pitchGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  pitchGeo.computeVertexNormals();
  disposables.push(pitchGeo);

  const activeLayout = getActiveArenaLayout();
  let currentTheme: ArenaThemeId = 'orbital';
  let currentQuality: QualityPresetId = initialQuality;
  let activeTexKey = '';
  let activeTex: TurfTextures | null = null;
  const getThemeTextures = (theme: ArenaThemeId, quality: QualityPresetId): TurfTextures => {
    const tier = quality === 'nokia' ? 'nokia' : quality === 'low' ? 'low' : quality === 'ultra' ? 'ultra' : 'hd';
    const key = `${activeLayout}|${theme}|${tier}`;
    if (activeTex && activeTexKey === key) {
      return activeTex;
    }
    const nextTex = createTurfTextures(maxAnisotropy, theme, quality, activeLayout, isTouchDevice);
    activeTexKey = key;
    return nextTex;
  };

  let ultraReflective = false;
  let wetnessLevel = 0;
  const initTex = getThemeTextures(currentTheme, currentQuality);
  activeTex = initTex;

  const pitchMat = new THREE.MeshStandardMaterial({
    map: initTex.albedoMap,
    roughnessMap: initTex.roughnessMap,
    bumpMap: initTex.bumpMap,
    bumpScale: 0.042,
    roughness: 0.65,
    metalness: 0.25,
    envMapIntensity: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const pitchFastMat = new THREE.MeshLambertMaterial({
    map: initTex.albedoMap,
    color: 0xffffff,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  disposables.push(pitchMat, pitchFastMat);

  const pitchMesh = new THREE.Mesh(
    pitchGeo,
    initialQuality === 'nokia' ? pitchFastMat : pitchMat
  );
  pitchMesh.receiveShadow = true;
  pitchMesh.position.y = 0;
  group.add(pitchMesh);

  // Outer emerald apron skirt under the curved wall coves & goals so no gaps ever show
  const apronGeo = new THREE.PlaneGeometry(
    Math.max(220, ARENA.HALF_W * 4 + 40),
    Math.max(260, ARENA.HALF_L * 4 + 40)
  );
  apronGeo.rotateX(-Math.PI / 2);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x13381c,
    roughness: 0.92,
    metalness: 0.04,
    envMapIntensity: 0,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  const apronFastMat = new THREE.MeshLambertMaterial({
    color: 0x13381c,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  const apronMesh = new THREE.Mesh(
    apronGeo,
    initialQuality === 'nokia' ? apronFastMat : apronMat
  );
  apronMesh.position.y = -0.10;
  apronMesh.receiveShadow = true;
  group.add(apronMesh);
  disposables.push(apronGeo, apronMat, apronFastMat);

  // 2. 3D Instanced Grass Blades (capped at 2,000 tufts to match max Ultra tier and lazily populated when active)
  const tuftCount = 2000;
  const tuftGeo = createGrassTuftGeometry();
  disposables.push(tuftGeo);

  const windUniform = { value: 0 };
  const tuftMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.0,
    envMapIntensity: 0,
    side: THREE.DoubleSide,
  });

  tuftMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader =
      `uniform float uWindTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float bladeTip = clamp(position.y / 0.092, 0.0, 1.0);
        #ifdef USE_INSTANCING
          vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 instPos = vec3(0.0);
        #endif
        float gust = sin(uWindTime * 1.9 + instPos.x * 0.28 + instPos.z * 0.22) * 0.5
                   + cos(uWindTime * 1.15 - instPos.z * 0.35) * 0.5;
        transformed.x += gust * 0.022 * bladeTip * bladeTip;
        transformed.z += gust * 0.014 * bladeTip * bladeTip;`
      );
  };
  disposables.push(tuftMat);

  const grassInstanced = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  grassInstanced.receiveShadow = true;
  grassInstanced.castShadow = false;
  grassInstanced.count = 0;

  const dummy = new THREE.Object3D();
  const cLight = new THREE.Color('#34a848');
  const cDark = new THREE.Color('#1d7630');
  const cTemp = new THREE.Color();

  let tuftsPopulated = false;
  let maxPlacedTufts = 0;
  const ensureTuftsPopulated = () => {
    if (tuftsPopulated) return;
    tuftsPopulated = true;
    let seed = 48271;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    let placed = 0;
    let attempts = 0;
    while (placed < tuftCount && attempts < tuftCount * 5) {
      attempts++;
      const x = (rand() * 2 - 1) * (ARENA.HALF_W - 0.9);
      const z = (rand() * 2 - 1) * (ARENA.HALF_L - 0.9);
      if (pitchSignedDistance(x, z, 0.9) > 0) continue;

      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const s = 0.78 + rand() * 0.62;
      dummy.scale.set(s, 0.75 + rand() * 0.55, s);
      dummy.updateMatrix();
      grassInstanced.setMatrixAt(placed, dummy.matrix);

      // Match the 14 mowed bands along Z
      const normalizedZ = (z + ARENA.HALF_L) / (ARENA.HALF_L * 2);
      const bandIdx = Math.floor(normalizedZ * 14);
      const isLightBand = bandIdx % 2 === 0;
      cTemp.copy(isLightBand ? cLight : cDark);
      cTemp.offsetHSL((rand() - 0.5) * 0.02, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.05);
      grassInstanced.setColorAt(placed, cTemp);
      placed++;
    }
    maxPlacedTufts = placed;
    grassInstanced.instanceMatrix.needsUpdate = true;
    if (grassInstanced.instanceColor) grassInstanced.instanceColor.needsUpdate = true;
    grassInstanced.computeBoundingSphere();
  };
  if (initialQuality !== 'nokia' && (activeLayout === 'classic' || activeLayout === 'grand')) {
    ensureTuftsPopulated();
    grassInstanced.count =
      initialQuality === 'low'
        ? Math.min(400, maxPlacedTufts)
        : initialQuality === 'medium'
          ? Math.min(900, maxPlacedTufts)
          : initialQuality === 'high'
            ? Math.min(1500, maxPlacedTufts)
            : Math.min(2000, maxPlacedTufts);
  }
  group.add(grassInstanced);

  // 3. Flush Rocket League Boost-Pad Floor Plates (merged into 2 static draw calls)
  const padOuterGeo = new THREE.CylinderGeometry(0.74, 0.82, 0.024, 8);
  const padInnerGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.032, 8);
  const smallPadGeo = new THREE.CylinderGeometry(0.36, 0.4, 0.018, 8);
  const padMatOuter = new THREE.MeshStandardMaterial({
    color: 0x161d29,
    metalness: 0.85,
    roughness: 0.25,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const padMatGlow = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.05,
    metalness: 0.25,
    roughness: 0.2,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(padMatOuter, padMatGlow);

  const outerPlateParts: THREE.BufferGeometry[] = [];
  const glowPlateParts: THREE.BufferGeometry[] = [];

  for (const [px, pz] of BIG_BOOST_COORDS) {
    dummy.position.set(px, 0.012, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();

    const basePart = padOuterGeo.index ? padOuterGeo.toNonIndexed() : padOuterGeo.clone();
    basePart.applyMatrix4(dummy.matrix);
    outerPlateParts.push(basePart);

    const glowPart = padInnerGeo.index ? padInnerGeo.toNonIndexed() : padInnerGeo.clone();
    glowPart.applyMatrix4(dummy.matrix);
    glowPlateParts.push(glowPart);
  }

  for (const [sx, sz] of SMALL_BOOST_COORDS) {
    dummy.position.set(sx, 0.009, sz);
    dummy.rotation.set(0, Math.PI / 8, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();

    const smallPart = smallPadGeo.index ? smallPadGeo.toNonIndexed() : smallPadGeo.clone();
    smallPart.applyMatrix4(dummy.matrix);
    outerPlateParts.push(smallPart);
  }

  padOuterGeo.dispose();
  padInnerGeo.dispose();
  smallPadGeo.dispose();

  const mergedOuterPlatesGeo = mergeGeometries(outerPlateParts, false);
  outerPlateParts.forEach((p) => p.dispose());
  let mergedOuterMesh: THREE.Mesh | null = null;
  if (mergedOuterPlatesGeo) {
    mergedOuterMesh = new THREE.Mesh(mergedOuterPlatesGeo, padMatOuter);
    group.add(mergedOuterMesh);
    disposables.push(mergedOuterPlatesGeo);
  }

  const mergedGlowPlatesGeo = mergeGeometries(glowPlateParts, false);
  glowPlateParts.forEach((p) => p.dispose());
  let mergedGlowMesh: THREE.Mesh | null = null;
  if (mergedGlowPlatesGeo) {
    mergedGlowMesh = new THREE.Mesh(mergedGlowPlatesGeo, padMatGlow);
    group.add(mergedGlowMesh);
    disposables.push(mergedGlowPlatesGeo);
  }

  const syncPitchSurface = (needsShaderUpdate = true) => {
    const prevTex = activeTex;
    const tex = getThemeTextures(currentTheme, currentQuality);
    const isNokia = currentQuality === 'nokia';
    const isLow = currentQuality === 'low' || isNokia;
    const isHighOrUltra = currentQuality === 'high' || currentQuality === 'ultra';
    pitchMat.map = tex.albedoMap;
    pitchMat.roughnessMap = isHighOrUltra ? tex.roughnessMap : null;
    pitchMat.bumpMap = isHighOrUltra ? tex.bumpMap : null;
    pitchFastMat.map = tex.albedoMap;
    if (prevTex && prevTex !== tex) {
      prevTex.albedoMap.dispose();
      prevTex.roughnessMap?.dispose();
      if (prevTex.bumpMap && prevTex.bumpMap !== prevTex.roughnessMap) {
        prevTex.bumpMap.dispose();
      }
    }
    activeTex = tex;

    pitchMat.color.setHex(0xffffff);
    if (activeLayout === 'classic') {
      pitchMat.roughness = 0.91;
      pitchMat.metalness = 0.01;
      pitchMat.bumpScale = 0.056;
      pitchMat.envMapIntensity = 0.07;
      apronMat.color.setHex(0x144720);
      tuftMat.color.setHex(0x86efac);
      grassInstanced.visible = currentQuality !== 'nokia';
    } else if (activeLayout === 'grand') {
      pitchMat.roughness = 0.88;
      pitchMat.metalness = 0.02;
      pitchMat.bumpScale = 0.048;
      pitchMat.envMapIntensity = 0.09;
      apronMat.color.setHex(0x0b3629);
      tuftMat.color.setHex(0x6ee7b7);
      grassInstanced.visible = currentQuality !== 'nokia';
    } else if (activeLayout === 'oasis') {
      pitchMat.roughness = 0.94;
      pitchMat.metalness = 0.01;
      pitchMat.bumpScale = 0.062;
      pitchMat.envMapIntensity = 0.06;
      apronMat.color.setHex(0x6e4826);
      grassInstanced.visible = false;
    } else if (activeLayout === 'compact') {
      pitchMat.roughness = 0.80;
      pitchMat.metalness = 0.08;
      pitchMat.bumpScale = 0.044;
      pitchMat.envMapIntensity = 0.14;
      apronMat.color.setHex(0x121318);
      grassInstanced.visible = false;
    } else if (activeLayout === 'long') {
      pitchMat.roughness = 0.72;
      pitchMat.metalness = 0.10;
      pitchMat.bumpScale = 0.036;
      pitchMat.envMapIntensity = 0.16;
      apronMat.color.setHex(0x0e1016);
      grassInstanced.visible = false;
    } else if (activeLayout === 'wide') {
      pitchMat.roughness = 0.58;
      pitchMat.metalness = 0.14;
      pitchMat.bumpScale = 0.024;
      pitchMat.envMapIntensity = 0.22;
      apronMat.color.setHex(0x120d24);
      grassInstanced.visible = false;
    } else {
      // skydeck — frosted glacier titanium hex deck
      pitchMat.roughness = 0.54;
      pitchMat.metalness = 0.16;
      pitchMat.bumpScale = 0.022;
      pitchMat.envMapIntensity = 0.24;
      apronMat.color.setHex(0x142842);
      grassInstanced.visible = false;
    }

    const effWet = isLow ? wetnessLevel * 0.35 : wetnessLevel;
    if (effWet > 0.01) {
      const minRough = isLow ? 0.58 : 0.48;
      const maxMetal = isLow ? 0.10 : 0.18;
      const maxEnv = isLow ? 0 : 0.28;
      pitchMat.roughness = THREE.MathUtils.lerp(pitchMat.roughness, minRough, effWet * 0.55);
      pitchMat.metalness = THREE.MathUtils.lerp(pitchMat.metalness, maxMetal, effWet * 0.28);
      pitchMat.envMapIntensity = THREE.MathUtils.lerp(pitchMat.envMapIntensity, maxEnv, effWet * 0.35);
    }

    const isGrassLayout = activeLayout === 'classic' || activeLayout === 'grand' || activeLayout === 'oasis';
    if (ultraReflective) {
      pitchMat.transparent = false;
      pitchMat.opacity = 1.0;
      pitchMat.depthWrite = true;
      // Keep grass realistically matte even on Ultra; add only a subtle sheen on tech decks
      pitchMat.roughness = isGrassLayout
        ? Math.max(0.84, pitchMat.roughness * 0.96)
        : Math.max(0.50, pitchMat.roughness * 0.94);
      pitchMat.envMapIntensity = isGrassLayout
        ? Math.min(0.11, pitchMat.envMapIntensity + 0.02)
        : Math.min(0.28, pitchMat.envMapIntensity + 0.04);
    } else {
      pitchMat.transparent = false;
      pitchMat.opacity = 1.0;
      pitchMat.depthWrite = true;
    }
    if (isLow) {
      pitchMat.metalness = Math.min(pitchMat.metalness, 0.08);
      pitchMat.envMapIntensity = 0;
    } else if (currentQuality === 'medium') {
      pitchMat.envMapIntensity = Math.min(pitchMat.envMapIntensity, 0.10);
    }
    if (needsShaderUpdate) {
      pitchMat.needsUpdate = true;
      pitchFastMat.needsUpdate = true;
    }
    apronFastMat.color.copy(apronMat.color);
    const targetPitchMat = isNokia ? pitchFastMat : pitchMat;
    if (pitchMesh.material !== targetPitchMat) {
      pitchMesh.material = targetPitchMat;
    }
    const targetApronMat = isNokia ? apronFastMat : apronMat;
    if (apronMesh.material !== targetApronMat) {
      apronMesh.material = targetApronMat;
    }
    pitchMesh.receiveShadow = !isLow;
    apronMesh.visible = true;
    apronMesh.receiveShadow = !isLow;
    if (mergedOuterMesh) mergedOuterMesh.visible = true;
    if (mergedGlowMesh) mergedGlowMesh.visible = true;
    grassInstanced.receiveShadow = false;
    apronMat.metalness = 0.02;
    apronMat.envMapIntensity = 0;
    tuftMat.envMapIntensity = 0;
    padMatOuter.metalness = isLow ? 0.22 : 0.65;
    padMatOuter.envMapIntensity = isLow ? 0 : currentQuality === 'medium' ? 0.22 : 0.42;
    padMatOuter.color.setHex(0x161d29);
    padMatGlow.emissiveIntensity = currentQuality === 'medium' ? 0.95 : 1.05;
  };
  syncPitchSurface(true);
  let savedGrassVisible = grassInstanced.visible;

  return {
    group,
    setQuality(quality: QualityPresetId) {
      currentQuality = quality;
      if (quality === 'nokia') {
        grassInstanced.count = 0;
      } else {
        if (activeLayout === 'classic' || activeLayout === 'grand') {
          ensureTuftsPopulated();
        }
        if (quality === 'low') {
          grassInstanced.count = Math.min(400, maxPlacedTufts);
        } else if (quality === 'medium') {
          grassInstanced.count = Math.min(900, maxPlacedTufts);
        } else if (quality === 'high') {
          grassInstanced.count = Math.min(isTouchDevice ? 950 : 1500, maxPlacedTufts);
        } else {
          grassInstanced.count = Math.min(isTouchDevice ? 1300 : 2000, maxPlacedTufts);
        }
      }
      syncPitchSurface(true);
    },
    setTheme(theme: ArenaThemeId) {
      currentTheme = theme;
      syncPitchSurface(true);
    },
    setWetness(wetness: number) {
      const clamped = Math.max(0, Math.min(1, wetness));
      if (Math.abs(clamped - wetnessLevel) < 0.03) return;
      wetnessLevel = clamped;
      syncPitchSurface(false);
    },
    setUltraReflective(active: boolean) {
      if (ultraReflective === active) return;
      ultraReflective = active;
      syncPitchSurface(true);
    },
    setMirrorPassHidden(hidden: boolean) {
      if (hidden) {
        savedGrassVisible = grassInstanced.visible;
        pitchMesh.visible = false;
        apronMesh.visible = false;
        grassInstanced.visible = false;
      } else {
        pitchMesh.visible = true;
        apronMesh.visible = true;
        grassInstanced.visible = savedGrassVisible;
      }
    },
    update(elapsed: number) {
      if (grassInstanced.visible && currentQuality !== 'nokia') {
        windUniform.value = elapsed;
      }
    },
    dispose() {
      if (activeTex) {
        activeTex.albedoMap.dispose();
        activeTex.roughnessMap?.dispose();
        if (activeTex.bumpMap && activeTex.bumpMap !== activeTex.roughnessMap) {
          activeTex.bumpMap.dispose();
        }
        activeTex = null;
      }
      disposables.forEach((d) => d.dispose());
    },
  };
}
