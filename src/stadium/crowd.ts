import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SeatSlot } from './arenaStructure';
import { getSharedDracoLoader } from './car';
import { CrowdMoodId, QualityPresetId } from './types';

export interface CrowdSystem {
  group: THREE.Group;
  setMood: (mood: CrowdMoodId) => void;
  setQuality: (quality: QualityPresetId) => void;
  triggerWave: () => void;
  triggerCountdownPulse: (step: number | 'go') => void;
  setGoalThreat: (intensity: number, side: 'blue' | 'orange' | null) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

// Pre-allocated scratch objects for camera flashes only
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _mat = new THREE.Matrix4();
const _vTmp = new THREE.Vector3();
const _boxTmp = new THREE.Box3();

const SPECTATOR_URLS = [
  '/models/spectator1.glb',
  '/models/spectator2.glb',
  '/models/spectator3.glb',
];

function collectObjectDisposables(root: THREE.Object3D, out: Array<{ dispose: () => void }>) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      if (mesh.geometry) out.push(mesh.geometry);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m) continue;
        out.push(m);
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) out.push(std.map);
        if (std.normalMap) out.push(std.normalMap);
        if (std.roughnessMap) out.push(std.roughnessMap);
        if (std.metalnessMap) out.push(std.metalnessMap);
        if (std.emissiveMap) out.push(std.emissiveMap);
      }
    }
  });
}

function bakeSpectatorPoseGeometry(
  model: THREE.Object3D,
  animations: THREE.AnimationClip[],
  poseTime: number
): { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } | null {
  let foundSkinned: THREE.SkinnedMesh | null = null;
  let foundStatic: THREE.Mesh | null = null;
  model.traverse((child) => {
    if (!foundSkinned && (child as THREE.SkinnedMesh).isSkinnedMesh) {
      foundSkinned = child as THREE.SkinnedMesh;
    } else if (!foundStatic && (child as THREE.Mesh).isMesh) {
      foundStatic = child as THREE.Mesh;
    }
  });

  const skinnedMesh = foundSkinned as THREE.SkinnedMesh | null;
  const staticMesh = foundStatic as THREE.Mesh | null;
  const srcMesh: THREE.Mesh | null = skinnedMesh ?? staticMesh;
  if (!srcMesh) return null;

  if (skinnedMesh && animations.length > 0) {
    const clip =
      THREE.AnimationClip.findByName(animations, 'torcer') ||
      THREE.AnimationClip.findByName(animations, 'comemorar') ||
      THREE.AnimationClip.findByName(animations, 'acenar') ||
      animations[0];
    const mixer = new THREE.AnimationMixer(model);
    const action = mixer.clipAction(clip);
    action.play();
    mixer.update(poseTime % Math.max(0.1, clip.duration));
    mixer.stopAllAction();
  }

  model.updateMatrixWorld(true);

  const geo = srcMesh.geometry.clone();

  if (skinnedMesh) {
    skinnedMesh.skeleton.update();
    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      _vTmp.fromBufferAttribute(posAttr, i);
      skinnedMesh.applyBoneTransform(i, _vTmp);
      posAttr.setXYZ(i, _vTmp.x, _vTmp.y, _vTmp.z);
    }
    posAttr.needsUpdate = true;
  }

  geo.applyMatrix4(srcMesh.matrixWorld);
  geo.deleteAttribute('skinIndex');
  geo.deleteAttribute('skinWeight');
  geo.computeVertexNormals();

  // Normalize spectator height (~1.02m) to match 0.38m stadium seats & RL car scale
  _boxTmp.setFromBufferAttribute(geo.getAttribute('position') as THREE.BufferAttribute);
  const rawH = Math.max(0.01, _boxTmp.max.y - _boxTmp.min.y);
  const normScale = 1.02 / rawH;
  const cx = (_boxTmp.min.x + _boxTmp.max.x) * 0.5;
  const cz = (_boxTmp.min.z + _boxTmp.max.z) * 0.5;
  geo.translate(-cx, -_boxTmp.min.y, -cz);
  geo.scale(normScale, normScale, normScale);
  geo.translate(0, -0.18, 0);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const srcMat = (Array.isArray(srcMesh.material) ? srcMesh.material[0] : srcMesh.material) as
    | THREE.MeshStandardMaterial
    | undefined;
  const mat = srcMat ? srcMat.clone() : new THREE.MeshStandardMaterial({ color: 0xffffff });
  mat.color.setHex(0xffffff);
  mat.transparent = false;
  mat.opacity = 1;
  mat.alphaTest = 0;
  mat.depthWrite = true;
  if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
  mat.roughness = Math.max(0.62, mat.roughness ?? 0.78);
  mat.metalness = Math.min(0.12, mat.metalness ?? 0.04);
  mat.envMapIntensity = 0;
  mat.needsUpdate = true;

  return { geometry: geo, material: mat };
}

export function createRealisticCrowd(
  seatSlots: SeatSlot[],
  loadingManager?: THREE.LoadingManager,
  lowPolyMode = false,
  isTouchDevice = false
): CrowdSystem {
  const group = new THREE.Group();
  const count = seatSlots.length;
  const disposables: Array<{ dispose: () => void }> = [];
  const fallbackDisposables: Array<{ dispose: () => void }> = [];
  const glbCrowdMeshes: Array<{ inst: THREE.InstancedMesh; fullCount: number }> = [];
  let densityRatio = 1.0;
  let updateEveryNFrames = 2;
  let lowQualityMode = lowPolyMode;
  let frameCounter = 0;
  let isDisposed = false;

  // Shared GPU animation uniforms (0.01ms CPU cost per frame)
  const uniforms = {
    uTime: { value: 0 },
    uWaveActive: { value: 0 },
    uWaveAzim: { value: 0 },
    uHype: { value: 0 },
    uCountdownPulse: { value: 0 },
    uGoalThreat: { value: 0 },
    uThreatSide: { value: 0 },
  };

  const attachCrowdShader = (
    mat: THREE.MeshStandardMaterial,
    mode: 'body' | 'bodyArms' | 'glb'
  ) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uWaveActive = uniforms.uWaveActive;
      shader.uniforms.uWaveAzim = uniforms.uWaveAzim;
      shader.uniforms.uHype = uniforms.uHype;
      shader.uniforms.uCountdownPulse = uniforms.uCountdownPulse;
      shader.uniforms.uGoalThreat = uniforms.uGoalThreat;
      shader.uniforms.uThreatSide = uniforms.uThreatSide;

      const vertexLogic =
        mode === 'bodyArms'
          ? `
          if (abs(aArmSign) > 0.5) {
            float armRaise = min(2.65, waveFactor * 2.5 + cheerPulse * mix(1.05, 1.85, excitement) + excitement * 0.48 + uCountdownPulse * 1.15 + 0.08);
            float clap = sin(uTime * mix(5.0, 10.5, max(excitement, uCountdownPulse)) + cPhase) * (cheerPulse + waveFactor + uCountdownPulse * 0.9) * 0.24 * aArmSign;
            float ang = -(armRaise + clap);
            float ca = cos(ang);
            float sa = sin(ang);
            float localY = transformed.y - 0.34;
            float ny = localY * ca - transformed.z * sa;
            float nz = localY * sa + transformed.z * ca;
            transformed.y = ny + 0.34 + totalLift;
            transformed.z = nz;
          } else {
            transformed.y += totalLift;
            transformed.z += sway * 0.015;
          }
          `
          : mode === 'glb'
            ? `
          float upperMask = smoothstep(0.55, 1.18, transformed.y);
          float armPump = sin(uTime * mix(4.2, 9.5, max(excitement, uCountdownPulse)) + cPhase * 1.7) * (0.04 + cheerPulse * 0.1 + waveFactor * 0.14 + uCountdownPulse * 0.12);
          transformed.y += totalLift + upperMask * max(0.0, armPump);
          transformed.x += sway * 0.025 * upperMask;
          transformed.z += sway * 0.018 + upperMask * waveFactor * 0.06;
          `
            : `
          transformed.y += totalLift;
          transformed.z += sway * 0.015;
          `;

      shader.vertexShader =
        `attribute vec4 aCrowdData;
        ${mode === 'bodyArms' ? 'attribute float aArmSign;\n' : ''}uniform float uTime;
        uniform float uWaveActive;
        uniform float uWaveAzim;
        uniform float uHype;
        uniform float uCountdownPulse;
        uniform float uGoalThreat;
        uniform float uThreatSide;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float cPhase = aCrowdData.x;
          float cAzim = aCrowdData.y;
          float cEndSide = aCrowdData.z;
          float cHabit = aCrowdData.w;

          float dAz = mod(cAzim - uWaveAzim + 3.14159265, 6.2831853) - 3.14159265;
          float waveNorm = clamp(1.0 - abs(dAz) / 0.72, 0.0, 1.0);
          float waveFactor = uWaveActive * pow(sin(waveNorm * 1.570796), 2.0);

          float endMatch = clamp(cEndSide * uThreatSide, 0.0, 1.0);
          float threatLocal = uGoalThreat * (0.4 + 0.6 * endMatch);
          float excitement = clamp(max(uHype, threatLocal), 0.0, 1.0);

          float sway = sin(uTime * 1.8 + cPhase);
          float cheerPulse = mix(
            step(0.84, cHabit) * max(0.0, sin(uTime * 1.6 + cPhase)) * 0.55,
            max(0.0, sin(uTime * mix(3.5, 5.2, threatLocal) + cPhase * 2.1)),
            excitement
          );

          float countJump = uCountdownPulse * (0.14 + 0.14 * abs(sin(uTime * 11.0 + cPhase * 0.35)));
          float standLift = waveFactor * 0.44 + excitement * 0.2 + cheerPulse * 0.19 + countJump;
          float bounce = abs(sway) * mix(0.02, 0.075, excitement);
          float totalLift = standLift + bounce;

          ${vertexLogic}`
        );
    };
  };

  // Precompute deterministic instance metadata & procedural fallback lazily (zero allocations on Nokia boot!)
  const fallbackGroup = new THREE.Group();
  group.add(fallbackGroup);

  let crowdAttrData: Float32Array | null = null;
  let slotX: Float32Array | null = null;
  let slotY: Float32Array | null = null;
  let slotZ: Float32Array | null = null;
  let slotYaw: Float32Array | null = null;
  let slotScaleW: Float32Array | null = null;
  let slotScaleH: Float32Array | null = null;
  const flashMeta: Array<{ x: number; y: number; z: number; yaw: number }> = [];

  let bodyArmsInst: THREE.InstancedMesh | null = null;
  let headInst: THREE.InstancedMesh | null = null;
  let hairInst: THREE.InstancedMesh | null = null;
  let flashInst: THREE.InstancedMesh | null = null;
  let flashCount = 0;
  let proceduralBuilt = false;

  const ensureProceduralBuilt = () => {
    if (proceduralBuilt) return;
    proceduralBuilt = true;

    crowdAttrData = new Float32Array(count * 4);
    slotX = new Float32Array(count);
    slotY = new Float32Array(count);
    slotZ = new Float32Array(count);
    slotYaw = new Float32Array(count);
    slotScaleW = new Float32Array(count);
    slotScaleH = new Float32Array(count);

    const tagArmSign = (geo: THREE.BufferGeometry, sign: number): THREE.BufferGeometry => {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      const n = g.getAttribute('position').count;
      const arr = new Float32Array(n);
      arr.fill(sign);
      g.setAttribute('aArmSign', new THREE.BufferAttribute(arr, 1));
      return g;
    };

    const torsoRawGeo = new THREE.CylinderGeometry(0.125, 0.108, 0.38, 7);
    torsoRawGeo.translate(0, 0.19, 0);
    const leftArmRawGeo = new THREE.CylinderGeometry(0.036, 0.028, 0.30, 5);
    leftArmRawGeo.translate(0, -0.15, 0);
    leftArmRawGeo.rotateZ(0.16);
    leftArmRawGeo.translate(0.15, 0.34, 0);
    const rightArmRawGeo = new THREE.CylinderGeometry(0.036, 0.028, 0.30, 5);
    rightArmRawGeo.translate(0, -0.15, 0);
    rightArmRawGeo.rotateZ(-0.16);
    rightArmRawGeo.translate(-0.15, 0.34, 0);

    const torsoPart = tagArmSign(torsoRawGeo, 0);
    const leftArmPart = tagArmSign(leftArmRawGeo, 1);
    const rightArmPart = tagArmSign(rightArmRawGeo, -1);
    torsoRawGeo.dispose();
    leftArmRawGeo.dispose();
    rightArmRawGeo.dispose();

    const bodyArmsGeo = mergeGeometries([torsoPart, leftArmPart, rightArmPart], false) ?? torsoPart.clone();
    torsoPart.dispose();
    leftArmPart.dispose();
    rightArmPart.dispose();

    const headGeo = new THREE.SphereGeometry(0.085, 8, 6);
    headGeo.scale(0.95, 1.12, 1.0);
    const hairGeo = new THREE.SphereGeometry(0.09, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.62);
    hairGeo.scale(0.96, 1.08, 1.02);
    fallbackDisposables.push(bodyArmsGeo, headGeo, hairGeo);

    const bodyArmsMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.04,
      envMapIntensity: 0,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.02,
      envMapIntensity: 0,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.05,
      envMapIntensity: 0,
    });
    attachCrowdShader(bodyArmsMat, 'bodyArms');
    attachCrowdShader(headMat, 'body');
    attachCrowdShader(hairMat, 'body');
    fallbackDisposables.push(bodyArmsMat, headMat, hairMat);

    bodyArmsInst = new THREE.InstancedMesh(bodyArmsGeo, bodyArmsMat, count);
    headInst = new THREE.InstancedMesh(headGeo, headMat, count);
    hairInst = new THREE.InstancedMesh(hairGeo, hairMat, count);

    const skinPalette = ['#f5d0b5', '#e5b28a', '#c98a5b', '#935b33', '#5c381f', '#f0c5a5'];
    const hairPalette = ['#161618', '#2c1e16', '#4a3222', '#7a5a3a', '#b5925d', '#334155', '#0284c7', '#ea580c'];
    const blueClothes = ['#0284c7', '#0369a1', '#1d4ed8', '#38bdf8', '#e2e8f0', '#1e293b', '#334155'];
    const orangeClothes = ['#ea580c', '#c2410c', '#f97316', '#fb923c', '#f1f5f9', '#1e293b', '#475569'];
    const neutralClothes = ['#334155', '#475569', '#e2e8f0', '#0284c7', '#ea580c', '#1e293b', '#64748b'];
    const cTemp = new THREE.Color();

    let seed = 791913;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < count; i++) {
      const slot = seatSlots[i];
      const rCloth = rand();
      const rSkin = rand();
      const rHair = rand();

      const palette =
        slot.teamBias === 'blue'
          ? rCloth < 0.72
            ? blueClothes
            : neutralClothes
          : slot.teamBias === 'orange'
            ? rCloth < 0.72
              ? orangeClothes
              : neutralClothes
            : neutralClothes;

      const clothHex = palette[Math.floor(rand() * palette.length)];
      cTemp.set(clothHex);
      cTemp.offsetHSL((rand() - 0.5) * 0.02, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.06);
      bodyArmsInst.setColorAt(i, cTemp);

      cTemp.set(skinPalette[Math.floor(rSkin * skinPalette.length)]);
      headInst.setColorAt(i, cTemp);

      cTemp.set(hairPalette[Math.floor(rHair * hairPalette.length)]);
      hairInst.setColorAt(i, cTemp);

      const sx = slot.x + (rand() - 0.5) * 0.14;
      const sy = slot.y;
      const sz = slot.z + (rand() - 0.5) * 0.14;
      const yaw = slot.yaw + (rand() - 0.5) * 0.24;
      const scaleW = 0.92 + rand() * 0.18;
      const scaleH = 0.92 + rand() * 0.16;

      slotX[i] = sx;
      slotY[i] = sy;
      slotZ[i] = sz;
      slotYaw[i] = yaw;
      slotScaleW[i] = scaleW;
      slotScaleH[i] = scaleH;

      crowdAttrData[i * 4 + 0] = rand() * Math.PI * 2;
      crowdAttrData[i * 4 + 1] = slot.azim;
      crowdAttrData[i * 4 + 2] = Math.max(-1, Math.min(1, slot.z / 26));
      crowdAttrData[i * 4 + 3] = rand();

      if (i % 45 === 0 && flashMeta.length < 72) {
        flashMeta.push({ x: sx, y: sy + 0.48, z: sz, yaw });
      }

      _pos.set(sx, sy, sz);
      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(scaleW, scaleH, scaleW);
      _mat.compose(_pos, _quat, _scale);
      bodyArmsInst.setMatrixAt(i, _mat);

      _pos.set(sx, sy + 0.47 * scaleH, sz);
      _scale.set(1, 1, 1);
      _mat.compose(_pos, _quat, _scale);
      headInst.setMatrixAt(i, _mat);

      _pos.set(sx, sy + 0.47 * scaleH + 0.02, sz);
      _mat.compose(_pos, _quat, _scale);
      hairInst.setMatrixAt(i, _mat);
    }

    const crowdInstAttr = new THREE.InstancedBufferAttribute(crowdAttrData, 4);
    bodyArmsGeo.setAttribute('aCrowdData', crowdInstAttr);
    headGeo.setAttribute('aCrowdData', crowdInstAttr);
    hairGeo.setAttribute('aCrowdData', crowdInstAttr);

    [bodyArmsInst, headInst, hairInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.computeBoundingSphere();
      fallbackGroup.add(inst);
    });

    flashCount = flashMeta.length;
    const flashGeo = new THREE.PlaneGeometry(0.30, 0.30);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    flashInst = new THREE.InstancedMesh(flashGeo, flashMat, flashCount);
    flashInst.frustumCulled = false;
    group.add(flashInst);
    disposables.push(flashGeo, flashMat);
  };

  if (!lowPolyMode) {
    ensureProceduralBuilt();
  }

  // 2. Async Load Real 3D Crowd Character GLB Models (only when procedural crowd was built)
  let glbCrowdLoadStarted = false;
  const loadGlbCrowdOnce = () => {
    if (glbCrowdLoadStarted || isDisposed) return;
    ensureProceduralBuilt();
    glbCrowdLoadStarted = true;
    const loader = new GLTFLoader(loadingManager);
    loader.setDRACOLoader(getSharedDracoLoader());

    void Promise.all(
      SPECTATOR_URLS.map(
        (url) =>
          new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] } | null>((resolve) => {
            loader.load(
              url,
              (gltf) => resolve({ scene: gltf.scene, animations: gltf.animations }),
              undefined,
              (err) => {
                console.warn('Spectator GLB load failed:', url, err);
                resolve(null);
              }
            );
          })
      )
    ).then((loadedModels) => {
    if (isDisposed || !crowdAttrData || !slotX || !slotY || !slotZ || !slotYaw || !slotScaleW || !slotScaleH) {
      for (const gltf of loadedModels) {
        if (!gltf) continue;
        const tmpDisp: Array<{ dispose: () => void }> = [];
        collectObjectDisposables(gltf.scene, tmpDisp);
        tmpDisp.forEach((d) => d.dispose());
      }
      return;
    }

    const cTemp = new THREE.Color();
    const bakedVariants: Array<{
      geometry: THREE.BufferGeometry;
      material: THREE.MeshStandardMaterial;
    }> = [];

    for (let mIdx = 0; mIdx < loadedModels.length; mIdx++) {
      const gltf = loadedModels[mIdx];
      if (!gltf) continue;
      const baked = bakeSpectatorPoseGeometry(gltf.scene, gltf.animations, 0.28 + mIdx * 0.17);
      // Dispose intermediate source geometries/materials (keep cloned texture referenced by baked material!)
      const srcDisp: Array<{ dispose: () => void }> = [];
      gltf.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          if (mesh.geometry) srcDisp.push(mesh.geometry);
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m && srcDisp.push(m));
        }
      });
      srcDisp.forEach((d) => d.dispose());

      if (baked) {
        attachCrowdShader(baked.material, 'glb');
        bakedVariants.push(baked);
        disposables.push(baked.geometry, baked.material);
        if (baked.material.map) disposables.push(baked.material.map);
        if (baked.material.normalMap) disposables.push(baked.material.normalMap);
        if (baked.material.roughnessMap) disposables.push(baked.material.roughnessMap);
      }
    }

    if (bakedVariants.length === 0 || count === 0) return;

    const variantCount = bakedVariants.length;
    const buckets: number[][] = Array.from({ length: variantCount }, () => []);
    for (let i = 0; i < count; i++) {
      buckets[i % variantCount].push(i);
    }

    for (let v = 0; v < variantCount; v++) {
      const indices = buckets[v];
      if (indices.length === 0) continue;

      const { geometry, material } = bakedVariants[v];
      const subAttrData = new Float32Array(indices.length * 4);
      const inst = new THREE.InstancedMesh(geometry, material, indices.length);
      inst.castShadow = false;
      inst.receiveShadow = false;

      for (let k = 0; k < indices.length; k++) {
        const i = indices[k];
        const slot = seatSlots[i];
        subAttrData[k * 4 + 0] = crowdAttrData[i * 4 + 0];
        subAttrData[k * 4 + 1] = crowdAttrData[i * 4 + 1];
        subAttrData[k * 4 + 2] = crowdAttrData[i * 4 + 2];
        subAttrData[k * 4 + 3] = crowdAttrData[i * 4 + 3];

        _pos.set(slotX[i], slotY[i], slotZ[i]);
        _euler.set(0, slotYaw[i], 0);
        _quat.setFromEuler(_euler);
        _scale.set(slotScaleW[i], slotScaleH[i], slotScaleW[i]);
        _mat.compose(_pos, _quat, _scale);
        inst.setMatrixAt(k, _mat);

        // Keep downloaded character texture crisp while softly tinting toward team section hue
        const shade = 0.9 + (crowdAttrData[i * 4 + 3] - 0.5) * 0.16;
        if (slot.teamBias === 'blue') {
          cTemp.setRGB(0.84 * shade, 0.93 * shade, 1.0 * shade);
        } else if (slot.teamBias === 'orange') {
          cTemp.setRGB(1.0 * shade, 0.91 * shade, 0.82 * shade);
        } else {
          cTemp.setRGB(0.95 * shade, 0.96 * shade, 0.98 * shade);
        }
        inst.setColorAt(k, cTemp);
      }

      const subAttr = new THREE.InstancedBufferAttribute(subAttrData, 4);
      geometry.setAttribute('aCrowdData', subAttr);

      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.count = Math.max(1, Math.floor(indices.length * densityRatio));
      glbCrowdMeshes.push({ inst, fullCount: indices.length });
      group.add(inst);
    }

    // Swap out procedural capsules smoothly and free their GPU buffers
    group.remove(fallbackGroup);
    fallbackDisposables.forEach((d) => d.dispose());
    fallbackDisposables.length = 0;
  });
  };

  if (!lowPolyMode) {
    loadGlbCrowdOnce();
  }

  // Wave & Mood & Reactive Excitement state
  let mood: CrowdMoodId = 'calm';
  let hypeTarget = 0;
  let waveActive = false;
  let waveProgress = 0;
  let nextAutoWaveTimer = 14;
  let countdownPulse = 0;
  let goalThreatTarget = 0;
  let goalThreatSideTarget = 0;

  const triggerWave = () => {
    waveActive = true;
    waveProgress = 0;
  };

  const triggerCountdownPulse = (step: number | 'go') => {
    if (step === 'go') {
      countdownPulse = 1.15;
    } else if (step <= 3) {
      countdownPulse = 0.92;
    } else {
      countdownPulse = 0.65;
    }
  };

  const setGoalThreat = (intensity: number, side: 'blue' | 'orange' | null) => {
    goalThreatTarget = Math.max(0, Math.min(1, intensity));
    if (side === 'blue') goalThreatSideTarget = -1;
    else if (side === 'orange') goalThreatSideTarget = 1;
    else goalThreatSideTarget = 0;
  };

  let crowdDisabled = lowPolyMode;
  if (crowdDisabled) {
    group.visible = false;
  }

  const setQuality = (quality: QualityPresetId) => {
    crowdDisabled = quality === 'nokia';
    lowQualityMode = quality === 'nokia' || quality === 'low';
    group.visible = !crowdDisabled;
    if (crowdDisabled) {
      if (flashInst) flashInst.visible = false;
      for (const item of glbCrowdMeshes) {
        item.inst.count = 0;
      }
      if (bodyArmsInst) bodyArmsInst.count = 0;
      if (headInst) headInst.count = 0;
      if (hairInst) hairInst.count = 0;
      return;
    }
    ensureProceduralBuilt();
    loadGlbCrowdOnce();
    densityRatio =
      quality === 'low'
        ? 0.22
        : quality === 'medium'
          ? 0.42
          : quality === 'high'
            ? (isTouchDevice ? 0.58 : 0.72)
            : (isTouchDevice ? 0.82 : 1.0);
    updateEveryNFrames =
      quality === 'low'
        ? 8
        : quality === 'medium'
          ? 4
          : quality === 'high'
            ? (isTouchDevice ? 5 : 3)
            : (isTouchDevice ? 4 : 2);
    if (flashInst) flashInst.visible = quality === 'high' || quality === 'ultra';
    for (const item of glbCrowdMeshes) {
      item.inst.count = Math.max(1, Math.floor(item.fullCount * densityRatio));
    }
    const fallbackCount = Math.max(1, Math.floor(count * densityRatio));
    if (bodyArmsInst) bodyArmsInst.count = fallbackCount;
    if (headInst) headInst.count = fallbackCount;
    if (hairInst) hairInst.count = fallbackCount;
  };

  const update = (dt: number, elapsed: number) => {
    if (crowdDisabled) return;
    if (waveActive) {
      waveProgress += dt * 0.24;
      if (waveProgress >= 1.15) {
        waveActive = false;
      }
    } else if (mood === 'hype') {
      nextAutoWaveTimer -= dt;
      if (nextAutoWaveTimer <= 0) {
        triggerWave();
        nextAutoWaveTimer = 10;
      }
    }

    countdownPulse = Math.max(0, countdownPulse - dt * 2.15);
    hypeTarget = mood === 'hype' ? 1 : 0;
    uniforms.uHype.value = THREE.MathUtils.damp(uniforms.uHype.value, hypeTarget, 4.5, dt);
    uniforms.uCountdownPulse.value = countdownPulse;
    uniforms.uGoalThreat.value = THREE.MathUtils.damp(
      uniforms.uGoalThreat.value,
      goalThreatTarget,
      6.0,
      dt
    );
    uniforms.uThreatSide.value = THREE.MathUtils.damp(
      uniforms.uThreatSide.value,
      goalThreatSideTarget,
      6.0,
      dt
    );
    uniforms.uTime.value = elapsed;
    uniforms.uWaveActive.value = THREE.MathUtils.damp(
      uniforms.uWaveActive.value,
      waveActive ? 1 : 0,
      9,
      dt
    );
    uniforms.uWaveAzim.value = -Math.PI + waveProgress * Math.PI * 2;

    if (lowQualityMode || !flashInst || !flashInst.visible) return;
    frameCounter++;
    if (frameCounter % updateEveryNFrames !== 0) return;

    const isExcited = mood === 'hype' || uniforms.uGoalThreat.value > 0.45 || countdownPulse > 0.45;
    for (let f = 0; f < flashCount; f++) {
      const m = flashMeta[f];
      const pulse = Math.sin(elapsed * 7.5 + f * 19.37) * Math.sin(elapsed * 3.1 + f * 7.13);
      const active = pulse > (isExcited ? 0.82 : 0.94);
      const s = active ? 0.9 + (pulse - 0.82) * 4.2 : 0.0001;
      _pos.set(m.x, m.y, m.z);
      _euler.set(0, m.yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _mat.compose(_pos, _quat, _scale);
      flashInst.setMatrixAt(f, _mat);
    }
    flashInst.instanceMatrix.needsUpdate = true;
  };

  update(0.016, 0);

  return {
    group,
    setMood(nextMood: CrowdMoodId) {
      mood = nextMood;
    },
    setQuality,
    triggerWave,
    triggerCountdownPulse,
    setGoalThreat,
    update,
    dispose() {
      isDisposed = true;
      fallbackDisposables.forEach((d) => d.dispose());
      disposables.forEach((d) => d.dispose());
    },
  };
}

