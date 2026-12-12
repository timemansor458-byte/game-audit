import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';

interface ScrollSliderPanelProps {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  resetKey?: string | number | boolean;
  isEn?: boolean;
  stepPx?: number;
  railClassName?: string;
  alwaysShowRail?: boolean;
  hideRail?: boolean;
}

/**
 * Reusable scrollable container with a tactile ▲ draggable vertical slider ▼ rail
 * that automatically appears whenever content overflows vertically.
 */
export function ScrollSliderPanel({
  children,
  className = '',
  contentClassName = '',
  resetKey,
  isEn = false,
  stepPx = 190,
  railClassName = '',
  alwaysShowRail = false,
  hideRail = false,
}: ScrollSliderPanelProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);
  const [state, setState] = useState({ pct: 0, canScroll: false });

  const sync = useCallback(() => {
    const el = boxRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    const canScroll = maxScroll > 10;
    const pct = canScroll ? Math.round((el.scrollTop / maxScroll) * 1000) : 0;
    setState((prev) =>
      prev.canScroll === canScroll && Math.abs(prev.pct - pct) <= 1 ? prev : { canScroll, pct }
    );
  }, []);

  const scheduleSync = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      sync();
    });
  }, [sync]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    if (resetKey !== undefined) {
      el.scrollTop = 0;
    }
    scheduleSync();
    const t = window.setTimeout(scheduleSync, 180);
    return () => {
      window.clearTimeout(t);
    };
  }, [resetKey, scheduleSync]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    scheduleSync();
    const ro = new ResizeObserver(scheduleSync);
    ro.observe(el);
    if (el.firstElementChild) {
      ro.observe(el.firstElementChild);
    }
    window.addEventListener('resize', scheduleSync, { passive: true });
    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      ro.disconnect();
      window.removeEventListener('resize', scheduleSync);
    };
  }, [scheduleSync]);

  const showRail = !hideRail && (alwaysShowRail || state.canScroll);

  return (
    <div className={`min-w-0 min-h-0 flex items-stretch gap-1.5 ${className}`}>
      <div
        ref={boxRef}
        onScroll={scheduleSync}
        className={`flex-1 min-w-0 min-h-0 store-scroll-slider pe-0.5 ${contentClassName}`}
      >
        {children}
      </div>

      {showRail && (
        <div
          className={`shrink-0 w-7 flex flex-col items-center justify-between gap-1 rounded-lg bg-[#060a14]/95 border border-sky-400/30 py-1 px-0.5 select-none ${
            state.canScroll ? 'opacity-100' : 'opacity-35 pointer-events-none'
          } ${railClassName}`}
        >
          <button
            type="button"
            aria-label={isEn ? 'Scroll up' : 'تمرير للأعلى'}
            onClick={() => boxRef.current?.scrollBy({ top: -stepPx, behavior: 'smooth' })}
            className="w-5.5 h-5.5 rounded-md bg-white/8 hover:bg-sky-500/30 active:bg-sky-500/45 text-sky-300 text-[10px] font-black flex items-center justify-center cursor-pointer transition-colors"
          >
            ▲
          </button>
          <div className="flex-1 min-h-0 w-full flex items-center justify-center relative py-0.5">
            <input
              type="range"
              min={0}
              max={1000}
              value={state.pct}
              aria-label={isEn ? 'Vertical scroll slider' : 'شريط التمرير العمودي'}
              onChange={(e) => {
                const el = boxRef.current;
                if (!el) return;
                const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
                const val = Number(e.target.value);
                el.scrollTop = (val / 1000) * maxScroll;
                setState({ canScroll: maxScroll > 10, pct: val });
              }}
              className="rl-scroll-range"
            />
          </div>
          <button
            type="button"
            aria-label={isEn ? 'Scroll down' : 'تمرير للأسفل'}
            onClick={() => boxRef.current?.scrollBy({ top: stepPx, behavior: 'smooth' })}
            className="w-5.5 h-5.5 rounded-md bg-white/8 hover:bg-sky-500/30 active:bg-sky-500/45 text-sky-300 text-[10px] font-black flex items-center justify-center cursor-pointer transition-colors"
          >
            ▼
          </button>
        </div>
      )}
    </div>
  );
}
