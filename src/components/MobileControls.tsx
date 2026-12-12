import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Crosshair,
  Flame,
  Gamepad2,
  Grid3x3,
  Move,
  RotateCcw,
  Sliders,
  X,
} from 'lucide-react';
import { getDefaultMobileHudConfig, MOBILE_BUTTON_LABELS } from '../stadium/settings';
import {
  LanguageId,
  MobileButtonId,
  MobileHudConfig,
  MobileSteeringMode,
} from '../stadium/types';

export interface MobileVirtualInputPatch {
  throttle?: number;
  steer?: number;
  dodgePitch?: number;
  jump?: boolean;
  boost?: boolean;
  drift?: boolean;
}

function getEffectiveScreenMetrics(isCssLandscape: boolean): { effW: number; effH: number; uiScale: number } {
  if (typeof window === 'undefined') {
    return { effW: 920, effH: 420, uiScale: 1 };
  }
  const vv = window.visualViewport;
  const rawW = Math.max(1, vv?.width || window.innerWidth || 920);
  const rawH = Math.max(1, vv?.height || window.innerHeight || 420);
  const effW = isCssLandscape ? Math.max(rawW, rawH) : rawW;
  const effH = isCssLandscape ? Math.min(rawW, rawH) : rawH;
  const uiScale = Math.max(0.6, Math.min(1.25, Math.min(effW / 920, effH / 420)));
  return { effW, effH, uiScale };
}

const BUTTON_BASE_DIMS: Record<MobileButtonId, { w: number; h: number }> = {
  steerPad: { w: 128, h: 128 },
  throttleFwd: { w: 52, h: 72 },
  throttleBack: { w: 48, h: 54 },
  jump: { w: 68, h: 68 },
  boost: { w: 76, h: 76 },
  drift: { w: 52, h: 52 },
  ballCam: { w: 72, h: 36 },
};

export const MobileTouchOverlay = memo(function MobileTouchOverlay({
  lang = 'ar',
  config,
  ballCam,
  boostAmount = 33,
  subscribeBoost,
  hapticsEnabled = true,
  isCssLandscape = false,
  highlightAction = null,
  lockedActionOnly = false,
  onVirtualInput,
  onToggleBallCam,
}: {
  lang?: LanguageId;
  config: MobileHudConfig;
  ballCam: boolean;
  boostAmount?: number;
  subscribeBoost?: (listener: (boost: number) => void) => () => void;
  hapticsEnabled?: boolean;
  isCssLandscape?: boolean;
  highlightAction?: 'steer' | 'boost' | 'jump' | 'flip' | 'save' | 'ballCam' | null;
  lockedActionOnly?: boolean;
  onVirtualInput: (patch: MobileVirtualInputPatch) => void;
  onToggleBallCam: () => void;
}) {
  const isEn = lang === 'en';
  const { steeringMode, slots } = config;
  const isAnalog = steeringMode === 'analog';
  const highlightSteer = highlightAction === 'steer';
  const highlightJump =
    highlightAction === 'jump' ||
    highlightAction === 'flip' ||
    highlightAction === 'save';
  const highlightBoost =
    highlightAction === 'boost' || highlightAction === 'save';
  const highlightBallCam = highlightAction === 'ballCam';
  const allowMove = !lockedActionOnly || highlightSteer;
  const allowGas = !lockedActionOnly;
  const allowJump = !lockedActionOnly || highlightJump;
  const allowBoost = !lockedActionOnly || highlightBoost;
  const allowDrift = !lockedActionOnly;
  const allowBallCam = !lockedActionOnly || highlightBallCam;

  const tapHaptic = (ms = 12) => {
    if (!hapticsEnabled) return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      // ignore unsupported vibrate
    }
  };

  type ActiveContact = { kind: 'touch' | 'mouse'; id: number } | null;

  // Dynamic floating analog stick state (2-axis: X = steer, Y = throttle/brake/reverse) — zero-React-re-render ref tracking
  const stickWrapRef = useRef<HTMLDivElement | null>(null);
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickArcRef = useRef<HTMLDivElement | null>(null);
  const stickKnobRef = useRef<HTMLDivElement | null>(null);
  const stickContactRef = useRef<ActiveContact>(null);
  const stickRectRef = useRef<{
    cx: number;
    cy: number;
    effScale: number;
    maxR: number;
  } | null>(null);

  // Multi-touch active contacts per button tracked independently via touch.identifier
  const fwdContactRef = useRef<ActiveContact>(null);
  const backContactRef = useRef<ActiveContact>(null);
  const leftContactRef = useRef<ActiveContact>(null);
  const rightContactRef = useRef<ActiveContact>(null);
  const jumpContactRef = useRef<ActiveContact>(null);
  const boostContactRef = useRef<ActiveContact>(null);
  const driftContactRef = useRef<ActiveContact>(null);

  const [activeBtns, setActiveBtns] = useState<Record<string, boolean>>({});
  const markBtn = (k: string, on: boolean) => {
    setActiveBtns((prev) => (prev[k] === on ? prev : { ...prev, [k]: on }));
  };

  const overlayRootRef = useRef<HTMLDivElement | null>(null);
  // Calibrated responsive scale & safe container bounds across all screen sizes (Samsung J5/J7 -> tablets)
  const [viewportMetrics, setViewportMetrics] = useState(() => getEffectiveScreenMetrics(isCssLandscape));
  const [containerBox, setContainerBox] = useState<{ w: number; h: number }>(() => {
    const m = getEffectiveScreenMetrics(isCssLandscape);
    return { w: m.effW, h: m.effH };
  });

  useEffect(() => {
    const updateMetrics = () => {
      const next = getEffectiveScreenMetrics(isCssLandscape);
      setViewportMetrics((prev) =>
        Math.abs(prev.uiScale - next.uiScale) > 0.005 ||
        Math.abs(prev.effW - next.effW) > 1 ||
        Math.abs(prev.effH - next.effH) > 1
          ? next
          : prev
      );
      const el = overlayRootRef.current;
      if (el) {
        const w = el.clientWidth || next.effW;
        const h = el.clientHeight || next.effH;
        setContainerBox((prev) =>
          Math.abs(prev.w - w) > 1 || Math.abs(prev.h - h) > 1 ? { w, h } : prev
        );
      }
    };
    updateMetrics();
    window.addEventListener('resize', updateMetrics);
    window.addEventListener('orientationchange', updateMetrics);
    window.visualViewport?.addEventListener('resize', updateMetrics);
    const el = overlayRootRef.current;
    const ro = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(updateMetrics) : null;
    if (el && ro) ro.observe(el);
    return () => {
      window.removeEventListener('resize', updateMetrics);
      window.removeEventListener('orientationchange', updateMetrics);
      window.visualViewport?.removeEventListener('resize', updateMetrics);
      ro?.disconnect();
    };
  }, [isCssLandscape]);

  const viewportScale = viewportMetrics.uiScale;

  const onVirtualInputRef = useRef(onVirtualInput);
  onVirtualInputRef.current = onVirtualInput;

  const applyStickDom = useCallback((dx: number, dy: number, engaged: boolean) => {
    const baseEl = stickBaseRef.current;
    const arcEl = stickArcRef.current;
    const knobEl = stickKnobRef.current;
    const len = Math.hypot(dx, dy);
    const reverse = dy > 10 && Math.abs(dy) > Math.abs(dx) * 0.55;
    const forward = dy < -6;

    const accentRgba = reverse
      ? 'rgba(244, 63, 94, 0.92)'
      : forward
        ? 'rgba(56, 189, 248, 0.95)'
        : 'rgba(125, 211, 252, 0.85)';

    if (baseEl) {
      baseEl.style.borderColor = engaged
        ? reverse
          ? 'rgba(244, 63, 94, 0.55)'
          : 'rgba(56, 189, 248, 0.52)'
        : 'rgba(255, 255, 255, 0.16)';
      baseEl.style.boxShadow = engaged
        ? reverse
          ? 'inset 0 0 22px rgba(244,63,94,0.18), 0 8px 24px rgba(0,0,0,0.45)'
          : 'inset 0 0 22px rgba(56,189,248,0.16), 0 8px 24px rgba(0,0,0,0.45)'
        : 'inset 0 0 18px rgba(0,0,0,0.55), 0 6px 18px rgba(0,0,0,0.35)';
    }

    if (arcEl) {
      if (engaged && len > 6) {
        const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        const alpha = Math.min(1, len / 26);
        arcEl.style.opacity = `${alpha.toFixed(2)}`;
        arcEl.style.transform = `rotate(${angleDeg}deg)`;
        arcEl.style.borderTopColor = accentRgba;
      } else {
        arcEl.style.opacity = '0';
      }
    }

    if (knobEl) {
      knobEl.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${engaged ? 1.04 : 1})`;
      knobEl.style.borderColor = engaged
        ? reverse
          ? 'rgba(253, 164, 175, 0.95)'
          : 'rgba(186, 230, 253, 0.95)'
        : 'rgba(255, 255, 255, 0.42)';
      knobEl.style.background = engaged
        ? reverse
          ? 'radial-gradient(circle at 35% 30%, #fb7185 0%, #e11d48 58%, #881337 100%)'
          : 'radial-gradient(circle at 35% 30%, #7dd3fc 0%, #0284c7 58%, #0c4a6e 100%)'
        : 'radial-gradient(circle at 35% 30%, #334155 0%, #1e293b 60%, #0f172a 100%)';
      knobEl.style.boxShadow = engaged
        ? reverse
          ? '0 0 18px rgba(244,63,94,0.55), 0 6px 14px rgba(0,0,0,0.55)'
          : '0 0 18px rgba(56,189,248,0.5), 0 6px 14px rgba(0,0,0,0.55)'
        : '0 6px 14px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,255,255,0.28)';
    }
  }, []);

  const boostArcCircleRef = useRef<SVGCircleElement | null>(null);
  const boostLiquidRectRef = useRef<SVGRectElement | null>(null);
  const boostTipDotRef = useRef<SVGCircleElement | null>(null);
  const boostNumSpanRef = useRef<HTMLSpanElement | null>(null);
  const targetBoostRef = useRef<number>(Math.max(0, Math.min(100, boostAmount)));
  const dispBoostRef = useRef<number>(Math.max(0, Math.min(100, boostAmount)));
  const [boostStateTier, setBoostStateTier] = useState<'empty' | 'low' | 'warn' | 'ready'>(() =>
    boostAmount <= 0 ? 'empty' : boostAmount <= 5 ? 'low' : boostAmount < 22 ? 'warn' : 'ready'
  );
  const boostActiveRef = useRef<boolean>(false);
  const boostRafRef = useRef<number>(0);
  const boostLastTsRef = useRef<number>(0);

  if (!subscribeBoost) {
    targetBoostRef.current = Math.max(0, Math.min(100, boostAmount));
  }
  boostActiveRef.current = Boolean(activeBtns.boost) && targetBoostRef.current > 0;

  const paintBoostDom = useCallback((val: number) => {
    const r = 31;
    const circ = 2 * Math.PI * r;
    const arcLen = circ * 0.78; // 280° sweep starting at 130°
    const clamped = Math.max(0, Math.min(100, val));
    const pct = clamped / 100;

    // 1. GPU-smooth strokeDashoffset radial arc (zero cap-jump at low values)
    const circle = boostArcCircleRef.current;
    if (circle) {
      const dashOffset = arcLen * (1 - pct);
      circle.style.strokeDasharray = `${arcLen.toFixed(2)} ${circ.toFixed(2)}`;
      circle.style.strokeDashoffset = dashOffset.toFixed(2);
      circle.style.opacity = clamped > 0.15 ? '1' : '0';
    }

    // 2. Inner rising/draining liquid fuel level inside the button icon
    const liq = boostLiquidRectRef.current;
    if (liq) {
      const innerDiam = 49; // y from 13.5 to 62.5 (r=24.5)
      const fillH = innerDiam * pct;
      liq.setAttribute('y', (62.5 - fillH).toFixed(2));
      liq.setAttribute('height', fillH.toFixed(2));
      liq.style.opacity = clamped > 0.2 ? '1' : '0';
    }

    // 3. Glowing leading-edge spark orb gliding smoothly on the arc tip
    const dot = boostTipDotRef.current;
    if (dot) {
      if (clamped > 1.2 && clamped < 99.6) {
        const angleRad = ((130 + 280 * pct) * Math.PI) / 180;
        dot.setAttribute('cx', (38 + Math.cos(angleRad) * r).toFixed(2));
        dot.setAttribute('cy', (38 + Math.sin(angleRad) * r).toFixed(2));
        dot.style.opacity = '1';
      } else {
        dot.style.opacity = '0';
      }
    }

    // 4. Crisp numeric counter
    const span = boostNumSpanRef.current;
    if (span) {
      const nextText = String(Math.round(clamped));
      if (span.textContent !== nextText) span.textContent = nextText;
    }
  }, []);

  const ensureBoostLoop = useCallback(() => {
    const target = targetBoostRef.current;
    const diffNow = target - dispBoostRef.current;
    // Snap immediately on pad pickup, kickoff reset, empty (0), or full (100)
    if (Math.abs(diffNow) >= 3.5 || target <= 0.1 || target >= 99.9 || Math.abs(diffNow) <= 0.15) {
      dispBoostRef.current = target;
      paintBoostDom(target);
      if (boostRafRef.current) {
        cancelAnimationFrame(boostRafRef.current);
        boostRafRef.current = 0;
      }
      return;
    }

    if (boostRafRef.current) return;
    boostLastTsRef.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - boostLastTsRef.current) / 1000));
      boostLastTsRef.current = now;
      const latest = targetBoostRef.current;
      let cur = dispBoostRef.current;
      const diff = latest - cur;

      if (Math.abs(diff) >= 3.5 || latest <= 0.1 || latest >= 99.9 || Math.abs(diff) <= 0.15) {
        cur = latest;
      } else {
        cur += diff * (1 - Math.exp(-55 * dt));
      }

      dispBoostRef.current = cur;
      paintBoostDom(cur);

      if (Math.abs(targetBoostRef.current - cur) > 0.15) {
        boostRafRef.current = requestAnimationFrame(tick);
      } else {
        boostRafRef.current = 0;
      }
    };
    boostRafRef.current = requestAnimationFrame(tick);
  }, [paintBoostDom]);

  useEffect(() => {
    paintBoostDom(dispBoostRef.current);
    return () => {
      if (boostRafRef.current) {
        cancelAnimationFrame(boostRafRef.current);
        boostRafRef.current = 0;
      }
    };
  }, [paintBoostDom]);

  useEffect(() => {
    if (!subscribeBoost) {
      const nextTier: 'empty' | 'low' | 'warn' | 'ready' =
        boostAmount <= 0 ? 'empty' : boostAmount <= 5 ? 'low' : boostAmount < 22 ? 'warn' : 'ready';
      setBoostStateTier((prev) => (prev === nextTier ? prev : nextTier));
      ensureBoostLoop();
      return;
    }
    return subscribeBoost((nextBoost) => {
      const clamped = Math.max(0, Math.min(100, nextBoost));
      targetBoostRef.current = clamped;
      const nextTier: 'empty' | 'low' | 'warn' | 'ready' =
        clamped <= 0 ? 'empty' : clamped <= 5 ? 'low' : clamped < 22 ? 'warn' : 'ready';
      setBoostStateTier((prev) => (prev === nextTier ? prev : nextTier));
      ensureBoostLoop();
    });
  }, [subscribeBoost, boostAmount, ensureBoostLoop]);

  useEffect(() => {
    ensureBoostLoop();
  }, [activeBtns.boost, ensureBoostLoop]);

  const clientToOverlay = useCallback(
    (clientX: number, clientY: number) => {
      const rootEl = overlayRootRef.current;
      if (!rootEl) {
        if (!isCssLandscape) {
          return { x: clientX, y: clientY, w: window.innerWidth || 920, h: window.innerHeight || 420 };
        }
        return {
          x: clientY,
          y: (window.innerWidth || 420) - clientX,
          w: window.innerHeight || 920,
          h: window.innerWidth || 420,
        };
      }
      const rect = rootEl.getBoundingClientRect();
      const w = Math.max(1, rootEl.clientWidth || containerBox.w);
      const h = Math.max(1, rootEl.clientHeight || containerBox.h);
      if (!isCssLandscape) {
        return { x: clientX - rect.left, y: clientY - rect.top, w, h };
      }
      return {
        x: clientY - rect.top,
        y: rect.right - clientX,
        w,
        h,
      };
    },
    [containerBox.h, containerBox.w, isCssLandscape]
  );

  const resetAllTouches = useCallback(() => {
    stickContactRef.current = null;
    stickRectRef.current = null;
    fwdContactRef.current = null;
    backContactRef.current = null;
    leftContactRef.current = null;
    rightContactRef.current = null;
    jumpContactRef.current = null;
    boostContactRef.current = null;
    driftContactRef.current = null;
    applyStickDom(0, 0, false);
    setActiveBtns({});
    onVirtualInputRef.current({
      throttle: 0,
      steer: 0,
      dodgePitch: 0,
      jump: false,
      boost: false,
      drift: false,
    });
  }, [applyStickDom]);

  useEffect(() => {
    const onBlur = () => resetAllTouches();
    const onVisibility = () => {
      if (document.hidden) resetAllTouches();
    };
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      resetAllTouches();
    };
  }, [resetAllTouches]);

  const syncThrottle = () => {
    const fwd = fwdContactRef.current !== null ? 1 : 0;
    const back = backContactRef.current !== null ? 1 : 0;
    onVirtualInput({ throttle: fwd - back });
  };

  const syncArrowSteer = () => {
    const l = leftContactRef.current !== null ? 1 : 0;
    const r = rightContactRef.current !== null ? 1 : 0;
    onVirtualInput({ steer: l - r });
  };

  const startFixedStickAtClient = (clientX: number, clientY: number) => {
    const baseEl = stickBaseRef.current;
    const effScale = Math.max(0.45, (slots.steerPad.scale || 1) * viewportScale);
    const maxR = Math.max(36, 128 * 0.44);
    let cx = ((resolvedPositions.steerPad?.xPct ?? slots.steerPad.xPct) / 100) * Math.max(320, containerBox.w);
    let cy = ((resolvedPositions.steerPad?.yPct ?? slots.steerPad.yPct) / 100) * Math.max(240, containerBox.h);
    if (baseEl) {
      const rect = baseEl.getBoundingClientRect();
      const center = clientToOverlay(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
      cx = center.x;
      cy = center.y;
    }

    stickRectRef.current = { cx, cy, effScale, maxR };
    updateStickFromClient(clientX, clientY, false);
  };

  const updateStickFromClient = (clientX: number, clientY: number, isStart = false) => {
    if (isStart || !stickRectRef.current) {
      startFixedStickAtClient(clientX, clientY);
      return;
    }

    const cached = stickRectRef.current;
    if (!cached) return;
    const { cx, cy, effScale, maxR } = cached;
    const { x, y } = clientToOverlay(clientX, clientY);

    let dx = (x - cx) / effScale;
    let dy = (y - cy) / effScale;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      const inv = maxR / dist;
      dx *= inv;
      dy *= inv;
    }

    applyStickDom(dx, dy, true);

    // X axis: 8% center deadzone + smooth Rocket League progressive steering curve
    const DEADZONE = 0.08;
    const rawSteer = -dx / maxR;
    const absSteer = Math.abs(rawSteer);
    let steer = 0;
    if (absSteer >= DEADZONE) {
      const norm = Math.min(1, (absSteer - DEADZONE) / (0.92 - DEADZONE));
      const curved = norm * 0.2 + norm * norm * 0.8;
      steer = Math.sign(rawSteer) * curved;
    }

    // Y + radial magnitude: 8% center deadzone + smooth throttle curve
    const mag = Math.min(1, dist / maxR);
    const rawY = -dy / maxR;
    let throttle = 0;
    let dodgePitch = 0;
    if (mag >= DEADZONE) {
      const magNorm = Math.min(1, (mag - DEADZONE) / (0.85 - DEADZONE));
      const magStrength = magNorm * (0.2 + 0.8 * magNorm);
      if (rawY < -0.25) {
        const revNorm = Math.min(1, (-rawY - 0.25) / 0.65);
        throttle = -(revNorm * 0.5 + revNorm * revNorm * 0.5);
        dodgePitch = rawY;
      } else if (rawY < -0.08) {
        const blend = (rawY + 0.25) / 0.17;
        throttle = blend * magStrength * 0.75;
        dodgePitch = rawY;
      } else {
        throttle = magStrength;
        dodgePitch = Math.abs(rawY) < 0.08 ? 0 : rawY;
      }
    }

    onVirtualInput({ steer, throttle, dodgePitch });
  };

  const releaseStick = () => {
    stickContactRef.current = null;
    stickRectRef.current = null;
    applyStickDom(0, 0, false);
    onVirtualInput({ steer: 0, throttle: 0, dodgePitch: 0 });
  };

  const resolvedPositions = useMemo(() => {
    const w = Math.max(320, containerBox.w);
    const h = Math.max(240, containerBox.h);
    const activeIds: MobileButtonId[] = isAnalog
      ? ['steerPad', 'jump', 'boost', 'drift', 'ballCam']
      : ['steerPad', 'throttleFwd', 'throttleBack', 'jump', 'boost', 'drift', 'ballCam'];

    const padX = Math.max(8, Math.round(10 * viewportScale));
    const padBottom = Math.max(8, Math.round(10 * viewportScale));
    const padTop = Math.max(32, Math.round(44 * viewportScale)); // clear top live scoreboard
    const minGap = Math.max(6, Math.round(8 * viewportScale));

    type NodeState = {
      id: MobileButtonId;
      x: number;
      y: number;
      hw: number;
      hh: number;
      r: number;
    };

    const nodes: Record<MobileButtonId, NodeState> = {} as Record<MobileButtonId, NodeState>;
    for (const id of activeIds) {
      const s = slots[id];
      const base =
        id === 'steerPad' && !isAnalog ? { w: 126, h: 54 } : BUTTON_BASE_DIMS[id];
      const effScale = s.scale * viewportScale;
      const hw = (base.w * effScale) * 0.5;
      const hh = (base.h * effScale) * 0.5;
      nodes[id] = {
        id,
        x: (s.xPct / 100) * w,
        y: (s.yPct / 100) * h,
        hw,
        hh,
        r: Math.max(hw, hh),
      };
    }

    // Separate default jump vs throttleFwd in Arrows mode if still sitting on top of each other
    if (!isAnalog && nodes.jump && nodes.throttleFwd) {
      const dx = nodes.jump.x - nodes.throttleFwd.x;
      const dy = nodes.jump.y - nodes.throttleFwd.y;
      if (Math.hypot(dx, dy) < (nodes.jump.r + nodes.throttleFwd.r) * 0.72) {
        nodes.jump.x = Math.min(nodes.jump.x, w * 0.75);
        nodes.jump.y = h * 0.58;
        if (nodes.boost) nodes.boost.y = Math.min(nodes.boost.y, h * 0.43);
        if (nodes.drift) {
          nodes.drift.x = Math.min(nodes.drift.x, w * 0.64);
          nodes.drift.y = Math.max(nodes.drift.y, h * 0.8);
        }
      }
    }

    const clampNode = (n: NodeState) => {
      const minX = Math.min(w * 0.5, padX + n.hw);
      const maxX = Math.max(w * 0.5, w - padX - n.hw);
      const minY = Math.min(h * 0.5, padTop + n.hh);
      const maxY = Math.max(h * 0.5, h - padBottom - n.hh);
      n.x = Math.max(minX, Math.min(maxX, n.x));
      n.y = Math.max(minY, Math.min(maxY, n.y));
    };

    for (const id of activeIds) clampNode(nodes[id]);

    // Iterative pairwise collision separation inside safe touch zones
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (let i = 0; i < activeIds.length; i++) {
        for (let j = i + 1; j < activeIds.length; j++) {
          const a = nodes[activeIds[i]];
          const b = nodes[activeIds[j]];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let dist = Math.hypot(dx, dy);
          const minDist = a.r + b.r + minGap;
          if (dist < minDist) {
            moved = true;
            if (dist < 0.5) {
              dx = b.id === 'jump' ? -1 : 0;
              dy = b.id === 'jump' ? -1 : 1;
              dist = Math.hypot(dx, dy);
            }
            const push = (minDist - dist) * 0.52;
            const nx = dx / dist;
            const ny = dy / dist;
            a.x -= nx * push;
            a.y -= ny * push;
            b.x += nx * push;
            b.y += ny * push;
            clampNode(a);
            clampNode(b);
          }
        }
      }
      if (!moved) break;
    }

    const out: Record<MobileButtonId, { xPct: number; yPct: number }> = {
      steerPad: { xPct: slots.steerPad.xPct, yPct: slots.steerPad.yPct },
      throttleFwd: { xPct: slots.throttleFwd.xPct, yPct: slots.throttleFwd.yPct },
      throttleBack: { xPct: slots.throttleBack.xPct, yPct: slots.throttleBack.yPct },
      jump: { xPct: slots.jump.xPct, yPct: slots.jump.yPct },
      boost: { xPct: slots.boost.xPct, yPct: slots.boost.yPct },
      drift: { xPct: slots.drift.xPct, yPct: slots.drift.yPct },
      ballCam: { xPct: slots.ballCam.xPct, yPct: slots.ballCam.yPct },
    };
    for (const id of activeIds) {
      out[id] = {
        xPct: Math.round((nodes[id].x / w) * 1000) / 10,
        yPct: Math.round((nodes[id].y / h) * 1000) / 10,
      };
    }
    return out;
  }, [containerBox.h, containerBox.w, isAnalog, slots, viewportScale]);

  const slotStyle = (id: MobileButtonId): React.CSSProperties => {
    const s = slots[id];
    const pos = resolvedPositions[id] ?? s;
    const effectiveScale = Math.round(s.scale * viewportScale * 1000) / 1000;
    return {
      left: `${pos.xPct}%`,
      top: `${pos.yPct}%`,
      opacity: s.opacity,
      transform: `translate3d(-50%, -50%, 0) scale(${effectiveScale})`,
      touchAction: 'none',
    };
  };

  const findChangedTouch = (
    list: React.TouchList,
    targetId: number
  ): React.Touch | null => {
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (t.identifier === targetId) return t;
    }
    return null;
  };

  return (
    <div
      ref={overlayRootRef}
      dir="ltr"
      className="fixed z-20 pointer-events-none select-none"
      style={{
        top: 'env(safe-area-inset-top, 0px)',
        right: 'env(safe-area-inset-right, 0px)',
        bottom: 'env(safe-area-inset-bottom, 0px)',
        left: 'env(safe-area-inset-left, 0px)',
      }}
      aria-label="أزرار التحكم باللمس"
    >
      {/* 1. Steering & Drive Pad (Fixed-position 360° Analog Joystick OR Left/Right Arrows) */}
      <div
        ref={stickWrapRef}
        style={slotStyle('steerPad')}
        className={`absolute select-none transition-opacity ${
          allowMove ? 'pointer-events-auto' : 'pointer-events-none opacity-25'
        }`}
      >
        {highlightSteer && (
          <div
            className="animate-tutorial-arrow absolute -top-7 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black whitespace-nowrap shadow-xl border border-white pointer-events-none"
          >
            <ArrowDown className="w-3 h-3" />
            <span>{isEn ? 'Steer!' : 'وجّه السيارة!'}</span>
          </div>
        )}
        {isAnalog ? (
          <div
            onTouchStart={(e) => {
              if (!allowMove || stickContactRef.current !== null) return;
              const t = e.changedTouches[0];
              if (!t) return;
              e.preventDefault();
              stickContactRef.current = { kind: 'touch', id: t.identifier };
              tapHaptic(8);
              startFixedStickAtClient(t.clientX, t.clientY);
            }}
            onTouchMove={(e) => {
              const c = stickContactRef.current;
              if (!c || c.kind !== 'touch') return;
              const t = findChangedTouch(e.touches, c.id) ?? findChangedTouch(e.changedTouches, c.id);
              if (!t) return;
              e.preventDefault();
              updateStickFromClient(t.clientX, t.clientY, false);
            }}
            onTouchEnd={(e) => {
              const c = stickContactRef.current;
              if (!c || c.kind !== 'touch') return;
              if (!findChangedTouch(e.changedTouches, c.id)) return;
              e.preventDefault();
              releaseStick();
            }}
            onTouchCancel={(e) => {
              const c = stickContactRef.current;
              if (!c || c.kind !== 'touch') return;
              if (!findChangedTouch(e.changedTouches, c.id)) return;
              releaseStick();
            }}
            onPointerDown={(e) => {
              if (e.pointerType === 'touch' || !allowMove || stickContactRef.current !== null) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              stickContactRef.current = { kind: 'mouse', id: e.pointerId };
              tapHaptic(8);
              startFixedStickAtClient(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              const c = stickContactRef.current;
              if (!c || c.kind !== 'mouse' || c.id !== e.pointerId) return;
              updateStickFromClient(e.clientX, e.clientY, false);
            }}
            onPointerUp={(e) => {
              const c = stickContactRef.current;
              if (!c || c.kind !== 'mouse' || c.id !== e.pointerId) return;
              releaseStick();
            }}
            onPointerCancel={(e) => {
              const c = stickContactRef.current;
              if (!c || c.kind !== 'mouse' || c.id !== e.pointerId) return;
              releaseStick();
            }}
            className={`relative p-5 flex items-center justify-center ${
              allowMove ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
            style={{ touchAction: 'none' }}
          >
            <div
              ref={stickBaseRef}
              className={`relative w-[128px] h-[128px] rounded-full border flex items-center justify-center transition-colors duration-100 ${
                highlightSteer
                  ? 'animate-tutorial-pulse border-amber-300'
                  : 'border-white/16'
              }`}
              style={{
                background:
                  'radial-gradient(circle, rgba(9,14,24,0.42) 0%, rgba(7,12,22,0.72) 68%, rgba(4,8,16,0.86) 100%)',
                boxShadow:
                  'inset 0 0 18px rgba(0,0,0,0.55), 0 6px 18px rgba(0,0,0,0.35)',
              }}
            >
              {/* Recessed inner track ring */}
              <div className="absolute inset-3 rounded-full border border-white/8 pointer-events-none" />

              {/* Center socket dot */}
              <div className="w-2.5 h-2.5 rounded-full bg-white/12 pointer-events-none" />

              {/* Subtle etched cardinal notches */}
              <div className="absolute top-1.5 left-1/2 -translate-x-1/2 w-3.5 h-0.5 rounded-full bg-white/30 pointer-events-none" />
              <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-0.5 rounded-full bg-rose-300/35 pointer-events-none" />
              <div className="absolute left-1.5 top-1/2 -translate-y-1/2 h-3 w-0.5 rounded-full bg-white/25 pointer-events-none" />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-0.5 rounded-full bg-white/25 pointer-events-none" />

              {/* Dynamic glowing directional arc tracking thumb angle (zero React re-renders) */}
              <div
                ref={stickArcRef}
                className="absolute -inset-[2px] rounded-full border-[3px] border-transparent pointer-events-none will-change-transform"
                style={{
                  opacity: 0,
                  borderTopColor: 'rgba(56, 189, 248, 0.95)',
                  transform: 'rotate(0deg)',
                }}
              />

              {/* Sculpted tactile thumbstick cap */}
              <div
                ref={stickKnobRef}
                className="absolute w-[50px] h-[50px] rounded-full border-[1.5px] border-white/42 pointer-events-none flex items-center justify-center will-change-transform"
                style={{
                  background:
                    'radial-gradient(circle at 35% 30%, #334155 0%, #1e293b 60%, #0f172a 100%)',
                  boxShadow:
                    '0 6px 14px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,255,255,0.28)',
                  transform: 'translate3d(0px, 0px, 0) scale(1)',
                }}
              >
                <div className="w-[26px] h-[26px] rounded-full border border-white/18 bg-black/15 flex items-center justify-center">
                  <div className="w-[8px] h-[8px] rounded-full bg-white/55" />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={`flex items-center gap-2.5 ${
              highlightSteer ? 'animate-tutorial-pulse' : ''
            }`}
          >
            <button
              type="button"
              aria-label="توجيه يسار"
              onTouchStart={(e) => {
                if (!allowMove || leftContactRef.current !== null) return;
                const t = e.changedTouches[0];
                if (!t) return;
                e.preventDefault();
                leftContactRef.current = { kind: 'touch', id: t.identifier };
                markBtn('left', true);
                tapHaptic(6);
                syncArrowSteer();
              }}
              onTouchEnd={(e) => {
                const c = leftContactRef.current;
                if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
                e.preventDefault();
                leftContactRef.current = null;
                markBtn('left', false);
                syncArrowSteer();
              }}
              onTouchCancel={(e) => {
                const c = leftContactRef.current;
                if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
                leftContactRef.current = null;
                markBtn('left', false);
                syncArrowSteer();
              }}
              onPointerDown={(e) => {
                if (e.pointerType === 'touch' || !allowMove || leftContactRef.current !== null) return;
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                leftContactRef.current = { kind: 'mouse', id: e.pointerId };
                markBtn('left', true);
                tapHaptic(6);
                syncArrowSteer();
              }}
              onPointerUp={(e) => {
                const c = leftContactRef.current;
                if (c && c.kind === 'mouse' && c.id === e.pointerId) {
                  leftContactRef.current = null;
                  markBtn('left', false);
                  syncArrowSteer();
                }
              }}
              onPointerCancel={(e) => {
                const c = leftContactRef.current;
                if (c && c.kind === 'mouse' && c.id === e.pointerId) {
                  leftContactRef.current = null;
                  markBtn('left', false);
                  syncArrowSteer();
                }
              }}
              className="relative w-[58px] h-[54px] rounded-l-[22px] rounded-r-xl border-[1.5px] flex items-center justify-center transition-transform duration-75 will-change-transform"
              style={{
                touchAction: 'none',
                transform: activeBtns.left ? 'scale(0.93)' : 'scale(1)',
                borderColor: activeBtns.left
                  ? 'rgba(186, 230, 253, 0.95)'
                  : highlightSteer
                    ? 'rgba(252, 211, 77, 0.9)'
                    : 'rgba(255, 255, 255, 0.22)',
                background: activeBtns.left
                  ? 'radial-gradient(circle at 40% 35%, #7dd3fc 0%, #0284c7 62%, #0c4a6e 100%)'
                  : 'radial-gradient(circle at 40% 25%, rgba(30,41,59,0.88) 0%, rgba(12,18,30,0.84) 68%, rgba(5,9,17,0.92) 100%)',
                boxShadow: activeBtns.left
                  ? '0 0 18px rgba(56,189,248,0.55), 0 4px 12px rgba(0,0,0,0.55)'
                  : 'inset 0 1px 1px rgba(255,255,255,0.18), 0 6px 16px rgba(0,0,0,0.45)',
              }}
            >
              <span className="absolute inset-1.5 rounded-l-[16px] rounded-r-lg border border-white/10 pointer-events-none" />
              <ArrowLeft
                className={`w-6 h-6 stroke-[2.6] ${
                  activeBtns.left ? 'text-slate-950' : 'text-sky-200'
                }`}
              />
            </button>
            <button
              type="button"
              aria-label="توجيه يمين"
              onTouchStart={(e) => {
                if (!allowMove || rightContactRef.current !== null) return;
                const t = e.changedTouches[0];
                if (!t) return;
                e.preventDefault();
                rightContactRef.current = { kind: 'touch', id: t.identifier };
                markBtn('right', true);
                tapHaptic(6);
                syncArrowSteer();
              }}
              onTouchEnd={(e) => {
                const c = rightContactRef.current;
                if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
                e.preventDefault();
                rightContactRef.current = null;
                markBtn('right', false);
                syncArrowSteer();
              }}
              onTouchCancel={(e) => {
                const c = rightContactRef.current;
                if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
                rightContactRef.current = null;
                markBtn('right', false);
                syncArrowSteer();
              }}
              onPointerDown={(e) => {
                if (e.pointerType === 'touch' || !allowMove || rightContactRef.current !== null) return;
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                rightContactRef.current = { kind: 'mouse', id: e.pointerId };
                markBtn('right', true);
                tapHaptic(6);
                syncArrowSteer();
              }}
              onPointerUp={(e) => {
                const c = rightContactRef.current;
                if (c && c.kind === 'mouse' && c.id === e.pointerId) {
                  rightContactRef.current = null;
                  markBtn('right', false);
                  syncArrowSteer();
                }
              }}
              onPointerCancel={(e) => {
                const c = rightContactRef.current;
                if (c && c.kind === 'mouse' && c.id === e.pointerId) {
                  rightContactRef.current = null;
                  markBtn('right', false);
                  syncArrowSteer();
                }
              }}
              className="relative w-[58px] h-[54px] rounded-r-[22px] rounded-l-xl border-[1.5px] flex items-center justify-center transition-transform duration-75 will-change-transform"
              style={{
                touchAction: 'none',
                transform: activeBtns.right ? 'scale(0.93)' : 'scale(1)',
                borderColor: activeBtns.right
                  ? 'rgba(186, 230, 253, 0.95)'
                  : highlightSteer
                    ? 'rgba(252, 211, 77, 0.9)'
                    : 'rgba(255, 255, 255, 0.22)',
                background: activeBtns.right
                  ? 'radial-gradient(circle at 60% 35%, #7dd3fc 0%, #0284c7 62%, #0c4a6e 100%)'
                  : 'radial-gradient(circle at 60% 25%, rgba(30,41,59,0.88) 0%, rgba(12,18,30,0.84) 68%, rgba(5,9,17,0.92) 100%)',
                boxShadow: activeBtns.right
                  ? '0 0 18px rgba(56,189,248,0.55), 0 4px 12px rgba(0,0,0,0.55)'
                  : 'inset 0 1px 1px rgba(255,255,255,0.18), 0 6px 16px rgba(0,0,0,0.45)',
              }}
            >
              <span className="absolute inset-1.5 rounded-r-[16px] rounded-l-lg border border-white/10 pointer-events-none" />
              <ArrowRight
                className={`w-6 h-6 stroke-[2.6] ${
                  activeBtns.right ? 'text-slate-950' : 'text-sky-200'
                }`}
              />
            </button>
          </div>
        )}
      </div>

      {/* 2 & 3. Sculpted Automotive Gas & Reverse Pedals (Arrows Mode) */}
      {!isAnalog && (
        <>
          <button
            type="button"
            aria-label="تسارع للأمام"
            style={{
              ...slotStyle('throttleFwd'),
              borderColor: activeBtns.fwd
                ? 'rgba(167, 243, 208, 0.95)'
                : 'rgba(52, 211, 153, 0.38)',
              background: activeBtns.fwd
                ? 'linear-gradient(180deg, #34d399 0%, #059669 65%, #064e3b 100%)'
                : 'linear-gradient(180deg, rgba(16,44,36,0.88) 0%, rgba(8,20,18,0.86) 65%, rgba(4,10,10,0.94) 100%)',
              boxShadow: activeBtns.fwd
                ? '0 0 20px rgba(16,185,129,0.55), 0 4px 12px rgba(0,0,0,0.55)'
                : 'inset 0 1px 1px rgba(167,243,208,0.22), 0 8px 18px rgba(0,0,0,0.48)',
            }}
            onTouchStart={(e) => {
              if (!allowGas || fwdContactRef.current !== null) return;
              const t = e.changedTouches[0];
              if (!t) return;
              e.preventDefault();
              fwdContactRef.current = { kind: 'touch', id: t.identifier };
              markBtn('fwd', true);
              tapHaptic(6);
              syncThrottle();
            }}
            onTouchEnd={(e) => {
              const c = fwdContactRef.current;
              if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
              e.preventDefault();
              fwdContactRef.current = null;
              markBtn('fwd', false);
              syncThrottle();
            }}
            onTouchCancel={(e) => {
              const c = fwdContactRef.current;
              if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
              fwdContactRef.current = null;
              markBtn('fwd', false);
              syncThrottle();
            }}
            onPointerDown={(e) => {
              if (e.pointerType === 'touch' || !allowGas || fwdContactRef.current !== null) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              fwdContactRef.current = { kind: 'mouse', id: e.pointerId };
              markBtn('fwd', true);
              tapHaptic(6);
              syncThrottle();
            }}
            onPointerUp={(e) => {
              const c = fwdContactRef.current;
              if (c && c.kind === 'mouse' && c.id === e.pointerId) {
                fwdContactRef.current = null;
                markBtn('fwd', false);
                syncThrottle();
              }
            }}
            onPointerCancel={(e) => {
              const c = fwdContactRef.current;
              if (c && c.kind === 'mouse' && c.id === e.pointerId) {
                fwdContactRef.current = null;
                markBtn('fwd', false);
                syncThrottle();
              }
            }}
            className={`absolute w-[52px] h-[72px] rounded-t-2xl rounded-b-xl border-[1.5px] flex flex-col items-center justify-between py-2 select-none will-change-transform ${
              !allowGas ? 'pointer-events-none opacity-25' : 'pointer-events-auto'
            }`}
          >
            {/* Inner pedal frame + metallic grip ribs */}
            <span className="absolute inset-1 rounded-t-xl rounded-b-lg border border-white/10 pointer-events-none" />
            <ArrowUp
              className={`w-4 h-4 stroke-[2.8] ${
                activeBtns.fwd ? 'text-slate-950' : 'text-emerald-300'
              }`}
            />
            <span className="flex flex-col gap-1 w-6 pointer-events-none">
              <span className={`h-[2px] rounded-full ${activeBtns.fwd ? 'bg-slate-950/35' : 'bg-emerald-200/25'}`} />
              <span className={`h-[2px] rounded-full ${activeBtns.fwd ? 'bg-slate-950/35' : 'bg-emerald-200/25'}`} />
              <span className={`h-[2px] rounded-full ${activeBtns.fwd ? 'bg-slate-950/35' : 'bg-emerald-200/25'}`} />
            </span>
            <span
              className={`text-[9px] font-black tracking-wide leading-none ${
                activeBtns.fwd ? 'text-slate-950' : 'text-emerald-200/90'
              }`}
            >
              {isEn ? 'GAS' : 'بنزين'}
            </span>
          </button>

          <button
            type="button"
            aria-label={isEn ? 'Brake & Reverse' : 'فرملة ورجوع'}
            style={{
              ...slotStyle('throttleBack'),
              borderColor: activeBtns.back
                ? 'rgba(254, 205, 211, 0.95)'
                : 'rgba(251, 113, 133, 0.36)',
              background: activeBtns.back
                ? 'linear-gradient(180deg, #fb7185 0%, #e11d48 65%, #881337 100%)'
                : 'linear-gradient(180deg, rgba(44,14,22,0.88) 0%, rgba(22,8,14,0.86) 65%, rgba(10,4,8,0.94) 100%)',
              boxShadow: activeBtns.back
                ? '0 0 18px rgba(244,63,94,0.55), 0 4px 12px rgba(0,0,0,0.55)'
                : 'inset 0 1px 1px rgba(254,205,211,0.18), 0 6px 16px rgba(0,0,0,0.48)',
            }}
            onTouchStart={(e) => {
              if (!allowGas || backContactRef.current !== null) return;
              const t = e.changedTouches[0];
              if (!t) return;
              e.preventDefault();
              backContactRef.current = { kind: 'touch', id: t.identifier };
              markBtn('back', true);
              tapHaptic(6);
              syncThrottle();
            }}
            onTouchEnd={(e) => {
              const c = backContactRef.current;
              if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
              e.preventDefault();
              backContactRef.current = null;
              markBtn('back', false);
              syncThrottle();
            }}
            onTouchCancel={(e) => {
              const c = backContactRef.current;
              if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
              backContactRef.current = null;
              markBtn('back', false);
              syncThrottle();
            }}
            onPointerDown={(e) => {
              if (e.pointerType === 'touch' || !allowGas || backContactRef.current !== null) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              backContactRef.current = { kind: 'mouse', id: e.pointerId };
              markBtn('back', true);
              tapHaptic(6);
              syncThrottle();
            }}
            onPointerUp={(e) => {
              const c = backContactRef.current;
              if (c && c.kind === 'mouse' && c.id === e.pointerId) {
                backContactRef.current = null;
                markBtn('back', false);
                syncThrottle();
              }
            }}
            onPointerCancel={(e) => {
              const c = backContactRef.current;
              if (c && c.kind === 'mouse' && c.id === e.pointerId) {
                backContactRef.current = null;
                markBtn('back', false);
                syncThrottle();
              }
            }}
            className={`absolute w-[48px] h-[54px] rounded-xl border-[1.5px] flex flex-col items-center justify-between py-1.5 select-none will-change-transform ${
              !allowGas ? 'pointer-events-none opacity-25' : 'pointer-events-auto'
            }`}
          >
            <span className="absolute inset-1 rounded-lg border border-white/10 pointer-events-none" />
            <span
              className={`text-[8.5px] font-black tracking-wide leading-none ${
                activeBtns.back ? 'text-white' : 'text-rose-200/90'
              }`}
            >
              {isEn ? 'REV' : 'خلف'}
            </span>
            <span className="flex flex-col gap-0.5 w-5 pointer-events-none">
              <span className={`h-[1.5px] rounded-full ${activeBtns.back ? 'bg-white/40' : 'bg-rose-200/25'}`} />
              <span className={`h-[1.5px] rounded-full ${activeBtns.back ? 'bg-white/40' : 'bg-rose-200/25'}`} />
            </span>
            <ArrowDown
              className={`w-3.5 h-3.5 stroke-[2.8] ${
                activeBtns.back ? 'text-white' : 'text-rose-300'
              }`}
            />
          </button>
        </>
      )}

      {/* 4. Jump / Double-Flip (Sculpted esports metallic pad matching analog joystick) */}
      <button
        type="button"
        aria-label={isEn ? 'Jump & Flip' : 'قفز وطيران'}
        style={{
          ...slotStyle('jump'),
          borderColor:
            activeBtns.jump || highlightJump
              ? 'rgba(186, 230, 253, 0.96)'
              : 'rgba(56, 189, 248, 0.42)',
          background:
            activeBtns.jump
              ? 'radial-gradient(circle at 35% 30%, #7dd3fc 0%, #0284c7 58%, #0c4a6e 100%)'
              : highlightJump
                ? 'radial-gradient(circle at 35% 30%, #38bdf8 0%, #0369a1 62%, #082f49 100%)'
                : 'radial-gradient(circle at 35% 28%, rgba(30,52,82,0.88) 0%, rgba(10,20,36,0.84) 64%, rgba(5,10,20,0.92) 100%)',
          boxShadow: activeBtns.jump
            ? '0 0 22px rgba(56,189,248,0.65), 0 4px 12px rgba(0,0,0,0.55)'
            : 'inset 0 1px 1px rgba(186,230,253,0.28), inset 0 -4px 10px rgba(0,0,0,0.5), 0 8px 20px rgba(0,0,0,0.48)',
        }}
        onTouchStart={(e) => {
          if (!allowJump || jumpContactRef.current !== null) return;
          const t = e.changedTouches[0];
          if (!t) return;
          e.preventDefault();
          jumpContactRef.current = { kind: 'touch', id: t.identifier };
          markBtn('jump', true);
          tapHaptic(14);
          onVirtualInput({ jump: true });
        }}
        onTouchEnd={(e) => {
          const c = jumpContactRef.current;
          if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
          e.preventDefault();
          jumpContactRef.current = null;
          markBtn('jump', false);
          onVirtualInput({ jump: false });
        }}
        onTouchCancel={(e) => {
          const c = jumpContactRef.current;
          if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
          jumpContactRef.current = null;
          markBtn('jump', false);
          onVirtualInput({ jump: false });
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch' || !allowJump || jumpContactRef.current !== null) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          jumpContactRef.current = { kind: 'mouse', id: e.pointerId };
          markBtn('jump', true);
          tapHaptic(14);
          onVirtualInput({ jump: true });
        }}
        onPointerUp={(e) => {
          const c = jumpContactRef.current;
          if (c && c.kind === 'mouse' && c.id === e.pointerId) {
            jumpContactRef.current = null;
            markBtn('jump', false);
            onVirtualInput({ jump: false });
          }
        }}
        onPointerCancel={(e) => {
          const c = jumpContactRef.current;
          if (c && c.kind === 'mouse' && c.id === e.pointerId) {
            jumpContactRef.current = null;
            markBtn('jump', false);
            onVirtualInput({ jump: false });
          }
        }}
        className={`absolute w-[68px] h-[68px] rounded-full border-[1.5px] flex flex-col items-center justify-center select-none will-change-transform ${
          !allowJump ? 'pointer-events-none opacity-25' : 'pointer-events-auto'
        } ${highlightJump ? 'animate-tutorial-pulse' : ''}`}
      >
        {highlightJump && (
          <span
            className="animate-tutorial-arrow absolute -top-8 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black whitespace-nowrap border border-white/90 pointer-events-none"
          >
            <ArrowDown className="w-3 h-3" />
            <span>
              {highlightAction === 'flip'
                ? isEn ? 'Flip ×2!' : 'شقلبة ×2!'
                : highlightAction === 'save'
                  ? isEn ? 'Save!' : 'إنقاذ!'
                  : isEn ? 'Tap Jump!' : 'اضغط قفز!'}
            </span>
          </span>
        )}
        {/* Recessed inner ring */}
        <span className="absolute inset-1.5 rounded-full border border-white/14 pointer-events-none" />
        {/* Crisp double-chevron upward jump icon */}
        <svg
          viewBox="0 0 24 20"
          className={`w-6 h-5 -mb-0.5 pointer-events-none ${
            activeBtns.jump ? 'text-slate-950' : 'text-sky-200'
          }`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 10.5L12 4L19 10.5" />
          <path d="M7.5 16L12 11.8L16.5 16" opacity="0.65" />
        </svg>
        <span
          className={`text-[9.5px] font-black tracking-wide leading-none ${
            activeBtns.jump ? 'text-slate-950' : 'text-sky-100/95'
          }`}
        >
          {isEn ? 'JUMP' : 'قفز'}
        </span>
      </button>

      {/* 5. Boost / Nitro — Authentic Rocket League Circular Segmented Boost Meter Button */}
      {(() => {
        const isEmpty = boostStateTier === 'empty';
        const isLowGrad = boostStateTier !== 'ready';
        const hasGlowBoost = boostStateTier === 'warn' || boostStateTier === 'ready';
        const isActive = Boolean(activeBtns.boost) && !isEmpty;
        const r = 31;
        const circ = 2 * Math.PI * r;
        const arcLen = circ * 0.78; // Classic 280° RL gauge sweep
        return (
          <button
            type="button"
            aria-label={isEn ? 'Boost' : 'نيترو'}
            style={{
              ...slotStyle('boost'),
              background: isActive
                ? 'radial-gradient(circle at 50% 42%, #fde047 0%, #f97316 52%, #7c2d12 100%)'
                : isEmpty
                  ? 'radial-gradient(circle at 50% 35%, rgba(24,28,38,0.88) 0%, rgba(10,12,18,0.92) 100%)'
                  : 'radial-gradient(circle at 50% 32%, rgba(56,28,8,0.92) 0%, rgba(22,12,5,0.90) 64%, rgba(9,7,6,0.96) 100%)',
              boxShadow: isActive
                ? '0 0 28px rgba(251,146,60,0.85), 0 0 12px rgba(253,224,71,0.65), 0 4px 12px rgba(0,0,0,0.6)'
                : hasGlowBoost
                  ? '0 0 16px rgba(249,115,22,0.28), inset 0 1px 1px rgba(254,215,170,0.22), 0 8px 22px rgba(0,0,0,0.58)'
                  : 'inset 0 1px 1px rgba(255,255,255,0.10), 0 6px 16px rgba(0,0,0,0.5)',
            }}
            onTouchStart={(e) => {
              if (!allowBoost || boostContactRef.current !== null) return;
              const t = e.changedTouches[0];
              if (!t) return;
              e.preventDefault();
              boostContactRef.current = { kind: 'touch', id: t.identifier };
              markBtn('boost', true);
              tapHaptic(10);
              onVirtualInput({ boost: true });
            }}
            onTouchEnd={(e) => {
              const c = boostContactRef.current;
              if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
              e.preventDefault();
              boostContactRef.current = null;
              markBtn('boost', false);
              onVirtualInput({ boost: false });
            }}
            onTouchCancel={(e) => {
              const c = boostContactRef.current;
              if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
              boostContactRef.current = null;
              markBtn('boost', false);
              onVirtualInput({ boost: false });
            }}
            onPointerDown={(e) => {
              if (e.pointerType === 'touch' || !allowBoost || boostContactRef.current !== null) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              boostContactRef.current = { kind: 'mouse', id: e.pointerId };
              markBtn('boost', true);
              tapHaptic(10);
              onVirtualInput({ boost: true });
            }}
            onPointerUp={(e) => {
              const c = boostContactRef.current;
              if (c && c.kind === 'mouse' && c.id === e.pointerId) {
                boostContactRef.current = null;
                markBtn('boost', false);
                onVirtualInput({ boost: false });
              }
            }}
            onPointerCancel={(e) => {
              const c = boostContactRef.current;
              if (c && c.kind === 'mouse' && c.id === e.pointerId) {
                boostContactRef.current = null;
                markBtn('boost', false);
                onVirtualInput({ boost: false });
              }
            }}
            className={`absolute w-[76px] h-[76px] rounded-full border border-white/18 flex flex-col items-center justify-center select-none will-change-transform ${
              !allowBoost ? 'pointer-events-none opacity-25' : 'pointer-events-auto'
            } ${highlightBoost ? 'animate-tutorial-pulse ring-2 ring-amber-300' : ''}`}
          >
            {highlightBoost && (
              <span
                className="animate-tutorial-arrow absolute -top-8 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black whitespace-nowrap border border-white/90 pointer-events-none"
              >
                <ArrowDown className="w-3 h-3" />
                <span>{highlightAction === 'save' ? (isEn ? 'Boost!' : 'بوست!') : (isEn ? 'Boost!' : 'اضغط نيترو!')}</span>
              </span>
            )}

            {/* Rebuilt Liquid + 280° Radial Boost Icon Gauge SVG */}
            <svg
              viewBox="0 0 76 76"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="rlBoostGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={isLowGrad ? '#dc2626' : '#ea580c'} />
                  <stop offset="52%" stopColor={isLowGrad ? '#f97316' : '#f59e0b'} />
                  <stop offset="100%" stopColor="#fef08a" />
                </linearGradient>
                <linearGradient id="rlBoostLiquid" x1="0%" y1="100%" x2="0%" y2="0%">
                  <stop offset="0%" stopColor={isActive ? 'rgba(255,255,255,0.42)' : 'rgba(234,88,12,0.58)'} />
                  <stop offset="65%" stopColor={isActive ? 'rgba(254,240,138,0.52)' : 'rgba(245,158,11,0.44)'} />
                  <stop offset="100%" stopColor="rgba(254,249,195,0.68)" />
                </linearGradient>
                <clipPath id="rlBoostInnerClip">
                  <circle cx="38" cy="38" r="24.2" />
                </clipPath>
              </defs>
              {/* Inner rising/draining liquid boost core (direct rAF DOM update) */}
              <g clipPath="url(#rlBoostInnerClip)">
                <rect
                  ref={boostLiquidRectRef}
                  x="13"
                  y="13.5"
                  width="50"
                  height="49"
                  fill="url(#rlBoostLiquid)"
                />
              </g>
              {/* Outer dark metallic bezel ring */}
              <circle
                cx="38"
                cy="38"
                r="35.5"
                fill="none"
                stroke={isActive ? 'rgba(254,240,138,0.92)' : 'rgba(255,255,255,0.16)'}
                strokeWidth={isActive ? '1.8' : '1.3'}
              />
              {/* Background recessed meter track (starts at 130° bottom-left, sweeps 280° clockwise) */}
              <circle
                cx="38"
                cy="38"
                r={r}
                fill="none"
                stroke="rgba(0,0,0,0.66)"
                strokeWidth="6.4"
                strokeDasharray={`${arcLen} ${circ}`}
                strokeLinecap="round"
                transform="rotate(130 38 38)"
              />
              {/* Active blazing orange-to-gold boost fill arc (GPU-smooth strokeDashoffset) */}
              <circle
                ref={boostArcCircleRef}
                cx="38"
                cy="38"
                r={r}
                fill="none"
                stroke="url(#rlBoostGrad)"
                strokeWidth={isActive ? '6.9' : '6.2'}
                strokeLinecap="butt"
                transform="rotate(130 38 38)"
              />
              {/* Glowing spark orb traveling smoothly at the leading edge of the arc */}
              <circle
                ref={boostTipDotRef}
                cx="38"
                cy="38"
                r={isActive ? '4.1' : '3.2'}
                fill="#ffffff"
                opacity="0"
              />
              {/* Inner dial bevel */}
              <circle
                cx="38"
                cy="38"
                r="24.5"
                fill="none"
                stroke={isActive ? 'rgba(255,255,255,0.62)' : 'rgba(251,146,60,0.34)'}
                strokeWidth="1.2"
              />
            </svg>

            {/* Bold italic Rocket League boost numeral (updated directly at display refresh rate) */}
            <span
              ref={boostNumSpanRef}
              suppressHydrationWarning
              className={`relative z-10 font-mono-nums text-[23px] font-black italic leading-none tracking-tight -mt-0.5 ${
                isActive
                  ? 'text-slate-950'
                  : isEmpty
                    ? 'text-slate-500'
                    : 'text-amber-100'
              }`}
              style={{
                fontFamily: "'Barlow Condensed', 'Cairo', sans-serif",
                textShadow: isActive
                  ? 'none'
                  : isEmpty
                    ? 'none'
                    : '0 0 10px rgba(251,146,60,0.85), 0 2px 4px rgba(0,0,0,0.85)',
              }}
            />

            {/* Bottom flame badge sitting right in the classic RL gauge opening */}
            <span className="relative z-10 inline-flex items-center gap-0.5 mt-0.5 pointer-events-none">
              <Flame
                className={`w-3 h-3 ${
                  isActive
                    ? 'text-slate-950 fill-slate-950'
                    : isEmpty
                      ? 'text-slate-500'
                      : 'text-amber-400 fill-amber-400/70'
                }`}
              />
              <span
                className={`text-[7.5px] font-black uppercase tracking-wider leading-none ${
                  isActive
                    ? 'text-slate-950'
                    : isEmpty
                      ? 'text-slate-500'
                      : 'text-amber-300/95'
                }`}
              >
                {isEn ? 'BOOST' : 'نيترو'}
              </span>
            </span>
          </button>
        );
      })()}

      {/* 6. Powerslide / Drift (Compact sculpted dark tactical circle) */}
      <button
        type="button"
        aria-label={isEn ? 'Drift' : 'تفحيط'}
        style={{
          ...slotStyle('drift'),
          borderColor: activeBtns.drift
            ? 'rgba(233, 213, 255, 0.96)'
            : 'rgba(192, 132, 252, 0.42)',
          background: activeBtns.drift
            ? 'radial-gradient(circle at 35% 30%, #d8b4fe 0%, #9333ea 60%, #4c1d95 100%)'
            : 'radial-gradient(circle at 35% 28%, rgba(44,24,72,0.88) 0%, rgba(18,10,32,0.86) 65%, rgba(8,5,16,0.94) 100%)',
          boxShadow: activeBtns.drift
            ? '0 0 18px rgba(168,85,247,0.65), 0 4px 12px rgba(0,0,0,0.55)'
            : 'inset 0 1px 1px rgba(233,213,255,0.22), 0 6px 16px rgba(0,0,0,0.48)',
        }}
        onTouchStart={(e) => {
          if (!allowDrift || driftContactRef.current !== null) return;
          const t = e.changedTouches[0];
          if (!t) return;
          e.preventDefault();
          driftContactRef.current = { kind: 'touch', id: t.identifier };
          markBtn('drift', true);
          tapHaptic(10);
          onVirtualInput({ drift: true });
        }}
        onTouchEnd={(e) => {
          const c = driftContactRef.current;
          if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
          e.preventDefault();
          driftContactRef.current = null;
          markBtn('drift', false);
          onVirtualInput({ drift: false });
        }}
        onTouchCancel={(e) => {
          const c = driftContactRef.current;
          if (!c || c.kind !== 'touch' || !findChangedTouch(e.changedTouches, c.id)) return;
          driftContactRef.current = null;
          markBtn('drift', false);
          onVirtualInput({ drift: false });
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch' || !allowDrift || driftContactRef.current !== null) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          driftContactRef.current = { kind: 'mouse', id: e.pointerId };
          markBtn('drift', true);
          tapHaptic(10);
          onVirtualInput({ drift: true });
        }}
        onPointerUp={(e) => {
          const c = driftContactRef.current;
          if (c && c.kind === 'mouse' && c.id === e.pointerId) {
            driftContactRef.current = null;
            markBtn('drift', false);
            onVirtualInput({ drift: false });
          }
        }}
        onPointerCancel={(e) => {
          const c = driftContactRef.current;
          if (c && c.kind === 'mouse' && c.id === e.pointerId) {
            driftContactRef.current = null;
            markBtn('drift', false);
            onVirtualInput({ drift: false });
          }
        }}
        className={`absolute w-[52px] h-[52px] rounded-full border-[1.5px] flex flex-col items-center justify-center select-none will-change-transform ${
          !allowDrift ? 'pointer-events-none opacity-25' : 'pointer-events-auto'
        }`}
      >
        <span className="absolute inset-1 rounded-full border border-white/12 pointer-events-none" />
        {/* Stylized twin tire skid arc icon */}
        <svg
          viewBox="0 0 24 16"
          className={`w-4 h-3 mb-0.5 pointer-events-none ${
            activeBtns.drift ? 'text-slate-950' : 'text-purple-200'
          }`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        >
          <path d="M3 13C6 6 11 4 19 4" />
          <path d="M7 14C10 9 14 8 21 8" opacity="0.6" />
        </svg>
        <span
          className={`text-[8.5px] font-black leading-none ${
            activeBtns.drift ? 'text-slate-950' : 'text-purple-100/95'
          }`}
        >
          {isEn ? 'DRIFT' : 'تفحيط'}
        </span>
      </button>

      {/* 7. Ball Cam Toggle (Sleek smoked-dark esports camera toggle) */}
      <button
        type="button"
        aria-label={isEn ? 'Toggle Ball Cam' : 'تبديل كاميرا الكرة'}
        style={{
          ...slotStyle('ballCam'),
          borderColor: ballCam
            ? 'rgba(56, 189, 248, 0.72)'
            : 'rgba(255, 255, 255, 0.18)',
          background: ballCam
            ? 'linear-gradient(180deg, rgba(12,42,74,0.9) 0%, rgba(6,20,38,0.92) 100%)'
            : 'linear-gradient(180deg, rgba(22,28,42,0.86) 0%, rgba(10,14,22,0.9) 100%)',
          boxShadow: ballCam
            ? '0 0 14px rgba(56,189,248,0.28), inset 0 1px 1px rgba(186,230,253,0.25), 0 4px 12px rgba(0,0,0,0.45)'
            : 'inset 0 1px 1px rgba(255,255,255,0.14), 0 4px 12px rgba(0,0,0,0.42)',
        }}
        onTouchStart={(e) => {
          if (!allowBallCam) return;
          e.preventDefault();
          tapHaptic(10);
          onToggleBallCam();
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch' || !allowBallCam) return;
          e.preventDefault();
          tapHaptic(10);
          onToggleBallCam();
        }}
        className={`absolute min-w-[72px] h-[36px] px-3 rounded-lg border-[1.5px] flex items-center justify-center gap-1.5 text-[10.5px] font-black tracking-wide select-none will-change-transform ${
          !allowBallCam ? 'pointer-events-none opacity-25' : 'pointer-events-auto'
        } ${ballCam ? 'text-sky-100' : 'text-slate-300'} ${
          highlightBallCam ? 'animate-tutorial-pulse ring-2 ring-sky-300' : ''
        }`}
      >
        {highlightBallCam && (
          <span className="animate-tutorial-arrow absolute -bottom-7 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-300 text-slate-950 text-[10px] font-black whitespace-nowrap border border-white/90 pointer-events-none">
            <span>{isEn ? 'Ball Cam!' : 'كاميرا الكرة!'}</span>
          </span>
        )}
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            ballCam ? 'bg-sky-400 shadow-[0_0_6px_#38bdf8]' : 'bg-slate-500'
          }`}
        />
        <Crosshair className={`w-3.5 h-3.5 ${ballCam ? 'text-sky-300' : 'text-slate-400'}`} />
        <span>{ballCam ? (isEn ? 'BALL' : 'كرة') : (isEn ? 'CAR' : 'سيارة')}</span>
      </button>
    </div>
  );
});

const ANALOG_MOBILE_BUTTONS: MobileButtonId[] = ['steerPad', 'jump', 'boost', 'drift', 'ballCam'];
const ARROWS_MOBILE_BUTTONS: MobileButtonId[] = [
  'steerPad',
  'throttleFwd',
  'throttleBack',
  'jump',
  'boost',
  'drift',
  'ballCam',
];

const MOBILE_BUTTON_LABELS_EN: Record<MobileButtonId, string> = {
  steerPad: 'Steering Pad',
  throttleFwd: 'Gas',
  throttleBack: 'Reverse',
  jump: 'Jump / Flip',
  boost: 'Boost',
  drift: 'Drift',
  ballCam: 'Ball Cam',
};

export function MobileHudEditorModal({
  lang = 'ar',
  config,
  isCssLandscape = false,
  onSave,
  onClose,
}: {
  lang?: LanguageId;
  config: MobileHudConfig;
  isCssLandscape?: boolean;
  onSave: (next: MobileHudConfig) => void;
  onClose: () => void;
}) {
  const isEn = lang === 'en';
  const [draft, setDraft] = useState<MobileHudConfig>(() => ({
    steeringMode: config.steeringMode,
    slots: { ...config.slots },
  }));
  const [selected, setSelected] = useState<MobileButtonId>('steerPad');
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [toolbarPos, setToolbarPos] = useState<{ xPct: number; yPct: number }>({
    xPct: 50,
    yPct: 2,
  });
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const toolbarDragRef = useRef<{
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const draggingRef = useRef<{
    id: MobileButtonId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const visibleButtons =
    draft.steeringMode === 'analog' ? ANALOG_MOBILE_BUTTONS : ARROWS_MOBILE_BUTTONS;
  const effectiveSelected: MobileButtonId = visibleButtons.includes(selected) ? selected : 'steerPad';
  const selectedSlot = draft.slots[effectiveSelected];

  const updateSlot = (
    id: MobileButtonId,
    patch: Partial<{ xPct: number; yPct: number; scale: number; opacity: number }>
  ) => {
    setDraft((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [id]: {
          ...prev.slots[id],
          ...patch,
        },
      },
    }));
  };

  const getLocalPointer = (clientX: number, clientY: number) => {
    if (!isCssLandscape) {
      return {
        x: clientX,
        y: clientY,
        w: window.innerWidth || 1,
        h: window.innerHeight || 1,
      };
    }
    return {
      x: clientY,
      y: (window.innerWidth || 1) - clientX,
      w: window.innerHeight || 1,
      h: window.innerWidth || 1,
    };
  };

  const [editorViewportScale, setEditorViewportScale] = useState(
    () => getEffectiveScreenMetrics(isCssLandscape).uiScale
  );

  useEffect(() => {
    const syncEditorScale = () => {
      setEditorViewportScale(getEffectiveScreenMetrics(isCssLandscape).uiScale);
    };
    syncEditorScale();
    window.addEventListener('resize', syncEditorScale);
    window.addEventListener('orientationchange', syncEditorScale);
    window.visualViewport?.addEventListener('resize', syncEditorScale);
    return () => {
      window.removeEventListener('resize', syncEditorScale);
      window.removeEventListener('orientationchange', syncEditorScale);
      window.visualViewport?.removeEventListener('resize', syncEditorScale);
    };
  }, [isCssLandscape]);

  const handleDragStart = (id: MobileButtonId, e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelected(id);
    const cur = draft.slots[id];
    const { x, y, w, h } = getLocalPointer(e.clientX, e.clientY);
    const curPxX = (cur.xPct / 100) * w;
    const curPxY = (cur.yPct / 100) * h;
    draggingRef.current = {
      id,
      pointerId: e.pointerId,
      offsetX: x - curPxX,
      offsetY: y - curPxY,
    };
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = draggingRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const { x, y, w, h } = getLocalPointer(e.clientX, e.clientY);
    const base =
      d.id === 'steerPad' && draft.steeringMode === 'arrows'
        ? { w: 126, h: 54 }
        : BUTTON_BASE_DIMS[d.id];
    const s = draft.slots[d.id];
    const hw = base.w * s.scale * editorViewportScale * 0.5;
    const hh = base.h * s.scale * editorViewportScale * 0.5;
    const minXPct = Math.min(45, Math.max(5, ((hw + 8) / w) * 100));
    const maxXPct = Math.max(55, Math.min(95, 100 - minXPct));
    const minYPct = Math.min(45, Math.max(6, ((hh + 8) / h) * 100));
    const maxYPct = Math.max(55, Math.min(94, 100 - ((hh + 8) / h) * 100));

    let xPct = Math.min(maxXPct, Math.max(minXPct, ((x - d.offsetX) / w) * 100));
    let yPct = Math.min(maxYPct, Math.max(minYPct, ((y - d.offsetY) / h) * 100));
    if (snapToGrid) {
      xPct = Math.round(xPct / 2.5) * 2.5;
      yPct = Math.round(yPct / 2.5) * 2.5;
    }
    updateSlot(d.id, { xPct: Math.round(xPct * 10) / 10, yPct: Math.round(yPct * 10) / 10 });
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = draggingRef.current;
    if (d && d.pointerId === e.pointerId) {
      draggingRef.current = null;
    }
  };

  const handleToolbarDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, input, select, textarea, a, label')) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y, w, h } = getLocalPointer(e.clientX, e.clientY);
    const curPxX = (toolbarPos.xPct / 100) * w;
    const curPxY = (toolbarPos.yPct / 100) * h;
    toolbarDragRef.current = {
      pointerId: e.pointerId,
      offsetX: x - curPxX,
      offsetY: y - curPxY,
    };
  };

  const handleToolbarDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = toolbarDragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const { x, y, w, h } = getLocalPointer(e.clientX, e.clientY);
    const tbEl = toolbarRef.current;
    const tbW = tbEl?.offsetWidth || Math.min(780, w * 0.96);
    const tbH = tbEl?.offsetHeight || 170;
    const halfW = tbW * 0.5;
    const minX = Math.min(w * 0.5, halfW + 8);
    const maxX = Math.max(w * 0.5, w - halfW - 8);
    const minY = 6;
    const maxY = Math.max(minY, h - tbH - 6);
    const nextX = Math.min(maxX, Math.max(minX, x - d.offsetX));
    const nextY = Math.min(maxY, Math.max(minY, y - d.offsetY));
    setToolbarPos({
      xPct: Math.round((nextX / w) * 1000) / 10,
      yPct: Math.round((nextY / h) * 1000) / 10,
    });
  };

  const handleToolbarDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = toolbarDragRef.current;
    if (d && d.pointerId === e.pointerId) {
      toolbarDragRef.current = null;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#040812]/90 select-none safe-area-frame overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Mobile HUD Editor' : 'محرر أماكن أزرار اللمس'}
    >
      {/* Subtle tactical grid backdrop */}
      {snapToGrid && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(56,189,248,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.22) 1px, transparent 1px)',
            backgroundSize: '5% 5%',
          }}
        />
      )}

      {/* Movable Floating Studio Toolbar */}
      <div
        ref={toolbarRef}
        onPointerDown={handleToolbarDragStart}
        onPointerMove={handleToolbarDragMove}
        onPointerUp={handleToolbarDragEnd}
        onPointerCancel={handleToolbarDragEnd}
        style={{
          left: `${toolbarPos.xPct}%`,
          top: `${toolbarPos.yPct}%`,
          transform: 'translate3d(-50%, 0, 0)',
          touchAction: 'none',
        }}
        className="fixed z-20 w-[min(780px,96%)] max-h-[calc(var(--vp-h,100dvh)*0.48)] smooth-scroll-panel rounded-2xl border border-white/15 bg-[#0a1120]/96 p-2.5 sm:p-3.5 shadow-[0_18px_48px_rgba(0,0,0,0.7)] space-y-2.5 cursor-grab active:cursor-grabbing"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-400/50 flex items-center justify-center shrink-0">
              <Move className="w-4 h-4 text-sky-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-black text-white truncate">
                {isEn ? 'Touch HUD Layout Studio' : 'استوديو تخصيص أماكن أزرار اللمس'}
              </h2>
              <p className="text-[10px] text-slate-400 truncate">
                {isEn
                  ? `Selected: ${MOBILE_BUTTON_LABELS_EN[effectiveSelected]} (${selectedSlot.xPct.toFixed(0)}%, ${selectedSlot.yPct.toFixed(0)}%)`
                  : `المحدد: ${MOBILE_BUTTON_LABELS[effectiveSelected]} (${selectedSlot.xPct.toFixed(0)}%, ${selectedSlot.yPct.toFixed(0)}%)`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSnapToGrid((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                snapToGrid
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                  : 'bg-[#121a2b] border-white/10 text-slate-400'
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5" />
              <span>{isEn ? 'Grid Snap' : 'محاذاة شبكة'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDraft(getDefaultMobileHudConfig())}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#162033] hover:bg-[#1e2c44] border border-white/12 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Reset' : 'افتراضي'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-[11px] font-bold text-slate-300 cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>{isEn ? 'Cancel' : 'إلغاء'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black cursor-pointer whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isEn ? 'Save Layout' : 'حفظ'}</span>
            </button>
          </div>
        </div>

        {/* Button Quick Selector Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {visibleButtons.map((id) => {
            const active = effectiveSelected === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelected(id)}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black border cursor-pointer whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                    : 'bg-[#11192a] text-slate-300 border-white/10 hover:border-white/25'
                }`}
              >
                {isEn ? MOBILE_BUTTON_LABELS_EN[id] : MOBILE_BUTTON_LABELS[id]}
              </button>
            );
          })}
        </div>

        {/* Steering Style + Selected Button Size & Opacity Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center text-xs">
          <div>
            <div className="text-[10.5px] font-bold text-slate-400 mb-1 flex items-center gap-1">
              <Gamepad2 className="w-3.5 h-3.5 text-sky-400" />
              <span>{isEn ? 'Steering Mode' : 'نوع القيادة'}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                { id: 'analog', label: isEn ? '360° Analog' : 'أنالوج شامل' },
                { id: 'arrows', label: isEn ? 'Arrows + Gas' : 'أسهم + بنزين' },
              ] as Array<{ id: MobileSteeringMode; label: string }>).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, steeringMode: m.id }))}
                  className={`px-2 py-1.5 rounded-lg font-bold border text-[11px] cursor-pointer whitespace-nowrap ${
                    draft.steeringMode === m.id
                      ? 'bg-sky-500 text-slate-950 border-sky-300'
                      : 'bg-[#121a2b] text-slate-300 border-white/10'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#11192a] border border-white/10 px-2.5 py-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 mb-1">
              <span className="inline-flex items-center gap-1">
                <Sliders className="w-3 h-3 text-amber-400" />
                {isEn ? 'Button Scale' : 'حجم الزر'}
              </span>
              <span className="font-mono-nums text-amber-300">{selectedSlot.scale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.45}
              step={0.05}
              value={selectedSlot.scale}
              onChange={(e) => updateSlot(effectiveSelected, { scale: Number(e.target.value) })}
              style={{ touchAction: 'pan-x' }}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          <div className="rounded-xl bg-[#11192a] border border-white/10 px-2.5 py-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 mb-1">
              <span>{isEn ? 'Opacity' : 'الشفافية'}</span>
              <span className="font-mono-nums text-emerald-300">
                {Math.round(selectedSlot.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.35}
              max={1}
              step={0.05}
              value={selectedSlot.opacity}
              onChange={(e) => updateSlot(effectiveSelected, { opacity: Number(e.target.value) })}
              style={{ touchAction: 'pan-x' }}
              className="w-full accent-emerald-400 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Draggable Live Preview Layer */}
      <div
        dir="ltr"
        className="fixed z-10 pointer-events-none"
        style={{
          top: 'env(safe-area-inset-top, 0px)',
          right: 'env(safe-area-inset-right, 0px)',
          bottom: 'env(safe-area-inset-bottom, 0px)',
          left: 'env(safe-area-inset-left, 0px)',
        }}
      >
        {visibleButtons.map((id) => {
          const s = draft.slots[id];
          const isSel = effectiveSelected === id;
          return (
            <div
              key={id}
              onPointerDown={(e) => handleDragStart(id, e)}
              onPointerMove={handleDragMove}
              onPointerUp={handleDragEnd}
              onPointerCancel={handleDragEnd}
              style={{
                left: `${s.xPct}%`,
                top: `${s.yPct}%`,
                opacity: s.opacity,
                transform: `translate3d(-50%, -50%, 0) scale(${(s.scale * editorViewportScale).toFixed(3)})`,
                touchAction: 'none',
              }}
              className={`absolute pointer-events-auto cursor-move flex flex-col items-center justify-center font-black shadow-2xl border-2 transition-colors ${
                isSel ? 'ring-4 ring-amber-400/70 border-amber-300' : 'border-white/35'
              } ${
                id === 'steerPad'
                  ? draft.steeringMode === 'analog'
                    ? 'w-[128px] h-[128px] rounded-full bg-[#09101c]/92 text-sky-200'
                    : 'w-[126px] h-[54px] rounded-2xl bg-[#09101c]/92 text-sky-200'
                  : id === 'throttleFwd'
                    ? 'w-[52px] h-[72px] rounded-2xl bg-[#0b1f18]/92 text-emerald-200'
                    : id === 'throttleBack'
                      ? 'w-[48px] h-[54px] rounded-2xl bg-[#1c1014]/92 text-red-200'
                      : id === 'jump'
                        ? 'w-[68px] h-[68px] rounded-full bg-[#0b1b2e]/92 text-sky-200'
                        : id === 'boost'
                          ? 'w-[76px] h-[76px] rounded-full bg-[#2a1506]/92 text-amber-200'
                          : id === 'drift'
                            ? 'w-[52px] h-[52px] rounded-full bg-[#1b102c]/92 text-purple-200'
                            : 'min-w-[72px] h-[36px] px-2.5 rounded-xl bg-[#081d33]/92 text-sky-200'
              }`}
            >
              <span className="text-[11px] text-center leading-tight pointer-events-none px-1">
                {id === 'steerPad'
                  ? draft.steeringMode === 'analog'
                    ? isEn ? 'Analog\n(Drive & Steer)' : 'أنالوج\n(مشي وتوجيه)'
                    : '←  →'
                  : id === 'throttleFwd'
                    ? isEn ? 'Gas' : 'بنزين'
                    : id === 'throttleBack'
                      ? isEn ? 'Rev' : 'خلف'
                      : id === 'jump'
                        ? isEn ? 'Jump / Flip' : 'قفز / شقلبة'
                        : id === 'boost'
                          ? isEn ? 'Boost' : 'نيترو'
                          : id === 'drift'
                            ? isEn ? 'Drift' : 'تفحيط'
                            : isEn ? 'Ball Cam' : 'كاميرا'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
