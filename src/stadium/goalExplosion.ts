import * as THREE from 'three';
import { ARENA } from './constants';
import { GoalExplosionId, QualityPresetId } from './types';

export interface GoalExplosionSystem {
  group: THREE.Group;
  setQuality: (quality: QualityPresetId) => void;
  trigger: (
    scoringTeam: 'blue' | 'orange',
    origin: THREE.Vector3,
    style?: GoalExplosionId,
    customName?: string,
    compact?: boolean
  ) => void;
  update: (dt: number) => { active: boolean; shakeIntensity: number };
  warmup: () => void;
  stop: () => void;
  dispose: () => void;
}

const SHARD_COUNT = 120;
const EMBER_COUNT = 92;
const SMOKE_COUNT = 96;
const BOLT_COUNT = 12;
const BOLT_SEGMENTS = 12;
const BOLT_TUBE_COUNT = BOLT_COUNT * BOLT_SEGMENTS;
const BOLT_BRANCH_COUNT = 24;
const BEAM_COUNT = 12;
const GOLDEN_HALO_COUNT = 3;
const DRAGON_FLAME_COUNT = 72; // 36 instanced flame-scale nodes per dragon spiral
const PHOENIX_FEATHER_COUNT = 84;
const GALAXY_STAR_COUNT = 180;
const CYBER_CUBE_COUNT = 72;
const FROST_SPIRE_COUNT = 28;
const SKY_JET_COUNT = 7;
const SKY_SMOKE_COUNT = 180;
const SKY_WAKE_COUNT = 160;
const SINGULARITY_PULL_DURATION = 0.8;
const DEFAULT_DURATION = 3.75;

function getExplosionDuration(style: GoalExplosionId): number {
  if (style === 'sky_squadron') return 5.2;
  if (
    style === 'singularity' ||
    style === 'dragon_nova' ||
    style === 'phoenix_nova' ||
    style === 'galaxy_vortex'
  ) {
    return 4.15;
  }
  return DEFAULT_DURATION;
}

// Pre-allocated scratch math objects (zero GC in render loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _upVec = new THREE.Vector3(0, 1, 0);
const _fwdZ = new THREE.Vector3(0, 0, 1);
const _dirVec = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _jetNext = new THREE.Vector3();
const _jetPos = new THREE.Vector3();
const _jetLookMat = new THREE.Matrix4();
const _partPos = new THREE.Vector3();
const _partOffset = new THREE.Vector3();
const _dragonHeadNext = new THREE.Vector3();
const _boltA = new THREE.Vector3();
const _boltB = new THREE.Vector3();
const _boltMid = new THREE.Vector3();

function createSoftGlowTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(s * 0.5, s * 0.5, 1, s * 0.5, s * 0.5, s * 0.5);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.24, 'rgba(255, 240, 210, 0.82)');
  grad.addColorStop(0.58, 'rgba(255, 195, 130, 0.28)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVolumetricSmokeTexture(): THREE.CanvasTexture {
  const s = 160;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);
  const lobes = [
    [0.5, 0.5, 0.34, 0.55],
    [0.37, 0.44, 0.26, 0.42],
    [0.64, 0.46, 0.25, 0.42],
    [0.44, 0.62, 0.24, 0.38],
    [0.58, 0.60, 0.23, 0.36],
    [0.48, 0.35, 0.23, 0.36],
  ];
  for (const [lx, ly, lr, la] of lobes) {
    const cx = lx * s;
    const cy = ly * s;
    const r = lr * s;
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0.0, `rgba(255, 255, 255, ${la})`);
    g.addColorStop(0.45, `rgba(225, 230, 240, ${la * 0.62})`);
    g.addColorStop(0.78, `rgba(175, 185, 200, ${la * 0.2})`);
    g.addColorStop(1.0, 'rgba(140, 150, 165, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildCrystalSpireGeo(): THREE.BufferGeometry {
  // Multi-faceted hexagonal glacier crystal prism tapering cleanly into a sharp pyramid apex
  const sides = 6;
  const baseR = 0.92;
  const shoulderR = 0.72;
  const shoulderH = 4.9;
  const tipH = 7.6;
  const positions: number[] = [];

  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  };

  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const j0 = i % 2 === 0 ? 1.06 : 0.93;
    const j1 = (i + 1) % 2 === 0 ? 1.06 : 0.93;

    const b0x = Math.cos(a0) * baseR * j0;
    const b0z = Math.sin(a0) * baseR * j0;
    const b1x = Math.cos(a1) * baseR * j1;
    const b1z = Math.sin(a1) * baseR * j1;

    const s0x = Math.cos(a0 + 0.04) * shoulderR * j0;
    const s0z = Math.sin(a0 + 0.04) * shoulderR * j0;
    const s1x = Math.cos(a1 + 0.04) * shoulderR * j1;
    const s1z = Math.sin(a1 + 0.04) * shoulderR * j1;

    const sh0 = shoulderH * (i % 2 === 0 ? 1.05 : 0.94);
    const sh1 = shoulderH * ((i + 1) % 2 === 0 ? 1.05 : 0.94);

    // Prism shaft quad (2 tris, outward CCW)
    pushTri(b0x, 0, b0z, b1x, 0, b1z, s1x, sh1, s1z);
    pushTri(b0x, 0, b0z, s1x, sh1, s1z, s0x, sh0, s0z);

    // Pyramid crown facet
    pushTri(s0x, sh0, s0z, s1x, sh1, s1z, 0, tipH, 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildPhoenixWing(
  side: -1 | 1,
  bodyMat: THREE.Material,
  darkFeatherMat: THREE.Material,
  tipMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const wing = new THREE.Group();

  // Arched sculpted upper wing arm / shoulder ridge
  const armPts = [
    new THREE.Vector3(0, 0.05, 0.15),
    new THREE.Vector3(side * 2.1, 0.95, 0.45),
    new THREE.Vector3(side * 4.5, 1.35, 0.1),
    new THREE.Vector3(side * 6.4, 0.72, -0.75),
  ];
  const armGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(armPts), 14, 0.24, 6, false);
  disposables.push(armGeo);
  wing.add(new THREE.Mesh(armGeo, bodyMat));

  // Tapered feather blade geometry (shared per wing call)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(0.28, 0.35, 0.18, 0.82);
  bladeShape.lineTo(0, 1.0);
  bladeShape.lineTo(-0.18, 0.82);
  bladeShape.quadraticCurveTo(-0.28, 0.35, 0, 0);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.08,
    bevelEnabled: false,
  });
  bladeGeo.rotateX(Math.PI / 2);
  disposables.push(bladeGeo);

  // 8 fanned primary & secondary flame feathers sweeping back & outward
  const primaryCount = 8;
  for (let i = 0; i < primaryCount; i++) {
    const u = i / (primaryCount - 1);
    const rootX = side * (0.55 + u * 5.2);
    const rootY = 0.22 + Math.sin(u * Math.PI * 0.85) * 1.05;
    const rootZ = 0.35 - u * 0.55;
    const len = 2.4 + Math.sin((u * 0.85 + 0.12) * Math.PI) * 2.55;
    const wid = 1.45 - u * 0.38;

    const feather = new THREE.Mesh(bladeGeo, i % 3 === 0 ? darkFeatherMat : bodyMat);
    feather.position.set(rootX, rootY, rootZ);
    feather.rotation.set(0.18 + u * 0.12, side * (0.18 + u * 0.62), -side * (0.08 - u * 0.22));
    feather.scale.set(wid, 1.0, -len);
    wing.add(feather);

    // Molten golden-amber tip plume overlapping outer edge
    const tip = new THREE.Mesh(bladeGeo, tipMat);
    tip.position.set(rootX + side * (0.18 + u * 0.35), rootY + 0.06, rootZ - len * 0.42);
    tip.rotation.copy(feather.rotation);
    tip.scale.set(wid * 0.68, 0.7, -len * 0.72);
    wing.add(tip);
  }

  // Secondary inner covert plume layer for volume
  for (let i = 0; i < 5; i++) {
    const u = i / 4;
    const cov = new THREE.Mesh(bladeGeo, darkFeatherMat);
    cov.position.set(side * (0.8 + u * 3.6), 0.38 + Math.sin(u * Math.PI) * 0.68, 0.38 - u * 0.2);
    cov.rotation.set(0.08, side * (0.12 + u * 0.4), 0);
    cov.scale.set(1.55, 1.2, -(1.55 + u * 0.9));
    wing.add(cov);
  }

  return wing;
}

function buildLowPolyDragonHead(
  bodyMat: THREE.Material,
  darkArmorMat: THREE.Material,
  glowMat: THREE.Material,
  finMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const headGroup = new THREE.Group();
  const craniumGeo = new THREE.DodecahedronGeometry(0.88, 0);
  craniumGeo.scale(0.95, 0.78, 1.25);
  const snoutGeo = new THREE.ConeGeometry(0.76, 2.75, 6);
  snoutGeo.rotateX(Math.PI / 2);
  snoutGeo.scale(0.92, 0.62, 1.0);
  const ridgeGeo = new THREE.ConeGeometry(0.24, 1.25, 4);
  const jawGeo = new THREE.ConeGeometry(0.56, 2.15, 5);
  jawGeo.rotateX(Math.PI / 2);
  jawGeo.scale(0.88, 0.45, 1.0);
  const fangGeo = new THREE.ConeGeometry(0.09, 0.42, 4);
  const hornGeo = new THREE.ConeGeometry(0.22, 2.85, 5);
  const browGeo = new THREE.BoxGeometry(0.45, 0.16, 0.95);
  const eyeGeo = new THREE.OctahedronGeometry(0.2, 0);
  eyeGeo.scale(0.75, 0.55, 1.35);
  const wingGeo = new THREE.ConeGeometry(1.45, 4.9, 4);
  wingGeo.scale(0.12, 1.0, 1.0);
  disposables.push(craniumGeo, snoutGeo, ridgeGeo, jawGeo, fangGeo, hornGeo, browGeo, eyeGeo, wingGeo);

  const cranium = new THREE.Mesh(craniumGeo, darkArmorMat);
  cranium.position.set(0, 0.12, -0.32);
  const snout = new THREE.Mesh(snoutGeo, bodyMat);
  snout.position.set(0, 0.08, 1.15);
  const jaw = new THREE.Mesh(jawGeo, darkArmorMat);
  jaw.position.set(0, -0.44, 0.85);
  jaw.rotation.x = 0.34;
  const mouthFire = new THREE.Mesh(jawGeo, glowMat);
  mouthFire.position.set(0, -0.22, 0.95);
  mouthFire.rotation.x = 0.18;
  mouthFire.scale.set(0.72, 0.55, 0.82);
  headGroup.add(cranium, snout, jaw, mouthFire);

  // Dorsal spine crest running back from snout across skull
  for (let s = 0; s < 4; s++) {
    const sp = new THREE.Mesh(ridgeGeo, s % 2 === 0 ? darkArmorMat : finMat);
    sp.position.set(0, 0.58 - s * 0.04, 0.9 - s * 0.65);
    sp.rotation.x = -0.68 - s * 0.08;
    sp.scale.setScalar(0.75 + s * 0.16);
    headGroup.add(sp);
  }

  for (const sx of [-1, 1]) {
    // Swept main & secondary horns
    const horn = new THREE.Mesh(hornGeo, darkArmorMat);
    horn.position.set(sx * 0.52, 0.78, -0.95);
    horn.rotation.set(-0.98, sx * 0.28, -sx * 0.42);
    const subHorn = new THREE.Mesh(hornGeo, finMat);
    subHorn.position.set(sx * 0.72, 0.25, -0.78);
    subHorn.rotation.set(-1.12, sx * 0.48, -sx * 0.68);
    subHorn.scale.setScalar(0.55);

    // Armored brow & fierce glowing molten eye
    const brow = new THREE.Mesh(browGeo, darkArmorMat);
    brow.position.set(sx * 0.46, 0.38, 0.52);
    brow.rotation.set(0.18, sx * 0.22, -sx * 0.28);
    const eye = new THREE.Mesh(eyeGeo, glowMat);
    eye.position.set(sx * 0.44, 0.22, 0.62);

    // Upper fangs
    const fang = new THREE.Mesh(fangGeo, glowMat);
    fang.position.set(sx * 0.32, -0.14, 1.48);
    fang.rotation.x = Math.PI;

    // Swept draconic cheek/neck wing-fins
    const wing = new THREE.Mesh(wingGeo, finMat);
    wing.position.set(sx * 2.15, 0.28, -1.75);
    wing.rotation.set(0.32, sx * 0.35, -sx * 1.15);
    const wingUpper = new THREE.Mesh(wingGeo, darkArmorMat);
    wingUpper.position.set(sx * 1.85, 0.62, -1.45);
    wingUpper.rotation.set(0.24, sx * 0.28, -sx * 0.92);
    wingUpper.scale.setScalar(0.72);

    headGroup.add(horn, subHorn, brow, eye, fang, wing, wingUpper);
  }
  return headGroup;
}

function buildGoldenCrownMesh(
  goldMat: THREE.Material,
  velvetMat: THREE.Material,
  haloMat: THREE.Material,
  rubyMat: THREE.Material,
  sapphireMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const crown = new THREE.Group();

  const bandGeo = new THREE.TorusGeometry(2.85, 0.36, 10, 32);
  bandGeo.rotateX(Math.PI / 2);
  const upperBandGeo = new THREE.TorusGeometry(3.06, 0.2, 8, 32);
  upperBandGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(3.08, 2.78, 1.05, 24, 1, true);
  const velvetGeo = new THREE.CylinderGeometry(2.68, 2.52, 0.92, 20, 1, false);
  const spikeGeo = new THREE.ConeGeometry(0.46, 2.85, 6);
  const subSpikeGeo = new THREE.ConeGeometry(0.28, 1.7, 5);
  const gemGeo = new THREE.OctahedronGeometry(0.38, 0);
  const bandGemGeo = new THREE.OctahedronGeometry(0.28, 0);
  bandGemGeo.scale(0.85, 1.15, 0.55);
  const orbGeo = new THREE.OctahedronGeometry(0.78, 1);
  disposables.push(bandGeo, upperBandGeo, rimGeo, velvetGeo, spikeGeo, subSpikeGeo, gemGeo, bandGemGeo, orbGeo);

  const band = new THREE.Mesh(bandGeo, goldMat);
  const upperBand = new THREE.Mesh(upperBandGeo, goldMat);
  upperBand.position.y = 0.92;
  const rim = new THREE.Mesh(rimGeo, goldMat);
  rim.position.y = 0.48;
  const velvet = new THREE.Mesh(velvetGeo, velvetMat);
  velvet.position.y = 0.48;
  const centerOrb = new THREE.Mesh(orbGeo, haloMat);
  centerOrb.position.y = 2.05;
  crown.add(band, upperBand, rim, velvet, centerOrb);

  const spikes = 8;
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * Math.PI * 2;
    const midA = a + Math.PI / spikes;
    const sp = new THREE.Mesh(spikeGeo, goldMat);
    sp.position.set(Math.cos(a) * 3.05, 2.05, Math.sin(a) * 3.05);
    sp.rotation.z = -Math.cos(a) * 0.22;
    sp.rotation.x = Math.sin(a) * 0.22;

    const subSp = new THREE.Mesh(subSpikeGeo, goldMat);
    subSp.position.set(Math.cos(midA) * 3.0, 1.5, Math.sin(midA) * 3.0);
    subSp.rotation.z = -Math.cos(midA) * 0.16;
    subSp.rotation.x = Math.sin(midA) * 0.16;

    const gemMat = i % 2 === 0 ? rubyMat : sapphireMat;
    const topGem = new THREE.Mesh(gemGeo, haloMat);
    topGem.position.set(Math.cos(a) * 3.36, 3.42, Math.sin(a) * 3.36);

    const bandGem = new THREE.Mesh(bandGemGeo, gemMat);
    bandGem.position.set(Math.cos(a) * 3.06, 0.46, Math.sin(a) * 3.06);
    bandGem.rotation.y = -a + Math.PI * 0.5;

    crown.add(sp, subSp, topGem, bandGem);
  }

  return crown;
}

export function createGoalExplosion(): GoalExplosionSystem {
  const group = new THREE.Group();
  group.visible = false;

  const disposables: Array<{ dispose: () => void }> = [];
  const glowTex = createSoftGlowTexture();
  const smokeTex = createVolumetricSmokeTexture();
  disposables.push(glowTex, smokeTex);

  // 1. Hemispherical Plasma Blast Dome (sits cleanly on pitch and expands rapidly!)
  const domeUniforms = {
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uMode: { value: 0 },
    uPrimary: { value: new THREE.Color(0x38bdf8) },
    uSecondary: { value: new THREE.Color(0x0ea5e9) },
    uCore: { value: new THREE.Color(0xe0f2fe) },
  };
  const domeGeo = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const domeMat = new THREE.ShaderMaterial({
    uniforms: domeUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vPosLocal;
      varying vec3 vWorldPos;
      void main() {
        vPosLocal = position;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uProgress;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uMode;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uCore;
      varying vec3 vNormalW;
      varying vec3 vPosLocal;
      varying vec3 vWorldPos;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(normalize(vNormalW), viewDir));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.35);

        float ang = atan(vPosLocal.z, vPosLocal.x);
        float elev = vPosLocal.y;
        float w1 = sin(ang * 9.0 + uTime * 7.2 + elev * 8.0);
        float w2 = cos(ang * 15.0 - uTime * 9.8 - elev * 13.0);
        float w3 = sin((vPosLocal.x * 11.0 - vPosLocal.z * 11.0) + uTime * 6.5 + w1 * 1.4);
        float plasma = smoothstep(0.05, 0.92, w1 * 0.4 + w2 * 0.35 + w3 * 0.25);

        float bolt = pow(1.0 - abs(sin(ang * 14.0 + w2 * 2.6 + uTime * 15.0)), 7.0);
        float spiral = smoothstep(0.22, 0.94, sin(ang * 6.0 + elev * 15.0 - uTime * 11.0 + w3 * 0.9));
        float fireCell = smoothstep(0.0, 0.92, sin(elev * 14.0 - uTime * 9.5 + w1 * 2.1 + w2 * 0.8));

        float pattern = plasma;
        if (uMode > 0.5 && uMode < 1.5) pattern = mix(plasma, bolt, 0.78);
        else if (uMode >= 1.5 && uMode < 2.5) pattern = mix(plasma, spiral, 0.82);
        else if (uMode >= 3.5) pattern = mix(plasma, fireCell, 0.80);

        float shockBand = pow(abs(sin((elev + uProgress * 2.2) * 9.0)), 4.0);
        // Deep saturated contrast gradient — avoids washing out into flat white
        vec3 deepTone = uSecondary * 0.52;
        vec3 col = mix(deepTone, uPrimary, pattern);
        col = mix(col, uCore, clamp(fresnel * 0.42 + shockBand * 0.22, 0.0, 0.72));

        float camFade = smoothstep(3.5, 11.5, length(cameraPosition - vWorldPos));
        float alpha = uOpacity * camFade * (0.03 + fresnel * 0.58 + pattern * 0.16);
        gl_FragColor = vec4(col * (0.86 + fresnel * 0.42), clamp(alpha, 0.0, 0.88));
      }
    `,
  });
  const blastDomeMesh = new THREE.Mesh(domeGeo, domeMat);
  blastDomeMesh.frustumCulled = false;
  group.add(blastDomeMesh);
  disposables.push(domeGeo, domeMat);

  // 2. Blinding Core Flash Sphere + Singularity Black Sphere + Purple Void Halo
  const flashGeo = new THREE.SphereGeometry(1, 20, 14);
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const flashMesh = new THREE.Mesh(flashGeo, flashMat);
  group.add(flashMesh);

  const voidCoreMat = new THREE.MeshBasicMaterial({
    color: 0x020107,
    transparent: false,
    depthWrite: true,
  });
  const voidCoreMesh = new THREE.Mesh(flashGeo, voidCoreMat);
  voidCoreMesh.visible = false;
  group.add(voidCoreMesh);

  const voidHaloGeo = new THREE.TorusGeometry(1.16, 0.16, 8, 36);
  const voidHaloMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const voidHaloMesh = new THREE.Mesh(voidHaloGeo, voidHaloMat);
  voidHaloMesh.visible = false;
  group.add(voidHaloMesh);
  disposables.push(flashGeo, flashMat, voidCoreMat, voidHaloGeo, voidHaloMat);

  // Dynamic PointLight for rapid electric lightning flashes (muted on Nokia preset)
  const lightningFlashLight = new THREE.PointLight(0x7dd3fc, 0, 78, 1.35);
  group.add(lightningFlashLight);

  // 3. Towering 42m Vertical Flame/Energy Sky-Pillar Column
  const pillarUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uPrimary: { value: new THREE.Color(0x38bdf8) },
    uCore: { value: new THREE.Color(0xffffff) },
  };
  const pillarGeo = new THREE.CylinderGeometry(1.15, 3.4, 42, 20, 1, true);
  pillarGeo.translate(0, 21, 0);
  const pillarMat = new THREE.ShaderMaterial({
    uniforms: pillarUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uPrimary;
      uniform vec3 uCore;
      varying vec2 vUv;
      void main() {
        float yFade = pow(1.0 - vUv.y, 0.9) * smoothstep(0.0, 0.07, vUv.y);
        float helix = pow(sin(vUv.x * 25.132 - vUv.y * 17.0 + uTime * 13.5) * 0.5 + 0.5, 1.8);
        float streak = pow(sin(vUv.x * 43.98 + vUv.y * 8.0 + uTime * 9.5) * 0.5 + 0.5, 2.2);
        float turb = sin(vUv.y * 28.0 - uTime * 16.0 + vUv.x * 12.566) * 0.5 + 0.5;
        float ridge = clamp(helix * 0.6 + streak * 0.4, 0.0, 1.0);
        vec3 col = mix(uPrimary * 0.65, uCore, pow(ridge * (0.7 + 0.3 * turb), 2.1) * 0.75);
        float alpha = yFade * (0.14 + 0.78 * ridge) * uOpacity;
        gl_FragColor = vec4(col * 1.05, clamp(alpha, 0.0, 0.85));
      }
    `,
  });
  const pillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
  pillarMesh.frustumCulled = false;
  group.add(pillarMesh);
  disposables.push(pillarGeo, pillarMat);

  // 4. Ground Shockwave Shader Field (sweeps across the stadium turf)
  const groundUniforms = {
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uPrimary: { value: new THREE.Color(0x38bdf8) },
    uSecondary: { value: new THREE.Color(0xfbbf24) },
    uCore: { value: new THREE.Color(0xffffff) },
  };
  const groundWaveGeo = new THREE.PlaneGeometry(132, 132);
  groundWaveGeo.rotateX(-Math.PI / 2);
  const groundWaveMat = new THREE.ShaderMaterial({
    uniforms: groundUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProgress;
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uCore;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);

        float front = uProgress * 0.98;
        float ring1 = exp(-pow((r - front) * 22.0, 2.0));
        float ring2 = exp(-pow((r - max(0.0, front - 0.14)) * 26.0, 2.0)) * 0.68;
        float noiseAng = sin(ang * 14.0 + uTime * 4.2 + r * 12.0) * 0.5 + 0.5;
        float rays = pow(abs(sin(ang * 18.0 + uTime * 2.8)), 7.0) * (1.0 - r) * smoothstep(front + 0.04, 0.0, r);
        float innerGlow = exp(-r * 8.5) * (1.0 - uProgress * 0.82) * 0.65;

        float edgeFade = smoothstep(1.0, 0.76, r);
        vec3 col = mix(uSecondary * 0.72, uPrimary, clamp(ring1 * 0.8 + rays + noiseAng * 0.25, 0.0, 1.0));
        col = mix(col, uCore, clamp(ring1 * 0.42 + innerGlow * 0.45, 0.0, 0.7));
        float alpha = (ring1 * 0.88 + ring2 * 0.8 + rays * 0.52 + innerGlow * 0.55) * edgeFade * uOpacity;
        gl_FragColor = vec4(col * 0.98, clamp(alpha, 0.0, 0.86));
      }
    `,
  });
  const groundWaveMesh = new THREE.Mesh(groundWaveGeo, groundWaveMat);
  groundWaveMesh.frustumCulled = false;
  group.add(groundWaveMesh);
  disposables.push(groundWaveGeo, groundWaveMat);

  // 5. Triple Shockwave Rings (shared simple TorusGeometry)
  const ringGeo = new THREE.TorusGeometry(1, 0.08, 8, 36);
  const ringMat1 = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const ringMat2 = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const ringMat3 = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const ringMesh1 = new THREE.Mesh(ringGeo, ringMat1);
  const ringMesh2 = new THREE.Mesh(ringGeo, ringMat2);
  const ringMesh3 = new THREE.Mesh(ringGeo, ringMat3);
  group.add(ringMesh1, ringMesh2, ringMesh3);
  disposables.push(ringGeo, ringMat1, ringMat2, ringMat3);

  // 6. Radial Volumetric Starburst Beams (sleek sharper shafts so core never washes white)
  const beamGeo = new THREE.ConeGeometry(0.58, 30, 8, 1, true);
  beamGeo.translate(0, 15, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamInstanced = new THREE.InstancedMesh(beamGeo, beamMat, BEAM_COUNT);
  beamInstanced.frustumCulled = false;
  for (let i = 0; i < BEAM_COUNT; i++) {
    const phi = ((i % 6) / 6) * Math.PI * 2 + (i >= 6 ? 0.42 : 0);
    const tilt = i < 6 ? 0.45 + (i % 3) * 0.25 : 1.05 + (i % 2) * 0.28;
    _dummy.position.set(0, 0, 0);
    _dummy.rotation.set(Math.cos(phi) * tilt, phi, Math.sin(phi) * tilt);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    beamInstanced.setMatrixAt(i, _dummy.matrix);
  }
  beamInstanced.instanceMatrix.needsUpdate = true;
  group.add(beamInstanced);
  disposables.push(beamGeo, beamMat);

  // =========================================================================
  // 7. Style-Specific Hero Centerpieces (InstancedMesh + Simple Geometries!)
  // =========================================================================

  // A) Classic ("انفجار الأبطال الخارق"): 3 Dual-Tone Helical Ribbons + Crisp Orbital Rings
  const classicRibbonMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const classicAccentMat = new THREE.MeshBasicMaterial({
    color: 0x0284c7,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const classicRibbonGroup = new THREE.Group();
  const classicRings: THREE.Mesh[] = [];
  for (let idx = 0; idx < 3; idx++) {
    const ph = (idx * Math.PI * 2) / 3;
    const rPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const a = ph + u * Math.PI * 2.8;
      const r = 1.5 + u * 6.4;
      rPts.push(new THREE.Vector3(Math.cos(a) * r, u * 13.5, Math.sin(a) * r));
    }
    const rGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rPts), 30, 0.24, 6, false);
    disposables.push(rGeo);
    classicRibbonGroup.add(new THREE.Mesh(rGeo, idx % 2 === 0 ? classicRibbonMat : classicAccentMat));

    const orbitalRing = new THREE.Mesh(ringGeo, idx === 1 ? classicAccentMat : classicRibbonMat);
    orbitalRing.position.y = 2.0 + idx * 1.4;
    orbitalRing.rotation.set(0.35 + idx * 0.55, idx * 1.05, idx * 0.42);
    orbitalRing.scale.setScalar(4.2 + idx * 1.35);
    classicRibbonGroup.add(orbitalRing);
    classicRings.push(orbitalRing);
  }
  classicRibbonGroup.visible = false;
  group.add(classicRibbonGroup);
  disposables.push(classicRibbonMat, classicAccentMat);

  // B) Lightning ("عاصفة البرق الخارقة"): 12 Real 3D Volumetric Forked Bolts (Glow Halo + Core Tubes + Sharp Lines)
  const lightningGroup = new THREE.Group();
  const boltMat = new THREE.LineBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const boltTubeGeo = new THREE.CylinderGeometry(1, 0.85, 1, 5, 1, true);
  const boltCoreMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const boltGlowMat = new THREE.MeshBasicMaterial({
    color: 0x0284c7,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const boltCoreMesh = new THREE.InstancedMesh(boltTubeGeo, boltCoreMat, BOLT_TUBE_COUNT);
  const boltGlowMesh = new THREE.InstancedMesh(boltTubeGeo, boltGlowMat, BOLT_TUBE_COUNT);
  const boltBranchMesh = new THREE.InstancedMesh(boltTubeGeo, boltCoreMat, BOLT_BRANCH_COUNT);
  boltCoreMesh.frustumCulled = false;
  boltGlowMesh.frustumCulled = false;
  boltBranchMesh.frustumCulled = false;
  boltCoreMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  boltGlowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  boltBranchMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lightningGroup.add(boltGlowMesh, boltCoreMesh, boltBranchMesh);

  const boltGeos: THREE.BufferGeometry[] = [];
  const boltDirs: THREE.Vector3[] = [];
  for (let b = 0; b < BOLT_COUNT; b++) {
    const arr = new Float32Array((BOLT_SEGMENTS + 1) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const line = new THREE.Line(geo, boltMat);
    line.frustumCulled = false;
    lightningGroup.add(line);
    boltGeos.push(geo);
    boltDirs.push(new THREE.Vector3(0, 0.3, 1));
    disposables.push(geo);
  }
  lightningGroup.visible = false;
  group.add(lightningGroup);
  disposables.push(boltMat, boltTubeGeo, boltCoreMat, boltGlowMat);

  // C) Singularity ("ثقب جاذبية أسود"): Relativistic Swirling Accretion Disk Shader + Event Horizon
  const accretionUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const accretionGeo = new THREE.PlaneGeometry(14, 14);
  const accretionMat = new THREE.ShaderMaterial({
    uniforms: accretionUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0 || r < 0.21) discard;
        float ang = atan(p.y, p.x);
        float spiral1 = sin(ang * 5.0 - r * 18.0 + uTime * 8.5) * 0.5 + 0.5;
        float spiral2 = cos(ang * 9.0 - r * 26.0 + uTime * 12.0) * 0.5 + 0.5;
        float stream = pow(max(0.0001, spiral1 * 0.65 + spiral2 * 0.35), 1.6);
        float _pr = (r - 0.25) * 24.0;
        float photonRing = exp(-(_pr * _pr));
        float radial = smoothstep(0.21, 0.27, r) * pow(max(0.0001, 1.0 - smoothstep(0.28, 1.0, r)), 1.35);

        vec3 outerCol = vec3(0.24, 0.04, 0.48);
        vec3 midCol = vec3(0.62, 0.22, 0.95);
        vec3 hotCol = vec3(0.98, 0.72, 1.0);
        vec3 col = mix(outerCol, midCol, stream);
        float stream3 = stream * stream * stream;
        col = mix(col, hotCol, clamp(photonRing * 0.85 + stream3 * 0.32, 0.0, 1.0));
        float alpha = (radial * (0.35 + 0.65 * stream) + photonRing * 0.9) * uOpacity;
        gl_FragColor = vec4(col * 1.15, clamp(alpha, 0.0, 0.94));
      }
    `,
  });
  const accretionGroup = new THREE.Group();
  const acc1 = new THREE.Mesh(accretionGeo, accretionMat);
  acc1.rotation.x = Math.PI * 0.41;
  const acc2 = new THREE.Mesh(accretionGeo, accretionMat);
  acc2.rotation.x = -Math.PI * 0.14;
  acc2.rotation.y = Math.PI * 0.22;
  acc2.scale.setScalar(0.84);
  accretionGroup.add(acc1, acc2);
  accretionGroup.visible = false;
  group.add(accretionGroup);
  disposables.push(accretionGeo, accretionMat);

  // D) Golden Wave ("موجة التتويج الذهبية"): Sculpted Royal Golden Crown + Jewels + 3 Solar Halos
  const crownGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.95,
    metalness: 0.94,
    roughness: 0.16,
    transparent: true,
    opacity: 1,
    side: THREE.DoubleSide,
  });
  const crownVelvetMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0x450a0a,
    emissiveIntensity: 0.45,
    metalness: 0.15,
    roughness: 0.72,
    transparent: true,
    opacity: 1,
  });
  const crownRubyMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.35,
    metalness: 0.2,
    roughness: 0.1,
    transparent: true,
    opacity: 1,
  });
  const crownSapphireMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.35,
    metalness: 0.2,
    roughness: 0.1,
    transparent: true,
    opacity: 1,
  });
  const crownHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const crownGroup = buildGoldenCrownMesh(
    crownGoldMat,
    crownVelvetMat,
    crownHaloMat,
    crownRubyMat,
    crownSapphireMat,
    disposables
  );
  crownGroup.visible = false;
  group.add(crownGroup);

  const solarHaloGroup = new THREE.Group();
  const solarHaloGeo = new THREE.TorusGeometry(1, 0.085, 8, 40);
  const solarHaloMats: THREE.MeshBasicMaterial[] = [];
  const solarHaloMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < GOLDEN_HALO_COUNT; i++) {
    const sm = new THREE.MeshBasicMaterial({
      color: i === 1 ? 0xfef08a : i === 2 ? 0xd97706 : 0xf59e0b,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(solarHaloGeo, sm);
    mesh.rotation.x = Math.PI * 0.5;
    solarHaloGroup.add(mesh);
    solarHaloMats.push(sm);
    solarHaloMeshes.push(mesh);
    disposables.push(sm);
  }
  solarHaloGroup.visible = false;
  group.add(solarHaloGroup);
  disposables.push(
    crownGoldMat,
    crownVelvetMat,
    crownRubyMat,
    crownSapphireMat,
    crownHaloMat,
    solarHaloGeo
  );

  // E) Dragon Nova ("نوفا التنين المشتعل"): Twin Armored Fire Dragons spiraling upward (crimson->orange->gold)
  const dragonBodyMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xb91c1c,
    emissiveIntensity: 1.05,
    roughness: 0.34,
    metalness: 0.45,
    flatShading: true,
    transparent: true,
    opacity: 1,
  });
  const dragonArmorMat = new THREE.MeshStandardMaterial({
    color: 0x27100c,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.5,
    roughness: 0.42,
    metalness: 0.7,
    flatShading: true,
    transparent: true,
    opacity: 1,
  });
  const dragonGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dragonFinMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.25,
    roughness: 0.28,
    metalness: 0.25,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const dragonGroup = new THREE.Group();
  // Elongated diamond flame-scales instead of flat white balls
  const dragonFlameGeo = new THREE.ConeGeometry(0.46, 1.38, 5);
  dragonFlameGeo.rotateX(Math.PI / 2);
  const dragonFlameMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xea580c,
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.2,
    flatShading: true,
    transparent: true,
    opacity: 0.94,
  });
  const dragonFlameMesh = new THREE.InstancedMesh(
    dragonFlameGeo,
    dragonFlameMat,
    DRAGON_FLAME_COUNT
  );
  dragonFlameMesh.frustumCulled = false;
  dragonFlameMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < DRAGON_FLAME_COUNT; i++) {
    const localU = (i % (DRAGON_FLAME_COUNT / 2)) / (DRAGON_FLAME_COUNT / 2 - 1);
    _color.setHex(
      localU > 0.82 ? 0xfde047 : localU > 0.56 ? 0xf97316 : localU > 0.26 ? 0xdc2626 : 0x7f1d1d
    );
    dragonFlameMesh.setColorAt(i, _color);
  }
  if (dragonFlameMesh.instanceColor) dragonFlameMesh.instanceColor.needsUpdate = true;
  dragonGroup.add(dragonFlameMesh);

  const dragonHead1 = buildLowPolyDragonHead(
    dragonBodyMat,
    dragonArmorMat,
    dragonGlowMat,
    dragonFinMat,
    disposables
  );
  const dragonHead2 = buildLowPolyDragonHead(
    dragonBodyMat,
    dragonArmorMat,
    dragonGlowMat,
    dragonFinMat,
    disposables
  );
  dragonGroup.add(dragonHead1, dragonHead2);
  dragonGroup.visible = false;
  group.add(dragonGroup);
  disposables.push(
    dragonBodyMat,
    dragonArmorMat,
    dragonGlowMat,
    dragonFinMat,
    dragonFlameGeo,
    dragonFlameMat
  );

  // F) Sky Squadron ("أسطول السماء"): 7 Sculpted Flying Rocket-Cars + Wing Wake Smoke + Progressive Skywriting Banner
  const skySquadronGroup = new THREE.Group();
  skySquadronGroup.visible = false;
  group.add(skySquadronGroup);

  const jetBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.65,
    roughness: 0.22,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.65,
  });
  const jetCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.9,
    roughness: 0.12,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 0.35,
  });
  const jetWingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    toneMapped: false,
  });
  const jetAfterburnerMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  // Sculpted sleek delta-wing fighter/rocket-car geometries (tapered fuselage + teardrop canopy + swept delta wing & fins + twin afterburner)
  const jetHullGeo = new THREE.ConeGeometry(0.46, 2.95, 6);
  jetHullGeo.rotateX(Math.PI / 2);
  jetHullGeo.scale(1.22, 0.56, 1.0);
  const jetCanopyGeo = new THREE.SphereGeometry(0.36, 8, 6);
  jetCanopyGeo.scale(0.88, 0.58, 1.85);
  jetCanopyGeo.translate(0, 0.22, 0.12);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.65);
  wingShape.lineTo(1.78, -0.58);
  wingShape.lineTo(1.52, -0.88);
  wingShape.lineTo(0.28, -0.45);
  wingShape.lineTo(-0.28, -0.45);
  wingShape.lineTo(-1.52, -0.88);
  wingShape.lineTo(-1.78, -0.58);
  wingShape.closePath();
  const jetWingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  jetWingGeo.rotateX(Math.PI / 2);
  jetWingGeo.translate(0, 0.03, -0.18);
  const jetFlameGeo = new THREE.ConeGeometry(0.24, 2.05, 6);
  jetFlameGeo.rotateX(-Math.PI / 2);

  const skyJetHullMesh = new THREE.InstancedMesh(jetHullGeo, jetBodyMat, SKY_JET_COUNT);
  const skyJetCanopyMesh = new THREE.InstancedMesh(jetCanopyGeo, jetCanopyMat, SKY_JET_COUNT);
  const skyJetWingMesh = new THREE.InstancedMesh(jetWingGeo, jetWingMat, SKY_JET_COUNT);
  const skyJetFlameMesh = new THREE.InstancedMesh(jetFlameGeo, jetAfterburnerMat, SKY_JET_COUNT);
  skyJetHullMesh.frustumCulled = false;
  skyJetCanopyMesh.frustumCulled = false;
  skyJetWingMesh.frustumCulled = false;
  skyJetFlameMesh.frustumCulled = false;
  skyJetHullMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  skyJetCanopyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  skyJetWingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  skyJetFlameMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  skySquadronGroup.add(skyJetHullMesh, skyJetCanopyMesh, skyJetWingMesh, skyJetFlameMesh);

  disposables.push(
    jetBodyMat,
    jetCanopyMat,
    jetWingMat,
    jetAfterburnerMat,
    jetHullGeo,
    jetCanopyGeo,
    jetWingGeo,
    jetFlameGeo
  );

  // Pooled soft airy smoke puff nodes behind text + realistic aerobatic wingtip wake trails
  const skySmokeGeo = new THREE.IcosahedronGeometry(0.38, 1);
  const skySmokeMat = new THREE.MeshBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.24,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });
  const skyLetterSmokeMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.08,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });
  const skySmokeMesh = new THREE.InstancedMesh(skySmokeGeo, skyLetterSmokeMat, SKY_SMOKE_COUNT);
  skySmokeMesh.frustumCulled = false;
  skySmokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  skySmokeMesh.renderOrder = 18;
  skySquadronGroup.add(skySmokeMesh);

  const skyWakeMesh = new THREE.InstancedMesh(skySmokeGeo, skySmokeMat, SKY_WAKE_COUNT);
  skyWakeMesh.frustumCulled = false;
  skyWakeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  skyWakeMesh.renderOrder = 22;
  skySquadronGroup.add(skyWakeMesh);
  disposables.push(skySmokeGeo, skySmokeMat, skyLetterSmokeMat);

  // Crisp Progressive Holographic Sky-Name Banner (1024x220 backing canvas saves 4x VRAM & shadowBlur fill cost)
  const skySpriteCanvas = document.createElement('canvas');
  skySpriteCanvas.width = 1024;
  skySpriteCanvas.height = 220;
  const skySpriteCtx = skySpriteCanvas.getContext('2d');
  const skySpriteTex = new THREE.CanvasTexture(skySpriteCanvas);
  skySpriteTex.colorSpace = THREE.SRGBColorSpace;
  skySpriteTex.anisotropy = 4;
  const skyBannerUniforms = {
    uMap: { value: skySpriteTex },
    uScale: { value: new THREE.Vector2(30, 10) },
    uWriteProgress: { value: 0 },
    uWriteDir: { value: 1 }, // 1 = LTR, -1 = RTL
    uOpacity: { value: 0 },
    uTime: { value: 0 },
    uAccent: { value: new THREE.Color(0x38bdf8) },
  };
  const skyBannerGeo = new THREE.PlaneGeometry(1, 1);
  const skyBannerMat = new THREE.ShaderMaterial({
    uniforms: skyBannerUniforms,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
    vertexShader: `
      uniform vec2 uScale;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float breathe = 1.0 + sin(uTime * 3.6) * 0.014;
        float floatY = sin(uTime * 2.4 + position.x * 2.2) * 0.14;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(
          position.x * uScale.x * breathe,
          position.y * uScale.y * breathe + floatY,
          0.0,
          1.0
        );
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uWriteProgress;
      uniform float uWriteDir;
      uniform float uOpacity;
      uniform float uTime;
      uniform vec3 uAccent;
      varying vec2 vUv;
      void main() {
        vec4 texel = texture2D(uMap, vUv);
        if (texel.a < 0.015) discard;
        float wobble = sin(vUv.y * 16.0 + uTime * 5.0) * 0.011;
        float revealMask = 0.0;
        float sparkEdge = 0.0;
        if (uWriteDir >= 0.0) {
          float front = clamp(uWriteProgress * 1.14 + wobble, 0.0, 1.22);
          revealMask = smoothstep(front + 0.025, front - 0.045, vUv.x);
          float _se = (vUv.x - front) * 26.0;
          sparkEdge = exp(-(_se * _se)) * step(0.01, uWriteProgress) * step(uWriteProgress, 0.99);
        } else {
          float front = clamp(1.0 - uWriteProgress * 1.14 + wobble, -0.22, 1.0);
          revealMask = smoothstep(front - 0.025, front + 0.045, vUv.x);
          float _se = (vUv.x - front) * 26.0;
          sparkEdge = exp(-(_se * _se)) * step(0.01, uWriteProgress) * step(uWriteProgress, 0.99);
        }
        // Subtle sweeping chrome-gold glint after the name is written
        float glintPos = fract((uTime - 1.2) * 0.42);
        float _gl = ((vUv.x - (vUv.y - 0.5) * 0.25) - glintPos) * 14.0;
        float glint = exp(-(_gl * _gl)) * smoothstep(0.82, 1.0, uWriteProgress);
        float brightCore = smoothstep(0.62, 0.95, max(texel.r, max(texel.g, texel.b)));
        vec3 col = texel.rgb + mix(uAccent, vec3(1.0, 0.98, 0.85), 0.65) * sparkEdge * 0.85 + vec3(1.0, 0.98, 0.9) * glint * brightCore * 0.34;
        float alpha = texel.a * revealMask * uOpacity;
        if (alpha < 0.012) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
  const skyNameSprite = new THREE.Mesh(skyBannerGeo, skyBannerMat);
  skyNameSprite.frustumCulled = false;
  skyNameSprite.visible = false;
  skyNameSprite.renderOrder = 40;
  skySquadronGroup.add(skyNameSprite);
  disposables.push(skySpriteTex, skyBannerGeo, skyBannerMat);

  // Compact Offscreen RTL/LTR skywriting sampler (320x64 = 7.5x faster getImageData, zero goal hitch!)
  const skyTextCanvas = document.createElement('canvas');
  skyTextCanvas.width = 320;
  skyTextCanvas.height = 64;
  const skyTextCtx = skyTextCanvas.getContext('2d', { willReadFrequently: true });
  const skyTargetX = new Float32Array(SKY_SMOKE_COUNT);
  const skyTargetY = new Float32Array(SKY_SMOKE_COUNT);
  const skyTargetZ = new Float32Array(SKY_SMOKE_COUNT);
  const skyRevealAt = new Float32Array(SKY_SMOKE_COUNT);
  let skySmokeActiveCount = 0;
  let lastSkySpriteName = '';
  let lastSkySampleKey = '';
  let lastSkySampleCenterZ = 0;
  let skyHasArabic = false;
  let skyBannerWidthM = 28;
  let skyBannerCenterY = 16.0;
  let skyBannerCenterZ = -14.0;
  let skyFaceSign = 1;

  const sampleSkywritingPoints = (rawName: string, focalZ: number, team: 'blue' | 'orange' = 'blue') => {
    const clean = (rawName || 'CHAMPION').trim() || 'CHAMPION';

    const maxArenaW = Math.max(24, ARENA.HALF_W * 1.56);
    const widthM = Math.min(maxArenaW, Math.min(40, Math.max(22, clean.length * 2.75)));
    const heightM = clean.length > 18 ? 7.2 : 8.9;
    const centerY = Math.min(8.2, Math.max(5.5, ARENA.CEILING_H * 0.41));
    const faceSign = originZ >= 0 ? -1 : 1;
    const centerZ = focalZ + faceSign * 7.6;
    const hasArabic = /[\u0600-\u06FF]/.test(clean);
    const isOrange = team === 'orange';

    skyHasArabic = hasArabic;
    skyBannerWidthM = widthM;
    skyBannerCenterY = centerY;
    skyBannerCenterZ = centerZ;
    skyFaceSign = faceSign;
    skyBannerUniforms.uWriteDir.value = hasArabic ? -1 : 1;
    skyBannerUniforms.uWriteProgress.value = 0;
    skyBannerUniforms.uOpacity.value = 0;
    skyBannerUniforms.uAccent.value.setHex(isOrange ? 0xf59e0b : 0x38bdf8);
    skyBannerUniforms.uScale.value.set(widthM * 1.14, heightM * 1.16);
    skyNameSprite.position.set(0, centerY, centerZ + faceSign * 0.85);
    skyNameSprite.rotation.set(0, originZ >= 0 ? Math.PI : 0, 0);

    const spriteCacheKey = `${clean}|${team}`;
    // Render crisp 3D-extruded VIP esports sky-name (no murky dark oval box)
    if (skySpriteCtx && lastSkySpriteName !== spriteCacheKey) {
      lastSkySpriteName = spriteCacheKey;
      const sw = 2048;
      const sh = 440;
      skySpriteCtx.clearRect(0, 0, skySpriteCanvas.width, skySpriteCanvas.height);
      skySpriteCtx.save();
      skySpriteCtx.scale(0.5, 0.5);

      const accentMain = isOrange ? '#fb923c' : '#38bdf8';
      const accentGlow = isOrange ? 'rgba(249, 115, 22, 0.92)' : 'rgba(56, 189, 248, 0.95)';
      const extrudeCol = isOrange ? '#451a03' : '#082f49';
      const topLineGrad = skySpriteCtx.createLinearGradient(sw * 0.12, 0, sw * 0.88, 0);
      topLineGrad.addColorStop(0, 'rgba(255,255,255,0)');
      topLineGrad.addColorStop(0.22, accentMain);
      topLineGrad.addColorStop(0.5, '#fef08a');
      topLineGrad.addColorStop(0.78, accentMain);
      topLineGrad.addColorStop(1, 'rgba(255,255,255,0)');

      // Sleek tapered upper & lower neon speed-wings framing the name cleanly
      skySpriteCtx.save();
      skySpriteCtx.shadowColor = accentGlow;
      skySpriteCtx.shadowBlur = 18;
      skySpriteCtx.fillStyle = topLineGrad;
      skySpriteCtx.fillRect(sw * 0.16, sh * 0.14, sw * 0.68, 5);
      skySpriteCtx.fillRect(sw * 0.22, sh * 0.85, sw * 0.56, 4);
      skySpriteCtx.restore();

      skySpriteCtx.direction = hasArabic ? 'rtl' : 'ltr';
      skySpriteCtx.textAlign = 'center';
      skySpriteCtx.textBaseline = 'middle';
      skySpriteCtx.lineJoin = 'round';
      skySpriteCtx.miterLimit = 2;

      const sFont =
        clean.length <= 5
          ? 272
          : clean.length <= 9
            ? 226
            : clean.length <= 14
              ? 182
              : clean.length <= 22
                ? 138
                : 102;
      skySpriteCtx.font = `900 ${sFont}px "Cairo", "Barlow Condensed", "Segoe UI", Tahoma, Arial, sans-serif`;
      const maxTextW = sw - 160;
      const cx = sw * 0.5;
      const cy = sh * 0.51;

      // 1. Wide soft ambient dark halo tightly hugging letter contours (keeps sky clean & makes letters pop on bright day)
      skySpriteCtx.save();
      skySpriteCtx.shadowColor = 'rgba(2, 6, 18, 0.96)';
      skySpriteCtx.shadowBlur = 42;
      skySpriteCtx.shadowOffsetY = 12;
      skySpriteCtx.lineWidth = Math.max(28, Math.round(sFont * 0.21));
      skySpriteCtx.strokeStyle = 'rgba(2, 6, 20, 0.92)';
      skySpriteCtx.strokeText(clean, cx, cy, maxTextW);
      skySpriteCtx.restore();

      // 2. Layered 3D metallic depth extrusion
      skySpriteCtx.save();
      skySpriteCtx.fillStyle = extrudeCol;
      skySpriteCtx.strokeStyle = '#020617';
      skySpriteCtx.lineWidth = Math.max(12, Math.round(sFont * 0.085));
      for (let d = 12; d >= 4; d -= 4) {
        skySpriteCtx.strokeText(clean, cx, cy + d, maxTextW);
        skySpriteCtx.fillText(clean, cx, cy + d, maxTextW);
      }
      skySpriteCtx.restore();

      // 3. Crisp dark inner border + electric team-colored neon rim glow
      skySpriteCtx.save();
      skySpriteCtx.shadowColor = accentGlow;
      skySpriteCtx.shadowBlur = currentQuality === 'nokia' || currentQuality === 'low' ? 10 : 22;
      skySpriteCtx.lineWidth = Math.max(10, Math.round(sFont * 0.068));
      skySpriteCtx.strokeStyle = accentMain;
      skySpriteCtx.strokeText(clean, cx, cy, maxTextW);
      skySpriteCtx.restore();

      // 4. Brilliant chrome-white to championship-gold gradient core fill
      const coreGrad = skySpriteCtx.createLinearGradient(0, cy - sFont * 0.44, 0, cy + sFont * 0.44);
      coreGrad.addColorStop(0.0, '#ffffff');
      coreGrad.addColorStop(0.46, '#f8fafc');
      coreGrad.addColorStop(0.54, isOrange ? '#fed7aa' : '#e0f2fe');
      coreGrad.addColorStop(0.84, '#fef08a');
      coreGrad.addColorStop(1.0, isOrange ? '#fb923c' : '#fde047');
      skySpriteCtx.save();
      skySpriteCtx.shadowColor = 'rgba(255, 255, 255, 0.78)';
      skySpriteCtx.shadowBlur = 8;
      skySpriteCtx.fillStyle = coreGrad;
      skySpriteCtx.fillText(clean, cx, cy, maxTextW);
      skySpriteCtx.restore();

      // 5. Razor-sharp white top highlight hairline on letters
      skySpriteCtx.save();
      skySpriteCtx.lineWidth = Math.max(2, Math.round(sFont * 0.014));
      skySpriteCtx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      skySpriteCtx.strokeText(clean, cx, cy - 1.5, maxTextW);
      skySpriteCtx.restore();

      skySpriteCtx.restore();
      skySpriteTex.needsUpdate = true;
    }

    if (!skyTextCtx) return;

    const sampleKey = `${clean}|${faceSign}|${activeSkySmokeCap}`;
    if (lastSkySampleKey === sampleKey && skySmokeActiveCount > 0) {
      const dz = centerZ - lastSkySampleCenterZ;
      if (Math.abs(dz) > 0.001) {
        for (let i = 0; i < skySmokeActiveCount; i++) {
          skyTargetZ[i] += dz;
        }
        lastSkySampleCenterZ = centerZ;
      }
      return;
    }

    skySmokeActiveCount = 0;
    const w = skyTextCanvas.width;
    const h = skyTextCanvas.height;
    skyTextCtx.clearRect(0, 0, w, h);
    skyTextCtx.fillStyle = '#000000';
    skyTextCtx.fillRect(0, 0, w, h);

    skyTextCtx.direction = hasArabic ? 'rtl' : 'ltr';
    skyTextCtx.fillStyle = '#ffffff';
    skyTextCtx.textAlign = 'center';
    skyTextCtx.textBaseline = 'middle';
    const fontSize =
      clean.length <= 6
        ? 42
        : clean.length <= 12
          ? 32
          : clean.length <= 20
            ? 24
            : clean.length <= 32
              ? 18
              : 14;
    skyTextCtx.font = `900 ${fontSize}px "Cairo", "Segoe UI", Tahoma, Arial, sans-serif`;
    skyTextCtx.fillText(clean, w * 0.5, h * 0.52, w - 14);

    const img = skyTextCtx.getImageData(0, 0, w, h).data;
    const candidatesX: number[] = [];
    const candidatesY: number[] = [];
    const stride = clean.length > 20 ? 1 : 2;
    for (let y = 1; y < h - 1; y += stride) {
      for (let x = 1; x < w - 1; x += stride) {
        if (img[(y * w + x) * 4] > 110) {
          candidatesX.push(x);
          candidatesY.push(y);
        }
      }
    }

    if (candidatesX.length === 0) return;
    lastSkySampleKey = sampleKey;
    lastSkySampleCenterZ = centerZ;

    const count = Math.min(activeSkySmokeCap, candidatesX.length);
    const step = candidatesX.length / count;

    for (let i = 0; i < count; i++) {
      const idx = Math.min(candidatesX.length - 1, Math.floor(i * step));
      const nx = (candidatesX[idx] / w - 0.5) * faceSign;
      const ny = 0.5 - candidatesY[idx] / h;
      skyTargetX[i] = nx * widthM;
      skyTargetY[i] = centerY + ny * heightM;
      skyTargetZ[i] = centerZ - faceSign * 0.65;
      const normX = Math.max(0, Math.min(1, candidatesX[idx] / w));
      const sweepFrac = hasArabic ? 1.0 - normX : normX;
      skyRevealAt[i] = 0.28 + sweepFrac * 1.38;
      const tone = i % 4 === 0 ? 0xffffff : i % 4 === 1 ? 0x7dd3fc : i % 4 === 2 ? 0xfde047 : 0xe0f2fe;
      _color.setHex(tone);
      skySmokeMesh.setColorAt(i, _color);
    }
    skySmokeActiveCount = count;
    if (skySmokeMesh.instanceColor) skySmokeMesh.instanceColor.needsUpdate = true;
  };

  // G) Phoenix Nova ("عنقاء الجحيم المجنّحة"): Sculpted Multi-Feather Firebird + Fanned Tail + Ember Feathers
  const phoenixGroup = new THREE.Group();
  const phoenixBodyMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: 0xc2410c,
    emissiveIntensity: 1.15,
    roughness: 0.28,
    metalness: 0.35,
    flatShading: true,
    transparent: true,
    opacity: 1,
    side: THREE.DoubleSide,
  });
  const phoenixDarkMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.72,
    roughness: 0.38,
    metalness: 0.25,
    flatShading: true,
    transparent: true,
    opacity: 1,
    side: THREE.DoubleSide,
  });
  const phoenixGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const phoenixBird = new THREE.Group();
  const phCoreGeo = new THREE.ConeGeometry(0.88, 3.6, 7);
  phCoreGeo.rotateX(Math.PI * 0.42);
  const phNeckGeo = new THREE.ConeGeometry(0.42, 1.85, 6);
  phNeckGeo.rotateX(Math.PI * 0.22);
  const phHeadGeo = new THREE.DodecahedronGeometry(0.44, 0);
  const phBeakGeo = new THREE.ConeGeometry(0.18, 0.78, 4);
  phBeakGeo.rotateX(Math.PI * 0.58);
  const phCrestGeo = new THREE.ConeGeometry(0.2, 1.65, 4);
  const phTailGeo = new THREE.ConeGeometry(0.48, 4.4, 4);
  phTailGeo.scale(1.15, 1.0, 0.14);
  phTailGeo.rotateX(-Math.PI * 0.52);

  const phCoreMesh = new THREE.Mesh(phCoreGeo, phoenixBodyMat);
  const phNeckMesh = new THREE.Mesh(phNeckGeo, phoenixBodyMat);
  phNeckMesh.position.set(0, 0.88, 1.15);
  const phHeadMesh = new THREE.Mesh(phHeadGeo, phoenixDarkMat);
  phHeadMesh.position.set(0, 1.55, 1.65);
  const phBeakMesh = new THREE.Mesh(phBeakGeo, phoenixGlowMat);
  phBeakMesh.position.set(0, 1.46, 2.15);
  phoenixBird.add(phCoreMesh, phNeckMesh, phHeadMesh, phBeakMesh);

  // 3 swept crown plumes
  for (let c = -1; c <= 1; c++) {
    const cr = new THREE.Mesh(phCrestGeo, c === 0 ? phoenixGlowMat : phoenixBodyMat);
    cr.position.set(c * 0.16, 1.98, 1.32 - Math.abs(c) * 0.15);
    cr.rotation.set(-0.78, c * 0.18, -c * 0.28);
    cr.scale.setScalar(c === 0 ? 1.1 : 0.78);
    phoenixBird.add(cr);
  }

  // 5 fanned flame tail plumes
  for (let tl = -2; tl <= 2; tl++) {
    const tail = new THREE.Mesh(phTailGeo, Math.abs(tl) === 1 ? phoenixGlowMat : phoenixDarkMat);
    tail.position.set(tl * 0.42, -0.35 - Math.abs(tl) * 0.1, -2.1 - (2 - Math.abs(tl)) * 0.35);
    tail.rotation.set(0.12, tl * 0.22, -tl * 0.12);
    tail.scale.setScalar(1.0 - Math.abs(tl) * 0.14);
    phoenixBird.add(tail);
  }

  const phWingL = buildPhoenixWing(-1, phoenixBodyMat, phoenixDarkMat, phoenixGlowMat, disposables);
  phWingL.position.set(-0.45, 0.25, 0.1);
  const phWingR = buildPhoenixWing(1, phoenixBodyMat, phoenixDarkMat, phoenixGlowMat, disposables);
  phWingR.position.set(0.45, 0.25, 0.1);
  phoenixBird.add(phWingL, phWingR);
  phoenixGroup.add(phoenixBird);

  // Flattened tapered ember feather vanes with rich crimson/orange/gold variance
  const phFeatherGeo = new THREE.ConeGeometry(0.28, 1.55, 4);
  phFeatherGeo.scale(1.0, 1.0, 0.22);
  const phFeatherMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const phoenixFeathers = new THREE.InstancedMesh(phFeatherGeo, phFeatherMat, PHOENIX_FEATHER_COUNT);
  phoenixFeathers.frustumCulled = false;
  phoenixFeathers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < PHOENIX_FEATHER_COUNT; i++) {
    _color.setHex(i % 3 === 0 ? 0xfbbf24 : i % 3 === 1 ? 0xf97316 : 0xdc2626);
    phoenixFeathers.setColorAt(i, _color);
  }
  if (phoenixFeathers.instanceColor) phoenixFeathers.instanceColor.needsUpdate = true;
  phoenixGroup.add(phoenixFeathers);
  phoenixGroup.visible = false;
  group.add(phoenixGroup);
  disposables.push(
    phoenixBodyMat,
    phoenixDarkMat,
    phoenixGlowMat,
    phFeatherMat,
    phCoreGeo,
    phNeckGeo,
    phHeadGeo,
    phBeakGeo,
    phCrestGeo,
    phTailGeo,
    phFeatherGeo
  );

  // H) Galaxy Vortex ("دوامة المجرة الكونية"): 4-Arm Logarithmic Spiral Nebula Shader + Sparkling Stars
  const galaxyGroup = new THREE.Group();
  const galaxyStarGeo = new THREE.OctahedronGeometry(0.32, 0);
  const galaxyStarMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const galaxyStars = new THREE.InstancedMesh(galaxyStarGeo, galaxyStarMat, GALAXY_STAR_COUNT);
  galaxyStars.frustumCulled = false;
  galaxyStars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < GALAXY_STAR_COUNT; i++) {
    const palette =
      i % 5 === 0
        ? 0xf472b6
        : i % 5 === 1
          ? 0x38bdf8
          : i % 5 === 2
            ? 0xa855f7
            : i % 5 === 3
              ? 0xfde68a
              : 0xe0f2fe;
    _color.setHex(palette);
    galaxyStars.setColorAt(i, _color);
  }
  if (galaxyStars.instanceColor) galaxyStars.instanceColor.needsUpdate = true;

  const galaxyNebulaUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const galaxyNebulaGeo = new THREE.PlaneGeometry(34, 34);
  const galaxyNebulaMat = new THREE.ShaderMaterial({
    uniforms: galaxyNebulaUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float twist = ang * 4.0 + log(max(0.03, r)) * 9.5 - uTime * 2.8;
        float arm = pow(max(0.0001, 0.5 + 0.5 * sin(twist)), 2.8);
        float dust = 0.5 + 0.5 * cos(ang * 7.0 - r * 14.0 + uTime * 1.9);
        float core = exp(-r * 6.2);
        float fade = pow(max(0.0001, 1.0 - r), 1.35);

        vec3 deepIndigo = vec3(0.12, 0.06, 0.36);
        vec3 magenta = vec3(0.86, 0.22, 0.62);
        vec3 cyan = vec3(0.14, 0.72, 0.96);
        vec3 warmCore = vec3(1.0, 0.88, 0.68);
        vec3 col = mix(deepIndigo, mix(magenta, cyan, dust), arm);
        col = mix(col, warmCore, clamp(core * 0.92, 0.0, 1.0));
        float alpha = (fade * (0.14 + 0.78 * arm) + core * 0.85) * uOpacity;
        gl_FragColor = vec4(col * 1.05, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
  const galaxyNebulaMesh = new THREE.Mesh(galaxyNebulaGeo, galaxyNebulaMat);
  galaxyNebulaMesh.rotation.x = Math.PI * 0.42;

  const galaxyDiscGeo = new THREE.TorusGeometry(3.2, 0.14, 8, 42);
  const galaxyDiscMat = new THREE.MeshBasicMaterial({
    color: 0x9333ea,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const galaxyDisc1 = new THREE.Mesh(galaxyDiscGeo, galaxyDiscMat);
  galaxyDisc1.rotation.x = Math.PI * 0.42;
  const galaxyDisc2 = new THREE.Mesh(galaxyDiscGeo, galaxyDiscMat);
  galaxyDisc2.rotation.set(Math.PI * 0.25, Math.PI * 0.35, 0);
  galaxyDisc2.scale.setScalar(1.45);
  galaxyGroup.add(galaxyNebulaMesh, galaxyStars, galaxyDisc1, galaxyDisc2);
  galaxyGroup.visible = false;
  group.add(galaxyGroup);
  disposables.push(
    galaxyStarGeo,
    galaxyStarMat,
    galaxyNebulaGeo,
    galaxyNebulaMat,
    galaxyDiscGeo,
    galaxyDiscMat
  );

  // I) Cyber Pulse ("نبضة السايبر الرقمية"): Dual Holo-Cages + Laser Floor Grid + Digital Neon Cubes
  const cyberGroup = new THREE.Group();
  const cyberHoloGeo = new THREE.IcosahedronGeometry(1, 2);
  const cyberHoloMat = new THREE.MeshBasicMaterial({
    color: 0x00f5d4,
    wireframe: true,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cyberHoloInnerGeo = new THREE.IcosahedronGeometry(1, 1);
  const cyberHoloInnerMat = new THREE.MeshBasicMaterial({
    color: 0xf72585,
    wireframe: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cyberHoloMesh = new THREE.Mesh(cyberHoloGeo, cyberHoloMat);
  const cyberHoloInner = new THREE.Mesh(cyberHoloInnerGeo, cyberHoloInnerMat);

  const cyberGridUniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uOpacity: { value: 0 },
  };
  const cyberGridGeo = new THREE.PlaneGeometry(54, 54);
  cyberGridGeo.rotateX(-Math.PI / 2);
  const cyberGridMat = new THREE.ShaderMaterial({
    uniforms: cyberGridUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uProgress;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        vec2 g = abs(fract(vUv * 18.0 - 0.5) - 0.5) / 0.055;
        float line = 1.0 - min(min(g.x, g.y), 1.0);
        float _sc = (r - uProgress * 0.96) * 18.0;
        float scan = exp(-(_sc * _sc));
        float reveal = smoothstep(uProgress * 1.08 + 0.05, uProgress * 0.72, r);
        float edgeFade = smoothstep(1.0, 0.72, r);
        vec3 teal = vec3(0.0, 0.96, 0.83);
        vec3 pink = vec3(0.97, 0.15, 0.52);
        vec3 col = mix(teal, pink, clamp(scan + sin(uTime * 6.0 + r * 10.0) * 0.25 + 0.2, 0.0, 1.0));
        float alpha = (line * reveal * 0.72 + scan * 0.85) * edgeFade * uOpacity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.9));
      }
    `,
  });
  const cyberGridMesh = new THREE.Mesh(cyberGridGeo, cyberGridMat);
  cyberGridMesh.position.y = -2.2;

  const cyberCubeGeo = new THREE.BoxGeometry(0.72, 0.72, 0.72);
  const cyberCubeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x0f766e,
    emissiveIntensity: 0.75,
    metalness: 0.85,
    roughness: 0.18,
    transparent: true,
    opacity: 0.94,
  });
  const cyberCubes = new THREE.InstancedMesh(cyberCubeGeo, cyberCubeMat, CYBER_CUBE_COUNT);
  cyberCubes.frustumCulled = false;
  cyberCubes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < CYBER_CUBE_COUNT; i++) {
    _color.setHex(i % 3 === 0 ? 0x00f5d4 : i % 3 === 1 ? 0xf72585 : 0x3b82f6);
    cyberCubes.setColorAt(i, _color);
  }
  if (cyberCubes.instanceColor) cyberCubes.instanceColor.needsUpdate = true;
  cyberGroup.add(cyberGridMesh, cyberHoloMesh, cyberHoloInner, cyberCubes);
  cyberGroup.visible = false;
  group.add(cyberGroup);
  disposables.push(
    cyberHoloGeo,
    cyberHoloMat,
    cyberHoloInnerGeo,
    cyberHoloInnerMat,
    cyberGridGeo,
    cyberGridMat,
    cyberCubeGeo,
    cyberCubeMat
  );

  // J) Frost Shatter ("انفجار الجليد البلوري"): Multi-Faceted Hexagonal Glacier Crystal Prisms -> Frost Burst
  const frostGroup = new THREE.Group();
  const frostSpireGeo = buildCrystalSpireGeo();
  const frostSpireMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0369a1,
    emissiveIntensity: 0.65,
    metalness: 0.35,
    roughness: 0.08,
    flatShading: true,
    transparent: true,
    opacity: 0.9,
  });
  const frostSpires = new THREE.InstancedMesh(frostSpireGeo, frostSpireMat, FROST_SPIRE_COUNT);
  frostSpires.frustumCulled = false;
  frostSpires.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < FROST_SPIRE_COUNT; i++) {
    _color.setHex(i % 3 === 0 ? 0x0284c7 : i % 3 === 1 ? 0x38bdf8 : 0xbae6fd);
    frostSpires.setColorAt(i, _color);
  }
  if (frostSpires.instanceColor) frostSpires.instanceColor.needsUpdate = true;
  frostGroup.add(frostSpires);
  frostGroup.visible = false;
  group.add(frostGroup);
  disposables.push(frostSpireGeo, frostSpireMat);

  // 8. 320 Velocity-Aligned 3D Energy Shards (InstancedMesh)
  const shardGeo = new THREE.OctahedronGeometry(0.26, 0);
  const shardMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const shardsMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
  shardsMesh.frustumCulled = false;
  shardsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(shardsMesh);
  disposables.push(shardGeo, shardMat);

  // 9. 220 Swirling Luminous Vortex Embers (Points)
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberCol = new Float32Array(EMBER_COUNT * 3);
  const emberGeo = new THREE.BufferGeometry();
  const emberPosAttr = new THREE.BufferAttribute(emberPos, 3);
  emberPosAttr.setUsage(THREE.DynamicDrawUsage);
  const emberColAttr = new THREE.BufferAttribute(emberCol, 3);
  emberColAttr.setUsage(THREE.DynamicDrawUsage);
  emberGeo.setAttribute('position', emberPosAttr);
  emberGeo.setAttribute('color', emberColAttr);
  const emberMat = new THREE.PointsMaterial({
    size: 1.45,
    map: glowTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  group.add(emberPoints);
  disposables.push(emberGeo, emberMat);

  // 10. Volumetric Dark/Tinted Contrast Smoke & Mist Plume (NormalBlending behind fiery cores — kills white washout!)
  const smokePos = new Float32Array(SMOKE_COUNT * 3);
  const smokeCol = new Float32Array(SMOKE_COUNT * 3);
  const smokeGeo = new THREE.BufferGeometry();
  const smokePosAttr = new THREE.BufferAttribute(smokePos, 3);
  smokePosAttr.setUsage(THREE.DynamicDrawUsage);
  const smokeColAttr = new THREE.BufferAttribute(smokeCol, 3);
  smokeColAttr.setUsage(THREE.DynamicDrawUsage);
  smokeGeo.setAttribute('position', smokePosAttr);
  smokeGeo.setAttribute('color', smokeColAttr);
  const smokeMat = new THREE.PointsMaterial({
    size: 9.5,
    map: smokeTex,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.NormalBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  smokePoints.frustumCulled = false;
  smokePoints.renderOrder = 2;
  group.add(smokePoints);
  disposables.push(smokeGeo, smokeMat);

  // Pre-allocated typed state arrays for all shards, embers & smoke puffs
  const px = new Float32Array(SHARD_COUNT);
  const py = new Float32Array(SHARD_COUNT);
  const pz = new Float32Array(SHARD_COUNT);
  const vx = new Float32Array(SHARD_COUNT);
  const vy = new Float32Array(SHARD_COUNT);
  const vz = new Float32Array(SHARD_COUNT);
  const baseScale = new Float32Array(SHARD_COUNT);

  const emAngle = new Float32Array(EMBER_COUNT);
  const emRadius = new Float32Array(EMBER_COUNT);
  const emHeight = new Float32Array(EMBER_COUNT);
  const emRise = new Float32Array(EMBER_COUNT);
  const emSpin = new Float32Array(EMBER_COUNT);

  const smx = new Float32Array(SMOKE_COUNT);
  const smy = new Float32Array(SMOKE_COUNT);
  const smz = new Float32Array(SMOKE_COUNT);
  const smvx = new Float32Array(SMOKE_COUNT);
  const smvy = new Float32Array(SMOKE_COUNT);
  const smvz = new Float32Array(SMOKE_COUNT);

  let active = false;
  let elapsed = 0;
  let activeStyle: GoalExplosionId = 'classic';
  let originX = 0;
  let originY = 2;
  let originZ = 0;
  let boltJitterAcc = 0;
  let singularityDetonated = false;
  let currentQuality: QualityPresetId = 'medium';
  let activeShardCount = 180;
  let activeEmberCount = 130;
  let activeSmokeCount = 56;
  let activeSkySmokeCap = SKY_SMOKE_COUNT;
  let activeDragonFlameCount = DRAGON_FLAME_COUNT;

  const setQuality = (quality: QualityPresetId) => {
    currentQuality = quality;
    const isNokia = quality === 'nokia';
    const isLow = quality === 'low' || isNokia;
    activeSkySmokeCap = isNokia
      ? 42
      : isLow
        ? 64
        : quality === 'medium'
          ? 96
          : quality === 'high'
            ? 136
            : 176;
    activeShardCount = isNokia
      ? 24
      : quality === 'low'
        ? 38
        : quality === 'medium'
          ? 60
          : quality === 'high'
            ? 92
            : 120;
    activeEmberCount = isNokia
      ? 18
      : quality === 'low'
        ? 30
        : quality === 'medium'
          ? 46
          : quality === 'high'
            ? 68
            : 92;
    activeDragonFlameCount = isNokia
      ? 20
      : isLow
        ? 30
        : quality === 'medium'
          ? 42
          : quality === 'high'
            ? 56
            : 72;
    activeSmokeCount = isNokia
      ? 14
      : quality === 'low'
        ? 26
        : quality === 'medium'
          ? 48
          : quality === 'high'
            ? 72
            : 96;
    shardsMesh.count = activeShardCount;
    emberGeo.setDrawRange(0, activeEmberCount);
    smokeGeo.setDrawRange(0, activeSmokeCount);
    dragonFlameMesh.count = activeDragonFlameCount;
    beamInstanced.visible = !isLow;
    ringMesh2.visible = !isNokia;
    ringMesh3.visible = !isLow;
    pillarMesh.visible = !isNokia || activeStyle === 'dragon_nova';
    if (isLow) {
      lightningFlashLight.intensity = 0;
    }
  };
  setQuality('medium');

  const regenerateBolts = (reach: number) => {
    const zStart = originZ * 0.96;
    let tubeIdx = 0;
    let branchIdx = 0;
    for (let b = 0; b < BOLT_COUNT; b++) {
      const attr = boltGeos[b].getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const dir = boltDirs[b];
      arr[0] = originX;
      arr[1] = originY;
      arr[2] = zStart;
      for (let s = 1; s <= BOLT_SEGMENTS; s++) {
        const frac = s / BOLT_SEGMENTS;
        const jitterAmp = frac * (1.0 - frac * 0.32) * 6.4;
        arr[s * 3] = originX + dir.x * reach * frac + (Math.random() - 0.5) * jitterAmp;
        arr[s * 3 + 1] = Math.max(
          0.25,
          originY + dir.y * reach * frac + (Math.random() - 0.5) * jitterAmp * 0.85
        );
        arr[s * 3 + 2] = zStart + dir.z * reach * frac + (Math.random() - 0.5) * jitterAmp;

        // Build volumetric 3D bolt core + outer electric glow cylinder segment
        _boltA.set(arr[(s - 1) * 3], arr[(s - 1) * 3 + 1], arr[(s - 1) * 3 + 2]);
        _boltB.set(arr[s * 3], arr[s * 3 + 1], arr[s * 3 + 2]);
        _dirVec.copy(_boltB).sub(_boltA);
        const segLen = _dirVec.length();
        if (segLen > 0.02) {
          _boltMid.copy(_boltA).add(_boltB).multiplyScalar(0.5);
          _dirVec.divideScalar(segLen);
          _quat.setFromUnitVectors(_upVec, _dirVec);
          const taper = (1.0 - frac * 0.62) * (b % 3 === 0 ? 1.25 : 0.92);

          _dummy.position.copy(_boltMid);
          _dummy.quaternion.copy(_quat);
          _dummy.scale.set(0.11 * taper, segLen * 1.06, 0.11 * taper);
          _dummy.updateMatrix();
          boltCoreMesh.setMatrixAt(tubeIdx, _dummy.matrix);

          _dummy.scale.set(0.38 * taper, segLen * 1.08, 0.38 * taper);
          _dummy.updateMatrix();
          boltGlowMesh.setMatrixAt(tubeIdx, _dummy.matrix);

          // Forked side branches springing off mid-segments for realistic lightning tree
          if ((s === 4 || s === 8) && branchIdx < BOLT_BRANCH_COUNT) {
            const bLen = reach * (0.14 + Math.random() * 0.16);
            _dirVec
              .set(
                dir.x + (Math.random() - 0.5) * 1.45,
                Math.max(-0.35, dir.y + (Math.random() - 0.45) * 1.15),
                dir.z + (Math.random() - 0.5) * 1.45
              )
              .normalize();
            _boltMid.copy(_boltB).addScaledVector(_dirVec, bLen * 0.5);
            _quat.setFromUnitVectors(_upVec, _dirVec);
            _dummy.position.copy(_boltMid);
            _dummy.quaternion.copy(_quat);
            _dummy.scale.set(0.065 * taper, bLen, 0.065 * taper);
            _dummy.updateMatrix();
            boltBranchMesh.setMatrixAt(branchIdx++, _dummy.matrix);
          }
        } else {
          _dummy.position.set(0, -100, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          boltCoreMesh.setMatrixAt(tubeIdx, _dummy.matrix);
          boltGlowMesh.setMatrixAt(tubeIdx, _dummy.matrix);
        }
        tubeIdx++;
      }
      attr.needsUpdate = true;
    }
    boltCoreMesh.instanceMatrix.needsUpdate = true;
    boltGlowMesh.instanceMatrix.needsUpdate = true;
    boltBranchMesh.instanceMatrix.needsUpdate = true;
  };

  let compactDemoMode = false;
  const trigger = (
    scoringTeam: 'blue' | 'orange',
    origin: THREE.Vector3,
    style: GoalExplosionId = 'classic',
    customName?: string,
    compact = false
  ) => {
    active = true;
    elapsed = 0;
    boltJitterAcc = 0;
    singularityDetonated = false;
    compactDemoMode = compact;
    // Fast lightweight demolition burst: force clean 'classic' style so demos never spawn full-stadium shaders/skywriting!
    const effStyle: GoalExplosionId = compact ? 'classic' : style;
    activeStyle = effStyle;
    style = effStyle;
    originX = effStyle === 'sky_squadron' ? 0 : origin.x;
    originY = Math.max(compact ? 0.65 : 1.5, origin.y);
    originZ = origin.z;
    group.visible = true;
    shardsMesh.count = compact ? Math.min(34, activeShardCount) : activeShardCount;
    emberGeo.setDrawRange(0, compact ? Math.min(22, activeEmberCount) : activeEmberCount);
    smokeGeo.setDrawRange(0, compact ? Math.min(12, activeSmokeCount) : activeSmokeCount);
    pillarMesh.visible = !compact && (currentQuality !== 'nokia' || effStyle === 'dragon_nova');
    beamInstanced.visible = !compact && currentQuality !== 'low' && currentQuality !== 'nokia';
    ringMesh2.visible = !compact && currentQuality !== 'nokia';
    ringMesh3.visible = !compact && currentQuality !== 'low' && currentQuality !== 'nokia';
    blastDomeMesh.visible = !compact;
    groundWaveMesh.visible = !compact;

    // Deep, rich saturated palettes (avoid pure 0xffffff cores that clip additive layers into white blobs)
    let primaryHex = scoringTeam === 'blue' ? 0x0ea5e9 : 0xea580c;
    let secondaryHex = scoringTeam === 'blue' ? 0x1d4ed8 : 0xb91c1c;
    let coreHex = scoringTeam === 'blue' ? 0x7dd3fc : 0xfde047;
    let smokeDarkHex = scoringTeam === 'blue' ? 0x0b162a : 0x1f120d;
    let smokeMidHex = scoringTeam === 'blue' ? 0x1e3a5f : 0x451a03;
    let shaderMode = 0;

    if (style === 'lightning') {
      primaryHex = 0x0284c7;
      secondaryHex = 0x1e40af;
      coreHex = 0x7dd3fc;
      smokeDarkHex = 0x091322;
      smokeMidHex = 0x1e293b;
      shaderMode = 1;
    } else if (style === 'singularity') {
      primaryHex = 0x7e22ce;
      secondaryHex = 0x3b0764;
      coreHex = 0xd8b4fe;
      smokeDarkHex = 0x070210;
      smokeMidHex = 0x240b3f;
      shaderMode = 2;
    } else if (style === 'golden_wave') {
      primaryHex = 0xd97706;
      secondaryHex = 0x92400e;
      coreHex = 0xfef08a;
      smokeDarkHex = 0x1c1005;
      smokeMidHex = 0x452208;
      shaderMode = 3;
    } else if (style === 'dragon_nova') {
      primaryHex = 0xea580c;
      secondaryHex = 0x991b1b;
      coreHex = 0xfde047;
      smokeDarkHex = 0x140907;
      smokeMidHex = 0x3b120b;
      shaderMode = 4;
    } else if (style === 'sky_squadron') {
      primaryHex = scoringTeam === 'orange' ? 0xea580c : 0x0284c7;
      secondaryHex = scoringTeam === 'orange' ? 0xd97706 : 0x1d4ed8;
      coreHex = scoringTeam === 'orange' ? 0xfed7aa : 0xbae6fd;
      smokeDarkHex = 0x1e293b;
      smokeMidHex = 0x334155;
      shaderMode = 0;
    } else if (style === 'phoenix_nova') {
      primaryHex = 0xea580c;
      secondaryHex = 0x991b1b;
      coreHex = 0xfbbf24;
      smokeDarkHex = 0x160806;
      smokeMidHex = 0x450a0a;
      shaderMode = 4;
    } else if (style === 'galaxy_vortex') {
      primaryHex = 0x6d28d9;
      secondaryHex = 0xbe185d;
      coreHex = 0x7dd3fc;
      smokeDarkHex = 0x08041c;
      smokeMidHex = 0x2e1065;
      shaderMode = 2;
    } else if (style === 'cyber_pulse') {
      primaryHex = 0x00d9c0;
      secondaryHex = 0xdb2777;
      coreHex = 0x67e8f9;
      smokeDarkHex = 0x041a1d;
      smokeMidHex = 0x1e1b4b;
      shaderMode = 1;
    } else if (style === 'frost_shatter') {
      primaryHex = 0x0284c7;
      secondaryHex = 0x0c4a6e;
      coreHex = 0xbae6fd;
      smokeDarkHex = 0x0c2d48;
      smokeMidHex = 0x38bdf8;
      shaderMode = 0;
    }

    domeUniforms.uPrimary.value.setHex(primaryHex);
    domeUniforms.uSecondary.value.setHex(secondaryHex);
    domeUniforms.uCore.value.setHex(coreHex);
    domeUniforms.uMode.value = shaderMode;

    pillarUniforms.uPrimary.value.setHex(primaryHex);
    pillarUniforms.uCore.value.setHex(coreHex);

    groundUniforms.uPrimary.value.setHex(primaryHex);
    groundUniforms.uSecondary.value.setHex(secondaryHex);
    groundUniforms.uCore.value.setHex(coreHex);

    flashMat.color.setHex(coreHex);
    ringMat1.color.setHex(primaryHex);
    ringMat2.color.setHex(coreHex);
    ringMat3.color.setHex(secondaryHex);
    beamMat.color.setHex(primaryHex);
    classicAccentMat.color.setHex(secondaryHex);

    const zFocal = originZ * 0.94;
    const isClassic = style === 'classic';
    blastDomeMesh.position.set(originX, isClassic ? 0.08 : 0.12, zFocal);
    flashMesh.position.set(originX, originY, zFocal);
    voidCoreMesh.position.set(originX, originY + 1.0, zFocal);
    voidHaloMesh.position.set(originX, originY + 1.0, zFocal);
    pillarMesh.position.set(originX, 0.05, zFocal);
    pillarMesh.visible = true;
    groundWaveMesh.position.set(originX, 0.09, zFocal);
    beamInstanced.position.set(originX, originY, zFocal);
    lightningFlashLight.position.set(originX, originY + 2.5, zFocal);
    lightningFlashLight.intensity = 0;

    ringMesh1.position.set(originX, 0.25, zFocal);
    ringMesh1.rotation.set(Math.PI * 0.5, 0, 0);
    ringMesh2.position.set(originX, originY, zFocal);
    ringMesh2.rotation.set(Math.PI * 0.34, Math.PI * 0.18, 0);
    ringMesh3.position.set(originX, originY, zFocal);
    ringMesh3.rotation.set(-Math.PI * 0.28, -Math.PI * 0.22, Math.PI * 0.45);

    classicRibbonGroup.visible = isClassic;
    classicRibbonGroup.position.set(originX, 0.25, zFocal);
    classicRibbonGroup.scale.setScalar(0.35);
    classicRibbonMat.color.setHex(primaryHex);

    lightningGroup.visible = style === 'lightning';
    const outZ = origin.z < 0 ? 1 : -1;
    if (style === 'lightning') {
      // Aim all 12 bolts outward across the pitch half (covering half the arena ~52m!)
      for (let b = 0; b < BOLT_COUNT; b++) {
        const fan = ((b / (BOLT_COUNT - 1)) - 0.5) * Math.PI * 0.92 + (Math.random() - 0.5) * 0.22;
        const elev = 0.06 + (b % 4) * 0.16 + Math.random() * 0.12;
        boltDirs[b]
          .set(Math.sin(fan) * Math.cos(elev), Math.sin(elev), outZ * Math.cos(fan) * Math.cos(elev))
          .normalize();
      }
      regenerateBolts(22);
    }

    const isSingularity = style === 'singularity';
    accretionGroup.visible = isSingularity;
    accretionGroup.position.set(originX, originY + 1.0, zFocal);
    voidCoreMesh.visible = isSingularity;
    voidHaloMesh.visible = isSingularity;

    const isGolden = style === 'golden_wave';
    crownGroup.visible = isGolden;
    crownGroup.position.set(originX, originY + 1.5, zFocal);
    crownGroup.scale.setScalar(0.5);
    solarHaloGroup.visible = isGolden;
    solarHaloGroup.position.set(originX, originY + 1.0, zFocal);
    for (let i = 0; i < GOLDEN_HALO_COUNT; i++) {
      solarHaloMeshes[i].position.set(0, 0, 0);
      solarHaloMeshes[i].scale.setScalar(1);
      solarHaloMats[i].opacity = 0;
    }

    const isDragon = style === 'dragon_nova';
    dragonGroup.visible = isDragon;
    dragonGroup.position.set(originX, 0.2, zFocal);

    phoenixGroup.visible = style === 'phoenix_nova';
    phoenixGroup.position.set(originX, 0.6, zFocal);
    phoenixBird.position.set(0, 1.2, 0);
    phoenixBird.scale.setScalar(0.5);

    galaxyGroup.visible = style === 'galaxy_vortex';
    galaxyGroup.position.set(originX, originY + 2.4, zFocal);

    cyberGroup.visible = style === 'cyber_pulse';
    cyberGroup.position.set(originX, originY + 0.5, zFocal);

    frostGroup.visible = style === 'frost_shatter';
    frostGroup.position.set(originX, 0.05, zFocal);

    skySquadronGroup.visible = style === 'sky_squadron';
    if (style === 'sky_squadron') {
      jetBodyMat.emissive.setHex(primaryHex);
      jetWingMat.color.setHex(secondaryHex);
      jetAfterburnerMat.color.setHex(scoringTeam === 'orange' ? 0xfef08a : 0x7dd3fc);
      skySmokeMat.color.setHex(scoringTeam === 'orange' ? 0xffedd5 : 0xe0f2fe);
      skyLetterSmokeMat.color.setHex(scoringTeam === 'orange' ? 0xfed7aa : 0xbae6fd);
      sampleSkywritingPoints(customName || 'CHAMPION', zFocal, scoringTeam);
      skyNameSprite.visible = true;
      skyBannerUniforms.uOpacity.value = 0;

      for (let i = 0; i < SKY_JET_COUNT; i++) {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        skyJetHullMesh.setMatrixAt(i, _dummy.matrix);
        skyJetCanopyMesh.setMatrixAt(i, _dummy.matrix);
        skyJetWingMesh.setMatrixAt(i, _dummy.matrix);
        skyJetFlameMesh.setMatrixAt(i, _dummy.matrix);
      }
      skyJetHullMesh.instanceMatrix.needsUpdate = true;
      skyJetCanopyMesh.instanceMatrix.needsUpdate = true;
      skyJetWingMesh.instanceMatrix.needsUpdate = true;
      skyJetFlameMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < activeSkySmokeCap; i++) {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        skySmokeMesh.setMatrixAt(i, _dummy.matrix);
      }
      skySmokeMesh.count = skySmokeActiveCount;
      skySmokeMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < SKY_WAKE_COUNT; i++) {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        skyWakeMesh.setMatrixAt(i, _dummy.matrix);
      }
      skyWakeMesh.instanceMatrix.needsUpdate = true;
    } else {
      skyNameSprite.visible = false;
    }

    for (let i = 0; i < activeShardCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      if (isSingularity) {
        // Phase 1: spawn wide around the goal & accelerate inward into the black sphere
        const rad = 10.0 + Math.random() * 26.0;
        px[i] = originX + Math.cos(theta) * rad;
        py[i] = Math.max(0.5, originY + 1.0 + (Math.random() - 0.3) * 12.0);
        pz[i] = zFocal + Math.sin(theta) * rad * 0.78 + outZ * rad * 0.25;
        vx[i] = (originX - px[i]) * 1.45 + Math.sin(theta) * 8.5;
        vy[i] = (originY + 1.0 - py[i]) * 1.45;
        vz[i] = (zFocal - pz[i]) * 1.45 - Math.cos(theta) * 8.5;
      } else {
        px[i] = originX + (Math.random() - 0.5) * 1.8;
        py[i] = Math.max(0.6, originY + (Math.random() - 0.35) * 1.5);
        pz[i] = zFocal + (Math.random() - 0.5) * 1.2;

        const spd =
          style === 'lightning'
            ? 24 + Math.random() * 34
            : style === 'dragon_nova'
              ? 16 + Math.random() * 26
              : 15 + Math.random() * 26;
        const forwardBias = 0.35 + Math.random() * 0.85;

        vx[i] = Math.cos(theta) * spd * (style === 'golden_wave' ? 1.15 : 0.92);
        vy[i] =
          style === 'dragon_nova'
            ? 7.5 + Math.random() * 22.0
            : style === 'golden_wave'
              ? 5.0 + Math.random() * 17.0
              : 4.5 + Math.random() * 18.5;
        vz[i] = (Math.sin(theta) * 0.55 + outZ * forwardBias) * spd;
      }

      baseScale[i] = style === 'lightning' ? 0.35 + Math.random() * 1.05 : 0.45 + Math.random() * 1.25;

      const mix = Math.random();
      if (mix < 0.08) {
        _color.setHex(coreHex);
      } else if (mix < 0.56) {
        _color.setHex(primaryHex);
      } else {
        _color.setHex(secondaryHex);
      }
      shardsMesh.setColorAt(i, _color);
    }
    if (shardsMesh.instanceColor) {
      shardsMesh.instanceColor.needsUpdate = true;
    }

    for (let i = 0; i < activeEmberCount; i++) {
      emAngle[i] = Math.random() * Math.PI * 2;
      emRadius[i] = isSingularity ? 8.0 + Math.random() * 28.0 : 1.4 + Math.random() * 18.0;
      emHeight[i] = 0.3 + Math.random() * 5.0;
      emRise[i] = 4.2 + Math.random() * 9.5;
      emSpin[i] = (Math.random() > 0.3 ? 1 : -1) * (1.8 + Math.random() * 3.8);

      const mix = Math.random();
      _color.setHex(mix < 0.18 ? coreHex : mix < 0.62 ? primaryHex : secondaryHex);
      emberCol[i * 3] = _color.r;
      emberCol[i * 3 + 1] = _color.g;
      emberCol[i * 3 + 2] = _color.b;
    }
    emberColAttr.needsUpdate = true;

    // Seed billowing volumetric smoke / mist puffs for deep realistic blast contrast
    const smokeLimit = compact ? Math.min(12, activeSmokeCount) : activeSmokeCount;
    const isFrost = style === 'frost_shatter';
    for (let i = 0; i < smokeLimit; i++) {
      const th = Math.random() * Math.PI * 2;
      if (isSingularity) {
        const rad = 11.0 + Math.random() * 18.0;
        smx[i] = originX + Math.cos(th) * rad;
        smy[i] = 1.2 + Math.random() * 8.5;
        smz[i] = zFocal + Math.sin(th) * rad * 0.8 + outZ * rad * 0.2;
        smvx[i] = (originX - smx[i]) * 0.95;
        smvy[i] = (originY + 1.0 - smy[i]) * 0.95;
        smvz[i] = (zFocal - smz[i]) * 0.95;
      } else {
        const startR = 0.8 + Math.random() * (isFrost ? 5.5 : 3.2);
        smx[i] = originX + Math.cos(th) * startR;
        smy[i] = isFrost ? 0.6 + Math.random() * 2.4 : 0.8 + Math.random() * 3.8;
        smz[i] = zFocal + Math.sin(th) * startR * 0.7;
        const spd = (isFrost ? 7.5 : 5.5) + Math.random() * 11.5;
        smvx[i] = Math.cos(th) * spd;
        smvy[i] = isFrost ? 0.6 + Math.random() * 2.8 : 2.2 + Math.random() * 6.5;
        smvz[i] = (Math.sin(th) * 0.5 + outZ * (0.25 + Math.random() * 0.65)) * spd;
      }
      smokePos[i * 3] = smx[i];
      smokePos[i * 3 + 1] = smy[i];
      smokePos[i * 3 + 2] = smz[i];

      const shade = Math.random();
      _color.setHex(shade < 0.55 ? smokeDarkHex : smokeMidHex);
      if (isFrost && shade > 0.72) _color.setHex(0xe0f2fe);
      smokeCol[i * 3] = _color.r;
      smokeCol[i * 3 + 1] = _color.g;
      smokeCol[i * 3 + 2] = _color.b;
    }
    smokePosAttr.needsUpdate = true;
    smokeColAttr.needsUpdate = true;
  };

  const update = (dt: number) => {
    if (!active) {
      return { active: false, shakeIntensity: 0 };
    }

    elapsed += dt;
    const totalDuration = compactDemoMode ? 1.15 : getExplosionDuration(activeStyle);
    const t = Math.min(1, elapsed / totalDuration);
    if (elapsed >= totalDuration) {
      active = false;
      compactDemoMode = false;
      group.visible = false;
      lightningFlashLight.intensity = 0;
      return { active: false, shakeIntensity: 0 };
    }

    const isSingularity = activeStyle === 'singularity';
    const isSingularityPull = isSingularity && elapsed < SINGULARITY_PULL_DURATION;
    const postEl = isSingularity ? Math.max(0, elapsed - SINGULARITY_PULL_DURATION) : elapsed;
    const postDur = isSingularity ? totalDuration - SINGULARITY_PULL_DURATION : totalDuration;
    const postT = Math.min(1, postEl / postDur);

    // 1. Hemispherical Plasma Blast Dome + Singularity Black Sphere & Purple Halo
    if (isSingularityPull) {
      const implT = elapsed / SINGULARITY_PULL_DURATION;
      blastDomeMesh.scale.setScalar(THREE.MathUtils.lerp(28.0, 2.2, implT * implT));
      domeUniforms.uOpacity.value = 0.42 * implT;
      domeUniforms.uProgress.value = 1.0 - implT;

      voidCoreMesh.visible = true;
      const coreScale = 2.0 + implT * 1.65 + Math.sin(elapsed * 28) * 0.16;
      voidCoreMesh.scale.setScalar(coreScale);

      voidHaloMesh.visible = true;
      voidHaloMesh.scale.setScalar(coreScale * 1.15);
      voidHaloMesh.rotation.y = elapsed * 6.5;
      voidHaloMesh.rotation.x = Math.sin(elapsed * 3.2) * 0.45;
      voidHaloMat.opacity = 0.85 + 0.15 * Math.sin(elapsed * 32);
    } else {
      const domeProg = Math.min(1, postEl / 1.35);
      const easeOut = 1.0 - Math.pow(1.0 - domeProg, 2.35);
      const maxDomeR = activeStyle === 'classic' ? 56.0 : 48.0;
      blastDomeMesh.scale.setScalar(1.4 + easeOut * maxDomeR);
      domeUniforms.uProgress.value = domeProg;
      domeUniforms.uOpacity.value =
        Math.pow(Math.max(0, 1.0 - domeProg), 1.4) * (activeStyle === 'classic' ? 0.62 : 0.54);

      voidCoreMesh.visible = isSingularity && postEl < 0.25;
      if (voidCoreMesh.visible) {
        voidCoreMesh.scale.setScalar(3.6 * Math.max(0.01, 1.0 - postEl / 0.25));
      }
      voidHaloMesh.visible = isSingularity && postEl < 0.75;
      if (voidHaloMesh.visible) {
        const hT = postEl / 0.75;
        voidHaloMesh.scale.setScalar(3.5 + hT * 24.0);
        voidHaloMat.opacity = Math.max(0, 1.0 - hT);
      }
    }
    domeUniforms.uTime.value = elapsed;

    // 2. Core Flash Sphere (brief crisp ignition — no lingering blinding white blob) + Lightning Strobe Light
    if (activeStyle === 'lightning') {
      const strobeWave =
        0.28 +
        0.72 * Math.max(0, Math.sin(elapsed * 72.0) * 0.6 + Math.cos(elapsed * 113.0) * 0.4 + 0.35);
      const lDecay = Math.max(0, 1.0 - Math.pow(t, 1.35));
      flashMesh.scale.setScalar(1.4 + strobeWave * 4.8);
      flashMat.opacity = strobeWave * lDecay * 0.36;
      lightningFlashLight.intensity =
        compactDemoMode || currentQuality === 'nokia' || currentQuality === 'low' ? 0 : strobeWave * lDecay * 14.0;
    } else {
      lightningFlashLight.intensity = 0;
      const flashNorm = Math.min(1, postEl / (compactDemoMode ? 0.22 : 0.28));
      if (isSingularityPull) {
        flashMesh.scale.setScalar(2.6 * (1.0 - elapsed / SINGULARITY_PULL_DURATION) + 0.6);
        flashMat.opacity = 0.16;
      } else {
        const isSky = activeStyle === 'sky_squadron';
        const maxFlash = compactDemoMode ? 3.4 : activeStyle === 'dragon_nova' ? 6.8 : isSky ? 4.8 : 5.8;
        flashMesh.scale.setScalar(0.75 + flashNorm * maxFlash);
        flashMat.opacity = Math.pow(1.0 - flashNorm, 2.5) * (isSky ? 0.20 : compactDemoMode ? 0.42 : 0.36);
      }
    }

    // 3. Towering Vertical Flame/Energy Pillar (tamed so hero centerpieces & skywriting read cleanly)
    const pillarNorm = Math.min(1, postEl / 1.9);
    pillarUniforms.uTime.value = elapsed;
    const isDragon = activeStyle === 'dragon_nova';
    const isSkyStyle = activeStyle === 'sky_squadron';
    const isHeroClear =
      activeStyle === 'phoenix_nova' ||
      activeStyle === 'golden_wave' ||
      activeStyle === 'galaxy_vortex' ||
      activeStyle === 'frost_shatter';
    pillarUniforms.uOpacity.value = isSingularityPull
      ? (elapsed / SINGULARITY_PULL_DURATION) * 0.18
      : Math.pow(1.0 - pillarNorm, isDragon ? 1.15 : 1.45) *
        (isDragon ? 0.48 : isSkyStyle ? 0.08 : isHeroClear ? 0.24 : 0.36);
    pillarMesh.scale.set(
      (isDragon ? 1.25 : 0.78) + Math.sin(postNormClamp(postEl / 0.8) * Math.PI) * 0.95,
      0.35 + Math.min(1, postEl / 0.34) * (isDragon ? 1.08 : isSkyStyle ? 0.44 : 0.85),
      (isDragon ? 1.25 : 0.78) + Math.sin(postNormClamp(postEl / 0.8) * Math.PI) * 0.95
    );

    // 4. Ground Blast Shockwave Shader Field
    const gwNorm = Math.min(1, postEl / 1.45);
    groundUniforms.uProgress.value = isSingularityPull
      ? Math.max(0.05, 0.45 * (1.0 - elapsed / SINGULARITY_PULL_DURATION))
      : gwNorm;
    groundUniforms.uTime.value = elapsed;
    groundUniforms.uOpacity.value = isSingularityPull
      ? 0.34
      : Math.pow(1.0 - gwNorm, 1.35) * (activeStyle === 'classic' ? 0.85 : activeStyle === 'cyber_pulse' ? 0.45 : 0.72);

    // 5. Triple Staggered Shockwave Rings
    const r1T = Math.min(1, postEl / 1.15);
    const r2T = Math.min(1, Math.max(0, postEl - 0.09) / 1.25);
    const r3T = Math.min(1, Math.max(0, postEl - 0.18) / 1.35);
    ringMesh1.scale.setScalar(0.6 + (1 - Math.pow(1 - r1T, 2.2)) * (compactDemoMode ? 8.5 : isSkyStyle ? 28.0 : 42.0));
    ringMat1.opacity = isSingularityPull ? 0.22 : Math.pow(1 - r1T, 1.45) * (isSkyStyle ? 0.45 : compactDemoMode ? 0.78 : 0.76);

    ringMesh2.scale.setScalar(0.6 + (1 - Math.pow(1 - r2T, 2.0)) * (isSkyStyle ? 22.0 : 34.0));
    ringMat2.opacity = r2T > 0 ? Math.pow(1 - r2T, 1.5) * (isSkyStyle ? 0.32 : 0.56) : 0;
    ringMesh2.rotation.y += dt * 2.4;

    ringMesh3.scale.setScalar(0.5 + (1 - Math.pow(1 - r3T, 1.9)) * (isSkyStyle ? 18.0 : 28.0));
    ringMat3.opacity = r3T > 0 ? Math.pow(1 - r3T, 1.5) * (isSkyStyle ? 0.28 : 0.58) : 0;
    ringMesh3.rotation.x += dt * 2.1;

    // 6. Instanced Starburst Light Beams (subtle crisp shafts)
    const beamT = Math.min(1, postEl / 1.0);
    beamInstanced.rotation.y += dt * 0.85;
    beamInstanced.scale.setScalar(0.25 + (1 - Math.pow(1 - beamT, 2.0)) * 1.22);
    beamMat.opacity = isSingularityPull ? 0.1 : Math.pow(1 - beamT, 1.65) * (isSkyStyle ? 0.14 : 0.26);

    // 7. Hero Style-Specific Animations
    if (activeStyle === 'classic') {
      // 3 Rotating Dual-Tone Helical Rings / Ribbons orbiting around the expanding plasma dome
      const cScale = 0.45 + Math.min(1, elapsed / 0.75) * 2.45;
      classicRibbonGroup.scale.setScalar(cScale);
      classicRibbonGroup.rotation.y = elapsed * 3.1;
      for (let i = 0; i < classicRings.length; i++) {
        classicRings[i].rotation.z += dt * (2.6 + i * 0.8);
        classicRings[i].rotation.x += dt * (1.2 + i * 0.5);
      }
      const cOp = Math.max(0, 1 - Math.pow(t, 1.55));
      classicRibbonMat.opacity = cOp * 0.84;
      classicAccentMat.opacity = cOp * 0.76;
    } else if (activeStyle === 'lightning') {
      // 12 Volumetric 3D Forked Lightning Bolts shooting randomly & covering half the stadium (~54m)
      boltJitterAcc += dt;
      const reach = 18.0 + Math.min(1, elapsed / 0.36) * 36.0;
      if (boltJitterAcc >= 0.042) {
        boltJitterAcc = 0;
        const outZ = originZ < 0 ? 1 : -1;
        for (let b = 0; b < BOLT_COUNT; b++) {
          const fan = ((b / (BOLT_COUNT - 1)) - 0.5) * Math.PI * 0.96 + (Math.random() - 0.5) * 0.34;
          const elev = 0.04 + Math.random() * 0.58;
          boltDirs[b]
            .set(Math.sin(fan) * Math.cos(elev), Math.sin(elev), outZ * Math.cos(fan) * Math.cos(elev))
            .normalize();
        }
        regenerateBolts(reach);
      }
      const boltStrobe = 0.52 + 0.48 * Math.sin(elapsed * 68.0);
      const bFade = Math.max(0, (1 - Math.pow(t, 1.25)) * boltStrobe);
      boltMat.opacity = bFade * 0.96;
      boltCoreMat.opacity = bFade * 0.88;
      boltGlowMat.opacity = bFade * 0.42;
    } else if (activeStyle === 'singularity') {
      // Phase 1 (0..0.8s): relativistic purple accretion disk tightening inward
      // Phase 2 (>= 0.8s): cosmic reverse blast outward
      accretionUniforms.uTime.value = elapsed;
      accretionGroup.rotation.y += dt * (isSingularityPull ? 5.5 : 2.2);
      accretionGroup.rotation.z += dt * 0.85;
      if (isSingularityPull) {
        const implT = elapsed / SINGULARITY_PULL_DURATION;
        accretionGroup.scale.setScalar(2.6 - implT * 1.45);
        accretionUniforms.uOpacity.value = 0.95;
      } else {
        accretionGroup.scale.setScalar(1.15 + postT * 5.2);
        accretionUniforms.uOpacity.value = Math.max(0, (1 - postT * 1.22) * 0.92);
      }
    } else if (activeStyle === 'golden_wave') {
      // Sculpted Royal Golden Crown ascending above the goal + 3 Golden Solar Halos
      const cRise = 1.0 - Math.pow(1 - Math.min(1, elapsed / 1.0), 2.4);
      const crownSpan = Math.min(8.8, Math.max(4.5, ARENA.CEILING_H - originY - 5.2));
      crownGroup.position.y = originY + 1.8 + cRise * crownSpan;
      crownGroup.scale.setScalar(0.55 + cRise * 2.65);
      crownGroup.rotation.y = elapsed * 1.55;
      const cFade = Math.max(0, 1 - Math.pow(t, 1.85));
      crownGoldMat.opacity = cFade;
      crownVelvetMat.opacity = cFade;
      crownRubyMat.opacity = cFade;
      crownSapphireMat.opacity = cFade;
      crownHaloMat.opacity = cFade * 0.82;

      const haloMaxY = Math.min(20.0, ARENA.CEILING_H * 0.88);
      for (let i = 0; i < GOLDEN_HALO_COUNT; i++) {
        const hT = Math.min(1, Math.max(0, (elapsed - i * 0.22) / 1.85));
        if (hT <= 0) {
          solarHaloMats[i].opacity = 0;
          continue;
        }
        const ease = 1 - Math.pow(1 - hT, 2.0);
        solarHaloMeshes[i].position.y = ease * haloMaxY;
        solarHaloMeshes[i].scale.setScalar(3.0 + ease * 20.0);
        solarHaloMeshes[i].rotation.z = elapsed * (1.2 + i * 0.4);
        solarHaloMats[i].opacity = Math.pow(1 - hT, 1.25) * 0.78;
      }
    } else if (activeStyle === 'dragon_nova') {
      // Twin Armored Fire Dragons spiraling skyward cleanly beneath the stadium dome
      const halfCount = Math.floor(activeDragonFlameCount / 2);
      const climbT = Math.min(1, elapsed / 1.65);
      const peakY = Math.max(12.5, ARENA.CEILING_H - 2.4);
      const maxH = 3.5 + climbT * (peakY - 3.5);
      const dFade = Math.max(0, 1 - Math.pow(t, 1.8));
      dragonBodyMat.opacity = dFade;
      dragonArmorMat.opacity = dFade;
      dragonGlowMat.opacity = dFade * 0.92;
      dragonFinMat.opacity = dFade * 0.92;
      dragonFlameMat.opacity = dFade * 0.94;

      let idx = 0;
      for (let d = 0; d < 2; d++) {
        const phase = d * Math.PI + elapsed * 2.6;
        for (let k = 0; k < halfCount; k++) {
          const u = k / Math.max(1, halfCount - 1);
          const flowU = u * climbT;
          const ang = phase + flowU * Math.PI * 4.2;
          const rad = (2.2 + Math.sin(flowU * Math.PI * 0.85) * 4.8) * (0.65 + flowU * 0.55);
          const fy = flowU * maxH + Math.sin(ang * 2.0) * 0.65;

          const nextA = ang + 0.18;
          _partPos.set(Math.cos(ang) * rad, fy, Math.sin(ang) * rad);
          _dragonHeadNext.set(Math.cos(nextA) * rad, fy + 0.85, Math.sin(nextA) * rad);
          _dirVec.copy(_dragonHeadNext).sub(_partPos).normalize();
          _quat.setFromUnitVectors(_fwdZ, _dirVec);

          _dummy.position.copy(_partPos);
          _dummy.quaternion.copy(_quat);
          const flameSize = (0.55 + u * 1.45 + Math.sin(elapsed * 16 + k) * 0.14) * dFade;
          _dummy.scale.set(
            Math.max(0.01, flameSize * 0.95),
            Math.max(0.01, flameSize * 0.85),
            Math.max(0.01, flameSize * 1.25)
          );
          _dummy.updateMatrix();
          dragonFlameMesh.setMatrixAt(idx++, _dummy.matrix);
        }

        // Position twin armored dragon heads leading each fiery helix upward
        const headAng = phase + climbT * Math.PI * 4.2;
        const headRad = (2.2 + Math.sin(climbT * Math.PI * 0.85) * 4.8) * (0.65 + climbT * 0.55);
        const headY = maxH;
        const nextAng = headAng + 0.15;
        const nextY = headY + 1.2;

        const headObj = d === 0 ? dragonHead1 : dragonHead2;
        headObj.position.set(Math.cos(headAng) * headRad, headY, Math.sin(headAng) * headRad);
        _dragonHeadNext.set(Math.cos(nextAng) * headRad, nextY, Math.sin(nextAng) * headRad);
        _dirVec.copy(_dragonHeadNext).sub(headObj.position);
        if (_dirVec.lengthSq() > 1e-5) {
          _dirVec.normalize();
          _quat.setFromUnitVectors(_fwdZ, _dirVec);
          headObj.quaternion.copy(_quat);
        }
        headObj.scale.setScalar(0.78 + climbT * 0.78);
      }
      dragonFlameMesh.instanceMatrix.needsUpdate = true;
    } else if (activeStyle === 'phoenix_nova') {
      const climbT = Math.min(1, elapsed / 2.2);
      const pFade = Math.max(0, 1 - Math.pow(t, 1.8));
      phoenixBodyMat.opacity = pFade;
      phoenixDarkMat.opacity = pFade;
      phoenixGlowMat.opacity = pFade * 0.86;
      phFeatherMat.opacity = pFade * 0.88;

      const peakBirdY = Math.max(11.5, ARENA.CEILING_H - 2.8);
      const birdY = 1.6 + Math.pow(climbT, 0.8) * (peakBirdY - 1.6);
      const flap = Math.sin(elapsed * 10.5) * 0.44;
      phoenixBird.position.set(Math.sin(elapsed * 2.5) * 1.4, birdY, 0);
      phoenixBird.rotation.set(-0.3 + Math.sin(elapsed * 3.0) * 0.1, Math.sin(elapsed * 2.0) * 0.24, 0);
      phoenixBird.scale.setScalar(0.75 + climbT * 1.38);
      phWingL.rotation.z = 0.12 + flap;
      phWingR.rotation.z = -0.12 - flap;
      phWingL.rotation.y = -Math.abs(flap) * 0.18;
      phWingR.rotation.y = Math.abs(flap) * 0.18;

      for (let i = 0; i < PHOENIX_FEATHER_COUNT; i++) {
        const u = i / (PHOENIX_FEATHER_COUNT - 1);
        const wingSide = i % 2 === 0 ? 1 : -1;
        const spiralAng = u * Math.PI * 5.0 + elapsed * 4.2;
        const wingSpread = (1.6 + u * 9.5) * (0.5 + climbT * 0.9);
        _dummy.position.set(
          wingSide * Math.abs(Math.cos(spiralAng * 0.5)) * wingSpread + Math.sin(spiralAng) * 1.4,
          Math.max(0.3, birdY - 1.2 - u * 11.5 + Math.sin(elapsed * 7 + i) * 0.7),
          Math.cos(spiralAng) * 3.4
        );
        _dummy.rotation.set(elapsed * 2.8 + i, spiralAng, wingSide * 0.65);
        _dummy.scale.setScalar((0.62 + (1 - u) * 1.15) * pFade);
        _dummy.updateMatrix();
        phoenixFeathers.setMatrixAt(i, _dummy.matrix);
      }
      phoenixFeathers.instanceMatrix.needsUpdate = true;
    } else if (activeStyle === 'galaxy_vortex') {
      const gFade = Math.max(0, 1 - Math.pow(t, 1.75));
      galaxyStarMat.opacity = gFade * 0.92;
      galaxyDiscMat.opacity = gFade * 0.62;
      galaxyNebulaUniforms.uTime.value = elapsed;
      galaxyNebulaUniforms.uOpacity.value = gFade * 0.9;
      const spin = elapsed * 2.1;
      const expand = 0.42 + Math.min(1, elapsed / 1.4) * 1.05;
      galaxyNebulaMesh.scale.setScalar(expand);
      galaxyNebulaMesh.rotation.z = spin * 0.45;
      galaxyDisc1.rotation.z = spin;
      galaxyDisc2.rotation.z = -spin * 1.3;
      galaxyDisc1.scale.setScalar(expand * 2.0);
      galaxyDisc2.scale.setScalar(expand * 2.65);

      for (let i = 0; i < GALAXY_STAR_COUNT; i++) {
        const arm = i % 4;
        const u = Math.floor(i / 4) / (GALAXY_STAR_COUNT / 4);
        const ang = arm * (Math.PI * 0.5) + u * Math.PI * 3.6 - spin * (1.2 - u * 0.4);
        const rad = (1.4 + u * 19.0) * (0.45 + Math.min(1, elapsed / 1.1) * 0.75);
        const elev = Math.sin(u * Math.PI * 2 + elapsed * 3) * (1.8 + u * 2.5);
        const twinkle = 0.75 + 0.35 * Math.sin(elapsed * 12 + i * 1.7);
        _dummy.position.set(Math.cos(ang) * rad, elev, Math.sin(ang) * rad * 0.72);
        _dummy.rotation.set(elapsed * 2 + i, ang, 0);
        _dummy.scale.setScalar((0.35 + (1 - u) * 0.95) * twinkle * gFade);
        _dummy.updateMatrix();
        galaxyStars.setMatrixAt(i, _dummy.matrix);
      }
      galaxyStars.instanceMatrix.needsUpdate = true;
    } else if (activeStyle === 'cyber_pulse') {
      const cFade = Math.max(0, 1 - Math.pow(t, 1.65));
      const pulse = Math.min(1, elapsed / 1.15);
      const flicker = 0.7 + 0.3 * Math.sin(elapsed * 22);
      cyberHoloMat.opacity = cFade * flicker * 0.78;
      cyberHoloInnerMat.opacity = cFade * (1.0 - flicker * 0.3) * 0.72;
      const maxCyberScale = Math.min(13.5, ARENA.CEILING_H * 0.62);
      cyberHoloMesh.scale.setScalar(1.6 + pulse * maxCyberScale);
      cyberHoloMesh.rotation.y = elapsed * 2.1;
      cyberHoloMesh.rotation.x = elapsed * 0.85;
      cyberHoloInner.scale.setScalar(1.1 + pulse * maxCyberScale * 0.68);
      cyberHoloInner.rotation.y = -elapsed * 3.1;
      cyberHoloInner.rotation.z = elapsed * 1.4;
      cyberGridUniforms.uTime.value = elapsed;
      cyberGridUniforms.uProgress.value = Math.min(1, elapsed / 1.25);
      cyberGridUniforms.uOpacity.value = cFade * 0.88;
      cyberCubeMat.opacity = cFade * 0.94;

      const cyberCeil = Math.max(10.0, ARENA.CEILING_H - 2.2);
      for (let i = 0; i < CYBER_CUBE_COUNT; i++) {
        const a = (i / CYBER_CUBE_COUNT) * Math.PI * 10.0;
        const r = 3.0 + (i % 6) * 3.1 + pulse * 8.0;
        const y = (elapsed * 11.0 + i * 0.45) % cyberCeil;
        _dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        _dummy.rotation.set(elapsed * 3.2 + i, elapsed * 2.4, 0);
        _dummy.scale.setScalar((0.55 + Math.sin(elapsed * 10 + i) * 0.22) * cFade);
        _dummy.updateMatrix();
        cyberCubes.setMatrixAt(i, _dummy.matrix);
      }
      cyberCubes.instanceMatrix.needsUpdate = true;
    } else if (activeStyle === 'frost_shatter') {
      const eruptT = Math.min(1, elapsed / 0.44);
      const shatterT = Math.max(0, (elapsed - 0.56) / (totalDuration - 0.56));
      const fFade = Math.max(0, 1 - Math.pow(t, 1.7));
      frostSpireMat.opacity = fFade * 0.92;

      for (let i = 0; i < FROST_SPIRE_COUNT; i++) {
        const isInner = i < 12;
        const a = (isInner ? i / 12 : (i - 12) / (FROST_SPIRE_COUNT - 12)) * Math.PI * 2 + (isInner ? 0 : 0.22);
        const baseR = isInner ? 2.4 + (i % 2) * 1.8 : 6.2 + (i % 3) * 2.6;
        const ringR = baseR + Math.pow(shatterT, 0.85) * (isInner ? 18.0 : 13.0 + (i % 4) * 3.5);
        const hMul = isInner ? 1.55 : 0.95 + (i % 3) * 0.25;
        const riseH = (0.18 + Math.pow(eruptT, 0.6) * hMul) * (1 - shatterT * 0.42);
        const liftY = shatterT > 0 ? Math.max(0, shatterT * (isInner ? 8.5 : 4.8) - shatterT * shatterT * 5.2) : 0;
        const tumble = shatterT * (1.2 + (i % 3) * 0.65);
        _dummy.position.set(Math.cos(a) * ringR, liftY, Math.sin(a) * ringR);
        _dummy.rotation.set(
          Math.sin(a) * (isInner ? 0.22 : 0.44) + tumble * (i % 2 === 0 ? 1 : -1),
          a + tumble * 0.6,
          -Math.cos(a) * (isInner ? 0.22 : 0.44) + tumble * 0.5
        );
        const wScale = (isInner ? 1.15 : 0.78) * (1 - shatterT * 0.35);
        _dummy.scale.set(wScale, Math.max(0.05, riseH * fFade), wScale);
        _dummy.updateMatrix();
        frostSpires.setMatrixAt(i, _dummy.matrix);
      }
      frostSpires.instanceMatrix.needsUpdate = true;
    } else if (activeStyle === 'sky_squadron') {
      const zFocal = originZ * 0.94;
      const outDir = originZ >= 0 ? -1 : 1;
      const skyFade = Math.max(0, 1 - Math.pow(Math.max(0, (elapsed - 4.2) / 1.0), 1.5));
      skySmokeMat.opacity = skyFade * 0.52;
      skyLetterSmokeMat.opacity = skyFade * 0.14;
      jetAfterburnerMat.opacity = Math.max(0, 1 - Math.pow(t, 1.6));

      // Snappy sweeping skywriting progress (0.24s .. 1.42s) so full 3D metallic name gleams long and clear!
      const writeProg = THREE.MathUtils.clamp((elapsed - 0.24) / 1.18, 0, 1);
      skyBannerUniforms.uWriteProgress.value = writeProg;
      skyBannerUniforms.uOpacity.value =
        THREE.MathUtils.smoothstep(elapsed, 0.18, 0.36) * skyFade;
      skyBannerUniforms.uTime.value = elapsed;

      const uSweep = skyHasArabic ? 1.0 - writeProg : writeProg;
      const startSweepX = (skyHasArabic ? 0.60 : -0.60) * skyBannerWidthM * skyFaceSign;
      const endSweepX = (skyHasArabic ? -0.60 : 0.60) * skyBannerWidthM * skyFaceSign;
      const leadSweepX = THREE.MathUtils.lerp(startSweepX, endSweepX, writeProg);
      const climbPhase = THREE.MathUtils.clamp(elapsed / 0.28, 0, 1);
      const climbEase = 1 - Math.pow(1 - climbPhase, 2.3);
      const exitPhase = THREE.MathUtils.clamp((elapsed - 1.46) / 1.15, 0, 1);

      // Animate 7 sculpted flying rocket-cars: launch from goal -> V-formation sweep writing smoke name -> victory climb!
      for (let j = 0; j < SKY_JET_COUNT; j++) {
        const vSlot = j - Math.floor(SKY_JET_COUNT / 2); // -3 .. +3
        const formBackX = (skyHasArabic ? 1 : -1) * Math.abs(vSlot) * 2.1 * skyFaceSign;
        const formY = vSlot * 1.45;
        const formZ = -Math.abs(vSlot) * 1.5 * outDir;

        const targetX = leadSweepX + formBackX + exitPhase * (skyHasArabic ? -16 : 16) * skyFaceSign;
        const targetY =
          skyBannerCenterY + formY + Math.sin(elapsed * 4.5 + j) * 0.45 + exitPhase * (14.0 + Math.abs(vSlot) * 2.2);
        const targetZ = skyBannerCenterZ + formZ + exitPhase * outDir * 10.0;

        const jx = THREE.MathUtils.lerp(vSlot * 1.1, targetX, climbEase);
        const jy = THREE.MathUtils.lerp(originY + 0.6, targetY, climbEase);
        const jz = THREE.MathUtils.lerp(zFocal, targetZ, climbEase);

        // Next look-ahead pose for realistic banked flight heading
        const dtLook = 0.04;
        const elNext = elapsed + dtLook;
        const wNext = THREE.MathUtils.clamp((elNext - 0.24) / 1.18, 0, 1);
        const cNext = 1 - Math.pow(1 - THREE.MathUtils.clamp(elNext / 0.28, 0, 1), 2.3);
        const eNext = THREE.MathUtils.clamp((elNext - 1.46) / 1.15, 0, 1);
        const nextSweepX = THREE.MathUtils.lerp(startSweepX, endSweepX, wNext);
        const nx = THREE.MathUtils.lerp(
          vSlot * 1.1,
          nextSweepX + formBackX + eNext * (skyHasArabic ? -16 : 16) * skyFaceSign,
          cNext
        );
        const ny = THREE.MathUtils.lerp(
          originY + 0.6,
          skyBannerCenterY + formY + Math.sin(elNext * 4.5 + j) * 0.45 + eNext * (14.0 + Math.abs(vSlot) * 2.2),
          cNext
        );
        const nz = THREE.MathUtils.lerp(zFocal, skyBannerCenterZ + formZ + eNext * outDir * 10.0, cNext);

        _jetPos.set(jx, jy, jz);
        _jetNext.set(nx, ny, nz);

        const visibleScale = elapsed > 0.04 && exitPhase < 0.96 ? 1.52 : 0.001;
        _dirVec.copy(_jetNext).sub(_jetPos);
        if (_dirVec.lengthSq() > 1e-5) {
          _jetLookMat.lookAt(_jetNext, _jetPos, _upVec);
          _quat.setFromRotationMatrix(_jetLookMat);
        } else {
          _quat.identity();
        }

        // Flying rocket-car body + canopy + wings
        _dummy.position.copy(_jetPos);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.setScalar(visibleScale);
        _dummy.updateMatrix();
        skyJetHullMesh.setMatrixAt(j, _dummy.matrix);
        skyJetCanopyMesh.setMatrixAt(j, _dummy.matrix);
        skyJetWingMesh.setMatrixAt(j, _dummy.matrix);

        // Twin afterburner glow behind tail
        _partOffset.set(0, 0, -1.65 * visibleScale).applyQuaternion(_quat);
        _partPos.copy(_jetPos).add(_partOffset);
        _dummy.position.copy(_partPos);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.set(
          visibleScale,
          visibleScale,
          visibleScale * (0.9 + Math.sin(elapsed * 45 + j) * 0.28)
        );
        _dummy.updateMatrix();
        skyJetFlameMesh.setMatrixAt(j, _dummy.matrix);

        // Emit live wake puffs trailing behind each flying car during the sweep!
        const wakePerJet = Math.floor(SKY_WAKE_COUNT / SKY_JET_COUNT);
        for (let wk = 0; wk < wakePerJet; wk++) {
          const wIdx = j * wakePerJet + wk;
          const lag = wk * 0.045;
          const tLag = Math.max(0, elapsed - lag);
          if (tLag < 0.06 || elapsed > 4.4) {
            _dummy.position.set(0, -100, 0);
            _dummy.scale.setScalar(0.001);
          } else {
            const wP = THREE.MathUtils.clamp((tLag - 0.24) / 1.18, 0, 1);
            const cP = 1 - Math.pow(1 - THREE.MathUtils.clamp(tLag / 0.28, 0, 1), 2.3);
            const eP = THREE.MathUtils.clamp((tLag - 1.46) / 1.15, 0, 1);
            const wxSweep = THREE.MathUtils.lerp(startSweepX, endSweepX, wP);
            const wx = THREE.MathUtils.lerp(
              vSlot * 1.1,
              wxSweep + formBackX + eP * (skyHasArabic ? -16 : 16) * skyFaceSign,
              cP
            );
            const wy = THREE.MathUtils.lerp(
              originY + 0.6,
              skyBannerCenterY + formY + eP * (14.0 + Math.abs(vSlot) * 2.2),
              cP
            );
            const wz = THREE.MathUtils.lerp(zFocal, skyBannerCenterZ + formZ + eP * outDir * 10.0, cP);
            const growWake = (0.45 + (wk / wakePerJet) * 0.9) * skyFade;
            _dummy.position.set(wx, wy + lag * 0.35, wz);
            _dummy.rotation.set(lag, wk, 0);
            _dummy.scale.setScalar(Math.max(0.01, growWake));
          }
          _dummy.updateMatrix();
          skyWakeMesh.setMatrixAt(wIdx, _dummy.matrix);
        }
      }
      skyJetHullMesh.instanceMatrix.needsUpdate = true;
      skyJetCanopyMesh.instanceMatrix.needsUpdate = true;
      skyJetWingMesh.instanceMatrix.needsUpdate = true;
      skyJetFlameMesh.instanceMatrix.needsUpdate = true;
      skyWakeMesh.instanceMatrix.needsUpdate = true;

      // Billow pooled skywriting smoke puffs right as the sweeping squadron passes each letter
      for (let i = 0; i < skySmokeActiveCount; i++) {
        const rev = skyRevealAt[i];
        if (elapsed < rev) {
          _dummy.position.set(0, -100, 0);
          _dummy.scale.setScalar(0.001);
        } else {
          const age = elapsed - rev;
          const grow = Math.min(1, age / 0.22);
          const puff =
            (0.36 + grow * 0.26 + Math.sin(elapsed * 3.8 + i * 0.3) * 0.04) * Math.max(0.01, skyFade);
          _dummy.position.set(
            skyTargetX[i] + Math.sin(age * 1.2 + i) * 0.05,
            skyTargetY[i] + Math.min(0.65, age * 0.14),
            skyTargetZ[i]
          );
          _dummy.rotation.set(age * 0.3, age * 0.25 + i, 0);
          _dummy.scale.setScalar(puff);
        }
        _dummy.updateMatrix();
        skySmokeMesh.setMatrixAt(i, _dummy.matrix);
      }
      skySmokeMesh.instanceMatrix.needsUpdate = true;
      void uSweep;
    }

    // 8. Update Velocity-Aligned 3D Shards (Singularity Phase 1 pulls inward -> Phase 2 blasts outward!)
    const gravity = activeStyle === 'golden_wave' ? -6.5 : -11.5;
    const drag = Math.exp(-0.95 * dt);
    const fadeScale = Math.max(0.001, 1 - Math.pow(t, 1.75));
    shardMat.opacity = Math.max(0, (1 - Math.pow(t, 1.45)) * 0.96);

    const zFocal = originZ * 0.94;
    if (isSingularity && elapsed >= SINGULARITY_PULL_DURATION && !singularityDetonated) {
      singularityDetonated = true;
      for (let i = 0; i < activeShardCount; i++) {
        const dx = px[i] - originX;
        const dy = py[i] - (originY + 1.0);
        const dz = pz[i] - zFocal;
        const len = Math.hypot(dx, dy, dz) || 1;
        const burstSpd = 28 + Math.random() * 34;
        vx[i] = (dx / len) * burstSpd + (Math.random() - 0.5) * 6;
        vy[i] = (dy / len) * burstSpd * 0.78 + 7.0 + Math.random() * 11.0;
        vz[i] = (dz / len) * burstSpd + (Math.random() - 0.5) * 6;
      }
    }

    for (let i = 0; i < activeShardCount; i++) {
      if (isSingularityPull) {
        // Pull vigorously toward black sphere center
        const dx = originX - px[i];
        const dy = originY + 1.0 - py[i];
        const dz = zFocal - pz[i];
        const dist = Math.hypot(dx, dy, dz) || 1;
        const suckAcc = 42.0 * dt;
        vx[i] = vx[i] * 0.92 + (dx / dist) * suckAcc;
        vy[i] = vy[i] * 0.92 + (dy / dist) * suckAcc;
        vz[i] = vz[i] * 0.92 + (dz / dist) * suckAcc;
      } else {
        vy[i] += gravity * dt;
        vx[i] *= drag;
        vz[i] *= drag;
      }

      px[i] += vx[i] * dt;
      py[i] += vy[i] * dt;
      pz[i] += vz[i] * dt;

      if (py[i] < 0.16) {
        py[i] = 0.16;
        vy[i] = Math.abs(vy[i]) * 0.55;
        vx[i] *= 0.84;
        vz[i] *= 0.84;
      }

      _dummy.position.set(px[i], py[i], pz[i]);
      _dirVec.set(vx[i], vy[i], vz[i]);
      const spdLen = _dirVec.length();
      if (spdLen > 0.25) {
        _dirVec.divideScalar(spdLen);
        _quat.setFromUnitVectors(_upVec, _dirVec);
        _dummy.quaternion.copy(_quat);
      }
      const s = baseScale[i] * fadeScale;
      const stretch = 1.4 + Math.min(4.8, spdLen * 0.14);
      _dummy.scale.set(
        s * 0.72,
        activeStyle === 'lightning' ? s * stretch * 1.45 : s * stretch,
        s * 0.72
      );
      _dummy.updateMatrix();
      shardsMesh.setMatrixAt(i, _dummy.matrix);
    }
    shardsMesh.instanceMatrix.needsUpdate = true;

    // 9. Update Swirling Vortex Embers
    const emberPull = isSingularityPull ? -24.0 * dt : isSingularity ? 22.0 * dt : 5.5 * dt;
    for (let i = 0; i < activeEmberCount; i++) {
      emAngle[i] += emSpin[i] * dt * (isSingularityPull ? 2.4 : 1.0);
      emRadius[i] = Math.max(0.8, emRadius[i] + emberPull);
      emHeight[i] += (isSingularityPull ? (originY + 1.0 - emHeight[i]) * 2.2 : emRise[i]) * dt;
      emRise[i] *= Math.exp(-0.45 * dt);
      emberPos[i * 3] = originX + Math.cos(emAngle[i]) * emRadius[i];
      emberPos[i * 3 + 1] = Math.max(0.25, emHeight[i]);
      emberPos[i * 3 + 2] = zFocal + Math.sin(emAngle[i]) * emRadius[i];
    }
    emberPosAttr.needsUpdate = true;
    emberMat.opacity = Math.max(0, (1 - Math.pow(t, 1.55)) * 0.88);
    emberMat.size = 1.4 + Math.sin(elapsed * 8) * 0.22;

    // 10. Update Volumetric Dark/Tinted Smoke & Mist Plume
    const smokeLimit = compactDemoMode ? Math.min(12, activeSmokeCount) : activeSmokeCount;
    const smokeDrag = Math.exp(-1.15 * dt);
    const isFrostStyle = activeStyle === 'frost_shatter';
    for (let i = 0; i < smokeLimit; i++) {
      if (isSingularityPull) {
        const dx = originX - smx[i];
        const dy = originY + 1.0 - smy[i];
        const dz = zFocal - smz[i];
        const dist = Math.hypot(dx, dy, dz) || 1;
        smvx[i] = smvx[i] * 0.9 + (dx / dist) * 28.0 * dt;
        smvy[i] = smvy[i] * 0.9 + (dy / dist) * 28.0 * dt;
        smvz[i] = smvz[i] * 0.9 + (dz / dist) * 28.0 * dt;
      } else {
        smvx[i] *= smokeDrag;
        smvy[i] = smvy[i] * smokeDrag + (isFrostStyle ? 0.35 : 1.15) * dt;
        smvz[i] *= smokeDrag;
      }
      smx[i] += smvx[i] * dt;
      smy[i] = Math.max(0.55, smy[i] + smvy[i] * dt);
      smz[i] += smvz[i] * dt;
      smokePos[i * 3] = smx[i];
      smokePos[i * 3 + 1] = smy[i];
      smokePos[i * 3 + 2] = smz[i];
    }
    smokePosAttr.needsUpdate = true;
    const smokeIn = Math.min(1, elapsed / 0.16);
    const smokeOut = Math.max(0, 1 - Math.pow(t, 1.45));
    const smokePeak = isSkyStyle ? 0.18 : isFrostStyle ? 0.56 : 0.62;
    smokeMat.opacity = smokeIn * smokeOut * smokePeak;
    smokeMat.size = (compactDemoMode ? 4.2 : 8.0) + Math.min(1, postEl / 1.8) * (compactDemoMode ? 4.0 : 12.5);

    // Camera shake: rumble slightly during Singularity suction, then smash hard at 0.8s blast
    const shakeBase = isSingularityPull
      ? 0.28 + 0.32 * (elapsed / SINGULARITY_PULL_DURATION)
      : Math.max(0, 1 - postEl / 0.85);
    const shakeIntensity = shakeBase * shakeBase * (activeStyle === 'classic' ? 0.95 : 1.28);

    return { active: true, shakeIntensity };
  };

  const stop = () => {
    active = false;
    elapsed = 0;
    boltJitterAcc = 0;
    singularityDetonated = false;
    skySmokeActiveCount = 0;
    group.visible = false;
    lightningFlashLight.intensity = 0;

    domeUniforms.uOpacity.value = 0;
    groundUniforms.uOpacity.value = 0;
    pillarUniforms.uOpacity.value = 0;
    accretionUniforms.uOpacity.value = 0;
    galaxyNebulaUniforms.uOpacity.value = 0;
    cyberGridUniforms.uOpacity.value = 0;
    flashMat.opacity = 0;
    voidCoreMesh.visible = false;
    voidHaloMat.opacity = 0;
    voidHaloMesh.visible = false;
    ringMat1.opacity = 0;
    ringMat2.opacity = 0;
    ringMat3.opacity = 0;
    beamMat.opacity = 0;
    shardMat.opacity = 0;
    emberMat.opacity = 0;
    smokeMat.opacity = 0;
    boltMat.opacity = 0;
    boltCoreMat.opacity = 0;
    boltGlowMat.opacity = 0;
    classicRibbonMat.opacity = 0;
    classicAccentMat.opacity = 0;
    skySmokeMat.opacity = 0;
    skyBannerUniforms.uOpacity.value = 0;
    skyNameSprite.visible = false;
    jetAfterburnerMat.opacity = 0;
    dragonFlameMat.opacity = 0;
    dragonArmorMat.opacity = 0;
    phoenixGlowMat.opacity = 0;
    phoenixDarkMat.opacity = 0;
    phFeatherMat.opacity = 0;
    galaxyStarMat.opacity = 0;
    galaxyDiscMat.opacity = 0;
    cyberHoloMat.opacity = 0;
    cyberHoloInnerMat.opacity = 0;
    cyberCubeMat.opacity = 0;
    frostSpireMat.opacity = 0;

    for (let i = 0; i < GOLDEN_HALO_COUNT; i++) {
      solarHaloMats[i].opacity = 0;
    }

    dragonGroup.visible = false;
    crownGroup.visible = false;
    solarHaloGroup.visible = false;
    accretionGroup.visible = false;
    lightningGroup.visible = false;
    classicRibbonGroup.visible = false;
    skySquadronGroup.visible = false;
    phoenixGroup.visible = false;
    galaxyGroup.visible = false;
    cyberGroup.visible = false;
    frostGroup.visible = false;

    for (let i = 0; i < SKY_JET_COUNT; i++) {
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      skyJetHullMesh.setMatrixAt(i, _dummy.matrix);
      skyJetCanopyMesh.setMatrixAt(i, _dummy.matrix);
      skyJetWingMesh.setMatrixAt(i, _dummy.matrix);
      skyJetFlameMesh.setMatrixAt(i, _dummy.matrix);
    }
    skyJetHullMesh.instanceMatrix.needsUpdate = true;
    skyJetCanopyMesh.instanceMatrix.needsUpdate = true;
    skyJetWingMesh.instanceMatrix.needsUpdate = true;
    skyJetFlameMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < SKY_WAKE_COUNT; i++) {
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      skyWakeMesh.setMatrixAt(i, _dummy.matrix);
    }
    skyWakeMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < SKY_SMOKE_COUNT; i++) {
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      skySmokeMesh.setMatrixAt(i, _dummy.matrix);
    }
    skySmokeMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < SHARD_COUNT; i++) {
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      shardsMesh.setMatrixAt(i, _dummy.matrix);
    }
    shardsMesh.instanceMatrix.needsUpdate = true;
  };

  const warmup = () => {
    stop();
    group.visible = true;
    voidCoreMesh.visible = true;
    voidHaloMesh.visible = true;
    skyNameSprite.visible = true;
    dragonGroup.visible = true;
    crownGroup.visible = true;
    solarHaloGroup.visible = true;
    accretionGroup.visible = true;
    lightningGroup.visible = true;
    classicRibbonGroup.visible = true;
    skySquadronGroup.visible = true;
    phoenixGroup.visible = true;
    galaxyGroup.visible = true;
    cyberGroup.visible = true;
    frostGroup.visible = true;
  };

  return {
    group,
    setQuality,
    trigger,
    update,
    warmup,
    stop,
    dispose() {
      lightningFlashLight.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}

function postNormClamp(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
