import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications, type ActionPerformed, type PushNotificationSchema, type Token } from '@capacitor/push-notifications';
import { auth } from './firebaseClient';
import { canClaimDailyLoginReward, getLocalDateKey, type LiveOpsState } from './liveOps';
import {
  ACTIVE_EVENT_ANNOUNCEMENT,
  ACTIVE_UPDATE_ANNOUNCEMENT,
  getDefaultRouteForCategory,
  isNotificationCategoryEnabled,
  normalizeNotificationRoute,
  type AppNotificationPayload,
  type NotificationCategory,
  type NotificationPreferences,
  type NotificationRoute,
} from './notificationTypes';
import { getCurrentSeasonMeta, getRankTierInfo, RANK_TIERS } from './rankedSystem';
import { buildApiUrl, resolveGameServerBaseUrl } from './serverEndpoint';

export type NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

const ANDROID_CHANNEL_ID = 'champions_arena_alerts';
const TOKEN_STORAGE_KEY = 'ca_fcm_device_token_v1';
const DEDUP_STORAGE_PREFIX = 'ca_notif_dedup_v1:';

// Anti-spam tuning: minimum gap between passive in-app banners or scheduled nudges
const PASSIVE_BANNER_MIN_GAP_MS = 45_000;
const DEDUP_TTL_MS = 30 * 24 * 60 * 60 * 1000;

// Deterministic Android LocalNotification IDs (32-bit safe signed ints)
const LOCAL_NOTIF_DAILY_REWARD_ID = 71001;
const LOCAL_NOTIF_SEASON_REMINDER_ID = 71002;
const LOCAL_NOTIF_TEST_ID = 71009;

interface EngineCallbacks {
  getPlayerId: () => string;
  getLanguage: () => 'ar' | 'en';
  getPrefs: () => NotificationPreferences;
  getSessionToken: () => string | null;
  onBanner: (notif: AppNotificationPayload) => void;
  onNavigate: (route: NotificationRoute, notif?: AppNotificationPayload) => void;
}

let engineCallbacks: EngineCallbacks | null = null;
let engineInitialized = false;
let nativeListenersRegistered = false;
let currentPushToken: string | null = null;
let lastPassiveBannerAt = 0;
let lastServerTokenSyncKey = '';
let lastServerTokenSyncAt = 0;
let lastInboxFetchKey = '';
let lastInboxFetchAt = 0;
let coldStartRouteConsumed = false;

function readStoredPushToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    return val && val.trim().length > 10 ? val.trim() : null;
  } catch {
    return null;
  }
}

function storePushToken(token: string | null): void {
  currentPushToken = token && token.trim().length > 10 ? token.trim() : null;
  if (typeof window === 'undefined') return;
  try {
    if (currentPushToken) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, currentPushToken);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function loadDedupMap(playerId: string): Record<string, number> {
  if (typeof window === 'undefined' || !playerId) return {};
  try {
    const raw = window.localStorage.getItem(`${DEDUP_STORAGE_PREFIX}${playerId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const now = Date.now();
    const cleaned: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && now - v < DEDUP_TTL_MS) {
        cleaned[k] = v;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function markDedupSeen(playerId: string, dedupId: string): void {
  if (typeof window === 'undefined' || !playerId || !dedupId) return;
  try {
    const map = loadDedupMap(playerId);
    map[dedupId] = Date.now();
    const entries = Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 120);
    window.localStorage.setItem(
      `${DEDUP_STORAGE_PREFIX}${playerId}`,
      JSON.stringify(Object.fromEntries(entries))
    );
  } catch {
    // ignore quota errors
  }
}

function hasDedupSeen(playerId: string, dedupId: string, windowMs = DEDUP_TTL_MS): boolean {
  if (!playerId || !dedupId) return false;
  const map = loadDedupMap(playerId);
  const ts = map[dedupId];
  return typeof ts === 'number' && Date.now() - ts < windowMs;
}

export function clearNotificationStateForPlayer(playerId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (playerId) {
      window.localStorage.removeItem(`${DEDUP_STORAGE_PREFIX}${playerId}`);
    }
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(DEDUP_STORAGE_PREFIX)) {
        keys.push(k);
      }
    }
    for (const k of keys) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }
}

function normalizePermissionState(raw: string | undefined): NotificationPermissionState {
  if (raw === 'granted') return 'granted';
  if (raw === 'denied') return 'denied';
  if (raw === 'prompt' || raw === 'prompt-with-rationale' || raw === 'default') return 'prompt';
  return 'unsupported';
}

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  if (Capacitor.isNativePlatform()) {
    try {
      const pushPerm = await PushNotifications.checkPermissions();
      if (pushPerm.receive === 'granted') return 'granted';
      const localPerm = await LocalNotifications.checkPermissions().catch(() => null);
      if (localPerm && localPerm.display === 'granted') return 'granted';
      return normalizePermissionState(pushPerm.receive);
    } catch {
      return 'unsupported';
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    return normalizePermissionState(window.Notification.permission);
  }
  return 'unsupported';
}

function parseCategory(raw: unknown): NotificationCategory {
  switch (raw) {
    case 'lobby_invite':
    case 'reward_claimable':
    case 'season_alert':
    case 'event_challenge':
    case 'update_news':
    case 'account_activity':
      return raw;
    default:
      return 'account_activity';
  }
}

function buildPayloadFromNativeData(
  title: string | undefined,
  body: string | undefined,
  data: Record<string, unknown> | undefined
): AppNotificationPayload {
  const d = data || {};
  const category = parseCategory(d.type);
  const route = normalizeNotificationRoute(d.route, category);
  const id = String(d.id || d.dedupId || `native_${Date.now()}`);
  const dedupId = String(d.dedupId || id);
  const titleAr = String(d.titleAr || title || 'ملعب الأبطال 3D');
  const titleEn = String(d.titleEn || title || 'Champions Arena 3D');
  const bodyAr = String(d.bodyAr || body || 'لديك إشعار جديد داخل الملعب.');
  const bodyEn = String(d.bodyEn || body || 'You have a new arena notification.');
  const stringData: Record<string, string> = {};
  for (const [k, v] of Object.entries(d)) {
    if (typeof v === 'string' && v.length <= 240) {
      stringData[k] = v;
    }
  }
  return {
    id,
    dedupId,
    type: category,
    route,
    titleAr,
    titleEn,
    bodyAr,
    bodyEn,
    createdAt: Date.now(),
    data: stringData,
  };
}

function triggerWebBrowserSystemNotification(notif: AppNotificationPayload, lang: 'ar' | 'en'): void {
  if (Capacitor.isNativePlatform()) return;
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (window.Notification.permission !== 'granted') return;
  const title = lang === 'en' ? notif.titleEn : notif.titleAr;
  const body = lang === 'en' ? notif.bodyEn : notif.bodyAr;

  const opts: NotificationOptions & { renotify?: boolean } = {
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: notif.dedupId || notif.id,
    data: {
      route: notif.route,
      type: notif.type,
      dedupId: notif.dedupId,
      ...(notif.data ?? {}),
    },
  };

  if ('serviceWorker' in navigator) {
    void navigator.serviceWorker.ready
      .then((reg) => {
        if (reg && 'showNotification' in reg) {
          return reg.showNotification(title, opts);
        }
        return undefined;
      })
      .catch(() => {
        try {
          const n = new window.Notification(title, opts);
          n.onclick = () => {
            try {
              window.focus();
            } catch {
              // ignore
            }
            engineCallbacks?.onNavigate(notif.route, notif);
            n.close();
          };
        } catch {
          // ignore blocked notification constructor
        }
      });
    return;
  }

  try {
    const n = new window.Notification(title, opts);
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore
      }
      engineCallbacks?.onNavigate(notif.route, notif);
      n.close();
    };
  } catch {
    // ignore browser notification restriction
  }
}

export function enqueueUniqueNotification(
  notif: AppNotificationPayload,
  opts?: {
    bypassThrottle?: boolean;
    bypassDedup?: boolean;
    dedupWindowMs?: number;
    systemIfHidden?: boolean;
  }
): boolean {
  const cb = engineCallbacks;
  if (!cb) return false;

  const playerId = cb.getPlayerId();
  const prefs = cb.getPrefs();
  if (!isNotificationCategoryEnabled(prefs, notif.type)) {
    return false;
  }

  const dedupKey = notif.dedupId || notif.id;
  if (!opts?.bypassDedup && playerId && dedupKey) {
    if (hasDedupSeen(playerId, dedupKey, opts?.dedupWindowMs ?? DEDUP_TTL_MS)) {
      return false;
    }
  }

  const isPassive =
    !opts?.bypassThrottle &&
    notif.type !== 'lobby_invite' &&
    notif.type !== 'account_activity';
  const now = Date.now();
  if (isPassive && now - lastPassiveBannerAt < PASSIVE_BANNER_MIN_GAP_MS) {
    return false;
  }

  if (playerId && dedupKey && !opts?.bypassDedup) {
    markDedupSeen(playerId, dedupKey);
  }
  if (isPassive) {
    lastPassiveBannerAt = now;
  }

  if (opts?.systemIfHidden && typeof document !== 'undefined' && document.hidden) {
    triggerWebBrowserSystemNotification(notif, cb.getLanguage());
  }

  cb.onBanner(notif);
  return true;
}

async function ensureAndroidNotificationChannel(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  try {
    await PushNotifications.createChannel({
      id: ANDROID_CHANNEL_ID,
      name: 'تنبيهات ملعب الأبطال',
      description: 'دعوات اللعب، المكافآت المستحقة، المواسم، الأحداث وأمان الحساب',
      importance: 4,
      visibility: 1,
      lights: true,
      lightColor: '#38bdf8',
      vibration: true,
    });
  } catch {
    // ignore if channel already exists or unsupported
  }
  try {
    await LocalNotifications.createChannel({
      id: ANDROID_CHANNEL_ID,
      name: 'تنبيهات ملعب الأبطال',
      description: 'تذكيرات المكافآت والموسم حتى بدون إنترنت',
      importance: 4,
      visibility: 1,
      lights: true,
      lightColor: '#38bdf8',
      vibration: true,
    });
  } catch {
    // ignore channel fallback errors
  }
}

async function getFirebaseIdTokenSafe(): Promise<string | undefined> {
  try {
    const user = auth.currentUser;
    if (!user) return undefined;
    const token = await user.getIdToken(false);
    return token || undefined;
  } catch {
    return undefined;
  }
}

export async function syncNotificationTokenAndPrefs(params: {
  playerId: string;
  sessionToken: string | null;
  prefs: NotificationPreferences;
  tokenOverride?: string | null;
  force?: boolean;
}): Promise<boolean> {
  const { playerId, sessionToken, prefs, tokenOverride, force } = params;
  if (!playerId || !sessionToken) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  const fcmToken = tokenOverride ?? currentPushToken ?? readStoredPushToken();
  const syncKey = `${playerId}|${fcmToken || ''}|${JSON.stringify(prefs)}`;
  const now = Date.now();
  if (!force && syncKey === lastServerTokenSyncKey && now - lastServerTokenSyncAt < 20_000) {
    return true;
  }
  lastServerTokenSyncKey = syncKey;
  lastServerTokenSyncAt = now;

  const base = await resolveGameServerBaseUrl(false);

  try {
    if (fcmToken) {
      const firebaseIdToken = await getFirebaseIdTokenSafe();
      const res = await fetch(buildApiUrl('/api/notifications/register-token', base), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          fcmToken,
          platform: Capacitor.isNativePlatform() ? Capacitor.getPlatform() : 'web',
          appVersion: '2.6.0',
          prefs,
          ...(firebaseIdToken ? { firebaseIdToken } : {}),
        }),
      });
      if (res.ok) return true;
    }

    const prefRes = await fetch(buildApiUrl('/api/notifications/preferences', base), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify({ prefs }),
    });
    return prefRes.ok;
  } catch {
    return false;
  }
}

export async function unregisterDeviceNotifications(params: {
  playerId: string;
  sessionToken: string | null;
}): Promise<void> {
  lastServerTokenSyncKey = '';
  lastServerTokenSyncAt = 0;
  lastInboxFetchKey = '';
  lastInboxFetchAt = 0;
  const token = currentPushToken ?? readStoredPushToken();
  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.cancel({
        notifications: [
          { id: LOCAL_NOTIF_DAILY_REWARD_ID },
          { id: LOCAL_NOTIF_SEASON_REMINDER_ID },
        ],
      });
    } catch {
      // ignore native cancel error
    }
  }
  if (!params.sessionToken || !token) return;
  try {
    const base = await resolveGameServerBaseUrl(false);
    await fetch(buildApiUrl('/api/notifications/unregister-token', base), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.sessionToken}`,
      },
      body: JSON.stringify({ fcmToken: token }),
    });
  } catch {
    // ignore network failure during logout
  }
}

export async function requestDeviceNotificationPermission(opts: {
  playerId: string;
  sessionToken: string | null;
  prefs: NotificationPreferences;
}): Promise<{
  ok: boolean;
  status: NotificationPermissionState;
  token?: string | null;
  messageAr: string;
  messageEn: string;
}> {
  if (Capacitor.isNativePlatform()) {
    try {
      await ensureAndroidNotificationChannel();
      const pushRes = await PushNotifications.requestPermissions();
      await LocalNotifications.requestPermissions().catch(() => null);
      const status = normalizePermissionState(pushRes.receive);
      if (status !== 'granted') {
        return {
          ok: false,
          status,
          messageAr: 'لم يتم منح صلاحية الإشعارات من إعدادات الجهاز.',
          messageEn: 'Notification permission was not granted in device settings.',
        };
      }
      await PushNotifications.register();
      const token = currentPushToken ?? readStoredPushToken();
      await syncNotificationTokenAndPrefs({
        playerId: opts.playerId,
        sessionToken: opts.sessionToken,
        prefs: opts.prefs,
        tokenOverride: token,
        force: true,
      });
      return {
        ok: true,
        status: 'granted',
        token,
        messageAr: token
          ? 'تم تفعيل إشعارات الجهاز وربط رمز FCM بنجاح.'
          : 'تم منح الصلاحية وجارٍ تسجيل رمز FCM تلقائياً مع Firebase.',
        messageEn: token
          ? 'Device push notifications enabled and FCM token bound.'
          : 'Permission granted; registering FCM token with Firebase.',
      };
    } catch {
      return {
        ok: false,
        status: 'denied',
        messageAr: 'تعذر تفعيل الإشعارات على هذا الجهاز. تحقق من إعدادات النظام وGoogle Play Services.',
        messageEn: 'Could not enable native push notifications. Check system settings and Google Play Services.',
      };
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      const perm = await window.Notification.requestPermission();
      const status = normalizePermissionState(perm);
      if (status === 'granted') {
        await syncNotificationTokenAndPrefs({
          playerId: opts.playerId,
          sessionToken: opts.sessionToken,
          prefs: opts.prefs,
          force: true,
        });
        return {
          ok: true,
          status,
          messageAr: 'تم تفعيل إشعارات المتصفح والتطبيق بنجاح!',
          messageEn: 'Browser & app notifications enabled!',
        };
      }
      return {
        ok: false,
        status,
        messageAr: 'تم رفض صلاحية الإشعارات في المتصفح. يمكنك السماح بها من إعدادات الموقع.',
        messageEn: 'Browser notification permission denied. Allow it in site settings.',
      };
    } catch {
      return {
        ok: false,
        status: 'unsupported',
        messageAr: 'المتصفح الحالي حظر طلب الإشعارات.',
        messageEn: 'Current browser blocked the notification prompt.',
      };
    }
  }

  return {
    ok: false,
    status: 'unsupported',
    messageAr: 'هذا المتصفح لا يدعم إشعارات النظام؛ ستظل إشعارات داخل اللعبة والأوفلاين فعّالة.',
    messageEn: 'System push is unsupported here; in-app & offline alerts remain active.',
  };
}

export async function fetchAndEnqueueServerInbox(params: {
  playerId: string;
  sessionToken: string | null;
  prefs: NotificationPreferences;
}): Promise<void> {
  const { playerId, sessionToken, prefs } = params;
  if (!playerId || !sessionToken || !prefs.enabled) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const now = Date.now();
  if (lastInboxFetchKey === playerId && now - lastInboxFetchAt < 25_000) {
    return;
  }
  lastInboxFetchKey = playerId;
  lastInboxFetchAt = now;

  try {
    const base = await resolveGameServerBaseUrl(false);
    const res = await fetch(buildApiUrl(`/api/notifications/inbox/${encodeURIComponent(playerId)}`, base), {
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
    if (!res.ok) return;
    const data = (await res.json()) as { ok?: boolean; items?: AppNotificationPayload[] };
    if (!data?.ok || !Array.isArray(data.items)) return;

    // Show at most the single freshest unseen server campaign/activity item per pull to stay quiet and classy
    const unseen = data.items.filter(
      (item) =>
        item &&
        isNotificationCategoryEnabled(prefs, item.type) &&
        !hasDedupSeen(playerId, item.dedupId || item.id)
    );
    for (const item of unseen.slice(0, 1)) {
      enqueueUniqueNotification(item, { bypassThrottle: false });
    }
    // Mark remaining older inbox entries seen so they don't trickle across future opens
    for (const older of unseen.slice(1)) {
      markDedupSeen(playerId, older.dedupId || older.id);
    }
  } catch {
    // ignore offline / transient inbox errors
  }
}

export async function sendSelfTestNotification(params: {
  playerId: string;
  sessionToken: string | null;
  lang: 'ar' | 'en';
  prefs: NotificationPreferences;
}): Promise<{
  ok: boolean;
  messageAr: string;
  messageEn: string;
  via: 'fcm_server' | 'local_offline' | 'denied';
}> {
  if (!params.prefs.enabled) {
    return {
      ok: false,
      via: 'denied',
      messageAr: 'الإشعارات معطّلة في الإعدادات. قم بتشغيل المفتاح الرئيسي أولاً.',
      messageEn: 'Notifications are disabled in settings. Enable the master switch first.',
    };
  }

  const testPayload: AppNotificationPayload = {
    id: `self_test_${Date.now()}`,
    dedupId: `self_test_${Date.now()}`,
    type: 'account_activity',
    route: 'settings_notifications',
    titleAr: 'اختبار نظام الإشعارات ناجح!',
    titleEn: 'Notification System Test Successful!',
    bodyAr: 'سيتم إعلامك فورياً بدعوات الأصدقاء، المكافآت، والمواسم الجديدة حتى بالخلفية.',
    bodyEn: 'You will receive instant alerts for invites, rewards & seasons even in the background.',
    createdAt: Date.now(),
    offline: typeof navigator !== 'undefined' && navigator.onLine === false,
  };

  if (
    params.sessionToken &&
    (typeof navigator === 'undefined' || navigator.onLine !== false)
  ) {
    try {
      const base = await resolveGameServerBaseUrl(false);
      const res = await fetch(buildApiUrl('/api/notifications/test', base), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${params.sessionToken}`,
        },
        body: JSON.stringify({ lang: params.lang }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          fcm?: { attempted?: number; sent?: number; configured?: boolean };
        };
        enqueueUniqueNotification(testPayload, { bypassDedup: true, bypassThrottle: true });
        if (Capacitor.isNativePlatform()) {
          await LocalNotifications.schedule({
            notifications: [
              {
                id: LOCAL_NOTIF_TEST_ID,
                title: params.lang === 'en' ? testPayload.titleEn : testPayload.titleAr,
                body: params.lang === 'en' ? testPayload.bodyEn : testPayload.bodyAr,
                channelId: ANDROID_CHANNEL_ID,
                schedule: { at: new Date(Date.now() + 800) },
                extra: { route: testPayload.route, type: testPayload.type },
              },
            ],
          }).catch(() => {});
        } else {
          triggerWebBrowserSystemNotification(testPayload, params.lang);
        }
        const fcmSent = data?.fcm?.sent ?? 0;
        if (fcmSent > 0) {
          return {
            ok: true,
            via: 'fcm_server',
            messageAr: 'تم إرسال إشعار FCM حقيقي من السيرفر لجهازك بنجاح!',
            messageEn: 'Real server FCM push notification sent to your device!',
          };
        }
        return {
          ok: true,
          via: 'fcm_server',
          messageAr:
            'تم الاختبار محلياً ومن السيرفر بنجاح. (لإرسال FCM الحقيقي عند إغلاق التطبيق، أضف مفتاح Firebase Service Account على السيرفر وتطبيق Android).',
          messageEn:
            'Server & local test succeeded! Add Firebase Service Account env on the server + Android build for closed-app FCM push.',
        };
      }
    } catch {
      // fall through to offline test
    }
  }

  enqueueUniqueNotification(testPayload, { bypassDedup: true, bypassThrottle: true });
  if (Capacitor.isNativePlatform()) {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: LOCAL_NOTIF_TEST_ID,
          title: params.lang === 'en' ? testPayload.titleEn : testPayload.titleAr,
          body: params.lang === 'en' ? testPayload.bodyEn : testPayload.bodyAr,
          channelId: ANDROID_CHANNEL_ID,
          schedule: { at: new Date(Date.now() + 800) },
          extra: { route: testPayload.route, type: testPayload.type },
        },
      ],
    }).catch(() => {});
  } else {
    triggerWebBrowserSystemNotification(testPayload, params.lang);
  }

  return {
    ok: true,
    via: 'local_offline',
    messageAr: 'تم عرض الإشعار التجريبي بنجاح (وضع أوفلاين / محلي)!',
    messageEn: 'Offline/local test notification displayed successfully!',
  };
}

async function scheduleOfflineNativeReminders(params: {
  prefs: NotificationPreferences;
  liveOps: LiveOpsState;
}): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const { prefs, liveOps } = params;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    await LocalNotifications.cancel({
      notifications: [
        { id: LOCAL_NOTIF_DAILY_REWARD_ID },
        { id: LOCAL_NOTIF_SEASON_REMINDER_ID },
      ],
    }).catch(() => {});

    if (!prefs.enabled) return;

    const toSchedule: Array<{
      id: number;
      title: string;
      body: string;
      channelId: string;
      schedule: { at: Date };
      extra: Record<string, string>;
    }> = [];

    if (prefs.rewards) {
      const claimReadyNow = canClaimDailyLoginReward(liveOps);
      const delayMs = claimReadyNow ? 3 * 60 * 60 * 1000 : 22 * 60 * 60 * 1000;
      toSchedule.push({
        id: LOCAL_NOTIF_DAILY_REWARD_ID,
        title: 'مكافأتك اليومية جاهزة في ملعب الأبطال!',
        body: 'ادخل الآن لاستلام العملات ونقاط الخبرة المجانية للحفاظ على سلسلتك.',
        channelId: ANDROID_CHANNEL_ID,
        schedule: { at: new Date(Date.now() + delayMs) },
        extra: {
          route: 'liveops_rewards',
          type: 'reward_claimable',
        },
      });
    }

    const season = getCurrentSeasonMeta();
    if (prefs.seasons && season.daysLeft <= 5 && season.daysLeft >= 1) {
      toSchedule.push({
        id: LOCAL_NOTIF_SEASON_REMINDER_ID,
        title: `${season.titleAr} يقترب من النهاية!`,
        body: `متبقي ${season.daysLeft} أيام — خض المباريات المصنّفة واستلم مكافآت رتبتك الآن.`,
        channelId: ANDROID_CHANNEL_ID,
        schedule: { at: new Date(Date.now() + 8 * 60 * 60 * 1000) },
        extra: {
          route: 'ranked',
          type: 'season_alert',
        },
      });
    }

    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch {
    // ignore native scheduling restrictions
  }
}

export async function evaluateSmartGameNotifications(params: {
  playerId: string;
  prefs: NotificationPreferences;
  liveOps: LiveOpsState;
  isOnline: boolean;
}): Promise<void> {
  const { playerId, prefs, liveOps, isOnline } = params;
  if (!playerId || !prefs.enabled) return;

  await scheduleOfflineNativeReminders({ prefs, liveOps });

  const today = getLocalDateKey();
  const offlineFlag = !isOnline;
  const candidates: AppNotificationPayload[] = [];

  // 1) Claimable quests / ranked season tier / daily login reward
  if (prefs.rewards) {
    const completedQuests = liveOps.quests.filter((q) => !q.claimed && q.progress >= q.target);
    const highestOrder = RANK_TIERS.find((t) => t.id === liveOps.ranked.highestTierId)?.order ?? 0;
    const peakOrder = getRankTierInfo(liveOps.ranked.peakMmr).order;
    const maxOrder = Math.max(highestOrder, peakOrder);
    const unclaimedRankedTier = RANK_TIERS.find(
      (t) => t.order <= maxOrder && !liveOps.ranked.claimedSeasonTiers.includes(t.id)
    );

    if (completedQuests.length > 0) {
      candidates.push({
        id: `quest_ready_${completedQuests[0].id}`,
        dedupId: `quest_ready_${today}_${completedQuests[0].id}`,
        type: 'reward_claimable',
        route: 'liveops_quests',
        titleAr: `مهمة مكتملة جاهزة للاستلام!`,
        titleEn: `Completed Quest Ready to Claim!`,
        bodyAr: `أنهيت «${completedQuests[0].titleAr}» (+${completedQuests[0].rewardCoins} عملة) — اضغط للاستلام.`,
        bodyEn: `Finished "${completedQuests[0].titleEn}" (+${completedQuests[0].rewardCoins} coins) — tap to claim.`,
        createdAt: Date.now(),
        offline: offlineFlag,
      });
    } else if (unclaimedRankedTier) {
      candidates.push({
        id: `season_reward_${unclaimedRankedTier.id}`,
        dedupId: `season_reward_s${liveOps.ranked.season}_${unclaimedRankedTier.id}`,
        type: 'reward_claimable',
        route: 'ranked',
        titleAr: `مكافأة رتبة ${unclaimedRankedTier.nameAr} متاحة!`,
        titleEn: `${unclaimedRankedTier.nameEn} Tier Reward Ready!`,
        bodyAr: `استلم +${unclaimedRankedTier.seasonCoinsReward} عملة من شاشة الموسم المصنّف.`,
        bodyEn: `Claim +${unclaimedRankedTier.seasonCoinsReward} coins from the Ranked Season screen.`,
        createdAt: Date.now(),
        offline: offlineFlag,
      });
    } else if (canClaimDailyLoginReward(liveOps)) {
      candidates.push({
        id: `daily_reward_${today}`,
        dedupId: `daily_reward_nudge_${today}`,
        type: 'reward_claimable',
        route: 'liveops_rewards',
        titleAr: 'مكافأتك اليومية بانتظارك!',
        titleEn: 'Your Daily Login Reward is Ready!',
        bodyAr: 'اضغط لاستلام العملات ونقاط الخبرة المجانية اليومية.',
        bodyEn: 'Tap to claim your free daily coins and XP streak bonus.',
        createdAt: Date.now(),
        offline: offlineFlag,
      });
    }
  }

  // 2) Season start / ending soon (works offline & online deterministically)
  if (prefs.seasons) {
    const season = getCurrentSeasonMeta();
    const isEndingSoon = season.daysLeft <= 7;
    candidates.push(
      isEndingSoon
        ? {
            id: `season_end_${season.id}`,
            dedupId: `season_ending_${season.id}_d7`,
            type: 'season_alert',
            route: 'ranked',
            titleAr: `ينتهي ${season.titleAr} خلال ${Math.max(1, season.daysLeft)} أيام!`,
            titleEn: `${season.titleEn} ends in ${Math.max(1, season.daysLeft)} days!`,
            bodyAr: 'ارفع نقاط MMR واستلم جوائز الموسم قبل إغلاق الترتيب.',
            bodyEn: 'Push your MMR and claim season tier rewards before the season ends.',
            createdAt: Date.now(),
            offline: offlineFlag,
          }
        : {
            id: `season_start_${season.id}`,
            dedupId: `season_start_${season.id}`,
            type: 'season_alert',
            route: 'ranked',
            titleAr: `انطلاق ${season.titleAr}!`,
            titleEn: `${season.titleEn} Has Started!`,
            bodyAr: 'نافس الآن في الدوري المصنّف واحصل على شارات وجوائز الموسم الجديد.',
            bodyEn: 'Compete in Ranked matches now and unlock new seasonal tier badges.',
            createdAt: Date.now(),
            offline: offlineFlag,
          }
    );
  }

  // 3) Important app update news (shown once per version)
  if (prefs.updates) {
    candidates.push({
      id: ACTIVE_UPDATE_ANNOUNCEMENT.dedupId,
      dedupId: ACTIVE_UPDATE_ANNOUNCEMENT.dedupId,
      type: 'update_news',
      route: 'updates',
      titleAr: ACTIVE_UPDATE_ANNOUNCEMENT.titleAr,
      titleEn: ACTIVE_UPDATE_ANNOUNCEMENT.titleEn,
      bodyAr: ACTIVE_UPDATE_ANNOUNCEMENT.bodyAr,
      bodyEn: ACTIVE_UPDATE_ANNOUNCEMENT.bodyEn,
      createdAt: Date.now(),
      offline: offlineFlag,
    });
  }

  // 4) Active event / challenge
  if (prefs.events) {
    candidates.push({
      id: ACTIVE_EVENT_ANNOUNCEMENT.dedupId,
      dedupId: ACTIVE_EVENT_ANNOUNCEMENT.dedupId,
      type: 'event_challenge',
      route: 'liveops_quests',
      titleAr: ACTIVE_EVENT_ANNOUNCEMENT.titleAr,
      titleEn: ACTIVE_EVENT_ANNOUNCEMENT.titleEn,
      bodyAr: ACTIVE_EVENT_ANNOUNCEMENT.bodyAr,
      bodyEn: ACTIVE_EVENT_ANNOUNCEMENT.bodyEn,
      createdAt: Date.now(),
      offline: offlineFlag,
    });
  }

  // Emit at most 1 unseen candidate per evaluation (passes through 45s anti-spam throttle)
  for (const item of candidates) {
    if (enqueueUniqueNotification(item, { bypassThrottle: false })) {
      break;
    }
  }
}

export function getNotificationRouteFromCategory(cat: NotificationCategory): NotificationRoute {
  return getDefaultRouteForCategory(cat);
}

export function initNotificationEngine(opts: EngineCallbacks): () => void {
  engineCallbacks = opts;
  currentPushToken = readStoredPushToken();

  if (!engineInitialized) {
    engineInitialized = true;

    // Handle cold-start deep link from PWA notification click (?notifRoute=...)
    if (typeof window !== 'undefined' && !coldStartRouteConsumed) {
      coldStartRouteConsumed = true;
      try {
        const sp = new URLSearchParams(window.location.search);
        const rawRoute = sp.get('notifRoute');
        if (rawRoute) {
          const targetRoute = normalizeNotificationRoute(rawRoute);
          sp.delete('notifRoute');
          const nextSearch = sp.toString();
          const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
          window.history.replaceState({}, '', cleanUrl);
          window.setTimeout(() => {
            engineCallbacks?.onNavigate(targetRoute);
          }, 450);
        }
      } catch {
        // ignore URL parse error
      }
    }
  }

  // Listen to Service Worker click messages when web/PWA app is already open or minimized
  const handleSwMessage = (ev: MessageEvent) => {
    const d = ev.data as Record<string, unknown> | null;
    if (!d || d.type !== 'NOTIF_NAVIGATE') return;
    const cat = parseCategory(d.notifType);
    const route = normalizeNotificationRoute(d.route, cat);
    engineCallbacks?.onNavigate(route);
  };
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
  }

  // Register Capacitor native push & local notification listeners once
  if (Capacitor.isNativePlatform() && !nativeListenersRegistered) {
    nativeListenersRegistered = true;
    void ensureAndroidNotificationChannel();

    void PushNotifications.checkPermissions().then((perm) => {
      if (perm.receive === 'granted') {
        void PushNotifications.register();
      }
    }).catch(() => {});

    void PushNotifications.addListener('registration', (token: Token) => {
      storePushToken(token.value);
      const cb = engineCallbacks;
      if (cb) {
        void syncNotificationTokenAndPrefs({
          playerId: cb.getPlayerId(),
          sessionToken: cb.getSessionToken(),
          prefs: cb.getPrefs(),
          tokenOverride: token.value,
        });
      }
    });

    void PushNotifications.addListener('registrationError', () => {
      // Native FCM registration unavailable (e.g., emulator without Play Services or missing google-services.json)
    });

    void PushNotifications.addListener('pushNotificationReceived', (push: PushNotificationSchema) => {
      const payload = buildPayloadFromNativeData(
        push.title,
        push.body,
        (push.data && typeof push.data === 'object' ? push.data : {}) as Record<string, unknown>
      );
      enqueueUniqueNotification(payload, {
        bypassThrottle: payload.type === 'lobby_invite' || payload.type === 'account_activity',
      });
    });

    void PushNotifications.addListener('pushNotificationActionPerformed', (action: ActionPerformed) => {
      const payload = buildPayloadFromNativeData(
        action.notification?.title,
        action.notification?.body,
        (action.notification?.data && typeof action.notification.data === 'object'
          ? action.notification.data
          : {}) as Record<string, unknown>
      );
      engineCallbacks?.onNavigate(payload.route, payload);
    });

    void LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
      const extra = (action.notification?.extra && typeof action.notification.extra === 'object'
        ? action.notification.extra
        : {}) as Record<string, unknown>;
      const cat = parseCategory(extra.type);
      const route = normalizeNotificationRoute(extra.route, cat);
      engineCallbacks?.onNavigate(route);
    });
  }

  return () => {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    }
  };
}
