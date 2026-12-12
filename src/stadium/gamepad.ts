import { GamepadBindings } from './types';

export interface GamepadPollResult {
  connected: boolean;
  name: string;
  throttle: number;
  steer: number;
  dodgePitch: number;
  jump: boolean;
  boost: boolean;
  drift: boolean;
  rollLeft: boolean;
  rollRight: boolean;
  ballCamEdge: boolean;
  pauseEdge: boolean;
}

const DEFAULT_DEADZONE = 0.14;

export function parseGamepadButtonCode(code?: string): number | null {
  if (!code || !code.startsWith('GP_B')) return null;
  const idx = Number.parseInt(code.slice(4), 10);
  return Number.isInteger(idx) && idx >= 0 && idx <= 31 ? idx : null;
}

function readButtonAnalog(pad: Gamepad, idx: number): number {
  const btn = pad.buttons[idx];
  if (!btn) return 0;
  if (typeof btn.value === 'number' && Number.isFinite(btn.value) && btn.value > 0) {
    return btn.value;
  }
  return btn.pressed ? 1 : 0;
}

function isButtonPressed(pad: Gamepad, idx: number, threshold = 0.35): boolean {
  const btn = pad.buttons[idx];
  if (!btn) return false;
  return Boolean(btn.pressed || (typeof btn.value === 'number' && btn.value > threshold));
}

function resolveConnectedPad(pads: (Gamepad | null)[], slotOrder: number): Gamepad | null {
  if (slotOrder === 0 && pads[0]?.connected) return pads[0];
  let seen = 0;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected) {
      if (seen === slotOrder) return p;
      seen++;
    }
  }
  return null;
}

export class GamepadPoller {
  private prevBallCamPressed = false;
  private prevPausePressed = false;

  poll(
    padIndex = 0,
    out: GamepadPollResult,
    gpBindings?: GamepadBindings,
    deadzone = DEFAULT_DEADZONE
  ): GamepadPollResult {
    out.connected = false;
    out.name = '';
    out.throttle = 0;
    out.steer = 0;
    out.dodgePitch = 0;
    out.jump = false;
    out.boost = false;
    out.drift = false;
    out.rollLeft = false;
    out.rollRight = false;
    out.ballCamEdge = false;
    out.pauseEdge = false;

    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return out;
    }

    const pads = navigator.getGamepads();
    const pad = pads ? resolveConnectedPad(Array.from(pads), padIndex) : null;
    if (!pad || !pad.connected) {
      this.prevBallCamPressed = false;
      this.prevPausePressed = false;
      return out;
    }

    const dz = Math.max(0.02, Math.min(0.45, deadzone));
    const applyDeadzone = (raw: number): number => {
      const mag = Math.abs(raw);
      if (mag <= dz) return 0;
      return Math.sign(raw) * Math.min(1, (mag - dz) / Math.max(0.05, 1 - dz));
    };

    out.connected = true;
    out.name = pad.id || 'Gamepad';

    // Analog left stick X -> steering (positive = left in our car space)
    let steer = -applyDeadzone(pad.axes[0] ?? 0);

    // Custom gamepad bindings or D-pad fallback for left/right steering
    const steerLeftBtn = parseGamepadButtonCode(gpBindings?.steerLeft);
    const steerRightBtn = parseGamepadButtonCode(gpBindings?.steerRight);
    if (steerLeftBtn !== null && isButtonPressed(pad, steerLeftBtn)) steer = 1;
    else if (steerLeftBtn === null && pad.buttons[14]?.pressed) steer = 1;
    if (steerRightBtn !== null && isButtonPressed(pad, steerRightBtn)) steer = -1;
    else if (steerRightBtn === null && pad.buttons[15]?.pressed) steer = -1;
    out.steer = Math.max(-1, Math.min(1, steer));

    // Left stick Y strictly controls aerial pitch & directional dodge flip direction (never ground gas/reverse)
    const stickY = applyDeadzone(pad.axes[1] ?? 0);
    out.dodgePitch = Math.max(-1, Math.min(1, -stickY));

    // Ground Throttle strictly uses R2/RT (buttons[7]) & L2/LT (buttons[6]) or explicit custom gamepad bindings
    const fwdBtn = parseGamepadButtonCode(gpBindings?.throttleFwd);
    const backBtn = parseGamepadButtonCode(gpBindings?.throttleBack);
    const rt = fwdBtn !== null ? readButtonAnalog(pad, fwdBtn) : readButtonAnalog(pad, 7);
    const lt = backBtn !== null ? readButtonAnalog(pad, backBtn) : readButtonAnalog(pad, 6);
    out.throttle = Math.max(-1, Math.min(1, rt - lt));

    // Action buttons: honor dedicated GamepadBindings, otherwise standard PS4/Xbox layout
    const jumpIdx = parseGamepadButtonCode(gpBindings?.jump) ?? 0;
    const boostIdx = parseGamepadButtonCode(gpBindings?.boost) ?? 1;
    const driftIdx = parseGamepadButtonCode(gpBindings?.drift) ?? 2;
    const rollLIdx = parseGamepadButtonCode(gpBindings?.rollLeft) ?? 4;
    const rollRIdx = parseGamepadButtonCode(gpBindings?.rollRight) ?? 5;
    const ballCamIdx = parseGamepadButtonCode(gpBindings?.ballCam) ?? 3;
    const pauseIdx = parseGamepadButtonCode(gpBindings?.pause) ?? 9;

    out.jump = isButtonPressed(pad, jumpIdx);
    out.boost = isButtonPressed(pad, boostIdx);
    out.drift = isButtonPressed(pad, driftIdx);
    out.rollLeft = isButtonPressed(pad, rollLIdx);
    out.rollRight = isButtonPressed(pad, rollRIdx);

    const ballCamDown = isButtonPressed(pad, ballCamIdx);
    out.ballCamEdge = ballCamDown && !this.prevBallCamPressed;
    this.prevBallCamPressed = ballCamDown;

    const pauseDown = isButtonPressed(pad, pauseIdx);
    out.pauseEdge = pauseDown && !this.prevPausePressed;
    this.prevPausePressed = pauseDown;

    return out;
  }
}
