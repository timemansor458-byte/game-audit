import * as THREE from 'three';
import { ARENA, BIG_BOOST_COORDS, getActiveArenaLayout } from './constants';
import { ArenaLayoutId, ArenaThemeId, QualityPresetId } from './types';

export interface TurfTextures {
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
}

interface LayoutFloorStyle {
  baseBg: string;
  bandA: string;
  bandB: string;
  weaveA: string;
  weaveB: string;
  lineColor: string;
  subLineColor: string;
  blueWashTop: string;
  blueWashMid: string;
  blueAccent: string;
  blueFill: string;
  blueInnerFill: string;
  orangeWashTop: string;
  orangeWashMid: string;
  orangeAccent: string;
  orangeFill: string;
  orangeInnerFill: string;
  centerGlow: string;
  roughLight: string;
  roughDark: string;
  grainAmt: number;
  pattern: 'grass' | 'cage_asphalt' | 'sky_hex' | 'speedway' | 'dome_violet' | 'oasis_sand' | 'royal_chevron';
}

const LAYOUT_FLOOR_STYLES: Record<ArenaLayoutId, LayoutFloorStyle> = {
  // 1. Compact Cage: dark street asphalt + industrial diamond grid + amber hazard corners
  compact: {
    baseBg: '#1c1e24',
    bandA: '#22252d',
    bandB: '#181a20',
    weaveA: 'rgba(255, 255, 255, 0.025)',
    weaveB: 'rgba(0, 0, 0, 0.09)',
    lineColor: 'rgba(248, 250, 252, 0.92)',
    subLineColor: 'rgba(250, 204, 21, 0.38)',
    blueWashTop: 'rgba(14, 165, 233, 0.25)',
    blueWashMid: 'rgba(14, 165, 233, 0.08)',
    blueAccent: 'rgba(56, 189, 248, 0.96)',
    blueFill: 'rgba(14, 165, 233, 0.16)',
    blueInnerFill: 'rgba(14, 165, 233, 0.26)',
    orangeWashTop: 'rgba(245, 158, 11, 0.26)',
    orangeWashMid: 'rgba(245, 158, 11, 0.09)',
    orangeAccent: 'rgba(251, 191, 36, 0.96)',
    orangeFill: 'rgba(245, 158, 11, 0.16)',
    orangeInnerFill: 'rgba(245, 158, 11, 0.26)',
    centerGlow: 'rgba(250, 204, 21, 0.07)',
    roughLight: 'rgb(168,168,168)',
    roughDark: 'rgb(206,206,206)',
    grainAmt: 22,
    pattern: 'cage_asphalt',
  },
  // 2. Skydeck Hex: bright glacier titanium & glowing ice-blue hexagonal tiles
  skydeck: {
    baseBg: '#1d3756',
    bandA: '#25466d',
    bandB: '#19314d',
    weaveA: 'rgba(186, 230, 253, 0.07)',
    weaveB: 'rgba(8, 22, 42, 0.07)',
    lineColor: 'rgba(240, 249, 255, 0.96)',
    subLineColor: 'rgba(125, 211, 252, 0.42)',
    blueWashTop: 'rgba(56, 189, 248, 0.30)',
    blueWashMid: 'rgba(56, 189, 248, 0.11)',
    blueAccent: 'rgba(125, 211, 252, 0.98)',
    blueFill: 'rgba(56, 189, 248, 0.19)',
    blueInnerFill: 'rgba(56, 189, 248, 0.29)',
    orangeWashTop: 'rgba(251, 146, 60, 0.28)',
    orangeWashMid: 'rgba(251, 146, 60, 0.10)',
    orangeAccent: 'rgba(253, 186, 116, 0.98)',
    orangeFill: 'rgba(251, 146, 60, 0.18)',
    orangeInnerFill: 'rgba(251, 146, 60, 0.28)',
    centerGlow: 'rgba(186, 230, 253, 0.14)',
    roughLight: 'rgb(96,96,96)',
    roughDark: 'rgb(132,132,132)',
    grainAmt: 9,
    pattern: 'sky_hex',
  },
  // 3. Classic DFH: vivid lush championship emerald mowed grass turf
  classic: {
    baseBg: '#206e31',
    bandA: '#2b863e',
    bandB: '#1c632b',
    weaveA: 'rgba(187, 247, 208, 0.055)',
    weaveB: 'rgba(8, 32, 14, 0.075)',
    lineColor: 'rgba(255, 255, 255, 0.96)',
    subLineColor: 'rgba(220, 252, 231, 0.30)',
    blueWashTop: 'rgba(14, 165, 233, 0.22)',
    blueWashMid: 'rgba(14, 165, 233, 0.08)',
    blueAccent: 'rgba(56, 189, 248, 0.95)',
    blueFill: 'rgba(14, 165, 233, 0.15)',
    blueInnerFill: 'rgba(14, 165, 233, 0.24)',
    orangeWashTop: 'rgba(249, 115, 22, 0.22)',
    orangeWashMid: 'rgba(249, 115, 22, 0.08)',
    orangeAccent: 'rgba(251, 146, 60, 0.95)',
    orangeFill: 'rgba(249, 115, 22, 0.15)',
    orangeInnerFill: 'rgba(249, 115, 22, 0.24)',
    centerGlow: 'rgba(187, 247, 208, 0.10)',
    roughLight: 'rgb(192,192,192)',
    roughDark: 'rgb(228,228,228)',
    grainAmt: 20,
    pattern: 'grass',
  },
  // 4. Long Speedway: motorsport racing tarmac with rumble strips & checkered midfield
  long: {
    baseBg: '#14161d',
    bandA: '#181b24',
    bandB: '#12141b',
    weaveA: 'rgba(255, 255, 255, 0.03)',
    weaveB: 'rgba(0, 0, 0, 0.08)',
    lineColor: 'rgba(248, 250, 252, 0.94)',
    subLineColor: 'rgba(239, 68, 68, 0.35)',
    blueWashTop: 'rgba(0, 170, 255, 0.24)',
    blueWashMid: 'rgba(0, 140, 255, 0.08)',
    blueAccent: 'rgba(56, 189, 248, 0.96)',
    blueFill: 'rgba(0, 160, 255, 0.15)',
    blueInnerFill: 'rgba(0, 160, 255, 0.25)',
    orangeWashTop: 'rgba(239, 68, 68, 0.25)',
    orangeWashMid: 'rgba(249, 115, 22, 0.09)',
    orangeAccent: 'rgba(251, 113, 133, 0.96)',
    orangeFill: 'rgba(239, 68, 68, 0.15)',
    orangeInnerFill: 'rgba(239, 68, 68, 0.25)',
    centerGlow: 'rgba(255, 255, 255, 0.06)',
    roughLight: 'rgb(138,138,138)',
    roughDark: 'rgb(174,174,174)',
    grainAmt: 16,
    pattern: 'speedway',
  },
  // 5. Wide Tactical Dome: deep royal violet-indigo synth-court with diamond radar grid
  wide: {
    baseBg: '#1c1536',
    bandA: '#251c47',
    bandB: '#17112e',
    weaveA: 'rgba(192, 132, 252, 0.06)',
    weaveB: 'rgba(0, 240, 255, 0.04)',
    lineColor: 'rgba(237, 233, 254, 0.95)',
    subLineColor: 'rgba(192, 132, 252, 0.42)',
    blueWashTop: 'rgba(0, 240, 255, 0.28)',
    blueWashMid: 'rgba(0, 200, 255, 0.10)',
    blueAccent: 'rgba(34, 211, 238, 0.98)',
    blueFill: 'rgba(0, 240, 255, 0.16)',
    blueInnerFill: 'rgba(0, 240, 255, 0.26)',
    orangeWashTop: 'rgba(236, 72, 153, 0.28)',
    orangeWashMid: 'rgba(217, 70, 239, 0.10)',
    orangeAccent: 'rgba(244, 114, 182, 0.98)',
    orangeFill: 'rgba(236, 72, 153, 0.16)',
    orangeInnerFill: 'rgba(236, 72, 153, 0.26)',
    centerGlow: 'rgba(192, 132, 252, 0.14)',
    roughLight: 'rgb(104,104,104)',
    roughDark: 'rgb(140,140,140)',
    grainAmt: 10,
    pattern: 'dome_violet',
  },
  // 6. Desert Oasis: warm golden sandstone & terracotta clay dunes
  oasis: {
    baseBg: '#9d6b3b',
    bandA: '#b37d48',
    bandB: '#8f5f32',
    weaveA: 'rgba(254, 243, 199, 0.08)',
    weaveB: 'rgba(69, 26, 3, 0.08)',
    lineColor: 'rgba(255, 251, 235, 0.95)',
    subLineColor: 'rgba(254, 215, 170, 0.42)',
    blueWashTop: 'rgba(14, 165, 233, 0.28)',
    blueWashMid: 'rgba(14, 165, 233, 0.10)',
    blueAccent: 'rgba(56, 189, 248, 0.96)',
    blueFill: 'rgba(14, 165, 233, 0.17)',
    blueInnerFill: 'rgba(14, 165, 233, 0.28)',
    orangeWashTop: 'rgba(234, 88, 12, 0.28)',
    orangeWashMid: 'rgba(234, 88, 12, 0.10)',
    orangeAccent: 'rgba(254, 215, 170, 0.96)',
    orangeFill: 'rgba(234, 88, 12, 0.18)',
    orangeInnerFill: 'rgba(234, 88, 12, 0.29)',
    centerGlow: 'rgba(254, 240, 138, 0.16)',
    roughLight: 'rgb(200,200,200)',
    roughDark: 'rgb(234,234,234)',
    grainAmt: 24,
    pattern: 'oasis_sand',
  },
  // 7. Grand Royal Coliseum: regal deep teal-emerald chevron turf with champagne-gold lines
  grand: {
    baseBg: '#114d3b',
    bandA: '#196951',
    bandB: '#0e4031',
    weaveA: 'rgba(250, 204, 21, 0.06)',
    weaveB: 'rgba(4, 24, 18, 0.08)',
    lineColor: 'rgba(254, 240, 138, 0.96)',
    subLineColor: 'rgba(250, 204, 21, 0.45)',
    blueWashTop: 'rgba(14, 165, 233, 0.24)',
    blueWashMid: 'rgba(14, 165, 233, 0.08)',
    blueAccent: 'rgba(56, 189, 248, 0.96)',
    blueFill: 'rgba(14, 165, 233, 0.15)',
    blueInnerFill: 'rgba(14, 165, 233, 0.25)',
    orangeWashTop: 'rgba(245, 158, 11, 0.27)',
    orangeWashMid: 'rgba(245, 158, 11, 0.09)',
    orangeAccent: 'rgba(250, 204, 21, 0.98)',
    orangeFill: 'rgba(245, 158, 11, 0.16)',
    orangeInnerFill: 'rgba(245, 158, 11, 0.26)',
    centerGlow: 'rgba(253, 224, 71, 0.14)',
    roughLight: 'rgb(176,176,176)',
    roughDark: 'rgb(214,214,214)',
    grainAmt: 18,
    pattern: 'royal_chevron',
  },
};

/**
 * Generates high-contrast arena turf/floor textures (albedo + roughness + bump)
 * with a genuinely distinct surface material and pattern for every single arena layout.
 */
export function createTurfTextures(
  maxAnisotropy: number,
  theme: ArenaThemeId = 'orbital',
  quality: QualityPresetId = 'medium',
  layoutId: ArenaLayoutId = getActiveArenaLayout(),
  isTouchDevice = false
): TurfTextures {
  const pal = LAYOUT_FLOOR_STYLES[layoutId] ?? LAYOUT_FLOOR_STYLES.classic;
  const isNokia = quality === 'nokia';
  const isLowOrNokia = isNokia || quality === 'low';
  const isUltra = quality === 'ultra';
  const size = isNokia
    ? 256
    : quality === 'low'
      ? 512
      : isUltra
        ? (isTouchDevice ? 2048 : 4096)
        : (isTouchDevice ? 1024 : 2048);
  const resRatio = size / 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const toX = (wx: number) => ((wx + ARENA.HALF_W) / (ARENA.HALF_W * 2)) * size;
  const toY = (wz: number) => ((wz + ARENA.HALF_L) / (ARENA.HALF_L * 2)) * size;
  const scaleX = size / (ARENA.HALF_W * 2);
  const scaleY = size / (ARENA.HALF_L * 2);
  const scaleAvg = (scaleX + scaleY) * 0.5;

  // 1. Base surface fill
  ctx.fillStyle = pal.baseBg;
  ctx.fillRect(0, 0, size, size);

  // 2. Layout-specific primary floor banding & surface architecture
  if (pal.pattern === 'royal_chevron') {
    // Luxurious V-shaped herringbone/chevron mowed stripes
    const stripeCount = 18;
    const stripeH = size / stripeCount;
    const vDrop = stripeH * 2.1;
    for (let i = -3; i < stripeCount + 4; i++) {
      const yTop = i * stripeH;
      ctx.fillStyle = i % 2 === 0 ? pal.bandA : pal.bandB;
      ctx.beginPath();
      ctx.moveTo(0, yTop);
      ctx.lineTo(size * 0.5, yTop + vDrop);
      ctx.lineTo(size, yTop);
      ctx.lineTo(size, yTop + stripeH + 1);
      ctx.lineTo(size * 0.5, yTop + vDrop + stripeH + 1);
      ctx.lineTo(0, yTop + stripeH + 1);
      ctx.closePath();
      ctx.fill();
    }
    // Fine gold inlaid border accents parallel to sidelines
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.lineWidth = Math.max(1.5, 4 * resRatio);
    ctx.strokeRect(size * 0.14, size * 0.04, size * 0.72, size * 0.92);
  } else if (pal.pattern === 'oasis_sand') {
    // Organic wind-swept desert sand dune ripples
    const duneCount = 16;
    const duneH = size / duneCount;
    for (let i = -1; i <= duneCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? pal.bandA : pal.bandB;
      ctx.beginPath();
      const baseY = i * duneH;
      ctx.moveTo(0, baseY);
      const segs = 24;
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const wave = Math.sin(u * Math.PI * 4 + i * 0.9) * duneH * 0.28;
        ctx.lineTo(u * size, baseY + wave);
      }
      for (let s = segs; s >= 0; s--) {
        const u = s / segs;
        const wave = Math.sin(u * Math.PI * 4 + (i + 1) * 0.9) * duneH * 0.28;
        ctx.lineTo(u * size, baseY + duneH + wave + 2);
      }
      ctx.closePath();
      ctx.fill();
    }
    // Subtle sun-baked sandstone stone tiles along perimeter
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.11)';
    ctx.lineWidth = Math.max(1, 3 * resRatio);
    const tileStep = size / 10;
    for (let t = 0; t <= size; t += tileStep) {
      ctx.beginPath();
      ctx.moveTo(t, 0);
      ctx.lineTo(t, size);
      ctx.stroke();
    }
  } else if (pal.pattern === 'speedway') {
    // Vertical motorsport racing lanes
    const laneCount = 8;
    const laneW = size / laneCount;
    for (let l = 0; l < laneCount; l++) {
      ctx.fillStyle = l % 2 === 0 ? pal.bandA : pal.bandB;
      ctx.fillRect(l * laneW, 0, laneW + 1, size);
    }
    // Dashed racing lane dividers
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(1.5, 4 * resRatio);
    ctx.setLineDash([36 * resRatio, 44 * resRatio]);
    for (let l = 1; l < laneCount; l++) {
      if (l === laneCount / 2) continue;
      ctx.beginPath();
      ctx.moveTo(l * laneW, size * 0.1);
      ctx.lineTo(l * laneW, size * 0.9);
      ctx.stroke();
    }
    ctx.restore();
    // Red & white FIA rumble-strip curbing along left & right sidelines
    const curbW = Math.max(6, 26 * resRatio);
    const curbSeg = Math.max(12, 48 * resRatio);
    const leftEdge = toX(-ARENA.HALF_W + 0.9);
    const rightEdge = toX(ARENA.HALF_W - 0.9) - curbW;
    for (let y = size * 0.12, cIdx = 0; y < size * 0.88; y += curbSeg, cIdx++) {
      ctx.fillStyle = cIdx % 2 === 0 ? '#ef4444' : '#f8fafc';
      ctx.fillRect(leftEdge, y, curbW, curbSeg - 1);
      ctx.fillRect(rightEdge, y, curbW, curbSeg - 1);
    }
    // Checkered start/finish stripe across midfield
    const sq = Math.max(6, 24 * resRatio);
    const midStartY = size * 0.5 - sq;
    for (let row = 0; row < 2; row++) {
      for (let x = leftEdge + curbW, col = 0; x < rightEdge; x += sq, col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(10,12,18,0.58)';
        ctx.fillRect(x, midStartY + row * sq, Math.min(sq, rightEdge - x), sq);
      }
    }
    // Subtle directional speed chevrons down center lane
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = Math.max(2, 8 * resRatio);
    for (const frac of [0.24, 0.32, 0.68, 0.76]) {
      const cyPos = size * frac;
      const dir = frac < 0.5 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(size * 0.42, cyPos - dir * 32 * resRatio);
      ctx.lineTo(size * 0.5, cyPos + dir * 24 * resRatio);
      ctx.lineTo(size * 0.58, cyPos - dir * 32 * resRatio);
      ctx.stroke();
    }
  } else {
    // Classic alternating horizontal bands along Z + cross-weave
    const bandCount = pal.pattern === 'grass' ? 14 : 12;
    const bandH = size / bandCount;
    for (let i = 0; i < bandCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? pal.bandA : pal.bandB;
      ctx.fillRect(0, i * bandH, size, bandH + 1);
    }
    const vBandCount = 12;
    const vBandW = size / vBandCount;
    for (let j = 0; j < vBandCount; j++) {
      ctx.fillStyle = j % 2 === 0 ? pal.weaveA : pal.weaveB;
      ctx.fillRect(j * vBandW, 0, vBandW, size);
    }
  }

  // 3B. Secondary tactical surface overlay per arena pattern
  if (pal.pattern === 'sky_hex') {
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.lineWidth = Math.max(1, 2.6 * resRatio);
    const r = 46 * resRatio;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let col = -1; col < size / dx + 2; col++) {
      for (let row = -1; row < size / dy + 2; row++) {
        const hcx = col * dx;
        const hcy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = hcx + Math.cos(a) * (r - 2.5 * resRatio);
          const py = hcy + Math.sin(a) * (r - 2.5 * resRatio);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        if ((col * 7 + row * 13) % 5 === 0) {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.08)';
          ctx.fill();
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (pal.pattern === 'dome_violet') {
    // Diagonal tactical diamond grid + concentric octagonal radar rings
    ctx.save();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.16)';
    ctx.lineWidth = Math.max(1, 2.2 * resRatio);
    const step = size / 12;
    for (let d = -size; d <= size * 2; d += step) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + size, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(d, size);
      ctx.lineTo(d + size, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.15)';
    ctx.lineWidth = Math.max(1, 3 * resRatio);
    for (const rFrac of [0.22, 0.34, 0.45]) {
      const rr = size * rFrac;
      ctx.beginPath();
      for (let k = 0; k <= 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const rx = size * 0.5 + Math.cos(ang) * rr;
        const ry = size * 0.5 + Math.sin(ang) * rr;
        if (k === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else if (pal.pattern === 'cage_asphalt') {
    // Industrial steel concrete joints + amber/black hazard stripes in the 4 chamfered corners
    ctx.save();
    const step = size / 8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = Math.max(1, 3 * resRatio);
    for (let g = 0; g <= size; g += step) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();
    }
    // Corner hazard warning triangles
    const hSize = size * 0.17;
    const stripeW = Math.max(6, 22 * resRatio);
    const corners: Array<[number, number, number, number]> = [
      [0, 0, 1, 1],
      [size, 0, -1, 1],
      [0, size, 1, -1],
      [size, size, -1, -1],
    ];
    for (const [cx0, cy0, sx, sy] of corners) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx0, cy0);
      ctx.lineTo(cx0 + sx * hSize, cy0);
      ctx.lineTo(cx0, cy0 + sy * hSize);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#111318';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = stripeW * 0.48;
      for (let k = -hSize; k < hSize * 2; k += stripeW) {
        ctx.beginPath();
        ctx.moveTo(cx0 + sx * k, cy0);
        ctx.lineTo(cx0, cy0 + sy * k);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // 4. Center radial glow sheen (subtly tinted by lighting theme too)
  const centerGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    24 * resRatio,
    size * 0.5,
    size * 0.5,
    size * 0.38
  );
  centerGrad.addColorStop(0, pal.centerGlow);
  centerGrad.addColorStop(
    0.65,
    theme === 'cyber'
      ? 'rgba(0, 240, 255, 0.03)'
      : theme === 'sunset'
        ? 'rgba(254, 240, 138, 0.04)'
        : 'rgba(147, 197, 253, 0.03)'
  );
  centerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = centerGrad;
  ctx.fillRect(0, 0, size, size);

  // 4B. Team Colored Zone Washes
  const halfPx = size * 0.5;
  const blueZoneGrad = ctx.createLinearGradient(0, 0, 0, halfPx);
  blueZoneGrad.addColorStop(0, pal.blueWashTop);
  blueZoneGrad.addColorStop(0.45, pal.blueWashMid);
  blueZoneGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = blueZoneGrad;
  ctx.fillRect(0, 0, size, halfPx);

  const orangeZoneGrad = ctx.createLinearGradient(0, halfPx, 0, size);
  orangeZoneGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  orangeZoneGrad.addColorStop(0.55, pal.orangeWashMid);
  orangeZoneGrad.addColorStop(1, pal.orangeWashTop);
  ctx.fillStyle = orangeZoneGrad;
  ctx.fillRect(0, halfPx, size, halfPx);

  // 5. Micro-grain variation (skip on low/nokia; fast seamless tile on Ultra 4K; full pass on Medium/High)
  let seed = 133742;
  if (!isLowOrNokia) {
    if (isUltra) {
      const tileSize = 512;
      const tileCan = document.createElement('canvas');
      tileCan.width = tileSize;
      tileCan.height = tileSize;
      const tileCtx = tileCan.getContext('2d')!;
      const tImg = tileCtx.createImageData(tileSize, tileSize);
      const tData = tImg.data;
      const grainScale = pal.grainAmt / 4096;
      for (let i = 0; i < tData.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const n2 = ((seed >>> 20) - 2048) * grainScale;
        const v = Math.max(0, Math.min(255, Math.round(128 + n2 * 2.2)));
        tData[i] = v;
        tData[i + 1] = v;
        tData[i + 2] = v;
        tData[i + 3] = 28;
      }
      tileCtx.putImageData(tImg, 0, 0);
      const pat = ctx.createPattern(tileCan, 'repeat');
      if (pat) {
        ctx.save();
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, size, size);
        ctx.restore();
      }
    } else {
      const imgData = ctx.getImageData(0, 0, size, size);
      const data = imgData.data;
      const freq = 0.026 / resRatio;
      const sinX = new Float32Array(size);
      const cosY = new Float32Array(size);
      for (let i = 0; i < size; i++) {
        sinX[i] = Math.sin(i * freq) * 4;
        cosY[i] = Math.cos(i * freq);
      }
      const grainScale = pal.grainAmt / 4096;
      for (let y = 0; y < size; y++) {
        const cyVal = cosY[y];
        let idx = y * size * 4;
        for (let x = 0; x < size; x++) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const n2 = ((seed >>> 20) - 2048) * grainScale;
          const delta = sinX[x] * cyVal + n2;
          const d85 = delta * 0.85;
          const d95 = delta * 0.95;
          data[idx] = data[idx] + d85;
          data[idx + 1] = data[idx + 1] + d95;
          data[idx + 2] = data[idx + 2] + d85;
          idx += 4;
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }

  // Perimeter vignette
  const edgeVig = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.34,
    size * 0.5,
    size * 0.5,
    size * 0.72
  );
  edgeVig.addColorStop(0, 'rgba(0,0,0,0)');
  edgeVig.addColorStop(1, 'rgba(4, 10, 18, 0.38)');
  ctx.fillStyle = edgeVig;
  ctx.fillRect(0, 0, size, size);

  // 6. ROCKET LEAGUE PITCH MARKINGS
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawChamferedPitchPath = (insetMeters: number) => {
    const left = toX(-ARENA.HALF_W + insetMeters);
    const right = toX(ARENA.HALF_W - insetMeters);
    const top = toY(-ARENA.HALF_L + insetMeters);
    const bottom = toY(ARENA.HALF_L - insetMeters);
    const cx = Math.max(0, ARENA.CORNER_CHAMFER - insetMeters) * scaleX;
    const cy = Math.max(0, ARENA.CORNER_CHAMFER - insetMeters) * scaleY;

    ctx.beginPath();
    ctx.moveTo(left + cx, top);
    ctx.lineTo(right - cx, top);
    ctx.lineTo(right, top + cy);
    ctx.lineTo(right, bottom - cy);
    ctx.lineTo(right - cx, bottom);
    ctx.lineTo(left + cx, bottom);
    ctx.lineTo(left, bottom - cy);
    ctx.lineTo(left, top + cy);
    ctx.closePath();
  };

  // Outer perimeter chalk line (inset 0.75m)
  ctx.strokeStyle = pal.lineColor;
  ctx.lineWidth = Math.max(1.5, 7 * resRatio);
  drawChamferedPitchPath(0.75);
  ctx.stroke();

  // Subtle inner track border (inset 1.35m, layout-themed technical trim)
  ctx.strokeStyle = pal.subLineColor;
  ctx.lineWidth = Math.max(1, 2.8 * resRatio);
  drawChamferedPitchPath(1.35);
  ctx.stroke();

  // Halfway Line (Z = 0)
  const midY = toY(0);
  const pLeft = toX(-ARENA.HALF_W + 0.75);
  const pRight = toX(ARENA.HALF_W - 0.75);

  // Blue-side & Orange-side high-contrast turf stripe accents alongside halfway line
  ctx.strokeStyle = pal.blueAccent;
  ctx.lineWidth = Math.max(1.5, 7 * resRatio);
  ctx.beginPath();
  ctx.moveTo(pLeft, midY - 8 * resRatio);
  ctx.lineTo(pRight, midY - 8 * resRatio);
  ctx.stroke();

  ctx.strokeStyle = pal.orangeAccent;
  ctx.lineWidth = Math.max(1.5, 7 * resRatio);
  ctx.beginPath();
  ctx.moveTo(pLeft, midY + 8 * resRatio);
  ctx.lineTo(pRight, midY + 8 * resRatio);
  ctx.stroke();

  // Main crisp halfway line
  ctx.strokeStyle = pal.lineColor;
  ctx.lineWidth = Math.max(2, 8 * resRatio);
  ctx.beginPath();
  ctx.moveTo(pLeft, midY);
  ctx.lineTo(pRight, midY);
  ctx.stroke();

  // Center Circle & Midfield Emblem
  const cx = toX(0);
  const cy = toY(0);
  const centerR = 9.2 * scaleAvg;

  // Split Blue/Orange semi-circle subtle fills inside center circle
  ctx.fillStyle = pal.blueFill;
  ctx.beginPath();
  ctx.arc(cx, cy, centerR, Math.PI, Math.PI * 2, false);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.orangeFill;
  ctx.beginPath();
  ctx.arc(cx, cy, centerR, 0, Math.PI, false);
  ctx.closePath();
  ctx.fill();

  // Outer center circle ring
  ctx.strokeStyle = pal.lineColor;
  ctx.lineWidth = Math.max(2, 8 * resRatio);
  ctx.beginPath();
  ctx.arc(cx, cy, centerR, 0, Math.PI * 2);
  ctx.stroke();

  // Inner concentric tactical ring
  ctx.strokeStyle = 'rgba(240, 250, 242, 0.58)';
  ctx.lineWidth = Math.max(1, 4 * resRatio);
  ctx.beginPath();
  ctx.arc(cx, cy, centerR * 0.56, 0, Math.PI * 2);
  ctx.stroke();

  // Distinct center crest polygon per arena layout
  ctx.strokeStyle = pal.subLineColor;
  ctx.lineWidth = Math.max(1, 3.8 * resRatio);
  ctx.beginPath();
  const crestSides =
    pal.pattern === 'sky_hex'
      ? 6
      : pal.pattern === 'cage_asphalt'
        ? 4
        : pal.pattern === 'royal_chevron' || pal.pattern === 'oasis_sand'
          ? 12
          : 8;
  const octR = centerR * 0.82;
  for (let k = 0; k <= crestSides; k++) {
    const ang = (k / crestSides) * Math.PI * 2 + Math.PI / crestSides;
    const rad =
      (pal.pattern === 'royal_chevron' || pal.pattern === 'oasis_sand') && k % 2 === 1
        ? octR * 0.72
        : octR;
    const ox = cx + Math.cos(ang) * rad;
    const oy = cy + Math.sin(ang) * rad;
    if (k === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
  }
  ctx.stroke();

  // Radial ticks on center circle
  ctx.strokeStyle = pal.lineColor;
  ctx.lineWidth = Math.max(1, 4 * resRatio);
  const tickCount = pal.pattern === 'sky_hex' ? 6 : pal.pattern === 'royal_chevron' ? 12 : 8;
  for (let k = 0; k < tickCount; k++) {
    const ang = (k / tickCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * (centerR * 0.9), cy + Math.sin(ang) * (centerR * 0.9));
    ctx.lineTo(cx + Math.cos(ang) * (centerR * 1.08), cy + Math.sin(ang) * (centerR * 1.08));
    ctx.stroke();
  }

  // Center kickoff spot
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(3, 14 * resRatio), 0, Math.PI * 2);
  ctx.fill();

  // Goal / Penalty Boxes (Blue = -Z top, Orange = +Z bottom)
  const drawEndBox = (isTopBlue: boolean) => {
    const sign = isTopBlue ? -1 : 1;
    const goalLineZ = sign * (ARENA.HALF_L - 0.75);
    const outerDepth = 12.8;
    const outerHalfW = 14.5;
    const innerDepth = 5.0;
    const innerHalfW = 9.0;
    const accentColor = isTopBlue ? pal.blueAccent : pal.orangeAccent;
    const boxFill = isTopBlue ? pal.blueFill : pal.orangeFill;
    const innerFill = isTopBlue ? pal.blueInnerFill : pal.orangeInnerFill;

    const yGoal = toY(goalLineZ);
    const yOuter = toY(goalLineZ - sign * outerDepth);
    const yInner = toY(goalLineZ - sign * innerDepth);
    const xOuterL = toX(-outerHalfW);
    const xOuterR = toX(outerHalfW);
    const xInnerL = toX(-innerHalfW);
    const xInnerR = toX(innerHalfW);

    // Rocket League painted penalty box & inner crease zone washes
    ctx.fillStyle = boxFill;
    ctx.fillRect(xOuterL, Math.min(yGoal, yOuter), xOuterR - xOuterL, Math.abs(yOuter - yGoal));

    ctx.fillStyle = innerFill;
    ctx.fillRect(xInnerL, Math.min(yGoal, yInner), xInnerR - xInnerL, Math.abs(yInner - yGoal));

    // Bright team tint band along goal line
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = Math.max(3, 14 * resRatio);
    ctx.beginPath();
    ctx.moveTo(toX(-ARENA.GOAL_HALF_W), yGoal);
    ctx.lineTo(toX(ARENA.GOAL_HALF_W), yGoal);
    ctx.stroke();

    // Outer box
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = Math.max(1.5, 7 * resRatio);
    ctx.beginPath();
    ctx.moveTo(xOuterL, yGoal);
    ctx.lineTo(xOuterL, yOuter);
    ctx.lineTo(xOuterR, yOuter);
    ctx.lineTo(xOuterR, yGoal);
    ctx.stroke();

    // Inner 6-yard goal crease box
    ctx.lineWidth = Math.max(1.2, 5.5 * resRatio);
    ctx.beginPath();
    ctx.moveTo(xInnerL, yGoal);
    ctx.lineTo(xInnerL, yInner);
    ctx.lineTo(xInnerR, yInner);
    ctx.lineTo(xInnerR, yGoal);
    ctx.stroke();

    // Rocket League semi-circular goalie arc protruding toward midfield
    const arcRadius = 6.2 * scaleAvg;
    ctx.lineWidth = Math.max(1.5, 6 * resRatio);
    ctx.beginPath();
    if (isTopBlue) {
      ctx.arc(cx, yOuter, arcRadius, 0, Math.PI, false);
    } else {
      ctx.arc(cx, yOuter, arcRadius, Math.PI, Math.PI * 2, false);
    }
    ctx.stroke();

    // Diagonal Rocket League kickoff / boost lane chevrons
    ctx.strokeStyle = 'rgba(244, 250, 245, 0.42)';
    ctx.lineWidth = Math.max(1, 4 * resRatio);
    for (const sx of [-1, 1]) {
      const startX = toX(sx * 14.5);
      const startY = toY(goalLineZ - sign * 12.8);
      const endX = toX(sx * 20.5);
      const endY = toY(goalLineZ - sign * 18.8);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }

    // Corner boost target reticles matching BIG_BOOST_COORDS
    for (const [bwx, bwz] of BIG_BOOST_COORDS) {
      if (Math.abs(bwz) < 5 || Math.sign(bwz) !== sign) continue;
      const bx = toX(bwx);
      const by = toY(bwz);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = Math.max(1, 3.5 * resRatio);
      ctx.beginPath();
      ctx.arc(bx, by, 1.15 * scaleAvg, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Kickoff cross marks (exact Rocket League straight far, offset & diagonal spawn markers)
    const drawCross = (wx: number, wz: number) => {
      const px = toX(wx);
      const py = toY(wz);
      const s = 12 * resRatio;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = Math.max(1, 3.5 * resRatio);
      ctx.beginPath();
      ctx.moveTo(px - s, py);
      ctx.lineTo(px + s, py);
      ctx.moveTo(px, py - s);
      ctx.lineTo(px, py + s);
      ctx.stroke();
    };
    drawCross(0, sign * 46.08);
    drawCross(-2.56, sign * 38.4);
    drawCross(2.56, sign * 38.4);
    drawCross(-20.48, sign * 25.6);
    drawCross(20.48, sign * 25.6);
  };

  drawEndBox(true);
  drawEndBox(false);

  // Midfield boost lane side markers
  for (const [bwx, bwz] of BIG_BOOST_COORDS) {
    if (Math.abs(bwz) > 1) continue;
    const mx = toX(bwx);
    const my = toY(0);
    ctx.strokeStyle = 'rgba(248, 252, 248, 0.6)';
    ctx.lineWidth = Math.max(1, 4 * resRatio);
    ctx.beginPath();
    ctx.arc(mx, my, 1.15 * scaleAvg, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  const albedoMap = new THREE.CanvasTexture(canvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = maxAnisotropy;
  albedoMap.needsUpdate = true;

  if (isLowOrNokia) {
    return { albedoMap, roughnessMap: null, bumpMap: null };
  }

  // 7. Matching Roughness & Bump Canvas (skipped on nokia/low; scaled for mobile touch devices)
  const rSize = isUltra
    ? (isTouchDevice ? 1024 : 2048)
    : (isTouchDevice ? 512 : 1024);
  const rCanvas = document.createElement('canvas');
  rCanvas.width = rSize;
  rCanvas.height = rSize;
  const rCtx = rCanvas.getContext('2d')!;
  const rBandCount = pal.pattern === 'grass' ? 14 : pal.pattern === 'speedway' ? 8 : 12;
  if (pal.pattern === 'speedway') {
    const rLaneW = rSize / rBandCount;
    for (let i = 0; i < rBandCount; i++) {
      rCtx.fillStyle = i % 2 === 0 ? pal.roughLight : pal.roughDark;
      rCtx.fillRect(i * rLaneW, 0, rLaneW + 1, rSize);
    }
  } else {
    const rBandH = rSize / rBandCount;
    for (let i = 0; i < rBandCount; i++) {
      rCtx.fillStyle = i % 2 === 0 ? pal.roughLight : pal.roughDark;
      rCtx.fillRect(0, i * rBandH, rSize, rBandH + 1);
    }
  }
  const rImg = rCtx.getImageData(0, 0, rSize, rSize);
  const rData = rImg.data;
  const rScale = (theme === 'sunset' ? 32 : 16) / 4096;
  for (let i = 0; i < rData.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const g = ((seed >>> 20) - 2048) * rScale;
    const raw = rData[i] + g;
    const v = raw < 85 ? 85 : raw > 250 ? 250 : raw | 0;
    rData[i] = v;
    rData[i + 1] = v;
    rData[i + 2] = v;
    rData[i + 3] = 255;
  }
  rCtx.putImageData(rImg, 0, 0);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  // Reuse roughnessMap as bumpMap (identical grayscale grain canvas) to save 50% surface map VRAM
  const bumpMap = roughnessMap;

  return { albedoMap, roughnessMap, bumpMap };
}

/**
 * Generates translucent hexagonal force-field wall / net texture (Rocket League arena glass).
 */
export function createHexWallTexture(maxAnisotropy: number, lowRes = false): THREE.CanvasTexture {
  const size = lowRes ? 256 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Subtle dark tint glass backing + brighter crisp hex mesh lines
  ctx.fillStyle = 'rgba(10, 18, 32, 0.24)';
  ctx.fillRect(0, 0, size, size);

  const r = lowRes ? 16 : 32;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);

  ctx.strokeStyle = 'rgba(205, 238, 255, 0.52)';
  ctx.lineWidth = lowRes ? 1.5 : 2.5;

  for (let col = -1; col < size / dx + 2; col++) {
    for (let row = -1; row < size / dy + 2; row++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * (r - (lowRes ? 0.8 : 1.5));
        const py = cy + Math.sin(a) * (r - (lowRes ? 0.8 : 1.5));
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates glowing hexagonal goal net texture tinted by team color.
 */
export function createGoalNetTexture(
  colorHex: string,
  maxAnisotropy: number,
  lowRes = false
): THREE.CanvasTexture {
  const size = lowRes ? 128 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(5, 8, 16, 0.46)';
  ctx.fillRect(0, 0, size, size);

  const r = lowRes ? 10 : 20;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = lowRes ? 1.6 : 2.8;

  for (let col = -1; col < size / dx + 2; col++) {
    for (let row = -1; row < size / dy + 2; row++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * (r - (lowRes ? 0.6 : 1.2));
        const py = cy + Math.sin(a) * (r - (lowRes ? 0.6 : 1.2));
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates stadium LED perimeter ribbon board texture.
 */
export function createRibbonBannerTexture(
  maxAnisotropy: number,
  lowRes = false
): THREE.CanvasTexture {
  const w = lowRes ? 512 : 1024;
  const h = lowRes ? 64 : 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.save();
  if (lowRes) ctx.scale(0.5, 0.5);
  const vw = 1024;
  const vh = 128;

  const grad = ctx.createLinearGradient(0, 0, vw, 0);
  grad.addColorStop(0, '#091526');
  grad.addColorStop(0.25, '#0c2f59');
  grad.addColorStop(0.5, '#131b2b');
  grad.addColorStop(0.75, '#59230b');
  grad.addColorStop(1, '#091526');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, vw, vh);

  // Glowing horizontal accent bars
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, vw * 0.48, 8);
  ctx.fillRect(0, vh - 8, vw * 0.48, 8);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(vw * 0.52, 0, vw * 0.48, 8);
  ctx.fillRect(vw * 0.52, vh - 8, vw * 0.48, 8);

  // Diagonal chevron graphics
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (let x = 24; x < vw; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.lineTo(x + 22, 22);
    ctx.lineTo(x + 6, vh - 22);
    ctx.lineTo(x - 16, vh - 22);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 48px "Barlow Condensed", "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAIM   ·   ZT   ·   TAIM   ·   ZT   ·   TAIM   ·   ZT', vw * 0.5, vh * 0.52);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Redraws live match score, clock, and status onto the Jumbotron canvas.
 */
export function drawJumbotronScore(
  canvas: HTMLCanvasElement,
  blueScore: number,
  orangeScore: number,
  clockText: string,
  statusText: string,
  highlightWinner: 'blue' | 'orange' | null = null
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cw = canvas.width;
  const ch = canvas.height;
  const isCompact = cw < 400;
  const w = 512;
  const h = 256;

  ctx.save();
  ctx.setTransform(cw / w, 0, 0, ch / h, 0, 0);

  // Deep LED cabinet background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#09101f');
  bgGrad.addColorStop(1, '#04070f');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle top & bottom chrome accent stripes
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.fillRect(0, 0, w, 4);
  ctx.fillRect(0, h - 4, w, 4);

  const panelY = 18;
  const panelH = h - 54;
  const panelW = 148;

  // Left BLUE goal panel
  const blueGrad = ctx.createLinearGradient(14, panelY, 14, panelY + panelH);
  blueGrad.addColorStop(0, highlightWinner === 'blue' ? '#0ea5e9' : '#0284c7');
  blueGrad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = blueGrad;
  ctx.fillRect(14, panelY, panelW, panelH);

  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(14, panelY, panelW, 7);
  if (highlightWinner === 'blue') {
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, panelY, panelW, panelH);
  }

  // Right ORANGE goal panel
  const orangeX = w - 14 - panelW;
  const orangeGrad = ctx.createLinearGradient(orangeX, panelY, orangeX, panelY + panelH);
  orangeGrad.addColorStop(0, highlightWinner === 'orange' ? '#f97316' : '#ea580c');
  orangeGrad.addColorStop(1, '#7c2d12');
  ctx.fillStyle = orangeGrad;
  ctx.fillRect(orangeX, panelY, panelW, panelH);

  ctx.fillStyle = '#fb923c';
  ctx.fillRect(orangeX, panelY, panelW, 7);
  if (highlightWinner === 'orange') {
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 4;
    ctx.strokeRect(orangeX, panelY, panelW, panelH);
  }

  // Center clock & status panel
  const midX = 172;
  const midW = w - 344;
  const midGrad = ctx.createLinearGradient(midX, panelY, midX, panelY + panelH);
  midGrad.addColorStop(0, '#131d31');
  midGrad.addColorStop(1, '#090f1d');
  ctx.fillStyle = midGrad;
  ctx.fillRect(midX, panelY, midW, panelH);
  ctx.strokeStyle =
    highlightWinner === 'blue'
      ? 'rgba(56, 189, 248, 0.7)'
      : highlightWinner === 'orange'
        ? 'rgba(251, 146, 60, 0.7)'
        : 'rgba(226, 232, 240, 0.22)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(midX, panelY, midW, panelH);

  // Team labels
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 18px "Barlow Condensed", "Rajdhani", sans-serif';
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText('BLUE', 14 + panelW * 0.5, panelY + 28);
  ctx.fillStyle = '#ffedd5';
  ctx.fillText('ORANGE', orangeX + panelW * 0.5, panelY + 28);

  // Big bold goal numerals
  ctx.font = 'italic 900 108px "Barlow Condensed", "Impact", sans-serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.fillText(String(blueScore), 14 + panelW * 0.5 + 3, panelY + panelH * 0.62 + 3);
  ctx.fillText(String(orangeScore), orangeX + panelW * 0.5 + 3, panelY + panelH * 0.62 + 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(blueScore), 14 + panelW * 0.5, panelY + panelH * 0.62);
  ctx.fillText(String(orangeScore), orangeX + panelW * 0.5, panelY + panelH * 0.62);

  if (highlightWinner) {
    const winX = highlightWinner === 'blue' ? 14 : orangeX;
    ctx.fillStyle = highlightWinner === 'blue' ? '#bae6fd' : '#fed7aa';
    ctx.font = '900 12px "Barlow Condensed", sans-serif';
    ctx.fillText('★ WINNER ★', winX + panelW * 0.5, panelY + panelH - 13);
  }

  // Center digital clock / FINAL
  const isLongClock = clockText.length > 5;
  ctx.font = `900 ${isLongClock ? 42 : 52}px "Barlow Condensed", monospace`;
  ctx.fillStyle = highlightWinner ? '#fde047' : '#f8fafc';
  ctx.fillText(clockText, w * 0.5, panelY + panelH * 0.40);

  // Divider line inside center box
  ctx.fillStyle = highlightWinner ? 'rgba(253, 224, 71, 0.45)' : 'rgba(148, 163, 184, 0.25)';
  ctx.fillRect(midX + 18, panelY + panelH * 0.62, midW - 36, 2);

  // Status text
  ctx.font = '900 19px "Barlow Condensed", sans-serif';
  ctx.fillStyle =
    highlightWinner === 'blue'
      ? '#7dd3fc'
      : highlightWinner === 'orange'
        ? '#fdba74'
        : statusText === 'KICKOFF'
          ? '#38bdf8'
          : '#94a3b8';
  ctx.fillText(statusText.toUpperCase(), w * 0.5, panelY + panelH * 0.79);

  // Clean bottom branding bar (uppercase TAIME · ZT only)
  ctx.fillStyle = '#050914';
  ctx.fillRect(14, h - 29, w - 28, 19);
  ctx.font = '800 13px "Barlow Condensed", sans-serif';
  ctx.fillStyle = highlightWinner ? '#cbd5e1' : '#64748b';
  ctx.fillText('TAIME   •   ZT', w * 0.5, h - 19);

  // Faint LED scanlines for broadcast realism (skip on compact Nokia/low canvas)
  if (!isCompact) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1);
    }
  }
  ctx.restore();
}

/**
 * Generates Jumbotron scoreboard screen texture.
 */
export function createJumbotronTexture(
  maxAnisotropy: number,
  lowRes = false
): THREE.CanvasTexture {
  const w = lowRes ? 256 : 512;
  const h = lowRes ? 128 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;

  drawJumbotronScore(canvas, 0, 0, '03:00', 'KICKOFF', null);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates procedural brushed concrete/riser texture for stadium bowl steps.
 */
export function createConcreteTexture(
  maxAnisotropy: number,
  lowRes = false
): THREE.CanvasTexture {
  const size = lowRes ? 256 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252b36';
  ctx.fillRect(0, 0, size, size);

  if (!lowRes) {
    const img = ctx.getImageData(0, 0, size, size);
    const d = img.data;
    let seed = 918273;
    const cScale = 18 / 4096;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const n = ((seed >>> 20) - 2048) * cScale;
      d[i] = d[i] + n;
      d[i + 1] = d[i + 1] + n;
      d[i + 2] = d[i + 2] + n;
    }
    ctx.putImageData(img, 0, 0);
  }

  // Subtle step seam lines
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = lowRes ? 1.5 : 2;
  const step = lowRes ? 32 : 64;
  for (let y = 0; y < size; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 12);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates procedural atmospheric planet texture for Orbital Zero-G horizon.
 */
export function createPlanetTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0f294a');
  grad.addColorStop(0.22, '#1e4e79');
  grad.addColorStop(0.45, '#3b82b8');
  grad.addColorStop(0.65, '#1d4ed8');
  grad.addColorStop(0.85, '#162b4d');
  grad.addColorStop(1, '#09152a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Swirling planetary cloud & storm bands
  let seed = 88213;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 60; i++) {
    const y = rand() * h;
    const bh = 6 + rand() * 24;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(186, 230, 253, 0.16)'
        : i % 3 === 1
          ? 'rgba(56, 189, 248, 0.14)'
          : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, y, w, bh);
  }
  for (let i = 0; i < 45; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const rx = 28 + rand() * 90;
    const ry = 8 + rand() * 18;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(224, 242, 254, 0.14)' : 'rgba(14, 165, 233, 0.18)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates radial planetary ring texture with translucent Cassini-style divisions.
 */
export function createPlanetRingTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  for (let r = 118; r < 246; r += 2) {
    const t = (r - 118) / (246 - 118);
    const gap = Math.abs(t - 0.56) < 0.055 || Math.abs(t - 0.28) < 0.025;
    if (gap) continue;
    const alpha = (0.14 + Math.sin(t * Math.PI) * 0.34) * (0.7 + 0.3 * Math.sin(r * 0.7));
    ctx.strokeStyle = t > 0.6 ? `rgba(125, 211, 252, ${alpha})` : `rgba(224, 242, 254, ${alpha})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates glowing Neon Tokyo holographic billboard texture for above the goals.
 */
export function createHoloBoardTexture(isBlueSide: boolean): THREE.CanvasTexture {
  const w = 512;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const primary = isBlueSide ? '#00f0ff' : '#ff2a6d';
  const secondary = isBlueSide ? '#38bdf8' : '#ff7b00';

  ctx.fillStyle = isBlueSide ? 'rgba(4, 22, 36, 0.78)' : 'rgba(36, 6, 22, 0.78)';
  ctx.fillRect(0, 0, w, h);

  // Horizontal scanlines
  ctx.fillStyle = isBlueSide ? 'rgba(0, 240, 255, 0.08)' : 'rgba(255, 42, 109, 0.08)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 2);
  }

  ctx.strokeStyle = primary;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = secondary;
  ctx.fillRect(20, 20, w - 40, 10);
  ctx.fillRect(20, h - 30, w - 40, 10);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isBlueSide ? 'NEO TOKYO // BLUE' : 'NEO TOKYO // MAGENTA', w * 0.5, h * 0.5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates clean illuminated high-wall LED stadium banner textures.
 * Displays ONLY crisp uppercase "TAIM" or "ZT" branding.
 */
export function createWallBannerTexture(
  kind: 'team_amak' | 'zt_partnership',
  maxAnisotropy: number,
  lowRes = false
): THREE.CanvasTexture {
  const w = lowRes ? 512 : 1024;
  const h = lowRes ? 128 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.save();
  if (lowRes) ctx.scale(0.5, 0.5);
  const vw = 1024;
  const vh = 256;

  const isZt = kind === 'zt_partnership';
  const primary = isZt ? '#38bdf8' : '#f97316';
  const secondary = isZt ? '#bae6fd' : '#fed7aa';

  // Deep sleek stadium LED screen backing
  const bg = ctx.createLinearGradient(0, 0, vw, vh);
  bg.addColorStop(0, '#060a12');
  bg.addColorStop(0.5, isZt ? '#0b182c' : '#1b100b');
  bg.addColorStop(1, '#060a12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, vw, vh);

  // Subtle LED pixel scanlines
  if (!lowRes) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let y = 0; y < vh; y += 6) {
      ctx.fillRect(0, y, vw, 2);
    }
  }

  // Symmetric minimal side speed accents
  ctx.fillStyle = isZt ? 'rgba(56, 189, 248, 0.14)' : 'rgba(249, 115, 22, 0.14)';
  for (let i = 0; i < 3; i++) {
    const lx = 70 + i * 38;
    ctx.beginPath();
    ctx.moveTo(lx, 32);
    ctx.lineTo(lx + 18, 32);
    ctx.lineTo(lx - 14, vh - 32);
    ctx.lineTo(lx - 32, vh - 32);
    ctx.closePath();
    ctx.fill();

    const rx = vw - 70 - i * 38;
    ctx.beginPath();
    ctx.moveTo(rx, 32);
    ctx.lineTo(rx - 18, 32);
    ctx.lineTo(rx + 14, vh - 32);
    ctx.lineTo(rx + 32, vh - 32);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp glowing outer LED frame
  ctx.strokeStyle = primary;
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, vw - 24, vh - 24);
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, vw - 44, vh - 44);

  // Clean centered uppercase emblem ("ZT" or "TAIM")
  ctx.save();
  ctx.direction = 'ltr';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = isZt
    ? 'italic 900 162px "Barlow Condensed", Impact, "Arial Black", sans-serif'
    : 'italic 900 154px "Barlow Condensed", Impact, "Arial Black", sans-serif';
  if (!lowRes) {
    ctx.shadowColor = primary;
    ctx.shadowBlur = 28;
  } else {
    ctx.strokeStyle = primary;
    ctx.lineWidth = 8;
    ctx.strokeText(isZt ? 'ZT' : 'TAIM', vw * 0.5, vh * 0.53);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText(isZt ? 'ZT' : 'TAIM', vw * 0.5, vh * 0.53);
  ctx.restore();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface AutomotiveDetailTextures {
  carbonMap: THREE.CanvasTexture;
  carbonBumpMap: THREE.CanvasTexture;
  grilleMap: THREE.CanvasTexture;
  grilleBumpMap: THREE.CanvasTexture;
  rotorMap: THREE.CanvasTexture;
  rotorBumpMap: THREE.CanvasTexture;
  paintFlakeBumpMap: THREE.CanvasTexture;
}

/**
 * Generates high-craft procedural automotive detail maps (2x2 twill carbon weave,
 * recessed honeycomb grille mesh, cross-drilled ventilated brake rotor, and micro-flake clearcoat).
 */
export function createAutomotiveDetailTextures(
  maxAnisotropy: number,
  lowRes = false
): AutomotiveDetailTextures {
  // 1. 2x2 Diagonal Twill Carbon Fiber (256x256, or 64x64 compact on lowRes)
  const cSize = lowRes ? 64 : 256;
  const cCan = document.createElement('canvas');
  cCan.width = cSize;
  cCan.height = cSize;
  const cCtx = cCan.getContext('2d')!;
  const bCan = document.createElement('canvas');
  bCan.width = cSize;
  bCan.height = cSize;
  const bCtx = bCan.getContext('2d')!;

  const cell = lowRes ? 8 : 16;
  for (let y = 0; y < cSize; y += cell) {
    for (let x = 0; x < cSize; x += cell) {
      const diag = ((x / cell) + (y / cell)) % 4;
      const isWarp = diag < 2;
      if (lowRes) {
        cCtx.fillStyle = isWarp ? '#252c39' : '#141820';
        bCtx.fillStyle = isWarp ? '#c8c8c8' : '#555555';
      } else {
        const g = cCtx.createLinearGradient(
          x,
          y,
          isWarp ? x + cell : x,
          isWarp ? y : y + cell
        );
        if (isWarp) {
          g.addColorStop(0, '#141922');
          g.addColorStop(0.5, '#343c4d');
          g.addColorStop(1, '#141922');
          bCtx.fillStyle = '#c8c8c8';
        } else {
          g.addColorStop(0, '#0d1016');
          g.addColorStop(0.5, '#222834');
          g.addColorStop(1, '#0d1016');
          bCtx.fillStyle = '#555555';
        }
        cCtx.fillStyle = g;
      }
      cCtx.fillRect(x, y, cell, cell);
      bCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    }
  }
  const carbonMap = new THREE.CanvasTexture(cCan);
  carbonMap.colorSpace = THREE.SRGBColorSpace;
  carbonMap.wrapS = THREE.RepeatWrapping;
  carbonMap.wrapT = THREE.RepeatWrapping;
  carbonMap.repeat.set(7, 7);
  carbonMap.anisotropy = maxAnisotropy;

  const carbonBumpMap = new THREE.CanvasTexture(bCan);
  carbonBumpMap.wrapS = THREE.RepeatWrapping;
  carbonBumpMap.wrapT = THREE.RepeatWrapping;
  carbonBumpMap.repeat.set(7, 7);
  carbonBumpMap.anisotropy = maxAnisotropy;

  // 2. Honeycomb Intake Grille Mesh
  const gSize = lowRes ? 64 : 256;
  const gCan = document.createElement('canvas');
  gCan.width = gSize;
  gCan.height = gSize;
  const gCtx = gCan.getContext('2d')!;
  const gbCan = document.createElement('canvas');
  gbCan.width = gSize;
  gbCan.height = gSize;
  const gbCtx = gbCan.getContext('2d')!;

  gCtx.fillStyle = '#07090e';
  gCtx.fillRect(0, 0, gSize, gSize);
  gbCtx.fillStyle = '#181818';
  gbCtx.fillRect(0, 0, gSize, gSize);

  const hr = lowRes ? 8 : 14;
  const hdx = hr * 1.5;
  const hdy = hr * Math.sqrt(3);
  gCtx.strokeStyle = '#2e3748';
  gCtx.lineWidth = lowRes ? 2 : 3.2;
  gbCtx.strokeStyle = '#ececec';
  gbCtx.lineWidth = lowRes ? 2 : 3.4;
  for (let col = -1; col < gSize / hdx + 2; col++) {
    for (let row = -1; row < gSize / hdy + 2; row++) {
      const cx = col * hdx;
      const cy = row * hdy + (col % 2 === 0 ? 0 : hdy * 0.5);
      for (const target of [gCtx, gbCtx]) {
        target.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = cx + Math.cos(a) * (hr - 1.5);
          const py = cy + Math.sin(a) * (hr - 1.5);
          if (k === 0) target.moveTo(px, py);
          else target.lineTo(px, py);
        }
        target.closePath();
        target.stroke();
      }
    }
  }
  const grilleMap = new THREE.CanvasTexture(gCan);
  grilleMap.colorSpace = THREE.SRGBColorSpace;
  grilleMap.wrapS = THREE.RepeatWrapping;
  grilleMap.wrapT = THREE.RepeatWrapping;
  grilleMap.repeat.set(3, 1.5);
  grilleMap.anisotropy = maxAnisotropy;

  const grilleBumpMap = new THREE.CanvasTexture(gbCan);
  grilleBumpMap.wrapS = THREE.RepeatWrapping;
  grilleBumpMap.wrapT = THREE.RepeatWrapping;
  grilleBumpMap.repeat.set(3, 1.5);
  grilleBumpMap.anisotropy = maxAnisotropy;

  // 3. Cross-Drilled Ventilated Brake Rotor
  const rSize = lowRes ? 128 : 256;
  const rScale = rSize / 256;
  const rCan = document.createElement('canvas');
  rCan.width = rSize;
  rCan.height = rSize;
  const rCtx = rCan.getContext('2d')!;
  const rbCan = document.createElement('canvas');
  rbCan.width = rSize;
  rbCan.height = rSize;
  const rbCtx = rbCan.getContext('2d')!;

  const rc = rSize * 0.5;
  rCtx.fillStyle = '#475569';
  rCtx.fillRect(0, 0, rSize, rSize);
  rbCtx.fillStyle = '#b4b4b4';
  rbCtx.fillRect(0, 0, rSize, rSize);
  for (let rr = 46; rr < 122; rr += lowRes ? 8 : 4) {
    rCtx.strokeStyle = rr % 8 === 0 ? '#94a3b8' : '#64748b';
    rCtx.lineWidth = Math.max(1, 2.2 * rScale);
    rCtx.beginPath();
    rCtx.arc(rc, rc, rr * rScale, 0, Math.PI * 2);
    rCtx.stroke();
  }
  // Center hat
  rCtx.fillStyle = '#1e293b';
  rCtx.beginPath();
  rCtx.arc(rc, rc, 46 * rScale, 0, Math.PI * 2);
  rCtx.fill();

  // Drilled ventilation holes & cooling slots
  for (let spoke = 0; spoke < 12; spoke++) {
    const baseA = (spoke / 12) * Math.PI * 2;
    for (let ring = 0; ring < 3; ring++) {
      const dist = (62 + ring * 21) * rScale;
      const a = baseA + ring * 0.14;
      const hx = rc + Math.cos(a) * dist;
      const hy = rc + Math.sin(a) * dist;
      rCtx.fillStyle = '#0f172a';
      rCtx.beginPath();
      rCtx.arc(hx, hy, 3.6 * rScale, 0, Math.PI * 2);
      rCtx.fill();
      rbCtx.fillStyle = '#141414';
      rbCtx.beginPath();
      rbCtx.arc(hx, hy, 4.0 * rScale, 0, Math.PI * 2);
      rbCtx.fill();
    }
  }
  const rotorMap = new THREE.CanvasTexture(rCan);
  rotorMap.colorSpace = THREE.SRGBColorSpace;
  rotorMap.anisotropy = maxAnisotropy;
  const rotorBumpMap = new THREE.CanvasTexture(rbCan);
  rotorBumpMap.anisotropy = maxAnisotropy;

  // 4. Micro-Metallic Automotive Clearcoat Flake Bump (128x128, or 16x16 flat on lowRes)
  const fSize = lowRes ? 16 : 128;
  const fCan = document.createElement('canvas');
  fCan.width = fSize;
  fCan.height = fSize;
  const fCtx = fCan.getContext('2d')!;
  if (lowRes) {
    fCtx.fillStyle = '#848484';
    fCtx.fillRect(0, 0, fSize, fSize);
  } else {
    const fImg = fCtx.createImageData(fSize, fSize);
    let fSeed = 202699;
    for (let i = 0; i < fImg.data.length; i += 4) {
      fSeed = (fSeed * 1664525 + 1013904223) >>> 0;
      const v = 120 + Math.floor(((fSeed >>> 24) / 255) * 28);
      fImg.data[i] = v;
      fImg.data[i + 1] = v;
      fImg.data[i + 2] = v;
      fImg.data[i + 3] = 255;
    }
    fCtx.putImageData(fImg, 0, 0);
  }
  const paintFlakeBumpMap = new THREE.CanvasTexture(fCan);
  paintFlakeBumpMap.wrapS = THREE.RepeatWrapping;
  paintFlakeBumpMap.wrapT = THREE.RepeatWrapping;
  paintFlakeBumpMap.repeat.set(10, 10);
  paintFlakeBumpMap.anisotropy = maxAnisotropy;

  return {
    carbonMap,
    carbonBumpMap,
    grilleMap,
    grilleBumpMap,
    rotorMap,
    rotorBumpMap,
    paintFlakeBumpMap,
  };
}

