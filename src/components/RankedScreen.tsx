import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Gift,
  History,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import type { MatchSizeId } from '../stadium/types';
import {
  BEGINNER_PROTECTION_MATCHES,
  DEMOTION_GRACE_MMR,
  RANK_TIERS,
  getRankTierInfo,
  getSeasonInfo,
  isBeginnerProtected,
  type RankTierId,
} from '../stadium/rankedSystem';
import type { LiveOpsState } from '../stadium/liveOps';
import type { QuickMatchUiState, UnifiedLeaderboardRow } from './LiveOpsModal';
import { LegendProfileFrame, RankBadge } from './RankBadge';

interface RankedScreenProps {
  isEn: boolean;
  isOnline: boolean;
  liveOps: LiveOpsState;
  numericId: string;
  playerName: string;
  level: number;
  quickMatch: QuickMatchUiState;
  leaderboardRows: UnifiedLeaderboardRow[];
  leaderboardLoading: boolean;
  onStartQuickMatch: (opts: { matchSize: MatchSizeId; ranked: boolean }) => void;
  onCancelQuickMatch: () => void;
  onRefreshLeaderboard: () => void;
  onClaimSeasonReward: (tierId: RankTierId) => void;
  onClose: () => void;
}

export const RankedScreen: React.FC<RankedScreenProps> = ({
  isEn,
  isOnline,
  liveOps,
  numericId,
  playerName,
  level,
  quickMatch,
  leaderboardRows,
  leaderboardLoading,
  onStartQuickMatch,
  onCancelQuickMatch,
  onRefreshLeaderboard,
  onClaimSeasonReward,
  onClose,
}) => {
  const [tab, setTab] = useState<'overview' | 'leaderboard' | 'history'>('overview');
  const [selectedMode, setSelectedMode] = useState<MatchSizeId>(quickMatch.matchSize || '1v1');
  const [selectedRanked, setSelectedRanked] = useState<boolean>(true);

  const ranked = liveOps.ranked;
  const tier = getRankTierInfo(ranked.mmr, ranked.highestTierId);
  const peakTier = getRankTierInfo(ranked.peakMmr);
  const seasonInfo = getSeasonInfo();
  const totalGames = ranked.wins + ranked.losses;
  const winRate = totalGames > 0 ? Math.round((ranked.wins / totalGames) * 100) : 0;
  const beginnerShieldLeft = Math.max(0, BEGINNER_PROTECTION_MATCHES - ranked.rankedGamesPlayed);
  const demotionGraceActive =
    ranked.mmr < tier.minMmr && ranked.mmr >= tier.minMmr - DEMOTION_GRACE_MMR;

  return (
    <div
      className="fixed inset-0 z-[88] flex items-center justify-center bg-[#040812]/90 safe-area-modal-backdrop"
      dir={isEn ? 'ltr' : 'rtl'}
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Ranked Competitive Arena' : 'ساحة التصنيف التنافسية'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[calc(var(--vp-h,100dvh)-0.75rem)] flex flex-col rounded-2xl bg-[#080f1d] border border-white/15 shadow-2xl overflow-hidden text-slate-100">
        {/* Top Bar */}
        <header className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 sm:py-3 border-b border-white/10 bg-[#0b1528]">
          <div className="flex items-center gap-3 min-w-0">
            <RankBadge tierId={tier.id} size="sm" showGlow />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                {isEn ? 'Ranked Competitive Hub' : 'البطولة والتصنيف التنافسي'}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 font-mono-nums">
                <span className="text-amber-300 font-bold">
                  {isEn ? seasonInfo.nameEn : seasonInfo.nameAr}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isEn
                    ? `${seasonInfo.daysRemaining}d ${seasonInfo.hoursRemaining}h left`
                    : `متبقي ${seasonInfo.daysRemaining} يوم ${seasonInfo.hoursRemaining} س`}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="w-9 h-9 rounded-lg bg-white/8 hover:bg-white/16 border border-white/12 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Tabs */}
        <div className="shrink-0 grid grid-cols-3 gap-1.5 px-3 py-2 bg-[#060b14] border-b border-white/10">
          <button
            type="button"
            data-gp-tab="1"
            data-gp-active={tab === 'overview' ? '1' : '0'}
            onClick={() => setTab('overview')}
            className={`min-w-0 min-h-[38px] px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              tab === 'overview'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-white/[0.04] text-slate-300 hover:text-white'
            }`}
          >
            <Swords className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isEn ? 'Ranked Play' : 'الرتبة واللعب'}</span>
          </button>

          <button
            type="button"
            data-gp-tab="1"
            data-gp-active={tab === 'leaderboard' ? '1' : '0'}
            onClick={() => {
              setTab('leaderboard');
              onRefreshLeaderboard();
            }}
            className={`min-w-0 min-h-[38px] px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              tab === 'leaderboard'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/[0.04] text-slate-300 hover:text-white'
            }`}
          >
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isEn ? 'Top 100' : 'أفضل 100'}</span>
          </button>

          <button
            type="button"
            data-gp-tab="1"
            data-gp-active={tab === 'history' ? '1' : '0'}
            onClick={() => setTab('history')}
            className={`min-w-0 min-h-[38px] px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              tab === 'history'
                ? 'bg-emerald-400 text-slate-950'
                : 'bg-white/[0.04] text-slate-300 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isEn ? 'Match History' : 'سجل المباريات'}</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 smooth-scroll-panel p-3 sm:p-5 space-y-4">
          {tab === 'overview' && (
            <>
              {/* Hero: Rank Status + Real SBMM Queue Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 short-landscape-two-col gap-3 sm:gap-4 items-stretch">
                {/* Left: Player Rank Card */}
                <LegendProfileFrame isLegend={tier.isLegend} className="lg:col-span-6">
                  <div className="p-4 flex flex-col justify-between h-full space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <RankBadge tierId={tier.id} size="lg" showGlow />
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-400">
                            {playerName} · ID {numericId} · LV.{level}
                          </div>
                          <div className="flex items-baseline gap-2 mt-0.5">
                            <span className="text-xl sm:text-2xl font-black" style={{ color: tier.color }}>
                              {isEn ? tier.nameEn : tier.nameAr}
                            </span>
                            <span className="text-xs font-black font-mono-nums text-white">
                              {tier.division}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            {isEn
                              ? `Peak: ${peakTier.nameEn} (${ranked.peakMmr} MMR)`
                              : `أعلى تصنيف: ${peakTier.nameAr} (${ranked.peakMmr} MMR)`}
                          </div>
                        </div>
                      </div>

                      <div className="text-end shrink-0">
                        <div className="text-2xl sm:text-3xl font-black font-mono-nums text-white">
                          {ranked.mmr}
                        </div>
                        <div className="text-[11px] font-bold text-slate-400">MMR</div>
                      </div>
                    </div>

                    {/* Progress to Next Tier */}
                    <div>
                      <div className="h-2.5 rounded-full bg-black/50 border border-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(4, tier.progressPct)}%`,
                            backgroundColor: tier.color,
                          }}
                        />
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 font-mono-nums">
                        <span>
                          {isEn
                            ? `${ranked.wins}W / ${ranked.losses}L · ${winRate}% WR · ${ranked.mvps} MVP`
                            : `${ranked.wins} فوز / ${ranked.losses} خسارة · ${winRate}% · ${ranked.mvps} MVP`}
                        </span>
                        {tier.nextMmr !== null ? (
                          <span className="text-slate-400">
                            {isEn
                              ? `${Math.max(0, tier.nextMmr - ranked.mmr)} MMR to next tier`
                              : `متبقي ${Math.max(0, tier.nextMmr - ranked.mmr)} للرتبة التالية`}
                          </span>
                        ) : (
                          <span className="text-amber-300 font-bold">
                            {isEn ? 'Top Rank Reached' : 'أعلى رتبة في اللعبة'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Protections & Active Streak */}
                    <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-white/10 text-[11px]">
                      {ranked.winStreak > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                          <Flame className="w-3.5 h-3.5" />
                          <span>
                            {isEn
                              ? `${ranked.winStreak} Win Streak (+Bonus)`
                              : `سلسلة ${ranked.winStreak} انتصارات (+بونص)`}
                          </span>
                        </span>
                      )}
                      {isBeginnerProtected(ranked.rankedGamesPlayed) && (
                        <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                          <Shield className="w-3.5 h-3.5" />
                          <span>
                            {isEn
                              ? `Beginner Shield (${beginnerShieldLeft} games left)`
                              : `درع المبتدئين (${beginnerShieldLeft} مباريات متبقية)`}
                          </span>
                        </span>
                      )}
                      {demotionGraceActive && (
                        <span className="inline-flex items-center gap-1 text-sky-300 font-bold">
                          <Shield className="w-3.5 h-3.5" />
                          <span>
                            {isEn
                              ? `Demotion Shield Active (${DEMOTION_GRACE_MMR} MMR grace)`
                              : `حماية الهبوط مفعّلة (${DEMOTION_GRACE_MMR} نقطة سماح)`}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </LegendProfileFrame>

                {/* Right: Real Multiplayer SBMM Matchmaker */}
                <div className="lg:col-span-6 rounded-2xl bg-[#0d1626] border border-white/12 p-4 flex flex-col justify-between space-y-3">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-black text-white">
                        {isEn ? 'Skill-Based Real Player Matchmaking' : 'البحث عن لاعبين حقيقيين (SBMM)'}
                      </h3>
                      <span className="text-[11px] font-bold text-slate-400">
                        {isOnline
                          ? isEn ? 'Online Queue Ready' : 'طابور أونلاين جاهز'
                          : isEn ? 'Offline' : 'غير متصل'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={quickMatch.searching}
                        onClick={() => setSelectedRanked(true)}
                        className={`py-2 px-3 rounded-xl border text-xs font-black cursor-pointer transition-colors disabled:opacity-55 ${
                          selectedRanked
                            ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                            : 'bg-[#090f1b] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div>{isEn ? 'Ranked Mode' : 'الطور المصنّف Ranked'}</div>
                        <div className="text-[10px] font-medium opacity-80">
                          {isEn ? 'Full MMR & Streak Bonus' : 'احتساب كامل للنقاط والسلسلة'}
                        </div>
                      </button>
                      <button
                        type="button"
                        disabled={quickMatch.searching}
                        onClick={() => setSelectedRanked(false)}
                        className={`py-2 px-3 rounded-xl border text-xs font-black cursor-pointer transition-colors disabled:opacity-55 ${
                          !selectedRanked
                            ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                            : 'bg-[#090f1b] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div>{isEn ? 'Casual Online' : 'مباراة أونلاين ودية'}</div>
                        <div className="text-[10px] font-medium opacity-80">
                          {isEn ? 'Light MMR (+/-35%)' : 'تأثير خفيف على التصنيف'}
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
                          className={`min-h-[40px] rounded-xl border text-xs font-black font-mono-nums cursor-pointer transition-colors disabled:opacity-55 ${
                            selectedMode === sz
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : 'bg-[#090f1b] border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          {sz.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  {quickMatch.foundNotice && (
                    <div
                      className={`rounded-xl px-3 py-2 text-xs font-bold border ${
                        quickMatch.timedOut
                          ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                          : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                      }`}
                    >
                      {quickMatch.foundNotice}
                    </div>
                  )}

                  {quickMatch.searching ? (
                    <div className="rounded-xl p-3 bg-sky-950/55 border border-sky-400/45 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Loader2 className="w-5 h-5 text-sky-300 animate-spin shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-sky-100 truncate">
                            {isEn
                              ? `Searching ${quickMatch.ranked ? 'Ranked' : 'Casual'} ${quickMatch.matchSize.toUpperCase()}...`
                              : `جارٍ البحث عن لاعبين (${quickMatch.ranked ? 'مصنّف' : 'عادي'} ${quickMatch.matchSize.toUpperCase()})`}
                          </div>
                          <div className="text-[11px] text-sky-300/90 font-mono-nums flex items-center gap-1.5">
                            <Clock className="w-3 h-3" />
                            <span>
                              {quickMatch.elapsedSec ?? 0}s · {quickMatch.queueSize}/
                              {quickMatch.neededPlayers ?? 2}{' '}
                              {isEn ? 'players' : 'لاعبين'} · ±{quickMatch.windowMmr ?? 120} MMR
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-gp-default="1"
                        onClick={onCancelQuickMatch}
                        className="px-3.5 py-2 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/50 text-rose-100 text-xs font-black cursor-pointer shrink-0"
                      >
                        {isEn ? 'Cancel' : 'إغلاق / إلغاء'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-gp-default="1"
                      disabled={!isOnline}
                      onClick={() =>
                        onStartQuickMatch({ matchSize: selectedMode, ranked: selectedRanked })
                      }
                      className="w-full min-h-[44px] py-2.5 rounded-xl bg-gradient-to-l from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                    >
                      <Search className="w-4 h-4" />
                      <span>
                        {!isOnline
                          ? isEn
                            ? 'Internet Required for Online Ranked'
                            : 'يتطلب اتصالاً بالإنترنت للمنافسة أونلاين'
                          : isEn
                            ? `Find Real ${selectedRanked ? 'Ranked' : 'Casual'} ${selectedMode.toUpperCase()} Match`
                            : `بحث عن مباراة حقيقية (${selectedRanked ? 'مصنّف' : 'عادي'} ${selectedMode.toUpperCase()})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* 8 Rank Tiers Ladder & Claimable Season Rewards */}
              <div className="rounded-2xl bg-[#0d1626] border border-white/12 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-amber-400" />
                    <h3 className="text-xs sm:text-sm font-black text-white">
                      {isEn
                        ? '8 Competitive Rank Tiers & Season Milestone Rewards'
                        : 'سلم الرتب التنافسي (8 مستويات) ومكافآت الموسم'}
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {isEn ? 'Peak rank unlocks milestone bonus' : 'تُفتح المكافأة عند الوصول للرتبة'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {RANK_TIERS.map((t) => {
                    const isCurrent = t.id === tier.id;
                    const unlocked =
                      t.order <= Math.max(tier.order, peakTier.order);
                    const claimed = ranked.claimedSeasonTiers.includes(t.id);
                    const canClaim = unlocked && !claimed;

                    return (
                      <div
                        key={t.id}
                        className={`rounded-xl p-2.5 border flex flex-col justify-between gap-2 ${
                          isCurrent
                            ? 'bg-white/[0.08] border-amber-400/75'
                            : unlocked
                              ? 'bg-white/[0.04] border-white/15'
                              : 'bg-[#080e1a] border-white/8 opacity-70'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <RankBadge tierId={t.id} size="sm" showGlow={isCurrent} />
                          <div className="min-w-0">
                            <div className="text-xs font-black truncate" style={{ color: t.color }}>
                              {isEn ? t.nameEn : t.nameAr}
                            </div>
                            <div className="text-[10px] font-mono-nums text-slate-400">
                              {t.minMmr}+ MMR
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1 text-[10px] font-mono-nums">
                          <span className="text-amber-300 font-bold">+{t.seasonCoinsReward}</span>
                          {claimed ? (
                            <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{isEn ? 'Claimed' : 'تم'}</span>
                            </span>
                          ) : canClaim ? (
                            <button
                              type="button"
                              onClick={() => onClaimSeasonReward(t.id)}
                              className="px-2 py-1 rounded-md bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black cursor-pointer"
                            >
                              {isEn ? 'Claim' : 'استلام'}
                            </button>
                          ) : (
                            <span className="text-slate-500">
                              {isEn ? 'Locked' : 'مقفل'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'leaderboard' && (
            <div className="rounded-2xl bg-[#0d1626] border border-white/12 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-400" />
                  <h3 className="text-xs sm:text-sm font-black text-white">
                    {isEn ? 'Top 100 Seasonal Leaderboard' : 'قائمة أفضل 100 لاعب في الموسم'}
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={leaderboardLoading}
                  onClick={onRefreshLeaderboard}
                  className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`} />
                  <span>{isEn ? 'Refresh' : 'تحديث'}</span>
                </button>
              </div>

              {leaderboardLoading && leaderboardRows.length === 0 ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isEn ? 'Loading rankings...' : 'جارٍ تحميل قائمة المتصدرين...'}</span>
                </div>
              ) : leaderboardRows.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 px-4">
                  {isEn
                    ? 'No ranked players recorded yet — complete an online match to rank up.'
                    : 'لا يوجد متصدرون مسجلون بعد — أكمل مباراة أونلاين لدخول التصنيف.'}
                </div>
              ) : (
                <div className="divide-y divide-white/8">
                  {leaderboardRows.map((row, idx) => {
                    const rowTier = getRankTierInfo(row.mmr);
                    const isMe = row.numericId === numericId;
                    return (
                      <div
                        key={`${row.numericId}_${idx}`}
                        className={`px-3 sm:px-4 py-2.5 flex items-center justify-between gap-3 text-xs ${
                          isMe ? 'bg-amber-400/12' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-7 text-center font-mono-nums font-black ${
                              idx === 0
                                ? 'text-amber-300'
                                : idx === 1
                                  ? 'text-slate-200'
                                  : idx === 2
                                    ? 'text-orange-400'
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
                                <span className="text-[10px] font-bold text-amber-300">
                                  ({isEn ? 'You' : 'أنت'})
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono-nums">
                              ID {row.numericId} · LV.{row.level} · {row.wins}W/{row.losses}L
                              {row.mvps ? ` · ${row.mvps} MVP` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="text-end shrink-0">
                          <div className="font-mono-nums font-black text-white">{row.mmr}</div>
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
          )}

          {tab === 'history' && (
            <div className="rounded-2xl bg-[#0d1626] border border-white/12 overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <h3 className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-sky-400" />
                  <span>{isEn ? 'Recent Matches (Last 20)' : 'سجل آخر 20 مباراة'}</span>
                </h3>
                <span className="text-[11px] font-mono-nums text-slate-400">
                  {ranked.recentMatches.length}/20
                </span>
              </div>

              {ranked.recentMatches.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 px-4">
                  {isEn
                    ? 'No online ranked or casual matches recorded yet.'
                    : 'لم تُسجّل مباريات أونلاين بعد.'}
                </div>
              ) : (
                <div className="divide-y divide-white/8">
                  {ranked.recentMatches.map((m) => {
                    const mTier = getRankTierInfo(m.mmrAfter);
                    return (
                      <div
                        key={m.matchId}
                        className="px-3 sm:px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <RankBadge tierId={m.tierAfter || mTier.id} size="xs" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-black">
                              <span className={m.won ? 'text-emerald-300' : 'text-rose-300'}>
                                {m.won ? (isEn ? 'WIN' : 'فوز') : isEn ? 'LOSS' : 'خسارة'}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="text-white font-mono-nums">
                                {m.blueScore} - {m.orangeScore}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="text-sky-300 font-mono-nums uppercase">
                                {m.mode} {m.ranked ? (isEn ? 'Ranked' : 'مصنف') : isEn ? 'Casual' : 'ودي'}
                              </span>
                              {m.isMvp && (
                                <span className="text-amber-300 font-black">★ MVP</span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono-nums">
                              {isEn
                                ? `${m.goals}G · ${m.saves}S · ${m.demos}D · ${m.score} PTS`
                                : `${m.goals} أهداف · ${m.saves} تصديات · ${m.demos} تفجير · ${m.score} نقطة`}
                            </div>
                          </div>
                        </div>

                        <div className="text-end shrink-0 font-mono-nums">
                          <div
                            className={`text-xs font-black ${
                              m.mmrDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {m.mmrDelta >= 0 ? `+${m.mmrDelta}` : m.mmrDelta} MMR
                          </div>
                          <div className="text-[10px] text-slate-400">{m.mmrAfter}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
