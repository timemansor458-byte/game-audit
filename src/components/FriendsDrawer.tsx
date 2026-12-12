import { useState } from 'react';
import { ScrollSliderPanel } from './ScrollSliderPanel';
import { EmailAccountPanel } from './EmailAccountPanel';
import {
  Check,
  Clock,
  Copy,
  Gamepad2,
  KeyRound,
  Loader2,
  Radio,
  RefreshCw,
  Search,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { CloudAuthUser } from '../stadium/firebaseClient';
import { normalizeNumericPlayerId } from '../stadium/progression';
import {
  FriendActionResult,
  FriendRequestEntry,
  LobbyInviteEntry,
  OnlineServerPlayer,
  OutgoingFriendRequestEntry,
  SocialPlayerProfile,
} from '../stadium/socialFirebase';

export function FriendsDrawer({
  isEn,
  isOnline,
  serverSynced = false,
  cloudUser = null,
  cloudSynced = false,
  cloudBusy = false,
  cloudError = null,
  cloudSaveBusy = false,
  cloudSaveStatus = null,
  lastCloudSaveAt = null,
  onSignInCloud,
  onSignOutCloud,
  onManualCloudSave,
  onManualCloudRestore,
  numericId,
  friends,
  requests,
  outgoingRequests = [],
  onlinePlayers = [],
  onlinePlayersBusy = false,
  onRefreshOnlinePlayers,
  friendsRefreshing = false,
  onRefreshFriendsState,
  onClearCloudError,
  invites,
  invitingFriendId = null,
  invitingFriendIds,
  lobbyMemberIds,
  lobbyMemberCount,
  inLobbyWithPartner,
  onSendFriendRequest,
  onAcceptRequest,
  onDeclineRequest,
  onCancelRequest,
  onRemoveFriend,
  onInviteFriend,
  onInviteById,
  onAcceptInvite,
  onDeclineInvite,
  onCancelInvite,
  onOpenHotspotQr,
  lockBackdropClose = false,
  onClose,
}: {
  isEn: boolean;
  isOnline: boolean;
  serverSynced?: boolean;
  cloudUser?: CloudAuthUser | null;
  cloudSynced?: boolean;
  cloudBusy?: boolean;
  cloudError?: string | null;
  cloudSaveBusy?: boolean;
  cloudSaveStatus?: string | null;
  lastCloudSaveAt?: number | null;
  onSignInCloud?: () => Promise<void>;
  onSignOutCloud?: () => Promise<void>;
  onManualCloudSave?: () => void;
  onManualCloudRestore?: () => void;
  numericId: string;
  friends: SocialPlayerProfile[];
  requests: FriendRequestEntry[];
  outgoingRequests?: OutgoingFriendRequestEntry[];
  onlinePlayers?: OnlineServerPlayer[];
  onlinePlayersBusy?: boolean;
  onRefreshOnlinePlayers?: () => Promise<void>;
  friendsRefreshing?: boolean;
  onRefreshFriendsState?: () => Promise<void>;
  onClearCloudError?: () => void;
  invites: LobbyInviteEntry[];
  invitingFriendId?: string | null;
  invitingFriendIds?: ReadonlySet<string>;
  lobbyMemberIds?: ReadonlySet<string>;
  lobbyMemberCount?: number;
  inLobbyWithPartner: boolean;
  onSendFriendRequest: (targetInput: string, targetNameHint?: string) => Promise<FriendActionResult>;
  onAcceptRequest: (fromId: string) => Promise<void>;
  onDeclineRequest: (fromId: string) => Promise<void>;
  onCancelRequest?: (targetId: string) => Promise<void>;
  onRemoveFriend?: (friendId: string) => Promise<void>;
  onInviteFriend: (friend: SocialPlayerProfile) => Promise<{ ok: boolean; message: string } | void>;
  onInviteById?: (targetId: string, nameHint?: string) => Promise<{ ok: boolean; message: string }>;
  onAcceptInvite: (invite: LobbyInviteEntry) => Promise<void>;
  onDeclineInvite: (inviteId: string) => Promise<void>;
  onCancelInvite?: (friendId: string) => Promise<void> | void;
  onOpenHotspotQr: () => void;
  lockBackdropClose?: boolean;
  onClose: () => void;
}) {
  const effectiveLobbyCount = lobbyMemberCount ?? (inLobbyWithPartner ? 1 : 0);
  const lobbyIsFull = effectiveLobbyCount >= 7;
  const [searchId, setSearchId] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const handleCloseDrawer = () => {
    setSearchId('');
    setFeedback(null);
    setCopiedKey(null);
    setBusyActionId(null);
    onClearCloudError?.();
    onClose();
  };

  const friendIdSet = new Set(friends.map((f) => f.id));
  const outgoingIdSet = new Set(outgoingRequests.map((r) => r.toId));
  const incomingIdSet = new Set(requests.map((r) => r.fromId));
  const visibleOnlinePlayers = onlinePlayers.filter((p) => p.id !== numericId);

  const handleCopyText = (value: string, key: string) => {
    if (!value) return;
    try {
      void navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const trimmedInput = searchId.trim();
  const normalizedInputId = normalizeNumericPlayerId(trimmedInput);
  const canSubmitSearch = normalizedInputId.length === 6;

  const handleAddFriend = async () => {
    if (!canSubmitSearch) {
      setFeedback({
        ok: false,
        text: isEn ? 'Enter a valid 6-digit player ID.' : 'أدخل رقم ID صحيح مكوّن من 6 أرقام.',
      });
      return;
    }
    setSearchBusy(true);
    setFeedback(null);
    const res = await onSendFriendRequest(normalizedInputId);
    setSearchBusy(false);
    setFeedback({
      ok: res.ok,
      text: res.message,
    });
    if (res.ok) setSearchId('');
  };

  const handleDirectInviteById = async (targetId = normalizedInputId, nameHint?: string) => {
    if (!onInviteById) return;
    if (targetId.length !== 6) {
      setFeedback({
        ok: false,
        text: isEn ? 'Enter a valid 6-digit player ID.' : 'أدخل رقم ID صحيح مكوّن من 6 أرقام.',
      });
      return;
    }
    setSearchBusy(true);
    setFeedback(null);
    const res = await onInviteById(targetId, nameHint);
    setSearchBusy(false);
    setFeedback({
      ok: res.ok,
      text: res.message,
    });
    if (res.ok && targetId === normalizedInputId) setSearchId('');
  };

  const handleQuickAddOnlinePlayer = async (player: OnlineServerPlayer) => {
    setBusyActionId(`online_${player.id}`);
    const res = await onSendFriendRequest(player.id, player.name);
    setBusyActionId(null);
    setFeedback({
      ok: res.ok,
      text: res.message,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#040812]/65"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Friends & Social Lobby' : 'قائمة الأصدقاء'}
      onClick={() => {
        if (!lockBackdropClose) handleCloseDrawer();
      }}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
        className="w-full max-w-[min(365px,var(--vp-w,100vw))] h-full max-h-[var(--vp-h,100dvh)] bg-[#080f1d] border-s border-white/15 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10 bg-[#0b1324]">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-400" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-black text-white leading-none">
                  {isEn ? 'Friends & Squad' : 'الأصدقاء والسكواد'}
                </h2>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-black font-mono-nums text-emerald-300">
                  {1 + effectiveLobbyCount}/8
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                {!isOnline ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                    {isEn ? 'Offline Mode' : 'وضع أوفلاين (Offline)'}
                  </span>
                ) : cloudSynced ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {isEn ? 'Google Cloud Synced ✓' : 'حساب Google والسحابة متصلان ✓'}
                  </span>
                ) : serverSynced ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                    {isEn ? 'Game Server Connected ✓' : 'متصل بسيرفر اللعب ✓'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    {isEn ? 'Connecting to server...' : 'جاري الاتصال بالسيرفر...'}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label={isEn ? 'Close Friends' : 'إغلاق الأصدقاء'}
            className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Content with Tactile Slider Rail */}
        <ScrollSliderPanel
          className="flex-1 min-h-0 p-2.5"
          contentClassName="space-y-3.5 p-1"
          isEn={isEn}
        >
          {/* My 6-Digit Player ID Card */}
          <div className="rounded-xl bg-[#0e172a] border border-sky-400/35 p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold text-slate-400">
                  {isEn ? 'Your 6-Digit Player ID' : 'معرف حسابك الخاص (ID)'}
                </div>
                <div dir="ltr" className="text-lg font-black font-mono-nums text-amber-300 tracking-wider select-all">
                  {numericId}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText(numericId, 'id')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/45 text-xs font-black text-sky-200 cursor-pointer"
              >
                {copiedKey === 'id' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'id' ? (isEn ? 'Copied' : 'تم النسخ') : isEn ? 'Copy ID' : 'نسخ ID'}</span>
              </button>
            </div>
          </div>

          {/* Google Account & Cloud Save */}
          <EmailAccountPanel
            isEn={isEn}
            isOnline={isOnline}
            numericId={numericId}
            compact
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

          {/* Offline Notice + Quick Switch to Offline Hotspot P2P */}
          {!isOnline && (
            <div className="rounded-xl bg-[#121926] border border-white/12 p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs font-black text-slate-200">
                <WifiOff className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{isEn ? 'You are currently offline' : 'أنت الآن في وضع الأوفلاين'}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {isEn
                  ? 'You can connect with nearby players via Hotspot QR P2P without internet!'
                  : 'يمكنك اللعب مع صديقك بجانبك عبر نقطة الاتصال والباركود (Hotspot P2P) بدون إنترنت!'}
              </p>
              <button
                type="button"
                onClick={() => {
                  handleCloseDrawer();
                  onOpenHotspotQr();
                }}
                className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>{isEn ? 'Hotspot Offline P2P (Codes)' : 'لعب محلي عبر نقطة الاتصال (أكواد)'}</span>
              </button>
            </div>
          )}

          {/* Add Friend or Invite to Squad (up to 8 players) by 6-Digit ID */}
          <div
            data-tour-id="tour-friends-invite"
            className="rounded-xl bg-[#0d1422] border border-white/10 p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-black text-white flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-emerald-400" />
                <span>{isEn ? 'Add or Invite by 6-Digit ID' : 'إضافة أو دعوة برقم الـ ID (6 أرقام)'}</span>
              </div>
              <span className="text-[10px] font-bold text-slate-400 font-mono-nums">
                {1 + effectiveLobbyCount}/8
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                disabled={searchBusy}
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canSubmitSearch && !searchBusy) {
                    e.preventDefault();
                    void handleAddFriend();
                  }
                }}
                placeholder={isEn ? 'Enter 6-digit Player ID...' : 'أدخل رقم ID مكوّن من 6 أرقام...'}
                dir="ltr"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#060b14] border border-white/15 focus:border-sky-400 outline-none text-xs font-bold font-mono-nums text-white disabled:opacity-50"
              />
              <button
                type="button"
                disabled={searchBusy || !canSubmitSearch}
                onClick={() => void handleAddFriend()}
                className="px-2.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
              >
                {searchBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>{isEn ? 'Add' : 'إضافة'}</span>
              </button>
              {onInviteById && isOnline && !lobbyIsFull && (
                <button
                  type="button"
                  disabled={searchBusy || !canSubmitSearch}
                  onClick={() => void handleDirectInviteById()}
                  className="px-2.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Invite' : 'دعوة'}</span>
                </button>
              )}
            </div>
            {feedback && (
              <div
                className={`text-[11px] font-bold px-2.5 py-2 rounded-lg border ${
                  feedback.ok
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                }`}
              >
                {feedback.text}
              </div>
            )}
          </div>

          {/* Online Server Players (1-click Add Friend within online server) */}
          {isOnline && (
            <div className="rounded-xl bg-[#0b1424] border border-sky-400/25 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-black text-sky-300 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {isEn
                      ? `Online on Server (${visibleOnlinePlayers.length})`
                      : `المتصلون على السيرفر (${visibleOnlinePlayers.length})`}
                  </span>
                </div>
                {onRefreshOnlinePlayers && (
                  <button
                    type="button"
                    disabled={onlinePlayersBusy}
                    onClick={() => void onRefreshOnlinePlayers()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[10px] font-bold text-slate-300 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${onlinePlayersBusy ? 'animate-spin' : ''}`} />
                    <span>{isEn ? 'Refresh' : 'تحديث'}</span>
                  </button>
                )}
              </div>

              {visibleOnlinePlayers.length === 0 ? (
                <div className="text-[11px] text-slate-400 text-center py-2">
                  {onlinePlayersBusy
                    ? isEn ? 'Checking server players...' : 'جاري البحث عن المتصلين على السيرفر...'
                    : isEn
                      ? 'No other players active on this server right now.'
                      : 'لا يوجد لاعبون آخرون متصلون على نفس السيرفر حالياً.'}
                </div>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {visibleOnlinePlayers.map((p) => {
                    const isFriend = friendIdSet.has(p.id);
                    const isOutgoing = outgoingIdSet.has(p.id);
                    const isIncoming = incomingIdSet.has(p.id);
                    const isBusy = busyActionId === `online_${p.id}`;
                    return (
                      <div
                        key={p.id}
                        className="rounded-lg bg-[#080e1a] border border-white/10 px-2.5 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                            <span className="text-xs font-black text-white truncate">{p.name}</span>
                            {p.roomCode && (
                              <span
                                dir="ltr"
                                className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[9px] font-black font-mono-nums text-amber-300 shrink-0"
                              >
                                #{p.roomCode}
                              </span>
                            )}
                          </div>
                          <div dir="ltr" className="text-[10px] font-mono-nums text-slate-400 mt-0.5">
                            ID: {p.id}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {onInviteById &&
                            !lobbyMemberIds?.has(p.id) &&
                            !lobbyIsFull &&
                            !invitingFriendIds?.has(p.id) && (
                              <button
                                type="button"
                                disabled={searchBusy}
                                onClick={() => void handleDirectInviteById(p.id, p.name)}
                                className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-200 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Wifi className="w-3 h-3" />
                                <span>{isEn ? 'Invite' : 'دعوة'}</span>
                              </button>
                            )}
                          {isFriend ? (
                            <span className="px-2 py-1 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-black text-emerald-300">
                              {isEn ? 'Friend' : 'صديق'}
                            </span>
                          ) : isIncoming ? (
                            <button
                              type="button"
                              onClick={() => void onAcceptRequest(p.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black cursor-pointer"
                            >
                              {isEn ? 'Accept' : 'قبول'}
                            </button>
                          ) : isOutgoing ? (
                            <span className="px-2 py-1 rounded-md bg-amber-500/15 border border-amber-400/35 text-[10px] font-bold text-amber-300">
                              {isEn ? 'Sent' : 'تم الإرسال'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleQuickAddOnlinePlayer(p)}
                              className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
                            >
                              {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserPlus className="w-3 h-3" />}
                              <span>{isEn ? 'Add' : 'إضافة'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Incoming Lobby Invites */}
          {invites.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                <Gamepad2 className="w-4 h-4" />
                <span>{isEn ? `Lobby Invites (${invites.length})` : `دعوات اللوبي (${invites.length})`}</span>
              </div>
              {invites.map((inv) => (
                <div
                  key={inv.inviteId}
                  className="rounded-xl bg-[#1a1508] border border-amber-400/50 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-white truncate">{inv.fromName}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {inv.roomCode && (
                        <span
                          dir="ltr"
                          className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-black font-mono-nums text-emerald-200"
                        >
                          #{inv.roomCode}
                        </span>
                      )}
                      <span className="text-[10px] font-mono-nums text-amber-300">ID: {inv.fromId}</span>
                    </div>
                  </div>
                  <div className="text-[11px] text-amber-200/90">
                    {inv.roomCode
                      ? isEn
                        ? 'Invited you to a fast online room!'
                        : 'يدعوك للانضمام مباشرة لغرفته الأونلاين!'
                      : isEn
                        ? 'Invited you to join their 3D Lobby!'
                        : 'يدعوك للانضمام إلى اللوبي واللعب معاً!'}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={busyActionId === inv.inviteId}
                      onClick={async () => {
                        setBusyActionId(inv.inviteId);
                        await onAcceptInvite(inv);
                        setBusyActionId(null);
                      }}
                      className="py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {busyActionId === inv.inviteId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>{isEn ? 'Accept' : 'قبول ودخول'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === inv.inviteId}
                      onClick={() => void onDeclineInvite(inv.inviteId)}
                      className="py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      {isEn ? 'Decline' : 'رفض'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Incoming Friend Requests (Always accessible + Dedicated Refresh) */}
          <div className="rounded-xl bg-[#0b1424] border border-sky-400/25 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-black text-sky-300 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4" />
                <span>{isEn ? `Friend Requests (${requests.length})` : `طلبات الصداقة الواردة (${requests.length})`}</span>
              </div>
              {onRefreshFriendsState && (
                <button
                  type="button"
                  disabled={friendsRefreshing}
                  onClick={() => void onRefreshFriendsState()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[10px] font-bold text-slate-300 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${friendsRefreshing ? 'animate-spin' : ''}`} />
                  <span>{isEn ? 'Refresh' : 'تحديث'}</span>
                </button>
              )}
            </div>
            {requests.length === 0 ? (
              <div className="text-[11px] text-slate-400 text-center py-1.5">
                {friendsRefreshing
                  ? isEn ? 'Checking for incoming requests...' : 'جاري تحديث الطلبات الواردة...'
                  : isEn
                    ? 'No pending friend requests right now.'
                    : 'لا توجد طلبات صداقة واردة حالياً — اضغط تحديث للتحقق.'}
              </div>
            ) : (
              <div className="space-y-1.5">
                {requests.map((req) => (
                  <div
                    key={req.fromId}
                    className="rounded-xl bg-[#0e172a] border border-sky-400/35 p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white truncate">{req.fromName}</div>
                      <div dir="ltr" className="text-[10px] font-mono-nums text-slate-400">
                        ID: {req.fromId}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onAcceptRequest(req.fromId)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black cursor-pointer"
                      >
                        {isEn ? 'Accept' : 'قبول'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeclineRequest(req.fromId)}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 text-[11px] font-bold cursor-pointer"
                      >
                        {isEn ? 'Ignore' : 'تجاهل'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Outgoing Pending Friend Requests */}
          {outgoingRequests.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-black text-slate-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {isEn
                      ? `Sent Requests (${outgoingRequests.length})`
                      : `طلبات مرسلة (${outgoingRequests.length})`}
                  </span>
                </div>
                {onRefreshFriendsState && (
                  <button
                    type="button"
                    disabled={friendsRefreshing}
                    onClick={() => void onRefreshFriendsState()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[10px] font-bold text-slate-300 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${friendsRefreshing ? 'animate-spin' : ''}`} />
                    <span>{isEn ? 'Refresh' : 'تحديث'}</span>
                  </button>
                )}
              </div>
              {outgoingRequests.map((out) => (
                <div
                  key={out.toId}
                  className="rounded-xl bg-[#0c1424] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-200 truncate">{out.toName}</div>
                    <div dir="ltr" className="text-[10px] font-mono-nums text-slate-400">
                      ID: {out.toId}
                    </div>
                  </div>
                  {onCancelRequest && (
                    <button
                      type="button"
                      onClick={() => void onCancelRequest(out.toId)}
                      className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-rose-500/25 border border-white/10 hover:border-rose-400/40 text-slate-300 hover:text-rose-200 text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      {isEn ? 'Cancel' : 'إلغاء'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Friends List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-black text-slate-300">
              <span>{isEn ? `Friends (${friends.length})` : `قائمة الأصدقاء (${friends.length})`}</span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-emerald-300 font-bold">
                  {friends.filter((f) => f.online).length} {isEn ? 'Online' : 'متصل'}
                </span>
                {onRefreshFriendsState && (
                  <button
                    type="button"
                    disabled={friendsRefreshing}
                    onClick={() => void onRefreshFriendsState()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[10px] font-bold text-slate-300 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${friendsRefreshing ? 'animate-spin' : ''}`} />
                    <span>{isEn ? 'Refresh' : 'تحديث'}</span>
                  </button>
                )}
              </div>
            </div>

            {friends.length === 0 ? (
              <div className="rounded-xl bg-[#0b1220] border border-white/8 p-4 text-center text-xs text-slate-400">
                {isEn
                  ? 'No friends yet — add your friend via Server Players or their 6-digit Player ID above!'
                  : 'لا يوجد أصدقاء بعد — أضف صديقك من المتصلين بالسيرفر أو عبر رقم الـ ID (6 أرقام) بالأعلى!'}
              </div>
            ) : (
              <div className="space-y-1.5">
                {friends.map((friend) => {
                  const isInLobby = Boolean(lobbyMemberIds?.has(friend.id));
                  const isInviting =
                    invitingFriendId === friend.id || Boolean(invitingFriendIds?.has(friend.id));
                  return (
                    <div
                      key={friend.id}
                      className="rounded-xl bg-[#0e1627] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            friend.online
                              ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                              : 'bg-slate-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">{friend.name}</div>
                          <div className="flex items-center gap-1.5 text-[10px]">
                            <span
                              className={
                                friend.online ? 'text-emerald-300 font-bold' : 'text-slate-500'
                              }
                            >
                              {friend.online
                                ? friend.statusText || (isEn ? 'In Lobby' : 'في اللوبي')
                                : isEn
                                  ? 'Offline'
                                  : 'غير متصل'}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span dir="ltr" className="font-mono-nums text-slate-400">
                              {friend.id}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {isInLobby ? (
                          <span className="px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-[10px] font-black text-emerald-300">
                            {isEn ? 'In Lobby ✓' : 'في اللوبي ✓'}
                          </span>
                        ) : (
                          (friend.online || Boolean(friend.cloudUid && cloudUser && cloudSynced)) &&
                          isOnline &&
                          !lobbyIsFull && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isInviting || lobbyIsFull}
                                onClick={async () => {
                                  const res = await onInviteFriend(friend);
                                  if (res) {
                                    setFeedback({ ok: res.ok, text: res.message });
                                  }
                                }}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer ${
                                  isInviting
                                    ? 'bg-amber-500/20 border border-amber-400/50 text-amber-200'
                                    : friend.online
                                      ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 disabled:opacity-40'
                                      : 'bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 disabled:opacity-40'
                                }`}
                              >
                                {isInviting ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Wifi className="w-3 h-3" />
                                )}
                                <span>
                                  {isInviting
                                    ? isEn ? 'Invited...' : 'بانتظار القبول'
                                    : isEn ? 'Invite' : 'دعوة'}
                                </span>
                              </button>
                              {isInviting && onCancelInvite && (
                                <button
                                  type="button"
                                  onClick={() => void onCancelInvite(friend.id)}
                                  title={isEn ? 'Cancel invite' : 'إلغاء الدعوة'}
                                  aria-label={isEn ? 'Cancel invite' : 'إلغاء الدعوة'}
                                  className="px-2 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 text-[10px] font-black cursor-pointer"
                                >
                                  {isEn ? 'Cancel' : 'إلغاء'}
                                </button>
                              )}
                            </div>
                          )
                        )}
                        {onRemoveFriend && (
                          <button
                            type="button"
                            onClick={() => void onRemoveFriend(friend.id)}
                            title={isEn ? 'Remove friend' : 'إزالة الصديق'}
                            aria-label={isEn ? 'Remove friend' : 'إزالة الصديق'}
                            className="w-7 h-7 rounded-lg bg-white/6 hover:bg-rose-500/25 text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </ScrollSliderPanel>

        {/* Footer */}
        <footer className="shrink-0 p-3 border-t border-white/10 bg-[#0b1324]">
          <button
            type="button"
            onClick={() => {
              handleCloseDrawer();
              onOpenHotspotQr();
            }}
            className="w-full py-2 px-3 rounded-xl bg-[#131d33] hover:bg-[#1a2846] border border-sky-400/35 text-sky-200 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-4 h-4 text-sky-400" />
            <span>{isEn ? 'Offline Hotspot Code Connect' : 'لعب محلي أوفلاين (نقطة اتصال بالأكواد)'}</span>
          </button>
        </footer>
      </aside>
    </div>
  );
}
