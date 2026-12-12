import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  KeyRound,
  Keyboard,
  Languages,
  Lock,
  Maximize2,
  Monitor,
  Move,
  Music,
  Palette,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Sliders,
  Smartphone,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { getCarThumbnails, loadAndRenderCarThumbnails } from '../stadium/carThumbnails';
import {
  createEmptyPartThumbnails,
  getCachedPartThumbnails,
  loadAndRenderPartThumbnailsAsync,
} from '../stadium/partThumbnails';
import {
  AccountProfile,
  getXpRequiredForLevel,
  GOAL_EXPLOSION_REWARD_CODE,
  isChassisTrimUnlocked,
  isExhaustStyleUnlocked,
  isGoalExplosionUnlocked,
  isPaintFinishUnlocked,
  isWheelStyleUnlocked,
  MAX_ACCOUNT_LEVEL,
} from '../stadium/progression';
import { CarPreview3D } from './CarPreview3D';
import { ColorWheelPicker } from './ColorWheelPicker';
import { GoalExplosionPreviewModal } from './GoalExplosionPreviewModal';
import { RankBadge } from './RankBadge';
import { ScrollSliderPanel } from './ScrollSliderPanel';
import type { RankTierId } from '../stadium/rankedSystem';
import {
  getNotificationPermissionState,
  requestDeviceNotificationPermission,
  sendSelfTestNotification,
  type NotificationPermissionState,
} from '../stadium/notifications';
import type { NotificationPreferences } from '../stadium/notificationTypes';
import { ARENA_LAYOUTS } from '../stadium/constants';
import {
  ACCENT_SWATCHES,
  BOOST_FLAME_META,
  CAR_CATALOG,
  CHASSIS_TRIM_META,
  COLOR_WHEEL_PRICES,
  CONTROL_ACTION_LABELS,
  DEFAULT_P1_BINDINGS,
  DEFAULT_P1_GAMEPAD_BINDINGS,
  DEFAULT_P2_BINDINGS,
  DEFAULT_P2_GAMEPAD_BINDINGS,
  DEFAULT_PLAYER_NAME,
  DEFAULT_UNLOCKED_COLORS,
  EXHAUST_SMOKE_SWATCHES,
  EXHAUST_STYLE_META,
  formatKeyCodeLabel,
  GOAL_EXPLOSION_META,
  NAME_CHANGE_COIN_COST,
  PAINT_FINISH_META,
  PAINT_SWATCHES,
  PersistedGameSettings,
  sortByPriceAsc,
  WHEEL_COLOR_SWATCHES,
  WHEEL_FINISH_META,
  WHEEL_STYLE_META,
  applyCarSwitchCustomization,
  detectHardwareTouch,
  getCarDecalPreset,
} from '../stadium/settings';
import {
  ArenaLayoutId,
  ArenaThemeId,
  AtmospherePresetId,
  BoostColorId,
  CarCatalogItem,
  CarCategoryId,
  CarCustomization,
  CarDecalsByModel,
  CarModelId,
  ColorWheelSlotId,
  ControlAction,
  DevicePlatform,
  DifficultyId,
  GameModeId,
  GamepadBindingAction,
  GamepadBindings,
  GarageFocusArea,
  GoalExplosionId,
  KeyBindings,
  LanguageId,
  LoadingProgressState,
  LobbyMemberInfo,
  LobbyOverlayScreenPos,
  MatchSizeId,
  MatchState,
  MatchStats,
  MobileSteeringMode,
  QualityPresetId,
  SplitScreenLayout,
  UnlockedPartsState,
  WeatherPresetId,
  WheelFinishId,
} from '../stadium/types';
import {
  DecalsShopSection,
  FlagsAndAntennasShopSection,
  ToppersShopSection,
} from './GarageCosmeticsTabs';
import kinetixBackdrop from '../assets/images/kinetix_studio_backdrop_1796671672345.jpg';

const KINETIX_LETTERS = ['K', 'I', 'N', 'E', 'T', 'I', 'X'] as const;

export function LoadingOverlay({
  loading,
  onFinished,
}: {
  loading: LoadingProgressState;
  onFinished?: () => void;
}) {
  const [minIntroDone, setMinIntroDone] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  useEffect(() => {
    const t = window.setTimeout(() => setMinIntroDone(true), 2550);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!loading.ready || (!minIntroDone && !skipped) || exiting) return;
    setExiting(true);
  }, [loading.ready, minIntroDone, skipped, exiting]);

  useEffect(() => {
    if (!exiting) return;
    const t = window.setTimeout(() => {
      setHidden(true);
      onFinishedRef.current?.();
    }, 460);
    return () => window.clearTimeout(t);
  }, [exiting]);

  useEffect(() => {
    if (!loading.ready || skipped || exiting || hidden) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setSkipped(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loading.ready, skipped, exiting, hidden]);

  if (hidden) return null;

  const pct = loading.ready ? 100 : Math.max(6, Math.min(99, Math.round(loading.progress)));
  const statusLabel = loading.ready
    ? 'Ready — Click or press Enter to continue'
    : pct < 35
      ? 'Preparing 3D Stadium'
      : pct < 75
        ? 'Building Arena Lighting & Materials'
        : 'Calibrating Match Physics';

  return (
    <div
      dir="ltr"
      onClick={(e) => {
        e.stopPropagation();
        if (loading.ready) setSkipped(true);
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#04070e] safe-area-frame text-center select-none overflow-hidden transition-all duration-500 ${
        exiting ? 'opacity-0 scale-[1.03]' : 'opacity-100 scale-100'
      } ${loading.ready ? 'cursor-pointer' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="KINETIX Studio — Loading"
    >
      {/* Cinematic Architectural Stadium Tunnel Stage + Measured Contrast Scrim */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 75% 60% at 50% 45%, rgba(14, 165, 233, 0.12) 0%, rgba(10, 15, 28, 0.65) 52%, #03060c 100%)',
          }}
        />
        {!backdropFailed && (
          <img
            src={kinetixBackdrop}
            alt="KINETIX interactive stadium tunnel stage"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="kx-stage-backdrop absolute inset-0 h-full w-full object-cover object-center"
          />
        )}
        {/* Subtle Volumetric Stadium Light Sweeps (desktop only to keep mobile GPU silky smooth) */}
        <div
          className="hidden sm:block kx-beam absolute -top-1/3 left-[10%] h-[170%] w-64 bg-gradient-to-r from-transparent via-sky-400/14 to-transparent blur-3xl"
        />
        <div
          className="hidden sm:block kx-beam absolute -top-1/3 right-[10%] h-[170%] w-64 bg-gradient-to-r from-transparent via-orange-500/12 to-transparent blur-3xl"
          style={{ animationDelay: '-3.1s' }}
        />
        {/* Measured scrim for crisp WCAG AA+ contrast on foreground emblem & typography */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(4, 7, 14, 0.34) 0%, rgba(4, 7, 14, 0.78) 72%, rgba(2, 4, 9, 0.94) 100%)',
          }}
        />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#03050b]/85 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#03050b]/95 via-[#03050b]/65 to-transparent" />
      </div>

      {/* Top Studio Eyebrow */}
      <header className="relative z-10 w-full max-w-4xl flex items-center justify-center pt-1.5 sm:pt-3 shrink-0">
        <div
          className="kx-sub-reveal flex items-center gap-3.5 text-[10px] sm:text-xs font-semibold tracking-[0.36em] text-slate-300/85 uppercase whitespace-nowrap"
          style={{
            '--kx-delay': '160ms',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
          } as React.CSSProperties}
        >
          <span className="h-px w-8 sm:w-16 bg-gradient-to-r from-transparent to-sky-400/65" />
          <span>KINETIX Interactive</span>
          <span className="h-px w-8 sm:w-16 bg-gradient-to-l from-transparent to-orange-400/65" />
        </div>
      </header>

      {/* Center Architectural Emblem + Letter-by-Letter KINETIX Wordmark */}
      <main className="relative z-10 flex flex-col items-center justify-center my-auto min-h-0 px-4 max-w-3xl w-full">
        {/* Precision Chamfered Octagonal KINETIX Monogram + Octagonal Echo Pulses */}
        <div className="relative mb-3.5 sm:mb-5 flex flex-col items-center justify-center">
          {/* Expanding Octagonal Energy Echoes */}
          <svg
            viewBox="0 0 120 120"
            className="kx-oct-echo pointer-events-none absolute w-[clamp(5.2rem,15.5dvh,8.4rem)] h-[clamp(5.2rem,15.5dvh,8.4rem)]"
            style={{ '--kx-delay': '0.32s' } as React.CSSProperties}
            aria-hidden="true"
          >
            <polygon
              points="36,8 84,8 112,36 112,84 84,112 36,112 8,84 8,36"
              fill="none"
              stroke="#38bdf8"
              strokeOpacity="0.65"
              strokeWidth="1.4"
            />
          </svg>
          <svg
            viewBox="0 0 120 120"
            className="kx-oct-echo pointer-events-none absolute w-[clamp(5.2rem,15.5dvh,8.4rem)] h-[clamp(5.2rem,15.5dvh,8.4rem)]"
            style={{ '--kx-delay': '1.25s' } as React.CSSProperties}
            aria-hidden="true"
          >
            <polygon
              points="36,8 84,8 112,36 112,84 84,112 36,112 8,84 8,36"
              fill="none"
              stroke="#fb923c"
              strokeOpacity="0.55"
              strokeWidth="1.2"
            />
          </svg>

          {/* Subtle grounded dual-tone floor reflection aura */}
          <div
            className="pointer-events-none absolute -bottom-3 w-36 sm:w-48 h-6 rounded-full blur-xl opacity-60"
            style={{
              background:
                'linear-gradient(90deg, rgba(56,189,248,0.46) 0%, rgba(255,255,255,0.2) 50%, rgba(249,115,22,0.46) 100%)',
            }}
            aria-hidden="true"
          />

          <div className="kx-crest-reveal relative flex items-center justify-center overflow-hidden">
            <svg
              viewBox="0 0 64 64"
              className="w-[clamp(5.2rem,15.5dvh,8.4rem)] h-[clamp(5.2rem,15.5dvh,8.4rem)] drop-shadow-[0_18px_36px_rgba(0,0,0,0.88)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="kxLoaderBlue" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#e0f2fe" />
                  <stop offset="45%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
                <linearGradient id="kxLoaderOrange" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#ea580c" />
                  <stop offset="55%" stopColor="#fb923c" />
                  <stop offset="100%" stopColor="#fef08a" />
                </linearGradient>
              </defs>
              <rect x="3" y="3" width="58" height="58" rx="14" fill="#090e18" stroke="#38bdf8" strokeOpacity="0.55" strokeWidth="2" />
              <g className="kx-blade-left">
                <path d="M13 15 L24 15 L46 49 L35 49 Z" fill="url(#kxLoaderBlue)" />
                <path d="M15 49 L27 32 L32 39 L24 49 Z" fill="url(#kxLoaderBlue)" opacity="0.92" />
              </g>
              <g className="kx-blade-right">
                <path d="M35 28 L44 15 L39 13 L52 11 L50 24 L46 20 L37 32 Z" fill="url(#kxLoaderOrange)" />
                <path d="M34 35 L40 28 L51 49 L41 49 Z" fill="url(#kxLoaderOrange)" opacity="0.96" />
              </g>
            </svg>

            {/* Controlled specular light pass across crest */}
            <div
              className="kx-sheen pointer-events-none absolute inset-y-2 w-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              style={{ '--kx-delay': '0.55s' } as React.CSSProperties}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Crisp Bi-Color Expanding Horizon Rule + Anamorphic Impact Flare */}
        <div className="relative flex items-center justify-center w-[min(calc(var(--vp-w,100dvw)*0.82),28rem)] mb-3.5 sm:mb-4" aria-hidden="true">
          <div
            className="kx-horizon-rule w-full h-px"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(56,189,248,0.8) 28%, rgba(255,255,255,0.95) 50%, rgba(249,115,22,0.8) 72%, transparent 100%)',
            }}
          />
          <div
            className="kx-flare-strike pointer-events-none absolute w-[min(calc(var(--vp-w,100dvw)*0.92),34rem)] h-2 blur-sm"
            style={{
              background:
                'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(255,255,255,0.95) 0%, rgba(56,189,248,0.6) 40%, rgba(249,115,22,0.35) 68%, transparent 100%)',
            }}
          />
        </div>

        {/* Letter-by-Letter Aerial Drop K I N E T I X Wordmark */}
        <h1
          aria-label="KINETIX"
          className="relative flex items-center justify-center gap-[0.16em] sm:gap-[0.26em] text-[clamp(2.5rem,9.2dvh,5.3rem)] font-black leading-none uppercase select-none"
          style={{
            fontFamily: "'Barlow Condensed', sans-serif",
            textShadow: '0 10px 30px rgba(0, 0, 0, 0.85)',
          }}
        >
          {KINETIX_LETTERS.map((ch, idx) => (
            <span
              key={idx}
              className={`kx-letter-drop ${
                idx === 0
                  ? 'bg-gradient-to-b from-cyan-50 via-sky-300 to-sky-500 bg-clip-text text-transparent'
                  : idx === KINETIX_LETTERS.length - 1
                    ? 'bg-gradient-to-b from-amber-100 via-orange-400 to-orange-600 bg-clip-text text-transparent'
                    : 'bg-gradient-to-b from-white via-slate-100 to-slate-400 bg-clip-text text-transparent'
              }`}
              style={{ '--kx-delay': `${210 + idx * 85}ms` } as React.CSSProperties}
            >
              {ch}
            </span>
          ))}
        </h1>

        {/* Clean Unboxed Brand Discipline & Championship Lockup */}
        <div
          className="kx-sub-reveal mt-3 sm:mt-4 flex items-center justify-center gap-2.5 sm:gap-3 text-[11px] sm:text-xs font-semibold tracking-[0.26em] text-slate-300/90 uppercase whitespace-nowrap"
          style={{
            '--kx-delay': '940ms',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
          } as React.CSSProperties}
        >
          <span>Solutions</span>
          <span className="text-sky-400/75" aria-hidden="true">/</span>
          <span>Software</span>
          <span className="text-orange-400/75" aria-hidden="true">/</span>
          <span className="text-slate-100">Dynamic</span>
        </div>

        <div
          className="kx-sub-reveal mt-3 sm:mt-4 flex items-center justify-center gap-2.5 text-[11px] sm:text-[13px] font-bold tracking-[0.3em] text-slate-200/85 uppercase whitespace-nowrap"
          style={{
            '--kx-delay': '1120ms',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
          } as React.CSSProperties}
        >
          <span className="text-slate-400 font-medium">Presents</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-white">Taime League</span>
        </div>
      </main>

      {/* Minimal Precision Bottom Progress Track (100% English) */}
      <footer className="relative z-10 w-full max-w-xl flex flex-col gap-2 pb-1.5 sm:pb-3 px-2 shrink-0">
        <div
          className="flex items-center justify-between gap-4 text-[11px] sm:text-xs"
          style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
        >
          <span className="text-slate-200/90 font-medium tracking-wide truncate">
            {statusLabel}
          </span>
          <span className="font-mono-nums text-slate-200 font-semibold shrink-0">
            {pct}%
          </span>
        </div>
        <div className="relative w-full h-[3px] rounded-full bg-white/12 overflow-hidden">
          <div
            className="relative h-full rounded-full transition-[width] duration-200 ease-out overflow-hidden"
            style={{
              width: `${pct}%`,
              background: 'linear-gradient(90deg, #38bdf8 0%, #f8fafc 58%, #fb923c 100%)',
              boxShadow: '0 0 12px rgba(56, 189, 248, 0.55)',
            }}
          >
            <div
              className="kx-sheen absolute inset-y-0 w-20 bg-gradient-to-r from-transparent via-white/75 to-transparent"
              style={{ '--kx-delay': '0s' } as React.CSSProperties}
              aria-hidden="true"
            />
          </div>
        </div>
        <div
          className="flex items-center justify-between text-[10px] sm:text-[11px] tracking-[0.14em] text-slate-400/80 pt-0.5"
          style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
        >
          <span>© 2026 KINETIX Studio</span>
          <span className="text-slate-300/85 font-medium">TAIME LEAGUE · 3D ARENA</span>
        </div>
      </footer>
    </div>
  );
}

export function MainMenuModal({
  settings,
  playerId,
  numericId,
  isOnline = true,
  serverSynced = false,
  cloudSynced = false,
  hasGoogleAccount = false,
  onOpenGoogleNotice,
  friendsBadgeCount = 0,
  lobbyPartner = null,
  lobbyMembers = [],
  lobbyRole = 'none',
  lobbyOverlay = {
    selfScreenPos: { xPct: 33, yPct: 38, visible: true },
    partnerScreenPos: { xPct: 58, yPct: 38, visible: true },
  },
  accountProfile,
  onUpdateSettings,
  onStartMatch,
  onStartOnboarding,
  onOpenSubModal,
  onOpenRedeem,
  onOpenLan,
  onOpenFriends,
  onOpenLiveOps,
  onOpenRanked,
  onOpenProfile,
  liveOpsBadgeCount = 0,
  rankTierId = 'iron',
  rankTierLabel,
  rankTierColor = '#38bdf8',
  quickMatchSearching = false,
  canInstallPwa = false,
  onInstallPwa,
  onInviteSpotClick,
  onLeaveLobby,
  onKickMember,
  onOpenHudEditor,
  onOpenGuidedTour,
  onOpenMenusGuide,
  onToggleFullscreen,
  forcedMatchSetupOpen,
  onMatchSetupOpenChange,
  tourActiveStep,
}: {
  settings: PersistedGameSettings;
  playerId: string;
  numericId: string;
  isOnline?: boolean;
  serverSynced?: boolean;
  cloudSynced?: boolean;
  hasGoogleAccount?: boolean;
  onOpenGoogleNotice?: () => void;
  friendsBadgeCount?: number;
  lobbyPartner?: { name: string; custom: CarCustomization } | null;
  lobbyMembers?: LobbyMemberInfo[];
  lobbyRole?: 'none' | 'host' | 'guest';
  lobbyOverlay?: LobbyOverlayScreenPos;
  accountProfile: AccountProfile;
  onUpdateSettings: (patch: Partial<PersistedGameSettings>) => void;
  onStartMatch: () => void;
  onStartOnboarding: () => void;
  onOpenSubModal: (modal: 'garage' | 'controls' | 'settings') => void;
  onOpenRedeem: () => void;
  onOpenLan: () => void;
  onOpenFriends: () => void;
  onOpenLiveOps?: () => void;
  onOpenRanked?: () => void;
  onOpenProfile?: () => void;
  liveOpsBadgeCount?: number;
  rankTierId?: RankTierId;
  rankTierLabel?: string;
  rankTierColor?: string;
  quickMatchSearching?: boolean;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  onInviteSpotClick: () => void;
  onLeaveLobby: () => void;
  onKickMember?: (memberId: string) => void;
  onOpenHudEditor: () => void;
  onOpenGuidedTour?: () => void;
  onOpenMenusGuide?: () => void;
  onToggleFullscreen?: () => void;
  forcedMatchSetupOpen?: boolean;
  onMatchSetupOpenChange?: (open: boolean) => void;
  tourActiveStep?: string;
}) {
  const isEn = settings.language === 'en';
  const [copiedPid, setCopiedPid] = useState(false);
  const [matchSetupOpen, setMatchSetupOpen] = useState(Boolean(forcedMatchSetupOpen));

  useEffect(() => {
    if (typeof forcedMatchSetupOpen === 'boolean') {
      setMatchSetupOpen(forcedMatchSetupOpen);
    }
  }, [forcedMatchSetupOpen]);

  const setSetupOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(matchSetupOpen) : next;
    setMatchSetupOpen(resolved);
    onMatchSetupOpenChange?.(resolved);
  };
  const activeMembers =
    lobbyMembers.length > 0
      ? lobbyMembers
      : lobbyPartner
        ? [{ id: 'partner', name: lobbyPartner.name, role: (lobbyRole === 'guest' ? 'host' : 'guest') as 'host' | 'guest', custom: lobbyPartner.custom }]
        : [];
  const totalSquadPlayers = 1 + activeMembers.length;
  const hostDisplayName =
    activeMembers.find((m) => m.role === 'host')?.name ?? lobbyPartner?.name ?? '';
  const nextReq = getXpRequiredForLevel(accountProfile.level);
  const xpPct =
    accountProfile.level >= MAX_ACCOUNT_LEVEL || nextReq <= 0
      ? 100
      : Math.min(100, Math.round((accountProfile.xp / nextReq) * 100));

  const copyPlayerId = () => {
    try {
      void navigator.clipboard.writeText(numericId || playerId);
      setCopiedPid(true);
      window.setTimeout(() => setCopiedPid(false), 1500);
    } catch {
      // ignore
    }
  };

  const modeLabel =
    settings.gameMode === 'freeplay'
      ? isEn
        ? 'Free Play'
        : 'تدريب حر'
      : `${
          settings.gameMode === '2p' ? (isEn ? '2P Local' : '2P محلي') : isEn ? 'Solo AI' : 'فردي AI'
        } · ${settings.matchSize.toUpperCase()}`;
  const diffLabel =
    settings.difficulty === 'easy'
      ? isEn
        ? 'Easy'
        : 'سهل'
      : settings.difficulty === 'medium'
        ? isEn
          ? 'Medium'
          : 'متوسط'
        : settings.difficulty === 'hard'
          ? isEn
            ? 'Hard'
            : 'صعب'
          : isEn
            ? 'Impossible!'
            : 'مستحيل!';
  const themeLabel =
    settings.arenaTheme === 'cyber'
      ? isEn
        ? 'Neon Tokyo'
        : 'طوكيو النيون'
      : settings.arenaTheme === 'sunset'
        ? isEn
          ? 'Solar Oasis'
          : 'الواحة الشمسية'
        : isEn
          ? 'Orbital Station'
          : 'المحطة المدارية';

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between safe-area-frame overflow-hidden"
      role="dialog"
      aria-modal="false"
      aria-label={isEn ? 'Main Menu' : 'القائمة الرئيسية'}
    >
      {/* Subtle Side Vignette behind navigation rail so center 3D car stays crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 right-0 w-56 sm:w-96 bg-gradient-to-l from-[#040812]/80 via-[#040812]/35 to-transparent"
      />

      {/* TOP BAR: Strictly single-row responsive bar across phones, tablets & desktop */}
      <header className="pointer-events-auto relative z-10 flex flex-nowrap items-center justify-between gap-1 sm:gap-2 rounded-xl bg-[#070d18]/94 border border-white/12 px-2 py-1 sm:px-3.5 sm:py-1.5 landscape-compact-header shadow-2xl min-w-0 max-w-full overflow-hidden">
        {/* Right/Start side: Game Title + Compact Online/Offline Badge */}
        <div className="flex flex-nowrap items-center gap-1.5 min-w-0 shrink">
          <span className="text-[clamp(0.76rem,1.8vw,1.08rem)] font-black tracking-tight text-white whitespace-nowrap truncate">
            {isEn ? 'Champions Arena 3D' : 'ملعب الأبطال 3D'}
          </span>
          {isOnline ? (
            <span
              title={
                cloudSynced
                  ? 'Firebase Cloud & Server Synced'
                  : serverSynced
                    ? 'Game Server Connected'
                    : 'Online'
              }
              className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 text-[9.5px] sm:text-[10.5px] font-black shrink-0 whitespace-nowrap"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span className="hidden md:inline">{isEn ? 'Online' : 'متصل'}</span>
              <span className="md:hidden">Online</span>
            </span>
          ) : (
            <div className="flex items-center gap-1 shrink-0">
              <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-slate-500/20 border border-slate-400/35 text-slate-300 text-[9.5px] sm:text-[10.5px] font-black whitespace-nowrap">
                <WifiOff className="w-3 h-3 text-slate-400 shrink-0" />
                <span>{isEn ? 'Offline' : 'أوفلاين'}</span>
              </span>
              {!hasGoogleAccount && onOpenGoogleNotice && (
                <button
                  type="button"
                  onClick={onOpenGoogleNotice}
                  title={isEn ? 'Google Sign-In required when online' : 'يلزم التسجيل بحساب Google عند توفر الإنترنت'}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-200 text-[9.5px] sm:text-[10.5px] font-black cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Shield className="w-3 h-3 text-amber-300 shrink-0" />
                  <span className="hidden sm:inline">{isEn ? 'Google Sign-In' : 'تسجيل Google'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Left side: Compact Single-Row Utility Cluster */}
        <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            data-tour-id="tour-profile"
            onClick={onOpenProfile}
            title={isEn ? 'Open Competitive Profile' : 'فتح الملف الشخصي والتصنيف'}
            className="flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 min-h-[32px] sm:min-h-[36px] rounded-lg bg-[#0d1626] hover:bg-[#14223a] border border-white/12 hover:border-sky-400/45 transition-colors cursor-pointer text-start shrink-0"
          >
            <RankBadge tierId={rankTierId} size="xs" />
            <div className="min-w-[48px] sm:min-w-[78px]">
              <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-black leading-none mb-0.5">
                <span className="text-white truncate max-w-[40px] sm:max-w-[68px]">{settings.playerName}</span>
                <span className="text-sky-300 font-mono-nums">LV.{accountProfile.level}</span>
              </div>
              <div className="h-1 rounded-full bg-black/70 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-sky-400 to-cyan-300" style={{ width: `${xpPct}%` }} />
              </div>
            </div>
          </button>

          <button
            type="button"
            data-tour-id="tour-shop"
            onClick={() => onOpenSubModal('garage')}
            title={isEn ? 'Open Store & 3D Garage' : 'فتح المتجر والكراج'}
            className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-[10.5px] sm:text-xs font-black text-amber-300 font-mono-nums whitespace-nowrap cursor-pointer transition-colors shrink-0"
          >
            <Coins className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>{settings.coins}</span>
          </button>

          <div className="inline-flex items-center gap-0.5 sm:gap-1 rounded-lg bg-[#0a121f] border border-white/10 px-1.5 py-1 text-[10px] sm:text-[11px] shrink-0">
            <span className="hidden md:inline text-slate-400 font-bold">ID:</span>
            <span dir="ltr" className="font-mono-nums font-black text-amber-300">
              {numericId}
            </span>
            <button
              type="button"
              onClick={copyPlayerId}
              title={isEn ? 'Copy 6-Digit Player ID' : 'نسخ رقم الـ ID'}
              className="p-0.5 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              {copiedPid ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>

          <button
            type="button"
            data-tour-id="tour-friends-top"
            onClick={onOpenFriends}
            title={isEn ? 'Friends & Squad' : 'الأصدقاء واللوبي'}
            className="relative inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-sky-200 text-[10.5px] font-black cursor-pointer shrink-0"
          >
            <Users className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden lg:inline">{isEn ? 'Friends' : 'الأصدقاء'}</span>
            {friendsBadgeCount > 0 && (
              <span className="min-w-[15px] h-3.5 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                {friendsBadgeCount}
              </span>
            )}
          </button>

          {(onOpenMenusGuide || onOpenGuidedTour) && (
            <button
              type="button"
              onClick={onOpenMenusGuide ?? onOpenGuidedTour}
              title={isEn ? 'Menus Guide & Game Help' : 'دليل القوائم واللعبة'}
              className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-200 text-[10.5px] font-black cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="hidden lg:inline">{isEn ? 'Guide' : 'دليل القوائم'}</span>
            </button>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isEn ? 'Fullscreen Mode' : 'ملء الشاشة'}
              className="inline-flex items-center justify-center p-1.5 rounded-lg border bg-[#0d1523] border-white/15 text-slate-200 hover:bg-[#172338] hover:text-white cursor-pointer transition-colors shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5 text-sky-300" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
            title={
              settings.musicEnabled
                ? isEn
                  ? 'Mute Music'
                  : 'كتم الموسيقى'
                : isEn
                  ? 'Enable Music'
                  : 'تشغيل الموسيقى'
            }
            className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-colors shrink-0 ${
              settings.musicEnabled && settings.soundEnabled
                ? 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200 hover:bg-cyan-500/25'
                : 'bg-[#0d1523] border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">
              {settings.musicEnabled ? (isEn ? 'Music' : 'موسيقى') : isEn ? 'Muted' : 'صامت'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            title={
              settings.soundEnabled
                ? isEn
                  ? 'Mute All Audio'
                  : 'كتم الصوت بالكامل'
                : isEn
                  ? 'Enable Audio'
                  : 'تشغيل الصوت'
            }
            className={`inline-flex items-center justify-center p-1.5 rounded-lg border cursor-pointer transition-colors shrink-0 ${
              settings.soundEnabled
                ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-[#0d1523] border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {settings.soundEnabled ? <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>
        </div>
      </header>

      {/* FLOATING 3D MULTI-CAR LOBBY OVERLAYS (Self + up to 7 Friends + Dynamic Invite CTA) */}
      {!matchSetupOpen && (() => {
        const rawOverlays =
          lobbyOverlay.memberScreenPositions && lobbyOverlay.memberScreenPositions.length > 0
            ? lobbyOverlay.memberScreenPositions
            : activeMembers.length > 0 && lobbyOverlay.partnerScreenPos.visible
              ? [
                  {
                    id: activeMembers[0].id,
                    name: activeMembers[0].name,
                    role: activeMembers[0].role,
                    xPct: lobbyOverlay.partnerScreenPos.xPct,
                    yPct: lobbyOverlay.partnerScreenPos.yPct,
                    visible: true,
                  },
                ]
              : [];
        const memberOverlays = rawOverlays.filter(
          (mPos) => mPos.visible && mPos.id !== 'self' && mPos.id !== playerId && mPos.id !== numericId
        );
        const invitePos = lobbyOverlay.inviteSpotScreenPos ?? lobbyOverlay.partnerScreenPos;
        const canInviteMore = activeMembers.length < 7 && lobbyRole !== 'guest';
        return (
          <div className="pointer-events-none fixed inset-0 z-[25]">
            {lobbyOverlay.selfScreenPos.visible && (
              <div
                style={{
                  left: `${lobbyOverlay.selfScreenPos.xPct}%`,
                  top: `${lobbyOverlay.selfScreenPos.yPct}%`,
                  transform: 'translate(-50%, -100%) scale(var(--ui-scale, 1))',
                  transformOrigin: '50% 100%',
                }}
                className="absolute px-2.5 py-1 rounded-lg bg-[#07101f]/90 border border-sky-400/50 shadow-lg flex items-center gap-1.5"
              >
                <span className="w-2 h-2 rounded-full bg-sky-400" />
                <span className="text-[11px] font-black text-white whitespace-nowrap">{settings.playerName}</span>
                <span className="text-[9px] font-mono-nums font-bold text-sky-300">LV.{accountProfile.level}</span>
              </div>
            )}

            {memberOverlays.map((mPos) => (
              <div
                key={mPos.id}
                style={{
                  left: `${mPos.xPct}%`,
                  top: `${mPos.yPct}%`,
                  transform: 'translate(-50%, -100%) scale(var(--ui-scale, 1))',
                  transformOrigin: '50% 100%',
                }}
                className="pointer-events-auto absolute px-2.5 py-1 rounded-xl bg-[#071813]/92 border border-emerald-400/65 shadow-xl flex items-center gap-1.5"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[11px] font-black text-white whitespace-nowrap">{mPos.name}</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[9px] font-black text-emerald-300">
                  {mPos.role === 'host'
                    ? isEn ? 'HOST' : 'مضيف'
                    : isEn ? 'READY' : 'جاهز'}
                </span>
                {lobbyRole === 'host' && mPos.role !== 'host' && onKickMember && (
                  <button
                    type="button"
                    onClick={() => onKickMember(mPos.id)}
                    title={isEn ? 'Kick from Lobby' : 'طرد من اللوبي'}
                    className="p-0.5 rounded bg-white/10 hover:bg-rose-500/45 text-slate-200 hover:text-white cursor-pointer transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}

            {canInviteMore && invitePos.visible && (
              <button
                type="button"
                onClick={onInviteSpotClick}
                style={{
                  left: `${invitePos.xPct}%`,
                  top: `${invitePos.yPct}%`,
                  transform: 'translate(-50%, -65%) scale(var(--ui-scale, 1))',
                  transformOrigin: '50% 65%',
                }}
                className="pointer-events-auto absolute group flex flex-col items-center gap-1 px-3 py-1.5 rounded-2xl bg-[#091224]/90 hover:bg-[#10203d] border-2 border-dashed border-amber-400/75 hover:border-amber-300 shadow-[0_8px_24px_rgba(251,191,36,0.25)] cursor-pointer transition-transform active:scale-95"
              >
                <div className="flex items-center gap-1.5 text-amber-300 text-xs sm:text-sm font-black whitespace-nowrap">
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {activeMembers.length > 0
                      ? isEn ? `+ Invite (${totalSquadPlayers}/8)` : `+ دعوة (${totalSquadPlayers}/8)`
                      : isEn ? '+ Invite Friend' : '+ دعوة صديق'}
                  </span>
                </div>
                <span className="text-[9px] font-bold text-slate-300 whitespace-nowrap">
                  {isOnline
                    ? isEn ? 'Online Friends / ID (up to 4v4)' : 'الأصدقاء أونلاين / ID (حتى 8 لاعبين)'
                    : isEn ? 'Offline Hotspot Codes' : 'نقطة اتصال بالأكواد أوفلاين'}
                </span>
              </button>
            )}
          </div>
        );
      })()}

      {/* MIDDLE AREA: Rocket League Side Navigation Stack + Open 3D Car Showcase */}
      <div className="relative z-10 flex-1 flex items-center justify-start gap-2 sm:gap-3 my-1 sm:my-1.5 min-h-0">
        {/* Skewed RL Navigation Rail — clean direct touch scroll without thick 28px side rail */}
        <ScrollSliderPanel
          hideRail
          className="pointer-events-auto w-[clamp(11.2rem,min(31vw,calc(var(--vp-w,100dvw)*0.34)),18.2rem)] max-h-full"
          contentClassName="flex flex-col gap-1 sm:gap-2 pe-1 py-0.5"
          isEn={isEn}
        >
        <nav
          aria-label={isEn ? 'Main navigation menu' : 'قائمة التنقل الرئيسية'}
          className="flex flex-col gap-1 sm:gap-2"
        >
          {/* Primary PLAY CTA — Rocket League / PUBG Squad Lobby Aware */}
          {activeMembers.length > 0 && lobbyRole === 'guest' ? (
            <div className="w-full rounded-xl bg-[#09182c]/95 border-2 border-emerald-400/55 p-2.5 space-y-2 shadow-xl">
              <div className="flex items-center justify-between gap-2 text-xs font-black text-emerald-300">
                <span className="truncate">
                  {isEn ? `In ${hostDisplayName}'s Lobby` : `في لوبي ${hostDisplayName}`}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[10px] font-mono-nums shrink-0">
                  {totalSquadPlayers}/8
                </span>
              </div>
              <div className="text-[11px] font-bold text-slate-300">
                {isEn ? 'Waiting for host to start match...' : 'بانتظار المضيف ليضغط (ابدأ المباراة)...'}
              </div>
              <button
                type="button"
                onClick={onLeaveLobby}
                className="w-full py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/45 text-rose-200 text-xs font-black cursor-pointer"
              >
                {isEn ? 'Leave Lobby' : 'مغادرة اللوبي'}
              </button>
            </div>
          ) : (
            <div data-tour-id="tour-play" className="space-y-1.5">
              <button
                type="button"
                data-gp-default="1"
                onClick={onStartMatch}
                style={{ transform: 'skewX(-7deg)' }}
                className="group relative w-full py-1.5 sm:py-3 px-2.5 sm:px-3.5 rounded-lg bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400 hover:from-sky-400 hover:to-emerald-300 text-slate-950 shadow-[0_8px_28px_rgba(14,165,233,0.4)] border-r-4 border-white/80 cursor-pointer transition-all active:scale-[0.98]"
              >
                <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current shrink-0" />
                    <div className={`min-w-0 ${isEn ? 'text-left' : 'text-right'}`}>
                      <div className="text-[clamp(0.8rem,2vw,1.08rem)] font-black leading-none truncate">
                        {activeMembers.length > 0
                          ? isEn
                            ? `Start Squad (${totalSquadPlayers})`
                            : `ابدأ المباراة (${totalSquadPlayers} لاعبين)`
                          : isEn
                            ? 'Play Now'
                            : 'لعب الآن'}
                      </div>
                      <div className="text-[clamp(0.56rem,1.2vw,0.65rem)] font-extrabold text-slate-900/85 mt-0.5 truncate">
                        {activeMembers.length === 1
                          ? `${settings.playerName} + ${activeMembers[0].name}`
                          : activeMembers.length > 1
                            ? isEn
                              ? `You + ${activeMembers.length} friends`
                              : `أنت + ${activeMembers.length} أصدقاء`
                            : `${modeLabel} · ${settings.gameMode === '1p' ? diffLabel : themeLabel}`}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-950/15 font-mono-nums shrink-0">
                    {settings.matchDurationSec === 300 ? '5:00' : '3:00'}
                  </span>
                </div>
              </button>
              {activeMembers.length > 0 && lobbyRole === 'host' && (
                <button
                  type="button"
                  onClick={onLeaveLobby}
                  className="w-full py-1 px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 text-[11px] font-black cursor-pointer transition-colors"
                >
                  {isEn ? 'Disband Squad Lobby' : 'إنهاء اللوبي وإخراج الجميع'}
                </button>
              )}
            </div>
          )}

          {/* Match Setup Expander Pill */}
          <button
            type="button"
            data-tour-id="tour-setup"
            onClick={() => setSetupOpen((v) => !v)}
            style={{ transform: 'skewX(-7deg)' }}
            className={`w-full py-1.5 sm:py-2 px-3 rounded-lg border-r-4 text-[11px] sm:text-xs font-extrabold cursor-pointer transition-colors ${
              matchSetupOpen
                ? 'bg-[#13253e]/95 border-amber-400 text-amber-200'
                : 'bg-[#080f1c]/88 hover:bg-[#101c33]/92 border-sky-400/70 text-slate-200'
            }`}
          >
            <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 min-w-0">
                <Sliders className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">{isEn ? 'Match & Arena' : 'إعدادات المواجهة والملعب'}</span>
              </span>
              {matchSetupOpen ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
            </div>
          </button>

          {/* Dedicated Ranked Arena Button */}
          {onOpenRanked && (
            <button
              type="button"
              onClick={onOpenRanked}
              style={{ transform: 'skewX(-7deg)' }}
              className="w-full py-1.5 sm:py-2.5 px-3 min-h-[36px] sm:min-h-[40px] rounded-lg bg-gradient-to-l from-amber-950/90 via-[#151e34]/95 to-[#080f1c]/95 hover:from-amber-900/95 hover:to-[#13223d] border border-amber-400/35 border-r-4 border-r-amber-400 text-amber-100 text-[11px] sm:text-xs font-black cursor-pointer transition-all"
            >
              <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 min-w-0">
                  <RankBadge tierId={rankTierId} size="xs" />
                  <span className="truncate whitespace-nowrap">
                    {quickMatchSearching
                      ? isEn
                        ? 'Searching...'
                        : 'جارٍ البحث...'
                      : isEn
                        ? 'Ranked & Top 100'
                        : 'التصنيف والبطولة'}
                  </span>
                </span>
                {rankTierLabel && (
                  <span
                    className="text-[9.5px] sm:text-[10px] font-black px-1.5 py-0.5 rounded bg-black/45 border border-white/10 whitespace-nowrap shrink-0"
                    style={{ color: rankTierColor }}
                  >
                    {rankTierLabel}
                  </span>
                )}
              </div>
            </button>
          )}

          {/* Quick Play, Daily Quests & Cloud Save Hub */}
          {onOpenLiveOps && (
            <button
              type="button"
              data-tour-id="tour-liveops"
              onClick={onOpenLiveOps}
              style={{ transform: 'skewX(-7deg)' }}
              className="w-full py-1.5 sm:py-2.5 px-3 min-h-[36px] sm:min-h-[40px] rounded-lg bg-[#0b1526]/92 hover:bg-[#11203a]/95 border border-sky-400/25 border-r-4 border-r-sky-400 text-sky-100 text-[11px] sm:text-xs font-black cursor-pointer transition-all"
            >
              <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 min-w-0">
                  <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400 shrink-0" />
                  <span className="truncate whitespace-nowrap">
                    {isEn ? 'Quick Match & Quests' : 'البحث والمهام اليومية'}
                  </span>
                </span>
                {liveOpsBadgeCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-500 text-white text-[10px] font-black leading-none shrink-0 font-mono-nums">
                    {liveOpsBadgeCount}
                  </span>
                )}
              </div>
            </button>
          )}

          {/* Friends & Squad Drawer Button */}
          <button
            type="button"
            data-tour-id="tour-friends"
            onClick={onOpenFriends}
            style={{ transform: 'skewX(-7deg)' }}
            className="w-full py-1.5 sm:py-2.5 px-3 rounded-lg bg-[#080f1c]/88 hover:bg-[#11203a]/95 border border-white/10 border-r-4 border-r-emerald-400 text-emerald-100 text-[11px] sm:text-xs font-black cursor-pointer transition-all"
          >
            <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 min-w-0">
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
                <span className="truncate">{isEn ? 'Friends & ID' : 'الأصدقاء والـ ID'}</span>
              </span>
              {friendsBadgeCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black shrink-0">
                  {friendsBadgeCount}
                </span>
              ) : (
                <span className="text-[9.5px] sm:text-[10px] font-bold text-emerald-300/80 shrink-0">
                  {isOnline ? 'ONLINE' : 'OFFLINE'}
                </span>
              )}
            </div>
          </button>

          {/* Conditional PWA Install Button */}
          {canInstallPwa && onInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              style={{ transform: 'skewX(-7deg)' }}
              className="w-full py-1.5 sm:py-2 px-3 rounded-lg bg-emerald-950/75 hover:bg-emerald-900/85 border border-emerald-400/35 border-r-4 border-r-emerald-300 text-emerald-100 text-[11px] sm:text-xs font-black cursor-pointer transition-all"
            >
              <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 min-w-0">
                  <Download className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span className="truncate">{isEn ? 'Install App (PWA)' : 'تثبيت التطبيق (PWA)'}</span>
                </span>
                <span className="text-[9.5px] sm:text-[10px] font-bold text-emerald-300/90 shrink-0">APP</span>
              </div>
            </button>
          )}

          {/* Offline Hotspot P2P Multiplayer */}
          <button
            type="button"
            data-tour-id="tour-lan"
            onClick={onOpenLan}
            style={{ transform: 'skewX(-7deg)' }}
            className="w-full py-1.5 sm:py-2.5 px-3 rounded-lg bg-[#080f1c]/88 hover:bg-[#11203a]/95 border border-white/10 border-r-4 border-r-sky-400 text-sky-100 text-[11px] sm:text-xs font-black cursor-pointer transition-all"
          >
            <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 min-w-0">
                <Wifi className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400 shrink-0" />
                <span className="truncate">{isEn ? 'Hotspot Offline' : 'لعب أوفلاين بالأكواد'}</span>
              </span>
              <span className="text-[9.5px] sm:text-[10px] font-bold text-sky-300/80 shrink-0">P2P</span>
            </div>
          </button>

          {/* Interactive Onboarding Training */}
          <button
            type="button"
            data-tour-id="tour-tutorial"
            onClick={onStartOnboarding}
            style={{ transform: 'skewX(-7deg)' }}
            className="w-full py-1.5 sm:py-2.5 px-3 rounded-lg bg-[#080f1c]/88 hover:bg-[#0e2624]/95 border border-white/10 border-r-4 border-r-emerald-400 text-emerald-100 text-[11px] sm:text-xs font-black cursor-pointer transition-all"
          >
            <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 min-w-0">
                <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
                <span className="truncate">{isEn ? 'Interactive Tutorial' : 'التدريب التفاعلي'}</span>
              </span>
              <span className="text-[9.5px] sm:text-[10px] font-bold text-emerald-300/80 shrink-0">
                {isEn ? 'Academy' : 'أكاديمية'}
              </span>
            </div>
          </button>

          {/* Garage & 3D Shop */}
          <button
            type="button"
            data-tour-id="tour-garage"
            onClick={() => onOpenSubModal('garage')}
            style={{ transform: 'skewX(-7deg)' }}
            className="w-full py-1.5 sm:py-2.5 px-3 rounded-lg bg-[#080f1c]/88 hover:bg-[#162138]/95 border border-white/10 border-r-4 border-r-amber-400 text-white text-[11px] sm:text-xs font-black cursor-pointer transition-all"
          >
            <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 min-w-0">
                <Palette className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                <span className="truncate">{isEn ? 'Shop & 3D Garage' : 'المتجر والمرآب 3D'}</span>
              </span>
              <span className="text-[9.5px] sm:text-[10px] font-bold text-amber-300 font-mono-nums shrink-0">
                {settings.unlockedCars.length}/{CAR_CATALOG.length}
              </span>
            </div>
          </button>

          {/* VIP Redeem Code */}
          <button
            type="button"
            onClick={onOpenRedeem}
            style={{ transform: 'skewX(-7deg)' }}
            className="w-full py-1.5 sm:py-2.5 px-3 rounded-lg bg-[#1a1207]/90 hover:bg-[#2a1d0b]/95 border border-amber-400/30 border-r-4 border-r-amber-300 text-amber-200 text-[11px] sm:text-xs font-black cursor-pointer transition-all"
          >
            <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 min-w-0">
                <KeyRound className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
                <span className="truncate">{isEn ? 'Redeem VIP Code' : 'تفعيل كود VIP'}</span>
              </span>
              <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            </div>
          </button>

          {/* Controls & Settings Compact Row */}
          <div data-tour-id="tour-settings" className="grid grid-cols-2 gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => onOpenSubModal('controls')}
              style={{ transform: 'skewX(-7deg)' }}
              className="py-1.5 sm:py-2 px-2 rounded-lg bg-[#080f1c]/88 hover:bg-[#141f35] border border-white/10 text-slate-200 text-[10.5px] sm:text-[11px] font-bold cursor-pointer"
            >
              <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-center gap-1">
                <Keyboard className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">{isEn ? 'Controls' : 'التحكم واليد'}</span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onOpenSubModal('settings')}
              style={{ transform: 'skewX(-7deg)' }}
              className="py-1.5 sm:py-2 px-2 rounded-lg bg-[#080f1c]/88 hover:bg-[#141f35] border border-white/10 text-slate-200 text-[10.5px] sm:text-[11px] font-bold cursor-pointer"
            >
              <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-center gap-1">
                <Settings className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{isEn ? 'Settings' : 'الإعدادات'}</span>
              </div>
            </button>
          </div>

          {settings.devicePlatform === 'mobile' && (
            <button
              type="button"
              onClick={onOpenHudEditor}
              style={{ transform: 'skewX(-7deg)' }}
              className="w-full py-1.5 px-3 rounded-lg bg-[#080f1c]/88 hover:bg-[#141f35] border border-amber-400/30 text-amber-200 text-[10.5px] sm:text-[11px] font-bold cursor-pointer"
            >
              <div style={{ transform: 'skewX(7deg)' }} className="flex items-center justify-center gap-1.5">
                <Move className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">{isEn ? 'Customize Touch HUD' : 'تخصيص أزرار الهاتف'}</span>
              </div>
            </button>
          )}
        </nav>
        </ScrollSliderPanel>

        {/* Expandable Match Config Dock (Next to rail, never blocking full viewport) */}
        {matchSetupOpen && (
          <div
            data-gp-scope="1"
            data-gp-back-mode="close-button"
            className="pointer-events-auto w-[clamp(13.5rem,min(46%,calc(var(--vp-w,100dvw)-12.5rem)),23.5rem)] max-w-[calc(var(--vp-w,100dvw)-12rem)] max-h-full rounded-2xl border border-white/14 bg-[#070d18]/96 p-2 sm:p-3 shadow-2xl flex flex-col overflow-hidden"
          >
          <ScrollSliderPanel
            className="flex-1 min-h-0"
            contentClassName="space-y-2.5 sm:space-y-3 p-0.5"
            isEn={isEn}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-xs font-black text-white flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-amber-400" />
                <span>{isEn ? 'Customize Match' : 'تخصيص المباراة'}</span>
              </span>
              <button
                type="button"
                data-gp-close="1"
                onClick={() => setSetupOpen(false)}
                aria-label={isEn ? 'Close Match Setup' : 'إغلاق إعدادات المباراة'}
                className="p-1 rounded-md bg-white/8 hover:bg-white/15 text-slate-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Mode + Size */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                {isEn ? 'Game Mode' : 'وضع اللعب'}
              </div>
              <div className="grid grid-cols-3 gap-1.5 mb-1.5">
                {([
                  { id: '1p', label: isEn ? 'Solo AI' : 'فردي AI' },
                  { id: '2p', label: isEn ? '2 Players' : 'لاعبان 2P' },
                  { id: 'freeplay', label: isEn ? 'Free Play' : 'تدريب حر' },
                ] as Array<{ id: GameModeId; label: string }>).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateSettings({ gameMode: m.id })}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      settings.gameMode === m.id
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-[#0b101a] text-slate-300 border-white/10 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {settings.gameMode !== 'freeplay' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {([
                    { id: '1v1', label: isEn ? '1 vs 1' : '1 ضد 1' },
                    { id: '2v2', label: isEn ? '2 vs 2' : '2 ضد 2' },
                    { id: '3v3', label: isEn ? '3 vs 3' : '3 ضد 3' },
                    { id: '4v4', label: isEn ? '4 vs 4' : '4 ضد 4' },
                  ] as Array<{ id: MatchSizeId; label: string }>).map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => onUpdateSettings({ matchSize: sz.id })}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                        settings.matchSize === sz.id
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-[#0b101a] text-slate-300 border-white/10 hover:text-white'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Difficulty / Split / Freeplay + AI Opponent Car */}
            {settings.gameMode === '1p' ? (
              <div data-tour-id="tour-setup-ai" className="space-y-2.5">
                <div>
                  <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                    {isEn ? 'AI Difficulty' : 'صعوبة الذكاء الاصطناعي'}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {([
                      { id: 'easy', label: isEn ? 'Easy' : 'سهل' },
                      { id: 'medium', label: isEn ? 'Medium' : 'متوسط' },
                      { id: 'hard', label: isEn ? 'Hard' : 'صعب' },
                      { id: 'impossible', label: isEn ? 'Impossible!' : 'مستحيل!' },
                    ] as Array<{ id: DifficultyId; label: string }>).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onUpdateSettings({ difficulty: d.id })}
                        className={`min-w-0 truncate px-1.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          settings.difficulty === d.id
                            ? d.id === 'impossible'
                              ? 'bg-red-600 text-white border-red-300'
                              : 'bg-orange-500 text-slate-950 border-orange-400'
                            : d.id === 'impossible'
                              ? 'bg-[#1f0c12] text-red-300 border-red-500/35 hover:border-red-400'
                              : 'bg-[#0b101a] text-slate-300 border-white/10 hover:text-white'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-400 mb-1.5">
                    <span>{isEn ? 'AI Opponent Car' : 'سيارة خصم الذكاء الاصطناعي (AI)'}</span>
                    <span className="text-orange-300 font-black truncate max-w-[130px]">
                      {CAR_CATALOG.find((c) => c.id === settings.p2Custom.model)?.name ?? settings.p2Custom.model}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 max-h-32 overflow-y-auto pr-0.5">
                    {CAR_CATALOG.filter((c) => !c.isStoreExclusive).map((car) => {
                      const active = settings.p2Custom.model === car.id;
                      return (
                        <button
                          key={car.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              p2Custom: {
                                ...settings.p2Custom,
                                model: car.id,
                                bodyColor: car.defaultBodyColor,
                                accentColor: car.defaultAccentColor,
                              },
                            })
                          }
                          className={`px-1.5 py-1 rounded-lg text-[10px] font-bold border truncate cursor-pointer ${
                            active
                              ? 'bg-orange-500 text-slate-950 border-orange-300'
                              : 'bg-[#0b101a] text-slate-300 border-white/10 hover:text-white'
                          }`}
                        >
                          {car.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : settings.gameMode === '2p' ? (
              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                  {isEn ? 'Screen Mode (2P)' : 'نظام الشاشة (2P)'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    { id: 'split', label: isEn ? 'Split Screen' : 'شاشة مقسومة' },
                    { id: 'shared', label: isEn ? 'Shared Camera' : 'كاميرا مشتركة' },
                  ] as Array<{ id: SplitScreenLayout; label: string }>).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onUpdateSettings({ splitLayout: s.id })}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        settings.splitLayout === s.id
                          ? 'bg-orange-500 text-slate-950 border-orange-400'
                          : 'bg-[#0b101a] text-slate-300 border-white/10'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-lg bg-[#0b101a] border border-emerald-400/25 px-3 py-2 text-[11px] text-emerald-200 leading-relaxed">
                {isEn
                  ? 'Open stadium with no opponents or timer, auto-refilling boost, and instant ball reset.'
                  : 'ملعب مفتوح بدون خصوم أو مؤقت، مع تجدد تلقائي للنيترو وإرجاع سريع للكرة.'}
              </div>
            )}

            {/* Duration & Time/Lighting */}
            <div data-tour-id="tour-setup-time" className="space-y-2.5">
              {/* Duration */}
              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                  {isEn ? 'Match Duration (Clock)' : 'ساعة ومدة المباراة'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { sec: 180, label: isEn ? '3:00 Minutes' : '3:00 دقائق' },
                    { sec: 300, label: isEn ? '5:00 Minutes' : '5:00 دقائق' },
                  ].map((t) => (
                    <button
                      key={t.sec}
                      type="button"
                      onClick={() => onUpdateSettings({ matchDurationSec: t.sec })}
                      className={`font-mono-nums px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        settings.matchDurationSec === t.sec
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-[#0b101a] text-slate-300 border-white/10'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Atmosphere (5 Lighting Presets) */}
              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                  {isEn ? 'Time & Lighting' : 'التوقيت والإضاءة'}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1">
                  {([
                    { id: 'morning', label: isEn ? 'Dawn' : 'صباح' },
                    { id: 'golden', label: isEn ? 'Sunset' : 'غروب' },
                    { id: 'daylight', label: isEn ? 'Day' : 'نهار' },
                    { id: 'evening', label: isEn ? 'Dusk' : 'مساء' },
                    { id: 'night', label: isEn ? 'Night' : 'ليل' },
                  ] as Array<{ id: AtmospherePresetId; label: string }>).map((at) => (
                    <button
                      key={at.id}
                      type="button"
                      onClick={() => onUpdateSettings({ atmosphere: at.id })}
                      className={`min-w-0 truncate py-1.5 px-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        settings.atmosphere === at.id
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-[#0b101a] text-slate-300 border-white/10 hover:text-white'
                      }`}
                    >
                      {at.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Arena Theme & Layout */}
            <div data-tour-id="tour-setup-arena" className="space-y-2.5">
              {/* Arena Theme */}
              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                  {isEn ? 'Arena Theme' : 'مظهر الملعب'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'cyber', label: isEn ? 'Neon Tokyo' : 'طوكيو النيون' },
                    { id: 'sunset', label: isEn ? 'Solar Oasis' : 'الواحة الشمسية' },
                    { id: 'orbital', label: isEn ? 'Orbital Station' : 'المحطة المدارية' },
                  ] as Array<{ id: ArenaThemeId; label: string }>).map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => onUpdateSettings({ arenaTheme: th.id })}
                      className={`px-1.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        settings.arenaTheme === th.id
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-[#0b101a] text-slate-300 border-white/10'
                      }`}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Arena Layout (7 Arenas) */}
              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                  {isEn
                    ? `Arena Layout & Size (${ARENA_LAYOUTS.length} Arenas)`
                    : `تصميم وحجم الملعب (${ARENA_LAYOUTS.length} ملاعب)`}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ARENA_LAYOUTS.map((lay) => (
                    <button
                      key={lay.id}
                      type="button"
                      onClick={() => onUpdateSettings({ arenaLayout: lay.id })}
                      className={`px-2 py-1.5 rounded-lg ${isEn ? 'text-left' : 'text-right'} border cursor-pointer ${
                        settings.arenaLayout === lay.id
                          ? 'bg-sky-500 text-slate-950 border-sky-400'
                          : 'bg-[#0b101a] text-slate-300 border-white/10 hover:text-white'
                      }`}
                    >
                      <div className="text-[11px] font-black truncate">{lay.label}</div>
                      <div
                        className={`text-[9px] font-mono-nums ${
                          settings.arenaLayout === lay.id ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {lay.dimensionsLabel}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              data-tour-id="tour-setup-play"
              onClick={onStartMatch}
              className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isEn ? 'Start Match with Settings' : 'ابدأ المباراة بهذه الإعدادات'}</span>
            </button>
          </ScrollSliderPanel>
          </div>
        )}
      </div>
      {/* Keep quick ref unused warning silent if tourActiveStep only passed cleanly */}
      {tourActiveStep ? null : null}

      {/* BOTTOM BAR: Subtle 3D Orbit Hint + Platform Chip */}
      <footer className="pointer-events-none relative z-10 flex items-center justify-between text-[10px] sm:text-[11px] text-slate-300/80 px-1">
        <span className="px-2.5 py-1 rounded-lg bg-[#070d18]/70 border border-white/10">
          {isEn
            ? 'Drag on screen to orbit 360° around your car'
            : 'اسحب على الشاشة لتدوير الكاميرا حول سيارتك 360°'}
        </span>
        <span className="hidden sm:inline px-2.5 py-1 rounded-lg bg-[#070d18]/70 border border-white/10">
          {settings.devicePlatform === 'mobile'
            ? isEn
              ? 'Mobile Mode · 120Hz'
              : 'وضع الهاتف · 120Hz'
            : isEn
              ? 'PC Mode · 120Hz'
              : 'وضع الكمبيوتر · 120Hz'}
        </span>
      </footer>
    </div>
  );
}

export function PauseModal({
  isLanMatch,
  isHost = true,
  hostPaused = false,
  hasRemotePlayers,
  canRestart = true,
  settings,
  lang,
  onUpdateSettings,
  onOpenTeamSelect,
  onResume,
  onRestart,
  onOpenSubModal,
  onOpenMenusGuide,
  onToggleFullscreen,
  onReturnToMenu,
}: {
  isLanMatch?: boolean;
  isHost?: boolean;
  hostPaused?: boolean;
  hasRemotePlayers?: boolean;
  canRestart?: boolean;
  settings?: PersistedGameSettings;
  lang?: LanguageId;
  onUpdateSettings?: (patch: Partial<PersistedGameSettings>) => void;
  onOpenTeamSelect?: () => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenSubModal: (modal: 'garage' | 'controls' | 'settings') => void;
  onOpenMenusGuide?: () => void;
  onToggleFullscreen?: () => void;
  onReturnToMenu: () => void;
}) {
  const isEn = (lang ?? settings?.language ?? 'ar') === 'en';
  const isGuestLive = Boolean(isLanMatch && !isHost && !hostPaused);
  const isGuestHostPaused = Boolean(isLanMatch && !isHost && hostPaused);
  const isHostPausedRoom = Boolean(isLanMatch && isHost && hasRemotePlayers);
  return (
    <div
      className={`fixed inset-0 z-40 flex items-center justify-center ${
        isGuestLive ? 'bg-[#060911]/46' : 'bg-[#060911]/72'
      } safe-area-modal-backdrop overflow-y-auto overscroll-contain`}
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Paused' : 'إيقاف مؤقت'}
    >
      <div
        className={`pause-modal-card rounded-2xl border border-white/15 ${
          isGuestLive ? 'bg-[#0b101c]/92' : 'bg-[#0b101c]/98'
        } p-3 sm:p-4 shadow-2xl text-center max-h-[calc(var(--vp-h,100dvh)-0.6rem)] smooth-scroll-panel`}
      >
        <div className="pause-modal-header mb-2.5 sm:mb-3">
          <h2 className="text-[clamp(0.98rem,2.6vmin,1.4rem)] font-black text-white leading-tight">
            {isGuestLive
              ? isEn
                ? 'Controls Paused'
                : 'أزرارك متوقفة مؤقتاً'
              : isEn
                ? 'Match Paused'
                : 'اللعبة متوقفة مؤقتاً'}
          </h2>
          <p className="text-[clamp(0.65rem,1.8vmin,0.75rem)] text-slate-400 mt-0.5">
            {isGuestLive
              ? isEn
                ? 'Press Esc or Resume to drive again'
                : 'اضغط Esc أو زر استئناف للعودة للقيادة فوراً'
              : isEn
                ? 'Press Esc or Resume to jump back in'
                : 'اضغط Esc أو زر استئناف للعودة فوراً'}
          </p>
        </div>

        <div className="pause-modal-layout">
          {/* Primary Match Actions Column */}
          <div className="flex flex-col gap-2 min-w-0">
            {isHostPausedRoom && (
              <div className="rounded-lg bg-amber-500/15 border border-amber-400/45 px-2.5 py-1 text-[10px] sm:text-[11px] font-bold text-amber-200 leading-snug">
                {isEn
                  ? 'You are Room Host — Match is paused for all players'
                  : 'أنت صاحب الغرفة — تم إيقاف المباراة مؤقتاً لجميع اللاعبين'}
              </div>
            )}

            {isGuestLive && (
              <div className="rounded-lg bg-sky-500/15 border border-sky-400/45 px-2.5 py-1 text-[10px] sm:text-[11px] font-bold text-sky-100 leading-snug">
                {isEn
                  ? 'Match continues live (only your controls are paused — only the Room Host can pause the match)'
                  : 'المباراة مستمرة أونلاين الآن (توقف اللمس والتحكم لديك فقط — صاحب الغرفة فقط يوقف المباراة)'}
              </div>
            )}

            {isGuestHostPaused && (
              <div className="rounded-lg bg-rose-500/15 border border-rose-400/45 px-2.5 py-1 text-[10px] sm:text-[11px] font-bold text-rose-200 leading-snug">
                {isEn
                  ? 'Room Host paused the match for everyone'
                  : 'صاحب الغرفة أوقف المباراة مؤقتاً للجميع'}
              </div>
            )}

            <button
              type="button"
              data-gp-default="1"
              onClick={onResume}
              className="pause-modal-btn w-full min-h-[40px] py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span className="truncate">{isEn ? 'Resume Match' : 'استئناف اللعب'}</span>
            </button>

            {isLanMatch && onOpenTeamSelect && (
              <button
                type="button"
                onClick={onOpenTeamSelect}
                className="pause-modal-btn w-full min-h-[40px] py-2 px-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/32 border border-sky-400/50 text-sky-100 text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <Users className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="truncate">{isEn ? 'Change Team (Blue / Orange / Spectate)' : 'تغيير الفريق (أزرق / برتقالي / مشاهدة)'}</span>
              </button>
            )}

            {canRestart && (
              <button
                type="button"
                onClick={onRestart}
                className="pause-modal-btn w-full min-h-[40px] py-2 px-3 rounded-lg bg-[#162033] hover:bg-[#1e2c45] border border-white/12 text-slate-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="truncate">{isEn ? 'Restart Match' : 'إعادة تشغيل المباراة'}</span>
              </button>
            )}

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onOpenSubModal('garage')}
                className="min-w-0 py-1.5 px-1.5 rounded-lg bg-[#121a2a] hover:bg-[#19243b] border border-white/10 text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="truncate">{isEn ? 'Garage' : 'المرآب'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenSubModal('controls')}
                className="min-w-0 py-1.5 px-1.5 rounded-lg bg-[#121a2a] hover:bg-[#19243b] border border-white/10 text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Keyboard className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">{isEn ? 'Controls' : 'التحكم'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenSubModal('settings')}
                className="min-w-0 py-1.5 px-1.5 rounded-lg bg-[#121a2a] hover:bg-[#19243b] border border-white/10 text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{isEn ? 'Quality' : 'الجودة'}</span>
              </button>
            </div>
          </div>

          {/* Secondary Settings, Quality & Exit Column */}
          <div className="flex flex-col gap-2 min-w-0">
            {(onOpenMenusGuide || onToggleFullscreen) && (
              <div className="flex items-center gap-1.5">
                {onOpenMenusGuide && (
                  <button
                    type="button"
                    onClick={onOpenMenusGuide}
                    className="min-w-0 flex-1 py-1.5 px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-[11px] font-black text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="truncate">{isEn ? 'Menus Guide' : 'دليل القوائم'}</span>
                  </button>
                )}
                {onToggleFullscreen && (
                  <button
                    type="button"
                    onClick={onToggleFullscreen}
                    className="min-w-0 py-1.5 px-2.5 rounded-lg bg-[#121a2a] hover:bg-[#19243b] border border-white/12 text-[11px] font-bold text-sky-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    <span className="truncate">{isEn ? 'Fullscreen' : 'ملء الشاشة'}</span>
                  </button>
                )}
              </div>
            )}

            {settings && onUpdateSettings && (
              <div className={`rounded-xl bg-[#111827] border border-white/10 p-2 ${isEn ? 'text-left' : 'text-right'} space-y-1.5`}>
                <div className="flex items-center gap-1.5 rounded-lg bg-[#0b1220] border border-amber-400/30 px-2 py-1 text-[10px] font-bold text-amber-200/90 leading-snug">
                  <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>
                    {isEn
                      ? 'Arena & car chassis locked during match — change from Main Menu'
                      : 'تغيير الملعب وهيكل السيارة مقفل أثناء المباراة — من القائمة الرئيسية فقط'}
                  </span>
                </div>

                <div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1">
                    {isEn ? 'Graphics Quality' : 'جودة الرسوميات'}
                  </div>
                  <div className="pause-quality-grid">
                    {([
                      { id: 'nokia', label: isEn ? 'Ultra Perf' : 'أداء فائق' },
                      { id: 'low', label: isEn ? 'Fast' : 'سريع' },
                      { id: 'medium', label: isEn ? 'Balanced' : 'متوازن' },
                      { id: 'high', label: isEn ? 'High' : 'عالي' },
                      { id: 'ultra', label: isEn ? 'Ultra' : 'ألترا' },
                    ] as Array<{ id: QualityPresetId; label: string }>).map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => onUpdateSettings({ quality: q.id })}
                        title={q.label}
                        className={`pause-quality-btn rounded-md font-bold border cursor-pointer text-center ${
                          settings.quality === q.id
                            ? q.id === 'nokia'
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : 'bg-sky-500 text-slate-950 border-sky-400'
                            : 'bg-[#0b101a] text-slate-300 border-white/10 hover:text-white'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onReturnToMenu}
              className="pause-modal-btn w-full min-h-[40px] py-2 px-3 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-400/35 text-red-200 text-xs font-bold cursor-pointer truncate"
            >
              {isLanMatch
                ? isEn
                  ? 'Return to Squad Lobby'
                  : 'العودة للوبي (مع الأصدقاء)'
                : isEn
                  ? 'Return to Main Menu'
                  : 'العودة للقائمة الرئيسية'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface CarCatalogCardProps {
  car: CarCatalogItem;
  thumbSrc: string | undefined;
  isUnlocked: boolean;
  lvlOk: boolean;
  isEquipped: boolean;
  isPreviewing: boolean;
  canAfford: boolean;
  inActiveMatch: boolean;
  isEn: boolean;
  tourBuyFirst: boolean;
  tourHighlightBuy: boolean;
  onSelectOrBuy: (car: CarCatalogItem) => void;
  onPreviewCar: (car: CarCatalogItem) => void;
  onOpenRedeem: () => void;
}

const CarCatalogCard = memo(function CarCatalogCard({
  car,
  thumbSrc,
  isUnlocked,
  lvlOk,
  isEquipped,
  isPreviewing,
  canAfford,
  inActiveMatch,
  isEn,
  tourBuyFirst,
  tourHighlightBuy,
  onSelectOrBuy,
  onPreviewCar,
  onOpenRedeem,
}: CarCatalogCardProps) {
  return (
    <div
      data-tour-id={tourBuyFirst ? 'tour-buy-first-car' : undefined}
      onClick={() => {
        if (isUnlocked) onSelectOrBuy(car);
        else onPreviewCar(car);
      }}
      className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition-colors cursor-pointer [content-visibility:auto] [contain-intrinsic-size:auto_290px] ${
        isEquipped
          ? 'bg-[#092119] border-emerald-400'
          : isPreviewing
            ? 'bg-[#1f1909] border-amber-400'
            : isUnlocked
              ? 'bg-[#111827] border-white/12 hover:border-sky-400/50'
              : car.isStoreExclusive
                ? 'bg-[#171022] border-amber-400/40 hover:border-amber-400'
                : 'bg-[#0e131e] border-white/10 hover:border-amber-400/60'
      }`}
    >
      <div>
        <div className="relative w-full h-28 sm:h-32 rounded-lg bg-[#070b14] border border-white/8 mb-2 overflow-hidden flex items-center justify-center">
          {thumbSrc ? (
            <img
              src={thumbSrc}
              alt={car.name}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
              draggable={false}
            />
          ) : (
            <Car className="w-8 h-8 text-slate-700" />
          )}
          {car.isStoreExclusive && (
            <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-black">
              <Crown className="w-2.5 h-2.5" />
              <span>VIP</span>
            </span>
          )}
          {!isUnlocked && car.requiredLevel && !lvlOk && (
            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-red-600/90 text-white text-[9px] font-black">
              Lv {car.requiredLevel}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <span className="text-xs sm:text-sm font-black text-white truncate">{car.name}</span>
          <span className="text-[10px] font-bold text-amber-300 shrink-0">{car.tierLabel}</span>
        </div>
        <p className="text-[11px] text-sky-300 font-semibold mb-2 line-clamp-2">{car.perk}</p>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-slate-300 mb-2">
          <div>
            <div className="flex justify-between font-bold mb-0.5">
              <span>{isEn ? 'Speed' : 'السرعة'}</span>
              <span className="font-mono-nums text-white">{car.stats.speed}</span>
            </div>
            <div className="h-1.5 rounded bg-black/50 overflow-hidden">
              <div className="h-full bg-emerald-400" style={{ width: `${car.stats.speed}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between font-bold mb-0.5">
              <span>{isEn ? 'Accel' : 'التسارع'}</span>
              <span className="font-mono-nums text-white">{car.stats.accel}</span>
            </div>
            <div className="h-1.5 rounded bg-black/50 overflow-hidden">
              <div className="h-full bg-emerald-400" style={{ width: `${car.stats.accel}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between font-bold mb-0.5">
              <span>{isEn ? 'Power' : 'التسديد'}</span>
              <span className="font-mono-nums text-white">{car.stats.power}</span>
            </div>
            <div className="h-1.5 rounded bg-black/50 overflow-hidden">
              <div className="h-full bg-emerald-400" style={{ width: `${car.stats.power}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between font-bold mb-0.5">
              <span>{isEn ? 'Control' : 'التحكم'}</span>
              <span className="font-mono-nums text-white">{car.stats.control}</span>
            </div>
            <div className="h-1.5 rounded bg-black/50 overflow-hidden">
              <div className="h-full bg-emerald-400" style={{ width: `${car.stats.control}%` }} />
            </div>
          </div>
        </div>
      </div>

      {isEquipped ? (
        <div className="w-full py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black text-center">
          {isEn ? 'Equipped' : 'مجهّزة حالياً'}
        </div>
      ) : inActiveMatch ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectOrBuy(car);
          }}
          className="w-full py-1.5 rounded-lg bg-slate-800/90 border border-amber-400/30 text-amber-200 text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer"
        >
          <Lock className="w-3 h-3" />
          <span>{isEn ? 'Locked in Match' : 'مقفل أثناء المباراة'}</span>
        </button>
      ) : isUnlocked ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectOrBuy(car);
          }}
          className="w-full py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 text-xs font-black cursor-pointer"
        >
          {isEn ? 'Select Car' : 'اختيار السيارة'}
        </button>
      ) : car.isStoreExclusive ? (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPreviewCar(car);
            }}
            className="py-1.5 rounded-lg bg-[#162033] hover:bg-[#1f2d47] border border-white/15 text-sky-200 text-xs font-bold cursor-pointer"
          >
            {isEn ? '3D Preview' : 'معاينة 3D'}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenRedeem();
            }}
            className="py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span className="font-mono-nums">{car.storePriceLabel ?? '$'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPreviewCar(car);
            }}
            className="py-1.5 rounded-lg bg-[#162033] hover:bg-[#1f2d47] border border-white/15 text-sky-200 text-xs font-bold cursor-pointer"
          >
            {isEn ? '3D Preview' : 'معاينة 3D'}
          </button>
          <button
            type="button"
            disabled={!lvlOk || !canAfford}
            onClick={(e) => {
              e.stopPropagation();
              onSelectOrBuy(car);
            }}
            className={`py-1.5 rounded-lg text-xs font-black flex items-center justify-center gap-1 ${
              !lvlOk
                ? 'bg-red-950/60 border border-red-500/40 text-red-300 cursor-not-allowed'
                : canAfford
                  ? `bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer ${
                      tourHighlightBuy
                        ? 'ring-2 ring-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                        : ''
                    }`
                  : 'bg-slate-800 border border-white/10 text-slate-300 cursor-not-allowed'
            }`}
          >
            {!lvlOk ? (
              <>
                <Lock className="w-3 h-3 shrink-0" />
                <span className="font-mono-nums">Lv {car.requiredLevel}</span>
              </>
            ) : (
              <>
                <Coins className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono-nums">{car.price}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
});

export const GarageModal = memo(function GarageModal({
  coins,
  playerLevel,
  unlockedCars,
  unlockedParts,
  unlockedExclusives,
  p1Custom,
  p2Custom,
  p1DecalsByCar,
  p2DecalsByCar,
  isLanMatch = false,
  lanTeam = null,
  inActiveMatch = false,
  savedSkyName = '',
  lang = 'ar',
  quality = 'high',
  paused = false,
  onChangeCustom,
  onBuyCar,
  onBuyPart,
  onOpenRedeem,
  forcedSection,
  onSectionChange,
  lockCloseForTour = false,
  tourActiveStep,
  onSkipTour,
  onClose,
}: {
  coins: number;
  playerLevel: number;
  unlockedCars: CarModelId[];
  unlockedParts?: UnlockedPartsState;
  unlockedExclusives: string[];
  p1Custom: CarCustomization;
  p2Custom: CarCustomization;
  p1DecalsByCar?: CarDecalsByModel;
  p2DecalsByCar?: CarDecalsByModel;
  isLanMatch?: boolean;
  lanTeam?: 'blue' | 'orange' | null;
  inActiveMatch?: boolean;
  savedSkyName?: string;
  lang?: LanguageId;
  quality?: QualityPresetId;
  paused?: boolean;
  onChangeCustom: (playerIndex: 1 | 2, custom: CarCustomization) => void;
  onBuyCar: (carId: CarModelId, price: number) => boolean;
  onBuyPart?: (category: keyof UnlockedPartsState, partId: string, price: number) => boolean;
  onOpenRedeem: () => void;
  forcedSection?: 'cars' | 'paint' | 'decals' | 'toppers' | 'flags' | 'exhaust' | 'wheels_fx' | null;
  onSectionChange?: (sec: 'cars' | 'paint' | 'decals' | 'toppers' | 'flags' | 'exhaust' | 'wheels_fx') => void;
  lockCloseForTour?: boolean;
  tourActiveStep?: string;
  onSkipTour?: () => void;
  onClose: () => void;
}) {
  const isEn = lang === 'en';
  const [tab, setTab] = useState<1 | 2>(1);
  const [section, setSection] = useState<
    'cars' | 'paint' | 'decals' | 'toppers' | 'flags' | 'exhaust' | 'wheels_fx'
  >(forcedSection ?? 'cars');
  const [carCategory, setCarCategory] = useState<CarCategoryId>('all');
  const [focusArea, setFocusArea] = useState<GarageFocusArea>('default');
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [previewLockedCar, setPreviewLockedCar] = useState<CarCatalogItem | null>(null);
  const [previewPatch, setPreviewPatch] = useState<Partial<CarCustomization>>({});
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [previewGoalFxId, setPreviewGoalFxId] = useState<GoalExplosionId | null>(null);
  const [thumbs, setThumbs] = useState(() => getCarThumbnails());
  const [partThumbs, setPartThumbs] = useState(() => getCachedPartThumbnails() ?? createEmptyPartThumbnails());
  const effectiveTab: 1 | 2 = isLanMatch ? 1 : tab;

  useEffect(() => {
    if (forcedSection) {
      setSection(forcedSection);
      if (forcedSection === 'cars') {
        setTab(1);
        setCarCategory('all');
      }
      setFocusArea(
        forcedSection === 'paint' || forcedSection === 'decals'
          ? 'paint'
          : forcedSection === 'toppers'
            ? 'roof'
            : forcedSection === 'flags'
              ? 'antenna'
              : forcedSection === 'exhaust'
                ? 'exhaust'
                : forcedSection === 'wheels_fx'
                  ? 'wheels'
                  : 'default'
      );
      setFocusTrigger((n) => n + 1);
    }
  }, [forcedSection]);

  const triggerFocus = useCallback((area: GarageFocusArea) => {
    setFocusArea(area);
    setFocusTrigger((n) => n + 1);
  }, []);

  useEffect(() => {
    if (isLanMatch && tab !== 1) {
      setTab(1);
    }
  }, [isLanMatch, tab]);

  // Stage 1: render lightweight car catalog thumbnails synced with game quality preset
  useEffect(() => {
    let alive = true;
    let thumbFlushTimer: number | null = null;
    let pendingThumbs: Partial<Record<CarModelId, string>> | null = null;

    const timer = window.setTimeout(() => {
      if (!alive) return;
      void loadAndRenderCarThumbnails((partial) => {
        if (!alive) return;
        pendingThumbs = partial;
        if (thumbFlushTimer === null) {
          thumbFlushTimer = window.setTimeout(() => {
            thumbFlushTimer = null;
            if (alive && pendingThumbs) setThumbs(pendingThumbs);
          }, 950);
        }
      }, quality).then((finalThumbs) => {
        if (!alive) return;
        if (thumbFlushTimer !== null) {
          window.clearTimeout(thumbFlushTimer);
          thumbFlushTimer = null;
        }
        setThumbs(finalThumbs);
      });
    }, 360);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      if (thumbFlushTimer !== null) window.clearTimeout(thumbFlushTimer);
    };
  }, [quality]);

  // Stage 2: lazily render 3D part thumbnails ONLY when user visits a part tab (synced with game quality)
  useEffect(() => {
    const needsPartThumbs =
      section === 'paint' ||
      section === 'toppers' ||
      section === 'exhaust' ||
      section === 'wheels_fx';
    if (!needsPartThumbs || getCachedPartThumbnails()) return;

    let alive = true;
    let partFlushTimer: number | null = null;
    let pendingParts: ReturnType<typeof createEmptyPartThumbnails> | null = null;

    const partStartTimer = window.setTimeout(() => {
      if (!alive || getCachedPartThumbnails()) return;
      void loadAndRenderPartThumbnailsAsync((partial) => {
        if (!alive) return;
        pendingParts = partial;
        if (partFlushTimer === null) {
          partFlushTimer = window.setTimeout(() => {
            partFlushTimer = null;
            if (alive && pendingParts) setPartThumbs(pendingParts);
          }, 950);
        }
      }, quality).then((finalParts) => {
        if (!alive) return;
        if (partFlushTimer !== null) {
          window.clearTimeout(partFlushTimer);
          partFlushTimer = null;
        }
        setPartThumbs(finalParts);
      });
    }, 280);

    return () => {
      alive = false;
      window.clearTimeout(partStartTimer);
      if (partFlushTimer !== null) window.clearTimeout(partFlushTimer);
    };
  }, [section, quality]);

  const isCarOwned = useCallback((car: CarCatalogItem) => {
    if (effectiveTab === 2) return true;
    if (car.isStoreExclusive) {
      return (
        unlockedCars.includes(car.id) ||
        unlockedExclusives.includes('VIP_ALL_LEGENDS') ||
        (car.storePackageId ? unlockedExclusives.includes(car.storePackageId) : false)
      );
    }
    return unlockedCars.includes(car.id);
  }, [effectiveTab, unlockedCars, unlockedExclusives]);

  const meetsLevelReq = useCallback(
    (car: CarCatalogItem) =>
      effectiveTab === 2 || !car.requiredLevel || playerLevel >= car.requiredLevel,
    [effectiveTab, playerLevel]
  );

  const current = effectiveTab === 1 ? p1Custom : p2Custom;
  const decalsMap = effectiveTab === 1 ? p1DecalsByCar : p2DecalsByCar;
  const previewCustom: CarCustomization = useMemo(() => {
    const previewCarOwned = previewLockedCar ? isCarOwned(previewLockedCar) : false;
    const lockedDecalPreset =
      previewLockedCar && previewCarOwned
        ? getCarDecalPreset(decalsMap, previewLockedCar.id)
        : { decalStyle: 'none' as const, decalColor: '#ffffff' };
    const basePreview: CarCustomization = previewLockedCar
      ? {
          ...current,
          model: previewLockedCar.id,
          bodyColor: previewLockedCar.defaultBodyColor,
          accentColor: previewLockedCar.defaultAccentColor,
          decalStyle: lockedDecalPreset.decalStyle,
          decalColor: lockedDecalPreset.decalColor ?? '#ffffff',
        }
      : current;
    return {
      ...basePreview,
      ...previewPatch,
    };
  }, [current, decalsMap, isCarOwned, previewLockedCar, previewPatch]);
  const hasPreviewOnly = Boolean(previewLockedCar) || Object.keys(previewPatch).length > 0;

  const ownedColorsSet = useMemo(
    () =>
      new Set<string>([
        ...DEFAULT_UNLOCKED_COLORS.map((c) => c.toLowerCase()),
        ...(unlockedParts?.colors ?? []).map((c) => c.toLowerCase()),
      ]),
    [unlockedParts?.colors]
  );
  const ownedBoostColorsSet = useMemo(
    () => new Set<string>(['fire', ...(unlockedParts?.boostColors ?? [])]),
    [unlockedParts?.boostColors]
  );
  const ownedWheelFinishesSet = useMemo(
    () => new Set<string>(['alloy', ...(unlockedParts?.wheelFinishes ?? [])]),
    [unlockedParts?.wheelFinishes]
  );
  const hasWheelUnlocked = useCallback(
    (slot: ColorWheelSlotId) =>
      effectiveTab === 2 || Boolean(unlockedParts?.colorWheels?.includes(slot)),
    [effectiveTab, unlockedParts?.colorWheels]
  );

  const sortedCars = useMemo(
    () =>
      sortByPriceAsc(
        CAR_CATALOG.filter((c) => carCategory === 'all' || c.category === carCategory)
      ),
    [carCategory]
  );
  const sortedPaintFinishes = useMemo(() => sortByPriceAsc(PAINT_FINISH_META), []);
  const sortedPaintSwatches = useMemo(() => sortByPriceAsc(PAINT_SWATCHES), []);
  const sortedAccentSwatches = useMemo(() => sortByPriceAsc(ACCENT_SWATCHES), []);
  const sortedChassisTrims = useMemo(() => sortByPriceAsc(CHASSIS_TRIM_META), []);
  const sortedExhaustStyles = useMemo(() => sortByPriceAsc(EXHAUST_STYLE_META), []);
  const sortedSmokeSwatches = useMemo(() => sortByPriceAsc(EXHAUST_SMOKE_SWATCHES), []);
  const sortedBoostFlames = useMemo(() => sortByPriceAsc(BOOST_FLAME_META), []);
  const sortedWheelStyles = useMemo(() => sortByPriceAsc(WHEEL_STYLE_META), []);
  const sortedWheelSwatches = useMemo(() => sortByPriceAsc(WHEEL_COLOR_SWATCHES), []);
  const sortedWheelFinishes = useMemo(() => sortByPriceAsc(WHEEL_FINISH_META), []);
  const sortedGoalExplosions = useMemo(() => sortByPriceAsc(GOAL_EXPLOSION_META), []);

  const clearPreviewState = useCallback(() => {
    setPreviewLockedCar(null);
    setPreviewPatch({});
    setLockedNotice(null);
  }, []);

  const handlePreviewCar = useCallback((car: CarCatalogItem) => {
    setPreviewLockedCar(car);
    setPreviewPatch({});
    setLockedNotice(null);
    triggerFocus('default');
  }, [triggerFocus]);

  const update = (patch: Partial<CarCustomization>) => {
    if (previewLockedCar) {
      setPreviewPatch((prev) => ({ ...prev, ...patch }));
      return;
    }
    setPreviewPatch((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(patch) as Array<keyof CarCustomization>) {
        delete next[k];
      }
      return next;
    });
    setLockedNotice(null);
    onChangeCustom(effectiveTab, { ...current, ...patch });
  };

  const previewLockedOption = (patch: Partial<CarCustomization>, reason: string) => {
    setPreviewPatch((prev) => ({ ...prev, ...patch }));
    setLockedNotice(reason);
  };

  const buyPartAndEquip = (
    category: keyof UnlockedPartsState,
    partId: string,
    price: number,
    patch: Partial<CarCustomization>,
    focus: GarageFocusArea
  ) => {
    if (onBuyPart?.(category, partId, price)) {
      update(patch);
      triggerFocus(focus);
      return;
    }
    setPreviewPatch((prev) => ({ ...prev, ...patch }));
    setLockedNotice(
      isEn
        ? `Need ${Math.max(0, price - coins)} more coins to purchase`
        : `ينقصك ${Math.max(0, price - coins)} عملة لإتمام الشراء`
    );
    triggerFocus(focus);
  };

  const handleSelectOrBuy = useCallback((car: CarCatalogItem) => {
    if (inActiveMatch && car.id !== current.model) {
      setPreviewLockedCar(car);
      setPreviewPatch({});
      setLockedNotice(
        isEn
          ? 'Car chassis locked during match — you can only edit colors & effects'
          : 'تغيير هيكل السيارة مقفل أثناء المباراة — يمكنك تعديل الألوان والمؤثرات فقط'
      );
      triggerFocus('default');
      return;
    }
    if (isCarOwned(car)) {
      clearPreviewState();
      onChangeCustom(effectiveTab, applyCarSwitchCustomization(current, car.id, decalsMap));
      triggerFocus('default');
      return;
    }
    if (car.isStoreExclusive) {
      setPreviewLockedCar(car);
      setPreviewPatch({});
      setLockedNotice(
        isEn
          ? `Exclusive VIP car — unlockable only via real USD purchase (${car.storePriceLabel ?? '$'}) & VIP Redeem Code`
          : `سيارة VIP حصرية — متاحة بالشراء الحقيقي بالدولار (${car.storePriceLabel ?? '$'}) وتفعيل كود VIP فقط`
      );
      triggerFocus('default');
      return;
    }
    if (!meetsLevelReq(car)) {
      setPreviewLockedCar(car);
      setPreviewPatch({});
      setLockedNotice(
        isEn
          ? `${car.name} unlocks at Level ${car.requiredLevel} (Your level: ${playerLevel})`
          : `سيارة ${car.name} مقفلة حتى المستوى ${car.requiredLevel} (مستواك الحالي: ${playerLevel})`
      );
      triggerFocus('default');
      return;
    }
    if (onBuyCar(car.id, car.price)) {
      clearPreviewState();
      onChangeCustom(effectiveTab, {
        ...current,
        model: car.id,
        bodyColor: car.defaultBodyColor,
        accentColor: car.defaultAccentColor,
        decalStyle: 'none',
        decalColor: '#ffffff',
      });
      triggerFocus('default');
      return;
    }
    setPreviewLockedCar(car);
    setPreviewPatch({});
    setLockedNotice(
      isEn
        ? `Need ${Math.max(0, car.price - coins)} more coins to buy ${car.name}`
        : `ينقصك ${Math.max(0, car.price - coins)} عملة لشراء ${car.name}`
    );
    triggerFocus('default');
  }, [clearPreviewState, coins, current, decalsMap, effectiveTab, inActiveMatch, isCarOwned, isEn, meetsLevelReq, onBuyCar, onChangeCustom, playerLevel, triggerFocus]);

  const previewTeam: 'blue' | 'orange' = isLanMatch
    ? lanTeam ?? 'blue'
    : effectiveTab === 1
      ? 'blue'
      : 'orange';

  const activeCarMeta = CAR_CATALOG.find((c) => c.id === current.model);

  const displayedCarMeta = previewLockedCar ?? activeCarMeta;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070e]/90 safe-area-modal-backdrop overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? '3D Car Shop & Garage' : 'متجر ومرآب السيارات'}
    >
      <div className="w-full max-w-[min(calc(var(--vp-w,100dvw)-0.75rem),1360px)] h-[calc(var(--vp-h,100dvh)-0.55rem)] rounded-2xl border border-white/14 bg-[#060b16] shadow-[0_24px_80px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden">
        {/* Rocket League Sleek Top Hangar Header */}
        <header className="shrink-0 flex items-center justify-between gap-2 bg-gradient-to-r from-[#081020] via-[#0a1326] to-[#070e1c] border-b border-white/12 px-3 sm:px-4 py-1.5 sm:py-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-7 h-7 rounded-lg bg-sky-500/18 border border-sky-400/50 flex items-center justify-center">
                <Palette className="w-4 h-4 text-sky-400" />
              </div>
              <div className="leading-tight">
                <h2 className="text-[clamp(0.82rem,1.9vw,1.02rem)] font-black tracking-wide text-white uppercase">
                  {isEn ? 'GARAGE & SHOP' : 'المرآب والمتجر'}
                </h2>
              </div>
            </div>

            {!isLanMatch ? (
              <div className="inline-flex rounded-lg bg-[#050912] border border-white/12 p-0.5 gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setTab(1);
                    clearPreviewState();
                  }}
                  className={`px-2 sm:px-2.5 py-0.5 rounded-md text-[10px] sm:text-[11px] font-black cursor-pointer whitespace-nowrap transition-colors ${
                    tab === 1 ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isEn ? 'Blue (You)' : 'الأزرق (أنت)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab(2);
                    clearPreviewState();
                  }}
                  className={`px-2 sm:px-2.5 py-0.5 rounded-md text-[10px] sm:text-[11px] font-black cursor-pointer whitespace-nowrap transition-colors ${
                    tab === 2 ? 'bg-orange-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isEn ? 'Orange (P2)' : 'البرتقالي (P2)'}
                </button>
              </div>
            ) : (
              <span className="text-[11px] font-black text-sky-300 whitespace-nowrap">
                {isEn ? 'Multiplayer Car' : 'سيارتك الجماعية'}
                {lanTeam ? ` · ${lanTeam === 'blue' ? (isEn ? 'Blue' : 'الأزرق') : isEn ? 'Orange' : 'البرتقالي'}` : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Clean unboxed inline stats */}
            <div className="hidden sm:flex items-center gap-2.5 text-xs font-black font-mono-nums">
              <span className="inline-flex items-center gap-1 text-sky-300">
                <Award className="w-3.5 h-3.5 text-sky-400" />
                <span>{isEn ? `LV ${playerLevel}` : `م.${playerLevel}`}</span>
              </span>
              <span className="text-white/20">·</span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>{coins.toLocaleString()}</span>
              </span>
            </div>
            <div className="flex sm:hidden items-center gap-1.5 text-[11px] font-black font-mono-nums text-amber-300">
              <Coins className="w-3 h-3 text-amber-400" />
              <span>{coins}</span>
            </div>

            <button
              type="button"
              onClick={onOpenRedeem}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/28 border border-amber-400/45 text-[10px] sm:text-[11px] font-black text-amber-200 cursor-pointer whitespace-nowrap"
            >
              <KeyRound className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">{isEn ? 'Redeem' : 'كود'}</span>
            </button>
            {tourActiveStep && onSkipTour && (
              <button
                type="button"
                onClick={onSkipTour}
                className="min-h-[34px] inline-flex items-center px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 border border-white/25 text-[10px] sm:text-[11px] font-black text-slate-100 cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'Skip Tutorial' : 'تخطي الدليل'}
              </button>
            )}
            <button
              type="button"
              data-tour-id="tour-garage-done"
              disabled={lockCloseForTour && tourActiveStep !== 'p2_finish_garage'}
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 text-[10px] sm:text-[11px] font-black cursor-pointer whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isEn ? 'Done' : 'حفظ'}</span>
            </button>
            <button
              type="button"
              disabled={lockCloseForTour}
              onClick={onClose}
              aria-label={isEn ? 'Close Garage' : 'إغلاق المرآب'}
              className="w-7 h-7 rounded-md bg-white/6 hover:bg-white/15 disabled:opacity-30 disabled:cursor-not-allowed border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* FULL-HEIGHT 2-COLUMN SPLIT BODY (dir="ltr" locks 3D Showroom strictly on the RIGHT on phone & PC) */}
        <div dir="ltr" className="flex-1 min-h-0 flex flex-row overflow-hidden">
          {/* LEFT COLUMN: Rocket League Category Tabs + Tactile Scroll Catalog */}
          <div
            data-tour-id="tour-garage-catalog"
            dir={isEn ? 'ltr' : 'rtl'}
            className="w-[55%] sm:w-[54%] lg:w-[52%] min-w-0 h-full flex flex-col border-r border-white/12 bg-[#070c17]"
          >
            {/* Sleek Underline Category Tab Bar */}
            <div className="shrink-0 flex items-center gap-1 overflow-x-auto border-b border-white/10 bg-[#060a14] px-2 pt-1.5 pb-1">
              {([
                { id: 'cars', label: isEn ? `Cars` : `السيارات` },
                { id: 'paint', label: isEn ? 'Paint & Aero' : 'الطلاء' },
                { id: 'decals', label: isEn ? 'Decals' : 'الوشوم' },
                { id: 'toppers', label: isEn ? 'Hats' : 'الطواقي' },
                { id: 'flags', label: isEn ? 'Flags' : 'الأعلام' },
                { id: 'exhaust', label: isEn ? 'Boost' : 'النيترو' },
                { id: 'wheels_fx', label: isEn ? 'Wheels & FX' : 'الجنوط' },
              ] as const).map((s) => {
                const isActive = section === s.id;
                const lockedByBuyCarStep =
                  Boolean(lockCloseForTour) &&
                  tourActiveStep === 'p2_buy_car' &&
                  s.id !== 'cars';
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={lockedByBuyCarStep}
                    data-tour-id={`tour-garage-tab-${s.id}`}
                    data-gp-tab="1"
                    data-gp-active={isActive ? '1' : '0'}
                    onClick={() => {
                      if (lockedByBuyCarStep) return;
                      setSection(s.id);
                      onSectionChange?.(s.id);
                      if (!previewLockedCar) {
                        setPreviewPatch({});
                        setLockedNotice(null);
                      }
                      triggerFocus(
                        s.id === 'paint' || s.id === 'decals'
                          ? 'paint'
                          : s.id === 'toppers'
                            ? 'roof'
                            : s.id === 'flags'
                              ? 'antenna'
                              : s.id === 'exhaust'
                                ? 'exhaust'
                                : s.id === 'wheels_fx'
                                  ? 'wheels'
                                  : 'default'
                      );
                    }}
                    className={`relative py-1.5 px-2.5 rounded-t-md text-[11px] font-black whitespace-nowrap transition-colors border-b-2 ${
                      lockedByBuyCarStep
                        ? 'opacity-40 cursor-not-allowed text-slate-500 border-transparent'
                        : isActive
                          ? 'bg-sky-500/14 text-white border-sky-400 cursor-pointer'
                          : 'bg-transparent text-slate-400 border-transparent hover:text-slate-100 hover:bg-white/5 cursor-pointer'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>

            {/* Catalog Scroll Panel with Persistent Tactile ▲ Slider ▼ Rail */}
            <ScrollSliderPanel
              className="flex-1 min-h-0 p-2 sm:p-2.5"
              contentClassName="space-y-2.5 pe-1"
              resetKey={`${section}-${carCategory}-${effectiveTab}`}
              isEn={isEn}
              alwaysShowRail
            >
              {inActiveMatch && (
                <div className="rounded-lg bg-[#1a1306] border border-amber-400/40 px-2.5 py-1.5 flex items-center gap-2 text-[11px] font-bold text-amber-200">
                  <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    {isEn
                      ? 'Chassis locked during match — paint, hats, flags, decals & boost remain editable.'
                      : 'تبديل السيارة مقفل أثناء المباراة — يمكنك تعديل الطلاء والوشوم والطواقي والأعلام.'}
                  </span>
                </div>
              )}

              {hasPreviewOnly && !previewLockedCar && lockedNotice && (
                <div className="rounded-lg bg-amber-500/12 border border-amber-400/40 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-amber-200">{lockedNotice}</span>
                  <button
                    type="button"
                    onClick={clearPreviewState}
                    className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-slate-100 font-black cursor-pointer"
                  >
                    {isEn ? 'Reset' : 'عودة'}
                  </button>
                </div>
              )}

          {/* SECTION 1: 28-Car Fleet with Categories (Free + Coin + Level + Store VIP Exclusive) */}
          {section === 'cars' && (
            <div className="mb-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-300 mb-2">
                <span>
                  {isEn
                    ? `Car Fleet (${CAR_CATALOG.length} Cars — Tap to Preview 3D or Equip)`
                    : `أسطول السيارات (${CAR_CATALOG.length} سيارة — اضغط للمعاينة 3D أو الاختيار)`}
                </span>
                <span className="text-[11px] text-emerald-300">
                  {isEn ? 'VIP lineup unlockable via Redeem Code' : 'تشكيلة VIP بالمتجر عبر تفعيل الكود'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {([
                  { id: 'all', label: isEn ? 'All' : 'الكل' },
                  { id: 'supercar', label: isEn ? 'Supercar' : 'سوبركار' },
                  { id: 'sport', label: isEn ? 'Sport' : 'رياضية' },
                  { id: 'muscle', label: isEn ? 'Muscle' : 'عضلات' },
                  { id: 'track', label: isEn ? 'Track' : 'حلبات وسباق' },
                  { id: 'offroad', label: isEn ? 'Rally & 4x4' : 'رالي ورباعي' },
                  { id: 'vip', label: isEn ? 'VIP Exclusive' : 'VIP حصرية' },
                ] as Array<{ id: CarCategoryId; label: string }>).map((cat) => {
                const count =
                  cat.id === 'all'
                    ? CAR_CATALOG.length
                    : CAR_CATALOG.filter((c) => c.category === cat.id).length;
                const active = carCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCarCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? cat.id === 'vip'
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-[#121926] text-slate-300 border-white/10 hover:text-white'
                    }`}
                  >
                    {cat.label} ({count})
                  </button>
                );
              })}
            </div>
            <div data-tour-id="tour-garage-cars-grid" className="grid grid-cols-2 lg:grid-cols-3 gap-2">
              {(() => {
                const firstBuyableId = sortedCars.find(
                  (c) => !isCarOwned(c) && !c.isStoreExclusive && meetsLevelReq(c) && coins >= c.price
                )?.id;
                return sortedCars.map((car) => (
                  <CarCatalogCard
                    key={car.id}
                    car={car}
                    thumbSrc={thumbs[car.id]}
                    isUnlocked={isCarOwned(car)}
                    lvlOk={meetsLevelReq(car)}
                    isEquipped={!previewLockedCar && current.model === car.id}
                    isPreviewing={previewLockedCar?.id === car.id}
                    canAfford={coins >= car.price}
                    inActiveMatch={inActiveMatch}
                    isEn={isEn}
                    tourBuyFirst={car.id === firstBuyableId}
                    tourHighlightBuy={tourActiveStep === 'p2_buy_car'}
                    onSelectOrBuy={handleSelectOrBuy}
                    onPreviewCar={handlePreviewCar}
                    onOpenRedeem={onOpenRedeem}
                  />
                ));
              })()}
            </div>
          </div>
        )}

        {/* SECTION 2: Body Paint, Finish, Accent, Chassis Trim & License Plate */}
        {section === 'paint' && (
          <div className="space-y-4 mb-4">
            <div className="rounded-xl bg-[#111827] border border-white/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">
                  {isEn ? '3D Rear License Plate' : 'لوحة السيارة الخلفية 3D'}
                </div>
                <div className="text-[11px] text-slate-400">
                  {isEn
                    ? 'Displayed live on your car in matches and LAN multiplayer'
                    : 'تظهر مباشرة على سيارتك في الملعب واللعب الجماعي'}
                </div>
              </div>
              <input
                type="text"
                maxLength={12}
                value={previewCustom.plateText ?? ''}
                onFocus={() => triggerFocus('exhaust')}
                onChange={(e) => update({ plateText: e.target.value.slice(0, 12) })}
                placeholder={isEn ? 'Enter name or plate...' : 'اكتب اسمك أو رقم اللوحة...'}
                className="w-full sm:w-48 px-3 py-1.5 rounded-lg bg-[#070b13] border border-sky-400/40 focus:border-sky-400 outline-none text-xs font-black text-white text-center"
              />
            </div>

            {/* Paint Finish */}
            <div>
              <div className="text-xs font-bold text-slate-300 mb-2">
                {isEn ? 'Body Paint Finish (PBR)' : 'نوع ولمعة طلاء الهيكل (PBR Finish)'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {sortedPaintFinishes.map((pf) => {
                  const unlocked =
                    effectiveTab === 2 ||
                    isPaintFinishUnlocked(
                      pf.id,
                      playerLevel,
                      unlockedExclusives,
                      unlockedParts?.paintFinishes
                    );
                  const selected = (previewCustom.paintFinish ?? 'gloss') === pf.id;
                  const canAfford = coins >= pf.price;
                  const previewImg = partThumbs.paintFinishes[pf.id];
                  const handleClickFinish = () => {
                    triggerFocus('paint');
                    if (unlocked) update({ paintFinish: pf.id });
                    else
                      previewLockedOption(
                        { paintFinish: pf.id },
                        isEn
                          ? `Preview "${pf.label}" paint — buy for ${pf.price} Coins`
                          : `معاينة طلاء "${pf.label}" — اشترِ بـ ${pf.price} عملة`
                      );
                  };
                  return (
                    <div
                      key={pf.id}
                      role="button"
                      tabIndex={0}
                      onClick={handleClickFinish}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleClickFinish();
                        }
                      }}
                      className={`p-1.5 rounded-xl text-[11px] font-bold border flex flex-col justify-between items-center gap-1.5 cursor-pointer ${
                        selected && !unlocked
                          ? 'bg-amber-500/20 text-amber-100 border-amber-400'
                          : !unlocked
                            ? 'bg-[#0c111b] text-slate-300 border-amber-400/25 hover:border-amber-400/60'
                            : selected
                              ? 'bg-sky-500/20 text-white border-sky-400'
                              : 'bg-[#121926] text-slate-300 border-white/10 hover:border-sky-400/45 hover:text-white'
                      }`}
                    >
                      <div className="relative w-full h-14 rounded-lg overflow-hidden bg-[#060a13] border border-white/10">
                        {previewImg && (
                          <img
                            src={previewImg}
                            alt={pf.label}
                            className="w-full h-full object-cover"
                            draggable={false}
                          />
                        )}
                        {selected && (
                          <span
                            className={`absolute top-1 right-1 px-1 py-0.5 rounded text-slate-950 text-[8px] font-black ${
                              unlocked ? 'bg-sky-500' : 'bg-amber-400'
                            }`}
                          >
                            {unlocked ? (isEn ? 'Active' : 'مختار') : isEn ? 'Preview' : 'معاينة'}
                          </span>
                        )}
                      </div>
                      <span className="truncate w-full text-center">{pf.label}</span>
                      {!unlocked && (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            buyPartAndEquip(
                              'paintFinishes',
                              pf.id,
                              pf.price,
                              { paintFinish: pf.id },
                              'paint'
                            );
                          }}
                          className={`w-full py-1 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 border border-white/10 text-slate-300 cursor-not-allowed'
                          }`}
                        >
                          <Coins className="w-3 h-3 shrink-0" />
                          <span className="font-mono-nums">{pf.price}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Primary Body Color: Circular HSV Wheel (Highest Price) + Paid Swatches Descending */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-slate-300">
                {isEn ? 'Primary Body Color' : 'لون الهيكل الأساسي'}
              </div>
              <ColorWheelPicker
                slotLabel={isEn ? 'Body Paint' : 'طلاء الهيكل'}
                price={COLOR_WHEEL_PRICES.body}
                unlocked={hasWheelUnlocked('body')}
                value={previewCustom.bodyColor}
                coins={coins}
                isEn={isEn}
                onPreviewColor={(hex) => {
                  previewLockedOption(
                    { bodyColor: hex },
                    isEn
                      ? `Previewing custom body color — Unlock Color Wheel (${COLOR_WHEEL_PRICES.body} Coins)`
                      : `معاينة لون الهيكل المخصص — افتح دائرة الألوان (${COLOR_WHEEL_PRICES.body} عملة)`
                  );
                  triggerFocus('paint');
                }}
                onSelectColor={(hex) => {
                  update({ bodyColor: hex });
                  triggerFocus('paint');
                }}
                onBuyWheel={(pickedHex) => {
                  buyPartAndEquip(
                    'colorWheels',
                    'body',
                    COLOR_WHEEL_PRICES.body,
                    { bodyColor: pickedHex },
                    'paint'
                  );
                }}
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {sortedPaintSwatches.map((sw) => {
                  const hexLower = sw.hex.toLowerCase();
                  const isOwned = effectiveTab === 2 || ownedColorsSet.has(hexLower);
                  const selected = previewCustom.bodyColor.toLowerCase() === hexLower;
                  const canAfford = coins >= sw.price;
                  return (
                    <div
                      key={sw.id}
                      onClick={() => {
                        triggerFocus('paint');
                        if (isOwned) {
                          update({ bodyColor: sw.hex });
                        } else {
                          previewLockedOption(
                            { bodyColor: sw.hex },
                            isEn
                              ? `Previewing "${sw.label}" (${sw.price} Coins)`
                              : `معاينة لون "${sw.label}" (${sw.price} عملة)`
                          );
                        }
                      }}
                      className={`rounded-lg border p-1.5 flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#092119] border-emerald-400'
                          : isOwned
                            ? 'bg-[#111827] border-white/12 hover:border-sky-400/50'
                            : 'bg-[#0c111b] border-white/10 hover:border-amber-400/60'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-5 h-5 rounded-md border border-white/40 shrink-0"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <span className="text-[10px] font-bold text-slate-200 truncate">
                          {sw.label}
                        </span>
                      </div>
                      {isOwned ? (
                        selected ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <span className="text-[9px] font-black text-sky-300 shrink-0">
                            {isEn ? 'Use' : 'اختر'}
                          </span>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            buyPartAndEquip(
                              'colors',
                              hexLower,
                              sw.price,
                              { bodyColor: sw.hex },
                              'paint'
                            );
                          }}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black inline-flex items-center gap-0.5 shrink-0 ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <Coins className="w-2.5 h-2.5" />
                          <span className="font-mono-nums">{sw.price}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Accent Color: Circular HSV Wheel (Highest Price) + Paid Swatches Descending */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-slate-300">
                {isEn ? 'Accent & Stripe Color' : 'لون التفاصيل والخطوط'}
              </div>
              <ColorWheelPicker
                slotLabel={isEn ? 'Accent Trim' : 'التفاصيل والخطوط'}
                price={COLOR_WHEEL_PRICES.accent}
                unlocked={hasWheelUnlocked('accent')}
                value={previewCustom.accentColor}
                coins={coins}
                isEn={isEn}
                onPreviewColor={(hex) => {
                  previewLockedOption(
                    { accentColor: hex },
                    isEn
                      ? `Previewing custom accent color — Unlock Color Wheel (${COLOR_WHEEL_PRICES.accent} Coins)`
                      : `معاينة لون التفاصيل المخصص — افتح دائرة الألوان (${COLOR_WHEEL_PRICES.accent} عملة)`
                  );
                  triggerFocus('paint');
                }}
                onSelectColor={(hex) => {
                  update({ accentColor: hex });
                  triggerFocus('paint');
                }}
                onBuyWheel={(pickedHex) => {
                  buyPartAndEquip(
                    'colorWheels',
                    'accent',
                    COLOR_WHEEL_PRICES.accent,
                    { accentColor: pickedHex },
                    'paint'
                  );
                }}
              />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {sortedAccentSwatches.map((sw) => {
                  const hexLower = sw.hex.toLowerCase();
                  const isOwned = effectiveTab === 2 || ownedColorsSet.has(hexLower);
                  const selected = previewCustom.accentColor.toLowerCase() === hexLower;
                  const canAfford = coins >= sw.price;
                  return (
                    <div
                      key={sw.id}
                      onClick={() => {
                        triggerFocus('paint');
                        if (isOwned) {
                          update({ accentColor: sw.hex });
                        } else {
                          previewLockedOption(
                            { accentColor: sw.hex },
                            isEn
                              ? `Previewing "${sw.label}" (${sw.price} Coins)`
                              : `معاينة لون "${sw.label}" (${sw.price} عملة)`
                          );
                        }
                      }}
                      className={`rounded-lg border p-1.5 flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#092119] border-emerald-400'
                          : isOwned
                            ? 'bg-[#111827] border-white/12 hover:border-sky-400/50'
                            : 'bg-[#0c111b] border-white/10 hover:border-amber-400/60'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-5 h-5 rounded-md border border-white/40 shrink-0"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <span className="text-[10px] font-bold text-slate-200 truncate">
                          {sw.label}
                        </span>
                      </div>
                      {isOwned ? (
                        selected ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <span className="text-[9px] font-black text-sky-300 shrink-0">
                            {isEn ? 'Use' : 'اختر'}
                          </span>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            buyPartAndEquip(
                              'colors',
                              hexLower,
                              sw.price,
                              { accentColor: sw.hex },
                              'paint'
                            );
                          }}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black inline-flex items-center gap-0.5 shrink-0 ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <Coins className="w-2.5 h-2.5" />
                          <span className="font-mono-nums">{sw.price}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chassis Trim Aero Kits */}
            <div>
              <div className="text-xs font-bold text-slate-300 mb-2">
                {isEn ? '3D Aero Body Kits (Sorted Highest Price First)' : 'زوائد وإضافات الهيكل 3D (الأغلى أولاً)'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {sortedChassisTrims.map((kit) => {
                  const unlocked =
                    effectiveTab === 2 ||
                    isChassisTrimUnlocked(
                      kit.id,
                      playerLevel,
                      unlockedExclusives,
                      unlockedParts?.chassisTrims
                    );
                  const selected = (previewCustom.chassisTrimStyle ?? 'stock') === kit.id;
                  const canAfford = coins >= kit.price;
                  const kitFocus: GarageFocusArea =
                    kit.id === 'carbon_aero'
                      ? 'roof'
                      : kit.id === 'stock'
                        ? 'default'
                        : 'spoiler';
                  const handleClickKit = () => {
                    triggerFocus(kitFocus);
                    if (unlocked) update({ chassisTrimStyle: kit.id });
                    else
                      previewLockedOption(
                        { chassisTrimStyle: kit.id },
                        isEn
                          ? `Preview "${kit.label}" kit — buy for ${kit.price} Coins`
                          : `معاينة زوائد "${kit.label}" — اشترِ بـ ${kit.price} عملة`
                      );
                  };
                  return (
                    <div
                      key={kit.id}
                      role="button"
                      tabIndex={0}
                      onClick={handleClickKit}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleClickKit();
                        }
                      }}
                      className={`p-2 rounded-xl text-[11px] font-bold border flex flex-col justify-between items-center gap-1.5 cursor-pointer ${
                        selected && !unlocked
                          ? 'bg-amber-500/20 text-amber-100 border-amber-400'
                          : !unlocked
                            ? 'bg-[#0c111b] text-slate-300 border-amber-400/25 hover:border-amber-400/60'
                            : selected
                              ? 'bg-emerald-500/20 text-white border-emerald-400'
                              : 'bg-[#121926] text-slate-300 border-white/10 hover:border-emerald-400/45 hover:text-white'
                      }`}
                    >
                      <div className="relative w-full h-16 rounded-lg overflow-hidden bg-[#060a13] border border-white/10">
                        {partThumbs.chassisTrims[kit.id] && (
                          <img
                            src={partThumbs.chassisTrims[kit.id]}
                            alt={kit.label}
                            className="w-full h-full object-cover"
                            draggable={false}
                          />
                        )}
                        {selected && (
                          <span
                            className={`absolute top-1 right-1 px-1.5 py-0.5 rounded text-slate-950 text-[8px] font-black ${
                              unlocked ? 'bg-emerald-500' : 'bg-amber-400'
                            }`}
                          >
                            {unlocked ? (isEn ? 'Active' : 'مختار') : isEn ? 'Preview' : 'معاينة'}
                          </span>
                        )}
                      </div>
                      <span className="text-center">{kit.label}</span>
                      {!unlocked && (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            buyPartAndEquip(
                              'chassisTrims',
                              kit.id,
                              kit.price,
                              { chassisTrimStyle: kit.id },
                              kitFocus
                            );
                          }}
                          className={`w-full py-1 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 border border-white/10 text-slate-300 cursor-not-allowed'
                          }`}
                        >
                          <Coins className="w-3 h-3 shrink-0" />
                          <span className="font-mono-nums">{kit.price}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SECTION 3: Dedicated Exhaust Pipes, Smoke Intensity Slider, Smoke Color & Boost Flame */}
        {section === 'exhaust' && (
          <div className="space-y-4 mb-4">
            {/* Exhaust Pipes Style */}
            <div>
              <div className="text-xs font-bold text-slate-300 mb-2">
                {isEn ? '3D Exhaust Pipes Type' : 'نوع أنابيب العادم 3D (Exhaust Type)'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {sortedExhaustStyles.map((ex) => {
                  const unlocked =
                    effectiveTab === 2 ||
                    isExhaustStyleUnlocked(
                      ex.id,
                      playerLevel,
                      unlockedExclusives,
                      unlockedParts?.exhaustStyles
                    );
                  const selected = (previewCustom.exhaustStyle ?? 'dual') === ex.id;
                  const canAfford = coins >= ex.price;
                  const handleClickExhaust = () => {
                    triggerFocus('exhaust');
                    if (unlocked) update({ exhaustStyle: ex.id });
                    else
                      previewLockedOption(
                        { exhaustStyle: ex.id },
                        isEn
                          ? `Preview "${ex.label}" exhaust — buy for ${ex.price} Coins`
                          : `معاينة عادم "${ex.label}" — اشترِ بـ ${ex.price} عملة`
                      );
                  };
                  return (
                    <div
                      key={ex.id}
                      role="button"
                      tabIndex={0}
                      onClick={handleClickExhaust}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleClickExhaust();
                        }
                      }}
                      className={`p-2 rounded-xl border ${isEn ? 'text-left' : 'text-right'} flex flex-col justify-between gap-1.5 cursor-pointer ${
                        selected && !unlocked
                          ? 'bg-amber-500/20 text-amber-100 border-amber-400'
                          : !unlocked
                            ? 'bg-[#0c111b] text-slate-300 border-amber-400/25 hover:border-amber-400/60'
                            : selected
                              ? 'bg-[#2a1904] text-amber-100 border-amber-400'
                              : 'bg-[#121926] text-slate-200 border-white/10 hover:border-amber-400/45'
                      }`}
                    >
                      <div className="relative w-full h-16 rounded-lg overflow-hidden bg-[#060a13] border border-white/10">
                        {partThumbs.exhaustStyles[ex.id] && (
                          <img
                            src={partThumbs.exhaustStyles[ex.id]}
                            alt={ex.label}
                            className="w-full h-full object-cover"
                            draggable={false}
                          />
                        )}
                        {!unlocked && selected ? (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/80 border border-amber-400/40 text-[9px] font-bold text-amber-300">
                            {isEn ? 'Preview' : 'معاينة'}
                          </span>
                        ) : unlocked && selected ? (
                          <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black">
                            {isEn ? 'Active' : 'مختار'}
                          </span>
                        ) : null}
                      </div>
                      <div>
                        <div className="text-xs font-black">{ex.label}</div>
                        <div className="text-[10px] text-slate-400">{ex.desc}</div>
                      </div>
                      {!unlocked && (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            buyPartAndEquip(
                              'exhaustStyles',
                              ex.id,
                              ex.price,
                              { exhaustStyle: ex.id },
                              'exhaust'
                            );
                          }}
                          className={`w-full py-1 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 border border-white/10 text-slate-300 cursor-not-allowed'
                          }`}
                        >
                          <Coins className="w-3 h-3 shrink-0" />
                          <span className="font-mono-nums">{ex.price}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Smoke Intensity Slider + Presets */}
            <div className="rounded-xl bg-[#111827] border border-white/10 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <span>{isEn ? 'Exhaust Smoke Intensity' : 'شدة خروج الدخان من العادم'}</span>
                </div>
                <span className="font-mono-nums text-xs font-black text-emerald-300">
                  {Math.round(((previewCustom.exhaustSmokeIntensity ?? 2) / 3) * 100)}%
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={3}
                step={0.1}
                value={previewCustom.exhaustSmokeIntensity ?? 2}
                onChange={(e) => {
                  update({ exhaustSmokeIntensity: Math.round(Number(e.target.value) * 10) / 10 });
                  triggerFocus('exhaust');
                }}
                aria-label={isEn ? 'Exhaust Smoke Intensity' : 'شدة خروج الدخان من العادم'}
                className="w-full accent-emerald-400 cursor-pointer mb-2.5"
              />

              <div className="grid grid-cols-4 gap-1.5">
                {([
                  { val: 0, label: isEn ? 'Off (0%)' : 'إيقاف (0%)' },
                  { val: 1, label: isEn ? 'Light (35%)' : 'خفيف (35%)' },
                  { val: 2, label: isEn ? 'Med (65%)' : 'متوسط (65%)' },
                  { val: 3, label: isEn ? 'Heavy (100%)' : 'كثيف (100%)' },
                ] as const).map((lvl) => (
                  <button
                    key={lvl.val}
                    type="button"
                    onClick={() => {
                      update({ exhaustSmokeIntensity: lvl.val });
                      triggerFocus('exhaust');
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      Math.abs((previewCustom.exhaustSmokeIntensity ?? 2) - lvl.val) < 0.15
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-[#090d16] text-slate-300 border-white/10 hover:text-white'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Smoke Color (Wheel + Paid Swatches Descending) + Paid Boost Flame */}
            <div className="space-y-3 rounded-xl bg-[#111827] border border-white/10 p-3">
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300">
                  {isEn ? 'Exhaust Smoke Color' : 'لون دخان العادم'}
                </div>
                <ColorWheelPicker
                  slotLabel={isEn ? 'Exhaust Smoke' : 'دخان العادم'}
                  price={COLOR_WHEEL_PRICES.smoke}
                  unlocked={hasWheelUnlocked('smoke')}
                  value={previewCustom.exhaustSmokeColor ?? '#cbd5e1'}
                  coins={coins}
                  isEn={isEn}
                  onPreviewColor={(hex) => {
                    previewLockedOption(
                      { exhaustSmokeColor: hex },
                      isEn
                        ? `Previewing custom smoke color — Unlock Color Wheel (${COLOR_WHEEL_PRICES.smoke} Coins)`
                        : `معاينة لون الدخان المخصص — افتح دائرة الألوان (${COLOR_WHEEL_PRICES.smoke} عملة)`
                    );
                    triggerFocus('exhaust');
                  }}
                  onSelectColor={(hex) => {
                    update({ exhaustSmokeColor: hex });
                    triggerFocus('exhaust');
                  }}
                  onBuyWheel={(pickedHex) => {
                    buyPartAndEquip(
                      'colorWheels',
                      'smoke',
                      COLOR_WHEEL_PRICES.smoke,
                      { exhaustSmokeColor: pickedHex },
                      'exhaust'
                    );
                  }}
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {sortedSmokeSwatches.map((sw) => {
                    const hexLower = sw.hex.toLowerCase();
                    const isOwned = effectiveTab === 2 || ownedColorsSet.has(hexLower);
                    const selected = (previewCustom.exhaustSmokeColor ?? '#cbd5e1').toLowerCase() === hexLower;
                    const canAfford = coins >= sw.price;
                    return (
                      <div
                        key={sw.id}
                        onClick={() => {
                          triggerFocus('exhaust');
                          if (isOwned) {
                            update({ exhaustSmokeColor: sw.hex });
                          } else {
                            previewLockedOption(
                              { exhaustSmokeColor: sw.hex },
                              isEn
                                ? `Previewing "${sw.label}" (${sw.price} Coins)`
                                : `معاينة "${sw.label}" (${sw.price} عملة)`
                            );
                          }
                        }}
                        className={`rounded-lg border p-1.5 flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#092119] border-emerald-400'
                            : isOwned
                              ? 'bg-[#0b1220] border-white/12 hover:border-sky-400/50'
                              : 'bg-[#0b101b] border-white/10 hover:border-amber-400/60'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-5 h-5 rounded-md border border-white/40 shrink-0"
                            style={{ backgroundColor: sw.hex }}
                          />
                          <span className="text-[10px] font-bold text-slate-200 truncate">{sw.label}</span>
                        </div>
                        {isOwned ? (
                          selected ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <span className="text-[9px] font-black text-sky-300 shrink-0">
                              {isEn ? 'Use' : 'اختر'}
                            </span>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={(e) => {
                              e.stopPropagation();
                              buyPartAndEquip(
                                'colors',
                                hexLower,
                                sw.price,
                                { exhaustSmokeColor: sw.hex },
                                'exhaust'
                              );
                            }}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black inline-flex items-center gap-0.5 shrink-0 ${
                              canAfford
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                                : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            <Coins className="w-2.5 h-2.5" />
                            <span className="font-mono-nums">{sw.price}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-300 mb-2">
                  {isEn ? 'Boost Flame Color (Sorted Highest Price First)' : 'لون لهب النيترو (الأغلى أولاً)'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {sortedBoostFlames.map((b) => {
                    const isOwned = effectiveTab === 2 || ownedBoostColorsSet.has(b.id);
                    const selected = previewCustom.boostColor === b.id;
                    const canAfford = coins >= b.price;
                    return (
                      <div
                        key={b.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          triggerFocus('exhaust');
                          if (isOwned) update({ boostColor: b.id });
                          else
                            previewLockedOption(
                              { boostColor: b.id },
                              isEn
                                ? `Previewing "${b.labelEn}" boost flame (${b.price} Coins)`
                                : `معاينة لهب "${b.labelAr}" (${b.price} عملة)`
                            );
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            triggerFocus('exhaust');
                            if (isOwned) update({ boostColor: b.id });
                          }
                        }}
                        className={`p-1.5 rounded-lg text-[11px] font-bold border cursor-pointer flex flex-col justify-between items-center gap-1.5 ${
                          selected
                            ? isOwned
                              ? 'bg-amber-500/25 text-amber-200 border-amber-400'
                              : 'bg-amber-500/15 text-amber-100 border-amber-400'
                            : 'bg-[#090d16] text-slate-300 border-white/10 hover:border-white/30'
                        }`}
                      >
                        {partThumbs.boostColors[b.id] ? (
                          <img
                            src={partThumbs.boostColors[b.id]}
                            alt={isEn ? b.labelEn : b.labelAr}
                            className="w-full h-11 rounded object-cover bg-[#050811]"
                            draggable={false}
                          />
                        ) : (
                          <div className="w-full h-11 rounded bg-[#050811]" />
                        )}
                        <span>{isEn ? b.labelEn : b.labelAr}</span>
                        {!isOwned && (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={(e) => {
                              e.stopPropagation();
                              buyPartAndEquip(
                                'boostColors',
                                b.id,
                                b.price,
                                { boostColor: b.id },
                                'exhaust'
                              );
                            }}
                            className={`w-full py-1 rounded text-[10px] font-black flex items-center justify-center gap-1 ${
                              canAfford
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                                : 'bg-slate-800 border border-white/10 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            <Coins className="w-3 h-3 shrink-0" />
                            <span className="font-mono-nums">{b.price}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 4: Wheels & Goal Explosions */}
        {section === 'wheels_fx' && (
          <div className="space-y-4 mb-4">
            {/* Wheel Rim Style */}
            <div>
              <div className="text-xs font-bold text-slate-300 mb-2">
                {isEn ? '3D Wheel Rims Design' : 'تصميم الجنط (3D Rims)'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {sortedWheelStyles.map((ws) => {
                  const unlocked =
                    effectiveTab === 2 ||
                    isWheelStyleUnlocked(
                      ws.id,
                      playerLevel,
                      unlockedExclusives,
                      unlockedParts?.wheelStyles
                    );
                  const selected = (previewCustom.wheelStyle ?? 'sport') === ws.id;
                  const canAfford = coins >= ws.price;
                  const rimImg = partThumbs.wheelStyles[ws.id];
                  const handleClickWheel = () => {
                    triggerFocus('wheels');
                    if (unlocked) update({ wheelStyle: ws.id });
                    else
                      previewLockedOption(
                        { wheelStyle: ws.id },
                        isEn
                          ? `Preview "${ws.label}" rims — buy for ${ws.price} Coins`
                          : `معاينة جنوط "${ws.label}" — اشترِ بـ ${ws.price} عملة`
                      );
                  };
                  return (
                    <div
                      key={ws.id}
                      role="button"
                      tabIndex={0}
                      onClick={handleClickWheel}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleClickWheel();
                        }
                      }}
                      className={`p-1.5 rounded-xl text-[11px] font-bold border flex flex-col justify-between items-center gap-1.5 cursor-pointer ${
                        selected && !unlocked
                          ? 'bg-amber-500/20 text-amber-100 border-amber-400'
                          : !unlocked
                            ? 'bg-[#0c111b] text-slate-300 border-amber-400/25 hover:border-amber-400/60'
                            : selected
                              ? 'bg-sky-500/20 text-white border-sky-400'
                              : 'bg-[#121926] text-slate-300 border-white/10 hover:border-sky-400/45 hover:text-white'
                      }`}
                    >
                      <div className="relative w-full h-16 rounded-lg overflow-hidden bg-[#060a13] border border-white/10">
                        {rimImg && (
                          <img
                            src={rimImg}
                            alt={ws.label}
                            className="w-full h-full object-contain p-0.5"
                            draggable={false}
                          />
                        )}
                        {selected && (
                          <span
                            className={`absolute top-1 right-1 px-1 py-0.5 rounded text-slate-950 text-[8px] font-black ${
                              unlocked ? 'bg-sky-500' : 'bg-amber-400'
                            }`}
                          >
                            {unlocked ? (isEn ? 'Active' : 'مختار') : isEn ? 'Preview' : 'معاينة'}
                          </span>
                        )}
                      </div>
                      <span className="text-center">{ws.label}</span>
                      {!unlocked && (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            buyPartAndEquip(
                              'wheelStyles',
                              ws.id,
                              ws.price,
                              { wheelStyle: ws.id },
                              'wheels'
                            );
                          }}
                          className={`w-full py-1 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 border border-white/10 text-slate-300 cursor-not-allowed'
                          }`}
                        >
                          <Coins className="w-3 h-3 shrink-0" />
                          <span className="font-mono-nums">{ws.price}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Wheel Color (Wheel + Paid Swatches Descending) + Paid Wheel Finish */}
            <div className="space-y-3 rounded-xl bg-[#111827] border border-white/10 p-3">
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300">
                  {isEn ? 'Rim Color' : 'لون الجنط'}
                </div>
                <ColorWheelPicker
                  slotLabel={isEn ? 'Wheel Rims' : 'لون الجنوط'}
                  price={COLOR_WHEEL_PRICES.wheel}
                  unlocked={hasWheelUnlocked('wheel')}
                  value={previewCustom.wheelColor ?? '#d1d5db'}
                  coins={coins}
                  isEn={isEn}
                  onPreviewColor={(hex) => {
                    previewLockedOption(
                      { wheelColor: hex },
                      isEn
                        ? `Previewing custom rim color — Unlock Color Wheel (${COLOR_WHEEL_PRICES.wheel} Coins)`
                        : `معاينة لون الجنوط المخصص — افتح دائرة الألوان (${COLOR_WHEEL_PRICES.wheel} عملة)`
                    );
                    triggerFocus('wheels');
                  }}
                  onSelectColor={(hex) => {
                    update({ wheelColor: hex });
                    triggerFocus('wheels');
                  }}
                  onBuyWheel={(pickedHex) => {
                    buyPartAndEquip(
                      'colorWheels',
                      'wheel',
                      COLOR_WHEEL_PRICES.wheel,
                      { wheelColor: pickedHex },
                      'wheels'
                    );
                  }}
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {sortedWheelSwatches.map((sw) => {
                    const hexLower = sw.hex.toLowerCase();
                    const isOwned = effectiveTab === 2 || ownedColorsSet.has(hexLower);
                    const selected = (previewCustom.wheelColor ?? '#d1d5db').toLowerCase() === hexLower;
                    const canAfford = coins >= sw.price;
                    return (
                      <div
                        key={sw.id}
                        onClick={() => {
                          triggerFocus('wheels');
                          if (isOwned) {
                            update({ wheelColor: sw.hex });
                          } else {
                            previewLockedOption(
                              { wheelColor: sw.hex },
                              isEn
                                ? `Previewing "${sw.label}" (${sw.price} Coins)`
                                : `معاينة "${sw.label}" (${sw.price} عملة)`
                            );
                          }
                        }}
                        className={`rounded-lg border p-1.5 flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#092119] border-emerald-400'
                            : isOwned
                              ? 'bg-[#0b1220] border-white/12 hover:border-sky-400/50'
                              : 'bg-[#0b101b] border-white/10 hover:border-amber-400/60'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-5 h-5 rounded-md border border-white/40 shrink-0"
                            style={{ backgroundColor: sw.hex }}
                          />
                          <span className="text-[10px] font-bold text-slate-200 truncate">{sw.label}</span>
                        </div>
                        {isOwned ? (
                          selected ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <span className="text-[9px] font-black text-sky-300 shrink-0">
                              {isEn ? 'Use' : 'اختر'}
                            </span>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={(e) => {
                              e.stopPropagation();
                              buyPartAndEquip(
                                'colors',
                                hexLower,
                                sw.price,
                                { wheelColor: sw.hex },
                                'wheels'
                              );
                            }}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black inline-flex items-center gap-0.5 shrink-0 ${
                              canAfford
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                                : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            <Coins className="w-2.5 h-2.5" />
                            <span className="font-mono-nums">{sw.price}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-300 mb-1.5">
                  {isEn ? 'Rim Material (Sorted Highest Price First)' : 'معدن الجنوط (الأغلى أولاً)'}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {sortedWheelFinishes.map((w) => {
                    const isOwned = effectiveTab === 2 || ownedWheelFinishesSet.has(w.id);
                    const selected = previewCustom.wheelFinish === w.id;
                    const canAfford = coins >= w.price;
                    const defaultHexes = new Set([
                      '#d1d5db',
                      '#e2e8f0',
                      '#f59e0b',
                      '#fbbf24',
                      '#2a313e',
                      '#1e293b',
                    ]);
                    const curWheelHex = (previewCustom.wheelColor ?? '#d1d5db').toLowerCase();
                    const syncedHex = defaultHexes.has(curWheelHex)
                      ? w.id === 'gold'
                        ? '#f59e0b'
                        : w.id === 'carbon'
                          ? '#1e293b'
                          : '#e2e8f0'
                      : undefined;
                    const patch: Partial<CarCustomization> = syncedHex
                      ? { wheelFinish: w.id, wheelColor: syncedHex }
                      : { wheelFinish: w.id };
                    return (
                      <div
                        key={w.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          triggerFocus('wheels');
                          if (isOwned) update(patch);
                          else
                            previewLockedOption(
                              patch,
                              isEn
                                ? `Previewing "${w.labelEn}" rim finish (${w.price} Coins)`
                                : `معاينة معدن "${w.labelAr}" (${w.price} عملة)`
                            );
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            triggerFocus('wheels');
                            if (isOwned) update(patch);
                          }
                        }}
                        className={`p-1.5 rounded-lg text-xs font-bold border cursor-pointer flex flex-col justify-between items-center gap-1 ${
                          selected
                            ? 'bg-sky-500/25 text-white border-sky-400'
                            : 'bg-[#0b1220] text-slate-300 border-white/10 hover:border-white/30'
                        }`}
                      >
                        {partThumbs.wheelFinishes[w.id] ? (
                          <img
                            src={partThumbs.wheelFinishes[w.id]}
                            alt={isEn ? w.labelEn : w.labelAr}
                            className="w-11 h-11 rounded object-contain bg-[#060a13]"
                            draggable={false}
                          />
                        ) : (
                          <div className="w-11 h-11 rounded bg-[#060a13]" />
                        )}
                        <span>{isEn ? w.labelEn : w.labelAr}</span>
                        {!isOwned && (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={(e) => {
                              e.stopPropagation();
                              buyPartAndEquip('wheelFinishes', w.id, w.price, patch, 'wheels');
                            }}
                            className={`w-full py-1 rounded text-[10px] font-black flex items-center justify-center gap-1 ${
                              canAfford
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                                : 'bg-slate-800 border border-white/10 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            <Coins className="w-3 h-3 shrink-0" />
                            <span className="font-mono-nums">{w.price}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Goal Explosions */}
            <div>
              <div className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>{isEn ? '3D Goal Explosions (Sorted Highest Price First)' : 'انفجارات الأهداف 3D (الأغلى أولاً)'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {sortedGoalExplosions.map((ge) => {
                  const unlocked =
                    effectiveTab === 2 ||
                    isGoalExplosionUnlocked(
                      ge.id,
                      playerLevel,
                      unlockedExclusives,
                      unlockedParts?.goalExplosions
                    );
                  const selected = (previewCustom.goalExplosion ?? 'classic') === ge.id;
                  const canAfford = coins >= ge.price;
                  const rewardCode = GOAL_EXPLOSION_REWARD_CODE[ge.id];
                  const handleSelectExplosion = () => {
                    triggerFocus('default');
                    if (unlocked) update({ goalExplosion: ge.id });
                    else
                      previewLockedOption(
                        { goalExplosion: ge.id },
                        isEn
                          ? `VIP Explosion "${ge.label}" — Code: ${rewardCode ?? 'VIP'} (or ${ge.price} Coins)`
                          : `تأثير VIP "${ge.label}" — كود التفعيل: ${rewardCode ?? 'VIP'} (أو ${ge.price} عملة)`
                      );
                  };
                  return (
                    <div
                      key={ge.id}
                      role="button"
                      tabIndex={0}
                      onClick={handleSelectExplosion}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectExplosion();
                        }
                      }}
                      className={`p-2.5 rounded-xl border ${isEn ? 'text-left' : 'text-right'} flex flex-col justify-between gap-2 cursor-pointer transition-colors ${
                        selected && !unlocked
                          ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                          : !unlocked
                            ? 'bg-[#0d121d] border-amber-400/25 text-slate-300 hover:border-amber-400/60'
                            : selected
                              ? 'bg-[#0a2319] border-emerald-400 text-white'
                              : 'bg-[#111827] border-white/10 text-slate-200 hover:border-sky-400/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          {partThumbs.goalExplosions[ge.id] ? (
                            <img
                              src={partThumbs.goalExplosions[ge.id]}
                              alt={ge.label}
                              className="w-16 h-11 rounded-lg object-cover border border-white/12 bg-[#060a13]"
                              draggable={false}
                            />
                          ) : (
                            <div className="w-16 h-11 rounded-lg border border-white/12 bg-[#060a13]" />
                          )}
                          {ge.isVip && (
                            <span className="absolute -top-1 -right-1 inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-amber-500 text-slate-950 text-[8px] font-black shadow">
                              <Crown className="w-2.5 h-2.5" />
                              <span>VIP</span>
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-black truncate">{ge.label}</div>
                          <div className="text-[10px] text-slate-400 line-clamp-2">{ge.desc}</div>
                          {rewardCode && (
                            <div
                              dir="ltr"
                              className="mt-1 inline-block px-1.5 py-0.5 rounded bg-black/45 border border-amber-400/25 font-mono-nums text-[9px] font-black text-amber-300 tracking-wide"
                            >
                              {rewardCode}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className={`grid gap-1.5 pt-0.5 ${!unlocked && rewardCode && canAfford && ge.price > 0 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewGoalFxId(ge.id);
                          }}
                          className="py-1.5 px-2 rounded-lg bg-[#162033] hover:bg-[#1f2d47] border border-white/15 text-sky-200 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{isEn ? '3D Preview' : 'معاينة'}</span>
                        </button>
                        {!unlocked ? (
                          <>
                            {canAfford && ge.price > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  buyPartAndEquip(
                                    'goalExplosions',
                                    ge.id,
                                    ge.price,
                                    { goalExplosion: ge.id },
                                    'default'
                                  );
                                }}
                                className="py-1.5 px-2 rounded-lg text-xs font-black flex items-center justify-center gap-1 cursor-pointer bg-amber-500 hover:bg-amber-400 text-slate-950"
                              >
                                <Coins className="w-3.5 h-3.5 shrink-0" />
                                <span className="font-mono-nums">{ge.price}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenRedeem();
                              }}
                              className="py-1.5 px-2 rounded-lg text-xs font-black flex items-center justify-center gap-1 cursor-pointer bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200"
                            >
                              <KeyRound className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{isEn ? 'Redeem Code' : 'تفعيل كود'}</span>
                            </button>
                          </>
                        ) : selected ? (
                          <span className="py-1.5 px-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black flex items-center justify-center gap-1">
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Equipped' : 'مجهّز'}</span>
                          </span>
                        ) : (
                          <span className="py-1.5 px-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 text-xs font-black flex items-center justify-center">
                            {isEn ? 'Equip' : 'تجهيز'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Sky Squadron Custom Skywriting Name (ALWAYS visible so user can test live in 3D Preview even before unlocking) */}
              <div className="mt-3 rounded-xl bg-[#101829] border border-pink-400/45 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black text-pink-200 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-pink-400" />
                    <span>
                      {isEn ? 'Your Skywriting Name (Sky Squadron VIP)' : 'اسمك بالدخان في السماء (أسطول السماء VIP)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {savedSkyName && (
                      <button
                        type="button"
                        onClick={() => update({ skyText: savedSkyName })}
                        className="px-2.5 py-1 rounded-lg bg-pink-500/20 hover:bg-pink-500/35 border border-pink-400/50 text-[11px] font-black text-pink-200 cursor-pointer"
                      >
                        {isEn ? `Apply Code Name: ${savedSkyName}` : `تطبيق اسم الكود: ${savedSkyName}`}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewGoalFxId('sky_squadron')}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-[11px] font-black text-sky-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>{isEn ? 'Preview with My Name' : 'معاينة باسمي'}</span>
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Write any name below (even before unlocking VIP) and click Preview — flying rocket cars will write your exact name across the stadium sky!'
                    : 'اكتب اسمك بالأسفل (حتى لو لم تملك التأثير بعد) واضغط معاينة — ستطير السيارات النفاثة وتكتب اسمك بالدخان في السماء!'}
                </p>
                <input
                  type="text"
                  value={previewCustom.skyText ?? ''}
                  onChange={(e) => update({ skyText: e.target.value })}
                  placeholder={
                    isEn ? 'Type your name to draw in the sky...' : 'اكتب اسمك هنا ليتم كتابته بالدخان في السماء...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#070b13] border border-pink-400/45 focus:border-pink-400 outline-none text-sm font-black text-white text-center"
                />
              </div>
            </div>
          </div>
        )}

        {/* SECTION: Car Decals (وشوم السيارات - بالتجميع بدون VIP) */}
        {section === 'decals' && (
          <DecalsShopSection
            isEn={isEn}
            isP2={effectiveTab === 2}
            coins={coins}
            current={current}
            previewCustom={previewCustom}
            unlockedParts={unlockedParts}
            onEquip={update}
            onPreview={previewLockedOption}
            onBuyAndEquip={buyPartAndEquip}
            onFocus={triggerFocus}
          />
        )}

        {/* SECTION: 3D Roof Toppers / Hats (طواقي السيارات - بالتجميع بدون VIP) */}
        {section === 'toppers' && (
          <ToppersShopSection
            isEn={isEn}
            isP2={effectiveTab === 2}
            coins={coins}
            current={current}
            previewCustom={previewCustom}
            unlockedParts={unlockedParts}
            topperThumbs={partThumbs.topperStyles}
            onEquip={update}
            onPreview={previewLockedOption}
            onBuyAndEquip={buyPartAndEquip}
            onFocus={triggerFocus}
          />
        )}

        {/* SECTION: World Country Flags & 3D Antennas (أعلام كل الدول وأنتينات - بالتجميع بدون VIP) */}
        {section === 'flags' && (
          <FlagsAndAntennasShopSection
            isEn={isEn}
            isP2={effectiveTab === 2}
            coins={coins}
            current={current}
            previewCustom={previewCustom}
            unlockedParts={unlockedParts}
            onEquip={update}
            onPreview={previewLockedOption}
            onBuyAndEquip={buyPartAndEquip}
            onFocus={triggerFocus}
          />
        )}
            </ScrollSliderPanel>
          </div>

          {/* RIGHT COLUMN: Full-Height Vertical 3D Car Showroom (Always on RIGHT on phone & PC) */}
          <div className="w-[44%] sm:w-[46%] lg:w-[48%] min-w-[9.2rem] sm:min-w-[11rem] h-full relative flex flex-col bg-[#050912] overflow-hidden">
            <CarPreview3D
              custom={previewCustom}
              team={previewTeam}
              focusArea={focusArea}
              focusTrigger={focusTrigger}
              previewBoost={section === 'exhaust'}
              quality={quality}
              paused={paused || Boolean(previewGoalFxId)}
              lang={lang}
              className="w-full h-full rounded-none border-0"
            />

            {/* Floating Car Identity Header */}
            <div
              dir={isEn ? 'ltr' : 'rtl'}
              className="pointer-events-none absolute top-10 sm:top-11 inset-x-3 flex flex-col items-center text-center drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
            >
              <div className="text-[clamp(0.85rem,2vw,1.25rem)] font-black text-white tracking-wide leading-tight truncate max-w-full">
                {displayedCarMeta?.name ?? current.model}
              </div>
              <div className="text-[10px] sm:text-[11px] font-bold text-slate-300 flex items-center gap-1.5 mt-0.5">
                <span className="text-amber-300">{displayedCarMeta?.tierLabel ?? ''}</span>
                <span className="text-white/30">·</span>
                <span className="font-mono-nums text-emerald-300">
                  {unlockedCars.length}/{CAR_CATALOG.length}
                </span>
              </div>
            </div>

            {/* Floating Quick Buy / Unlock Bar when previewing a locked car */}
            {previewLockedCar && (
              <div
                dir={isEn ? 'ltr' : 'rtl'}
                className="absolute bottom-11 inset-x-2.5 rounded-xl bg-[#070d1a]/95 border border-amber-400/50 px-2.5 py-2 shadow-xl flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px]">
                  <span className="font-black text-amber-200 truncate">
                    {previewLockedCar.isStoreExclusive
                      ? isEn
                        ? `VIP Exclusive · ${previewLockedCar.storePriceLabel ?? '$'}`
                        : `حصرية VIP · ${previewLockedCar.storePriceLabel ?? '$'}`
                      : !meetsLevelReq(previewLockedCar)
                        ? isEn
                          ? `Unlocks at Lv ${previewLockedCar.requiredLevel}`
                          : `تُفتح عند المستوى ${previewLockedCar.requiredLevel}`
                        : isEn
                          ? `${previewLockedCar.price} Coins`
                          : `${previewLockedCar.price} عملة`}
                  </span>
                  <button
                    type="button"
                    onClick={clearPreviewState}
                    className="text-slate-300 hover:text-white font-bold underline cursor-pointer shrink-0"
                  >
                    {isEn ? 'Equipped' : 'المجهزة'}
                  </button>
                </div>

                {!inActiveMatch && !isCarOwned(previewLockedCar) && !previewLockedCar.isStoreExclusive && (
                  <button
                    type="button"
                    disabled={!meetsLevelReq(previewLockedCar) || coins < previewLockedCar.price}
                    onClick={() => handleSelectOrBuy(previewLockedCar)}
                    className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-300 disabled:cursor-not-allowed text-slate-950 text-[11px] font-black cursor-pointer inline-flex items-center justify-center gap-1"
                  >
                    {!meetsLevelReq(previewLockedCar) ? (
                      <>
                        <Lock className="w-3.5 h-3.5 text-red-400" />
                        <span>{isEn ? `Requires Lv ${previewLockedCar.requiredLevel}` : `تتطلب مستوى ${previewLockedCar.requiredLevel}`}</span>
                      </>
                    ) : (
                      <>
                        <Coins className="w-3.5 h-3.5" />
                        <span>
                          {coins >= previewLockedCar.price
                            ? isEn
                              ? `Buy (${previewLockedCar.price})`
                              : `شراء الآن (${previewLockedCar.price})`
                            : isEn
                              ? `Need ${previewLockedCar.price - coins} more`
                              : `ينقصك ${previewLockedCar.price - coins} عملة`}
                        </span>
                      </>
                    )}
                  </button>
                )}

                {!inActiveMatch && previewLockedCar.isStoreExclusive && (
                  <button
                    type="button"
                    onClick={onOpenRedeem}
                    className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer inline-flex items-center justify-center gap-1"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Redeem VIP Code' : 'تفعيل كود VIP'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {previewGoalFxId && (
        <GoalExplosionPreviewModal
          explosionId={previewGoalFxId}
          skyText={previewCustom.skyText || savedSkyName}
          initialTeam={previewTeam}
          isEn={isEn}
          onClose={() => setPreviewGoalFxId(null)}
        />
      )}
    </div>
  );
});

const ORDERED_ACTIONS: ControlAction[] = [
  'throttleFwd',
  'throttleBack',
  'steerLeft',
  'steerRight',
  'jump',
  'boost',
  'drift',
  'rollLeft',
  'rollRight',
  'ballCam',
];

const CONTROL_ACTION_LABELS_EN: Record<ControlAction, string> = {
  throttleFwd: 'Throttle / Forward',
  throttleBack: 'Brake / Reverse',
  steerLeft: 'Steer Left',
  steerRight: 'Steer Right',
  jump: 'Jump / Flip',
  boost: 'Rocket Boost',
  drift: 'Powerslide / Drift',
  rollLeft: 'Air Roll Left',
  rollRight: 'Air Roll Right',
  ballCam: 'Ball Camera',
};

const ORDERED_GAMEPAD_ACTIONS: GamepadBindingAction[] = [
  'throttleFwd',
  'throttleBack',
  'jump',
  'boost',
  'drift',
  'rollLeft',
  'rollRight',
  'ballCam',
  'steerLeft',
  'steerRight',
  'pause',
];

const GAMEPAD_ACTION_LABELS_AR: Record<GamepadBindingAction, string> = {
  ...CONTROL_ACTION_LABELS,
  pause: 'إيقاف مؤقت / القائمة (Start)',
};

const GAMEPAD_ACTION_LABELS_EN: Record<GamepadBindingAction, string> = {
  ...CONTROL_ACTION_LABELS_EN,
  pause: 'Pause / Menu',
};

export function ControlsModal({
  p1Bindings,
  p2Bindings,
  p1GamepadBindings,
  p2GamepadBindings,
  lang = 'ar',
  onChangeBindings,
  onChangeGamepadBindings,
  onClose,
}: {
  p1Bindings: KeyBindings;
  p2Bindings: KeyBindings;
  p1GamepadBindings: GamepadBindings;
  p2GamepadBindings: GamepadBindings;
  lang?: LanguageId;
  onChangeBindings: (p1: KeyBindings, p2: KeyBindings) => void;
  onChangeGamepadBindings: (p1: GamepadBindings, p2: GamepadBindings) => void;
  onClose: () => void;
}) {
  const isEn = lang === 'en';
  const [tab, setTab] = useState<1 | 2>(1);
  const [listeningTarget, setListeningTarget] = useState<{
    device: 'kb' | 'gp';
    action: GamepadBindingAction;
  } | null>(null);
  const [connectedPadName, setConnectedPadName] = useState<string | null>(null);
  const p1KbRef = useRef(p1Bindings);
  const p2KbRef = useRef(p2Bindings);
  const p1GpRef = useRef(p1GamepadBindings);
  const p2GpRef = useRef(p2GamepadBindings);
  const onChangeKbRef = useRef(onChangeBindings);
  const onChangeGpRef = useRef(onChangeGamepadBindings);
  p1KbRef.current = p1Bindings;
  p2KbRef.current = p2Bindings;
  p1GpRef.current = p1GamepadBindings;
  p2GpRef.current = p2GamepadBindings;
  onChangeKbRef.current = onChangeBindings;
  onChangeGpRef.current = onChangeGamepadBindings;

  // Pause gamepad menu navigation & Escape capture while listening for a new binding
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (listeningTarget) {
      document.body.dataset.rebindCapturing = '1';
    } else {
      delete document.body.dataset.rebindCapturing;
    }
    return () => {
      delete document.body.dataset.rebindCapturing;
    };
  }, [listeningTarget]);

  // Poll connected PS4/Xbox controllers for status badge AND live gamepad-only button remapping
  useEffect(() => {
    let raf = 0;
    let baselineButtons: Set<string> | null = null;
    let armed = false;

    const scanPad = () => {
      if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        const rawPads = navigator.getGamepads();
        let activeName: string | null = null;
        const pressedNow = new Set<string>();

        if (rawPads) {
          for (let p = 0; p < rawPads.length; p++) {
            const pad = rawPads[p];
            if (!pad || !pad.connected) continue;
            if (!activeName) activeName = pad.id || 'Controller';
            if (listeningTarget) {
              for (let b = 0; b < Math.min(18, pad.buttons.length); b++) {
                const btn = pad.buttons[b];
                if (btn && (btn.pressed || (typeof btn.value === 'number' && btn.value > 0.55))) {
                  pressedNow.add(`GP_B${b}`);
                }
              }
            }
          }
        }

        setConnectedPadName((prev) => (prev === activeName ? prev : activeName));

        if (listeningTarget?.device === 'kb' && pressedNow.has('GP_B1')) {
          setListeningTarget(null);
          return;
        }

        if (listeningTarget?.device === 'gp') {
          if (!baselineButtons) {
            baselineButtons = new Set(pressedNow);
            armed = baselineButtons.size === 0;
          } else {
            if (!armed) {
              let stillHeld = false;
              for (const k of baselineButtons) {
                if (pressedNow.has(k)) {
                  stillHeld = true;
                  break;
                }
              }
              if (!stillHeld || pressedNow.size === 0) armed = true;
            }
            if (armed && pressedNow.size > 0) {
              const firstBtn = Array.from(pressedNow)[0];
              const act = listeningTarget.action;
              if (tab === 1) {
                onChangeGpRef.current({ ...p1GpRef.current, [act]: firstBtn }, p2GpRef.current);
              } else {
                onChangeGpRef.current(p1GpRef.current, { ...p2GpRef.current, [act]: firstBtn });
              }
              setListeningTarget(null);
              return;
            }
          }
        }
      }
      raf = requestAnimationFrame(scanPad);
    };

    raf = requestAnimationFrame(scanPad);
    return () => cancelAnimationFrame(raf);
  }, [listeningTarget, tab]);

  // Listen for keyboard keys while listeningTarget.device === 'kb' (or Escape to cancel any capture)
  useEffect(() => {
    if (!listeningTarget) return;
    const handleKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningTarget(null);
        return;
      }
      if (listeningTarget.device !== 'kb' || listeningTarget.action === 'pause') return;
      const kbAct = listeningTarget.action as ControlAction;
      if (tab === 1) {
        onChangeKbRef.current({ ...p1KbRef.current, [kbAct]: e.code }, p2KbRef.current);
      } else {
        onChangeKbRef.current(p1KbRef.current, { ...p2KbRef.current, [kbAct]: e.code });
      }
      setListeningTarget(null);
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [listeningTarget, tab]);

  const activeKbMap = tab === 1 ? p1Bindings : p2Bindings;
  const activeGpMap = tab === 1 ? p1GamepadBindings : p2GamepadBindings;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060911]/80 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Customize Controls' : 'تخصيص أزرار التحكم'}
    >
      <div className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#0b101c]/98 p-3.5 sm:p-5 shadow-2xl max-h-[calc(var(--vp-h,100dvh)-0.75rem)] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-white/10 pb-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-[clamp(0.95rem,2.4vw,1.15rem)] font-black text-white leading-tight">
                {isEn ? 'Keyboard & Gamepad Mapping' : 'تخصيص أزرار الكيبورد ويد التحكم'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isEn
                  ? 'Keyboard & PS4/Xbox Gamepad bindings are saved separately and both stay active'
                  : 'أزرار الكيبورد وقبضة PS4 / Xbox منفصلة تماماً وتعمل كلاهما معاً في نفس الوقت'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setListeningTarget(null);
              onClose();
            }}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Gamepad Connection Status Pill */}
        <div
          className={`shrink-0 mb-3 rounded-xl px-3 py-2 border flex flex-wrap items-center justify-between gap-2 text-xs ${
            connectedPadName
              ? 'bg-emerald-500/12 border-emerald-400/40 text-emerald-200'
              : 'bg-[#111827] border-white/10 text-slate-300'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                connectedPadName ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-slate-500'
              }`}
            />
            <span className="font-bold truncate">
              {connectedPadName
                ? isEn
                  ? `Controller Ready: ${connectedPadName}`
                  : `القبضة متصلة وجاهزة: ${connectedPadName}`
                : isEn
                  ? 'No PS4/Xbox controller active — press any button on controller to wake it'
                  : 'لا توجد قبضة PS4/Xbox نشطة حالياً — اضغط أي زر على القبضة لتفعيلها'}
            </span>
          </div>
          {listeningTarget && (
            <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px] animate-pulse">
              {listeningTarget.device === 'gp'
                ? isEn
                  ? 'PRESS GAMEPAD BUTTON...'
                  : 'اضغط زر القبضة الآن...'
                : isEn
                  ? 'PRESS KEYBOARD KEY...'
                  : 'اضغط زر الكيبورد الآن...'}
            </span>
          )}
        </div>

        <div className="shrink-0 grid grid-cols-2 gap-2 mb-3">
          <button
            type="button"
            data-gp-tab="1"
            data-gp-active={tab === 1 ? '1' : '0'}
            onClick={() => {
              setListeningTarget(null);
              setTab(1);
            }}
            className={`py-2 rounded-xl text-xs font-black border cursor-pointer ${
              tab === 1
                ? 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-[#121926] text-slate-300 border-white/10 hover:text-white'
            }`}
          >
            {isEn ? 'Player 1 (Keyboard & Pad)' : 'اللاعب 1 (كيبورد وقبضة)'}
          </button>
          <button
            type="button"
            data-gp-tab="1"
            data-gp-active={tab === 2 ? '1' : '0'}
            onClick={() => {
              setListeningTarget(null);
              setTab(2);
            }}
            className={`py-2 rounded-xl text-xs font-black border cursor-pointer ${
              tab === 2
                ? 'bg-orange-500 text-slate-950 border-orange-400'
                : 'bg-[#121926] text-slate-300 border-white/10 hover:text-white'
            }`}
          >
            {isEn ? 'Player 2 (2P Mode / Pad 2)' : 'اللاعب 2 (وضع 2P / قبضة 2)'}
          </button>
        </div>

        {/* Column Legend */}
        <div className="shrink-0 hidden sm:grid grid-cols-[1fr_110px_120px] gap-2 px-3 pb-1.5 text-[10px] font-black text-slate-400">
          <span>{isEn ? 'Action' : 'الوظيفة'}</span>
          <span className="text-center text-sky-300">{isEn ? 'Keyboard' : 'الكيبورد'}</span>
          <span className="text-center text-emerald-300">{isEn ? 'Gamepad' : 'القبضة'}</span>
        </div>

        <ScrollSliderPanel
          className="flex-1 min-h-0 mb-3"
          contentClassName="space-y-2 pe-1"
          resetKey={tab}
          isEn={isEn}
          alwaysShowRail
        >
          {ORDERED_GAMEPAD_ACTIONS.map((act) => {
            const hasKb = act !== 'pause';
            const kbCode = hasKb ? activeKbMap[act as ControlAction] : '';
            const gpCode = activeGpMap[act] ?? '';
            const listeningKb = listeningTarget?.device === 'kb' && listeningTarget.action === act;
            const listeningGp = listeningTarget?.device === 'gp' && listeningTarget.action === act;
            const canResetStick = act === 'steerLeft' || act === 'steerRight';

            return (
              <div
                key={act}
                className={`grid grid-cols-1 sm:grid-cols-[1fr_110px_120px] items-center gap-2 rounded-xl px-3 py-2 border transition-colors ${
                  listeningKb || listeningGp
                    ? 'bg-amber-500/15 border-amber-400/70'
                    : 'bg-[#111827] border-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-100 truncate">
                    {isEn ? GAMEPAD_ACTION_LABELS_EN[act] : GAMEPAD_ACTION_LABELS_AR[act]}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-center gap-2">
                  <span className="sm:hidden text-[10px] font-bold text-sky-300">
                    {isEn ? 'Keyboard:' : 'الكيبورد:'}
                  </span>
                  {hasKb ? (
                    <button
                      type="button"
                      onClick={() =>
                        setListeningTarget(listeningKb ? null : { device: 'kb', action: act })
                      }
                      className={`font-mono-nums min-w-[96px] max-w-[125px] truncate px-2 py-1.5 rounded-lg text-[11px] font-black border cursor-pointer whitespace-nowrap ${
                        listeningKb
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-[#090d16] text-sky-300 border-white/15 hover:border-sky-400'
                      }`}
                    >
                      {listeningKb
                        ? isEn
                          ? 'Press Key...'
                          : 'اضغط مفتاح...'
                        : formatKeyCodeLabel(kbCode)}
                    </button>
                  ) : (
                    <span className="min-w-[96px] text-center text-[10px] font-bold text-slate-500 px-2 py-1.5 rounded-lg bg-[#090d16]/50 border border-white/5">
                      Esc
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-center gap-1">
                  <span className="sm:hidden text-[10px] font-bold text-emerald-300">
                    {isEn ? 'Gamepad:' : 'القبضة:'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setListeningTarget(listeningGp ? null : { device: 'gp', action: act })
                      }
                      className={`font-mono-nums min-w-[96px] max-w-[125px] truncate px-2 py-1.5 rounded-lg text-[11px] font-black border cursor-pointer whitespace-nowrap ${
                        listeningGp
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-emerald-500/15 text-emerald-200 border-emerald-400/45 hover:border-emerald-300'
                      }`}
                    >
                      {listeningGp
                        ? isEn
                          ? 'Press Pad...'
                          : 'اضغط زر...'
                        : gpCode
                          ? formatKeyCodeLabel(gpCode)
                          : isEn
                            ? 'L-Stick'
                            : 'العصا'}
                    </button>
                    {canResetStick && gpCode && (
                      <button
                        type="button"
                        title={isEn ? 'Use Left Stick' : 'استخدام العصا'}
                        onClick={() => {
                          if (tab === 1) {
                            onChangeGpRef.current({ ...p1GpRef.current, [act]: '' }, p2GpRef.current);
                          } else {
                            onChangeGpRef.current(p1GpRef.current, { ...p2GpRef.current, [act]: '' });
                          }
                        }}
                        className="p-1 rounded-md bg-white/8 hover:bg-white/15 text-slate-300 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </ScrollSliderPanel>

        <div className="shrink-0 rounded-xl bg-[#111827] border border-white/10 px-3 py-2 mb-3 text-[11px] text-slate-300 leading-relaxed">
          {isEn
            ? 'Left Stick steers horizontally and tilts/flips in midair only (never drives forward/reverse). R2/RT accelerates and L2/LT brakes/reverses.'
            : 'عصا اليسار للتوجيه يمين/يسار وتوجيه الشقلبة والطيران بالجو فقط (لا تحرك السيارة للأمام/الخلف). البنزين بـ R2 والفرملة/الرجوع بـ L2.'}
        </div>

        <div className="shrink-0 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setListeningTarget(null);
              onChangeBindings({ ...DEFAULT_P1_BINDINGS }, { ...DEFAULT_P2_BINDINGS });
              onChangeGamepadBindings(
                { ...DEFAULT_P1_GAMEPAD_BINDINGS },
                { ...DEFAULT_P2_GAMEPAD_BINDINGS }
              );
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#141d2e] hover:bg-[#1b273e] border border-white/12 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Reset Defaults' : 'استعادة الافتراضي'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setListeningTarget(null);
              onClose();
            }}
            className="flex-1 min-w-[120px] py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black cursor-pointer whitespace-nowrap"
          >
            {isEn ? 'Save & Close' : 'حفظ وإغلاق'}
          </button>
        </div>
      </div>
    </div>
  );
}

export type SettingsTabId = 'general' | 'camera' | 'graphics' | 'audio' | 'controls' | 'notifications';

export function SettingsModal({
  settings,
  inActiveMatch = false,
  initialTab = 'general',
  playerId = '',
  sessionToken = null,
  onUpdateSettings,
  onChangePlayerName,
  onOpenHudEditor,
  onOpenControls,
  onOpenGuidedTour,
  onOpenMenusGuide,
  onToggleFullscreen,
  onClose,
}: {
  settings: PersistedGameSettings;
  inActiveMatch?: boolean;
  initialTab?: SettingsTabId;
  playerId?: string;
  sessionToken?: string | null;
  onUpdateSettings: (patch: Partial<PersistedGameSettings>) => void;
  onChangePlayerName?: (newName: string) => { ok: boolean; error?: string };
  onOpenHudEditor: () => void;
  onOpenControls?: () => void;
  onOpenGuidedTour?: () => void;
  onOpenMenusGuide?: () => void;
  onToggleFullscreen?: () => void;
  onClose: () => void;
}) {
  const isEn = settings.language === 'en';
  const isMobilePlatform = settings.devicePlatform === 'mobile';
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>(initialTab);
  const [nameDraft, setNameDraft] = useState(settings.playerName || '');
  const [confirmPaidRename, setConfirmPaidRename] = useState(false);
  const [renameFeedback, setRenameFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [notifPermState, setNotifPermState] = useState<NotificationPermissionState>('prompt');
  const [notifBusy, setNotifBusy] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setSettingsTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (settingsTab !== 'notifications') return;
    let active = true;
    void getNotificationPermissionState().then((st) => {
      if (active) setNotifPermState(st);
    });
    return () => {
      active = false;
    };
  }, [settingsTab]);

  const updateNotifPrefs = (patch: Partial<NotificationPreferences>) => {
    onUpdateSettings({
      notifications: {
        ...settings.notifications,
        ...patch,
      },
    });
  };

  const handleEnableDeviceNotifications = async () => {
    setNotifBusy(true);
    setNotifFeedback(null);
    const res = await requestDeviceNotificationPermission({
      playerId,
      sessionToken,
      prefs: settings.notifications,
    });
    setNotifPermState(res.status);
    setNotifFeedback({
      kind: res.ok ? 'ok' : 'err',
      text: isEn ? res.messageEn : res.messageAr,
    });
    setNotifBusy(false);
  };

  const handleSendTestNotification = async () => {
    setNotifBusy(true);
    setNotifFeedback(null);
    const res = await sendSelfTestNotification({
      playerId,
      sessionToken,
      lang: settings.language,
      prefs: settings.notifications,
    });
    setNotifFeedback({
      kind: res.ok ? 'ok' : 'err',
      text: isEn ? res.messageEn : res.messageAr,
    });
    setNotifBusy(false);
  };

  useEffect(() => {
    setNameDraft(settings.playerName || '');
    setConfirmPaidRename(false);
  }, [settings.playerName]);

  const handleApplyNameChange = () => {
    const clean = nameDraft.trim().replace(/\s+/g, ' ').slice(0, 18);
    if (clean.length < 2) {
      setRenameFeedback({
        kind: 'err',
        text: isEn ? 'Name must be at least 2 characters.' : 'الاسم يجب أن يكون حرفين على الأقل.',
      });
      return;
    }
    if (clean === DEFAULT_PLAYER_NAME || clean.toLowerCase() === 'arena hero') {
      setRenameFeedback({
        kind: 'err',
        text: isEn ? 'Choose a unique name instead of the default.' : 'اختر اسماً خاصاً بدلاً من الاسم الافتراضي.',
      });
      return;
    }
    if (clean === settings.playerName && settings.nameChosen) {
      setRenameFeedback({
        kind: 'err',
        text: isEn ? 'This is already your current name.' : 'هذا هو اسمك الحالي بالفعل.',
      });
      return;
    }
    const isPaid = settings.nameChosen;
    if (isPaid && settings.coins < NAME_CHANGE_COIN_COST) {
      setRenameFeedback({
        kind: 'err',
        text: isEn
          ? `Not enough coins! Need ${NAME_CHANGE_COIN_COST} in-game coins.`
          : `رصيدك غير كافٍ! تحتاج ${NAME_CHANGE_COIN_COST} عملة من داخل اللعبة.`,
      });
      return;
    }
    if (isPaid && !confirmPaidRename) {
      setConfirmPaidRename(true);
      setRenameFeedback(null);
      return;
    }
    if (onChangePlayerName) {
      const res = onChangePlayerName(clean);
      if (res.ok) {
        setConfirmPaidRename(false);
        setRenameFeedback({
          kind: 'ok',
          text: isPaid
            ? isEn
              ? `Name updated to "${clean}" (-${NAME_CHANGE_COIN_COST} coins) ✓`
              : `تم تغيير اسمك إلى «${clean}» (-${NAME_CHANGE_COIN_COST} عملة) ✓`
            : isEn
              ? `Name saved as "${clean}" (Free) ✓`
              : `تم حفظ اسمك «${clean}» مجاناً ✓`,
        });
      } else {
        setConfirmPaidRename(false);
        setRenameFeedback({
          kind: 'err',
          text: res.error || (isEn ? 'Could not update name.' : 'تعذر تغيير الاسم.'),
        });
      }
    }
  };

  const handleResetCamera = () => {
    onUpdateSettings({
      cameraFov: 58,
      cameraDistance: 4.4,
      cameraHeight: 1.62,
      cameraAngle: -4,
      cameraStiffness: 0.65,
      cameraShake: true,
      autoBallCam: false,
    });
  };

  const handleResetControlTuning = () => {
    onUpdateSettings({
      steerSensitivity: 1.0,
      aerialSensitivity: 1.0,
      gamepadDeadzone: 0.14,
      invertAirPitch: false,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050811]/84 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Settings & Quality' : 'مركز الإعدادات المتقدم'}
    >
      <div className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#090e1a] p-3 sm:p-5 shadow-2xl max-h-[calc(var(--vp-h,100dvh)-0.75rem)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/10 pb-3 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[clamp(0.95rem,2.4vw,1.2rem)] font-black text-white truncate">
                {isEn ? 'Pro Settings & Arena Control' : 'مركز الإعدادات الاحترافي'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {isEn
                  ? 'Camera · Graphics · Audio Mixer · Controls & Arenas'
                  : 'الكاميرا · الجرافيكس · خلاط الصوت · التحكم والملاعب'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(onOpenMenusGuide || onOpenGuidedTour) && (
              <button
                type="button"
                onClick={() => {
                  if (onOpenMenusGuide) {
                    onOpenMenusGuide();
                  } else {
                    onClose();
                    onOpenGuidedTour?.();
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-amber-500/15 border border-amber-400/45 px-2.5 py-1.5 text-[11px] font-black text-amber-200 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
                <span>{isEn ? 'Menus Guide' : 'دليل القوائم'}</span>
              </button>
            )}
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                title={isEn ? 'Fullscreen Mode' : 'ملء الشاشة'}
                className="inline-flex items-center gap-1 rounded-xl bg-[#111827] border border-sky-400/40 px-2.5 py-1.5 text-[11px] font-black text-sky-200 hover:bg-[#172136] cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">{isEn ? 'Fullscreen' : 'ملء الشاشة'}</span>
              </button>
            )}
            {/* Compact Language Switch */}
            <button
              type="button"
              onClick={() => onUpdateSettings({ language: isEn ? 'ar' : 'en' })}
              className="inline-flex items-center gap-1 rounded-xl bg-[#111827] border border-sky-400/40 px-2.5 py-1.5 text-[11px] font-black text-sky-200 hover:bg-[#172136] cursor-pointer whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5 text-sky-400" />
              <span>{isEn ? 'العربية' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'إغلاق'}
              className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 6 Clean Esports Navigation Tabs */}
        <div className="shrink-0 grid grid-cols-3 sm:grid-cols-6 gap-1.5 mb-3">
          {([
            { id: 'general', label: isEn ? 'Arena' : 'عام والملعب', Icon: Sparkles },
            { id: 'camera', label: isEn ? 'Camera' : 'الكاميرا', Icon: Camera },
            { id: 'graphics', label: isEn ? 'Graphics' : 'الجرافيكس', Icon: Monitor },
            { id: 'audio', label: isEn ? 'Audio' : 'الصوت', Icon: Volume2 },
            { id: 'controls', label: isEn ? 'Controls' : 'التحكم', Icon: Gamepad2 },
            { id: 'notifications', label: isEn ? 'Alerts' : 'الإشعارات', Icon: Bell },
          ] as Array<{ id: SettingsTabId; label: string; Icon: typeof Settings }>).map(
            ({ id, label, Icon }) => {
              const active = settingsTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-gp-tab="1"
                  data-gp-active={active ? '1' : '0'}
                  onClick={() => setSettingsTab(id)}
                  className={`py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-black border flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer transition-colors ${
                    active
                      ? 'bg-sky-500 text-slate-950 border-sky-300 shadow-[0_0_14px_rgba(14,165,233,0.3)]'
                      : 'bg-[#111827] text-slate-300 border-white/10 hover:text-white hover:border-white/25'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            }
          )}
        </div>

        <ScrollSliderPanel
          className="flex-1 min-h-0 mb-3"
          contentClassName="space-y-4 pe-1"
          resetKey={settingsTab}
          isEn={isEn}
          alwaysShowRail
        >
          {/* TAB 1: GENERAL & ARENA */}
          {settingsTab === 'general' && (
            <>
              {/* Player Nickname (Free first time, 500 in-game coins afterwards) */}
              <div className="rounded-xl bg-[#0f172a]/90 border border-amber-400/25 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-white flex items-center gap-1.5">
                      <span>{isEn ? 'Player Name' : 'اسم اللاعب'}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
                        {settings.nameChosen
                          ? isEn
                            ? `${NAME_CHANGE_COIN_COST} coins`
                            : `${NAME_CHANGE_COIN_COST} عملة`
                          : isEn
                            ? 'FREE'
                            : 'مجاني'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {settings.nameChosen
                        ? isEn
                          ? 'In-game coins earned by playing (no real money).'
                          : 'يُخصم من عملاتك المجمّعة داخل اللعبة (بدون أموال حقيقية).'
                        : isEn
                          ? 'First-time nickname setup is free.'
                          : 'تعيين الاسم لأول مرة مجاني بالكامل.'}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/35 border border-white/10 text-[11px] font-mono font-black text-amber-300">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    <span>{settings.coins.toLocaleString()}</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={nameDraft}
                    maxLength={18}
                    onChange={(e) => {
                      setNameDraft(e.target.value.slice(0, 18));
                      setConfirmPaidRename(false);
                      if (renameFeedback) setRenameFeedback(null);
                    }}
                    placeholder={isEn ? 'Enter new nickname...' : 'اكتب الاسم الجديد...'}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#090e1a] border border-white/15 focus:border-amber-400 focus:outline-none text-xs font-black text-white placeholder:text-slate-500"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleApplyNameChange}
                      disabled={
                        nameDraft.trim().length < 2 ||
                        (settings.nameChosen && nameDraft.trim() === settings.playerName) ||
                        (settings.nameChosen && settings.coins < NAME_CHANGE_COIN_COST)
                      }
                      className={`px-3.5 py-2 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                        confirmPaidRename
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                          : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      }`}
                    >
                      {settings.nameChosen ? (
                        confirmPaidRename ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {isEn
                                ? `Confirm (-${NAME_CHANGE_COIN_COST})`
                                : `تأكيد الدفع (${NAME_CHANGE_COIN_COST})`}
                            </span>
                          </>
                        ) : (
                          <>
                            <Coins className="w-3.5 h-3.5" />
                            <span>
                              {isEn
                                ? `Rename (${NAME_CHANGE_COIN_COST})`
                                : `تغيير (${NAME_CHANGE_COIN_COST} عملة)`}
                            </span>
                          </>
                        )
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Save Free' : 'حفظ مجاناً'}</span>
                        </>
                      )}
                    </button>
                    {confirmPaidRename && (
                      <button
                        type="button"
                        onClick={() => setConfirmPaidRename(false)}
                        className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold cursor-pointer"
                      >
                        {isEn ? 'Cancel' : 'إلغاء'}
                      </button>
                    )}
                  </div>
                </div>

                {renameFeedback && (
                  <div
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold border ${
                      renameFeedback.kind === 'ok'
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                    }`}
                  >
                    {renameFeedback.text}
                  </div>
                )}
              </div>

              {/* Platform Mode Selector */}
              <div className="rounded-xl bg-[#0f172a]/90 border border-white/10 p-3">
                <div className="text-xs font-black text-slate-200 mb-2">
                  {isEn ? 'Platform Mode' : 'وضع الجهاز والتشغيل'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { id: 'pc', label: isEn ? 'PC (Keyboard / PS4 & Xbox Pad)' : 'كمبيوتر (كيبورد / قبضة PS4 و Xbox)', Icon: Monitor },
                    { id: 'mobile', label: isEn ? 'Mobile (Touch HUD)' : 'هاتف / تابلت (أزرار اللمس)', Icon: Smartphone },
                  ] as Array<{ id: DevicePlatform; label: string; Icon: typeof Monitor }>).map(
                    ({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onUpdateSettings({ devicePlatform: id, platformChosen: true })}
                        className={`py-2.5 px-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                          settings.devicePlatform === id
                            ? 'bg-sky-500 text-slate-950 border-sky-300'
                            : 'bg-[#090e1a] text-slate-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    )
                  )}
                </div>
              </div>

              {inActiveMatch && (
                <div className="rounded-xl bg-[#1a1306] border border-amber-400/50 px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-amber-200">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {isEn
                      ? 'Arena theme & size locked during match — return to Main Menu to change.'
                      : 'تغيير مظهر أو حجم الملعب مقفل أثناء المباراة — اخرج للقائمة الرئيسية لتغييره.'}
                  </span>
                </div>
              )}

              {/* Sky Time & Lighting */}
              <div className="rounded-xl bg-[#0f172a]/90 border border-white/10 p-3">
                <div className="text-xs font-black text-slate-200 mb-2">
                  {isEn ? 'Sky Time & Lighting (5 Presets)' : 'وقت وإضاءة السماء (5 أوقات)'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {([
                    { id: 'morning', label: isEn ? 'Bright Dawn' : 'صباح مشرق' },
                    { id: 'golden', label: isEn ? 'Golden Sunset' : 'غروب ذهبي' },
                    { id: 'daylight', label: isEn ? 'Sunny Day' : 'نهار مشمس' },
                    { id: 'evening', label: isEn ? 'Twilight Dusk' : 'مساء شفق' },
                    { id: 'night', label: isEn ? 'Floodlight Night' : 'أمسية كاشفة' },
                  ] as Array<{ id: AtmospherePresetId; label: string }>).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onUpdateSettings({ atmosphere: a.id })}
                      className={`min-w-0 truncate py-2 px-1.5 rounded-lg text-[11px] sm:text-xs font-bold border cursor-pointer ${
                        settings.atmosphere === a.id
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-[#090e1a] text-slate-300 border-white/10 hover:text-white'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Weather & Arena Theme */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#0f172a]/90 border border-white/10 p-3">
                  <div className="text-xs font-black text-slate-200 mb-2">
                    {isEn ? 'Stadium Weather & Mist' : 'أجواء الملعب والطقس'}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      { id: 'clear', label: isEn ? 'Clear' : 'صحو نقي' },
                      { id: 'fog', label: isEn ? 'Mist' : 'ضباب خفيف' },
                      { id: 'dynamic', label: isEn ? 'Dynamic' : 'متقلب' },
                    ] as Array<{ id: WeatherPresetId; label: string }>).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onUpdateSettings({ weather: w.id })}
                        className={`min-w-0 truncate py-2 px-1.5 rounded-lg text-[11px] sm:text-xs font-bold border cursor-pointer ${
                          settings.weather === w.id ||
                          (w.id === 'clear' && (settings.weather === 'rain' || settings.weather === 'storm'))
                            ? 'bg-sky-500 text-slate-950 border-sky-300'
                            : 'bg-[#090e1a] text-slate-300 border-white/10'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-[#0f172a]/90 border border-white/10 p-3">
                  <div className="text-xs font-black text-slate-200 mb-2">
                    {isEn ? 'Arena Theme Style' : 'طراز وهوية الملعب'}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      { id: 'cyber', label: isEn ? 'Neon Tokyo' : 'طوكيو' },
                      { id: 'sunset', label: isEn ? 'Solar Oasis' : 'الواحة' },
                      { id: 'orbital', label: isEn ? 'Orbital' : 'المدارية' },
                    ] as Array<{ id: ArenaThemeId; label: string }>).map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        disabled={inActiveMatch}
                        onClick={() => {
                          if (!inActiveMatch) onUpdateSettings({ arenaTheme: th.id });
                        }}
                        className={`py-2 px-1.5 rounded-lg text-xs font-bold border whitespace-nowrap ${
                          inActiveMatch
                            ? 'opacity-55 cursor-not-allowed bg-[#080c16] text-slate-400 border-white/10'
                            : settings.arenaTheme === th.id
                              ? 'bg-emerald-500 text-slate-950 border-emerald-300 cursor-pointer'
                              : 'bg-[#090e1a] text-slate-300 border-white/10 hover:text-white cursor-pointer'
                        }`}
                      >
                        {th.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* All 7 Arena Layouts */}
              <div className="rounded-xl bg-[#0f172a]/90 border border-white/10 p-3">
                <div className="text-xs font-black text-slate-200 mb-2">
                  {isEn
                    ? `Arena Shape & Size (${ARENA_LAYOUTS.length} Arenas)`
                    : `شكل وحجم الساحة (${ARENA_LAYOUTS.length} ملاعب مختلفة)`}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ARENA_LAYOUTS.map((lay) => {
                    const selected = settings.arenaLayout === lay.id;
                    return (
                      <button
                        key={lay.id}
                        type="button"
                        disabled={inActiveMatch}
                        onClick={() => {
                          if (!inActiveMatch) onUpdateSettings({ arenaLayout: lay.id as ArenaLayoutId });
                        }}
                        className={`p-2.5 rounded-xl ${isEn ? 'text-left' : 'text-right'} border transition-colors ${
                          inActiveMatch
                            ? selected
                              ? 'bg-[#0d221c] border-emerald-400/50 text-slate-200 opacity-75 cursor-not-allowed'
                              : 'bg-[#080c16] border-white/8 text-slate-500 opacity-55 cursor-not-allowed'
                            : selected
                              ? 'bg-sky-500/20 border-sky-400 text-white cursor-pointer'
                              : 'bg-[#090e1a] border-white/10 text-slate-200 hover:border-sky-400/45 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="text-xs font-black">{lay.label}</span>
                          <span className="font-mono-nums text-[10px] font-black text-amber-300">
                            {lay.dimensionsLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">{lay.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: PRO CAMERA SETTINGS */}
          {settingsTab === 'camera' && (
            <>
              <div className="flex items-center justify-between rounded-xl bg-[#0f172a]/90 border border-white/10 px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-black text-white">
                    {isEn ? 'Competitive Chase Camera Tuning' : 'ضبط كاميرا اللعب التنافسية'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isEn
                      ? 'Adjust FOV, chase distance, elevation height, tilt angle, and stiffness live'
                      : 'تحكم بزاوية الرؤية والبعد والارتفاع والميلان وثبات الكاميرا مباشرة'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleResetCamera}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#162033] hover:bg-[#1f2c44] border border-white/15 text-[11px] font-bold text-slate-200 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isEn ? 'Reset Camera' : 'إعادة الكاميرا'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    key: 'cameraFov' as const,
                    label: isEn ? 'Field of View (FOV)' : 'مجال الرؤية (FOV)',
                    value: settings.cameraFov,
                    display: `${Math.round(settings.cameraFov)}°`,
                    min: 50,
                    max: 85,
                    step: 1,
                    accent: 'accent-sky-400',
                    color: 'text-sky-300',
                  },
                  {
                    key: 'cameraDistance' as const,
                    label: isEn ? 'Camera Distance' : 'بُعد الكاميرا عن السيارة',
                    value: settings.cameraDistance,
                    display: `${settings.cameraDistance.toFixed(1)}m`,
                    min: 3.4,
                    max: 7.5,
                    step: 0.1,
                    accent: 'accent-emerald-400',
                    color: 'text-emerald-300',
                  },
                  {
                    key: 'cameraHeight' as const,
                    label: isEn ? 'Camera Height' : 'ارتفاع الكاميرا',
                    value: settings.cameraHeight,
                    display: `${settings.cameraHeight.toFixed(2)}m`,
                    min: 1.0,
                    max: 2.8,
                    step: 0.05,
                    accent: 'accent-amber-400',
                    color: 'text-amber-300',
                  },
                  {
                    key: 'cameraAngle' as const,
                    label: isEn ? 'Camera Tilt Angle' : 'زاوية ميلان الكاميرا',
                    value: settings.cameraAngle,
                    display: `${Math.round(settings.cameraAngle)}°`,
                    min: -18,
                    max: 0,
                    step: 1,
                    accent: 'accent-cyan-400',
                    color: 'text-cyan-300',
                  },
                  {
                    key: 'cameraStiffness' as const,
                    label: isEn ? 'Camera Stiffness' : 'ثبات الكاميرا (Stiffness)',
                    value: settings.cameraStiffness,
                    display: `${Math.round(settings.cameraStiffness * 100)}%`,
                    min: 0.2,
                    max: 1.0,
                    step: 0.05,
                    accent: 'accent-purple-400',
                    color: 'text-purple-300',
                  },
                ].map((sl) => (
                  <div
                    key={sl.key}
                    className="rounded-xl bg-[#111827] border border-white/10 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-200">{sl.label}</span>
                      <span className={`font-mono-nums font-black ${sl.color}`}>{sl.display}</span>
                    </div>
                    <input
                      type="range"
                      min={sl.min}
                      max={sl.max}
                      step={sl.step}
                      value={sl.value}
                      onChange={(e) => onUpdateSettings({ [sl.key]: Number(e.target.value) })}
                      className={`w-full ${sl.accent} cursor-pointer`}
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex items-center justify-between rounded-xl bg-[#111827] border border-white/10 px-3.5 py-2.5">
                  <div className="min-w-0 pe-2">
                    <div className="text-xs font-bold text-slate-200">
                      {isEn ? 'Camera Shake (Impacts & Goals)' : 'اهتزاز الكاميرا عند الأهداف والاصطدام'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ cameraShake: !settings.cameraShake })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer whitespace-nowrap ${
                      settings.cameraShake
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                        : 'bg-[#090e1a] text-slate-300 border-white/15'
                    }`}
                  >
                    {settings.cameraShake ? (isEn ? 'On' : 'مفعّل') : isEn ? 'Off' : 'متوقف'}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-[#111827] border border-white/10 px-3.5 py-2.5">
                  <div className="min-w-0 pe-2">
                    <div className="text-xs font-bold text-slate-200">
                      {isEn ? 'Auto Ball Cam at Kickoff' : 'تفعيل كاميرا الكرة تلقائياً عند البداية'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ autoBallCam: !settings.autoBallCam })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer whitespace-nowrap ${
                      settings.autoBallCam
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-[#090e1a] text-slate-300 border-white/15'
                    }`}
                  >
                    {settings.autoBallCam ? (isEn ? 'On' : 'مفعّل') : isEn ? 'Off' : 'متوقف'}
                  </button>
                </div>
              </div>
            </>
          )}

          {/* TAB 3: GRAPHICS & PERFORMANCE */}
          {settingsTab === 'graphics' && (
            <>
              <div>
                <div className="text-xs font-black text-slate-200 mb-2">
                  {isEn ? 'Graphics Quality & Performance (Instant)' : 'جودة الرسوميات والأداء (تطبيق فوري)'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {([
                    {
                      id: 'nokia',
                      label: isEn ? 'Ultra Performance (60 FPS)' : 'أداء فائق (حتى 60 FPS)',
                      desc: isEn
                        ? 'Engineered for lightweight devices with crisp visibility and smooth up to 60 FPS'
                        : 'مصمّم للأجهزة الاقتصادية مع إضاءة واضحة وسلاسة فورية تصل حتى 60 إطار بالثانية',
                    },
                    {
                      id: 'low',
                      label: isEn ? 'Fast (60 FPS)' : 'سريع (60 FPS)',
                      desc: isEn
                        ? 'Stable 60 FPS frame rate with crisp textures and lightweight shadows'
                        : 'أداء ثابت وسريع حتى 60 إطار مع خامات واضحة وظلال خفيفة',
                    },
                    {
                      id: 'medium',
                      label: isEn ? 'Balanced HD' : 'متوازن عالي الوضوح',
                      desc: isEn
                        ? 'Zero blurriness with crisp arena textures while maintaining smooth 60 FPS performance'
                        : 'وضوح وحدّة صورة عالية بدون تغبيش مع الحفاظ على سلاسة اللعب',
                    },
                    {
                      id: 'high',
                      label: isEn ? 'High (PBR + Reflections)' : 'جودة عالية (انعكاسات PBR)',
                      desc: isEn
                        ? 'Metallic car reflections, crisp shadows, and full stadium detail'
                        : 'لمعان هيكل السيارات وتفاصيل ملعب وظلال واضحة',
                    },
                    {
                      id: 'ultra',
                      label: isEn ? 'Cinema Ultra (4K)' : 'سينمائي فائق (ألترا 4K)',
                      desc: isEn
                        ? '4096px turf, 2048px ball detail, max anisotropy, and 2048px HDR shadows'
                        : 'عشب بدقة 4096px وكرة فائقة الوضوح وأعلى جودة تنعيم وظلال',
                    },
                  ] as Array<{ id: QualityPresetId; label: string; desc: string }>).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onUpdateSettings({ quality: q.id })}
                      className={`p-3 rounded-xl ${isEn ? 'text-left' : 'text-right'} border cursor-pointer transition-colors ${
                        settings.quality === q.id
                          ? 'bg-emerald-500/20 text-white border-emerald-400'
                          : q.id === 'nokia'
                            ? 'bg-[#0c1d18] text-emerald-200 border-emerald-500/35 hover:border-emerald-400'
                            : 'bg-[#111827] text-slate-200 border-white/10 hover:border-sky-400/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-black">{q.label}</span>
                        {settings.quality === q.id && (
                          <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black">
                            {isEn ? 'Active' : 'مفعّل'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">{q.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#111827] border border-white/10 px-3.5 py-3">
                <div>
                  <div className="text-xs font-bold text-slate-200">
                    {isEn ? 'Performance Overlay (FPS / Draw Calls)' : 'عرض الأداء (FPS / Draw Calls)'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isEn
                      ? 'Show FPS, draw calls, and frame time in the corner while playing'
                      : 'إظهار مؤشر الإطارات وعدد أوامر الرسم وزمن الإطار أثناء اللعب'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ showPerformanceStats: !settings.showPerformanceStats })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer whitespace-nowrap ${
                    settings.showPerformanceStats
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-[#090e1a] text-slate-300 border-white/15'
                  }`}
                >
                  <span>
                    {settings.showPerformanceStats ? (isEn ? 'Enabled' : 'مفعّل') : isEn ? 'Hidden' : 'مخفي'}
                  </span>
                </button>
              </div>
            </>
          )}

          {/* TAB 4: AUDIO MIXER */}
          {settingsTab === 'audio' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex items-center justify-between rounded-xl bg-[#111827] border border-white/10 px-3.5 py-2.5">
                  <span className="text-xs font-bold text-slate-200">
                    {isEn ? 'Master Sound Effects' : 'الأصوات والمؤثرات'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer whitespace-nowrap ${
                      settings.soundEnabled
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                        : 'bg-[#090e1a] text-slate-300 border-white/15'
                    }`}
                  >
                    {settings.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    <span>{settings.soundEnabled ? (isEn ? 'On' : 'مفعّل') : isEn ? 'Muted' : 'مكتوم'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-[#111827] border border-white/10 px-3.5 py-2.5">
                  <span className="text-xs font-bold text-slate-200">
                    {isEn ? 'Soundtrack Music' : 'الموسيقى التصويرية'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer whitespace-nowrap ${
                      settings.musicEnabled
                        ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                        : 'bg-[#090e1a] text-slate-300 border-white/15'
                    }`}
                  >
                    <Music className="w-3.5 h-3.5" />
                    <span>{settings.musicEnabled ? (isEn ? 'On' : 'مفعّلة') : isEn ? 'Off' : 'متوقفة'}</span>
                  </button>
                </div>
              </div>

              {/* 4 Individual Channel Volume Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    key: 'sfxVolume' as const,
                    label: isEn ? 'SFX & Impacts Volume' : 'صوت التصادم والهدف والقفز',
                    value: settings.sfxVolume,
                    accent: 'accent-emerald-400',
                    color: 'text-emerald-300',
                  },
                  {
                    key: 'engineVolume' as const,
                    label: isEn ? 'Engine & Exhaust Volume' : 'صوت المحرك والعادم',
                    value: settings.engineVolume,
                    accent: 'accent-amber-400',
                    color: 'text-amber-300',
                  },
                  {
                    key: 'crowdVolume' as const,
                    label: isEn ? 'Stadium Crowd Volume' : 'صوت وتشجيع الجمهور',
                    value: settings.crowdVolume,
                    accent: 'accent-sky-400',
                    color: 'text-sky-300',
                  },
                  {
                    key: 'musicVolume' as const,
                    label: isEn ? 'Music Volume' : 'مستوى صوت الموسيقى',
                    value: settings.musicVolume,
                    accent: 'accent-cyan-400',
                    color: 'text-cyan-300',
                  },
                ].map((ch) => (
                  <div
                    key={ch.key}
                    className="rounded-xl bg-[#111827] border border-white/10 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-200">{ch.label}</span>
                      <span className={`font-mono-nums font-black ${ch.color}`}>
                        {Math.round(ch.value * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={ch.value}
                      onChange={(e) => onUpdateSettings({ [ch.key]: Number(e.target.value) })}
                      className={`w-full ${ch.accent} cursor-pointer`}
                    />
                  </div>
                ))}
              </div>

              {isMobilePlatform && (
                <div className="flex items-center justify-between rounded-xl bg-[#111827] border border-white/10 px-3.5 py-2.5">
                  <span className="text-xs font-bold text-slate-200">
                    {isEn ? 'Phone Vibration (Haptic Feedback)' : 'اهتزاز الهاتف (Haptic Feedback)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer whitespace-nowrap ${
                      settings.hapticsEnabled
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-[#090e1a] text-slate-300 border-white/15'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>{settings.hapticsEnabled ? (isEn ? 'On' : 'مفعّل') : isEn ? 'Off' : 'متوقف'}</span>
                  </button>
                </div>
              )}
            </>
          )}

          {/* TAB 5: CONTROLS & SENSITIVITY */}
          {settingsTab === 'controls' && (
            <>
              {/* Touch HUD section on Mobile / Touchscreens, plus Keyboard/Controller on PC */}
              {(isMobilePlatform || detectHardwareTouch()) && (
                <div className="rounded-xl bg-[#111827] border border-sky-400/30 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-black text-sky-200 flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-sky-400" />
                      <span>{isEn ? 'Touch Steering & HUD Layout' : 'نمط التحكم باللمس وأماكن الأزرار'}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {([
                      { id: 'analog', label: isEn ? 'Joystick (Analog)' : 'أنالوج (Joystick)' },
                      { id: 'arrows', label: isEn ? 'Buttons (Left / Right)' : 'أسهم يمين/يسار (Buttons)' },
                    ] as Array<{ id: MobileSteeringMode; label: string }>).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            mobileHud: { ...settings.mobileHud, steeringMode: m.id },
                          })
                        }
                        className={`min-w-0 py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold border cursor-pointer text-center leading-tight transition-colors ${
                          settings.mobileHud.steeringMode === m.id
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-[#090e1a] text-slate-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenHudEditor();
                    }}
                    className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Move className="w-4 h-4" />
                    <span>{isEn ? 'Open Touch HUD Position & Size Editor' : 'فتح محرر تخصيص أماكن وحجم أزرار اللمس'}</span>
                  </button>
                </div>
              )}

              {!isMobilePlatform && (
                <div className="rounded-xl bg-[#111827] border border-sky-400/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-sky-200 flex items-center gap-1.5">
                      <Keyboard className="w-4 h-4 text-sky-400" />
                      <span>{isEn ? 'PC Keyboard & PS4 / Xbox Controller Mapping' : 'تخصيص أزرار الكيبورد وقبضة PS4 / Xbox'}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {isEn
                        ? 'Rebind every driving, jump, boost, air-roll & ball-cam key or gamepad button'
                        : 'قم بتغيير كل أزرار الكيبورد أو تسجيل أزرار قبضة البلايستيشن والإكس بوكس بحرية'}
                    </p>
                  </div>
                  {onOpenControls && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenControls();
                      }}
                      className="px-3.5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Gamepad2 className="w-4 h-4" />
                      <span>{isEn ? 'Edit Key & Pad Bindings' : 'تخصيص الأزرار والقبضة'}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Sensitivity & Deadzone Sliders */}
              <div className="rounded-xl bg-[#0f172a]/90 border border-white/10 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-black text-slate-200 flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-amber-400" />
                    <span>{isEn ? 'Steering, Aerial & Gamepad Sensitivity' : 'حساسية التوجيه والطيران والقبضة'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetControlTuning}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#162033] hover:bg-[#1f2c44] border border-white/12 text-[10px] font-bold text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isEn ? 'Reset' : 'افتراضي'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-xl bg-[#090e1a] border border-white/10 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-300">{isEn ? 'Steering Sens.' : 'حساسية التوجيه'}</span>
                      <span className="font-mono-nums text-sky-300">{settings.steerSensitivity.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.05}
                      value={settings.steerSensitivity}
                      onChange={(e) => onUpdateSettings({ steerSensitivity: Number(e.target.value) })}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>

                  <div className="rounded-xl bg-[#090e1a] border border-white/10 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-300">{isEn ? 'Aerial Sens.' : 'حساسية الطيران'}</span>
                      <span className="font-mono-nums text-amber-300">{settings.aerialSensitivity.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.05}
                      value={settings.aerialSensitivity}
                      onChange={(e) => onUpdateSettings({ aerialSensitivity: Number(e.target.value) })}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <div className="rounded-xl bg-[#090e1a] border border-white/10 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-300">{isEn ? 'Stick Deadzone' : 'منطقة ميتة للعصا'}</span>
                      <span className="font-mono-nums text-emerald-300">{settings.gamepadDeadzone.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.02}
                      max={0.35}
                      step={0.01}
                      value={settings.gamepadDeadzone}
                      onChange={(e) => onUpdateSettings({ gamepadDeadzone: Number(e.target.value) })}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-[#090e1a] border border-white/10 px-3 py-2">
                  <div>
                    <div className="text-xs font-bold text-slate-200">
                      {isEn ? 'Invert Aerial Pitch' : 'عكس اتجاه إمالة الطيران بالجو'}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {isEn ? 'Swaps forward/back pitch while airborne' : 'يعكس رفع وخفض مقدمة السيارة أثناء التحليق'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ invertAirPitch: !settings.invertAirPitch })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer whitespace-nowrap ${
                      settings.invertAirPitch
                        ? 'bg-amber-500 text-slate-950 border-amber-300'
                        : 'bg-[#111827] text-slate-300 border-white/15'
                    }`}
                  >
                    {settings.invertAirPitch ? (isEn ? 'Inverted' : 'معكوس') : isEn ? 'Normal' : 'عادي'}
                  </button>
                </div>
              </div>
            </>
          )}

          {/* TAB 6: PUSH NOTIFICATIONS & OFFLINE ALERTS */}
          {settingsTab === 'notifications' && (
            <>
              <div className="rounded-xl bg-[#0f172a]/90 border border-sky-400/30 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-white flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-sky-400" />
                      <span>
                        {isEn
                          ? 'Real-Time & Background Push Notifications (FCM)'
                          : 'نظام الإشعارات الفورية وبالخلفية (FCM)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {isEn
                        ? 'Works even when the app is closed or phone is locked, plus offline smart reminders.'
                        : 'يعمل حتى عند إغلاق التطبيق أو قفل الشاشة، مع تذكيرات ذكية بدون إنترنت.'}
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                      notifPermState === 'granted'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/45'
                        : notifPermState === 'denied'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-400/45'
                          : 'bg-amber-500/20 text-amber-300 border-amber-400/45'
                    }`}
                  >
                    {notifPermState === 'granted'
                      ? isEn
                        ? 'Device Permission: Granted ✓'
                        : 'صلاحية الجهاز: مفعّلة ✓'
                      : notifPermState === 'denied'
                        ? isEn
                          ? 'Device Permission: Blocked'
                          : 'صلاحية الجهاز: محظورة'
                        : notifPermState === 'unsupported'
                          ? isEn
                            ? 'In-App / Offline Only'
                            : 'إشعارات داخل اللعبة والأوفلاين'
                          : isEn
                            ? 'Permission Needed'
                            : 'بانتظار التفعيل'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={notifBusy}
                    onClick={() => void handleEnableDeviceNotifications()}
                    className="flex-1 min-w-[180px] py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    {isEn ? 'Enable Device Push Alerts' : 'تفعيل إشعارات الهاتف والجهاز'}
                  </button>
                  <button
                    type="button"
                    disabled={notifBusy}
                    onClick={() => void handleSendTestNotification()}
                    className="py-2 px-3.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-60 border border-emerald-400/50 text-emerald-200 text-xs font-black cursor-pointer"
                  >
                    {isEn ? 'Send Test Alert' : 'إرسال إشعار تجريبي'}
                  </button>
                </div>

                {notifFeedback && (
                  <div
                    className={`rounded-xl px-3 py-2 text-[11px] font-bold border ${
                      notifFeedback.kind === 'ok'
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                    }`}
                  >
                    {notifFeedback.text}
                  </div>
                )}
              </div>

              {/* Master Switch */}
              <div className="flex items-center justify-between rounded-xl bg-[#111827] border border-white/10 px-3.5 py-3">
                <div>
                  <div className="text-xs font-black text-white">
                    {isEn ? 'Master Notifications Switch' : 'تفعيل جميع الإشعارات'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isEn
                      ? 'Disable to mute all background & in-app push alerts'
                      : 'عطّله لإيقاف جميع الإشعارات بالخلفية وداخل اللعبة'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateNotifPrefs({ enabled: !settings.notifications.enabled })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer whitespace-nowrap ${
                    settings.notifications.enabled
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-[#090e1a] text-slate-300 border-white/15'
                  }`}
                >
                  {settings.notifications.enabled ? (isEn ? 'Enabled' : 'مفعّل') : isEn ? 'Disabled' : 'معطّل'}
                </button>
              </div>

              {/* 6 Category Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      key: 'lobbyInvites' as const,
                      titleAr: 'دعوات اللعب والغرف',
                      titleEn: 'Friend Game & Lobby Invites',
                      descAr: 'تنبيه فوري عندما يدعوك صديق لمباراة أو يرسل طلب صداقة',
                      descEn: 'Instant alert when a friend invites you to play or adds you',
                    },
                    {
                      key: 'rewards' as const,
                      titleAr: 'المكافآت المستحقة',
                      titleEn: 'Claimable Rewards & Daily Streak',
                      descAr: 'تذكير عند جاهزية المكافأة اليومية أو مكافأة رتبة أو مهمة',
                      descEn: 'Reminder when daily streak, quest, or tier rewards are ready',
                    },
                    {
                      key: 'seasons' as const,
                      titleAr: 'تنبيهات المواسم التنافسية',
                      titleEn: 'Season Start & Ending Soon',
                      descAr: 'إعلان انطلاق موسم جديد أو اقتراب إغلاق الموسم الحالي',
                      descEn: 'Announcements for new Ranked seasons or season finale warnings',
                    },
                    {
                      key: 'events' as const,
                      titleAr: 'الأحداث والتحديات الجديدة',
                      titleEn: 'Live Events & Challenges',
                      descAr: 'بطولات نهاية الأسبوع والتحديات المحدودة والمضاعفات',
                      descEn: 'Weekend tournaments, limited-time quests & coin multipliers',
                    },
                    {
                      key: 'updates' as const,
                      titleAr: 'أخبار التحديثات المهمة',
                      titleEn: 'Important Game Updates',
                      descAr: 'إصدارات اللعبة الجديدة وتحسينات الأداء والميزات الكبرى',
                      descEn: 'Major version releases, optimizations & new arena features',
                    },
                    {
                      key: 'accountActivity' as const,
                      titleAr: 'نشاط الحساب والأمان',
                      titleEn: 'Account Security & Activity',
                      descAr: 'تسجيل الدخول من جهاز آخر، استرجاع الحساب، وترقية الرتبة',
                      descEn: 'Account recovery logins, friend acceptances & rank promotions',
                    },
                  ] as const
                ).map((item) => {
                  const active = settings.notifications.enabled && settings.notifications[item.key];
                  return (
                    <div
                      key={item.key}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                        settings.notifications.enabled
                          ? 'bg-[#111827] border-white/10'
                          : 'bg-[#0c1220] border-white/5 opacity-60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-100 truncate">
                          {isEn ? item.titleEn : item.titleAr}
                        </div>
                        <div className="text-[10px] text-slate-400 leading-snug mt-0.5">
                          {isEn ? item.descEn : item.descAr}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!settings.notifications.enabled}
                        onClick={() => updateNotifPrefs({ [item.key]: !settings.notifications[item.key] })}
                        className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-black border cursor-pointer disabled:cursor-not-allowed ${
                          active
                            ? 'bg-sky-500 text-slate-950 border-sky-300'
                            : 'bg-[#090e1a] text-slate-300 border-white/15'
                        }`}
                      >
                        {active ? (isEn ? 'On' : 'مفعّل') : isEn ? 'Off' : 'متوقف'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </ScrollSliderPanel>

        <button
          type="button"
          onClick={onClose}
          className="shrink-0 w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-black cursor-pointer"
        >
          {isEn ? 'Save & Close' : 'حفظ وإغلاق'}
        </button>
      </div>
    </div>
  );
}

export function MatchOverStatsModal({
  matchState,
  stats,
  coinsEarned,
  xpReport,
  rankedReport,
  myTeam,
  rematchStatus,
  lang = 'ar',
  onViewPodium,
  onVoteRematch,
  onRematch,
  onReturnToMenu,
}: {
  matchState: MatchState;
  stats: MatchStats;
  coinsEarned: number;
  xpReport?: {
    xpGained: number;
    leveledUp: boolean;
    level: number;
    xp: number;
    nextReq: number;
  } | null;
  rankedReport?: {
    isRanked: boolean;
    mmr: number;
    mmrDelta: number;
    tierId?: RankTierId;
    tierName: string;
    tierDivision: string;
    tierColor: string;
    streakBonus?: number;
    mvpBonus?: number;
    beginnerProtectionApplied?: boolean;
    isMvp?: boolean;
  } | null;
  myTeam?: 'blue' | 'orange' | null;
  rematchStatus?: { count: number; total: number; voted: boolean };
  lang?: LanguageId;
  onViewPodium?: () => void;
  onVoteRematch?: () => void;
  onRematch: (durationSec: number) => void;
  onReturnToMenu: () => void;
}) {
  const isEn = lang === 'en';
  const isGuest = matchState.lanRole === 'guest';
  const resolvedTeam =
    myTeam !== undefined ? myTeam : isGuest ? 'orange' : 'blue';
  const myTeamWon = resolvedTeam !== null && matchState.winner === resolvedTeam;
  const blueWon = matchState.winner === 'blue';
  const opponentLabel = matchState.isLanMatch
    ? isEn
      ? 'Orange Team'
      : 'الفريق البرتقالي'
    : matchState.gameMode === '2p'
      ? isEn
        ? 'Player 2'
        : 'اللاعب 2'
      : isEn
        ? 'Opponent (AI)'
        : 'الخصم (AI)';
  const p1Label = matchState.isLanMatch
    ? isEn
      ? 'Blue Team'
      : 'الفريق الأزرق'
    : matchState.gameMode === '2p'
      ? isEn
        ? 'Player 1'
        : 'اللاعب 1'
      : isEn
        ? 'You'
        : 'أنت';

  const topPlayer =
    stats.players && stats.players.length > 0
      ? [...stats.players].sort((a, b) => b.points - a.points)[0]
      : null;

  const statRows: Array<{ label: string; blue: number; orange: number }> = [
    { label: isEn ? 'Goals' : 'الأهداف', blue: stats.blueGoals, orange: stats.orangeGoals },
    { label: isEn ? 'Shots' : 'التسديدات', blue: stats.blueShots, orange: stats.orangeShots },
    { label: isEn ? 'Saves' : 'التصديات', blue: stats.blueSaves, orange: stats.orangeSaves },
    { label: isEn ? 'Demolitions (Demo)' : 'التفجيرات (Demo)', blue: stats.blueDemos, orange: stats.orangeDemos },
    { label: isEn ? 'Total Points' : 'مجموع النقاط', blue: stats.bluePoints, orange: stats.orangePoints },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060911]/82 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Post-Match Statistics' : 'إحصائيات نهاية المباراة'}
    >
      <div
        className={`relative w-full max-w-lg rounded-2xl border-2 p-3 sm:p-5 text-center shadow-2xl max-h-[calc(var(--vp-h,100dvh)-0.75rem)] smooth-scroll-panel ${
          blueWon ? 'bg-[#071628]/92 border-sky-400/80' : 'bg-[#241207]/92 border-orange-400/80'
        }`}
      >
        <div className="relative flex items-center justify-center mb-2 min-h-[2.25rem]">
          <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl border border-white/15 bg-white/5">
            <Trophy className={`h-5 w-5 sm:h-6 sm:w-6 ${blueWon ? 'text-sky-300' : 'text-orange-300'}`} />
          </div>
          {onViewPodium && (
            <button
              type="button"
              onClick={onViewPodium}
              className="absolute end-0 top-0 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              {isEn ? 'Watch Podium' : 'مشاهدة المنصة'}
            </button>
          )}
        </div>

        <h2 className={`text-[clamp(1.15rem,3.5vw,1.875rem)] font-black mb-1 ${blueWon ? 'text-sky-200' : 'text-orange-200'}`}>
          {matchState.isLanMatch
            ? resolvedTeam === null
              ? blueWon
                ? isEn
                  ? 'Blue Team Wins!'
                  : 'فاز الفريق الأزرق!'
                : isEn
                  ? 'Orange Team Wins!'
                  : 'فاز الفريق البرتقالي!'
              : myTeamWon
                ? isEn
                  ? 'Victory!'
                  : 'انتصار مستحق!'
                : isEn
                  ? 'Match Over — Opponent Won'
                  : 'انتهت المباراة — فاز الخصم'
            : matchState.gameMode === '2p'
              ? blueWon
                ? isEn
                  ? 'Player 1 Wins!'
                  : 'فاز اللاعب 1!'
                : isEn
                  ? 'Player 2 Wins!'
                  : 'فاز اللاعب 2!'
              : blueWon
                ? isEn
                  ? 'Victory!'
                  : 'انتصار مستحق!'
                : isEn
                  ? 'Match Over — Opponent Won'
                  : 'انتهت المباراة — فاز الخصم'}
        </h2>
        <p className="text-xs text-slate-300 mb-3">
          {matchState.overtimeElapsedSec > 0
            ? isEn
              ? 'Decided by Golden Goal in Overtime'
              : 'حُسمت بالهدف الذهبي في الوقت الإضافي'
            : isEn
              ? 'Match Statistics Report'
              : 'تقرير إحصائيات المباراة'}
        </p>

        {coinsEarned > 0 && (
          <div className="mb-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/55 text-xs font-black text-amber-300 font-mono-nums">
            <Coins className="w-4 h-4" />
            <span>
              {isEn
                ? `You earned +${coinsEarned} Gold Coins!`
                : `ربحت +${coinsEarned} عملة ذهبية من هذه المباراة!`}
            </span>
          </div>
        )}

        {rankedReport && (
          <div className="mb-3 rounded-xl bg-[#0a1324] border border-amber-400/45 px-3.5 py-2.5 space-y-1.5 text-xs font-black">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RankBadge tierId={rankedReport.tierId ?? 'iron'} size="sm" showGlow />
                <span style={{ color: rankedReport.tierColor }}>
                  {rankedReport.isRanked
                    ? isEn
                      ? `Ranked · ${rankedReport.tierName} ${rankedReport.tierDivision}`
                      : `المصنّف · ${rankedReport.tierName} ${rankedReport.tierDivision}`
                    : `${rankedReport.tierName} ${rankedReport.tierDivision}`}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono-nums">
                <span className="text-white">{rankedReport.mmr} MMR</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[11px] font-black ${
                    rankedReport.mmrDelta >= 0
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                  }`}
                >
                  {rankedReport.mmrDelta >= 0 ? `+${rankedReport.mmrDelta}` : rankedReport.mmrDelta}
                </span>
              </div>
            </div>
            {(Boolean(rankedReport.streakBonus) ||
              Boolean(rankedReport.mvpBonus) ||
              rankedReport.beginnerProtectionApplied) && (
              <div className="flex flex-wrap items-center justify-end gap-1.5 text-[10px] font-bold">
                {Boolean(rankedReport.streakBonus) && (
                  <span className="px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-400/35 text-orange-200 font-mono-nums">
                    {isEn
                      ? `Win Streak +${rankedReport.streakBonus}`
                      : `سلسلة فوز +${rankedReport.streakBonus}`}
                  </span>
                )}
                {Boolean(rankedReport.mvpBonus) && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-amber-200 font-mono-nums">
                    {isEn ? `MVP +${rankedReport.mvpBonus}` : `نجم المباراة +${rankedReport.mvpBonus}`}
                  </span>
                )}
                {rankedReport.beginnerProtectionApplied && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/35 text-sky-200">
                    {isEn ? 'Beginner Shield Protected' : 'حماية المبتدئين مفعّلة'}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {xpReport && (
          <div className={`mb-4 rounded-xl bg-[#09121e] border border-sky-400/35 px-4 py-2.5 ${isEn ? 'text-left' : 'text-right'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black mb-1.5">
              <span className="text-sky-300 flex items-center gap-1.5">
                <Award className="w-4 h-4" />
                <span>
                  {isEn
                    ? `+${xpReport.xpGained} XP · Current Level ${xpReport.level}`
                    : `+${xpReport.xpGained} XP · المستوى الحالي ${xpReport.level}`}
                </span>
              </span>
              {xpReport.leveledUp && (
                <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[11px] font-black">
                  {isEn ? 'New Level Up!' : 'ترقية مستوى جديدة!'}
                </span>
              )}
            </div>
            <div className="h-2 rounded-full bg-black/60 border border-white/10 overflow-hidden">
              <div
                className="h-full bg-sky-400"
                style={{
                  width: `${
                    xpReport.level >= MAX_ACCOUNT_LEVEL || xpReport.nextReq <= 0
                      ? 100
                      : Math.min(100, Math.round((xpReport.xp / xpReport.nextReq) * 100))
                  }%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Score Summary */}
        <div className="mb-4 flex items-center justify-center gap-6 rounded-xl bg-[#0b101a] border border-white/10 px-5 py-3">
          <div className="flex flex-col items-center">
            <span className="text-xs font-bold text-sky-400">{p1Label}</span>
            <span className="font-mono-nums text-3xl font-black text-white">{matchState.blueScore}</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-lg font-bold text-slate-500">—</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-[11px] font-extrabold text-amber-300 whitespace-nowrap">
              <Award className="w-3.5 h-3.5" />
              <span>MVP: {topPlayer ? topPlayer.name : stats.mvp === 'blue' ? p1Label : opponentLabel}</span>
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs font-bold text-orange-400">{opponentLabel}</span>
            <span className="font-mono-nums text-3xl font-black text-white">{matchState.orangeScore}</span>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="mb-4 rounded-xl bg-[#0a0f18] border border-white/10 divide-y divide-white/8 text-xs">
          {statRows.map((row) => (
            <div key={row.label} className="grid grid-cols-3 items-center px-4 py-2">
              <span className={`font-mono-nums ${isEn ? 'text-left' : 'text-right'} font-extrabold text-sky-300 text-sm`}>
                {row.blue}
              </span>
              <span className="text-slate-300 font-semibold">{row.label}</span>
              <span className={`font-mono-nums ${isEn ? 'text-right' : 'text-left'} font-extrabold text-orange-300 text-sm`}>
                {row.orange}
              </span>
            </div>
          ))}
        </div>

        {/* Per-Player Leaderboard */}
        {stats.players && stats.players.length > 0 && (
          <div className="mb-4 rounded-xl bg-[#090e17] border border-white/10 overflow-x-auto text-[11px]">
            <div className="min-w-[330px]">
              <div className="grid grid-cols-7 px-2.5 sm:px-3 py-1.5 bg-white/5 font-bold text-slate-400">
                <span className={`col-span-2 ${isEn ? 'text-left' : 'text-right'}`}>
                  {isEn ? 'Player' : 'اللاعب'}
                </span>
                <span>{isEn ? 'Goal' : 'هدف'}</span>
                <span>{isEn ? 'Assist' : 'أسيست'}</span>
                <span>{isEn ? 'Shot' : 'تسديد'}</span>
                <span>{isEn ? 'Save' : 'تصدي'}</span>
                <span>{isEn ? 'Pts' : 'نقاط'}</span>
              </div>
              <div className="divide-y divide-white/6">
                {stats.players.map((p) => (
                  <div key={p.slotIndex} className="grid grid-cols-7 items-center px-2.5 sm:px-3 py-1.5">
                    <span
                      className={`col-span-2 ${isEn ? 'text-left' : 'text-right'} font-extrabold truncate ${
                        p.team === 'blue' ? 'text-sky-300' : 'text-orange-300'
                      }`}
                    >
                      {p.name}
                    </span>
                    <span className="font-mono-nums font-bold text-white">{p.goals}</span>
                    <span className="font-mono-nums font-bold text-sky-300">{p.assists ?? 0}</span>
                    <span className="font-mono-nums text-slate-300">{p.shots}</span>
                    <span className="font-mono-nums text-slate-300">{p.saves}</span>
                    <span className="font-mono-nums font-black text-amber-300">{p.points}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {matchState.isLanMatch && onVoteRematch && (
            <button
              type="button"
              disabled={Boolean(rematchStatus?.voted)}
              onClick={onVoteRematch}
              className={`flex-1 min-w-[140px] px-4 py-2.5 rounded-lg text-sm font-black cursor-pointer whitespace-nowrap ${
                rematchStatus?.voted
                  ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 cursor-default'
                  : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
              }`}
            >
              {rematchStatus?.voted
                ? isEn
                  ? `Voted (${rematchStatus.count}/${rematchStatus.total})`
                  : `تم التصويت (${rematchStatus.count}/${rematchStatus.total})`
                : isEn
                  ? `Vote Next Match (${rematchStatus?.count ?? 0}/${rematchStatus?.total ?? 1})`
                  : `تصويت للمباراة الثانية (${rematchStatus?.count ?? 0}/${rematchStatus?.total ?? 1})`}
            </button>
          )}
          {!isGuest && (
            <button
              type="button"
              data-gp-default="1"
              onClick={() => onRematch(matchState.durationSec)}
              className="flex-1 min-w-[130px] px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black cursor-pointer whitespace-nowrap"
            >
              {matchState.isLanMatch
                ? isEn
                  ? 'Start Next Match (Host)'
                  : 'بدء المباراة الثانية (المضيف)'
                : isEn
                  ? 'Next Match'
                  : 'المباراة الثانية'}
            </button>
          )}
          <button
            type="button"
            data-gp-default={isGuest ? '1' : undefined}
            onClick={onReturnToMenu}
            className="flex-1 min-w-[130px] px-4 py-2.5 rounded-lg bg-[#182235] hover:bg-[#22304a] border border-white/15 text-slate-100 text-sm font-bold cursor-pointer whitespace-nowrap"
          >
            {isEn ? 'Main Menu' : 'القائمة الرئيسية'}
          </button>
        </div>
      </div>
    </div>
  );
}
