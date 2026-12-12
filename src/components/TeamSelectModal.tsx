import { useState } from 'react';
import {
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  Eye,
  Loader2,
  LogOut,
  Shield,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getCarCatalogItem } from '../stadium/settings';
import { FriendActionResult } from '../stadium/socialFirebase';
import { LanguageId, LanRoomInfo, LanSlotInfo, LanTeamChoice, SlotIndex } from '../stadium/types';

function SlotRow({
  slot,
  myClientId,
  mySocialId,
  friendIds,
  outgoingRequestIds,
  incomingRequestIds,
  busySocialId,
  onAddFriend,
  onAcceptFriend,
  isEn,
}: {
  slot: LanSlotInfo;
  myClientId: string;
  mySocialId?: string;
  friendIds?: ReadonlySet<string>;
  outgoingRequestIds?: ReadonlySet<string>;
  incomingRequestIds?: ReadonlySet<string>;
  busySocialId?: string | null;
  onAddFriend?: (socialId: string, playerName: string) => void;
  onAcceptFriend?: (socialId: string) => void;
  isEn: boolean;
}) {
  const isMe = !slot.isBot && (slot.playerId === myClientId || (Boolean(mySocialId) && slot.socialId === mySocialId));
  const carName = getCarCatalogItem(slot.custom.model).name;
  const isBlue = slot.team === 'blue';
  const targetSocialId = !slot.isBot && !isMe ? slot.socialId : undefined;
  const isFriend = Boolean(targetSocialId && friendIds?.has(targetSocialId));
  const isOutgoing = Boolean(targetSocialId && outgoingRequestIds?.has(targetSocialId));
  const isIncoming = Boolean(targetSocialId && incomingRequestIds?.has(targetSocialId));
  const isBusy = Boolean(targetSocialId && busySocialId === targetSocialId);

  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
        isMe
          ? isBlue
            ? 'bg-sky-500/20 border-sky-400'
            : 'bg-orange-500/20 border-orange-400'
          : 'bg-[#090e18] border-white/10'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="w-3 h-3 rounded-full shrink-0 border border-white/30"
          style={{ backgroundColor: slot.custom.bodyColor }}
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs sm:text-sm font-black text-white truncate">
              {slot.playerName}
            </span>
            {isMe && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black text-emerald-300">
                {isEn ? 'You' : 'أنت'}
              </span>
            )}
            {slot.isHost && !slot.isBot && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[10px] font-black text-amber-300">
                <Crown className="w-2.5 h-2.5" />
                <span>{isEn ? 'Host' : 'مضيف'}</span>
              </span>
            )}
            {slot.isBot && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-700/70 border border-white/15 text-[10px] font-bold text-slate-300">
                <Bot className="w-2.5 h-2.5" />
                <span>{isEn ? 'Bot' : 'روبوت'}</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 truncate">
            <span className="truncate">{carName}</span>
            {!slot.isBot && slot.socialId && (
              <span dir="ltr" className="text-[10px] font-mono-nums text-sky-300/80 shrink-0">
                · {slot.socialId}
              </span>
            )}
          </div>
        </div>
      </div>

      {targetSocialId && (
        <div className="shrink-0">
          {isFriend ? (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-black text-emerald-300">
              <UserCheck className="w-3 h-3" />
              <span>{isEn ? 'Friend' : 'صديق'}</span>
            </span>
          ) : isIncoming && onAcceptFriend ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onAcceptFriend(targetSocialId)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black cursor-pointer"
            >
              {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
              <span>{isEn ? 'Accept' : 'قبول'}</span>
            </button>
          ) : isOutgoing ? (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-[10px] font-bold text-amber-300">
              <Clock className="w-3 h-3" />
              <span>{isEn ? 'Sent' : 'تم الإرسال'}</span>
            </span>
          ) : onAddFriend ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onAddFriend(targetSocialId, slot.playerName)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/45 text-sky-200 text-[10px] font-black cursor-pointer"
            >
              {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserPlus className="w-3 h-3" />}
              <span>{isEn ? 'Add' : 'إضافة'}</span>
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

export function TeamSelectModal({
  lang = 'ar',
  room,
  slots,
  myClientId,
  mySocialId,
  friendIds,
  outgoingRequestIds,
  incomingRequestIds,
  onAddRoomFriend,
  onAcceptRoomFriend,
  mySlot,
  errorMsg,
  onSelectTeam,
  onClose,
  onLeaveRoom,
}: {
  lang?: LanguageId;
  room: LanRoomInfo;
  slots: LanSlotInfo[];
  myClientId: string;
  mySocialId?: string;
  friendIds?: ReadonlySet<string>;
  outgoingRequestIds?: ReadonlySet<string>;
  incomingRequestIds?: ReadonlySet<string>;
  onAddRoomFriend?: (targetSocialId: string, targetName: string) => Promise<FriendActionResult>;
  onAcceptRoomFriend?: (fromSocialId: string) => Promise<void>;
  mySlot: SlotIndex | null;
  errorMsg: string | null;
  onSelectTeam: (team: LanTeamChoice) => void;
  onClose: () => void;
  onLeaveRoom: () => void;
}) {
  const isEn = lang === 'en';
  const [copiedField, setCopiedField] = useState<'code' | 'ip' | null>(null);
  const [busySocialId, setBusySocialId] = useState<string | null>(null);
  const [friendFeedback, setFriendFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const teamCap =
    room.matchSize === '4v4' ? 4 : room.matchSize === '3v3' ? 3 : room.matchSize === '2v2' ? 2 : 1;
  const blueIndices = ([0, 1, 2, 3] as SlotIndex[]).slice(0, teamCap);
  const orangeIndices = ([4, 5, 6, 7] as SlotIndex[]).slice(0, teamCap);

  const blueSlots = blueIndices.map((idx) => slots[idx]).filter(Boolean);
  const orangeSlots = orangeIndices.map((idx) => slots[idx]).filter(Boolean);

  const blueHumans = blueSlots.filter((s) => !s.isBot && s.playerId !== null).length;
  const orangeHumans = orangeSlots.filter((s) => !s.isBot && s.playerId !== null).length;

  const spectatorMembers = (room.members ?? []).filter(
    (m) => m.slotIndex === null && Boolean(m.socialId) && m.socialId !== mySocialId && m.clientId !== myClientId
  );

  const myTeam: 'blue' | 'orange' | null =
    mySlot === null ? null : mySlot < 4 ? 'blue' : 'orange';
  const blueFullForMe = myTeam !== 'blue' && blueHumans >= teamCap;
  const orangeFullForMe = myTeam !== 'orange' && orangeHumans >= teamCap;

  const copyField = (val: string, kind: 'code' | 'ip') => {
    try {
      void navigator.clipboard.writeText(val);
      setCopiedField(kind);
      window.setTimeout(() => setCopiedField(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAddFriendClick = async (socialId: string, playerName: string) => {
    if (!onAddRoomFriend) return;
    setBusySocialId(socialId);
    const res = await onAddRoomFriend(socialId, playerName);
    setBusySocialId(null);
    setFriendFeedback({ ok: res.ok, text: res.message });
    window.setTimeout(() => setFriendFeedback(null), 3500);
  };

  const handleAcceptFriendClick = async (socialId: string) => {
    if (!onAcceptRoomFriend) return;
    setBusySocialId(socialId);
    await onAcceptRoomFriend(socialId);
    setBusySocialId(null);
    setFriendFeedback({
      ok: true,
      text: isEn ? 'Friend request accepted!' : 'تم قبول طلب الصداقة!',
    });
    window.setTimeout(() => setFriendFeedback(null), 3000);
  };

  const handleClose = () => {
    setCopiedField(null);
    setBusySocialId(null);
    setFriendFeedback(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#060911]/86 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Select Team' : 'اختيار الفريق'}
    >
      <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0b1322]/96 p-3 sm:p-5 shadow-2xl max-h-[calc(var(--vp-h,100dvh)-0.75rem)] smooth-scroll-panel">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-400/40 text-sky-300">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[clamp(0.875rem,2.4vw,1.125rem)] font-black text-white">
                  {isEn ? `Choose Your Team — ${room.name}` : `اختر فريقك — ${room.name}`}
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-[11px] font-black text-emerald-300 font-mono-nums">
                  {isEn ? `${teamCap}v${teamCap} · ${teamCap * 2} Players` : `${teamCap}v${teamCap} · ${teamCap * 2} لاعبين`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-400 mt-1">
                <button
                  type="button"
                  onClick={() => copyField(room.code, 'code')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-300 font-mono-nums cursor-pointer"
                >
                  {copiedField === 'code' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{isEn ? 'Code:' : 'مفتاح:'}</span>
                  <span dir="ltr">{room.code}</span>
                </button>
                {room.hostIp && (
                  <button
                    type="button"
                    onClick={() => copyField(`${room.hostIp}:3000`, 'ip')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#141e30] hover:bg-[#1c2a42] border border-sky-400/35 font-mono-nums text-sky-200 cursor-pointer"
                  >
                    {copiedField === 'ip' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span dir="ltr">{room.hostIp}:3000</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {mySlot !== null && (
            <button
              type="button"
              onClick={handleClose}
              aria-label={isEn ? 'Return to match' : 'العودة للعب'}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Error & Friend Feedback notices */}
        {errorMsg && (
          <div className="mb-3 rounded-xl bg-red-500/15 border border-red-400/50 px-3.5 py-2.5 text-xs font-bold text-red-200">
            {errorMsg}
          </div>
        )}
        {friendFeedback && (
          <div
            className={`mb-3 rounded-xl border px-3.5 py-2 text-xs font-bold ${
              friendFeedback.ok
                ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                : 'bg-rose-500/15 border-rose-400/45 text-rose-200'
            }`}
          >
            {friendFeedback.text}
          </div>
        )}

        {/* Two Team Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 short-landscape-two-col gap-2.5 sm:gap-3 mb-3 sm:mb-4">
          {/* Blue Team */}
          <div className="rounded-2xl border-2 border-sky-400/50 bg-[#08172b] p-2.5 sm:p-3.5 flex flex-col justify-between gap-2.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-sky-400" />
                  <h3 className="text-sm sm:text-base font-black text-sky-200">
                    {isEn ? 'Blue Team' : 'الفريق الأزرق'}
                  </h3>
                </div>
                <span className="font-mono-nums text-xs font-black text-sky-300 bg-sky-500/15 border border-sky-400/35 px-2 py-0.5 rounded-md">
                  {blueHumans}/{teamCap}
                </span>
              </div>

              <div className="space-y-2">
                {blueSlots.map((slot) => (
                  <SlotRow
                    key={slot.slotIndex}
                    slot={slot}
                    myClientId={myClientId}
                    mySocialId={mySocialId}
                    friendIds={friendIds}
                    outgoingRequestIds={outgoingRequestIds}
                    incomingRequestIds={incomingRequestIds}
                    busySocialId={busySocialId}
                    onAddFriend={(sid, name) => void handleAddFriendClick(sid, name)}
                    onAcceptFriend={(sid) => void handleAcceptFriendClick(sid)}
                    isEn={isEn}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={blueFullForMe}
              onClick={() => onSelectTeam('blue')}
              className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition-colors ${
                myTeam === 'blue'
                  ? 'bg-sky-400 text-slate-950 cursor-pointer'
                  : blueFullForMe
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
              }`}
            >
              {myTeam === 'blue'
                ? isEn ? 'You are on Blue (Continue)' : 'أنت في الفريق الأزرق (استمرار)'
                : blueFullForMe
                  ? isEn ? 'Blue Team Full' : 'الفريق الأزرق مكتمل'
                  : isEn ? 'Join Blue Team' : 'انضمام للفريق الأزرق'}
            </button>
          </div>

          {/* Orange Team */}
          <div className="rounded-2xl border-2 border-orange-400/50 bg-[#221208] p-2.5 sm:p-3.5 flex flex-col justify-between gap-2.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-orange-400" />
                  <h3 className="text-sm sm:text-base font-black text-orange-200">
                    {isEn ? 'Orange Team' : 'الفريق البرتقالي'}
                  </h3>
                </div>
                <span className="font-mono-nums text-xs font-black text-orange-300 bg-orange-500/15 border border-orange-400/35 px-2 py-0.5 rounded-md">
                  {orangeHumans}/{teamCap}
                </span>
              </div>

              <div className="space-y-2">
                {orangeSlots.map((slot) => (
                  <SlotRow
                    key={slot.slotIndex}
                    slot={slot}
                    myClientId={myClientId}
                    mySocialId={mySocialId}
                    friendIds={friendIds}
                    outgoingRequestIds={outgoingRequestIds}
                    incomingRequestIds={incomingRequestIds}
                    busySocialId={busySocialId}
                    onAddFriend={(sid, name) => void handleAddFriendClick(sid, name)}
                    onAcceptFriend={(sid) => void handleAcceptFriendClick(sid)}
                    isEn={isEn}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={orangeFullForMe}
              onClick={() => onSelectTeam('orange')}
              className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition-colors ${
                myTeam === 'orange'
                  ? 'bg-orange-400 text-slate-950 cursor-pointer'
                  : orangeFullForMe
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-orange-500 hover:bg-orange-400 text-slate-950 cursor-pointer'
              }`}
            >
              {myTeam === 'orange'
                ? isEn ? 'You are on Orange (Continue)' : 'أنت في الفريق البرتقالي (استمرار)'
                : orangeFullForMe
                  ? isEn ? 'Orange Team Full' : 'الفريق البرتقالي مكتمل'
                  : isEn ? 'Join Orange Team' : 'انضمام للفريق البرتقالي'}
            </button>
          </div>
        </div>

        {/* Spectators / Waiting Room Members with 1-Click Add Friend */}
        {spectatorMembers.length > 0 && (
          <div className="mb-3 rounded-xl bg-[#0d1526] border border-white/10 p-2.5 space-y-1.5">
            <div className="text-[11px] font-black text-slate-300 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-amber-300" />
              <span>{isEn ? 'Spectators / In Room' : 'المتواجدون بالمشاهدة / الغرفة'}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {spectatorMembers.map((m) => {
                const sid = m.socialId!;
                const isFriend = Boolean(friendIds?.has(sid));
                const isOutgoing = Boolean(outgoingRequestIds?.has(sid));
                const isIncoming = Boolean(incomingRequestIds?.has(sid));
                const isBusy = busySocialId === sid;
                return (
                  <div
                    key={m.clientId}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#080d16] border border-white/10 px-2.5 py-1 text-[11px]"
                  >
                    <span className="font-bold text-white">{m.name}</span>
                    <span dir="ltr" className="font-mono-nums text-[10px] text-slate-400">
                      {sid}
                    </span>
                    {isFriend ? (
                      <span className="text-emerald-300 font-black text-[10px]">
                        {isEn ? 'Friend' : 'صديق'}
                      </span>
                    ) : isIncoming && onAcceptRoomFriend ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAcceptFriendClick(sid)}
                        className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black cursor-pointer"
                      >
                        {isEn ? 'Accept' : 'قبول'}
                      </button>
                    ) : isOutgoing ? (
                      <span className="text-amber-300 font-bold text-[10px]">
                        {isEn ? 'Sent' : 'تم الإرسال'}
                      </span>
                    ) : onAddRoomFriend ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAddFriendClick(sid, m.name)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/25 hover:bg-sky-500/40 text-sky-200 text-[10px] font-black cursor-pointer"
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>{isEn ? 'Add' : 'إضافة'}</span>
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom Actions: Spectate + Return + Leave */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectTeam('spectate')}
            className="flex-1 min-w-[150px] min-h-[44px] py-2.5 px-4 rounded-xl bg-[#152035] hover:bg-[#1d2c48] border border-white/15 text-xs sm:text-sm font-bold text-slate-100 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Eye className="w-4 h-4 text-amber-300" />
            <span>{isEn ? 'Spectate Match' : 'مشاهدة المباراة (Spectate)'}</span>
          </button>

          {mySlot !== null && (
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-black cursor-pointer"
            >
              {isEn ? 'Resume Match' : 'العودة للعب'}
            </button>
          )}

          <button
            type="button"
            onClick={onLeaveRoom}
            className="min-h-[44px] py-2.5 px-3.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/40 text-red-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{isEn ? 'Leave' : 'مغادرة'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
