import { useEffect, useRef, useState } from 'react';
import { UserCheck } from 'lucide-react';

export function StartSplashScreen({
  onStart,
  readyToAnimate = true,
  playerName,
  numericId,
  isEn = false,
}: {
  onStart: () => void;
  readyToAnimate?: boolean;
  playerName?: string;
  numericId?: string;
  isEn?: boolean;
}) {
  const triggeredRef = useRef(false);
  const canDismissRef = useRef(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    canDismissRef.current = false;
    if (!readyToAnimate) return;
    const unlockTimer = window.setTimeout(() => {
      canDismissRef.current = true;
    }, 220);
    return () => {
      window.clearTimeout(unlockTimer);
    };
  }, [readyToAnimate]);

  const launchStart = () => {
    if (!readyToAnimate || !canDismissRef.current || triggeredRef.current) return;
    triggeredRef.current = true;
    setLeaving(true);
    window.setTimeout(() => onStart(), 140);
  };

  useEffect(() => {
    if (!readyToAnimate) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!canDismissRef.current || triggeredRef.current) return;
      e.preventDefault();
      triggeredRef.current = true;
      setLeaving(true);
      window.setTimeout(() => onStart(), 140);
    };

    window.addEventListener('keydown', onKeyDown);

    // Lightweight gamepad polling only when a hardware gamepad is attached
    let padInterval = 0;
    const checkPads = () => {
      if (triggeredRef.current || !canDismissRef.current) return;
      try {
        const pads = navigator.getGamepads?.();
        if (!pads) return;
        let anyPad = false;
        for (let i = 0; i < pads.length; i++) {
          const p = pads[i];
          if (!p) continue;
          anyPad = true;
          if (p.buttons.some((b) => b.pressed)) {
            triggeredRef.current = true;
            setLeaving(true);
            window.setTimeout(() => onStart(), 140);
            return;
          }
        }
        if (!anyPad && padInterval) {
          window.clearInterval(padInterval);
          padInterval = 0;
        }
      } catch {
        // ignore
      }
    };
    const startPadPolling = () => {
      if (padInterval) return;
      padInterval = window.setInterval(checkPads, 220);
    };
    try {
      const initPads = navigator.getGamepads?.();
      if (initPads && Array.from(initPads).some(Boolean)) {
        startPadPolling();
      }
    } catch {
      // ignore
    }
    window.addEventListener('gamepadconnected', startPadPolling);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('gamepadconnected', startPadPolling);
      if (padInterval) window.clearInterval(padInterval);
    };
  }, [onStart, readyToAnimate]);

  const handlePointerStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    launchStart();
  };

  const cleanPlayerName = (playerName || '').trim();

  return (
    <div
      dir="ltr"
      onClick={handlePointerStart}
      onTouchStart={handlePointerStart}
      role="button"
      tabIndex={0}
      aria-label="TAIME LEAGUE — Press any button to start"
      className={`fixed inset-0 z-30 flex h-full w-full flex-col items-center justify-between select-none cursor-pointer px-4 overflow-hidden bg-gradient-to-b from-[#040812]/58 via-[#040812]/28 to-[#040812]/82 transition-opacity duration-150 ${
        readyToAnimate ? '' : 'kx-splash-wait'
      } ${leaving ? 'opacity-0' : 'opacity-100'}`}
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
      }}
    >
      <div className="h-1 sm:h-4 shrink-0 pointer-events-none" aria-hidden="true" />

      {/* Center Hero Title Lockup: GPU-smooth TAIME LEAGUE + Lightweight Metallic SEASON 24 Plaque */}
      <main className="relative z-10 flex flex-col items-center justify-center w-full max-w-3xl text-center my-auto py-0.5 shrink-0">
        <div
          className="relative flex flex-col items-center text-center leading-[0.84]"
          style={{ fontFamily: "'Barlow Condensed', 'Cairo', sans-serif" }}
        >
          <span
            aria-label="TAIME"
            className="kx-fade-up font-black uppercase tracking-[-0.025em] text-white"
            style={
              {
                '--kx-delay': '40ms',
                fontSize: 'clamp(2.35rem, min(11.5vh, 14vw), 7.2rem)',
                textShadow: '0 3px 8px rgba(0, 0, 0, 0.85)',
              } as React.CSSProperties
            }
          >
            TAIME
          </span>
          <div className="relative inline-flex items-end">
            <span
              aria-label="LEAGUE"
              className="kx-fade-up font-black uppercase tracking-[-0.025em] text-white"
              style={
                {
                  '--kx-delay': '160ms',
                  fontSize: 'clamp(2.35rem, min(11.5vh, 14vw), 7.2rem)',
                  textShadow: '0 3px 8px rgba(0, 0, 0, 0.85)',
                } as React.CSSProperties
              }
            >
              LEAGUE
            </span>
            <span
              className="kx-fade-up ml-1.5 mb-1 sm:mb-2.5 text-sm sm:text-xl font-bold text-white/95"
              style={
                {
                  '--kx-delay': '260ms',
                  textShadow: '0 2px 4px rgba(0, 0, 0, 0.8)',
                } as React.CSSProperties
              }
            >
              ®
            </span>
          </div>
        </div>

        {/* Clean GPU-friendly Brushed Metallic SEASON 24 Plaque */}
        <div className="kx-plaque-in relative mt-2 sm:mt-3.5 w-[min(78%,24rem)] sm:w-[29rem]">
          <div className="-skew-x-6 p-[3px] sm:p-[4px] rounded-md bg-[#0a0e16] shadow-xl">
            <div
              className="relative py-1 sm:py-2 px-5 flex items-center justify-center overflow-hidden rounded-[4px] border-t border-white/60"
              style={{
                background:
                  'linear-gradient(108deg, #8e98a6 0%, #d4dce4 22%, #f1f5f9 40%, #9aa5b4 60%, #e2e8f0 78%, #7d8897 100%)',
              }}
            >
              <div
                className="kx-sheen pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                style={{ '--kx-delay': '0.45s' } as React.CSSProperties}
              />
              <span
                className="relative z-10 font-black italic uppercase tracking-[0.04em] text-[#0b1018] leading-none"
                style={{
                  fontSize: 'clamp(1.05rem, min(4.4vh, 5.5vw), 2.8rem)',
                  fontFamily: "'Barlow Condensed', sans-serif",
                }}
              >
                SEASON 24
              </span>
            </div>
          </div>
        </div>

        {/* Player Identity Badge */}
        {cleanPlayerName && (
          <div
            className="kx-fade-up mt-2.5 sm:mt-3.5 inline-flex items-center gap-2 rounded-full border border-sky-400/40 bg-[#071021]/88 px-3.5 py-1 shadow-lg"
            style={{ '--kx-delay': '360ms' } as React.CSSProperties}
          >
            <UserCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="text-xs sm:text-sm font-black text-white" dir="auto">
              {cleanPlayerName}
            </span>
            {numericId && (
              <span className="text-[11px] font-mono font-bold text-sky-300/90 border-l border-white/15 pl-2">
                #{numericId}
              </span>
            )}
          </div>
        )}

        {/* Press Any Button Prompt (Opacity-only breathe for zero compositing jank) */}
        <div
          className="kx-fade-up mt-3 sm:mt-5 flex flex-col items-center text-center gap-1"
          style={{ '--kx-delay': '440ms' } as React.CSSProperties}
        >
          <p
            className="kx-prompt-pulse text-sm sm:text-xl font-black uppercase tracking-[0.2em] text-white"
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              textShadow: '0 2px 6px rgba(0, 0, 0, 0.9)',
            }}
          >
            PRESS ANY BUTTON TO START
          </p>
          <p
            className="text-[11px] sm:text-xs font-bold text-sky-200/90"
            style={{ textShadow: '0 1px 4px rgba(0, 0, 0, 0.9)' }}
          >
            {isEn
              ? 'CLICK, TAP SCREEN, OR PRESS ANY KEY'
              : 'اضغط في أي مكان للاستمرار'}
          </p>
        </div>
      </main>

      {/* Bottom KINETIX Studio Footer */}
      <footer
        className="kx-fade-up relative z-10 flex flex-col items-center text-center gap-0.5 pt-1 pb-0.5 shrink-0"
        style={{ '--kx-delay': '520ms' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2">
          <svg
            viewBox="0 0 120 120"
            className="w-6 h-6 sm:w-7 sm:h-7"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="kinetixOctRim" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.95" />
                <stop offset="50%" stopColor="#e2e8f0" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#fb923c" stopOpacity="0.95" />
              </linearGradient>
              <linearGradient id="kinetixBlue" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="50%" stopColor="#7dd3fc" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
              <linearGradient id="kinetixOrange" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#ea580c" />
                <stop offset="55%" stopColor="#fb923c" />
                <stop offset="100%" stopColor="#fef08a" />
              </linearGradient>
            </defs>
            <polygon
              points="36,8 84,8 112,36 112,84 84,112 36,112 8,84 8,36"
              fill="#090e18"
              stroke="url(#kinetixOctRim)"
              strokeWidth="4"
            />
            <polygon points="32,30 45,30 45,90 32,90" fill="url(#kinetixBlue)" />
            <polygon points="32,74 45,58 55,66 42,90 32,90" fill="url(#kinetixBlue)" opacity="0.9" />
            <polygon points="50,57 78,28 93,28 62,61" fill="url(#kinetixOrange)" />
            <polygon points="52,61 65,54 92,90 76,90" fill="url(#kinetixOrange)" />
          </svg>
          <span
            className="text-base sm:text-xl font-black tracking-[0.28em] text-white/95 uppercase"
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              textShadow: '0 2px 5px rgba(0, 0, 0, 0.85)',
            }}
          >
            KINETIX
          </span>
        </div>
        <p className="text-[10px] sm:text-xs text-slate-200/75 max-w-xl leading-snug">
          Copyright © 2026 KINETIX Studio. TAIME LEAGUE is a registered trademark. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
