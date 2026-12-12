import { Award, MessageSquare, Shield, Sparkles, Wifi, X } from 'lucide-react';
import { LanguageId, MatchState, MatchStats, QuickChatMessage } from '../stadium/types';

export const QUICK_CHAT_PHRASES: readonly string[] = [
  'تسديدة رائعة!',
  'تصدّي أسطوري!',
  'أنا آخذ الكرة',
  'دافع عن المرمى!',
  'آسف!',
  'عمل جماعي!',
];

export const QUICK_CHAT_PHRASES_EN: readonly string[] = [
  'Nice shot!',
  'What a save!',
  'I got it!',
  'Defending!',
  'Sorry!',
  'Great pass!',
];

export function QuickChatFeed({ messages }: { messages: QuickChatMessage[] }) {
  if (messages.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed top-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] right-[max(0.75rem,env(safe-area-inset-right))] hud-scale-tr z-20 flex flex-col gap-1.5 max-w-[260px]"
      aria-live="polite"
    >
      {messages.map((m) => (
        <div
          key={m.id}
          className={`px-3 py-1.5 rounded-lg border text-xs font-bold shadow-lg ${
            m.team === 'blue'
              ? 'bg-[#081c33]/92 border-sky-400/60 text-sky-100'
              : m.team === 'orange'
                ? 'bg-[#2a1407]/92 border-orange-400/60 text-orange-100'
                : 'bg-[#141925]/92 border-amber-400/50 text-amber-100'
          }`}
        >
          <span className="opacity-80 mx-1">{m.senderName}:</span>
          <span className="text-white">{m.text}</span>
        </div>
      ))}
    </div>
  );
}

export function QuickChatPicker({
  lang = 'ar',
  onSend,
  onClose,
}: {
  lang?: LanguageId;
  onSend: (text: string) => void;
  onClose: () => void;
}) {
  const isEn = lang === 'en';
  const phrases = isEn ? QUICK_CHAT_PHRASES_EN : QUICK_CHAT_PHRASES;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Quick Chat' : 'محادثة سريعة'}
      className="fixed bottom-14 sm:bottom-20 left-1/2 hud-scale-bc z-30 w-[min(420px,calc(var(--vp-w,100dvw)-1.5rem))] rounded-2xl border border-white/15 bg-[#0b101c]/96 p-2.5 sm:p-3 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2.5">
        <div className="flex items-center gap-1.5 text-xs font-black text-sky-300">
          <MessageSquare className="w-4 h-4" />
          <span>{isEn ? 'Quick Chat' : 'محادثة سريعة'}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? 'Close chat' : 'إغلاق المحادثة'}
          className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {phrases.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => {
              onSend(phrase);
              onClose();
            }}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#131b2b] hover:bg-sky-500 hover:text-slate-950 border border-white/12 text-xs font-extrabold text-slate-100 transition-colors cursor-pointer"
          >
            {phrase}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ScoreboardModal({
  lang = 'ar',
  matchState,
  stats,
  onClose,
}: {
  lang?: LanguageId;
  matchState: MatchState;
  stats: MatchStats;
  onClose: () => void;
}) {
  const isEn = lang === 'en';
  const players = stats.players ?? [];
  const bluePlayers = players.filter((p) => p.team === 'blue');
  const orangePlayers = players.filter((p) => p.team === 'orange');

  const renderTeamTable = (
    title: string,
    team: 'blue' | 'orange',
    score: number,
    list: typeof players
  ) => (
    <div
      className={`rounded-xl border overflow-hidden ${
        team === 'blue'
          ? 'bg-[#081526]/95 border-sky-400/45'
          : 'bg-[#221208]/95 border-orange-400/45'
      }`}
    >
      <div
        className={`flex items-center justify-between px-4 py-2 border-b ${
          team === 'blue'
            ? 'bg-sky-500/15 border-sky-400/30 text-sky-200'
            : 'bg-orange-500/15 border-orange-400/30 text-orange-200'
        }`}
      >
        <div className="flex items-center gap-2 text-xs sm:text-sm font-black">
          <Shield className="w-4 h-4" />
          <span>{title}</span>
        </div>
        <span className="font-mono-nums text-lg font-black text-white">{score}</span>
      </div>

      <div className="overflow-x-auto">
        <table className={`w-full ${isEn ? 'text-left' : 'text-right'} text-xs`}>
          <thead>
            <tr className="border-b border-white/10 text-[11px] text-slate-400">
              <th className="py-1.5 sm:py-2 px-2 sm:px-3 font-bold">{isEn ? 'Player' : 'اللاعب'}</th>
              <th className="py-1.5 sm:py-2 px-1.5 sm:px-2 font-bold text-center">{isEn ? 'Goals' : 'أهداف'}</th>
              <th className="py-1.5 sm:py-2 px-1.5 sm:px-2 font-bold text-center">{isEn ? 'Assists' : 'أسيست'}</th>
              <th className="py-1.5 sm:py-2 px-1.5 sm:px-2 font-bold text-center">{isEn ? 'Shots' : 'تسديد'}</th>
              <th className="py-1.5 sm:py-2 px-1.5 sm:px-2 font-bold text-center">{isEn ? 'Saves' : 'تصدي'}</th>
              <th className="py-1.5 sm:py-2 px-1.5 sm:px-2 font-bold text-center">{isEn ? 'Demos' : 'تفجير'}</th>
              <th className="py-1.5 sm:py-2 px-1.5 sm:px-2 font-bold text-center">{isEn ? 'Score' : 'النقاط'}</th>
              <th className="py-1.5 sm:py-2 px-1.5 sm:px-2 font-bold text-center">Ping</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/6">
            {list.map((p) => (
              <tr key={p.slotIndex} className="hover:bg-white/4">
                <td className="py-1.5 sm:py-2 px-2 sm:px-3 font-extrabold text-white whitespace-nowrap">
                  <span>{p.name}</span>
                  {p.isBot && (
                    <span className="mx-1.5 text-[10px] font-bold text-emerald-300 opacity-85">
                      [AI]
                    </span>
                  )}
                </td>
                <td className="py-1.5 sm:py-2 px-1.5 sm:px-2 text-center font-mono-nums font-bold text-slate-100">
                  {p.goals}
                </td>
                <td className="py-1.5 sm:py-2 px-1.5 sm:px-2 text-center font-mono-nums text-sky-300">
                  {p.assists ?? 0}
                </td>
                <td className="py-1.5 sm:py-2 px-1.5 sm:px-2 text-center font-mono-nums text-slate-300">
                  {p.shots}
                </td>
                <td className="py-1.5 sm:py-2 px-1.5 sm:px-2 text-center font-mono-nums text-slate-300">
                  {p.saves}
                </td>
                <td className="py-1.5 sm:py-2 px-1.5 sm:px-2 text-center font-mono-nums text-slate-300">
                  {p.demos}
                </td>
                <td className="py-1.5 sm:py-2 px-1.5 sm:px-2 text-center font-mono-nums font-black text-amber-300">
                  {p.points}
                </td>
                <td className="py-1.5 sm:py-2 px-1.5 sm:px-2 text-center font-mono-nums text-[11px] text-sky-300">
                  {p.isBot ? '—' : p.pingMs > 0 ? `${p.pingMs}ms` : isEn ? 'Local' : 'محلي'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060911]/75 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Match Scoreboard' : 'جدول نتائج اللاعبين'}
    >
      <div className="w-full max-w-[min(calc(var(--vp-w,100dvw)-1rem),42rem)] max-h-[calc(var(--vp-h,100dvh)-0.75rem)] smooth-scroll-panel rounded-2xl border border-white/15 bg-[#0b101c]/98 p-2.5 sm:p-5 shadow-2xl space-y-2.5 sm:space-y-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <h2 className="text-[clamp(0.9rem,2.4vw,1.125rem)] font-black text-white">
              {isEn ? 'Live Match Scoreboard' : 'لوحة الإحصائيات المباشرة'}
            </h2>
            {matchState.isLanMatch && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-[10px] font-bold text-sky-300">
                <Wifi className="w-3 h-3" />
                <span>LAN</span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close scoreboard' : 'إغلاق لوحة النتائج'}
            className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {bluePlayers.length > 0 &&
          renderTeamTable(isEn ? 'Blue Team' : 'الفريق الأزرق', 'blue', matchState.blueScore, bluePlayers)}
        {orangePlayers.length > 0 &&
          renderTeamTable(isEn ? 'Orange Team' : 'الفريق البرتقالي', 'orange', matchState.orangeScore, orangePlayers)}

        {matchState.gameMode === 'freeplay' && (
          <div className="rounded-xl bg-[#111827] border border-white/10 px-4 py-3 text-xs text-slate-300 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>
              {isEn
                ? 'Freeplay Mode — Boost refills automatically with no match timer.'
                : 'وضع التدريب الحر — النيترو يتجدد تلقائياً ولا يوجد وقت محدد للمباراة.'}
            </span>
          </div>
        )}

        <div className="text-center text-[11px] text-slate-400">
          {isEn ? (
            <>
              Press <span className="font-mono-nums font-bold text-slate-200">Tab</span> or Close to return
            </>
          ) : (
            <>
              اضغط <span className="font-mono-nums font-bold text-slate-200">Tab</span> أو زر الإغلاق للعودة للعب
            </>
          )}
        </div>
      </div>
    </div>
  );
}
