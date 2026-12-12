import React, { useId } from 'react';
import type { RankTierId } from '../stadium/rankedSystem';

interface RankBadgeProps {
  tierId: RankTierId;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showGlow?: boolean;
  className?: string;
}

const SIZE_PX: Record<NonNullable<RankBadgeProps['size']>, number> = {
  xs: 22,
  sm: 30,
  md: 44,
  lg: 64,
  xl: 84,
};

const TIER_PALETTES: Record<
  RankTierId,
  { primary: string; secondary: string; highlight: string; dark: string; core: string }
> = {
  iron: {
    primary: '#94a3b8',
    secondary: '#64748b',
    highlight: '#e2e8f0',
    dark: '#334155',
    core: '#cbd5e1',
  },
  copper: {
    primary: '#ea580c',
    secondary: '#b45309',
    highlight: '#fdba74',
    dark: '#451a03',
    core: '#f97316',
  },
  silver: {
    primary: '#e2e8f0',
    secondary: '#94a3b8',
    highlight: '#ffffff',
    dark: '#475569',
    core: '#f1f5f9',
  },
  gold: {
    primary: '#facc15',
    secondary: '#ca8a04',
    highlight: '#fef08a',
    dark: '#713f12',
    core: '#fde047',
  },
  platinum: {
    primary: '#38bdf8',
    secondary: '#0284c7',
    highlight: '#bae6fd',
    dark: '#0c4a6e',
    core: '#7dd3fc',
  },
  ruby: {
    primary: '#fb7185',
    secondary: '#be123c',
    highlight: '#fecdd3',
    dark: '#4c0519',
    core: '#f43f5e',
  },
  obsidian: {
    primary: '#c084fc',
    secondary: '#7e22ce',
    highlight: '#e9d5ff',
    dark: '#2e1065',
    core: '#a855f7',
  },
  legend: {
    primary: '#fbbf24',
    secondary: '#ea580c',
    highlight: '#fef08a',
    dark: '#450a0a',
    core: '#fde047',
  },
};

export const RankBadge: React.FC<RankBadgeProps> = ({
  tierId,
  size = 'md',
  showGlow = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const px = SIZE_PX[size];
  const p = TIER_PALETTES[tierId] ?? TIER_PALETTES.iron;

  const gradMain = `rb_m_${uid}`;
  const gradRim = `rb_r_${uid}`;
  const gradCore = `rb_c_${uid}`;

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 select-none ${className}`}
      style={
        showGlow
          ? { filter: `drop-shadow(0 0 ${Math.max(4, Math.round(px * 0.14))}px ${p.primary}70)` }
          : undefined
      }
    >
      <defs>
        <linearGradient id={gradMain} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.highlight} />
          <stop offset="48%" stopColor={p.primary} />
          <stop offset="100%" stopColor={p.secondary} />
        </linearGradient>
        <linearGradient id={gradRim} x1="32" y1="4" x2="32" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.highlight} stopOpacity="0.95" />
          <stop offset="100%" stopColor={p.dark} stopOpacity="0.95" />
        </linearGradient>
        <radialGradient id={gradCore} cx="50%" cy="42%" r="55%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="45%" stopColor={p.core} stopOpacity="0.95" />
          <stop offset="100%" stopColor={p.dark} stopOpacity="0.95" />
        </radialGradient>
      </defs>

      {/* Outer Wings for Gold and above */}
      {(tierId === 'silver' ||
        tierId === 'gold' ||
        tierId === 'platinum' ||
        tierId === 'ruby' ||
        tierId === 'obsidian' ||
        tierId === 'legend') && (
        <g>
          <path
            d="M15 22L4 17L9 27L4 31L14 37"
            fill={p.secondary}
            stroke={p.highlight}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M49 22L60 17L55 27L60 31L50 37"
            fill={p.secondary}
            stroke={p.highlight}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Legend Crown Spikes */}
      {tierId === 'legend' && (
        <path
          d="M19 13L24 5L32 10L40 5L45 13Z"
          fill={`url(#${gradMain})`}
          stroke="#fef08a"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}

      {/* Obsidian / Ruby Top Spire */}
      {(tierId === 'obsidian' || tierId === 'ruby') && (
        <path
          d="M25 14L32 5L39 14Z"
          fill={`url(#${gradMain})`}
          stroke={p.highlight}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}

      {/* Main Shield Chassis */}
      {tierId === 'iron' && (
        <>
          <path
            d="M14 14L32 9L50 14V36L32 54L14 36V14Z"
            fill={p.dark}
            stroke={`url(#${gradRim})`}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M21 22L32 18L43 22V34L32 45L21 34V22Z" fill={`url(#${gradMain})`} opacity="0.88" />
          <circle cx="20" cy="18" r="1.6" fill={p.highlight} />
          <circle cx="44" cy="18" r="1.6" fill={p.highlight} />
        </>
      )}

      {tierId === 'copper' && (
        <>
          <path
            d="M14 15L32 9L50 15L47 39L32 55L17 39L14 15Z"
            fill={p.dark}
            stroke={`url(#${gradRim})`}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M20 23L32 18L44 23L41 36L32 46L23 36L20 23Z" fill={`url(#${gradMain})`} />
          <path d="M25 28L32 24L39 28L32 34L25 28Z" fill={p.highlight} />
        </>
      )}

      {tierId === 'silver' && (
        <>
          <path
            d="M14 14L32 8L50 14L48 39L32 55L16 39L14 14Z"
            fill={p.dark}
            stroke={`url(#${gradRim})`}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M19 19L32 14L45 19L43 36L32 48L21 36L19 19Z" fill={`url(#${gradMain})`} />
          <path d="M32 14V48" stroke={p.dark} strokeWidth="1.6" opacity="0.55" />
          <polygon points="32,21 38,30 32,39 26,30" fill={`url(#${gradCore})`} stroke={p.dark} strokeWidth="1" />
        </>
      )}

      {tierId === 'gold' && (
        <>
          <path
            d="M13 14L32 7L51 14L48 40L32 56L16 40L13 14Z"
            fill={p.dark}
            stroke={`url(#${gradRim})`}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M19 19L32 13L45 19L43 37L32 49L21 37L19 19Z" fill={`url(#${gradMain})`} />
          <path d="M24 25L32 19L40 25L37 37L32 42L27 37L24 25Z" fill={p.dark} />
          <polygon points="32,22 37,29 32,37 27,29" fill={`url(#${gradCore})`} />
        </>
      )}

      {tierId === 'platinum' && (
        <>
          <path
            d="M14 15L32 7L50 15L49 38L32 56L15 38L14 15Z"
            fill={p.dark}
            stroke={`url(#${gradRim})`}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon points="32,12 46,24 32,50 18,24" fill={`url(#${gradMain})`} />
          <polygon points="32,18 40,26 32,42 24,26" fill={`url(#${gradCore})`} stroke="#ffffff" strokeWidth="1.2" />
        </>
      )}

      {tierId === 'ruby' && (
        <>
          <path
            d="M13 16L32 10L51 16L48 40L32 56L16 40L13 16Z"
            fill={p.dark}
            stroke={`url(#${gradRim})`}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="32,15 45,26 39,43 32,50 25,43 19,26" fill={`url(#${gradMain})`} />
          <polygon points="32,20 39,28 32,41 25,28" fill={`url(#${gradCore})`} stroke="#fff1f2" strokeWidth="1.2" />
        </>
      )}

      {tierId === 'obsidian' && (
        <>
          <path
            d="M13 16L32 10L51 16L48 41L32 57L16 41L13 16Z"
            fill="#14072b"
            stroke={`url(#${gradRim})`}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="32,14 45,25 41,42 32,51 23,42 19,25" fill={`url(#${gradMain})`} />
          <polygon points="32,19 38,29 32,43 26,29" fill="#090314" stroke={p.highlight} strokeWidth="1.3" />
          <polygon points="32,23 35,30 32,37 29,30" fill={p.highlight} />
        </>
      )}

      {tierId === 'legend' && (
        <>
          <path
            d="M12 16L32 10L52 16L49 41L32 58L15 41L12 16Z"
            fill={p.dark}
            stroke="#fef08a"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M17 20L32 15L47 20L44 39L32 51L20 39L17 20Z"
            fill={`url(#${gradMain})`}
          />
          <polygon
            points="32,18 39,28 32,44 25,28"
            fill={`url(#${gradCore})`}
            stroke="#ffffff"
            strokeWidth="1.4"
          />
          <circle cx="32" cy="29" r="3" fill="#ffffff" />
        </>
      )}
    </svg>
  );
};

interface LegendProfileFrameProps {
  isLegend: boolean;
  children: React.ReactNode;
  className?: string;
}

export const LegendProfileFrame: React.FC<LegendProfileFrameProps> = ({
  isLegend,
  children,
  className = '',
}) => {
  if (!isLegend) {
    return (
      <div className={`rounded-2xl border border-white/15 bg-[#0d1626] ${className}`}>
        {children}
      </div>
    );
  }
  return (
    <div className={`legend-frame-outer rounded-2xl p-[2px] ${className}`}>
      <div className="rounded-[14px] bg-[#0b111e] h-full w-full overflow-hidden">
        {children}
      </div>
    </div>
  );
};
