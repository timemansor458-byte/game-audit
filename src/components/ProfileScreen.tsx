import React, { useState } from 'react';
import { Award, Check, Copy, Flame, History, Shield, Trophy, User, X } from 'lucide-react';
import { getRankTierInfo } from '../stadium/rankedSystem';
import type { LiveOpsState } from '../stadium/liveOps';
import { getXpRequiredForLevel, MAX_ACCOUNT_LEVEL, type AccountProfile } from '../stadium/progression';
import { LegendProfileFrame, RankBadge } from './RankBadge';

interface ProfileScreenProps {
  isEn: boolean;
  playerName: string;
  numericId: string;
  accountProfile: AccountProfile;
  liveOps: LiveOpsState;
  coins: number;
  unlockedCarsCount: number;
  totalCarsCount: number;
  onUpdatePlayerName: (name: string) => { ok: boolean; error?: string } | void;
  onOpenRanked: () => void;
  onClose: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  isEn,
  playerName,
  numericId,
  accountProfile,
  liveOps,
  coins,
  unlockedCarsCount,
  totalCarsCount,
  onUpdatePlayerName,
  onOpenRanked,
  onClose,
}) => {
  const [editingName, setEditingName] = useState(playerName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const ranked = liveOps.ranked;
  const currentTier = getRankTierInfo(ranked.mmr, ranked.highestTierId);
  const peakTier = getRankTierInfo(ranked.peakMmr);
  const hasLegendFrame = currentTier.isLegend || peakTier.isLegend;

  const totalMatches = ranked.wins + ranked.losses;
  const winRate = totalMatches > 0 ? Math.round((ranked.wins / totalMatches) * 100) : 0;
  const nextReq = getXpRequiredForLevel(accountProfile.level);
  const xpPct =
    accountProfile.level >= MAX_ACCOUNT_LEVEL || nextReq <= 0
      ? 100
      : Math.min(100, Math.round((accountProfile.xp / nextReq) * 100));

  const copyId = () => {
    try {
      void navigator.clipboard.writeText(numericId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore
    }
  };

  const commitName = () => {
    setNameError(null);
    const clean = editingName.trim().slice(0, 18);
    if (!clean || clean === playerName) return;
    const res = onUpdatePlayerName(clean);
    if (res && res.ok === false) {
      setNameError(res.error ?? (isEn ? 'Could not update name' : 'تعذر تغيير الاسم'));
      return;
    }
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-[88] flex items-center justify-center bg-[#040812]/90 safe-area-modal-backdrop"
      dir={isEn ? 'ltr' : 'rtl'}
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Player Profile' : 'ملف اللاعب الشخصي'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[calc(var(--vp-h,100dvh)-0.75rem)] flex flex-col rounded-2xl bg-[#080f1d] border border-white/15 shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <header className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 sm:py-3 border-b border-white/10 bg-[#0b1528]">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-sky-400" />
            <h2 className="text-sm sm:text-base font-black text-white">
              {isEn ? 'Competitive Player Profile' : 'الملف التنافسي للاعب'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="w-9 h-9 rounded-lg bg-white/8 hover:bg-white/16 border border-white/12 flex items-center justify-center text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 smooth-scroll-panel p-3 sm:p-5 space-y-4">
          {/* Identity Banner + Legend Animated Frame */}
          <LegendProfileFrame isLegend={hasLegendFrame}>
            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <RankBadge tierId={currentTier.id} size="xl" showGlow />
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={18}
                      value={editingName}
                      onChange={(e) => {
                        setEditingName(e.target.value);
                        if (nameError) setNameError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitName();
                      }}
                      aria-label={isEn ? 'Player Name' : 'اسم اللاعب'}
                      className="max-w-[180px] rounded-lg bg-[#060b14] border border-white/15 focus:border-sky-400 px-2.5 py-1 text-sm font-black text-white outline-none"
                    />
                    {editingName.trim() !== playerName && editingName.trim().length >= 2 && (
                      <button
                        type="button"
                        onClick={commitName}
                        className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap"
                      >
                        {isEn ? 'Save' : 'حفظ'}
                      </button>
                    )}
                    {nameSaved && (
                      <span className="text-[11px] font-bold text-emerald-300">
                        {isEn ? 'Saved!' : 'تم الحفظ'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={copyId}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-mono-nums text-amber-300 cursor-pointer"
                    >
                      <span>ID {numericId}</span>
                      {copied ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                  {nameError && (
                    <div className="text-[11px] font-bold text-rose-300">{nameError}</div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-black" style={{ color: currentTier.color }}>
                      {isEn ? currentTier.nameEn : currentTier.nameAr} {currentTier.division}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="font-mono-nums text-white font-bold">{ranked.mmr} MMR</span>
                    {hasLegendFrame && (
                      <>
                        <span className="text-slate-500">·</span>
                        <span className="text-amber-300 font-black">
                          {isEn ? 'Legend Frame' : 'إطار الأسطورة'}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Account Level XP */}
                  <div className="max-w-xs space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono-nums">
                      <span className="text-sky-300 font-bold">
                        {isEn ? `Account Level ${accountProfile.level}` : `المستوى ${accountProfile.level}`}
                      </span>
                      <span className="text-slate-400">
                        {accountProfile.xp}/{nextReq} XP
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/60 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-sky-400 to-cyan-300"
                        style={{ width: `${xpPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenRanked}
                className="shrink-0 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                <span>{isEn ? 'Open Ranked Hub' : 'فتح ساحة التصنيف'}</span>
              </button>
            </div>
          </LegendProfileFrame>

          {/* Career Statistics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              {
                label: isEn ? 'Wins / Losses' : 'الفوز / الخسارة',
                value: `${ranked.wins} / ${ranked.losses}`,
                sub: `${winRate}% ${isEn ? 'Win Rate' : 'نسبة الفوز'}`,
              },
              {
                label: isEn ? 'Peak MMR' : 'أعلى MMR',
                value: `${ranked.peakMmr}`,
                sub: isEn ? peakTier.nameEn : peakTier.nameAr,
              },
              {
                label: isEn ? 'MVPs & Streak' : 'أفضل لاعب والسلسلة',
                value: `${ranked.mvps} MVP`,
                sub: isEn ? `Best Streak ${ranked.bestWinStreak}` : `أفضل سلسلة ${ranked.bestWinStreak}`,
              },
              {
                label: isEn ? 'Arena Career' : 'إحصائيات الملعب',
                value: `${ranked.goals}G · ${ranked.saves}S`,
                sub: isEn ? `${ranked.demos} Demos · ${coins} Coins` : `${ranked.demos} تفجير · ${coins} عملة`,
              },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-xl bg-[#0d1626] border border-white/10 p-3 space-y-1"
              >
                <div className="text-[11px] font-bold text-slate-400">{card.label}</div>
                <div className="text-base sm:text-lg font-black font-mono-nums text-white">
                  {card.value}
                </div>
                <div className="text-[11px] text-sky-300/90 font-mono-nums truncate">
                  {card.sub}
                </div>
              </div>
            ))}
          </div>

          {/* Garage & Streak Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl bg-[#0d1626] border border-white/10 p-3 flex items-center justify-between">
              <span className="text-slate-300 font-bold flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-400" />
                <span>{isEn ? 'Active Win Streak' : 'سلسلة الانتصارات الحالية'}</span>
              </span>
              <span className="font-mono-nums font-black text-amber-300">{ranked.winStreak}</span>
            </div>
            <div className="rounded-xl bg-[#0d1626] border border-white/10 p-3 flex items-center justify-between">
              <span className="text-slate-300 font-bold flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-sky-400" />
                <span>{isEn ? 'Garage Cars' : 'سيارات المرآب'}</span>
              </span>
              <span className="font-mono-nums font-black text-sky-300">
                {unlockedCarsCount}/{totalCarsCount}
              </span>
            </div>
            <div className="rounded-xl bg-[#0d1626] border border-white/10 p-3 flex items-center justify-between">
              <span className="text-slate-300 font-bold flex items-center gap-1.5">
                <Award className="w-4 h-4 text-emerald-400" />
                <span>{isEn ? 'Quests Claimed' : 'المهام المكتملة'}</span>
              </span>
              <span className="font-mono-nums font-black text-emerald-300">
                {liveOps.totalQuestsClaimed}
              </span>
            </div>
          </div>

          {/* Recent 6 Matches Preview */}
          <div className="rounded-2xl bg-[#0d1626] border border-white/12 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-xs font-black text-white">
              <span className="flex items-center gap-1.5">
                <History className="w-4 h-4 text-sky-400" />
                <span>{isEn ? 'Recent Online Matches' : 'أحدث المباريات'}</span>
              </span>
              <span className="text-[11px] font-mono-nums text-slate-400">
                {Math.min(6, ranked.recentMatches.length)} / {ranked.recentMatches.length}
              </span>
            </div>
            {ranked.recentMatches.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                {isEn ? 'No online matches recorded yet.' : 'لا توجد مباريات أونلاين مسجلة بعد.'}
              </div>
            ) : (
              <div className="divide-y divide-white/8">
                {ranked.recentMatches.slice(0, 6).map((m) => (
                  <div
                    key={m.matchId}
                    className="px-4 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`font-black ${m.won ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {m.won ? (isEn ? 'WIN' : 'فوز') : isEn ? 'LOSS' : 'خسارة'}
                      </span>
                      <span className="font-mono-nums text-white">
                        {m.blueScore}-{m.orangeScore}
                      </span>
                      <span className="text-slate-400 font-mono-nums uppercase">{m.mode}</span>
                      {m.isMvp && <span className="text-amber-300 font-black">★ MVP</span>}
                    </div>
                    <span
                      className={`font-mono-nums font-black ${
                        m.mmrDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {m.mmrDelta >= 0 ? `+${m.mmrDelta}` : m.mmrDelta} MMR
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
