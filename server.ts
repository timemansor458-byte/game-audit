import crypto from 'crypto';
import dgram from 'dgram';
import dns from 'dns/promises';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  computeRankedMatchSettlement,
  createDefaultRankedStats,
  evaluateSbmmQueueMatches,
  getCurrentSeasonMeta,
  getQueueSearchWindowMmr,
  getRequiredPlayersForMode,
  getRankTierInfo,
  QUEUE_TIMEOUT_MS,
  sanitizeRankedStats,
  STARTING_MMR,
  type MatchSizeMode,
  type RankedMatchHistoryEntry,
  type RankedStats,
  type RankTierId,
} from './src/stadium/rankedSystem.ts';
import {
  ACTIVE_EVENT_ANNOUNCEMENT,
  ACTIVE_UPDATE_ANNOUNCEMENT,
  DEFAULT_NOTIFICATION_PREFERENCES,
  getDefaultRouteForCategory,
  isNotificationCategoryEnabled,
  normalizeNotificationRoute,
  sanitizeNotificationPreferences,
  type AppNotificationPayload,
  type NotificationCategory,
  type NotificationPreferences,
  type NotificationRoute,
} from './src/stadium/notificationTypes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const UDP_DISCOVERY_PORT = 41234;
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  ((process.env.npm_lifecycle_event === 'start' || process.argv.includes('--prod')) &&
    fs.existsSync(path.resolve(__dirname, 'dist', 'index.html')));
const SERVER_INSTANCE_ID = Math.random().toString(36).slice(2, 10);

interface PlayerCustomPayload {
  model: string;
  bodyColor: string;
  accentColor: string;
  boostColor: string;
  wheelFinish: string;
  paintFinish?: string;
  wheelStyle?: string;
  wheelColor?: string;
  exhaustStyle?: string;
  exhaustSmokeColor?: string;
  exhaustSmokeIntensity?: number;
  chassisTrimStyle?: string;
  decalStyle?: string;
  decalColor?: string;
  topperStyle?: string;
  antennaId?: string;
  plateText?: string;
  skyText?: string;
  goalExplosion?: string;
}

type MatchSize = '1v1' | '2v2' | '3v3' | '4v4';
type SlotIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
type TeamChoice = 'blue' | 'orange' | 'spectate';
type ArenaLayout = 'classic' | 'long' | 'compact' | 'wide' | 'grand' | 'oasis' | 'skydeck';

interface SlotEntry {
  slotIndex: SlotIndex;
  team: 'blue' | 'orange';
  playerId: string | null;
  socialId?: string;
  playerName: string;
  isBot: boolean;
  isHost: boolean;
  custom: PlayerCustomPayload;
}

interface RoomMember {
  id: string;
  token: string;
  socialId?: string;
  name: string;
  role: 'host' | 'guest';
  custom: PlayerCustomPayload;
  slotIndex: SlotIndex | null;
  ws: WebSocket;
  lastSeen: number;
  connected: boolean;
  disconnectedAt: number | null;
}

interface GameRoom {
  code: string;
  name: string;
  hostName: string;
  hostToken: string;
  hostDisconnectedAt: number | null;
  mapTheme: 'cyber' | 'sunset' | 'orbital';
  arenaLayout: ArenaLayout;
  durationSec: number;
  matchSize: MatchSize;
  maxPlayers: number;
  passwordSalt: string;
  passwordHash: string;
  isPrivate: boolean;
  botFill: boolean;
  status: 'waiting' | 'playing';
  createdAt: number;
  host: RoomMember;
  members: Map<string, RoomMember>; // Includes host + all guests
  slots: SlotEntry[];
  rematchVotes: Set<string>;
  autoStartTimer?: ReturnType<typeof setTimeout> | null;
  isRankedMatch?: boolean;
  activeMatchId?: string | null;
}

interface SerializedRoomMember {
  clientId: string;
  socialId?: string;
  name: string;
  role: 'host' | 'guest';
  slotIndex: SlotIndex | null;
  custom?: PlayerCustomPayload;
}

interface SerializedRoom {
  code: string;
  name: string;
  hostName: string;
  guestName: string | null;
  mapTheme: 'cyber' | 'sunset' | 'orbital';
  arenaLayout: ArenaLayout;
  durationSec: number;
  matchSize: MatchSize;
  hasPassword: boolean;
  isPrivate?: boolean;
  botFill: boolean;
  playerCount: number;
  maxPlayers: number;
  status: 'waiting' | 'playing';
  createdAt: number;
  slots: SlotEntry[];
  members?: SerializedRoomMember[];
  hostIp?: string;
  wsUrl?: string;
  isRemote?: boolean;
  isRankedMatch?: boolean;
  activeMatchId?: string | null;
}

const DEFAULT_SLOT_CUSTOMS: ReadonlyArray<PlayerCustomPayload> = [
  { model: 'octane', bodyColor: '#0b57c4', accentColor: '#38bdf8', boostColor: 'fire', wheelFinish: 'alloy' },
  { model: 'fennec', bodyColor: '#0284c7', accentColor: '#4ade80', boostColor: 'blue', wheelFinish: 'alloy' },
  { model: 'breakout', bodyColor: '#1d4ed8', accentColor: '#60a5fa', boostColor: 'blue', wheelFinish: 'carbon' },
  { model: 'cyclone', bodyColor: '#0369a1', accentColor: '#22d3ee', boostColor: 'emerald', wheelFinish: 'alloy' },
  { model: 'octane', bodyColor: '#ea580c', accentColor: '#fbbf24', boostColor: 'fire', wheelFinish: 'alloy' },
  { model: 'dominus', bodyColor: '#dc2626', accentColor: '#fbbf24', boostColor: 'fire', wheelFinish: 'gold' },
  { model: 'takumi', bodyColor: '#c2410c', accentColor: '#fde047', boostColor: 'fire', wheelFinish: 'alloy' },
  { model: 'veneno', bodyColor: '#b91c1c', accentColor: '#fb923c', boostColor: 'purple', wheelFinish: 'gold' },
];

const DEFAULT_BOT_NAMES = [
  'روبوت أزرق 1',
  'روبوت أزرق 2',
  'روبوت أزرق 3',
  'روبوت أزرق 4',
  'روبوت برتقالي 1',
  'روبوت برتقالي 2',
  'روبوت برتقالي 3',
  'روبوت برتقالي 4',
] as const;

function parseMatchSize(raw: unknown): MatchSize {
  if (raw === '2v2' || raw === '3v3' || raw === '4v4') return raw;
  return '1v1';
}

function getTeamCap(size: MatchSize): number {
  if (size === '4v4') return 4;
  if (size === '3v3') return 3;
  if (size === '2v2') return 2;
  return 1;
}

function makeBotSlot(slotIndex: SlotIndex): SlotEntry {
  return {
    slotIndex,
    team: slotIndex < 4 ? 'blue' : 'orange',
    playerId: null,
    playerName: DEFAULT_BOT_NAMES[slotIndex],
    isBot: true,
    isHost: false,
    custom: { ...DEFAULT_SLOT_CUSTOMS[slotIndex] },
  };
}

function createInitialSlots(): SlotEntry[] {
  return [
    makeBotSlot(0),
    makeBotSlot(1),
    makeBotSlot(2),
    makeBotSlot(3),
    makeBotSlot(4),
    makeBotSlot(5),
    makeBotSlot(6),
    makeBotSlot(7),
  ];
}

const HOST_DISCONNECT_GRACE_MS = 120_000;
const GUEST_DISCONNECT_GRACE_MS = 25_000;
const rooms = new Map<string, GameRoom>();
const discoveredRemoteRooms = new Map<string, { room: SerializedRoom; expiresAt: number }>();
const clientMeta = new WeakMap<
  WebSocket,
  {
    id: string;
    token: string;
    roomCode: string | null;
    role: 'host' | 'guest' | null;
    alive: boolean;
    missedPings: number;
    socialPlayerId?: string;
  }
>();
const lobbySubscribers = new Set<WebSocket>();

interface QuickMatchTicket {
  ws: WebSocket;
  meta: {
    id: string;
    token: string;
    roomCode: string | null;
    role: 'host' | 'guest' | null;
    alive: boolean;
    missedPings: number;
    socialPlayerId?: string;
  };
  name: string;
  socialId?: string;
  custom: PlayerCustomPayload;
  matchSize: MatchSize;
  ranked: boolean;
  mmr: number;
  mapTheme: 'cyber' | 'sunset' | 'orbital';
  arenaLayout: ArenaLayout;
  durationSec: number;
  joinedAt: number;
}

interface ServerMatchSession {
  matchId: string;
  roomCode: string;
  ranked: boolean;
  mode: MatchSizeMode;
  participantTokens: Set<string>;
  participantSocialIds: Set<string>;
  blueAvgMmr: number;
  orangeAvgMmr: number;
  startedAt: number;
}

const quickMatchQueue = new Map<WebSocket, QuickMatchTicket>();
const serverMatchSessions = new Map<string, ServerMatchSession>();

function generateMatchSessionId(): string {
  return `m_${Date.now().toString(36)}_${crypto.randomBytes(5).toString('hex')}`;
}

function recordRoomMatchSession(room: GameRoom, avgMmrByTeam?: { blue: number; orange: number }): string {
  const matchId = generateMatchSessionId();
  room.activeMatchId = matchId;
  const participantTokens = new Set<string>();
  const participantSocialIds = new Set<string>();
  for (const m of room.members.values()) {
    participantTokens.add(m.token);
    if (m.socialId) participantSocialIds.add(m.socialId);
  }
  serverMatchSessions.set(matchId, {
    matchId,
    roomCode: room.code,
    ranked: Boolean(room.isRankedMatch),
    mode: room.matchSize,
    participantTokens,
    participantSocialIds,
    blueAvgMmr: avgMmrByTeam?.blue ?? STARTING_MMR,
    orangeAvgMmr: avgMmrByTeam?.orange ?? STARTING_MMR,
    startedAt: Date.now(),
  });
  // Bound session map size cleanly
  if (serverMatchSessions.size > 1500) {
    const oldestKey = serverMatchSessions.keys().next().value;
    if (oldestKey) serverMatchSessions.delete(oldestKey);
  }
  return matchId;
}

function broadcastQuickMatchBucketStatus(matchSize: MatchSize, ranked: boolean) {
  const now = Date.now();
  const bucket: QuickMatchTicket[] = [];
  for (const [sock, t] of quickMatchQueue.entries()) {
    if (sock.readyState !== WebSocket.OPEN) {
      quickMatchQueue.delete(sock);
      continue;
    }
    if (t.matchSize === matchSize && t.ranked === ranked) {
      bucket.push(t);
    }
  }
  const neededPlayers = getRequiredPlayersForMode(matchSize);
  for (const t of bucket) {
    const waitMs = Math.max(0, now - t.joinedAt);
    sendJson(t.ws, {
      type: 'quick_match_status',
      queued: true,
      queueSize: bucket.length,
      matchSize,
      ranked,
      elapsedSec: Math.floor(waitMs / 1000),
      windowMmr: getQueueSearchWindowMmr(waitMs),
      neededPlayers,
    });
  }
}

function removeFromQuickMatchQueue(ws: WebSocket, notifyCaller: boolean) {
  const existing = quickMatchQueue.get(ws);
  if (!existing) {
    if (notifyCaller && ws.readyState === WebSocket.OPEN) {
      sendJson(ws, {
        type: 'quick_match_status',
        queued: false,
        queueSize: 0,
        matchSize: '1v1',
        ranked: false,
      });
    }
    return;
  }
  quickMatchQueue.delete(ws);
  if (notifyCaller && ws.readyState === WebSocket.OPEN) {
    sendJson(ws, {
      type: 'quick_match_status',
      queued: false,
      queueSize: 0,
      matchSize: existing.matchSize,
      ranked: existing.ranked,
    });
  }
  broadcastQuickMatchBucketStatus(existing.matchSize, existing.ranked);
}

// ==================== Online Social & Friends Directory Store ====================

const MAX_SOCIAL_PLAYERS = 2000;
const MAX_SOCIAL_FRIENDS = 60;
const MAX_SOCIAL_REQUESTS = 30;
const MAX_INVITES_PER_PLAYER = 20;
const MAX_ICE_PER_SIDE = 32;
const MAX_RENEG_PER_SIGNAL = 24;
const SOCIAL_INVITE_TTL_MS = 5 * 60 * 1000;
const SOCIAL_ACCEPTED_SIGNAL_TTL_MS = 4 * 60 * 60 * 1000;
const SOCIAL_PLAYER_TTL_MS = 24 * 60 * 60 * 1000;

interface SocialFriendRequestRecord {
  fromId: string;
  fromName: string;
  createdAt: number;
}

interface SocialOutgoingRequestRecord {
  toId: string;
  toName: string;
  createdAt: number;
}

interface SocialLobbyInviteRecord {
  inviteId: string;
  fromId: string;
  fromName: string;
  fromCustom: Record<string, unknown>;
  roomCode?: string;
  roomConfig: {
    name: string;
    mapTheme: 'cyber' | 'sunset' | 'orbital';
    arenaLayout: ArenaLayout;
    durationSec: number;
    matchSize: MatchSize;
    botFill: boolean;
  };
  offerSdp: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAt: number;
}

interface SocialPlayerRecord {
  id: string;
  name: string;
  email?: string;
  emailVerified?: boolean;
  emailPasswordSalt?: string;
  emailPasswordHash?: string;
  cloudSavePayload?: string;
  cloudSaveUpdatedAt?: number;
  online: boolean;
  statusText: string;
  lastSeen: number;
  mmr?: number;
  peakMmr?: number;
  highestTierId?: RankTierId;
  wins?: number;
  losses?: number;
  mvps?: number;
  goals?: number;
  saves?: number;
  demos?: number;
  winStreak?: number;
  bestWinStreak?: number;
  rankedGamesPlayed?: number;
  claimedSeasonTiers?: RankTierId[];
  recentMatches?: RankedMatchHistoryEntry[];
  settledMatchIds?: string[];
  level?: number;
  rankedUpdatedAt?: number;
  custom?: Record<string, unknown>;
  friends: Set<string>;
  requests: Map<string, SocialFriendRequestRecord>;
  outgoing: Map<string, SocialOutgoingRequestRecord>;
  invites: Map<string, SocialLobbyInviteRecord>;
  fcmTokens?: FcmDeviceTokenRecord[];
  notificationPrefs?: NotificationPreferences;
  notificationDedupLog?: Record<string, number>;
  notificationInbox?: AppNotificationPayload[];
  lastPushSentAt?: number;
}

interface FcmDeviceTokenRecord {
  token: string;
  platform: 'android' | 'web' | 'ios';
  lang?: 'ar' | 'en';
  firebaseUid?: string;
  deviceLabel?: string;
  updatedAt: number;
}

interface PendingEmailOtp {
  codeHash: string;
  salt: string;
  email: string;
  playerId: string;
  passwordSalt: string;
  passwordHash: string;
  expiresAt: number;
  attempts: number;
}

const pendingEmailOtps = new Map<string, PendingEmailOtp>();

const EMAIL_AUTH_FAIL_WINDOW_MS = 5 * 60_000;
const EMAIL_AUTH_FAIL_MAX = 5;
const EMAIL_AUTH_LOCKOUT_MS = 120_000;
const emailAuthRateLimiter = new Map<string, { failures: number[]; blockedUntil: number }>();

function getEmailAuthLockoutWaitSec(key: string): number {
  const entry = emailAuthRateLimiter.get(key);
  if (!entry) return 0;
  const now = Date.now();
  if (entry.blockedUntil > now) {
    return Math.ceil((entry.blockedUntil - now) / 1000);
  }
  return 0;
}

function recordEmailAuthFailure(key: string): number {
  const now = Date.now();
  let entry = emailAuthRateLimiter.get(key);
  if (!entry) {
    entry = { failures: [], blockedUntil: 0 };
    emailAuthRateLimiter.set(key, entry);
  }
  entry.failures = entry.failures.filter((t) => now - t <= EMAIL_AUTH_FAIL_WINDOW_MS);
  entry.failures.push(now);
  if (entry.failures.length >= EMAIL_AUTH_FAIL_MAX) {
    entry.blockedUntil = now + EMAIL_AUTH_LOCKOUT_MS;
    entry.failures = [];
    return Math.ceil(EMAIL_AUTH_LOCKOUT_MS / 1000);
  }
  return 0;
}

function clearEmailAuthFailures(key: string) {
  emailAuthRateLimiter.delete(key);
}

const COMMON_EMAIL_DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gnail.com': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'icloud.con': 'icloud.com',
};

const BLOCKED_FAKE_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'fake.com',
  'invalid.com',
  'localhost',
  'mailinator.com',
  '10minutemail.com',
  'guerrillamail.com',
  'tempmail.com',
  'yopmail.com',
]);

async function validateEmailAddressReal(rawEmail: string): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(rawEmail)) {
    return { ok: false, message: 'صيغة البريد الإلكتروني غير صحيحة (مثال: name@gmail.com)' };
  }
  const atIdx = rawEmail.lastIndexOf('@');
  const domain = rawEmail.slice(atIdx + 1).toLowerCase();
  if (COMMON_EMAIL_DOMAIN_TYPOS[domain]) {
    return {
      ok: false,
      message: `يبدو أن هناك خطأ إملائي في النطاق (${domain}) — هل تقصد ${COMMON_EMAIL_DOMAIN_TYPOS[domain]}؟`,
    };
  }
  if (BLOCKED_FAKE_EMAIL_DOMAINS.has(domain)) {
    return { ok: false, message: 'لا يمكن استخدام بريد وهمي أو مؤقت — أدخل بريدك الإلكتروني الحقيقي.' };
  }
  try {
    const mx = await Promise.race([
      dns.resolveMx(domain),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
    ]);
    if (mx === null) {
      return { ok: false, message: 'تعذر التحقق من نطاق البريد الإلكتروني حالياً — تأكد من الاتصال وحاول مجدداً.' };
    }
    if (!Array.isArray(mx) || mx.length === 0) {
      return { ok: false, message: `النطاق (${domain}) لا يملك خادم بريد (MX) صالح لاستقبال الرسائل.` };
    }
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'ESERVFAIL' || code === 'EBADNAME') {
      return { ok: false, message: `نطاق البريد (${domain}) غير موجود أو لا يستقبل رسائل — أدخل بريداً حقيقياً.` };
    }
    return { ok: false, message: 'فشل فحص نطاق البريد الإلكتروني — حاول مرة أخرى.' };
  }
}

function hashAccountSecret(secret: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(secret, salt, 32).toString('hex');
  return { salt, hash };
}

function verifyAccountSecret(secret: string, salt?: string, hash?: string): boolean {
  if (!secret || !salt || !hash) return false;
  try {
    const derived = crypto.scryptSync(secret, salt, 32);
    const expected = Buffer.from(hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getConfiguredResendKey(): string {
  const raw = (process.env.RESEND_API_KEY || '').trim();
  // Require a genuine Resend key (re_...) so placeholders or unrelated env strings never block email+password login
  if (!/^re_[A-Za-z0-9_]{16,}$/.test(raw)) return '';
  return raw;
}

async function sendResendVerificationOtp(toEmail: string, otpCode: string): Promise<{ ok: boolean; error?: string }> {
  const apiKey = getConfiguredResendKey();
  if (!apiKey) return { ok: false, error: 'NO_PROVIDER' };
  if (!apiKey.startsWith('re_')) {
    return {
      ok: false,
      error: 'مفتاح RESEND_API_KEY غير صحيح (يجب أن يبدأ بـ re_ من موقع resend.com). عدّله في Secrets أو احذفه للحفظ بكلمة مرور فقط.',
    };
  }
  const fromAddr = (process.env.EMAIL_FROM || 'Champions Arena <onboarding@resend.dev>').trim();
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [toEmail],
        subject: `رمز التحقق الخاص بك: ${otpCode} — ملعب الأبطال 3D`,
        text: `رمز التحقق لربط حسابك في ملعب الأبطال 3D هو: ${otpCode}\nصالح لمدة 10 دقائق.`,
      }),
    });
    if (!resp.ok) {
      let detail = '';
      try {
        const j = (await resp.json()) as { message?: string };
        detail = typeof j?.message === 'string' ? j.message : '';
      } catch {
        // ignore non-json error body
      }
      if (resp.status === 401) {
        return {
          ok: false,
          error: 'مفتاح RESEND_API_KEY مرفوض (401) — تأكد من نسخ مفتاح API فعّال من resend.com (أو احذف المفتاح من Secrets لاستخدام الحفظ بكلمة مرور أو Google).',
        };
      }
      if (resp.status === 403 || /only send testing emails|verify a domain/i.test(detail)) {
        return {
          ok: false,
          error: 'خطة Resend المجانية (onboarding@resend.dev) ترسل رموز التحقق لبريد حسابك في Resend فقط — للإرسال لأي بريد آخر وثّق نطاقاً في Resend وضعه في EMAIL_FROM.',
        };
      }
      if (resp.status === 429) {
        return { ok: false, error: 'تم تجاوز حد إرسال رسائل Resend مؤقتاً — حاول بعد دقيقة.' };
      }
      return { ok: false, error: `تعذر إرسال رسالة التحقق من Resend (خطأ ${resp.status}).` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بخدمة إرسال البريد (Resend) حالياً.' };
  }
}

interface SocialRenegotiationEntry {
  seq: number;
  fromSide: 'host' | 'guest';
  kind: 'offer' | 'answer';
  sdp: string;
  createdAt: number;
}

interface SocialSignalRecord {
  inviteId: string;
  fromId: string;
  targetId: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAt: number;
  answer: {
    fromId: string;
    fromName: string;
    fromCustom: Record<string, unknown>;
    answerSdp: string;
    createdAt: number;
  } | null;
  iceHost: Array<Record<string, unknown>>;
  iceGuest: Array<Record<string, unknown>>;
  renegSeq: number;
  reneg: SocialRenegotiationEntry[];
}

const socialPlayers = new Map<string, SocialPlayerRecord>();
const socialSignals = new Map<string, SocialSignalRecord>();
const socialSockets = new Map<string, Set<WebSocket>>();
const socialOfflineTimers = new Map<string, NodeJS.Timeout>();
const socialSessionTokens = new Map<string, { playerId: string; createdAt: number }>();

const SOCIAL_DATA_DIR = path.resolve(__dirname, '.data');
const SOCIAL_STORE_PATH = path.resolve(SOCIAL_DATA_DIR, 'social-store.json');
let socialSaveTimer: NodeJS.Timeout | null = null;

function createEmptySocialRecord(id: string, name?: string, now = Date.now()): SocialPlayerRecord {
  return {
    id,
    name: sanitizeSocialName(name, `لاعب ${id}`),
    online: false,
    statusText: 'غير متصل',
    lastSeen: now,
    friends: new Set(),
    requests: new Map(),
    outgoing: new Map(),
    invites: new Map(),
  };
}

function getSocialRankedStats(rec: SocialPlayerRecord): RankedStats {
  return sanitizeRankedStats({
    mmr: rec.mmr ?? STARTING_MMR,
    peakMmr: rec.peakMmr ?? rec.mmr ?? STARTING_MMR,
    highestTierId: rec.highestTierId,
    wins: rec.wins ?? 0,
    losses: rec.losses ?? 0,
    mvps: rec.mvps ?? 0,
    goals: rec.goals ?? 0,
    saves: rec.saves ?? 0,
    demos: rec.demos ?? 0,
    winStreak: rec.winStreak ?? 0,
    bestWinStreak: rec.bestWinStreak ?? 0,
    rankedGamesPlayed: rec.rankedGamesPlayed ?? ((rec.wins ?? 0) + (rec.losses ?? 0)),
    claimedSeasonTiers: rec.claimedSeasonTiers ?? [],
    recentMatches: rec.recentMatches ?? [],
  });
}

function applyRankedStatsToSocialRecord(rec: SocialPlayerRecord, stats: RankedStats) {
  rec.mmr = stats.mmr;
  rec.peakMmr = stats.peakMmr;
  rec.highestTierId = stats.highestTierId;
  rec.wins = stats.wins;
  rec.losses = stats.losses;
  rec.mvps = stats.mvps;
  rec.goals = stats.goals;
  rec.saves = stats.saves;
  rec.demos = stats.demos;
  rec.winStreak = stats.winStreak;
  rec.bestWinStreak = stats.bestWinStreak;
  rec.rankedGamesPlayed = stats.rankedGamesPlayed;
  rec.claimedSeasonTiers = [...stats.claimedSeasonTiers];
  rec.recentMatches = stats.recentMatches.slice(0, 20);
  rec.rankedUpdatedAt = Date.now();
}

function loadSocialStoreFromDisk() {
  try {
    if (!SOCIAL_STORE_PATH.startsWith(SOCIAL_DATA_DIR + path.sep)) return;
    if (!fs.existsSync(SOCIAL_STORE_PATH)) return;
    const raw = fs.readFileSync(SOCIAL_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as {
      players?: Array<{
        id: string;
        name: string;
        email?: string;
        emailVerified?: boolean;
        emailPasswordSalt?: string;
        emailPasswordHash?: string;
        cloudSavePayload?: string;
        cloudSaveUpdatedAt?: number;
        lastSeen: number;
        mmr?: number;
        peakMmr?: number;
        highestTierId?: RankTierId;
        wins?: number;
        losses?: number;
        mvps?: number;
        goals?: number;
        saves?: number;
        demos?: number;
        winStreak?: number;
        bestWinStreak?: number;
        rankedGamesPlayed?: number;
        claimedSeasonTiers?: RankTierId[];
        recentMatches?: RankedMatchHistoryEntry[];
        settledMatchIds?: string[];
        level?: number;
        rankedUpdatedAt?: number;
        custom?: Record<string, unknown>;
        friends?: string[];
        requests?: SocialFriendRequestRecord[];
        outgoing?: SocialOutgoingRequestRecord[];
        fcmTokens?: FcmDeviceTokenRecord[];
        notificationPrefs?: NotificationPreferences;
        notificationDedupLog?: Record<string, number>;
        notificationInbox?: AppNotificationPayload[];
      }>;
    };
    if (!Array.isArray(parsed?.players)) return;
    for (const p of parsed.players.slice(0, MAX_SOCIAL_PLAYERS)) {
      const id = normalizeValidPlayerId(p?.id);
      if (!id) continue;
      const rec = createEmptySocialRecord(id, p.name, Number(p.lastSeen) || Date.now());
      if (typeof p.email === 'string' && p.email.includes('@')) {
        rec.email = p.email.trim().toLowerCase().slice(0, 160);
        rec.emailVerified = p.emailVerified === true;
        if (typeof p.emailPasswordSalt === 'string' && typeof p.emailPasswordHash === 'string') {
          rec.emailPasswordSalt = p.emailPasswordSalt;
          rec.emailPasswordHash = p.emailPasswordHash;
        }
      }
      if (typeof p.cloudSavePayload === 'string' && p.cloudSavePayload.length <= 32768) {
        rec.cloudSavePayload = p.cloudSavePayload;
      }
      if (typeof p.cloudSaveUpdatedAt === 'number' && Number.isFinite(p.cloudSaveUpdatedAt)) {
        rec.cloudSaveUpdatedAt = p.cloudSaveUpdatedAt;
      }
      if (
        typeof p.mmr === 'number' ||
        typeof p.wins === 'number' ||
        typeof p.losses === 'number' ||
        typeof p.peakMmr === 'number'
      ) {
        const sanitized = sanitizeRankedStats({
          mmr: p.mmr,
          peakMmr: p.peakMmr,
          highestTierId: p.highestTierId,
          wins: p.wins,
          losses: p.losses,
          mvps: p.mvps,
          goals: p.goals,
          saves: p.saves,
          demos: p.demos,
          winStreak: p.winStreak,
          bestWinStreak: p.bestWinStreak,
          rankedGamesPlayed: p.rankedGamesPlayed,
          claimedSeasonTiers: p.claimedSeasonTiers,
          recentMatches: p.recentMatches,
        });
        applyRankedStatsToSocialRecord(rec, sanitized);
      }
      if (Array.isArray(p.settledMatchIds)) {
        rec.settledMatchIds = p.settledMatchIds.filter((x): x is string => typeof x === 'string').slice(-500);
      }
      if (typeof p.level === 'number' && Number.isFinite(p.level)) {
        rec.level = Math.min(100, Math.max(1, Math.round(p.level)));
      }
      if (typeof p.rankedUpdatedAt === 'number' && Number.isFinite(p.rankedUpdatedAt)) {
        rec.rankedUpdatedAt = p.rankedUpdatedAt;
      }
      rec.custom = sanitizeCustomPayload(p.custom);
      if (Array.isArray(p.friends)) {
        for (const fid of p.friends.slice(0, MAX_SOCIAL_FRIENDS)) {
          const cleanFid = normalizeValidPlayerId(fid);
          if (cleanFid && cleanFid !== id) rec.friends.add(cleanFid);
        }
      }
      if (Array.isArray(p.requests)) {
        for (const r of p.requests.slice(0, MAX_SOCIAL_REQUESTS)) {
          const fromId = normalizeValidPlayerId(r?.fromId);
          if (fromId && fromId !== id && !rec.friends.has(fromId)) {
            rec.requests.set(fromId, {
              fromId,
              fromName: sanitizeSocialName(r.fromName, `لاعب ${fromId}`),
              createdAt: Number(r.createdAt) || Date.now(),
            });
          }
        }
      }
      if (Array.isArray(p.outgoing)) {
        for (const o of p.outgoing.slice(0, MAX_SOCIAL_REQUESTS)) {
          const toId = normalizeValidPlayerId(o?.toId);
          if (toId && toId !== id && !rec.friends.has(toId)) {
            rec.outgoing.set(toId, {
              toId,
              toName: sanitizeSocialName(o.toName, `لاعب ${toId}`),
              createdAt: Number(o.createdAt) || Date.now(),
            });
          }
        }
      }
      if (Array.isArray(p.fcmTokens)) {
        rec.fcmTokens = p.fcmTokens
          .filter(
            (t): t is FcmDeviceTokenRecord =>
              Boolean(t) && typeof t.token === 'string' && t.token.length >= 20 && t.token.length <= 512
          )
          .slice(0, 5);
      }
      if (p.notificationPrefs && typeof p.notificationPrefs === 'object') {
        rec.notificationPrefs = sanitizeNotificationPreferences(p.notificationPrefs);
      }
      if (p.notificationDedupLog && typeof p.notificationDedupLog === 'object' && !Array.isArray(p.notificationDedupLog)) {
        const cleanDedup: Record<string, number> = {};
        const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
        for (const [k, ts] of Object.entries(p.notificationDedupLog)) {
          if (typeof ts === 'number' && Number.isFinite(ts) && ts > cutoff) {
            cleanDedup[k.slice(0, 100)] = ts;
          }
        }
        rec.notificationDedupLog = cleanDedup;
      }
      if (Array.isArray(p.notificationInbox)) {
        rec.notificationInbox = p.notificationInbox
          .filter((item): item is AppNotificationPayload => Boolean(item) && typeof item.id === 'string' && typeof item.dedupId === 'string')
          .slice(0, 30);
      }
      socialPlayers.set(id, rec);
    }
  } catch {
    // Ignore corrupted or unavailable disk store on fresh boot
  }
}

function scheduleSaveSocialStore() {
  if (socialSaveTimer) return;
  socialSaveTimer = setTimeout(() => {
    socialSaveTimer = null;
    try {
      if (!SOCIAL_STORE_PATH.startsWith(SOCIAL_DATA_DIR + path.sep)) return;
      fs.mkdirSync(SOCIAL_DATA_DIR, { recursive: true });
      const players = Array.from(socialPlayers.values()).map((rec) => ({
        id: rec.id,
        name: rec.name,
        ...(rec.email ? { email: rec.email } : {}),
        ...(rec.email && rec.emailVerified ? { emailVerified: true } : {}),
        ...(rec.emailPasswordSalt && rec.emailPasswordHash
          ? { emailPasswordSalt: rec.emailPasswordSalt, emailPasswordHash: rec.emailPasswordHash }
          : {}),
        ...(rec.cloudSavePayload ? { cloudSavePayload: rec.cloudSavePayload } : {}),
        ...(typeof rec.cloudSaveUpdatedAt === 'number' ? { cloudSaveUpdatedAt: rec.cloudSaveUpdatedAt } : {}),
        lastSeen: rec.lastSeen,
        ...(typeof rec.mmr === 'number' ? { mmr: rec.mmr } : {}),
        ...(typeof rec.peakMmr === 'number' ? { peakMmr: rec.peakMmr } : {}),
        ...(rec.highestTierId ? { highestTierId: rec.highestTierId } : {}),
        ...(typeof rec.wins === 'number' ? { wins: rec.wins } : {}),
        ...(typeof rec.losses === 'number' ? { losses: rec.losses } : {}),
        ...(typeof rec.mvps === 'number' ? { mvps: rec.mvps } : {}),
        ...(typeof rec.goals === 'number' ? { goals: rec.goals } : {}),
        ...(typeof rec.saves === 'number' ? { saves: rec.saves } : {}),
        ...(typeof rec.demos === 'number' ? { demos: rec.demos } : {}),
        ...(typeof rec.winStreak === 'number' ? { winStreak: rec.winStreak } : {}),
        ...(typeof rec.bestWinStreak === 'number' ? { bestWinStreak: rec.bestWinStreak } : {}),
        ...(typeof rec.rankedGamesPlayed === 'number' ? { rankedGamesPlayed: rec.rankedGamesPlayed } : {}),
        ...(Array.isArray(rec.claimedSeasonTiers) && rec.claimedSeasonTiers.length > 0
          ? { claimedSeasonTiers: rec.claimedSeasonTiers }
          : {}),
        ...(Array.isArray(rec.recentMatches) && rec.recentMatches.length > 0
          ? { recentMatches: rec.recentMatches.slice(0, 20) }
          : {}),
        ...(Array.isArray(rec.settledMatchIds) && rec.settledMatchIds.length > 0
          ? { settledMatchIds: rec.settledMatchIds.slice(-500) }
          : {}),
        ...(typeof rec.level === 'number' ? { level: rec.level } : {}),
        ...(typeof rec.rankedUpdatedAt === 'number' ? { rankedUpdatedAt: rec.rankedUpdatedAt } : {}),
        ...(rec.custom ? { custom: rec.custom } : {}),
        friends: Array.from(rec.friends),
        requests: Array.from(rec.requests.values()),
        outgoing: Array.from(rec.outgoing.values()),
        ...(Array.isArray(rec.fcmTokens) && rec.fcmTokens.length > 0 ? { fcmTokens: rec.fcmTokens.slice(0, 5) } : {}),
        ...(rec.notificationPrefs ? { notificationPrefs: rec.notificationPrefs } : {}),
        ...(rec.notificationDedupLog && Object.keys(rec.notificationDedupLog).length > 0
          ? { notificationDedupLog: rec.notificationDedupLog }
          : {}),
        ...(Array.isArray(rec.notificationInbox) && rec.notificationInbox.length > 0
          ? { notificationInbox: rec.notificationInbox.slice(0, 30) }
          : {}),
      }));
      const tmpPath = `${SOCIAL_STORE_PATH}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify({ players }), 'utf8');
      fs.renameSync(tmpPath, SOCIAL_STORE_PATH);
    } catch {
      // Ignore read-only filesystem errors
    }
  }, 450);
}

const SOCIAL_SECRET_PATH = path.resolve(SOCIAL_DATA_DIR, '.social-secret');
const SOCIAL_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
let cachedSocialSecret: Buffer | null = null;

function getSocialTokenSecret(): Buffer {
  if (cachedSocialSecret) return cachedSocialSecret;
  const envSecret = process.env.SOCIAL_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    cachedSocialSecret = crypto.createHash('sha256').update(envSecret).digest();
    return cachedSocialSecret;
  }
  try {
    if (SOCIAL_SECRET_PATH.startsWith(SOCIAL_DATA_DIR + path.sep)) {
      if (fs.existsSync(SOCIAL_SECRET_PATH)) {
        const stored = fs.readFileSync(SOCIAL_SECRET_PATH, 'utf8').trim();
        if (stored.length >= 32) {
          cachedSocialSecret = Buffer.from(stored, 'hex');
          return cachedSocialSecret;
        }
      }
      fs.mkdirSync(SOCIAL_DATA_DIR, { recursive: true });
      const generated = crypto.randomBytes(32);
      fs.writeFileSync(SOCIAL_SECRET_PATH, generated.toString('hex'), { encoding: 'utf8', mode: 0o600 });
      cachedSocialSecret = generated;
      return cachedSocialSecret;
    }
  } catch {
    // Fallback to in-memory secret when filesystem is read-only
  }
  cachedSocialSecret = crypto.randomBytes(32);
  return cachedSocialSecret;
}

function signSocialTokenPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', getSocialTokenSecret()).update(payloadB64).digest('base64url');
}

function issueSocialSessionToken(playerId: string): string {
  if (socialSessionTokens.size > 4000) {
    const oldestKey = socialSessionTokens.keys().next().value;
    if (oldestKey) socialSessionTokens.delete(oldestKey);
  }
  const payloadB64 = Buffer.from(
    JSON.stringify({ id: playerId, exp: Date.now() + SOCIAL_TOKEN_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = signSocialTokenPayload(payloadB64);
  const token = `${payloadB64}.${sig}`;
  socialSessionTokens.set(token, { playerId, createdAt: Date.now() });
  return token;
}

function getAuthenticatedSocialPlayerId(req: express.Request): string | null {
  const auth = String(req.headers.authorization || '');
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;

  const entry = socialSessionTokens.get(token);
  if (entry) return entry.playerId;

  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  const expectedB64 = signSocialTokenPayload(payloadB64);
  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedB64, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      id?: string;
      exp?: number;
    };
    const pid = normalizeValidPlayerId(decoded?.id);
    if (!pid || typeof decoded?.exp !== 'number' || Date.now() > decoded.exp) {
      return null;
    }
    return pid;
  } catch {
    return null;
  }
}

loadSocialStoreFromDisk();

function normalizeValidPlayerId(raw: unknown): string | null {
  const digits = String(raw ?? '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[^0-9]/g, '')
    .slice(0, 6);
  return /^\d{6}$/.test(digits) ? digits : null;
}

function sanitizeSocialName(raw: unknown, fallback: string): string {
  const s = String(raw ?? '').trim().slice(0, 20);
  return s || fallback;
}

function sanitizeStatusText(raw: unknown): string {
  const s = String(raw ?? '').trim().slice(0, 40);
  return s || 'في اللوبي';
}

const ALLOWED_CUSTOM_KEYS = new Set([
  'model',
  'bodyColor',
  'accentColor',
  'paintFinish',
  'chassisTrimStyle',
  'wheelStyle',
  'wheelFinish',
  'wheelColor',
  'exhaustStyle',
  'exhaustSmokeColor',
  'exhaustSmokeIntensity',
  'boostColor',
  'decalStyle',
  'decalColor',
  'topperStyle',
  'antennaId',
  'plateText',
  'skyText',
  'goalExplosion',
]);

function sanitizeCustomPayload(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!ALLOWED_CUSTOM_KEYS.has(k)) continue;
    if (typeof v === 'string') {
      out[k] = v.slice(0, 40);
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      out[k] = v;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeIceCandidate(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.candidate !== 'string' || obj.candidate.length > 512) return null;
  const out: Record<string, unknown> = { candidate: obj.candidate };
  if (typeof obj.sdpMid === 'string') out.sdpMid = obj.sdpMid.slice(0, 64);
  else if (obj.sdpMid === null) out.sdpMid = null;
  if (typeof obj.sdpMLineIndex === 'number' && Number.isFinite(obj.sdpMLineIndex)) {
    out.sdpMLineIndex = Math.max(0, Math.min(32, Math.floor(obj.sdpMLineIndex)));
  } else if (obj.sdpMLineIndex === null) {
    out.sdpMLineIndex = null;
  }
  if (typeof obj.usernameFragment === 'string') {
    out.usernameFragment = obj.usernameFragment.slice(0, 64);
  }
  return out;
}

function pruneSocialStores(now = Date.now()) {
  if (socialPlayers.size > MAX_SOCIAL_PLAYERS) {
    for (const [id, rec] of socialPlayers.entries()) {
      if (!rec.online && now - rec.lastSeen > SOCIAL_PLAYER_TTL_MS) {
        socialPlayers.delete(id);
      }
      if (socialPlayers.size <= MAX_SOCIAL_PLAYERS) break;
    }
  }
  for (const [invId, sig] of socialSignals.entries()) {
    const ttl =
      sig.status === 'accepted' ? SOCIAL_ACCEPTED_SIGNAL_TTL_MS : SOCIAL_INVITE_TTL_MS;
    if (now - sig.createdAt > ttl) {
      socialSignals.delete(invId);
    }
  }
}

function pushSocialEvent(playerId: string, event: Record<string, unknown>) {
  const sockets = socialSockets.get(playerId);
  if (!sockets || sockets.size === 0) return;
  const raw = JSON.stringify({ type: 'social_event', ...event });
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

function notifyFriendsStateDirty(player: SocialPlayerRecord) {
  for (const fid of player.friends) {
    pushSocialEvent(fid, { kind: 'state_dirty' });
  }
}

// ---------- Firebase Cloud Messaging (FCM HTTP v1) & Firebase ID Token Verification ----------
interface FcmServiceAccountCreds {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

const FIREBASE_CLIENT_PROJECT_ID = (() => {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (parsed?.projectId) return parsed.projectId.trim();
    }
  } catch {
    // fallback below
  }
  return 'ai-studio-applet-webapp-cf264';
})();

let cachedFcmAccessToken: { token: string; expiresAt: number } | null = null;
let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } = { certs: {}, expiresAt: 0 };
const testPushRateLimiter = new Map<string, number>();

function getFcmServiceCredentials(): FcmServiceAccountCreds | null {
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    try {
      const jsonText = rawJson.startsWith('{') ? rawJson : Buffer.from(rawJson, 'base64').toString('utf8');
      const parsed = JSON.parse(jsonText) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed?.project_id && parsed?.client_email && parsed?.private_key) {
        return {
          projectId: String(parsed.project_id).trim(),
          clientEmail: String(parsed.client_email).trim(),
          privateKey: String(parsed.private_key).replace(/\\n/g, '\n'),
        };
      }
    } catch {
      // Ignore malformed service account JSON
    }
  }
  const projectId = (process.env.FCM_PROJECT_ID || FIREBASE_CLIENT_PROJECT_ID).trim();
  const clientEmail = (process.env.FCM_CLIENT_EMAIL || '').trim();
  const privateKeyRaw = (process.env.FCM_PRIVATE_KEY || '').trim();
  if (projectId && clientEmail && privateKeyRaw) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
    };
  }
  return null;
}

async function getFcmOAuthAccessToken(creds: FcmServiceAccountCreds): Promise<string | null> {
  const now = Date.now();
  if (cachedFcmAccessToken && cachedFcmAccessToken.expiresAt - 60_000 > now) {
    return cachedFcmAccessToken.token;
  }
  try {
    const iat = Math.floor(now / 1000);
    const exp = iat + 3600;
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' }), 'utf8').toString('base64url');
    const claim = Buffer.from(
      JSON.stringify({
        iss: creds.clientEmail,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
        aud: 'https://oauth2.googleapis.com/token',
        iat,
        exp,
      }),
      'utf8'
    ).toString('base64url');
    const signingInput = `${header}.${claim}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(signingInput);
    const signature = signer.sign(creds.privateKey).toString('base64url');
    const assertion = `${signingInput}.${signature}`;

    const resp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { access_token?: string; expires_in?: number };
    if (!data?.access_token) return null;
    cachedFcmAccessToken = {
      token: data.access_token,
      expiresAt: now + Math.max(300, Number(data.expires_in) || 3600) * 1000,
    };
    return cachedFcmAccessToken.token;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdTokenOptional(idToken: string): Promise<string | null> {
  if (!idToken || idToken.length > 4096) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
    };
    if (header.alg !== 'RS256' || !header.kid || !payload?.sub) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (payload.aud !== FIREBASE_CLIENT_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_CLIENT_PROJECT_ID}`) return null;

    const nowMs = Date.now();
    if (!cachedGoogleCerts.certs[header.kid] || cachedGoogleCerts.expiresAt <= nowMs) {
      const certResp = await fetch(
        'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
      );
      if (!certResp.ok) return null;
      const maxAgeMatch = /max-age=(\d+)/i.exec(certResp.headers.get('cache-control') || '');
      const ttlMs = (maxAgeMatch ? Number(maxAgeMatch[1]) : 3600) * 1000;
      const certs = (await certResp.json()) as Record<string, string>;
      cachedGoogleCerts = { certs, expiresAt: nowMs + ttlMs };
    }
    const cert = cachedGoogleCerts.certs[header.kid];
    if (!cert) return null;
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    const sigBuf = Buffer.from(parts[2], 'base64url');
    if (!verifier.verify(cert, sigBuf)) return null;
    return String(payload.sub).slice(0, 128);
  } catch {
    return null;
  }
}

async function sendFcmNotificationToPlayer(
  rec: SocialPlayerRecord,
  notification: AppNotificationPayload
): Promise<{ sentCount: number; failedCount: number; configured: boolean; removedTokens: number }> {
  const creds = getFcmServiceCredentials();
  if (!creds) {
    return { sentCount: 0, failedCount: 0, configured: false, removedTokens: 0 };
  }
  const tokens = rec.fcmTokens ?? [];
  if (tokens.length === 0) {
    return { sentCount: 0, failedCount: 0, configured: true, removedTokens: 0 };
  }
  const accessToken = await getFcmOAuthAccessToken(creds);
  if (!accessToken) {
    return { sentCount: 0, failedCount: tokens.length, configured: true, removedTokens: 0 };
  }

  let sentCount = 0;
  let failedCount = 0;
  const deadTokens = new Set<string>();
  const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(creds.projectId)}/messages:send`;

  await Promise.all(
    tokens.map(async (tok) => {
      const isEn = tok.lang === 'en';
      const title = isEn ? notification.titleEn : notification.titleAr;
      const body = isEn ? notification.bodyEn : notification.bodyAr;
      const fcmMessage = {
        message: {
          token: tok.token,
          notification: {
            title,
            body,
          },
          data: {
            notificationId: notification.id,
            dedupId: notification.dedupId,
            type: notification.type,
            route: notification.route,
            titleAr: notification.titleAr,
            titleEn: notification.titleEn,
            bodyAr: notification.bodyAr,
            bodyEn: notification.bodyEn,
            ...(notification.data ?? {}),
          },
          android: {
            priority: 'HIGH',
            collapse_key: notification.dedupId.slice(0, 64),
            notification: {
              channel_id: 'champions_arena_alerts',
              tag: notification.dedupId.slice(0, 64),
              sound: 'default',
            },
          },
          webpush: {
            headers: {
              Urgency: 'high',
              TTL: '86400',
            },
            notification: {
              title,
              body,
              icon: '/icons/icon-192.png',
              badge: '/icons/icon-192.png',
              tag: notification.dedupId.slice(0, 64),
              renotify: false,
            },
            fcm_options: {
              link: `/?notifRoute=${encodeURIComponent(notification.route)}&notifType=${encodeURIComponent(notification.type)}`,
            },
          },
        },
      };
      try {
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(fcmMessage),
        });
        if (resp.ok) {
          sentCount++;
          return;
        }
        failedCount++;
        const errText = await resp.text().catch(() => '');
        if (
          resp.status === 404 ||
          resp.status === 410 ||
          /UNREGISTERED|INVALID_ARGUMENT|SENDER_ID_MISMATCH|NOT_FOUND/i.test(errText)
        ) {
          deadTokens.add(tok.token);
        }
      } catch {
        failedCount++;
      }
    })
  );

  if (deadTokens.size > 0 && rec.fcmTokens) {
    rec.fcmTokens = rec.fcmTokens.filter((t) => !deadTokens.has(t.token));
    scheduleSaveSocialStore();
  }

  return { sentCount, failedCount, configured: true, removedTokens: deadTokens.size };
}

function dispatchPlayerNotification(
  targetPlayerId: string,
  input: {
    dedupId: string;
    type: NotificationCategory;
    route?: NotificationRoute;
    titleAr: string;
    titleEn: string;
    bodyAr: string;
    bodyEn: string;
    actionLabelAr?: string;
    actionLabelEn?: string;
    data?: Record<string, string>;
  },
  opts?: {
    dedupWindowMs?: number;
    minCooldownMs?: number;
    skipPushThrottle?: boolean;
  }
): { queued: boolean; reason?: string; notification?: AppNotificationPayload } {
  const rec = socialPlayers.get(targetPlayerId);
  if (!rec) return { queued: false, reason: 'PLAYER_NOT_FOUND' };

  const prefs = rec.notificationPrefs ?? DEFAULT_NOTIFICATION_PREFERENCES;
  if (!isNotificationCategoryEnabled(prefs, input.type)) {
    return { queued: false, reason: 'DISABLED_BY_PREFERENCE' };
  }

  const now = Date.now();
  const dedupWindowMs = opts?.dedupWindowMs ?? 14 * 24 * 60 * 60 * 1000;
  const dedupLog = rec.notificationDedupLog ?? (rec.notificationDedupLog = {});
  const lastDedupAt = dedupLog[input.dedupId];
  if (typeof lastDedupAt === 'number' && now - lastDedupAt < dedupWindowMs) {
    return { queued: false, reason: 'DUPLICATE_SUPPRESSED' };
  }

  const minCooldownMs = opts?.minCooldownMs ?? (input.type === 'lobby_invite' ? 8_000 : 25_000);
  if (!opts?.skipPushThrottle && typeof rec.lastPushSentAt === 'number' && now - rec.lastPushSentAt < minCooldownMs) {
    return { queued: false, reason: 'COOLDOWN_THROTTLED' };
  }

  dedupLog[input.dedupId] = now;
  const logKeys = Object.keys(dedupLog);
  if (logKeys.length > 150) {
    logKeys
      .sort((a, b) => dedupLog[a] - dedupLog[b])
      .slice(0, logKeys.length - 120)
      .forEach((k) => delete dedupLog[k]);
  }

  const notification: AppNotificationPayload = {
    id: `notif_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    dedupId: input.dedupId,
    type: input.type,
    route: input.route ?? getDefaultRouteForCategory(input.type),
    titleAr: input.titleAr.slice(0, 120),
    titleEn: input.titleEn.slice(0, 120),
    bodyAr: input.bodyAr.slice(0, 240),
    bodyEn: input.bodyEn.slice(0, 240),
    createdAt: now,
    ...(input.actionLabelAr ? { actionLabelAr: input.actionLabelAr.slice(0, 40) } : {}),
    ...(input.actionLabelEn ? { actionLabelEn: input.actionLabelEn.slice(0, 40) } : {}),
    ...(input.data ? { data: input.data } : {}),
  };

  const inbox = rec.notificationInbox ?? (rec.notificationInbox = []);
  inbox.unshift(notification);
  if (inbox.length > 30) inbox.length = 30;
  rec.lastPushSentAt = now;
  scheduleSaveSocialStore();

  pushSocialEvent(targetPlayerId, { kind: 'notification', notification });
  void sendFcmNotificationToPlayer(rec, notification);

  return { queued: true, notification };
}

function ensureCampaignInboxNotifications(rec: SocialPlayerRecord) {
  const season = getCurrentSeasonMeta();
  const isEndingSoon = season.daysLeft <= 7;
  dispatchPlayerNotification(
    rec.id,
    isEndingSoon
      ? {
          dedupId: `season_ending_${season.id}_d7`,
          type: 'season_alert',
          route: 'ranked',
          titleAr: `ينتهي ${season.titleAr} خلال ${Math.max(1, season.daysLeft)} أيام!`,
          titleEn: `${season.titleEn} ends in ${Math.max(1, season.daysLeft)} days!`,
          bodyAr: 'اضغط لخوض المباريات المصنّفة واستلام مكافآت الرتبة قبل إغلاق الموسم.',
          bodyEn: 'Jump into Ranked matches and claim tier rewards before the season closes.',
        }
      : {
          dedupId: `season_start_${season.id}`,
          type: 'season_alert',
          route: 'ranked',
          titleAr: `انطلاق ${season.titleAr} الآن!`,
          titleEn: `${season.titleEn} Has Begun!`,
          bodyAr: 'ابدأ رحلتك نحو رتبة الأسطورة الأعلى واحصد الجوائز الموسمية الجديدة.',
          bodyEn: 'Start climbing toward Supersonic Legend and unlock new season rewards.',
        },
    { dedupWindowMs: 30 * 24 * 60 * 60 * 1000, skipPushThrottle: true }
  );

  dispatchPlayerNotification(
    rec.id,
    {
      dedupId: ACTIVE_EVENT_ANNOUNCEMENT.dedupId,
      type: 'event_challenge',
      route: 'liveops_quests',
      titleAr: ACTIVE_EVENT_ANNOUNCEMENT.titleAr,
      titleEn: ACTIVE_EVENT_ANNOUNCEMENT.titleEn,
      bodyAr: ACTIVE_EVENT_ANNOUNCEMENT.bodyAr,
      bodyEn: ACTIVE_EVENT_ANNOUNCEMENT.bodyEn,
    },
    { dedupWindowMs: 30 * 24 * 60 * 60 * 1000, skipPushThrottle: true }
  );

  dispatchPlayerNotification(
    rec.id,
    {
      dedupId: ACTIVE_UPDATE_ANNOUNCEMENT.dedupId,
      type: 'update_news',
      route: 'updates',
      titleAr: ACTIVE_UPDATE_ANNOUNCEMENT.titleAr,
      titleEn: ACTIVE_UPDATE_ANNOUNCEMENT.titleEn,
      bodyAr: ACTIVE_UPDATE_ANNOUNCEMENT.bodyAr,
      bodyEn: ACTIVE_UPDATE_ANNOUNCEMENT.bodyEn,
    },
    { dedupWindowMs: 60 * 24 * 60 * 60 * 1000, skipPushThrottle: true }
  );
}

function serializeSocialPlayer(rec: SocialPlayerRecord) {
  return {
    id: rec.id,
    name: rec.name,
    online: rec.online,
    statusText: rec.online ? rec.statusText : 'غير متصل',
    lastSeen: rec.lastSeen,
    ...(rec.custom ? { custom: rec.custom } : {}),
  };
}

function detachSocialSocket(ws: WebSocket) {
  const meta = clientMeta.get(ws);
  const playerId = meta?.socialPlayerId;
  if (!playerId) return;
  meta.socialPlayerId = undefined;
  const set = socialSockets.get(playerId);
  if (set) {
    set.delete(ws);
    if (set.size === 0) {
      socialSockets.delete(playerId);
      const prevTimer = socialOfflineTimers.get(playerId);
      if (prevTimer) clearTimeout(prevTimer);
      const timer = setTimeout(() => {
        socialOfflineTimers.delete(playerId);
        const stillSockets = socialSockets.get(playerId);
        if (stillSockets && stillSockets.size > 0) return;
        const rec = socialPlayers.get(playerId);
        if (rec && rec.online) {
          rec.online = false;
          rec.statusText = 'غير متصل';
          rec.lastSeen = Date.now();
          notifyFriendsStateDirty(rec);
        }
      }, 4000);
      socialOfflineTimers.set(playerId, timer);
    }
  }
}

function normalizeRoomCode(raw: unknown): string {
  const s = String(raw ?? '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 8);
  return s;
}

function randomRoomCode(): string {
  for (let i = 0; i < 40; i++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function getLanInterfaceInfos(): Array<{ ip: string; broadcast: string }> {
  const out: Array<{ ip: string; broadcast: string }> = [];
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    const entries = ifaces[name];
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        const ipParts = net.address.split('.').map(Number);
        const maskParts = (net.netmask || '255.255.255.0').split('.').map(Number);
        const bcast = ipParts
          .map((octet, idx) => (octet | (~maskParts[idx] & 255)) & 255)
          .join('.');
        out.push({ ip: net.address, broadcast: bcast });
      }
    }
  }
  return out;
}

function getLocalLanIps(): string[] {
  return getLanInterfaceInfos().map((info) => info.ip);
}

function getLocalLanUrls(): string[] {
  return getLanInterfaceInfos().map((info) => `http://${info.ip}:${PORT}`);
}

function getPrimaryLanIp(): string | undefined {
  const infos = getLanInterfaceInfos();
  const wifi = infos.find((i) => i.ip.startsWith('192.168.') || i.ip.startsWith('172.20.'));
  if (wifi) return wifi.ip;
  const privateLan = infos.find(
    (i) => (i.ip.startsWith('172.') && !i.ip.startsWith('172.17.')) || i.ip.startsWith('10.')
  );
  return privateLan?.ip ?? infos[0]?.ip;
}

function isPrivateLanSubnetIp(ip: string): boolean {
  if (ip.startsWith('192.168.') || ip.startsWith('10.')) return true;
  if (ip.startsWith('172.')) {
    const second = Number(ip.split('.')[1]);
    return second >= 16 && second <= 31;
  }
  return false;
}

function isConsumerWifiSubnetIp(ip: string): boolean {
  if (ip.startsWith('192.168.') || ip.startsWith('10.')) return true;
  if (ip.startsWith('172.')) {
    const second = Number(ip.split('.')[1]);
    return second >= 16 && second <= 31 && second !== 17;
  }
  return false;
}

function cloneSlots(room: GameRoom): SlotEntry[] {
  return room.slots.map((s) => ({ ...s, custom: { ...s.custom } }));
}

function hashRoomPassword(password: string): { salt: string; hash: string } {
  if (!password) return { salt: '', hash: '' };
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return { salt, hash };
}

function verifyRoomPassword(room: GameRoom, attempt: string): boolean {
  if (!room.passwordHash) return true;
  if (!attempt || !room.passwordSalt) return false;
  try {
    const derived = crypto.scryptSync(attempt, room.passwordSalt, 32);
    const expected = Buffer.from(room.passwordHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

const JOIN_FAIL_WINDOW_MS = 60_000;
const JOIN_FAIL_MAX = 8;
const JOIN_LOCKOUT_MS = 30_000;
const joinRateLimiter = new Map<string, { failures: number[]; blockedUntil: number }>();

function getJoinRateLimitWaitSec(key: string): number {
  const entry = joinRateLimiter.get(key);
  if (!entry) return 0;
  const now = Date.now();
  if (entry.blockedUntil > now) {
    return Math.ceil((entry.blockedUntil - now) / 1000);
  }
  return 0;
}

function recordJoinFailure(key: string): number {
  const now = Date.now();
  let entry = joinRateLimiter.get(key);
  if (!entry) {
    entry = { failures: [], blockedUntil: 0 };
    joinRateLimiter.set(key, entry);
  }
  entry.failures = entry.failures.filter((t) => now - t <= JOIN_FAIL_WINDOW_MS);
  entry.failures.push(now);
  if (entry.failures.length >= JOIN_FAIL_MAX) {
    entry.blockedUntil = now + JOIN_LOCKOUT_MS;
    entry.failures = [];
    return Math.ceil(JOIN_LOCKOUT_MS / 1000);
  }
  return 0;
}

function clearJoinFailures(key: string) {
  joinRateLimiter.delete(key);
}

function getRematchEligibleMembers(room: GameRoom): RoomMember[] {
  const activePlayers = Array.from(room.members.values()).filter(
    (m) => m.connected && m.slotIndex !== null
  );
  if (activePlayers.length > 0) return activePlayers;
  const connected = Array.from(room.members.values()).filter((m) => m.connected);
  return connected.length > 0 ? connected : [room.host];
}

function evaluateRematchVotes(
  room: GameRoom,
  sendUdpBeaconFn?: () => void
) {
  const eligible = getRematchEligibleMembers(room);
  const eligibleTokens = new Set(eligible.map((m) => m.token));
  for (const tok of Array.from(room.rematchVotes)) {
    if (!eligibleTokens.has(tok)) {
      room.rematchVotes.delete(tok);
    }
  }
  const readyMembers = eligible.filter((m) => room.rematchVotes.has(m.token));
  const readyIds = readyMembers.map((m) => m.id);
  broadcastToRoom(room, {
    type: 'rematch_status',
    readyIds,
    totalHumans: eligible.length,
  });
  if (readyMembers.length >= eligible.length && eligible.length > 0) {
    room.rematchVotes.clear();
    room.status = 'playing';
    const matchId = recordRoomMatchSession(room);
    const ser = serializeRoom(room);
    for (const m of room.members.values()) {
      sendJson(m.ws, {
        type: 'match_started',
        room: ser,
        myClientId: m.id,
        mySlot: m.slotIndex,
        matchId,
      });
    }
    sendUdpBeaconFn?.();
    broadcastRoomsList();
  }
}

function ensureSocialMemberPresence(socialId: string | undefined, name: string, statusText: string) {
  if (!socialId) return;
  const now = Date.now();
  let rec = socialPlayers.get(socialId);
  if (!rec) {
    rec = createEmptySocialRecord(socialId, name, now);
    socialPlayers.set(socialId, rec);
  }
  rec.name = sanitizeSocialName(name, rec.name);
  rec.online = true;
  rec.statusText = sanitizeStatusText(statusText);
  rec.lastSeen = now;
  scheduleSaveSocialStore();
}

function serializeRoom(room: GameRoom): SerializedRoom {
  const primaryIp = getPrimaryLanIp();
  const slots = cloneSlots(room);
  for (const m of room.members.values()) {
    if (m.slotIndex !== null && slots[m.slotIndex]) {
      slots[m.slotIndex].socialId = m.socialId;
    }
  }
  const guestNames = Array.from(room.members.values())
    .filter((m) => m.role === 'guest')
    .map((m) => m.name);
  return {
    code: room.code,
    name: room.name,
    hostName: room.hostName,
    guestName: guestNames.length > 0 ? guestNames.join('، ') : null,
    mapTheme: room.mapTheme,
    arenaLayout: room.arenaLayout,
    durationSec: room.durationSec,
    matchSize: room.matchSize,
    hasPassword: room.passwordHash.length > 0,
    isPrivate: room.isPrivate,
    botFill: room.botFill,
    playerCount: room.members.size,
    maxPlayers: room.maxPlayers,
    status: room.status,
    createdAt: room.createdAt,
    slots,
    members: Array.from(room.members.values()).map((m) => ({
      clientId: m.id,
      ...(m.socialId ? { socialId: m.socialId } : {}),
      name: m.name,
      role: m.role,
      slotIndex: m.slotIndex,
      custom: m.custom,
    })),
    hostIp: primaryIp,
    ...(room.isRankedMatch ? { isRankedMatch: true } : {}),
    ...(room.activeMatchId ? { activeMatchId: room.activeMatchId } : {}),
  };
}

function getMergedRoomsList(localOnly = false): SerializedRoom[] {
  const local = Array.from(rooms.values())
    .filter((r) => !r.isPrivate)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(serializeRoom);
  if (localOnly) return local;

  const now = Date.now();
  const remote: SerializedRoom[] = [];
  for (const [key, entry] of discoveredRemoteRooms.entries()) {
    if (entry.expiresAt <= now) {
      discoveredRemoteRooms.delete(key);
      continue;
    }
    if (!entry.room.isPrivate) {
      remote.push(entry.room);
    }
  }
  return [...local, ...remote].sort((a, b) => b.createdAt - a.createdAt);
}

function findRemoteRoomByCode(code: string): SerializedRoom | null {
  const now = Date.now();
  for (const [key, entry] of discoveredRemoteRooms.entries()) {
    if (entry.expiresAt <= now) {
      discoveredRemoteRooms.delete(key);
      continue;
    }
    if (entry.room.code === code) {
      return entry.room;
    }
  }
  return null;
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastToRoom(room: GameRoom, payload: unknown, exceptId?: string) {
  const raw = JSON.stringify(payload);
  for (const member of room.members.values()) {
    if (exceptId && member.id === exceptId) continue;
    if (member.ws.readyState === WebSocket.OPEN) {
      member.ws.send(raw);
    }
  }
}

function broadcastRoomsList() {
  const list = getMergedRoomsList(false);
  const msg = JSON.stringify({ type: 'rooms_list', rooms: list });
  for (const sub of lobbySubscribers) {
    if (sub.readyState === WebSocket.OPEN) {
      sub.send(msg);
    }
  }
}

function releaseMemberSlot(room: GameRoom, member: RoomMember) {
  if (member.slotIndex !== null) {
    room.slots[member.slotIndex] = makeBotSlot(member.slotIndex);
    member.slotIndex = null;
  }
}

function closeAndDeleteRoom(room: GameRoom, reason = 'host_left') {
  for (const m of room.members.values()) {
    if (m.ws !== room.host.ws) {
      const mMeta = clientMeta.get(m.ws);
      if (mMeta) {
        mMeta.roomCode = null;
        mMeta.role = null;
      }
      sendJson(m.ws, { type: 'room_closed', reason });
    }
  }
  rooms.delete(room.code);
}

function removeClientFromRoom(ws: WebSocket, explicitLeave = false) {
  const meta = clientMeta.get(ws);
  if (!meta || !meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  meta.role = null;
  if (!room) return;

  if (room.host.ws === ws) {
    if (explicitLeave) {
      closeAndDeleteRoom(room, 'host_left');
    } else {
      // Allow mobile/tab backgrounding or brief WS drops without destroying the room immediately
      room.host.connected = false;
      room.hostDisconnectedAt = Date.now();
      return;
    }
  } else {
    const member = room.members.get(meta.id);
    if (member) {
      if (!explicitLeave) {
        member.connected = false;
        member.disconnectedAt = member.disconnectedAt ?? Date.now();
        member.lastSeen = Date.now();
        return;
      }
      const leftName = member.name;
      releaseMemberSlot(room, member);
      room.members.delete(member.id);
      room.rematchVotes.delete(member.token);
      const ser = serializeRoom(room);
      sendJson(room.host.ws, { type: 'guest_left', name: leftName });
      broadcastToRoom(room, {
        type: 'roster_updated',
        room: ser,
        slots: ser.slots,
        notice: `غادر ${leftName} — تولّى البوت مكانه`,
      });
      if (room.rematchVotes.size > 0) {
        evaluateRematchVotes(room);
      }
    }
  }
  broadcastRoomsList();
}

async function probeHostRoomsEndpoint(ip: string, timeoutMs: number): Promise<boolean> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(`http://${ip}:${PORT}/api/rooms?localOnly=1`, {
      signal: ac.signal,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { rooms?: SerializedRoom[] };
    if (Array.isArray(data.rooms)) {
      for (const r of data.rooms) {
        const key = `${ip}:${r.code}`;
        discoveredRemoteRooms.set(key, {
          room: {
            ...r,
            hostIp: ip,
            wsUrl: `ws://${ip}:${PORT}/ws`,
            isRemote: true,
          },
          expiresAt: Date.now() + 7000,
        });
      }
      return data.rooms.length > 0;
    }
  } catch {
    // Not reachable on this IP
  } finally {
    clearTimeout(timer);
  }
  return false;
}

let activeLanProbePromise: Promise<void> | null = null;

async function probeHotspotGateway(fastOnly = false): Promise<void> {
  if (process.env.K_SERVICE) return;
  if (activeLanProbePromise) return activeLanProbePromise;
  activeLanProbePromise = (async () => {
    const localInfos = getLanInterfaceInfos();
    if (!localInfos.some((i) => isConsumerWifiSubnetIp(i.ip))) return;
    const localIps = new Set(localInfos.map((i) => i.ip));
    const candidateSet = new Set<string>([
      '192.168.43.1', // Android Hotspot
      '172.20.10.1', // iPhone Personal Hotspot
      '192.168.137.1', // Windows Mobile Hotspot
      '192.168.49.1', // Wi-Fi Direct
      '192.168.42.129', // USB Tethering
      '192.168.111.1',
      '192.168.225.1',
      '192.168.0.1',
      '192.168.1.1',
      '10.0.0.1',
    ]);

    // iOS Personal Hotspot assigns .2 .. .14 on 172.20.10.0/28
    for (let h = 2; h <= 14; h++) {
      candidateSet.add(`172.20.10.${h}`);
    }

    // Add gateway .1 (and common .2) of each active local consumer subnet
    for (const info of localInfos) {
      if (!isConsumerWifiSubnetIp(info.ip)) continue;
      const parts = info.ip.split('.');
      if (parts.length === 4) {
        candidateSet.add(`${parts[0]}.${parts[1]}.${parts[2]}.1`);
        candidateSet.add(`${parts[0]}.${parts[1]}.${parts[2]}.2`);
      }
    }

    const priorityCandidates = Array.from(candidateSet).filter((ip) => !localIps.has(ip));
    await Promise.all(priorityCandidates.map((ip) => probeHostRoomsEndpoint(ip, fastOnly ? 420 : 600)));

    if (fastOnly) return;

    // Skip heavy 254-IP sweep when a match is actively running on this device so Wi-Fi packets stay lag-free
    for (const r of rooms.values()) {
      if (r.status === 'playing') return;
    }

    // Sweep only active Wi-Fi/Hotspot /24 subnets (skip cloud/docker 10.x / 172.17.x virtual interfaces)
    const sweepTargets: string[] = [];
    const scannedPrefixes = new Set<string>();
    for (const info of localInfos) {
      if (!isConsumerWifiSubnetIp(info.ip)) continue;
      const prefix = info.ip.split('.').slice(0, 3).join('.');
      if (scannedPrefixes.has(prefix)) continue;
      scannedPrefixes.add(prefix);
      for (let host = 2; host <= 254; host++) {
        const ip = `${prefix}.${host}`;
        if (!localIps.has(ip) && !candidateSet.has(ip)) {
          sweepTargets.push(ip);
        }
      }
    }
    const BATCH_SIZE = 32;
    for (let i = 0; i < sweepTargets.length; i += BATCH_SIZE) {
      const batch = sweepTargets.slice(i, i + BATCH_SIZE);
      await Promise.all(batch.map((ip) => probeHostRoomsEndpoint(ip, 320)));
    }
  })().finally(() => {
    activeLanProbePromise = null;
  });
  return activeLanProbePromise;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const trustedCorsHosts = new Set<string>([
    'ais-pre-zbe2yfartyoip5vr2tr34p-84575065276.us-east1.run.app',
    'ais-dev-zbe2yfartyoip5vr2tr34p-84575065276.us-east1.run.app',
    'appassets.androidplatform.net',
    'localhost',
    '127.0.0.1',
  ]);
  for (const rawOrigin of [process.env.APP_URL, ...(process.env.CORS_ALLOWED_ORIGINS || '').split(',')]) {
    if (!rawOrigin) continue;
    try {
      const parsed = new URL(rawOrigin.trim());
      if (parsed.host) trustedCorsHosts.add(parsed.host.toLowerCase());
      if (parsed.hostname) trustedCorsHosts.add(parsed.hostname.toLowerCase());
    } catch {
      // Ignore malformed env origin
    }
  }

  const isAllowedCorsOrigin = (origin: string, hostHeader: string | string[] | undefined): boolean => {
    if (origin === 'null' || origin.startsWith('file://')) {
      return true;
    }
    try {
      const parsed = new URL(origin);
      const requestHost = String(Array.isArray(hostHeader) ? hostHeader[0] : hostHeader || '').toLowerCase();
      if (requestHost && parsed.host.toLowerCase() === requestHost) return true;
      if (parsed.protocol === 'capacitor:' || parsed.protocol === 'ionic:' || parsed.protocol === 'file:') {
        return true;
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
      const originHost = parsed.host.toLowerCase();
      const originHostname = parsed.hostname.toLowerCase();
      if (
        parsed.protocol === 'https:' &&
        originHostname.endsWith('.run.app') &&
        (originHostname.startsWith('ais-dev-') || originHostname.startsWith('ais-pre-'))
      ) {
        return true;
      }
      return trustedCorsHosts.has(originHost) || trustedCorsHosts.has(originHostname);
    } catch {
      return false;
    }
  };

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    if (req.path.startsWith('/api/')) {
      // /api/* uses Authorization: Bearer tokens (never cookies), so allow exported APKs, WebViews, and static mirrors
      res.setHeader('Access-Control-Allow-Origin', origin && origin !== 'null' ? origin : '*');
      if (origin && origin !== 'null') {
        res.setHeader('Vary', 'Origin');
      }
    } else if (origin && isAllowedCorsOrigin(origin, host)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, instanceId: SERVER_INSTANCE_ID });
  });

  app.get('/api/network-info', (_req, res) => {
    res.json({
      port: PORT,
      lanIps: getLocalLanIps(),
      lanUrls: getLocalLanUrls(),
    });
  });

  app.get('/api/rooms', (req, res) => {
    const localOnly = req.query.localOnly === '1';
    res.json({ rooms: getMergedRoomsList(localOnly) });
  });

  app.get('/api/leaderboard', (req, res) => {
    const rawLimit = Number(req.query.limit || 50);
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.round(rawLimit))) : 50;
    const rows = Array.from(socialPlayers.values())
      .filter((rec) => typeof rec.mmr === 'number' && ((rec.wins || 0) > 0 || (rec.losses || 0) > 0 || (rec.rankedUpdatedAt || 0) > 0))
      .sort((a, b) => {
        const mmrDiff = (b.mmr ?? STARTING_MMR) - (a.mmr ?? STARTING_MMR);
        if (mmrDiff !== 0) return mmrDiff;
        const winDiff = (b.wins || 0) - (a.wins || 0);
        if (winDiff !== 0) return winDiff;
        return (b.mvps || 0) - (a.mvps || 0);
      })
      .slice(0, limit)
      .map((rec) => {
        const stats = getSocialRankedStats(rec);
        const tier = getRankTierInfo(stats.mmr, stats.highestTierId);
        return {
          numericId: rec.id,
          name: rec.name,
          mmr: stats.mmr,
          peakMmr: stats.peakMmr,
          rankTier: tier.id,
          division: tier.division,
          wins: stats.wins,
          losses: stats.losses,
          mvps: stats.mvps,
          winStreak: stats.winStreak,
          bestWinStreak: stats.bestWinStreak,
          level: Math.min(100, Math.max(1, Math.round(rec.level || 1))),
          updatedAt: rec.rankedUpdatedAt || rec.lastSeen,
        };
      });
    res.json({ ok: true, entries: rows });
  });

  app.get('/api/profile/:id', (req, res) => {
    const targetId = normalizeValidPlayerId(req.params.id);
    if (!targetId) {
      res.status(400).json({ ok: false, error: 'Invalid player ID' });
      return;
    }
    const rec = socialPlayers.get(targetId);
    if (!rec) {
      const def = createDefaultRankedStats();
      res.json({
        ok: true,
        profile: {
          numericId: targetId,
          name: `لاعب ${targetId}`,
          online: false,
          statusText: 'غير متصل',
          level: 1,
          ranked: def,
          tier: getRankTierInfo(def.mmr),
        },
      });
      return;
    }
    const ranked = getSocialRankedStats(rec);
    res.json({
      ok: true,
      profile: {
        numericId: rec.id,
        name: rec.name,
        online: rec.online,
        statusText: rec.statusText,
        level: Math.min(100, Math.max(1, Math.round(rec.level || 1))),
        ranked,
        tier: getRankTierInfo(ranked.mmr, ranked.highestTierId),
      },
    });
  });

  app.post('/api/ranked/complete', (req, res) => {
    const authId = getAuthenticatedSocialPlayerId(req);
    if (!authId) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawMatchId = typeof body.matchId === 'string' ? body.matchId.trim().slice(0, 64) : '';
    if (!rawMatchId) {
      res.status(400).json({ ok: false, error: 'matchId required' });
      return;
    }

    const name = sanitizeSocialName(typeof body.name === 'string' ? body.name : undefined, `لاعب ${authId}`);
    let rec = socialPlayers.get(authId);
    if (!rec) {
      rec = createEmptySocialRecord(authId, name);
      socialPlayers.set(authId, rec);
    }
    rec.name = name;
    if (typeof body.level === 'number' && Number.isFinite(body.level)) {
      rec.level = Math.min(100, Math.max(rec.level || 1, Math.round(body.level)));
    }
    rec.lastSeen = Date.now();

    const settledIds = rec.settledMatchIds ?? (rec.settledMatchIds = []);
    const currentStats = getSocialRankedStats(rec);
    if (settledIds.includes(rawMatchId) || currentStats.recentMatches.some((m) => m.matchId === rawMatchId)) {
      res.json({
        ok: true,
        duplicateIgnored: true,
        ranked: currentStats,
      });
      return;
    }

    const session = serverMatchSessions.get(rawMatchId);
    let mode: MatchSizeMode =
      body.mode === '2v2' || body.mode === '3v3' || body.mode === '4v4' ? body.mode : '1v1';
    let rankedMatch = body.ranked === true;
    let participantCount = Number.isFinite(Number(body.participantCount))
      ? Math.max(1, Math.min(8, Math.round(Number(body.participantCount))))
      : 1;
    let opponentAvgMmr = Number.isFinite(Number(body.opponentAvgMmr))
      ? Math.round(Number(body.opponentAvgMmr))
      : currentStats.mmr;

    if (session) {
      // Server session authority overrides untrusted client mode/ranked/participants
      if (session.participantSocialIds.size > 0 && !session.participantSocialIds.has(authId)) {
        res.status(403).json({ ok: false, error: 'Not a participant of this match' });
        return;
      }
      mode = session.mode;
      rankedMatch = session.ranked;
      participantCount = Math.max(session.participantTokens.size, participantCount);
      opponentAvgMmr = Math.round((session.blueAvgMmr + session.orangeAvgMmr) / 2);
    }

    const settlement = computeRankedMatchSettlement(currentStats, {
      matchId: rawMatchId,
      mode,
      ranked: rankedMatch,
      won: body.won === true,
      isMvp: body.isMvp === true,
      goals: Number(body.goals) || 0,
      saves: Number(body.saves) || 0,
      shots: Number(body.shots) || 0,
      demos: Number(body.demos) || 0,
      blueScore: Number(body.blueScore) || 0,
      orangeScore: Number(body.orangeScore) || 0,
      opponentAvgMmr,
      participantCount,
    });

    applyRankedStatsToSocialRecord(rec, settlement.nextStats);
    settledIds.push(rawMatchId);
    if (settledIds.length > 500) {
      settledIds.splice(0, settledIds.length - 500);
    }
    scheduleSaveSocialStore();

    if (settlement.promoted) {
      dispatchPlayerNotification(
        authId,
        {
          dedupId: `rank_promoted_${settlement.tierAfter.id}_${rawMatchId}`,
          type: 'account_activity',
          route: 'ranked',
          titleAr: `ترقية جديدة! وصلت إلى ${settlement.tierAfter.nameAr}`,
          titleEn: `Rank Up! Reached ${settlement.tierAfter.nameEn}`,
          bodyAr: `تصنيفك الآن ${settlement.mmrAfter} MMR — مكافأة الرتبة بانتظارك في الدوري المصنّف.`,
          bodyEn: `Your MMR is now ${settlement.mmrAfter} — claim your tier reward in Ranked.`,
        },
        { dedupWindowMs: 24 * 60 * 60 * 1000 }
      );
    }

    res.json({
      ok: true,
      duplicateIgnored: settlement.duplicateIgnored,
      ranked: settlement.nextStats,
      settlement: {
        mmrBefore: settlement.mmrBefore,
        mmrAfter: settlement.mmrAfter,
        mmrDelta: settlement.mmrDelta,
        streakBonus: settlement.streakBonus,
        mvpBonus: settlement.mvpBonus,
        beginnerProtectionApplied: settlement.beginnerProtectionApplied,
        promoted: settlement.promoted,
        demoted: settlement.demoted,
        tierAfter: settlement.tierAfter,
      },
    });
  });

  app.post('/api/leaderboard/report', (req, res) => {
    const authId = getAuthenticatedSocialPlayerId(req);
    if (!authId) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawLevel = Number(body.level);
    const name = sanitizeSocialName(typeof body.name === 'string' ? body.name : undefined, `لاعب ${authId}`);

    let rec = socialPlayers.get(authId);
    if (!rec) {
      rec = createEmptySocialRecord(authId, name);
      applyRankedStatsToSocialRecord(rec, createDefaultRankedStats());
      socialPlayers.set(authId, rec);
    } else if (typeof rec.mmr !== 'number') {
      applyRankedStatsToSocialRecord(rec, createDefaultRankedStats());
    }
    rec.name = name;
    if (Number.isFinite(rawLevel)) {
      rec.level = Math.min(100, Math.max(rec.level ?? 1, Math.round(rawLevel)));
    }
    rec.rankedUpdatedAt = Date.now();
    rec.lastSeen = Date.now();
    scheduleSaveSocialStore();
    res.json({ ok: true, ranked: getSocialRankedStats(rec) });
  });

  app.get('/api/rooms/:code', async (req, res) => {
    const rateKey = String(req.ip || req.socket?.remoteAddress || 'http');
    const waitSec = getJoinRateLimitWaitSec(rateKey);
    if (waitSec > 0) {
      res.status(429).json({
        ok: false,
        error: `محاولات كثيرة متتالية — انتظر ${waitSec} ثانية قبل البحث مجدداً`,
      });
      return;
    }
    const code = normalizeRoomCode(req.params.code);
    const localRoom = code ? rooms.get(code) : undefined;
    if (localRoom) {
      clearJoinFailures(rateKey);
      res.json({ ok: true, room: serializeRoom(localRoom) });
      return;
    }
    if (code) {
      let remoteRoom = findRemoteRoomByCode(code);
      if (!remoteRoom) {
        await probeHotspotGateway(true);
        remoteRoom = findRemoteRoomByCode(code);
      }
      if (remoteRoom) {
        clearJoinFailures(rateKey);
        res.json({
          ok: true,
          room: remoteRoom,
          isRemote: true,
          wsUrl: remoteRoom.wsUrl,
        });
        return;
      }
    }
    recordJoinFailure(rateKey);
    res.status(404).json({ ok: false, error: 'لم يتم العثور على غرفة بهذا المفتاح' });
  });

  // ==================== Online Social & WebRTC Signaling Endpoints ====================

  app.post('/api/social/profile', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const id = normalizeValidPlayerId(body.id);
    if (!id) {
      res.status(400).json({ ok: false, message: 'معرف اللاعب يجب أن يكون مكوناً من 6 أرقام' });
      return;
    }
    const now = Date.now();
    pruneSocialStores(now);

    const existing = socialPlayers.get(id);
    const online = body.online !== false;
    const name = sanitizeSocialName(body.name, existing?.name || `لاعب ${id}`);
    const statusText = online ? sanitizeStatusText(body.statusText) : 'غير متصل';
    const custom = sanitizeCustomPayload(body.custom) ?? existing?.custom;

    const record: SocialPlayerRecord = existing ?? createEmptySocialRecord(id, name, now);
    record.name = name;
    record.online = online;
    record.statusText = statusText;
    record.lastSeen = now;
    if (custom) record.custom = custom;

    socialPlayers.set(id, record);
    scheduleSaveSocialStore();
    notifyFriendsStateDirty(record);

    const existingAuthId = getAuthenticatedSocialPlayerId(req);
    const sessionToken =
      existingAuthId === id
        ? String(req.headers.authorization || '').slice(7).trim()
        : issueSocialSessionToken(id);

    res.json({
      ok: true,
      sessionToken,
      linkedEmail: record.email || '',
      linkedEmailVerified: Boolean(record.email && record.emailVerified),
      cloudSaveUpdatedAt: typeof record.cloudSaveUpdatedAt === 'number' ? record.cloudSaveUpdatedAt : null,
      profile: serializeSocialPlayer(record),
    });
  });

  app.post('/api/social/link-email', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const id = normalizeValidPlayerId(body.id);
    const rawEmail = String(body.email ?? '').trim().toLowerCase().slice(0, 160);
    const rawPassword = String(body.password ?? '').slice(0, 64);
    const rawCode = String(body.code ?? '').replace(/\D/g, '').slice(0, 6);

    if (!id) {
      res.status(400).json({ ok: false, message: 'معرف اللاعب يجب أن يكون مكوناً من 6 أرقام' });
      return;
    }
    if (rawPassword.length < 6) {
      res.status(400).json({ ok: false, message: 'يرجى إدخال كلمة مرور من 6 أحرف/أرقام على الأقل لحماية حسابك.' });
      return;
    }

    const rateKey = `${String(req.ip || req.socket?.remoteAddress || 'http')}:${rawEmail}`;
    const waitSec = getEmailAuthLockoutWaitSec(rateKey);
    if (waitSec > 0) {
      res.status(429).json({
        ok: false,
        message: `محاولات كلمة مرور كثيرة متتالية — انتظر ${waitSec} ثانية ثم أعد المحاولة.`,
      });
      return;
    }

    const domainCheck = await validateEmailAddressReal(rawEmail);
    if (!domainCheck.ok) {
      res.status(400).json({ ok: false, message: domainCheck.message });
      return;
    }

    const authId = getAuthenticatedSocialPlayerId(req);
    if (authId && authId !== id) {
      res.status(401).json({ ok: false, message: 'يرجى المحاولة مرة أخرى بعد تحديث الجلسة' });
      return;
    }

    const now = Date.now();
    // Cleanup expired OTP challenges
    for (const [k, v] of pendingEmailOtps.entries()) {
      if (v.expiresAt <= now) pendingEmailOtps.delete(k);
    }

    let existingOwner: SocialPlayerRecord | null = null;
    for (const p of socialPlayers.values()) {
      if (p.email === rawEmail) {
        existingOwner = p;
        break;
      }
    }

    const curRecord = socialPlayers.get(id);
    if (!existingOwner && curRecord?.email && curRecord.email !== rawEmail && curRecord.emailPasswordHash) {
      if (authId !== id) {
        res.status(401).json({ ok: false, message: 'هذا المعرف مرتبط ببريد آخر — سجّل الخروج أولاً لربط بريد جديد.' });
        return;
      }
    }

    // Account recovery or existing-email sign-in check: require matching password!
    if (existingOwner) {
      if (existingOwner.emailPasswordSalt && existingOwner.emailPasswordHash) {
        if (!verifyAccountSecret(rawPassword, existingOwner.emailPasswordSalt, existingOwner.emailPasswordHash)) {
          const lockedSec = recordEmailAuthFailure(rateKey);
          res.status(lockedSec > 0 ? 429 : 403).json({
            ok: false,
            message:
              lockedSec > 0
                ? `محاولات كلمة مرور كثيرة — انتظر ${lockedSec} ثانية قبل المحاولة مجدداً.`
                : 'كلمة المرور غير صحيحة لهذا البريد الإلكتروني — لا يمكن الدخول بدون كلمة المرور الصحيحة.',
          });
          return;
        }
      } else if (existingOwner.id !== id) {
        // Legacy passwordless email record from older version — refuse hijack unless OTP is enabled & verified
        const hasResend = Boolean(getConfiguredResendKey());
        if (!hasResend) {
          res.status(403).json({
            ok: false,
            message: 'هذا البريد محفوظ مسبقاً بدون كلمة مرور — لا يمكن استرجاعه بدون تفعيل تحقق البريد (OTP) أو استخدام Google.',
          });
          return;
        }
      }
    }

    const hasResend = Boolean(getConfiguredResendKey());
    const otpKey = `${id}:${rawEmail}`;

    // If server email OTP delivery isn't configured, allow login ONLY for already-verified accounts
    // whose password already passed verification above; never accept fake/unverified demo OTPs.
    if (!hasResend) {
      if (existingOwner && existingOwner.emailVerified && existingOwner.emailPasswordHash) {
        if (existingOwner.id !== id && curRecord) {
          for (const fid of curRecord.friends) {
            if (fid !== existingOwner.id && existingOwner.friends.size < MAX_SOCIAL_FRIENDS) {
              existingOwner.friends.add(fid);
            }
          }
        }
        clearEmailAuthFailures(rateKey);
        existingOwner.online = true;
        existingOwner.lastSeen = now;
        scheduleSaveSocialStore();
        notifyFriendsStateDirty(existingOwner);
        const token = issueSocialSessionToken(existingOwner.id);
        const wasDifferentDevice = existingOwner.id !== id;
        res.json({
          ok: true,
          recovered: wasDifferentDevice,
          verified: true,
          id: existingOwner.id,
          email: rawEmail,
          friendsCount: existingOwner.friends.size,
          cloudSavePayload: existingOwner.cloudSavePayload || null,
          cloudSaveUpdatedAt: existingOwner.cloudSaveUpdatedAt || null,
          sessionToken: token,
          profile: serializeSocialPlayer(existingOwner),
          message: wasDifferentDevice
            ? `تم استرجاع حسابك وتقدمك المحفوظ بنجاح (ID: ${existingOwner.id} · ${existingOwner.friends.size} صديق)!`
            : `تم تسجيل الدخول ومزامنة حسابك بنجاح (ID: ${existingOwner.id})!`,
        });
        return;
      }

      res.status(400).json({
        ok: false,
        message:
          'إرسال رمز التحقق غير مفعّل على الخادم (RESEND_API_KEY غير مضبوط). سجّل عبر زر Google للحصول على توثيق فوري وحفظ سحابي حقيقي.',
      });
      return;
    }

    // Enforce real 6-digit email OTP verification via Resend
    if (!rawCode) {
      const otp = String(crypto.randomInt(100000, 1000000));
      const otpHashed = hashAccountSecret(otp);
      const passHashed = hashAccountSecret(rawPassword);
      const sendRes = await sendResendVerificationOtp(rawEmail, otp);
      if (!sendRes.ok) {
        res.status(400).json({
          ok: false,
          message: sendRes.error || 'تعذر إرسال رمز التحقق إلى بريدك الإلكتروني.',
        });
        return;
      }
      pendingEmailOtps.set(otpKey, {
        codeHash: otpHashed.hash,
        salt: otpHashed.salt,
        email: rawEmail,
        playerId: id,
        passwordSalt: passHashed.salt,
        passwordHash: passHashed.hash,
        expiresAt: now + 10 * 60 * 1000,
        attempts: 0,
      });
      res.json({
        ok: true,
        requiresOtp: true,
        email: rawEmail,
        message: `تم إرسال رمز تحقق من 6 أرقام إلى بريدك (${rawEmail}) — أدخل الرمز لإتمام التوثيق.`,
      });
      return;
    }

    const pending = pendingEmailOtps.get(otpKey);
    if (!pending || pending.expiresAt <= now) {
      pendingEmailOtps.delete(otpKey);
      res.status(400).json({ ok: false, message: 'انتهت صلاحية رمز التحقق — اطلب رمزاً جديداً.' });
      return;
    }
    pending.attempts += 1;
    if (pending.attempts > 5) {
      pendingEmailOtps.delete(otpKey);
      res.status(429).json({ ok: false, message: 'تجاوزت عدد المحاولات المسموح — اطلب رمز تحقق جديداً.' });
      return;
    }
    if (!verifyAccountSecret(rawCode, pending.salt, pending.codeHash)) {
      res.status(400).json({ ok: false, message: 'رمز التحقق غير صحيح — تأكد من الأرقام الـ 6 المدخلة.' });
      return;
    }
    pendingEmailOtps.delete(otpKey);

    clearEmailAuthFailures(rateKey);
    const passHashed = hashAccountSecret(rawPassword);

    if (existingOwner) {
      if (existingOwner.id !== id && curRecord) {
        for (const fid of curRecord.friends) {
          if (fid !== existingOwner.id && existingOwner.friends.size < MAX_SOCIAL_FRIENDS) {
            existingOwner.friends.add(fid);
          }
        }
      }
      if (!existingOwner.emailPasswordHash) {
        existingOwner.emailPasswordSalt = passHashed.salt;
        existingOwner.emailPasswordHash = passHashed.hash;
      }
      existingOwner.emailVerified = true;
      existingOwner.online = true;
      existingOwner.lastSeen = now;
      scheduleSaveSocialStore();
      notifyFriendsStateDirty(existingOwner);
      const token = issueSocialSessionToken(existingOwner.id);
      const wasDifferentDevice = existingOwner.id !== id;
      if (wasDifferentDevice) {
        dispatchPlayerNotification(
          existingOwner.id,
          {
            dedupId: `account_login_${existingOwner.id}_${Math.floor(now / 120_000)}`,
            type: 'account_activity',
            route: 'account',
            titleAr: 'تم تسجيل دخول جديد إلى حسابك',
            titleEn: 'New Sign-In to Your Account',
            bodyAr: `تم استرجاع ومزامنة حسابك (ID: ${existingOwner.id}) بنجاح عبر البريد الموثّق.`,
            bodyEn: `Your account (ID: ${existingOwner.id}) was synced via verified email.`,
          },
          { dedupWindowMs: 120_000 }
        );
      }
      res.json({
        ok: true,
        recovered: wasDifferentDevice,
        verified: true,
        id: existingOwner.id,
        email: rawEmail,
        friendsCount: existingOwner.friends.size,
        cloudSavePayload: existingOwner.cloudSavePayload || null,
        cloudSaveUpdatedAt: existingOwner.cloudSaveUpdatedAt || null,
        sessionToken: token,
        profile: serializeSocialPlayer(existingOwner),
        message: wasDifferentDevice
          ? `تم استرجاع حسابك وتقدمك المحفوظ بنجاح (ID: ${existingOwner.id} · ${existingOwner.friends.size} صديق)!`
          : `تم تسجيل الدخول ومزامنة حسابك بنجاح (ID: ${existingOwner.id})!`,
      });
      return;
    }

    const name = sanitizeSocialName(body.name, `لاعب ${id}`);
    let rec = socialPlayers.get(id);
    if (!rec) {
      rec = createEmptySocialRecord(id, name, now);
      rec.online = true;
      socialPlayers.set(id, rec);
    }
    rec.email = rawEmail;
    rec.emailVerified = true;
    rec.emailPasswordSalt = passHashed.salt;
    rec.emailPasswordHash = passHashed.hash;
    rec.online = true;
    rec.lastSeen = now;
    scheduleSaveSocialStore();
    notifyFriendsStateDirty(rec);
    const token = issueSocialSessionToken(rec.id);
    res.json({
      ok: true,
      recovered: false,
      verified: true,
      id: rec.id,
      email: rawEmail,
      friendsCount: rec.friends.size,
      cloudSavePayload: rec.cloudSavePayload || null,
      cloudSaveUpdatedAt: rec.cloudSaveUpdatedAt || null,
      sessionToken: token,
      profile: serializeSocialPlayer(rec),
      message: `تم التحقق من بريدك بالرمز وتوثيق حسابك بنجاح (ID: ${rec.id})!`,
    });
  });

  app.post('/api/social/cloud-save', (req, res) => {
    const authId = getAuthenticatedSocialPlayerId(req);
    if (!authId) {
      res.status(401).json({ ok: false, message: 'جلسة غير مصرح بها' });
      return;
    }
    const rec = socialPlayers.get(authId);
    if (!rec || !rec.email) {
      res.status(403).json({ ok: false, message: 'يرجى ربط حسابك بالبريد الإلكتروني أولاً لتفعيل الحفظ السحابي.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawPayload = typeof body.payloadJson === 'string' ? body.payloadJson : '';
    if (!rawPayload || rawPayload.length > 32000) {
      res.status(400).json({ ok: false, message: 'بيانات الحفظ السحابي غير صالحة أو تتجاوز الحد المسموح.' });
      return;
    }
    let parsed: Record<string, unknown> | null = null;
    try {
      const candidate = JSON.parse(rawPayload) as unknown;
      if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
        parsed = candidate as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }
    if (!parsed || parsed.v !== 1) {
      res.status(400).json({ ok: false, message: 'بنية ملف الحفظ السحابي غير صالحة.' });
      return;
    }

    const now = Date.now();
    rec.cloudSavePayload = rawPayload;
    rec.cloudSaveUpdatedAt = now;
    rec.lastSeen = now;
    if (typeof body.name === 'string') {
      rec.name = sanitizeSocialName(body.name, rec.name);
    }
    if (typeof body.level === 'number' && Number.isFinite(body.level)) {
      rec.level = Math.min(100, Math.max(1, Math.round(body.level)));
    }
    if (typeof body.mmr === 'number' && Number.isFinite(body.mmr)) {
      rec.mmr = Math.min(5000, Math.max(100, Math.round(body.mmr)));
      rec.rankedUpdatedAt = now;
    }
    if (typeof body.wins === 'number' && Number.isFinite(body.wins)) {
      rec.wins = Math.min(100000, Math.max(0, Math.round(body.wins)));
    }
    if (typeof body.losses === 'number' && Number.isFinite(body.losses)) {
      rec.losses = Math.min(100000, Math.max(0, Math.round(body.losses)));
    }
    scheduleSaveSocialStore();
    res.json({ ok: true, updatedAtMs: now });
  });

  app.get('/api/social/cloud-restore', (req, res) => {
    const authId = getAuthenticatedSocialPlayerId(req);
    if (!authId) {
      res.status(401).json({ ok: false, message: 'جلسة غير مصرح بها' });
      return;
    }
    const rec = socialPlayers.get(authId);
    if (!rec || !rec.email) {
      res.json({
        ok: true,
        found: false,
        payloadJson: null,
        updatedAtMs: null,
        linkedEmail: '',
        verified: false,
      });
      return;
    }
    res.json({
      ok: true,
      found: Boolean(rec.cloudSavePayload),
      payloadJson: rec.cloudSavePayload || null,
      updatedAtMs: rec.cloudSaveUpdatedAt || null,
      linkedEmail: rec.email,
      verified: Boolean(rec.emailVerified),
    });
  });

  app.get('/api/social/player/:id', (req, res) => {
    const id = normalizeValidPlayerId(req.params.id);
    if (!id) {
      res.status(400).json({ ok: false, message: 'أدخل رقم ID صحيح مكون من 6 أرقام' });
      return;
    }
    const rec = socialPlayers.get(id);
    if (!rec) {
      res.status(404).json({ ok: false, message: `لم يتم العثور على لاعب برقم ID ${id}` });
      return;
    }
    res.json({ ok: true, player: serializeSocialPlayer(rec) });
  });

  app.get('/api/social/online', (_req, res) => {
    const now = Date.now();
    const excludeId = normalizeValidPlayerId(_req.query?.excludeId);
    const roomBySocialId = new Map<string, string>();
    for (const r of rooms.values()) {
      if (r.isPrivate) continue;
      for (const m of r.members.values()) {
        if (m.socialId) {
          roomBySocialId.set(m.socialId, r.code);
          ensureSocialMemberPresence(m.socialId, m.name, `في غرفة #${r.code}`);
        }
      }
    }

    const activePlayers: Array<ReturnType<typeof serializeSocialPlayer> & { roomCode?: string }> = [];
    for (const rec of socialPlayers.values()) {
      if (excludeId && rec.id === excludeId) continue;
      const recentlySeen = now - rec.lastSeen < 180_000;
      if (!rec.online && !recentlySeen) continue;
      const roomCode = roomBySocialId.get(rec.id);
      activePlayers.push({
        ...serializeSocialPlayer(rec),
        online: true,
        ...(roomCode ? { roomCode } : {}),
      });
    }
    activePlayers.sort((a, b) => {
      if (Boolean(a.roomCode) !== Boolean(b.roomCode)) return a.roomCode ? -1 : 1;
      return b.lastSeen - a.lastSeen;
    });
    res.json({ ok: true, players: activePlayers.slice(0, 45) });
  });

  app.get('/api/social/state/:id', (req, res) => {
    const id = normalizeValidPlayerId(req.params.id);
    if (!id) {
      res.status(400).json({ ok: false, message: 'معرف اللاعب غير صالح' });
      return;
    }
    const authId = getAuthenticatedSocialPlayerId(req);
    if (authId !== id) {
      res.status(401).json({ ok: false, message: 'جلسة غير مصرح بها — جاري إعادة المزامنة' });
      return;
    }
    const rec = socialPlayers.get(id);
    if (!rec) {
      res.json({ ok: true, friends: [], requests: [], outgoingRequests: [], invites: [] });
      return;
    }
    const now = Date.now();
    for (const [invId, inv] of rec.invites.entries()) {
      if (now - inv.createdAt > SOCIAL_INVITE_TTL_MS || inv.status !== 'pending') {
        rec.invites.delete(invId);
      }
    }

    const friends = Array.from(rec.friends)
      .map((fid) => {
        const f = socialPlayers.get(fid);
        if (f) return serializeSocialPlayer(f);
        return {
          id: fid,
          name: `لاعب ${fid}`,
          online: false,
          statusText: 'غير متصل',
          lastSeen: 0,
        };
      })
      .sort((a, b) => {
        if (a.online !== b.online) return a.online ? -1 : 1;
        return a.name.localeCompare(b.name, 'ar');
      });

    const requests = Array.from(rec.requests.values())
      .map((r) => {
        const senderRec = socialPlayers.get(r.fromId);
        return {
          fromId: r.fromId,
          fromName: senderRec?.name || r.fromName,
          createdAt: r.createdAt,
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);

    const outgoingRequests = Array.from(rec.outgoing.values())
      .map((o) => {
        const targetRec = socialPlayers.get(o.toId);
        return {
          toId: o.toId,
          toName: targetRec?.name || o.toName,
          createdAt: o.createdAt,
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);

    const invites = Array.from(rec.invites.values()).sort((a, b) => b.createdAt - a.createdAt);
    res.json({ ok: true, friends, requests, outgoingRequests, invites });
  });

  app.post('/api/social/friend-request', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const fromId = normalizeValidPlayerId(body.fromId);
    const targetId = normalizeValidPlayerId(body.targetId);
    if (!fromId || !targetId) {
      res.status(400).json({ ok: false, message: 'أدخل رقم ID صحيح مكون من 6 أرقام' });
      return;
    }
    const authId = getAuthenticatedSocialPlayerId(req);
    if (authId !== fromId) {
      res.status(401).json({ ok: false, message: 'يرجى المحاولة مرة أخرى بعد تحديث الجلسة' });
      return;
    }
    if (fromId === targetId) {
      res.status(400).json({ ok: false, message: 'لا يمكنك إضافة نفسك!' });
      return;
    }
    const now = Date.now();
    let sender = socialPlayers.get(fromId);
    if (!sender) {
      sender = createEmptySocialRecord(fromId, String(body.fromName || ''), now);
      sender.online = true;
      socialPlayers.set(fromId, sender);
    }
    if (sender.friends.has(targetId)) {
      res.json({ ok: false, message: 'هذا اللاعب موجود في قائمة أصدقائك بالفعل' });
      return;
    }
    if (sender.friends.size >= MAX_SOCIAL_FRIENDS) {
      res.status(429).json({ ok: false, message: 'وصلت للحد الأقصى لعدد الأصدقاء (60)' });
      return;
    }

    let target = socialPlayers.get(targetId);
    let pendingQueued = false;
    if (!target) {
      const hintName = sanitizeSocialName(body.targetName, `لاعب ${targetId}`);
      target = createEmptySocialRecord(targetId, hintName, now);
      socialPlayers.set(targetId, target);
      pendingQueued = true;
    }

    if (target.friends.has(fromId)) {
      sender.friends.add(targetId);
      sender.outgoing.delete(targetId);
      target.requests.delete(fromId);
      scheduleSaveSocialStore();
      pushSocialEvent(fromId, { kind: 'state_dirty' });
      res.json({ ok: false, message: 'هذا اللاعب موجود في قائمة أصدقائك بالفعل' });
      return;
    }

    // Mutual request auto-accept: if target already sent us a request, become friends immediately!
    if (sender.requests.has(targetId)) {
      sender.requests.delete(targetId);
      sender.outgoing.delete(targetId);
      target.requests.delete(fromId);
      target.outgoing.delete(fromId);
      if (sender.friends.size < MAX_SOCIAL_FRIENDS) sender.friends.add(targetId);
      if (target.friends.size < MAX_SOCIAL_FRIENDS) target.friends.add(fromId);
      scheduleSaveSocialStore();
      pushSocialEvent(fromId, { kind: 'state_dirty' });
      pushSocialEvent(targetId, { kind: 'state_dirty' });
      res.json({
        ok: true,
        autoAccepted: true,
        message: `أصبحتما أصدقاء الآن مع ${target.name}!`,
      });
      return;
    }

    if (target.requests.has(fromId)) {
      res.json({
        ok: true,
        alreadySent: true,
        offlineQueued: !target.online,
        pendingQueued,
        message: `تم إرسال طلب الصداقة إلى ${target.name} مسبقاً (بانتظار القبول)`,
      });
      return;
    }

    if (target.requests.size >= MAX_SOCIAL_REQUESTS) {
      res.status(429).json({ ok: false, message: 'صندوق طلبات الصداقة لدى هذا اللاعب ممتلئ حالياً' });
      return;
    }
    const fromName = sanitizeSocialName(body.fromName, sender.name || `لاعب ${fromId}`);
    target.requests.set(fromId, {
      fromId,
      fromName,
      createdAt: now,
    });
    sender.outgoing.set(targetId, {
      toId: targetId,
      toName: target.name,
      createdAt: now,
    });
    scheduleSaveSocialStore();
    pushSocialEvent(targetId, { kind: 'state_dirty' });
    pushSocialEvent(fromId, { kind: 'state_dirty' });
    dispatchPlayerNotification(
      targetId,
      {
        dedupId: `friend_req_${fromId}_to_${targetId}`,
        type: 'account_activity',
        route: 'friends',
        titleAr: `طلب صداقة جديد من ${fromName}`,
        titleEn: `New Friend Request from ${fromName}`,
        bodyAr: `اللاعب ${fromName} (ID: ${fromId}) يريد إضافتك إلى قائمة الأصدقاء.`,
        bodyEn: `${fromName} (ID: ${fromId}) wants to add you as a friend.`,
      },
      { dedupWindowMs: 6 * 60 * 60 * 1000 }
    );
    res.json({
      ok: true,
      offlineQueued: !target.online,
      pendingQueued,
      message: target.online
        ? `تم إرسال طلب الصداقة فوراً إلى ${target.name} (متصل الآن ✓)`
        : pendingQueued
          ? `تم حفظ الطلب للاعب ${targetId}، لكن هذا الرقم لم يدخل على نفس السيرفر بعد — تأكد أنه يفتح نفس الرابط (أو سجّلا بحساب Google) ليصله الطلب، أو أرسل له كود الطلب أدناه.`
          : `تم إرسال طلب الصداقة إلى ${target.name} — سيصله فور دخوله للعبة.`,
    });
  });

  app.post('/api/social/friend-cancel', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const myId = normalizeValidPlayerId(body.myId);
    const targetId = normalizeValidPlayerId(body.targetId);
    if (!myId || !targetId) {
      res.status(400).json({ ok: false, message: 'معرف غير صالح' });
      return;
    }
    if (getAuthenticatedSocialPlayerId(req) !== myId) {
      res.status(401).json({ ok: false, message: 'غير مصرح' });
      return;
    }
    const me = socialPlayers.get(myId);
    const target = socialPlayers.get(targetId);
    me?.outgoing.delete(targetId);
    target?.requests.delete(myId);
    scheduleSaveSocialStore();
    pushSocialEvent(myId, { kind: 'state_dirty' });
    pushSocialEvent(targetId, { kind: 'state_dirty' });
    res.json({ ok: true });
  });

  app.post('/api/social/friend-remove', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const myId = normalizeValidPlayerId(body.myId);
    const friendId = normalizeValidPlayerId(body.friendId);
    if (!myId || !friendId) {
      res.status(400).json({ ok: false, message: 'معرف غير صالح' });
      return;
    }
    if (getAuthenticatedSocialPlayerId(req) !== myId) {
      res.status(401).json({ ok: false, message: 'غير مصرح' });
      return;
    }
    socialPlayers.get(myId)?.friends.delete(friendId);
    socialPlayers.get(friendId)?.friends.delete(myId);
    scheduleSaveSocialStore();
    pushSocialEvent(myId, { kind: 'state_dirty' });
    pushSocialEvent(friendId, { kind: 'state_dirty' });
    res.json({ ok: true });
  });

  app.post('/api/social/friend-respond', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const myId = normalizeValidPlayerId(body.myId);
    const fromId = normalizeValidPlayerId(body.fromId);
    const accept = body.accept === true;
    if (!myId || !fromId) {
      res.status(400).json({ ok: false, message: 'معرف غير صالح' });
      return;
    }
    if (getAuthenticatedSocialPlayerId(req) !== myId) {
      res.status(401).json({ ok: false, message: 'غير مصرح' });
      return;
    }
    const me = socialPlayers.get(myId);
    if (!me) {
      res.status(404).json({ ok: false, message: 'الحساب غير مسجل حالياً' });
      return;
    }
    const reqEntry = me.requests.get(fromId);
    me.requests.delete(fromId);
    const existingOther = socialPlayers.get(fromId);
    existingOther?.outgoing.delete(myId);

    if (accept) {
      let other = existingOther;
      if (!other) {
        other = createEmptySocialRecord(fromId, reqEntry?.fromName || `لاعب ${fromId}`, Date.now());
        socialPlayers.set(fromId, other);
      }
      if (me.friends.size < MAX_SOCIAL_FRIENDS) me.friends.add(fromId);
      if (other.friends.size < MAX_SOCIAL_FRIENDS) other.friends.add(myId);
      me.outgoing.delete(fromId);
      other.requests.delete(myId);
    } else {
      pushSocialEvent(fromId, { kind: 'friend_declined', byId: myId, byName: me.name });
    }
    scheduleSaveSocialStore();
    pushSocialEvent(fromId, { kind: 'state_dirty' });
    pushSocialEvent(myId, { kind: 'state_dirty' });
    if (accept) {
      dispatchPlayerNotification(
        fromId,
        {
          dedupId: `friend_acc_${myId}_for_${fromId}`,
          type: 'account_activity',
          route: 'friends',
          titleAr: `${me.name} قبل طلب صداقتك!`,
          titleEn: `${me.name} accepted your friend request!`,
          bodyAr: 'يمكنك الآن دعوته إلى المباريات مباشرة من قائمة الأصدقاء.',
          bodyEn: 'You can now invite them directly from your Friends list.',
        },
        { dedupWindowMs: 6 * 60 * 60 * 1000 }
      );
    }
    res.json({ ok: true });
  });

  app.post('/api/social/friend-code-sync', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const myId = normalizeValidPlayerId(body.myId);
    const friendId = normalizeValidPlayerId(body.friendId);
    const mode = body.mode === 'request' ? 'request' : 'accept';
    if (!myId || !friendId || myId === friendId) {
      res.status(400).json({ ok: false, message: 'معرف غير صالح' });
      return;
    }
    if (getAuthenticatedSocialPlayerId(req) !== myId) {
      res.status(401).json({ ok: false, message: 'غير مصرح' });
      return;
    }
    const now = Date.now();
    const myName = sanitizeSocialName(body.myName, `لاعب ${myId}`);
    const friendName = sanitizeSocialName(body.friendName, `لاعب ${friendId}`);

    let me = socialPlayers.get(myId);
    if (!me) {
      me = createEmptySocialRecord(myId, myName, now);
      me.online = true;
      socialPlayers.set(myId, me);
    } else if (myName) {
      me.name = myName;
    }

    let other = socialPlayers.get(friendId);
    if (!other) {
      other = createEmptySocialRecord(friendId, friendName, now);
      socialPlayers.set(friendId, other);
    }

    if (mode === 'accept') {
      if (me.friends.size < MAX_SOCIAL_FRIENDS) me.friends.add(friendId);
      if (other.friends.size < MAX_SOCIAL_FRIENDS) other.friends.add(myId);
      me.requests.delete(friendId);
      me.outgoing.delete(friendId);
      other.requests.delete(myId);
      other.outgoing.delete(myId);
    } else if (!me.friends.has(friendId)) {
      if (!me.requests.has(friendId) && me.requests.size < MAX_SOCIAL_REQUESTS) {
        me.requests.set(friendId, { fromId: friendId, fromName: other.name, createdAt: now });
      }
      if (!other.outgoing.has(myId) && other.outgoing.size < MAX_SOCIAL_REQUESTS) {
        other.outgoing.set(myId, { toId: myId, toName: me.name, createdAt: now });
      }
    }

    scheduleSaveSocialStore();
    pushSocialEvent(myId, { kind: 'state_dirty' });
    pushSocialEvent(friendId, { kind: 'state_dirty' });
    res.json({ ok: true });
  });

  app.post('/api/social/lobby-invite', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const fromId = normalizeValidPlayerId(body.fromId);
    const targetId = normalizeValidPlayerId(body.targetId);
    const roomCode = normalizeRoomCode(body.roomCode);
    const offerSdp = typeof body.offerSdp === 'string' ? body.offerSdp : '';
    if (!fromId || !targetId || (!roomCode && !offerSdp) || offerSdp.length > 24000) {
      res.status(400).json({ ok: false, message: 'بيانات الدعوة غير صالحة' });
      return;
    }
    if (getAuthenticatedSocialPlayerId(req) !== fromId) {
      res.status(401).json({ ok: false, message: 'غير مصرح' });
      return;
    }
    const target = socialPlayers.get(targetId);
    if (!target) {
      res.status(404).json({ ok: false, message: 'الصديق غير متصل حالياً' });
      return;
    }
    const nowMs = Date.now();
    for (const [k, existing] of Array.from(target.invites.entries())) {
      if (existing.fromId === fromId || nowMs - existing.createdAt > 120_000) {
        target.invites.delete(k);
      }
    }
    if (target.invites.size >= MAX_INVITES_PER_PLAYER) {
      const oldestKey = target.invites.keys().next().value;
      if (oldestKey) target.invites.delete(oldestKey);
    }

    const rawCfg = (body.roomConfig && typeof body.roomConfig === 'object' ? body.roomConfig : {}) as Record<string, unknown>;
    const inviteId = `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const fromName = sanitizeSocialName(body.fromName, `لاعب ${fromId}`);
    const fromCustom = sanitizeCustomPayload(body.fromCustom) ?? {};
    const mapTheme =
      rawCfg.mapTheme === 'cyber' || rawCfg.mapTheme === 'sunset' || rawCfg.mapTheme === 'orbital'
        ? rawCfg.mapTheme
        : 'orbital';
    const arenaLayout: ArenaLayout =
      rawCfg.arenaLayout === 'long' ||
      rawCfg.arenaLayout === 'compact' ||
      rawCfg.arenaLayout === 'wide' ||
      rawCfg.arenaLayout === 'grand' ||
      rawCfg.arenaLayout === 'oasis' ||
      rawCfg.arenaLayout === 'skydeck'
        ? rawCfg.arenaLayout
        : 'classic';

    const invite: SocialLobbyInviteRecord = {
      inviteId,
      fromId,
      fromName,
      fromCustom,
      ...(roomCode ? { roomCode } : {}),
      roomConfig: {
        name: sanitizeSocialName(rawCfg.name, `${fromName}'s Lobby`).slice(0, 30),
        mapTheme,
        arenaLayout,
        durationSec: Number(rawCfg.durationSec) === 300 ? 300 : 180,
        matchSize: parseMatchSize(rawCfg.matchSize),
        botFill: rawCfg.botFill !== false,
      },
      offerSdp,
      status: 'pending',
      createdAt: nowMs,
    };
    target.invites.set(inviteId, invite);
    socialSignals.set(inviteId, {
      inviteId,
      fromId,
      targetId,
      status: 'pending',
      createdAt: nowMs,
      answer: null,
      iceHost: [],
      iceGuest: [],
      renegSeq: 0,
      reneg: [],
    });
    pushSocialEvent(targetId, { kind: 'state_dirty' });
    dispatchPlayerNotification(
      targetId,
      {
        dedupId: `lobby_invite_${fromId}_to_${targetId}_${Math.floor(nowMs / 15_000)}`,
        type: 'lobby_invite',
        route: 'friends',
        titleAr: `دعوة مباراة من ${fromName}!`,
        titleEn: `Match Invite from ${fromName}!`,
        bodyAr: `${fromName} يدعوك للانضمام إلى مباراة ${invite.roomConfig.matchSize.toUpperCase()} الآن.`,
        bodyEn: `${fromName} invited you to a ${invite.roomConfig.matchSize.toUpperCase()} match right now.`,
        data: {
          inviteId,
          fromId,
          ...(roomCode ? { roomCode } : {}),
        },
      },
      { dedupWindowMs: 15_000, minCooldownMs: 6_000 }
    );
    res.json({ ok: true, inviteId });
  });

  app.get('/api/social/lobby-signal/:inviteId', (req, res) => {
    const inviteId = String(req.params.inviteId || '').slice(0, 64);
    const sig = socialSignals.get(inviteId);
    if (!sig) {
      res.status(404).json({ ok: false });
      return;
    }
    const authId = getAuthenticatedSocialPlayerId(req);
    if (authId !== sig.fromId && authId !== sig.targetId) {
      res.status(401).json({ ok: false });
      return;
    }
    res.json({
      ok: true,
      status: sig.status,
      answer: sig.answer,
      iceHost: sig.iceHost,
      iceGuest: sig.iceGuest,
      reneg: sig.reneg,
    });
  });

  app.post('/api/social/lobby-answer', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const inviteId = String(body.inviteId || '').slice(0, 64);
    const fromId = normalizeValidPlayerId(body.fromId);
    const answerSdp = typeof body.answerSdp === 'string' ? body.answerSdp : '';
    const sig = socialSignals.get(inviteId);
    if (!sig || !fromId || !answerSdp || answerSdp.length > 24000) {
      res.status(400).json({ ok: false, message: 'تعذر قبول الدعوة' });
      return;
    }
    if (getAuthenticatedSocialPlayerId(req) !== fromId || fromId !== sig.targetId) {
      res.status(401).json({ ok: false, message: 'غير مصرح' });
      return;
    }
    const targetPlayer = socialPlayers.get(sig.targetId);
    const inv = targetPlayer?.invites.get(inviteId);
    if (inv) {
      inv.status = 'accepted';
    }
    sig.status = 'accepted';
    const answer = {
      fromId,
      fromName: sanitizeSocialName(body.fromName, `لاعب ${fromId}`),
      fromCustom: sanitizeCustomPayload(body.fromCustom) ?? {},
      answerSdp,
      createdAt: Date.now(),
    };
    sig.answer = answer;
    pushSocialEvent(sig.fromId, { kind: 'lobby_answer', inviteId, answer });
    pushSocialEvent(sig.targetId, { kind: 'state_dirty' });
    res.json({ ok: true });
  });

  app.post('/api/social/lobby-decline', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const myId = normalizeValidPlayerId(body.myId);
    const inviteId = String(body.inviteId || '').slice(0, 64);
    if (!myId || !inviteId) {
      res.status(400).json({ ok: false });
      return;
    }
    if (getAuthenticatedSocialPlayerId(req) !== myId) {
      res.status(401).json({ ok: false });
      return;
    }
    const me = socialPlayers.get(myId);
    const invRecord = me?.invites.get(inviteId);
    const fromIdToNotify = invRecord?.fromId || socialSignals.get(inviteId)?.fromId || '';
    if (me) {
      me.invites.delete(inviteId);
    }
    const sig = socialSignals.get(inviteId);
    if (sig && sig.status === 'pending') {
      sig.status = 'declined';
    }
    if (fromIdToNotify && fromIdToNotify !== myId) {
      pushSocialEvent(fromIdToNotify, {
        kind: 'lobby_declined',
        inviteId,
        byId: myId,
        byName: me?.name || `لاعب ${myId}`,
      });
    }
    pushSocialEvent(myId, { kind: 'state_dirty' });
    res.json({ ok: true });
  });

  app.post('/api/social/lobby-cancel', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const myId = normalizeValidPlayerId(body.myId);
    const inviteId = String(body.inviteId || '').slice(0, 64);
    if (!myId || !inviteId) {
      res.status(400).json({ ok: false });
      return;
    }
    if (getAuthenticatedSocialPlayerId(req) !== myId) {
      res.status(401).json({ ok: false });
      return;
    }
    const sig = socialSignals.get(inviteId);
    if (sig) {
      if (sig.fromId !== myId) {
        res.status(401).json({ ok: false });
        return;
      }
      sig.status = 'cancelled';
      const target = socialPlayers.get(sig.targetId);
      if (target) {
        target.invites.delete(inviteId);
        pushSocialEvent(sig.targetId, { kind: 'lobby_cancelled', inviteId });
        pushSocialEvent(sig.targetId, { kind: 'state_dirty' });
      }
    }
    res.json({ ok: true });
  });

  app.post('/api/social/lobby-ice', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const inviteId = String(body.inviteId || '').slice(0, 64);
    const side = body.side === 'host' ? 'host' : body.side === 'guest' ? 'guest' : null;
    const candidate = sanitizeIceCandidate(body.candidate);
    const sig = socialSignals.get(inviteId);
    if (!sig || !side || !candidate) {
      res.status(400).json({ ok: false });
      return;
    }
    const authId = getAuthenticatedSocialPlayerId(req);
    const expectedId = side === 'host' ? sig.fromId : sig.targetId;
    if (authId !== expectedId) {
      res.status(401).json({ ok: false });
      return;
    }
    if (side === 'host') {
      const candKey = JSON.stringify(candidate);
      if (!sig.iceHost.some((c) => JSON.stringify(c) === candKey)) {
        if (sig.iceHost.length >= MAX_ICE_PER_SIDE) {
          if (sig.status === 'accepted' || sig.reneg.length > 0) {
            sig.iceHost.shift();
          }
        }
        if (sig.iceHost.length < MAX_ICE_PER_SIDE) {
          sig.iceHost.push(candidate);
        }
      }
      pushSocialEvent(sig.targetId, { kind: 'ice_host', inviteId, candidate });
    } else {
      const candKey = JSON.stringify(candidate);
      if (!sig.iceGuest.some((c) => JSON.stringify(c) === candKey)) {
        if (sig.iceGuest.length >= MAX_ICE_PER_SIDE) {
          if (sig.status === 'accepted' || sig.reneg.length > 0) {
            sig.iceGuest.shift();
          }
        }
        if (sig.iceGuest.length < MAX_ICE_PER_SIDE) {
          sig.iceGuest.push(candidate);
        }
      }
      pushSocialEvent(sig.fromId, { kind: 'ice_guest', inviteId, candidate });
    }
    res.json({ ok: true });
  });

  app.post('/api/social/lobby-renegotiate', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const inviteId = String(body.inviteId || '').slice(0, 64);
    const side = body.side === 'host' ? 'host' : body.side === 'guest' ? 'guest' : null;
    const kind = body.kind === 'offer' ? 'offer' : body.kind === 'answer' ? 'answer' : null;
    const sdp = typeof body.sdp === 'string' ? body.sdp.slice(0, 24000) : '';
    const sig = socialSignals.get(inviteId);
    if (!sig || !side || !kind || sdp.length < 20) {
      res.status(400).json({ ok: false });
      return;
    }
    if (sig.status === 'declined' || sig.status === 'cancelled') {
      res.status(409).json({ ok: false });
      return;
    }
    const authId = getAuthenticatedSocialPlayerId(req);
    const expectedId = side === 'host' ? sig.fromId : sig.targetId;
    if (authId !== expectedId) {
      res.status(401).json({ ok: false });
      return;
    }
    const entry: SocialRenegotiationEntry = {
      seq: ++sig.renegSeq,
      fromSide: side,
      kind,
      sdp,
      createdAt: Date.now(),
    };
    sig.reneg.push(entry);
    if (sig.reneg.length > MAX_RENEG_PER_SIGNAL) {
      sig.reneg.shift();
    }
    const recipientId = side === 'host' ? sig.targetId : sig.fromId;
    pushSocialEvent(recipientId, {
      kind: 'lobby_renegotiate',
      inviteId,
      entry,
    });
    res.json({ ok: true, seq: entry.seq });
  });

  // ---------- Push Notifications (FCM HTTP v1 + Preferences + Secure Token Management) ----------
  app.post('/api/notifications/register-token', async (req, res) => {
    const authId = getAuthenticatedSocialPlayerId(req);
    if (!authId) {
      res.status(401).json({ ok: false, message: 'جلسة غير مصرح بها' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    if (token.length < 20 || token.length > 512) {
      res.status(400).json({ ok: false, message: 'رمز الجهاز (FCM Token) غير صالح' });
      return;
    }
    const platform = body.platform === 'android' || body.platform === 'ios' ? body.platform : 'web';
    const lang = body.lang === 'en' ? 'en' : 'ar';
    const deviceLabel = typeof body.deviceLabel === 'string' ? body.deviceLabel.trim().slice(0, 64) : undefined;
    const rawIdToken = typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';
    const verifiedUid = rawIdToken ? await verifyFirebaseIdTokenOptional(rawIdToken) : null;

    let rec = socialPlayers.get(authId);
    if (!rec) {
      rec = createEmptySocialRecord(authId, sanitizeSocialName(body.name, `لاعب ${authId}`), Date.now());
      socialPlayers.set(authId, rec);
    }

    // Security guarantee: unbind this physical device token from any previous account on this server
    for (const other of socialPlayers.values()) {
      if (other.id !== authId && Array.isArray(other.fcmTokens) && other.fcmTokens.length > 0) {
        const before = other.fcmTokens.length;
        other.fcmTokens = other.fcmTokens.filter((t) => t.token !== token);
        if (other.fcmTokens.length !== before) {
          scheduleSaveSocialStore();
        }
      }
    }

    const list = (rec.fcmTokens ?? []).filter((t) => t.token !== token);
    list.unshift({
      token,
      platform,
      lang,
      ...(verifiedUid ? { firebaseUid: verifiedUid } : {}),
      ...(deviceLabel ? { deviceLabel } : {}),
      updatedAt: Date.now(),
    });
    rec.fcmTokens = list.slice(0, 5);
    if (body.preferences && typeof body.preferences === 'object') {
      rec.notificationPrefs = sanitizeNotificationPreferences(body.preferences);
    }
    scheduleSaveSocialStore();

    res.json({
      ok: true,
      tokenCount: rec.fcmTokens.length,
      fcmConfigured: Boolean(getFcmServiceCredentials()),
      firebaseUidBound: Boolean(verifiedUid),
    });
  });

  app.post('/api/notifications/unregister-token', (req, res) => {
    const authId = getAuthenticatedSocialPlayerId(req);
    if (!authId) {
      res.status(401).json({ ok: false, message: 'غير مصرح' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const rec = socialPlayers.get(authId);
    if (rec && Array.isArray(rec.fcmTokens)) {
      rec.fcmTokens = token ? rec.fcmTokens.filter((t) => t.token !== token) : [];
      scheduleSaveSocialStore();
    }
    res.json({ ok: true });
  });

  app.post('/api/notifications/preferences', (req, res) => {
    const authId = getAuthenticatedSocialPlayerId(req);
    if (!authId) {
      res.status(401).json({ ok: false, message: 'غير مصرح' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    let rec = socialPlayers.get(authId);
    if (!rec) {
      rec = createEmptySocialRecord(authId, undefined, Date.now());
      socialPlayers.set(authId, rec);
    }
    rec.notificationPrefs = sanitizeNotificationPreferences(body.preferences);
    const lang = body.lang === 'en' ? 'en' : body.lang === 'ar' ? 'ar' : undefined;
    if (lang && Array.isArray(rec.fcmTokens)) {
      for (const t of rec.fcmTokens) t.lang = lang;
    }
    scheduleSaveSocialStore();
    res.json({ ok: true, preferences: rec.notificationPrefs });
  });

  app.get('/api/notifications/inbox/:id', (req, res) => {
    const id = normalizeValidPlayerId(req.params.id);
    if (!id) {
      res.status(400).json({ ok: false, message: 'معرف اللاعب غير صالح' });
      return;
    }
    if (getAuthenticatedSocialPlayerId(req) !== id) {
      res.status(401).json({ ok: false, message: 'غير مصرح' });
      return;
    }
    let rec = socialPlayers.get(id);
    if (!rec) {
      rec = createEmptySocialRecord(id, undefined, Date.now());
      socialPlayers.set(id, rec);
    }
    ensureCampaignInboxNotifications(rec);
    const since = Number(req.query?.since) || 0;
    const inbox = (rec.notificationInbox ?? []).filter((n) => n.createdAt > since).slice(0, 20);
    res.json({
      ok: true,
      fcmConfigured: Boolean(getFcmServiceCredentials()),
      tokenCount: rec.fcmTokens?.length ?? 0,
      preferences: rec.notificationPrefs ?? DEFAULT_NOTIFICATION_PREFERENCES,
      notifications: inbox,
    });
  });

  // Self-only push verification endpoint — never permits targeting another player
  app.post('/api/notifications/test', async (req, res) => {
    const authId = getAuthenticatedSocialPlayerId(req);
    if (!authId) {
      res.status(401).json({ ok: false, message: 'غير مصرح' });
      return;
    }
    const now = Date.now();
    const lastTest = testPushRateLimiter.get(authId) ?? 0;
    if (now - lastTest < 15_000) {
      const waitSec = Math.ceil((15_000 - (now - lastTest)) / 1000);
      res.status(429).json({
        ok: false,
        message: `يرجى الانتظار ${waitSec} ثانية قبل إرسال إشعار تجريبي جديد.`,
      });
      return;
    }
    let rec = socialPlayers.get(authId);
    if (!rec) {
      rec = createEmptySocialRecord(authId, undefined, now);
      socialPlayers.set(authId, rec);
    }
    const prefs = rec.notificationPrefs ?? DEFAULT_NOTIFICATION_PREFERENCES;
    if (!prefs.enabled) {
      res.status(400).json({
        ok: false,
        message: 'الإشعارات معطّلة في إعداداتك — فعّلها أولاً ثم أعد المحاولة.',
      });
      return;
    }
    testPushRateLimiter.set(authId, now);

    const notification: AppNotificationPayload = {
      id: `notif_test_${now.toString(36)}`,
      dedupId: `test_self_${authId}_${now}`,
      type: 'account_activity',
      route: 'settings_notifications',
      titleAr: 'نجح ربط إشعارات ملعب الأبطال!',
      titleEn: 'Champions Arena Push Connected!',
      bodyAr: 'تم استلام إشعار التحقق بنجاح — ستصلك التنبيهات المهمة حتى خارج اللعبة.',
      bodyEn: 'Verification push received — important alerts will reach your device anytime.',
      createdAt: now,
    };

    const fcmResult = await sendFcmNotificationToPlayer(rec, notification);
    pushSocialEvent(authId, { kind: 'notification', notification });

    res.json({
      ok: true,
      fcmConfigured: fcmResult.configured,
      registeredDevices: rec.fcmTokens?.length ?? 0,
      fcmSentCount: fcmResult.sentCount,
      fcmFailedCount: fcmResult.failedCount,
      notification,
    });
  });

  // Server-admin broadcast only (requires ADMIN_PUSH_SECRET header; unreachable by regular players)
  app.post('/api/notifications/admin-broadcast', (req, res) => {
    const adminSecret = (process.env.ADMIN_PUSH_SECRET || '').trim();
    if (!adminSecret || adminSecret.length < 16) {
      res.status(503).json({ ok: false, error: 'ADMIN_PUSH_SECRET not configured on server' });
      return;
    }
    const provided = String(req.headers['x-admin-push-secret'] || '').trim();
    const a = Buffer.from(provided, 'utf8');
    const b = Buffer.from(adminSecret, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(403).json({ ok: false, error: 'Forbidden' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const allowedTypes: NotificationCategory[] = [
      'season_alert',
      'event_challenge',
      'update_news',
      'reward_claimable',
      'account_activity',
    ];
    const type: NotificationCategory = allowedTypes.includes(body.type as NotificationCategory)
      ? (body.type as NotificationCategory)
      : 'update_news';
    const dedupId = typeof body.dedupId === 'string' && body.dedupId.trim()
      ? body.dedupId.trim().slice(0, 80)
      : `broadcast_${type}_${Date.now()}`;
    const titleAr = typeof body.titleAr === 'string' ? body.titleAr.trim() : '';
    const titleEn = typeof body.titleEn === 'string' ? body.titleEn.trim() : titleAr;
    const bodyAr = typeof body.bodyAr === 'string' ? body.bodyAr.trim() : '';
    const bodyEn = typeof body.bodyEn === 'string' ? body.bodyEn.trim() : bodyAr;
    if (!titleAr || !bodyAr) {
      res.status(400).json({ ok: false, error: 'titleAr and bodyAr required' });
      return;
    }
    const route = normalizeNotificationRoute(body.route, type);
    let queuedCount = 0;
    for (const player of socialPlayers.values()) {
      const r = dispatchPlayerNotification(
        player.id,
        { dedupId, type, route, titleAr, titleEn, bodyAr, bodyEn },
        { dedupWindowMs: 30 * 24 * 60 * 60 * 1000, skipPushThrottle: true }
      );
      if (r.queued) queuedCount++;
    }
    res.json({ ok: true, queuedCount });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', perMessageDeflate: false });

  let udpSocket: dgram.Socket | null = null;
  let udpTimer: NodeJS.Timeout | null = null;

  const sendUdpBeacon = () => {
    if (!udpSocket || rooms.size === 0) return;
    const primaryIp = getPrimaryLanIp();
    const list = Array.from(rooms.values())
      .filter((r) => !r.isPrivate)
      .map((r) => ({
        ...serializeRoom(r),
        hostIp: primaryIp,
      }));
    if (list.length === 0) return;
    const payload = Buffer.from(
      JSON.stringify({
        magic: 'SFG2_CHAMPIONS_BEACON',
        instanceId: SERVER_INSTANCE_ID,
        port: PORT,
        rooms: list,
      })
    );
    const targets = new Set<string>(['255.255.255.255']);
    for (const info of getLanInterfaceInfos()) {
      targets.add(info.broadcast);
    }
    for (const target of targets) {
      udpSocket.send(payload, 0, payload.length, UDP_DISCOVERY_PORT, target, () => {
        // Ignore transient network unreachable errors
      });
    }
  };

  const sendUdpProbe = () => {
    if (!udpSocket) return;
    const payload = Buffer.from(
      JSON.stringify({
        magic: 'SFG2_CHAMPIONS_PROBE',
        instanceId: SERVER_INSTANCE_ID,
      })
    );
    const targets = new Set<string>(['255.255.255.255']);
    for (const info of getLanInterfaceInfos()) {
      targets.add(info.broadcast);
    }
    for (const target of targets) {
      udpSocket.send(payload, 0, payload.length, UDP_DISCOVERY_PORT, target, () => {
        // Ignore transient errors
      });
    }
  };

  try {
    udpSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    udpSocket.on('error', () => {
      // Some sandboxed hosts disallow UDP bind; WS + HTTP Hotspot probe still work cleanly
    });
    udpSocket.on('message', (buf, rinfo) => {
      try {
        const pkt = JSON.parse(buf.toString('utf8')) as {
          magic?: string;
          instanceId?: string;
          port?: number;
          rooms?: SerializedRoom[];
        };
        if (pkt.instanceId === SERVER_INSTANCE_ID) return;
        if (pkt.magic === 'SFG2_CHAMPIONS_PROBE') {
          sendUdpBeacon();
          return;
        }
        if (pkt.magic === 'SFG2_CHAMPIONS_BEACON' && Array.isArray(pkt.rooms)) {
          const remotePort = Number(pkt.port || PORT);
          let changed = false;
          for (const r of pkt.rooms) {
            const ip = rinfo.address || r.hostIp;
            if (!ip) continue;
            const key = `${ip}:${r.code}`;
            discoveredRemoteRooms.set(key, {
              room: {
                ...r,
                hostIp: ip,
                wsUrl: `ws://${ip}:${remotePort}/ws`,
                isRemote: true,
              },
              expiresAt: Date.now() + 4500,
            });
            changed = true;
          }
          if (changed) broadcastRoomsList();
        }
      } catch {
        // Ignore malformed UDP packets
      }
    });
    udpSocket.bind(UDP_DISCOVERY_PORT, '0.0.0.0', () => {
      try {
        udpSocket?.setBroadcast(true);
      } catch {
        // Ignore
      }
    });
    udpTimer = setInterval(sendUdpBeacon, 1000);
  } catch {
    udpSocket = null;
  }

  const runQuickMatchCoordinator = () => {
    const now = Date.now();
    const touchedBuckets = new Set<string>();

    // 1. Prune closed sockets & notify timed-out tickets (90s max wait; never substitutes fake bots)
    for (const [sock, t] of Array.from(quickMatchQueue.entries())) {
      if (sock.readyState !== WebSocket.OPEN) {
        quickMatchQueue.delete(sock);
        touchedBuckets.add(`${t.matchSize}|${t.ranked ? 'R' : 'C'}`);
        continue;
      }
      if (now - t.joinedAt >= QUEUE_TIMEOUT_MS) {
        quickMatchQueue.delete(sock);
        touchedBuckets.add(`${t.matchSize}|${t.ranked ? 'R' : 'C'}`);
        sendJson(sock, {
          type: 'quick_match_timeout',
          matchSize: t.matchSize,
          ranked: t.ranked,
          waitedSec: Math.round((now - t.joinedAt) / 1000),
        });
      }
    }

    // 2. Run pure real-player SBMM matcher across all open tickets
    const tickets = Array.from(quickMatchQueue.values());
    const ticketByClientId = new Map<string, QuickMatchTicket>();
    const candidates = tickets.map((t) => {
      ticketByClientId.set(t.meta.id, t);
      return {
        id: t.meta.id,
        socialId: t.socialId || '',
        token: t.meta.token,
        mode: t.matchSize,
        ranked: t.ranked,
        mmr: t.mmr,
        joinedAt: t.joinedAt,
      };
    });

    const matchedGroups = evaluateSbmmQueueMatches(candidates, now);

    for (const group of matchedGroups) {
      const blueTickets = group.blueTeam
        .map((c) => ticketByClientId.get(c.id))
        .filter((t): t is QuickMatchTicket => Boolean(t && t.ws.readyState === WebSocket.OPEN));
      const orangeTickets = group.orangeTeam
        .map((c) => ticketByClientId.get(c.id))
        .filter((t): t is QuickMatchTicket => Boolean(t && t.ws.readyState === WebSocket.OPEN));
      const allMatched = [...blueTickets, ...orangeTickets];
      if (allMatched.length < getRequiredPlayersForMode(group.mode) || blueTickets.length === 0 || orangeTickets.length === 0) {
        continue;
      }

      for (const t of allMatched) {
        quickMatchQueue.delete(t.ws);
      }
      touchedBuckets.add(`${group.mode}|${group.ranked ? 'R' : 'C'}`);

      const code = randomRoomCode();
      const maxPlayers = getTeamCap(group.mode) * 2;
      const roomName = group.ranked
        ? `مباراة مصنّفة ${group.mode.toUpperCase()}`
        : `بحث سريع ${group.mode.toUpperCase()}`;

      const hostTicket = blueTickets[0];
      const slots = createInitialSlots();
      const members = new Map<string, RoomMember>();

      const assignTicket = (ticket: QuickMatchTicket, slotIdx: SlotIndex, isHost: boolean): RoomMember => {
        const team: 'blue' | 'orange' = slotIdx < 4 ? 'blue' : 'orange';
        const custom: PlayerCustomPayload = {
          ...DEFAULT_SLOT_CUSTOMS[slotIdx],
          ...ticket.custom,
        };
        const member: RoomMember = {
          id: ticket.meta.id,
          token: ticket.meta.token,
          ...(ticket.socialId ? { socialId: ticket.socialId } : {}),
          name: ticket.name,
          role: isHost ? 'host' : 'guest',
          custom,
          slotIndex: slotIdx,
          ws: ticket.ws,
          lastSeen: now,
          connected: true,
          disconnectedAt: null,
        };
        members.set(member.id, member);
        slots[slotIdx] = {
          slotIndex: slotIdx,
          team,
          playerId: member.id,
          ...(member.socialId ? { socialId: member.socialId } : {}),
          playerName: member.name,
          isBot: false,
          isHost,
          custom: { ...member.custom },
        };
        ticket.meta.roomCode = code;
        ticket.meta.role = isHost ? 'host' : 'guest';
        ensureSocialMemberPresence(
          member.socialId,
          member.name,
          group.ranked ? `مباراة مصنّفة #${code}` : `بحث سريع #${code}`
        );
        return member;
      };

      const hostMember = assignTicket(hostTicket, 0, true);
      for (let i = 1; i < blueTickets.length; i++) {
        assignTicket(blueTickets[i], i as SlotIndex, false);
      }
      for (let i = 0; i < orangeTickets.length; i++) {
        assignTicket(orangeTickets[i], (4 + i) as SlotIndex, false);
      }

      const room: GameRoom = {
        code,
        name: roomName,
        hostName: hostMember.name,
        hostToken: hostMember.token,
        hostDisconnectedAt: null,
        mapTheme: hostTicket.mapTheme,
        arenaLayout: hostTicket.arenaLayout,
        durationSec: hostTicket.durationSec,
        matchSize: group.mode,
        maxPlayers,
        passwordSalt: '',
        passwordHash: '',
        isPrivate: true,
        botFill: false, // Pure real-player Quick Match / Ranked — zero AI bots
        isRankedMatch: group.ranked,
        status: 'waiting',
        createdAt: now,
        host: hostMember,
        members,
        slots,
        rematchVotes: new Set(),
        autoStartTimer: null,
      };
      const blueAvgMmr = Math.round(blueTickets.reduce((s, t) => s + t.mmr, 0) / blueTickets.length);
      const orangeAvgMmr = Math.round(orangeTickets.reduce((s, t) => s + t.mmr, 0) / orangeTickets.length);
      const matchId = recordRoomMatchSession(room, { blue: blueAvgMmr, orange: orangeAvgMmr });
      rooms.set(code, room);

      const ser = serializeRoom(room);
      sendJson(hostTicket.ws, {
        type: 'room_created',
        room: ser,
        lanUrls: getLocalLanUrls(),
      });

      const orangeLabel = orangeTickets.map((t) => t.name).join('، ');
      const blueLabel = blueTickets.map((t) => t.name).join('، ');

      for (const t of allMatched) {
        const m = members.get(t.meta.id);
        if (!m) continue;
        if (m.role === 'guest') {
          sendJson(t.ws, {
            type: 'room_joined',
            room: ser,
            hostCustom: hostMember.custom,
            mySlot: m.slotIndex,
          });
          sendJson(hostTicket.ws, {
            type: 'guest_joined',
            guestName: m.name,
            guestCustom: m.custom,
            room: ser,
          });
        }
        const isBlue = (m.slotIndex ?? 0) < 4;
        sendJson(t.ws, {
          type: 'quick_match_found',
          code,
          matchId,
          ranked: group.ranked,
          matchSize: group.mode,
          role: m.role,
          opponentName: isBlue ? orangeLabel : blueLabel,
          opponentMmr: isBlue ? orangeAvgMmr : blueAvgMmr,
          isBotMatch: false,
        });
      }

      // Launch directly into stadium with balanced teams assigned
      room.autoStartTimer = setTimeout(() => {
        room.autoStartTimer = null;
        if (rooms.get(code) !== room || room.status !== 'waiting') return;
        room.status = 'playing';
        const startedSer = serializeRoom(room);
        for (const member of room.members.values()) {
          sendJson(member.ws, {
            type: 'match_started',
            room: startedSer,
            myClientId: member.id,
            mySlot: member.slotIndex,
            matchId: room.activeMatchId,
          });
        }
        sendUdpBeacon();
        broadcastRoomsList();
      }, 350);
    }

    for (const key of touchedBuckets) {
      const [modeStr, rFlag] = key.split('|');
      broadcastQuickMatchBucketStatus(parseMatchSize(modeStr), rFlag === 'R');
    }
    if (matchedGroups.length > 0) {
      broadcastRoomsList();
    }
  };

  const quickMatchTimer = setInterval(() => {
    if (quickMatchQueue.size > 0) {
      runQuickMatchCoordinator();
      // Keep waiting clients' elapsedSec & expanding MMR window live on UI
      const refreshed = new Set<string>();
      for (const t of quickMatchQueue.values()) {
        const key = `${t.matchSize}|${t.ranked ? 'R' : 'C'}`;
        if (!refreshed.has(key)) {
          refreshed.add(key);
          broadcastQuickMatchBucketStatus(t.matchSize, t.ranked);
        }
      }
    }
  }, 1500);

  wss.on('connection', (ws, req) => {
    req.socket?.setNoDelay?.(true);
    (ws as unknown as { _socket?: { setNoDelay?: (b: boolean) => void } })._socket?.setNoDelay?.(true);

    const id = Math.random().toString(36).slice(2, 10);
    clientMeta.set(ws, { id, token: id, roomCode: null, role: null, alive: true, missedPings: 0 });
    lobbySubscribers.add(ws);

    sendJson(ws, {
      type: 'welcome',
      clientId: id,
      lanUrls: getLocalLanUrls(),
      rooms: getMergedRoomsList(false),
    });

    ws.on('pong', () => {
      const m = clientMeta.get(ws);
      if (m) {
        m.alive = true;
        m.missedPings = 0;
      }
    });

    ws.on('message', (raw) => {
      const meta = clientMeta.get(ws);
      if (!meta) return;

      const rawStr = typeof raw === 'string' ? raw : raw.toString('utf8');

      // Zero-parse ultra-low-latency fast path for ping & state_sync frames
      if (rawStr.startsWith('{"type":"ping",')) {
        if (ws.readyState === WebSocket.OPEN) {
          const m = /"t":([0-9.]+)/.exec(rawStr);
          ws.send(`{"type":"pong","t":${m ? m[1] : '0'}}`);
        }
        return;
      }

      if (rawStr.startsWith('{"type":"state_sync",')) {
        if (!meta.roomCode || meta.role !== 'host') return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        for (const member of room.members.values()) {
          if (
            member.role === 'guest' &&
            member.ws.readyState === WebSocket.OPEN &&
            member.ws.bufferedAmount <= 65536
          ) {
            member.ws.send(rawStr);
          }
        }
        return;
      }

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawStr) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'ping') {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(`{"type":"pong","t":${Number(msg.t || 0)}}`);
        }
        return;
      }

      if (type === 'social_register') {
        const playerId = normalizeValidPlayerId(msg.playerId);
        if (!playerId) return;
        if (meta.socialPlayerId && meta.socialPlayerId !== playerId) {
          detachSocialSocket(ws);
        }
        meta.socialPlayerId = playerId;
        const pendingOff = socialOfflineTimers.get(playerId);
        if (pendingOff) {
          clearTimeout(pendingOff);
          socialOfflineTimers.delete(playerId);
        }
        let set = socialSockets.get(playerId);
        if (!set) {
          set = new Set();
          socialSockets.set(playerId, set);
        }
        set.add(ws);
        const rec = socialPlayers.get(playerId);
        if (rec) {
          rec.online = true;
          rec.lastSeen = Date.now();
          notifyFriendsStateDirty(rec);
        }
        return;
      }

      if (type === 'list_rooms') {
        sendJson(ws, {
          type: 'rooms_list',
          rooms: getMergedRoomsList(false),
        });
        return;
      }

      if (type === 'scan_lan') {
        sendUdpProbe();
        void probeHotspotGateway().then(() => {
          sendJson(ws, {
            type: 'rooms_list',
            rooms: getMergedRoomsList(false),
          });
        });
        return;
      }

      if (type === 'quick_match_leave') {
        removeFromQuickMatchQueue(ws, true);
        return;
      }

      if (type === 'quick_match_join') {
        removeFromQuickMatchQueue(ws, false);
        removeClientFromRoom(ws, true);
        if (typeof msg.clientToken === 'string' && msg.clientToken.trim()) {
          meta.token = msg.clientToken.trim().slice(0, 32);
        }
        const matchSize = parseMatchSize(msg.matchSize);
        const ranked = msg.ranked === true;
        const socialId = normalizeValidPlayerId(msg.socialId) ?? meta.socialPlayerId;
        if (socialId && !meta.socialPlayerId) {
          meta.socialPlayerId = socialId;
        }
        // Prefer authoritative server MMR when available for this socialId
        const serverRec = socialId ? socialPlayers.get(socialId) : undefined;
        const rawMmr = Number(msg.mmr);
        const mmr =
          serverRec && typeof serverRec.mmr === 'number'
            ? serverRec.mmr
            : Number.isFinite(rawMmr)
              ? Math.min(10000, Math.max(0, Math.round(rawMmr)))
              : STARTING_MMR;

        const playerName = String(msg.playerName || 'بطل الساحة').slice(0, 20);
        const mapTheme: 'cyber' | 'sunset' | 'orbital' =
          msg.mapTheme === 'cyber' || msg.mapTheme === 'sunset' || msg.mapTheme === 'orbital'
            ? msg.mapTheme
            : 'orbital';
        const arenaLayout: ArenaLayout =
          msg.arenaLayout === 'long' ||
          msg.arenaLayout === 'compact' ||
          msg.arenaLayout === 'wide' ||
          msg.arenaLayout === 'grand' ||
          msg.arenaLayout === 'oasis' ||
          msg.arenaLayout === 'skydeck'
            ? msg.arenaLayout
            : 'classic';
        const durationSec = Number(msg.durationSec) === 300 ? 300 : 180;
        const custom: PlayerCustomPayload = {
          ...DEFAULT_SLOT_CUSTOMS[0],
          ...(msg.custom && typeof msg.custom === 'object' ? (msg.custom as Partial<PlayerCustomPayload>) : {}),
        };

        // Prevent duplicate queue entries by socket or session token (allow distinct devices/tokens even if testing on shared ID)
        for (const [sock, t] of Array.from(quickMatchQueue.entries())) {
          const sameIdentity = sock === ws || t.meta.token === meta.token;
          if (sameIdentity) {
            quickMatchQueue.delete(sock);
            if (sock !== ws && sock.readyState === WebSocket.OPEN) {
              sendJson(sock, {
                type: 'quick_match_status',
                queued: false,
                queueSize: 0,
                matchSize: t.matchSize,
                ranked: t.ranked,
              });
            }
          }
        }

        const ticket: QuickMatchTicket = {
          ws,
          meta,
          name: playerName,
          socialId,
          custom,
          matchSize,
          ranked,
          mmr,
          mapTheme,
          arenaLayout,
          durationSec,
          joinedAt: Date.now(),
        };

        quickMatchQueue.set(ws, ticket);
        runQuickMatchCoordinator();
        if (quickMatchQueue.has(ws)) {
          broadcastQuickMatchBucketStatus(matchSize, ranked);
        }
        return;
      }

      if (type === 'create_room') {
        removeFromQuickMatchQueue(ws, false);
        removeClientFromRoom(ws, true);
        if (typeof msg.clientToken === 'string' && msg.clientToken.trim()) {
          meta.token = msg.clientToken.trim().slice(0, 32);
        }
        const rawRequestedCode = normalizeRoomCode(msg.code);
        const strictCode = msg.strictCode === true;
        if (strictCode && rawRequestedCode.length >= 4 && rooms.has(rawRequestedCode)) {
          sendJson(ws, {
            type: 'room_error',
            error: 'كود الغرفة محجوز حالياً — اختر كوداً آخر أو اتركه عشوائياً',
          });
          return;
        }
        const code =
          rawRequestedCode.length >= 4 && !rooms.has(rawRequestedCode)
            ? rawRequestedCode
            : randomRoomCode();
        const hostName = String(msg.hostName || 'المضيف').slice(0, 20);
        const roomName = String(msg.roomName || `غرفة ${hostName}`).slice(0, 30);
        const mapTheme =
          msg.mapTheme === 'cyber' || msg.mapTheme === 'sunset' || msg.mapTheme === 'orbital'
            ? msg.mapTheme
            : 'orbital';
        const arenaLayout: ArenaLayout =
          msg.arenaLayout === 'long' ||
          msg.arenaLayout === 'compact' ||
          msg.arenaLayout === 'wide' ||
          msg.arenaLayout === 'grand' ||
          msg.arenaLayout === 'oasis' ||
          msg.arenaLayout === 'skydeck'
            ? msg.arenaLayout
            : 'classic';
        const durationSec = Number(msg.durationSec) === 300 ? 300 : 180;
        const matchSize = parseMatchSize(msg.matchSize);
        const maxPlayers = getTeamCap(matchSize) * 2;
        const rawPassword = typeof msg.password === 'string' ? msg.password.slice(0, 16) : '';
        const { salt: passwordSalt, hash: passwordHash } = hashRoomPassword(rawPassword);
        const isPrivate = msg.isPrivate === true || passwordHash.length > 0;
        const botFill = msg.botFill !== false;
        const autoStart = msg.autoStart === true;
        const custom: PlayerCustomPayload = {
          ...DEFAULT_SLOT_CUSTOMS[0],
          ...(msg.custom && typeof msg.custom === 'object' ? (msg.custom as Partial<PlayerCustomPayload>) : {}),
        };

        const hostSocialId = normalizeValidPlayerId(msg.socialId) ?? meta.socialPlayerId;
        if (hostSocialId && !meta.socialPlayerId) {
          meta.socialPlayerId = hostSocialId;
        }
        ensureSocialMemberPresence(hostSocialId, hostName, `في غرفة #${code}`);

        const hostMember: RoomMember = {
          id: meta.id,
          token: meta.token,
          ...(hostSocialId ? { socialId: hostSocialId } : {}),
          name: hostName,
          role: 'host',
          custom,
          slotIndex: null, // SFG2 flow: Host selects Blue / Orange / Spectate immediately upon entering
          ws,
          lastSeen: Date.now(),
          connected: true,
          disconnectedAt: null,
        };

        const members = new Map<string, RoomMember>();
        members.set(hostMember.id, hostMember);

        const room: GameRoom = {
          code,
          name: roomName,
          hostName,
          hostToken: meta.token,
          hostDisconnectedAt: null,
          mapTheme,
          arenaLayout,
          durationSec,
          matchSize,
          maxPlayers,
          passwordSalt,
          passwordHash,
          isPrivate,
          botFill,
          status: autoStart ? 'playing' : 'waiting',
          createdAt: Date.now(),
          host: hostMember,
          members,
          slots: createInitialSlots(),
          rematchVotes: new Set(),
        };
        rooms.set(code, room);
        meta.roomCode = code;
        meta.role = 'host';

        const ser = serializeRoom(room);
        sendJson(ws, {
          type: 'room_created',
          room: ser,
          lanUrls: getLocalLanUrls(),
        });
        if (autoStart) {
          sendJson(ws, {
            type: 'match_started',
            room: ser,
            myClientId: meta.id,
            mySlot: null,
          });
        }
        sendUdpBeacon();
        broadcastRoomsList();
        return;
      }

      if (type === 'reclaim_room') {
        const code = normalizeRoomCode(msg.code);
        const token = typeof msg.clientToken === 'string' ? msg.clientToken.trim().slice(0, 32) : meta.token;
        if (token) meta.token = token;
        if (!code || code.length < 4) return;

        let room = rooms.get(code);
        if (room) {
          if (room.hostToken === meta.token) {
            const oldHostId = room.host.id;
            room.members.delete(oldHostId);
            room.host.id = meta.id;
            room.host.ws = ws;
            room.host.connected = true;
            room.host.disconnectedAt = null;
            room.host.lastSeen = Date.now();
            room.hostDisconnectedAt = null;
            if (room.host.slotIndex !== null) {
              room.slots[room.host.slotIndex].playerId = meta.id;
            }
            room.members.set(meta.id, room.host);
            meta.roomCode = code;
            meta.role = 'host';
            const ser = serializeRoom(room);
            sendJson(ws, {
              type: 'room_created',
              room: ser,
              lanUrls: getLocalLanUrls(),
            });
            broadcastToRoom(room, {
              type: 'roster_updated',
              room: ser,
              slots: ser.slots,
            });
            sendUdpBeacon();
            broadcastRoomsList();
            return;
          }
        } else if (msg.restoreIfMissing === true) {
          // Server restarted while host lobby was still open — transparently restore under the same code
          const hostName = String(msg.hostName || 'المضيف').slice(0, 20);
          const roomName = String(msg.roomName || `غرفة ${hostName}`).slice(0, 30);
          const mapTheme =
            msg.mapTheme === 'cyber' || msg.mapTheme === 'sunset' || msg.mapTheme === 'orbital'
              ? msg.mapTheme
              : 'orbital';
          const arenaLayout: ArenaLayout =
            msg.arenaLayout === 'long' ||
            msg.arenaLayout === 'compact' ||
            msg.arenaLayout === 'wide' ||
            msg.arenaLayout === 'grand' ||
            msg.arenaLayout === 'oasis' ||
            msg.arenaLayout === 'skydeck'
              ? msg.arenaLayout
              : 'classic';
          const durationSec = Number(msg.durationSec) === 300 ? 300 : 180;
          const matchSize = parseMatchSize(msg.matchSize);
          const maxPlayers = getTeamCap(matchSize) * 2;
          const rawPassword = typeof msg.password === 'string' ? msg.password.slice(0, 16) : '';
          const { salt: passwordSalt, hash: passwordHash } = hashRoomPassword(rawPassword);
          const isPrivate = msg.isPrivate === true || passwordHash.length > 0;
          const botFill = msg.botFill !== false;
          const restoredStatus = msg.status === 'playing' ? 'playing' : 'waiting';
          const custom: PlayerCustomPayload = {
            ...DEFAULT_SLOT_CUSTOMS[0],
            ...(msg.custom && typeof msg.custom === 'object' ? (msg.custom as Partial<PlayerCustomPayload>) : {}),
          };
          const hostSocialId = normalizeValidPlayerId(msg.socialId) ?? meta.socialPlayerId;
          if (hostSocialId && !meta.socialPlayerId) {
            meta.socialPlayerId = hostSocialId;
          }
          ensureSocialMemberPresence(hostSocialId, hostName, `في غرفة #${code}`);

          const hostMember: RoomMember = {
            id: meta.id,
            token: meta.token,
            ...(hostSocialId ? { socialId: hostSocialId } : {}),
            name: hostName,
            role: 'host',
            custom,
            slotIndex: null,
            ws,
            lastSeen: Date.now(),
            connected: true,
            disconnectedAt: null,
          };
          const members = new Map<string, RoomMember>();
          members.set(hostMember.id, hostMember);
          room = {
            code,
            name: roomName,
            hostName,
            hostToken: meta.token,
            hostDisconnectedAt: null,
            mapTheme,
            arenaLayout,
            durationSec,
            matchSize,
            maxPlayers,
            passwordSalt,
            passwordHash,
            isPrivate,
            botFill,
            status: restoredStatus,
            createdAt: Date.now(),
            host: hostMember,
            members,
            slots: createInitialSlots(),
            rematchVotes: new Set(),
          };
          rooms.set(code, room);
          meta.roomCode = code;
          meta.role = 'host';
          const ser = serializeRoom(room);
          sendJson(ws, {
            type: 'room_created',
            room: ser,
            lanUrls: getLocalLanUrls(),
          });
          sendUdpBeacon();
          broadcastRoomsList();
          return;
        }
        sendJson(ws, { type: 'room_closed', reason: 'expired' });
        return;
      }

      if (type === 'reclaim_guest') {
        const code = normalizeRoomCode(msg.code);
        const token = typeof msg.clientToken === 'string' ? msg.clientToken.trim().slice(0, 32) : meta.token;
        if (token) meta.token = token;
        if (!code || code.length < 4) return;

        const room = rooms.get(code);
        if (room) {
          const member = Array.from(room.members.values()).find(
            (m) => m.role === 'guest' && m.token === meta.token
          );
          if (member) {
            room.members.delete(member.id);
            member.id = meta.id;
            member.ws = ws;
            member.connected = true;
            member.disconnectedAt = null;
            member.lastSeen = Date.now();
            if (typeof msg.guestName === 'string' && msg.guestName.trim()) {
              member.name = msg.guestName.trim().slice(0, 20);
            }
            const cleanCustom = sanitizeCustomPayload(msg.custom);
            if (cleanCustom) {
              member.custom = { ...member.custom, ...(cleanCustom as Partial<PlayerCustomPayload>) };
            }
            if (member.slotIndex !== null) {
              room.slots[member.slotIndex].playerId = meta.id;
              room.slots[member.slotIndex].playerName = member.name;
              room.slots[member.slotIndex].custom = { ...member.custom };
            }
            room.members.set(meta.id, member);
            meta.roomCode = code;
            meta.role = 'guest';

            const ser = serializeRoom(room);
            sendJson(ws, {
              type: 'room_joined',
              room: ser,
              hostCustom: room.host.custom,
              mySlot: member.slotIndex,
            });
            if (room.status === 'playing') {
              sendJson(ws, {
                type: 'match_started',
                room: ser,
                myClientId: meta.id,
                mySlot: member.slotIndex,
              });
            }
            broadcastToRoom(room, {
              type: 'roster_updated',
              room: ser,
              slots: ser.slots,
              notice: `عاد ${member.name} للاتصال`,
            });
            broadcastRoomsList();
            return;
          }

          if (
            msg.autoRejoinIfHostRestored === true &&
            room.host.token !== meta.token &&
            room.members.size < room.maxPlayers &&
            verifyRoomPassword(room, typeof msg.password === 'string' ? msg.password : '')
          ) {
            const guestName = String(msg.guestName || `لاعب ${room.members.size + 1}`).slice(0, 20);
            const custom: PlayerCustomPayload = {
              ...DEFAULT_SLOT_CUSTOMS[4],
              ...(sanitizeCustomPayload(msg.custom) as Partial<PlayerCustomPayload> | null),
            };
            const prefSlot =
              typeof msg.preferredSlot === 'number' &&
              msg.preferredSlot >= 0 &&
              msg.preferredSlot <= 7
                ? (msg.preferredSlot as SlotIndex)
                : null;
            let assignedSlot: SlotIndex | null = null;
            if (prefSlot !== null) {
              const teamCap = getTeamCap(room.matchSize);
              const validForSize =
                prefSlot < 4 ? prefSlot < teamCap : prefSlot - 4 < teamCap;
              if (validForSize && (room.slots[prefSlot].isBot || room.slots[prefSlot].playerId === null)) {
                assignedSlot = prefSlot;
                room.slots[prefSlot] = {
                  slotIndex: prefSlot,
                  team: prefSlot < 4 ? 'blue' : 'orange',
                  playerId: meta.id,
                  playerName: guestName,
                  isBot: false,
                  isHost: false,
                  custom: { ...custom },
                };
              }
            }
            const guestSocialId = normalizeValidPlayerId(msg.socialId) ?? meta.socialPlayerId;
            if (guestSocialId && !meta.socialPlayerId) {
              meta.socialPlayerId = guestSocialId;
            }
            ensureSocialMemberPresence(guestSocialId, guestName, `في غرفة #${code}`);
            const restoredGuest: RoomMember = {
              id: meta.id,
              token: meta.token,
              ...(guestSocialId ? { socialId: guestSocialId } : {}),
              name: guestName,
              role: 'guest',
              custom,
              slotIndex: assignedSlot,
              ws,
              lastSeen: Date.now(),
              connected: true,
              disconnectedAt: null,
            };
            room.members.set(meta.id, restoredGuest);
            meta.roomCode = code;
            meta.role = 'guest';
            const ser = serializeRoom(room);
            sendJson(ws, {
              type: 'room_joined',
              room: ser,
              hostCustom: room.host.custom,
              mySlot: assignedSlot,
            });
            if (room.status === 'playing') {
              sendJson(ws, {
                type: 'match_started',
                room: ser,
                myClientId: meta.id,
                mySlot: assignedSlot,
              });
            }
            broadcastToRoom(room, {
              type: 'roster_updated',
              room: ser,
              slots: ser.slots,
              notice: `عاد ${guestName} للغرفة بعد إعادة الاتصال`,
            });
            broadcastRoomsList();
            return;
          }
        } else if (msg.autoRejoinIfHostRestored === true && Number(msg.retryCount || 0) < 3) {
          sendJson(ws, { type: 'reclaim_pending', code });
          return;
        }
        sendJson(ws, { type: 'room_closed', reason: 'expired' });
        return;
      }

      if (type === 'join_room') {
        const rateKey = String(req.socket?.remoteAddress || meta.token || meta.id);
        const waitSec = getJoinRateLimitWaitSec(rateKey);
        if (waitSec > 0) {
          sendJson(ws, {
            type: 'room_error',
            error: `محاولات دخول كثيرة متتالية — انتظر ${waitSec} ثانية ثم حاول مجدداً`,
          });
          return;
        }
        const code = normalizeRoomCode(msg.code);
        if (typeof msg.clientToken === 'string' && msg.clientToken.trim()) {
          meta.token = msg.clientToken.trim().slice(0, 32);
        }
        if (!code || code.length < 4) {
          sendJson(ws, {
            type: 'room_error',
            error: 'أدخل مفتاح الغرفة المكون من 4 خانات أو أكثر',
          });
          return;
        }
        const room = rooms.get(code);
        if (!room) {
          void (async () => {
            sendUdpProbe();
            let remoteRoom = findRemoteRoomByCode(code);
            if (!remoteRoom) {
              const rawRemoteIp = String(req.socket?.remoteAddress || '').replace(/^::ffff:/, '');
              if (rawRemoteIp && isConsumerWifiSubnetIp(rawRemoteIp)) {
                await probeHostRoomsEndpoint(rawRemoteIp, 500);
              }
              await probeHotspotGateway(true);
              remoteRoom = findRemoteRoomByCode(code);
            }
            if (ws.readyState !== WebSocket.OPEN) return;
            if (remoteRoom && remoteRoom.wsUrl) {
              clearJoinFailures(rateKey);
              sendJson(ws, {
                type: 'room_redirect',
                code,
                wsUrl: remoteRoom.wsUrl,
                room: remoteRoom,
              });
              return;
            }
            const lockedSec = recordJoinFailure(rateKey);
            sendJson(ws, {
              type: 'room_error',
              error: lockedSec > 0
                ? `محاولات كثيرة متتالية — انتظر ${lockedSec} ثانية قبل المحاولة مجدداً`
                : 'لم يتم العثور على غرفة بهذا المفتاح — تأكد من المفتاح أو أن المضيف متصل بنفس الرابط/الشبكة',
            });
          })();
          return;
        }
        const guestSocialId = normalizeValidPlayerId(msg.socialId) ?? meta.socialPlayerId;
        if (guestSocialId && !meta.socialPlayerId) {
          meta.socialPlayerId = guestSocialId;
        }
        const existingMember = Array.from(room.members.values()).find(
          (m) =>
            m.id === meta.id ||
            (meta.token && m.token === meta.token) ||
            (Boolean(guestSocialId) && Boolean(m.socialId) && m.socialId === guestSocialId)
        );
        if (!existingMember && room.members.size >= room.maxPlayers) {
          sendJson(ws, {
            type: 'room_error',
            error: `الغرفة ممتلئة (${room.members.size}/${room.maxPlayers})`,
          });
          return;
        }
        const pass = typeof msg.password === 'string' ? msg.password : '';
        if (!verifyRoomPassword(room, pass)) {
          const lockedSec = recordJoinFailure(rateKey);
          sendJson(ws, {
            type: 'room_error',
            error: lockedSec > 0
              ? `محاولات كلمة مرور خاطئة كثيرة — انتظر ${lockedSec} ثانية`
              : 'كلمة مرور الغرفة غير صحيحة',
          });
          return;
        }
        clearJoinFailures(rateKey);

        if (meta.roomCode && meta.roomCode !== code) {
          removeClientFromRoom(ws, true);
        }
        if (existingMember && existingMember.id !== meta.id) {
          if (existingMember.role === 'host') {
            sendJson(ws, {
              type: 'room_error',
              error: 'هذه غرفتك بالفعل — للانضمام كلاعب ثانٍ افتح اللعبة من جهاز أو متصفح آخر',
            });
            return;
          }
          if (existingMember.connected && existingMember.ws.readyState === WebSocket.OPEN && existingMember.ws !== ws) {
            sendJson(ws, {
              type: 'room_error',
              error: 'هذا الحساب موجود بالفعل داخل هذه الغرفة على اتصال نشط آخر',
            });
            return;
          }
          room.members.delete(existingMember.id);
        }

        const guestName = String(msg.guestName || `لاعب ${room.members.size + 1}`).slice(0, 20);
        const custom: PlayerCustomPayload = {
          ...DEFAULT_SLOT_CUSTOMS[4],
          ...(msg.custom && typeof msg.custom === 'object' ? (msg.custom as Partial<PlayerCustomPayload>) : {}),
        };

        const assignedSlot: SlotIndex | null = existingMember ? existingMember.slotIndex : null;
        if (assignedSlot !== null) {
          room.slots[assignedSlot] = {
            slotIndex: assignedSlot,
            team: assignedSlot < 4 ? 'blue' : 'orange',
            playerId: meta.id,
            ...(guestSocialId ? { socialId: guestSocialId } : {}),
            playerName: guestName,
            isBot: false,
            isHost: false,
            custom: { ...custom },
          };
        }

        ensureSocialMemberPresence(guestSocialId, guestName, `في غرفة #${code}`);

        const guestMember: RoomMember = {
          id: meta.id,
          token: meta.token,
          ...(guestSocialId ? { socialId: guestSocialId } : {}),
          name: guestName,
          role: 'guest',
          custom,
          slotIndex: assignedSlot,
          ws,
          lastSeen: Date.now(),
          connected: true,
          disconnectedAt: null,
        };
        room.members.set(guestMember.id, guestMember);
        meta.roomCode = code;
        meta.role = 'guest';

        const ser = serializeRoom(room);
        sendJson(ws, {
          type: 'room_joined',
          room: ser,
          hostCustom: room.host.custom,
          mySlot: assignedSlot,
        });
        sendJson(room.host.ws, {
          type: 'guest_joined',
          guestName,
          guestCustom: custom,
          room: ser,
        });
        broadcastToRoom(
          room,
          {
            type: 'roster_updated',
            room: ser,
            slots: ser.slots,
            notice: `دخل ${guestName} الغرفة`,
          },
          guestMember.id
        );

        // SFG2 Drop-In: if room is already playing, joining player drops straight into the stadium + Team Select!
        if (room.status === 'playing') {
          sendJson(ws, {
            type: 'match_started',
            room: ser,
            myClientId: meta.id,
            mySlot: assignedSlot,
          });
        }
        sendUdpBeacon();
        broadcastRoomsList();
        return;
      }

      if (type === 'select_team') {
        if (!meta.roomCode) return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        const member = room.members.get(meta.id);
        if (!member) return;

        const choice: TeamChoice =
          msg.team === 'blue' || msg.team === 'orange' ? msg.team : 'spectate';
        const cleanCustom = sanitizeCustomPayload(msg.custom);
        if (cleanCustom) {
          member.custom = { ...member.custom, ...(cleanCustom as Partial<PlayerCustomPayload>) };
        }
        if (typeof msg.playerName === 'string' && msg.playerName.trim()) {
          member.name = msg.playerName.trim().slice(0, 20);
        }

        const memberSocialId = normalizeValidPlayerId(msg.socialId) ?? member.socialId ?? meta.socialPlayerId;
        if (memberSocialId) member.socialId = memberSocialId;

        if (choice === 'spectate') {
          releaseMemberSlot(room, member);
        } else {
          const teamCap = getTeamCap(room.matchSize);
          const candidates: SlotIndex[] =
            choice === 'blue'
              ? ([0, 1, 2, 3].slice(0, teamCap) as SlotIndex[])
              : ([4, 5, 6, 7].slice(0, teamCap) as SlotIndex[]);

          // If already on a slot in this team, just refresh metadata
          if (member.slotIndex !== null && candidates.includes(member.slotIndex)) {
            const slot = room.slots[member.slotIndex];
            slot.playerName = member.name;
            slot.socialId = member.socialId;
            slot.custom = { ...member.custom };
          } else {
            const freeSlotIdx = candidates.find(
              (idx) => room.slots[idx].isBot || room.slots[idx].playerId === null
            );
            if (freeSlotIdx === undefined) {
              sendJson(ws, {
                type: 'room_error',
                error:
                  choice === 'blue'
                    ? 'الفريق الأزرق ممتلئ بالكامل الآن!'
                    : 'الفريق البرتقالي ممتلئ بالكامل الآن!',
              });
              return;
            }
            releaseMemberSlot(room, member);
            member.slotIndex = freeSlotIdx;
            room.slots[freeSlotIdx] = {
              slotIndex: freeSlotIdx,
              team: choice,
              playerId: member.id,
              ...(member.socialId ? { socialId: member.socialId } : {}),
              playerName: member.name,
              isBot: false,
              isHost: member.role === 'host',
              custom: { ...member.custom },
            };
          }
        }

        const ser = serializeRoom(room);
        const teamAr =
          choice === 'blue' ? 'الفريق الأزرق' : choice === 'orange' ? 'الفريق البرتقالي' : 'المشاهدة';
        sendJson(ws, {
          type: 'team_assigned',
          mySlot: member.slotIndex,
          slots: ser.slots,
          room: ser,
        });
        broadcastToRoom(room, {
          type: 'roster_updated',
          room: ser,
          slots: ser.slots,
          notice: `انضم ${member.name} إلى ${teamAr}`,
        });
        if (room.rematchVotes.size > 0) {
          evaluateRematchVotes(room, sendUdpBeacon);
        }
        sendUdpBeacon();
        broadcastRoomsList();
        return;
      }

      if (type === 'update_custom') {
        if (!meta.roomCode) return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        const member = room.members.get(meta.id);
        const cleanCustom = sanitizeCustomPayload(msg.custom);
        if (!member || !cleanCustom) return;
        member.custom = { ...member.custom, ...(cleanCustom as Partial<PlayerCustomPayload>) };
        if (typeof msg.playerName === 'string' && msg.playerName.trim()) {
          member.name = msg.playerName.trim().slice(0, 20);
        }
        if (member.slotIndex !== null) {
          room.slots[member.slotIndex].custom = { ...member.custom };
          room.slots[member.slotIndex].playerName = member.name;
        }
        const ser = serializeRoom(room);
        broadcastToRoom(room, {
          type: 'roster_updated',
          room: ser,
          slots: ser.slots,
        });
        broadcastRoomsList();
        return;
      }

      if (type === 'update_room_size') {
        if (!meta.roomCode || meta.role !== 'host') return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        const nextSize = parseMatchSize(msg.matchSize);
        const nextMax = getTeamCap(nextSize) * 2;
        if (nextMax > room.maxPlayers || room.members.size <= nextMax) {
          room.matchSize = nextSize;
          room.maxPlayers = Math.max(room.members.size, nextMax);
          const ser = serializeRoom(room);
          broadcastToRoom(room, {
            type: 'roster_updated',
            room: ser,
            slots: ser.slots,
          });
          sendUdpBeacon();
          broadcastRoomsList();
        }
        return;
      }

      if (type === 'quick_chat') {
        if (!meta.roomCode) return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        const member = room.members.get(meta.id);
        if (!member) return;
        const text = String(msg.text || '').trim().slice(0, 80);
        if (!text) return;
        const team: TeamChoice =
          member.slotIndex === null ? 'spectate' : member.slotIndex < 4 ? 'blue' : 'orange';
        broadcastToRoom(room, {
          type: 'quick_chat',
          senderName: member.name,
          team,
          text,
        });
        return;
      }

      if (type === 'room_friend_signal') {
        if (!meta.roomCode) return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        const member = room.members.get(meta.id);
        if (!member) return;
        const kind = msg.kind === 'accept' ? 'accept' : 'request';
        const fromSocialId = normalizeValidPlayerId(msg.fromSocialId || member.socialId || meta.socialPlayerId);
        const targetSocialId = normalizeValidPlayerId(msg.targetSocialId);
        const fromName = sanitizeSocialName(msg.fromName, member.name);
        if (!fromSocialId || !targetSocialId || fromSocialId === targetSocialId) return;

        const now = Date.now();
        let sender = socialPlayers.get(fromSocialId);
        if (!sender) {
          sender = createEmptySocialRecord(fromSocialId, fromName, now);
          sender.online = true;
          socialPlayers.set(fromSocialId, sender);
        }
        let target = socialPlayers.get(targetSocialId);
        if (!target) {
          target = createEmptySocialRecord(targetSocialId, `لاعب ${targetSocialId}`, now);
          socialPlayers.set(targetSocialId, target);
        }

        if (kind === 'accept' || sender.requests.has(targetSocialId)) {
          sender.friends.add(targetSocialId);
          target.friends.add(fromSocialId);
          sender.requests.delete(targetSocialId);
          sender.outgoing.delete(targetSocialId);
          target.requests.delete(fromSocialId);
          target.outgoing.delete(fromSocialId);
        } else if (!sender.friends.has(targetSocialId) && !target.requests.has(fromSocialId)) {
          if (target.requests.size < MAX_SOCIAL_REQUESTS) {
            target.requests.set(fromSocialId, { fromId: fromSocialId, fromName, createdAt: now });
          }
          if (sender.outgoing.size < MAX_SOCIAL_REQUESTS) {
            sender.outgoing.set(targetSocialId, { toId: targetSocialId, toName: target.name, createdAt: now });
          }
        }
        scheduleSaveSocialStore();

        const signalPayload = {
          type: 'room_friend_signal',
          kind: sender.friends.has(targetSocialId) ? 'accept' : kind,
          fromSocialId,
          fromName,
          targetSocialId,
        };
        for (const m of room.members.values()) {
          if (m.socialId === targetSocialId && m.ws.readyState === WebSocket.OPEN) {
            sendJson(m.ws, signalPayload);
          }
        }
        pushSocialEvent(targetSocialId, { kind: 'state_dirty' });
        pushSocialEvent(fromSocialId, { kind: 'state_dirty' });
        return;
      }

      if (type === 'rematch_vote') {
        if (!meta.roomCode) return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        const member = room.members.get(meta.id);
        if (!member) return;
        room.rematchVotes.add(member.token);
        evaluateRematchVotes(room, sendUdpBeacon);
        return;
      }

      if (type === 'match_ended') {
        if (!meta.roomCode || meta.role !== 'host') return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        room.rematchVotes.clear();
        if (room.status !== 'waiting') {
          room.status = 'waiting';
          const ser = serializeRoom(room);
          broadcastToRoom(room, {
            type: 'roster_updated',
            room: ser,
            slots: ser.slots,
          });
          sendUdpBeacon();
          broadcastRoomsList();
        }
        return;
      }

      if (type === 'return_to_lobby') {
        if (!meta.roomCode || meta.role !== 'host') return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        const wasPlaying = room.status === 'playing';
        room.rematchVotes.clear();
        room.status = 'waiting';
        const ser = serializeRoom(room);
        broadcastToRoom(room, {
          type: 'returned_to_lobby',
          room: ser,
          slots: ser.slots,
          forceReturn: wasPlaying,
        });
        sendUdpBeacon();
        broadcastRoomsList();
        return;
      }

      if (type === 'leave_room') {
        removeClientFromRoom(ws, true);
        return;
      }

      if (type === 'kick_member') {
        if (!meta.roomCode || meta.role !== 'host') return;
        const room = rooms.get(meta.roomCode);
        if (!room || room.host.ws !== ws) return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId.trim() : '';
        if (!targetId) return;
        let targetMember: RoomMember | null = null;
        for (const m of room.members.values()) {
          if (m.ws === room.host.ws || m.role === 'host') continue;
          if (m.id === targetId || (m.socialId && m.socialId === targetId)) {
            targetMember = m;
            break;
          }
        }
        if (!targetMember) return;
        const targetMeta = clientMeta.get(targetMember.ws);
        if (targetMeta) {
          targetMeta.roomCode = null;
          targetMeta.role = null;
        }
        const kickedName = targetMember.name;
        releaseMemberSlot(room, targetMember);
        room.members.delete(targetMember.id);
        room.rematchVotes.delete(targetMember.token);
        sendJson(targetMember.ws, { type: 'room_closed', reason: 'kicked' });
        const ser = serializeRoom(room);
        sendJson(room.host.ws, { type: 'guest_left', name: kickedName });
        broadcastToRoom(room, {
          type: 'roster_updated',
          room: ser,
          slots: ser.slots,
          notice: `تم طرد ${kickedName} من اللوبي`,
        });
        if (room.rematchVotes.size > 0) {
          evaluateRematchVotes(room, sendUdpBeacon);
        }
        sendUdpBeacon();
        broadcastRoomsList();
        return;
      }

      if (type === 'start_match') {
        if (!meta.roomCode || meta.role !== 'host') return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        if (room.autoStartTimer) {
          clearTimeout(room.autoStartTimer);
          room.autoStartTimer = null;
        }
        if (room.status === 'playing') return;
        room.rematchVotes.clear();
        if (msg.mapTheme === 'cyber' || msg.mapTheme === 'sunset' || msg.mapTheme === 'orbital') {
          room.mapTheme = msg.mapTheme;
        } else if (msg.mapTheme === 'champions') {
          room.mapTheme = 'orbital';
        }
        if (
          msg.arenaLayout === 'classic' ||
          msg.arenaLayout === 'long' ||
          msg.arenaLayout === 'compact' ||
          msg.arenaLayout === 'wide' ||
          msg.arenaLayout === 'grand' ||
          msg.arenaLayout === 'oasis' ||
          msg.arenaLayout === 'skydeck'
        ) {
          room.arenaLayout = msg.arenaLayout;
        }
        if (Number(msg.durationSec) === 180 || Number(msg.durationSec) === 300) {
          room.durationSec = Number(msg.durationSec);
        }
        room.status = 'playing';
        const matchId = recordRoomMatchSession(room);
        const ser = serializeRoom(room);
        for (const member of room.members.values()) {
          sendJson(member.ws, {
            type: 'match_started',
            room: ser,
            myClientId: member.id,
            mySlot: member.slotIndex,
            matchId,
          });
        }
        sendUdpBeacon();
        broadcastRoomsList();
        return;
      }

      if (type === 'guest_input') {
        if (!meta.roomCode || meta.role !== 'guest') return;
        const room = rooms.get(meta.roomCode);
        if (!room || room.host.ws.readyState !== WebSocket.OPEN) return;
        const member = room.members.get(meta.id);
        if (!member || member.slotIndex === null) return;
        const payload = (msg.payload as Record<string, unknown>) ?? {};
        payload.slotIndex = member.slotIndex;
        // Skip forwarding if host socket already has stale input backlog
        if (room.host.ws.bufferedAmount < 12288) {
          room.host.ws.send(JSON.stringify({ type: 'guest_input', payload }));
        }
        return;
      }

      if (type === 'state_sync' || type === 'match_event') {
        if (!meta.roomCode || meta.role !== 'host') return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        for (const member of room.members.values()) {
          if (member.role === 'guest' && member.ws.readyState === WebSocket.OPEN) {
            if (type === 'state_sync' && member.ws.bufferedAmount > 24576) {
              continue;
            }
            member.ws.send(rawStr);
          }
        }
      }
    });

    ws.on('close', () => {
      removeFromQuickMatchQueue(ws, false);
      lobbySubscribers.delete(ws);
      detachSocialSocket(ws);
      removeClientFromRoom(ws, false);
    });

    ws.on('error', () => {
      removeFromQuickMatchQueue(ws, false);
      lobbySubscribers.delete(ws);
      detachSocialSocket(ws);
      removeClientFromRoom(ws, false);
    });
  });

  let heartbeatTick = 0;
  const heartbeatTimer = setInterval(() => {
    heartbeatTick += 1;
    const now = Date.now();
    let roomsChanged = false;
    for (const room of rooms.values()) {
      if (!room.host.connected && room.hostDisconnectedAt !== null && now - room.hostDisconnectedAt > HOST_DISCONNECT_GRACE_MS) {
        closeAndDeleteRoom(room, 'host_timeout');
        roomsChanged = true;
        continue;
      }
      for (const member of Array.from(room.members.values())) {
        if (
          member.role === 'guest' &&
          !member.connected &&
          member.disconnectedAt !== null &&
          now - member.disconnectedAt > GUEST_DISCONNECT_GRACE_MS
        ) {
          const leftName = member.name;
          releaseMemberSlot(room, member);
          room.members.delete(member.id);
          room.rematchVotes.delete(member.token);
          const ser = serializeRoom(room);
          sendJson(room.host.ws, { type: 'guest_left', name: leftName });
          broadcastToRoom(room, {
            type: 'roster_updated',
            room: ser,
            slots: ser.slots,
            notice: `انتهى اتصال ${leftName} — تولّى البوت مكانه`,
          });
          if (room.rematchVotes.size > 0) {
            evaluateRematchVotes(room, sendUdpBeacon);
          }
          roomsChanged = true;
        }
      }
    }
    for (const [k, entry] of joinRateLimiter.entries()) {
      if (entry.blockedUntil <= now && entry.failures.every((t) => now - t > JOIN_FAIL_WINDOW_MS)) {
        joinRateLimiter.delete(k);
      }
    }
    if (roomsChanged) {
      broadcastRoomsList();
    }

    if (heartbeatTick % 3 !== 0) return;

    for (const ws of wss.clients) {
      const meta = clientMeta.get(ws);
      if (!meta) continue;
      if (!meta.alive) {
        meta.missedPings += 1;
        if (meta.missedPings >= 2) {
          detachSocialSocket(ws);
          removeClientFromRoom(ws, false);
          ws.terminate();
          continue;
        }
      } else {
        meta.missedPings = 0;
      }
      meta.alive = false;
      try {
        ws.ping();
      } catch {
        // Ignore ping errors on closing socket
      }
    }
  }, 5000);

  wss.on('close', () => {
    clearInterval(heartbeatTimer);
    clearInterval(quickMatchTimer);
    if (udpTimer) clearInterval(udpTimer);
    udpSocket?.close();
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Champions Arena server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
