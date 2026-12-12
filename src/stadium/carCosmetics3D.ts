import * as THREE from 'three';
import {
  getCountryFlagSpec,
  getDecalTexture,
  getFlagTexture,
  getFunAntennaSpec,
} from './cosmeticsData';
import { AntennaId, CarModelId, DecalStyleId, TopperStyleId } from './types';
import { TOPPER_MOUNT_PROFILES } from './carParts3D';

export interface AntennaFlagSystem {
  root: THREE.Group;
  setAntenna: (id: AntennaId) => void;
  update: (dt: number, speed: number, steerAngle: number, isLowQuality: boolean) => void;
}

/**
 * Ultra-optimized 3D Country Flag & Fun Antenna system:
 * - Zero shadow casting (0 shadow-map cost)
 * - 5-segment mast cylinder (10 triangles)
 * - In Nokia/Low quality: flat 1x1 plane (2 triangles) with simple pivot sway (0 vertex updates!)
 * - In Medium/High/Ultra: 4x1 plane (8 triangles) with ultra-light 5-column wind flutter
 * - Colors NEVER overwritten by teamColorOverride
 */
export function createAntennaFlagSystem(
  disposables: Array<{ dispose: () => void }>
): AntennaFlagSystem {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const root = new THREE.Group();
  root.visible = false;

  const swayPivot = new THREE.Group();
  root.add(swayPivot);

  // Base grommet + thin metallic pole (1 draw call each, ultra low-poly)
  const poleMat = trackMat(
    new THREE.MeshLambertMaterial({ color: 0xcbd5e1 })
  );
  const baseMat = trackMat(
    new THREE.MeshLambertMaterial({ color: 0x1e293b })
  );
  const baseGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.068, 0.07, 6));
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = 0.032;
  baseMesh.castShadow = false;
  baseMesh.receiveShadow = false;
  root.add(baseMesh);

  const mastH = 1.38;
  const mastGeo = trackGeo(new THREE.CylinderGeometry(0.017, 0.028, mastH, 5, 1));
  mastGeo.translate(0, mastH * 0.5, 0);
  const mastMesh = new THREE.Mesh(mastGeo, poleMat);
  mastMesh.castShadow = false;
  mastMesh.receiveShadow = false;
  swayPivot.add(mastMesh);

  const finialGeo = trackGeo(new THREE.SphereGeometry(0.036, 6, 5));
  const finialMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xfbbf24 }));
  const finialMesh = new THREE.Mesh(finialGeo, finialMat);
  finialMesh.position.y = mastH + 0.016;
  finialMesh.castShadow = false;
  swayPivot.add(finialMesh);

  // Flag cloth meshes: 1x1 (2 tris) for Nokia/Low, 4x1 (8 tris) for Med/High/Ultra
  const flagW = 0.96;
  const flagH = 0.62;
  const flagLowGeo = trackGeo(new THREE.PlaneGeometry(flagW, flagH, 1, 1));
  flagLowGeo.translate(flagW * 0.5, 0, 0);

  const flagHiGeo = trackGeo(new THREE.PlaneGeometry(flagW, flagH, 4, 1));
  flagHiGeo.translate(flagW * 0.5, 0, 0);
  const flagHiPos = flagHiGeo.attributes.position as THREE.BufferAttribute;

  // MeshBasicMaterial keeps flag colors vivid & exact in any stadium lighting AND is cheapest possible GPU shader!
  const flagMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
  );

  const flagPivot = new THREE.Group();
  flagPivot.position.set(0, mastH - flagH * 0.52, 0);
  // Rotate so flag trails backward (-Z) behind car by default
  flagPivot.rotation.y = Math.PI * 0.5;
  swayPivot.add(flagPivot);

  const flagLowMesh = new THREE.Mesh(flagLowGeo, flagMat);
  flagLowMesh.castShadow = false;
  flagLowMesh.receiveShadow = false;
  flagLowMesh.visible = false;
  flagPivot.add(flagLowMesh);

  const flagHiMesh = new THREE.Mesh(flagHiGeo, flagMat);
  flagHiMesh.castShadow = false;
  flagHiMesh.receiveShadow = false;
  flagHiMesh.visible = false;
  flagPivot.add(flagHiMesh);

  // Fun 3D antenna topper group (shared lightweight primitives, created once)
  const funPivot = new THREE.Group();
  funPivot.position.set(0, mastH + 0.14, 0);
  funPivot.scale.setScalar(1.65);
  funPivot.visible = false;
  swayPivot.add(funPivot);

  const funMainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0x000000,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.35,
    })
  );
  const funAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.25,
    })
  );

  const funMainGeoMap: Record<string, THREE.Object3D> = {};

  // Sphere / orb / soccer / 8ball / smiley
  const orbGrp = new THREE.Group();
  const orbMesh = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.115, 1)), funMainMat);
  const orbRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.118, 0.018, 5, 12)), funAccentMat);
  orbGrp.add(orbMesh, orbRing);
  funMainGeoMap.orb = orbGrp;

  // Star / diamond / bolt / fire
  const crystalGrp = new THREE.Group();
  const crystalMesh = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.135, 0)), funMainMat);
  crystalMesh.scale.set(0.88, 1.25, 0.88);
  const crystalCross = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), funAccentMat);
  crystalCross.rotation.set(0.7, 0.4, 0.7);
  crystalGrp.add(crystalMesh, crystalCross);
  funMainGeoMap.crystal = crystalGrp;

  // Rocket
  const rocketGrp = new THREE.Group();
  const rBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.20, 8)), funMainMat);
  const rNose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.11, 8)), funAccentMat);
  rNose.position.y = 0.155;
  const rFin1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.07, 0.018)), funAccentMat);
  rFin1.position.y = -0.06;
  const rFin2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.07, 0.18)), funAccentMat);
  rFin2.position.y = -0.06;
  rocketGrp.add(rBody, rNose, rFin1, rFin2);
  funMainGeoMap.rocket = rocketGrp;

  // UFO
  const ufoGrp = new THREE.Group();
  const uDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.045, 10)), funMainMat);
  const uDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)), funAccentMat);
  uDome.position.y = 0.018;
  ufoGrp.add(uDisc, uDome);
  funMainGeoMap.ufo = ufoGrp;

  // Crown
  const crownGrp = new THREE.Group();
  const cBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.105, 0.085, 0.08, 8)), funMainMat);
  crownGrp.add(cBand);
  const spikeGeo = trackGeo(new THREE.ConeGeometry(0.032, 0.10, 5));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const sp = new THREE.Mesh(spikeGeo, funMainMat);
    sp.position.set(Math.cos(a) * 0.085, 0.08, Math.sin(a) * 0.085);
    crownGrp.add(sp);
  }
  const cGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.035, 0)), funAccentMat);
  cGem.position.set(0, 0.04, 0);
  crownGrp.add(cGem);
  funMainGeoMap.crown = crownGrp;

  // Heart / twin-sphere
  const heartGrp = new THREE.Group();
  const hGeo = trackGeo(new THREE.SphereGeometry(0.075, 8, 6));
  const hL = new THREE.Mesh(hGeo, funMainMat); hL.position.set(-0.052, 0.04, 0);
  const hR = new THREE.Mesh(hGeo, funMainMat); hR.position.set(0.052, 0.04, 0);
  const hTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.115, 0.16, 8)), funMainMat);
  hTip.rotation.x = Math.PI;
  hTip.position.y = -0.055;
  heartGrp.add(hL, hR, hTip);
  funMainGeoMap.heart = heartGrp;

  // Sword
  const swordGrp = new THREE.Group();
  const sBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.28, 0.014)), funMainMat);
  sBlade.position.y = 0.08;
  const sGuard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.028, 0.03)), funAccentMat);
  sGuard.position.y = -0.05;
  const sHilt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.08, 6)), funAccentMat);
  sHilt.position.y = -0.10;
  swordGrp.add(sBlade, sGuard, sHilt);
  funMainGeoMap.sword = swordGrp;

  Object.values(funMainGeoMap).forEach((g) => {
    g.visible = false;
    funPivot.add(g);
  });

  let currentId: AntennaId = 'none';
  let mode: 'none' | 'flag' | 'fun' = 'none';
  let waveTime = 0;
  let bendX = 0;
  let bendZ = 0;
  let lastLowQ = false;

  const setAntenna = (id: AntennaId) => {
    const clean = id || 'none';
    if (clean === currentId) return;
    currentId = clean;

    if (clean === 'none') {
      mode = 'none';
      root.visible = false;
      flagPivot.visible = false;
      funPivot.visible = false;
      return;
    }

    const flagSpec = getCountryFlagSpec(clean);
    if (flagSpec) {
      const tex = getFlagTexture(clean);
      flagMat.map = tex;
      flagMat.needsUpdate = true;
      mode = 'flag';
      root.visible = true;
      flagPivot.visible = true;
      funPivot.visible = false;
      finialMesh.visible = true;
      flagLowMesh.visible = lastLowQ;
      flagHiMesh.visible = !lastLowQ;
      return;
    }

    const funSpec = getFunAntennaSpec(clean);
    if (funSpec) {
      mode = 'fun';
      root.visible = true;
      flagPivot.visible = false;
      funPivot.visible = true;
      finialMesh.visible = false;
      funMainMat.color.set(funSpec.color);
      funMainMat.emissive.set(funSpec.color);
      funMainMat.emissiveIntensity =
        funSpec.shape === 'bolt' || funSpec.shape === 'fire' || funSpec.shape === 'sphere' || funSpec.shape === 'heart'
          ? 0.42
          : 0.14;
      funAccentMat.color.set(funSpec.accent);

      Object.values(funMainGeoMap).forEach((g) => {
        g.visible = false;
      });
      const sh = funSpec.shape;
      if (sh === 'rocket') funMainGeoMap.rocket.visible = true;
      else if (sh === 'ufo') funMainGeoMap.ufo.visible = true;
      else if (sh === 'crown') funMainGeoMap.crown.visible = true;
      else if (sh === 'heart') funMainGeoMap.heart.visible = true;
      else if (sh === 'sword') funMainGeoMap.sword.visible = true;
      else if (sh === 'star' || sh === 'bolt' || sh === 'diamond' || sh === 'fire' || sh === 'crescent') {
        funMainGeoMap.crystal.visible = true;
      } else {
        funMainGeoMap.orb.visible = true;
      }
      return;
    }

    mode = 'none';
    root.visible = false;
  };

  const update = (dt: number, speed: number, steerAngle: number, isLowQuality: boolean) => {
    if (mode === 'none' || !root.visible) return;
    const clampedDt = Math.min(dt, 0.05);
    const absSpd = Math.min(Math.abs(speed), 38);

    // Gentle flexible mast bend from velocity & turning
    const targetBendX = -Math.min(0.42, absSpd * 0.011);
    const targetBendZ = THREE.MathUtils.clamp(steerAngle * 0.32 * (0.3 + absSpd * 0.03), -0.32, 0.32);
    const damp = 1 - Math.exp(-10 * clampedDt);
    bendX += (targetBendX - bendX) * damp;
    bendZ += (targetBendZ - bendZ) * damp;
    swayPivot.rotation.set(bendX, 0, bendZ);

    waveTime += clampedDt * (5.2 + absSpd * 0.42);

    if (mode === 'flag') {
      if (isLowQuality !== lastLowQ) {
        lastLowQ = isLowQuality;
        flagLowMesh.visible = isLowQuality;
        flagHiMesh.visible = !isLowQuality;
      }
      if (isLowQuality) {
        // Ultra-fast Nokia/Low mode: 2 triangles, zero vertex updates!
        flagPivot.rotation.y = Math.PI * 0.5 + Math.sin(waveTime * 0.9) * 0.14;
      } else {
        // Smooth 5-column wind wave (only 10 vertices, zero allocations)
        flagPivot.rotation.y = Math.PI * 0.5;
        const amp = 0.048 + Math.min(0.085, absSpd * 0.0026);
        for (let i = 0; i < flagHiPos.count; i++) {
          const x = flagHiPos.getX(i); // 0..flagW
          const t = x / flagW; // 0 pinned at pole, 1 free trailing edge
          const zWave = Math.sin(waveTime - t * 4.4) * amp * t;
          flagHiPos.setZ(i, zWave);
        }
        flagHiPos.needsUpdate = true;
      }
    } else if (mode === 'fun') {
      funPivot.rotation.y += clampedDt * 1.9;
    }
  };

  return { root, setAntenna, update };
}

export interface CarTopperMountSpec {
  /** Exact roof center Z override offset relative to baseAnchor.roofZ (+Z forward). */
  zOffset: number;
  /** Per-car scale multiplier matched to cabin width & silhouette. */
  scaleMul: number;
  /** Slight base pitch correction in radians. */
  pitch: number;
  /** Fine vertical lift (in car-local units) above the sampled roof peak. */
  yLift: number;
  /** Optional hood decal Z/length/width scale tweaks for this chassis. */
  hoodLenMul?: number;
  hoodWidMul?: number;
  roofLenMul?: number;
  roofWidMul?: number;
  sideHeightMul?: number;
}

/**
 * Distinct per-car roof hat & decal tuning across all 34 chassis models.
 * Combined with cached 3D downward raycasting onto the active mesh (procedural or GLB),
 * every car gets its own exact flush roof anchor point.
 */
export const CAR_TOPPER_MOUNTS: Record<CarModelId, CarTopperMountSpec> = {
  octane:          { zOffset:  0.00, scaleMul: 1.24, pitch:  0.00, yLift: 0.006, hoodLenMul: 0.92, hoodWidMul: 0.86, roofLenMul: 0.88, roofWidMul: 0.84 },
  dominus:         { zOffset:  0.04, scaleMul: 1.28, pitch:  0.00, yLift: 0.006, hoodLenMul: 1.12, hoodWidMul: 0.98, roofLenMul: 0.96, roofWidMul: 0.92 },
  fennec:          { zOffset:  0.06, scaleMul: 1.32, pitch:  0.00, yLift: 0.004, hoodLenMul: 0.92, hoodWidMul: 0.96, roofLenMul: 1.12, roofWidMul: 0.96 },
  cyclone:         { zOffset:  0.02, scaleMul: 1.24, pitch:  0.00, yLift: 0.008, hoodLenMul: 1.05, hoodWidMul: 0.94, roofLenMul: 0.88, roofWidMul: 0.86 },
  veneno:          { zOffset:  0.04, scaleMul: 1.24, pitch:  0.00, yLift: 0.010, hoodLenMul: 1.04, hoodWidMul: 0.92, roofLenMul: 0.86, roofWidMul: 0.82 },
  breakout:        { zOffset:  0.02, scaleMul: 1.26, pitch:  0.00, yLift: 0.006, hoodLenMul: 1.10, hoodWidMul: 0.96, roofLenMul: 0.94, roofWidMul: 0.90 },
  merc:            { zOffset:  0.14, scaleMul: 1.44, pitch:  0.00, yLift: 0.004, hoodLenMul: 0.86, hoodWidMul: 1.00, roofLenMul: 1.28, roofWidMul: 1.04, sideHeightMul: 1.28 },
  takumi:          { zOffset:  0.02, scaleMul: 1.26, pitch:  0.00, yLift: 0.006, hoodLenMul: 0.96, hoodWidMul: 0.94, roofLenMul: 0.94, roofWidMul: 0.90 },
  scarab:          { zOffset:  0.00, scaleMul: 1.22, pitch:  0.00, yLift: 0.014, hoodLenMul: 0.72, hoodWidMul: 0.82, roofLenMul: 0.80, roofWidMul: 0.82 },
  jager:           { zOffset:  0.05, scaleMul: 1.26, pitch:  0.00, yLift: 0.008, hoodLenMul: 1.04, hoodWidMul: 0.94, roofLenMul: 0.90, roofWidMul: 0.88 },
  mantis:          { zOffset: -0.06, scaleMul: 1.06, pitch:  0.00, yLift: 0.012, hoodLenMul: 0.85, hoodWidMul: 0.56, roofLenMul: 0.62, roofWidMul: 0.54, sideHeightMul: 0.72 },
  ripper:          { zOffset:  0.04, scaleMul: 1.28, pitch:  0.00, yLift: 0.006, hoodLenMul: 1.04, hoodWidMul: 0.94, roofLenMul: 0.94, roofWidMul: 0.90 },
  viper_acr:       { zOffset:  0.06, scaleMul: 1.25, pitch:  0.00, yLift: 0.008, hoodLenMul: 1.14, hoodWidMul: 0.96, roofLenMul: 0.84, roofWidMul: 0.86 },
  huracan_gt3:     { zOffset:  0.02, scaleMul: 1.24, pitch:  0.00, yLift: 0.008, hoodLenMul: 1.04, hoodWidMul: 0.94, roofLenMul: 0.86, roofWidMul: 0.86 },
  gtr_nismo:       { zOffset:  0.02, scaleMul: 1.28, pitch:  0.00, yLift: 0.006, hoodLenMul: 1.02, hoodWidMul: 0.96, roofLenMul: 0.98, roofWidMul: 0.92 },
  mustang_dark:    { zOffset:  0.04, scaleMul: 1.28, pitch:  0.00, yLift: 0.006, hoodLenMul: 1.08, hoodWidMul: 0.96, roofLenMul: 0.96, roofWidMul: 0.90 },
  raptor_baja:     { zOffset:  0.04, scaleMul: 1.38, pitch:  0.00, yLift: 0.005, hoodLenMul: 1.00, hoodWidMul: 1.02, roofLenMul: 1.06, roofWidMul: 1.00, sideHeightMul: 1.16 },
  monza_lmp:       { zOffset:  0.00, scaleMul: 1.18, pitch:  0.00, yLift: 0.010, hoodLenMul: 0.98, hoodWidMul: 0.88, roofLenMul: 0.78, roofWidMul: 0.74 },
  countach_88:     { zOffset:  0.02, scaleMul: 1.24, pitch:  0.00, yLift: 0.006, hoodLenMul: 1.04, hoodWidMul: 0.96, roofLenMul: 0.88, roofWidMul: 0.88 },
  impreza_wrc:     { zOffset:  0.04, scaleMul: 1.30, pitch:  0.00, yLift: 0.006, hoodLenMul: 0.98, hoodWidMul: 0.96, roofLenMul: 1.02, roofWidMul: 0.94 },
  bugatti_chiron:  { zOffset:  0.02, scaleMul: 1.26, pitch:  0.00, yLift: 0.009, hoodLenMul: 1.02, hoodWidMul: 0.94, roofLenMul: 0.88, roofWidMul: 0.86 },
  corvette_z06:    { zOffset:  0.02, scaleMul: 1.26, pitch:  0.00, yLift: 0.008, hoodLenMul: 1.08, hoodWidMul: 0.94, roofLenMul: 0.86, roofWidMul: 0.86 },
  valkyrie_amr:    { zOffset:  0.00, scaleMul: 1.16, pitch:  0.00, yLift: 0.012, hoodLenMul: 0.94, hoodWidMul: 0.78, roofLenMul: 0.74, roofWidMul: 0.68 },
  porsche_918:     { zOffset:  0.02, scaleMul: 1.24, pitch:  0.00, yLift: 0.009, hoodLenMul: 1.00, hoodWidMul: 0.92, roofLenMul: 0.86, roofWidMul: 0.84 },
  phantom_gt:      { zOffset:  0.02, scaleMul: 1.24, pitch:  0.00, yLift: 0.008, hoodLenMul: 1.04, hoodWidMul: 0.94, roofLenMul: 0.86, roofWidMul: 0.84 },
  hyperion_x:      { zOffset:  0.02, scaleMul: 1.28, pitch:  0.00, yLift: 0.007, hoodLenMul: 0.98, hoodWidMul: 0.94, roofLenMul: 0.94, roofWidMul: 0.90 },
  solaris_f1:      { zOffset: -0.06, scaleMul: 1.06, pitch:  0.00, yLift: 0.012, hoodLenMul: 0.85, hoodWidMul: 0.54, roofLenMul: 0.60, roofWidMul: 0.52, sideHeightMul: 0.70 },
  obsidian_apex:   { zOffset:  0.02, scaleMul: 1.24, pitch:  0.00, yLift: 0.008, hoodLenMul: 1.04, hoodWidMul: 0.94, roofLenMul: 0.86, roofWidMul: 0.84 },
  rubicon_4x4:     { zOffset: -0.14, scaleMul: 1.40, pitch:  0.00, yLift: 0.005, hoodLenMul: 0.94, hoodWidMul: 1.00, roofLenMul: 1.18, roofWidMul: 1.00, sideHeightMul: 1.22 },
  goliath_6x6:     { zOffset: -0.14, scaleMul: 1.42, pitch:  0.00, yLift: 0.005, hoodLenMul: 0.96, hoodWidMul: 1.02, roofLenMul: 1.20, roofWidMul: 1.02, sideHeightMul: 1.22 },
  defender_safari: { zOffset: -0.14, scaleMul: 1.40, pitch:  0.00, yLift: 0.005, hoodLenMul: 0.94, hoodWidMul: 1.00, roofLenMul: 1.18, roofWidMul: 1.00, sideHeightMul: 1.22 },
  wrangler_titan:  { zOffset: -0.14, scaleMul: 1.42, pitch:  0.00, yLift: 0.005, hoodLenMul: 0.94, hoodWidMul: 1.02, roofLenMul: 1.18, roofWidMul: 1.02, sideHeightMul: 1.24 },
  bronco_baja:     { zOffset: -0.14, scaleMul: 1.44, pitch:  0.00, yLift: 0.005, hoodLenMul: 0.96, hoodWidMul: 1.04, roofLenMul: 1.18, roofWidMul: 1.04, sideHeightMul: 1.24 },
  hummer_atlas:    { zOffset: -0.16, scaleMul: 1.46, pitch:  0.00, yLift: 0.005, hoodLenMul: 0.98, hoodWidMul: 1.06, roofLenMul: 1.22, roofWidMul: 1.06, sideHeightMul: 1.26 },
  ferrari_458_vip:      { zOffset: -0.02, scaleMul: 1.24, pitch:  0.00, yLift:  0.004, hoodLenMul: 1.08, hoodWidMul: 0.94, roofLenMul: 0.88, roofWidMul: 0.86 },
  milk_truck_vip:       { zOffset:  0.06, scaleMul: 1.42, pitch:  0.00, yLift:  0.006, hoodLenMul: 0.84, hoodWidMul: 1.02, roofLenMul: 1.24, roofWidMul: 1.04, sideHeightMul: 1.32 },
  techno_buggy_vip:     { zOffset: -0.04, scaleMul: 1.18, pitch:  0.00, yLift: -0.012, hoodLenMul: 0.82, hoodWidMul: 0.72, roofLenMul: 0.80, roofWidMul: 0.74 },
  toy_car_vip:          { zOffset:  0.02, scaleMul: 1.24, pitch:  0.00, yLift:  0.006, hoodLenMul: 1.04, hoodWidMul: 0.94, roofLenMul: 0.86, roofWidMul: 0.84 },
  concept_hyper_vip:    { zOffset:  0.02, scaleMul: 1.24, pitch:  0.00, yLift:  0.006, hoodLenMul: 1.06, hoodWidMul: 0.96, roofLenMul: 0.88, roofWidMul: 0.86 },
  classic_roadster_vip: { zOffset:  0.00, scaleMul: 1.24, pitch:  0.00, yLift:  0.005, hoodLenMul: 0.94, hoodWidMul: 0.84, roofLenMul: 0.92, roofWidMul: 0.86 },
  aero_stunt_vip:       { zOffset:  0.00, scaleMul: 1.16, pitch:  0.00, yLift:  0.004, hoodLenMul: 0.72, hoodWidMul: 0.64, roofLenMul: 0.68, roofWidMul: 0.58 },
  pirate_galleon_vip:   { zOffset:  0.00, scaleMul: 1.22, pitch:  0.00, yLift:  0.004, hoodLenMul: 0.70, hoodWidMul: 0.60, roofLenMul: 0.74, roofWidMul: 0.72 },
};

// Pre-allocated raycast scratch objects (zero per-frame GC; only used on one-time model cache miss)
const _raycaster = new THREE.Raycaster();
const _rayOriginLocal = new THREE.Vector3();
const _rayOriginWorld = new THREE.Vector3();
const _rayDirLocal = new THREE.Vector3();
const _rayDirWorld = new THREE.Vector3();
const _hitLocal = new THREE.Vector3();
const _hitNormalWorld = new THREE.Vector3();
const _hitNormalLocal = new THREE.Vector3();
const _normalMatWorld = new THREE.Matrix3();
const _normalMatInv = new THREE.Matrix3();
const _invCosmeticsMat = new THREE.Matrix4();
const _hitsBuf: THREE.Intersection[] = [];

export function collectCarSurfaceMeshes(
  root: THREE.Object3D | null | undefined,
  excludeRoots?: ReadonlySet<THREE.Object3D>
): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  if (!root) return out;
  const visit = (obj: THREE.Object3D) => {
    if (!obj.visible) return;
    if (excludeRoots && excludeRoots.has(obj)) return;
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && mesh.geometry.attributes.position) {
        out.push(mesh);
      }
    }
    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      visit(children[i]);
    }
  };
  visit(root);
  return out;
}

function raycastLocal(
  meshes: THREE.Mesh[],
  cosmeticsWorld: THREE.Matrix4,
  invCosmeticsWorld: THREE.Matrix4,
  normalMatWorld: THREE.Matrix3,
  normalMatInv: THREE.Matrix3,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number
): { x: number; y: number; z: number; nx: number; ny: number; nz: number } | null {
  _rayOriginLocal.set(ox, oy, oz);
  _rayOriginWorld.copy(_rayOriginLocal).applyMatrix4(cosmeticsWorld);
  _rayDirLocal.set(dx, dy, dz);
  _rayDirWorld.copy(_rayDirLocal).applyMatrix3(normalMatWorld).normalize();

  _raycaster.set(_rayOriginWorld, _rayDirWorld);
  _raycaster.near = 0.001;
  _raycaster.far = maxDist * cosmeticsWorld.getMaxScaleOnAxis();
  _hitsBuf.length = 0;
  _raycaster.intersectObjects(meshes, false, _hitsBuf);
  if (_hitsBuf.length === 0) return null;

  const hit = _hitsBuf[0];
  _hitLocal.copy(hit.point).applyMatrix4(invCosmeticsWorld);
  let nx = -dx;
  let ny = -dy;
  let nz = -dz;
  if (hit.face) {
    _hitNormalWorld
      .copy(hit.face.normal)
      .transformDirection(hit.object.matrixWorld);
    _hitNormalLocal.copy(_hitNormalWorld).applyMatrix3(normalMatInv).normalize();
    if (_hitNormalLocal.x * dx + _hitNormalLocal.y * dy + _hitNormalLocal.z * dz > 0) {
      _hitNormalLocal.negate();
    }
    nx = _hitNormalLocal.x;
    ny = _hitNormalLocal.y;
    nz = _hitNormalLocal.z;
  }
  return { x: _hitLocal.x, y: _hitLocal.y, z: _hitLocal.z, nx, ny, nz };
}

export interface ComputedTopperMount {
  y: number;
  z: number;
  pitch: number;
  scale: number;
}

const topperMountCache = new Map<string, ComputedTopperMount>();

/**
 * Computes & caches the exact flush roof mount for a given (car model, procedural/GLB, topper style).
 * Probes the active car body mesh across the topper's actual footprint so no hat clips into the roof
 * or floats above it.
 */
export function computeExactTopperMount(params: {
  cacheKey: string;
  modelId: CarModelId;
  topperStyle: TopperStyleId;
  baseRoofY: number;
  baseRoofZ: number;
  widthScale: number;
  surfaceMeshes: THREE.Mesh[];
  cosmeticsWorldMatrix: THREE.Matrix4;
}): ComputedTopperMount {
  const {
    cacheKey,
    modelId,
    topperStyle,
    baseRoofY,
    baseRoofZ,
    widthScale,
    surfaceMeshes,
    cosmeticsWorldMatrix,
  } = params;

  const carSpec = CAR_TOPPER_MOUNTS[modelId];
  const hatSpec = topperStyle !== 'none' ? TOPPER_MOUNT_PROFILES[topperStyle] : null;
  const fullKey = `${cacheKey}_${topperStyle}`;
  const cached = topperMountCache.get(fullKey);
  if (cached) return cached;

  const scale =
    carSpec.scaleMul *
    (hatSpec ? hatSpec.scaleMul : 1) *
    THREE.MathUtils.clamp(widthScale, 0.90, 1.12);
  const targetZ = baseRoofZ + carSpec.zOffset + (hatSpec ? hatSpec.zOffset : 0);

  if (surfaceMeshes.length === 0 || !hatSpec) {
    return {
      y: Math.max(0.65, baseRoofY + carSpec.yLift + (hatSpec?.yOffset ?? 0)),
      z: targetZ,
      pitch: carSpec.pitch + (hatSpec?.pitch ?? 0),
      scale,
    };
  }

  _invCosmeticsMat.copy(cosmeticsWorldMatrix).invert();
  _normalMatWorld.setFromMatrix4(cosmeticsWorldMatrix);
  _normalMatInv.setFromMatrix4(_invCosmeticsMat);

  // Sample a 3x3 grid over the hat's actual scaled footprint on the car roof
  const fx = Math.min(0.58, hatSpec.footprintX * scale * 0.85);
  const fz = Math.min(0.56, hatSpec.footprintZ * scale * 0.85);
  const xOffs = [0, -fx, fx, -fx * 0.5, fx * 0.5];
  const zOffs = [0, -fz, fz];

  let maxHitY = -Infinity;
  let centerHitY: number | null = null;
  let frontHitY: number | null = null;
  let rearHitY: number | null = null;

  // Reject spurious hits from towering masts/sails/spoilers above cabin or below chassis
  const ceilingY =
    modelId === 'pirate_galleon_vip'
      ? 2.45
      : modelId === 'techno_buggy_vip'
        ? 2.25
        : Math.max(4.8, baseRoofY + 1.8);
  const minValidY = Math.max(0.40, Math.min(baseRoofY, 1.8) - 0.65);

  for (let zi = 0; zi < zOffs.length; zi++) {
    const z = targetZ + zOffs[zi];
    for (let xi = 0; xi < xOffs.length; xi++) {
      const x = xOffs[xi];
      const hit = raycastLocal(
        surfaceMeshes,
        cosmeticsWorldMatrix,
        _invCosmeticsMat,
        _normalMatWorld,
        _normalMatInv,
        x,
        ceilingY,
        z,
        0,
        -1,
        0,
        ceilingY - minValidY + 0.4
      );
      if (!hit || hit.y < minValidY) continue;
      if (hit.y > maxHitY) maxHitY = hit.y;
      if (xi === 0 && zi === 0) centerHitY = hit.y;
      if (xi === 0 && zi === 2) frontHitY = hit.y;
      if (xi === 0 && zi === 1) rearHitY = hit.y;
    }
  }

  // If the primary targetZ missed (e.g., unusual GLB cabin offset), sweep Z along centerline
  if (!Number.isFinite(maxHitY)) {
    let bestZ = targetZ;
    for (let sz = -0.9; sz <= 0.7; sz += 0.16) {
      const hit = raycastLocal(
        surfaceMeshes,
        cosmeticsWorldMatrix,
        _invCosmeticsMat,
        _normalMatWorld,
        _normalMatInv,
        0,
        ceilingY,
        sz,
        0,
        -1,
        0,
        ceilingY
      );
      if (hit && hit.y > maxHitY) {
        maxHitY = hit.y;
        bestZ = sz;
      }
    }
    if (Number.isFinite(maxHitY)) {
      const res: ComputedTopperMount = {
        y: maxHitY + carSpec.yLift + hatSpec.yOffset,
        z: bestZ,
        pitch: carSpec.pitch + hatSpec.pitch,
        scale,
      };
      topperMountCache.set(fullKey, res);
      return res;
    }
    return {
      y: Math.max(0.65, baseRoofY + carSpec.yLift + hatSpec.yOffset),
      z: targetZ,
      pitch: carSpec.pitch + hatSpec.pitch,
      scale,
    };
  }

  // Compute subtle roof pitch so hats sit naturally along slightly sloped roofs
  let slopePitch = 0;
  if (frontHitY !== null && rearHitY !== null && fz > 0.04) {
    const dy = frontHitY - rearHitY;
    // In Three.js right-handed space (+Z forward, +Y up), +rotation.x tilts +Z DOWN
    slopePitch = THREE.MathUtils.clamp(-Math.atan2(dy, fz * 2) * 0.55, -0.14, 0.14);
  }

  // Anchor to the highest roof contact point inside the hat's footprint (or slightly cushioned
  // when a tall curved center crown rises modestly above front/rear) so the hat NEVER sinks inside!
  const anchorY =
    centerHitY !== null ? Math.max(centerHitY, maxHitY - 0.008) : maxHitY;

  const result: ComputedTopperMount = {
    y: anchorY + carSpec.yLift + hatSpec.yOffset,
    z: targetZ,
    pitch: carSpec.pitch + hatSpec.pitch + slopePitch,
    scale,
  };
  topperMountCache.set(fullKey, result);
  return result;
}

export interface ComputedAntennaMount {
  x: number;
  y: number;
  z: number;
}

const antennaMountCache = new Map<string, ComputedAntennaMount>();

/**
 * Probes the active car's real rear deck/chassis meshes so antennas/flags never float
 * beside open-wheel buggies, convertibles, aircraft, or pirate ships.
 */
export function computeExactAntennaMount(params: {
  cacheKey: string;
  baseX: number;
  baseY: number;
  baseZ: number;
  surfaceMeshes: THREE.Mesh[];
  cosmeticsWorldMatrix: THREE.Matrix4;
}): ComputedAntennaMount {
  const { cacheKey, baseX, baseY, baseZ, surfaceMeshes, cosmeticsWorldMatrix } = params;
  const cached = antennaMountCache.get(cacheKey);
  if (cached) return cached;
  if (surfaceMeshes.length === 0) {
    return { x: baseX, y: baseY, z: baseZ };
  }

  _invCosmeticsMat.copy(cosmeticsWorldMatrix).invert();
  _normalMatWorld.setFromMatrix4(cosmeticsWorldMatrix);
  _normalMatInv.setFromMatrix4(_invCosmeticsMat);

  const ceilingY = 3.2;
  const minHitY = 0.28;
  const probes: Array<[number, number]> = [
    [baseX, baseZ],
    [baseX * 0.84, baseZ + 0.16],
    [baseX * 0.68, baseZ + 0.28],
    [baseX * 0.52, baseZ + 0.42],
    [baseX * 0.36, baseZ + 0.56],
    [baseX * 0.88, baseZ + 0.42],
    [baseX * 0.68, baseZ + 0.68],
  ];

  for (let i = 0; i < probes.length; i++) {
    const [px, pz] = probes[i];
    const hit = raycastLocal(
      surfaceMeshes,
      cosmeticsWorldMatrix,
      _invCosmeticsMat,
      _normalMatWorld,
      _normalMatInv,
      px,
      ceilingY,
      pz,
      0,
      -1,
      0,
      ceilingY - minHitY
    );
    if (hit && hit.y >= minHitY && hit.y <= 2.45) {
      const res: ComputedAntennaMount = {
        x: px,
        y: hit.y - 0.015,
        z: pz,
      };
      antennaMountCache.set(cacheKey, res);
      return res;
    }
  }

  return { x: baseX, y: baseY, z: baseZ };
}

export interface TrimAnchorWheelSpec {
  frontX: number;
  frontY: number;
  frontZ: number;
  frontR: number;
  rearX: number;
  rearY: number;
  rearZ: number;
  rearR: number;
}

export interface TrimAnchorInput {
  cacheKey: string;
  modelId: CarModelId;
  noseZ: number;
  tailZ: number;
  midZ: number;
  widthScale: number;
  sillY: number;
  deckY: number;
  roofY: number;
  roofZ: number;
  hoodY: number;
  hoodZ: number;
  hoodPitch: number;
  wingZ: number;
  wingSpanScale: number;
  wingHeightScale: number;
  hasRoof: boolean;
  hasHood: boolean;
  openWheel: boolean;
  wheels: TrimAnchorWheelSpec;
  surfaceMeshes?: THREE.Mesh[];
  trimWorldMatrix?: THREE.Matrix4;
}

export interface ComputedTrimAnchors {
  frontY: number;
  frontZ: number;
  frontWidthScale: number;
  sideX: number;
  sideY: number;
  sideMidZ: number;
  sideZScale: number;
  rearY: number;
  rearZ: number;
  rearWidthScale: number;
  wingY: number;
  wingZ: number;
  wingPitch: number;
  wingSpanScale: number;
  wingHeightScale: number;
  roofY: number;
  roofZ: number;
  roofPitch: number;
  hoodY: number;
  hoodZ: number;
  hoodPitch: number;
  archShowFront: boolean;
  archFrontX: number;
  archFrontY: number;
  archFrontZ: number;
  archFrontScale: number;
  archShowRear: boolean;
  archRearX: number;
  archRearY: number;
  archRearZ: number;
  archRearScale: number;
}

const trimAnchorCache = new Map<string, ComputedTrimAnchors>();

/**
 * Computes and caches raycast-calibrated 3D trim kit anchors directly on each car's real body
 * surfaces (both GLB and procedural models) so splitters, skirts, diffusers, wings, scoops,
 * hood louvers, and wheel arches sit flush without floating or misaligning on any of the 34 cars.
 */
export function computeExactTrimAnchors(input: TrimAnchorInput): ComputedTrimAnchors {
  const cached = trimAnchorCache.get(input.cacheKey);
  if (cached) return cached;

  const { wheels } = input;
  const doorZMin = wheels.rearZ + wheels.rearR + 0.05;
  const doorZMax = wheels.frontZ - wheels.frontR - 0.05;
  const hasDoorSpan = doorZMax - doorZMin >= 0.48;
  const fallbackSideMidZ = hasDoorSpan ? (doorZMin + doorZMax) * 0.5 : input.midZ;
  const fallbackSideZScale = hasDoorSpan
    ? THREE.MathUtils.clamp((doorZMax - doorZMin) / 2.18, 0.48, 1.18)
    : THREE.MathUtils.clamp((input.noseZ - input.tailZ) / 4.25, 0.65, 1.15);

  const fallback: ComputedTrimAnchors = {
    frontY: input.sillY,
    frontZ: input.noseZ,
    frontWidthScale: input.widthScale,
    sideX: THREE.MathUtils.clamp(input.widthScale * 0.99, 0.62, 1.24),
    sideY: input.sillY,
    sideMidZ: fallbackSideMidZ,
    sideZScale: fallbackSideZScale,
    rearY: input.sillY,
    rearZ: input.tailZ,
    rearWidthScale: input.widthScale,
    wingY: input.deckY,
    wingZ: input.wingZ,
    wingPitch: 0,
    wingSpanScale: input.wingSpanScale,
    wingHeightScale: input.wingHeightScale,
    roofY: input.roofY,
    roofZ: input.roofZ,
    roofPitch: 0,
    hoodY: input.hoodY,
    hoodZ: input.hoodZ,
    hoodPitch: input.hoodPitch,
    archShowFront: !input.openWheel,
    archFrontX: wheels.frontX,
    archFrontY: wheels.frontY,
    archFrontZ: wheels.frontZ,
    archFrontScale: (wheels.frontR + 0.02) / 0.47,
    archShowRear: !input.openWheel,
    archRearX: wheels.rearX,
    archRearY: wheels.rearY,
    archRearZ: wheels.rearZ,
    archRearScale: (wheels.rearR + 0.02) / 0.47,
  };

  const meshes = input.surfaceMeshes;
  const worldMat = input.trimWorldMatrix;
  if (!meshes || meshes.length === 0 || !worldMat) {
    return fallback;
  }

  _invCosmeticsMat.copy(worldMat).invert();
  _normalMatWorld.setFromMatrix4(worldMat);
  _normalMatInv.setFromMatrix4(_invCosmeticsMat);

  const carMountSpec = CAR_TOPPER_MOUNTS[input.modelId];

  // 1. Front Bumper Chin & Width
  let probedFrontZ = input.noseZ;
  let maxNoseZ = -Infinity;
  const frontScanZ = input.noseZ + 0.75;
  for (const x of [-0.34 * input.widthScale, 0, 0.34 * input.widthScale]) {
    for (const y of [input.sillY + 0.08, input.sillY + 0.22, input.sillY + 0.38]) {
      const hit = raycastLocal(
        meshes,
        worldMat,
        _invCosmeticsMat,
        _normalMatWorld,
        _normalMatInv,
        x,
        y,
        frontScanZ,
        0,
        0,
        -1,
        1.65
      );
      if (hit && hit.z > maxNoseZ && hit.z < input.noseZ + 0.55) {
        maxNoseZ = hit.z;
      }
    }
  }
  if (Number.isFinite(maxNoseZ)) {
    probedFrontZ = maxNoseZ;
  }

  let frontMinY = Infinity;
  for (const x of [-0.36 * input.widthScale, 0, 0.36 * input.widthScale]) {
    const hit = raycastLocal(
      meshes,
      worldMat,
      _invCosmeticsMat,
      _normalMatWorld,
      _normalMatInv,
      x,
      0.01,
      probedFrontZ - 0.16,
      0,
      1,
      0,
      0.85
    );
    if (hit && hit.y >= 0.08 && hit.y < input.sillY + 0.36 && hit.y < frontMinY) {
      frontMinY = hit.y;
    }
  }
  const frontY = Number.isFinite(frontMinY)
    ? THREE.MathUtils.clamp(frontMinY - 0.012, 0.10, input.sillY + 0.24)
    : input.sillY;
  const frontZ = probedFrontZ - 0.05;

  let frontHalfW = 0;
  let frontWCount = 0;
  for (const side of [-1, 1] as const) {
    const hit = raycastLocal(
      meshes,
      worldMat,
      _invCosmeticsMat,
      _normalMatWorld,
      _normalMatInv,
      side * 1.65,
      frontY + 0.16,
      probedFrontZ - 0.24,
      -side,
      0,
      0,
      1.55
    );
    if (hit && Math.abs(hit.x) > 0.35 && Math.abs(hit.x) < 1.45) {
      frontHalfW += Math.abs(hit.x);
      frontWCount++;
    }
  }
  const frontWidthScale =
    frontWCount > 0
      ? THREE.MathUtils.clamp((frontHalfW / frontWCount) / 0.96, 0.70, 1.18)
      : input.widthScale;

  // 2. Side Skirts (strictly between wheel wells, flush with rocker edge & sill bottom)
  const doorSpan = Math.max(0.60, doorZMax - doorZMin);
  const zStations = hasDoorSpan
    ? [doorZMin + doorSpan * 0.18, fallbackSideMidZ, doorZMax - doorSpan * 0.18]
    : [input.midZ - 0.25, input.midZ, input.midZ + 0.25];
  let rockerSumX = 0;
  let rockerCount = 0;
  let sillMinY = Infinity;
  for (const sz of zStations) {
    for (const side of [-1, 1] as const) {
      for (const py of [input.sillY + 0.08, input.sillY + 0.20]) {
        const hit = raycastLocal(
          meshes,
          worldMat,
          _invCosmeticsMat,
          _normalMatWorld,
          _normalMatInv,
          side * 1.65,
          py,
          sz,
          -side,
          0,
          0,
          1.45
        );
        if (hit && Math.abs(hit.x) > 0.42 && Math.abs(hit.x) < 1.38) {
          rockerSumX += Math.abs(hit.x);
          rockerCount++;
        }
      }
    }
    const lowHit = raycastLocal(
      meshes,
      worldMat,
      _invCosmeticsMat,
      _normalMatWorld,
      _normalMatInv,
      0.52 * input.widthScale,
      0.01,
      sz,
      0,
      1,
      0,
      0.75
    );
    if (lowHit && lowHit.y >= 0.08 && lowHit.y < input.sillY + 0.32 && lowHit.y < sillMinY) {
      sillMinY = lowHit.y;
    }
  }
  const sideX =
    rockerCount > 0
      ? THREE.MathUtils.clamp(rockerSumX / rockerCount + 0.015, 0.56, 1.24)
      : fallback.sideX;
  const sideY = Number.isFinite(sillMinY)
    ? THREE.MathUtils.clamp(sillMinY - 0.008, 0.10, input.sillY + 0.22)
    : input.sillY;

  // 3. Rear Diffuser (flush with rear valance bottom & tail face)
  let probedTailZ = input.tailZ;
  let minTailZ = Infinity;
  const rearScanZ = input.tailZ - 0.75;
  for (const x of [-0.34 * input.widthScale, 0, 0.34 * input.widthScale]) {
    for (const y of [input.sillY + 0.08, input.sillY + 0.22, input.sillY + 0.38]) {
      const hit = raycastLocal(
        meshes,
        worldMat,
        _invCosmeticsMat,
        _normalMatWorld,
        _normalMatInv,
        x,
        y,
        rearScanZ,
        0,
        0,
        1,
        1.65
      );
      if (hit && hit.z < minTailZ && hit.z > input.tailZ - 0.55) {
        minTailZ = hit.z;
      }
    }
  }
  if (Number.isFinite(minTailZ)) {
    probedTailZ = minTailZ;
  }

  let rearMinY = Infinity;
  for (const x of [-0.36 * input.widthScale, 0, 0.36 * input.widthScale]) {
    const hit = raycastLocal(
      meshes,
      worldMat,
      _invCosmeticsMat,
      _normalMatWorld,
      _normalMatInv,
      x,
      0.01,
      probedTailZ + 0.18,
      0,
      1,
      0,
      0.92
    );
    if (hit && hit.y >= 0.08 && hit.y < input.sillY + 0.42 && hit.y < rearMinY) {
      rearMinY = hit.y;
    }
  }
  const rearY = Number.isFinite(rearMinY)
    ? THREE.MathUtils.clamp(rearMinY - 0.012, 0.11, input.sillY + 0.28)
    : input.sillY;
  const rearZ = probedTailZ + 0.02;

  let rearHalfW = 0;
  let rearWCount = 0;
  for (const side of [-1, 1] as const) {
    const hit = raycastLocal(
      meshes,
      worldMat,
      _invCosmeticsMat,
      _normalMatWorld,
      _normalMatInv,
      side * 1.65,
      rearY + 0.18,
      probedTailZ + 0.28,
      -side,
      0,
      0,
      1.55
    );
    if (hit && Math.abs(hit.x) > 0.35 && Math.abs(hit.x) < 1.45) {
      rearHalfW += Math.abs(hit.x);
      rearWCount++;
    }
  }
  const rearWidthScale =
    rearWCount > 0
      ? THREE.MathUtils.clamp((rearHalfW / rearWCount) / 0.96, 0.72, 1.18)
      : input.widthScale;

  // 4. Rear Wing (pylon feet anchored cleanly into rear decklid at z = wingZ + 0.10)
  const wingSpanScale = THREE.MathUtils.clamp(
    Math.min(input.wingSpanScale, rearWidthScale * 1.06),
    0.72,
    1.08
  );
  let bestWingZ = Math.max(probedTailZ + 0.08, input.wingZ);
  let wingY = input.deckY;
  let wingPitch = 0;
  const pylonX = 0.56 * wingSpanScale;
  const probeDeckAtZ = (probeZ: number): { avgY: number; slope: number } | null => {
    const hitsY: number[] = [];
    let fY = 0;
    let fCount = 0;
    let rY = 0;
    let rCount = 0;
    const scanTopY = Math.max(input.roofY + 0.6, input.deckY + 1.1);
    for (const px of [-pylonX, 0, pylonX]) {
      const cHit = raycastLocal(
        meshes,
        worldMat,
        _invCosmeticsMat,
        _normalMatWorld,
        _normalMatInv,
        px,
        scanTopY,
        probeZ + 0.10,
        0,
        -1,
        0,
        scanTopY - 0.12
      );
      if (cHit && cHit.y > input.sillY + 0.18) hitsY.push(cHit.y);
      const fHit = raycastLocal(
        meshes,
        worldMat,
        _invCosmeticsMat,
        _normalMatWorld,
        _normalMatInv,
        px,
        scanTopY,
        probeZ + 0.22,
        0,
        -1,
        0,
        scanTopY - 0.12
      );
      if (fHit && fHit.y > input.sillY + 0.18) {
        fY += fHit.y;
        fCount++;
      }
      const rHit = raycastLocal(
        meshes,
        worldMat,
        _invCosmeticsMat,
        _normalMatWorld,
        _normalMatInv,
        px,
        scanTopY,
        probeZ - 0.02,
        0,
        -1,
        0,
        scanTopY - 0.12
      );
      if (rHit && rHit.y > input.sillY + 0.18) {
        rY += rHit.y;
        rCount++;
      }
    }
    if (hitsY.length === 0) return null;
    const minDeckY = Math.min(...hitsY);
    const slope =
      fCount > 0 && rCount > 0
        ? THREE.MathUtils.clamp(-Math.atan2(fY / fCount - rY / rCount, 0.24) * 0.32, -0.09, 0.09)
        : 0;
    return { avgY: minDeckY, slope };
  };

  let deckProbe = probeDeckAtZ(bestWingZ);
  if (!deckProbe) {
    for (let zOff = 0.12; zOff <= 0.72; zOff += 0.12) {
      const candidateZ = probedTailZ + 0.12 + zOff;
      deckProbe = probeDeckAtZ(candidateZ);
      if (deckProbe) {
        bestWingZ = candidateZ - 0.10;
        break;
      }
    }
  }
  if (deckProbe) {
    wingY = THREE.MathUtils.clamp(deckProbe.avgY - 0.015, input.sillY + 0.20, input.roofY + 0.10);
    wingPitch = deckProbe.slope;
  }

  // 5. Roof Scoop (carbon_aero)
  let roofY = input.roofY;
  const roofZ = input.roofZ + carMountSpec.zOffset;
  let roofPitch = 0;
  if (input.hasRoof) {
    const roofCeilY = Math.max(3.6, input.roofY + 1.8);
    const rC = raycastLocal(meshes, worldMat, _invCosmeticsMat, _normalMatWorld, _normalMatInv, 0, roofCeilY, roofZ, 0, -1, 0, roofCeilY - 0.25);
    const rF = raycastLocal(meshes, worldMat, _invCosmeticsMat, _normalMatWorld, _normalMatInv, 0, roofCeilY, roofZ + 0.20, 0, -1, 0, roofCeilY - 0.25);
    const rR = raycastLocal(meshes, worldMat, _invCosmeticsMat, _normalMatWorld, _normalMatInv, 0, roofCeilY, roofZ - 0.20, 0, -1, 0, roofCeilY - 0.25);
    if (rC && rC.y > 0.45) {
      roofY = rC.y - 0.010;
      if (rF && rR) {
        roofPitch = THREE.MathUtils.clamp(-Math.atan2(rF.y - rR.y, 0.40) * 0.65, -0.18, 0.18);
      }
    }
  }

  // 6. Hood Louvers (gt_wide)
  const hoodZ = Math.min(input.hoodZ, probedFrontZ - 0.34);
  let hoodY = input.hoodY;
  let hoodPitch = input.hoodPitch;
  if (input.hasHood) {
    const hoodCeilY = Math.max(input.roofY + 0.2, input.hoodY + 0.9);
    let sumC = 0;
    let cntC = 0;
    let sumF = 0;
    let cntF = 0;
    let sumR = 0;
    let cntR = 0;
    const louverX = Math.min(0.40, 0.38 * frontWidthScale);
    for (const lx of [-louverX, louverX]) {
      const hC = raycastLocal(meshes, worldMat, _invCosmeticsMat, _normalMatWorld, _normalMatInv, lx, hoodCeilY, hoodZ, 0, -1, 0, hoodCeilY - 0.15);
      if (hC && hC.y > frontY + 0.08 && hC.y < roofY - 0.04) {
        sumC += hC.y;
        cntC++;
      }
      const hF = raycastLocal(meshes, worldMat, _invCosmeticsMat, _normalMatWorld, _normalMatInv, lx, hoodCeilY, hoodZ + 0.14, 0, -1, 0, hoodCeilY - 0.15);
      if (hF && hF.y > frontY + 0.06 && hF.y < roofY - 0.04) {
        sumF += hF.y;
        cntF++;
      }
      const hR = raycastLocal(meshes, worldMat, _invCosmeticsMat, _normalMatWorld, _normalMatInv, lx, hoodCeilY, hoodZ - 0.14, 0, -1, 0, hoodCeilY - 0.15);
      if (hR && hR.y > frontY + 0.08 && hR.y < roofY - 0.02) {
        sumR += hR.y;
        cntR++;
      }
    }
    if (cntC > 0) {
      hoodY = sumC / cntC - 0.008;
      if (cntF > 0 && cntR > 0) {
        hoodPitch = THREE.MathUtils.clamp(-Math.atan2(sumF / cntF - sumR / cntR, 0.28), -0.34, 0.10);
      }
    }
  }

  // 7. Wheel Arches (calibrated to real wheel center/radius + lateral fender lip)
  const probeArchAxle = (
    wheelX: number,
    wheelY: number,
    wheelZ: number,
    wheelR: number
  ): { show: boolean; x: number; y: number; z: number; scale: number } => {
    if (input.openWheel) {
      return { show: false, x: wheelX, y: wheelY, z: wheelZ, scale: (wheelR + 0.025) / 0.47 };
    }
    const scale = THREE.MathUtils.clamp((wheelR + 0.025) / 0.47, 0.68, 1.38);
    const probeY = wheelY + wheelR * 0.72;
    let fenderSumX = 0;
    let fenderCnt = 0;
    for (const side of [-1, 1] as const) {
      for (const dz of [-0.14, 0, 0.14]) {
        const hit = raycastLocal(
          meshes,
          worldMat,
          _invCosmeticsMat,
          _normalMatWorld,
          _normalMatInv,
          side * (wheelX + 0.55),
          probeY,
          wheelZ + dz,
          -side,
          0,
          0,
          wheelX + 0.45
        );
        if (hit && Math.abs(hit.x) > 0.38) {
          fenderSumX += Math.abs(hit.x);
          fenderCnt++;
        }
      }
    }
    if (fenderCnt === 0) {
      return { show: false, x: wheelX, y: wheelY, z: wheelZ, scale };
    }
    const meanFenderX = fenderSumX / fenderCnt;
    // If wheel sticks far outside body fender (exposed open-wheel axle like Octane front), hide floating arch
    if (wheelX - meanFenderX > 0.34) {
      return { show: false, x: wheelX, y: wheelY, z: wheelZ, scale };
    }
    const archX = THREE.MathUtils.clamp(Math.max(meanFenderX + 0.008, wheelX - 0.04), 0.54, 1.38);
    return {
      show: true,
      x: archX,
      y: wheelY,
      z: wheelZ,
      scale,
    };
  };

  const frontArch = probeArchAxle(wheels.frontX, wheels.frontY, wheels.frontZ, wheels.frontR);
  const rearArch = probeArchAxle(wheels.rearX, wheels.rearY, wheels.rearZ, wheels.rearR);

  const computed: ComputedTrimAnchors = {
    frontY,
    frontZ,
    frontWidthScale,
    sideX,
    sideY,
    sideMidZ: fallbackSideMidZ,
    sideZScale: fallbackSideZScale,
    rearY,
    rearZ,
    rearWidthScale,
    wingY,
    wingZ: bestWingZ,
    wingPitch,
    wingSpanScale,
    wingHeightScale: input.wingHeightScale,
    roofY,
    roofZ,
    roofPitch,
    hoodY,
    hoodZ,
    hoodPitch,
    archShowFront: frontArch.show,
    archFrontX: frontArch.x,
    archFrontY: frontArch.y,
    archFrontZ: frontArch.z,
    archFrontScale: frontArch.scale,
    archShowRear: rearArch.show,
    archRearX: rearArch.x,
    archRearY: rearArch.y,
    archRearZ: rearArch.z,
    archRearScale: rearArch.scale,
  };
  trimAnchorCache.set(input.cacheKey, computed);
  return computed;
}

export interface DecalFitSpec {
  cacheKey?: string;
  modelId: CarModelId;
  hasHood: boolean;
  hoodY: number;
  hoodZ: number;
  hoodPitch: number;
  hasRoof: boolean;
  roofY: number;
  roofZ: number;
  midZ: number;
  noseZ: number;
  tailZ: number;
  skirtX: number;
  sillY: number;
  deckY: number;
  widthScale: number;
  skirtZScale: number;
  frontWheelZ: number;
  frontWheelR: number;
  rearWheelZ: number;
  rearWheelR: number;
  openWheel?: boolean;
  surfaceMeshes?: THREE.Mesh[];
  cosmeticsWorldMatrix?: THREE.Matrix4;
}

export interface CarDecalSystem {
  root: THREE.Group;
  hoodMesh: THREE.Mesh;
  roofMesh: THREE.Mesh;
  sideLeftMesh: THREE.Mesh;
  sideRightMesh: THREE.Mesh;
  setDecal: (style: DecalStyleId, colorHex: string) => void;
  fitToAnchor: (spec: DecalFitSpec) => void;
}

interface CachedDecalGrid {
  visible: boolean;
  positions: Float32Array;
}

interface CachedDecalSurfaces {
  hood: CachedDecalGrid;
  roof: CachedDecalGrid;
  sideLeft: CachedDecalGrid;
  sideRight: CachedDecalGrid;
}

const decalSurfaceCache = new Map<string, CachedDecalSurfaces>();

const HOOD_SEGS_X = 8;
const HOOD_SEGS_Z = 6;
const ROOF_SEGS_X = 8;
const ROOF_SEGS_Z = 6;
const SIDE_SEGS_Z = 8;
const SIDE_SEGS_Y = 4;

/**
 * Projects a rectangular (cols x rows) grid down (-Y) onto the car's actual top body surface,
 * offsets each vertex slightly outward along the surface normal so it hugs curved hoods & roofs
 * with zero Z-fighting and zero floating edges.
 */
function bakeTopDecalGrid(
  segsX: number,
  segsZ: number,
  width: number,
  length: number,
  centerZ: number,
  expectedY: number,
  minY: number,
  maxY: number,
  normalOffset: number,
  meshes: THREE.Mesh[],
  cosmeticsWorld: THREE.Matrix4,
  invCosmeticsWorld: THREE.Matrix4,
  normalMatWorld: THREE.Matrix3,
  normalMatInv: THREE.Matrix3
): CachedDecalGrid {
  const cols = segsX + 1;
  const rows = segsZ + 1;
  const count = cols * rows;
  const out = new Float32Array(count * 3);
  const valid = new Uint8Array(count);
  const rayTopY = Math.max(3.6, maxY + 1.4);
  const rayDist = rayTopY - Math.max(0.1, minY - 0.35);

  let validCount = 0;
  let sumY = 0;

  // PlaneGeometry(w, l, segsX, segsZ) rotated -PI/2 around X:
  // row r = 0..segsZ maps z from -l/2 (rear) to +l/2 (front)
  // col c = 0..segsX maps x from -w/2 to +w/2
  for (let r = 0; r < rows; r++) {
    const vz = r / segsZ; // 0 = rear, 1 = front
    const lz = centerZ + (vz - 0.5) * length;
    for (let c = 0; c < cols; c++) {
      const ux = c / segsX;
      const lx = (ux - 0.5) * width;
      const idx = r * cols + c;

      const hit = raycastLocal(
        meshes,
        cosmeticsWorld,
        invCosmeticsWorld,
        normalMatWorld,
        normalMatInv,
        lx,
        rayTopY,
        lz,
        0,
        -1,
        0,
        rayDist
      );
      if (hit && hit.y >= minY && hit.y <= maxY && hit.ny >= 0.32) {
        out[idx * 3] = hit.x + hit.nx * normalOffset;
        out[idx * 3 + 1] = hit.y + Math.max(0.012, hit.ny * normalOffset);
        out[idx * 3 + 2] = hit.z + hit.nz * normalOffset;
        valid[idx] = 1;
        validCount++;
        sumY += hit.y;
      } else {
        out[idx * 3] = lx;
        out[idx * 3 + 1] = expectedY + normalOffset;
        out[idx * 3 + 2] = lz;
      }
    }
  }

  if (validCount < Math.max(6, Math.floor(count * 0.25))) {
    return { visible: false, positions: out };
  }

  // Smoothly fill any missed border vertices from nearest valid hit (pulled slightly inward so
  // the decal never overhangs off the edge of a curved hood or narrow roof!).
  const avgY = sumY / validCount;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (valid[idx]) continue;
      let bestDist = Infinity;
      let bestIdx = -1;
      for (let rr = 0; rr < rows; rr++) {
        for (let cc = 0; cc < cols; cc++) {
          const nIdx = rr * cols + cc;
          if (!valid[nIdx]) continue;
          const d = (rr - r) * (rr - r) + (cc - c) * (cc - c);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = nIdx;
          }
        }
      }
      if (bestIdx >= 0) {
        out[idx * 3] = out[bestIdx * 3];
        out[idx * 3 + 1] = out[bestIdx * 3 + 1] - 0.004;
        out[idx * 3 + 2] = out[bestIdx * 3 + 2];
      } else {
        out[idx * 3 + 1] = avgY + normalOffset;
      }
    }
  }

  return { visible: true, positions: out };
}

/**
 * Projects a side-door decal grid inward (±X -> 0) onto the actual sculpted door panel
 * strictly between the front and rear wheel arches.
 */
function bakeSideDecalGrid(
  sideSign: 1 | -1,
  segsZ: number,
  segsY: number,
  zMin: number,
  zMax: number,
  yMin: number,
  yMax: number,
  fallbackX: number,
  normalOffset: number,
  meshes: THREE.Mesh[],
  cosmeticsWorld: THREE.Matrix4,
  invCosmeticsWorld: THREE.Matrix4,
  normalMatWorld: THREE.Matrix3,
  normalMatInv: THREE.Matrix3
): CachedDecalGrid {
  const cols = segsZ + 1;
  const rows = segsY + 1;
  const count = cols * rows;
  const out = new Float32Array(count * 3);
  const valid = new Uint8Array(count);
  const startX = sideSign * Math.max(2.2, Math.abs(fallbackX) + 1.2);
  const dirX = -sideSign;
  const maxDist = Math.abs(startX) - 0.18;

  let validCount = 0;

  // Match PlaneGeometry(width, height, segsZ, segsY) UV orientation:
  // row r = 0 is TOP (yMax), row r = segsY is BOTTOM (yMin)
  // For +X left side (rotated +PI/2 around Y): col 0 is +Z (front), col segsZ is -Z (rear)
  // For -X right side (rotated -PI/2 around Y): col 0 is -Z (rear), col segsZ is +Z (front)
  for (let r = 0; r < rows; r++) {
    const vy = 1 - r / segsY;
    const ly = THREE.MathUtils.lerp(yMin, yMax, vy);
    for (let c = 0; c < cols; c++) {
      const uc = c / segsZ;
      const lz = sideSign > 0
        ? THREE.MathUtils.lerp(zMax, zMin, uc)
        : THREE.MathUtils.lerp(zMin, zMax, uc);
      const idx = r * cols + c;

      const hit = raycastLocal(
        meshes,
        cosmeticsWorld,
        invCosmeticsWorld,
        normalMatWorld,
        normalMatInv,
        startX,
        ly,
        lz,
        dirX,
        0,
        0,
        maxDist
      );
      if (hit && hit.x * sideSign > 0.25 && hit.nx * sideSign >= 0.28) {
        out[idx * 3] = hit.x + sideSign * Math.max(0.014, Math.abs(hit.nx) * normalOffset);
        out[idx * 3 + 1] = hit.y + hit.ny * (normalOffset * 0.45);
        out[idx * 3 + 2] = hit.z + hit.nz * (normalOffset * 0.45);
        valid[idx] = 1;
        validCount++;
      } else {
        out[idx * 3] = sideSign * (Math.abs(fallbackX) + normalOffset);
        out[idx * 3 + 1] = ly;
        out[idx * 3 + 2] = lz;
      }
    }
  }

  if (validCount < Math.max(5, Math.floor(count * 0.25))) {
    return { visible: false, positions: out };
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (valid[idx]) continue;
      let bestDist = Infinity;
      let bestIdx = -1;
      for (let rr = 0; rr < rows; rr++) {
        for (let cc = 0; cc < cols; cc++) {
          const nIdx = rr * cols + cc;
          if (!valid[nIdx]) continue;
          const d = (rr - r) * (rr - r) + (cc - c) * (cc - c);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = nIdx;
          }
        }
      }
      if (bestIdx >= 0) {
        out[idx * 3] = out[bestIdx * 3] - sideSign * 0.004;
        out[idx * 3 + 1] = out[bestIdx * 3 + 1];
        out[idx * 3 + 2] = out[bestIdx * 3 + 2];
      }
    }
  }

  return { visible: true, positions: out };
}

function applyBakedGrid(mesh: THREE.Mesh, grid: CachedDecalGrid): void {
  mesh.visible = grid.visible;
  if (!grid.visible) return;
  mesh.position.set(0, 0, 0);
  mesh.rotation.set(0, 0, 0);
  mesh.scale.set(1, 1, 1);
  const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
  (posAttr.array as Float32Array).set(grid.positions);
  posAttr.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
}

/**
 * Team-color-proof procedural car decals (hood, roof, and left/right sides).
 * Shrink-wraps directly onto each car's actual 3D body surface (cached once per model)
 * with polygonOffset so decals hug curved hoods, crowned roofs, and sculpted doors
 * cleanly on BOTH Blue and Orange team cars!
 */
export function createCarDecalSystem(
  disposables: Array<{ dispose: () => void }>
): CarDecalSystem {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const root = new THREE.Group();
  root.visible = false;

  const mat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthTest: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      side: THREE.FrontSide,
    })
  );

  // Separate geometries so each panel's vertices conform cleanly to the active car chassis
  const hoodGeo = trackGeo(new THREE.PlaneGeometry(1.18, 1.05, HOOD_SEGS_X, HOOD_SEGS_Z));
  hoodGeo.rotateX(-Math.PI * 0.5);
  const hoodMesh = new THREE.Mesh(hoodGeo, mat);
  hoodMesh.renderOrder = 4;
  hoodMesh.castShadow = false;
  hoodMesh.receiveShadow = false;
  root.add(hoodMesh);

  const roofGeo = trackGeo(new THREE.PlaneGeometry(0.92, 0.86, ROOF_SEGS_X, ROOF_SEGS_Z));
  roofGeo.rotateX(-Math.PI * 0.5);
  const roofMesh = new THREE.Mesh(roofGeo, mat);
  roofMesh.renderOrder = 4;
  roofMesh.castShadow = false;
  roofMesh.receiveShadow = false;
  root.add(roofMesh);

  const sideLeftGeo = trackGeo(new THREE.PlaneGeometry(1.32, 0.40, SIDE_SEGS_Z, SIDE_SEGS_Y));
  sideLeftGeo.rotateY(Math.PI * 0.5);
  const sideLeftMesh = new THREE.Mesh(sideLeftGeo, mat);
  sideLeftMesh.renderOrder = 4;
  sideLeftMesh.castShadow = false;
  sideLeftMesh.receiveShadow = false;
  root.add(sideLeftMesh);

  const sideRightGeo = trackGeo(new THREE.PlaneGeometry(1.32, 0.40, SIDE_SEGS_Z, SIDE_SEGS_Y));
  sideRightGeo.rotateY(-Math.PI * 0.5);
  const sideRightMesh = new THREE.Mesh(sideRightGeo, mat);
  sideRightMesh.renderOrder = 4;
  sideRightMesh.castShadow = false;
  sideRightMesh.receiveShadow = false;
  root.add(sideRightMesh);

  let curStyle: DecalStyleId = 'none';
  let curColor = '#ffffff';
  let lastAppliedKey = '';

  const setDecal = (style: DecalStyleId, colorHex: string) => {
    const cleanStyle: DecalStyleId = style || 'none';
    const cleanColor = colorHex || '#ffffff';
    if (cleanStyle === curStyle && cleanColor === curColor) return;
    curStyle = cleanStyle;
    curColor = cleanColor;

    if (cleanStyle === 'none') {
      root.visible = false;
      hoodMesh.visible = false;
      roofMesh.visible = false;
      sideLeftMesh.visible = false;
      sideRightMesh.visible = false;
      mat.map = null;
      mat.needsUpdate = true;
      lastAppliedKey = '';
      return;
    }
    const tex = getDecalTexture(cleanStyle, cleanColor);
    if (!tex) {
      root.visible = false;
      hoodMesh.visible = false;
      roofMesh.visible = false;
      sideLeftMesh.visible = false;
      sideRightMesh.visible = false;
      mat.map = null;
      mat.needsUpdate = true;
      lastAppliedKey = '';
      return;
    }
    mat.map = tex;
    mat.needsUpdate = true;
    root.visible = true;
  };

  const fitToAnchor: CarDecalSystem['fitToAnchor'] = (spec) => {
    if (curStyle === 'none') {
      root.visible = false;
      return;
    }
    const meshes = spec.surfaceMeshes;
    const worldMat = spec.cosmeticsWorldMatrix;
    const cacheKey = spec.cacheKey || `${spec.modelId}_fallback`;

    if (meshes && meshes.length > 0 && worldMat) {
      let baked = decalSurfaceCache.get(cacheKey);
      if (!baked) {
        _invCosmeticsMat.copy(worldMat).invert();
        _normalMatWorld.setFromMatrix4(worldMat);
        _normalMatInv.setFromMatrix4(_invCosmeticsMat);

        const carSpec = CAR_TOPPER_MOUNTS[spec.modelId];
        const hoodW = 1.18 * spec.widthScale * (carSpec.hoodWidMul ?? 0.94);
        const hoodL = 1.02 * (carSpec.hoodLenMul ?? 0.96);
        // Clamp hood Z strictly inside nose so decal never hits windshield or shoots past bumper
        const maxHoodFront = spec.noseZ - 0.14;
        const hoodCenterZ = Math.min(spec.hoodZ, maxHoodFront - hoodL * 0.42);
        const hoodGrid = spec.hasHood
          ? bakeTopDecalGrid(
              HOOD_SEGS_X,
              HOOD_SEGS_Z,
              hoodW,
              hoodL,
              hoodCenterZ,
              spec.hoodY,
              Math.max(0.22, spec.hoodY - 0.36),
              spec.hoodY + 0.38,
              0.018,
              meshes,
              worldMat,
              _invCosmeticsMat,
              _normalMatWorld,
              _normalMatInv
            )
          : { visible: false, positions: new Float32Array((HOOD_SEGS_X + 1) * (HOOD_SEGS_Z + 1) * 3) };

        const roofW = 0.92 * spec.widthScale * (carSpec.roofWidMul ?? 0.90);
        const roofL = 0.88 * (carSpec.roofLenMul ?? 0.92);
        const roofCenterZ = spec.roofZ + carSpec.zOffset;
        const roofGrid = spec.hasRoof
          ? bakeTopDecalGrid(
              ROOF_SEGS_X,
              ROOF_SEGS_Z,
              roofW,
              roofL,
              roofCenterZ,
              spec.roofY,
              Math.max(0.55, spec.roofY - 0.30),
              spec.roofY + 0.42,
              0.018,
              meshes,
              worldMat,
              _invCosmeticsMat,
              _normalMatWorld,
              _normalMatInv
            )
          : { visible: false, positions: new Float32Array((ROOF_SEGS_X + 1) * (ROOF_SEGS_Z + 1) * 3) };

        // Door bounds strictly between rear & front wheel wells
        const doorZMin = spec.rearWheelZ + spec.rearWheelR + 0.08;
        const doorZMax = spec.frontWheelZ - spec.frontWheelR - 0.08;
        const hasDoorSpan = doorZMax - doorZMin >= 0.42;
        const bodyH = Math.max(0.32, Math.min(spec.deckY, spec.roofY - 0.16) - spec.sillY);
        const doorH = THREE.MathUtils.clamp(bodyH * 0.56 * (carSpec.sideHeightMul ?? 1), 0.24, 0.56);
        const doorMidY = spec.sillY + bodyH * 0.48;
        const doorYMin = Math.max(spec.sillY + 0.06, doorMidY - doorH * 0.5);
        const doorYMax = doorYMin + doorH;

        const sideLeftGrid = hasDoorSpan
          ? bakeSideDecalGrid(
              1,
              SIDE_SEGS_Z,
              SIDE_SEGS_Y,
              doorZMin,
              doorZMax,
              doorYMin,
              doorYMax,
              spec.skirtX,
              0.019,
              meshes,
              worldMat,
              _invCosmeticsMat,
              _normalMatWorld,
              _normalMatInv
            )
          : { visible: false, positions: new Float32Array((SIDE_SEGS_Z + 1) * (SIDE_SEGS_Y + 1) * 3) };

        const sideRightGrid = hasDoorSpan
          ? bakeSideDecalGrid(
              -1,
              SIDE_SEGS_Z,
              SIDE_SEGS_Y,
              doorZMin,
              doorZMax,
              doorYMin,
              doorYMax,
              spec.skirtX,
              0.019,
              meshes,
              worldMat,
              _invCosmeticsMat,
              _normalMatWorld,
              _normalMatInv
            )
          : { visible: false, positions: new Float32Array((SIDE_SEGS_Z + 1) * (SIDE_SEGS_Y + 1) * 3) };

        baked = { hood: hoodGrid, roof: roofGrid, sideLeft: sideLeftGrid, sideRight: sideRightGrid };
        decalSurfaceCache.set(cacheKey, baked);
      }

      if (lastAppliedKey !== cacheKey) {
        applyBakedGrid(hoodMesh, baked.hood);
        applyBakedGrid(roofMesh, baked.roof);
        applyBakedGrid(sideLeftMesh, baked.sideLeft);
        applyBakedGrid(sideRightMesh, baked.sideRight);
        lastAppliedKey = cacheKey;
      }
      return;
    }

    // Fallback when no surface meshes are available yet
    lastAppliedKey = '';
    hoodMesh.visible = spec.hasHood;
    if (spec.hasHood) {
      hoodMesh.position.set(0, spec.hoodY + 0.045, spec.hoodZ);
      hoodMesh.rotation.set(spec.hoodPitch, 0, 0);
      hoodMesh.scale.set(spec.widthScale * 0.92, 1, 0.94);
    }

    roofMesh.visible = spec.hasRoof;
    if (spec.hasRoof) {
      roofMesh.position.set(0, spec.roofY + 0.032, spec.roofZ);
      roofMesh.rotation.set(0, 0, 0);
      roofMesh.scale.set(spec.widthScale * 0.86, 1, 0.90);
    }

    const sideY = THREE.MathUtils.lerp(spec.sillY, spec.deckY, 0.5);
    const sideX = spec.skirtX + 0.03;
    sideLeftMesh.visible = true;
    sideLeftMesh.position.set(sideX, sideY, spec.midZ);
    sideLeftMesh.rotation.set(0, 0, 0);
    sideLeftMesh.scale.set(1, 1, spec.skirtZScale * 0.92);

    sideRightMesh.visible = true;
    sideRightMesh.position.set(-sideX, sideY, spec.midZ);
    sideRightMesh.rotation.set(0, 0, 0);
    sideRightMesh.scale.set(1, 1, spec.skirtZScale * 0.92);
  };

  return { root, hoodMesh, roofMesh, sideLeftMesh, sideRightMesh, setDecal, fitToAnchor };
}
