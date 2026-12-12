// Shared Competitive Ranked System, 8-Tier Progression, Server-Authoritative MMR Settlement,
// Season Rewards, and Skill-Based Matchmaking (SBMM) Engine.
// Pure TypeScript — safe to import from both Vite React client and Node/tsx server.

export type RankTierId =
  | 'iron'
  | 'copper'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'ruby'
  | 'obsidian'
  | 'legend';

export type MatchSizeMode = '1v1' | '2v2' | '3v3' | '4v4';

export interface RankTierDef {
  id: RankTierId;
  order: number;
  nameAr: string;
  nameEn: string;
  minMmr: number;
  maxMmr: number | null; // null only for Legend
  color: string;
  glowColor: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  seasonCoinsReward: number;
  seasonXpReward: number;
}

export interface RankTierInfo extends RankTierDef {
  nextMmr: number | null;
  division: 'I' | 'II' | 'III';
  progressPct: number;
  isLegend: boolean;
}

export interface RankedMatchHistoryEntry {
  matchId: string;
  playedAt: number;
  mode: MatchSizeMode;
  ranked: boolean;
  won: boolean;
  isMvp: boolean;
  goals: number;
  saves: number;
  shots: number;
  demos: number;
  score: number;
  blueScore: number;
  orangeScore: number;
  mmrBefore: number;
  mmrAfter: number;
  mmrDelta: number;
  tierAfter: RankTierId;
}

export interface RankedStats {
  mmr: number;
  peakMmr: number;
  highestTierId: RankTierId;
  wins: number;
  losses: number;
  mvps: number;
  goals: number;
  saves: number;
  demos: number;
  winStreak: number;
  bestWinStreak: number;
  rankedGamesPlayed: number;
  season: number;
  claimedSeasonTiers: RankTierId[];
  recentMatches: RankedMatchHistoryEntry[];
}

export const CURRENT_RANKED_SEASON = 1;
export const STARTING_MMR = 450; // Starts at Copper I
export const MIN_MMR = 0;
export const MAX_MMR = 10000;
export const BEGINNER_PROTECTION_MATCHES = 5;
export const DEMOTION_GRACE_MMR = 30;
export const QUEUE_TIMEOUT_MS = 90_000;

// Fixed deterministic Season 1 calendar window (rolls cleanly forward per 60-day season if expired)
export const SEASON_1_START_MS = Date.UTC(2026, 11, 1, 0, 0, 0); // Dec 1, 2026 UTC
export const SEASON_DURATION_MS = 60 * 24 * 60 * 60 * 1000;

export const RANK_TIERS: ReadonlyArray<RankTierDef> = [
  {
    id: 'iron',
    order: 0,
    nameAr: 'حديدي',
    nameEn: 'Iron',
    minMmr: 0,
    maxMmr: 400,
    color: '#94a3b8',
    glowColor: 'rgba(148,163,184,0.35)',
    bgClass: 'bg-slate-800/65',
    borderClass: 'border-slate-500/55',
    textClass: 'text-slate-300',
    seasonCoinsReward: 200,
    seasonXpReward: 120,
  },
  {
    id: 'copper',
    order: 1,
    nameAr: 'نحاسي',
    nameEn: 'Copper',
    minMmr: 400,
    maxMmr: 650,
    color: '#d97706',
    glowColor: 'rgba(217,119,6,0.4)',
    bgClass: 'bg-amber-950/55',
    borderClass: 'border-amber-600/60',
    textClass: 'text-amber-400',
    seasonCoinsReward: 350,
    seasonXpReward: 200,
  },
  {
    id: 'silver',
    order: 2,
    nameAr: 'فضي',
    nameEn: 'Silver',
    minMmr: 650,
    maxMmr: 900,
    color: '#e2e8f0',
    glowColor: 'rgba(226,232,240,0.42)',
    bgClass: 'bg-slate-700/55',
    borderClass: 'border-slate-300/60',
    textClass: 'text-slate-100',
    seasonCoinsReward: 550,
    seasonXpReward: 320,
  },
  {
    id: 'gold',
    order: 3,
    nameAr: 'ذهبي',
    nameEn: 'Gold',
    minMmr: 900,
    maxMmr: 1150,
    color: '#facc15',
    glowColor: 'rgba(250,204,21,0.45)',
    bgClass: 'bg-yellow-950/50',
    borderClass: 'border-yellow-400/65',
    textClass: 'text-yellow-300',
    seasonCoinsReward: 850,
    seasonXpReward: 480,
  },
  {
    id: 'platinum',
    order: 4,
    nameAr: 'بلاتيني',
    nameEn: 'Platinum',
    minMmr: 1150,
    maxMmr: 1450,
    color: '#38bdf8',
    glowColor: 'rgba(56,189,248,0.48)',
    bgClass: 'bg-sky-950/55',
    borderClass: 'border-sky-400/65',
    textClass: 'text-sky-300',
    seasonCoinsReward: 1200,
    seasonXpReward: 680,
  },
  {
    id: 'ruby',
    order: 5,
    nameAr: 'ياقوتي',
    nameEn: 'Ruby',
    minMmr: 1450,
    maxMmr: 1750,
    color: '#fb7185',
    glowColor: 'rgba(251,113,133,0.52)',
    bgClass: 'bg-rose-950/55',
    borderClass: 'border-rose-400/70',
    textClass: 'text-rose-300',
    seasonCoinsReward: 1750,
    seasonXpReward: 950,
  },
  {
    id: 'obsidian',
    order: 6,
    nameAr: 'أوبسيديان',
    nameEn: 'Obsidian',
    minMmr: 1750,
    maxMmr: 2100,
    color: '#a855f7',
    glowColor: 'rgba(168,85,247,0.55)',
    bgClass: 'bg-purple-950/60',
    borderClass: 'border-purple-400/70',
    textClass: 'text-purple-200',
    seasonCoinsReward: 2500,
    seasonXpReward: 1350,
  },
  {
    id: 'legend',
    order: 7,
    nameAr: 'أسطورة',
    nameEn: 'Legend',
    minMmr: 2100,
    maxMmr: null,
    color: '#fbbf24',
    glowColor: 'rgba(251,191,36,0.72)',
    bgClass: 'bg-gradient-to-br from-amber-950/75 via-orange-950/60 to-rose-950/70',
    borderClass: 'border-amber-300/85',
    textClass: 'text-amber-200',
    seasonCoinsReward: 4000,
    seasonXpReward: 2200,
  },
];

export function clampMmr(raw: unknown, fallback = STARTING_MMR): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(MIN_MMR, Math.min(MAX_MMR, Math.round(n)));
}

export function getRankTierDefById(id: string | null | undefined): RankTierDef {
  return RANK_TIERS.find((t) => t.id === id) ?? RANK_TIERS[0];
}

export function getRankTierOrder(id: RankTierId): number {
  return getRankTierDefById(id).order;
}

export function getRankTierInfo(rawMmr: number, demotionShieldTier?: RankTierId): RankTierInfo {
  const mmr = clampMmr(rawMmr, STARTING_MMR);
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (mmr >= RANK_TIERS[i].minMmr) idx = i;
  }

  // Optional demotion shield: hold current tier if player dipped by <= DEMOTION_GRACE_MMR
  if (demotionShieldTier) {
    const shieldIdx = RANK_TIERS.findIndex((t) => t.id === demotionShieldTier);
    if (shieldIdx > idx) {
      const shieldTier = RANK_TIERS[shieldIdx];
      if (mmr >= shieldTier.minMmr - DEMOTION_GRACE_MMR) {
        idx = shieldIdx;
      }
    }
  }

  const tier = RANK_TIERS[idx];
  const next = RANK_TIERS[idx + 1] ?? null;
  const span = next ? Math.max(1, next.minMmr - tier.minMmr) : 400;
  const localDelta = Math.max(0, mmr - tier.minMmr);
  const ratio = next ? Math.max(0, Math.min(1, localDelta / span)) : 1;
  const division: 'I' | 'II' | 'III' = !next
    ? 'III'
    : ratio < 0.34
      ? 'I'
      : ratio < 0.67
        ? 'II'
        : 'III';

  return {
    ...tier,
    nextMmr: next ? next.minMmr : null,
    division,
    progressPct: Math.round(ratio * 100),
    isLegend: tier.id === 'legend',
  };
}

export function createDefaultRankedStats(): RankedStats {
  const startTier = getRankTierInfo(STARTING_MMR).id;
  return {
    mmr: STARTING_MMR,
    peakMmr: STARTING_MMR,
    highestTierId: startTier,
    wins: 0,
    losses: 0,
    mvps: 0,
    goals: 0,
    saves: 0,
    demos: 0,
    winStreak: 0,
    bestWinStreak: 0,
    rankedGamesPlayed: 0,
    season: CURRENT_RANKED_SEASON,
    claimedSeasonTiers: [],
    recentMatches: [],
  };
}

export function sanitizeRankedStats(raw?: Partial<RankedStats> | null): RankedStats {
  const def = createDefaultRankedStats();
  if (!raw || typeof raw !== 'object') return def;
  const mmr = clampMmr(raw.mmr, def.mmr);
  const peakMmr = Math.max(mmr, clampMmr(raw.peakMmr, mmr));
  const currentTier = getRankTierInfo(mmr).id;
  const peakTier = getRankTierInfo(peakMmr).id;
  const rawHighest = typeof raw.highestTierId === 'string' ? getRankTierDefById(raw.highestTierId).id : peakTier;
  const highestTierId =
    getRankTierOrder(rawHighest) >= getRankTierOrder(peakTier)
      ? rawHighest
      : getRankTierOrder(peakTier) >= getRankTierOrder(currentTier)
        ? peakTier
        : currentTier;

  const winStreak =
    typeof raw.winStreak === 'number' && Number.isFinite(raw.winStreak)
      ? Math.max(0, Math.min(100, Math.round(raw.winStreak)))
      : 0;
  const bestWinStreak = Math.max(
    winStreak,
    typeof raw.bestWinStreak === 'number' && Number.isFinite(raw.bestWinStreak)
      ? Math.max(0, Math.min(100, Math.round(raw.bestWinStreak)))
      : 0
  );

  const wins = typeof raw.wins === 'number' && Number.isFinite(raw.wins) ? Math.max(0, Math.round(raw.wins)) : 0;
  const losses =
    typeof raw.losses === 'number' && Number.isFinite(raw.losses) ? Math.max(0, Math.round(raw.losses)) : 0;
  const rankedGamesPlayed =
    typeof raw.rankedGamesPlayed === 'number' && Number.isFinite(raw.rankedGamesPlayed)
      ? Math.max(0, Math.round(raw.rankedGamesPlayed))
      : wins + losses;

  const claimedSeasonTiers: RankTierId[] = Array.isArray(raw.claimedSeasonTiers)
    ? Array.from(
        new Set(
          raw.claimedSeasonTiers.filter((t): t is RankTierId =>
            RANK_TIERS.some((defTier) => defTier.id === t)
          )
        )
      )
    : [];

  const recentMatches: RankedMatchHistoryEntry[] = Array.isArray(raw.recentMatches)
    ? raw.recentMatches
        .filter((m): m is RankedMatchHistoryEntry => Boolean(m && typeof m === 'object' && typeof m.matchId === 'string'))
        .slice(0, 20)
        .map((m) => ({
          matchId: String(m.matchId).slice(0, 64),
          playedAt: typeof m.playedAt === 'number' && Number.isFinite(m.playedAt) ? m.playedAt : Date.now(),
          mode: m.mode === '2v2' || m.mode === '3v3' || m.mode === '4v4' ? m.mode : '1v1',
          ranked: Boolean(m.ranked),
          won: Boolean(m.won),
          isMvp: Boolean(m.isMvp),
          goals: Math.max(0, Math.min(50, Math.round(Number(m.goals) || 0))),
          saves: Math.max(0, Math.min(50, Math.round(Number(m.saves) || 0))),
          shots: Math.max(0, Math.min(100, Math.round(Number(m.shots) || 0))),
          demos: Math.max(0, Math.min(50, Math.round(Number(m.demos) || 0))),
          score: Math.max(0, Math.min(10000, Math.round(Number(m.score) || 0))),
          blueScore: Math.max(0, Math.min(99, Math.round(Number(m.blueScore) || 0))),
          orangeScore: Math.max(0, Math.min(99, Math.round(Number(m.orangeScore) || 0))),
          mmrBefore: clampMmr(m.mmrBefore, mmr),
          mmrAfter: clampMmr(m.mmrAfter, mmr),
          mmrDelta: Math.round(Number(m.mmrDelta) || 0),
          tierAfter: getRankTierDefById(m.tierAfter).id,
        }))
    : [];

  return {
    mmr,
    peakMmr,
    highestTierId,
    wins,
    losses,
    mvps: typeof raw.mvps === 'number' && Number.isFinite(raw.mvps) ? Math.max(0, Math.round(raw.mvps)) : 0,
    goals: typeof raw.goals === 'number' && Number.isFinite(raw.goals) ? Math.max(0, Math.round(raw.goals)) : 0,
    saves: typeof raw.saves === 'number' && Number.isFinite(raw.saves) ? Math.max(0, Math.round(raw.saves)) : 0,
    demos: typeof raw.demos === 'number' && Number.isFinite(raw.demos) ? Math.max(0, Math.round(raw.demos)) : 0,
    winStreak,
    bestWinStreak,
    rankedGamesPlayed,
    season: CURRENT_RANKED_SEASON,
    claimedSeasonTiers,
    recentMatches,
  };
}

export function getSeasonInfo(nowMs = Date.now()): {
  season: number;
  nameAr: string;
  nameEn: string;
  endsAtMs: number;
  daysRemaining: number;
  hoursRemaining: number;
} {
  const elapsed = Math.max(0, nowMs - SEASON_1_START_MS);
  const cycle = Math.floor(elapsed / SEASON_DURATION_MS);
  const season = CURRENT_RANKED_SEASON + cycle;
  const endsAtMs = SEASON_1_START_MS + (cycle + 1) * SEASON_DURATION_MS;
  const remMs = Math.max(0, endsAtMs - nowMs);
  const daysRemaining = Math.floor(remMs / (24 * 60 * 60 * 1000));
  const hoursRemaining = Math.floor((remMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  return {
    season,
    nameAr: season === 1 ? 'الموسم 1 · فجر الأبطال' : `الموسم ${season}`,
    nameEn: season === 1 ? 'Season 1 · Dawn of Champions' : `Season ${season}`,
    endsAtMs,
    daysRemaining,
    hoursRemaining,
  };
}

export function getCurrentSeasonMeta(nowMs = Date.now()): {
  id: number;
  daysLeft: number;
  hoursLeft: number;
  titleAr: string;
  titleEn: string;
  endsAtMs: number;
} {
  const info = getSeasonInfo(nowMs);
  return {
    id: info.season,
    daysLeft: info.daysRemaining,
    hoursLeft: info.hoursRemaining,
    titleAr: info.nameAr,
    titleEn: info.nameEn,
    endsAtMs: info.endsAtMs,
  };
}

export function computePlayerMatchScore(stats: {
  goals: number;
  saves: number;
  shots: number;
  demos: number;
}): number {
  const g = Math.max(0, Math.min(50, Math.round(stats.goals || 0)));
  const sv = Math.max(0, Math.min(50, Math.round(stats.saves || 0)));
  const sh = Math.max(0, Math.min(100, Math.round(stats.shots || 0)));
  const dm = Math.max(0, Math.min(50, Math.round(stats.demos || 0)));
  return g * 100 + sv * 55 + dm * 35 + sh * 15;
}

export interface MatchSettlementInput {
  matchId: string;
  mode: MatchSizeMode;
  ranked: boolean;
  won: boolean;
  isMvp: boolean;
  goals: number;
  saves: number;
  shots: number;
  demos: number;
  blueScore: number;
  orangeScore: number;
  opponentAvgMmr?: number;
  participantCount: number;
  playedAt?: number;
}

export interface MatchSettlementResult {
  nextStats: RankedStats;
  mmrBefore: number;
  mmrAfter: number;
  mmrDelta: number;
  streakBonus: number;
  mvpBonus: number;
  beginnerProtectionApplied: boolean;
  tierBefore: RankTierInfo;
  tierAfter: RankTierInfo;
  promoted: boolean;
  demoted: boolean;
  duplicateIgnored: boolean;
}

export function isBeginnerProtected(rankedGamesPlayed: number): boolean {
  return rankedGamesPlayed < BEGINNER_PROTECTION_MATCHES;
}

export function computeRankedMatchSettlement(
  currentRaw: RankedStats,
  input: MatchSettlementInput
): MatchSettlementResult {
  const current = sanitizeRankedStats(currentRaw);
  const mmrBefore = current.mmr;
  const tierBefore = getRankTierInfo(mmrBefore, current.highestTierId);

  // Idempotency guard against duplicate settlement of the same matchId
  if (input.matchId && current.recentMatches.some((m) => m.matchId === input.matchId)) {
    return {
      nextStats: current,
      mmrBefore,
      mmrAfter: mmrBefore,
      mmrDelta: 0,
      streakBonus: 0,
      mvpBonus: 0,
      beginnerProtectionApplied: false,
      tierBefore,
      tierAfter: tierBefore,
      promoted: false,
      demoted: false,
      duplicateIgnored: true,
    };
  }

  const goals = Math.max(0, Math.min(50, Math.round(input.goals || 0)));
  const saves = Math.max(0, Math.min(50, Math.round(input.saves || 0)));
  const shots = Math.max(0, Math.min(100, Math.round(input.shots || 0)));
  const demos = Math.max(0, Math.min(50, Math.round(input.demos || 0)));
  const score = computePlayerMatchScore({ goals, saves, shots, demos });
  const isRealMultiplayer = input.participantCount >= 2;
  const qualifiedMvp = Boolean(input.isMvp && isRealMultiplayer && score > 0);
  const oppAvg = clampMmr(input.opponentAvgMmr ?? mmrBefore, mmrBefore);
  const ratingDiffAdjust = Math.max(-6, Math.min(6, Math.round((oppAvg - mmrBefore) / 70)));

  let mmrDelta = 0;
  let streakBonus = 0;
  let mvpBonus = 0;
  let beginnerProtectionApplied = false;
  let nextWinStreak = current.winStreak;
  let nextWins = current.wins;
  let nextLosses = current.losses;
  let nextRankedGames = current.rankedGamesPlayed;

  // MMR only moves on real multiplayer matches (>= 2 real participants)
  if (isRealMultiplayer) {
    const modeScale = input.ranked ? 1.0 : 0.35;
    if (input.won) {
      nextWinStreak = current.winStreak + 1;
      nextWins += 1;
      streakBonus = input.ranked && nextWinStreak >= 2 ? Math.min(12, (nextWinStreak - 1) * 3) : 0;
      mvpBonus = input.ranked && qualifiedMvp ? 6 : qualifiedMvp ? 2 : 0;
      const baseWin = Math.round((24 + ratingDiffAdjust) * modeScale);
      mmrDelta = Math.max(4, baseWin + streakBonus + mvpBonus);
    } else {
      nextWinStreak = 0;
      nextLosses += 1;
      const baseLoss = Math.round((18 - ratingDiffAdjust) * modeScale);
      mvpBonus = input.ranked && qualifiedMvp ? 4 : 0;
      let rawLoss = Math.max(4, baseLoss - mvpBonus);
      if (input.ranked && isBeginnerProtected(current.rankedGamesPlayed)) {
        beginnerProtectionApplied = true;
        rawLoss = Math.max(3, Math.floor(rawLoss * 0.5));
      }
      mmrDelta = -rawLoss;
    }
    if (input.ranked) {
      nextRankedGames += 1;
    }
  }

  let mmrAfter = clampMmr(mmrBefore + mmrDelta, mmrBefore);

  // Beginner Protection & Demotion Shield floor checks
  if (beginnerProtectionApplied) {
    const floor = tierBefore.minMmr;
    if (mmrAfter < floor) {
      mmrAfter = floor;
      mmrDelta = mmrAfter - mmrBefore;
    }
  }

  const nextPeakMmr = Math.max(current.peakMmr, mmrAfter);
  const rawAfterTier = getRankTierInfo(mmrAfter);
  const tierAfter = getRankTierInfo(
    mmrAfter,
    rawAfterTier.order < tierBefore.order && mmrAfter >= tierBefore.minMmr - DEMOTION_GRACE_MMR
      ? tierBefore.id
      : undefined
  );
  const highestTierId =
    tierAfter.order > getRankTierOrder(current.highestTierId) ? tierAfter.id : current.highestTierId;

  const entry: RankedMatchHistoryEntry = {
    matchId: input.matchId || `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    playedAt: input.playedAt ?? Date.now(),
    mode: input.mode,
    ranked: Boolean(input.ranked && isRealMultiplayer),
    won: Boolean(input.won),
    isMvp: qualifiedMvp,
    goals,
    saves,
    shots,
    demos,
    score,
    blueScore: Math.max(0, Math.min(99, Math.round(input.blueScore || 0))),
    orangeScore: Math.max(0, Math.min(99, Math.round(input.orangeScore || 0))),
    mmrBefore,
    mmrAfter,
    mmrDelta,
    tierAfter: tierAfter.id,
  };

  const nextStats: RankedStats = {
    ...current,
    mmr: mmrAfter,
    peakMmr: nextPeakMmr,
    highestTierId,
    wins: nextWins,
    losses: nextLosses,
    mvps: current.mvps + (qualifiedMvp ? 1 : 0),
    goals: current.goals + goals,
    saves: current.saves + saves,
    demos: current.demos + demos,
    winStreak: nextWinStreak,
    bestWinStreak: Math.max(current.bestWinStreak, nextWinStreak),
    rankedGamesPlayed: nextRankedGames,
    season: CURRENT_RANKED_SEASON,
    recentMatches: [entry, ...current.recentMatches].slice(0, 20),
  };

  return {
    nextStats,
    mmrBefore,
    mmrAfter,
    mmrDelta,
    streakBonus,
    mvpBonus,
    beginnerProtectionApplied,
    tierBefore,
    tierAfter,
    promoted: tierAfter.order > tierBefore.order,
    demoted: tierAfter.order < tierBefore.order,
    duplicateIgnored: false,
  };
}

// ==================== Real-Player SBMM Queue Evaluator ====================

export interface SbmmQueueCandidate {
  id: string;
  socialId: string;
  token: string;
  mode: MatchSizeMode;
  ranked: boolean;
  mmr: number;
  rankedGamesPlayed?: number;
  joinedAt: number;
}

export interface SbmmMatchedGroup<T extends SbmmQueueCandidate> {
  mode: MatchSizeMode;
  ranked: boolean;
  players: T[];
  blueTeam: T[];
  orangeTeam: T[];
  avgMmr: number;
}

export function getRequiredPlayersForMode(mode: MatchSizeMode): number {
  return mode === '1v1' ? 2 : mode === '2v2' ? 4 : mode === '3v3' ? 6 : 8;
}

export function getQueueSearchWindowMmr(waitMs: number): number {
  const sec = Math.max(0, Math.floor(waitMs / 1000));
  if (sec >= 45) return 5000; // Fallback wide real-player window after 45s wait (never spawns bots)
  return Math.min(900, 120 + Math.floor(sec / 5) * 70);
}

/**
 * Evaluates all waiting real players and pops balanced matches whenever a valid
 * full set of real human players exists within mutually expanded SBMM MMR windows.
 * Never invents fake players or bots.
 */
export function evaluateSbmmQueueMatches<T extends SbmmQueueCandidate>(
  queue: ReadonlyArray<T>,
  nowMs = Date.now()
): SbmmMatchedGroup<T>[] {
  const buckets = new Map<string, T[]>();
  const seenKeys = new Set<string>();

  for (const item of queue) {
    const dedupeKey = item.socialId ? `sid:${item.socialId}` : `tok:${item.token}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);
    const key = `${item.mode}|${item.ranked ? 'R' : 'C'}`;
    let list = buckets.get(key);
    if (!list) {
      list = [];
      buckets.set(key, list);
    }
    list.push(item);
  }

  const groups: SbmmMatchedGroup<T>[] = [];

  for (const [, rawList] of buckets) {
    if (rawList.length === 0) continue;
    const mode = rawList[0].mode;
    const ranked = rawList[0].ranked;
    const needed = getRequiredPlayersForMode(mode);
    if (rawList.length < needed) continue;

    // Sort oldest waiting players first so longest waiters anchor match formation
    const pool = [...rawList].sort((a, b) => a.joinedAt - b.joinedAt);
    const usedIds = new Set<string>();

    for (let i = 0; i < pool.length; i++) {
      const anchor = pool[i];
      if (usedIds.has(anchor.id)) continue;

      const anchorWin = getQueueSearchWindowMmr(nowMs - anchor.joinedAt);
      const candidates = pool
        .filter((p) => {
          if (p.id === anchor.id || usedIds.has(p.id)) return false;
          if (anchor.socialId && p.socialId && anchor.socialId === p.socialId) return false;
          if (anchor.token && p.token && anchor.token === p.token) return false;
          const pWin = getQueueSearchWindowMmr(nowMs - p.joinedAt);
          const allowedDiff = Math.max(anchorWin, pWin);
          return Math.abs(p.mmr - anchor.mmr) <= allowedDiff;
        })
        .sort((a, b) => {
          // Prefer closest MMR; tie-break by longest wait time
          const diffA = Math.abs(a.mmr - anchor.mmr);
          const diffB = Math.abs(b.mmr - anchor.mmr);
          if (diffA !== diffB) return diffA - diffB;
          return a.joinedAt - b.joinedAt;
        });

      if (candidates.length + 1 < needed) continue;

      const selected = [anchor, ...candidates.slice(0, needed - 1)];
      for (const p of selected) usedIds.add(p.id);

      // Snake-draft sorted by MMR so Blue & Orange average MMR stays tightly balanced
      const byMmr = [...selected].sort((a, b) => b.mmr - a.mmr);
      const blueTeam: T[] = [];
      const orangeTeam: T[] = [];
      for (let idx = 0; idx < byMmr.length; idx++) {
        // 0->Blue, 1->Orange, 2->Orange, 3->Blue, ...
        const round = Math.floor(idx / 2);
        const pickBlue = round % 2 === 0 ? idx % 2 === 0 : idx % 2 === 1;
        if (pickBlue && blueTeam.length < needed / 2) {
          blueTeam.push(byMmr[idx]);
        } else if (orangeTeam.length < needed / 2) {
          orangeTeam.push(byMmr[idx]);
        } else {
          blueTeam.push(byMmr[idx]);
        }
      }

      const avgMmr = Math.round(selected.reduce((s, p) => s + p.mmr, 0) / selected.length);
      groups.push({
        mode,
        ranked,
        players: selected,
        blueTeam,
        orangeTeam,
        avgMmr,
      });
    }
  }

  return groups;
}
