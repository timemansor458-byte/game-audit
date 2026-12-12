import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Flame,
  Gift,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import type { MatchSizeId } from '../stadium/types';
import { EmailAccountPanel } from './EmailAccountPanel';
import {
  DAILY_LOGIN_REWARDS,
  canClaimDailyLoginReward,
  getNextLoginStreakDay,
  getRankTierInfo,
  type LiveOpsState,
} from '../stadium/liveOps';

import { RankBadge } from './RankBadge';
import type { RankTierId } from '../stadium/rankedSystem';

export interface UnifiedLeaderboardRow {
  numericId: string;
  name: string;
  mmr: number;
  peakMmr?: number;
  rankTier?: RankTierId;
  division?: string;
  wins: number;
  losses: number;
  mvps?: number;
  winStreak?: number;
  bestWinStreak?: number;
  level: number;
  source?: 'cloud' | 'server';
}

export interface QuickMatchUiState {
  searching: boolean;
  queueSize: number;
  matchSize: MatchSizeId;
  ranked: boolean;
  elapsedSec?: number;
  windowMmr?: number;
  neededPlayers?: number;
  timedOut?: boolean;
  foundNotice?: string | null;
}

interface LiveOpsModalProps {
  isEn: boolean;
  isOnline: boolean;
  liveOps: LiveOpsState;
  numericId: string;
  playerName: string;
  coins: number;
  level: number;
  quickMatch: QuickMatchUiState;
  onStartQuickMatch: (opts: { matchSize: MatchSizeId; ranked: boolean }) => void;
  onCancelQuickMatch: () => void;
  onClaimDailyLogin: () => void;
  onClaimQuest: (questId: string) => void;
  leaderboardRows: UnifiedLeaderboardRow[];
  leaderboardLoading: boolean;
  onRefreshLeaderboard: () => void;
  cloudUser: { uid: string; email?: string | null; displayName?: string | null } | null;
  cloudSynced: boolean;
  cloudBusy?: boolean;
  cloudError?: string | null;
  cloudSaveBusy: boolean;
  cloudSaveStatus: string | null;
  lastCloudSaveAt: number | null;
  onSignInCloud: () => void;
  onSignOutCloud?: () => void;
  onClearCloudError?: () => void;
  onManualCloudSave: () => void;
  onManualCloudRestore: () => void;
  initialTab?: 'play' | 'quests' | 'ranks';
  onClose: () => void;
}

export const LiveOpsModal: React.FC<LiveOpsModalProps> = ({
  isEn,
  isOnline,
  liveOps,
  numericId,
  playerName,
  coins,
  level,
  quickMatch,
  onStartQuickMatch,
  onCancelQuickMatch,
  onClaimDailyLogin,
  onClaimQuest,
  leaderboardRows,
  leaderboardLoading,
  onRefreshLeaderboard,
  cloudUser,
  cloudSynced,
  cloudBusy = false,
  cloudError = null,
  cloudSaveBusy,
  cloudSaveStatus,
  lastCloudSaveAt,
  onSignInCloud,
  onSignOutCloud,
  onClearCloudError,
  onManualCloudSave,
  onManualCloudRestore,
  initialTab = 'play',
  onClose,
}) => {
  const [tab, setTab] = useState<'play' | 'quests' | 'ranks'>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [selectedMode, setSelectedMode] = useState<MatchSizeId>(quickMatch.matchSize || '1v1');
  const [selectedRanked, setSelectedRanked] = useState<boolean>(quickMatch.ranked);

  const tier = getRankTierInfo(liveOps.ranked.mmr);
  const loginReady = canClaimDailyLoginReward(liveOps);
  const nextStreakDay = getNextLoginStreakDay(liveOps);
  const questsClaimable = liveOps.quests.filter((q) => !q.claimed && q.progress >= q.target).length;
  const totalBadge = questsClaimable + (loginReady ? 1 : 0);

  const totalGames = liveOps.ranked.wins + liveOps.ranked.losses;
  const winRate = totalGames > 0 ? Math.round((liveOps.ranked.wins / totalGames) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/88 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      dir={isEn ? 'ltr' : 'rtl'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[calc(var(--vp-h,100dvh)-0.75rem)] flex flex-col rounded-2xl bg-[#080f1c] border border-white/15 shadow-2xl shadow-black/70 overflow-hidden text-slate-100">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-5 py-3 border-b border-white/10 bg-gradient-to-l from-[#0f1d35] via-[#0b1528] to-[#080f1c]">
          <div className="flex items-center gap-3">
            <RankBadge tierId={tier.id} size="sm" showGlow />
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2">
                <span>{isEn ? 'Competitive Hub & Rewards' : 'الساحة التنافسية والمكافآت'}</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
                  S{liveOps.ranked.season}
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                {isEn
                  ? `${playerName} · ID ${numericId} · LV.${level}`
                  : `${playerName} · معرف ${numericId} · مستوى ${level}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer transition-colors"
            aria-label={isEn ? 'Close' : 'إغلاق'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-2 bg-[#060b14] border-b border-white/10">
          <button
            type="button"
            data-gp-tab="1"
            data-gp-active={tab === 'play' ? '1' : '0'}
            onClick={() => setTab('play')}
            className={`min-w-0 py-2 px-1.5 sm:px-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition-all ${
              tab === 'play'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Swords className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isEn ? 'Quick Play' : 'البحث السريع'}</span>
            {quickMatch.searching && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            )}
          </button>

          <button
            type="button"
            data-gp-tab="1"
            data-gp-active={tab === 'quests' ? '1' : '0'}
            onClick={() => setTab('quests')}
            className={`min-w-0 py-2 px-1.5 sm:px-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition-all ${
              tab === 'quests'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Gift className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isEn ? 'Daily Quests' : 'المهام اليومية'}</span>
            {totalBadge > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] leading-none font-black shrink-0">
                {totalBadge}
              </span>
            )}
          </button>

          <button
            type="button"
            data-gp-tab="1"
            data-gp-active={tab === 'ranks' ? '1' : '0'}
            onClick={() => {
              setTab('ranks');
              onRefreshLeaderboard();
            }}
            className={`min-w-0 py-2 px-1.5 sm:px-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition-all ${
              tab === 'ranks'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isEn ? 'Ranks & Cloud' : 'المتصدرين والسحابة'}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {tab === 'play' && (
            <>
              {/* Current Rank Card */}
              <div className={`rounded-2xl p-4 border ${tier.bgClass} ${tier.borderClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <RankBadge tierId={tier.id} size="md" showGlow />
                    <div>
                      <div className="text-[11px] font-bold text-slate-300/80">
                        {isEn ? 'Current Rank Tier' : 'التصنيف الحالي'}
                      </div>
                      <div className="text-xl font-black flex items-center gap-2" style={{ color: tier.color }}>
                        <span>{isEn ? tier.nameEn : tier.nameAr}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded bg-black/35 text-white border border-white/15">
                          {tier.division}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="text-2xl font-black font-mono text-white">{liveOps.ranked.mmr}</div>
                    <div className="text-[11px] text-slate-300/80">
                      MMR · {isEn ? `Peak ${liveOps.ranked.peakMmr}` : `أعلى ${liveOps.ranked.peakMmr}`}
                    </div>
                  </div>
                </div>

                {/* Progress bar to next tier */}
                <div className="mt-3">
                  <div className="h-2 rounded-full bg-black/40 overflow-hidden border border-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(4, tier.progressPct)}%`,
                        backgroundColor: tier.color,
                      }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-300/85">
                    <span>
                      {isEn
                        ? `${liveOps.ranked.wins}W / ${liveOps.ranked.losses}L (${winRate}%)`
                        : `${liveOps.ranked.wins} فوز · ${liveOps.ranked.losses} خسارة (${winRate}%)`}
                    </span>
                    <span className="flex items-center gap-1">
                      {liveOps.ranked.winStreak > 0 && (
                        <>
                          <Flame className="w-3.5 h-3.5 text-amber-400" />
                          <span className="text-amber-300 font-bold">
                            {isEn ? `${liveOps.ranked.winStreak} streak` : `سلسلة ${liveOps.ranked.winStreak}`}
                          </span>
                        </>
                      )}
                      {tier.nextMmr !== null && (
                        <span className="opacity-75 ms-2">
                          {isEn ? `Next: ${tier.nextMmr}` : `الرتبة التالية: ${tier.nextMmr}`}
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Matchmaking Controls */}
              <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={quickMatch.searching}
                    onClick={() => setSelectedRanked(false)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-black cursor-pointer transition-all disabled:opacity-60 ${
                      !selectedRanked
                        ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                        : 'bg-[#0b1426] border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div>{isEn ? 'Casual Quick Play' : 'لعب سريع عادي'}</div>
                    <div className="text-[10px] font-medium opacity-75 mt-0.5">
                      {isEn ? 'Light MMR · Real Players Only' : 'لاعبون حقيقيون فقط · تأثير خفيف'}
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={quickMatch.searching}
                    onClick={() => setSelectedRanked(true)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-black cursor-pointer transition-all disabled:opacity-60 ${
                      selectedRanked
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-[#0b1426] border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div>{isEn ? 'Ranked Competitive' : 'طور مصنّف Ranked'}</div>
                    <div className="text-[10px] font-medium opacity-75 mt-0.5">
                      {isEn ? 'SBMM Queue · Streak & MVP Bonus' : 'مطابقة مستوى حقيقية وبونص السلسلة'}
                    </div>
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {(['1v1', '2v2', '3v3', '4v4'] as MatchSizeId[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      disabled={quickMatch.searching}
                      onClick={() => setSelectedMode(sz)}
                      className={`py-2 rounded-xl border text-xs font-black font-mono cursor-pointer transition-all disabled:opacity-60 ${
                        selectedMode === sz
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                          : 'bg-[#0b1426] border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {sz.toUpperCase()}
                    </button>
                  ))}
                </div>

                {quickMatch.foundNotice && (
                  <div
                    className={`rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center gap-2 border ${
                      quickMatch.timedOut
                        ? 'bg-amber-500/15 border-amber-400/50 text-amber-100'
                        : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                    }`}
                  >
                    <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>{quickMatch.foundNotice}</span>
                  </div>
                )}

                {quickMatch.searching ? (
                  <div className="rounded-xl p-3.5 bg-sky-950/60 border border-sky-400/40 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Loader2 className="w-5 h-5 text-sky-300 animate-spin" />
                      <div>
                        <div className="text-xs font-black text-sky-100">
                          {isEn
                            ? `Searching Real Players (${quickMatch.ranked ? 'Ranked' : 'Casual'} ${quickMatch.matchSize.toUpperCase()})...`
                            : `جارٍ البحث عن لاعبين حقيقيين (${quickMatch.ranked ? 'مصنّف' : 'عادي'} ${quickMatch.matchSize.toUpperCase()})...`}
                        </div>
                        <div className="text-[11px] text-sky-300/85 font-mono-nums">
                          {isEn
                            ? `Queue: ${Math.max(1, quickMatch.queueSize)}/${quickMatch.neededPlayers ?? 2} · ${quickMatch.elapsedSec ?? 0}s · ±${quickMatch.windowMmr ?? 120} MMR`
                            : `قائمة الانتظار: ${Math.max(1, quickMatch.queueSize)}/${quickMatch.neededPlayers ?? 2} · ${quickMatch.elapsedSec ?? 0}ث · نطاق ±${quickMatch.windowMmr ?? 120} MMR`}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onCancelQuickMatch}
                      className="px-3.5 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 text-xs font-black cursor-pointer"
                    >
                      {isEn ? 'Cancel' : 'إلغاء البحث'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => onStartQuickMatch({ matchSize: selectedMode, ranked: selectedRanked })}
                    className="w-full py-3 rounded-xl bg-gradient-to-l from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-sky-900/40 transition-all"
                  >
                    <Search className="w-4 h-4" />
                    <span>
                      {!isOnline
                        ? isEn
                          ? 'Internet Required for Quick Match'
                          : 'يتطلب اتصالاً بالإنترنت للبحث السريع'
                        : isEn
                          ? `Find ${selectedRanked ? 'Ranked' : 'Casual'} ${selectedMode.toUpperCase()} Match`
                          : `ابحث عن مباراة ${selectedRanked ? 'مصنّفة' : 'سريعة'} (${selectedMode.toUpperCase()})`}
                    </span>
                  </button>
                )}
              </div>
            </>
          )}

          {tab === 'quests' && (
            <>
              {/* 7-Day Login Streak */}
              <div className="rounded-2xl p-4 bg-gradient-to-br from-amber-950/35 to-[#0b1426] border border-amber-400/30 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-amber-200 flex items-center gap-1.5">
                      <Gift className="w-4 h-4 text-amber-400" />
                      <span>{isEn ? '7-Day Login Streak' : 'مكافأة الدخول اليومي (7 أيام)'}</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {isEn
                        ? `Current coin balance: ${coins.toLocaleString()}`
                        : `رصيدك الحالي: ${coins.toLocaleString()} عملة`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!loginReady}
                    onClick={onClaimDailyLogin}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer transition-all ${
                      loginReady
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md shadow-amber-500/20'
                        : 'bg-white/5 text-slate-500 border border-white/10 cursor-not-allowed'
                    }`}
                  >
                    {loginReady
                      ? isEn
                        ? `Claim Day ${nextStreakDay}`
                        : `استلام يوم ${nextStreakDay}`
                      : isEn
                        ? 'Claimed Today ✓'
                        : 'تم الاستلام اليوم ✓'}
                  </button>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                  {DAILY_LOGIN_REWARDS.map((r) => {
                    const isClaimedPast = !loginReady
                      ? r.day <= liveOps.streakDay
                      : r.day < nextStreakDay;
                    const isTodayTarget = loginReady && r.day === nextStreakDay;
                    return (
                      <div
                        key={r.day}
                        className={`min-w-0 rounded-xl p-1.5 sm:p-2 text-center border transition-all ${
                          isTodayTarget
                            ? 'bg-amber-400/20 border-amber-400 ring-1 ring-amber-300/60'
                            : isClaimedPast
                              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                              : 'bg-black/30 border-white/10 text-slate-400'
                        }`}
                      >
                        <div className="text-[10px] font-bold">
                          {isEn ? `D${r.day}` : `ي${r.day}`}
                        </div>
                        <div className="text-[11px] sm:text-xs font-black text-amber-300 mt-0.5 font-mono">
                          {r.coins}
                        </div>
                        <div className="text-[9px] text-sky-300/80 font-mono">+{r.xp}XP</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Daily Quests List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                  <span className="font-bold text-slate-200">
                    {isEn ? 'Today’s Quests' : 'مهام اليوم (تتجدد يومياً)'}
                  </span>
                  <span className="font-mono text-[11px]">{liveOps.questDateKey}</span>
                </div>
                {liveOps.quests.map((q) => {
                  const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                  const ready = !q.claimed && q.progress >= q.target;
                  return (
                    <div
                      key={q.id}
                      className={`rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        ready
                          ? 'bg-emerald-950/40 border-emerald-400/50'
                          : q.claimed
                            ? 'bg-white/[0.02] border-white/5 opacity-65'
                            : 'bg-white/[0.03] border-white/10'
                      }`}
                    >
                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-black text-white">
                            {isEn ? q.titleEn : q.titleAr}
                          </span>
                          <span className="text-[11px] font-mono font-bold text-slate-300">
                            {q.progress}/{q.target}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-black/45 overflow-hidden border border-white/10">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              q.claimed
                                ? 'bg-slate-500'
                                : ready
                                  ? 'bg-emerald-400'
                                  : 'bg-sky-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-3">
                          <span className="text-amber-300 font-bold">+{q.rewardCoins} {isEn ? 'coins' : 'عملة'}</span>
                          <span className="text-sky-300 font-bold">+{q.rewardXp} XP</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => onClaimQuest(q.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black shrink-0 flex items-center justify-center gap-1.5 transition-all ${
                          ready
                            ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                            : q.claimed
                              ? 'bg-white/5 text-emerald-300/80 border border-emerald-500/20 cursor-default'
                              : 'bg-white/5 text-slate-500 border border-white/10 cursor-not-allowed'
                        }`}
                      >
                        {q.claimed ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Claimed' : 'مُستلمة'}</span>
                          </>
                        ) : ready ? (
                          <span>{isEn ? 'Claim' : 'استلام'}</span>
                        ) : (
                          <span>{isEn ? 'In Progress' : 'قيد التقدم'}</span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'ranks' && (
            <>
              {/* Google Account & Cloud Save */}
              <EmailAccountPanel
                isEn={isEn}
                isOnline={isOnline}
                numericId={numericId}
                cloudUser={cloudUser}
                cloudSynced={cloudSynced}
                cloudBusy={cloudBusy}
                cloudError={cloudError}
                cloudSaveBusy={cloudSaveBusy}
                cloudSaveStatus={cloudSaveStatus}
                lastCloudSaveAt={lastCloudSaveAt}
                onSignInCloud={onSignInCloud}
                onSignOutCloud={onSignOutCloud}
                onClearCloudError={onClearCloudError}
                onManualCloudSave={onManualCloudSave}
                onManualCloudRestore={onManualCloudRestore}
              />

              {/* Ranked Leaderboard */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
                  <h3 className="text-xs sm:text-sm font-black flex items-center gap-2">
                    <Crown className="w-4 h-4 text-amber-400" />
                    <span>{isEn ? 'Global Ranked Leaderboard' : 'لوحة المتصدرين الموسمية'}</span>
                  </h3>
                  <button
                    type="button"
                    disabled={leaderboardLoading}
                    onClick={onRefreshLeaderboard}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${leaderboardLoading ? 'animate-spin' : ''}`} />
                    <span>{isEn ? 'Refresh' : 'تحديث'}</span>
                  </button>
                </div>

                {leaderboardLoading && leaderboardRows.length === 0 ? (
                  <div className="py-8 flex items-center justify-center text-xs text-slate-400 gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isEn ? 'Loading rankings...' : 'جارٍ تحميل الترتيب...'}</span>
                  </div>
                ) : leaderboardRows.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 px-4">
                    {isEn
                      ? 'No ranked entries yet — finish an online match to claim #1!'
                      : 'لا يوجد متصدرون بعد — العب أول مباراة أونلاين لتتصدر القائمة!'}
                  </div>
                ) : (
                  <div className="divide-y divide-white/5 max-h-64 overflow-y-auto">
                    {leaderboardRows.map((row, idx) => {
                      const rowTier = getRankTierInfo(row.mmr);
                      const isMe = row.numericId === numericId;
                      return (
                        <div
                          key={`${row.numericId}_${idx}`}
                          className={`px-4 py-2.5 flex items-center justify-between gap-2 text-xs ${
                            isMe ? 'bg-amber-400/10' : 'hover:bg-white/[0.02]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-6 text-center font-mono font-black ${
                                idx === 0
                                  ? 'text-amber-300'
                                  : idx === 1
                                    ? 'text-slate-200'
                                    : idx === 2
                                      ? 'text-amber-600'
                                      : 'text-slate-500'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <RankBadge tierId={rowTier.id} size="xs" showGlow={idx < 3} />
                            <div className="min-w-0">
                              <div className="font-black text-white truncate flex items-center gap-1.5">
                                <span>{row.name}</span>
                                {isMe && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-400/40">
                                    {isEn ? 'YOU' : 'أنت'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                ID {row.numericId} · LV.{row.level} · {row.wins}W/{row.losses}L
                              </div>
                            </div>
                          </div>
                          <div className="text-end shrink-0">
                            <div className="font-mono font-black text-white">{row.mmr}</div>
                            <div className="text-[10px] font-bold" style={{ color: rowTier.color }}>
                              {isEn ? rowTier.nameEn : rowTier.nameAr} {rowTier.division}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
