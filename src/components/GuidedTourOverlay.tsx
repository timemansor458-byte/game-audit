import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  GraduationCap,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getMenusTourStepMeta,
  getTourStepMeta,
  ProgressiveTourState,
  ProgressiveTourStepId,
  REGULAR_MENUS_TOUR_ORDER,
  RegularMenusTourStepId,
  TOUR_VISIBLE_ORDER,
} from '../stadium/tourProgress';

interface SkipTutorialConfirmModalProps {
  isEn: boolean;
  onConfirmSkip: () => void;
  onContinueTutorial: () => void;
}

export const SkipTutorialConfirmModal = memo(function SkipTutorialConfirmModal({
  isEn,
  onConfirmSkip,
  onContinueTutorial,
}: SkipTutorialConfirmModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onContinueTutorial();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onContinueTutorial]);

  return (
    <div
      dir={isEn ? 'ltr' : 'rtl'}
      className="fixed inset-0 z-[195] flex items-center justify-center bg-[#020612]/80 safe-area-modal-backdrop p-3"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="skip-tutorial-dialog-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-amber-400/50 bg-[#091224] p-4 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.92)] space-y-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <h3
            id="skip-tutorial-dialog-title"
            className="text-sm sm:text-base font-black text-white leading-snug"
          >
            {isEn
              ? 'Do you want to skip the entire tutorial?'
              : 'هل تريد تخطي الدليل التعليمي بالكامل؟'}
          </h3>
          <button
            type="button"
            onClick={onContinueTutorial}
            aria-label={isEn ? 'Continue Tutorial' : 'متابعة الدليل'}
            className="min-w-[36px] min-h-[36px] rounded-lg bg-white/8 hover:bg-white/16 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs font-semibold text-slate-300 leading-relaxed">
          {isEn
            ? 'All tutorial overlays will close right away and every menu and shop section will be unlocked.'
            : 'سيتم إغلاق جميع مراحل وإرشادات الدليل فوراً وفتح كافة القوائم والمتجر دون قيود.'}
        </p>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onContinueTutorial}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/18 border border-white/20 text-xs sm:text-sm font-black text-slate-100 cursor-pointer whitespace-nowrap"
          >
            {isEn ? 'Continue Tutorial' : 'متابعة الدليل'}
          </button>
          <button
            type="button"
            onClick={onConfirmSkip}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-xs sm:text-sm font-black text-white shadow-lg cursor-pointer whitespace-nowrap"
          >
            {isEn ? 'Skip Tutorial' : 'تخطي الدليل'}
          </button>
        </div>
      </div>
    </div>
  );
});

interface GuidedTourOverlayProps {
  isEn: boolean;
  tourState: ProgressiveTourState;
  menusTourStep?: RegularMenusTourStepId | null;
  hasAffordableUnownedCar: boolean;
  cheapestCarName?: string;
  cheapestCarPrice?: number;
  coins?: number;
  garageEditedBadge?: boolean;
  skipConfirmOpen?: boolean;
  onPrimaryAction: (step: ProgressiveTourStepId) => void;
  onPrevStep?: () => void;
  onJumpToPhase?: (phase: 1 | 2 | 3) => void;
  onMenusTourNext?: () => void;
  onMenusTourPrev?: () => void;
  onOpenRegularGuide?: () => void;
  onStartProgressiveTour?: () => void;
  onRequestSkipConfirm: () => void;
  onStartInteractiveTraining: () => void;
}

export const GuidedTourOverlay = memo(function GuidedTourOverlay({
  isEn,
  tourState,
  menusTourStep = null,
  hasAffordableUnownedCar,
  cheapestCarName,
  cheapestCarPrice,
  garageEditedBadge = false,
  skipConfirmOpen = false,
  onPrimaryAction,
  onPrevStep,
  onJumpToPhase,
  onMenusTourNext,
  onMenusTourPrev,
  onOpenRegularGuide,
  onStartProgressiveTour,
  onRequestSkipConfirm,
  onStartInteractiveTraining,
}: GuidedTourOverlayProps) {
  const [spotRect, setSpotRect] = useState<DOMRect | null>(null);
  const [cardSize, setCardSize] = useState<{ w: number; h: number }>({ w: 355, h: 240 });
  const cardRef = useRef<HTMLDivElement | null>(null);
  const lastScrolledStepRef = useRef<string>('');

  const isMenusMode = Boolean(menusTourStep);
  const menusMeta = useMemo(
    () => (menusTourStep ? getMenusTourStepMeta(menusTourStep) : null),
    [menusTourStep]
  );
  const progMeta = useMemo(
    () =>
      !isMenusMode && tourState.active
        ? getTourStepMeta(tourState.step, {
            hasAffordableUnownedCar,
            cheapestCarName,
            cheapestCarPrice,
          })
        : null,
    [
      isMenusMode,
      tourState.active,
      tourState.step,
      hasAffordableUnownedCar,
      cheapestCarName,
      cheapestCarPrice,
    ]
  );

  const activeKey = isMenusMode
    ? `menus:${menusTourStep}`
    : progMeta
      ? `prog:${tourState.step}`
      : '';
  const targetIdsKey = isMenusMode
    ? menusMeta?.targetIds.join('|') ?? ''
    : progMeta?.targetIds.join('|') ?? '';

  // Depend ONLY on primitive activeKey & targetIdsKey so unrelated UI updates
  // (like coin changes, thumbnail batches, or background renders) NEVER teardown
  // timers/listeners or recalculate spotlight arrows unnecessarily.
  useEffect(() => {
    if (!targetIdsKey || !activeKey) {
      setSpotRect(null);
      return;
    }

    const targetIds = targetIdsKey.split('|').filter(Boolean);
    let disposed = false;
    let rafId = 0;
    let scrollTimerId = 0;
    let observedEl: HTMLElement | null = null;
    let resizeObs: ResizeObserver | null = null;
    const timers: number[] = [];

    const findBestTarget = (): HTMLElement | null => {
      for (const tid of targetIds) {
        const el = document.querySelector(`[data-tour-id="${tid}"]`) as HTMLElement | null;
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width >= 4 && r.height >= 4) {
          return el;
        }
      }
      return null;
    };

    const syncObserverTarget = (el: HTMLElement | null) => {
      if (el === observedEl) return;
      observedEl = el;
      if (resizeObs) {
        resizeObs.disconnect();
        resizeObs = null;
      }
      if (el && typeof ResizeObserver !== 'undefined') {
        resizeObs = new ResizeObserver(() => scheduleMeasure());
        resizeObs.observe(el);
      }
    };

    const measureTarget = () => {
      if (disposed) return;
      const el = findBestTarget();
      syncObserverTarget(el);
      if (!el) {
        setSpotRect((prev) => (prev === null ? prev : null));
        return;
      }
      const r = el.getBoundingClientRect();
      setSpotRect((prev) => {
        if (
          prev &&
          Math.abs(prev.left - r.left) < 2 &&
          Math.abs(prev.top - r.top) < 2 &&
          Math.abs(prev.width - r.width) < 2 &&
          Math.abs(prev.height - r.height) < 2
        ) {
          return prev;
        }
        return r;
      });
    };

    const scheduleMeasure = () => {
      if (disposed || rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        measureTarget();
      });
    };

    // Debounce scroll re-measurements and ignore scroll events inside child scroll panels
    // (such as scrolling the Shop catalog inside tour-garage-catalog) so 60fps scrolling never stutters.
    const scheduleScrollMeasure = (ev?: Event) => {
      if (disposed) return;
      if (observedEl && ev?.target instanceof Node && observedEl.contains(ev.target)) {
        return;
      }
      if (scrollTimerId) window.clearTimeout(scrollTimerId);
      scrollTimerId = window.setTimeout(() => {
        scrollTimerId = 0;
        scheduleMeasure();
      }, 120);
    };

    if (lastScrolledStepRef.current !== activeKey) {
      lastScrolledStepRef.current = activeKey;
      timers.push(
        window.setTimeout(() => {
          if (disposed) return;
          const el = findBestTarget();
          if (el) {
            try {
              el.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'nearest' });
            } catch {
              // ignore unsupported scrollIntoView options
            }
            measureTarget();
          }
        }, 45)
      );
    }

    measureTarget();
    timers.push(window.setTimeout(measureTarget, 110));
    timers.push(window.setTimeout(measureTarget, 280));

    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('scroll', scheduleScrollMeasure, { passive: true, capture: true });
    window.visualViewport?.addEventListener('resize', scheduleMeasure, { passive: true });

    return () => {
      disposed = true;
      for (const id of timers) window.clearTimeout(id);
      if (scrollTimerId) window.clearTimeout(scrollTimerId);
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObs?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleScrollMeasure, true);
      window.visualViewport?.removeEventListener('resize', scheduleMeasure);
    };
  }, [activeKey, targetIdsKey]);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const raf = window.requestAnimationFrame(() => {
      const node = cardRef.current;
      if (!node) return;
      const r = node.getBoundingClientRect();
      if (r.width > 10 && r.height > 10) {
        setCardSize((prev) =>
          Math.abs(prev.w - r.width) > 4 || Math.abs(prev.h - r.height) > 4
            ? { w: r.width, h: r.height }
            : prev
        );
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeKey, isEn]);

  const menusIdx = menusTourStep ? Math.max(0, REGULAR_MENUS_TOUR_ORDER.indexOf(menusTourStep)) : 0;
  const progIdx = Math.max(0, TOUR_VISIBLE_ORDER.indexOf(tourState.step));
  const stepIndex = isMenusMode ? menusIdx : progIdx;
  const totalSteps = isMenusMode ? REGULAR_MENUS_TOUR_ORDER.length : TOUR_VISIBLE_ORDER.length;
  const canGoBack = isMenusMode
    ? Boolean(onMenusTourPrev) && menusIdx > 0
    : Boolean(onPrevStep) && !tourState.mandatory && progIdx > 0;
  // Skip Tutorial is ALWAYS available in every tutorial stage without exception
  const canSkip = true;

  // Keyboard navigation (Escape opens Skip confirmation, Arrow keys step Prev/Next)
  useEffect(() => {
    if (!activeKey || skipConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape' && canSkip) {
        e.preventDefault();
        onRequestSkipConfirm();
        return;
      }
      const nextKey = isEn ? 'ArrowRight' : 'ArrowLeft';
      const prevKey = isEn ? 'ArrowLeft' : 'ArrowRight';
      if (e.key === nextKey) {
        e.preventDefault();
        if (isMenusMode) onMenusTourNext?.();
        else onPrimaryAction(tourState.step);
      } else if (e.key === prevKey && canGoBack) {
        e.preventDefault();
        if (isMenusMode) onMenusTourPrev?.();
        else onPrevStep?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeKey,
    skipConfirmOpen,
    canGoBack,
    canSkip,
    isEn,
    isMenusMode,
    onMenusTourNext,
    onMenusTourPrev,
    onPrevStep,
    onPrimaryAction,
    onRequestSkipConfirm,
    tourState.step,
  ]);

  if (!isMenusMode && (!tourState.active || !progMeta)) return null;
  if (isMenusMode && !menusMeta) return null;

  const isCssRotated =
    typeof document !== 'undefined' &&
    Boolean(document.querySelector('.css-landscape-active'));
  const rawVw =
    typeof document !== 'undefined' && document.documentElement.clientWidth
      ? document.documentElement.clientWidth
      : typeof window !== 'undefined'
        ? window.innerWidth || 920
        : 920;
  const rawVh =
    typeof document !== 'undefined' && document.documentElement.clientHeight
      ? document.documentElement.clientHeight
      : typeof window !== 'undefined'
        ? window.innerHeight || 420
        : 420;
  const vw = isCssRotated ? rawVh : rawVw;
  const vh = isCssRotated ? rawVw : rawVh;
  const pad = 6;

  const hole = spotRect
    ? {
        x1: Math.max(0, Math.floor(spotRect.left - pad)),
        y1: Math.max(0, Math.floor(spotRect.top - pad)),
        x2: Math.min(vw, Math.ceil(spotRect.right + pad)),
        y2: Math.min(vh, Math.ceil(spotRect.bottom + pad)),
      }
    : null;
  const validHole = hole && hole.x2 - hole.x1 >= 6 && hole.y2 - hole.y1 >= 6 ? hole : null;

  const computeCardPos = (): { left: number; top: number } => {
    const cw = Math.min(cardSize.w, vw - 20);
    const ch = Math.min(cardSize.h, vh - 20);
    const margin = 10;
    const gap = 14;

    if (!validHole) {
      return {
        left: Math.round(Math.max(margin, (vw - cw) * 0.5)),
        top: Math.round(Math.max(margin, (vh - ch) * 0.5)),
      };
    }

    const spotCenterY = (validHole.y1 + validHole.y2) * 0.5;
    const spotCenterX = (validHole.x1 + validHole.x2) * 0.5;
    const spaceLeft = validHole.x1 - margin;
    const spaceRight = vw - validHole.x2 - margin;
    const spaceBelow = vh - validHole.y2 - margin;
    const spaceAbove = validHole.y1 - margin;

    let left = margin;
    let top = margin;

    if (spaceRight >= cw + gap && spaceRight >= spaceLeft) {
      left = validHole.x2 + gap;
      top = spotCenterY - ch * 0.5;
    } else if (spaceLeft >= cw + gap) {
      left = validHole.x1 - gap - cw;
      top = spotCenterY - ch * 0.5;
    } else if (spaceBelow >= ch + gap) {
      left = spotCenterX - cw * 0.5;
      top = validHole.y2 + gap;
    } else if (spaceAbove >= ch + gap) {
      left = spotCenterX - cw * 0.5;
      top = validHole.y1 - gap - ch;
    } else if (spaceRight >= spaceLeft && spaceRight >= 180) {
      left = vw - cw - margin;
      top = vh - ch - margin;
    } else if (spaceLeft >= 180) {
      left = margin;
      top = vh - ch - margin;
    } else {
      left = vw - cw - margin;
      top = Math.max(margin, vh - ch - margin);
    }

    return {
      left: Math.round(Math.max(margin, Math.min(vw - cw - margin, left))),
      top: Math.round(Math.max(margin, Math.min(vh - ch - margin, top))),
    };
  };

  const cardPos = computeCardPos();
  const phaseNum: 1 | 2 | 3 = isMenusMode ? 1 : (progMeta?.phase ?? 1);

  const isPhase2CustomizeStep =
    !isMenusMode &&
    (tourState.step === 'p2_tab_paint' ||
      tourState.step === 'p2_tab_decals' ||
      tourState.step === 'p2_tab_toppers' ||
      tourState.step === 'p2_tab_flags' ||
      tourState.step === 'p2_tab_exhaust' ||
      tourState.step === 'p2_tab_wheels_fx');

  const headerLabel = isMenusMode
    ? isEn
      ? 'Menus Guide · Quick Tour'
      : 'دليل القوائم التفاعلي'
    : isEn
      ? progMeta!.phaseLabelEn
      : progMeta!.phaseLabelAr;

  const titleText = isMenusMode
    ? isEn
      ? menusMeta!.titleEn
      : menusMeta!.titleAr
    : isEn
      ? progMeta!.titleEn
      : progMeta!.titleAr;

  const bodyText = isMenusMode
    ? isEn
      ? menusMeta!.bodyEn
      : menusMeta!.bodyAr
    : isEn
      ? progMeta!.bodyEn
      : progMeta!.bodyAr;

  const primaryCtaText = isMenusMode
    ? isEn
      ? menusMeta!.primaryCtaEn
      : menusMeta!.primaryCtaAr
    : progMeta?.primaryCtaAr
      ? isEn
        ? progMeta.primaryCtaEn
        : progMeta.primaryCtaAr
      : undefined;

  const bracketColorClass = isMenusMode
    ? 'border-sky-300'
    : phaseNum === 2
      ? 'border-amber-300'
      : phaseNum === 3
        ? 'border-emerald-300'
        : 'border-sky-300';

  const progressPct = Math.round(((stepIndex + 1) / totalSteps) * 100);

  return (
    <div
      className="fixed inset-0 z-[140] pointer-events-none"
      role="dialog"
      aria-modal="false"
      aria-label={isEn ? 'Interactive Game Guide' : 'الدليل التفاعلي للعبة'}
    >
      {/* 4-Panel Outer Scrim around Unblurred Spotlight Hole so real UI inside remains 100% interactive */}
      {validHole ? (
        <>
          {validHole.y1 > 0 && (
            <div
              aria-hidden="true"
              style={{ left: 0, top: 0, width: vw, height: validHole.y1 }}
              className="fixed bg-[#020612]/74 pointer-events-auto"
            />
          )}
          {vh - validHole.y2 > 0 && (
            <div
              aria-hidden="true"
              style={{
                left: 0,
                top: validHole.y2,
                width: vw,
                height: Math.max(0, vh - validHole.y2),
              }}
              className="fixed bg-[#020612]/74 pointer-events-auto"
            />
          )}
          {validHole.x1 > 0 && (
            <div
              aria-hidden="true"
              style={{
                left: 0,
                top: validHole.y1,
                width: validHole.x1,
                height: validHole.y2 - validHole.y1,
              }}
              className="fixed bg-[#020612]/74 pointer-events-auto"
            />
          )}
          {vw - validHole.x2 > 0 && (
            <div
              aria-hidden="true"
              style={{
                left: validHole.x2,
                top: validHole.y1,
                width: Math.max(0, vw - validHole.x2),
                height: validHole.y2 - validHole.y1,
              }}
              className="fixed bg-[#020612]/74 pointer-events-auto"
            />
          )}

          {/* Corner Reticle Cutout Frame */}
          <div
            aria-hidden="true"
            style={{
              left: `${validHole.x1}px`,
              top: `${validHole.y1}px`,
              width: `${validHole.x2 - validHole.x1}px`,
              height: `${validHole.y2 - validHole.y1}px`,
            }}
            className={`fixed z-[141] pointer-events-none rounded-xl border-2 ${
              isMenusMode
                ? 'border-sky-300/85'
                : phaseNum === 2
                  ? 'border-amber-300/85'
                  : phaseNum === 3
                    ? 'border-emerald-300/85'
                    : 'border-sky-300/85'
            }`}
          >
            <span className={`absolute -top-0.5 -left-0.5 w-3 h-3 border-t-2 border-l-2 rounded-tl-md ${bracketColorClass}`} />
            <span className={`absolute -top-0.5 -right-0.5 w-3 h-3 border-t-2 border-r-2 rounded-tr-md ${bracketColorClass}`} />
            <span className={`absolute -bottom-0.5 -left-0.5 w-3 h-3 border-b-2 border-l-2 rounded-bl-md ${bracketColorClass}`} />
            <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 border-b-2 border-r-2 rounded-br-md ${bracketColorClass}`} />
          </div>
        </>
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-[#020612]/74 pointer-events-auto"
        />
      )}

      {/* Floating Tour Card */}
      <div
        ref={cardRef}
        dir={isEn ? 'ltr' : 'rtl'}
        style={{ left: `${cardPos.left}px`, top: `${cardPos.top}px` }}
        className="fixed z-[142] pointer-events-auto w-[min(365px,calc(var(--vp-w,100dvw)-20px))] max-h-[calc(var(--vp-h,100dvh)-20px)] overflow-y-auto smooth-scroll-panel rounded-2xl border border-sky-400/45 bg-[#081020] p-3.5 sm:p-4 shadow-[0_22px_54px_rgba(0,0,0,0.92)] space-y-2.5"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                isMenusMode
                  ? 'bg-sky-500/20 border-sky-400/55 text-sky-300'
                  : phaseNum === 1
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                    : phaseNum === 2
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                      : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
              }`}
            >
              {isMenusMode ? (
                <BookOpen className="w-4 h-4" />
              ) : phaseNum === 2 ? (
                <Sparkles className="w-4 h-4" />
              ) : (
                <Compass className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-black tracking-wide text-amber-300">
                <span className="truncate">{headerLabel}</span>
                {!isMenusMode && tourState.mandatory && (
                  <Lock className="w-3 h-3 text-amber-200 shrink-0" />
                )}
              </div>
              <h3 className="text-[13.5px] sm:text-[15px] font-black text-white leading-snug">
                {titleText}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onRequestSkipConfirm}
            aria-label={isEn ? 'Skip Tutorial' : 'تخطي الدليل'}
            className="min-w-[36px] min-h-[36px] rounded-lg bg-white/8 hover:bg-white/16 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Phase Quick Switcher during Progressive Replay */}
        {!isMenusMode && tourState.isReplay && onJumpToPhase && (
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#050912] border border-white/10 p-1">
            <button
              type="button"
              onClick={() => onJumpToPhase(1)}
              className={`py-1.5 rounded-lg text-[10px] font-black cursor-pointer whitespace-nowrap transition-colors ${
                phaseNum === 1 ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {isEn ? '1. Match' : '1. المباراة'}
            </button>
            <button
              type="button"
              onClick={() => onJumpToPhase(2)}
              className={`py-1.5 rounded-lg text-[10px] font-black cursor-pointer whitespace-nowrap transition-colors ${
                phaseNum === 2 ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {isEn ? '2. Garage' : '2. المتجر'}
            </button>
            <button
              type="button"
              onClick={() => onJumpToPhase(3)}
              className={`py-1.5 rounded-lg text-[10px] font-black cursor-pointer whitespace-nowrap transition-colors ${
                phaseNum === 3 ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {isEn ? '3. Rooms' : '3. الغرف'}
            </button>
            <button
              type="button"
              onClick={onStartInteractiveTraining}
              className="py-1.5 rounded-lg text-[10px] font-black text-emerald-300 hover:bg-emerald-500/15 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
            >
              <GraduationCap className="w-3 h-3 shrink-0" />
              <span>{isEn ? 'Drill' : 'التدريب'}</span>
            </button>
          </div>
        )}

        {/* Instructional Body */}
        <p className="text-xs font-bold text-slate-200 leading-relaxed">{bodyText}</p>

        {/* Live Action Prompt or Confirmation */}
        {!isMenusMode && garageEditedBadge && isPhase2CustomizeStep ? (
          <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/45 px-2.5 py-1.5 text-[11px] font-black text-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              {isEn
                ? 'Customization applied live on your 3D car!'
                : 'تم تطبيق تعديلك مباشرة على سيارتك 3D!'}
            </span>
          </div>
        ) : !isMenusMode && progMeta && (progMeta.actionHintAr || progMeta.actionHintEn) ? (
          <div className="rounded-lg bg-sky-500/10 border border-sky-400/30 px-2.5 py-1.5 text-[11px] font-bold text-sky-200">
            {isEn ? progMeta.actionHintEn : progMeta.actionHintAr}
          </div>
        ) : null}

        {/* Segmented Esports Progress Track */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono-nums font-bold text-slate-400">
            <span>
              {isEn
                ? `Step ${stepIndex + 1} / ${totalSteps}`
                : `الخطوة ${stepIndex + 1} / ${totalSteps}`}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width,background-color] duration-200 ${
                isMenusMode
                  ? 'bg-sky-400'
                  : phaseNum === 1
                    ? 'bg-sky-400'
                    : phaseNum === 2
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5">
            {canGoBack && (
              <button
                type="button"
                onClick={isMenusMode ? onMenusTourPrev : onPrevStep}
                className="min-h-[40px] inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/16 text-[11px] font-black text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                {isEn ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                <span>{isEn ? 'Back' : 'السابق'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRequestSkipConfirm}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/20 text-[11px] font-black text-slate-100 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              {isEn ? 'Skip Tutorial' : 'تخطي الدليل'}
            </button>
          </div>

          {primaryCtaText && (
            <button
              type="button"
              onClick={() => {
                if (isMenusMode) {
                  onMenusTourNext?.();
                } else {
                  onPrimaryAction(tourState.step);
                }
              }}
              className={`min-h-[40px] inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer whitespace-nowrap shrink-0 shadow-lg transition-colors ${
                !isMenusMode && phaseNum === 3
                  ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                  : !isMenusMode && phaseNum === 2
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
              }`}
            >
              <span>{primaryCtaText}</span>
              {isEn ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        {/* Utility Strip: Clean Quick-Switch Actions */}
        {(onOpenRegularGuide || (isMenusMode && onStartProgressiveTour)) && (
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/10 pt-2">
            {isMenusMode && onStartProgressiveTour && (
              <button
                type="button"
                onClick={onStartProgressiveTour}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/18 hover:bg-sky-500/30 border border-sky-400/50 text-[10.5px] font-black text-sky-200 cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-3 h-3 text-sky-300 shrink-0" />
                <span>{isEn ? 'Progression Guide' : 'دليل التقدم والتجميع'}</span>
              </button>
            )}
            {onOpenRegularGuide && (
              <button
                type="button"
                onClick={onOpenRegularGuide}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-[10.5px] font-black text-amber-200 cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3 h-3 text-amber-300 shrink-0" />
                <span>{isEn ? 'All Menus Summary' : 'ملخص القوائم السريع'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
