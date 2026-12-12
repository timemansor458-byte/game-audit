import { Capacitor } from '@capacitor/core';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Camera,
  Check,
  ChevronLeft,
  Coins,
  Copy,
  Crosshair,
  Eye,
  Film,
  MessageSquare,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { FriendsDrawer } from './components/FriendsDrawer';
import { GuidedTourOverlay, SkipTutorialConfirmModal } from './components/GuidedTourOverlay';
import { LanMultiplayerModal } from './components/LanMultiplayerModal';
import {
  LiveOpsModal,
  QuickMatchUiState,
  UnifiedLeaderboardRow,
} from './components/LiveOpsModal';
import {
  ControlsModal,
  GarageModal,
  LoadingOverlay,
  MainMenuModal,
  MatchOverStatsModal,
  PauseModal,
  SettingsModal,
  type SettingsTabId,
} from './components/MenuModals';
import { NotificationBanner, UpdateNewsModal } from './components/NotificationBanner';
import { MobileHudEditorModal, MobileTouchOverlay } from './components/MobileControls';
import { PlatformPromptModal } from './components/PlatformPromptModal';
import { PlayerNameModal } from './components/PlayerNameModal';
import { ProfileScreen } from './components/ProfileScreen';
import { RankedScreen } from './components/RankedScreen';
import { RedeemAlertModal, RedeemModal } from './components/RedeemModal';
import { RegularMenusGuideModal } from './components/RegularMenusGuideModal';
import {
  QuickChatFeed,
  QuickChatPicker,
  ScoreboardModal,
} from './components/ScoreboardOverlay';
import { StartSplashScreen } from './components/StartSplashScreen';
import { TeamSelectModal } from './components/TeamSelectModal';
import { StadiumAudio } from './stadium/audio';
import {
  triggerDemolitionVibration,
  triggerGoalVibration,
  triggerImpactHaptic,
} from './stadium/haptics';
import {
  clearNotificationStateForPlayer,
  enqueueUniqueNotification,
  evaluateSmartGameNotifications,
  fetchAndEnqueueServerInbox,
  initNotificationEngine,
  syncNotificationTokenAndPrefs,
  unregisterDeviceNotifications,
} from './stadium/notifications';
import type { AppNotificationPayload, NotificationRoute } from './stadium/notificationTypes';
import { LanMultiplayerClient } from './stadium/multiplayer';
import {
  checkAppForceUpdateOnce,
  CloudAuthUser,
  CloudQuickMatchTicket,
  CURRENT_APP_VERSION,
  fetchCloudLeaderboard,
  heartbeatCloudMatchmakingQueue,
  joinCloudMatchmakingQueue,
  leaveCloudMatchmakingQueue,
  loadCloudProgression,
  OFFICIAL_HOSTED_WEB_URL,
  saveCloudProgression,
  subscribeAppForceUpdate,
  subscribeCloudMatchmakingPeers,
  syncCloudLeaderboardEntry,
} from './stadium/firebaseClient';
import {
  applyLiveMatchProgress,
  applyMatchToLiveOps,
  buildCloudSavePayload,
  claimDailyLoginReward,
  claimDailyQuest,
  claimSeasonTierReward,
  clearLiveOpsStorage,
  countClaimableLiveOpsRewards,
  createDefaultLiveOpsState,
  getRankTierInfo,
  LiveOpsState,
  loadLiveOpsState,
  mergeCloudPayloadIntoLocal,
  saveLiveOpsState,
  STARTING_MMR,
  type RankTierId,
} from './stadium/liveOps';
import { getRequiredPlayersForMode } from './stadium/rankedSystem';
import { loadAndRenderCarThumbnails } from './stadium/carThumbnails';
import { buildApiUrl } from './stadium/serverEndpoint';
import {
  AccountProfile,
  awardMatchXp,
  clearProgressionStorage,
  getDefaultProfile,
  getOrCreateNumericPlayerId,
  getOrCreatePlayerId,
  getStorePackageByReward,
  getXpRequiredForLevel,
  loadAccountProfile,
  MAX_ACCOUNT_LEVEL,
  normalizeNumericPlayerId,
  registerOnCodeRedeemedHandler,
  saveAccountProfile,
  setPersistedNumericPlayerId,
} from './stadium/progression';
import {
  clearAllLocalSocialSnapshots,
  FirebaseSocialService,
  FriendActionResult,
  FriendRequestEntry,
  LobbyInviteEntry,
  OnlineServerPlayer,
  OutgoingFriendRequestEntry,
  SocialPlayerProfile,
} from './stadium/socialFirebase';
import {
  applyCarSwitchCustomization,
  CAR_CATALOG,
  clearPersistedSettingsStorage,
  DEFAULT_PLAYER_NAME,
  detectDefaultQuality,
  formatKeyCodeLabel,
  getCarCatalogItem,
  getDefaultSettings,
  GOAL_EXPLOSION_META,
  loadPersistedSettings,
  NAME_CHANGE_COIN_COST,
  PersistedGameSettings,
  savePersistedSettings,
  syncDecalMapWithCustomization,
} from './stadium/settings';
import {
  buildSkippedTourState,
  clearTourProgressStorage,
  getDefaultTourState,
  isRegularMenusGuideDone,
  loadProgressiveTourState,
  markRegularMenusGuideDone,
  PHASE_1_COMPLETION_COIN_BONUS,
  PHASE_2_AUTO_TRIGGER_COINS,
  PHASE_2_MIN_COINS_BUDGET,
  ProgressiveTourState,
  ProgressiveTourStepId,
  REGULAR_MENUS_TOUR_ORDER,
  RegularMenusTourStepId,
  saveProgressiveTourState,
  TOUR_VISIBLE_ORDER,
} from './stadium/tourProgress';
import { useGamepadMenuNav } from './stadium/gamepadMenuNav';
import { mountStadiumScene } from './stadium/StadiumScene';
import {
  CameraPresetId,
  CarCustomization,
  CarHudState,
  CarModelId,
  DevicePlatform,
  DifficultyId,
  DualCarHudState,
  GamepadBindings,
  GoalExplosionId,
  KeyBindings,
  KickoffStep,
  LanguageId,
  LanRoomInfo,
  LanSlotInfo,
  LanTeamChoice,
  LoadingProgressState,
  LobbyMemberInfo,
  LobbyOverlayScreenPos,
  MatchEventBanner,
  MatchSizeId,
  MatchState,
  MatchStats,
  MobileHudConfig,
  OnboardingStepInfo,
  PerfStats,
  QuickChatMessage,
  ReplayAngleId,
  ReplayHudState,
  SlotIndex,
  StadiumController,
  UnlockedPartsState,
} from './stadium/types';

const REPLAY_ANGLE_LABELS: Record<ReplayAngleId, string> = {
  scorer: 'كاميرا المسجّل السينمائية',
  broadcast: 'تتبع الكرة الديناميكي',
  goalpost: 'دخول الكرة للمرمى · عرض بطيء',
};

const REPLAY_ANGLE_LABELS_EN: Record<ReplayAngleId, string> = {
  scorer: 'Scorer Cinematic Cam',
  broadcast: 'Dynamic Ball Tracking',
  goalpost: 'Goal Line · Slow Motion',
};

const GOAL_EXPLOSION_LABELS_EN: Record<GoalExplosionId, string> = {
  classic: 'Classic Blast',
  lightning: 'Lightning Strike',
  singularity: 'Singularity Void',
  golden_wave: 'Golden Wave',
  dragon_nova: 'Dragon Nova',
  sky_squadron: 'Sky Squadron',
  phoenix_nova: 'Phoenix Nova',
  galaxy_vortex: 'Galaxy Vortex',
  cyber_pulse: 'Cyber Pulse',
  frost_shatter: 'Frost Shatter',
};

const GOAL_BLAST_THEMES: Record<
  GoalExplosionId,
  {
    core: string;
    mid: string;
    edge: string;
    ring: string;
    flare: string;
    rays: string;
    badgeCls: string;
  }
> = {
  classic: {
    core: 'rgba(255, 255, 255, 0.92)',
    mid: 'rgba(56, 189, 248, 0.58)',
    edge: 'rgba(249, 115, 22, 0.42)',
    ring: 'rgba(125, 211, 252, 0.95)',
    flare: 'rgba(224, 242, 254, 0.92)',
    rays: 'rgba(186, 230, 253, 0.42)',
    badgeCls: 'bg-sky-500/25 border-sky-300/70 text-sky-100',
  },
  lightning: {
    core: 'rgba(235, 252, 255, 0.98)',
    mid: 'rgba(34, 211, 238, 0.68)',
    edge: 'rgba(37, 99, 235, 0.52)',
    ring: 'rgba(103, 232, 249, 0.98)',
    flare: 'rgba(165, 243, 252, 0.96)',
    rays: 'rgba(103, 232, 249, 0.54)',
    badgeCls: 'bg-cyan-500/25 border-cyan-300/80 text-cyan-100',
  },
  singularity: {
    core: 'rgba(245, 225, 255, 0.94)',
    mid: 'rgba(168, 85, 247, 0.72)',
    edge: 'rgba(59, 7, 100, 0.68)',
    ring: 'rgba(216, 180, 254, 0.98)',
    flare: 'rgba(233, 213, 255, 0.92)',
    rays: 'rgba(192, 132, 252, 0.48)',
    badgeCls: 'bg-purple-500/30 border-purple-300/80 text-purple-100',
  },
  golden_wave: {
    core: 'rgba(255, 251, 220, 0.98)',
    mid: 'rgba(250, 204, 21, 0.68)',
    edge: 'rgba(217, 119, 6, 0.48)',
    ring: 'rgba(253, 224, 71, 0.98)',
    flare: 'rgba(254, 240, 138, 0.96)',
    rays: 'rgba(253, 224, 71, 0.52)',
    badgeCls: 'bg-amber-500/30 border-amber-300/85 text-amber-100',
  },
  dragon_nova: {
    core: 'rgba(255, 245, 220, 0.98)',
    mid: 'rgba(249, 115, 22, 0.74)',
    edge: 'rgba(220, 38, 38, 0.58)',
    ring: 'rgba(251, 146, 60, 0.98)',
    flare: 'rgba(254, 215, 170, 0.95)',
    rays: 'rgba(251, 146, 60, 0.54)',
    badgeCls: 'bg-orange-500/30 border-amber-300/85 text-amber-100',
  },
  sky_squadron: {
    core: 'rgba(255, 244, 250, 0.98)',
    mid: 'rgba(236, 72, 153, 0.68)',
    edge: 'rgba(56, 189, 248, 0.54)',
    ring: 'rgba(251, 191, 36, 0.96)',
    flare: 'rgba(244, 114, 182, 0.95)',
    rays: 'rgba(125, 211, 252, 0.52)',
    badgeCls: 'bg-pink-500/30 border-pink-300/85 text-pink-100',
  },
  phoenix_nova: {
    core: 'rgba(255, 248, 220, 0.98)',
    mid: 'rgba(255, 85, 0, 0.74)',
    edge: 'rgba(220, 38, 38, 0.56)',
    ring: 'rgba(250, 204, 21, 0.98)',
    flare: 'rgba(254, 240, 138, 0.95)',
    rays: 'rgba(251, 146, 60, 0.56)',
    badgeCls: 'bg-orange-500/30 border-yellow-300/85 text-yellow-100',
  },
  galaxy_vortex: {
    core: 'rgba(240, 248, 255, 0.98)',
    mid: 'rgba(139, 92, 246, 0.72)',
    edge: 'rgba(244, 114, 182, 0.54)',
    ring: 'rgba(192, 132, 252, 0.98)',
    flare: 'rgba(244, 114, 182, 0.94)',
    rays: 'rgba(56, 189, 248, 0.50)',
    badgeCls: 'bg-violet-500/30 border-fuchsia-300/85 text-fuchsia-100',
  },
  cyber_pulse: {
    core: 'rgba(235, 255, 252, 0.98)',
    mid: 'rgba(0, 245, 212, 0.68)',
    edge: 'rgba(247, 37, 133, 0.54)',
    ring: 'rgba(0, 245, 212, 0.98)',
    flare: 'rgba(247, 37, 133, 0.94)',
    rays: 'rgba(45, 212, 191, 0.54)',
    badgeCls: 'bg-teal-500/30 border-teal-300/85 text-teal-100',
  },
  frost_shatter: {
    core: 'rgba(255, 255, 255, 0.98)',
    mid: 'rgba(56, 189, 248, 0.70)',
    edge: 'rgba(14, 165, 233, 0.50)',
    ring: 'rgba(186, 230, 253, 0.98)',
    flare: 'rgba(224, 242, 254, 0.96)',
    rays: 'rgba(125, 211, 252, 0.54)',
    badgeCls: 'bg-sky-400/30 border-cyan-200/85 text-cyan-50',
  },
};

function formatMatchClock(state: MatchState): string {
  if (state.phase === 'overtime') {
    const tot = Math.floor(state.overtimeElapsedSec);
    const mins = Math.floor(tot / 60);
    const secs = tot % 60;
    return `+${mins}:${secs.toString().padStart(2, '0')}`;
  }
  const rem = Math.max(0, Math.ceil(state.timeRemainingSec - 1e-5));
  const mins = Math.floor(rem / 60);
  const secs = rem % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const DEFAULT_CAR_HUD: CarHudState = {
  speedKmh: 0,
  braking: false,
  drifting: false,
  reversing: false,
  headlightsOn: true,
  boost: 33,
  boosting: false,
  supersonic: false,
  airborne: false,
  flipping: false,
  demolished: false,
  respawnSec: 0,
};

const BoostGauge = memo(function BoostGauge({
  hud,
  boostKeyLabel,
  accent,
  label,
  lang = 'ar',
}: {
  hud: CarHudState;
  boostKeyLabel: string;
  accent: 'blue' | 'orange';
  label?: string;
  lang?: LanguageId;
}) {
  const isEn = lang === 'en';
  const arcRef = useRef<SVGCircleElement | null>(null);
  const numRef = useRef<HTMLSpanElement | null>(null);
  const targetRef = useRef<number>(Math.max(0, Math.min(100, hud.boost)));
  const dispRef = useRef<number>(Math.max(0, Math.min(100, hud.boost)));
  const boostingRef = useRef<boolean>(false);
  const rafRef = useRef<number>(0);
  const lastTsRef = useRef<number>(0);
  targetRef.current = Math.max(0, Math.min(100, hud.boost));
  boostingRef.current = Boolean(hud.boosting) && targetRef.current > 0;

  const paintDom = useCallback((val: number) => {
    const circ = 263.89;
    const clamped = Math.max(0, Math.min(100, val));
    if (arcRef.current) {
      arcRef.current.style.strokeDashoffset = (circ * (1 - clamped / 100)).toFixed(2);
    }
    if (numRef.current) {
      const txt = String(Math.round(clamped));
      if (numRef.current.textContent !== txt) numRef.current.textContent = txt;
    }
  }, []);

  const ensureLoop = useCallback(() => {
    if (rafRef.current) return;
    lastTsRef.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTsRef.current) / 1000));
      lastTsRef.current = now;
      const target = targetRef.current;
      let cur = dispRef.current;
      const diff = target - cur;
      if (Math.abs(diff) >= 3.5 || target <= 0.1 || target >= 99.9 || Math.abs(diff) <= 0.15) {
        cur = target;
      } else {
        cur += diff * (1 - Math.exp(-55 * dt));
      }
      dispRef.current = cur;
      paintDom(cur);
      if (Math.abs(targetRef.current - cur) > 0.15) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = 0;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [paintDom]);

  useEffect(() => {
    paintDom(dispRef.current);
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [paintDom]);

  useEffect(() => {
    ensureLoop();
  }, [hud.boost, hud.boosting, ensureLoop]);

  return (
    <div
      className={`relative w-[clamp(4rem,calc(var(--vp-h,100dvh)*0.14),5.75rem)] h-[clamp(4rem,calc(var(--vp-h,100dvh)*0.14),5.75rem)] rounded-full flex items-center justify-center border-2 will-change-transform ${
        hud.supersonic
          ? 'bg-[#091c2b]/95 border-cyan-300'
          : hud.boosting
            ? 'bg-[#2a1204]/95 border-amber-400'
            : accent === 'orange'
              ? 'bg-[#1c1008]/92 border-orange-400/45'
              : 'bg-[#0b0f17]/92 border-white/20'
      }`}
    >
      <svg className="w-full h-full -rotate-90 p-1.5" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id={`rlDeskBoost-${accent}`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={accent === 'orange' ? '#ea580c' : '#d97706'} />
            <stop offset="55%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#fef08a" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="9" />
        <circle
          ref={arcRef}
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke={
            hud.boosting
              ? '#ff7a00'
              : hud.boost > 0
                ? `url(#rlDeskBoost-${accent})`
                : '#475569'
          }
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={263.89}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        {label && (
          <span className="text-[9px] font-black text-slate-300 mb-0.5">{label}</span>
        )}
        <span
          ref={numRef}
          suppressHydrationWarning
          className={`font-mono-nums text-xl sm:text-2xl font-extrabold ${
            hud.boosting ? 'text-amber-300' : 'text-white'
          }`}
        />
        <span className="text-[10px] font-bold text-amber-400/90 mt-0.5">
          {hud.boosting ? (isEn ? 'BOOST!' : 'نيترو!') : boostKeyLabel}
        </span>
      </div>
    </div>
  );
});

const PerfStatsBadge = memo(function PerfStatsBadge({ stats }: { stats: PerfStats }) {
  return (
    <div
      dir="ltr"
      className="pointer-events-none fixed top-[max(0.5rem,env(safe-area-inset-top))] left-[max(0.625rem,env(safe-area-inset-left))] z-30 px-2.5 py-1 rounded-lg bg-[#0b0f17]/90 border border-white/15 text-[11px] font-mono-nums font-bold text-slate-200 flex items-center gap-2 hud-scale-tl"
    >
      <span className="text-emerald-400">{stats.fps} FPS</span>
      <span className="text-slate-500">|</span>
      <span className="text-sky-300">{stats.drawCalls} DC</span>
      <span className="text-slate-500">|</span>
      <span className="text-amber-300">{stats.frameMs.toFixed(1)} ms</span>
    </div>
  );
});

const TopScoreboardHeader = memo(function TopScoreboardHeader({
  lang = 'ar',
  matchState,
  blueTeamLabel,
  orangeTeamLabel,
  lanPingMs,
  roomCode,
  copiedHudCode,
  coins,
  soundEnabled,
  hasPerfBadge = false,
  onCopyRoomCode,
  onResetFreeplayBall,
  onToggleQuickChat,
  onOpenTeamSelect,
  onToggleScoreboard,
  onToggleSound,
  onTogglePause,
}: {
  lang?: LanguageId;
  matchState: MatchState;
  blueTeamLabel: string;
  orangeTeamLabel: string;
  lanPingMs: number;
  roomCode?: string;
  copiedHudCode: boolean;
  coins: number;
  soundEnabled: boolean;
  hasPerfBadge?: boolean;
  onCopyRoomCode: () => void;
  onResetFreeplayBall: () => void;
  onToggleQuickChat: () => void;
  onOpenTeamSelect: () => void;
  onToggleScoreboard: () => void;
  onToggleSound: () => void;
  onTogglePause: () => void;
}) {
  const isEn = lang === 'en';
  return (
    <>
      {/* Top-Left Info Chips: LAN Ping, Room Code & Coins */}
      <div
        className={`pointer-events-none fixed left-[max(0.625rem,env(safe-area-inset-left))] z-10 flex items-center gap-1.5 hud-scale-tl ${
          hasPerfBadge
            ? 'top-[max(2.25rem,calc(env(safe-area-inset-top)+2rem))] sm:top-[max(2.5rem,calc(env(safe-area-inset-top)+2.15rem))]'
            : 'top-[max(0.45rem,env(safe-area-inset-top))]'
        } ${matchState.isLanMatch ? 'flex' : 'hidden md:flex'}`}
      >
        <div className="pointer-events-auto flex items-center gap-1.5">
          {matchState.isLanMatch && (
            <>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0b0f17]/90 border border-sky-400/35 text-[11px] font-mono-nums font-bold text-sky-300 whitespace-nowrap">
                <Wifi className="w-3 h-3" />
                <span>{lanPingMs > 0 ? `${lanPingMs}ms` : 'LAN'}</span>
              </span>
              {roomCode && (
                <button
                  type="button"
                  onClick={onCopyRoomCode}
                  title={isEn ? 'Copy Room Code' : 'نسخ مفتاح الغرفة'}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0b0f17]/92 hover:bg-[#131d2e] border border-amber-400/50 text-[11px] font-mono-nums font-black text-amber-300 cursor-pointer whitespace-nowrap"
                >
                  {copiedHudCode ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span dir="ltr">#{roomCode}</span>
                </button>
              )}
            </>
          )}
          <span className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0b0f17]/90 border border-amber-400/35 text-[11px] font-mono-nums font-bold text-amber-300 whitespace-nowrap">
            <Coins className="w-3 h-3" />
            <span>{coins}</span>
          </span>
        </div>
      </div>

      {/* Dead-Center Live Scoreboard + Match Clock */}
      <header className="pointer-events-none fixed top-[max(0.35rem,env(safe-area-inset-top))] left-1/2 hud-scale-tc z-10 flex justify-center">
        <div
          className="pointer-events-auto flex items-center gap-1.5 sm:gap-3 px-2.5 sm:px-4 py-0.5 sm:py-1.5 rounded-xl bg-[#0b0f17]/94 border border-white/15 text-[clamp(0.72rem,1.8vw,0.875rem)] font-bold"
          aria-label={isEn ? 'Score and timer' : 'النتيجة والمؤقت'}
        >
          <span className="text-sky-400 whitespace-nowrap">{blueTeamLabel}</span>
          <span className="font-mono-nums text-white text-[clamp(0.95rem,2.4vw,1.125rem)] font-black min-w-[1ch] text-center">
            {matchState.blueScore}
          </span>

          <span
            className={`font-mono-nums px-2 sm:px-2.5 py-0.5 rounded-lg text-[clamp(0.7rem,1.7vw,0.875rem)] font-extrabold border whitespace-nowrap ${
              matchState.gameMode === 'freeplay'
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                : matchState.phase === 'overtime'
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                  : matchState.zeroSecondActive ||
                      (matchState.phase === 'playing' && matchState.timeRemainingSec <= 10)
                    ? 'bg-red-500/20 border-red-400/60 text-red-300'
                    : 'bg-[#131a26] border-white/12 text-slate-100'
            }`}
          >
            {matchState.gameMode === 'freeplay'
              ? isEn
                ? 'Freeplay'
                : 'تدريب حر'
              : matchState.phase === 'overtime'
                ? `${isEn ? 'OT' : 'إضافي'} ${formatMatchClock(matchState)}`
                : matchState.phase === 'ended'
                  ? isEn
                    ? 'Ended'
                    : 'انتهت'
                  : formatMatchClock(matchState)}
          </span>

          {matchState.gameMode !== 'freeplay' && (
            <>
              <span className="font-mono-nums text-white text-[clamp(0.95rem,2.4vw,1.125rem)] font-black min-w-[1ch] text-center">
                {matchState.orangeScore}
              </span>
              <span className="text-orange-400 whitespace-nowrap">{orangeTeamLabel}</span>
            </>
          )}
        </div>
      </header>

      {/* Top-Right Match Controls */}
      <div className="pointer-events-none fixed top-[max(0.35rem,env(safe-area-inset-top))] right-[max(0.625rem,env(safe-area-inset-right))] z-10 flex items-center justify-end hud-scale-tr">
        <div className="pointer-events-auto px-1 sm:px-1.5 py-0.5 sm:py-1 rounded-xl bg-[#0b0f17]/90 border border-white/12 flex items-center gap-1 sm:gap-1.5">
          {matchState.gameMode === 'freeplay' && (
            <button
              type="button"
              onClick={onResetFreeplayBall}
              title={isEn ? 'Reset Ball' : 'إرجاع الكرة'}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-400/45 text-[11px] font-black text-emerald-200 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden md:inline">{isEn ? 'Reset Ball' : 'إرجاع الكرة'}</span>
            </button>
          )}

          {matchState.isLanMatch && (
            <>
              <button
                type="button"
                onClick={onToggleQuickChat}
                title={isEn ? 'Quick Chat (T)' : 'محادثة سريعة (T)'}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#161f30] hover:bg-[#1f2c44] border border-white/12 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden md:inline">{isEn ? 'Chat' : 'دردشة'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenTeamSelect}
                title={isEn ? 'Switch Team' : 'تغيير الفريق'}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/18 hover:bg-sky-500/28 border border-sky-400/45 text-[11px] font-black text-sky-200 cursor-pointer whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden md:inline">{isEn ? 'Team' : 'فريق'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleScoreboard}
            title={isEn ? 'Scoreboard (Tab)' : 'لوحة النتائج (Tab)'}
            aria-label={isEn ? 'Scoreboard' : 'لوحة النتائج'}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#161f30] hover:bg-[#1f2c44] border border-white/12 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">{isEn ? 'Scores' : 'النتائج'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? (isEn ? 'Mute sound' : 'كتم الصوت') : isEn ? 'Unmute sound' : 'تشغيل الصوت'}
            aria-label={soundEnabled ? (isEn ? 'Mute sound' : 'كتم الصوت') : isEn ? 'Unmute sound' : 'تشغيل الصوت'}
            className={`inline-flex items-center justify-center px-2 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
              soundEnabled
                ? 'bg-[#161f30] hover:bg-[#1f2c44] border-white/12 text-emerald-400'
                : 'bg-[#161f30] hover:bg-[#1f2c44] border-white/12 text-slate-400'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            title={isEn ? 'Pause (Esc)' : 'إيقاف مؤقت (Esc)'}
            aria-label={isEn ? 'Pause' : 'إيقاف مؤقت'}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#161f30] hover:bg-[#1f2c44] border border-white/12 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Pause className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">{isEn ? 'Pause' : 'إيقاف'}</span>
          </button>
        </div>
      </div>
    </>
  );
});

const SupersonicHaloOverlay = memo(function SupersonicHaloOverlay({
  isOrange,
}: {
  isOrange: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5] animate-supersonic-halo will-change-[opacity]"
      style={{
        background: isOrange
          ? 'radial-gradient(ellipse at center, transparent 60%, rgba(251, 146, 60, 0.14) 85%, rgba(253, 186, 116, 0.30) 100%)'
          : 'radial-gradient(ellipse at center, transparent 60%, rgba(56, 189, 248, 0.14) 85%, rgba(125, 211, 252, 0.32) 100%)',
      }}
    />
  );
});

const DemolitionNoticeOverlay = memo(function DemolitionNoticeOverlay({
  respawnSec,
  lang = 'ar',
}: {
  respawnSec: number;
  lang?: LanguageId;
}) {
  const isEn = lang === 'en';
  return (
    <div className="pointer-events-none fixed top-28 right-4 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-20">
      <div className="px-4 py-2 rounded-lg bg-red-950/94 border border-red-400/70 text-red-100 text-xs sm:text-sm font-bold shadow-xl">
        {isEn ? (
          <>
            You were demolished! Respawn in{' '}
            <span className="font-mono-nums text-amber-300">{respawnSec}</span>s
          </>
        ) : (
          <>
            تم تفجير سيارتك! العودة خلال{' '}
            <span className="font-mono-nums text-amber-300">{respawnSec}</span> ث
          </>
        )}
      </div>
    </div>
  );
});

const LiveCarHudLayer = memo(function LiveCarHudLayer({
  subscribeHud,
  getInitialHud,
  inMainMenu,
  isSpectating,
  replayActive,
  touchControlsActive,
  isSplit2P,
  isOrange,
  is2pNonLan,
  p1BoostKeyLabel,
  p2BoostKeyLabel,
  lang,
}: {
  subscribeHud: (listener: (dual: DualCarHudState) => void) => () => void;
  getInitialHud: () => DualCarHudState;
  inMainMenu: boolean;
  isSpectating: boolean;
  replayActive: boolean;
  touchControlsActive: boolean;
  isSplit2P: boolean;
  isOrange: boolean;
  is2pNonLan: boolean;
  p1BoostKeyLabel: string;
  p2BoostKeyLabel: string;
  lang: LanguageId;
}) {
  const isEn = lang === 'en';
  const [hudPair, setHudPair] = useState<DualCarHudState>(getInitialHud);
  useEffect(() => subscribeHud(setHudPair), [subscribeHud]);

  const carHud = hudPair.p1;
  const carHudP2 = hudPair.p2;

  return (
    <>
      {!inMainMenu &&
        !isSpectating &&
        !replayActive &&
        !carHud.demolished &&
        carHud.supersonic && <SupersonicHaloOverlay isOrange={isOrange} />}

      {!inMainMenu && !isSpectating && !replayActive && carHud.demolished && (
        <DemolitionNoticeOverlay respawnSec={carHud.respawnSec} lang={lang} />
      )}

      {!inMainMenu && !isSpectating && !touchControlsActive && !replayActive && (
        <div
          className="pointer-events-none fixed z-10 right-[max(0.75rem,env(safe-area-inset-right))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] hud-scale-br"
          aria-label={`${isEn ? 'Boost gauge' : 'مقياس النيترو'} ${carHud.boost}%`}
        >
          <BoostGauge
            hud={carHud}
            boostKeyLabel={p1BoostKeyLabel}
            accent={isOrange ? 'orange' : 'blue'}
            label={is2pNonLan ? 'P1' : undefined}
            lang={lang}
          />
        </div>
      )}

      {isSplit2P && (
        <div
          className="pointer-events-none fixed z-10 left-[max(0.75rem,env(safe-area-inset-left))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] hud-scale-bl"
          aria-label={`${isEn ? 'Player 2 Boost gauge' : 'مقياس نيترو اللاعب 2'} ${carHudP2.boost}%`}
        >
          <BoostGauge
            hud={carHudP2}
            boostKeyLabel={p2BoostKeyLabel}
            accent="orange"
            label="P2"
            lang={lang}
          />
        </div>
      )}
    </>
  );
});

const ReplayBannerOverlay = memo(function ReplayBannerOverlay({
  replayState,
  myActiveSlot,
  lang = 'ar',
  canSkip = false,
  onSkip,
  progressBarRef,
}: {
  replayState: ReplayHudState;
  myActiveSlot: SlotIndex | null;
  lang?: LanguageId;
  canSkip?: boolean;
  onSkip?: () => void;
  progressBarRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const isEn = lang === 'en';
  const isBlue = replayState.scoringTeam !== 'orange';
  const isMyGoal =
    myActiveSlot !== null &&
    replayState.scorerSlot !== undefined &&
    replayState.scorerSlot === myActiveSlot;
  const isMyAssist =
    myActiveSlot !== null &&
    replayState.assisterSlot !== null &&
    replayState.assisterSlot !== undefined &&
    replayState.assisterSlot === myActiveSlot;
  const scorerLabel = isMyGoal
    ? isEn
      ? 'You'
      : 'أنت'
    : replayState.scorerName ||
      (isBlue ? (isEn ? 'Blue Team' : 'الفريق الأزرق') : isEn ? 'Orange Team' : 'الفريق البرتقالي');
  const assisterLabel = isMyAssist ? (isEn ? 'You' : 'أنت') : replayState.assisterName;
  const angleLabels = isEn ? REPLAY_ANGLE_LABELS_EN : REPLAY_ANGLE_LABELS;

  return (
    <div
      className="fixed left-1/2 hud-scale-tc top-[max(0.5rem,env(safe-area-inset-top))] z-20 flex flex-col items-center gap-2 px-3 pointer-events-none w-[min(calc(var(--vp-w,100dvw)-1.5rem),44rem)]"
      aria-live="polite"
    >
      <div
        className={`pointer-events-auto relative overflow-hidden rounded-2xl border-2 px-4 sm:px-6 py-2 sm:py-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.65)] max-w-full ${
          isBlue
            ? 'bg-gradient-to-r from-[#061528]/95 via-[#0a2140]/95 to-[#061528]/95 border-sky-400/80 text-sky-100'
            : 'bg-gradient-to-r from-[#241005]/95 via-[#381808]/95 to-[#241005]/95 border-orange-400/80 text-orange-100'
        }`}
      >
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-red-600/30 border border-red-400/65 text-[11px] sm:text-xs font-black tracking-wider text-red-100">
            <Film className="w-3.5 h-3.5 text-red-400" />
            <span style={{ fontFamily: "'Barlow Condensed', 'Cairo', sans-serif" }}>
              VAR REPLAY
            </span>
            <span className="hidden sm:inline">{isEn ? '· Goal Replay' : '· إعادة الهدف'}</span>
          </span>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-black">
            <span className="text-slate-300">{isEn ? 'Scorer:' : 'الهدّاف:'}</span>
            <span className={isMyGoal ? 'text-amber-300' : isBlue ? 'text-sky-300' : 'text-orange-300'}>
              {scorerLabel}
            </span>
            {isMyGoal && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-slate-950 text-[10px] font-black shadow">
                {isEn ? 'YOUR GOAL!' : 'هدفك!'}
              </span>
            )}
            {assisterLabel && (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-slate-300">{isEn ? 'Assist:' : 'صناعة:'}</span>
                <span className="text-amber-300">{assisterLabel}</span>
                {isMyAssist && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black shadow">
                    {isEn ? 'GREAT ASSIST!' : 'تمريرتك الحاسمة!'}
                  </span>
                )}
              </>
            )}
          </div>

          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
            |
          </span>

          <span className="text-[11px] sm:text-xs font-bold text-slate-300">
            {angleLabels[replayState.angleId]}
          </span>

          {replayState.slowMo && (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/25 border border-amber-400/75 text-[10px] sm:text-[11px] font-mono-nums font-black text-amber-200"
              style={{ fontFamily: "'Barlow Condensed', monospace" }}
            >
              0.35x SLOW-MO
            </span>
          )}

          {canSkip && onSkip && (
            <button
              type="button"
              onClick={onSkip}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] sm:text-xs font-black shadow cursor-pointer transition-colors"
            >
              <span>{isEn ? 'Skip Replay' : 'تخطي الإعادة'}</span>
              <span className="hidden sm:inline text-[10px] font-mono opacity-80">(Space)</span>
            </button>
          )}
        </div>
      </div>

      <div className="w-56 sm:w-80 h-1.5 rounded-full bg-black/75 overflow-hidden border border-white/20">
        <div
          ref={progressBarRef}
          className={`h-full will-change-[width] ${
            isBlue
              ? 'bg-gradient-to-r from-sky-400 to-cyan-300'
              : 'bg-gradient-to-r from-orange-500 to-amber-300'
          }`}
          style={{ width: `${Math.round(replayState.progress * 100)}%` }}
        />
      </div>
    </div>
  );
});

const GoalBannerOverlay = memo(function GoalBannerOverlay({
  goalBanner,
  goalMeta,
  blueScore,
  orangeScore,
  blueTeamLabel,
  orangeTeamLabel,
  myActiveSlot,
  lang = 'ar',
}: {
  goalBanner: 'blue' | 'orange';
  goalMeta: {
    style: GoalExplosionId;
    scorerName?: string;
    assisterName?: string;
    scorerSlot?: SlotIndex;
    assisterSlot?: SlotIndex | null;
  };
  blueScore: number;
  orangeScore: number;
  blueTeamLabel: string;
  orangeTeamLabel: string;
  myActiveSlot: SlotIndex | null;
  lang?: LanguageId;
}) {
  const isEn = lang === 'en';
  const expMeta = GOAL_EXPLOSION_META.find((e) => e.id === goalMeta.style);
  const blastTheme = GOAL_BLAST_THEMES[goalMeta.style] ?? GOAL_BLAST_THEMES.classic;
  const isBlue = goalBanner === 'blue';
  const scorerLabel =
    goalMeta.scorerName || (isBlue ? blueTeamLabel : orangeTeamLabel);
  const isMyGoal =
    myActiveSlot !== null &&
    goalMeta.scorerSlot !== undefined &&
    goalMeta.scorerSlot === myActiveSlot;
  const isMyAssist =
    myActiveSlot !== null &&
    goalMeta.assisterSlot !== null &&
    goalMeta.assisterSlot !== undefined &&
    goalMeta.assisterSlot === myActiveSlot;

  return (
    <div
      key={`${goalBanner}-${blueScore}-${orangeScore}`}
      className="pointer-events-none fixed left-1/2 hud-scale-tc top-[max(2.9rem,calc(env(safe-area-inset-top)+2.65rem))] z-[23] flex justify-center px-3"
      aria-live="polite"
    >
      <div
        className={`animate-goal-pop relative flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 px-4 sm:px-5 py-1.5 rounded-lg bg-[#070b13]/82 border-b-2 shadow-[0_8px_22px_rgba(0,0,0,0.55)] ${
          isBlue ? 'border-sky-400 text-sky-100' : 'border-orange-400 text-orange-100'
        }`}
      >
        <span
          dir="ltr"
          className={`text-xl sm:text-2xl font-black italic uppercase tracking-[0.07em] leading-none ${
            isBlue
              ? 'text-sky-300 drop-shadow-[0_0_10px_rgba(56,189,248,0.55)]'
              : 'text-orange-300 drop-shadow-[0_0_10px_rgba(251,146,60,0.55)]'
          }`}
          style={{ fontFamily: "'Barlow Condensed', 'Cairo', sans-serif" }}
        >
          GOAL!
        </span>

        <span className="h-3.5 w-px bg-white/20" />

        <span className="text-xs sm:text-sm font-black text-white whitespace-nowrap">
          {scorerLabel}
        </span>

        {isMyGoal && (
          <span className="text-[10px] font-black text-emerald-300 whitespace-nowrap">
            {isEn ? '★ YOUR GOAL' : '★ هدفك!'}
          </span>
        )}

        {expMeta && goalMeta.style !== 'classic' && (
          <span
            className={`hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-bold tracking-wide ${blastTheme.badgeCls}`}
          >
            {isEn ? GOAL_EXPLOSION_LABELS_EN[goalMeta.style] ?? expMeta.label : expMeta.label}
          </span>
        )}

        {goalMeta.assisterName && (
          <span className="text-[10px] sm:text-[11px] font-bold text-slate-300 whitespace-nowrap">
            <span className="text-slate-400">{isEn ? 'Ast:' : 'صناعة:'}</span>{' '}
            <span className="text-amber-300 font-black">{goalMeta.assisterName}</span>
            {isMyAssist && <span className="text-amber-200 ms-1">★</span>}
          </span>
        )}
      </div>
    </div>
  );
});

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<StadiumController | null>(null);
  const audioRef = useRef<StadiumAudio | null>(null);
  const lanClientRef = useRef<LanMultiplayerClient | null>(null);

  const [settings, setSettings] = useState<PersistedGameSettings>(() => loadPersistedSettings());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const isEn = settings.language === 'en';

  useEffect(() => {
    document.documentElement.lang = settings.language;
    // Keep exact same element positions in English & Arabic (translate text only, never flip layout)
    document.documentElement.dir = 'rtl';
  }, [settings.language]);

  const [loadingState, setLoadingState] = useState<LoadingProgressState>({
    progress: 0,
    ready: false,
  });
  const [loadingOverlayDone, setLoadingOverlayDone] = useState(false);
  const [splashActive, setSplashActive] = useState(true);
  const [forceUpdateState, setForceUpdateState] = useState<{
    checked: boolean;
    required: boolean;
    latestVersion: string;
    updateUrl: string;
  }>({
    checked: false,
    required: false,
    latestVersion: CURRENT_APP_VERSION,
    updateUrl: '',
  });
  const [inMainMenu, setInMainMenu] = useState(true);
  const [subModal, setSubModal] = useState<'garage' | 'controls' | 'settings' | null>(null);
  const subModalRef = useRef(subModal);
  subModalRef.current = subModal;
  const [hudEditorOpen, setHudEditorOpen] = useState(false);
  const hudEditorOpenRef = useRef(false);
  hudEditorOpenRef.current = hudEditorOpen;
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const inMainMenuRef = useRef(true);
  const replayActiveRef = useRef(false);
  const canSkipFreeplayReplayRef = useRef(false);
  const FTUE_DONE_KEY = 'taime_league_ftue_done_v1';
  const TUTORIAL_COMPLETED_KEY = 'tutorialCompleted';
  const [tourState, setTourState] = useState<ProgressiveTourState>(() =>
    loadProgressiveTourState()
  );
  const tourStateRef = useRef<ProgressiveTourState>(tourState);
  tourStateRef.current = tourState;
  const [tourGarageEdited, setTourGarageEdited] = useState(false);
  const [tourBonusBanner, setTourBonusBanner] = useState<string | null>(null);
  const tourBonusTimerRef = useRef<number | null>(null);
  const [menuMatchSetupOpen, setMenuMatchSetupOpen] = useState(false);
  const [tourGarageSection, setTourGarageSection] = useState<
    'cars' | 'paint' | 'decals' | 'toppers' | 'flags' | 'exhaust' | 'wheels_fx' | null
  >(null);
  const tourGarageSectionRef = useRef(tourGarageSection);
  tourGarageSectionRef.current = tourGarageSection;
  const [regularGuideOpen, setRegularGuideOpen] = useState(false);
  const [regularGuideIntroMode, setRegularGuideIntroMode] = useState(false);
  const regularGuideOpenRef = useRef(false);
  regularGuideOpenRef.current = regularGuideOpen;
  const [menusTourStep, setMenusTourStep] = useState<RegularMenusTourStepId | null>(null);
  const menusTourStepRef = useRef<RegularMenusTourStepId | null>(null);
  menusTourStepRef.current = menusTourStep;
  const [skipTutorialConfirmOpen, setSkipTutorialConfirmOpen] = useState(false);
  const skipTutorialConfirmOpenRef = useRef(false);
  skipTutorialConfirmOpenRef.current = skipTutorialConfirmOpen;
  const autoStartupTrainingDoneRef = useRef(false);
  const pcManualWindowedRef = useRef(false);
  const [exitGameConfirmOpen, setExitGameConfirmOpen] = useState(false);
  const [backPromptToast, setBackPromptToast] = useState<string | null>(null);
  const backToastTimerRef = useRef<number | null>(null);
  const readFlag = (key: string) => {
    try {
      const val = typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
      return val === '1' || val === 'true';
    } catch {
      return false;
    }
  };
  const writeFlag = (key: string, value = '1') => {
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem(key, value);
    } catch {
      // ignore storage quota/privacy mode errors
    }
  };
  const isTutorialCompleted = () =>
    readFlag(TUTORIAL_COMPLETED_KEY) ||
    readFlag(FTUE_DONE_KEY) ||
    accountProfileRef.current.onboardingDone;
  const markTutorialCompleted = useCallback((): AccountProfile => {
    writeFlag(TUTORIAL_COMPLETED_KEY, 'true');
    writeFlag(FTUE_DONE_KEY, '1');
    if (!accountProfileRef.current.onboardingDone) {
      const nextProfile: AccountProfile = {
        ...accountProfileRef.current,
        onboardingDone: true,
      };
      accountProfileRef.current = nextProfile;
      setAccountProfile(nextProfile);
      saveAccountProfile(nextProfile);
      return nextProfile;
    }
    return accountProfileRef.current;
  }, []);
  pausedRef.current = paused;
  inMainMenuRef.current = inMainMenu;

  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('chase');
  const cameraPresetRef = useRef<CameraPresetId>('chase');
  cameraPresetRef.current = cameraPreset;
  const [ballCam, setBallCam] = useState(true);
  const [ballCamP2, setBallCamP2] = useState(true);
  const [isPortrait, setIsPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  );
  const [contextLost, setContextLost] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [mountAttempt, setMountAttempt] = useState(0);

  const lockEscapeKeyForFullscreen = useCallback(() => {
    try {
      const kb = (
        navigator as Navigator & {
          keyboard?: { lock?: (keyCodes?: string[]) => Promise<void> };
        }
      ).keyboard;
      if (typeof kb?.lock === 'function' && document.fullscreenElement !== null) {
        void kb.lock(['Escape']).catch(() => {});
      }
    } catch {
      // ignore unsupported Keyboard Lock API
    }
  }, []);

  const requestAppFullscreen = useCallback((preferLandscape = false) => {
    // The APK is already landscape; the WebView rejects HTML fullscreen and only flickers on each tap
    if (Capacitor.isNativePlatform()) return;
    try {
      const winExt = window as unknown as {
        electronAPI?: { setFullScreen?: (enabled: boolean) => void };
      };
      if (typeof winExt.electronAPI?.setFullScreen === 'function') {
        winExt.electronAPI.setFullScreen(true);
      }
      const rootEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      if (document.fullscreenElement === null) {
        if (typeof rootEl.requestFullscreen === 'function') {
          void rootEl
            .requestFullscreen({ navigationUI: 'hide' })
            .then(() => {
              lockEscapeKeyForFullscreen();
            })
            .catch(() =>
              rootEl
                .requestFullscreen?.()
                .then(() => {
                  lockEscapeKeyForFullscreen();
                })
                .catch(() => {})
            );
        } else if (typeof rootEl.webkitRequestFullscreen === 'function') {
          void rootEl
            .webkitRequestFullscreen()
            .then(() => {
              lockEscapeKeyForFullscreen();
            })
            .catch(() => {});
        }
      } else {
        lockEscapeKeyForFullscreen();
      }
      if (preferLandscape) {
        const orient = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        if (typeof orient?.lock === 'function') {
          void orient.lock('landscape').catch(() => {});
        }
      }
    } catch {
      // ignore unsupported fullscreen/orientation lock
    }
  }, [lockEscapeKeyForFullscreen]);

  const tryLockLandscape = useCallback(() => {
    requestAppFullscreen(true);
  }, [requestAppFullscreen]);

  const handleToggleFullscreen = useCallback(() => {
    try {
      if (document.fullscreenElement !== null) {
        pcManualWindowedRef.current = true;
        void document.exitFullscreen?.().catch(() => {});
      } else {
        pcManualWindowedRef.current = false;
        requestAppFullscreen(settingsRef.current.devicePlatform === 'mobile');
      }
    } catch {
      pcManualWindowedRef.current = false;
      requestAppFullscreen(settingsRef.current.devicePlatform === 'mobile');
    }
  }, [requestAppFullscreen]);

  useEffect(() => {
    let lastScaleStr = '';
    let lastVpW = '';
    let lastVpH = '';
    const calibrateViewportAndScale = () => {
      const vv = window.visualViewport;
      const rawW = Math.max(1, vv?.width || window.innerWidth || 920);
      const rawH = Math.max(1, vv?.height || window.innerHeight || 420);
      const portrait = rawH > rawW;
      setIsPortrait((prev) => (prev === portrait ? prev : portrait));

      const cssLandscape = settingsRef.current.devicePlatform === 'mobile' && portrait;
      const effW = cssLandscape ? rawH : rawW;
      const effH = cssLandscape ? rawW : rawH;
      const shortLandscape = effW > effH && effH <= 500;
      const uiScale = Math.max(0.52, Math.min(1.22, Math.min(effW / 960, effH / 460)));
      const nextScaleStr = uiScale.toFixed(4);
      const nextVpW = `${Math.round(effW)}px`;
      const nextVpH = `${Math.round(effH)}px`;
      const screenTier =
        (effW < 400 || effH < 390)
          ? 'ultra-compact'
          : effW < 760 || effH < 460
            ? 'compact'
            : effW < 1040
              ? 'tablet'
              : 'desktop';

      const docEl = document.documentElement;
      if (docEl.dataset.screenTier !== screenTier) {
        docEl.dataset.screenTier = screenTier;
      }
      const nextShortLandscape = shortLandscape ? 'true' : 'false';
      if (docEl.dataset.shortLandscape !== nextShortLandscape) {
        docEl.dataset.shortLandscape = nextShortLandscape;
      }
      const nextPortrait = portrait && !cssLandscape ? 'true' : 'false';
      if (docEl.dataset.portrait !== nextPortrait) {
        docEl.dataset.portrait = nextPortrait;
      }
      const rootStyle = docEl.style;
      if (nextScaleStr !== lastScaleStr) {
        lastScaleStr = nextScaleStr;
        rootStyle.setProperty('--ui-scale', nextScaleStr);
      }
      if (nextVpW !== lastVpW) {
        lastVpW = nextVpW;
        rootStyle.setProperty('--vp-w', nextVpW);
      }
      if (nextVpH !== lastVpH) {
        lastVpH = nextVpH;
        rootStyle.setProperty('--vp-h', nextVpH);
      }
    };

    calibrateViewportAndScale();
    window.addEventListener('resize', calibrateViewportAndScale);
    window.addEventListener('orientationchange', calibrateViewportAndScale);
    document.addEventListener('fullscreenchange', calibrateViewportAndScale);
    window.visualViewport?.addEventListener('resize', calibrateViewportAndScale);
    return () => {
      window.removeEventListener('resize', calibrateViewportAndScale);
      window.removeEventListener('orientationchange', calibrateViewportAndScale);
      document.removeEventListener('fullscreenchange', calibrateViewportAndScale);
      window.visualViewport?.removeEventListener('resize', calibrateViewportAndScale);
    };
  }, [settings.devicePlatform]);

  // Coin rewards, Account Level (1-100), Redeem Code, 6-Digit PUBG Social ID & Dual-Car Lobby state
  const [playerId, setPlayerId] = useState(() => getOrCreatePlayerId());
  const [numericId, setNumericId] = useState(() => getOrCreateNumericPlayerId());
  const numericIdRef = useRef(numericId);
  numericIdRef.current = numericId;
  const socialRef = useRef<FirebaseSocialService | null>(null);
  const inviteCleanupsRef = useRef<Map<string, () => void>>(new Map());
  const inviteIdsByFriendRef = useRef<Map<string, string>>(new Map());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;
  const [serverSynced, setServerSynced] = useState(false);
  const [cloudUser, setCloudUser] = useState<CloudAuthUser | null>(null);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [friends, setFriends] = useState<SocialPlayerProfile[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestEntry[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<OutgoingFriendRequestEntry[]>([]);
  const [onlineServerPlayers, setOnlineServerPlayers] = useState<OnlineServerPlayer[]>([]);
  const [onlinePlayersBusy, setOnlinePlayersBusy] = useState(false);
  const [friendsRefreshing, setFriendsRefreshing] = useState(false);
  const [roomSocialToast, setRoomSocialToast] = useState<{
    kind: 'request' | 'accept' | 'kicked' | 'invite_declined';
    fromId: string;
    fromName: string;
  } | null>(null);
  const roomSocialToastTimerRef = useRef<number | null>(null);
  const [lobbyInvites, setLobbyInvites] = useState<LobbyInviteEntry[]>([]);
  const [invitingFriendIds, setInvitingFriendIds] = useState<string[]>([]);
  const invitingFriendIdsRef = useRef<string[]>([]);
  invitingFriendIdsRef.current = invitingFriendIds;
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [podiumBannerVisible, setPodiumBannerVisible] = useState(false);
  const [podiumScoreboardVisible, setPodiumScoreboardVisible] = useState(false);
  const [lobbyPartner, setLobbyPartner] = useState<{ name: string; custom: CarCustomization } | null>(null);
  const lobbyPartnerRef = useRef(lobbyPartner);
  lobbyPartnerRef.current = lobbyPartner;
  const [lobbyMembers, setLobbyMembers] = useState<LobbyMemberInfo[]>([]);
  const lobbyMembersRef = useRef<LobbyMemberInfo[]>([]);
  lobbyMembersRef.current = lobbyMembers;
  const [lobbyRole, setLobbyRole] = useState<'none' | 'host' | 'guest'>('none');
  const [lobbyOverlay, setLobbyOverlay] = useState<LobbyOverlayScreenPos>({
    selfScreenPos: { xPct: 33, yPct: 38, visible: true },
    partnerScreenPos: { xPct: 58, yPct: 38, visible: true },
  });
  const [accountProfile, setAccountProfile] = useState<AccountProfile>(() => loadAccountProfile());
  const accountProfileRef = useRef(accountProfile);
  accountProfileRef.current = accountProfile;
  const [liveOps, setLiveOps] = useState<LiveOpsState>(() => loadLiveOpsState());
  const liveOpsRef = useRef(liveOps);
  liveOpsRef.current = liveOps;
  const [liveOpsOpen, setLiveOpsOpen] = useState(false);
  const [liveOpsInitialTab, setLiveOpsInitialTab] = useState<'play' | 'quests' | 'ranks'>('play');
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTabId>('general');
  const [updatesNewsOpen, setUpdatesNewsOpen] = useState(false);
  const [bannerQueue, setBannerQueue] = useState<AppNotificationPayload[]>([]);
  const [rankedOpen, setRankedOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [quickMatchState, setQuickMatchState] = useState<QuickMatchUiState>({
    searching: false,
    queueSize: 0,
    matchSize: '1v1',
    ranked: false,
    elapsedSec: 0,
    windowMmr: 120,
    neededPlayers: 2,
    timedOut: false,
    foundNotice: null,
  });
  const activeMatchIsRankedRef = useRef(false);
  const activeMatchIsQuickMatchRef = useRef(false);
  const lastQuickMatchOnlineRankedRef = useRef(false);
  const activeOnlineMatchIdRef = useRef<string | null>(null);
  const activeMatchOpponentAvgMmrRef = useRef<number>(STARTING_MMR);
  const quickMatchSearchConfigRef = useRef<{
    active: boolean;
    matchSize: MatchSizeId;
    ranked: boolean;
    nonce: string;
    ticketKey: string;
    uid: string;
    numericId: string;
    startedPairing: boolean;
    claimed: boolean;
    activeHostInviteId: string | null;
    handledInviteIds: Set<string>;
    opponentAvgMmr: number;
  }>({
    active: false,
    matchSize: '1v1',
    ranked: false,
    nonce: '',
    ticketKey: '',
    uid: '',
    numericId: '',
    startedPairing: false,
    claimed: false,
    activeHostInviteId: null,
    handledInviteIds: new Set<string>(),
    opponentAvgMmr: STARTING_MMR,
  });
  const quickMatchQueueCleanupRef = useRef<(() => void) | null>(null);
  const [cloudSaveBusy, setCloudSaveBusy] = useState(false);
  const [cloudSaveStatus, setCloudSaveStatus] = useState<string | null>(null);
  const [lastCloudSaveAt, setLastCloudSaveAt] = useState<number | null>(null);
  const cloudLoadedUidRef = useRef<string | null>(null);
  const cloudUserRef = useRef<CloudAuthUser | null>(null);
  cloudUserRef.current = cloudUser;
  const cloudSyncedRef = useRef(false);
  cloudSyncedRef.current = cloudSynced;
  const [leaderboardRows, setLeaderboardRows] = useState<UnifiedLeaderboardRow[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemAlert, setRedeemAlert] = useState<{ rewardType: string; summary: string } | null>(null);
  const [onboardingInfo, setOnboardingInfo] = useState<OnboardingStepInfo | null>(null);
  const onboardingActiveRef = useRef(false);
  onboardingActiveRef.current = Boolean(onboardingInfo?.active);
  const [matchCoinsEarned, setMatchCoinsEarned] = useState(0);
  const [matchXpReport, setMatchXpReport] = useState<{
    xpGained: number;
    leveledUp: boolean;
    level: number;
    xp: number;
    nextReq: number;
  } | null>(null);
  const [matchRankedReport, setMatchRankedReport] = useState<{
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
  } | null>(null);
  const matchEndAwardedRef = useRef(false);

  // LAN / Hotspot Multiplayer + SFG2 Team Select state
  const [invitePrefill, setInvitePrefill] = useState<{ code: string; hostIp: string } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const sp = new URLSearchParams(window.location.search);
      const rawCode = (sp.get('room') || sp.get('code') || '').trim();
      const rawHost = (sp.get('host') || '').trim();
      if (!rawCode && !rawHost) return null;
      return { code: rawCode, hostIp: rawHost };
    } catch {
      return null;
    }
  });
  const [lanOpen, setLanOpen] = useState(() => Boolean(invitePrefill?.code));
  const [lanConnected, setLanConnected] = useState(false);
  const [lanPingMs, setLanPingMs] = useState(0);
  const [lanEndpointLabel, setLanEndpointLabel] = useState('');
  const [lanUrls, setLanUrls] = useState<string[]>([]);
  const [lanRooms, setLanRooms] = useState<LanRoomInfo[]>([]);
  const activeLobbyRef = useRef<{ role: 'host' | 'guest'; room: LanRoomInfo } | null>(null);
  const pendingAcceptInviteIdRef = useRef<string | null>(null);
  const [lanError, setLanError] = useState<string | null>(null);
  const [teamSelectOpen, setTeamSelectOpen] = useState(false);
  const teamSelectOpenRef = useRef(false);
  teamSelectOpenRef.current = teamSelectOpen;
  const [lanRoomInfo, setLanRoomInfo] = useState<LanRoomInfo | null>(null);
  const [hostCreatedRoom, setHostCreatedRoom] = useState<LanRoomInfo | null>(null);
  const [copiedHudCode, setCopiedHudCode] = useState(false);
  const [lanSlots, setLanSlots] = useState<LanSlotInfo[]>([]);
  const [lanMySlot, setLanMySlot] = useState<SlotIndex | null>(null);
  const lanMySlotRef = useRef<SlotIndex | null>(null);
  lanMySlotRef.current = lanMySlot;
  const [lanMyClientId, setLanMyClientId] = useState('');
  const lanMyClientIdRef = useRef('');
  lanMyClientIdRef.current = lanMyClientId;
  const [lanTeamError, setLanTeamError] = useState<string | null>(null);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [quickChatOpen, setQuickChatOpen] = useState(false);
  const [quickChatFeed, setQuickChatFeed] = useState<QuickChatMessage[]>([]);
  const [spectateTargetLabel, setSpectateTargetLabel] = useState(() =>
    settings.language === 'en' ? 'Free Stadium Cam' : 'كاميرا حرة للملعب'
  );
  const [rematchVotes, setRematchVotes] = useState<{ readyIds: string[]; totalHumans: number }>({
    readyIds: [],
    totalHumans: 1,
  });

  const triggerHaptic = useCallback((pattern: number | number[]) => {
    const cur = settingsRef.current;
    if (!cur.hapticsEnabled) return;
    triggerImpactHaptic(pattern, cur.hapticsEnabled);
  }, []);

  const [matchState, setMatchState] = useState<MatchState>(() => ({
    phase: 'playing',
    timeRemainingSec: settings.matchDurationSec,
    overtimeElapsedSec: 0,
    durationSec: settings.matchDurationSec,
    blueScore: 0,
    orangeScore: 0,
    zeroSecondActive: false,
    overtimeBanner: false,
    winner: null,
    paused: false,
    gameMode: settings.gameMode,
    difficulty: settings.difficulty,
    isLanMatch: false,
    lanRole: null,
  }));
  const matchStateRef = useRef(matchState);
  matchStateRef.current = matchState;

  const [matchStats, setMatchStats] = useState<MatchStats>({
    blueGoals: 0,
    orangeGoals: 0,
    blueShots: 0,
    orangeShots: 0,
    blueSaves: 0,
    orangeSaves: 0,
    blueDemos: 0,
    orangeDemos: 0,
    bluePoints: 0,
    orangePoints: 0,
    mvp: 'blue',
  });
  const matchStatsRef = useRef(matchStats);
  matchStatsRef.current = matchStats;

  const [eventBanner, setEventBanner] = useState<MatchEventBanner | null>(null);
  const eventTimerRef = useRef<number | null>(null);

  const [goalBanner, setGoalBanner] = useState<'blue' | 'orange' | null>(null);
  const [goalMeta, setGoalMeta] = useState<{
    style: GoalExplosionId;
    scorerName?: string;
    assisterName?: string;
    scorerSlot?: SlotIndex;
    assisterSlot?: SlotIndex | null;
  }>({
    style: 'classic',
  });
  const [goalBlastFx, setGoalBlastFx] = useState<{
    id: number;
    team: 'blue' | 'orange';
    style: GoalExplosionId;
    scorerName?: string;
  } | null>(null);
  const [replayState, setReplayState] = useState<ReplayHudState>({
    active: false,
    scoringTeam: null,
    progress: 0,
    angleId: 'scorer',
    slowMo: false,
  });
  const replayProgressBarRef = useRef<HTMLDivElement | null>(null);
  const [kickoffStep, setKickoffStep] = useState<KickoffStep>(null);
  const goalTimerRef = useRef<number | null>(null);
  const goalBlastTimerRef = useRef<number | null>(null);
  const lastDualHudRef = useRef<DualCarHudState>({
    p1: DEFAULT_CAR_HUD,
    p2: DEFAULT_CAR_HUD,
  });
  const hudListenersRef = useRef<Set<(dual: DualCarHudState) => void>>(new Set());
  const boostListenersRef = useRef<Set<(boost: number) => void>>(new Set());
  const subscribeHud = useCallback((listener: (dual: DualCarHudState) => void) => {
    hudListenersRef.current.add(listener);
    listener(lastDualHudRef.current);
    return () => {
      hudListenersRef.current.delete(listener);
    };
  }, []);
  const subscribeBoost = useCallback((listener: (boost: number) => void) => {
    boostListenersRef.current.add(listener);
    listener(lastDualHudRef.current.p1.boost);
    return () => {
      boostListenersRef.current.delete(listener);
    };
  }, []);
  const getInitialDualHud = useCallback(() => lastDualHudRef.current, []);
  const handleVirtualInput = useCallback(
    (patch: Parameters<NonNullable<typeof controllerRef.current>['setVirtualInput']>[0]) => {
      controllerRef.current?.setVirtualInput(patch);
    },
    []
  );
  const [perfStats, setPerfStats] = useState<PerfStats>({
    fps: 0,
    drawCalls: 0,
    frameMs: 0,
  });

  const ballCamRef = useRef(true);
  const ballCamP2Ref = useRef(true);

  const clearGoalBlastFx = useCallback(() => {
    if (goalBlastTimerRef.current !== null) {
      window.clearTimeout(goalBlastTimerRef.current);
      goalBlastTimerRef.current = null;
    }
    setGoalBlastFx(null);
  }, []);

  const triggerGoalBlastFx = useCallback(
    (team: 'blue' | 'orange', style: GoalExplosionId = 'classic', scorerName?: string) => {
      if (settingsRef.current.quality === 'nokia' || settingsRef.current.quality === 'low') {
        return;
      }
      if (goalBlastTimerRef.current !== null) {
        window.clearTimeout(goalBlastTimerRef.current);
      }
      setGoalBlastFx({
        id: Date.now() + Math.floor(Math.random() * 1000),
        team,
        style,
        scorerName,
      });
      goalBlastTimerRef.current = window.setTimeout(() => {
        setGoalBlastFx(null);
        goalBlastTimerRef.current = null;
      }, 1250);
    },
    []
  );

  const awardCoins = useCallback((amount: number) => {
    if (amount <= 0) return;
    setMatchCoinsEarned((prev) => prev + amount);
    setSettings((prev) => {
      const next = { ...prev, coins: prev.coins + amount };
      savePersistedSettings(next);
      return next;
    });
  }, []);

  const grantBonusXp = useCallback((amount: number) => {
    if (amount <= 0) return;
    const prev = accountProfileRef.current;
    let level = prev.level;
    let xp = prev.xp + Math.round(amount);
    while (level < MAX_ACCOUNT_LEVEL) {
      const req = getXpRequiredForLevel(level);
      if (xp >= req) {
        xp -= req;
        level += 1;
      } else {
        break;
      }
    }
    if (level >= MAX_ACCOUNT_LEVEL) {
      xp = 0;
    }
    const next: AccountProfile = { ...prev, level, xp };
    accountProfileRef.current = next;
    saveAccountProfile(next);
    setAccountProfile(next);
    controllerRef.current?.setPlayerLevel(next.level);
  }, []);

  const pushCloudSave = useCallback(
    async (
      override?: {
        settings?: PersistedGameSettings;
        profile?: AccountProfile;
        liveOps?: LiveOpsState;
      },
      silent = true
    ): Promise<boolean> => {
      const u = cloudUserRef.current;
      const hasGoogle = Boolean(u && cloudSyncedRef.current);
      if (!hasGoogle || !u) return false;

      const s = override?.settings ?? settingsRef.current;
      const p = override?.profile ?? accountProfileRef.current;
      const l = override?.liveOps ?? liveOpsRef.current;
      if (!silent) {
        setCloudSaveBusy(true);
        setCloudSaveStatus(null);
      }
      try {
        const payload = buildCloudSavePayload(s, p, l);
        const payloadJson = JSON.stringify(payload);
        const ok = await saveCloudProgression({
          uid: u.uid,
          payloadJson,
          coins: s.coins,
          level: p.level,
          mmr: l.ranked.mmr,
        }).catch(() => false);
        if (ok) {
          setLastCloudSaveAt(Date.now());
          if (!silent) {
            setCloudSaveStatus(
              s.language === 'en' ? 'Saved to cloud ✓' : 'تم الحفظ في السحابة بنجاح ✓'
            );
          }
        } else if (!silent) {
          setCloudSaveStatus(
            s.language === 'en' ? 'Cloud save failed — try again' : 'تعذر الحفظ السحابي — حاول مجدداً'
          );
        }
        return ok;
      } finally {
        if (!silent) setCloudSaveBusy(false);
      }
    },
    []
  );

  const reportLeaderboardNow = useCallback(
    async (nextLiveOps: LiveOpsState, nextProfile: AccountProfile) => {
      const s = settingsRef.current;
      const id = numericIdRef.current;
      const name = s.playerName || 'بطل الساحة';
      const payload = {
        numericId: id,
        name,
        mmr: nextLiveOps.ranked.mmr,
        wins: nextLiveOps.ranked.wins,
        losses: nextLiveOps.ranked.losses,
        level: nextProfile.level,
      };
      const u = cloudUserRef.current;
      if (u && cloudSyncedRef.current) {
        void syncCloudLeaderboardEntry({ uid: u.uid, ...payload });
      }
      const token = socialRef.current?.getSessionToken();
      if (token) {
        try {
          await fetch(buildApiUrl('/api/leaderboard/report'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(payload),
          });
        } catch {
          // ignore transient offline errors
        }
      }
    },
    []
  );

  const applyCloudSnapshotsLocally = useCallback(
    (snapshots: Array<{ payloadJson: string; updatedAtMs: number }>): boolean => {
      let curSettings = settingsRef.current;
      let curProfile = accountProfileRef.current;
      let curLiveOps = liveOpsRef.current;
      let anyChanged = false;
      let latestTs = 0;
      let restoredPid: string | null = null;
      let syncedTutorial: {
        onboardingDone?: boolean;
        menusGuideDone?: boolean;
        tourCompleted?: boolean;
        tourSkipped?: boolean;
        forceEndTour?: boolean;
      } | null = null;

      for (const snap of snapshots) {
        if (!snap.payloadJson) continue;
        const merged = mergeCloudPayloadIntoLocal(snap.payloadJson, curSettings, curProfile, curLiveOps);
        if (merged.changed) {
          anyChanged = true;
          curSettings = merged.nextSettings as PersistedGameSettings;
          curProfile = merged.nextProfile;
          curLiveOps = merged.nextLiveOps;
          if (merged.restoredPlayerId) restoredPid = merged.restoredPlayerId;
          if (merged.tutorialSync) syncedTutorial = merged.tutorialSync;
          if (snap.updatedAtMs > latestTs) latestTs = snap.updatedAtMs;
        }
      }

      if (!anyChanged) return false;

      if (restoredPid) {
        setPlayerId(restoredPid);
      }

      settingsRef.current = curSettings;
      savePersistedSettings(curSettings);
      setSettings(curSettings);
      controllerRef.current?.setCarCustomization(1, curSettings.p1Custom);
      controllerRef.current?.setPlayerName(curSettings.playerName);
      controllerRef.current?.setKeyBindings(curSettings.p1Bindings, curSettings.p2Bindings);
      controllerRef.current?.setGamepadBindings?.(
        curSettings.p1GamepadBindings,
        curSettings.p2GamepadBindings
      );
      if (lanClientRef.current && lanClientRef.current.getP2PMode() !== 'none') {
        lanClientRef.current.updateCustomization(curSettings.p1Custom, curSettings.playerName);
      }

      accountProfileRef.current = curProfile;
      saveAccountProfile(curProfile);
      setAccountProfile(curProfile);
      controllerRef.current?.setPlayerLevel(curProfile.level);

      liveOpsRef.current = curLiveOps;
      saveLiveOpsState(curLiveOps);
      setLiveOps(curLiveOps);

      if (syncedTutorial?.onboardingDone) {
        writeFlag(TUTORIAL_COMPLETED_KEY, 'true');
        writeFlag(FTUE_DONE_KEY, '1');
        if (onboardingActiveRef.current) {
          controllerRef.current?.stopOnboarding();
          setOnboardingInfo(null);
          setInMainMenu(true);
          controllerRef.current?.enterMenuShowcase();
        }
      }
      if (syncedTutorial?.menusGuideDone) {
        markRegularMenusGuideDone();
        setMenusTourStep(null);
      }
      if (syncedTutorial?.forceEndTour) {
        const persistedTour = loadProgressiveTourState();
        tourStateRef.current = persistedTour;
        setTourState(persistedTour);
        setMenusTourStep(null);
        setRegularGuideOpen(false);
        setSkipTutorialConfirmOpen(false);
        setTourGarageSection(null);
        setTourGarageEdited(false);
        if (controllerRef.current) {
          controllerRef.current.stopOnboarding();
        }
        setOnboardingInfo(null);
      }

      setLastCloudSaveAt(latestTs || Date.now());
      void reportLeaderboardNow(curLiveOps, curProfile);
      return true;
    },
    [reportLeaderboardNow]
  );

  const restoreCloudSave = useCallback(
    async (silent = false): Promise<boolean> => {
      const u = cloudUserRef.current;
      const hasGoogle = Boolean(u && cloudSyncedRef.current);
      if (!hasGoogle || !u) return false;

      if (!silent) {
        setCloudSaveBusy(true);
        setCloudSaveStatus(null);
      }
      try {
        const snapshots: Array<{ payloadJson: string; updatedAtMs: number }> = [];
        const googleRec = await loadCloudProgression(u.uid).catch(() => null);

        if (googleRec?.payloadJson) {
          snapshots.push({ payloadJson: googleRec.payloadJson, updatedAtMs: googleRec.updatedAtMs || 0 });
        }

        if (snapshots.length === 0) {
          // No cloud save yet — upload current local progress
          const pushed = await pushCloudSave(undefined, true);
          if (!silent) {
            setCloudSaveStatus(
              pushed
                ? settingsRef.current.language === 'en'
                  ? 'Initialized cloud save from this device ✓'
                  : 'تم إنشاء أول نسخة سحابية من تقدمك الحالي ✓'
                : settingsRef.current.language === 'en'
                  ? 'Could not initialize cloud save — try again'
                  : 'تعذر إنشاء النسخة السحابية — حاول مجدداً'
            );
          }
          return pushed;
        }

        const changed = applyCloudSnapshotsLocally(snapshots);
        if (changed) {
          void pushCloudSave(
            {
              settings: settingsRef.current,
              profile: accountProfileRef.current,
              liveOps: liveOpsRef.current,
            },
            true
          );
        }
        if (!silent) {
          setCloudSaveStatus(
            settingsRef.current.language === 'en'
              ? 'Cloud progress restored & merged ✓'
              : 'تم استرجاع ودمج التقدم السحابي بنجاح ✓'
          );
        }
        return true;
      } catch {
        if (!silent) {
          setCloudSaveStatus(
            settingsRef.current.language === 'en'
              ? 'Cloud restore failed — check connection'
              : 'تعذر استرجاع التقدم السحابي — تحقق من الاتصال'
          );
        }
        return false;
      } finally {
        if (!silent) setCloudSaveBusy(false);
      }
    },
    [applyCloudSnapshotsLocally, pushCloudSave]
  );

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const mergedMap = new Map<string, UnifiedLeaderboardRow>();
      const [cloudRows, serverRes] = await Promise.all([
        fetchCloudLeaderboard(30).catch(() => []),
        fetch(buildApiUrl('/api/leaderboard?limit=100'))
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      for (const row of cloudRows) {
        mergedMap.set(row.numericId, {
          numericId: row.numericId,
          name: row.name,
          mmr: row.mmr,
          wins: row.wins,
          losses: row.losses,
          level: row.level,
          source: 'cloud',
        });
      }
      const srvEntries = Array.isArray(serverRes?.entries) ? serverRes.entries : [];
      for (const row of srvEntries) {
        const id = String(row?.numericId || '');
        if (!id) continue;
        const prev = mergedMap.get(id);
        const mmr = Math.max(0, Math.round(Number(row.mmr) || STARTING_MMR));
        if (!prev || mmr >= prev.mmr) {
          mergedMap.set(id, {
            numericId: id,
            name: String(row.name || `لاعب ${id}`),
            mmr,
            peakMmr: typeof row.peakMmr === 'number' ? Math.round(row.peakMmr) : undefined,
            rankTier: typeof row.rankTier === 'string' ? (row.rankTier as RankTierId) : undefined,
            division: typeof row.division === 'string' ? row.division : undefined,
            wins: Math.max(0, Math.round(Number(row.wins) || 0)),
            losses: Math.max(0, Math.round(Number(row.losses) || 0)),
            mvps: typeof row.mvps === 'number' ? Math.max(0, Math.round(row.mvps)) : undefined,
            winStreak:
              typeof row.winStreak === 'number' ? Math.max(0, Math.round(row.winStreak)) : undefined,
            bestWinStreak:
              typeof row.bestWinStreak === 'number'
                ? Math.max(0, Math.round(row.bestWinStreak))
                : undefined,
            level: Math.max(1, Math.round(Number(row.level) || 1)),
            source: 'server',
          });
        }
      }
      const sorted = Array.from(mergedMap.values())
        .sort((a, b) => (b.mmr !== a.mmr ? b.mmr - a.mmr : b.wins - a.wins))
        .slice(0, 100);
      setLeaderboardRows(sorted);
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  // Capture browser PWA install prompt (beforeinstallprompt)
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEvt = e as unknown as {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
      };
      if (typeof promptEvt?.prompt === 'function') {
        setDeferredInstallPrompt(promptEvt);
      }
    };
    const onAppInstalled = () => {
      setDeferredInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  // Auto-load & merge cloud save once per signed-in Google UID

  useEffect(() => {
    if (!cloudUser || !cloudSynced) {
      cloudLoadedUidRef.current = null;
      return;
    }
    if (cloudLoadedUidRef.current === cloudUser.uid) return;
    cloudLoadedUidRef.current = cloudUser.uid;
    void restoreCloudSave(true);
  }, [cloudUser, cloudSynced, restoreCloudSave]);

  const handleInstallPwa = useCallback(async () => {
    if (!deferredInstallPrompt) return;
    try {
      await deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
    } catch {
      // ignore dismissed or unsupported prompt errors
    } finally {
      setDeferredInstallPrompt(null);
    }
  }, [deferredInstallPrompt]);

  const stopCloudQuickMatch = useCallback((cancelPendingInvite = true) => {
    const cfg = quickMatchSearchConfigRef.current;
    cfg.active = false;
    cfg.startedPairing = false;
    if (quickMatchQueueCleanupRef.current) {
      try {
        quickMatchQueueCleanupRef.current();
      } catch {
        // ignore cleanup errors
      }
      quickMatchQueueCleanupRef.current = null;
    }
    const invId = cfg.activeHostInviteId;
    cfg.activeHostInviteId = null;
    if (cancelPendingInvite && invId) {
      void socialRef.current?.cancelLobbyInvite(invId);
    }
    if (cfg.ticketKey && cfg.uid) {
      const tKey = cfg.ticketKey;
      const uid = cfg.uid;
      const numId = cfg.numericId;
      cfg.ticketKey = '';
      cfg.uid = '';
      void leaveCloudMatchmakingQueue({ ticketKey: tKey, uid, numericId: numId });
    }
  }, []);

  const handleStartQuickMatch = useCallback(
    (opts: { matchSize: MatchSizeId; ranked: boolean }) => {
      const s = settingsRef.current;
      const isEn = s.language === 'en';
      const client = lanClientRef.current;
      if (
        !isOnlineRef.current ||
        (typeof navigator !== 'undefined' && navigator.onLine === false) ||
        !client
      ) {
        setQuickMatchState({
          searching: false,
          queueSize: 0,
          matchSize: opts.matchSize,
          ranked: opts.ranked,
          elapsedSec: 0,
          windowMmr: 120,
          neededPlayers: getRequiredPlayersForMode(opts.matchSize),
          timedOut: false,
          foundNotice: isEn
            ? 'Quick Match requires an active internet connection. Use Solo AI or Offline QR for offline play.'
            : 'البحث السريع يتطلب اتصالاً بالإنترنت — للعب أوفلاين استخدم اللعب الفردي AI أو باركود أوفلاين.',
        });
        return;
      }

      stopCloudQuickMatch(true);
      const cleanNonce = Math.random()
        .toString(36)
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 8)
        .padEnd(8, '0');
      const curUid = cloudUserRef.current?.uid || '';
      const curNumericId = socialRef.current?.getPlayerId() || numericIdRef.current || '';
      const ticketKey = curUid ? `${curUid}_${cleanNonce}` : '';

      quickMatchSearchConfigRef.current = {
        active: true,
        matchSize: opts.matchSize,
        ranked: opts.ranked,
        nonce: cleanNonce,
        ticketKey,
        uid: curUid,
        numericId: curNumericId,
        startedPairing: false,
        claimed: false,
        activeHostInviteId: null,
        handledInviteIds: new Set<string>(),
        opponentAvgMmr: STARTING_MMR,
      };

      lastQuickMatchOnlineRankedRef.current = opts.ranked;
      setQuickMatchState({
        searching: true,
        queueSize: 1,
        matchSize: opts.matchSize,
        ranked: opts.ranked,
        elapsedSec: 0,
        windowMmr: 120,
        neededPlayers: getRequiredPlayersForMode(opts.matchSize),
        timedOut: false,
        foundNotice: null,
      });

      // Path A: Express WebSocket Quick Match (works across devices even on same Google account)
      client.joinQuickMatch({
        playerName: s.playerName || 'بطل الساحة',
        custom: s.p1Custom,
        matchSize: opts.matchSize,
        ranked: opts.ranked,
        mmr: liveOpsRef.current.ranked.mmr,
        mapTheme: s.arenaTheme,
        arenaLayout: s.arenaLayout,
        durationSec: s.matchDurationSec,
      });

      // Path B: Firebase RTDB Cloud Quick Match Queue + WebRTC P2P (works worldwide without central WS server)
      if (curUid && ticketKey && curNumericId) {
        let disposed = false;
        let heartbeatTimer: number | null = null;
        let elapsedTimer: number | null = null;
        let pairWatchdogTimer: number | null = null;
        let stopPeers: (() => void) | null = null;
        let stopInviteAnswer: (() => void) | null = null;
        let stopRenegWatch: (() => void) | null = null;
        const startedAtMs = Date.now();

        const cleanupCloudRun = () => {
          disposed = true;
          if (heartbeatTimer !== null) {
            window.clearInterval(heartbeatTimer);
            heartbeatTimer = null;
          }
          if (elapsedTimer !== null) {
            window.clearInterval(elapsedTimer);
            elapsedTimer = null;
          }
          if (pairWatchdogTimer !== null) {
            window.clearTimeout(pairWatchdogTimer);
            pairWatchdogTimer = null;
          }
          stopPeers?.();
          stopPeers = null;
          stopInviteAnswer?.();
          stopInviteAnswer = null;
          stopRenegWatch?.();
          stopRenegWatch = null;
        };
        quickMatchQueueCleanupRef.current = cleanupCloudRun;

        void joinCloudMatchmakingQueue({
          ticketKey,
          uid: curUid,
          numericId: curNumericId,
          name: s.playerName || 'بطل الساحة',
          matchSize: opts.matchSize,
          ranked: opts.ranked,
          mmr: liveOpsRef.current.ranked.mmr,
          sessionNonce: cleanNonce,
        }).then((mode) => {
          if (
            disposed ||
            mode === 'error' ||
            !quickMatchSearchConfigRef.current.active ||
            lanClientRef.current?.getTransportMode() === 'ws'
          ) {
            return;
          }

          elapsedTimer = window.setInterval(() => {
            if (disposed || !quickMatchSearchConfigRef.current.active) return;
            const elapsedSec = Math.floor((Date.now() - startedAtMs) / 1000);
            if (elapsedSec >= 90) {
              stopCloudQuickMatch(true);
              lanClientRef.current?.leaveQuickMatch();
              setQuickMatchState((prev) =>
                prev.searching
                  ? {
                      ...prev,
                      searching: false,
                      queueSize: 0,
                      elapsedSec: 90,
                      timedOut: true,
                      foundNotice: isEn
                        ? 'No real players found within 90s — try another mode or invite a friend.'
                        : 'لم يتم العثور على لاعبين حقيقيين خلال 90 ثانية — جرّب نمطاً آخر أو ادعُ صديقاً.',
                    }
                  : prev
              );
              return;
            }
            const windowMmr = Math.min(2000, 120 + Math.floor(elapsedSec / 6) * 80);
            setQuickMatchState((prev) =>
              prev.searching
                ? {
                    ...prev,
                    elapsedSec,
                    windowMmr,
                  }
                : prev
            );
          }, 1000);

          heartbeatTimer = window.setInterval(() => {
            if (disposed || !quickMatchSearchConfigRef.current.active) return;
            void heartbeatCloudMatchmakingQueue({
              mode,
              ticketKey,
              uid: curUid,
              numericId: curNumericId,
            });
          }, 6000);

          stopPeers = subscribeCloudMatchmakingPeers({
            mode,
            myTicketKey: ticketKey,
            myUid: curUid,
            matchSize: opts.matchSize,
            ranked: opts.ranked,
            onPeers: (peers: CloudQuickMatchTicket[]) => {
              if (disposed) return;
              const cfg = quickMatchSearchConfigRef.current;
              if (!cfg.active || cfg.claimed || lanClientRef.current?.getTransportMode() === 'ws') {
                return;
              }

              setQuickMatchState((prev) =>
                prev.searching
                  ? { ...prev, queueSize: Math.max(prev.queueSize, 1 + peers.length) }
                  : prev
              );

              if (peers.length === 0 || cfg.startedPairing) return;

              const myMmr = liveOpsRef.current.ranked.mmr || STARTING_MMR;
              const sortedByMmr = [...peers].sort(
                (a, b) =>
                  Math.abs(a.mmr - myMmr) - Math.abs(b.mmr - myMmr) ||
                  a.ticketKey.localeCompare(b.ticketKey)
              );
              const opp = sortedByMmr[0];
              if (!opp) return;

              cfg.startedPairing = true;
              cfg.opponentAvgMmr = opp.mmr || STARTING_MMR;

              if (ticketKey < opp.ticketKey) {
                // This client acts as P2P Host and pushes the WebRTC Offer via RTDB
                const social = socialRef.current;
                const liveClient = lanClientRef.current;
                if (!social || !liveClient) {
                  cfg.startedPairing = false;
                  return;
                }
                liveClient.leaveQuickMatch();

                const curSettings = settingsRef.current;
                setQuickMatchState((prev) =>
                  prev.searching
                    ? {
                        ...prev,
                        foundNotice:
                          curSettings.language === 'en'
                            ? `Opponent found: ${opp.name} — connecting...`
                            : `تم العثور على خصم: ${opp.name} — جارٍ الربط...`,
                      }
                    : prev
                );

                void (async () => {
                  try {
                    liveClient.ensureHostLobbyRoom({
                      hostName: curSettings.playerName || 'المضيف',
                      roomName: 'Quick Match',
                      mapTheme: curSettings.arenaTheme,
                      arenaLayout: curSettings.arenaLayout,
                      durationSec: curSettings.matchDurationSec,
                      matchSize: opts.matchSize,
                      botFill: false,
                      custom: curSettings.p1Custom,
                    });

                    let createdInviteId: string | null = null;
                    const queuedHostIce: RTCIceCandidateInit[] = [];
                    const { offerSdp, peerId } = await liveClient.createOnlineOffer(
                      (cand) => {
                        if (createdInviteId) {
                          void social.pushHostIceCandidate(createdInviteId, cand);
                        } else {
                          queuedHostIce.push(cand);
                        }
                      },
                      (sig) => {
                        if (createdInviteId) {
                          void social.sendLobbyRenegotiate(createdInviteId, 'host', sig.kind, sig.sdp);
                        }
                      }
                    );

                    if (disposed || !cfg.active || cfg.claimed) return;

                    const inviteId = await social.sendQuickMatchOfferInvite({
                      targetUid: opp.uid,
                      targetNumericId: opp.numericId,
                      targetName: opp.name,
                      ranked: opts.ranked,
                      roomConfig: {
                        name: 'Quick Match',
                        mapTheme: curSettings.arenaTheme,
                        arenaLayout: curSettings.arenaLayout,
                        durationSec: curSettings.matchDurationSec,
                        matchSize: opts.matchSize,
                        botFill: false,
                      },
                      offerSdp,
                    });

                    if (!inviteId || disposed || !cfg.active || cfg.claimed) {
                      if (inviteId) void social.cancelLobbyInvite(inviteId);
                      cfg.startedPairing = false;
                      return;
                    }

                    createdInviteId = inviteId;
                    cfg.activeHostInviteId = inviteId;
                    for (const cand of queuedHostIce) {
                      void social.pushHostIceCandidate(inviteId, cand);
                    }

                    stopInviteAnswer?.();
                    stopRenegWatch?.();
                    let qmAnswered = false;
                    const stopAnswerSub = social.listenForInviteAnswer(
                      inviteId,
                      async (ans) => {
                        if (!qmAnswered) {
                          qmAnswered = true;
                          stopInviteAnswer = null;
                          stopRenegWatch = null;
                          liveClient.attachOnlineHostSignalingCleanup(peerId, () => {
                            stopAnswerSub();
                            stopRenegSub();
                          });
                        }
                        try {
                          await liveClient.completeOnlineAnswer(peerId, ans.answerSdp);
                        } catch {
                          // Watchdog below resets if DataChannel fails to open
                        }
                      },
                      (guestCand) => {
                        void liveClient.addOnlineHostIceCandidate(peerId, guestCand);
                      },
                      () => {
                        if (!disposed && cfg.active && !cfg.claimed) {
                          cfg.startedPairing = false;
                          cfg.activeHostInviteId = null;
                          setQuickMatchState((prev) =>
                            prev.searching ? { ...prev, foundNotice: null } : prev
                          );
                        }
                      }
                    );
                    const stopRenegSub = social.listenForLobbyRenegotiate(inviteId, 'host', (sig) => {
                      void liveClient.handleOnlineHostRenegotiate(peerId, sig);
                    });
                    stopInviteAnswer = stopAnswerSub;
                    stopRenegWatch = stopRenegSub;

                    if (pairWatchdogTimer !== null) window.clearTimeout(pairWatchdogTimer);
                    pairWatchdogTimer = window.setTimeout(() => {
                      pairWatchdogTimer = null;
                      if (!disposed && cfg.active && !cfg.claimed && !qmAnswered) {
                        stopInviteAnswer?.();
                        stopInviteAnswer = null;
                        stopRenegWatch?.();
                        stopRenegWatch = null;
                        if (cfg.activeHostInviteId) {
                          void social.cancelLobbyInvite(cfg.activeHostInviteId);
                          cfg.activeHostInviteId = null;
                        }
                        cfg.startedPairing = false;
                        setQuickMatchState((prev) =>
                          prev.searching ? { ...prev, foundNotice: null } : prev
                        );
                      }
                    }, 18000);
                  } catch {
                    if (!disposed && cfg.active && !cfg.claimed) {
                      cfg.startedPairing = false;
                      setQuickMatchState((prev) =>
                        prev.searching ? { ...prev, foundNotice: null } : prev
                      );
                    }
                  }
                })();
              } else {
                // Peer has smaller ticketKey -> wait for incoming quick match offer, unlock if timed out
                if (pairWatchdogTimer !== null) window.clearTimeout(pairWatchdogTimer);
                pairWatchdogTimer = window.setTimeout(() => {
                  pairWatchdogTimer = null;
                  if (!disposed && cfg.active && !cfg.claimed) {
                    cfg.startedPairing = false;
                  }
                }, 18000);
              }
            },
          });
        });
      }
    },
    [stopCloudQuickMatch]
  );

  const handleCancelQuickMatch = useCallback(() => {
    stopCloudQuickMatch(true);
    lanClientRef.current?.leaveQuickMatch();
    setQuickMatchState((prev) => ({
      ...prev,
      searching: false,
      queueSize: 0,
      elapsedSec: 0,
      timedOut: false,
      foundNotice: null,
    }));
  }, [stopCloudQuickMatch]);

  const handleClaimDailyLogin = useCallback(() => {
    const res = claimDailyLoginReward(liveOpsRef.current);
    if (!res.claimed) return;
    liveOpsRef.current = res.nextState;
    setLiveOps(res.nextState);
    awardCoins(res.coins);
    grantBonusXp(res.xp);
    void pushCloudSave({ liveOps: res.nextState }, true);
  }, [awardCoins, grantBonusXp, pushCloudSave]);

  const handleClaimQuest = useCallback(
    (questId: string) => {
      const res = claimDailyQuest(liveOpsRef.current, questId);
      if (!res.claimed) return;
      liveOpsRef.current = res.nextState;
      setLiveOps(res.nextState);
      awardCoins(res.coins);
      grantBonusXp(res.xp);
      void pushCloudSave({ liveOps: res.nextState }, true);
    },
    [awardCoins, grantBonusXp, pushCloudSave]
  );

  const handleClaimSeasonReward = useCallback(
    (tierId: RankTierId) => {
      const res = claimSeasonTierReward(liveOpsRef.current, tierId);
      if (!res.claimed) return;
      liveOpsRef.current = res.nextState;
      setLiveOps(res.nextState);
      awardCoins(res.coins);
      grantBonusXp(res.xp);
      void pushCloudSave({ liveOps: res.nextState }, true);
    },
    [awardCoins, grantBonusXp, pushCloudSave]
  );

  const handleFirstTimeNameConfirm = useCallback(
    (cleanName: string) => {
      const clean = cleanName.trim().replace(/\s+/g, ' ').slice(0, 18);
      if (clean.length < 2) return;
      let nextSnapshot: PersistedGameSettings | null = null;
      setSettings((prev) => {
        const next: PersistedGameSettings = {
          ...prev,
          playerName: clean,
          nameChosen: true,
        };
        settingsRef.current = next;
        savePersistedSettings(next);
        nextSnapshot = next;
        return next;
      });
      controllerRef.current?.setPlayerName(clean);
      lanClientRef.current?.updateCustomization(settingsRef.current.p1Custom, clean);
      if (nextSnapshot) {
        void pushCloudSave({ settings: nextSnapshot }, true);
        void reportLeaderboardNow(liveOpsRef.current, accountProfileRef.current);
      }
      if (!isTutorialCompleted()) {
        autoStartupTrainingDoneRef.current = true;
        setGoalBanner(null);
        clearGoalBlastFx();
        setEventBanner(null);
        setSubModal(null);
        setLanOpen(false);
        setPaused(false);
        replayActiveRef.current = false;
        setInMainMenu(false);
        setCameraPreset('chase');
        ballCamRef.current = false;
        setBallCam(false);
        audioRef.current?.setEnabled(settingsRef.current.soundEnabled);
        audioRef.current?.unlockContext();
        audioRef.current?.stopSceneAudio(false);
        requestAppFullscreen(settingsRef.current.devicePlatform === 'mobile');
        controllerRef.current?.startOnboarding();
      } else if (!isRegularMenusGuideDone()) {
        setMenusTourStep('m1_play');
      } else if (
        tourStateRef.current.step === 'idle' &&
        !tourStateRef.current.completed &&
        !tourStateRef.current.skipped
      ) {
        const nextTour: ProgressiveTourState = {
          ...tourStateRef.current,
          step: 'p1_open_setup',
          active: true,
          mandatory: false,
          isReplay: false,
        };
        tourStateRef.current = nextTour;
        setTourState(nextTour);
        saveProgressiveTourState(nextTour);
      }
    },
    [clearGoalBlastFx, pushCloudSave, reportLeaderboardNow, requestAppFullscreen]
  );

  const handleChangePlayerName = useCallback(
    (rawNewName: string): { ok: boolean; error?: string } => {
      const cur = settingsRef.current;
      const isEn = cur.language === 'en';
      const clean = rawNewName.trim().replace(/\s+/g, ' ').slice(0, 18);
      if (clean.length < 2) {
        return {
          ok: false,
          error: isEn ? 'Name must be at least 2 characters.' : 'الاسم يجب أن يكون حرفين على الأقل.',
        };
      }
      if (clean === DEFAULT_PLAYER_NAME || clean.toLowerCase() === 'arena hero') {
        return {
          ok: false,
          error: isEn ? 'Please choose a unique name.' : 'اختر اسماً خاصاً بدلاً من الاسم الافتراضي.',
        };
      }
      const isPaid = Boolean(cur.nameChosen);
      if (isPaid && clean === cur.playerName) {
        return {
          ok: false,
          error: isEn ? 'This is already your current name.' : 'هذا هو اسمك الحالي بالفعل.',
        };
      }
      if (isPaid && cur.coins < NAME_CHANGE_COIN_COST) {
        return {
          ok: false,
          error: isEn
            ? `Not enough coins! Need ${NAME_CHANGE_COIN_COST} in-game coins.`
            : `رصيدك غير كافٍ! تحتاج ${NAME_CHANGE_COIN_COST} عملة من داخل اللعبة.`,
        };
      }
      const nextCoins = isPaid ? Math.max(0, cur.coins - NAME_CHANGE_COIN_COST) : cur.coins;
      const next: PersistedGameSettings = {
        ...cur,
        playerName: clean,
        nameChosen: true,
        coins: nextCoins,
      };
      settingsRef.current = next;
      savePersistedSettings(next);
      setSettings(next);
      controllerRef.current?.setPlayerName(clean);
      lanClientRef.current?.updateCustomization(next.p1Custom, clean);
      void pushCloudSave({ settings: next }, true);
      void reportLeaderboardNow(liveOpsRef.current, accountProfileRef.current);
      return { ok: true };
    },
    [pushCloudSave, reportLeaderboardNow]
  );

  // Initialize LAN WebSocket client once
  useEffect(() => {
    const client = new LanMultiplayerClient();
    client.setSocialPlayerId(numericId);
    lanClientRef.current = client;

    client.setCallbacks({
      onStatusChange: (connected, urls, ping, endpointLabel) => {
        setLanConnected(connected);
        setLanUrls(urls);
        setLanPingMs(ping);
        setLanEndpointLabel(endpointLabel);
        setLobbyRole(client.getP2PMode());
      },
      onRoomsList: (rooms) => setLanRooms(rooms),
      onRoomCreated: (room, urls) => {
        setLanUrls(urls);
        setLanError(null);
        activeLobbyRef.current = { role: 'host', room };
        setLanRoomInfo(room);
        setHostCreatedRoom(room.status === 'waiting' ? room : null);
        setLanSlots(room.slots);
        setLobbyRole('host');
        const cid =
          client.getClientId() ||
          room.slots.find((s) => !s.isBot && s.isHost && s.playerId)?.playerId ||
          '';
        if (cid) {
          setLanMyClientId(cid);
          lanMyClientIdRef.current = cid;
        }
        const hostSlot = cid ? room.slots.find((s) => !s.isBot && s.playerId === cid)?.slotIndex : undefined;
        if (hostSlot !== undefined) {
          setLanMySlot(hostSlot);
          lanMySlotRef.current = hostSlot;
        } else {
          setLanMySlot(null);
          lanMySlotRef.current = null;
        }
        const members = client.getLobbyMembers();
        lobbyMembersRef.current = members;
        setLobbyMembers(members);
        controllerRef.current?.setLobbyMembers?.(members);
        const partner = client.getLobbyPartner();
        lobbyPartnerRef.current = partner;
        setLobbyPartner(partner);
        if (room.status === 'playing' && matchStateRef.current.isLanMatch) {
          controllerRef.current?.updateLanRoster(
            room.slots,
            hostSlot ?? lanMySlotRef.current,
            undefined,
            room.playerCount,
            cid
          );
        }
        if (typeof window !== 'undefined' && window.location.search) {
          window.history.replaceState(
            { ...(window.history.state || {}), taimeBackGuard: true },
            '',
            window.location.pathname
          );
        }
      },
      onRoomJoined: (room) => {
        setLanError(null);
        if (pendingAcceptInviteIdRef.current) {
          const acceptedId = pendingAcceptInviteIdRef.current;
          pendingAcceptInviteIdRef.current = null;
          void socialRef.current?.declineLobbyInvite(acceptedId);
        }
        activeLobbyRef.current = { role: 'guest', room };
        setLanRoomInfo(room);
        setHostCreatedRoom(null);
        setLanSlots(room.slots);
        setLobbyRole('guest');
        const cid = lanMyClientIdRef.current || client.getClientId();
        const found = cid ? room.slots.find((s) => !s.isBot && s.playerId === cid) : undefined;
        if (found) {
          setLanMySlot(found.slotIndex);
          lanMySlotRef.current = found.slotIndex;
        } else {
          setLanMySlot(null);
          lanMySlotRef.current = null;
        }
        const members = client.getLobbyMembers();
        lobbyMembersRef.current = members;
        setLobbyMembers(members);
        controllerRef.current?.setLobbyMembers?.(members);
        const partner = client.getLobbyPartner();
        lobbyPartnerRef.current = partner;
        setLobbyPartner(partner);
        if (typeof window !== 'undefined' && window.location.search) {
          window.history.replaceState(
            { ...(window.history.state || {}), taimeBackGuard: true },
            '',
            window.location.pathname
          );
        }
      },
      onLobbyPartnerChange: (partner) => {
        lobbyPartnerRef.current = partner;
        setLobbyPartner(partner);
        if (!controllerRef.current?.setLobbyMembers) {
          controllerRef.current?.setLobbyPartner(partner);
        }
      },
      onLobbyMembersChange: (members) => {
        lobbyMembersRef.current = members;
        setLobbyMembers(members);
        controllerRef.current?.setLobbyMembers?.(members);
        const firstPartner = members.length > 0 ? { name: members[0].name, custom: members[0].custom } : null;
        lobbyPartnerRef.current = firstPartner;
        setLobbyPartner(firstPartner);
      },
      onGuestJoined: (_name, _custom, room) => {
        if (activeLobbyRef.current) {
          activeLobbyRef.current = { ...activeLobbyRef.current, room };
        }
        setLanRoomInfo(room);
        setLanSlots(room.slots);
        setLobbyRole(client.getP2PMode());
        const members = client.getLobbyMembers();
        lobbyMembersRef.current = members;
        setLobbyMembers(members);
        controllerRef.current?.setLobbyMembers?.(members);
        const partner = client.getLobbyPartner();
        lobbyPartnerRef.current = partner;
        setLobbyPartner(partner);
        const joinedIds = new Set(members.map((m) => m.id));
        setInvitingFriendIds((prev) => prev.filter((id) => !joinedIds.has(id)));
        for (const id of joinedIds) {
          const cleanup = inviteCleanupsRef.current.get(id);
          if (cleanup) {
            cleanup();
            inviteCleanupsRef.current.delete(id);
          }
        }
        if (activeLobbyRef.current?.role === 'host' && room.status === 'waiting') {
          setHostCreatedRoom(room);
        }
        const qmCfg = quickMatchSearchConfigRef.current;
        if (qmCfg.active && !qmCfg.claimed && client.getP2PMode() === 'host') {
          qmCfg.claimed = true;
          qmCfg.active = false;
          client.leaveQuickMatch();
          stopCloudQuickMatch(false);
          const matchId = `qm_p2p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
          activeMatchIsRankedRef.current = qmCfg.ranked;
          activeMatchIsQuickMatchRef.current = true;
          lastQuickMatchOnlineRankedRef.current = qmCfg.ranked;
          activeOnlineMatchIdRef.current = matchId;
          activeMatchOpponentAvgMmrRef.current = qmCfg.opponentAvgMmr || STARTING_MMR;
          const curS = settingsRef.current;
          setQuickMatchState((prev) => ({
            ...prev,
            searching: false,
            queueSize: 0,
            elapsedSec: 0,
            timedOut: false,
            foundNotice: null,
          }));
          client.assignQuickMatchTeamsAndStart({
            mapTheme: curS.arenaTheme,
            durationSec: curS.matchDurationSec,
            arenaLayout: curS.arenaLayout,
            ranked: qmCfg.ranked,
            matchId,
          });
          return;
        }
        if (room.status === 'playing') {
          const cid = lanMyClientIdRef.current || client.getClientId();
          controllerRef.current?.updateLanRoster(
            room.slots,
            lanMySlotRef.current,
            undefined,
            room.playerCount,
            cid
          );
        }
      },
      onGuestLeft: () => {
        const curRoom = activeLobbyRef.current?.room;
        if (curRoom && activeLobbyRef.current) {
          const nextCount = Math.max(1, curRoom.playerCount - 1);
          const nextRoom = { ...curRoom, playerCount: nextCount };
          activeLobbyRef.current = { ...activeLobbyRef.current, room: nextRoom };
          setLanRoomInfo(nextRoom);
          if (activeLobbyRef.current.role === 'host' && nextRoom.status === 'waiting') {
            setHostCreatedRoom(nextRoom);
          }
        }
        const members = client.getLobbyMembers();
        lobbyMembersRef.current = members;
        setLobbyMembers(members);
        controllerRef.current?.setLobbyMembers?.(members);
        const partner = client.getLobbyPartner();
        lobbyPartnerRef.current = partner;
        setLobbyPartner(partner);
      },
      onRoomClosed: (reason) => {
        pendingAcceptInviteIdRef.current = null;
        for (const cleanup of inviteCleanupsRef.current.values()) {
          cleanup();
        }
        inviteCleanupsRef.current.clear();
        activeLobbyRef.current = null;
        lobbyPartnerRef.current = null;
        lobbyMembersRef.current = [];
        setTeamSelectOpen(false);
        setLanRoomInfo(null);
        setHostCreatedRoom(null);
        setLanSlots([]);
        setLanMyClientId('');
        lanMyClientIdRef.current = '';
        setLanMySlot(null);
        lanMySlotRef.current = null;
        setLanTeamError(null);
        setLobbyRole('none');
        setLobbyPartner(null);
        setLobbyMembers([]);
        controllerRef.current?.setLobbyMembers?.([]);
        controllerRef.current?.setLobbyPartner(null);
        setInvitingFriendIds([]);
        activeMatchIsQuickMatchRef.current = false;
        const wasKicked = reason === 'kicked';
        const kickedMsg =
          settingsRef.current.language === 'en'
            ? 'You were kicked from the lobby by the host.'
            : 'تم طردك من اللوبي من قِبل المضيف.';
        if (!inMainMenuRef.current && matchStateRef.current.isLanMatch) {
          setLanError(
            wasKicked
              ? kickedMsg
              : settingsRef.current.language === 'en'
                ? 'Host left the room and the session ended.'
                : 'غادر المضيف الغرفة وانتهت الجلسة.'
          );
          if (!wasKicked) {
            setLanOpen(true);
          }
          setPaused(false);
          setSubModal(null);
          setGoalBanner(null);
          clearGoalBlastFx();
          replayActiveRef.current = false;
          audioRef.current?.stopSceneAudio(true);
          setInMainMenu(true);
          controllerRef.current?.exitLanMatch();
          controllerRef.current?.enterMenuShowcase();
        }
        if (wasKicked) {
          setLanError(kickedMsg);
          setRoomSocialToast({
            kind: 'kicked',
            fromId: '',
            fromName: kickedMsg,
          });
          if (roomSocialToastTimerRef.current !== null) {
            window.clearTimeout(roomSocialToastTimerRef.current);
          }
          roomSocialToastTimerRef.current = window.setTimeout(() => {
            setRoomSocialToast((prev) => (prev?.kind === 'kicked' ? null : prev));
            roomSocialToastTimerRef.current = null;
          }, 6000);
        }
      },
      onRoomError: (err) => {
        pendingAcceptInviteIdRef.current = null;
        setLanError(err);
        setQuickMatchState((prev) =>
          prev.searching ? { ...prev, searching: false, queueSize: 0, foundNotice: err } : prev
        );
        if (teamSelectOpenRef.current) {
          setLanTeamError(err);
        }
      },
      onMatchStarted: (room, myClientId, mySlot) => {
        if (quickMatchSearchConfigRef.current.active) {
          quickMatchSearchConfigRef.current.active = false;
          quickMatchSearchConfigRef.current.claimed = true;
          stopCloudQuickMatch(false);
        }
        const rawActiveRole = client.getActiveRole();
        const lobbyRole: 'host' | 'guest' =
          rawActiveRole === 'host' || rawActiveRole === 'guest'
            ? rawActiveRole
            : activeLobbyRef.current?.role ?? 'guest';
        const resolvedMySlot: SlotIndex | null =
          mySlot !== null && mySlot !== undefined
            ? mySlot
            : (room.slots.find((s) => !s.isBot && s.playerId === myClientId)?.slotIndex ??
              (lobbyRole === 'host' ? 0 : null));
        activeLobbyRef.current = { role: lobbyRole, room };
        setLobbyRole(lobbyRole);
        setLanRoomInfo(room);
        setHostCreatedRoom(null);
        setLanMyClientId(myClientId);
        lanMyClientIdRef.current = myClientId;
        setLanMySlot(resolvedMySlot);
        lanMySlotRef.current = resolvedMySlot;
        setLanSlots(room.slots);
        setLanTeamError(null);
        setLanError(null);
        setLanOpen(false);
        setMenuMatchSetupOpen(false);
        setExitGameConfirmOpen(false);
        setLiveOpsOpen(false);
        setRankedOpen(false);
        setProfileOpen(false);
        setFriendsOpen(false);
        setQuickMatchState((prev) => ({
          ...prev,
          searching: false,
          queueSize: 0,
          elapsedSec: 0,
          timedOut: false,
          foundNotice: null,
        }));
        setHudEditorOpen(false);
        setSubModal(null);
        setPaused(false);
        setScoreboardOpen(false);
        setQuickChatOpen(false);
        setRematchVotes({ readyIds: [], totalHumans: 1 });
        setSpectateTargetLabel(
          settingsRef.current.language === 'en' ? 'Free Stadium Cam' : 'كاميرا حرة للملعب'
        );
        setGoalBanner(null);
        clearGoalBlastFx();
        setEventBanner(null);
        setMatchCoinsEarned(0);
        setMatchXpReport(null);
        setMatchRankedReport(null);
        setPodiumScoreboardVisible(false);
        matchEndAwardedRef.current = false;
        activeOnlineMatchIdRef.current = room.activeMatchId || null;
        if (room.isRankedMatch !== undefined) {
          activeMatchIsRankedRef.current = Boolean(room.isRankedMatch);
        } else if (activeMatchIsQuickMatchRef.current) {
          activeMatchIsRankedRef.current = lastQuickMatchOnlineRankedRef.current;
        }
        replayActiveRef.current = false;
        setInMainMenu(false);
        setTeamSelectOpen(resolvedMySlot === null);
        setCameraPreset('chase');
        ballCamRef.current = true;
        setBallCam(true);
        audioRef.current?.setEnabled(settingsRef.current.soundEnabled);
        audioRef.current?.stopSceneAudio(false);

        controllerRef.current?.startLanMatch(
          {
            role: lobbyRole,
            myClientId,
            mySlot: resolvedMySlot,
            matchSize: room.matchSize,
            durationSec: room.durationSec,
            arenaTheme: room.mapTheme,
            arenaLayout: room.arenaLayout ?? settingsRef.current.arenaLayout,
            slots: room.slots,
            botFill: room.botFill,
            playerCount: room.playerCount,
          },
          client
        );
      },
      onTeamAssigned: (mySlot, slots, room) => {
        if (activeLobbyRef.current) {
          activeLobbyRef.current = { ...activeLobbyRef.current, room };
        }
        setLanRoomInfo(room);
        setLanSlots(slots);
        setLanMySlot(mySlot);
        lanMySlotRef.current = mySlot;
        setLanTeamError(null);
        setTeamSelectOpen(false);
        const cid = lanMyClientIdRef.current || client.getClientId();
        controllerRef.current?.updateLanRoster(slots, mySlot, undefined, room.playerCount, cid);
      },
      onRosterUpdated: (room, slots, notice) => {
        if (activeLobbyRef.current) {
          activeLobbyRef.current = { ...activeLobbyRef.current, room };
        }
        setLanRoomInfo(room);
        setLanSlots(slots);
        if (activeLobbyRef.current?.role === 'host' && room.status === 'waiting') {
          setHostCreatedRoom(room);
        }
        const members = client.getLobbyMembers();
        lobbyMembersRef.current = members;
        setLobbyMembers(members);
        controllerRef.current?.setLobbyMembers?.(members);
        const partner = client.getLobbyPartner();
        lobbyPartnerRef.current = partner;
        setLobbyPartner(partner);
        const cid = lanMyClientIdRef.current || client.getClientId();
        const found = cid ? slots.find((s) => !s.isBot && s.playerId === cid) : undefined;
        const resolvedSlot = found ? found.slotIndex : lanMySlotRef.current;
        setLanMySlot(resolvedSlot);
        lanMySlotRef.current = resolvedSlot;
        controllerRef.current?.updateLanRoster(slots, resolvedSlot, notice, room.playerCount, cid);
      },
      onReturnedToLobby: (room, forceReturn) => {
        const curRole = activeLobbyRef.current?.role ?? client.getP2PMode();
        if (curRole !== 'none') {
          activeLobbyRef.current = { role: curRole, room };
          setLobbyRole(curRole);
        }
        setLanRoomInfo(room);
        setLanSlots(room.slots);
        if (curRole === 'host') {
          setHostCreatedRoom(room);
        }
        const members = client.getLobbyMembers();
        lobbyMembersRef.current = members;
        setLobbyMembers(members);
        controllerRef.current?.setLobbyMembers?.(members);
        const partner = client.getLobbyPartner();
        lobbyPartnerRef.current = partner;
        setLobbyPartner(partner);

        if (forceReturn && !inMainMenuRef.current && matchStateRef.current.isLanMatch && curRole === 'guest') {
          controllerRef.current?.exitLanMatch();
          matchStateRef.current = {
            ...matchStateRef.current,
            isLanMatch: false,
            lanRole: null,
            lanHasRemotePlayers: false,
          };
          replayActiveRef.current = false;
          audioRef.current?.stopSceneAudio(true);
          setTeamSelectOpen(false);
          setLanTeamError(null);
          setScoreboardOpen(false);
          setQuickChatOpen(false);
          setQuickChatFeed([]);
          setRematchVotes({ readyIds: [], totalHumans: 1 });
          setPaused(false);
          setSubModal(null);
          setGoalBanner(null);
          clearGoalBlastFx();
          setInMainMenu(true);
          controllerRef.current?.enterMenuShowcase();
        }
      },
      onQuickChat: (msg) => {
        setQuickChatFeed((prev) => [...prev.slice(-3), msg]);
        window.setTimeout(() => {
          setQuickChatFeed((prev) => prev.filter((item) => item.id !== msg.id));
        }, 4200);
      },
      onQuickMatchStatus: (st) => {
        if (st.timedOut) {
          const isEn = settingsRef.current.language === 'en';
          setQuickMatchState((prev) => ({
            ...prev,
            searching: false,
            queueSize: 0,
            elapsedSec: st.elapsedSec,
            windowMmr: st.windowMmr,
            neededPlayers: st.neededPlayers,
            timedOut: true,
            foundNotice: isEn
              ? 'No real players found within 90s — try another mode or invite a friend.'
              : 'لم يتم العثور على لاعبين حقيقيين خلال 90 ثانية — جرّب نمطاً آخر أو ادعُ صديقاً.',
          }));
          return;
        }
        setQuickMatchState((prev) => ({
          ...prev,
          searching: st.queued,
          queueSize: st.queueSize,
          matchSize: st.queued ? st.matchSize : prev.matchSize,
          ranked: st.queued ? st.ranked : prev.ranked,
          elapsedSec: st.elapsedSec,
          windowMmr: st.windowMmr,
          neededPlayers: st.neededPlayers,
          timedOut: false,
        }));
      },
      onQuickMatchFound: (info) => {
        if (quickMatchSearchConfigRef.current.active || !quickMatchSearchConfigRef.current.claimed) {
          quickMatchSearchConfigRef.current.active = false;
          quickMatchSearchConfigRef.current.claimed = true;
          stopCloudQuickMatch(true);
        }
        activeMatchIsRankedRef.current = info.ranked;
        activeMatchIsQuickMatchRef.current = true;
        lastQuickMatchOnlineRankedRef.current = info.ranked;
        activeOnlineMatchIdRef.current = info.matchId || null;
        activeMatchOpponentAvgMmrRef.current = info.opponentMmr || STARTING_MMR;
        const opp = info.opponentName || (settingsRef.current.language === 'en' ? 'Opponent' : 'الخصم');
        setQuickMatchState({
          searching: false,
          queueSize: 0,
          matchSize: info.matchSize,
          ranked: info.ranked,
          elapsedSec: 0,
          timedOut: false,
          foundNotice:
            settingsRef.current.language === 'en'
              ? `Match found vs ${opp} (#${info.code}) — launching...`
              : `تم العثور على خصم: ${opp} (#${info.code}) — جارٍ بدء المباراة...`,
        });
        window.setTimeout(() => {
          setLiveOpsOpen(false);
          setRankedOpen(false);
          setQuickMatchState((prev) => ({ ...prev, foundNotice: null }));
        }, 320);
      },
      onRematchStatus: (readyIds, totalHumans) => {
        setRematchVotes({ readyIds, totalHumans });
      },
      onRoomFriendSignal: (signal) => {
        const evt = socialRef.current?.receiveRoomFriendSignal(signal);
        if (!evt) return;
        if (roomSocialToastTimerRef.current !== null) {
          window.clearTimeout(roomSocialToastTimerRef.current);
        }
        setRoomSocialToast(evt);
        roomSocialToastTimerRef.current = window.setTimeout(() => {
          setRoomSocialToast(null);
          roomSocialToastTimerRef.current = null;
        }, 6000);
      },
    });

    client.connectWs();

    return () => {
      if (roomSocialToastTimerRef.current !== null) {
        window.clearTimeout(roomSocialToastTimerRef.current);
        roomSocialToastTimerRef.current = null;
      }
      client.dispose();
      lanClientRef.current = null;
    };
  }, []);

  useEffect(() => {
    lanClientRef.current?.setSocialPlayerId(numericId);
  }, [numericId]);

  useEffect(() => {
    controllerRef.current?.setRenderSuspended(
      Boolean(subModal) ||
        lanOpen ||
        hudEditorOpen ||
        redeemOpen ||
        liveOpsOpen ||
        rankedOpen ||
        profileOpen ||
        friendsOpen
    );
    return () => {
      controllerRef.current?.setRenderSuspended(false);
    };
  }, [
    subModal,
    lanOpen,
    hudEditorOpen,
    redeemOpen,
    liveOpsOpen,
    rankedOpen,
    profileOpen,
    friendsOpen,
  ]);

  useEffect(() => {
    if (inMainMenu || !matchState.isLanMatch || matchState.lanRole !== 'guest') return;
    if (matchState.hostPaused) {
      audioRef.current?.stopSceneAudio(true);
    } else if (!pausedRef.current) {
      audioRef.current?.setLoopsMuted(replayActiveRef.current);
    } else {
      audioRef.current?.stopSceneAudio(false);
    }
  }, [inMainMenu, matchState.isLanMatch, matchState.lanRole, matchState.hostPaused]);

  const cheapestAffordableUnownedCar = useMemo(() => {
    const candidates = CAR_CATALOG.filter(
      (c) =>
        !settings.unlockedCars.includes(c.id) &&
        !c.isStoreExclusive &&
        (!c.requiredLevel || accountProfile.level >= c.requiredLevel) &&
        settings.coins >= c.price
    ).sort((a, b) => a.price - b.price);
    return candidates[0] ?? null;
  }, [settings.unlockedCars, settings.coins, accountProfile.level]);

  const updateTourState = useCallback(
    (updater: ProgressiveTourState | ((prev: ProgressiveTourState) => ProgressiveTourState)) => {
      setTourState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        tourStateRef.current = next;
        saveProgressiveTourState(next);
        return next;
      });
    },
    []
  );

  const showTourBonusBanner = useCallback((msg: string) => {
    setTourBonusBanner(msg);
    if (tourBonusTimerRef.current !== null) {
      window.clearTimeout(tourBonusTimerRef.current);
    }
    tourBonusTimerRef.current = window.setTimeout(() => {
      setTourBonusBanner(null);
      tourBonusTimerRef.current = null;
    }, 6500);
  }, []);

  // Auto-open & resume Interactive Training -> Menus Spotlight Tour -> Progressive 3-Phase Tour
  useEffect(() => {
    if (
      !loadingState.ready ||
      !loadingOverlayDone ||
      splashActive ||
      !forceUpdateState.checked ||
      forceUpdateState.required ||
      !settings.platformChosen ||
      !settings.nameChosen ||
      !inMainMenu ||
      hudEditorOpen ||
      redeemOpen
    ) {
      return;
    }

    // Startup order after Name: Interactive Training first, then Menus Spotlight Guide, then Progressive Tour
    if (!isTutorialCompleted() && !onboardingInfo && !autoStartupTrainingDoneRef.current) {
      if (subModal || lanOpen || liveOpsOpen || friendsOpen) return;
      const timer = window.setTimeout(() => {
        if (inMainMenuRef.current && !isTutorialCompleted() && !autoStartupTrainingDoneRef.current) {
          autoStartupTrainingDoneRef.current = true;
          setGoalBanner(null);
          clearGoalBlastFx();
          setEventBanner(null);
          setSubModal(null);
          setLanOpen(false);
          setPaused(false);
          replayActiveRef.current = false;
          setInMainMenu(false);
          setCameraPreset('chase');
          ballCamRef.current = false;
          setBallCam(false);
          audioRef.current?.setEnabled(settingsRef.current.soundEnabled);
          audioRef.current?.unlockContext();
          audioRef.current?.stopSceneAudio(false);
          requestAppFullscreen(settingsRef.current.devicePlatform === 'mobile');
          controllerRef.current?.startOnboarding();
        }
      }, 180);
      return () => window.clearTimeout(timer);
    }

    if (!isTutorialCompleted()) {
      return;
    }

    if (!isRegularMenusGuideDone() && !menusTourStep && !regularGuideOpen && !onboardingInfo && !tourState.active) {
      if (subModal || lanOpen || liveOpsOpen || friendsOpen) return;
      const timer = window.setTimeout(() => {
        if (inMainMenuRef.current && !isRegularMenusGuideDone() && !menusTourStepRef.current) {
          setMenusTourStep('m1_play');
        }
      }, 260);
      return () => window.clearTimeout(timer);
    }

    if (regularGuideOpen || menusTourStep) {
      return;
    }

    // Resume UI modals automatically if a tour step was active on reload/return
    if (tourState.active) {
      if (
        tourState.step === 'p1_setup_arena' ||
        tourState.step === 'p1_setup_time' ||
        tourState.step === 'p1_setup_ai_car' ||
        tourState.step === 'p1_start_match'
      ) {
        if (!menuMatchSetupOpen) setMenuMatchSetupOpen(true);
      } else if (tourState.step === 'p2_buy_car') {
        if (subModal !== 'garage') setSubModal('garage');
        if (tourGarageSectionRef.current !== 'cars') setTourGarageSection('cars');
      } else if (tourState.step.startsWith('p2_tab_')) {
        const secMap: Record<string, 'paint' | 'decals' | 'toppers' | 'flags' | 'exhaust' | 'wheels_fx'> = {
          p2_tab_paint: 'paint',
          p2_tab_decals: 'decals',
          p2_tab_toppers: 'toppers',
          p2_tab_flags: 'flags',
          p2_tab_exhaust: 'exhaust',
          p2_tab_wheels_fx: 'wheels_fx',
        };
        const wanted = secMap[tourState.step];
        if (subModal !== 'garage') setSubModal('garage');
        if (wanted && tourGarageSectionRef.current !== wanted) setTourGarageSection(wanted);
      } else if (tourState.step === 'p2_finish_garage') {
        if (subModal !== 'garage') setSubModal('garage');
      } else if (tourState.step === 'p3_account_link' || tourState.step === 'p3_friends_invite') {
        if (subModal) setSubModal(null);
        if (lanOpen) setLanOpen(false);
        if (!friendsOpen) setFriendsOpen(true);
      } else if (tourState.step === 'p3_offline_qr' || tourState.step === 'p3_offline_code') {
        if (subModal) setSubModal(null);
        if (friendsOpen) setFriendsOpen(false);
        if (!lanOpen) setLanOpen(true);
      }
      return;
    }

    if (subModal || lanOpen || liveOpsOpen || friendsOpen) {
      return;
    }

    // Trigger Mandatory Phase 2 automatically after Phase 1 match OR once player collects strong coin stash with 1 starter car
    const hasCollectedGoodCoins =
      settingsRef.current.coins >= PHASE_2_AUTO_TRIGGER_COINS &&
      settings.unlockedCars.length <= 1 &&
      cheapestAffordableUnownedCar !== null &&
      !menuMatchSetupOpen;
    if (
      !tourState.completed &&
      !tourState.skipped &&
      !tourState.phase2BonusGranted &&
      (tourState.step === 'p1_in_match' || hasCollectedGoodCoins)
    ) {
      const timer = window.setTimeout(() => {
        if (!inMainMenuRef.current) return;
        const curT = tourStateRef.current;
        if (curT.completed || curT.skipped || curT.phase2BonusGranted) return;
        const curCoins = settingsRef.current.coins;
        let bonusToGive = 0;
        if (curT.step === 'p1_in_match') {
          bonusToGive = Math.max(
            PHASE_1_COMPLETION_COIN_BONUS,
            Math.max(0, PHASE_2_MIN_COINS_BUDGET - curCoins)
          );
        } else if (curCoins < PHASE_2_MIN_COINS_BUDGET) {
          bonusToGive = PHASE_2_MIN_COINS_BUDGET - curCoins;
        }
        if (bonusToGive > 0) {
          awardCoins(bonusToGive);
        }
        showTourBonusBanner(
          settingsRef.current.language === 'en'
            ? `${bonusToGive > 0 ? `+${bonusToGive} Bonus Coins! ` : ''}Time to buy your first car & design it across the Shop!`
            : `${bonusToGive > 0 ? `مكافأة +${bonusToGive} عملة! ` : ''}حان وقت شراء أول سيارة وتصميمها بكل أقسام المتجر!`
        );
        updateTourState((prev) => ({
          ...prev,
          step: 'p2_open_garage',
          active: true,
          mandatory: !prev.isReplay,
          phase2BonusGranted: true,
        }));
      }, 360);
      return () => window.clearTimeout(timer);
    }

    // Start Phase 1 automatically right after training, name entry & menus spotlight tour
    if (!tourState.completed && !tourState.skipped && tourState.step === 'idle') {
      const timer = window.setTimeout(() => {
        if (
          inMainMenuRef.current &&
          tourStateRef.current.step === 'idle' &&
          !regularGuideOpenRef.current &&
          !menusTourStepRef.current
        ) {
          updateTourState((prev) => ({
            ...prev,
            step: 'p1_open_setup',
            active: true,
            mandatory: false,
            isReplay: false,
          }));
        }
      }, 420);
      return () => window.clearTimeout(timer);
    }
  }, [
    loadingState.ready,
    loadingOverlayDone,
    splashActive,
    forceUpdateState.checked,
    forceUpdateState.required,
    settings.platformChosen,
    settings.nameChosen,
    settings.unlockedCars.length,
    accountProfile.onboardingDone,
    inMainMenu,
    onboardingInfo,
    regularGuideOpen,
    menusTourStep,
    subModal,
    lanOpen,
    hudEditorOpen,
    redeemOpen,
    liveOpsOpen,
    friendsOpen,
    menuMatchSetupOpen,
    tourState.active,
    tourState.step,
    tourState.completed,
    tourState.skipped,
    tourState.phase2BonusGranted,
    cheapestAffordableUnownedCar,
    awardCoins,
    clearGoalBlastFx,
    requestAppFullscreen,
    showTourBonusBanner,
    updateTourState,
  ]);

  useEffect(() => {
    if (lanOpen && lanClientRef.current) {
      if (invitePrefill?.hostIp) {
        lanClientRef.current.connectLocalLanServer(invitePrefill.hostIp);
      } else {
        lanClientRef.current.refreshLocalLanRooms();
      }
    }
  }, [lanOpen, invitePrefill?.hostIp]);

  const refreshOnlineServerPlayers = useCallback(async () => {
    if (!socialRef.current) return;
    setOnlinePlayersBusy(true);
    try {
      const players = await socialRef.current.fetchOnlineServerPlayers();
      setOnlineServerPlayers(players);
    } finally {
      setOnlinePlayersBusy(false);
    }
  }, []);

  const handleRefreshFriendsState = useCallback(async () => {
    const social = socialRef.current;
    if (!social) return;
    setFriendsRefreshing(true);
    try {
      await Promise.all([
        social.refreshState(),
        social.refreshCloudFriendPresence(true),
        refreshOnlineServerPlayers(),
      ]);
    } finally {
      setFriendsRefreshing(false);
    }
  }, [refreshOnlineServerPlayers]);

  useEffect(() => {
    if (friendsOpen && socialRef.current) {
      void socialRef.current.refreshCloudFriendPresence(true);
      void socialRef.current.refreshState();
      void refreshOnlineServerPlayers();
    }
  }, [friendsOpen, refreshOnlineServerPlayers]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    setInitError(null);
    setContextLost(false);

    const audio = new StadiumAudio();
    audioRef.current = audio;
    const initSettings = settingsRef.current;
    audio.setChannelVolumes({
      sfx: initSettings.sfxVolume,
      engine: initSettings.engineVolume,
      crowd: initSettings.crowdVolume,
      music: initSettings.musicVolume,
    });
    audio.setMusicEnabled(initSettings.musicEnabled);
    audio.setEnabled(initSettings.soundEnabled);

    let controller: StadiumController | null = null;
    try {
      controller = mountStadiumScene(mount, {
        initialSettings: initSettings,
        startInMenu: true,
        onLoadingProgress: (st) => setLoadingState(st),
        onLobbyOverlayUpdate: (overlay) => setLobbyOverlay(overlay),
        onContextLostChange: (lost) => setContextLost(lost),
        onDualHudUpdate: (dual) => {
          const prev = lastDualHudRef.current;
          const p1BoostChanged = dual.p1.boost !== prev.p1.boost;
          const p1Changed =
            p1BoostChanged ||
            dual.p1.boosting !== prev.p1.boosting ||
            dual.p1.supersonic !== prev.p1.supersonic ||
            dual.p1.demolished !== prev.p1.demolished ||
            dual.p1.respawnSec !== prev.p1.respawnSec;
          const p2Changed =
            dual.p2.boost !== prev.p2.boost ||
            dual.p2.boosting !== prev.p2.boosting ||
            dual.p2.supersonic !== prev.p2.supersonic ||
            dual.p2.demolished !== prev.p2.demolished ||
            dual.p2.respawnSec !== prev.p2.respawnSec;
          if (p1Changed || p2Changed) {
            const nextP1 = { ...dual.p1 };
            const nextP2 = { ...dual.p2 };
            const nextDual = { p1: nextP1, p2: nextP2 };
            lastDualHudRef.current = nextDual;
            for (const listener of hudListenersRef.current) {
              listener(nextDual);
            }
            if (p1BoostChanged) {
              for (const bListener of boostListenersRef.current) {
                bListener(nextP1.boost);
              }
            }
          }
        },
        onVehicleAudioUpdate: (vAudio) => {
          const liveAudioAllowed =
            !inMainMenuRef.current &&
            !pausedRef.current &&
            !replayActiveRef.current &&
            matchStateRef.current.phase !== 'ended';
          if (liveAudioAllowed) {
            audio.setLoopsMuted(false);
            audio.setCarSpeed(vAudio.speedKmh);
            audio.setBoostActive(vAudio.boosting);
            audio.setBrakingSkid(vAudio.brakingSkid);
          } else {
            audio.setLoopsMuted(true);
            audio.setCarSpeed(0);
            audio.setBoostActive(false);
            audio.setBrakingSkid(false);
            audio.setBallRolling(0);
          }
        },
        onPerfStatsUpdate: (stats) => setPerfStats(stats),
        onBallImpact: (intensity, kind) => {
          if (
            inMainMenuRef.current ||
            pausedRef.current ||
            replayActiveRef.current ||
            matchStateRef.current.phase === 'ended'
          ) {
            return;
          }
          audio.playBallImpact(intensity, kind);
          if (intensity > 0.45) {
            triggerHaptic(18);
          }
        },
        onCarBump: (intensity) => {
          if (
            inMainMenuRef.current ||
            pausedRef.current ||
            replayActiveRef.current ||
            matchStateRef.current.phase === 'ended'
          ) {
            return;
          }
          audio.playCarBump(intensity);
          if (intensity > 0.5) {
            triggerHaptic(12);
          }
        },
        onCarLand: (impactSpeed) => {
          if (
            inMainMenuRef.current ||
            pausedRef.current ||
            replayActiveRef.current ||
            matchStateRef.current.phase === 'ended'
          ) {
            return;
          }
          audio.playCarLand(impactSpeed);
        },
        onBallRoll: (speedMps) => {
          if (
            !inMainMenuRef.current &&
            !pausedRef.current &&
            !replayActiveRef.current &&
            matchStateRef.current.phase !== 'ended'
          ) {
            audio.setBallRolling(speedMps);
          } else {
            audio.setBallRolling(0);
          }
        },
        onSupersonic: () => {
          if (
            !inMainMenuRef.current &&
            !pausedRef.current &&
            !replayActiveRef.current &&
            matchStateRef.current.phase !== 'ended'
          ) {
            audio.playSupersonicBoom();
          }
        },
        onBoostPickup: (isBig) => {
          if (inMainMenuRef.current || pausedRef.current || replayActiveRef.current) return;
          audio.playBoostPickup(isBig);
          if (isBig) triggerHaptic(14);
        },
        onJumpFlip: (isFlip) => {
          if (inMainMenuRef.current || pausedRef.current || replayActiveRef.current) return;
          audio.playJumpFlip(isFlip);
        },
        onDemolition: (attacker) => {
          if (!inMainMenuRef.current && !pausedRef.current && !replayActiveRef.current) {
            audio.playDemolition();
            triggerDemolitionVibration(settingsRef.current.hapticsEnabled);
          }
          const myTeam = matchStateRef.current.isLanMatch
            ? lanMySlotRef.current === null
              ? null
              : lanMySlotRef.current < 4
                ? 'blue'
                : 'orange'
            : 'blue';
          if (myTeam && attacker === myTeam && !inMainMenuRef.current && !replayActiveRef.current) {
            awardCoins(35);
            const liveRes = applyLiveMatchProgress(liveOpsRef.current, { demos: 1 });
            if (liveRes.changed) {
              liveOpsRef.current = liveRes.nextState;
              setLiveOps(liveRes.nextState);
            }
          }
        },
        onKickoffTick: (step) => {
          setKickoffStep(step);
          if (inMainMenuRef.current || pausedRef.current) return;
          if (step === 3 || step === 2 || step === 1) audio.playKickoffBeep(false);
          else if (step === 'go') audio.playKickoffBeep(true);
        },
        onClockTick: (secondsLeft) => {
          if (
            !inMainMenuRef.current &&
            !pausedRef.current &&
            !replayActiveRef.current
          ) {
            audio.playClockTick(secondsLeft);
          }
        },
        onMatchStateUpdate: (nextState) => {
          matchStateRef.current = nextState;
          setMatchState(nextState);
        },
        onStatsUpdate: (nextStats) => {
          matchStatsRef.current = nextStats;
          setMatchStats(nextStats);
        },
        onMatchEvent: (ev) => {
          setEventBanner(ev);
          if (eventTimerRef.current !== null) window.clearTimeout(eventTimerRef.current);
          eventTimerRef.current = window.setTimeout(() => {
            setEventBanner(null);
            eventTimerRef.current = null;
          }, 1850);

          const myTeam = matchStateRef.current.isLanMatch
            ? lanMySlotRef.current === null
              ? null
              : lanMySlotRef.current < 4
                ? 'blue'
                : 'orange'
            : 'blue';
          if (myTeam && ev.team === myTeam && !inMainMenuRef.current && !replayActiveRef.current) {
            if (ev.kind === 'save' || ev.label.includes('تصدي')) {
              awardCoins(25);
              const liveRes = applyLiveMatchProgress(liveOpsRef.current, { saves: 1 });
              if (liveRes.changed) {
                liveOpsRef.current = liveRes.nextState;
                setLiveOps(liveRes.nextState);
              }
            } else if (ev.kind === 'shot' && !ev.label.includes('تفجير')) {
              awardCoins(15);
              const liveRes = applyLiveMatchProgress(liveOpsRef.current, { shots: 1 });
              if (liveRes.changed) {
                liveOpsRef.current = liveRes.nextState;
                setLiveOps(liveRes.nextState);
              }
            }
          }
        },
        onMatchEnd: (winner) => {
          const myTeam = matchStateRef.current.isLanMatch
            ? lanMySlotRef.current === null
              ? null
              : lanMySlotRef.current < 4
                ? 'blue'
                : 'orange'
            : 'blue';
          const iWon = myTeam !== null && winner === myTeam;
          audio.playMatchEnd(iWon);
          if (!matchEndAwardedRef.current && !inMainMenuRef.current && myTeam !== null) {
            matchEndAwardedRef.current = true;
            const diffBonus =
              matchStateRef.current.gameMode === '1p' && !matchStateRef.current.isLanMatch
                ? matchStateRef.current.difficulty === 'impossible'
                  ? 120
                  : matchStateRef.current.difficulty === 'hard'
                    ? 50
                    : matchStateRef.current.difficulty === 'medium'
                      ? 20
                      : 0
                : 30;
            awardCoins(iWon ? 180 + diffBonus : 60);

            const curTour = tourStateRef.current;
            if (!curTour.completed && !curTour.skipped && !curTour.phase2BonusGranted) {
              const curCoins = settingsRef.current.coins;
              const bonusToGive = Math.max(
                PHASE_1_COMPLETION_COIN_BONUS,
                Math.max(0, PHASE_2_MIN_COINS_BUDGET - curCoins)
              );
              awardCoins(bonusToGive);
              showTourBonusBanner(
                settingsRef.current.language === 'en'
                  ? `+${bonusToGive} Bonus Coins! Buy your first car & design it in the 3D Shop!`
                  : `مكافأة +${bonusToGive} عملة! توجه للمتجر الآن لشراء وتصميم سيارتك الأولى!`
              );
              updateTourState((prev) => ({
                ...prev,
                step: 'p2_open_garage',
                active: true,
                mandatory: !prev.isReplay,
                phase2BonusGranted: true,
              }));
            }

            const st = matchStatsRef.current;
            const mySlotIdx = matchStateRef.current.isLanMatch ? lanMySlotRef.current : 0;
            const pStat =
              mySlotIdx !== null && st.players
                ? st.players.find((p) => p.slotIndex === mySlotIdx)
                : undefined;
            const myGoals = pStat
              ? pStat.goals
              : myTeam === 'blue'
                ? st.blueGoals
                : st.orangeGoals;
            const myShots = pStat
              ? pStat.shots
              : myTeam === 'blue'
                ? st.blueShots
                : st.orangeShots;
            const mySaves = pStat
              ? pStat.saves
              : myTeam === 'blue'
                ? st.blueSaves
                : st.orangeSaves;
            const myDemos = pStat
              ? pStat.demos
              : myTeam === 'blue'
                ? st.blueDemos
                : st.orangeDemos;

            const xpRes = awardMatchXp(accountProfileRef.current, {
              won: iWon,
              goals: myGoals,
              shots: myShots,
              saves: mySaves,
              demos: myDemos,
            });
            accountProfileRef.current = xpRes.nextProfile;
            setAccountProfile(xpRes.nextProfile);
            controller?.setPlayerLevel(xpRes.nextProfile.level);
            setMatchXpReport({
              xpGained: xpRes.xpGained,
              leveledUp: xpRes.leveledUp,
              level: xpRes.nextProfile.level,
              xp: xpRes.nextProfile.xp,
              nextReq: getXpRequiredForLevel(xpRes.nextProfile.level),
            });

            const isOnlineMatch = Boolean(
              matchStateRef.current.isLanMatch && matchStateRef.current.lanHasRemotePlayers
            );
            const isRankedMatch = activeMatchIsRankedRef.current;
            activeMatchIsRankedRef.current = false;

            const activeRoom = activeLobbyRef.current?.room ?? null;
            const resolvedMode = activeRoom?.matchSize ?? settingsRef.current.matchSize;
            const humanParticipants = activeRoom
              ? Math.max(
                  activeRoom.playerCount || 0,
                  activeRoom.slots.filter((sl) => !sl.isBot).length
                )
              : isOnlineMatch
                ? 2
                : 1;
            const participantCount = isOnlineMatch ? Math.max(2, humanParticipants) : 1;
            const winPlayers = (st.players ?? []).filter(
              (p) => p.team === (iWon ? myTeam : matchStateRef.current.winner)
            );
            const winningTop =
              winPlayers.length > 0
                ? [...winPlayers].sort((a, b) => b.points - a.points || b.goals - a.goals)[0]
                : null;
            const isMvp = Boolean(
              iWon &&
                pStat &&
                winningTop &&
                pStat.slotIndex === winningTop.slotIndex &&
                pStat.points > 0
            );
            const matchId =
              activeOnlineMatchIdRef.current ||
              (activeRoom?.code
                ? `room_${activeRoom.code}_${Date.now()}`
                : `match_${Date.now()}`);
            const opponentAvgMmr = activeMatchOpponentAvgMmrRef.current || STARTING_MMR;

            const liveOpsRes = applyMatchToLiveOps(liveOpsRef.current, {
              matchId,
              mode: resolvedMode,
              won: iWon,
              isMvp,
              goals: myGoals,
              shots: myShots,
              saves: mySaves,
              demos: myDemos,
              blueScore: st.blueGoals,
              orangeScore: st.orangeGoals,
              participantCount,
              opponentAvgMmr,
              isOnlineMatch,
              isRankedMatch,
            });
            liveOpsRef.current = liveOpsRes.nextState;
            setLiveOps(liveOpsRes.nextState);
            if (isOnlineMatch) {
              const nextTier = getRankTierInfo(
                liveOpsRes.nextState.ranked.mmr,
                liveOpsRes.nextState.ranked.highestTierId
              );
              setMatchRankedReport({
                isRanked: isRankedMatch,
                mmr: liveOpsRes.nextState.ranked.mmr,
                mmrDelta: liveOpsRes.mmrDelta,
                tierId: nextTier.id,
                tierName: settingsRef.current.language === 'en' ? nextTier.nameEn : nextTier.nameAr,
                tierDivision: nextTier.division,
                tierColor: nextTier.color,
                isMvp,
              });
              void reportLeaderboardNow(liveOpsRes.nextState, xpRes.nextProfile);

              // Server-authoritative settlement & idempotent persistence for real online matches
              const token = socialRef.current?.getSessionToken();
              if (token && participantCount >= 2) {
                void fetch(buildApiUrl('/api/ranked/complete'), {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                  },
                  body: JSON.stringify({
                    matchId,
                    name: settingsRef.current.playerName || 'بطل الساحة',
                    level: xpRes.nextProfile.level,
                    mode: resolvedMode,
                    ranked: isRankedMatch,
                    won: iWon,
                    isMvp,
                    goals: myGoals,
                    saves: mySaves,
                    shots: myShots,
                    demos: myDemos,
                    blueScore: st.blueGoals,
                    orangeScore: st.orangeGoals,
                    participantCount,
                    opponentAvgMmr,
                  }),
                })
                  .then((r) => (r.ok ? r.json() : null))
                  .then((data) => {
                    if (!data?.ok || !data.ranked) return;
                    const reconciled = applyMatchToLiveOps(liveOpsRef.current, {
                      matchId,
                      mode: resolvedMode,
                      won: iWon,
                      isMvp,
                      goals: myGoals,
                      shots: myShots,
                      saves: mySaves,
                      demos: myDemos,
                      blueScore: st.blueGoals,
                      orangeScore: st.orangeGoals,
                      participantCount,
                      opponentAvgMmr,
                      isOnlineMatch: true,
                      isRankedMatch,
                      serverSettledStats: data.ranked,
                      serverMmrDelta: data.settlement?.mmrDelta ?? liveOpsRes.mmrDelta,
                    });
                    liveOpsRef.current = reconciled.nextState;
                    setLiveOps(reconciled.nextState);
                    const srvTier = getRankTierInfo(
                      reconciled.nextState.ranked.mmr,
                      reconciled.nextState.ranked.highestTierId
                    );
                    setMatchRankedReport({
                      isRanked: isRankedMatch,
                      mmr: reconciled.nextState.ranked.mmr,
                      mmrDelta: data.settlement?.mmrDelta ?? liveOpsRes.mmrDelta,
                      tierId: srvTier.id,
                      tierName:
                        settingsRef.current.language === 'en' ? srvTier.nameEn : srvTier.nameAr,
                      tierDivision: srvTier.division,
                      tierColor: srvTier.color,
                      streakBonus: data.settlement?.streakBonus,
                      mvpBonus: data.settlement?.mvpBonus,
                      beginnerProtectionApplied: data.settlement?.beginnerProtectionApplied,
                      isMvp,
                    });
                    void pushCloudSave(
                      { profile: xpRes.nextProfile, liveOps: reconciled.nextState },
                      true
                    );
                    void reportLeaderboardNow(reconciled.nextState, xpRes.nextProfile);
                  })
                  .catch(() => {
                    // Local offline settlement remains active until reconnect sync
                  });
              }
            } else {
              setMatchRankedReport(null);
            }
            void pushCloudSave(
              { profile: xpRes.nextProfile, liveOps: liveOpsRes.nextState },
              true
            );
            window.setTimeout(() => {
              void evaluateSmartGameNotifications({
                playerId: numericIdRef.current,
                prefs: settingsRef.current.notifications,
                liveOps: liveOpsRef.current,
                isOnline: isOnlineRef.current,
              });
            }, 1400);
          }
        },
        onReplayStateUpdate: (nextReplay) => {
          replayActiveRef.current = nextReplay.active;
          setReplayState(nextReplay);
          if (nextReplay.active) {
            setGoalBanner(null);
          }
        },
        onReplayProgress: (progress) => {
          const el = replayProgressBarRef.current;
          if (el) {
            el.style.width = `${Math.max(0, Math.min(100, progress * 100)).toFixed(2)}%`;
          }
        },
        onSceneTransition: (scene) => {
          if (scene === 'replay') {
            replayActiveRef.current = true;
            audio.stopSceneAudio(true);
          } else if (scene === 'menu' || scene === 'ended') {
            replayActiveRef.current = false;
            clearGoalBlastFx();
            audio.stopSceneAudio(true);
          } else {
            replayActiveRef.current = false;
            clearGoalBlastFx();
            audio.stopSceneAudio(false);
          }
        },
        onReplayGoalBurst: (_scoringTeam, explosionStyle) => {
          const expStyle: GoalExplosionId = explosionStyle ?? 'classic';
          audio.playGoalExplosion(expStyle);
        },
        onBallCamChange: (playerIdx, enabled) => {
          if (playerIdx === 1) {
            ballCamRef.current = enabled;
            setBallCam(enabled);
          } else {
            ballCamP2Ref.current = enabled;
            setBallCamP2(enabled);
          }
          setCameraPreset('chase');
          controller?.setCameraPreset('chase');
        },
        onPauseRequested: () => {
          if (inMainMenuRef.current) return;
          if (teamSelectOpenRef.current) {
            if (lanMySlotRef.current !== null) {
              setTeamSelectOpen(false);
            }
            return;
          }
          setPaused((prev) => {
            const next = !prev;
            controller?.setPaused(next);
            if (next) {
              const isGuestLive = Boolean(
                matchStateRef.current.isLanMatch &&
                  matchStateRef.current.lanRole === 'guest' &&
                  !matchStateRef.current.hostPaused
              );
              audio.stopSceneAudio(!isGuestLive);
            } else {
              const isHostPausedGuest = Boolean(
                matchStateRef.current.isLanMatch &&
                  matchStateRef.current.lanRole === 'guest' &&
                  matchStateRef.current.hostPaused
              );
              if (!isHostPausedGuest) {
                audio.setLoopsMuted(replayActiveRef.current);
              }
              setSubModal(null);
            }
            return next;
          });
        },
        onGoalScored: (
          scoringTeam,
          explosionStyle,
          scorerName,
          assisterName,
          scorerSlot,
          assisterSlot
        ) => {
          const expStyle: GoalExplosionId = explosionStyle ?? 'classic';
          if (!inMainMenuRef.current && !replayActiveRef.current) {
            audio.playGoalExplosion(expStyle);
          }
          if (!inMainMenuRef.current) {
            triggerGoalBlastFx(scoringTeam, expStyle, scorerName);
          }
          const myTeam = matchStateRef.current.isLanMatch
            ? lanMySlotRef.current === null
              ? null
              : lanMySlotRef.current < 4
                ? 'blue'
                : 'orange'
            : 'blue';
          if (!inMainMenuRef.current && !replayActiveRef.current) {
            triggerGoalVibration(
              Boolean(myTeam && scoringTeam === myTeam),
              settingsRef.current.hapticsEnabled
            );
          }
          setGoalMeta({
            style: expStyle,
            scorerName,
            assisterName,
            scorerSlot,
            assisterSlot: assisterSlot ?? null,
          });
          setGoalBanner(scoringTeam);
          if (goalTimerRef.current !== null) window.clearTimeout(goalTimerRef.current);
          goalTimerRef.current = window.setTimeout(() => {
            setGoalBanner(null);
            goalTimerRef.current = null;
          }, 3400);
          if (myTeam && scoringTeam === myTeam && !inMainMenuRef.current && !replayActiveRef.current) {
            awardCoins(40);
            const liveRes = applyLiveMatchProgress(liveOpsRef.current, { goals: 1 });
            if (liveRes.changed) {
              liveOpsRef.current = liveRes.nextState;
              setLiveOps(liveRes.nextState);
            }
          }
        },
        onNearGoalCheer: (intensity) => {
          if (
            !inMainMenuRef.current &&
            !pausedRef.current &&
            !replayActiveRef.current
          ) {
            audio.playNearGoalCheer(intensity);
          }
        },
        onWeatherIntensityChange: (rainIntensity) => {
          audio.setRainIntensity(rainIntensity);
        },
        onOnboardingChange: (info) => {
          if (info.completed) {
            markTutorialCompleted();
            replayActiveRef.current = false;
            audio.stopSceneAudio(true);
            setOnboardingInfo(null);
            setGoalBanner(null);
            clearGoalBlastFx();
            setInMainMenu(true);
            controller?.enterMenuShowcase();
            controller?.setCarCustomization(1, settingsRef.current.p1Custom);
            controller?.setCarCustomization(2, settingsRef.current.p2Custom);
            controller?.setArenaTheme(settingsRef.current.arenaTheme);
            controller?.setArenaLayout(settingsRef.current.arenaLayout);
            if (!isRegularMenusGuideDone()) {
              setMenusTourStep('m1_play');
            } else if (
              settingsRef.current.nameChosen &&
              tourStateRef.current.step === 'idle' &&
              !tourStateRef.current.completed &&
              !tourStateRef.current.skipped
            ) {
              updateTourState((prev) => ({
                ...prev,
                step: 'p1_open_setup',
                active: true,
                mandatory: false,
                isReplay: false,
              }));
            }
          } else {
            setOnboardingInfo((prev) => {
              if (info.stepCompletedFlash && !prev?.stepCompletedFlash) {
                audio.playNearGoalCheer(0.92);
              }
              return info;
            });
          }
        },
      });
      controller.setPlayerLevel(accountProfileRef.current.level);
      if (controller.setLobbyMembers) {
        controller.setLobbyMembers(lobbyMembersRef.current);
      } else {
        controller.setLobbyPartner(lobbyPartnerRef.current);
      }
      controllerRef.current = controller;
    } catch (err) {
      console.error('[App] StadiumScene init error:', err);
      setInitError(err instanceof Error ? err.message : 'WebGL initialization failed');
      setLoadingState({ progress: 100, ready: true });
    }

    return () => {
      if (goalTimerRef.current !== null) window.clearTimeout(goalTimerRef.current);
      if (goalBlastTimerRef.current !== null) window.clearTimeout(goalBlastTimerRef.current);
      if (eventTimerRef.current !== null) window.clearTimeout(eventTimerRef.current);
      if (tourBonusTimerRef.current !== null) window.clearTimeout(tourBonusTimerRef.current);
      controller?.dispose();
      controllerRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, [awardCoins, clearGoalBlastFx, mountAttempt, showTourBonusBanner, triggerGoalBlastFx, triggerHaptic, updateTourState]);

  // Prewarm fleet thumbnails only on desktop high/medium/ultra when settled in main menu (avoid WebGL contention on low-spec/mobile)
  useEffect(() => {
    if (
      !loadingState.ready ||
      !loadingOverlayDone ||
      splashActive ||
      !settings.platformChosen ||
      !inMainMenu ||
      settings.devicePlatform === 'mobile' ||
      settings.quality === 'nokia' ||
      settings.quality === 'low'
    ) {
      return;
    }
    let idleId = 0;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const timer = window.setTimeout(() => {
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(() => {
          void loadAndRenderCarThumbnails(undefined, settings.quality);
        }, { timeout: 3000 });
      } else {
        void loadAndRenderCarThumbnails(undefined, settings.quality);
      }
    }, 1400);
    return () => {
      window.clearTimeout(timer);
      if (idleId && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
    };
  }, [
    loadingState.ready,
    loadingOverlayDone,
    splashActive,
    settings.platformChosen,
    settings.devicePlatform,
    settings.quality,
    inMainMenu,
  ]);

  // Unlock Web Audio smoothly & auto-enter/restore Fullscreen for both PC/Windows EXE and Mobile
  useEffect(() => {
    const handleUnlock = (e: Event) => {
      audioRef.current?.unlockContext();
      const target = e.target as HTMLElement | null;
      const isFormControl =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isFormControl) return;

      const isGesture =
        e.type === 'pointerdown' || e.type === 'touchstart' || e.type === 'keydown';
      if (!isGesture) return;

      if (!settingsRef.current.platformChosen || hudEditorOpenRef.current) return;

      const isMobile = settingsRef.current.devicePlatform === 'mobile';
      if (!pcManualWindowedRef.current && document.fullscreenElement === null) {
        requestAppFullscreen(isMobile);
      } else if (isMobile && window.innerHeight > window.innerWidth) {
        requestAppFullscreen(true);
      }
    };
    const handleFocusRestoreFullscreen = () => {
      if (document.hidden) return;
      if (
        settingsRef.current.platformChosen &&
        !hudEditorOpenRef.current &&
        !pcManualWindowedRef.current &&
        document.fullscreenElement === null
      ) {
        requestAppFullscreen(settingsRef.current.devicePlatform === 'mobile');
      }
    };
    const handleFullscreenSyncLock = () => {
      if (document.fullscreenElement !== null && !pcManualWindowedRef.current) {
        lockEscapeKeyForFullscreen();
      }
    };
    window.addEventListener('touchstart', handleUnlock, { capture: true, passive: true });
    window.addEventListener('pointerdown', handleUnlock, { capture: true, passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    window.addEventListener('focus', handleFocusRestoreFullscreen);
    document.addEventListener('visibilitychange', handleFocusRestoreFullscreen);
    document.addEventListener('fullscreenchange', handleFullscreenSyncLock);
    return () => {
      window.removeEventListener('touchstart', handleUnlock, true);
      window.removeEventListener('pointerdown', handleUnlock, true);
      window.removeEventListener('keydown', handleUnlock);
      window.removeEventListener('focus', handleFocusRestoreFullscreen);
      document.removeEventListener('visibilitychange', handleFocusRestoreFullscreen);
      document.removeEventListener('fullscreenchange', handleFullscreenSyncLock);
    };
  }, [lockEscapeKeyForFullscreen, requestAppFullscreen]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.setMusicEnabled(settings.musicEnabled);
    if (!loadingState.ready) {
      audio.setMusicMode('off');
    } else if (inMainMenu || splashActive || matchState.phase === 'ended') {
      audio.setMusicMode('menu');
    } else if (paused) {
      audio.setMusicMode('off');
    } else {
      audio.setMusicMode('match');
    }
  }, [
    loadingState.ready,
    splashActive,
    inMainMenu,
    paused,
    matchState.phase,
    settings.musicEnabled,
  ]);

  useEffect(() => {
    controllerRef.current?.setPerfStatsEnabled(settings.showPerformanceStats);
  }, [settings.showPerformanceStats]);

  useEffect(() => {
    controllerRef.current?.setLanguage?.(settings.language);
  }, [settings.language]);

  // Automatic Post-Match Choreography:
  // 1) 0..3.6s: Ceiling Jumbotron lowers to reveal final score & winner unobstructed
  // 2) 3.6s..23.5s: Extended Winner's Circle Podium celebration & camera showcase
  // 3) 23.5s+: Open MatchOverStatsModal (Main Menu / Rematch)
  useEffect(() => {
    if (matchState.phase !== 'ended' || inMainMenu) {
      setPodiumBannerVisible(false);
      setPodiumScoreboardVisible(false);
      return;
    }
    if (matchState.isLanMatch && matchState.lanRole === 'host') {
      lanClientRef.current?.notifyMatchEnded();
    }
    setPodiumBannerVisible(false);
    setPodiumScoreboardVisible(false);
    const bannerTimer = window.setTimeout(() => {
      setPodiumBannerVisible(true);
    }, 4600);
    const timer = window.setTimeout(() => {
      setPodiumScoreboardVisible(true);
    }, 23500);
    return () => {
      window.clearTimeout(bannerTimer);
      window.clearTimeout(timer);
    };
  }, [matchState.phase, matchState.isLanMatch, matchState.lanRole, inMainMenu]);

  // Initialize PUBG-style Online Social Service (Firebase RTDB + safe Offline auto-fallback)
  useEffect(() => {
    const svc = new FirebaseSocialService();
    socialRef.current = svc;
    svc.setRoomSignalSender((targetSocialId, kind, fromName) =>
      lanClientRef.current?.sendRoomFriendSignal(targetSocialId, kind, fromName) ?? false
    );
    svc.start({
      myId: numericId,
      myName: settingsRef.current.playerName,
      myCustom: settingsRef.current.p1Custom,
      onNetworkChange: (browserOnline, nextServerSynced) => {
        setIsOnline(browserOnline);
        setServerSynced(nextServerSynced);
        if (nextServerSynced) {
          const pid = svc.getPlayerId() || numericIdRef.current;
          const tok = svc.getSessionToken();
          void syncNotificationTokenAndPrefs({
            playerId: pid,
            sessionToken: tok,
            prefs: settingsRef.current.notifications,
          });
          void fetchAndEnqueueServerInbox({
            playerId: pid,
            sessionToken: tok,
            prefs: settingsRef.current.notifications,
          });
        }
      },
      onCloudAuthChange: ({ user, cloudSynced: nextCloudSynced }) => {
        setCloudUser(user);
        setCloudSynced(nextCloudSynced);
        if (nextCloudSynced) {
          setCloudError(null);
        }
      },
      onCloudError: (errMsg) => {
        setCloudError(errMsg);
      },
      onCloudNumericIdResolved: (resolvedId) => {
        const persisted = setPersistedNumericPlayerId(resolvedId);
        if (persisted) {
          setNumericId(persisted);
          lanClientRef.current?.setSocialPlayerId(persisted);
        }
      },
      onFriendsChange: (list) => setFriends(list),
      onOutgoingChange: (list) => setOutgoingRequests(list),
      onRequestsChange: (reqs) => {
        setFriendRequests((prev) => {
          if (reqs.length > prev.length) {
            const newest = reqs[0];
            if (newest?.fromId) {
              enqueueUniqueNotification(
                {
                  id: `friend_req_${newest.fromId}`,
                  dedupId: `friend_req_${newest.fromId}`,
                  type: 'lobby_invite',
                  route: 'friends',
                  titleAr: 'طلب صداقة جديد',
                  titleEn: 'New Friend Request',
                  bodyAr: `أرسل ${newest.fromName || 'لاعب'} (${newest.fromId}) طلب صداقة في ملعب الأبطال 3D`,
                  bodyEn: `${newest.fromName || 'A player'} (${newest.fromId}) sent you a friend request.`,
                  createdAt: Date.now(),
                },
                { bypassThrottle: true, systemIfHidden: true }
              );
            }
          }
          return reqs;
        });
      },
      onInvitesChange: (invs) => {
        setLobbyInvites((prev) => {
          if (invs.length > prev.length) {
            const newest = invs[0];
            if (newest?.inviteId) {
              enqueueUniqueNotification(
                {
                  id: `lobby_inv_${newest.inviteId}`,
                  dedupId: `lobby_inv_${newest.inviteId}`,
                  type: 'lobby_invite',
                  route: 'friends',
                  titleAr: 'دعوة مباراة جديدة!',
                  titleEn: 'New Match Invite!',
                  bodyAr: `يدعوك ${newest.fromName || 'صديق'} للانضمام إلى غرفته واللعب الآن.`,
                  bodyEn: `${newest.fromName || 'A friend'} invited you to join their match lobby.`,
                  createdAt: Date.now(),
                },
                { bypassThrottle: true, systemIfHidden: true }
              );
            }
          }
          return invs;
        });
      },
      onQuickMatchInvite: (inv) => {
        const cfg = quickMatchSearchConfigRef.current;
        if (!cfg.active || cfg.claimed || !inv?.offerSdp) return;
        if (cfg.handledInviteIds.has(inv.inviteId)) return;
        const isInviteRanked = inv.roomConfig?.name?.includes('|R|') ?? cfg.ranked;
        if (
          inv.roomConfig?.matchSize !== cfg.matchSize ||
          Boolean(isInviteRanked) !== Boolean(cfg.ranked)
        ) {
          return;
        }
        const client = lanClientRef.current;
        if (!client) return;

        cfg.handledInviteIds.add(inv.inviteId);
        cfg.startedPairing = true;
        cfg.claimed = true;
        client.leaveQuickMatch();
        stopCloudQuickMatch(true);

        activeMatchIsQuickMatchRef.current = true;
        activeMatchIsRankedRef.current = cfg.ranked;
        lastQuickMatchOnlineRankedRef.current = cfg.ranked;

        const cur = settingsRef.current;
        setQuickMatchState((prev) => ({
          ...prev,
          searching: true,
          foundNotice:
            cur.language === 'en'
              ? `Opponent found: ${inv.fromName || 'Opponent'} — joining...`
              : `تم العثور على خصم: ${inv.fromName || 'الخصم'} — جارٍ الانضمام...`,
        }));

        void (async () => {
          try {
            let answerSent = false;
            const queuedGuestCand: RTCIceCandidateInit[] = [];
            const answerSdp = await client.acceptOnlineOfferAndCreateAnswer(
              inv.offerSdp!,
              cur.playerName || 'لاعب 2',
              cur.p1Custom,
              (cand) => {
                if (answerSent) {
                  void svc.pushGuestIceCandidate(inv.inviteId, cand);
                } else {
                  queuedGuestCand.push(cand);
                }
              },
              (sig) => {
                void svc.sendLobbyRenegotiate(inv.inviteId, 'guest', sig.kind, sig.sdp);
              }
            );
            const ok = await svc.sendInviteAnswer(inv, answerSdp);
            if (!ok) return;
            answerSent = true;
            for (const cand of queuedGuestCand) {
              void svc.pushGuestIceCandidate(inv.inviteId, cand);
            }
            const stopIce = svc.listenForHostIceCandidates(inv.inviteId, (hostCand) => {
              void client.addGuestOnlineIceCandidate(hostCand);
            });
            const stopReneg = svc.listenForLobbyRenegotiate(inv.inviteId, 'guest', (sig) => {
              void client.handleOnlineGuestRenegotiate(sig);
            });
            client.attachOnlineGuestSignalingCleanup(() => {
              stopIce();
              stopReneg();
            });
          } catch {
            cfg.claimed = false;
            cfg.startedPairing = false;
            setQuickMatchState((prev) => ({
              ...prev,
              searching: false,
              queueSize: 0,
              foundNotice:
                cur.language === 'en'
                  ? 'Connection failed — please search again.'
                  : 'تعذر الربط بالخصم — أعد البحث الآن.',
            }));
          }
        })();
      },
    });

    const unsubServerNotifications = svc.addNotificationListener((notif) => {
      enqueueUniqueNotification(notif, {
        bypassThrottle: notif.type === 'lobby_invite' || notif.type === 'account_activity',
        systemIfHidden: true,
      });
    });

    return () => {
      unsubServerNotifications();
      stopCloudQuickMatch(true);
      for (const cleanup of inviteCleanupsRef.current.values()) {
        cleanup();
      }
      inviteCleanupsRef.current.clear();
      svc.setRoomSignalSender(null);
      svc.stop();
      socialRef.current = null;
    };
  }, [numericId, stopCloudQuickMatch]);

  const dismissActiveBanner = useCallback(() => {
    setBannerQueue((prev) => prev.slice(1));
  }, []);

  const handleNavigateNotificationRoute = useCallback((route: NotificationRoute) => {
    if (route === 'updates') {
      setUpdatesNewsOpen(true);
      return;
    }
    if (route === 'settings_notifications') {
      setFriendsOpen(false);
      setLiveOpsOpen(false);
      setRankedOpen(false);
      setProfileOpen(false);
      setSettingsInitialTab('notifications');
      setSubModal('settings');
      return;
    }
    if (!inMainMenuRef.current) {
      return;
    }
    setSubModal(null);
    setLanOpen(false);
    setFriendsOpen(false);
    setLiveOpsOpen(false);
    setRankedOpen(false);
    setProfileOpen(false);
    if (route === 'friends' || route === 'account') {
      setFriendsOpen(true);
    } else if (route === 'liveops_rewards' || route === 'liveops_quests') {
      setLiveOpsInitialTab('quests');
      setLiveOpsOpen(true);
    } else if (route === 'ranked') {
      setRankedOpen(true);
    }
  }, []);

  useEffect(() => {
    return initNotificationEngine({
      getPlayerId: () => numericIdRef.current,
      getLanguage: () => settingsRef.current.language,
      getPrefs: () => settingsRef.current.notifications,
      getSessionToken: () => socialRef.current?.getSessionToken() ?? null,
      onBanner: (notif) => {
        setBannerQueue((prev) => {
          const key = notif.dedupId || notif.id;
          if (key && prev.some((item) => (item.dedupId || item.id) === key)) {
            return prev;
          }
          return [...prev.slice(-4), notif];
        });
      },
      onNavigate: (route) => {
        handleNavigateNotificationRoute(route);
      },
    });
  }, [handleNavigateNotificationRoute]);

  useEffect(() => {
    if (
      !loadingState.ready ||
      splashActive ||
      !settings.platformChosen ||
      !settings.nameChosen ||
      !inMainMenu ||
      onboardingInfo ||
      tourState.active
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void evaluateSmartGameNotifications({
        playerId: numericIdRef.current,
        prefs: settingsRef.current.notifications,
        liveOps: liveOpsRef.current,
        isOnline,
      });
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [
    loadingState.ready,
    splashActive,
    settings.platformChosen,
    settings.nameChosen,
    settings.notifications,
    inMainMenu,
    onboardingInfo,
    tourState.active,
    numericId,
    isOnline,
  ]);

  useEffect(() => {
    socialRef.current?.updateMyState({
      name: settings.playerName,
      custom: settings.p1Custom,
      statusText: inMainMenu
        ? lobbyMembers.length > 0
          ? `في اللوبي (${1 + lobbyMembers.length})`
          : 'في اللوبي'
        : 'في مباراة',
    });
  }, [settings.playerName, settings.p1Custom, inMainMenu, lobbyMembers.length]);

  useEffect(() => {
    controllerRef.current?.setCarCustomization(1, settings.p1Custom);
    controllerRef.current?.setPlayerName(settings.playerName);
    if (lanClientRef.current && lanClientRef.current.getP2PMode() !== 'none') {
      lanClientRef.current.updateCustomization(settings.p1Custom, settings.playerName);
    }
  }, [settings.p1Custom, settings.playerName]);

  // Register offline Redeem Code handler (unlocks Store VIP packages, bonus coins & shows in-app alert)
  useEffect(() => {
    registerOnCodeRedeemedHandler((rewardType, customName) => {
      const pkg = getStorePackageByReward(rewardType);
      const canonicalCode = pkg?.rewardType ?? rewardType;
      const cleanSky = customName?.trim() || '';
      const nextExclusives = accountProfileRef.current.unlockedExclusives.includes(canonicalCode)
        ? accountProfileRef.current.unlockedExclusives
        : [...accountProfileRef.current.unlockedExclusives, canonicalCode];
      const nextProfile: AccountProfile = {
        ...accountProfileRef.current,
        unlockedExclusives: nextExclusives,
        ...(cleanSky ? { customSkyName: cleanSky } : {}),
      };
      accountProfileRef.current = nextProfile;
      setAccountProfile(nextProfile);
      saveAccountProfile(nextProfile);

      if (pkg) {
        const prev = settingsRef.current;
        const mergedCars = Array.from(new Set([...prev.unlockedCars, ...pkg.carIds]));
        const prevParts = prev.unlockedParts;
        const mergedExplosions = Array.from(
          new Set([...prevParts.goalExplosions, ...pkg.goalExplosions])
        );
        const preferredExplosion: GoalExplosionId | undefined =
          pkg.goalExplosions.includes('sky_squadron') || cleanSky
            ? 'sky_squadron'
            : pkg.goalExplosions.length === 1
              ? pkg.goalExplosions[0]
              : pkg.goalExplosions.includes('dragon_nova')
                ? 'dragon_nova'
                : pkg.goalExplosions[0];

        // Preserve previous car's decal and ensure newly unlocked VIP cars start clean with 'none'
        let nextDecalsMap = syncDecalMapWithCustomization(prev.p1DecalsByCar, prev.p1Custom);
        for (const cid of pkg.carIds) {
          if (!prev.unlockedCars.includes(cid)) {
            nextDecalsMap = {
              ...nextDecalsMap,
              [cid]: { decalStyle: 'none', decalColor: '#ffffff' },
            };
          }
        }

        const baseCustom =
          pkg.carIds.length === 1 && pkg.carIds[0] !== prev.p1Custom.model
            ? applyCarSwitchCustomization(prev.p1Custom, pkg.carIds[0], nextDecalsMap)
            : prev.p1Custom;
        const nextP1Custom: CarCustomization = {
          ...baseCustom,
          ...(preferredExplosion ? { goalExplosion: preferredExplosion } : {}),
          ...(cleanSky ? { skyText: cleanSky } : {}),
        };
        const next: PersistedGameSettings = {
          ...prev,
          coins: prev.coins + pkg.bonusCoins,
          unlockedCars: mergedCars,
          unlockedParts: {
            ...prevParts,
            goalExplosions: mergedExplosions,
          },
          p1Custom: nextP1Custom,
          p1DecalsByCar: syncDecalMapWithCustomization(nextDecalsMap, nextP1Custom),
        };
        settingsRef.current = next;
        savePersistedSettings(next);
        setSettings(next);
        controllerRef.current?.setCarCustomization(1, nextP1Custom);
        const en = settingsRef.current.language === 'en';
        const parts: string[] = [en ? pkg.rewardType : pkg.title];
        if (pkg.carIds.length > 0) {
          parts.push(en ? `Unlocked ${pkg.carIds.length} exclusive car(s)` : `فتح ${pkg.carIds.length} سيارة حصرية`);
        }
        if (pkg.goalExplosions.length > 0) {
          parts.push(
            en ? `+${pkg.goalExplosions.length} legendary goal explosion(s)` : `+${pkg.goalExplosions.length} انفجار هدف أسطوري`
          );
        }
        if (cleanSky) {
          parts.push(en ? `Sky Smoke Name: ${cleanSky}` : `اسم الدخان بالسماء: ${cleanSky}`);
        }
        const tuningCount =
          pkg.paintFinishes.length +
          pkg.wheelStyles.length +
          pkg.exhaustStyles.length +
          pkg.chassisTrims.length;
        if (tuningCount > 0) {
          parts.push(en ? 'VIP garage parts & tuning unlocked' : 'فتح قطع وتعديلات VIP بالمرآب');
        }
        if (pkg.bonusCoins > 0) {
          parts.push(en ? `+${pkg.bonusCoins} bonus coins` : `+${pkg.bonusCoins} عملة ذهبية`);
        }
        setRedeemAlert({
          rewardType,
          summary: parts.join(' · '),
        });
      } else {
        const en = settingsRef.current.language === 'en';
        setRedeemAlert({
          rewardType,
          summary: cleanSky
            ? en
              ? `Bundle redeemed! Sky Smoke Name: ${cleanSky}`
              : `تم تفعيل الباقة بنجاح · اسم الدخان بالسماء: ${cleanSky}`
            : en
              ? 'Bundle redeemed and added to your account.'
              : 'تم تفعيل الباقة بنجاح وإضافتها إلى حسابك.',
        });
      }
    });
    return () => registerOnCodeRedeemedHandler(null);
  }, []);

  const updateSettings = useCallback((patch: Partial<PersistedGameSettings>) => {
    const prev = settingsRef.current;
    const next: PersistedGameSettings = { ...prev, ...patch };
    settingsRef.current = next;
    savePersistedSettings(next);
    setSettings(next);

    if (patch.devicePlatform && patch.devicePlatform !== prev.devicePlatform) {
      pcManualWindowedRef.current = false;
      if (patch.devicePlatform === 'mobile') {
        tryLockLandscape();
      } else if (patch.devicePlatform === 'pc') {
        setHudEditorOpen(false);
        requestAppFullscreen(false);
      }
    }
    if (typeof patch.playerName === 'string' && patch.playerName !== prev.playerName) {
      controllerRef.current?.setPlayerName(patch.playerName);
    }
    if (patch.quality && patch.quality !== prev.quality) {
      controllerRef.current?.setQuality(patch.quality);
    }
    if (patch.atmosphere && patch.atmosphere !== prev.atmosphere) {
      controllerRef.current?.setAtmosphere(patch.atmosphere);
    }
    if (patch.weather && patch.weather !== prev.weather) {
      controllerRef.current?.setWeather(patch.weather);
    }
    if (patch.arenaTheme && patch.arenaTheme !== prev.arenaTheme && inMainMenuRef.current) {
      controllerRef.current?.setArenaTheme(patch.arenaTheme);
    }
    if (patch.arenaLayout && patch.arenaLayout !== prev.arenaLayout && inMainMenuRef.current) {
      controllerRef.current?.setArenaLayout(patch.arenaLayout);
    }
    if (patch.difficulty && patch.difficulty !== prev.difficulty) {
      controllerRef.current?.setDifficulty(patch.difficulty);
    }
    if (patch.p2Custom && patch.p2Custom !== prev.p2Custom) {
      controllerRef.current?.setCarCustomization(2, next.p2Custom);
    }
    if (patch.notifications) {
      void syncNotificationTokenAndPrefs({
        playerId: numericIdRef.current,
        sessionToken: socialRef.current?.getSessionToken() ?? null,
        prefs: next.notifications,
      });
    }
    if (
      (patch.gameMode && patch.gameMode !== prev.gameMode) ||
      (patch.splitLayout && patch.splitLayout !== prev.splitLayout)
    ) {
      controllerRef.current?.setGameMode(next.gameMode, next.splitLayout);
    }
    if (
      patch.cameraFov !== undefined ||
      patch.cameraDistance !== undefined ||
      patch.cameraHeight !== undefined ||
      patch.cameraAngle !== undefined ||
      patch.cameraStiffness !== undefined ||
      patch.cameraShake !== undefined ||
      patch.autoBallCam !== undefined
    ) {
      controllerRef.current?.setCameraSettings?.({
        cameraFov: next.cameraFov,
        cameraDistance: next.cameraDistance,
        cameraHeight: next.cameraHeight,
        cameraAngle: next.cameraAngle,
        cameraStiffness: next.cameraStiffness,
        cameraShake: next.cameraShake,
        autoBallCam: next.autoBallCam,
      });
    }
    if (
      patch.steerSensitivity !== undefined ||
      patch.aerialSensitivity !== undefined ||
      patch.invertAirPitch !== undefined ||
      patch.gamepadDeadzone !== undefined
    ) {
      controllerRef.current?.setControlSettings?.({
        steerSensitivity: next.steerSensitivity,
        aerialSensitivity: next.aerialSensitivity,
        invertAirPitch: next.invertAirPitch,
        gamepadDeadzone: next.gamepadDeadzone,
      });
    }
    if (
      patch.sfxVolume !== undefined ||
      patch.engineVolume !== undefined ||
      patch.crowdVolume !== undefined ||
      patch.musicVolume !== undefined
    ) {
      audioRef.current?.setChannelVolumes({
        sfx: next.sfxVolume,
        engine: next.engineVolume,
        crowd: next.crowdVolume,
        music: next.musicVolume,
      });
    }
    if (typeof patch.soundEnabled === 'boolean') {
      audioRef.current?.setEnabled(patch.soundEnabled);
    }
    if (typeof patch.musicEnabled === 'boolean') {
      audioRef.current?.setMusicEnabled(patch.musicEnabled);
    }
  }, [tryLockLandscape]);

  useEffect(() => {
    let active = true;
    void checkAppForceUpdateOnce().then((cfg) => {
      if (!active) return;
      setForceUpdateState({
        checked: true,
        required: cfg.required,
        latestVersion: cfg.latestVersion,
        updateUrl: cfg.updateUrl,
      });
    });
    const unsub = subscribeAppForceUpdate((cfg) => {
      if (!active) return;
      setForceUpdateState((prev) => ({
        checked: true,
        required: cfg.required,
        latestVersion: cfg.latestVersion,
        updateUrl: cfg.updateUrl || prev.updateUrl,
      }));
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleDismissSplash = useCallback(() => {
    setSplashActive(false);
    controllerRef.current?.setSplashShowcase(false);
    audioRef.current?.setEnabled(settingsRef.current.soundEnabled);
    audioRef.current?.unlockContext();
    audioRef.current?.stopSceneAudio(true);
    if (!pcManualWindowedRef.current) {
      requestAppFullscreen(settingsRef.current.devicePlatform === 'mobile');
    }
  }, [requestAppFullscreen]);

  const handleStartOnboarding = useCallback(() => {
    setGoalBanner(null);
    clearGoalBlastFx();
    setEventBanner(null);
    setSubModal(null);
    setLanOpen(false);
    setPaused(false);
    replayActiveRef.current = false;
    setInMainMenu(false);
    setCameraPreset('chase');
    ballCamRef.current = false;
    setBallCam(false);
    audioRef.current?.setEnabled(settingsRef.current.soundEnabled);
    audioRef.current?.unlockContext();
    audioRef.current?.stopSceneAudio(false);
    if (!pcManualWindowedRef.current) {
      requestAppFullscreen(settingsRef.current.devicePlatform === 'mobile');
    }
    controllerRef.current?.startOnboarding();
  }, [clearGoalBlastFx, requestAppFullscreen]);

  const handleSelectInitialPlatform = (platform: DevicePlatform) => {
    pcManualWindowedRef.current = false;
    if (platform === 'mobile') {
      updateSettings({
        platformChosen: true,
        devicePlatform: 'mobile',
        quality: detectDefaultQuality(),
      });
      requestAppFullscreen(true);
      // First launch only: one clean reload, same effect as closing and reopening the game
      window.setTimeout(() => window.location.reload(), 150);
    } else {
      updateSettings({
        platformChosen: true,
        devicePlatform: 'pc',
      });
      requestAppFullscreen(false);
    }
  };

  const handleBuyCar = useCallback(
    (carId: CarModelId, price: number): boolean => {
      const carMeta = getCarCatalogItem(carId);
      if (carMeta.isStoreExclusive) return false;
      if (carMeta.requiredLevel && accountProfileRef.current.level < carMeta.requiredLevel) {
        return false;
      }
      const cur = settingsRef.current;
      if (cur.unlockedCars.includes(carId)) return true;
      if (cur.coins < price) return false;
      const savedMap = syncDecalMapWithCustomization(cur.p1DecalsByCar, cur.p1Custom);
      updateSettings({
        coins: cur.coins - price,
        unlockedCars: [...cur.unlockedCars, carId],
        p1DecalsByCar: {
          ...savedMap,
          [carId]: { decalStyle: 'none', decalColor: '#ffffff' },
        },
      });
      if (tourStateRef.current.active && tourStateRef.current.step === 'p2_buy_car') {
        setTourGarageSection('paint');
        setTourGarageEdited(false);
        updateTourState((prev) => ({
          ...prev,
          step: 'p2_tab_paint',
        }));
      }
      return true;
    },
    [updateSettings, updateTourState]
  );

  const handleBuyPart = useCallback(
    (category: keyof UnlockedPartsState, partId: string, price: number): boolean => {
      const normalizedId = category === 'colors' ? partId.toLowerCase() : partId;
      const cur = settingsRef.current;
      const baseParts = cur.unlockedParts;
      const existing: ReadonlyArray<string> = baseParts[category] ?? [];
      if (
        existing.some((x) =>
          category === 'colors' ? x.toLowerCase() === normalizedId : x === normalizedId
        )
      ) {
        return true;
      }
      if (cur.coins < price) return false;
      updateSettings({
        coins: cur.coins - price,
        unlockedParts: {
          ...baseParts,
          [category]: [...existing, normalizedId],
        },
      });
      if (tourStateRef.current.active && tourStateRef.current.step.startsWith('p2_tab_')) {
        setTourGarageEdited(true);
      }
      return true;
    },
    [updateSettings]
  );

  const handleSaveMobileHud = useCallback(
    (nextHud: MobileHudConfig) => {
      updateSettings({ mobileHud: nextHud });
    },
    [updateSettings]
  );

  const handleChangeBindings = useCallback(
    (p1: KeyBindings, p2: KeyBindings) => {
      updateSettings({ p1Bindings: p1, p2Bindings: p2 });
      controllerRef.current?.setKeyBindings(p1, p2);
    },
    [updateSettings]
  );

  const handleChangeGamepadBindings = useCallback(
    (p1: GamepadBindings, p2: GamepadBindings) => {
      updateSettings({ p1GamepadBindings: p1, p2GamepadBindings: p2 });
      controllerRef.current?.setGamepadBindings?.(p1, p2);
    },
    [updateSettings]
  );

  const handleChangeCustomization = useCallback(
    (playerIndex: 1 | 2, custom: CarCustomization) => {
      const curSettings = settingsRef.current;
      const prevCustom = playerIndex === 1 ? curSettings.p1Custom : curSettings.p2Custom;
      const decalsMap = playerIndex === 1 ? curSettings.p1DecalsByCar : curSettings.p2DecalsByCar;
      // Always save the outgoing car's decals before resolving the incoming car's decals
      const savedMap = syncDecalMapWithCustomization(decalsMap, prevCustom);
      const nextCustom =
        custom.model !== prevCustom.model
          ? applyCarSwitchCustomization(custom, custom.model, savedMap)
          : custom;
      const nextDecalsMap = syncDecalMapWithCustomization(savedMap, nextCustom);

      if (playerIndex === 1) {
        updateSettings({ p1Custom: nextCustom, p1DecalsByCar: nextDecalsMap });
        lanClientRef.current?.updateCustomization(nextCustom, curSettings.playerName);
        if (tourStateRef.current.active && tourStateRef.current.step.startsWith('p2_tab_')) {
          setTourGarageEdited(true);
        }
      } else {
        updateSettings({ p2Custom: nextCustom, p2DecalsByCar: nextDecalsMap });
      }
      controllerRef.current?.setCarCustomization(playerIndex, nextCustom);
    },
    [updateSettings]
  );

  const friendIdsSet = useMemo(() => new Set(friends.map((f) => f.id)), [friends]);
  const lobbyMemberIdsSet = useMemo(() => new Set(lobbyMembers.map((m) => m.id)), [lobbyMembers]);
  const invitingFriendIdsSet = useMemo(() => new Set(invitingFriendIds), [invitingFriendIds]);
  const outgoingRequestIdsSet = useMemo(
    () => new Set(outgoingRequests.map((r) => r.toId)),
    [outgoingRequests]
  );
  const incomingRequestIdsSet = useMemo(
    () => new Set(friendRequests.map((r) => r.fromId)),
    [friendRequests]
  );

  const handleSendFriendRequest = useCallback(
    async (targetId: string, targetNameHint?: string): Promise<FriendActionResult> => {
      if (!socialRef.current) {
        return { ok: false, message: 'خدمة الأصدقاء غير مهيأة حالياً' };
      }
      return socialRef.current.sendFriendRequest(targetId, targetNameHint);
    },
    []
  );

  const handleAcceptFriendRequest = useCallback(async (fromId: string) => {
    await socialRef.current?.acceptFriendRequest(fromId);
  }, []);

  const handleDeclineFriendRequest = useCallback(async (fromId: string) => {
    await socialRef.current?.declineFriendRequest(fromId);
  }, []);

  const handleCancelFriendRequest = useCallback(async (targetId: string) => {
    await socialRef.current?.cancelFriendRequest(targetId);
  }, []);

  const handleRemoveFriend = useCallback(async (friendId: string) => {
    await socialRef.current?.removeFriend(friendId);
  }, []);

  const handleSignInCloud = useCallback(async () => {
    if (!socialRef.current) return;
    setCloudBusy(true);
    setCloudError(null);
    try {
      const res = await socialRef.current.signInCloudAccount();
      if (!res.ok && res.error) {
        setCloudError(res.error);
      } else if (res.ok && res.user) {
        setCloudSaveStatus(
          settingsRef.current.language === 'en'
            ? 'Signed in with Google & cloud save synced ✓'
            : 'تم تسجيل الدخول عبر Google ومزامنة بياناتك بنجاح ✓'
        );
      }
    } catch (err) {
      setCloudError(
        err instanceof Error && err.message
          ? err.message
          : 'تعذر بدء تسجيل الدخول عبر Google — حاول مجدداً.'
      );
    } finally {
      setCloudBusy(false);
    }
  }, []);

  const handleInviteFriend = useCallback(async (friend: SocialPlayerProfile): Promise<{ ok: boolean; message: string }> => {
    const client = lanClientRef.current;
    const social = socialRef.current;
    if (!client || !social) {
      return { ok: false, message: 'خدمة الدعوات غير جاهزة حالياً.' };
    }

    if (lobbyMembersRef.current.length >= 7) {
      const msg = 'اللوبي ممتلئ حالياً (الحد الأقصى 8 لاعبين / 4 ضد 4).';
      setLanError(msg);
      return { ok: false, message: msg };
    }
    if (lobbyMembersRef.current.some((m) => m.id === friend.id)) {
      return { ok: true, message: 'اللاعب موجود معك في اللوبي بالفعل.' };
    }

    activeMatchIsQuickMatchRef.current = false;
    const cur = settingsRef.current;
    const nextInvitingIds = invitingFriendIdsRef.current.includes(friend.id)
      ? invitingFriendIdsRef.current
      : [...invitingFriendIdsRef.current, friend.id];
    invitingFriendIdsRef.current = nextInvitingIds;
    setInvitingFriendIds(nextInvitingIds);
    setLanError(null);
    inviteCleanupsRef.current.get(friend.id)?.();
    inviteCleanupsRef.current.delete(friend.id);

    const roomCfg = {
      name: cur.playerName ? `غرفة ${cur.playerName}` : 'غرفة أصدقاء',
      mapTheme: cur.arenaTheme,
      arenaLayout: cur.arenaLayout,
      durationSec: cur.matchDurationSec,
      matchSize: cur.matchSize,
      botFill: true,
    };

    try {
      const clearInvitingFriend = () => {
        inviteIdsByFriendRef.current.delete(friend.id);
        setInvitingFriendIds((prev) => prev.filter((id) => id !== friend.id));
      };

      const notifyInviteDeclined = (byName?: string) => {
        inviteCleanupsRef.current.get(friend.id)?.();
        inviteCleanupsRef.current.delete(friend.id);
        clearInvitingFriend();
        const who = byName || friend.name;
        const msg =
          cur.language === 'en'
            ? `${who} declined your lobby invite.`
            : `رفض ${who} دعوة اللوبي.`;
        setLanError(msg);
        setRoomSocialToast({
          kind: 'invite_declined',
          fromId: friend.id,
          fromName: msg,
        });
        if (roomSocialToastTimerRef.current !== null) {
          window.clearTimeout(roomSocialToastTimerRef.current);
        }
        roomSocialToastTimerRef.current = window.setTimeout(() => {
          setRoomSocialToast((prev) => (prev?.kind === 'invite_declined' ? null : prev));
          roomSocialToastTimerRef.current = null;
        }, 4500);
      };

      // Server-first WS relay room invite whenever connected to live Express server (works across LAN, 4G, Wi-Fi & behind any NAT)
      if (isOnline && client.isWsConnected()) {
        const existingRoom =
          client.getTransportMode() === 'ws' && activeLobbyRef.current?.role === 'host'
            ? activeLobbyRef.current.room
            : null;
        let roomCode = existingRoom?.code;
        if (!roomCode || !/^\d{4,}$/.test(roomCode)) {
          const created = await client.createRoomAndWait({
            hostName: cur.playerName || 'المضيف',
            roomName: roomCfg.name,
            mapTheme: roomCfg.mapTheme,
            arenaLayout: roomCfg.arenaLayout,
            durationSec: roomCfg.durationSec,
            matchSize: roomCfg.matchSize,
            botFill: true,
            isPrivate: true,
            custom: cur.p1Custom,
          });
          roomCode = created.code;
        }
        client.ensureSquadCapacity(
          Math.min(8, 1 + lobbyMembersRef.current.length + Math.max(1, invitingFriendIdsRef.current.length))
        );

        const wsInviteId = await social.sendLobbyInvite({
          targetId: friend.id,
          roomConfig: roomCfg,
          roomCode,
        });

        if (wsInviteId) {
          inviteIdsByFriendRef.current.set(friend.id, wsInviteId);
          const stopDeclineWatch = social.listenForInviteAnswer(
            wsInviteId,
            () => {
              // WS room_joined handles actual join
            },
            () => {
              // WS relay does not use WebRTC ICE
            },
            (_reason, byName) => {
              notifyInviteDeclined(byName);
            }
          );
          const timeoutId = window.setTimeout(() => {
            stopDeclineWatch();
            void social.cancelLobbyInvite(wsInviteId);
            inviteCleanupsRef.current.delete(friend.id);
            clearInvitingFriend();
          }, 45000);
          inviteCleanupsRef.current.set(friend.id, () => {
            window.clearTimeout(timeoutId);
            stopDeclineWatch();
          });
          return { ok: true, message: `تم إرسال دعوة اللوبي إلى ${friend.name} (${friend.id}) ✓` };
        }
        if (!friend.cloudUid && !cloudSynced) {
          clearInvitingFriend();
          const msg = 'تعذر إرسال الدعوة — تأكد أن اللاعب متصل بالإنترنت أو داخل اللعبة.';
          setLanError(msg);
          return { ok: false, message: msg };
        }
      }

      // Cross-device / Cloud WebRTC P2P + Firebase RTDB /lobbyInvites fallback
      client.ensureHostLobbyRoom({
        hostName: cur.playerName || 'المضيف',
        roomName: roomCfg.name,
        mapTheme: roomCfg.mapTheme,
        arenaLayout: roomCfg.arenaLayout,
        durationSec: roomCfg.durationSec,
        matchSize: roomCfg.matchSize,
        botFill: true,
        custom: cur.p1Custom,
      });
      client.ensureSquadCapacity(
        Math.min(8, 1 + lobbyMembersRef.current.length + Math.max(1, invitingFriendIdsRef.current.length))
      );

      let activeInviteId: string | null = null;
      const queuedHostCandidates: RTCIceCandidateInit[] = [];
      const { offerSdp, peerId } = await client.createOnlineOffer(
        (cand) => {
          if (activeInviteId) {
            void social.pushHostIceCandidate(activeInviteId, cand);
          } else {
            queuedHostCandidates.push(cand);
          }
        },
        (sig) => {
          if (activeInviteId) {
            void social.sendLobbyRenegotiate(activeInviteId, 'host', sig.kind, sig.sdp);
          }
        }
      );

      const inviteId = await social.sendLobbyInvite({
        targetId: friend.id,
        roomConfig: roomCfg,
        offerSdp,
        useCloudWebRtc: true,
      });

      if (!inviteId) {
        clearInvitingFriend();
        const msg = 'تعذر إرسال الدعوة — تأكد أن اللاعب متصل بالسيرفر أو مسجل بحساب Google.';
        setLanError(msg);
        return { ok: false, message: msg };
      }

      activeInviteId = inviteId;
      inviteIdsByFriendRef.current.set(friend.id, inviteId);
      for (const cand of queuedHostCandidates) {
        void social.pushHostIceCandidate(inviteId, cand);
      }

      let inviteAnswered = false;
      let timeoutId = 0;
      const stopRenegWatch = social.listenForLobbyRenegotiate(inviteId, 'host', (sig) => {
        void client.handleOnlineHostRenegotiate(peerId, sig);
      });
      const stopListening = social.listenForInviteAnswer(
        inviteId,
        async (ans) => {
          if (!inviteAnswered) {
            inviteAnswered = true;
            window.clearTimeout(timeoutId);
            inviteCleanupsRef.current.delete(friend.id);
            client.attachOnlineHostSignalingCleanup(peerId, () => {
              stopListening();
              stopRenegWatch();
            });
          }
          await client.completeOnlineAnswer(peerId, ans.answerSdp);
        },
        (guestCand) => {
          void client.addOnlineHostIceCandidate(peerId, guestCand);
        },
        (_reason, byName) => {
          notifyInviteDeclined(byName);
        }
      );

      timeoutId = window.setTimeout(() => {
        if (inviteAnswered) return;
        stopListening();
        stopRenegWatch();
        void social.cancelLobbyInvite(inviteId);
        inviteCleanupsRef.current.delete(friend.id);
        clearInvitingFriend();
      }, 65000);

      inviteCleanupsRef.current.set(friend.id, () => {
        window.clearTimeout(timeoutId);
        stopListening();
        stopRenegWatch();
      });
      return { ok: true, message: `تم إرسال دعوة اللوبي إلى ${friend.name} (${friend.id}) ✓` };
    } catch (err) {
      inviteIdsByFriendRef.current.delete(friend.id);
      setInvitingFriendIds((prev) => prev.filter((id) => id !== friend.id));
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'تعذر إرسال دعوة اللعب — تأكد من اتصال السيرفر وحاول مرة أخرى.';
      setLanError(msg);
      return { ok: false, message: msg };
    }
  }, [cloudSynced, isOnline]);

  const handleCancelLobbyInvite = useCallback(async (friendId: string) => {
    const cleanId = friendId.trim();
    if (!cleanId) return;
    inviteCleanupsRef.current.get(cleanId)?.();
    inviteCleanupsRef.current.delete(cleanId);
    const invId = inviteIdsByFriendRef.current.get(cleanId);
    inviteIdsByFriendRef.current.delete(cleanId);
    setInvitingFriendIds((prev) => prev.filter((id) => id !== cleanId));
    if (invId) {
      await socialRef.current?.cancelLobbyInvite(invId);
    }
  }, []);

  const handleInviteById = useCallback(
    async (rawId: string, nameHint?: string): Promise<{ ok: boolean; message: string }> => {
      const cleanId = normalizeNumericPlayerId(rawId);
      if (cleanId.length !== 6) {
        return {
          ok: false,
          message:
            settingsRef.current.language === 'en'
              ? 'Enter a valid 6-digit player ID.'
              : 'أدخل رقم ID صحيح مكوّن من 6 أرقام.',
        };
      }
      if (cleanId === numericId) {
        return {
          ok: false,
          message:
            settingsRef.current.language === 'en'
              ? 'You cannot invite yourself.'
              : 'لا يمكنك دعوة نفسك.',
        };
      }
      const existingFriend = friends.find((f) => f.id === cleanId);
      const existingOnline = onlineServerPlayers.find((p) => p.id === cleanId);
      const profile: SocialPlayerProfile = existingFriend ?? {
        id: cleanId,
        name: existingOnline?.name || nameHint || `لاعب ${cleanId}`,
        online: true,
        statusText: existingOnline ? 'متصل' : 'في اللوبي',
        lastSeen: Date.now(),
        custom: settingsRef.current.p2Custom,
      };
      return handleInviteFriend(profile);
    },
    [friends, handleInviteFriend, numericId, onlineServerPlayers]
  );

  const handleAcceptInvite = useCallback(async (invite: LobbyInviteEntry) => {
    const client = lanClientRef.current;
    const social = socialRef.current;
    if (!client || !social) return;

    const cur = settingsRef.current;
    for (const cleanup of inviteCleanupsRef.current.values()) {
      cleanup();
    }
    inviteCleanupsRef.current.clear();

    try {
      // Fast reliable WebSocket room invite path (same Express server)
      if (!invite.isCloudInvite && invite.roomCode && /^\d{4,}$/.test(invite.roomCode)) {
        pendingAcceptInviteIdRef.current = invite.inviteId;
        client.joinRoom(invite.roomCode, cur.playerName || 'لاعب 2', cur.p1Custom);
        setFriendsOpen(false);
        setLanOpen(false);
        return;
      }

      if (!invite.offerSdp) {
        setLanError('انتهت صلاحية الدعوة — اطلب من صديقك إرسال دعوة جديدة');
        return;
      }

      let answerSent = false;
      const queuedGuestCandidates: RTCIceCandidateInit[] = [];
      const answerSdp = await client.acceptOnlineOfferAndCreateAnswer(
        invite.offerSdp,
        cur.playerName || 'لاعب 2',
        cur.p1Custom,
        (cand) => {
          if (answerSent) {
            void social.pushGuestIceCandidate(invite.inviteId, cand);
          } else {
            queuedGuestCandidates.push(cand);
          }
        },
        (sig) => {
          void social.sendLobbyRenegotiate(invite.inviteId, 'guest', sig.kind, sig.sdp);
        }
      );
      const answered = await social.sendInviteAnswer(invite, answerSdp);
      if (!answered) {
        setLanError('انتهت صلاحية الدعوة أو تعذر إرسال الرد للمضيف.');
        return;
      }
      answerSent = true;
      for (const cand of queuedGuestCandidates) {
        void social.pushGuestIceCandidate(invite.inviteId, cand);
      }

      const stopIce = social.listenForHostIceCandidates(invite.inviteId, (hostCand) => {
        void client.addGuestOnlineIceCandidate(hostCand);
      });
      const stopReneg = social.listenForLobbyRenegotiate(invite.inviteId, 'guest', (sig) => {
        void client.handleOnlineGuestRenegotiate(sig);
      });
      client.attachOnlineGuestSignalingCleanup(() => {
        stopIce();
        stopReneg();
      });

      setFriendsOpen(false);
      setLanOpen(false);
    } catch (err) {
      setLanError(err instanceof Error ? err.message : 'تعذر قبول الدعوة والانضمام للوبي');
    }
  }, []);

  const handleDeclineInvite = useCallback(async (inviteId: string) => {
    await socialRef.current?.declineLobbyInvite(inviteId);
  }, []);

  const handleInviteSpotClick = useCallback(() => {
    if (isOnline) {
      setFriendsOpen(true);
    } else {
      setLanError(null);
      setLanOpen(true);
    }
  }, [isOnline]);

  const handleLeaveLobby = useCallback(() => {
    for (const cleanup of inviteCleanupsRef.current.values()) {
      cleanup();
    }
    inviteCleanupsRef.current.clear();
    pendingAcceptInviteIdRef.current = null;
    activeMatchIsQuickMatchRef.current = false;
    activeMatchIsRankedRef.current = false;
    setInvitingFriendIds([]);
    if (matchStateRef.current.isLanMatch) {
      controllerRef.current?.exitLanMatch();
      matchStateRef.current = {
        ...matchStateRef.current,
        isLanMatch: false,
        lanRole: null,
        lanHasRemotePlayers: false,
      };
    }
    lanClientRef.current?.leaveRoom();
    activeLobbyRef.current = null;
    lobbyPartnerRef.current = null;
    lobbyMembersRef.current = [];
    setHostCreatedRoom(null);
    setLanRoomInfo(null);
    setLanSlots([]);
    setLanMyClientId('');
    lanMyClientIdRef.current = '';
    setLanMySlot(null);
    lanMySlotRef.current = null;
    setLanError(null);
    setLanTeamError(null);
    setTeamSelectOpen(false);
    setLobbyRole('none');
    setLobbyPartner(null);
    setLobbyMembers([]);
    controllerRef.current?.setLobbyMembers?.([]);
    controllerRef.current?.setLobbyPartner(null);
  }, []);

  const handleSignOutCloud = useCallback(async () => {
    if (!socialRef.current) return;
    setCloudBusy(true);
    setCloudError(null);
    try {
      if (cloudUserRef.current && cloudSyncedRef.current) {
        await pushCloudSave(undefined, true).catch(() => false);
        await reportLeaderboardNow(liveOpsRef.current, accountProfileRef.current).catch(() => {});
      }

      await unregisterDeviceNotifications({
        playerId: numericIdRef.current,
        sessionToken: socialRef.current.getSessionToken(),
      }).catch(() => {});

      await socialRef.current.signOutCloudAccount();

      handleLeaveLobby();
      lanClientRef.current?.leaveQuickMatch();
      activeMatchIsQuickMatchRef.current = false;
      activeMatchIsRankedRef.current = false;
      lastQuickMatchOnlineRankedRef.current = false;
      activeOnlineMatchIdRef.current = null;
      activeMatchOpponentAvgMmrRef.current = STARTING_MMR;

      clearAllLocalSocialSnapshots();
      clearNotificationStateForPlayer();
      setBannerQueue([]);
      clearPersistedSettingsStorage();
      clearProgressionStorage();
      clearLiveOpsStorage();
      clearTourProgressStorage();
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem(TUTORIAL_COMPLETED_KEY);
          window.localStorage.removeItem(FTUE_DONE_KEY);
        } catch {
          // ignore storage removal errors
        }
        try {
          window.sessionStorage.removeItem('ca_lan_session_token');
        } catch {
          // ignore session storage removal errors
        }
      }

      const freshSettings = getDefaultSettings();
      const freshProfile = getDefaultProfile();
      const freshLiveOps = createDefaultLiveOpsState();
      const freshTour = getDefaultTourState();
      const freshPlayerId = getOrCreatePlayerId();
      const freshNumericId = getOrCreateNumericPlayerId();

      settingsRef.current = freshSettings;
      setSettings(freshSettings);

      accountProfileRef.current = freshProfile;
      setAccountProfile(freshProfile);

      liveOpsRef.current = freshLiveOps;
      setLiveOps(freshLiveOps);

      tourStateRef.current = freshTour;
      setTourState(freshTour);

      setPlayerId(freshPlayerId);
      numericIdRef.current = freshNumericId;
      setNumericId(freshNumericId);
      lanClientRef.current?.setSocialPlayerId(freshNumericId);

      cloudLoadedUidRef.current = null;
      setCloudUser(null);
      setCloudSynced(false);
      setCloudError(null);
      setCloudSaveStatus(null);
      setLastCloudSaveAt(null);
      setFriends([]);
      setFriendRequests([]);
      setOutgoingRequests([]);
      setOnlineServerPlayers([]);
      setLobbyInvites([]);
      setInvitingFriendIds([]);

      setFriendsOpen(false);
      setLiveOpsOpen(false);
      setRankedOpen(false);
      setProfileOpen(false);
      setRedeemOpen(false);
      setRedeemAlert(null);
      setSubModal(null);
      setHudEditorOpen(false);
      setMenuMatchSetupOpen(false);
      setLanOpen(false);
      setTeamSelectOpen(false);
      setScoreboardOpen(false);
      setQuickChatOpen(false);
      setQuickChatFeed([]);
      setPaused(false);
      setGoalBanner(null);
      clearGoalBlastFx();
      setEventBanner(null);
      setMatchCoinsEarned(0);
      setMatchXpReport(null);
      setMatchRankedReport(null);
      setQuickMatchState({
        searching: false,
        queueSize: 0,
        matchSize: '1v1',
        ranked: false,
        elapsedSec: 0,
        windowMmr: 120,
        neededPlayers: 2,
        timedOut: false,
        foundNotice: null,
      });

      setMenusTourStep(null);
      setRegularGuideOpen(false);
      setSkipTutorialConfirmOpen(false);
      setTourGarageSection(null);
      setTourGarageEdited(false);
      setTourBonusBanner(null);
      setOnboardingInfo(null);
      autoStartupTrainingDoneRef.current = false;
      replayActiveRef.current = false;
      setInMainMenu(true);
      setSplashActive(true);

      controllerRef.current?.stopOnboarding();
      controllerRef.current?.setCarCustomization(1, freshSettings.p1Custom);
      controllerRef.current?.setCarCustomization(2, freshSettings.p2Custom);
      controllerRef.current?.setPlayerName(freshSettings.playerName);
      controllerRef.current?.setPlayerLevel(freshProfile.level);
      controllerRef.current?.setKeyBindings(freshSettings.p1Bindings, freshSettings.p2Bindings);
      controllerRef.current?.setGamepadBindings?.(
        freshSettings.p1GamepadBindings,
        freshSettings.p2GamepadBindings
      );
      controllerRef.current?.setArenaTheme(freshSettings.arenaTheme);
      controllerRef.current?.setArenaLayout(freshSettings.arenaLayout);
      controllerRef.current?.setQuality(freshSettings.quality);
      controllerRef.current?.enterMenuShowcase();
      controllerRef.current?.setSplashShowcase(true);

      audioRef.current?.setEnabled(freshSettings.soundEnabled);
      audioRef.current?.setMusicEnabled(freshSettings.musicEnabled);
      audioRef.current?.stopSceneAudio(true);
    } finally {
      setCloudBusy(false);
    }
  }, [clearGoalBlastFx, handleLeaveLobby, pushCloudSave, reportLeaderboardNow]);

  const handleKickLobbyMember = useCallback((memberId: string) => {
    lanClientRef.current?.kickMember(memberId);
  }, []);

  const handleStartMatch = (durationOverride?: number) => {
    const clientAlive = Boolean(lanClientRef.current?.isConnected());
    const hasMembers = lobbyMembersRef.current.length > 0 || Boolean(lobbyPartnerRef.current);
    const isConnectedGuest =
      clientAlive &&
      ((matchStateRef.current.isLanMatch && matchStateRef.current.lanRole === 'guest') ||
        activeLobbyRef.current?.role === 'guest' ||
        (lanClientRef.current?.getP2PMode() === 'guest' && hasMembers));
    if (isConnectedGuest) {
      setLanError(
        settingsRef.current.language === 'en'
          ? 'You are inside a host lobby — leave the lobby first to play solo.'
          : 'أنت الآن داخل لوبي المضيف — غادر اللوبي أولاً للعب مباراة عادية بمفردك.'
      );
      return;
    }

    const activeHostRoom = activeLobbyRef.current?.role === 'host' ? activeLobbyRef.current.room : null;
    const hasRemoteMemberInRoom = Boolean(
      activeHostRoom &&
        (activeHostRoom.playerCount > 1 ||
          activeHostRoom.slots.some((s) => !s.isBot && !s.isHost))
    );
    const isActiveHostMatchOrParty =
      clientAlive &&
      ((matchStateRef.current.isLanMatch &&
        matchStateRef.current.lanRole === 'host' &&
        Boolean(activeLobbyRef.current)) ||
        (Boolean(activeHostRoom) && (hasMembers || hasRemoteMemberInRoom)));

    if (!isActiveHostMatchOrParty && (activeLobbyRef.current || (lanClientRef.current && lanClientRef.current.getP2PMode() !== 'none'))) {
      // Clean any stale or disconnected room state before launching normal solo/local match
      handleLeaveLobby();
    }
    if (!isActiveHostMatchOrParty) {
      activeOnlineMatchIdRef.current = null;
    }

    const dur = durationOverride ?? settings.matchDurationSec;
    setGoalBanner(null);
    clearGoalBlastFx();
    setEventBanner(null);
    setMatchCoinsEarned(0);
    setMatchXpReport(null);
    setMatchRankedReport(null);
    matchEndAwardedRef.current = false;
    setOnboardingInfo(null);
    replayActiveRef.current = false;
    setMenuMatchSetupOpen(false);
    if (tourStateRef.current.active && tourStateRef.current.step.startsWith('p1_')) {
      updateTourState((prev) => ({
        ...prev,
        step: 'p1_in_match',
        active: false,
        mandatory: false,
      }));
    }
    setInMainMenu(false);
    setSubModal(null);
    setLanOpen(false);
    setFriendsOpen(false);
    setPaused(false);
    setCameraPreset('chase');
    audioRef.current?.setEnabled(settingsRef.current.soundEnabled);
    audioRef.current?.unlockContext();
    audioRef.current?.stopSceneAudio(false);
    if (!pcManualWindowedRef.current) {
      requestAppFullscreen(settingsRef.current.devicePlatform === 'mobile');
    }

    if (isActiveHostMatchOrParty) {
      activeMatchIsRankedRef.current = lastQuickMatchOnlineRankedRef.current;
      lanClientRef.current?.startMatch(
        activeLobbyRef.current?.room.mapTheme ?? settings.arenaTheme,
        dur,
        activeLobbyRef.current?.room.arenaLayout ?? settings.arenaLayout
      );
      return;
    }

    controllerRef.current?.startNewMatch({
      durationSec: dur,
      gameMode: settings.gameMode,
      matchSize: settings.matchSize,
      difficulty: settings.difficulty,
      splitLayout: settings.splitLayout,
      arenaTheme: settings.arenaTheme,
      arenaLayout: settings.arenaLayout,
    });
  };



  const handleSelectLanTeam = (team: LanTeamChoice) => {
    setLanTeamError(null);
    lanClientRef.current?.selectTeam(
      team,
      settingsRef.current.p1Custom,
      settingsRef.current.playerName || (settingsRef.current.language === 'en' ? 'Player' : 'لاعب')
    );
  };

  const handleReturnToMenu = () => {
    const client = lanClientRef.current;
    const hasActiveSquadLobby = Boolean(
      !activeMatchIsQuickMatchRef.current &&
        (activeLobbyRef.current || (client && client.getP2PMode() !== 'none'))
    );

    if (hasActiveSquadLobby) {
      if (matchStateRef.current.isLanMatch) {
        controllerRef.current?.exitLanMatch();
        matchStateRef.current = {
          ...matchStateRef.current,
          isLanMatch: false,
          lanRole: null,
          lanHasRemotePlayers: false,
        };
      }
      client?.returnToLobby();
      if (activeLobbyRef.current) {
        const nextRoom = { ...activeLobbyRef.current.room, status: 'waiting' as const };
        activeLobbyRef.current = { ...activeLobbyRef.current, room: nextRoom };
        setLanRoomInfo(nextRoom);
        if (activeLobbyRef.current.role === 'host') {
          setHostCreatedRoom(nextRoom);
        }
      }
      const keptRole = activeLobbyRef.current?.role ?? client?.getP2PMode() ?? 'none';
      setLobbyRole(keptRole);
      const members = client?.getLobbyMembers() ?? lobbyMembersRef.current;
      lobbyMembersRef.current = members;
      setLobbyMembers(members);
      controllerRef.current?.setLobbyMembers?.(members);
      const partner = client?.getLobbyPartner() ?? lobbyPartnerRef.current;
      lobbyPartnerRef.current = partner;
      setLobbyPartner(partner);
      if (onboardingInfo?.active) {
        markTutorialCompleted();
        controllerRef.current?.stopOnboarding();
      }
      replayActiveRef.current = false;
      audioRef.current?.stopSceneAudio(true);
      setOnboardingInfo(null);
      setMatchXpReport(null);
      setTeamSelectOpen(false);
      setLanError(null);
      setLanTeamError(null);
      setScoreboardOpen(false);
      setQuickChatOpen(false);
      setQuickChatFeed([]);
      setRematchVotes({ readyIds: [], totalHumans: 1 });
      setPaused(false);
      setSubModal(null);
      setGoalBanner(null);
      clearGoalBlastFx();
      setInMainMenu(true);
      controllerRef.current?.enterMenuShowcase();
      controllerRef.current?.setCarCustomization(1, settingsRef.current.p1Custom);
      controllerRef.current?.setCarCustomization(2, settingsRef.current.p2Custom);
      controllerRef.current?.setArenaTheme(settingsRef.current.arenaTheme);
      controllerRef.current?.setArenaLayout(settingsRef.current.arenaLayout);
      return;
    }

    for (const cleanup of inviteCleanupsRef.current.values()) {
      cleanup();
    }
    inviteCleanupsRef.current.clear();
    pendingAcceptInviteIdRef.current = null;
    activeMatchIsQuickMatchRef.current = false;
    activeMatchIsRankedRef.current = false;
    lastQuickMatchOnlineRankedRef.current = false;
    activeOnlineMatchIdRef.current = null;
    activeMatchOpponentAvgMmrRef.current = STARTING_MMR;
    setMatchRankedReport(null);
    if (
      matchStateRef.current.isLanMatch ||
      activeLobbyRef.current ||
      (lanClientRef.current && lanClientRef.current.getP2PMode() !== 'none')
    ) {
      controllerRef.current?.exitLanMatch();
      lanClientRef.current?.leaveRoom();
      matchStateRef.current = {
        ...matchStateRef.current,
        isLanMatch: false,
        lanRole: null,
        lanHasRemotePlayers: false,
      };
    }
    activeLobbyRef.current = null;
    lobbyPartnerRef.current = null;
    lobbyMembersRef.current = [];
    if (onboardingInfo?.active) {
      markTutorialCompleted();
      controllerRef.current?.stopOnboarding();
    }
    replayActiveRef.current = false;
    audioRef.current?.stopSceneAudio(true);
    setOnboardingInfo(null);
    setMatchXpReport(null);
    setTeamSelectOpen(false);
    setLanRoomInfo(null);
    setHostCreatedRoom(null);
    setLanSlots([]);
    setLanMyClientId('');
    lanMyClientIdRef.current = '';
    setLanMySlot(null);
    lanMySlotRef.current = null;
    setLanError(null);
    setLanTeamError(null);
    setLobbyRole('none');
    setLobbyPartner(null);
    setLobbyMembers([]);
    controllerRef.current?.setLobbyMembers?.([]);
    controllerRef.current?.setLobbyPartner(null);
    setInvitingFriendIds([]);
    setScoreboardOpen(false);
    setQuickChatOpen(false);
    setQuickChatFeed([]);
    setRematchVotes({ readyIds: [], totalHumans: 1 });
    setPaused(false);
    setSubModal(null);
    setGoalBanner(null);
    clearGoalBlastFx();
    setInMainMenu(true);
    controllerRef.current?.enterMenuShowcase();
    controllerRef.current?.setCarCustomization(1, settingsRef.current.p1Custom);
    controllerRef.current?.setCarCustomization(2, settingsRef.current.p2Custom);
    controllerRef.current?.setArenaTheme(settingsRef.current.arenaTheme);
    controllerRef.current?.setArenaLayout(settingsRef.current.arenaLayout);
  };

  const syncUiToTourStep = useCallback(
    (step: ProgressiveTourStepId) => {
      setTourGarageEdited(false);
      if (step === 'p1_open_setup') {
        setSubModal(null);
        setFriendsOpen(false);
        setLanOpen(false);
        setLiveOpsOpen(false);
        setMenuMatchSetupOpen(false);
      } else if (
        step === 'p1_setup_arena' ||
        step === 'p1_setup_time' ||
        step === 'p1_setup_ai_car' ||
        step === 'p1_start_match'
      ) {
        setSubModal(null);
        setFriendsOpen(false);
        setLanOpen(false);
        setLiveOpsOpen(false);
        setMenuMatchSetupOpen(true);
        if (step === 'p1_setup_ai_car' && settingsRef.current.gameMode !== '1p') {
          updateSettings({ gameMode: '1p' });
        }
      } else if (step === 'p2_open_garage') {
        setSubModal(null);
        setFriendsOpen(false);
        setLanOpen(false);
        setLiveOpsOpen(false);
        setMenuMatchSetupOpen(false);
        setTourGarageSection(null);
      } else if (step === 'p2_buy_car') {
        setFriendsOpen(false);
        setLanOpen(false);
        setLiveOpsOpen(false);
        setMenuMatchSetupOpen(false);
        setSubModal('garage');
        setTourGarageSection('cars');
      } else if (step.startsWith('p2_tab_')) {
        const secMap: Record<string, 'paint' | 'decals' | 'toppers' | 'flags' | 'exhaust' | 'wheels_fx'> = {
          p2_tab_paint: 'paint',
          p2_tab_decals: 'decals',
          p2_tab_toppers: 'toppers',
          p2_tab_flags: 'flags',
          p2_tab_exhaust: 'exhaust',
          p2_tab_wheels_fx: 'wheels_fx',
        };
        setFriendsOpen(false);
        setLanOpen(false);
        setLiveOpsOpen(false);
        setSubModal('garage');
        setTourGarageSection(secMap[step] ?? 'paint');
      } else if (step === 'p2_finish_garage') {
        setSubModal('garage');
        setTourGarageSection(null);
      } else if (step === 'p3_account_link' || step === 'p3_friends_invite') {
        setSubModal(null);
        setLanOpen(false);
        setLiveOpsOpen(false);
        setMenuMatchSetupOpen(false);
        setTourGarageSection(null);
        setFriendsOpen(true);
      } else if (step === 'p3_offline_qr' || step === 'p3_offline_code') {
        setSubModal(null);
        setFriendsOpen(false);
        setLiveOpsOpen(false);
        setMenuMatchSetupOpen(false);
        setTourGarageSection(null);
        setLanOpen(true);
      }
    },
    [updateSettings]
  );

  const handleStartMenusSpotlight = useCallback(() => {
    if (!inMainMenuRef.current) {
      setRegularGuideIntroMode(false);
      setRegularGuideOpen(true);
      return;
    }
    setRegularGuideOpen(false);
    setSubModal(null);
    setFriendsOpen(false);
    setLanOpen(false);
    setLiveOpsOpen(false);
    setMenuMatchSetupOpen(false);
    updateTourState((prev) => ({ ...prev, active: false }));
    setMenusTourStep('m1_play');
  }, [updateTourState]);

  const handleMenusTourNext = useCallback(() => {
    const cur = menusTourStepRef.current;
    if (!cur) return;
    const idx = REGULAR_MENUS_TOUR_ORDER.indexOf(cur);
    if (idx >= 0 && idx < REGULAR_MENUS_TOUR_ORDER.length - 1) {
      setMenusTourStep(REGULAR_MENUS_TOUR_ORDER[idx + 1]);
      return;
    }
    markRegularMenusGuideDone();
    setMenusTourStep(null);
    if (
      tourStateRef.current.step === 'idle' &&
      !tourStateRef.current.completed &&
      !tourStateRef.current.skipped
    ) {
      updateTourState((prev) => ({
        ...prev,
        step: 'p1_open_setup',
        active: true,
        mandatory: false,
        isReplay: false,
      }));
    }
  }, [updateTourState]);

  const handleMenusTourPrev = useCallback(() => {
    const cur = menusTourStepRef.current;
    if (!cur) return;
    const idx = REGULAR_MENUS_TOUR_ORDER.indexOf(cur);
    if (idx > 0) {
      setMenusTourStep(REGULAR_MENUS_TOUR_ORDER[idx - 1]);
    }
  }, []);

  const handleStartGuidedTourReplay = useCallback(() => {
    setMenusTourStep(null);
    setRegularGuideOpen(false);
    setSubModal(null);
    setFriendsOpen(false);
    setLanOpen(false);
    setLiveOpsOpen(false);
    setMenuMatchSetupOpen(false);
    setTourGarageSection(null);
    setTourGarageEdited(false);
    updateTourState((prev) => ({
      ...prev,
      step: 'p1_open_setup',
      active: true,
      mandatory: false,
      isReplay: true,
    }));
  }, [updateTourState]);

  const handleOpenRegularGuide = useCallback(() => {
    // From Main Menu, "دليل القوائم ؟" opens the live Interactive Menus Spotlight Tour;
    // from inside an active match, it opens the Quick Reference sheet.
    if (inMainMenuRef.current) {
      handleStartMenusSpotlight();
      return;
    }
    setRegularGuideIntroMode(false);
    setRegularGuideOpen(true);
  }, [handleStartMenusSpotlight]);

  const handleOpenRegularReferenceSheet = useCallback(() => {
    setMenusTourStep(null);
    setRegularGuideIntroMode(false);
    setRegularGuideOpen(true);
  }, []);

  const handleCloseRegularGuide = useCallback(() => {
    markRegularMenusGuideDone();
    setRegularGuideOpen(false);
    setRegularGuideIntroMode(false);
  }, []);

  const handleResetProgressiveTour = useCallback(() => {
    setMenusTourStep(null);
    setSubModal(null);
    setFriendsOpen(false);
    setLanOpen(false);
    setLiveOpsOpen(false);
    setMenuMatchSetupOpen(false);
    setTourGarageSection(null);
    setTourGarageEdited(false);
    updateTourState({
      step: 'p1_open_setup',
      active: true,
      mandatory: false,
      completed: false,
      skipped: false,
      phase2BonusGranted: false,
      isReplay: true,
    });
  }, [updateTourState]);

  const handleRequestSkipTutorialConfirm = useCallback(() => {
    setSkipTutorialConfirmOpen(true);
  }, []);

  const handleContinueTutorialFromConfirm = useCallback(() => {
    setSkipTutorialConfirmOpen(false);
  }, []);

  const handleConfirmSkipEntireTutorial = useCallback(() => {
    setSkipTutorialConfirmOpen(false);
    // Persist skip permanently BEFORE stopping active training/tours so no completion hook re-arms another step
    const nextProfile = markTutorialCompleted();
    markRegularMenusGuideDone();
    const skippedState = buildSkippedTourState(tourStateRef.current);
    tourStateRef.current = skippedState;
    setTourState(skippedState);
    saveProgressiveTourState(skippedState);

    setMenusTourStep(null);
    setRegularGuideOpen(false);
    setRegularGuideIntroMode(false);
    setTourGarageSection(null);
    setTourGarageEdited(false);
    setTourBonusBanner(null);

    if (!inMainMenuRef.current) {
      replayActiveRef.current = false;
      audioRef.current?.stopSceneAudio(true);
      controllerRef.current?.stopOnboarding();
      setOnboardingInfo(null);
      setGoalBanner(null);
      clearGoalBlastFx();
      setInMainMenu(true);
      controllerRef.current?.enterMenuShowcase();
      controllerRef.current?.setCarCustomization(1, settingsRef.current.p1Custom);
      controllerRef.current?.setCarCustomization(2, settingsRef.current.p2Custom);
      controllerRef.current?.setArenaTheme(settingsRef.current.arenaTheme);
      controllerRef.current?.setArenaLayout(settingsRef.current.arenaLayout);
    } else if (onboardingInfo?.active) {
      controllerRef.current?.stopOnboarding();
      setOnboardingInfo(null);
    }

    void pushCloudSave({ profile: nextProfile }, true);
  }, [clearGoalBlastFx, markTutorialCompleted, onboardingInfo?.active, pushCloudSave]);

  const handleStartTrainingFromTour = useCallback(() => {
    updateTourState((prev) => ({
      ...prev,
      active: false,
      isReplay: false,
    }));
    handleStartOnboarding();
  }, [handleStartOnboarding, updateTourState]);

  const handleAdvanceTour = useCallback(
    (fromStep: ProgressiveTourStepId) => {
      switch (fromStep) {
        case 'p1_open_setup':
          syncUiToTourStep('p1_setup_arena');
          updateTourState((prev) => ({ ...prev, step: 'p1_setup_arena', active: true }));
          break;
        case 'p1_setup_arena':
          syncUiToTourStep('p1_setup_time');
          updateTourState((prev) => ({ ...prev, step: 'p1_setup_time', active: true }));
          break;
        case 'p1_setup_time':
          syncUiToTourStep('p1_setup_ai_car');
          updateTourState((prev) => ({ ...prev, step: 'p1_setup_ai_car', active: true }));
          break;
        case 'p1_setup_ai_car':
          syncUiToTourStep('p1_start_match');
          updateTourState((prev) => ({ ...prev, step: 'p1_start_match', active: true }));
          break;
        case 'p1_start_match':
          handleStartMatch();
          break;
        case 'p2_open_garage':
          syncUiToTourStep('p2_buy_car');
          updateTourState((prev) => ({ ...prev, step: 'p2_buy_car', active: true }));
          break;
        case 'p2_buy_car':
          syncUiToTourStep('p2_tab_paint');
          updateTourState((prev) => ({ ...prev, step: 'p2_tab_paint', active: true }));
          break;
        case 'p2_tab_paint':
          syncUiToTourStep('p2_tab_decals');
          updateTourState((prev) => ({ ...prev, step: 'p2_tab_decals', active: true }));
          break;
        case 'p2_tab_decals':
          syncUiToTourStep('p2_tab_toppers');
          updateTourState((prev) => ({ ...prev, step: 'p2_tab_toppers', active: true }));
          break;
        case 'p2_tab_toppers':
          syncUiToTourStep('p2_tab_flags');
          updateTourState((prev) => ({ ...prev, step: 'p2_tab_flags', active: true }));
          break;
        case 'p2_tab_flags':
          syncUiToTourStep('p2_tab_exhaust');
          updateTourState((prev) => ({ ...prev, step: 'p2_tab_exhaust', active: true }));
          break;
        case 'p2_tab_exhaust':
          syncUiToTourStep('p2_tab_wheels_fx');
          updateTourState((prev) => ({ ...prev, step: 'p2_tab_wheels_fx', active: true }));
          break;
        case 'p2_tab_wheels_fx':
          syncUiToTourStep('p2_finish_garage');
          updateTourState((prev) => ({ ...prev, step: 'p2_finish_garage', active: true }));
          break;
        case 'p2_finish_garage':
          syncUiToTourStep('p3_account_link');
          updateTourState((prev) => ({
            ...prev,
            step: 'p3_account_link',
            active: true,
            mandatory: false,
          }));
          break;
        case 'p3_account_link':
          syncUiToTourStep('p3_friends_invite');
          updateTourState((prev) => ({
            ...prev,
            step: 'p3_friends_invite',
            active: true,
            mandatory: false,
          }));
          break;
        case 'p3_friends_invite':
          syncUiToTourStep('p3_offline_qr');
          updateTourState((prev) => ({
            ...prev,
            step: 'p3_offline_qr',
            active: true,
            mandatory: false,
          }));
          break;
        case 'p3_offline_qr':
          syncUiToTourStep('p3_offline_code');
          updateTourState((prev) => ({
            ...prev,
            step: 'p3_offline_code',
            active: true,
            mandatory: false,
          }));
          break;
        case 'p3_offline_code':
          setLanOpen(false);
          setFriendsOpen(false);
          setSubModal(null);
          setMenuMatchSetupOpen(false);
          setTourGarageSection(null);
          updateTourState((prev) => ({
            ...prev,
            step: 'completed',
            active: false,
            mandatory: false,
            completed: true,
            skipped: false,
            isReplay: false,
          }));
          break;
        default:
          break;
      }
    },
    [handleStartMatch, syncUiToTourStep, updateTourState]
  );

  const handlePrevTourStep = useCallback(() => {
    const cur = tourStateRef.current;
    if (!cur.active) return;
    const idx = TOUR_VISIBLE_ORDER.indexOf(cur.step);
    if (idx <= 0) return;
    const prevStep = TOUR_VISIBLE_ORDER[idx - 1];
    if (cur.mandatory && !prevStep.startsWith('p2_')) return;
    syncUiToTourStep(prevStep);
    updateTourState((prev) => ({ ...prev, step: prevStep, active: true }));
  }, [syncUiToTourStep, updateTourState]);

  const handleJumpToTourPhase = useCallback(
    (phase: 1 | 2 | 3) => {
      if (tourStateRef.current.mandatory) return;
      const targetStep: ProgressiveTourStepId =
        phase === 1 ? 'p1_open_setup' : phase === 2 ? 'p2_open_garage' : 'p3_account_link';
      syncUiToTourStep(targetStep);
      updateTourState((prev) => ({
        ...prev,
        step: targetStep,
        active: true,
        mandatory: false,
      }));
    },
    [syncUiToTourStep, updateTourState]
  );

  const handleOpenRedeemModal = useCallback(() => {
    setRedeemOpen(true);
  }, []);

  const handleGarageSectionChange = useCallback(
    (
      sec:
        | 'cars'
        | 'paint'
        | 'decals'
        | 'toppers'
        | 'flags'
        | 'exhaust'
        | 'wheels_fx'
    ) => {
      setTourGarageSection(sec);
      if (tourStateRef.current.active && tourStateRef.current.step.startsWith('p2_')) {
        const secToStep: Record<string, ProgressiveTourStepId> = {
          cars: 'p2_buy_car',
          paint: 'p2_tab_paint',
          decals: 'p2_tab_decals',
          toppers: 'p2_tab_toppers',
          flags: 'p2_tab_flags',
          exhaust: 'p2_tab_exhaust',
          wheels_fx: 'p2_tab_wheels_fx',
        };
        const targetStep = secToStep[sec];
        if (targetStep && tourStateRef.current.step !== targetStep) {
          setTourGarageEdited(false);
          updateTourState((prev) => ({ ...prev, step: targetStep, active: true }));
        }
      }
    },
    [updateTourState]
  );

  const handleCloseGarage = useCallback(() => {
    if (tourStateRef.current.active && tourStateRef.current.step === 'p2_finish_garage') {
      handleAdvanceTour('p2_finish_garage');
      return;
    }
    if (tourStateRef.current.active && tourStateRef.current.mandatory) {
      return;
    }
    setTourGarageSection(null);
    setSubModal(null);
  }, [handleAdvanceTour]);

  const showBackToast = useCallback((msg: string) => {
    setBackPromptToast(msg);
    if (backToastTimerRef.current !== null) {
      window.clearTimeout(backToastTimerRef.current);
    }
    backToastTimerRef.current = window.setTimeout(() => {
      setBackPromptToast(null);
      backToastTimerRef.current = null;
    }, 2200);
  }, []);

  const backActionRef = useRef<() => void>(() => {});
  backActionRef.current = () => {
    if (forceUpdateState.required) return;
    const isEnLang = settingsRef.current.language === 'en';
    if (tourStateRef.current.active && tourStateRef.current.mandatory) {
      showBackToast(
        isEnLang
          ? 'Finish buying and designing your car in the Garage first!'
          : 'أكمل شراء وتصميم سيارتك في المتجر أولاً للمتابعة!'
      );
      return;
    }

    if (exitGameConfirmOpen) {
      setExitGameConfirmOpen(false);
      return;
    }
    if (skipTutorialConfirmOpenRef.current) {
      setSkipTutorialConfirmOpen(false);
      return;
    }
    if (redeemAlert) {
      setRedeemAlert(null);
      return;
    }
    if (redeemOpen) {
      setRedeemAlert(null);
      setRedeemOpen(false);
      return;
    }
    if (hudEditorOpen) {
      setHudEditorOpen(false);
      return;
    }
    if (updatesNewsOpen) {
      setUpdatesNewsOpen(false);
      return;
    }
    if (regularGuideOpenRef.current) {
      handleCloseRegularGuide();
      return;
    }
    if (menusTourStepRef.current || tourStateRef.current.active) {
      setSkipTutorialConfirmOpen(true);
      return;
    }
    if (subModal) {
      setSubModal(null);
      return;
    }
    if (teamSelectOpen) {
      setLanTeamError(null);
      setTeamSelectOpen(false);
      return;
    }
    if (friendsOpen) {
      setCloudError(null);
      setFriendsOpen(false);
      return;
    }
    if (liveOpsOpen) {
      setLiveOpsOpen(false);
      return;
    }
    if (rankedOpen) {
      setRankedOpen(false);
      return;
    }
    if (profileOpen) {
      setProfileOpen(false);
      return;
    }
    if (lanOpen) {
      const hasLiveSquadPartner =
        (lobbyMembersRef.current.length > 0 || Boolean(lobbyPartnerRef.current)) &&
        Boolean(lanClientRef.current?.isConnected());
      if (
        !hasLiveSquadPartner &&
        !matchStateRef.current.isLanMatch &&
        (activeLobbyRef.current ||
          hostCreatedRoom ||
          lanRoomInfo ||
          (lanClientRef.current && lanClientRef.current.getP2PMode() !== 'none'))
      ) {
        handleLeaveLobby();
      }
      setLanError(null);
      setInvitePrefill(null);
      setLanOpen(false);
      return;
    }
    if (inMainMenu && menuMatchSetupOpen) {
      setMenuMatchSetupOpen(false);
      return;
    }
    if (!inMainMenu) {
      if (quickChatOpen) {
        setQuickChatOpen(false);
        return;
      }
      if (scoreboardOpen) {
        setScoreboardOpen(false);
        return;
      }
      if (onboardingInfo?.active) {
        markTutorialCompleted();
        controllerRef.current?.stopOnboarding();
        return;
      }
      if (matchStateRef.current.phase !== 'ended') {
        handleTogglePause();
        return;
      }
      handleReturnToMenu();
      return;
    }

    if (
      loadingOverlayDone &&
      !splashActive &&
      settingsRef.current.platformChosen &&
      settingsRef.current.nameChosen
    ) {
      setExitGameConfirmOpen(true);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let disposed = false;
    let capHandle: { remove?: () => void | Promise<void> } | null = null;

    // Push browser history sentinel so hardware/browser Back triggers double-tap guard instead of closing tab
    try {
      const curState = window.history.state as Record<string, unknown> | null;
      if (!curState || curState.taimeBackGuard !== true) {
        window.history.pushState({ taimeBackGuard: true }, '');
      }
    } catch {
      // ignore history errors
    }

    const onPopState = () => {
      if (disposed) return;
      try {
        window.history.pushState({ taimeBackGuard: true }, '');
      } catch {
        // ignore
      }
      backActionRef.current();
    };

    const onCordovaBack = (ev: Event) => {
      if (disposed) return;
      ev.preventDefault?.();
      backActionRef.current();
    };

    window.addEventListener('popstate', onPopState);
    document.addEventListener('backbutton', onCordovaBack);

    const capApp = (
      window as unknown as {
        Capacitor?: {
          Plugins?: {
            App?: {
              addListener?: (
                ev: string,
                cb: () => void
              ) => Promise<{ remove?: () => void }> | { remove?: () => void };
            };
          };
        };
      }
    ).Capacitor?.Plugins?.App;
    if (capApp && typeof capApp.addListener === 'function') {
      try {
        const res = capApp.addListener('backButton', () => {
          if (!disposed) backActionRef.current();
        });
        Promise.resolve(res)
          .then((h) => {
            if (disposed) {
              void h?.remove?.();
            } else {
              capHandle = h;
            }
          })
          .catch(() => {});
      } catch {
        // ignore Capacitor listener setup error
      }
    }

    return () => {
      disposed = true;
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('backbutton', onCordovaBack);
      if (capHandle?.remove) {
        void capHandle.remove();
      }
      if (backToastTimerRef.current !== null) {
        window.clearTimeout(backToastTimerRef.current);
        backToastTimerRef.current = null;
      }
    };
  }, []);

  const handleTogglePause = useCallback(() => {
    if (inMainMenuRef.current || matchStateRef.current.phase === 'ended') return;
    setPaused((prev) => {
      const next = !prev;
      if (next) {
        controllerRef.current?.setVirtualInput({
          throttle: 0,
          steer: 0,
          jump: false,
          boost: false,
          drift: false,
          rollLeft: false,
          rollRight: false,
        });
        const isGuestLive = Boolean(
          matchStateRef.current.isLanMatch &&
            matchStateRef.current.lanRole === 'guest' &&
            !matchStateRef.current.hostPaused
        );
        audioRef.current?.stopSceneAudio(!isGuestLive);
      } else {
        const isHostPausedGuest = Boolean(
          matchStateRef.current.isLanMatch &&
            matchStateRef.current.lanRole === 'guest' &&
            matchStateRef.current.hostPaused
        );
        if (!isHostPausedGuest) {
          audioRef.current?.setLoopsMuted(replayActiveRef.current);
        }
        setSubModal(null);
      }
      controllerRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const handleCopyRoomCode = useCallback(() => {
    const code = lanRoomInfo?.code;
    if (!code) return;
    try {
      void navigator.clipboard.writeText(code);
      setCopiedHudCode(true);
      window.setTimeout(() => setCopiedHudCode(false), 1500);
    } catch {
      // ignore clipboard error
    }
  }, [lanRoomInfo?.code]);

  const handleResetFreeplayBall = useCallback(() => {
    controllerRef.current?.resetFreeplayBall();
  }, []);

  const handleToggleQuickChat = useCallback(() => {
    setQuickChatOpen((v) => !v);
  }, []);

  const handleOpenTeamSelectFromHud = useCallback(() => {
    setLanTeamError(null);
    setTeamSelectOpen(true);
  }, []);

  const handleToggleScoreboard = useCallback(() => {
    setScoreboardOpen((v) => !v);
  }, []);

  const handleToggleSoundFromHud = useCallback(() => {
    updateSettings({ soundEnabled: !settingsRef.current.soundEnabled });
  }, [updateSettings]);

  const handleToggleBallCam = useCallback((playerIndex: 1 | 2 = 1) => {
    if (playerIndex === 2) {
      const next = !ballCamP2Ref.current;
      ballCamP2Ref.current = next;
      setBallCamP2(next);
      controllerRef.current?.setBallCam(next, 2);
      return;
    }
    const next = !ballCamRef.current;
    ballCamRef.current = next;
    setBallCam(next);
    controllerRef.current?.setBallCam(next, 1);
    if (cameraPresetRef.current !== 'chase') {
      setCameraPreset('chase');
      controllerRef.current?.setCameraPreset('chase');
    }
  }, []);

  const handleToggleBallCam1 = useCallback(() => {
    handleToggleBallCam(1);
  }, [handleToggleBallCam]);

  canSkipFreeplayReplayRef.current =
    !inMainMenu &&
    replayState.active &&
    matchState.gameMode === 'freeplay' &&
    !matchState.isLanMatch;

  // Match shortcuts (R reset, Tab scoreboard, T quick-chat, Space/Enter skip Free Play VAR replay) & Global Capture Escape
  useEffect(() => {
    const onEscapeCapture = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' || e.isComposing) return;
      if (document.body.dataset.rebindCapturing === '1') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      backActionRef.current();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (inMainMenuRef.current) return;
      if (e.code === 'Tab') {
        e.preventDefault();
        setScoreboardOpen((prev) => !prev);
        return;
      }
      if (pausedRef.current || subModalRef.current || hudEditorOpenRef.current) return;
      if (
        canSkipFreeplayReplayRef.current &&
        (e.code === 'Space' || e.code === 'Enter')
      ) {
        e.preventDefault();
        controllerRef.current?.skipReplay();
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 't') {
        setQuickChatOpen((prev) => !prev);
      } else if (key === 'r') {
        controllerRef.current?.resetCar();
      }
    };
    window.addEventListener('keydown', onEscapeCapture, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onEscapeCapture, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Full App Gamepad Navigation across all Menus, Modals, Tabs, Sliders, Scoreboard, QuickChat & Pause Screen
  useGamepadMenuNav({
    menuActive: Boolean(
      inMainMenu ||
        paused ||
        subModal ||
        hudEditorOpen ||
        teamSelectOpen ||
        scoreboardOpen ||
        quickChatOpen ||
        lanOpen ||
        rankedOpen ||
        profileOpen ||
        friendsOpen ||
        liveOpsOpen ||
        redeemOpen ||
        redeemAlert ||
        regularGuideOpen ||
        skipTutorialConfirmOpen ||
        exitGameConfirmOpen ||
        updatesNewsOpen ||
        matchState.phase === 'ended' ||
        !settings.platformChosen ||
        !settings.nameChosen ||
        splashActive
    ),
    canPauseMatch: Boolean(
      !inMainMenu &&
        !subModal &&
        !hudEditorOpen &&
        !teamSelectOpen &&
        !scoreboardOpen &&
        !quickChatOpen &&
        !onboardingInfo?.active &&
        matchState.phase !== 'ended'
    ),
    pauseButtonCode: settings.p1GamepadBindings.pause,
    onTogglePause: handleTogglePause,
    onBack: () => backActionRef.current(),
  });

  const isSplit2P =
    !inMainMenu &&
    !matchState.isLanMatch &&
    settings.gameMode === '2p' &&
    settings.splitLayout === 'split' &&
    !replayState.active &&
    !goalBanner &&
    matchState.phase !== 'ended' &&
    cameraPreset === 'chase';

  const myLanTeam: 'blue' | 'orange' | null = matchState.isLanMatch
    ? lanMySlot === null
      ? null
      : lanMySlot < 4
        ? 'blue'
        : 'orange'
    : 'blue';
  const isSpectating = Boolean(matchState.isLanMatch && lanMySlot === null);

  const blueTeamLabel = matchState.isLanMatch
    ? myLanTeam === 'blue'
      ? isEn
        ? 'Blue (You)'
        : 'الأزرق (أنت)'
      : isEn
        ? 'Blue'
        : 'الأزرق'
    : settings.gameMode === '2p'
      ? isEn
        ? 'Player 1'
        : 'اللاعب 1'
      : isEn
        ? 'You'
        : 'أنت';
  const orangeTeamLabel = matchState.isLanMatch
    ? myLanTeam === 'orange'
      ? isEn
        ? 'Orange (You)'
        : 'البرتقالي (أنت)'
      : isEn
        ? 'Orange'
        : 'البرتقالي'
    : settings.gameMode === '2p'
      ? isEn
        ? 'Player 2'
        : 'اللاعب 2'
      : isEn
        ? 'Opponent'
        : 'الخصم';

  const myActiveSlot: SlotIndex | null = matchState.isLanMatch
    ? lanMySlot
    : settings.gameMode === '1p'
      ? 0
      : null;

  const touchControlsActive =
    !inMainMenu &&
    !paused &&
    !teamSelectOpen &&
    !isSpectating &&
    !hudEditorOpen &&
    !replayState.active &&
    matchState.phase !== 'ended' &&
    settings.devicePlatform === 'mobile';

  const isCssLandscape = settings.devicePlatform === 'mobile' && isPortrait;

  return (
    <div
      className={`${
        isCssLandscape
          ? 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 css-landscape-active overflow-hidden bg-[#090d14] select-none'
          : 'relative w-screen h-dvh overflow-hidden bg-[#090d14] select-none'
      }${touchControlsActive || inMainMenu ? ' touch-none' : ''}`}
    >
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        className={`absolute inset-0 w-full h-full ${
          inMainMenu || (cameraPreset === 'chase' && !ballCam && !isSpectating)
            ? 'cursor-grab active:cursor-grabbing'
            : 'cursor-default'
        }`}
        aria-label={isEn ? '3D stadium with drivable car' : 'ملعب ثلاثي الأبعاد مع سيارة قابلة للقيادة'}
      />

      {/* Crisp Split-Screen Center Divider (2P Split Mode) */}
      {isSplit2P && (
        <div
          className="pointer-events-none fixed inset-y-0 left-1/2 -translate-x-1/2 w-[3px] bg-black/85 border-x border-white/20 z-10"
          aria-hidden="true"
        />
      )}

      {/* Optional Performance Stats Overlay */}
      {settings.showPerformanceStats && <PerfStatsBadge stats={perfStats} />}

      {/* Top Live Scoreboard + Clock + Sound/Pause (hidden on Main Menu & Goal Replay) */}
      {!inMainMenu && !replayState.active && (
        <TopScoreboardHeader
          lang={settings.language}
          matchState={matchState}
          blueTeamLabel={blueTeamLabel}
          orangeTeamLabel={orangeTeamLabel}
          lanPingMs={lanPingMs}
          roomCode={lanRoomInfo?.code}
          copiedHudCode={copiedHudCode}
          coins={settings.coins}
          soundEnabled={settings.soundEnabled}
          hasPerfBadge={settings.showPerformanceStats}
          onCopyRoomCode={handleCopyRoomCode}
          onResetFreeplayBall={handleResetFreeplayBall}
          onToggleQuickChat={handleToggleQuickChat}
          onOpenTeamSelect={handleOpenTeamSelectFromHud}
          onToggleScoreboard={handleToggleScoreboard}
          onToggleSound={handleToggleSoundFromHud}
          onTogglePause={handleTogglePause}
        />
      )}

      {/* Quick Chat Stack & Picker */}
      {!inMainMenu && !replayState.active && <QuickChatFeed messages={quickChatFeed} />}
      {!inMainMenu && !replayState.active && quickChatOpen && (
        <QuickChatPicker
          lang={settings.language}
          onSend={(text) => {
            if (matchState.isLanMatch) {
              lanClientRef.current?.sendQuickChat(text);
            } else {
              const localMsg: QuickChatMessage = {
                id: Date.now(),
                senderName: settings.playerName || (isEn ? 'You' : 'أنت'),
                team: 'blue',
                text,
              };
              setQuickChatFeed((prev) => [...prev.slice(-3), localMsg]);
              window.setTimeout(() => {
                setQuickChatFeed((prev) => prev.filter((item) => item.id !== localMsg.id));
              }, 4200);
            }
          }}
          onClose={() => setQuickChatOpen(false)}
        />
      )}

      {/* Match Event Notification (Shot / Save / Demo) */}
      {!inMainMenu && eventBanner && !goalBanner && !replayState.active && (
        <div
          key={eventBanner.id}
          className="pointer-events-none fixed top-16 left-1/2 hud-scale-tc z-20 flex justify-center px-4"
        >
          <div
            className={`px-4 py-1.5 rounded-lg border text-xs sm:text-sm font-extrabold shadow-xl whitespace-nowrap ${
              eventBanner.team === 'blue'
                ? 'bg-[#081c33]/94 border-sky-400/75 text-sky-200'
                : 'bg-[#2a1407]/94 border-orange-400/75 text-orange-200'
            }`}
          >
            {eventBanner.label}
          </div>
        </div>
      )}

      {/* Spectate Banner when no team slot selected */}
      {!inMainMenu && isSpectating && !teamSelectOpen && !paused && !replayState.active && matchState.phase !== 'ended' && (
        <div className="pointer-events-none fixed bottom-16 left-1/2 hud-scale-bc z-20 flex flex-wrap items-center justify-center gap-2 px-4">
          <button
            type="button"
            onClick={() => {
              const nextLabel = controllerRef.current?.cycleSpectateTarget();
              if (nextLabel) setSpectateTargetLabel(nextLabel);
            }}
            className="pointer-events-auto min-h-[44px] px-4 py-2 rounded-xl bg-[#11192a]/94 hover:bg-[#1a253d] border border-amber-400/55 text-amber-100 text-xs font-black shadow-2xl inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-4 h-4 text-amber-300" />
            <span>
              {spectateTargetLabel} ({isEn ? 'Switch' : 'تبديل'})
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLanTeamError(null);
              setTeamSelectOpen(true);
            }}
            className="pointer-events-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b1322]/94 hover:bg-[#122038] border-2 border-sky-400/70 text-sky-100 text-xs sm:text-sm font-black shadow-2xl inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-4 h-4 text-sky-300" />
            <span>{isEn ? 'Join a Team Now' : 'انضم لفريق الآن'}</span>
          </button>
        </div>
      )}

      <LiveCarHudLayer
        subscribeHud={subscribeHud}
        getInitialHud={getInitialDualHud}
        inMainMenu={inMainMenu}
        isSpectating={isSpectating}
        replayActive={replayState.active}
        touchControlsActive={touchControlsActive}
        isSplit2P={isSplit2P}
        isOrange={myLanTeam === 'orange'}
        is2pNonLan={settings.gameMode === '2p' && !matchState.isLanMatch}
        p1BoostKeyLabel={formatKeyCodeLabel(settings.p1Bindings.boost)}
        p2BoostKeyLabel={formatKeyCodeLabel(settings.p2Bindings.boost)}
        lang={settings.language}
      />

      {/* P1 Ball-Cam Toggle Button (Desktop / non-touch mode) */}
      {!inMainMenu && !isSpectating && !touchControlsActive && cameraPreset === 'chase' && !replayState.active && (
        <button
          type="button"
          onClick={() => handleToggleBallCam(1)}
          title={`${isEn ? 'Toggle Ball Cam' : 'تبديل كاميرا الكرة'} (${formatKeyCodeLabel(settings.p1Bindings.ballCam)})`}
          className={`fixed z-10 bottom-[max(0.75rem,env(safe-area-inset-bottom))] px-3 py-2 rounded-lg border flex items-center gap-2 text-xs font-bold cursor-pointer whitespace-nowrap ${
            isSplit2P
              ? 'right-[max(6.5rem,calc(env(safe-area-inset-right)+6rem))] sm:right-[max(8rem,calc(env(safe-area-inset-right)+7.5rem))] hud-scale-br'
              : 'left-[max(0.75rem,env(safe-area-inset-left))] hud-scale-bl'
          } ${
            ballCam
              ? 'bg-[#07192c]/90 border-sky-400/70 text-sky-200 hover:bg-[#0d2742]'
              : 'bg-[#0b0f17]/90 border-white/15 text-slate-300 hover:text-white hover:bg-[#141b29]'
          }`}
        >
          <Crosshair className={`w-4 h-4 ${ballCam ? 'text-sky-400' : 'text-slate-400'}`} />
          <span>
            {ballCam
              ? `${isEn ? 'Ball Cam' : 'كاميرا الكرة'} (${formatKeyCodeLabel(settings.p1Bindings.ballCam)})`
              : `${isEn ? 'Car Cam' : 'كاميرا السيارة'} (${formatKeyCodeLabel(settings.p1Bindings.ballCam)})`}
          </span>
        </button>
      )}

      {/* P2 Ball-Cam Toggle Chip in Split Mode */}
      {isSplit2P && (
        <button
          type="button"
          onClick={() => handleToggleBallCam(2)}
          className={`fixed z-10 left-[max(6.5rem,calc(env(safe-area-inset-left)+6rem))] sm:left-[max(8rem,calc(env(safe-area-inset-left)+7.5rem))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] hud-scale-bl px-2.5 py-2 rounded-lg border flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
            ballCamP2
              ? 'bg-[#291406]/90 border-orange-400/70 text-orange-200'
              : 'bg-[#0b0f17]/90 border-white/15 text-slate-300'
          }`}
        >
          <Crosshair className={`w-3.5 h-3.5 ${ballCamP2 ? 'text-orange-400' : 'text-slate-400'}`} />
          <span>{ballCamP2 ? (isEn ? 'P2 Ball' : 'كرة P2') : isEn ? 'P2 Car' : 'سيارة P2'}</span>
        </button>
      )}

      {/* Instant Goal Replay Broadcast Overlay (VAR Cinema — Skippable only in Free Play) */}
      {!inMainMenu && replayState.active && (
        <ReplayBannerOverlay
          replayState={replayState}
          myActiveSlot={myActiveSlot}
          lang={settings.language}
          canSkip={matchState.gameMode === 'freeplay' && !matchState.isLanMatch}
          onSkip={() => controllerRef.current?.skipReplay()}
          progressBarRef={replayProgressBarRef}
        />
      )}

      {/* Overtime Golden Goal Banner */}
      {!inMainMenu &&
        !goalBanner &&
        !replayState.active &&
        matchState.overtimeBanner &&
        matchState.phase === 'overtime' && (
          <div
            className="pointer-events-none fixed left-1/2 hud-scale-tc top-20 z-20 flex justify-center px-4"
            aria-live="polite"
          >
            <div className="animate-goal-pop px-8 py-3 rounded-xl border-2 border-amber-400 bg-[#261704]/95 text-amber-100 shadow-2xl text-center">
              <div className="text-2xl sm:text-4xl font-black tracking-wide leading-none mb-1 whitespace-nowrap">
                {isEn ? 'OVERTIME!' : 'وقت إضافي!'}
              </div>
              <div className="text-xs sm:text-sm font-bold text-amber-300 whitespace-nowrap">
                {isEn ? 'Golden Goal wins the match' : 'الهدف الذهبي يحسم المباراة الآن'}
              </div>
            </div>
          </div>
        )}

      {/* Kickoff Countdown Overlay (Sleek frameless floating numbers: 3 - 2 - 1 - انطلق!) */}
      {!inMainMenu &&
        !goalBanner &&
        !replayState.active &&
        matchState.phase !== 'ended' &&
        kickoffStep !== null && (
          <div
            key={`kickoff-${kickoffStep}`}
            className={`pointer-events-none fixed left-1/2 hud-scale-tc z-20 flex justify-center px-4 ${
              matchState.overtimeBanner ? 'top-36' : 'top-16 sm:top-20'
            }`}
            aria-live="polite"
          >
            <div
              className={`${
                typeof kickoffStep === 'number' ? 'animate-countdown-pop' : 'animate-goal-pop'
              } font-black italic leading-none select-none ${
                kickoffStep === 'go'
                  ? 'text-5xl sm:text-7xl tracking-wide text-emerald-300'
                  : 'text-6xl sm:text-8xl tracking-tight text-white'
              }`}
              style={{
                fontFamily:
                  kickoffStep === 'go' && !isEn
                    ? "'Cairo', sans-serif"
                    : "'Barlow Condensed', 'Cairo', sans-serif",
                textShadow:
                  kickoffStep === 'go'
                    ? '0 0 26px rgba(16,185,129,0.75), 0 4px 12px rgba(0,0,0,0.85)'
                    : '0 0 24px rgba(251,191,36,0.6), 0 5px 14px rgba(0,0,0,0.88)',
              }}
            >
              {kickoffStep === 'go' ? (isEn ? 'GO!' : 'انطلق!') : kickoffStep}
            </div>
          </div>
        )}

      {/* End-of-Match Final 3-2-1 Countdown (Sleek frameless floating typography) */}
      {!inMainMenu &&
        !goalBanner &&
        !replayState.active &&
        kickoffStep === null &&
        matchState.gameMode !== 'freeplay' &&
        matchState.phase === 'playing' &&
        !matchState.zeroSecondActive &&
        matchState.timeRemainingSec > 0 &&
        matchState.timeRemainingSec <= 3 && (() => {
          const finalSec = Math.max(
            1,
            Math.min(3, Math.ceil(matchState.timeRemainingSec - 1e-5))
          );
          return (
            <div
              key={`final-sec-${finalSec}`}
              className="pointer-events-none fixed left-1/2 hud-scale-tc top-16 sm:top-20 z-20 flex justify-center px-4"
              aria-live="polite"
            >
              <div
                className={`${
                  finalSec === 1 ? 'animate-countdown-final-one' : 'animate-countdown-pop'
                } font-black italic leading-none select-none text-6xl sm:text-8xl tracking-tight ${
                  finalSec === 1 ? 'text-rose-300' : 'text-amber-200'
                }`}
                style={{
                  fontFamily: "'Barlow Condensed', 'Cairo', sans-serif",
                  textShadow:
                    finalSec === 1
                      ? '0 0 28px rgba(244,63,94,0.8), 0 5px 14px rgba(0,0,0,0.9)'
                      : '0 0 24px rgba(251,191,36,0.65), 0 5px 14px rgba(0,0,0,0.88)',
                }}
              >
                {finalSec}
              </div>
            </div>
          );
        })()}

      {/* Ultra-Lightweight Goal Shockwave Ring (keeps 3D goal explosion crystal clear & zero GPU fillrate lag) */}
      {!inMainMenu && goalBlastFx && (() => {
        const theme = GOAL_BLAST_THEMES[goalBlastFx.style] ?? GOAL_BLAST_THEMES.classic;
        return (
          <div
            key={goalBlastFx.id}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[22] overflow-hidden"
          >
            <div
              className="animate-goal-screen-ring absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[52vmin] h-[52vmin] rounded-full opacity-45"
              style={{
                border: `3px solid ${theme.ring}`,
              }}
            />
          </div>
        );
      })()}

      {/* Animated GOAL! Celebration Overlay */}
      {!inMainMenu && goalBanner && !replayState.active && (
        <GoalBannerOverlay
          goalBanner={goalBanner}
          goalMeta={goalMeta}
          blueScore={matchState.blueScore}
          orangeScore={matchState.orangeScore}
          blueTeamLabel={blueTeamLabel}
          orangeTeamLabel={orangeTeamLabel}
          myActiveSlot={myActiveSlot}
          lang={settings.language}
        />
      )}

      {/* Host-Authoritative Pause Notice for Room Guests */}
      {!inMainMenu &&
        matchState.isLanMatch &&
        matchState.lanRole === 'guest' &&
        matchState.hostPaused &&
        !paused &&
        !teamSelectOpen &&
        matchState.phase !== 'ended' && (
          <div className="pointer-events-none fixed inset-x-0 top-20 z-[38] flex justify-center px-3">
            <div className="max-w-[min(28rem,calc(var(--vp-w,100dvw)-1.5rem))] rounded-xl border border-amber-400/55 bg-[#090e1a]/92 px-4 py-2 text-center shadow-2xl">
              <div className="text-xs sm:text-sm font-black text-amber-200">
                {settings.language === 'en'
                  ? 'Room Host paused the match'
                  : 'أوقف صاحب الغرفة المباراة مؤقتاً'}
              </div>
              <div className="text-[11px] font-bold text-slate-300 mt-0.5">
                {settings.language === 'en'
                  ? 'Waiting for the Room Host to resume...'
                  : 'بانتظار استئناف صاحب الغرفة...'}
              </div>
            </div>
          </div>
        )}

      {touchControlsActive && (
        <MobileTouchOverlay
          lang={settings.language}
          config={settings.mobileHud}
          ballCam={ballCam}
          subscribeBoost={subscribeBoost}
          hapticsEnabled={settings.hapticsEnabled}
          isCssLandscape={isCssLandscape}
          highlightAction={
            onboardingInfo?.active && onboardingInfo.waitingForAction
              ? onboardingInfo.requiredAction
              : null
          }
          lockedActionOnly={false}
          onVirtualInput={handleVirtualInput}
          onToggleBallCam={handleToggleBallCam1}
        />
      )}

      {/* Interactive Rocket-League-Style Basic Training HUD */}
      {!inMainMenu && onboardingInfo?.active && (() => {
        const pcBoostKey = formatKeyCodeLabel(settings.p1Bindings.boost);
        const pcJumpKey = formatKeyCodeLabel(settings.p1Bindings.jump);
        const pcBackKey = formatKeyCodeLabel(settings.p1Bindings.throttleBack);
        const pcLeftKey = formatKeyCodeLabel(settings.p1Bindings.steerLeft);
        const pcRightKey = formatKeyCodeLabel(settings.p1Bindings.steerRight);
        const pcBallCamKey = formatKeyCodeLabel(settings.p1Bindings.ballCam);
        const keyHintLabel =
          settings.devicePlatform === 'pc'
            ? onboardingInfo.requiredAction === 'steer'
              ? `${pcLeftKey} / ${pcRightKey}`
              : onboardingInfo.requiredAction === 'boost'
                ? `${onboardingInfo.actionHint} (${pcBoostKey})`
                : onboardingInfo.requiredAction === 'jump'
                  ? onboardingInfo.stepIndex === 4
                    ? `${onboardingInfo.actionHint} (${pcJumpKey})`
                    : `${onboardingInfo.actionHint} (${pcJumpKey} + ${pcBackKey} + ${pcBoostKey})`
                  : onboardingInfo.requiredAction === 'flip'
                    ? `${pcJumpKey} × 2`
                    : onboardingInfo.requiredAction === 'ballCam'
                      ? `${onboardingInfo.actionHint} (${pcBallCamKey})`
                      : `${pcBoostKey} + ${pcJumpKey}`
            : onboardingInfo.actionHint;

        const isDoneFlash = Boolean(onboardingInfo.stepCompletedFlash);
        const isSlowMoCue = Boolean(onboardingInfo.inSlowMoCue) && !isDoneFlash;

        return (
          <div
            className="pointer-events-none fixed top-[max(2.9rem,calc(env(safe-area-inset-top)+2.5rem))] sm:top-[max(3.25rem,calc(env(safe-area-inset-top)+2.85rem))] left-[max(0.75rem,env(safe-area-inset-left))] hud-scale-tl z-25 flex flex-col"
            aria-live="polite"
          >
            <div
              className={`pointer-events-auto w-full max-w-[min(23.5rem,calc(var(--vp-w,100dvw)-1.5rem))] rounded-xl border px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-2xl transition-colors ${
                isDoneFlash
                  ? 'border-emerald-400 bg-[#052318]/94 shadow-[0_0_24px_rgba(52,211,153,0.45)]'
                  : isSlowMoCue
                    ? 'border-amber-400 bg-[#1a1305]/96 ring-2 ring-amber-400/65 shadow-[0_0_30px_rgba(251,191,36,0.55)]'
                    : 'border-cyan-400/45 bg-[#08101c]/94'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-black whitespace-nowrap ${
                      isDoneFlash
                        ? 'text-emerald-300'
                        : isSlowMoCue
                          ? 'text-amber-300'
                          : 'text-cyan-300'
                    }`}
                  >
                    {onboardingInfo.title}
                  </span>
                  <div
                    className="flex items-center gap-1"
                    aria-label={isEn ? 'Training steps progress' : 'تقدم خطوات التدريب'}
                  >
                    {Array.from({ length: onboardingInfo.totalSteps }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                          i < onboardingInfo.stepIndex
                            ? 'w-3.5 bg-emerald-400'
                            : i === onboardingInfo.stepIndex
                              ? isDoneFlash
                                ? 'w-5 bg-emerald-400'
                                : 'w-5 bg-amber-400'
                              : 'w-2 bg-white/20'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.nextOnboardingStep()}
                    title={isEn ? 'Go to next drill' : 'الانتقال للتمرين التالي'}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {onboardingInfo.stepIndex < onboardingInfo.totalSteps - 1
                        ? isEn
                          ? 'Next'
                          : 'التالي'
                        : isEn
                          ? 'Finish'
                          : 'إنهاء'}
                    </span>
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.restartOnboardingStep()}
                    title={isEn ? 'Retry' : 'إعادة المحاولة'}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isEn ? 'Retry' : 'إعادة'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRequestSkipTutorialConfirm}
                    className="px-2.5 py-0.5 rounded-md bg-white/12 hover:bg-white/22 border border-white/20 text-[11px] font-black text-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    {isEn ? 'Skip Tutorial' : 'تخطي الدليل'}
                  </button>
                </div>
              </div>

              {isDoneFlash ? (
                <div className="flex items-center justify-center py-0.5 text-sm font-black text-emerald-300">
                  {isEn ? '✓ Nice!' : '✓ أحسنت!'}
                </div>
              ) : isSlowMoCue ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-extrabold text-amber-100 leading-snug">
                      {onboardingInfo.instruction}
                    </span>
                    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border border-amber-300 bg-amber-400 text-slate-950 text-xs font-black whitespace-nowrap shadow-[0_0_14px_rgba(251,191,36,0.45)]">
                      {keyHintLabel}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-100 leading-snug">
                    {onboardingInfo.instruction}
                  </span>
                  <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/45 text-[11px] font-black text-cyan-200 whitespace-nowrap">
                    {keyHintLabel}
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Rocket League-Style Title Screen (TAIME LEAGUE / SEASON 24) */}
      {loadingState.ready &&
        loadingOverlayDone &&
        splashActive &&
        !forceUpdateState.required &&
        !contextLost &&
        !initError && (
          <StartSplashScreen
            onStart={handleDismissSplash}
            readyToAnimate={loadingOverlayDone}
            playerName={settings.playerName}
            numericId={numericId}
            isEn={settings.language === 'en'}
          />
        )}

      {/* Brief Startup Version Verification Gate before entering Main Menu */}
      {loadingState.ready &&
        !splashActive &&
        !forceUpdateState.checked &&
        !forceUpdateState.required && (
          <div className="fixed inset-0 z-[190] flex items-center justify-center bg-[#040812]/92 safe-area-modal-backdrop text-center">
            <div className="max-w-[calc(var(--vp-w,100dvw)-1.5rem)] rounded-2xl border border-sky-400/35 bg-[#0a1426] px-6 py-4 shadow-2xl">
              <div className="text-sm font-black text-white">
                {settings.language === 'en' ? 'Checking for updates...' : 'جاري التحقق من التحديثات...'}
              </div>
            </div>
          </div>
        )}

      {/* First-Time Platform Prompt (Asks ONCE: Windows/PC vs Mobile, then saves permanently) */}
      {loadingState.ready &&
        !splashActive &&
        forceUpdateState.checked &&
        !forceUpdateState.required &&
        !settings.platformChosen && (
          <PlatformPromptModal
            lang={settings.language}
            onSelectPlatform={handleSelectInitialPlatform}
          />
        )}

      {/* Main Menu Overlay */}
      {loadingState.ready &&
        !splashActive &&
        forceUpdateState.checked &&
        !forceUpdateState.required &&
        settings.platformChosen &&
        settings.nameChosen &&
        (isTutorialCompleted() || autoStartupTrainingDoneRef.current) &&
        inMainMenu &&
        !subModal &&
        !lanOpen &&
        !hudEditorOpen && (
          <MainMenuModal
            settings={settings}
            playerId={playerId}
            numericId={numericId}
            isOnline={isOnline}
            serverSynced={serverSynced}
            cloudSynced={cloudSynced}
            friendsBadgeCount={friendRequests.length + lobbyInvites.length}
            lobbyPartner={lobbyPartner}
            lobbyMembers={lobbyMembers}
            lobbyRole={lobbyRole}
            lobbyOverlay={lobbyOverlay}
            accountProfile={accountProfile}
            onUpdateSettings={updateSettings}
            onStartMatch={() => handleStartMatch()}
            onStartOnboarding={handleStartOnboarding}
            onOpenSubModal={(m) => {
              if (
                m === 'garage' &&
                tourStateRef.current.active &&
                tourStateRef.current.step === 'p2_open_garage'
              ) {
                syncUiToTourStep('p2_buy_car');
                updateTourState((prev) => ({ ...prev, step: 'p2_buy_car', active: true }));
                return;
              }
              if (m === 'settings') setSettingsInitialTab('general');
              setSubModal(m);
            }}
            onOpenRedeem={() => setRedeemOpen(true)}
            onOpenLan={() => {
              setLanError(null);
              setLanOpen(true);
            }}
            onOpenFriends={() => setFriendsOpen(true)}
            onOpenLiveOps={() => {
              setFriendsOpen(false);
              setRankedOpen(false);
              setProfileOpen(false);
              setLiveOpsInitialTab('play');
              setLiveOpsOpen(true);
            }}
            onOpenRanked={() => {
              setFriendsOpen(false);
              setLiveOpsOpen(false);
              setProfileOpen(false);
              void refreshLeaderboard();
              setRankedOpen(true);
            }}
            onOpenProfile={() => {
              setFriendsOpen(false);
              setLiveOpsOpen(false);
              setRankedOpen(false);
              setProfileOpen(true);
            }}
            liveOpsBadgeCount={countClaimableLiveOpsRewards(liveOps)}
            rankTierId={getRankTierInfo(liveOps.ranked.mmr, liveOps.ranked.highestTierId).id}
            rankTierLabel={`${settings.language === 'en' ? getRankTierInfo(liveOps.ranked.mmr, liveOps.ranked.highestTierId).nameEn : getRankTierInfo(liveOps.ranked.mmr, liveOps.ranked.highestTierId).nameAr} ${getRankTierInfo(liveOps.ranked.mmr, liveOps.ranked.highestTierId).division}`}
            rankTierColor={getRankTierInfo(liveOps.ranked.mmr, liveOps.ranked.highestTierId).color}
            quickMatchSearching={quickMatchState.searching}
            canInstallPwa={Boolean(deferredInstallPrompt)}
            onInstallPwa={() => void handleInstallPwa()}
            onInviteSpotClick={handleInviteSpotClick}
            onLeaveLobby={handleLeaveLobby}
            onKickMember={handleKickLobbyMember}
            onOpenHudEditor={() => setHudEditorOpen(true)}
            onOpenGuidedTour={handleStartGuidedTourReplay}
            onOpenMenusGuide={handleOpenRegularGuide}
            onToggleFullscreen={handleToggleFullscreen}
            forcedMatchSetupOpen={menuMatchSetupOpen}
            onMatchSetupOpenChange={(open) => {
              setMenuMatchSetupOpen(open);
              if (
                open &&
                tourStateRef.current.active &&
                tourStateRef.current.step === 'p1_open_setup'
              ) {
                updateTourState((prev) => ({ ...prev, step: 'p1_setup_arena', active: true }));
              }
            }}
            tourActiveStep={tourState.active ? tourState.step : undefined}
          />
        )}

      {/* Phase 1 Completion Coin Bonus Toast */}
      {tourBonusBanner && inMainMenu && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-14 left-1/2 -translate-x-1/2 z-[140] max-w-[calc(var(--vp-w,100dvw)-1rem)] flex items-center gap-2.5 px-3.5 sm:px-4 py-2 rounded-2xl bg-[#1a1305] border-2 border-amber-400 text-amber-100 text-xs sm:text-sm font-black shadow-[0_14px_40px_rgba(245,158,11,0.35)]"
        >
          <Coins className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{tourBonusBanner}</span>
          <button
            type="button"
            onClick={() => setTourBonusBanner(null)}
            className="p-1 rounded-md hover:bg-white/10 text-amber-300 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Competitive Hub Modal: Quick Play, Ranked MMR, Daily Quests, Leaderboard & Cloud Save */}
      {loadingState.ready &&
        !splashActive &&
        settings.platformChosen &&
        inMainMenu &&
        liveOpsOpen &&
        !subModal &&
        !lanOpen &&
        !hudEditorOpen &&
        !redeemOpen && (
          <LiveOpsModal
            isEn={settings.language === 'en'}
            isOnline={isOnline}
            liveOps={liveOps}
            numericId={numericId}
            playerName={settings.playerName || 'بطل الساحة'}
            coins={settings.coins}
            level={accountProfile.level}
            quickMatch={quickMatchState}
            onStartQuickMatch={handleStartQuickMatch}
            onCancelQuickMatch={handleCancelQuickMatch}
            onClaimDailyLogin={handleClaimDailyLogin}
            onClaimQuest={handleClaimQuest}
            leaderboardRows={leaderboardRows}
            leaderboardLoading={leaderboardLoading}
            onRefreshLeaderboard={() => void refreshLeaderboard()}
            cloudUser={cloudUser}
            cloudSynced={cloudSynced}
            cloudBusy={cloudBusy}
            cloudError={cloudError}
            cloudSaveBusy={cloudSaveBusy}
            cloudSaveStatus={cloudSaveStatus}
            lastCloudSaveAt={lastCloudSaveAt}
            onSignInCloud={() => void handleSignInCloud()}
            onSignOutCloud={() => void handleSignOutCloud()}
            onClearCloudError={() => setCloudError(null)}
            onManualCloudSave={() => void pushCloudSave(undefined, false)}
            onManualCloudRestore={() => void restoreCloudSave(false)}
            initialTab={liveOpsInitialTab}
            onClose={() => setLiveOpsOpen(false)}
          />
        )}

      {/* Dedicated Ranked Arena & Top 100 Leaderboard */}
      {loadingState.ready &&
        !splashActive &&
        settings.platformChosen &&
        inMainMenu &&
        rankedOpen &&
        !subModal &&
        !lanOpen &&
        !hudEditorOpen &&
        !redeemOpen && (
          <RankedScreen
            isEn={settings.language === 'en'}
            isOnline={isOnline}
            liveOps={liveOps}
            numericId={numericId}
            playerName={settings.playerName || 'بطل الساحة'}
            level={accountProfile.level}
            quickMatch={quickMatchState}
            leaderboardRows={leaderboardRows}
            leaderboardLoading={leaderboardLoading}
            onStartQuickMatch={handleStartQuickMatch}
            onCancelQuickMatch={handleCancelQuickMatch}
            onRefreshLeaderboard={() => void refreshLeaderboard()}
            onClaimSeasonReward={handleClaimSeasonReward}
            onClose={() => setRankedOpen(false)}
          />
        )}

      {/* Dedicated Player Profile Screen */}
      {loadingState.ready &&
        !splashActive &&
        settings.platformChosen &&
        inMainMenu &&
        profileOpen &&
        !subModal &&
        !lanOpen &&
        !hudEditorOpen &&
        !redeemOpen && (
          <ProfileScreen
            isEn={settings.language === 'en'}
            playerName={settings.playerName || 'بطل الساحة'}
            numericId={numericId}
            accountProfile={accountProfile}
            liveOps={liveOps}
            coins={settings.coins}
            unlockedCarsCount={settings.unlockedCars.length}
            totalCarsCount={CAR_CATALOG.length}
            onUpdatePlayerName={(newName) => handleChangePlayerName(newName)}
            onOpenRanked={() => {
              setProfileOpen(false);
              void refreshLeaderboard();
              setRankedOpen(true);
            }}
            onClose={() => setProfileOpen(false)}
          />
        )}

      {/* Incoming Lobby Invite Banner (when Friends Drawer is closed in Main Menu) */}
      {loadingState.ready &&
        !splashActive &&
        settings.platformChosen &&
        inMainMenu &&
        !friendsOpen &&
        !subModal &&
        !lanOpen &&
        !hudEditorOpen &&
        !redeemOpen &&
        lobbyInvites.length > 0 && (
          <div className="fixed top-14 left-1/2 hud-scale-tc z-40 w-[min(calc(var(--vp-w,100dvw)-1rem),28rem)] rounded-2xl bg-[#0a1324] border border-sky-400/55 shadow-[0_14px_38px_rgba(2,6,23,0.85)] p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-black text-sky-300">
                {settings.language === 'en' ? 'Lobby Invite Received!' : 'دعوة جديدة للوبي!'}
              </div>
              <div className="text-xs font-bold text-white truncate">
                {lobbyInvites[0].fromName}{' '}
                <span className="font-mono-nums text-slate-400">({lobbyInvites[0].fromId})</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleAcceptInvite(lobbyInvites[0])}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                {settings.language === 'en' ? 'Join' : 'دخول'}
              </button>
              <button
                type="button"
                onClick={() => void handleDeclineInvite(lobbyInvites[0].inviteId)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                {settings.language === 'en' ? 'Ignore' : 'رفض'}
              </button>
            </div>
          </div>
        )}

      {/* In-Room Live Friend Signal & Kick Toast */}
      {roomSocialToast && (
        <div
          className={`fixed top-4 left-1/2 hud-scale-tc z-[95] w-[min(calc(var(--vp-w,100dvw)-1rem),28rem)] rounded-2xl bg-[#0a1426]/95 border shadow-[0_14px_38px_rgba(2,6,23,0.88)] p-3 flex items-center justify-between gap-3 ${
            roomSocialToast.kind === 'kicked' || roomSocialToast.kind === 'invite_declined'
              ? 'border-rose-400/75 bg-[#200912]/96'
              : 'border-emerald-400/60'
          }`}
        >
          <div className="min-w-0">
            <div
              className={`text-xs font-black ${
                roomSocialToast.kind === 'kicked' || roomSocialToast.kind === 'invite_declined'
                  ? 'text-rose-300'
                  : 'text-emerald-300'
              }`}
            >
              {roomSocialToast.kind === 'kicked'
                ? settings.language === 'en'
                  ? 'You were kicked'
                  : 'تم طردك'
                : roomSocialToast.kind === 'invite_declined'
                  ? settings.language === 'en'
                    ? 'Invite Declined'
                    : 'تم رفض الدعوة'
                  : roomSocialToast.kind === 'accept'
                    ? settings.language === 'en'
                      ? 'Friend Request Accepted!'
                      : 'تم قبول الصداقة!'
                    : settings.language === 'en'
                      ? 'Friend Request in Room'
                      : 'طلب صداقة داخل الغرفة'}
            </div>
            <div className="text-xs font-bold text-white truncate">
              {roomSocialToast.fromName}
              {roomSocialToast.fromId ? (
                <>
                  {' '}
                  <span dir="ltr" className="font-mono-nums text-slate-400">
                    ({roomSocialToast.fromId})
                  </span>
                </>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {roomSocialToast.kind === 'request' && !friendIdsSet.has(roomSocialToast.fromId) && (
              <button
                type="button"
                onClick={() => {
                  const sid = roomSocialToast.fromId;
                  setRoomSocialToast(null);
                  void handleAcceptFriendRequest(sid);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                {settings.language === 'en' ? 'Accept' : 'قبول'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setRoomSocialToast(null)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
            >
              {settings.language === 'en' ? 'Dismiss' : 'إغلاق'}
            </button>
          </div>
        </div>
      )}

      {/* PUBG-Style Friends & 6-Digit ID Side Drawer */}
      {loadingState.ready &&
        !splashActive &&
        settings.platformChosen &&
        inMainMenu &&
        friendsOpen &&
        !subModal &&
        !lanOpen &&
        !hudEditorOpen &&
        !redeemOpen && (
          <FriendsDrawer
            isEn={settings.language === 'en'}
            isOnline={isOnline}
            serverSynced={serverSynced}
            cloudUser={cloudUser}
            cloudSynced={cloudSynced}
            cloudBusy={cloudBusy}
            cloudError={cloudError}
            cloudSaveBusy={cloudSaveBusy}
            cloudSaveStatus={cloudSaveStatus}
            lastCloudSaveAt={lastCloudSaveAt}
            onClearCloudError={() => setCloudError(null)}
            onSignInCloud={handleSignInCloud}
            onSignOutCloud={handleSignOutCloud}
            onManualCloudSave={() => void pushCloudSave(undefined, false)}
            onManualCloudRestore={() => void restoreCloudSave(false)}
            numericId={numericId}
            friends={friends}
            requests={friendRequests}
            outgoingRequests={outgoingRequests}
            onlinePlayers={onlineServerPlayers}
            onlinePlayersBusy={onlinePlayersBusy}
            friendsRefreshing={friendsRefreshing}
            onRefreshFriendsState={handleRefreshFriendsState}
            onRefreshOnlinePlayers={refreshOnlineServerPlayers}
            invites={lobbyInvites}
            invitingFriendIds={invitingFriendIdsSet}
            lobbyMemberIds={lobbyMemberIdsSet}
            lobbyMemberCount={lobbyMembers.length}
            inLobbyWithPartner={lobbyMembers.length > 0 || Boolean(lobbyPartner)}
            onSendFriendRequest={handleSendFriendRequest}
            onAcceptRequest={handleAcceptFriendRequest}
            onDeclineRequest={handleDeclineFriendRequest}
            onCancelRequest={handleCancelFriendRequest}
            onRemoveFriend={handleRemoveFriend}
            onInviteFriend={handleInviteFriend}
            onInviteById={handleInviteById}
            onAcceptInvite={handleAcceptInvite}
            onDeclineInvite={handleDeclineInvite}
            onCancelInvite={handleCancelLobbyInvite}
            onOpenHotspotQr={() => {
              setCloudError(null);
              setFriendsOpen(false);
              setLanError(null);
              setLanOpen(true);
              if (tourStateRef.current.active && tourStateRef.current.step.startsWith('p3_')) {
                updateTourState((prev) => ({ ...prev, step: 'p3_offline_qr', active: true }));
              }
            }}
            lockBackdropClose={tourState.active && tourState.step.startsWith('p3_')}
            onClose={() => {
              setCloudError(null);
              setFriendsOpen(false);
              if (tourStateRef.current.active && tourStateRef.current.step.startsWith('p3_')) {
                handleRequestSkipTutorialConfirm();
              }
            }}
          />
        )}


      {/* Pause Overlay */}
      {!inMainMenu && paused && !subModal && !hudEditorOpen && !teamSelectOpen && matchState.phase !== 'ended' && (
        <PauseModal
          isLanMatch={matchState.isLanMatch}
          isHost={!matchState.isLanMatch || matchState.lanRole === 'host'}
          hostPaused={Boolean(matchState.hostPaused)}
          hasRemotePlayers={matchState.lanHasRemotePlayers}
          canRestart={!matchState.isLanMatch || matchState.lanRole === 'host'}
          settings={settings}
          lang={settings.language}
          onUpdateSettings={updateSettings}
          onOpenTeamSelect={() => {
            setPaused(false);
            if (!(matchStateRef.current.lanRole === 'guest' && matchStateRef.current.hostPaused)) {
              audioRef.current?.setLoopsMuted(replayActiveRef.current);
            }
            controllerRef.current?.setPaused(false);
            setLanTeamError(null);
            setTeamSelectOpen(true);
          }}
          onResume={() => {
            setPaused(false);
            if (!(matchStateRef.current.lanRole === 'guest' && matchStateRef.current.hostPaused)) {
              audioRef.current?.setLoopsMuted(replayActiveRef.current);
            }
            controllerRef.current?.setPaused(false);
          }}
          onRestart={() => handleStartMatch()}
          onOpenSubModal={(m) => {
            if (m === 'settings') setSettingsInitialTab('general');
            setSubModal(m);
          }}
          onOpenMenusGuide={handleOpenRegularGuide}
          onToggleFullscreen={handleToggleFullscreen}
          onReturnToMenu={handleReturnToMenu}
        />
      )}

      {/* SFG2-Style LAN Team Selection Overlay (Blue / Orange / Spectate) */}
      {!inMainMenu && matchState.isLanMatch && teamSelectOpen && lanRoomInfo && (
        <TeamSelectModal
          lang={settings.language}
          room={lanRoomInfo}
          slots={lanSlots}
          myClientId={lanMyClientId}
          mySocialId={numericId}
          friendIds={friendIdsSet}
          outgoingRequestIds={outgoingRequestIdsSet}
          incomingRequestIds={incomingRequestIdsSet}
          onAddRoomFriend={(sid, name) => handleSendFriendRequest(sid, name)}
          onAcceptRoomFriend={handleAcceptFriendRequest}
          mySlot={lanMySlot}
          errorMsg={lanTeamError}
          onSelectTeam={handleSelectLanTeam}
          onClose={() => {
            setLanTeamError(null);
            setTeamSelectOpen(false);
          }}
          onLeaveRoom={handleReturnToMenu}
        />
      )}

      {/* Garage / Controls / Settings Sub-Modals */}
      {subModal === 'garage' && (
        <GarageModal
          coins={settings.coins}
          playerLevel={accountProfile.level}
          unlockedCars={settings.unlockedCars}
          unlockedParts={settings.unlockedParts}
          unlockedExclusives={accountProfile.unlockedExclusives}
          p1Custom={settings.p1Custom}
          p2Custom={settings.p2Custom}
          p1DecalsByCar={settings.p1DecalsByCar}
          p2DecalsByCar={settings.p2DecalsByCar}
          isLanMatch={matchState.isLanMatch || lanRoomInfo !== null || lanOpen}
          lanTeam={myLanTeam}
          inActiveMatch={!inMainMenu}
          savedSkyName={accountProfile.customSkyName ?? ''}
          lang={settings.language}
          quality={settings.quality}
          paused={redeemOpen || skipTutorialConfirmOpen}
          onChangeCustom={handleChangeCustomization}
          onBuyCar={handleBuyCar}
          onBuyPart={handleBuyPart}
          onOpenRedeem={handleOpenRedeemModal}
          forcedSection={tourGarageSection}
          onSectionChange={handleGarageSectionChange}
          lockCloseForTour={tourState.active && tourState.mandatory}
          tourActiveStep={tourState.active ? tourState.step : undefined}
          onSkipTour={tourState.active ? handleRequestSkipTutorialConfirm : undefined}
          onClose={handleCloseGarage}
        />
      )}
      {subModal === 'controls' && (
        <ControlsModal
          p1Bindings={settings.p1Bindings}
          p2Bindings={settings.p2Bindings}
          p1GamepadBindings={settings.p1GamepadBindings}
          p2GamepadBindings={settings.p2GamepadBindings}
          lang={settings.language}
          onChangeBindings={handleChangeBindings}
          onChangeGamepadBindings={handleChangeGamepadBindings}
          onClose={() => setSubModal(null)}
        />
      )}
      {subModal === 'settings' && (
        <SettingsModal
          settings={settings}
          inActiveMatch={!inMainMenu}
          initialTab={settingsInitialTab}
          playerId={numericId}
          sessionToken={socialRef.current?.getSessionToken() ?? null}
          onUpdateSettings={updateSettings}
          onChangePlayerName={handleChangePlayerName}
          onOpenHudEditor={() => setHudEditorOpen(true)}
          onOpenControls={() => setSubModal('controls')}
          onOpenGuidedTour={handleStartGuidedTourReplay}
          onOpenMenusGuide={handleOpenRegularGuide}
          onToggleFullscreen={handleToggleFullscreen}
          onClose={() => setSubModal(null)}
        />
      )}

      {/* Mandatory First-Time Player Name Setup (shown right at game start after platform choice) */}
      {loadingState.ready &&
        !splashActive &&
        settings.platformChosen &&
        inMainMenu &&
        !onboardingInfo &&
        !settings.nameChosen && (
          <PlayerNameModal
            isEn={settings.language === 'en'}
            numericId={numericId}
            initialName={settings.playerName}
            onConfirmName={handleFirstTimeNameConfirm}
          />
        )}

      {/* Mobile HUD Layout Editor Modal (never rendered in Windows/PC mode) */}
      {hudEditorOpen && settings.devicePlatform === 'mobile' && (
        <MobileHudEditorModal
          lang={settings.language}
          config={settings.mobileHud}
          isCssLandscape={isCssLandscape}
          onSave={handleSaveMobileHud}
          onClose={() => setHudEditorOpen(false)}
        />
      )}

      {/* LAN / Wi-Fi / Hotspot Multiplayer Browser (SFG2 Flow) */}
      {lanOpen && !splashActive && settings.platformChosen && lanClientRef.current && (
        <LanMultiplayerModal
          settings={settings}
          onUpdateSettings={updateSettings}
          client={lanClientRef.current}
          connected={lanConnected}
          pingMs={lanPingMs}
          endpointLabel={lanEndpointLabel}
          lanUrls={lanUrls}
          rooms={lanRooms}
          createdRoom={hostCreatedRoom}
          joinedRoom={
            activeLobbyRef.current?.role === 'guest' && lanRoomInfo?.status === 'waiting'
              ? lanRoomInfo
              : null
          }
          initialCode={invitePrefill?.code}
          initialHostIp={invitePrefill?.hostIp}
          errorMsg={lanError}
          onClearError={() => setLanError(null)}
          onCancelCreatedRoom={handleLeaveLobby}
          onLeaveJoinedRoom={handleLeaveLobby}
          onOpenGarage={() => setSubModal('garage')}
          mySocialId={numericId}
          friendIds={friendIdsSet}
          outgoingRequestIds={outgoingRequestIdsSet}
          incomingRequestIds={incomingRequestIdsSet}
          onAddRoomFriend={(sid, name) => handleSendFriendRequest(sid, name)}
          onAcceptRoomFriend={handleAcceptFriendRequest}
          onServerEndpointChanged={() => {
            socialRef.current?.reconnectServer();
          }}
          tourActiveStep={tourState.active ? tourState.step : undefined}
          onClose={() => {
            const hasLiveSquadPartner =
              (lobbyMembersRef.current.length > 0 || Boolean(lobbyPartnerRef.current)) &&
              Boolean(lanClientRef.current?.isConnected());
            if (
              !hasLiveSquadPartner &&
              !matchStateRef.current.isLanMatch &&
              (activeLobbyRef.current ||
                hostCreatedRoom ||
                lanRoomInfo ||
                (lanClientRef.current && lanClientRef.current.getP2PMode() !== 'none'))
            ) {
              handleLeaveLobby();
            }
            setLanError(null);
            setInvitePrefill(null);
            setLanOpen(false);
            if (
              tourStateRef.current.active &&
              (tourStateRef.current.step === 'p3_offline_qr' ||
                tourStateRef.current.step === 'p3_offline_code')
            ) {
              handleAdvanceTour('p3_offline_code');
            }
          }}
        />
      )}

      {/* Live Scoreboard Overlay (Tab) */}
      {!inMainMenu && scoreboardOpen && matchState.phase !== 'ended' && (
        <ScoreboardModal
          lang={settings.language}
          matchState={matchState}
          stats={matchStats}
          onClose={() => setScoreboardOpen(false)}
        />
      )}

      {/* Post-Match Rocket League Winner's Circle Banner (Bottom-Left) + Scoreboard Action (Bottom-Right) */}
      {!inMainMenu && matchState.phase === 'ended' && podiumBannerVisible && !podiumScoreboardVisible && (() => {
        const blueWon = (matchState.winner ?? (matchState.blueScore >= matchState.orangeScore ? 'blue' : 'orange')) === 'blue';
        const winPlayers = (matchStats.players ?? []).filter((p) => p.team === (blueWon ? 'blue' : 'orange'));
        const mvpPlayer =
          winPlayers.length > 0
            ? [...winPlayers].sort((a, b) => b.points - a.points || b.goals - a.goals)[0]
            : null;
        return (
          <>
            {/* Bottom-Left Winner Banner (Blue or Orange) */}
            <div
              dir="ltr"
              className="fixed left-[max(0.75rem,env(safe-area-inset-left))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] hud-scale-bl z-30 pointer-events-none flex flex-col items-start gap-2 text-left animate-in fade-in slide-in-from-bottom-4 duration-500"
            >
              <div
                className={`px-4 sm:px-6 py-2 sm:py-2.5 rounded-2xl border-2 shadow-[0_14px_45px_rgba(0,0,0,0.65)] ${
                  blueWon
                    ? 'bg-gradient-to-r from-[#071f3a]/95 via-[#0c3562]/95 to-[#071f3a]/95 border-sky-400/90'
                    : 'bg-gradient-to-r from-[#3b1506]/95 via-[#6b2609]/95 to-[#3b1506]/95 border-orange-400/90'
                }`}
              >
                <div
                  dir={isEn ? 'ltr' : 'rtl'}
                  className={`font-black italic tracking-wider uppercase leading-none text-[clamp(1.15rem,3.8vw,2.1rem)] drop-shadow-[0_3px_12px_rgba(0,0,0,0.85)] ${
                    blueWon ? 'text-sky-200' : 'text-orange-200'
                  }`}
                >
                  {blueWon
                    ? isEn ? 'BLUE WINS' : 'فوز الفريق الأزرق'
                    : isEn ? 'ORANGE WINS' : 'فوز الفريق البرتقالي'}
                </div>
                <div className="mt-1 flex items-center gap-2.5 text-[clamp(0.85rem,2.2vw,1.1rem)] font-black font-mono-nums text-white">
                  <span className="text-sky-300">{matchState.blueScore}</span>
                  <span className="text-white/40">—</span>
                  <span className="text-orange-300">{matchState.orangeScore}</span>
                </div>
              </div>

              {mvpPlayer && (
                <div
                  dir={isEn ? 'ltr' : 'rtl'}
                  className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#0f172a]/90 border border-amber-400/75 shadow-[0_0_20px_rgba(250,204,21,0.35)]"
                >
                  <span className="text-amber-300 text-xs sm:text-sm font-black tracking-wide">
                    ★ MVP
                  </span>
                  <span className="text-white text-xs sm:text-sm font-black truncate max-w-[170px]">
                    {mvpPlayer.name}
                  </span>
                  <span className="text-amber-200/90 text-[11px] font-mono-nums font-bold">
                    {mvpPlayer.points} {isEn ? 'PTS' : 'نقطة'}
                  </span>
                </div>
              )}
            </div>

            {/* Bottom-Right Action to open scoreboard early */}
            <div className="fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] hud-scale-br z-30 pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPodiumScoreboardVisible(true)}
                className="px-4 py-2 rounded-xl bg-[#09111f]/95 hover:bg-[#11203a] border border-white/25 text-white text-xs sm:text-sm font-black shadow-xl cursor-pointer"
              >
                {isEn ? 'View Scoreboard' : 'عرض لوحة النتائج'}
              </button>
            </div>
          </>
        );
      })()}

      {!inMainMenu && matchState.phase === 'ended' && podiumScoreboardVisible && (
        <MatchOverStatsModal
          matchState={matchState}
          stats={matchStats}
          coinsEarned={matchCoinsEarned}
          xpReport={matchXpReport}
          rankedReport={matchRankedReport}
          myTeam={myLanTeam}
          rematchStatus={{
            count: rematchVotes.readyIds.length,
            total: rematchVotes.totalHumans,
            voted: Boolean(lanMyClientId && rematchVotes.readyIds.includes(lanMyClientId)),
          }}
          lang={settings.language}
          onViewPodium={() => setPodiumScoreboardVisible(false)}
          onVoteRematch={() => {
            activeMatchIsRankedRef.current = lastQuickMatchOnlineRankedRef.current;
            lanClientRef.current?.sendRematchVote();
          }}
          onRematch={(dur) => {
            handleStartMatch(dur);
          }}
          onReturnToMenu={handleReturnToMenu}
        />
      )}

      {/* Offline VIP Redeem Code Modal & In-App Confirmation Dialog */}
      {redeemOpen && (
        <RedeemModal
          lang={settings.language}
          quality={settings.quality}
          playerId={playerId}
          unlockedExclusives={accountProfile.unlockedExclusives}
          unlockedCars={settings.unlockedCars}
          unlockedExplosions={settings.unlockedParts.goalExplosions}
          onCodeSuccess={() => {
            // In-app RedeemAlertModal is triggered via onCodeRedeemed listener
          }}
          onClose={() => {
            setRedeemAlert(null);
            setRedeemOpen(false);
          }}
        />
      )}

      <RedeemAlertModal
        lang={settings.language}
        alertInfo={redeemAlert}
        onClose={() => setRedeemAlert(null)}
      />

      {/* Regular Menus Quick Reference Sheet */}
      {regularGuideOpen && (
        <RegularMenusGuideModal
          isEn={settings.language === 'en'}
          inActiveMatch={!inMainMenu}
          isFirstTimeIntro={regularGuideIntroMode}
          tourState={tourState}
          coins={settings.coins}
          onClose={handleCloseRegularGuide}
          onStartMenusSpotlight={handleStartMenusSpotlight}
          onStartProgressiveTour={handleStartGuidedTourReplay}
          onResetProgressiveTour={handleResetProgressiveTour}
          onStartInteractiveTraining={handleStartOnboarding}
          onQuickOpen={(target) => {
            if (target === 'setup' && inMainMenu) {
              setSubModal(null);
              setFriendsOpen(false);
              setLanOpen(false);
              setMenuMatchSetupOpen(true);
            } else if (target === 'friends' && inMainMenu) {
              setSubModal(null);
              setLanOpen(false);
              setFriendsOpen(true);
            } else if (target === 'lan' && inMainMenu) {
              setSubModal(null);
              setFriendsOpen(false);
              setLanError(null);
              setLanOpen(true);
            } else if (target === 'garage' || target === 'settings' || target === 'controls') {
              setSubModal(target);
            }
          }}
        />
      )}

      {/* Interactive Spotlight Overlay: Menus Guide (Guide 1) OR 3-Phase Progression Tour (Guide 2) */}
      {(Boolean(menusTourStep) || tourState.active) &&
        !regularGuideOpen &&
        loadingState.ready &&
        !splashActive &&
        forceUpdateState.checked &&
        !forceUpdateState.required &&
        settings.platformChosen &&
        settings.nameChosen &&
        inMainMenu &&
        !redeemOpen &&
        !hudEditorOpen &&
        !onboardingInfo && (
          <GuidedTourOverlay
            isEn={settings.language === 'en'}
            tourState={tourState}
            menusTourStep={menusTourStep}
            hasAffordableUnownedCar={Boolean(cheapestAffordableUnownedCar)}
            cheapestCarName={cheapestAffordableUnownedCar?.name}
            cheapestCarPrice={cheapestAffordableUnownedCar?.price}
            garageEditedBadge={tourGarageEdited}
            skipConfirmOpen={skipTutorialConfirmOpen}
            onPrimaryAction={handleAdvanceTour}
            onPrevStep={handlePrevTourStep}
            onJumpToPhase={handleJumpToTourPhase}
            onMenusTourNext={handleMenusTourNext}
            onMenusTourPrev={handleMenusTourPrev}
            onOpenRegularGuide={handleOpenRegularReferenceSheet}
            onStartProgressiveTour={handleStartGuidedTourReplay}
            onRequestSkipConfirm={handleRequestSkipTutorialConfirm}
            onStartInteractiveTraining={handleStartTrainingFromTour}
          />
        )}

      {/* Confirm Skip Entire Tutorial Dialog (available across every tutorial stage) */}
      {skipTutorialConfirmOpen && (
        <SkipTutorialConfirmModal
          isEn={settings.language === 'en'}
          onConfirmSkip={handleConfirmSkipEntireTutorial}
          onContinueTutorial={handleContinueTutorialFromConfirm}
        />
      )}

      {/* In-App Exit Game Confirmation Modal (Main Menu Back / Escape) */}
      {exitGameConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={settings.language === 'en' ? 'Exit Game' : 'إغلاق اللعبة'}
          className="fixed inset-0 z-[190] flex items-center justify-center bg-[#020617]/82 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0b1324] p-5 text-center shadow-[0_24px_60px_rgba(0,0,0,0.92)]">
            <h2 className="text-base sm:text-lg font-black text-white mb-1.5">
              {settings.language === 'en' ? 'Exit Game?' : 'هل تريد إغلاق اللعبة؟'}
            </h2>
            <p className="text-xs font-semibold text-slate-400 mb-5">
              {settings.language === 'en'
                ? 'Your progress and settings are saved automatically.'
                : 'تم حفظ تقدمك وإعداداتك تلقائياً.'}
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setExitGameConfirmOpen(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-black cursor-pointer"
              >
                {settings.language === 'en' ? 'Stay' : 'إلغاء'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitGameConfirmOpen(false);
                  const capApp = (
                    window as unknown as {
                      Capacitor?: { Plugins?: { App?: { exitApp?: () => void } } };
                    }
                  ).Capacitor?.Plugins?.App;
                  if (typeof capApp?.exitApp === 'function') {
                    capApp.exitApp();
                  } else {
                    try {
                      window.close();
                    } catch {
                      // Browser may restrict window.close()
                    }
                    showBackToast(
                      settings.language === 'en'
                        ? 'You can safely close this browser tab.'
                        : 'يمكنك إغلاق نافذة المتصفح بأمان.'
                    );
                  }
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-black shadow-lg cursor-pointer"
              >
                {settings.language === 'en' ? 'Exit' : 'خروج'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Back Button Confirmation / Mandatory Tour Toast */}
      {backPromptToast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-[185] px-4 py-2 rounded-full bg-[#091224]/95 border border-amber-400/65 text-amber-100 text-xs sm:text-sm font-black shadow-[0_12px_32px_rgba(0,0,0,0.85)] whitespace-nowrap"
        >
          {backPromptToast}
        </div>
      )}

      {/* Distinct Floating Push / Offline Notification Banner (hidden during active matches) */}
      {loadingState.ready && inMainMenu && !splashActive && !onboardingInfo && bannerQueue.length > 0 && (
        <NotificationBanner
          notification={bannerQueue[0]}
          queuedCount={Math.max(0, bannerQueue.length - 1)}
          isEn={settings.language === 'en'}
          onOpenAction={(notif) => {
            dismissActiveBanner();
            handleNavigateNotificationRoute(notif.route);
          }}
          onDismiss={dismissActiveBanner}
        />
      )}

      {/* Asset Loading Screen */}
      <LoadingOverlay
        loading={loadingState}
        onFinished={() => setLoadingOverlayDone(true)}
      />

      {/* Mandatory Force Update Popup (Blocks Game Entry Completely) */}
      {forceUpdateState.required && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="تحديث إجباري"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-[#030712]/96 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/70 bg-[#0b1324] p-6 text-center shadow-[0_24px_70px_rgba(0,0,0,0.92)]">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 border border-amber-400/50 text-amber-300 text-2xl font-black">
              !
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white mb-2">
              يتوفر تحديث جديد مهم للعبة! يرجى التحديث الآن للمتابعة
            </h2>
            <p className="text-xs font-bold text-slate-400 mb-6" dir="ltr">
              v{CURRENT_APP_VERSION} → v{forceUpdateState.latestVersion}
            </p>
            <a
              href={forceUpdateState.updateUrl || OFFICIAL_HOSTED_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-base font-black shadow-[0_10px_28px_rgba(245,158,11,0.4)] transition-transform active:scale-[0.98]"
            >
              تحديث الآن
            </a>
          </div>
        </div>
      )}

      {/* WebGL Context Lost / Init Error Fallback */}
      {(contextLost || initError) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d14]/95 p-6 text-center">
          <div className="max-w-md rounded-xl border border-white/15 bg-[#111827] p-6">
            <h2 className="text-lg font-bold text-white mb-2">
              {isEn ? 'Unable to start 3D view' : 'تعذّر تشغيل العرض ثلاثي الأبعاد'}
            </h2>
            <p className="text-sm text-slate-300 mb-3 leading-relaxed">
              {initError
                ? isEn
                  ? 'Failed to initialize WebGL in this tab (often due to browser graphics limits or disabled hardware acceleration).'
                  : 'تعذّر تهيئة محرك WebGL في هذا التبويب (غالباً بسبب امتلاء سياقات الرسوميات بالمتصفح أو إيقاف تسريع الأجهزة في Chrome).'
                : isEn
                  ? 'Graphics context was temporarily lost. Try retrying or reloading the page.'
                  : 'توقف سياق الرسوميات مؤقتاً في المتصفح. جرّب إعادة المحاولة أو تحديث الصفحة.'}
            </p>
            {initError && (
              <div
                dir="ltr"
                className="mb-4 rounded-lg border border-white/10 bg-[#070b13] px-3 py-2 text-[11px] font-mono text-rose-300/90 break-words"
              >
                {initError}
              </div>
            )}
            <div className="flex items-center justify-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setInitError(null);
                  setContextLost(false);
                  setMountAttempt((v) => v + 1);
                }}
                className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                {isEn ? 'Retry' : 'إعادة المحاولة'}
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                {isEn ? 'Reload Page' : 'إعادة تحميل الصفحة'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
