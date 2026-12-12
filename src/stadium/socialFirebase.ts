import {
  CloudAuthUser,
  CloudFriendRecord,
  CloudIncomingRequestRecord,
  CloudLobbyInviteRecord,
  CloudOutgoingRequestRecord,
  CloudPublicProfile,
  CloudRenegotiationSignal,
  GoogleSignInResult,
  cancelCloudFriendRequest,
  cancelCloudLobbyInvite,
  collectRenegotiationSignals,
  createCloudFriendRequest,
  createCloudLobbyInvite,
  deleteCloudFriend,
  ensureCloudUserAccount,
  fetchCloudPublicProfiles,
  lookupCloudPlayerByNumericId,
  parseIceCandidateStr,
  pushCloudLobbyIce,
  pushCloudLobbyRenegotiate,
  respondToCloudFriendRequest,
  respondToCloudLobbyInvite,
  saveCloudFriend,
  signInWithGoogleForFriends,
  signOutFromCloudFriends,
  subscribeToCloudAuth,
  subscribeToCloudFriendsData,
  subscribeToCloudLobbyInviteById,
  subscribeToIncomingCloudLobbyInvites,
  updateCloudPublicCard,
} from './firebaseClient';
import { normalizeNumericPlayerId, setPersistedNumericPlayerId } from './progression';
import { buildApiUrl, buildWsUrl, resolveGameServerBaseUrl } from './serverEndpoint';
import type { AppNotificationPayload } from './notificationTypes';
import {
  ArenaLayoutId,
  ArenaThemeId,
  CarCustomization,
  MatchSizeId,
  RoomFriendSignal,
} from './types';

export interface SocialPlayerProfile {
  id: string;
  name: string;
  online: boolean;
  statusText: string;
  lastSeen: number;
  custom?: CarCustomization;
  cloudUid?: string;
}

export interface OnlineServerPlayer extends SocialPlayerProfile {
  roomCode?: string;
}

export interface FriendRequestEntry {
  fromId: string;
  fromName: string;
  createdAt: number;
}

export interface OutgoingFriendRequestEntry {
  toId: string;
  toName: string;
  createdAt: number;
}

export interface FriendActionResult {
  ok: boolean;
  message: string;
  targetId?: string;
  targetName?: string;
}

export interface LobbyInviteEntry {
  inviteId: string;
  fromId: string;
  fromName: string;
  fromCustom: CarCustomization;
  roomCode?: string;
  roomConfig: {
    name: string;
    mapTheme: ArenaThemeId;
    arenaLayout: ArenaLayoutId;
    durationSec: number;
    matchSize: MatchSizeId;
    botFill: boolean;
  };
  offerSdp: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAt: number;
  isCloudInvite?: boolean;
}

export type LobbyRenegotiationSignal = CloudRenegotiationSignal;

export interface LobbyAnswerSignal {
  fromId: string;
  fromName: string;
  fromCustom: CarCustomization;
  answerSdp: string;
  createdAt: number;
}

export interface ServerEmailAccountState {
  linkedEmail: string;
  verified: boolean;
  cloudSaveUpdatedAt: number | null;
}

export interface LinkEmailAccountResult {
  ok: boolean;
  requiresOtp?: boolean;
  recovered?: boolean;
  verified?: boolean;
  id?: string;
  email?: string;
  friendsCount?: number;
  cloudSavePayload?: string | null;
  cloudSaveUpdatedAt?: number | null;
  message: string;
}

interface LocalSocialSnapshot {
  friends: SocialPlayerProfile[];
  incoming: FriendRequestEntry[];
  outgoing: OutgoingFriendRequestEntry[];
}

function localSocialStorageKey(myId: string): string {
  return `taime_local_social_v1_${myId}`;
}

export function clearAllLocalSocialSnapshots(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('taime_local_social_v1_')) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // ignore storage access errors
  }
}

function safeOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

interface JsonFetchResult<T> {
  status: number;
  data: T | null;
}

async function fetchJsonWithStatus<T>(
  url: string,
  init?: RequestInit,
  bearerToken?: string | null
): Promise<JsonFetchResult<T>> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((init?.headers as Record<string, string> | undefined) ?? {}),
    };
    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    }
    const res = await fetch(url, {
      ...init,
      headers,
    });
    let data: T | null = null;
    try {
      data = (await res.json()) as T;
    } catch {
      data = null;
    }
    return { status: res.status, data };
  } catch {
    return { status: 0, data: null };
  }
}

const DEFAULT_INVITE_CUSTOM: CarCustomization = {
  model: 'octane',
  bodyColor: '#1d4ed8',
  accentColor: '#38bdf8',
  boostColor: 'blue',
  wheelFinish: 'alloy',
};

const CLOUD_ONLINE_TTL_MS = 150_000;

export class FirebaseSocialService {
  private myId = '';
  private myName = 'لاعب';
  private myCustom: CarCustomization | null = null;
  private myStatusText = 'في اللوبي';
  private browserOnline = safeOnline();
  private serverSynced = false;
  // Session token kept strictly in JS memory (never written to localStorage/sessionStorage)
  private sessionToken: string | null = null;
  public getSessionToken(): string | null {
    return this.sessionToken;
  }
  public getPlayerId(): string {
    return this.myId;
  }
  public addNotificationListener(cb: (notif: AppNotificationPayload) => void): () => void {
    const wrapper = (evt: Record<string, unknown>) => {
      if (evt.kind === 'notification' && evt.notification && typeof evt.notification === 'object') {
        cb(evt.notification as AppNotificationPayload);
      }
    };
    this.signalEventHandlers.add(wrapper);
    return () => {
      this.signalEventHandlers.delete(wrapper);
    };
  }
  private syncInFlight: Promise<boolean> | null = null;

  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pollTimer: number | null = null;
  private cloudPresenceTimer: number | null = null;
  private cloudHeartbeatTimer: number | null = null;
  private reconnectAttempt = 0;

  private friendIds = new Set<string>();
  private disposed = false;

  // Tri-layer state: local device + live Express state + permanent Firestore cloud state
  private localFriends: SocialPlayerProfile[] = [];
  private localIncoming: FriendRequestEntry[] = [];
  private localOutgoing: OutgoingFriendRequestEntry[] = [];
  private serverFriends: SocialPlayerProfile[] = [];
  private serverIncoming: FriendRequestEntry[] = [];
  private serverOutgoing: OutgoingFriendRequestEntry[] = [];
  private serverInvites: LobbyInviteEntry[] = [];
  private roomSignalSender: ((targetSocialId: string, kind: 'request' | 'accept', myName: string) => boolean) | null = null;

  private cloudAuthReady = false;
  private cloudUser: CloudAuthUser | null = null;
  private cloudAccountInitializedUid: string | null = null;
  private cloudInitPromise: Promise<void> | null = null;
  private cloudSynced = false;
  private cloudFriends: CloudFriendRecord[] = [];
  private cloudIncoming: CloudIncomingRequestRecord[] = [];
  private cloudOutgoing: CloudOutgoingRequestRecord[] = [];
  private cloudInvites: CloudLobbyInviteRecord[] = [];
  private cloudProfileCache = new Map<string, CloudPublicProfile>();
  private lastPresenceFetchAt = 0;
  private activeCloudInviteIds = new Set<string>();
  private mirroredServerIds = new Set<string>();
  private unsubCloudAuth: (() => void) | null = null;
  private unsubCloudData: (() => void) | null = null;
  private unsubCloudInvites: (() => void) | null = null;

  private signalEventHandlers = new Set<(evt: Record<string, unknown>) => void>();
  private serverAccount: ServerEmailAccountState | null = null;

  private onNetworkChange?: (browserOnline: boolean, serverSynced: boolean) => void;
  private onServerAccountChange?: (account: ServerEmailAccountState | null) => void;
  private onCloudAuthChange?: (state: {
    authReady: boolean;
    user: CloudAuthUser | null;
    cloudSynced: boolean;
  }) => void;
  private onCloudError?: (message: string) => void;
  private onCloudNumericIdResolved?: (cloudNumericId: string) => void;
  private onFriendsChange?: (friends: SocialPlayerProfile[]) => void;
  private onRequestsChange?: (requests: FriendRequestEntry[]) => void;
  private onOutgoingChange?: (outgoing: OutgoingFriendRequestEntry[]) => void;
  private onInvitesChange?: (invites: LobbyInviteEntry[]) => void;
  private onQuickMatchInvite?: (invite: LobbyInviteEntry) => void;

  private handleOnlineEvt = () => {
    this.browserOnline = true;
    this.onNetworkChange?.(this.browserOnline, this.serverSynced);
    if (this.myId && !this.disposed) {
      this.connectSocket();
      void this.syncOwnProfile(true).then(() => {
        if (!this.disposed) void this.refreshState();
      });
      if (this.cloudUser && this.cloudSynced) {
        void this.pushCloudPresenceHeartbeat(false);
        void this.refreshCloudFriendPresence(true);
      }
    }
  };

  private handleOfflineEvt = () => {
    this.browserOnline = false;
    this.serverSynced = false;
    this.onNetworkChange?.(this.browserOnline, false);
  };

  private handlePageHide = () => {
    if (this.cloudUser && this.cloudSynced && this.myId) {
      void updateCloudPublicCard({
        uid: this.cloudUser.uid,
        numericId: this.myId,
        name: this.myName,
        statusText: 'غير متصل',
        online: false,
      }).catch(() => {
        // best-effort presence update on unload
      });
    }
  };

  start(opts: {
    myId: string;
    myName: string;
    myCustom: CarCustomization;
    onNetworkChange?: (browserOnline: boolean, synced: boolean) => void;
    onServerAccountChange?: (account: ServerEmailAccountState | null) => void;
    onCloudAuthChange?: (state: {
      authReady: boolean;
      user: CloudAuthUser | null;
      cloudSynced: boolean;
    }) => void;
    onCloudError?: (message: string) => void;
    onCloudNumericIdResolved?: (cloudNumericId: string) => void;
    onFriendsChange?: (friends: SocialPlayerProfile[]) => void;
    onRequestsChange?: (requests: FriendRequestEntry[]) => void;
    onOutgoingChange?: (outgoing: OutgoingFriendRequestEntry[]) => void;
    onInvitesChange?: (invites: LobbyInviteEntry[]) => void;
    onQuickMatchInvite?: (invite: LobbyInviteEntry) => void;
  }) {
    this.stop();
    this.disposed = false;
    this.myId = normalizeNumericPlayerId(opts.myId) || opts.myId;
    this.myName = String(opts.myName || 'لاعب').trim().slice(0, 20) || 'لاعب';
    this.myCustom = { ...opts.myCustom };
    this.browserOnline = safeOnline();
    this.sessionToken = null;
    this.serverAccount = null;
    this.onNetworkChange = opts.onNetworkChange;
    this.onServerAccountChange = opts.onServerAccountChange;
    this.onCloudAuthChange = opts.onCloudAuthChange;
    this.onCloudError = opts.onCloudError;
    this.onCloudNumericIdResolved = opts.onCloudNumericIdResolved;
    this.onFriendsChange = opts.onFriendsChange;
    this.onRequestsChange = opts.onRequestsChange;
    this.onOutgoingChange = opts.onOutgoingChange;
    this.onInvitesChange = opts.onInvitesChange;
    this.onQuickMatchInvite = opts.onQuickMatchInvite;
    this.loadLocalSnapshot();
    this.emitMergedState();

    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnlineEvt);
      window.addEventListener('offline', this.handleOfflineEvt);
      window.addEventListener('pagehide', this.handlePageHide);
      this.pollTimer = window.setInterval(() => {
        if (!this.disposed && safeOnline() && this.myId) {
          void this.refreshState();
        }
      }, 5_000);
      this.cloudHeartbeatTimer = window.setInterval(() => {
        if (!this.disposed && safeOnline() && this.cloudUser && this.cloudSynced && this.myId) {
          void this.pushCloudPresenceHeartbeat(true);
          void this.refreshCloudFriendPresence(false);
        }
      }, 45_000);
    }

    // Subscribe to Firebase Auth & permanent Realtime Database Cloud Friends
    this.unsubCloudAuth = subscribeToCloudAuth(({ authReady, user }) => {
      if (this.disposed) return;
      this.cloudAuthReady = authReady;
      this.cloudUser = user;
      if (!user) {
        this.unsubCloudData?.();
        this.unsubCloudData = null;
        this.unsubCloudInvites?.();
        this.unsubCloudInvites = null;
        this.cloudAccountInitializedUid = null;
        this.cloudInitPromise = null;
        this.cloudSynced = false;
        this.cloudFriends = [];
        this.cloudIncoming = [];
        this.cloudOutgoing = [];
        this.cloudInvites = [];
        this.cloudProfileCache.clear();
        this.activeCloudInviteIds.clear();
        this.mirroredServerIds.clear();
        this.onCloudAuthChange?.({ authReady, user: null, cloudSynced: false });
        this.onNetworkChange?.(safeOnline(), this.serverSynced);
        this.emitMergedState();
        return;
      }

      this.onCloudAuthChange?.({ authReady, user, cloudSynced: this.cloudSynced });
      this.cloudInitPromise = this.activateCloudFriendsForUser(user);
    });

    this.onNetworkChange?.(this.browserOnline, this.serverSynced);

    if (safeOnline()) {
      this.connectSocket();
      void this.syncOwnProfile(true).then((ok) => {
        if (ok && !this.disposed) {
          void this.refreshState();
        }
      });
    }
  }

  private async pushCloudPresenceHeartbeat(forceHeartbeat: boolean): Promise<void> {
    if (this.disposed || !this.cloudUser || !this.cloudSynced || !this.myId) return;
    try {
      await updateCloudPublicCard({
        uid: this.cloudUser.uid,
        numericId: this.myId,
        name: this.myName,
        statusText: this.myStatusText,
        online: true,
        forceHeartbeat,
      });
    } catch {
      // ignore transient heartbeat issues
    }
  }

  async refreshCloudFriendPresence(force = false): Promise<void> {
    if (this.disposed || !this.cloudUser || !this.cloudSynced || this.cloudFriends.length === 0) {
      return;
    }
    const now = Date.now();
    if (!force && now - this.lastPresenceFetchAt < 20_000) return;
    this.lastPresenceFetchAt = now;
    try {
      const ids = this.cloudFriends.map((f) => f.friendNumericId);
      const profiles = await fetchCloudPublicProfiles(ids);
      if (this.disposed) return;
      for (const [id, card] of profiles.entries()) {
        this.cloudProfileCache.set(id, card);
      }
      this.emitMergedState();
    } catch {
      // ignore presence fetch failures
    }
  }

  private async activateCloudFriendsForUser(user: CloudAuthUser): Promise<void> {
    if (this.disposed || this.cloudAccountInitializedUid === user.uid) return;
    this.cloudAccountInitializedUid = user.uid;

    try {
      const resolvedId = await ensureCloudUserAccount({
        user,
        preferredNumericId: this.myId,
        displayName: this.myName,
        statusText: this.myStatusText,
      });
      if (this.disposed || this.cloudUser?.uid !== user.uid) return;

      if (resolvedId && resolvedId !== this.myId) {
        setPersistedNumericPlayerId(resolvedId);
        this.myId = resolvedId;
        this.onCloudNumericIdResolved?.(resolvedId);
        this.sessionToken = null;
        if (safeOnline()) {
          this.reRegisterSocialSocket();
          void this.syncOwnProfile(true).then(() => {
            if (!this.disposed) void this.refreshState();
          });
        }
      }

      const handleListenerErr = (err: unknown) => {
        if (this.disposed || !safeOnline()) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('Quota exceeded')) {
          this.onCloudError?.('تم بلوغ الحد اليومي المجاني لقاعدة البيانات السحابية — ستتجدد الحصة غداً.');
        }
      };

      this.unsubCloudData?.();
      this.unsubCloudData = subscribeToCloudFriendsData({
        uid: user.uid,
        onFriends: (list) => {
          if (this.disposed) return;
          this.cloudFriends = list;
          this.cloudSynced = true;
          this.onCloudAuthChange?.({ authReady: this.cloudAuthReady, user, cloudSynced: true });
          this.emitMergedState();
          this.mirrorServerFriendsToCloud(user.uid);
          void this.refreshCloudFriendPresence(false);
        },
        onIncomingRequests: (reqs) => {
          if (this.disposed) return;
          this.cloudIncoming = reqs;
          this.emitMergedState();
        },
        onOutgoingRequests: (reqs) => {
          if (this.disposed) return;
          this.cloudOutgoing = reqs;
          this.emitMergedState();
        },
        onAcceptedOutgoing: async (accepted) => {
          if (this.disposed) return;
          await saveCloudFriend({
            ownerUid: user.uid,
            friendNumericId: accepted.toNumericId,
            friendUid: accepted.toUid,
            friendName: accepted.toName,
            statusText: 'صديق سحابي',
          });
        },
        onError: handleListenerErr,
      });

      this.unsubCloudInvites?.();
      this.unsubCloudInvites = subscribeToIncomingCloudLobbyInvites({
        uid: user.uid,
        onInvites: (invs) => {
          if (this.disposed) return;
          const regularInvites: CloudLobbyInviteRecord[] = [];
          for (const inv of invs) {
            this.activeCloudInviteIds.add(inv.inviteId);
            if (inv.inviteId.startsWith('qm_') || inv.roomName.startsWith('__QM__|')) {
              this.onQuickMatchInvite?.({
                inviteId: inv.inviteId,
                fromId: inv.fromNumericId,
                fromName: inv.fromName,
                fromCustom: {
                  model: 'octane',
                  bodyColor: '#0b57c4',
                  accentColor: '#38bdf8',
                  boostColor: 'fire',
                  wheelFinish: 'alloy',
                },
                roomConfig: {
                  name: inv.roomName,
                  mapTheme: inv.mapTheme,
                  arenaLayout: inv.arenaLayout,
                  durationSec: inv.durationSec,
                  matchSize: inv.matchSize,
                  botFill: inv.botFill,
                },
                offerSdp: inv.offerSdp,
                status: inv.status,
                createdAt: inv.createdAtMs,
                isCloudInvite: true,
              });
            } else {
              regularInvites.push(inv);
            }
          }
          this.cloudInvites = regularInvites;
          this.emitMergedState();
        },
        onError: handleListenerErr,
      });

      this.cloudSynced = true;
      this.onCloudAuthChange?.({ authReady: this.cloudAuthReady, user, cloudSynced: true });
    } catch (err) {
      this.cloudAccountInitializedUid = null;
      this.cloudSynced = false;
      this.onCloudAuthChange?.({ authReady: this.cloudAuthReady, user, cloudSynced: false });
      if (safeOnline()) {
        const msg = err instanceof Error ? err.message : String(err || '');
        if (msg.includes('Quota exceeded')) {
          this.onCloudError?.('تم بلوغ الحد اليومي المجاني لقاعدة البيانات السحابية — حاول لاحقاً.');
        } else {
          this.onCloudError?.('تعذر إتمام مزامنة حساب Google مع الخادم — تحقق من الاتصال وحاول مجدداً.');
        }
      }
    }
  }

  private mirrorServerFriendsToCloud(ownerUid: string) {
    if (this.disposed || !this.cloudSynced || this.cloudUser?.uid !== ownerUid) return;
    const cloudMap = new Set(this.cloudFriends.map((f) => f.friendNumericId));
    for (const sf of this.serverFriends) {
      if (!sf?.id || sf.id === this.myId) continue;
      if (cloudMap.has(sf.id) || this.mirroredServerIds.has(sf.id)) continue;
      this.mirroredServerIds.add(sf.id);
      void saveCloudFriend({
        ownerUid,
        friendNumericId: sf.id,
        friendName: sf.name,
        statusText: sf.statusText || 'صديق محفوظ',
      }).catch(() => {
        this.mirroredServerIds.delete(sf.id);
      });
    }
  }

  private loadLocalSnapshot() {
    this.localFriends = [];
    this.localIncoming = [];
    this.localOutgoing = [];
    if (typeof window === 'undefined' || !this.myId) return;
    try {
      const raw = window.localStorage.getItem(localSocialStorageKey(this.myId));
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<LocalSocialSnapshot>;
      if (Array.isArray(parsed.friends)) {
        this.localFriends = parsed.friends.filter(
          (f): f is SocialPlayerProfile =>
            Boolean(f && typeof f.id === 'string' && /^[1-9]\d{5}$/.test(f.id) && f.id !== this.myId)
        );
      }
      if (Array.isArray(parsed.incoming)) {
        this.localIncoming = parsed.incoming.filter(
          (r): r is FriendRequestEntry =>
            Boolean(r && typeof r.fromId === 'string' && /^[1-9]\d{5}$/.test(r.fromId) && r.fromId !== this.myId)
        );
      }
      if (Array.isArray(parsed.outgoing)) {
        this.localOutgoing = parsed.outgoing.filter(
          (o): o is OutgoingFriendRequestEntry =>
            Boolean(o && typeof o.toId === 'string' && /^[1-9]\d{5}$/.test(o.toId) && o.toId !== this.myId)
        );
      }
    } catch {
      // ignore corrupted local snapshot
    }
  }

  private saveLocalSnapshot() {
    if (typeof window === 'undefined' || !this.myId) return;
    try {
      const snap: LocalSocialSnapshot = {
        friends: this.localFriends.slice(0, 60),
        incoming: this.localIncoming.slice(0, 40),
        outgoing: this.localOutgoing.slice(0, 40),
      };
      window.localStorage.setItem(localSocialStorageKey(this.myId), JSON.stringify(snap));
    } catch {
      // ignore quota errors
    }
  }

  private upsertLocalFriend(entry: SocialPlayerProfile) {
    if (!entry.id || entry.id === this.myId) return;
    this.localIncoming = this.localIncoming.filter((r) => r.fromId !== entry.id);
    this.localOutgoing = this.localOutgoing.filter((o) => o.toId !== entry.id);
    const idx = this.localFriends.findIndex((f) => f.id === entry.id);
    if (idx >= 0) {
      this.localFriends[idx] = { ...this.localFriends[idx], ...entry };
    } else {
      this.localFriends.unshift(entry);
    }
    this.saveLocalSnapshot();
  }

  private upsertLocalIncoming(entry: FriendRequestEntry) {
    if (!entry.fromId || entry.fromId === this.myId || this.friendIds.has(entry.fromId)) return;
    const idx = this.localIncoming.findIndex((r) => r.fromId === entry.fromId);
    if (idx >= 0) {
      this.localIncoming[idx] = { ...this.localIncoming[idx], ...entry };
    } else {
      this.localIncoming.unshift(entry);
    }
    this.saveLocalSnapshot();
  }

  private upsertLocalOutgoing(entry: OutgoingFriendRequestEntry) {
    if (!entry.toId || entry.toId === this.myId || this.friendIds.has(entry.toId)) return;
    const idx = this.localOutgoing.findIndex((o) => o.toId === entry.toId);
    if (idx >= 0) {
      this.localOutgoing[idx] = { ...this.localOutgoing[idx], ...entry };
    } else {
      this.localOutgoing.unshift(entry);
    }
    this.saveLocalSnapshot();
  }

  private removeLocalEntriesFor(id: string, kind: 'friend' | 'incoming' | 'outgoing' | 'all') {
    if (kind === 'friend' || kind === 'all') {
      this.localFriends = this.localFriends.filter((f) => f.id !== id);
    }
    if (kind === 'incoming' || kind === 'all') {
      this.localIncoming = this.localIncoming.filter((r) => r.fromId !== id);
    }
    if (kind === 'outgoing' || kind === 'all') {
      this.localOutgoing = this.localOutgoing.filter((o) => o.toId !== id);
    }
    this.saveLocalSnapshot();
  }

  private emitMergedState() {
    if (this.disposed) return;

    const now = Date.now();
    const friendMap = new Map<string, SocialPlayerProfile>();
    for (const lf of this.localFriends) {
      if (lf?.id && lf.id !== this.myId) {
        friendMap.set(lf.id, {
          ...lf,
          online: false,
          statusText: lf.statusText || 'صديق محفوظ',
        });
      }
    }
    for (const cf of this.cloudFriends) {
      const card = this.cloudProfileCache.get(cf.friendNumericId);
      const isCloudOnline = Boolean(
        card && card.online && now - card.updatedAtMs < CLOUD_ONLINE_TTL_MS
      );
      friendMap.set(cf.friendNumericId, {
        id: cf.friendNumericId,
        name: card?.name || cf.friendName,
        online: isCloudOnline,
        statusText: isCloudOnline
          ? card?.statusText || 'في اللوبي'
          : cf.statusText || 'محفوظ سحابياً',
        lastSeen: card?.updatedAtMs || cf.updatedAtMs,
        cloudUid: cf.friendUid || card?.ownerUid,
      });
    }
    for (const sf of this.serverFriends) {
      if (!sf?.id) continue;
      const existing = friendMap.get(sf.id);
      const mergedOnline = Boolean(sf.online || existing?.online);
      friendMap.set(sf.id, {
        ...(existing ?? {}),
        ...sf,
        name: sf.name || existing?.name || 'لاعب',
        online: mergedOnline,
        statusText: sf.online
          ? sf.statusText || 'في اللوبي'
          : existing?.online
            ? existing.statusText
            : existing?.statusText || sf.statusText || 'غير متصل',
        cloudUid: existing?.cloudUid,
      });
    }

    const mergedFriends = Array.from(friendMap.values()).sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      return b.lastSeen - a.lastSeen;
    });

    const nextIds = new Set<string>();
    for (const f of mergedFriends) {
      if (f.id) nextIds.add(f.id);
    }
    this.friendIds = nextIds;

    // Merge incoming requests (keyed by fromId)
    const reqMap = new Map<string, FriendRequestEntry>();
    for (const lr of this.localIncoming) {
      if (lr?.fromId && !this.friendIds.has(lr.fromId)) {
        reqMap.set(lr.fromId, lr);
      }
    }
    for (const cr of this.cloudIncoming) {
      if (!this.friendIds.has(cr.fromNumericId)) {
        reqMap.set(cr.fromNumericId, {
          fromId: cr.fromNumericId,
          fromName: cr.fromName,
          createdAt: cr.createdAtMs,
        });
      }
    }
    for (const sr of this.serverIncoming) {
      if (sr?.fromId && !this.friendIds.has(sr.fromId)) {
        reqMap.set(sr.fromId, sr);
      }
    }

    // Merge outgoing requests (keyed by toId)
    const outMap = new Map<string, OutgoingFriendRequestEntry>();
    for (const lo of this.localOutgoing) {
      if (lo?.toId && !this.friendIds.has(lo.toId)) {
        outMap.set(lo.toId, lo);
      }
    }
    for (const co of this.cloudOutgoing) {
      if (!this.friendIds.has(co.toNumericId)) {
        outMap.set(co.toNumericId, {
          toId: co.toNumericId,
          toName: co.toName,
          createdAt: co.createdAtMs,
        });
      }
    }
    for (const so of this.serverOutgoing) {
      if (so?.toId && !this.friendIds.has(so.toId)) {
        outMap.set(so.toId, so);
      }
    }

    // Merge incoming lobby invites (Express WS + Firestore cloud invites)
    const inviteMap = new Map<string, LobbyInviteEntry>();
    for (const ci of this.cloudInvites) {
      inviteMap.set(ci.inviteId, {
        inviteId: ci.inviteId,
        fromId: ci.fromNumericId,
        fromName: ci.fromName,
        fromCustom: { ...DEFAULT_INVITE_CUSTOM },
        roomConfig: {
          name: ci.roomName,
          mapTheme: ci.mapTheme,
          arenaLayout: ci.arenaLayout,
          durationSec: ci.durationSec,
          matchSize: ci.matchSize,
          botFill: ci.botFill,
        },
        offerSdp: ci.offerSdp,
        status: ci.status,
        createdAt: ci.createdAtMs,
        isCloudInvite: true,
      });
    }
    for (const si of this.serverInvites) {
      if (si?.inviteId) {
        inviteMap.set(si.inviteId, si);
      }
    }
    const mergedInvites = Array.from(inviteMap.values()).sort((a, b) => b.createdAt - a.createdAt);

    this.onFriendsChange?.(mergedFriends);
    this.onRequestsChange?.(Array.from(reqMap.values()));
    this.onOutgoingChange?.(Array.from(outMap.values()));
    this.onInvitesChange?.(mergedInvites);
  }

  isFriendOnlineOnSameServer(friendId: string): boolean {
    return this.serverFriends.some((sf) => sf.id === friendId && sf.online);
  }

  async signInCloudAccount(): Promise<GoogleSignInResult> {
    return signInWithGoogleForFriends();
  }

  async signOutCloudAccount(): Promise<void> {
    if (this.cloudUser && this.cloudSynced && this.myId) {
      await updateCloudPublicCard({
        uid: this.cloudUser.uid,
        numericId: this.myId,
        name: this.myName,
        statusText: 'غير متصل',
        online: false,
      }).catch(() => {
        // ignore signout presence cleanup error
      });
    }
    await signOutFromCloudFriends();
    this.sessionToken = null;
    this.serverAccount = null;
    this.onServerAccountChange?.(null);
    this.serverFriends = [];
    this.serverIncoming = [];
    this.serverOutgoing = [];
    this.serverInvites = [];
    this.localFriends = [];
    this.localIncoming = [];
    this.localOutgoing = [];
    this.friendIds.clear();
  }

  getServerAccount(): ServerEmailAccountState | null {
    return this.serverAccount;
  }

  async linkEmailAccount(params: {
    email: string;
    password: string;
    code?: string;
  }): Promise<LinkEmailAccountResult> {
    if (!safeOnline()) {
      return { ok: false, message: 'يلزم اتصال بالإنترنت لربط أو استرجاع الحساب.' };
    }
    const base = await resolveGameServerBaseUrl(!this.serverSynced);
    const { status, data } = await fetchJsonWithStatus<{
      ok?: boolean;
      requiresOtp?: boolean;
      recovered?: boolean;
      verified?: boolean;
      id?: string;
      email?: string;
      friendsCount?: number;
      cloudSavePayload?: string | null;
      cloudSaveUpdatedAt?: number | null;
      sessionToken?: string;
      message?: string;
    }>(
      buildApiUrl('/api/social/link-email', base),
      {
        method: 'POST',
        body: JSON.stringify({
          id: this.myId,
          name: this.myName,
          email: params.email.trim().toLowerCase(),
          password: params.password,
          ...(params.code ? { code: params.code.trim() } : {}),
        }),
      },
      this.sessionToken
    );

    if (status === 0 || !data) {
      return { ok: false, message: 'تعذر الوصول إلى سيرفر اللعب — تحقق من الإنترنت وحاول مجدداً.' };
    }
    if (!data.ok) {
      return { ok: false, message: data.message || 'تعذر ربط البريد الإلكتروني.' };
    }
    if (data.requiresOtp) {
      return {
        ok: true,
        requiresOtp: true,
        email: data.email || params.email.trim().toLowerCase(),
        message: data.message || 'تم إرسال رمز التحقق إلى بريدك الإلكتروني.',
      };
    }

    if (typeof data.sessionToken === 'string' && data.sessionToken) {
      this.sessionToken = data.sessionToken;
    }
    this.serverSynced = true;
    this.onNetworkChange?.(safeOnline(), true);

    const linkedEmail = data.email || params.email.trim().toLowerCase();
    const updatedAcct: ServerEmailAccountState = {
      linkedEmail,
      verified: Boolean(data.verified),
      cloudSaveUpdatedAt: typeof data.cloudSaveUpdatedAt === 'number' ? data.cloudSaveUpdatedAt : null,
    };
    this.serverAccount = updatedAcct;
    this.onServerAccountChange?.(updatedAcct);

    if (data.id && data.id !== this.myId) {
      setPersistedNumericPlayerId(data.id);
      this.myId = data.id;
      this.onCloudNumericIdResolved?.(data.id);
      this.loadLocalSnapshot();
      this.reRegisterSocialSocket();
    }
    void this.refreshState();

    return {
      ok: true,
      recovered: Boolean(data.recovered),
      verified: Boolean(data.verified),
      id: data.id || this.myId,
      email: linkedEmail,
      friendsCount: data.friendsCount,
      cloudSavePayload: data.cloudSavePayload ?? null,
      cloudSaveUpdatedAt: typeof data.cloudSaveUpdatedAt === 'number' ? data.cloudSaveUpdatedAt : null,
      message: data.message || 'تم ربط البريد وحفظ الحساب بنجاح!',
    };
  }

  async saveServerCloudProgression(
    payloadJson: string,
    meta?: { name?: string; level?: number; mmr?: number; wins?: number; losses?: number }
  ): Promise<{ ok: boolean; updatedAtMs?: number }> {
    if (!safeOnline() || !this.myId || !this.serverAccount?.linkedEmail) {
      return { ok: false };
    }
    const { data } = await this.authedFetch<{ ok?: boolean; updatedAtMs?: number }>('/api/social/cloud-save', {
      method: 'POST',
      body: JSON.stringify({
        payloadJson,
        ...(meta ?? {}),
      }),
    });
    if (data?.ok) {
      const updatedAt = typeof data.updatedAtMs === 'number' ? data.updatedAtMs : Date.now();
      if (this.serverAccount) {
        this.serverAccount = { ...this.serverAccount, cloudSaveUpdatedAt: updatedAt };
        this.onServerAccountChange?.(this.serverAccount);
      }
      return { ok: true, updatedAtMs: updatedAt };
    }
    return { ok: false };
  }

  async loadServerCloudProgression(): Promise<{
    ok: boolean;
    found: boolean;
    payloadJson: string | null;
    updatedAtMs: number | null;
  }> {
    if (!safeOnline() || !this.myId || !this.serverAccount?.linkedEmail) {
      return { ok: false, found: false, payloadJson: null, updatedAtMs: null };
    }
    const { data } = await this.authedFetch<{
      ok?: boolean;
      found?: boolean;
      payloadJson?: string | null;
      updatedAtMs?: number | null;
    }>('/api/social/cloud-restore');
    if (!data?.ok) {
      return { ok: false, found: false, payloadJson: null, updatedAtMs: null };
    }
    return {
      ok: true,
      found: Boolean(data.found && data.payloadJson),
      payloadJson: data.payloadJson ?? null,
      updatedAtMs: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : null,
    };
  }

  signOutServerEmailAccount(): string {
    const buf = new Uint32Array(1);
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(buf);
    } else {
      buf[0] = Math.floor(Math.random() * 0xffffffff);
    }
    const freshGuestId = String(100000 + (buf[0] % 900000));
    setPersistedNumericPlayerId(freshGuestId);
    this.sessionToken = null;
    this.serverAccount = null;
    this.onServerAccountChange?.(null);
    this.myId = freshGuestId;
    this.onCloudNumericIdResolved?.(freshGuestId);
    return freshGuestId;
  }

  reconnectServer() {
    if (this.disposed) return;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempt = 0;
    this.sessionToken = null;
    this.serverSynced = false;
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.onNetworkChange?.(safeOnline(), false);
    if (safeOnline() && this.myId) {
      this.connectSocket();
      void this.syncOwnProfile(true).then((ok) => {
        if (ok && !this.disposed) void this.refreshState();
      });
    }
  }

  private async ensureSession(): Promise<boolean> {
    if (this.sessionToken) return true;
    return this.syncOwnProfile(true);
  }

  private async authedFetch<T>(apiPath: string, init?: RequestInit): Promise<JsonFetchResult<T>> {
    let base = await resolveGameServerBaseUrl();
    let url = buildApiUrl(apiPath, base);
    if (!this.sessionToken) {
      await this.syncOwnProfile(true);
    }
    let res = await fetchJsonWithStatus<T>(url, init, this.sessionToken);
    if (res.status === 0 && !this.disposed) {
      base = await resolveGameServerBaseUrl(true);
      url = buildApiUrl(apiPath, base);
      res = await fetchJsonWithStatus<T>(url, init, this.sessionToken);
    }
    if (res.status === 401 && !this.disposed) {
      this.sessionToken = null;
      const reauthed = await this.syncOwnProfile(true);
      if (reauthed) {
        res = await fetchJsonWithStatus<T>(url, init, this.sessionToken);
      }
    }
    return res;
  }

  private reRegisterSocialSocket() {
    if (this.disposed || !safeOnline() || !this.myId) return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify({ type: 'social_register', playerId: this.myId }));
        return;
      } catch {
        // Fall through to reconnect
      }
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      // onopen reads this.myId dynamically when it fires
      return;
    }
    this.connectSocket();
  }

  private connectSocket() {
    if (this.disposed || !safeOnline() || !this.myId) return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    void resolveGameServerBaseUrl(!this.serverSynced).then((base) => {
      if (this.disposed || !safeOnline() || !this.myId) return;
      if (
        this.ws &&
        (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }
      const url = buildWsUrl(base);
      if (!url || typeof WebSocket === 'undefined') return;

      try {
        const ws = new WebSocket(url);
        this.ws = ws;
        ws.onopen = () => {
          if (this.disposed || this.ws !== ws) {
            try { ws.close(); } catch { /* ignore */ }
            return;
          }
          this.reconnectAttempt = 0;
          this.serverSynced = true;
          this.onNetworkChange?.(safeOnline(), true);
          try {
            ws.send(JSON.stringify({ type: 'social_register', playerId: this.myId }));
          } catch {
            // Ignore send failure
          }
          if (!this.sessionToken) {
            void this.syncOwnProfile(true).then((ok) => {
              if (ok && !this.disposed) void this.refreshState();
            });
          }
        };

        ws.onmessage = (ev) => {
          if (this.disposed) return;
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          } catch {
            return;
          }
          if (msg.type === 'social_event') {
            if (msg.kind === 'state_dirty') {
              void this.refreshState();
            } else if (msg.kind === 'friend_declined') {
              const byId = String(msg.byId || '');
              if (byId) {
                this.removeLocalEntriesFor(byId, 'outgoing');
                this.emitMergedState();
              }
              void this.refreshState();
            } else {
              for (const handler of this.signalEventHandlers) {
                handler(msg);
              }
            }
          }
        };

        ws.onclose = () => {
          if (this.ws === ws) {
            this.ws = null;
          }
          if (!this.disposed && safeOnline()) {
            this.scheduleReconnect();
          }
        };

        ws.onerror = () => {
          // Close handler handles reconnect
        };
      } catch {
        this.scheduleReconnect();
      }
    });
  }

  private scheduleReconnect() {
    if (this.disposed || this.reconnectTimer !== null || typeof window === 'undefined') return;
    const delay = Math.min(10_000, 1200 * Math.pow(1.6, Math.min(4, this.reconnectAttempt)));
    this.reconnectAttempt += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.disposed && safeOnline()) {
        this.connectSocket();
      }
    }, delay);
  }

  async refreshState() {
    if (this.disposed || !this.myId || !safeOnline()) return;
    if (this.cloudUser && this.cloudSynced) {
      void this.refreshCloudFriendPresence(false);
    }
    const { data } = await this.authedFetch<{
      ok?: boolean;
      friends?: SocialPlayerProfile[];
      requests?: FriendRequestEntry[];
      outgoingRequests?: OutgoingFriendRequestEntry[];
      invites?: LobbyInviteEntry[];
    }>(`/api/social/state/${encodeURIComponent(this.myId)}`);
    if (!data?.ok || this.disposed) return;

    this.serverSynced = true;
    this.onNetworkChange?.(safeOnline(), true);

    this.serverFriends = Array.isArray(data.friends) ? data.friends : [];
    this.serverIncoming = Array.isArray(data.requests) ? data.requests : [];
    this.serverOutgoing = Array.isArray(data.outgoingRequests) ? data.outgoingRequests : [];
    this.serverInvites = Array.isArray(data.invites) ? data.invites : [];

    // Prune resolved local outgoing requests once authoritative server state confirms they are no longer pending
    const serverOutSet = new Set(this.serverOutgoing.map((o) => o.toId));
    const cloudOutSet = new Set(this.cloudOutgoing.map((o) => o.toNumericId));
    const nowMs = Date.now();
    const nextLocalOut = this.localOutgoing.filter(
      (lo) =>
        serverOutSet.has(lo.toId) ||
        cloudOutSet.has(lo.toId) ||
        nowMs - (lo.createdAt || 0) < 4000
    );
    if (nextLocalOut.length !== this.localOutgoing.length) {
      this.localOutgoing = nextLocalOut;
      this.saveLocalSnapshot();
    }

    this.emitMergedState();
    if (this.cloudUser && this.cloudSynced) {
      this.mirrorServerFriendsToCloud(this.cloudUser.uid);
    }
  }

  async syncOwnProfile(onlineNow = safeOnline()): Promise<boolean> {
    if (!this.myId || !safeOnline()) return false;
    if (this.syncInFlight) return this.syncInFlight;
    this.syncInFlight = (async () => {
      const base = await resolveGameServerBaseUrl(!this.serverSynced);
      const { data } = await fetchJsonWithStatus<{
        ok?: boolean;
        sessionToken?: string;
        linkedEmail?: string;
        linkedEmailVerified?: boolean;
        cloudSaveUpdatedAt?: number | null;
      }>(
        buildApiUrl('/api/social/profile', base),
        {
          method: 'POST',
          body: JSON.stringify({
            id: this.myId,
            name: this.myName,
            online: onlineNow,
            statusText: onlineNow ? this.myStatusText : 'غير متصل',
            custom: this.myCustom ?? undefined,
          }),
        },
        this.sessionToken
      );
      if (data?.ok && !this.disposed) {
        if (typeof data.sessionToken === 'string' && data.sessionToken) {
          this.sessionToken = data.sessionToken;
        }
        const nextEmail = typeof data.linkedEmail === 'string' ? data.linkedEmail.trim() : '';
        const nextServerAccount: ServerEmailAccountState | null = nextEmail
          ? {
              linkedEmail: nextEmail,
              verified: Boolean(data.linkedEmailVerified),
              cloudSaveUpdatedAt:
                typeof data.cloudSaveUpdatedAt === 'number' ? data.cloudSaveUpdatedAt : null,
            }
          : null;
        if (
          this.serverAccount?.linkedEmail !== nextServerAccount?.linkedEmail ||
          this.serverAccount?.verified !== nextServerAccount?.verified ||
          this.serverAccount?.cloudSaveUpdatedAt !== nextServerAccount?.cloudSaveUpdatedAt
        ) {
          this.serverAccount = nextServerAccount;
          this.onServerAccountChange?.(nextServerAccount);
        }
        this.serverSynced = true;
        this.onNetworkChange?.(safeOnline(), true);
        return true;
      }
      if (!this.disposed) {
        this.serverSynced = false;
        this.onNetworkChange?.(safeOnline(), false);
      }
      return false;
    })().finally(() => {
      this.syncInFlight = null;
    });
    return this.syncInFlight;
  }

  updateMyState(patch: { name?: string; custom?: CarCustomization; statusText?: string }) {
    if (patch.name !== undefined) {
      this.myName = String(patch.name || 'لاعب').trim().slice(0, 20) || 'لاعب';
    }
    if (patch.custom !== undefined) {
      this.myCustom = { ...patch.custom };
    }
    if (patch.statusText !== undefined) {
      this.myStatusText = patch.statusText;
    }
    if (safeOnline()) {
      void this.syncOwnProfile(true);
      if (this.cloudUser && this.cloudSynced && typeof window !== 'undefined') {
        if (this.cloudPresenceTimer !== null) {
          window.clearTimeout(this.cloudPresenceTimer);
        }
        const uid = this.cloudUser.uid;
        const nid = this.myId;
        const name = this.myName;
        const statusText = this.myStatusText;
        this.cloudPresenceTimer = window.setTimeout(() => {
          this.cloudPresenceTimer = null;
          if (!this.disposed && this.cloudUser?.uid === uid) {
            void updateCloudPublicCard({
              uid,
              numericId: nid,
              name,
              statusText,
              online: true,
            }).catch(() => {
              // ignore quota or transient update warning
            });
          }
        }, 2000);
      }
    }
  }

  async findPlayerById(rawId: string): Promise<SocialPlayerProfile | null> {
    if (!safeOnline()) return null;
    const targetId = normalizeNumericPlayerId(rawId);
    if (targetId.length !== 6) return null;

    if (this.cloudUser && this.cloudSynced) {
      const card = await lookupCloudPlayerByNumericId(targetId).catch(() => null);
      if (card) {
        return {
          id: card.numericId,
          name: card.name,
          online: card.online && Date.now() - card.updatedAtMs < CLOUD_ONLINE_TTL_MS,
          statusText: card.statusText || 'محفوظ سحابياً',
          lastSeen: card.updatedAtMs,
          cloudUid: card.ownerUid,
        };
      }
    }

    const base = await resolveGameServerBaseUrl(!this.serverSynced);
    const { data } = await fetchJsonWithStatus<{ ok?: boolean; player?: SocialPlayerProfile }>(
      buildApiUrl(`/api/social/player/${encodeURIComponent(targetId)}`, base)
    );
    if (data?.ok && data.player) return data.player;
    return null;
  }

  setRoomSignalSender(
    sender: ((targetSocialId: string, kind: 'request' | 'accept', myName: string) => boolean) | null
  ) {
    this.roomSignalSender = sender;
  }

  async fetchOnlineServerPlayers(): Promise<OnlineServerPlayer[]> {
    if (!safeOnline() || !this.myId) return [];
    const base = await resolveGameServerBaseUrl(!this.serverSynced);
    const { data } = await fetchJsonWithStatus<{ ok?: boolean; players?: OnlineServerPlayer[] }>(
      buildApiUrl(`/api/social/online?excludeId=${encodeURIComponent(this.myId)}`, base)
    );
    if (!data?.ok || !Array.isArray(data.players)) return [];
    return data.players.filter((p) => p?.id && p.id !== this.myId);
  }

  receiveRoomFriendSignal(signal: RoomFriendSignal): {
    kind: 'request' | 'accept';
    fromId: string;
    fromName: string;
  } | null {
    const cleanId = normalizeNumericPlayerId(signal.fromSocialId);
    if (!/^[1-9]\d{5}$/.test(cleanId) || cleanId === this.myId) return null;
    const cleanName = String(signal.fromName || `لاعب ${cleanId}`).trim().slice(0, 20) || `لاعب ${cleanId}`;

    if (signal.kind === 'accept' || this.localOutgoing.some((o) => o.toId === cleanId)) {
      this.upsertLocalFriend({
        id: cleanId,
        name: cleanName,
        online: true,
        statusText: 'صديق في الغرفة',
        lastSeen: Date.now(),
      });
      this.emitMergedState();
      if (this.cloudUser && this.cloudSynced) {
        void saveCloudFriend({
          ownerUid: this.cloudUser.uid,
          friendNumericId: cleanId,
          friendName: cleanName,
          statusText: 'صديق محفوظ',
        }).catch(() => {});
      }
      if (safeOnline()) {
        void this.authedFetch('/api/social/friend-code-sync', {
          method: 'POST',
          body: JSON.stringify({
            myId: this.myId,
            myName: this.myName,
            friendId: cleanId,
            friendName: cleanName,
            mode: 'accept',
          }),
        })
          .then((r) => {
            if (r.data && (r.data as { ok?: boolean }).ok) void this.refreshState();
          })
          .catch(() => {});
      }
      return { kind: 'accept', fromId: cleanId, fromName: cleanName };
    }

    if (this.friendIds.has(cleanId)) {
      this.roomSignalSender?.(cleanId, 'accept', this.myName);
      return null;
    }

    this.upsertLocalIncoming({
      fromId: cleanId,
      fromName: cleanName,
      createdAt: Date.now(),
    });
    this.emitMergedState();
    return { kind: 'request', fromId: cleanId, fromName: cleanName };
  }

  async sendFriendRequest(rawInput: string, targetNameHint?: string): Promise<FriendActionResult> {
    const trimmed = String(rawInput || '').trim();
    const targetId = normalizeNumericPlayerId(trimmed);
    if (targetId.length !== 6 || !/^[1-9]\d{5}$/.test(targetId)) {
      return { ok: false, message: 'أدخل رقم ID صحيح مكوّن من 6 أرقام' };
    }
    if (targetId === this.myId) {
      return { ok: false, message: 'لا يمكنك إضافة نفسك!' };
    }
    if (this.friendIds.has(targetId)) {
      return { ok: false, message: 'هذا اللاعب موجود في قائمة أصدقائك بالفعل' };
    }

    const fallbackName = String(targetNameHint || `لاعب ${targetId}`).trim().slice(0, 20) || `لاعب ${targetId}`;

    // Notify live inside the same multiplayer room immediately if sharing a room
    const sentInRoom = this.roomSignalSender?.(targetId, 'request', this.myName) ?? false;

    if (this.cloudInitPromise) {
      await this.cloudInitPromise;
    }

    // 1. Primary cross-device path via Firestore Cloud Friends (when signed into Google Firebase Auth)
    if (safeOnline() && this.cloudUser && this.cloudSynced) {
      try {
        const cloudTarget = await lookupCloudPlayerByNumericId(targetId);
        if (cloudTarget) {
          const cloudSentResult = await createCloudFriendRequest({
            fromUid: this.cloudUser.uid,
            fromNumericId: this.myId,
            fromName: this.myName,
            target: cloudTarget,
          });
          if (cloudSentResult.ok) {
            void this.authedFetch('/api/social/friend-request', {
              method: 'POST',
              body: JSON.stringify({
                fromId: this.myId,
                fromName: this.myName,
                targetId,
                targetName: cloudTarget.name || fallbackName,
              }),
            })
              .then((r) => {
                if (r.data && (r.data as { ok?: boolean }).ok) void this.refreshState();
              })
              .catch(() => {});
            return {
              ...cloudSentResult,
              targetId,
              targetName: cloudTarget.name || fallbackName,
            };
          }
          return {
            ok: false,
            targetId,
            targetName: cloudTarget.name || fallbackName,
            message: cloudSentResult.message,
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('Quota exceeded')) {
          return {
            ok: false,
            message: 'تم بلوغ الحد اليومي المجاني لقاعدة البيانات السحابية — جاري المحاولة عبر سيرفر اللعب...',
            targetId,
            targetName: fallbackName,
          };
        }
      }
    }

    // 2. Live Game Server Queue (when player is registered on server or not linked to Google)
    if (safeOnline()) {
      if (!this.serverSynced) {
        await resolveGameServerBaseUrl(true);
      }
      const sessionReady = await this.ensureSession();
      if (sessionReady) {
        let res = await this.authedFetch<{
          ok?: boolean;
          autoAccepted?: boolean;
          offlineQueued?: boolean;
          pendingQueued?: boolean;
          message?: string;
        }>('/api/social/friend-request', {
          method: 'POST',
          body: JSON.stringify({
            fromId: this.myId,
            fromName: this.myName,
            targetId,
            targetName: fallbackName,
          }),
        });
        if (res.status === 401) {
          this.sessionToken = null;
          if (await this.ensureSession()) {
            res = await this.authedFetch('/api/social/friend-request', {
              method: 'POST',
              body: JSON.stringify({
                fromId: this.myId,
                fromName: this.myName,
                targetId,
                targetName: fallbackName,
              }),
            });
          }
        }

        const { status, data } = res;
        if (data?.ok) {
          if (data.autoAccepted) {
            this.upsertLocalFriend({
              id: targetId,
              name: fallbackName,
              online: !data.offlineQueued,
              statusText: 'صديق الآن',
              lastSeen: Date.now(),
            });
          }
          this.emitMergedState();
          void this.refreshState();
          return {
            ok: true,
            targetId,
            targetName: fallbackName,
            message:
              sentInRoom && !data.autoAccepted
                ? `تم إرسال طلب الصداقة مباشرة داخل الغرفة إلى ${fallbackName}!`
                : data.message || 'تم إرسال طلب الصداقة بنجاح!',
          };
        }
        if (status > 0 && status < 500 && data?.message) {
          return {
            ok: false,
            targetId,
            targetName: fallbackName,
            message: data.message,
          };
        }
      }
    }

    if (sentInRoom) {
      this.upsertLocalOutgoing({
        toId: targetId,
        toName: fallbackName,
        createdAt: Date.now(),
      });
      this.emitMergedState();
      return {
        ok: true,
        targetId,
        targetName: fallbackName,
        message: `تم إرسال طلب الصداقة مباشرة داخل الغرفة إلى ${fallbackName}!`,
      };
    }

    return {
      ok: false,
      targetId,
      targetName: fallbackName,
      message: !safeOnline()
        ? 'أنت حالياً بدون إنترنت (Offline) — اتصل بالإنترنت أو العب محلياً عبر نقطة الاتصال (Hotspot QR).'
        : this.cloudUser && this.cloudSynced
          ? `لم يتم العثور على اللاعب ${targetId} في السحابة أو سيرفر اللعب — تأكد من رقم الـ ID ومن أنه فتح اللعبة.`
          : `تعذر الوصول للاعب ${targetId} — تأكد من اتصالك بالسيرفر أو سجّل دخول Google للبحث السحابي الدائم.`,
    };
  }

  async cancelFriendRequest(targetId: string): Promise<boolean> {
    if (!this.myId) return false;
    this.removeLocalEntriesFor(targetId, 'outgoing');
    this.emitMergedState();
    let ok = true;
    if (safeOnline() && this.cloudUser && this.cloudSynced) {
      await cancelCloudFriendRequest(this.cloudUser.uid, targetId);
    }
    if (safeOnline()) {
      const { data } = await this.authedFetch<{ ok?: boolean }>('/api/social/friend-cancel', {
        method: 'POST',
        body: JSON.stringify({ myId: this.myId, targetId }),
      });
      if (data?.ok) {
        ok = true;
        await this.refreshState();
      }
    }
    return ok;
  }

  async removeFriend(friendId: string): Promise<boolean> {
    if (!this.myId) return false;
    this.removeLocalEntriesFor(friendId, 'all');
    this.friendIds.delete(friendId);
    this.emitMergedState();
    let ok = true;
    if (safeOnline() && this.cloudUser && this.cloudSynced) {
      await deleteCloudFriend(this.cloudUser.uid, friendId);
    }
    if (safeOnline()) {
      const { data } = await this.authedFetch<{ ok?: boolean }>('/api/social/friend-remove', {
        method: 'POST',
        body: JSON.stringify({ myId: this.myId, friendId }),
      });
      if (data?.ok) {
        ok = true;
        await this.refreshState();
      }
    }
    return ok;
  }

  async acceptFriendRequest(fromId: string): Promise<boolean> {
    if (!this.myId) return false;
    const clean = normalizeNumericPlayerId(fromId);
    let ok = false;

    const localReq = this.localIncoming.find((r) => r.fromId === clean);
    const serverReq = this.serverIncoming.find((r) => r.fromId === clean);
    const cloudReq = this.cloudIncoming.find((r) => r.fromNumericId === clean);
    const friendName = cloudReq?.fromName || serverReq?.fromName || localReq?.fromName || `لاعب ${clean}`;

    if (clean.length === 6) {
      this.upsertLocalFriend({
        id: clean,
        name: friendName,
        online: false,
        statusText: 'صديق الآن',
        lastSeen: Date.now(),
      });
      this.friendIds.add(clean);
      this.emitMergedState();
      this.roomSignalSender?.(clean, 'accept', this.myName);
      ok = true;
    }

    if (safeOnline() && cloudReq && this.cloudUser && this.cloudSynced) {
      const cloudOk = await respondToCloudFriendRequest({
        ownerUid: this.cloudUser.uid,
        requestId: cloudReq.requestId,
        fromUid: cloudReq.fromUid,
        fromNumericId: cloudReq.fromNumericId,
        fromName: cloudReq.fromName,
        accept: true,
      });
      if (cloudOk) ok = true;
    }

    if (safeOnline()) {
      const { data } = await this.authedFetch<{ ok?: boolean }>('/api/social/friend-respond', {
        method: 'POST',
        body: JSON.stringify({
          myId: this.myId,
          fromId: clean || fromId,
          accept: true,
        }),
      });
      if (data?.ok) {
        ok = true;
        if (this.cloudUser && this.cloudSynced && clean.length === 6 && !cloudReq) {
          await saveCloudFriend({
            ownerUid: this.cloudUser.uid,
            friendNumericId: clean,
            friendName,
            statusText: 'صديق سحابي',
          });
        }
        await this.refreshState();
      }
    }
    if (ok && safeOnline() && this.cloudUser && this.cloudSynced) {
      void this.refreshCloudFriendPresence(true);
    }
    return ok;
  }

  async declineFriendRequest(fromId: string): Promise<boolean> {
    if (!this.myId) return false;
    const clean = normalizeNumericPlayerId(fromId);
    this.removeLocalEntriesFor(clean || fromId, 'incoming');
    this.emitMergedState();
    let ok = true;

    const cloudReq = this.cloudIncoming.find((r) => r.fromNumericId === clean);
    if (safeOnline() && cloudReq && this.cloudUser && this.cloudSynced) {
      await respondToCloudFriendRequest({
        ownerUid: this.cloudUser.uid,
        requestId: cloudReq.requestId,
        fromUid: cloudReq.fromUid,
        fromNumericId: cloudReq.fromNumericId,
        fromName: cloudReq.fromName,
        accept: false,
      });
    }

    if (safeOnline()) {
      const { data } = await this.authedFetch<{ ok?: boolean }>('/api/social/friend-respond', {
        method: 'POST',
        body: JSON.stringify({
          myId: this.myId,
          fromId: clean || fromId,
          accept: false,
        }),
      });
      if (data?.ok) {
        ok = true;
        await this.refreshState();
      }
    }
    return ok;
  }

  async sendLobbyInvite(params: {
    targetId: string;
    roomConfig: LobbyInviteEntry['roomConfig'];
    roomCode?: string;
    offerSdp?: string;
    useCloudWebRtc?: boolean;
  }): Promise<string | null> {
    if (!safeOnline() || !this.myId || !this.myCustom) return null;

    // Cross-device / cross-URL cloud WebRTC signaling via Firestore /lobbyInvites/{inviteId}
    if ((params.useCloudWebRtc || !params.roomCode) && params.offerSdp && this.cloudUser && this.cloudSynced) {
      const targetCard = await lookupCloudPlayerByNumericId(params.targetId).catch(() => null);
      if (targetCard) {
        const cloudInviteId = await createCloudLobbyInvite({
          fromUid: this.cloudUser.uid,
          fromNumericId: this.myId,
          fromName: this.myName,
          target: targetCard,
          roomName: params.roomConfig.name,
          mapTheme: params.roomConfig.mapTheme,
          arenaLayout: params.roomConfig.arenaLayout,
          durationSec: params.roomConfig.durationSec,
          matchSize: params.roomConfig.matchSize,
          botFill: params.roomConfig.botFill,
          offerSdp: params.offerSdp,
        }).catch(() => null);
        if (cloudInviteId) {
          this.activeCloudInviteIds.add(cloudInviteId);
          return cloudInviteId;
        }
      }
    }

    const ready = await this.ensureSession();
    if (!ready) return null;
    const { data } = await this.authedFetch<{ ok?: boolean; inviteId?: string }>(
      '/api/social/lobby-invite',
      {
        method: 'POST',
        body: JSON.stringify({
          fromId: this.myId,
          fromName: this.myName,
          fromCustom: this.myCustom,
          targetId: params.targetId,
          roomCode: params.roomCode || '',
          roomConfig: params.roomConfig,
          offerSdp: params.offerSdp || '',
        }),
      }
    );
    return data?.ok && data.inviteId ? data.inviteId : null;
  }

  async sendQuickMatchOfferInvite(params: {
    targetUid: string;
    targetNumericId: string;
    targetName: string;
    ranked: boolean;
    roomConfig: LobbyInviteEntry['roomConfig'];
    offerSdp: string;
  }): Promise<string | null> {
    if (!safeOnline() || !this.myId || !this.cloudUser?.uid || !params.offerSdp) return null;
    if (params.targetUid === this.cloudUser.uid) return null;
    const tag = `__QM__|${params.ranked ? 'R' : 'C'}|${params.roomConfig.matchSize}`;
    const cloudInviteId = await createCloudLobbyInvite({
      fromUid: this.cloudUser.uid,
      fromNumericId: this.myId,
      fromName: this.myName,
      target: {
        numericId: params.targetNumericId,
        ownerUid: params.targetUid,
        name: params.targetName,
        statusText: '',
        online: true,
        updatedAtMs: Date.now(),
      },
      roomName: tag,
      mapTheme: params.roomConfig.mapTheme,
      arenaLayout: params.roomConfig.arenaLayout,
      durationSec: params.roomConfig.durationSec,
      matchSize: params.roomConfig.matchSize,
      botFill: false,
      offerSdp: params.offerSdp,
      inviteIdPrefix: 'qm',
    }).catch(() => null);
    if (cloudInviteId) {
      this.activeCloudInviteIds.add(cloudInviteId);
    }
    return cloudInviteId;
  }

  listenForInviteAnswer(
    inviteId: string,
    onAnswer: (answer: LobbyAnswerSignal) => void,
    onGuestIce: (candidate: RTCIceCandidateInit) => void,
    onDeclined?: (reason: 'declined' | 'cancelled', byName?: string) => void
  ): () => void {
    let answerHandled = false;
    let declinedHandled = false;
    const seenGuestIceKeys = new Set<string>();
    const emitGuestIce = (cand: RTCIceCandidateInit, rawKey?: string) => {
      const key =
        rawKey ||
        `${cand.sdpMid ?? ''}|${cand.sdpMLineIndex ?? ''}|${cand.candidate ?? ''}`;
      if (!cand.candidate || seenGuestIceKeys.has(key)) return;
      seenGuestIceKeys.add(key);
      if (seenGuestIceKeys.size > 160) {
        const first = seenGuestIceKeys.values().next().value;
        if (first !== undefined) seenGuestIceKeys.delete(first);
      }
      onGuestIce(cand);
    };

    if (this.activeCloudInviteIds.has(inviteId)) {
      const unsub = subscribeToCloudLobbyInviteById({
        inviteId,
        onUpdate: (inv) => {
          if (!inv) return;
          if ((inv.status === 'declined' || inv.status === 'cancelled') && !declinedHandled) {
            declinedHandled = true;
            onDeclined?.(inv.status, inv.toName);
            return;
          }
          if (inv.status === 'accepted' && inv.answerSdp && !answerHandled) {
            answerHandled = true;
            onAnswer({
              fromId: inv.toNumericId,
              fromName: inv.toName,
              fromCustom: { ...DEFAULT_INVITE_CUSTOM },
              answerSdp: inv.answerSdp,
              createdAt: inv.createdAtMs,
            });
          }
          for (const raw of inv.guestIce) {
            const parsed = parseIceCandidateStr(raw);
            if (parsed) emitGuestIce(parsed, raw);
          }
        },
      });
      return () => {
        unsub();
      };
    }

    const handleEvent = (evt: Record<string, unknown>) => {
      if (evt.inviteId !== inviteId) return;
      if (evt.kind === 'lobby_declined' && !declinedHandled) {
        declinedHandled = true;
        onDeclined?.('declined', typeof evt.byName === 'string' ? evt.byName : undefined);
      } else if (evt.kind === 'lobby_answer' && !answerHandled && evt.answer) {
        const ans = evt.answer as LobbyAnswerSignal;
        if (ans.answerSdp) {
          answerHandled = true;
          onAnswer(ans);
        }
      } else if (evt.kind === 'ice_guest' && evt.candidate) {
        emitGuestIce(evt.candidate as RTCIceCandidateInit);
      }
    };

    this.signalEventHandlers.add(handleEvent);

    const poll = window.setInterval(async () => {
      const { data: sig } = await this.authedFetch<{
        ok?: boolean;
        status?: 'pending' | 'accepted' | 'declined' | 'cancelled';
        answer?: LobbyAnswerSignal | null;
        iceGuest?: RTCIceCandidateInit[];
      }>(`/api/social/lobby-signal/${encodeURIComponent(inviteId)}`);
      if (!sig?.ok) return;
      if ((sig.status === 'declined' || sig.status === 'cancelled') && !declinedHandled) {
        declinedHandled = true;
        onDeclined?.(sig.status);
        return;
      }
      if (sig.answer?.answerSdp && !answerHandled) {
        answerHandled = true;
        onAnswer(sig.answer);
      }
      if (Array.isArray(sig.iceGuest)) {
        for (const cand of sig.iceGuest) {
          emitGuestIce(cand);
        }
      }
    }, 1500);

    return () => {
      this.signalEventHandlers.delete(handleEvent);
      window.clearInterval(poll);
    };
  }

  async pushHostIceCandidate(inviteId: string, candidate: RTCIceCandidateInit) {
    if (!safeOnline()) return;
    if (this.activeCloudInviteIds.has(inviteId)) {
      await pushCloudLobbyIce({ inviteId, side: 'host', candidate }).catch(() => {
        // ignore bounded ICE push error
      });
      return;
    }
    await this.authedFetch('/api/social/lobby-ice', {
      method: 'POST',
      body: JSON.stringify({ inviteId, side: 'host', candidate }),
    });
  }

  async pushGuestIceCandidate(inviteId: string, candidate: RTCIceCandidateInit) {
    if (!safeOnline()) return;
    if (this.activeCloudInviteIds.has(inviteId)) {
      await pushCloudLobbyIce({ inviteId, side: 'guest', candidate }).catch(() => {
        // ignore bounded ICE push error
      });
      return;
    }
    await this.authedFetch('/api/social/lobby-ice', {
      method: 'POST',
      body: JSON.stringify({ inviteId, side: 'guest', candidate }),
    });
  }

  listenForHostIceCandidates(
    inviteId: string,
    onHostIce: (candidate: RTCIceCandidateInit) => void
  ): () => void {
    const seenHostIceKeys = new Set<string>();
    const emitHostIce = (cand: RTCIceCandidateInit, rawKey?: string) => {
      const key =
        rawKey ||
        `${cand.sdpMid ?? ''}|${cand.sdpMLineIndex ?? ''}|${cand.candidate ?? ''}`;
      if (!cand.candidate || seenHostIceKeys.has(key)) return;
      seenHostIceKeys.add(key);
      if (seenHostIceKeys.size > 160) {
        const first = seenHostIceKeys.values().next().value;
        if (first !== undefined) seenHostIceKeys.delete(first);
      }
      onHostIce(cand);
    };

    if (this.activeCloudInviteIds.has(inviteId)) {
      const unsub = subscribeToCloudLobbyInviteById({
        inviteId,
        onUpdate: (inv) => {
          if (!inv) return;
          for (const raw of inv.hostIce) {
            const parsed = parseIceCandidateStr(raw);
            if (parsed) emitHostIce(parsed, raw);
          }
        },
      });
      return () => {
        unsub();
      };
    }

    const handleEvent = (evt: Record<string, unknown>) => {
      if (evt.inviteId === inviteId && evt.kind === 'ice_host' && evt.candidate) {
        emitHostIce(evt.candidate as RTCIceCandidateInit);
      }
    };

    this.signalEventHandlers.add(handleEvent);

    const poll = window.setInterval(async () => {
      const { data: sig } = await this.authedFetch<{
        ok?: boolean;
        iceHost?: RTCIceCandidateInit[];
      }>(`/api/social/lobby-signal/${encodeURIComponent(inviteId)}`);
      if (sig?.ok && Array.isArray(sig.iceHost)) {
        for (const cand of sig.iceHost) {
          emitHostIce(cand);
        }
      }
    }, 1500);

    return () => {
      this.signalEventHandlers.delete(handleEvent);
      window.clearInterval(poll);
    };
  }

  async sendLobbyRenegotiate(
    inviteId: string,
    side: 'host' | 'guest',
    kind: 'offer' | 'answer',
    sdp: string
  ): Promise<boolean> {
    if (!safeOnline() || !inviteId || !sdp) return false;
    if (this.activeCloudInviteIds.has(inviteId)) {
      return await pushCloudLobbyRenegotiate({ inviteId, side, kind, sdp }).catch(() => false);
    }
    const { data } = await this.authedFetch<{ ok?: boolean }>('/api/social/lobby-renegotiate', {
      method: 'POST',
      body: JSON.stringify({ inviteId, side, kind, sdp }),
    });
    return Boolean(data?.ok);
  }

  listenForLobbyRenegotiate(
    inviteId: string,
    mySide: 'host' | 'guest',
    onSignal: (sig: LobbyRenegotiationSignal) => void
  ): () => void {
    const emittedKeys = new Set<string>();
    const chunkBuffers = new Map<
      string,
      {
        total: number;
        parts: Array<string | undefined>;
        seq: number;
        fromSide: 'host' | 'guest';
        kind: 'offer' | 'answer';
      }
    >();
    const emitEntry = (entry: LobbyRenegotiationSignal | undefined | null) => {
      if (!entry || entry.fromSide === mySide || !entry.sdp) return;
      const key = `${entry.fromSide}:${entry.seq}:${entry.kind}`;
      if (emittedKeys.has(key)) return;
      emittedKeys.add(key);
      onSignal(entry);
    };

    if (this.activeCloudInviteIds.has(inviteId)) {
      const unsub = subscribeToCloudLobbyInviteById({
        inviteId,
        onUpdate: (inv) => {
          if (!inv) return;
          const items = mySide === 'host' ? inv.guestIce : inv.hostIce;
          const ready = collectRenegotiationSignals(items, emittedKeys, chunkBuffers);
          for (const sig of ready) {
            if (sig.fromSide !== mySide) {
              onSignal(sig);
            }
          }
        },
      });
      return () => {
        unsub();
        chunkBuffers.clear();
      };
    }

    const handleEvent = (evt: Record<string, unknown>) => {
      if (evt.inviteId !== inviteId || evt.kind !== 'lobby_renegotiate' || !evt.entry) return;
      const entry = evt.entry as Partial<LobbyRenegotiationSignal>;
      if (
        typeof entry.seq === 'number' &&
        (entry.fromSide === 'host' || entry.fromSide === 'guest') &&
        (entry.kind === 'offer' || entry.kind === 'answer') &&
        typeof entry.sdp === 'string'
      ) {
        emitEntry(entry as LobbyRenegotiationSignal);
      }
    };

    this.signalEventHandlers.add(handleEvent);

    const poll = window.setInterval(async () => {
      const { data: sig } = await this.authedFetch<{
        ok?: boolean;
        reneg?: LobbyRenegotiationSignal[];
      }>(`/api/social/lobby-signal/${encodeURIComponent(inviteId)}`);
      if (sig?.ok && Array.isArray(sig.reneg)) {
        for (const entry of sig.reneg) {
          emitEntry(entry);
        }
      }
    }, 1500);

    return () => {
      this.signalEventHandlers.delete(handleEvent);
      window.clearInterval(poll);
    };
  }

  async sendInviteAnswer(invite: LobbyInviteEntry, answerSdp: string): Promise<boolean> {
    if (!safeOnline() || !this.myId || !this.myCustom) return false;
    if (invite.isCloudInvite || this.activeCloudInviteIds.has(invite.inviteId)) {
      this.activeCloudInviteIds.add(invite.inviteId);
      const ok = await respondToCloudLobbyInvite({
        inviteId: invite.inviteId,
        accept: true,
        answerSdp,
      }).catch(() => false);
      if (ok) {
        this.cloudInvites = this.cloudInvites.filter((c) => c.inviteId !== invite.inviteId);
        this.emitMergedState();
      }
      return ok;
    }
    const { data } = await this.authedFetch<{ ok?: boolean }>('/api/social/lobby-answer', {
      method: 'POST',
      body: JSON.stringify({
        inviteId: invite.inviteId,
        fromId: this.myId,
        fromName: this.myName,
        fromCustom: this.myCustom,
        answerSdp,
      }),
    });
    if (data?.ok) {
      await this.refreshState();
      return true;
    }
    return false;
  }

  async declineLobbyInvite(inviteId: string) {
    if (!safeOnline() || !this.myId) return;
    if (this.cloudInvites.some((c) => c.inviteId === inviteId) || this.activeCloudInviteIds.has(inviteId)) {
      await respondToCloudLobbyInvite({ inviteId, accept: false }).catch(() => false);
      this.cloudInvites = this.cloudInvites.filter((c) => c.inviteId !== inviteId);
      this.emitMergedState();
    }
    if (this.serverInvites.some((s) => s.inviteId === inviteId)) {
      await this.authedFetch('/api/social/lobby-decline', {
        method: 'POST',
        body: JSON.stringify({ myId: this.myId, inviteId }),
      });
      await this.refreshState();
    }
  }

  async cancelLobbyInvite(inviteId: string) {
    if (!safeOnline() || !inviteId) return;
    if (this.activeCloudInviteIds.has(inviteId)) {
      await cancelCloudLobbyInvite(inviteId);
      return;
    }
    if (this.myId) {
      await this.authedFetch('/api/social/lobby-cancel', {
        method: 'POST',
        body: JSON.stringify({ myId: this.myId, inviteId }),
      });
    }
  }

  stop() {
    this.disposed = true;
    if (this.cloudUser && this.cloudSynced && this.myId) {
      void updateCloudPublicCard({
        uid: this.cloudUser.uid,
        numericId: this.myId,
        name: this.myName,
        statusText: 'غير متصل',
        online: false,
      }).catch(() => {
        // ignore unload update
      });
    }
    this.sessionToken = null;
    this.serverAccount = null;
    this.unsubCloudData?.();
    this.unsubCloudData = null;
    this.unsubCloudInvites?.();
    this.unsubCloudInvites = null;
    this.unsubCloudAuth?.();
    this.unsubCloudAuth = null;
    this.cloudAccountInitializedUid = null;
    this.cloudInitPromise = null;
    this.cloudSynced = false;
    this.cloudFriends = [];
    this.cloudIncoming = [];
    this.cloudOutgoing = [];
    this.cloudInvites = [];
    this.cloudProfileCache.clear();
    this.activeCloudInviteIds.clear();
    this.serverFriends = [];
    this.serverIncoming = [];
    this.serverOutgoing = [];
    this.serverInvites = [];
    this.localFriends = [];
    this.localIncoming = [];
    this.localOutgoing = [];
    this.roomSignalSender = null;
    this.mirroredServerIds.clear();

    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnlineEvt);
      window.removeEventListener('offline', this.handleOfflineEvt);
      window.removeEventListener('pagehide', this.handlePageHide);
      if (this.reconnectTimer !== null) {
        window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      if (this.pollTimer !== null) {
        window.clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
      if (this.cloudPresenceTimer !== null) {
        window.clearTimeout(this.cloudPresenceTimer);
        this.cloudPresenceTimer = null;
      }
      if (this.cloudHeartbeatTimer !== null) {
        window.clearInterval(this.cloudHeartbeatTimer);
        this.cloudHeartbeatTimer = null;
      }
    }
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.signalEventHandlers.clear();
    this.friendIds.clear();
    this.serverSynced = false;
  }
}
