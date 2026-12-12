// LiveOps engine: Competitive Ranked stats (8-Tier system), Daily Quests,
// 7-Day Login Streak rewards, and conflict-free cloud progression snapshot helpers.

import {
  addUsedRedeemCodes,
  getOrCreatePlayerId,
  getUsedRedeemCodes,
  setPersistedPlayerId,
  type AccountProfile,
} from './progression';
import {
  sanitizeCustomization,
  sanitizeDecalsByCar,
  type PersistedGameSettings,
} from './settings';
import {
  isRegularMenusGuideDone,
  loadProgressiveTourState,
  markRegularMenusGuideDone,
  saveProgressiveTourState,
} from './tourProgress';
import type { CarDecalsByModel } from './types';
import {
  RANK_TIERS,
  CURRENT_RANKED_SEASON,
  STARTING_MMR,
  getRankTierInfo,
  createDefaultRankedStats,
  sanitizeRankedStats,
  computeRankedMatchSettlement,
  type RankTierId,
  type RankTierInfo,
  type RankedStats,
  type RankedMatchHistoryEntry,
  type MatchSizeMode,
} from './rankedSystem';

export {
  RANK_TIERS,
  CURRENT_RANKED_SEASON,
  STARTING_MMR,
  getRankTierInfo,
  createDefaultRankedStats,
  sanitizeRankedStats,
  computeRankedMatchSettlement,
  type RankTierId,
  type RankTierInfo,
  type RankedStats,
  type RankedMatchHistoryEntry,
};

const LIVEOPS_STORAGE_KEY = 'champions_liveops_v1';

export type DailyQuestKind = 'goals' | 'matches' | 'wins' | 'saves' | 'shots' | 'demos' | 'online';

export interface DailyQuestItem {
  id: string;
  kind: DailyQuestKind;
  titleAr: string;
  titleEn: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
}

export interface LiveOpsState {
  ranked: RankedStats;
  questDateKey: string;
  quests: DailyQuestItem[];
  streakDay: number; // 1..7
  lastClaimDateKey: string;
  totalQuestsClaimed: number;
}

export const DAILY_LOGIN_REWARDS: ReadonlyArray<{ day: number; coins: number; xp: number }> = [
  { day: 1, coins: 150, xp: 60 },
  { day: 2, coins: 250, xp: 90 },
  { day: 3, coins: 350, xp: 120 },
  { day: 4, coins: 500, xp: 160 },
  { day: 5, coins: 700, xp: 220 },
  { day: 6, coins: 1000, xp: 300 },
  { day: 7, coins: 1500, xp: 450 },
];

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateKey(now = new Date()): string {
  const prev = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return getLocalDateKey(prev);
}

function hashDateSeed(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function generateDailyQuestsForDate(dateKey: string): DailyQuestItem[] {
  const seed = hashDateSeed(dateKey);
  const pool: Array<Omit<DailyQuestItem, 'id' | 'progress' | 'claimed'>> = [
    {
      kind: 'goals',
      titleAr: 'سجّل 3 أهداف',
      titleEn: 'Score 3 goals',
      target: 3,
      rewardCoins: 220,
      rewardXp: 90,
    },
    {
      kind: 'goals',
      titleAr: 'سجّل 6 أهداف اليوم',
      titleEn: 'Score 6 goals today',
      target: 6,
      rewardCoins: 420,
      rewardXp: 160,
    },
    {
      kind: 'matches',
      titleAr: 'العب مباراتين كاملتين',
      titleEn: 'Complete 2 matches',
      target: 2,
      rewardCoins: 200,
      rewardXp: 80,
    },
    {
      kind: 'wins',
      titleAr: 'حقق فوزين اليوم',
      titleEn: 'Win 2 matches today',
      target: 2,
      rewardCoins: 360,
      rewardXp: 140,
    },
    {
      kind: 'shots',
      titleAr: 'سدّد 5 تسديدات على المرمى',
      titleEn: 'Take 5 shots on goal',
      target: 5,
      rewardCoins: 240,
      rewardXp: 95,
    },
    {
      kind: 'saves',
      titleAr: 'تصدَّ لـ 2 تسديدة',
      titleEn: 'Make 2 saves',
      target: 2,
      rewardCoins: 280,
      rewardXp: 110,
    },
    {
      kind: 'demos',
      titleAr: 'نفّذ تفجيراً واحداً (Demo)',
      titleEn: 'Perform 1 demolition',
      target: 1,
      rewardCoins: 260,
      rewardXp: 100,
    },
  ];

  const picked: DailyQuestItem[] = [];
  const usedKinds = new Set<DailyQuestKind>();
  for (let offset = 0; offset < pool.length && picked.length < 3; offset++) {
    const idx = (seed + offset * 3) % pool.length;
    const item = pool[idx];
    if (usedKinds.has(item.kind)) continue;
    usedKinds.add(item.kind);
    picked.push({
      ...item,
      id: `${dateKey}_${item.kind}_${item.target}`,
      progress: 0,
      claimed: false,
    });
  }
  picked.push({
    id: `${dateKey}_online_1`,
    kind: 'online',
    titleAr: 'العب مباراة أونلاين أو جماعية',
    titleEn: 'Play 1 online / multiplayer match',
    target: 1,
    progress: 0,
    rewardCoins: 450,
    rewardXp: 180,
    claimed: false,
  });
  return picked;
}

export function createDefaultLiveOpsState(today = getLocalDateKey()): LiveOpsState {
  return {
    ranked: createDefaultRankedStats(),
    questDateKey: today,
    quests: generateDailyQuestsForDate(today),
    streakDay: 1,
    lastClaimDateKey: '',
    totalQuestsClaimed: 0,
  };
}

export function normalizeLiveOpsForToday(state: LiveOpsState, now = new Date()): LiveOpsState {
  const today = getLocalDateKey(now);
  let next = state;
  if (state.questDateKey !== today || !Array.isArray(state.quests) || state.quests.length === 0) {
    next = {
      ...next,
      questDateKey: today,
      quests: generateDailyQuestsForDate(today),
    };
  }
  return next;
}

export function loadLiveOpsState(): LiveOpsState {
  const today = getLocalDateKey();
  if (typeof window === 'undefined') return createDefaultLiveOpsState(today);
  try {
    const raw = window.localStorage.getItem(LIVEOPS_STORAGE_KEY);
    if (!raw) return createDefaultLiveOpsState(today);
    const parsed = JSON.parse(raw) as Partial<LiveOpsState>;
    const def = createDefaultLiveOpsState(today);
    const merged: LiveOpsState = {
      ranked: sanitizeRankedStats(parsed.ranked),
      questDateKey: typeof parsed.questDateKey === 'string' ? parsed.questDateKey : today,
      quests: Array.isArray(parsed.quests) && parsed.quests.length > 0 ? parsed.quests : def.quests,
      streakDay:
        typeof parsed.streakDay === 'number' && parsed.streakDay >= 1 && parsed.streakDay <= 7
          ? Math.round(parsed.streakDay)
          : 1,
      lastClaimDateKey: typeof parsed.lastClaimDateKey === 'string' ? parsed.lastClaimDateKey : '',
      totalQuestsClaimed:
        typeof parsed.totalQuestsClaimed === 'number' ? Math.max(0, Math.round(parsed.totalQuestsClaimed)) : 0,
    };
    return normalizeLiveOpsForToday(merged);
  } catch {
    return createDefaultLiveOpsState(today);
  }
}

export function saveLiveOpsState(state: LiveOpsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIVEOPS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function clearLiveOpsStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LIVEOPS_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function canClaimDailyLoginReward(state: LiveOpsState, now = new Date()): boolean {
  return state.lastClaimDateKey !== getLocalDateKey(now);
}

export function getNextLoginStreakDay(state: LiveOpsState, now = new Date()): number {
  const today = getLocalDateKey(now);
  const yesterday = getYesterdayDateKey(now);
  if (!state.lastClaimDateKey) return 1;
  if (state.lastClaimDateKey === today) return state.streakDay;
  if (state.lastClaimDateKey === yesterday) {
    return state.streakDay >= 7 ? 1 : state.streakDay + 1;
  }
  return 1;
}

export function claimDailyLoginReward(state: LiveOpsState, now = new Date()): {
  claimed: boolean;
  day: number;
  coins: number;
  xp: number;
  nextState: LiveOpsState;
} {
  const today = getLocalDateKey(now);
  if (state.lastClaimDateKey === today) {
    return { claimed: false, day: state.streakDay, coins: 0, xp: 0, nextState: state };
  }
  const day = getNextLoginStreakDay(state, now);
  const spec = DAILY_LOGIN_REWARDS[day - 1] ?? DAILY_LOGIN_REWARDS[0];
  const nextState: LiveOpsState = {
    ...normalizeLiveOpsForToday(state, now),
    streakDay: day,
    lastClaimDateKey: today,
  };
  saveLiveOpsState(nextState);
  return { claimed: true, day, coins: spec.coins, xp: spec.xp, nextState };
}

export function countClaimableLiveOpsRewards(state: LiveOpsState, now = new Date()): number {
  const norm = normalizeLiveOpsForToday(state, now);
  const questsReady = norm.quests.filter((q) => !q.claimed && q.progress >= q.target).length;
  const loginReady = canClaimDailyLoginReward(norm, now) ? 1 : 0;
  return questsReady + loginReady;
}

export function applyLiveMatchProgress(
  state: LiveOpsState,
  delta: {
    goals?: number;
    shots?: number;
    saves?: number;
    demos?: number;
  }
): { nextState: LiveOpsState; changed: boolean } {
  const norm = normalizeLiveOpsForToday(state);
  let changed = norm !== state;
  const nextQuests = norm.quests.map((q) => {
    if (q.claimed || q.progress >= q.target) return q;
    let inc = 0;
    if (q.kind === 'goals') inc = Math.max(0, delta.goals ?? 0);
    else if (q.kind === 'shots') inc = Math.max(0, delta.shots ?? 0);
    else if (q.kind === 'saves') inc = Math.max(0, delta.saves ?? 0);
    else if (q.kind === 'demos') inc = Math.max(0, delta.demos ?? 0);
    if (inc <= 0) return q;
    const nextProg = Math.min(q.target, q.progress + inc);
    if (nextProg !== q.progress) changed = true;
    return {
      ...q,
      progress: nextProg,
    };
  });
  if (!changed) {
    return { nextState: norm, changed: false };
  }
  const nextState: LiveOpsState = {
    ...norm,
    quests: nextQuests,
  };
  saveLiveOpsState(nextState);
  return { nextState, changed: true };
}

export function applyMatchToLiveOps(
  state: LiveOpsState,
  report: {
    matchId?: string;
    mode?: MatchSizeMode;
    won: boolean;
    isMvp?: boolean;
    goals: number;
    shots: number;
    saves: number;
    demos: number;
    blueScore?: number;
    orangeScore?: number;
    participantCount?: number;
    opponentAvgMmr?: number;
    isOnlineMatch: boolean;
    isRankedMatch: boolean;
    serverSettledStats?: RankedStats;
    serverMmrDelta?: number;
  }
): { nextState: LiveOpsState; mmrDelta: number } {
  const norm = normalizeLiveOpsForToday(state);
  const nextQuests = norm.quests.map((q) => {
    if (q.claimed) return q;
    let inc = 0;
    if (q.kind === 'matches') inc = 1;
    else if (q.kind === 'wins') inc = report.won ? 1 : 0;
    else if (q.kind === 'online') inc = report.isOnlineMatch ? 1 : 0;
    if (inc <= 0) return q;
    return {
      ...q,
      progress: Math.min(q.target, q.progress + inc),
    };
  });

  let mmrDelta = 0;
  let nextRanked = sanitizeRankedStats(norm.ranked);

  if (report.serverSettledStats) {
    nextRanked = sanitizeRankedStats(report.serverSettledStats);
    mmrDelta = Number(report.serverMmrDelta) || 0;
  } else if (report.isOnlineMatch) {
    // Only settle Ranked/Casual MMR for real multiplayer matches (>= 2 real participants)
    const participants = Math.max(1, Math.round(report.participantCount ?? 2));
    const settled = computeRankedMatchSettlement(nextRanked, {
      matchId: report.matchId || `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      mode: report.mode ?? '1v1',
      ranked: Boolean(report.isRankedMatch),
      won: report.won,
      isMvp: Boolean(report.isMvp),
      goals: report.goals,
      saves: report.saves,
      shots: report.shots,
      demos: report.demos,
      blueScore: report.blueScore ?? (report.won ? 1 : 0),
      orangeScore: report.orangeScore ?? (report.won ? 0 : 1),
      opponentAvgMmr: report.opponentAvgMmr,
      participantCount: participants,
    });
    nextRanked = settled.nextStats;
    mmrDelta = settled.mmrDelta;
  }

  const nextState: LiveOpsState = {
    ...norm,
    ranked: nextRanked,
    quests: nextQuests,
  };
  saveLiveOpsState(nextState);
  return { nextState, mmrDelta };
}

export function claimSeasonTierReward(
  state: LiveOpsState,
  tierId: RankTierId
): { claimed: boolean; coins: number; xp: number; nextState: LiveOpsState } {
  const norm = normalizeLiveOpsForToday(state);
  const ranked = sanitizeRankedStats(norm.ranked);
  if (ranked.claimedSeasonTiers.includes(tierId)) {
    return { claimed: false, coins: 0, xp: 0, nextState: norm };
  }
  const targetTier = RANK_TIERS.find((t) => t.id === tierId);
  const highestOrder = RANK_TIERS.find((t) => t.id === ranked.highestTierId)?.order ?? 0;
  const peakOrder = getRankTierInfo(ranked.peakMmr).order;
  const maxOrder = Math.max(highestOrder, peakOrder);
  if (!targetTier || targetTier.order > maxOrder) {
    return { claimed: false, coins: 0, xp: 0, nextState: norm };
  }

  const nextState: LiveOpsState = {
    ...norm,
    ranked: {
      ...ranked,
      claimedSeasonTiers: [...ranked.claimedSeasonTiers, tierId],
    },
  };
  saveLiveOpsState(nextState);
  return {
    claimed: true,
    coins: targetTier.seasonCoinsReward,
    xp: targetTier.seasonXpReward,
    nextState,
  };
}

export function claimDailyQuest(
  state: LiveOpsState,
  questId: string
): { claimed: boolean; coins: number; xp: number; nextState: LiveOpsState } {
  const norm = normalizeLiveOpsForToday(state);
  const target = norm.quests.find((q) => q.id === questId);
  if (!target || target.claimed || target.progress < target.target) {
    return { claimed: false, coins: 0, xp: 0, nextState: norm };
  }
  const nextState: LiveOpsState = {
    ...norm,
    quests: norm.quests.map((q) => (q.id === questId ? { ...q, claimed: true } : q)),
    totalQuestsClaimed: norm.totalQuestsClaimed + 1,
  };
  saveLiveOpsState(nextState);
  return {
    claimed: true,
    coins: target.rewardCoins,
    xp: target.rewardXp,
    nextState,
  };
}

// ==================== Cloud Progression Snapshot Serialization ====================

export interface CloudSavePayloadV1 {
  v: 1;
  savedAt: number;
  coins: number;
  playerName: string;
  nameChosen?: boolean;
  playerId?: string;
  usedRedeemCodes?: string[];
  p1Custom: PersistedGameSettings['p1Custom'];
  p1DecalsByCar?: CarDecalsByModel;
  unlockedCars: string[];
  unlockedParts?: Record<string, string[]>;
  accountProfile: AccountProfile;
  liveOps: LiveOpsState;
  tourCompleted?: boolean;
  tourSkipped?: boolean;
  menusGuideDone?: boolean;
}

export interface CloudTutorialSyncResult {
  onboardingDone: boolean;
  menusGuideDone: boolean;
  tourCompleted: boolean;
  tourSkipped: boolean;
  forceEndTour: boolean;
}

function unionStrings(a?: string[], b?: string[]): string[] {
  const set = new Set<string>();
  if (Array.isArray(a)) for (const x of a) if (typeof x === 'string' && x) set.add(x);
  if (Array.isArray(b)) for (const x of b) if (typeof x === 'string' && x) set.add(x);
  return Array.from(set);
}

export function buildCloudSavePayload(
  settings: PersistedGameSettings,
  accountProfile: AccountProfile,
  liveOps: LiveOpsState,
  tutorialOverride?: {
    tourCompleted?: boolean;
    tourSkipped?: boolean;
    menusGuideDone?: boolean;
  }
): CloudSavePayloadV1 {
  const partsOut: Record<string, string[]> = {};
  const rawParts = settings.unlockedParts as unknown as Record<string, unknown> | undefined;
  if (rawParts && typeof rawParts === 'object') {
    for (const [k, v] of Object.entries(rawParts)) {
      if (Array.isArray(v)) {
        partsOut[k] = v.filter((x): x is string => typeof x === 'string');
      }
    }
  }
  const curTour = loadProgressiveTourState();
  const usedRedeemCodes = getUsedRedeemCodes();
  return {
    v: 1,
    savedAt: Date.now(),
    coins: Math.max(0, Math.round(settings.coins || 0)),
    playerName: settings.playerName || 'بطل الساحة',
    nameChosen: Boolean(settings.nameChosen),
    playerId: getOrCreatePlayerId(),
    ...(usedRedeemCodes.length > 0 ? { usedRedeemCodes } : {}),
    p1Custom: { ...settings.p1Custom },
    ...(settings.p1DecalsByCar ? { p1DecalsByCar: { ...settings.p1DecalsByCar } } : {}),
    unlockedCars: Array.isArray(settings.unlockedCars) ? [...settings.unlockedCars] : [],
    unlockedParts: partsOut,
    accountProfile: { ...accountProfile },
    liveOps: { ...liveOps },
    tourCompleted: tutorialOverride?.tourCompleted ?? curTour.completed,
    tourSkipped: tutorialOverride?.tourSkipped ?? curTour.skipped,
    menusGuideDone: tutorialOverride?.menusGuideDone ?? isRegularMenusGuideDone(),
  };
}

export function mergeCloudPayloadIntoLocal(
  rawJson: string,
  localSettings: PersistedGameSettings,
  localProfile: AccountProfile,
  localLiveOps: LiveOpsState
): {
  changed: boolean;
  nextSettings: PersistedGameSettings;
  nextProfile: AccountProfile;
  nextLiveOps: LiveOpsState;
  restoredPlayerId?: string;
  tutorialSync?: CloudTutorialSyncResult;
} {
  let remote: Partial<CloudSavePayloadV1>;
  try {
    remote = JSON.parse(rawJson) as Partial<CloudSavePayloadV1>;
  } catch {
    return {
      changed: false,
      nextSettings: localSettings,
      nextProfile: localProfile,
      nextLiveOps: localLiveOps,
    };
  }
  if (!remote || typeof remote !== 'object') {
    return {
      changed: false,
      nextSettings: localSettings,
      nextProfile: localProfile,
      nextLiveOps: localLiveOps,
    };
  }

  const localRankedCheck = sanitizeRankedStats(localLiveOps.ranked);
  const isFreshLocalGuest =
    localProfile.totalMatches === 0 &&
    localProfile.totalWins === 0 &&
    localProfile.totalGoals === 0 &&
    localProfile.level === 1 &&
    localProfile.xp === 0 &&
    localProfile.unlockedExclusives.length === 0 &&
    localSettings.unlockedCars.length <= 1 &&
    localRankedCheck.wins === 0 &&
    localRankedCheck.losses === 0;

  const remoteCoins =
    typeof remote.coins === 'number' && Number.isFinite(remote.coins)
      ? Math.max(0, Math.round(remote.coins))
      : null;
  const mergedCoins =
    isFreshLocalGuest && remoteCoins !== null && (localSettings.coins || 0) <= 450
      ? remoteCoins
      : Math.max(Math.round(localSettings.coins || 0), remoteCoins ?? 0);

  const mergedCars = unionStrings(
    Array.isArray(localSettings.unlockedCars) ? (localSettings.unlockedCars as string[]) : [],
    Array.isArray(remote.unlockedCars) ? remote.unlockedCars : []
  );

  const localPartsObj = (localSettings.unlockedParts || {}) as unknown as Record<string, string[]>;
  const remotePartsObj = (remote.unlockedParts && typeof remote.unlockedParts === 'object'
    ? remote.unlockedParts
    : {}) as Record<string, string[]>;
  const mergedParts: Record<string, string[]> = {};
  const allPartKeys = new Set([...Object.keys(localPartsObj), ...Object.keys(remotePartsObj)]);
  for (const k of allPartKeys) {
    mergedParts[k] = unionStrings(localPartsObj[k], remotePartsObj[k]);
  }

  const cleanRemoteName =
    typeof remote.playerName === 'string' ? remote.playerName.trim().slice(0, 18) : '';
  const canAdoptRemoteName =
    cleanRemoteName.length >= 2 &&
    (Boolean(remote.nameChosen) ||
      (cleanRemoteName !== 'بطل الساحة' && cleanRemoteName.toLowerCase() !== 'arena hero'));
  const adoptRemoteName = (!localSettings.nameChosen || isFreshLocalGuest) && canAdoptRemoteName;

  const localDecals = sanitizeDecalsByCar(localSettings.p1DecalsByCar, localSettings.p1Custom);
  const remoteDecals = sanitizeDecalsByCar(remote.p1DecalsByCar, remote.p1Custom);
  const mergedDecals: CarDecalsByModel = isFreshLocalGuest
    ? { ...localDecals, ...remoteDecals }
    : { ...remoteDecals, ...localDecals };

  let nextP1Custom = localSettings.p1Custom;
  if ((!localSettings.nameChosen || isFreshLocalGuest) && remote.p1Custom) {
    const sanitized = sanitizeCustomization(remote.p1Custom, localSettings.p1Custom);
    if (!mergedCars.includes(sanitized.model)) {
      sanitized.model = 'octane';
    }
    nextP1Custom = sanitized;
  }

  if (Array.isArray(remote.usedRedeemCodes) && remote.usedRedeemCodes.length > 0) {
    addUsedRedeemCodes(remote.usedRedeemCodes);
  }
  const restoredPlayerId =
    isFreshLocalGuest && typeof remote.playerId === 'string'
      ? setPersistedPlayerId(remote.playerId) ?? undefined
      : undefined;

  const nextSettingsObj: Record<string, unknown> = {
    ...localSettings,
    ...(adoptRemoteName
      ? { playerName: cleanRemoteName, nameChosen: Boolean(remote.nameChosen ?? true) }
      : {}),
    coins: mergedCoins,
    unlockedCars: mergedCars,
    unlockedParts: mergedParts,
    p1Custom: nextP1Custom,
    p1DecalsByCar: mergedDecals,
  };

  const rp = remote.accountProfile;
  const useRemoteRank = Boolean(
    rp && (rp.level > localProfile.level || (rp.level === localProfile.level && rp.xp > localProfile.xp))
  );
  const localTour = loadProgressiveTourState();
  const remoteTourSkipped = Boolean(remote.tourSkipped);
  const remoteTourCompleted = Boolean(remote.tourCompleted) || remoteTourSkipped;
  const remoteMenusDone = Boolean(remote.menusGuideDone) || remoteTourCompleted;
  const mergedTourSkipped = localTour.skipped || remoteTourSkipped;
  const mergedTourCompleted = localTour.completed || remoteTourCompleted || mergedTourSkipped;
  const mergedMenusGuideDone = isRegularMenusGuideDone() || remoteMenusDone;
  const mergedOnboardingDone =
    localProfile.onboardingDone || Boolean(rp?.onboardingDone) || remoteTourCompleted || remoteMenusDone;

  if (mergedMenusGuideDone) {
    markRegularMenusGuideDone();
  }
  const forceEndTour =
    (remoteTourCompleted || remoteTourSkipped) &&
    !localTour.isReplay &&
    (!localTour.completed || (mergedTourSkipped && !localTour.skipped) || localTour.active);
  if (forceEndTour) {
    saveProgressiveTourState({
      ...localTour,
      step: 'completed',
      active: false,
      mandatory: false,
      completed: true,
      skipped: mergedTourSkipped,
      isReplay: false,
    });
  }

  const nextProfile: AccountProfile = {
    level: useRemoteRank && rp ? Math.min(100, Math.max(1, rp.level)) : localProfile.level,
    xp: useRemoteRank && rp ? Math.max(0, rp.xp) : localProfile.xp,
    totalGoals: Math.max(localProfile.totalGoals, rp?.totalGoals || 0),
    totalWins: Math.max(localProfile.totalWins, rp?.totalWins || 0),
    totalMatches: Math.max(localProfile.totalMatches, rp?.totalMatches || 0),
    onboardingDone: mergedOnboardingDone,
    unlockedExclusives: unionStrings(localProfile.unlockedExclusives, rp?.unlockedExclusives),
    ...(localProfile.customSkyName || rp?.customSkyName
      ? { customSkyName: localProfile.customSkyName || rp?.customSkyName }
      : {}),
  };

  const rl = remote.liveOps;
  const remoteRanked = sanitizeRankedStats(rl?.ranked);
  const localRanked = localRankedCheck;
  const remoteGames = remoteRanked.wins + remoteRanked.losses;
  const localGames = localRanked.wins + localRanked.losses;

  const pickedRanked =
    remoteGames > localGames || (isFreshLocalGuest && Boolean(rl?.ranked))
      ? {
          ...remoteRanked,
          peakMmr: Math.max(localRanked.peakMmr, remoteRanked.peakMmr),
          bestWinStreak: Math.max(localRanked.bestWinStreak, remoteRanked.bestWinStreak),
          mvps: Math.max(localRanked.mvps, remoteRanked.mvps),
          goals: Math.max(localRanked.goals, remoteRanked.goals),
          saves: Math.max(localRanked.saves, remoteRanked.saves),
          demos: Math.max(localRanked.demos, remoteRanked.demos),
          claimedSeasonTiers: Array.from(
            new Set([...localRanked.claimedSeasonTiers, ...remoteRanked.claimedSeasonTiers])
          ),
        }
      : {
          ...localRanked,
          peakMmr: Math.max(localRanked.peakMmr, remoteRanked.peakMmr),
          bestWinStreak: Math.max(localRanked.bestWinStreak, remoteRanked.bestWinStreak),
          claimedSeasonTiers: Array.from(
            new Set([...localRanked.claimedSeasonTiers, ...remoteRanked.claimedSeasonTiers])
          ),
        };

  let mergedQuests = localLiveOps.quests;
  if (rl && rl.questDateKey === localLiveOps.questDateKey && Array.isArray(rl.quests)) {
    const remoteById = new Map(rl.quests.map((q) => [q.id, q]));
    mergedQuests = localLiveOps.quests.map((lq) => {
      const rq = remoteById.get(lq.id);
      if (!rq) return lq;
      return {
        ...lq,
        progress: Math.min(lq.target, Math.max(lq.progress, rq.progress || 0)),
        claimed: Boolean(lq.claimed || rq.claimed),
      };
    });
  }

  const nextLiveOps: LiveOpsState = normalizeLiveOpsForToday({
    ...localLiveOps,
    ranked: pickedRanked,
    quests: mergedQuests,
    streakDay:
      rl?.lastClaimDateKey && rl.lastClaimDateKey > localLiveOps.lastClaimDateKey
        ? rl.streakDay
        : localLiveOps.streakDay,
    lastClaimDateKey:
      rl?.lastClaimDateKey && rl.lastClaimDateKey > localLiveOps.lastClaimDateKey
        ? rl.lastClaimDateKey
        : localLiveOps.lastClaimDateKey,
    totalQuestsClaimed: Math.max(localLiveOps.totalQuestsClaimed, rl?.totalQuestsClaimed || 0),
  });

  return {
    changed: true,
    nextSettings: nextSettingsObj as unknown as PersistedGameSettings,
    nextProfile,
    nextLiveOps,
    ...(restoredPlayerId ? { restoredPlayerId } : {}),
    tutorialSync: {
      onboardingDone: mergedOnboardingDone,
      menusGuideDone: mergedMenusGuideDone,
      tourCompleted: mergedTourCompleted,
      tourSkipped: mergedTourSkipped,
      forceEndTour,
    },
  };
}
