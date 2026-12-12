import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Rotate3d } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createStadiumCar, StadiumCar } from '../stadium/car';
import { setThumbnailWorkBusy } from '../stadium/thumbnailScheduler';
import { CarCustomization, CarModelId, GarageFocusArea, QualityPresetId } from '../stadium/types';

function isTouchDeviceClient(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)')?.matches === true
  );
}

interface PreviewQualityProfile {
  tier: QualityPresetId;
  dprMax: number;
  antialias: boolean;
  useEnv: boolean;
  envIntensity: number;
  toneMapping: THREE.ToneMapping;
  exposure: number;
  lowPolyMode: boolean;
  maxAniso: number;
  passiveMinMs: number;
  allowSmoke: boolean;
}

function getPreviewQualityProfile(
  quality: QualityPresetId | undefined,
  isTouch: boolean
): PreviewQualityProfile {
  const tier: QualityPresetId = quality ?? (isTouch ? 'low' : 'high');
  if (tier === 'nokia') {
    return {
      tier,
      dprMax: isTouch ? 0.55 : 0.68,
      antialias: false,
      useEnv: false,
      envIntensity: 0,
      toneMapping: THREE.NoToneMapping,
      exposure: 1.24,
      lowPolyMode: true,
      maxAniso: 1,
      passiveMinMs: 46, // ~21 fps gentle turntable
      allowSmoke: false,
    };
  }
  if (tier === 'low') {
    return {
      tier,
      dprMax: isTouch ? 0.72 : 0.86,
      antialias: false,
      useEnv: false,
      envIntensity: 0,
      toneMapping: THREE.ACESFilmicToneMapping,
      exposure: 1.24,
      lowPolyMode: true,
      maxAniso: 1,
      passiveMinMs: 34, // ~29 fps
      allowSmoke: false,
    };
  }
  if (tier === 'medium') {
    return {
      tier,
      dprMax: isTouch ? 1.0 : 1.18,
      antialias: false,
      useEnv: false,
      envIntensity: 0,
      toneMapping: THREE.ACESFilmicToneMapping,
      exposure: 1.22,
      lowPolyMode: isTouch,
      maxAniso: isTouch ? 2 : 4,
      passiveMinMs: 28, // ~35 fps passive
      allowSmoke: true,
    };
  }
  if (tier === 'high') {
    return {
      tier,
      dprMax: isTouch ? 1.08 : 1.32,
      antialias: !isTouch,
      useEnv: !isTouch,
      envIntensity: 0.72,
      toneMapping: THREE.ACESFilmicToneMapping,
      exposure: isTouch ? 1.22 : 1.12,
      lowPolyMode: isTouch,
      maxAniso: isTouch ? 2 : 4,
      passiveMinMs: 22, // ~45 fps passive (full speed when dragging)
      allowSmoke: true,
    };
  }
  return {
    tier: 'ultra',
    dprMax: isTouch ? 1.2 : 1.48,
    antialias: !isTouch,
    useEnv: !isTouch,
    envIntensity: 0.84,
    toneMapping: THREE.ACESFilmicToneMapping,
    exposure: isTouch ? 1.2 : 1.1,
    lowPolyMode: false,
    maxAniso: isTouch ? 4 : 6,
    passiveMinMs: 18,
    allowSmoke: true,
  };
}

function getCustomSerializationKey(c: CarCustomization, boostOn: boolean): string {
  return [
    c.model,
    c.bodyColor,
    c.accentColor,
    c.paintFinish ?? 'gloss',
    c.decalStyle ?? 'none',
    c.decalColor ?? '',
    c.wheelStyle ?? 'sport',
    c.wheelFinish ?? 'alloy',
    c.wheelColor ?? '',
    c.chassisTrimStyle ?? 'stock',
    c.exhaustStyle ?? 'dual',
    c.exhaustSmokeColor ?? '',
    c.exhaustSmokeIntensity ?? 1,
    c.boostColor ?? 'fire',
    c.topperStyle ?? 'none',
    c.antennaId ?? 'none',
    c.plateText ?? '',
    c.skyText ?? '',
    boostOn ? '1' : '0',
  ].join('|');
}

const FOCUS_LABELS: ReadonlyArray<{ id: GarageFocusArea; labelAr: string; labelEn: string }> = [
  { id: 'default', labelAr: 'شامل', labelEn: 'Full' },
  { id: 'wheels', labelAr: 'العجلات', labelEn: 'Wheels' },
  { id: 'spoiler', labelAr: 'الجناح', labelEn: 'Wing' },
  { id: 'exhaust', labelAr: 'العادم', labelEn: 'Boost' },
  { id: 'roof', labelAr: 'السقف', labelEn: 'Hat' },
  { id: 'antenna', labelAr: 'العلم', labelEn: 'Flag' },
];

function computeAdaptiveFov(aspect: number): number {
  if (aspect >= 1.18) return 34;
  return THREE.MathUtils.clamp(34 / Math.max(0.56, aspect * 0.86), 34, 54);
}

export const CarPreview3D = memo(function CarPreview3D({
  custom,
  team = 'blue',
  focusArea = 'default',
  focusTrigger = 0,
  previewBoost = false,
  paused = false,
  quality,
  lang = 'ar',
  className = 'h-52 sm:h-60 mb-4',
}: {
  custom: CarCustomization;
  team?: 'blue' | 'orange';
  focusArea?: GarageFocusArea;
  focusTrigger?: number;
  previewBoost?: boolean;
  paused?: boolean;
  quality?: QualityPresetId;
  lang?: 'ar' | 'en';
  className?: string;
}) {
  const isEn = lang === 'en';
  const mountRef = useRef<HTMLDivElement | null>(null);
  const carSysRef = useRef<StadiumCar | null>(null);
  const customRef = useRef(custom);
  customRef.current = custom;

  const isSmokeAllowed = quality !== 'nokia' && quality !== 'low';
  // Default smokePreview to OFF so browsing Garage never burns continuous exhaust shader frames
  const [smokePreview, setSmokePreview] = useState(false);
  const [boostOverride, setBoostOverride] = useState<boolean | null>(null);
  const [manualFocus, setManualFocus] = useState<GarageFocusArea | null>(null);
  const effectiveBoost = boostOverride ?? previewBoost;
  const boostPreviewRef = useRef(effectiveBoost);
  boostPreviewRef.current = effectiveBoost;

  const smokeActiveRef = useRef(false);
  smokeActiveRef.current = isSmokeAllowed && (smokePreview || effectiveBoost);

  const qualityRef = useRef<QualityPresetId | undefined>(quality);
  qualityRef.current = quality;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const effectiveFocus: GarageFocusArea = manualFocus ?? focusArea;
  const effectiveFocusRef = useRef<GarageFocusArea>(effectiveFocus);
  effectiveFocusRef.current = effectiveFocus;

  const camTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
    autoRotateAfter: boolean;
  }>({
    active: false,
    pos: new THREE.Vector3(2.44, 1.03, 2.79),
    target: new THREE.Vector3(0, 0.28, 0),
    autoRotateAfter: true,
  });
  const controlsRef = useRef<OrbitControls | null>(null);
  const wakePreviewRef = useRef<(() => void) | null>(null);
  const syncPreviewQualityRef = useRef<((q: QualityPresetId | undefined) => void) | null>(null);

  const applyCameraFocus = useCallback((area: GarageFocusArea, carSys: StadiumCar | null) => {
    const tr = camTransitionRef.current;
    const isOverview = area === 'default' || area === 'paint';
    if (carSys?.getPartFocusWorld) {
      carSys.getPartFocusWorld(area, tr.target, tr.pos);
    } else if (area === 'wheels') {
      tr.target.set(0.48, 0.2, 0.49);
      tr.pos.set(1.62, 0.48, 1.2);
    } else if (area === 'spoiler') {
      tr.target.set(-0.32, 0.56, -0.94);
      tr.pos.set(-1.62, 1.08, -2.37);
    } else if (area === 'exhaust') {
      tr.target.set(-0.3, 0.26, -0.89);
      tr.pos.set(-1.38, 0.66, -2.3);
    } else if (area === 'roof') {
      tr.target.set(-0.05, 0.62, -0.12);
      tr.pos.set(1.24, 1.35, 1.01);
    } else {
      tr.target.set(0, 0.28, 0);
      tr.pos.set(2.44, 1.03, 2.79);
    }
    tr.autoRotateAfter = isOverview;
    if (!isOverview && controlsRef.current) {
      controlsRef.current.autoRotate = false;
    }
    tr.active = true;
    wakePreviewRef.current?.();
  }, []);

  const lastModelRef = useRef<CarModelId | null>(null);
  const lastCustomKeyRef = useRef<string>('');
  const userOrbitedRef = useRef(false);

  useEffect(() => {
    setManualFocus(null);
  }, [focusArea, focusTrigger]);

  useEffect(() => {
    applyCameraFocus(effectiveFocus, carSysRef.current);
  }, [effectiveFocus, focusTrigger, applyCameraFocus]);

  useEffect(() => {
    if (!isSmokeAllowed && smokePreview) {
      setSmokePreview(false);
    }
  }, [isSmokeAllowed, smokePreview]);

  useEffect(() => {
    syncPreviewQualityRef.current?.(quality);
  }, [quality]);

  useEffect(() => {
    if (!paused) {
      wakePreviewRef.current?.();
    }
  }, [paused, smokePreview, effectiveBoost]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let cleanupScene: (() => void) | null = null;
    setThumbnailWorkBusy('car-preview-mount', true);

    // Defer WebGL scene creation briefly so modal paints smoothly
    const initTimer = window.setTimeout(() => {
      if (disposed || !container) {
        setThumbnailWorkBusy('car-preview-mount', false);
        return;
      }

      const isTouch = isTouchDeviceClient();
      let activeProfile = getPreviewQualityProfile(qualityRef.current, isTouch);
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: activeProfile.antialias,
          powerPreference: 'default',
        });
      } catch {
        try {
          renderer = new THREE.WebGLRenderer({
            antialias: false,
            powerPreference: 'default',
            failIfMajorPerformanceCaveat: false,
          });
        } catch {
          setThumbnailWorkBusy('car-preview-mount', false);
          return;
        }
      }

      renderer.debug.checkShaderErrors = false;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, activeProfile.dprMax));
      renderer.setSize(container.clientWidth || 320, container.clientHeight || 200);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = activeProfile.toneMapping;
      renderer.toneMappingExposure = activeProfile.exposure;
      renderer.domElement.style.touchAction = 'none';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#09111f');

      let envTex: THREE.Texture | null = null;
      const syncEnv = (prof: PreviewQualityProfile) => {
        if (!prof.useEnv) {
          scene.environment = null;
          scene.environmentIntensity = 0;
          return;
        }
        if (!envTex) {
          try {
            const pmremGen = new THREE.PMREMGenerator(renderer);
            const roomEnv = new RoomEnvironment();
            envTex = pmremGen.fromScene(roomEnv, 0.04).texture;
            roomEnv.dispose();
            pmremGen.dispose();
          } catch {
            envTex = null;
          }
        }
        scene.environment = envTex;
        scene.environmentIntensity = prof.envIntensity;
      };
      syncEnv(activeProfile);

      const initAspect = (container.clientWidth || 320) / Math.max(1, container.clientHeight || 200);
      const camera = new THREE.PerspectiveCamera(
        computeAdaptiveFov(initAspect),
        initAspect,
        0.2,
        50
      );
      camera.position.set(2.44, 1.03, 2.79);

      const initArea = effectiveFocusRef.current;
      const initOverview = initArea === 'default' || initArea === 'paint';

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 0.28, 0);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.minDistance = 0.84;
      controls.maxDistance = 6.6;
      controls.minPolarAngle = 0.16;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.autoRotate = initOverview;
      controls.autoRotateSpeed = 1.65;
      controlsRef.current = controls;

      let isOrbitDragging = false;
      let dampingFramesLeft = 0;
      let dirtyRender = true;
      let isContextLost = false;
      const prevCamPos = new THREE.Vector3();
      const prevCamTarget = new THREE.Vector3();
      const onContextLost = (ev: Event) => {
        ev.preventDefault();
        isContextLost = true;
        isOrbitDragging = false;
        dampingFramesLeft = 0;
        setThumbnailWorkBusy('car-preview-drag', false);
        setThumbnailWorkBusy('car-preview-mount', false);
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };
      const onContextRestored = () => {
        isContextLost = false;
        dirtyRender = true;
        wakeTick();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      const onStart = () => {
        userOrbitedRef.current = true;
        controls.autoRotate = false;
        camTransitionRef.current.active = false;
        isOrbitDragging = true;
        dampingFramesLeft = 0;
        dirtyRender = true;
        setThumbnailWorkBusy('car-preview-drag', true);
        wakeTick();
      };
      const onEnd = () => {
        isOrbitDragging = false;
        dampingFramesLeft = 72;
        dirtyRender = true;
        setThumbnailWorkBusy('car-preview-drag', false);
        wakeTick();
      };
      const onChange = () => {
        dirtyRender = true;
        wakeTick();
      };
      const onWindowPointerRelease = () => {
        if (isOrbitDragging) {
          isOrbitDragging = false;
          dampingFramesLeft = 72;
          dirtyRender = true;
          setThumbnailWorkBusy('car-preview-drag', false);
          wakeTick();
        }
      };
      controls.addEventListener('start', onStart);
      controls.addEventListener('end', onEnd);
      controls.addEventListener('change', onChange);
      window.addEventListener('pointerup', onWindowPointerRelease);
      window.addEventListener('pointercancel', onWindowPointerRelease);
      window.addEventListener('blur', onWindowPointerRelease);

      // Balanced studio lights tuned so cars pop cleanly even when PMREM RoomEnvironment is off (nokia/low/medium)
      const hemi = new THREE.HemisphereLight('#dbeafe', '#090d16', activeProfile.useEnv ? 1.4 : 1.9);
      scene.add(hemi);

      const key = new THREE.DirectionalLight('#fff8eb', activeProfile.useEnv ? 2.75 : 3.25);
      key.position.set(5, 8, 5);
      scene.add(key);

      const rim = new THREE.DirectionalLight('#38bdf8', activeProfile.useEnv ? 2.0 : 2.35);
      rim.position.set(-5, 3.5, -4);
      scene.add(rim);

      const kick = new THREE.DirectionalLight('#fb923c', activeProfile.useEnv ? 0.95 : 1.15);
      kick.position.set(4, 2, -4);
      scene.add(kick);

      const platGeo = new THREE.CylinderGeometry(1.2, 1.32, 0.08, activeProfile.lowPolyMode ? 24 : 40);
      const platMat = new THREE.MeshStandardMaterial({
        color: '#11192a',
        roughness: 0.34,
        metalness: activeProfile.lowPolyMode ? 0.3 : 0.65,
        envMapIntensity: activeProfile.useEnv ? 0.7 : 0,
      });
      const platform = new THREE.Mesh(platGeo, platMat);
      platform.position.y = -0.04;
      scene.add(platform);

      const ringGeo = new THREE.RingGeometry(1.16, 1.22, activeProfile.lowPolyMode ? 28 : 48);
      const ringMat = new THREE.MeshBasicMaterial({
        color: team === 'blue' ? '#38bdf8' : '#fb923c',
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.005;
      scene.add(ring);

      const floorGeo = new THREE.CircleGeometry(6, 20);
      const floorMat = new THREE.MeshStandardMaterial({
        color: '#070c16',
        roughness: 0.85,
        metalness: 0.1,
        envMapIntensity: 0,
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.08;
      scene.add(floor);

      const initCustom = customRef.current;
      const carSys = createStadiumCar(
        Math.min(activeProfile.maxAniso, renderer.capabilities.getMaxAnisotropy() || 1),
        {
          team,
          lowPolyMode: activeProfile.lowPolyMode,
          spawnPos: [0, 0, 0],
          spawnForward: [0.32, 0, 0.947],
          initialQuality: activeProfile.tier,
          initialCustomization: initCustom,
        }
      );
      carSys.setQuality(activeProfile.tier);
      carSys.setPreviewBoost?.(boostPreviewRef.current);
      scene.add(carSys.group);
      scene.add(carSys.fxGroup);
      carSys.reset();
      carSys.update(0.016, true);
      carSys.updateVisuals(0.016);
      carSysRef.current = carSys;
      lastModelRef.current = initCustom.model;
      lastCustomKeyRef.current = getCustomSerializationKey(initCustom, boostPreviewRef.current);
      applyCameraFocus(effectiveFocusRef.current, carSys);

      // Wait for initial GLB car mesh before allowing heavy background thumbnail queues to run
      void carSys.waitForModel(initCustom.model).then(() => {
        if (!disposed) {
          carSys.setCustomization(customRef.current);
          carSys.update(0.016, true);
          dirtyRender = true;
          wakeTick();
        }
        setThumbnailWorkBusy('car-preview-mount', false);
      });

      syncPreviewQualityRef.current = (nextQuality) => {
        if (disposed) return;
        const prof = getPreviewQualityProfile(nextQuality, isTouch);
        activeProfile = prof;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, prof.dprMax));
        renderer.toneMapping = prof.toneMapping;
        renderer.toneMappingExposure = prof.exposure;
        syncEnv(prof);
        hemi.intensity = prof.useEnv ? 1.4 : 1.9;
        key.intensity = prof.useEnv ? 2.75 : 3.25;
        rim.intensity = prof.useEnv ? 2.0 : 2.35;
        kick.intensity = prof.useEnv ? 0.95 : 1.15;
        platMat.envMapIntensity = prof.useEnv ? 0.7 : 0;
        carSys.setQuality(prof.tier);
        dirtyRender = true;
        wakeTick();
      };

      const ro = new ResizeObserver(() => {
        if (disposed || !container) return;
        const w = container.clientWidth || 320;
        const h = Math.max(1, container.clientHeight || 200);
        const aspect = w / h;
        camera.aspect = aspect;
        camera.fov = computeAdaptiveFov(aspect);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        dirtyRender = true;
        wakeTick();
      });
      ro.observe(container);

      let prevTime = performance.now();
      const shouldKeepLooping = () =>
        !pausedRef.current &&
        !document.hidden &&
        (controls.autoRotate ||
          camTransitionRef.current.active ||
          smokeActiveRef.current ||
          isOrbitDragging ||
          dampingFramesLeft > 0 ||
          dirtyRender);

      function wakeTick() {
        if (disposed || pausedRef.current || document.hidden || rafId !== 0) return;
        prevTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
      wakePreviewRef.current = () => {
        dirtyRender = true;
        wakeTick();
      };

      const onVisibilityChange = () => {
        if (!document.hidden && !pausedRef.current) {
          dirtyRender = true;
          wakeTick();
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      function tick() {
        rafId = 0;
        if (disposed || pausedRef.current || document.hidden) return;
        const now = performance.now();
        const elapsedMs = now - prevTime;
        const tr = camTransitionRef.current;
        const isHotMotion = isOrbitDragging || tr.active || dampingFramesLeft > 0;
        const passiveMinMs = isHotMotion ? 0 : activeProfile.passiveMinMs;
        if (passiveMinMs > 0 && !dirtyRender && elapsedMs < passiveMinMs) {
          if (shouldKeepLooping()) {
            rafId = requestAnimationFrame(tick);
          }
          return;
        }

        const dt = Math.min(0.06, Math.max(0.001, elapsedMs * 0.001));
        prevTime = now;
        setThumbnailWorkBusy('car-preview-drag', !pausedRef.current && (isOrbitDragging || tr.active));

        if (tr.active) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, tr.pos.x, 7.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, tr.pos.y, 7.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, tr.pos.z, 7.5, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, tr.target.x, 8.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, tr.target.y, 8.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, tr.target.z, 8.5, dt);
          dirtyRender = true;
          if (
            camera.position.distanceTo(tr.pos) < 0.02 &&
            controls.target.distanceTo(tr.target) < 0.02
          ) {
            tr.active = false;
            controls.autoRotate = tr.autoRotateAfter;
            if (!isOrbitDragging) setThumbnailWorkBusy('car-preview-drag', false);
          }
        }

        if (smokeActiveRef.current) {
          carSys.setPreviewBoost?.(boostPreviewRef.current);
          carSys.update(dt, true);
          carSys.updateVisuals(dt);
          dirtyRender = true;
        }

        prevCamPos.copy(camera.position);
        prevCamTarget.copy(controls.target);
        controls.update();

        if (dampingFramesLeft > 0) {
          const movedSq =
            camera.position.distanceToSquared(prevCamPos) +
            controls.target.distanceToSquared(prevCamTarget);
          if (movedSq < 1e-7 && dampingFramesLeft < 60) {
            dampingFramesLeft = 0;
          } else {
            dampingFramesLeft--;
          }
        }

        if (
          !isContextLost &&
          (dirtyRender ||
            controls.autoRotate ||
            tr.active ||
            smokeActiveRef.current ||
            isOrbitDragging ||
            dampingFramesLeft > 0)
        ) {
          renderer.render(scene, camera);
          dirtyRender = false;
        }
        if (shouldKeepLooping()) {
          rafId = requestAnimationFrame(tick);
        }
      }
      wakeTick();

      cleanupScene = () => {
        syncPreviewQualityRef.current = null;
        setThumbnailWorkBusy('car-preview-mount', false);
        setThumbnailWorkBusy('car-preview-drag', false);
        setThumbnailWorkBusy('car-preview-load', false);
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        wakePreviewRef.current = null;
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('pointerup', onWindowPointerRelease);
        window.removeEventListener('pointercancel', onWindowPointerRelease);
        window.removeEventListener('blur', onWindowPointerRelease);
        ro.disconnect();
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        controls.removeEventListener('start', onStart);
        controls.removeEventListener('end', onEnd);
        controls.removeEventListener('change', onChange);
        controls.dispose();
        controlsRef.current = null;
        carSys.dispose();
        carSysRef.current = null;
        platGeo.dispose();
        platMat.dispose();
        ringGeo.dispose();
        ringMat.dispose();
        floorGeo.dispose();
        floorMat.dispose();
        envTex?.dispose();
        const wasLost = isContextLost || renderer.getContext().isContextLost();
        renderer.dispose();
        if (!wasLost) {
          try {
            renderer.forceContextLoss();
          } catch {
            // Ignore cleanup errors
          }
        }
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, 35);

    return () => {
      disposed = true;
      window.clearTimeout(initTimer);
      setThumbnailWorkBusy('car-preview-mount', false);
      cleanupScene?.();
    };
    // Rebuild preview scene only when team changes; customization & quality update live in-place
  }, [team, applyCameraFocus]);

  useEffect(() => {
    setBoostOverride(null);
  }, [previewBoost]);

  useEffect(() => {
    const sys = carSysRef.current;
    if (!sys) return;
    const nextKey = getCustomSerializationKey(custom, effectiveBoost);
    if (nextKey === lastCustomKeyRef.current) {
      return;
    }
    lastCustomKeyRef.current = nextKey;

    let active = true;
    const modelChanged = lastModelRef.current !== custom.model;
    lastModelRef.current = custom.model;
    sys.setCustomization(custom);
    sys.setPreviewBoost?.(effectiveBoost);
    sys.update(0.016, true);
    sys.updateVisuals(0.016);
    wakePreviewRef.current?.();
    if (!modelChanged) return;

    setThumbnailWorkBusy('car-preview-load', true);
    void sys.waitForModel(custom.model).then(() => {
      setThumbnailWorkBusy('car-preview-load', false);
      if (active) {
        sys.setCustomization(customRef.current);
        sys.setPreviewBoost?.(boostPreviewRef.current);
        sys.update(0.016, true);
        sys.updateVisuals(0.016);
        const focusNow = effectiveFocusRef.current;
        if (!userOrbitedRef.current || (focusNow !== 'default' && focusNow !== 'paint')) {
          applyCameraFocus(focusNow, sys);
        }
        wakePreviewRef.current?.();
      }
    });
    return () => {
      active = false;
      setThumbnailWorkBusy('car-preview-load', false);
    };
  }, [custom, effectiveBoost, applyCameraFocus]);

  const activePillFocus: GarageFocusArea =
    effectiveFocus === 'paint' ? 'default' : effectiveFocus;

  return (
    <div className={`relative w-full rounded-xl overflow-hidden border border-white/15 bg-[#060b16] ${className}`}>
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'none' }}
        aria-label={isEn ? '360-degree 3D car preview' : 'معاينة السيارة ثلاثية الأبعاد بزاوية 360 درجة'}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#050912]/80 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#050912]/85 to-transparent" />

      <div className="pointer-events-none absolute top-2 right-2.5 hidden md:flex items-center gap-1 text-[10px] font-bold text-slate-300/90 tracking-wide">
        <Rotate3d className="w-3.5 h-3.5 text-sky-400 shrink-0" />
        <span className="whitespace-nowrap">{isEn ? 'Drag 360°' : 'اسحب 360°'}</span>
      </div>

      <div className="absolute top-2 left-2 flex items-center gap-1 flex-wrap">
        <button
          type="button"
          onClick={() => setBoostOverride(!effectiveBoost)}
          className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-black whitespace-nowrap cursor-pointer transition-colors ${
            effectiveBoost
              ? 'bg-orange-500/30 border-orange-400/80 text-orange-100'
              : 'bg-[#060b16]/82 border-white/15 text-slate-200 hover:border-orange-400/50 hover:text-white'
          }`}
        >
          <Flame className="w-3 h-3 text-orange-400 shrink-0" />
          <span>{effectiveBoost ? (isEn ? 'Boost ON' : 'نيترو شغال') : isEn ? 'Boost' : 'نيترو'}</span>
        </button>
        {isSmokeAllowed && (
          <button
            type="button"
            onClick={() => setSmokePreview((v) => !v)}
            className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-black whitespace-nowrap cursor-pointer transition-colors ${
              smokePreview
                ? 'bg-sky-500/20 border-sky-400/55 text-sky-100'
                : 'bg-[#060b16]/82 border-white/15 text-slate-400 hover:text-white'
            }`}
          >
            <span>{smokePreview ? (isEn ? 'FX ON' : 'دخان') : isEn ? 'FX OFF' : 'بلا دخان'}</span>
          </button>
        )}
      </div>

      <div className="absolute bottom-2 left-1.5 right-1.5 flex items-center justify-center pointer-events-none">
        <div className="pointer-events-auto flex items-center justify-center gap-0.5 flex-wrap rounded-lg bg-[#050912]/90 border border-white/14 p-0.5">
          {FOCUS_LABELS.map((item) => {
            const active = activePillFocus === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setManualFocus(item.id);
                  applyCameraFocus(item.id, carSysRef.current);
                }}
                className={`rounded-md px-1.5 sm:px-2 py-0.5 text-[10px] font-black whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {isEn ? item.labelEn : item.labelAr}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});
