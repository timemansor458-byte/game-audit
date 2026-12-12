import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createStadiumCar } from './car';
import { CAR_CATALOG, detectDefaultQuality } from './settings';
import { waitUntilThumbnailWorkResumed } from './thumbnailScheduler';
import { CarModelId, QualityPresetId } from './types';

const thumbnailCache = new Map<CarModelId, string>();
let asyncLoadPromise: Promise<Partial<Record<CarModelId, string>>> | null = null;
const progressListeners = new Set<(partial: Partial<Record<CarModelId, string>>) => void>();

function isTouchMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)')?.matches === true
  );
}

function encodeThumbFast(canvas: HTMLCanvasElement): string {
  try {
    const webp = canvas.toDataURL('image/webp', 0.78);
    if (webp.startsWith('data:image/webp')) return webp;
  } catch {
    // Fallback to jpeg/png
  }
  try {
    return canvas.toDataURL('image/jpeg', 0.82);
  } catch {
    return canvas.toDataURL('image/png');
  }
}

function exportThumbMap(): Partial<Record<CarModelId, string>> {
  const out: Partial<Record<CarModelId, string>> = {};
  thumbnailCache.forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

export function getCarThumbnails(): Partial<Record<CarModelId, string>> {
  return exportThumbMap();
}

export function loadAndRenderCarThumbnails(
  onProgress?: (partial: Partial<Record<CarModelId, string>>) => void,
  quality?: QualityPresetId
): Promise<Partial<Record<CarModelId, string>>> {
  if (typeof document === 'undefined') {
    return Promise.resolve({});
  }
  if (thumbnailCache.size >= CAR_CATALOG.length) {
    const ready = exportThumbMap();
    onProgress?.(ready);
    return Promise.resolve(ready);
  }
  if (onProgress) {
    progressListeners.add(onProgress);
    if (thumbnailCache.size > 0) {
      onProgress(exportThumbMap());
    }
  }
  if (asyncLoadPromise) return asyncLoadPromise;

  asyncLoadPromise = (async () => {
    const touchMobile = isTouchMobile();
    const qTier: QualityPresetId = quality ?? detectDefaultQuality();
    const isNokiaTier = qTier === 'nokia';
    const isLowOrNokia = qTier === 'nokia' || qTier === 'low';
    const isHighOrUltra = qTier === 'high' || qTier === 'ultra';
    let renderer: THREE.WebGLRenderer | null = null;
    let envTex: THREE.Texture | null = null;
    try {
      const width = isNokiaTier
        ? 144
        : qTier === 'low'
          ? 176
          : qTier === 'medium'
            ? touchMobile
              ? 184
              : 224
            : touchMobile
              ? 200
              : qTier === 'ultra'
                ? 288
                : 256;
      const height = Math.round((width * 9) / 16);
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !touchMobile && isHighOrUltra,
          alpha: false,
          preserveDrawingBuffer: true,
          powerPreference: 'low-power',
        });
      } catch {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          alpha: false,
          preserveDrawingBuffer: true,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        });
      }
      let ctxLost = false;
      renderer.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        ctxLost = true;
      });
      renderer.debug.checkShaderErrors = false;
      renderer.setSize(width, height, false);
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = isNokiaTier ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = isNokiaTier ? 1.25 : touchMobile ? 1.46 : 1.32;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#070d19');

      // Only compile expensive PMREM RoomEnvironment on Desktop High / Ultra
      if (isHighOrUltra && !touchMobile && !renderer.getContext().isContextLost()) {
        const pmremGen = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envTex = pmremGen.fromScene(roomEnv, 0.04).texture;
        scene.environment = envTex;
        scene.environmentIntensity = qTier === 'ultra' ? 1.15 : 0.95;
        roomEnv.dispose();
        pmremGen.dispose();
      }

      const thumbCamScale = 1.70 / 1.45;
      const camera = new THREE.PerspectiveCamera(30, width / height, 0.2, 40);
      camera.position.set(1.38 * thumbCamScale, 0.58 * thumbCamScale, 1.56 * thumbCamScale);
      camera.lookAt(0, 0.24 * thumbCamScale, 0.0);

      const useEnv = Boolean(scene.environment);
      const hemi = new THREE.HemisphereLight('#e0f2fe', '#0f172a', useEnv ? 1.5 : 1.95);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight('#fffbeb', useEnv ? 2.85 : 3.25);
      keyLight.position.set(5, 8, 6);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#38bdf8', useEnv ? 2.1 : 2.45);
      rimLight.position.set(-5, 3, -4);
      scene.add(rimLight);

      const kickLight = new THREE.DirectionalLight('#fb923c', 1.15);
      kickLight.position.set(4, 2, -4);
      scene.add(kickLight);

      const discGeo = new THREE.CylinderGeometry(1.31, 1.40, 0.05, isLowOrNokia ? 24 : 32);
      const discMat = new THREE.MeshStandardMaterial({
        color: '#0d1526',
        roughness: 0.34,
        metalness: isLowOrNokia || touchMobile ? 0.3 : 0.68,
      });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.y = -0.025;
      scene.add(disc);

      const ringGeo = new THREE.RingGeometry(1.25, 1.31, isLowOrNokia ? 28 : 36);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.002;
      scene.add(ring);

      const carSys = createStadiumCar(isLowOrNokia || touchMobile ? 1 : 2, {
        team: 'blue',
        lowPolyMode: isLowOrNokia || touchMobile,
        spawnPos: [0, 0, 0],
        spawnForward: [0.24, 0, 0.97],
        initialQuality: qTier,
      });
      carSys.setQuality(qTier);
      scene.add(carSys.group);
      carSys.reset();

      const orderedCatalog = [...CAR_CATALOG].sort((a, b) => {
        const aRank = a.category === 'vip' ? 0 : 1;
        const bRank = b.category === 'vip' ? 0 : 1;
        return aRank - bRank;
      });
      let renderedBatch = 0;
      for (const item of orderedCatalog) {
        if (thumbnailCache.has(item.id)) continue;
        await waitUntilThumbnailWorkResumed(0);
        if (ctxLost || renderer.getContext().isContextLost()) break;
        const isVip = item.category === 'vip';
        const isSuper = item.category === 'supercar';
        const isMuscle = item.category === 'muscle';
        const isTrack = item.category === 'track';
        const isOffroad = item.category === 'offroad';

        const ringColor = isVip
          ? item.defaultAccentColor || '#fbbf24'
          : isSuper
            ? '#f97316'
            : isMuscle
              ? '#ef4444'
              : isTrack
                ? '#10b981'
                : isOffroad
                  ? '#eab308'
                  : '#38bdf8';
        ringMat.color.set(ringColor);
        rimLight.color.set(ringColor);
        rimLight.intensity = isVip ? (touchMobile ? 3.2 : 2.95) : touchMobile ? 2.4 : 2.15;
        scene.background = new THREE.Color(
          item.id === 'scarab'
            ? '#221004'
            : item.id === 'hyperion_x'
              ? '#160728'
              : item.id === 'solaris_f1'
                ? '#1e1404'
                : item.id === 'obsidian_apex'
                  ? '#1c060c'
                  : item.id === 'phantom_gt'
                    ? '#0b1d36'
                    : item.id === 'pirate_galleon_vip'
                      ? '#071422'
                      : item.id === 'aero_stunt_vip'
                        ? '#170c18'
                        : item.id === 'concept_hyper_vip'
                          ? '#051424'
                          : isOffroad
                            ? '#12100a'
                            : isMuscle
                              ? '#170a09'
                              : isTrack
                                ? '#061511'
                                : isSuper
                                  ? '#110c1c'
                                  : '#070f1d'
        );

        const isTall4x4 =
          item.id === 'merc' ||
          item.id === 'huracan_gt3' ||
          item.id === 'goliath_6x6' ||
          item.id === 'defender_safari' ||
          item.id === 'wrangler_titan' ||
          item.id === 'bronco_baja' ||
          item.id === 'hummer_atlas' ||
          item.id === 'rubicon_4x4' ||
          item.id === 'raptor_baja';
        const isOpenTopOrFormula =
          item.id === 'mantis' ||
          item.id === 'solaris_f1' ||
          item.id === 'porsche_918' ||
          item.id === 'hyperion_x';

        const setThumbCam = (px: number, py: number, pz: number, lx: number, ly: number, lz: number) => {
          camera.position.set(px * thumbCamScale, py * thumbCamScale, pz * thumbCamScale);
          camera.lookAt(lx * thumbCamScale, ly * thumbCamScale, lz * thumbCamScale);
        };

        if (item.id === 'goliath_6x6') {
          setThumbCam(2.05, 0.88, 1.48, 0, 0.4, -0.18);
        } else if (item.id === 'huracan_gt3') {
          // Tracked Cyber Tank — showcase bulldozer blade, tank tracks & twin plasma turret
          setThumbCam(1.92, 0.96, 1.72, 0, 0.36, 0.04);
        } else if (item.id === 'viper_acr') {
          // Land-Speed Jet Dragster — pull back to fit nosecone & towering fighter tailfin
          setThumbCam(2.08, 0.84, 1.56, 0, 0.36, -0.02);
        } else if (item.id === 'valkyrie_amr') {
          // Stealth Delta Flying-Wing — slightly higher 3/4 to reveal diamond wing & plasma core
          setThumbCam(1.78, 1.06, 1.52, 0, 0.24, -0.06);
        } else if (item.id === 'pirate_galleon_vip') {
          // Pirate Galleon — frame towering sails & ship hull in full glory
          setThumbCam(2.26, 1.18, 2.04, 0, 0.56, -0.04);
        } else if (item.id === 'aero_stunt_vip') {
          // Aerobatic Stunt Plane — reveal full wingspan and nose propeller
          setThumbCam(2.06, 1.02, 1.94, 0, 0.36, 0.02);
        } else if (item.id === 'milk_truck_vip' || item.id === 'techno_buggy_vip' || item.id === 'classic_roadster_vip') {
          setThumbCam(1.88, 0.88, 1.74, 0, 0.38, -0.04);
        } else if (isTall4x4) {
          setThumbCam(1.86, 0.86, 1.62, 0, 0.44, -0.08);
        } else if (item.id === 'scarab') {
          setThumbCam(1.58, 0.8, 1.5, 0, 0.36, -0.02);
        } else if (isOpenTopOrFormula) {
          setThumbCam(1.54, 0.92, 1.46, 0, 0.24, -0.04);
        } else if (item.id === 'monza_lmp') {
          setThumbCam(1.64, 0.66, 1.38, 0, 0.26, -0.08);
        } else if (item.id === 'phantom_gt') {
          // Stealth Fighter-Jet Hypercar — reveal twin spear nose, sculpted cockpit & F-22 V-tail
          setThumbCam(1.76, 0.94, 1.54, 0, 0.3, -0.04);
        } else if (isVip) {
          setThumbCam(1.56, 0.74, 1.56, 0, 0.28, -0.06);
        } else {
          setThumbCam(1.48, 0.62, 1.54, 0, 0.26, -0.02);
        }
        const cfg = {
          model: item.id,
          bodyColor: item.defaultBodyColor,
          accentColor: item.defaultAccentColor,
          boostColor: 'fire' as const,
          paintFinish: (item.id === 'solaris_f1'
            ? 'chrome'
            : item.id === 'hyperion_x' || item.id === 'phantom_gt' || item.id === 'concept_hyper_vip'
              ? 'pearl'
              : isVip || isSuper
                ? 'metallic'
                : 'gloss') as 'chrome' | 'pearl' | 'metallic' | 'gloss',
          wheelFinish: (item.id === 'solaris_f1' || item.id === 'obsidian_apex'
            ? 'gold'
            : item.id === 'phantom_gt' || item.id === 'concept_hyper_vip'
              ? 'carbon'
              : 'alloy') as 'gold' | 'carbon' | 'alloy',
          wheelColor:
            item.id === 'solaris_f1' || item.id === 'obsidian_apex'
              ? '#fbbf24'
              : item.id === 'hyperion_x'
                ? '#e879f9'
                : item.id === 'phantom_gt' || item.id === 'concept_hyper_vip'
                  ? '#38bdf8'
                  : '#e2e8f0',
          wheelStyle: (item.id === 'obsidian_apex'
            ? 'crown_gold'
            : item.id === 'solaris_f1' || item.id === 'phantom_gt' || item.id === 'concept_hyper_vip'
              ? 'forged_star'
              : isVip || isSuper
                ? 'turbine'
                : 'sport') as 'crown_gold' | 'forged_star' | 'turbine' | 'sport',
        };
        carSys.setCustomization(cfg);
        if (!isLowOrNokia) {
          await carSys.waitForModel(item.id);
          carSys.setCustomization(cfg);
        }
        carSys.update(0.016, true);
        carSys.updateVisuals(0.016);
        if (ctxLost || renderer.getContext().isContextLost()) break;
        renderer.render(scene, camera);
        if (ctxLost || renderer.getContext().isContextLost()) break;
        thumbnailCache.set(item.id, encodeThumbFast(renderer.domElement));

        renderedBatch++;
        if (renderedBatch % 6 === 0) {
          const snapshot = exportThumbMap();
          progressListeners.forEach((cb) => cb(snapshot));
        }

        // Yield every single car and pause during active 3D drag/transitions so Garage never freezes
        await waitUntilThumbnailWorkResumed(isLowOrNokia ? 34 : touchMobile ? 28 : qTier === 'medium' ? 20 : 12);
      }

      if (renderedBatch % 6 !== 0 && thumbnailCache.size > 0) {
        const snapshot = exportThumbMap();
        progressListeners.forEach((cb) => cb(snapshot));
      }

      carSys.dispose();
      discGeo.dispose();
      discMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
    } catch {
      // Fallback gracefully if offscreen WebGL context limit reached
    } finally {
      envTex?.dispose();
      if (renderer) {
        const alreadyLost = renderer.getContext().isContextLost();
        renderer.dispose();
        if (!alreadyLost) {
          try {
            renderer.forceContextLoss();
          } catch {
            // Ignore cleanup errors
          }
        }
      }
      if (thumbnailCache.size < CAR_CATALOG.length) {
        asyncLoadPromise = null;
      }
      progressListeners.clear();
    }

    return exportThumbMap();
  })();

  return asyncLoadPromise;
}
