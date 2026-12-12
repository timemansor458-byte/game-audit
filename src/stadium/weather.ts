import * as THREE from 'three';
import { ARENA } from './constants';
import { QualityPresetId, WeatherPresetId } from './types';

export interface WeatherState {
  rainIntensity: number; // 0..1
  fogBoost: number; // 0..1
  skyDim: number; // 0..1
  floodBoost: number; // 0..1
  lightningFlash: number; // 0..1
  wetness: number; // 0..1
}

export interface WeatherSystem {
  group: THREE.Group;
  setPreset: (preset: WeatherPresetId) => void;
  setQuality: (quality: QualityPresetId) => void;
  update: (dt: number, elapsed: number, camPos: THREE.Vector3) => WeatherState;
  dispose: () => void;
}

export function createWeatherSystem(initialQuality: QualityPresetId = 'medium'): WeatherSystem {
  const group = new THREE.Group();

  let preset: WeatherPresetId = 'dynamic';
  let quality: QualityPresetId = initialQuality;

  // Dynamic cycle timer: smoothly alternates Clear -> subtle atmospheric mist -> Clear
  let cycleTimer = 0;
  let currentFog = 0;
  let currentSkyDim = 0;
  let currentFlood = 0;

  const stateOut: WeatherState = {
    rainIntensity: 0,
    fogBoost: 0,
    skyDim: 0,
    floodBoost: 0,
    lightningFlash: 0,
    wetness: 0,
  };

  const update = (dt: number, _elapsed: number, _camPos: THREE.Vector3): WeatherState => {
    if (
      quality === 'nokia' ||
      (preset === 'clear' && currentFog < 0.001 && currentSkyDim < 0.001 && currentFlood < 0.001)
    ) {
      currentFog = 0;
      currentSkyDim = 0;
      currentFlood = 0;
      stateOut.rainIntensity = 0;
      stateOut.fogBoost = 0;
      stateOut.skyDim = 0;
      stateOut.floodBoost = 0;
      stateOut.lightningFlash = 0;
      stateOut.wetness = 0;
      return stateOut;
    }

    const safeDt = Math.min(0.05, Math.max(0.0001, dt));
    cycleTimer += safeDt;

    // Stadium has an enclosed roof/ceiling dome: rain, splashes, storm lightning, and wet turf are disabled.
    let targetFog = 0;
    let targetDim = 0;
    let targetFlood = 0;

    if (preset === 'fog') {
      targetFog = 0.65;
      targetDim = 0.20;
      targetFlood = 0.24;
    } else if (preset === 'dynamic') {
      const phase = cycleTimer % 120;
      if (phase >= 45 && phase < 75) {
        const k = Math.sin(((phase - 45) / 30) * Math.PI);
        targetFog = 0.34 * k;
        targetDim = 0.14 * k;
        targetFlood = 0.22 * k;
      }
    }

    currentFog = THREE.MathUtils.damp(currentFog, targetFog, 1.15, safeDt);
    currentSkyDim = THREE.MathUtils.damp(currentSkyDim, targetDim, 1.15, safeDt);
    currentFlood = THREE.MathUtils.damp(currentFlood, targetFlood, 1.35, safeDt);

    stateOut.rainIntensity = 0;
    stateOut.fogBoost = currentFog;
    stateOut.skyDim = currentSkyDim;
    stateOut.floodBoost = currentFlood;
    stateOut.lightningFlash = 0;
    stateOut.wetness = 0;
    return stateOut;
  };

  return {
    group,
    setPreset(next: WeatherPresetId) {
      preset = next === 'rain' || next === 'storm' ? 'clear' : next;
    },
    setQuality(next: QualityPresetId) {
      quality = next;
    },
    update,
    dispose() {},
  };
}
