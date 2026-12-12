export type NotificationCategory =
  | 'lobby_invite'
  | 'reward_claimable'
  | 'season_alert'
  | 'event_challenge'
  | 'update_news'
  | 'account_activity';

export type NotificationRoute =
  | 'friends'
  | 'liveops_rewards'
  | 'liveops_quests'
  | 'ranked'
  | 'updates'
  | 'account'
  | 'settings_notifications';

export interface NotificationPreferences {
  enabled: boolean;
  lobbyInvites: boolean;
  rewards: boolean;
  seasons: boolean;
  events: boolean;
  updates: boolean;
  accountActivity: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: true,
  lobbyInvites: true,
  rewards: true,
  seasons: true,
  events: true,
  updates: true,
  accountActivity: true,
};

export interface AppNotificationPayload {
  id: string;
  dedupId: string;
  type: NotificationCategory;
  route: NotificationRoute;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  createdAt: number;
  offline?: boolean;
  actionLabelAr?: string;
  actionLabelEn?: string;
  data?: Record<string, string>;
}

export const ACTIVE_UPDATE_ANNOUNCEMENT = {
  version: '2.6.0',
  dedupId: 'update_news_v2_6_0',
  titleAr: 'تحديث ملعب الأبطال 2.6.0 وصل!',
  titleEn: 'Champions Arena v2.6.0 is Live!',
  bodyAr: 'تحسين شامل للأداء على الأجهزة الضعيفة، اهتزاز احتفالي عند الأهداف، ونظام إشعارات فورية.',
  bodyEn: 'Major performance boost for low-end devices, goal haptics, and real-time push alerts.',
} as const;

export const ACTIVE_EVENT_ANNOUNCEMENT = {
  campaignId: 'grand_championship_weekend_s1',
  dedupId: 'event_grand_championship_s1',
  titleAr: 'تحدي البطولة الكبرى مفتوح الآن!',
  titleEn: 'Grand Championship Challenge Open!',
  bodyAr: 'أكمل المهام اليومية وسجّل أهدافاً في الدوري المصنّف لمضاعفة عملاتك ومكافآت الموسم.',
  bodyEn: 'Complete daily quests and score in Ranked matches to multiply coins & season rewards.',
} as const;

export function sanitizeNotificationPreferences(raw: unknown): NotificationPreferences {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_NOTIFICATION_PREFERENCES };
  }
  const o = raw as Record<string, unknown>;
  return {
    enabled: o.enabled !== false,
    lobbyInvites: o.lobbyInvites !== false,
    rewards: o.rewards !== false,
    seasons: o.seasons !== false,
    events: o.events !== false,
    updates: o.updates !== false,
    accountActivity: o.accountActivity !== false,
  };
}

export function isNotificationCategoryEnabled(
  prefs: NotificationPreferences,
  category: NotificationCategory
): boolean {
  if (!prefs.enabled) return false;
  switch (category) {
    case 'lobby_invite':
      return prefs.lobbyInvites;
    case 'reward_claimable':
      return prefs.rewards;
    case 'season_alert':
      return prefs.seasons;
    case 'event_challenge':
      return prefs.events;
    case 'update_news':
      return prefs.updates;
    case 'account_activity':
      return prefs.accountActivity;
    default:
      return true;
  }
}

export function getDefaultRouteForCategory(category: NotificationCategory): NotificationRoute {
  switch (category) {
    case 'lobby_invite':
      return 'friends';
    case 'reward_claimable':
      return 'liveops_rewards';
    case 'season_alert':
      return 'ranked';
    case 'event_challenge':
      return 'liveops_quests';
    case 'update_news':
      return 'updates';
    case 'account_activity':
    default:
      return 'account';
  }
}

export function normalizeNotificationRoute(
  raw: unknown,
  fallbackCategory: NotificationCategory = 'account_activity'
): NotificationRoute {
  switch (raw) {
    case 'friends':
    case 'liveops_rewards':
    case 'liveops_quests':
    case 'ranked':
    case 'updates':
    case 'account':
    case 'settings_notifications':
      return raw;
    default:
      return getDefaultRouteForCategory(fallbackCategory);
  }
}
