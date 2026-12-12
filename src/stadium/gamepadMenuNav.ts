import { useEffect, useRef } from 'react';
import { parseGamepadButtonCode } from './gamepad';

interface GamepadMenuNavOptions {
  menuActive: boolean;
  canPauseMatch: boolean;
  pauseButtonCode?: string;
  onTogglePause: () => void;
  onBack: () => void;
}

const FOCUS_CLASS = 'gp-focus-active';

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if ((el as HTMLButtonElement).disabled) return false;
  if (el.getAttribute('aria-disabled') === 'true') return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 2 && rect.height > 2;
}

function getEffectiveZ(el: HTMLElement, fallbackOrder: number): number {
  let cur: HTMLElement | null = el;
  while (cur && cur !== document.body) {
    const zStr = window.getComputedStyle(cur).zIndex;
    const z = Number.parseFloat(zStr);
    if (Number.isFinite(z)) return z;
    cur = cur.parentElement;
  }
  return fallbackOrder * 0.001;
}

function getTopmostScope(): HTMLElement {
  const scopes = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="dialog"], [role="alertdialog"], [aria-modal="true"], [data-gp-scope="1"]'
    )
  ).filter((d) => isElementVisible(d));

  if (scopes.length > 0) {
    let best = scopes[scopes.length - 1];
    let bestZ = getEffectiveZ(best, scopes.length - 1);
    for (let i = 0; i < scopes.length; i++) {
      const cand = scopes[i];
      const effZ = getEffectiveZ(cand, i);
      // Nested child scope strictly inside current best always wins if z-index isn't lower
      const isNestedChild = best !== cand && best.contains(cand);
      const isParentOfBest = best !== cand && cand.contains(best);
      if (isParentOfBest && effZ <= bestZ) continue;
      if (isNestedChild || effZ > bestZ || (effZ === bestZ && i > scopes.indexOf(best))) {
        bestZ = effZ;
        best = cand;
      }
    }
    return best;
  }
  return document.body;
}

function getFocusableElements(scope: HTMLElement): HTMLElement[] {
  const selector = [
    'button:not([disabled])',
    'a[href]',
    'input[type="range"]:not([disabled])',
    'input[type="checkbox"]:not([disabled])',
    'input[type="radio"]:not([disabled])',
    'input[type="text"]:not([disabled])',
    'input[type="search"]:not([disabled])',
    'input[type="number"]:not([disabled])',
    'select:not([disabled])',
    '[role="button"]:not([aria-disabled="true"])',
    '[role="tab"]:not([aria-disabled="true"])',
  ].join(',');

  const all = Array.from(scope.querySelectorAll<HTMLElement>(selector));
  return all.filter((el) => {
    if (el.dataset.gpIgnore === '1') return false;
    if (el.classList.contains('rl-scroll-range')) return false;
    return isElementVisible(el);
  });
}

function pickInitialFocus(scope: HTMLElement, focusables: HTMLElement[]): HTMLElement | null {
  if (focusables.length === 0) return null;
  const preferred = focusables.find((el) => el.dataset.gpDefault === '1');
  if (preferred) return preferred;
  const nonClose = focusables.find((el) => {
    if (el.dataset.gpClose === '1') return false;
    const aria = (el.getAttribute('aria-label') || '').toLowerCase();
    if (aria === 'close' || aria === 'إغلاق' || aria.startsWith('close ') || aria.startsWith('إغلاق ')) {
      return false;
    }
    return true;
  });
  return nonClose ?? focusables[0];
}

function findScrollContainer(el: HTMLElement, root: HTMLElement): HTMLElement | null {
  let cur: HTMLElement | null = el.parentElement;
  while (cur && cur !== document.body) {
    const st = window.getComputedStyle(cur);
    const overflowY = st.overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && cur.scrollHeight > cur.clientHeight + 6) {
      return cur;
    }
    if (cur === root) break;
    cur = cur.parentElement;
  }
  const fallback = root.querySelector<HTMLElement>(
    '.smooth-scroll-panel, .store-scroll-slider, .overflow-y-auto'
  );
  if (fallback && fallback.scrollHeight > fallback.clientHeight + 6) {
    return fallback;
  }
  return null;
}

function stepRangeInput(input: HTMLInputElement, dir: -1 | 1): void {
  const min = input.min !== '' ? Number(input.min) : 0;
  const max = input.max !== '' ? Number(input.max) : 100;
  const rawStep = input.step !== '' && input.step !== 'any' ? Number(input.step) : (max - min) / 20;
  const step = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : Math.max(0.05, (max - min) / 20);
  const cur = Number(input.value);
  const next = Math.max(min, Math.min(max, (Number.isFinite(cur) ? cur : min) + dir * step));
  if (next === cur) return;

  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (nativeSetter) {
    nativeSetter.call(input, String(next));
  } else {
    input.value = String(next);
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function stepSelectInput(select: HTMLSelectElement, dir: -1 | 1): void {
  const len = select.options.length;
  if (len <= 1) return;
  let nextIdx = select.selectedIndex + dir;
  if (nextIdx < 0) nextIdx = len - 1;
  if (nextIdx >= len) nextIdx = 0;
  if (nextIdx === select.selectedIndex) return;
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
  const nextVal = select.options[nextIdx]?.value ?? '';
  if (nativeSetter) {
    nativeSetter.call(select, nextVal);
  } else {
    select.selectedIndex = nextIdx;
  }
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

function pickSpatialNext(
  current: HTMLElement,
  candidates: HTMLElement[],
  dx: number,
  dy: number
): HTMLElement | null {
  const r0 = current.getBoundingClientRect();
  const cx0 = r0.left + r0.width * 0.5;
  const cy0 = r0.top + r0.height * 0.5;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  // Pass 1: Crisp directional cone
  for (const el of candidates) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    const vx = cx - cx0;
    const vy = cy - cy0;
    const along = vx * dx + vy * dy;
    if (along <= 4) continue;
    const perp = Math.abs(vx * dy - vy * dx);
    if (perp > along * 2.6 + 48) continue;
    const score = along + perp * 2.1;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  if (best) return best;

  // Pass 2: Wide half-plane fallback (prevents grid edges from feeling dead)
  for (const el of candidates) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    const vx = cx - cx0;
    const vy = cy - cy0;
    const along = vx * dx + vy * dy;
    if (along <= 4) continue;
    const perp = Math.abs(vx * dy - vy * dx);
    const score = along + perp * 3.2;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

export function useGamepadMenuNav({
  menuActive,
  canPauseMatch,
  pauseButtonCode,
  onTogglePause,
  onBack,
}: GamepadMenuNavOptions): void {
  const optsRef = useRef({ menuActive, canPauseMatch, pauseButtonCode, onTogglePause, onBack });
  optsRef.current = { menuActive, canPauseMatch, pauseButtonCode, onTogglePause, onBack };

  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;

    let rafId = 0;
    let focusedEl: HTMLElement | null = null;
    let lastScope: HTMLElement | null = null;
    let prevA = false;
    let prevB = false;
    let prevLb = false;
    let prevRb = false;
    let prevPause = false;
    let prevDirKey = '';
    let nextDirRepeatAt = 0;

    const clearFocusClass = () => {
      if (focusedEl) {
        focusedEl.classList.remove(FOCUS_CLASS);
        focusedEl = null;
      }
    };

    const setFocused = (el: HTMLElement | null, shouldScroll = true) => {
      if (focusedEl === el) return;
      if (focusedEl) focusedEl.classList.remove(FOCUS_CLASS);
      focusedEl = el;
      if (focusedEl) {
        focusedEl.classList.add(FOCUS_CLASS);
        if (shouldScroll) {
          try {
            focusedEl.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
          } catch {
            // ignore unsupported smooth scroll
          }
        }
      }
    };

    const isPressed = (pad: Gamepad, idx: number, threshold = 0.45): boolean => {
      const b = pad.buttons[idx];
      if (!b) return false;
      return Boolean(b.pressed || (typeof b.value === 'number' && b.value > threshold));
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);

      if (document.body.dataset.rebindCapturing === '1') {
        prevA = false;
        prevB = false;
        prevLb = false;
        prevRb = false;
        prevPause = false;
        prevDirKey = '';
        return;
      }

      const opts = optsRef.current;
      const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : null;
      let pad: Gamepad | null = null;
      if (pads) {
        if (pads[0]?.connected) pad = pads[0];
        else {
          for (let i = 0; i < pads.length; i++) {
            if (pads[i]?.connected) {
              pad = pads[i];
              break;
            }
          }
        }
      }

      if (!pad) {
        prevA = false;
        prevB = false;
        prevLb = false;
        prevRb = false;
        prevPause = false;
        prevDirKey = '';
        lastScope = null;
        clearFocusClass();
        return;
      }

      const pauseIdx = parseGamepadButtonCode(opts.pauseButtonCode) ?? 9;
      const pauseDown = isPressed(pad, pauseIdx);
      const pauseEdge = pauseDown && !prevPause;
      prevPause = pauseDown;

      // Global Pause / Unpause handling when menuActive (Pause modal open or menu pause button)
      if (pauseEdge && opts.canPauseMatch && opts.menuActive) {
        opts.onTogglePause();
        return;
      }

      if (!opts.menuActive) {
        prevA = isPressed(pad, 0);
        prevB = isPressed(pad, 1);
        prevLb = isPressed(pad, 4);
        prevRb = isPressed(pad, 5);
        prevDirKey = '';
        lastScope = null;
        clearFocusClass();
        return;
      }

      const scope = getTopmostScope();
      const focusables = getFocusableElements(scope);
      const scopeChanged = scope !== lastScope;
      lastScope = scope;

      if (
        focusedEl &&
        (!focusedEl.isConnected || !scope.contains(focusedEl) || !isElementVisible(focusedEl))
      ) {
        clearFocusClass();
      }

      // Auto-focus an intuitive initial control immediately when entering a new menu/modal/drawer
      if ((scopeChanged || !focusedEl) && focusables.length > 0) {
        const initTarget = pickInitialFocus(scope, focusables);
        if (initTarget) {
          setFocused(initTarget, false);
        }
      }

      const axX = pad.axes[0] ?? 0;
      const axY = pad.axes[1] ?? 0;
      const up = isPressed(pad, 12) || axY < -0.58;
      const down = isPressed(pad, 13) || axY > 0.58;
      const left = isPressed(pad, 14) || axX < -0.58;
      const right = isPressed(pad, 15) || axX > 0.58;

      let dx = 0;
      let dy = 0;
      if (left && !right) dx = -1;
      else if (right && !left) dx = 1;
      if (up && !down) dy = -1;
      else if (down && !up) dy = 1;
      if (dx !== 0 && dy !== 0) {
        if (Math.abs(axX) >= Math.abs(axY)) dy = 0;
        else dx = 0;
      }

      const dirKey = `${dx},${dy}`;
      let dirTriggered = false;
      if (dirKey === '0,0') {
        prevDirKey = '';
      } else if (dirKey !== prevDirKey) {
        prevDirKey = dirKey;
        nextDirRepeatAt = now + 320;
        dirTriggered = true;
      } else if (now >= nextDirRepeatAt) {
        nextDirRepeatAt = now + 110;
        dirTriggered = true;
      }

      if (dirTriggered && focusables.length > 0) {
        if (!focusedEl) {
          setFocused(pickInitialFocus(scope, focusables));
        } else if (
          focusedEl instanceof HTMLInputElement &&
          focusedEl.type === 'range' &&
          dx !== 0
        ) {
          stepRangeInput(focusedEl, dx > 0 ? 1 : -1);
        } else if (focusedEl instanceof HTMLSelectElement && dx !== 0) {
          stepSelectInput(focusedEl, dx > 0 ? 1 : -1);
        } else {
          const next = pickSpatialNext(focusedEl, focusables, dx, dy);
          if (next) {
            setFocused(next);
          } else {
            const idx = focusables.indexOf(focusedEl);
            if (idx >= 0) {
              const delta = dy !== 0 ? dy : dx;
              const wrapped = focusables[(idx + delta + focusables.length) % focusables.length];
              if (wrapped) setFocused(wrapped);
            }
          }
        }
      }

      // Right stick scrolling inside active modal scroll panels
      const rightStickX = pad.axes[2] ?? 0;
      const rightStickY = pad.axes[3] ?? 0;
      if (Math.abs(rightStickY) > 0.25 || Math.abs(rightStickX) > 0.35) {
        const anchor = focusedEl ?? scope;
        const scroller = findScrollContainer(anchor, scope);
        if (scroller) {
          if (Math.abs(rightStickY) > 0.25) scroller.scrollTop += rightStickY * 14;
          if (Math.abs(rightStickX) > 0.35) scroller.scrollLeft += rightStickX * 14;
        }
      }

      const aDown = isPressed(pad, 0);
      const bDown = isPressed(pad, 1);
      const lbDown = isPressed(pad, 4);
      const rbDown = isPressed(pad, 5);
      const aEdge = aDown && !prevA;
      const bEdge = bDown && !prevB;
      const lbEdge = lbDown && !prevLb;
      const rbEdge = rbDown && !prevRb;
      prevA = aDown;
      prevB = bDown;
      prevLb = lbDown;
      prevRb = rbDown;

      if (lbEdge || rbEdge) {
        const tabs = Array.from(
          scope.querySelectorAll<HTMLElement>('[role="tab"], [data-gp-tab]')
        ).filter(isElementVisible);
        if (tabs.length > 1) {
          const activeIdx = tabs.findIndex(
            (t) =>
              t.getAttribute('aria-selected') === 'true' ||
              t.dataset.gpActive === '1'
          );
          const base = activeIdx >= 0 ? activeIdx : 0;
          const step = rbEdge ? 1 : -1;
          const targetTab = tabs[(base + step + tabs.length) % tabs.length];
          targetTab.click();
          setFocused(targetTab);
          return;
        }
      }

      if (bEdge) {
        const activeEl = document.activeElement as HTMLElement | null;
        if (
          activeEl &&
          scope.contains(activeEl) &&
          (activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement) &&
          activeEl.type !== 'range' &&
          activeEl.type !== 'checkbox' &&
          activeEl.type !== 'radio'
        ) {
          activeEl.blur();
          return;
        }
        if (scope.dataset.gpBackMode === 'close-button') {
          const localClose = scope.querySelector<HTMLElement>('[data-gp-close="1"]');
          if (localClose && isElementVisible(localClose)) {
            localClose.click();
            return;
          }
        }
        opts.onBack();
        return;
      }

      if (aEdge && focusables.length > 0) {
        const target = focusedEl && scope.contains(focusedEl) ? focusedEl : focusables[0];
        if (target) {
          setFocused(target);
          if (
            target instanceof HTMLInputElement &&
            (target.type === 'text' || target.type === 'search' || target.type === 'number')
          ) {
            target.focus();
            target.select?.();
          } else if (target instanceof HTMLSelectElement) {
            stepSelectInput(target, 1);
          } else {
            target.focus?.();
            target.click();
          }
        }
      }
    };

    const onPointerMouseDown = () => {
      clearFocusClass();
    };
    window.addEventListener('pointerdown', onPointerMouseDown, true);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', onPointerMouseDown, true);
      clearFocusClass();
    };
  }, []);
}
