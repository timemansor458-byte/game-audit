import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

let lastHapticAt = 0;

function canRunHaptics(enabled: boolean): boolean {
  if (!enabled || typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return true;
  const hasTouch =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  return hasTouch || typeof navigator?.vibrate === 'function';
}

function vibrateWebFallback(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration contexts
  }
}

/**
 * Light/medium haptic pulse for impacts, boosts, bumps, and kickoff ticks.
 */
export function triggerImpactHaptic(
  pattern: number | number[],
  enabled: boolean,
  minCooldownMs = 35
): void {
  if (!canRunHaptics(enabled)) return;
  const now = performance.now();
  if (now - lastHapticAt < minCooldownMs) return;
  lastHapticAt = now;

  if (Capacitor.isNativePlatform()) {
    const duration = Array.isArray(pattern) ? pattern[0] ?? 24 : pattern;
    if (duration >= 60) {
      void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {
        vibrateWebFallback(pattern);
      });
    } else if (duration >= 26) {
      void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {
        vibrateWebFallback(pattern);
      });
    } else {
      void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {
        vibrateWebFallback(pattern);
      });
    }
    return;
  }

  vibrateWebFallback(pattern);
}

/**
 * Strong, celebratory multi-pulse phone vibration when a goal is scored.
 * Works on both Capacitor Android native (Haptics + Android vibrator) and mobile browsers.
 */
export function triggerGoalVibration(isOwnGoalForPlayer: boolean, enabled: boolean): void {
  if (!canRunHaptics(enabled)) return;
  lastHapticAt = performance.now();

  if (Capacitor.isNativePlatform()) {
    // Celebratory double-hit + heavy rumble on Android/iOS
    if (isOwnGoalForPlayer) {
      void Haptics.notification({ type: NotificationType.Success }).catch(() => undefined);
      void Haptics.vibrate({ duration: 240 }).catch(() => undefined);
      window.setTimeout(() => {
        void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => undefined);
      }, 280);
      window.setTimeout(() => {
        void Haptics.vibrate({ duration: 180 }).catch(() => undefined);
      }, 390);
    } else {
      void Haptics.notification({ type: NotificationType.Warning }).catch(() => undefined);
      void Haptics.vibrate({ duration: 180 }).catch(() => undefined);
    }
    return;
  }

  // Mobile browser Web Vibration API pattern
  vibrateWebFallback(
    isOwnGoalForPlayer ? [140, 65, 220, 75, 160] : [110, 55, 140]
  );
}

/**
 * Crisp rumble when a car is demolished or causes a demolition.
 */
export function triggerDemolitionVibration(enabled: boolean): void {
  if (!canRunHaptics(enabled)) return;
  lastHapticAt = performance.now();

  if (Capacitor.isNativePlatform()) {
    void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => undefined);
    window.setTimeout(() => {
      void Haptics.vibrate({ duration: 150 }).catch(() => undefined);
    }, 80);
    return;
  }

  vibrateWebFallback([85, 45, 140]);
}
