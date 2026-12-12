import { useEffect, useRef, useState } from 'react';
import { Rotate3d, RotateCcw, Sparkles, X } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BALL_RADIUS, createStadiumBall, StadiumBall } from '../stadium/ball';
import { ARENA } from '../stadium/constants';
import { createGoalExplosion, GoalExplosionSystem } from '../stadium/goalExplosion';
import { GOAL_EXPLOSION_META } from '../stadium/settings';
import { setThumbnailWorkBusy } from '../stadium/thumbnailScheduler';
import { createGoalNetTexture, createHexWallTexture } from '../stadium/textures';
import { GoalExplosionId } from '../stadium/types';

function isTouchClient(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)')?.matches === true
  );
}

function getPreviewLoopSec(id: GoalExplosionId): number {
  if (id === 'sky_squadron') return 5.5;
  if (
    id === 'singularity' ||
    id === 'dragon_nova' ||
    id === 'phoenix_nova' ||
    id === 'galaxy_vortex'
  ) {
    return 4.3;
  }
  return 3.4;
}
const BALL_SHOT_SEC = 0.42;

export function GoalExplosionPreviewModal({
  explosionId,
  skyText,
  initialTeam = 'blue',
  isEn,
  onClose,
}: {
  explosionId: GoalExplosionId;
  skyText?: string;
  initialTeam?: 'blue' | 'orange';
  isEn: boolean;
  onClose: () => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [team, setTeam] = useState<'blue' | 'orange'>(initialTeam);
  const [replayNonce, setReplayNonce] = useState(0);
  const triggerShotRef = useRef<(() => void) | null>(null);

  const meta = GOAL_EXPLOSION_META.find((m) => m.id === explosionId) ?? GOAL_EXPLOSION_META[0];

  const teamRef = useRef(team);
  teamRef.current = team;
  const explosionIdRef = useRef(explosionId);
  explosionIdRef.current = explosionId;
  const skyTextRef = useRef(skyText);
  skyTextRef.current = skyText;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let cleanupScene: (() => void) | null = null;
    setThumbnailWorkBusy('goal-explosion-preview', true);

    const initTimer = window.setTimeout(() => {
      if (disposed || !container) return;

      const isTouch = isTouchClient();
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isTouch,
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
          return;
        }
      }

      const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 1);
      const initW = Math.max(240, container.clientWidth || 640);
      const initH = Math.max(180, container.clientHeight || 360);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.0 : 1.5));
      renderer.setSize(initW, initH);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.shadowMap.enabled = false;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x070b15);
      scene.fog = new THREE.FogExp2(0x070b15, 0.0065);

      let envRT: THREE.WebGLRenderTarget | null = null;
      const rebuildEnvironment = () => {
        envRT?.dispose();
        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envRT = pmrem.fromScene(roomEnv, 0.04);
        scene.environment = envRT.texture;
        scene.environmentIntensity = 0.72;
        roomEnv.dispose();
        pmrem.dispose();
      };

      let isContextLost = false;
      const onContextLost = (ev: Event) => {
        ev.preventDefault();
        isContextLost = true;
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };
      const onContextRestored = () => {
        isContextLost = false;
        rebuildEnvironment();
        if (!disposed && rafId === 0) {
          rafId = requestAnimationFrame(tick);
        }
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      rebuildEnvironment();

      const goalZ = -ARENA.HALF_L;
      const camera = new THREE.PerspectiveCamera(50, initW / initH, 0.15, 360);
      if (explosionIdRef.current === 'sky_squadron') {
        camera.position.set(-4.0, 9.6, goalZ + 44.0);
      } else {
        camera.position.set(-15.5, 11.2, goalZ + 39.0);
      }

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.minDistance = 12;
      controls.maxDistance = 76;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.minPolarAngle = 0.12;
      if (explosionIdRef.current === 'sky_squadron') {
        controls.target.set(0, 9.6, goalZ + 6.0);
      } else {
        controls.target.set(0, 6.2, goalZ + 5.5);
      }
      controls.update();

      // Arena Lighting
      const hemi = new THREE.HemisphereLight(0xcce7ff, 0x0f172a, 0.95);
      const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.2);
      keyLight.position.set(16, 28, -10);
      const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
      rimLight.position.set(-18, 16, -62);
      scene.add(hemi, keyLight, rimLight);

      const disposables: Array<{ dispose: () => void }> = [];

      // Turf Pitch Strip & Penalty Markings (world Z around -52 goal)
      const pitchCanvas = document.createElement('canvas');
      pitchCanvas.width = 512;
      pitchCanvas.height = 512;
      const pctx = pitchCanvas.getContext('2d');
      if (pctx) {
        pctx.fillStyle = '#134e2a';
        pctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 12; i++) {
          pctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
          pctx.fillRect(0, (i * 512) / 12, 512, 512 / 12);
        }
        pctx.strokeStyle = 'rgba(226, 232, 240, 0.48)';
        pctx.lineWidth = 4;
        pctx.strokeRect(24, 24, 464, 464);
        pctx.strokeRect(136, 24, 240, 118);
      }
      const pitchTex = new THREE.CanvasTexture(pitchCanvas);
      pitchTex.colorSpace = THREE.SRGBColorSpace;
      pitchTex.anisotropy = maxAniso;
      const pitchGeo = new THREE.PlaneGeometry(92, 92);
      pitchGeo.rotateX(-Math.PI / 2);
      const pitchMat = new THREE.MeshStandardMaterial({
        map: pitchTex,
        roughness: 0.72,
        metalness: 0.08,
      });
      const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
      pitchMesh.position.set(0, 0, goalZ + 38);
      scene.add(pitchMesh);
      disposables.push(pitchTex, pitchGeo, pitchMat);

      // 3D Recessed Rocket League Goal at z = -ARENA.HALF_L
      const gw = ARENA.GOAL_HALF_W;
      const gh = ARENA.GOAL_H;
      const gd = ARENA.GOAL_DEPTH;

      const darkSteelMat = new THREE.MeshStandardMaterial({
        color: 0x161c26,
        metalness: 0.85,
        roughness: 0.3,
      });
      const alumMat = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        metalness: 0.86,
        roughness: 0.24,
      });
      const neonMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 2.0,
        roughness: 0.18,
      });
      const netTex = createGoalNetTexture('rgba(56, 189, 248, 0.78)', maxAniso);
      const netMat = new THREE.MeshStandardMaterial({
        map: netTex,
        transparent: true,
        opacity: 0.92,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.72,
        roughness: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const hexTex = createHexWallTexture(maxAniso);
      const hexGlassMat = new THREE.MeshStandardMaterial({
        map: hexTex,
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.26,
        roughness: 0.18,
        metalness: 0.25,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const gFloorMat = new THREE.MeshStandardMaterial({
        color: 0x0b1018,
        roughness: 0.65,
        metalness: 0.22,
      });
      disposables.push(darkSteelMat, alumMat, neonMat, netTex, netMat, hexTex, hexGlassMat, gFloorMat);

      const goalGroup = new THREE.Group();
      goalGroup.position.set(0, 0, goalZ);
      scene.add(goalGroup);

      // Outer beveled frame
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
      const frameMesh = new THREE.Mesh(frameGeo, darkSteelMat);
      frameMesh.position.set(0, 0, -0.35);
      goalGroup.add(frameMesh);
      disposables.push(frameGeo);

      // Inner neon rim & goal line threshold
      const vTrimGeo = new THREE.BoxGeometry(0.22, gh, 0.26);
      const trimL = new THREE.Mesh(vTrimGeo, neonMat);
      trimL.position.set(-gw + 0.08, gh * 0.5, 0.16);
      const trimR = new THREE.Mesh(vTrimGeo, neonMat);
      trimR.position.set(gw - 0.08, gh * 0.5, 0.16);
      const topTrimGeo = new THREE.BoxGeometry(gw * 2, 0.22, 0.26);
      const trimTop = new THREE.Mesh(topTrimGeo, neonMat);
      trimTop.position.set(0, gh - 0.08, 0.16);
      const lineLedGeo = new THREE.PlaneGeometry(gw * 2, 0.26);
      lineLedGeo.rotateX(-Math.PI / 2);
      const lineLed = new THREE.Mesh(lineLedGeo, neonMat);
      lineLed.position.set(0, 0.025, 0);
      const gFloorGeo = new THREE.PlaneGeometry(gw * 2, gd);
      gFloorGeo.rotateX(-Math.PI / 2);
      const gFloor = new THREE.Mesh(gFloorGeo, gFloorMat);
      gFloor.position.set(0, 0.02, -gd * 0.5);
      goalGroup.add(trimL, trimR, trimTop, lineLed, gFloor);
      disposables.push(vTrimGeo, topTrimGeo, lineLedGeo, gFloorGeo);

      // Energy net enclosure
      const backNetGeo = new THREE.PlaneGeometry(gw * 2, gh);
      const backNet = new THREE.Mesh(backNetGeo, netMat);
      backNet.position.set(0, gh * 0.5, -gd);
      const sideNetGeo = new THREE.PlaneGeometry(gd, gh);
      const leftNet = new THREE.Mesh(sideNetGeo, netMat);
      leftNet.position.set(-gw, gh * 0.5, -gd * 0.5);
      leftNet.rotation.y = Math.PI / 2;
      const rightNet = new THREE.Mesh(sideNetGeo, netMat);
      rightNet.position.set(gw, gh * 0.5, -gd * 0.5);
      rightNet.rotation.y = -Math.PI / 2;
      const roofNetGeo = new THREE.PlaneGeometry(gw * 2, gd);
      roofNetGeo.rotateX(Math.PI / 2);
      const roofNet = new THREE.Mesh(roofNetGeo, netMat);
      roofNet.position.set(0, gh, -gd * 0.5);
      goalGroup.add(backNet, leftNet, rightNet, roofNet);
      disposables.push(backNetGeo, sideNetGeo, roofNetGeo);

      // Rear aluminum support posts + flanking arena backboard/wing glass
      const rearPostGeo = new THREE.BoxGeometry(0.24, gh + 0.24, 0.24);
      const rpL = new THREE.Mesh(rearPostGeo, alumMat);
      rpL.position.set(-gw, gh * 0.5, -gd);
      const rpR = new THREE.Mesh(rearPostGeo, alumMat);
      rpR.position.set(gw, gh * 0.5, -gd);
      const rearCrossGeo = new THREE.BoxGeometry(gw * 2 + 0.24, 0.24, 0.24);
      const rCross = new THREE.Mesh(rearCrossGeo, alumMat);
      rCross.position.set(0, gh, -gd);
      const backboardGeo = new THREE.PlaneGeometry(gw * 2 + 24, 8.5);
      const backboard = new THREE.Mesh(backboardGeo, hexGlassMat);
      backboard.position.set(0, gh + 4.5, 0.08);
      const wingGlassGeo = new THREE.PlaneGeometry(12, gh + 8.5);
      const wingL = new THREE.Mesh(wingGlassGeo, hexGlassMat);
      wingL.position.set(-(gw + 6.3), (gh + 8.5) * 0.5, 0.08);
      const wingR = new THREE.Mesh(wingGlassGeo, hexGlassMat);
      wingR.position.set(gw + 6.3, (gh + 8.5) * 0.5, 0.08);
      goalGroup.add(rpL, rpR, rCross, backboard, wingL, wingR);
      disposables.push(rearPostGeo, rearCrossGeo, backboardGeo, wingGlassGeo);

      // Real 3D Stadium Ball + Full Goal Explosion System
      const ballSystem: StadiumBall = createStadiumBall(maxAniso, 'high');
      ballSystem.setQuality('high');
      scene.add(ballSystem.group);

      const goalExplosion: GoalExplosionSystem = createGoalExplosion();
      goalExplosion.setQuality(isTouch ? 'medium' : 'high');
      scene.add(goalExplosion.group);

      const syncGoalTeamColors = (curTeam: 'blue' | 'orange') => {
        if (curTeam === 'blue') {
          neonMat.color.setHex(0x38bdf8);
          neonMat.emissive.setHex(0x0ea5e9);
          netMat.emissive.setHex(0x0ea5e9);
        } else {
          neonMat.color.setHex(0xfb923c);
          neonMat.emissive.setHex(0xf97316);
          netMat.emissive.setHex(0xf97316);
        }
      };

      const goalOrigin = new THREE.Vector3(0, 2.0, goalZ + 0.15);
      let cycleElapsed = 0;
      let explodedThisCycle = false;
      let ballPos = new THREE.Vector3(0, BALL_RADIUS + 0.25, goalZ + 18.5);
      let ballVel = new THREE.Vector3(0, 0, -44);

      const startCycle = () => {
        cycleElapsed = 0;
        explodedThisCycle = false;
        goalExplosion.stop();
        const curTeam = teamRef.current;
        syncGoalTeamColors(curTeam);
        ballSystem.reset();
        ballPos.set(0, BALL_RADIUS + 0.28, goalZ + 18.0);
        ballVel.set(0, 3.2, -44.5);
        ballSystem.setState(ballPos.x, ballPos.y, ballPos.z, ballVel.x, ballVel.y, ballVel.z);
        ballSystem.setTouchTeam(curTeam);
        ballSystem.setVisible(true);
        ballSystem.applyNetworkPose(
          ballPos.x,
          ballPos.y,
          ballPos.z,
          ballVel.x,
          ballVel.y,
          ballVel.z,
          0,
          0,
          0,
          1,
          true,
          1 / 60,
          curTeam
        );
      };

      triggerShotRef.current = startCycle;
      startCycle();

      const ro = new ResizeObserver(() => {
        if (disposed || !container) return;
        const w = Math.max(240, container.clientWidth);
        const h = Math.max(180, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      ro.observe(container);

      const clock = new THREE.Clock();
      const dummyQuat = new THREE.Quaternion();
      const spinAxis = new THREE.Vector3(1, 0.2, 0.15).normalize();

      const tick = () => {
        if (disposed) return;
        rafId = requestAnimationFrame(tick);
        if (document.hidden) {
          clock.getDelta();
          return;
        }
        const dt = Math.min(0.05, clock.getDelta() || 1 / 60);
        cycleElapsed += dt;

        if (cycleElapsed >= getPreviewLoopSec(explosionIdRef.current)) {
          startCycle();
        }

        if (!explodedThisCycle) {
          const frac = Math.min(1, cycleElapsed / BALL_SHOT_SEC);
          // Arc slightly and rocket through the goal mouth
          ballPos.x = 0;
          ballPos.y = BALL_RADIUS + 0.28 + Math.sin(frac * Math.PI * 0.85) * 1.95;
          ballPos.z = goalZ + 18.0 * (1 - frac) - 0.8 * frac;
          dummyQuat.setFromAxisAngle(spinAxis, -cycleElapsed * 16.0);
          ballSystem.applyNetworkPose(
            ballPos.x,
            ballPos.y,
            ballPos.z,
            0,
            Math.cos(frac * Math.PI * 0.85) * 3.5,
            -44.0,
            dummyQuat.x,
            dummyQuat.y,
            dummyQuat.z,
            dummyQuat.w,
            true,
            dt,
            teamRef.current
          );

          if (frac >= 1 || ballPos.z <= goalZ + 0.1) {
            explodedThisCycle = true;
            goalOrigin.set(0, Math.max(1.8, ballPos.y), goalZ + 0.15);
            goalExplosion.trigger(
              teamRef.current,
              goalOrigin,
              explosionIdRef.current,
              skyTextRef.current?.trim() || (isEn ? 'CHAMPION' : 'البطل')
            );
            if (explosionIdRef.current !== 'singularity') {
              ballSystem.setVisible(false);
            }
          }
        } else {
          // Singularity pulls the ball toward the black hole for the first 0.8s, then hides it on detonation
          const postExplosionTime = cycleElapsed - BALL_SHOT_SEC;
          if (explosionIdRef.current === 'singularity' && postExplosionTime < 0.8) {
            const zFocal = goalOrigin.z * 0.94;
            const pullT = Math.min(1, postExplosionTime / 0.8);
            ballPos.x = THREE.MathUtils.lerp(ballPos.x, 0, dt * 8);
            ballPos.y = THREE.MathUtils.lerp(ballPos.y, goalOrigin.y + 1.0, dt * 8);
            ballPos.z = THREE.MathUtils.lerp(ballPos.z, zFocal, dt * 8);
            dummyQuat.setFromAxisAngle(spinAxis, -cycleElapsed * (18 + pullT * 24));
            ballSystem.applyNetworkPose(
              ballPos.x,
              ballPos.y,
              ballPos.z,
              0,
              0,
              0,
              dummyQuat.x,
              dummyQuat.y,
              dummyQuat.z,
              dummyQuat.w,
              true,
              dt,
              teamRef.current
            );
          } else {
            ballSystem.setVisible(false);
          }
        }

        goalExplosion.update(dt);
        controls.update();
        if (!isContextLost) {
          renderer.render(scene, camera);
        }
      };

      tick();

      cleanupScene = () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        ro.disconnect();
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        controls.dispose();
        ballSystem.dispose();
        goalExplosion.dispose();
        disposables.forEach((d) => d.dispose());
        envRT?.dispose();
        envRT = null;
        const alreadyLost = renderer.getContext().isContextLost();
        renderer.dispose();
        if (!alreadyLost) {
          try {
            renderer.forceContextLoss();
          } catch {
            // Ignore context loss errors during modal teardown
          }
        }
        if (renderer.domElement.parentElement === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, 30);

    return () => {
      disposed = true;
      setThumbnailWorkBusy('goal-explosion-preview', false);
      window.clearTimeout(initTimer);
      triggerShotRef.current = null;
      cleanupScene?.();
    };
  }, [isEn]);

  // Re-trigger immediately when user clicks Replay, switches team, switches explosion, or updates skyText
  useEffect(() => {
    triggerShotRef.current?.();
  }, [replayNonce, team, explosionId, skyText]);

  // Allow Escape to close preview locally before bubbling to Garage
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      data-gp-back-mode="close-button"
      aria-label={isEn ? '3D Goal Explosion Preview' : 'معاينة انفجار الهدف ثلاثية الأبعاد'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[calc(var(--vp-h,100dvh)-0.75rem)] smooth-scroll-panel rounded-2xl border border-white/15 bg-[#0b101c] p-3 sm:p-4 shadow-2xl space-y-2.5 sm:space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-[clamp(0.85rem,2.2vw,1rem)] font-black text-white truncate">{meta.label}</h3>
              <p className="text-[11px] text-slate-400 truncate">{meta.desc}</p>
            </div>
          </div>
          <button
            type="button"
            data-gp-close="1"
            onClick={onClose}
            aria-label={isEn ? 'Close Preview' : 'إغلاق المعاينة'}
            className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative w-full h-[min(18rem,calc(var(--vp-h,100dvh)*0.40))] min-h-[9.5rem] rounded-xl overflow-hidden border border-white/12 bg-[#070b15] select-none">
          <div
            ref={mountRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            style={{ touchAction: 'none' }}
          />

          <div className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-lg bg-[#090e19]/85 border border-white/10 px-2.5 py-1 text-[10px] font-bold text-slate-300">
            <Rotate3d className="w-3.5 h-3.5 text-sky-400" />
            <span>
              {isEn
                ? `Drag to Orbit · Loops every ${Math.round(getPreviewLoopSec(explosionId))}s`
                : `اسحب للتدوير · يتكرر كل ${Math.round(getPreviewLoopSec(explosionId))} ثوانٍ`}
            </span>
          </div>

          <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTeam((prev) => (prev === 'blue' ? 'orange' : 'blue'))}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-black cursor-pointer ${
                team === 'blue'
                  ? 'bg-sky-500/25 border-sky-400/60 text-sky-200 hover:bg-sky-500/35'
                  : 'bg-orange-500/25 border-orange-400/60 text-orange-200 hover:bg-orange-500/35'
              }`}
            >
              {team === 'blue' ? (isEn ? 'Blue Goal' : 'مرمى أزرق') : isEn ? 'Orange Goal' : 'مرمى برتقالي'}
            </button>
            <button
              type="button"
              onClick={() => setReplayNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer shadow-lg"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Replay Explosion' : 'إعادة تشغيل الانفجار'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
