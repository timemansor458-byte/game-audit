import { useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  Gamepad2,
  GraduationCap,
  Palette,
  Play,
  QrCode,
  RotateCcw,
  Settings,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { ProgressiveTourState } from '../stadium/tourProgress';
import { ScrollSliderPanel } from './ScrollSliderPanel';

export type RegularMenuGuideTopicId =
  | 'all'
  | 'match'
  | 'garage'
  | 'friends'
  | 'lan'
  | 'settings'
  | 'progression';

interface RegularMenusGuideModalProps {
  isEn: boolean;
  inActiveMatch: boolean;
  isFirstTimeIntro: boolean;
  tourState: ProgressiveTourState;
  coins: number;
  onClose: () => void;
  onStartMenusSpotlight?: () => void;
  onStartProgressiveTour: () => void;
  onResetProgressiveTour: () => void;
  onStartInteractiveTraining?: () => void;
  onQuickOpen?: (target: 'setup' | 'garage' | 'friends' | 'lan' | 'settings' | 'controls') => void;
}

export function RegularMenusGuideModal({
  isEn,
  inActiveMatch,
  isFirstTimeIntro,
  tourState,
  coins,
  onClose,
  onStartMenusSpotlight,
  onStartProgressiveTour,
  onResetProgressiveTour,
  onStartInteractiveTraining,
  onQuickOpen,
}: RegularMenusGuideModalProps) {
  const [topic, setTopic] = useState<RegularMenuGuideTopicId>('all');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const phaseNum = tourState.completed
    ? 3
    : tourState.step.startsWith('p3_')
      ? 3
      : tourState.step.startsWith('p2_')
        ? 2
        : 1;

  const progressStatusText = tourState.completed
    ? isEn
      ? 'Progressive Guide Completed (3/3)'
      : 'دليل التقدم الشامل مكتمل (3/3)'
    : tourState.step === 'idle'
      ? isEn
        ? 'Not started yet (Phase 1 ready)'
        : 'جاهز للبدء من المرحلة 1/3'
      : isEn
        ? `Currently at Phase ${phaseNum}/3`
        : `المرحلة الحالية: ${phaseNum}/3`;

  const topics: Array<{ id: RegularMenuGuideTopicId; labelAr: string; labelEn: string }> = [
    { id: 'all', labelAr: 'الكل', labelEn: 'All' },
    { id: 'match', labelAr: 'المباريات والملعب', labelEn: 'Match & Arena' },
    { id: 'garage', labelAr: 'المتجر والمرآب', labelEn: 'Garage & Shop' },
    { id: 'friends', labelAr: 'الأصدقاء والحساب', labelEn: 'Friends & Sync' },
    { id: 'lan', labelAr: 'رومات أوفلاين QR', labelEn: 'Offline QR' },
    { id: 'settings', labelAr: 'التحكم والجودة', labelEn: 'Settings & Controls' },
  ];

  const cards: Array<{
    id: Exclude<RegularMenuGuideTopicId, 'all' | 'progression'>;
    icon: typeof Play;
    accent: string;
    titleAr: string;
    titleEn: string;
    stepsAr: string[];
    stepsEn: string[];
    openTarget?: 'setup' | 'garage' | 'friends' | 'lan' | 'settings' | 'controls';
    openLabelAr?: string;
    openLabelEn?: string;
    allowInMatch?: boolean;
  }> = [
    {
      id: 'match',
      icon: Play,
      accent: 'border-sky-400/45 bg-sky-500/10 text-sky-300',
      titleAr: '1. بدء اللعب وإعدادات المواجهة والملعب',
      titleEn: '1. Play, Match Modes & Stadium Setup',
      stepsAr: [
        'اضغط «ابدأ اللعب» للانطلاق الفوري، أو «إعدادات المواجهة والملعب» لتخصيص كل شيء.',
        'اختر الوضع: فردي ضد الذكاء الاصطناعي (1v1 إلى 4v4)، لاعبين محلياً 2P (شاشة مقسومة)، أو تدريب حر.',
        'بدّل بين 3 مظاهر للملعب و7 أحجام وتصاميم مختلفة، واختر توقيت السماء والطقس ومدة المباراة.',
      ],
      stepsEn: [
        'Tap "Play" for instant kickoff, or "Match & Arena Setup" to customize everything.',
        'Pick Solo vs AI (1v1 to 4v4), 2P Split-Screen, or Free Play training.',
        'Switch between 3 stadium themes, 7 arena layouts, lighting time of day, weather, and match clock.',
      ],
      openTarget: 'setup',
      openLabelAr: 'فتح إعدادات المواجهة',
      openLabelEn: 'Open Match Setup',
    },
    {
      id: 'garage',
      icon: Palette,
      accent: 'border-amber-400/45 bg-amber-500/10 text-amber-300',
      titleAr: '2. المتجر والمرآب 3D (السيارات والتصميم)',
      titleEn: '2. Shop & 3D Garage (Cars & Customization)',
      stepsAr: [
        'تصفح السيارات المتاحة واشترِ سيارات جديدة باستخدام العملات الذهبية التي تجمعها من المباريات.',
        'خصّص الطلاء، اللمعان، الوشوم والملصقات، الطواقي 3D، أعلام الدول، العادم والدخان، النيترو، الجنوط، وانفجارات الأهداف.',
        'استخدم زر «كود الهدايا VIP» من القائمة أو المرآب لتفعيل الأكواد الحصرية.',
      ],
      stepsEn: [
        'Browse cars and unlock new chassis using coins earned in matches.',
        'Customize paint, finishes, decals, 3D roof hats, flags, exhaust/boost flame, wheels, and goal explosions.',
        'Use "Redeem VIP Code" to unlock exclusive bundles and custom sky smoke names.',
      ],
      openTarget: 'garage',
      openLabelAr: 'دخول المتجر والمرآب',
      openLabelEn: 'Open Shop & Garage',
      allowInMatch: true,
    },
    {
      id: 'friends',
      icon: Users,
      accent: 'border-emerald-400/45 bg-emerald-500/10 text-emerald-300',
      titleAr: '3. الأصدقاء أونلاين وتكوين الفريق والحساب',
      titleEn: '3. Online Friends, Squad Lobby & Cloud Account',
      stepsAr: [
        'رقمك السداسي ID ظاهر في الشريط العلوي — انسخه وأرسله لصديقك ليضيفك أو تبحث عنه برقم الـ ID.',
        'ادعُ أصدقاءك إلى لوبي 3D مشترك (حتى 8 لاعبين) قبل بدء المواجهة.',
        'اربط إيميلك من شاشة الأصدقاء أو التحديات لحفظ سياراتك وعملاتك ومستواك سحابياً.',
      ],
      stepsEn: [
        'Your 6-digit Player ID is in the top bar — share it so friends can add or invite you.',
        'Invite friends into your live 3D lobby (up to 8 players) before starting the match.',
        'Link your email account in Friends or Competitive Hub to sync cars, coins, and rank across devices.',
      ],
      openTarget: 'friends',
      openLabelAr: 'فتح قائمة الأصدقاء',
      openLabelEn: 'Open Friends Drawer',
    },
    {
      id: 'lan',
      icon: QrCode,
      accent: 'border-cyan-400/45 bg-cyan-500/10 text-cyan-300',
      titleAr: '4. رومات اللعب أوفلاين / واي فاي (QR والكود القصير)',
      titleEn: '4. Offline Wi-Fi / Hotspot Rooms (QR & Code)',
      stepsAr: [
        'للعب مع أصدقائك بجانبك حتى بدون إنترنت: اتصلوا بنفس شبكة الواي فاي أو نقطة الاتصال.',
        'المضيف يضغط «إنشاء غرفة» فيظهر باركود QR وكود غرفة من 4 أرقام.',
        'الضيف يضغط «انضمام» ويمسح الباركود بالكاميرا أو يكتب الكود للدخول فوراً.',
      ],
      stepsEn: [
        'Play side-by-side even offline by connecting devices to the same Wi-Fi or hotspot.',
        'Host creates a room to generate a QR code and short 4-digit room code.',
        'Guests tap Join and scan the QR code or type the code to enter instantly.',
      ],
      openTarget: 'lan',
      openLabelAr: 'فتح رومات اللعب',
      openLabelEn: 'Open LAN Rooms',
    },
    {
      id: 'settings',
      icon: Settings,
      accent: 'border-violet-400/45 bg-violet-500/10 text-violet-300',
      titleAr: '5. التحكم والأزرار والكاميرا وجودة الرسوميات',
      titleEn: '5. Controls, Camera, Fullscreen & Quality Tiers',
      stepsAr: [
        'من «التحكم»: خصّص أزرار الكيبورد ويد التحكم، أو افتح «محرر أزرار الهاتف» لترتيب أزرار اللمس.',
        'من «الجرافيكس»: اختر الجودة المناسبة لجهازك (بما فيها وضع الأداء الفائق للأجهزة الاقتصادية حتى 60 إطار بدون تقطيع).',
        'من «الكاميرا والصوت»: اضبط زاوية الكاميرا والـ FOV ومستويات الصوت، أو بدّل وضع الكمبيوتر/الهاتف وملء الشاشة.',
      ],
      stepsEn: [
        'In Controls: customize keyboard/gamepad keys or arrange mobile touch controls in the HUD Editor.',
        'In Graphics: pick the best tier for your device (including Ultra Performance mode up to 60 FPS).',
        'In Camera & Audio: tune FOV, distance, volumes, or switch PC/Mobile and Fullscreen mode.',
      ],
      openTarget: 'settings',
      openLabelAr: 'فتح الإعدادات والجودة',
      openLabelEn: 'Open Settings',
      allowInMatch: true,
    },
  ];

  const visibleCards = topic === 'all' ? cards : cards.filter((c) => c.id === topic);

  return (
    <div
      dir={isEn ? 'ltr' : 'rtl'}
      className="fixed inset-0 z-[150] flex items-center justify-center bg-[#040813]/85 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Menus & Controls Guide' : 'دليل القوائم العادي'}
    >
      <div className="w-full max-w-4xl rounded-2xl border border-amber-400/35 bg-[#090f1d] p-3 sm:p-5 shadow-[0_24px_70px_rgba(0,0,0,0.9)] max-h-[calc(var(--vp-h,100dvh)-0.75rem)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/10 pb-3 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/18 border border-amber-400/50 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[clamp(1rem,2.6vw,1.35rem)] font-black text-white">
                {isEn ? 'Menus & Features Guide' : 'دليل القوائم العادي'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                {isEn
                  ? 'Quick reference for every menu, customization tool, room & control — open anytime.'
                  : 'شرح سريع وواضح لكل قوائم وأزرار اللعبة — يمكنك فتحه بأي وقت حتى لو نسيت أي ميزة.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/16 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="shrink-0 flex flex-wrap gap-1.5 mb-3">
          {topics.map((t) => {
            const active = topic === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTopic(t.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black border cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-[#11192b] text-slate-300 border-white/10 hover:text-white hover:border-white/25'
                }`}
              >
                {isEn ? t.labelEn : t.labelAr}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <ScrollSliderPanel className="flex-1 min-h-0 mb-3" contentClassName="space-y-3 pe-1">
          {/* Interactive Training Quick Launch + Tours & Test Progress */}
          <div className="rounded-xl border border-sky-400/35 bg-gradient-to-br from-[#0e1b33] to-[#0a1222] p-3 sm:p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-white">
                    {isEn
                      ? 'Interactive Guides & Progression Tour (3 Phases)'
                      : 'الجولات التفاعلية ودليل التقدم والتجميع (3 مراحل)'}
                  </div>
                  <div className="text-[11px] text-sky-200/85">
                    {progressStatusText} · {isEn ? `Coins: ${coins}` : `رصيدك: ${coins} عملة`}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {onStartInteractiveTraining && !inActiveMatch && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartInteractiveTraining();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-400/45 text-[11px] font-black text-emerald-200 cursor-pointer"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Interactive Training' : 'التدريب التفاعلي'}</span>
                  </button>
                )}
              </div>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">
              {isEn
                ? 'Learn every menu live with the Menus Spotlight Tour, or run the 3-Phase Progression Tour (AI match setup -> mandatory first car & full shop customization -> email, ID friends & offline QR/Code rooms).'
                : 'جرّب جولة القوائم المباشرة على الأزرار، أو شغّل دليل التقدم الشامل الذي يمشي معك عبر: تخصيص مباراة الـ AI، ثم شراء أول سيارة وتصميمها بكل أقسام المتجر عند تجميع العملات، ثم الإيميل والأصدقاء ورومات الأوفلاين QR والكود.'}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {!inActiveMatch ? (
                <>
                  {onStartMenusSpotlight && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartMenusSpotlight();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>
                        {isEn ? 'Start Menus Spotlight' : 'جولة القوائم التفاعلية'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartProgressiveTour();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {isEn ? 'Progression Tour' : 'دليل التقدم الشامل'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onResetProgressiveTour();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-[11px] font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Restart Tour' : 'إعادة من البداية'}</span>
                  </button>
                </>
              ) : (
                <div className="text-[11px] font-bold text-amber-200 bg-amber-500/12 border border-amber-400/35 rounded-lg px-2.5 py-1.5">
                  {isEn
                    ? 'You are currently in a match — interactive spotlight tours run from the Main Menu.'
                    : 'أنت الآن داخل مباراة — الجولات التفاعلية على القوائم تعمل من القائمة الرئيسية.'}
                </div>
              )}
            </div>
          </div>

          {/* Regular Guide Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleCards.map((card) => {
              const Icon = card.icon;
              const canOpen = Boolean(onQuickOpen && card.openTarget && (!inActiveMatch || card.allowInMatch));
              return (
                <div
                  key={card.id}
                  className="rounded-xl border border-white/10 bg-[#0d1526] p-3 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${card.accent}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="text-xs sm:text-sm font-black text-white">
                        {isEn ? card.titleEn : card.titleAr}
                      </h3>
                    </div>
                    <ul className="space-y-1.5 text-[11.5px] text-slate-300 leading-relaxed list-disc ps-4">
                      {(isEn ? card.stepsEn : card.stepsAr).map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>

                  {card.openTarget && (
                    <div className="pt-1 flex items-center justify-between gap-2">
                      {canOpen ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onQuickOpen?.(card.openTarget!);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-[11px] font-black text-white cursor-pointer"
                        >
                          <span>{isEn ? card.openLabelEn : card.openLabelAr}</span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400">
                          {isEn ? 'Available from Main Menu' : 'متاح من القائمة الرئيسية'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Card 6: Quests, Ranked & Controls summary */}
            {topic === 'all' && (
              <div className="rounded-xl border border-white/10 bg-[#0d1526] p-3 flex flex-col justify-between gap-2.5">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg border border-fuchsia-400/45 bg-fuchsia-500/10 text-fuchsia-300 flex items-center justify-center shrink-0">
                      <Trophy className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs sm:text-sm font-black text-white">
                      {isEn ? '6. Ranked MMR, Quests & Basic Driving' : '6. التحديات والرتب وأساسيات القيادة'}
                    </h3>
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-300 leading-relaxed list-disc ps-4">
                    {isEn ? (
                      <>
                        <li>Claim daily login rewards and complete quests in the Competitive Hub for bonus coins & XP.</li>
                        <li>Double-tap Jump while steering to perform an aerial flip shot toward the goal.</li>
                        <li>Press Ball Cam anytime to lock the camera smoothly onto the ball.</li>
                      </>
                    ) : (
                      <>
                        <li>افتح «البطولة والتحديات» يومياً لجمع عملات إضافية ورفع رتبتك التنافسية (MMR).</li>
                        <li>اضغط «قفز» مرتين مع التوجيه لعمل شقلبة قوية لتسديد الكرة أو صد الهجمات.</li>
                        <li>استخدم زر «كاميرا الكرة» لمتابعة الكرة تلقائياً أثناء المراوغة والدفاع.</li>
                      </>
                    )}
                  </ul>
                </div>
                {onQuickOpen && !inActiveMatch && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onQuickOpen('controls');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-[11px] font-black text-white cursor-pointer"
                    >
                      <Gamepad2 className="w-3.5 h-3.5 text-amber-300" />
                      <span>{isEn ? 'View Controls & Keys' : 'عرض أزرار التحكم'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </ScrollSliderPanel>

        {/* Footer */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <span className="text-[11px] font-bold text-slate-400">
            {isEn
              ? 'Tip: You can reopen this guide anytime via "Guide ?" in the menu, Pause screen, or Settings.'
              : 'ملاحظة: يمكنك فتح هذا الدليل بأي وقت من زر «دليل القوائم ؟» أو من قائمة الإيقاف المؤقت أو الإعدادات.'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-black cursor-pointer"
          >
            {isFirstTimeIntro
              ? isEn
                ? 'Got it — Continue'
                : 'فهمت — متابعة'
              : isEn
                ? 'Close Guide'
                : 'إغلاق الدليل'}
          </button>
        </div>
      </div>
    </div>
  );
}
