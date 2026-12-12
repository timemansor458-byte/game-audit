import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Coins, Palette } from 'lucide-react';

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { h: 210, s: 0.85, v: 0.9 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 1e-6) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const s = max <= 1e-6 ? 0 : d / max;
  return { h: (h + 360) % 360, s, v: max };
}

const WHEEL_SIZE = 152;
const WHEEL_RADIUS = WHEEL_SIZE / 2 - 4;

export function ColorWheelPicker({
  slotLabel,
  price,
  unlocked,
  value,
  coins,
  isEn,
  onPreviewColor,
  onSelectColor,
  onBuyWheel,
}: {
  slotLabel: string;
  price: number;
  unlocked: boolean;
  value: string;
  coins: number;
  isEn: boolean;
  onPreviewColor: (hex: string) => void;
  onSelectColor: (hex: string) => void;
  onBuyWheel: (pickedHex: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const [hsv, setHsv] = useState<{ h: number; s: number; v: number }>(() => hexToHsv(value));
  const [expanded, setExpanded] = useState(unlocked);

  useEffect(() => {
    if (!draggingRef.current) {
      setHsv((prev) => {
        const next = hexToHsv(value);
        if (next.s < 0.05) {
          return { h: prev.h, s: next.s, v: next.v };
        }
        return next;
      });
    }
  }, [value]);

  const currentHex = (() => {
    const [r, g, b] = hsvToRgb(hsv.h, hsv.s, hsv.v);
    return rgbToHex(r, g, b);
  })();

  const emitTimerRef = useRef<number | null>(null);
  const lastEmitAtRef = useRef(0);
  const pendingHsvRef = useRef<{ h: number; s: number; v: number } | null>(null);

  // Draw HSV color wheel once when expanded; brightness (v) is rendered at zero CPU cost via scrim
  useEffect(() => {
    if (!expanded) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = WHEEL_SIZE;
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const cx = size / 2;
    const cy = size / 2;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const idx = (y * size + x) * 4;
        if (dist <= WHEEL_RADIUS) {
          const sat = Math.min(1, dist / WHEEL_RADIUS);
          const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
          const [r, g, b] = hsvToRgb(angle, sat, 1);
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = dist > WHEEL_RADIUS - 1.2 ? Math.round((WHEEL_RADIUS - dist + 1.2) * 200) : 255;
        } else {
          data[idx + 3] = 0;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [expanded]);

  const commitColorNow = useCallback(
    (nextHsv: { h: number; s: number; v: number }) => {
      const [r, g, b] = hsvToRgb(nextHsv.h, nextHsv.s, nextHsv.v);
      const hex = rgbToHex(r, g, b);
      lastEmitAtRef.current = performance.now();
      if (unlocked) {
        onSelectColor(hex);
      } else {
        onPreviewColor(hex);
      }
    },
    [unlocked, onSelectColor, onPreviewColor]
  );

  const emitColor = useCallback(
    (nextHsv: { h: number; s: number; v: number }, immediate = false) => {
      pendingHsvRef.current = nextHsv;
      const elapsed = performance.now() - lastEmitAtRef.current;
      if (immediate || elapsed >= 68) {
        if (emitTimerRef.current !== null) {
          window.clearTimeout(emitTimerRef.current);
          emitTimerRef.current = null;
        }
        pendingHsvRef.current = null;
        commitColorNow(nextHsv);
        return;
      }
      if (emitTimerRef.current === null) {
        emitTimerRef.current = window.setTimeout(() => {
          emitTimerRef.current = null;
          const queued = pendingHsvRef.current;
          pendingHsvRef.current = null;
          if (queued) {
            commitColorNow(queued);
          }
        }, 68);
      }
    },
    [commitColorNow]
  );

  useEffect(() => {
    return () => {
      if (emitTimerRef.current !== null) {
        window.clearTimeout(emitTimerRef.current);
        emitTimerRef.current = null;
      }
    };
  }, []);

  const pickAtPoint = useCallback(
    (clientX: number, clientY: number, immediate = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const maxR = (rect.width / WHEEL_SIZE) * WHEEL_RADIUS;
      const dist = Math.min(maxR, Math.sqrt(dx * dx + dy * dy));
      const sat = Math.max(0, Math.min(1, dist / Math.max(1, maxR)));
      const hue = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      const next = { h: hue, s: sat, v: Math.max(0.15, hsv.v) };
      setHsv(next);
      emitColor(next, immediate);
    },
    [hsv.v, emitColor]
  );

  const canAfford = coins >= price;
  const rad = (hsv.h * Math.PI) / 180;
  const knobX = WHEEL_SIZE / 2 + Math.cos(rad) * hsv.s * WHEEL_RADIUS;
  const knobY = WHEEL_SIZE / 2 + Math.sin(rad) * hsv.s * WHEEL_RADIUS;

  return (
    <div
      className={`rounded-xl border p-2.5 transition-colors ${
        unlocked
          ? 'bg-[#0a1626] border-sky-400/40'
          : 'bg-[#121623] border-amber-400/40'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 text-start cursor-pointer min-w-0 flex-1"
        >
          <span
            className="w-7 h-7 rounded-full border-2 border-white/60 shrink-0 shadow"
            style={{
              background:
                'conic-gradient(from 0deg, #ff3b30, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)',
            }}
          />
          <div className="min-w-0">
            <div className="text-xs font-black text-white flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">
                {isEn ? `Custom Color Wheel · ${slotLabel}` : `دائرة تخصيص لون · ${slotLabel}`}
              </span>
            </div>
            <div className="text-[10px] text-slate-300 font-semibold">
              {unlocked
                ? isEn
                  ? 'Unlocked — pick any exact custom shade'
                  : 'مفتوحة — اختر أي درجة لون خاصة بك بحرية'
                : isEn
                  ? 'Highest tier color tool · Coin Unlock (No VIP)'
                  : 'أغلى وأرقى خيار ألوان · تُفتح بالعملات (بدون VIP)'}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {unlocked ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3 h-3" />
              <span>{expanded ? (isEn ? 'Hide Wheel' : 'إخفاء الدائرة') : isEn ? 'Open Wheel' : 'فتح الدائرة'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onBuyWheel(currentHex)}
              disabled={!canAfford}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black inline-flex items-center gap-1 ${
                canAfford
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                  : 'bg-slate-800 border border-white/10 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Coins className="w-3 h-3 shrink-0" />
              <span className="font-mono-nums">{price}</span>
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-col sm:flex-row items-center gap-3">
          <div className="relative shrink-0" style={{ width: WHEEL_SIZE, height: WHEEL_SIZE }}>
            <canvas
              ref={canvasRef}
              width={WHEEL_SIZE}
              height={WHEEL_SIZE}
              style={{ touchAction: 'none' }}
              onPointerDown={(e) => {
                draggingRef.current = true;
                (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
                pickAtPoint(e.clientX, e.clientY, true);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                pickAtPoint(e.clientX, e.clientY, false);
              }}
              onPointerUp={(e) => {
                if (!draggingRef.current) return;
                draggingRef.current = false;
                pickAtPoint(e.clientX, e.clientY, true);
                try {
                  (e.currentTarget as HTMLCanvasElement).releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
              className="w-full h-full rounded-full cursor-crosshair shadow-[0_0_20px_rgba(0,0,0,0.65)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-1 rounded-full bg-black"
              style={{ opacity: Math.max(0, Math.min(0.82, 1 - Math.max(0.2, hsv.v))) }}
            />
            <span
              className="pointer-events-none absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white shadow-[0_0_6px_rgba(0,0,0,0.9)]"
              style={{
                left: knobX,
                top: knobY,
                backgroundColor: currentHex,
              }}
            />
          </div>

          <div className="flex-1 w-full space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="w-7 h-7 rounded-lg border-2 border-white/60 shadow shrink-0"
                  style={{ backgroundColor: currentHex }}
                />
                <span dir="ltr" className="font-mono-nums text-xs font-black text-white">
                  {currentHex.toUpperCase()}
                </span>
              </div>
              <span className="text-[10px] font-bold text-slate-400">
                {isEn ? 'Brightness' : 'السطوع'}: {Math.round(hsv.v * 100)}%
              </span>
            </div>

            <input
              type="range"
              min={0.12}
              max={1}
              step={0.01}
              value={hsv.v}
              onChange={(e) => {
                const nextV = Number(e.target.value);
                const next = { ...hsv, v: nextV };
                setHsv(next);
                emitColor(next);
              }}
              aria-label={isEn ? 'Color Brightness' : 'سطوع اللون'}
              className="w-full accent-sky-400 cursor-pointer"
            />

            {!unlocked ? (
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold text-amber-200">
                  {isEn
                    ? 'Dragging previews on your car live — unlock once for unlimited custom shades!'
                    : 'اسحب على الدائرة للمعاينة الحية على سيارتك — اشترِها مرة واحدة لفتح كل الدرجات!'}
                </div>
                <button
                  type="button"
                  onClick={() => onBuyWheel(currentHex)}
                  disabled={!canAfford}
                  className={`w-full py-1.5 px-3 rounded-lg text-xs font-black inline-flex items-center justify-center gap-1.5 ${
                    canAfford
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 border border-white/10 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {canAfford
                      ? isEn
                        ? `Buy Color Wheel (${price} Coins)`
                        : `شراء دائرة الألوان (${price} عملة)`
                      : isEn
                        ? `Need ${price - coins} more coins`
                        : `ينقصك ${price - coins} عملة للشراء`}
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onSelectColor(currentHex)}
                className="w-full py-1.5 px-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/55 text-sky-200 text-xs font-black cursor-pointer"
              >
                {isEn ? 'Apply Custom Color' : 'تطبيق اللون المختار'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
