export type RegularMenusTourStepId =
  | 'm1_play'
  | 'm2_setup'
  | 'm3_liveops'
  | 'm4_friends'
  | 'm5_lan'
  | 'm6_garage'
  | 'm7_settings';

export const REGULAR_MENUS_TOUR_ORDER: ReadonlyArray<RegularMenusTourStepId> = [
  'm1_play',
  'm2_setup',
  'm3_liveops',
  'm4_friends',
  'm5_lan',
  'm6_garage',
  'm7_settings',
];

export interface MenusTourStepMeta {
  id: RegularMenusTourStepId;
  targetIds: string[];
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  primaryCtaAr: string;
  primaryCtaEn: string;
}

export function getMenusTourStepMeta(step: RegularMenusTourStepId): MenusTourStepMeta {
  switch (step) {
    case 'm1_play':
      return {
        id: step,
        targetIds: ['tour-play'],
        titleAr: '1. زر اللعب الفوري (لعب الآن)',
        titleEn: '1. Instant Play Button',
        bodyAr:
          'اضغط هنا للدخول مباشرة إلى مباراة بإعداداتك الحالية (فردي ضد الذكاء الاصطناعي، لاعبين محلياً 2P، أو مع فريقك في اللوبي).',
        bodyEn:
          'Tap here anytime to launch straight into a match using your current mode, arena, and squad lobby.',
        primaryCtaAr: 'التالي: إعدادات المباراة',
        primaryCtaEn: 'Next: Match Setup',
      };
    case 'm2_setup':
      return {
        id: step,
        targetIds: ['tour-setup'],
        titleAr: '2. إعدادات المواجهة والملعب',
        titleEn: '2. Match & Arena Setup',
        bodyAr:
          'من هنا تخصص وضع اللعب (1v1 إلى 4v4 أو تدريب حر)، مظهر وتصميم الملعب، ساعة المباراة، توقيت الإضاءة، وصعوبة وسيارة خصم الـ AI.',
        bodyEn:
          'Customize game mode (1v1–4v4 or Free Play), stadium theme & layout, match clock, lighting time, and AI opponent skill & car.',
        primaryCtaAr: 'التالي: البحث السريع والتصنيف',
        primaryCtaEn: 'Next: Quick Match & Ranks',
      };
    case 'm3_liveops':
      return {
        id: step,
        targetIds: ['tour-liveops'],
        titleAr: '3. البحث السريع، المصنف والمهام',
        titleEn: '3. Quick Match, Ranked & Quests',
        bodyAr:
          'ابحث عن مباراة تنافسية مصنفة Ranked أو سريعة ضد خصوم بمستواك لرفع رتبتك (MMR)، واستلم جوائز الدخول والمهام اليومية.',
        bodyEn:
          'Queue for Ranked or Quick Matches matched to your MMR, climb tiers, and claim daily login & quest coin rewards.',
        primaryCtaAr: 'التالي: الأصدقاء والحساب',
        primaryCtaEn: 'Next: Friends & Sync',
      };
    case 'm4_friends':
      return {
        id: step,
        targetIds: ['tour-friends', 'tour-friends-top'],
        titleAr: '4. الأصدقاء والـ ID وربط الإيميل',
        titleEn: '4. Friends, 6-Digit ID & Cloud Account',
        bodyAr:
          'أضف أصدقاءك أو ادعهم لفريقك (حتى 8 لاعبين) برقم الـ ID السداسي، واربط إيميلك لحفظ تقدمك وسياراتك سحابياً.',
        bodyEn:
          'Add or invite up to 8 friends using 6-digit Player IDs, and link your email for cloud backup.',
        primaryCtaAr: 'التالي: رومات الأوفلاين',
        primaryCtaEn: 'Next: Offline Rooms',
      };
    case 'm5_lan':
      return {
        id: step,
        targetIds: ['tour-lan'],
        titleAr: '5. اللعب أوفلاين (QR والكود القصير)',
        titleEn: '5. Offline & Wi-Fi Rooms (QR & Code)',
        bodyAr:
          'العب مع أصدقائك بجانبك حتى بدون إنترنت عبر باركود الـ QR لنقطة الاتصال، أو عبر كود الغرفة القصير من 4 أرقام.',
        bodyEn:
          'Play side-by-side even offline via Hotspot QR scan, or join via a 4-digit Room Code over Wi-Fi/internet.',
        primaryCtaAr: 'التالي: المتجر والمرآب 3D',
        primaryCtaEn: 'Next: Shop & 3D Garage',
      };
    case 'm6_garage':
      return {
        id: step,
        targetIds: ['tour-garage'],
        titleAr: '6. المتجر والمرآب 3D',
        titleEn: '6. 3D Car Shop & Garage',
        bodyAr:
          'اشترِ سيارات جديدة بالعملات التي تجمعها، وصمّم الألوان والطلاء والوشوم والطواقي والأعلام والعادم والنيترو والجنوط وانفجارات الأهداف.',
        bodyEn:
          'Spend earned coins on new cars and customize paints, decals, 3D hats, flags, boost flames, wheels, and goal explosions.',
        primaryCtaAr: 'التالي: التحكم وجودة الرسوميات',
        primaryCtaEn: 'Next: Controls & Quality',
      };
    case 'm7_settings':
      return {
        id: step,
        targetIds: ['tour-settings'],
        titleAr: '7. التحكم والكاميرا وجودة الأجهزة',
        titleEn: '7. Controls, Camera & Quality Tiers',
        bodyAr:
          'خصّص أزرار الكيبورد/يد التحكم أو أزرار اللمس، واختر مستوى الجرافيكس الأنسب لجهازك (بما فيها وضع الأداء الفائق حتى 60 إطار) وملء الشاشة.',
        bodyEn:
          'Customize keyboard/gamepad or touch layout, tune camera/audio, and pick device graphics tiers (including smooth Ultra Performance mode up to 60 FPS).',
        primaryCtaAr: 'إنهاء دليل القوائم والانطلاق',
        primaryCtaEn: 'Finish Menus Guide',
      };
  }
}

export type ProgressiveTourStepId =
  | 'idle'
  // Phase 1: Post-Training -> Match Setup Customization -> Start AI Match
  | 'p1_open_setup'
  | 'p1_setup_arena'
  | 'p1_setup_time'
  | 'p1_setup_ai_car'
  | 'p1_start_match'
  | 'p1_in_match'
  // Phase 2: Coin Bonus / Milestone -> Mandatory Car Purchase + Full Garage Shop Design
  | 'p2_open_garage'
  | 'p2_buy_car'
  | 'p2_tab_paint'
  | 'p2_tab_decals'
  | 'p2_tab_toppers'
  | 'p2_tab_flags'
  | 'p2_tab_exhaust'
  | 'p2_tab_wheels_fx'
  | 'p2_finish_garage'
  // Phase 3: Email Linking -> Flexible Friends Invite by ID -> Offline QR & 4-Digit Code Rooms
  | 'p3_account_link'
  | 'p3_friends_invite'
  | 'p3_offline_qr'
  | 'p3_offline_code'
  | 'completed';

export interface ProgressiveTourState {
  step: ProgressiveTourStepId;
  active: boolean;
  mandatory: boolean;
  completed: boolean;
  skipped: boolean;
  phase2BonusGranted: boolean;
  isReplay: boolean;
}

export const PROGRESSIVE_TOUR_STORAGE_KEY = 'taime_progressive_tour_v2';
export const MENUS_TOUR_DONE_KEY = 'taime_menus_tour_done_v1';
export const REGULAR_MENUS_GUIDE_DONE_KEY = 'taime_regular_menus_guide_v2';
export const PHASE_1_COMPLETION_COIN_BONUS = 1000;
export const PHASE_2_MIN_COINS_BUDGET = 1650;
export const PHASE_2_AUTO_TRIGGER_COINS = 1200;

export function isRegularMenusGuideDone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(REGULAR_MENUS_GUIDE_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markRegularMenusGuideDone(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REGULAR_MENUS_GUIDE_DONE_KEY, '1');
  } catch {
    // ignore storage restrictions
  }
}

export function clearTourProgressStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PROGRESSIVE_TOUR_STORAGE_KEY);
    window.localStorage.removeItem(MENUS_TOUR_DONE_KEY);
    window.localStorage.removeItem(REGULAR_MENUS_GUIDE_DONE_KEY);
  } catch {
    // ignore storage restrictions
  }
}

export const TOUR_VISIBLE_ORDER: ReadonlyArray<ProgressiveTourStepId> = [
  'p1_open_setup',
  'p1_setup_arena',
  'p1_setup_time',
  'p1_setup_ai_car',
  'p1_start_match',
  'p2_open_garage',
  'p2_buy_car',
  'p2_tab_paint',
  'p2_tab_decals',
  'p2_tab_toppers',
  'p2_tab_flags',
  'p2_tab_exhaust',
  'p2_tab_wheels_fx',
  'p2_finish_garage',
  'p3_account_link',
  'p3_friends_invite',
  'p3_offline_qr',
  'p3_offline_code',
];

const ALL_STEP_IDS = new Set<string>([
  'idle',
  'p1_in_match',
  'completed',
  ...TOUR_VISIBLE_ORDER,
]);

export function getDefaultTourState(): ProgressiveTourState {
  return {
    step: 'idle',
    active: false,
    mandatory: false,
    completed: false,
    skipped: false,
    phase2BonusGranted: false,
    isReplay: false,
  };
}

export function loadProgressiveTourState(): ProgressiveTourState {
  const def = getDefaultTourState();
  if (typeof window === 'undefined') return def;
  try {
    const raw = window.localStorage.getItem(PROGRESSIVE_TOUR_STORAGE_KEY);
    if (!raw) {
      return def;
    }
    const parsed = JSON.parse(raw) as Partial<ProgressiveTourState>;
    const rawStep =
      (parsed.step as string | undefined) === 'p3_offline_rooms' ? 'p3_offline_qr' : parsed.step;
    const step =
      typeof rawStep === 'string' && ALL_STEP_IDS.has(rawStep)
        ? (rawStep as ProgressiveTourStepId)
        : def.step;
    return {
      step,
      active: Boolean(parsed.active) && step !== 'idle' && step !== 'completed',
      mandatory: Boolean(parsed.mandatory),
      completed: Boolean(parsed.completed) || step === 'completed',
      skipped: Boolean(parsed.skipped),
      phase2BonusGranted: Boolean(parsed.phase2BonusGranted),
      isReplay: Boolean(parsed.isReplay),
    };
  } catch {
    return def;
  }
}

export function saveProgressiveTourState(state: ProgressiveTourState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESSIVE_TOUR_STORAGE_KEY, JSON.stringify(state));
    if (state.completed) {
      window.localStorage.setItem(MENUS_TOUR_DONE_KEY, '1');
    }
  } catch {
    // ignore storage restrictions
  }
}

export function buildSkippedTourState(prev?: ProgressiveTourState): ProgressiveTourState {
  return {
    step: 'completed',
    active: false,
    mandatory: false,
    completed: true,
    skipped: true,
    phase2BonusGranted: prev?.phase2BonusGranted ?? false,
    isReplay: false,
  };
}

export function getTourPhaseNumber(step: ProgressiveTourStepId): 1 | 2 | 3 {
  if (step.startsWith('p2_')) return 2;
  if (step.startsWith('p3_')) return 3;
  return 1;
}

export function isMandatoryTourStep(
  step: ProgressiveTourStepId,
  isReplay: boolean
): boolean {
  if (isReplay) return false;
  return step.startsWith('p2_');
}

export interface TourStepMeta {
  id: ProgressiveTourStepId;
  phase: 1 | 2 | 3;
  phaseLabelAr: string;
  phaseLabelEn: string;
  targetIds: string[];
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  actionHintAr?: string;
  actionHintEn?: string;
  primaryCtaAr?: string;
  primaryCtaEn?: string;
  requireTargetClick?: boolean;
  allowInteractiveHole: boolean;
}

export function getTourStepMeta(
  step: ProgressiveTourStepId,
  opts?: { hasAffordableUnownedCar?: boolean; cheapestCarName?: string; cheapestCarPrice?: number }
): TourStepMeta | null {
  switch (step) {
    case 'p1_open_setup':
      return {
        id: step,
        phase: 1,
        phaseLabelAr: 'المرحلة 1/3 · المباراة الأولى ضد الذكاء الاصطناعي',
        phaseLabelEn: 'Phase 1/3 · First AI Match',
        targetIds: ['tour-setup'],
        titleAr: 'خصّص مباراتك الأولى ضد الذكاء الاصطناعي',
        titleEn: 'Customize Your First AI Match',
        bodyAr:
          'بعد انتهاء التدريب، حان وقت مباراتك الأولى ضد الـ AI! افتح «إعدادات المواجهة والملعب» لتخصيص الملعب والساعة والتوقيت وسيارة الخصم.',
        bodyEn:
          'Training complete! Before your first AI match, open "Match & Arena Setup" to customize the stadium, clock, time of day, and AI opponent car.',
        actionHintAr: 'اضغط الزر المضاء «إعدادات المواجهة والملعب» أو زر المتابعة',
        actionHintEn: 'Tap the highlighted setup button or Continue',
        primaryCtaAr: 'فتح إعدادات المباراة',
        primaryCtaEn: 'Open Match Setup',
        allowInteractiveHole: true,
      };
    case 'p1_setup_arena':
      return {
        id: step,
        phase: 1,
        phaseLabelAr: 'المرحلة 1/3 · تخصيص الملعب',
        phaseLabelEn: 'Phase 1/3 · Stadium Customization',
        targetIds: ['tour-setup-arena'],
        titleAr: 'اختر مظهر وحجم الملعب',
        titleEn: 'Choose Stadium Theme & Arena Size',
        bodyAr:
          'جرّب التبديل بين مظاهر الملعب الثلاثة (طوكيو النيون، الواحة الشمسية، المحطة المدارية) واختر التصميم والحجم المناسب من بين 7 ملاعب مختلفة.',
        bodyEn:
          'Switch between 3 stadium themes (Neon Tokyo, Solar Oasis, Orbital Station) and pick from 7 arena layouts and sizes.',
        actionHintAr: 'اختر الملعب المفضل لديك ثم اضغط التالي',
        actionHintEn: 'Pick your preferred stadium & layout, then tap Next',
        primaryCtaAr: 'التالي: الساعة والتوقيت',
        primaryCtaEn: 'Next: Clock & Time',
        allowInteractiveHole: true,
      };
    case 'p1_setup_time':
      return {
        id: step,
        phase: 1,
        phaseLabelAr: 'المرحلة 1/3 · الساعة والتوقيت',
        phaseLabelEn: 'Phase 1/3 · Clock & Lighting',
        targetIds: ['tour-setup-time'],
        titleAr: 'حدد ساعة المباراة وتوقيت الإضاءة',
        titleEn: 'Set Match Clock & Time of Day',
        bodyAr:
          'اختر مدة ساعة المباراة (3 أو 5 دقائق)، وحدد توقيت السماء والأجواء (صباح، غروب، نهار، مساء، ليل) كما تحب.',
        bodyEn:
          'Choose match duration (3:00 or 5:00 minutes) and sky lighting time of day (Dawn, Sunset, Day, Dusk, or Night).',
        actionHintAr: 'عدّل الساعة أو التوقيت ثم انتقل لاختيار خصم الـ AI',
        actionHintEn: 'Pick duration & lighting, then continue to AI setup',
        primaryCtaAr: 'التالي: سيارة وذكاء الخصم',
        primaryCtaEn: 'Next: AI Car & Skill',
        allowInteractiveHole: true,
      };
    case 'p1_setup_ai_car':
      return {
        id: step,
        phase: 1,
        phaseLabelAr: 'المرحلة 1/3 · خصم الذكاء الاصطناعي',
        phaseLabelEn: 'Phase 1/3 · AI Rival Setup',
        targetIds: ['tour-setup-ai'],
        titleAr: 'غيّر صعوبة وسيارة خصم الـ AI',
        titleEn: 'Set AI Difficulty & Rival Car',
        bodyAr:
          'لأن خصمك ذكاء اصطناعي (AI)، يمكنك ضبط مستوى صعوبته (من سهل إلى مستحيل) وتغيير السيارة التي يقودها ضدك في الملعب!',
        bodyEn:
          'Because your rival is AI, you can tune AI difficulty (Easy to Impossible) AND choose which car chassis your AI opponent drives!',
        actionHintAr: 'اختر مستوى الذكاء وسيارة الخصم ثم تابع للانطلاق',
        actionHintEn: 'Choose AI difficulty and rival car, then continue',
        primaryCtaAr: 'التالي: ابدأ المباراة',
        primaryCtaEn: 'Next: Kickoff',
        allowInteractiveHole: true,
      };
    case 'p1_start_match':
      return {
        id: step,
        phase: 1,
        phaseLabelAr: 'المرحلة 1/3 · انطلاق المباراة',
        phaseLabelEn: 'Phase 1/3 · Kickoff!',
        targetIds: ['tour-setup-play', 'tour-play'],
        titleAr: 'ابدأ مباراتك الأولى ضد الذكاء الاصطناعي',
        titleEn: 'Start Your First AI Match',
        bodyAr:
          'ممتاز! اضغط «ابدأ المباراة بهذه الإعدادات» لتلعب أول مواجهة كاملة وتربح عملات ذهبية تفتح لك أول سيارة جديدة وتصميمها.',
        bodyEn:
          'Awesome! Tap "Start Match with Settings" to play your first full AI match and earn coins to buy & design your new car.',
        actionHintAr: 'اضغط زر البدء المضاء للانطلاق إلى الملعب',
        actionHintEn: 'Tap the highlighted Start button',
        primaryCtaAr: 'ابدأ المباراة الآن',
        primaryCtaEn: 'Start Match Now',
        requireTargetClick: true,
        allowInteractiveHole: true,
      };

    // ===== PHASE 2 (Mandatory Car Purchase + Full Shop Walkthrough) =====
    case 'p2_open_garage':
      return {
        id: step,
        phase: 2,
        phaseLabelAr: 'المرحلة 2/3 · إلزامي: أول سيارة وتصميم',
        phaseLabelEn: 'Phase 2/3 · Required: First Car & Design',
        targetIds: ['tour-garage'],
        titleAr: 'جمعت عملات رائعة! حان وقت سيارتك الجديدة',
        titleEn: 'Great Coin Stash! Unlock Your First New Car',
        bodyAr:
          'أصبح لديك الآن رصيد ممتاز! الدخول إلى «المتجر والمرآب 3D» مطلوب الآن لتشتري أول سيارة جديدة وتصممها وتجرب أقسام المتجر كلها.',
        bodyEn:
          'You now have plenty of coins! Enter "Shop & 3D Garage" to buy your first new car and customize it across every shop category.',
        actionHintAr: 'اضغط على زر «المتجر والمرآب 3D» المضاء للمتابعة',
        actionHintEn: 'Tap the highlighted Shop & 3D Garage button',
        primaryCtaAr: 'دخول المتجر والمرآب',
        primaryCtaEn: 'Enter Shop & Garage',
        requireTargetClick: true,
        allowInteractiveHole: true,
      };
    case 'p2_buy_car':
      return opts?.hasAffordableUnownedCar
        ? {
            id: step,
            phase: 2,
            phaseLabelAr: 'المرحلة 2/3 · شراء أول سيارة (إلزامي)',
            phaseLabelEn: 'Phase 2/3 · Buy First Car (Required)',
            targetIds: ['tour-buy-first-car', 'tour-garage-cars-grid'],
            titleAr: `اشترِ أول سيارة لك${opts.cheapestCarName ? ` (${opts.cheapestCarName})` : ''}`,
            titleEn: `Buy Your First Car${opts.cheapestCarName ? ` (${opts.cheapestCarName})` : ''}`,
            bodyAr: opts.cheapestCarPrice
              ? `معك عملات كافية الآن! اضغط زر الشراء (${opts.cheapestCarPrice} عملة) في البطاقة المضاءة لامتلاك سيارتك الجديدة والانتقال لتصميمها في كل أقسام المتجر.`
              : 'اضغط زر الشراء بالعملات داخل البطاقة المضاءة لفتح أول سيارة جديدة والبدء بتصميمها.',
            bodyEn: opts.cheapestCarPrice
              ? `You have enough coins! Tap the ${opts.cheapestCarPrice} Coins buy button on the highlighted car to unlock it and customize every section.`
              : 'Tap the purchase button on the highlighted car card to unlock it and start designing.',
            actionHintAr: 'اضغط زر الشراء بالعملات داخل البطاقة المضاءة',
            actionHintEn: 'Tap the Coins purchase button on the card',
            requireTargetClick: true,
            allowInteractiveHole: true,
          }
        : {
            id: step,
            phase: 2,
            phaseLabelAr: 'المرحلة 2/3 · اختيار السيارة',
            phaseLabelEn: 'Phase 2/3 · Select Car',
            targetIds: ['tour-garage-cars-grid'],
            titleAr: 'اختر سيارتك لتصميمها بالكامل',
            titleEn: 'Pick Your Car to Customize',
            bodyAr:
              'اختر السيارة التي تريد تصميمها من الأسطول ثم انتقل لتخصيص الألوان والوشوم والطواقي والأعلام والعادم والجنوط.',
            bodyEn:
              'Select any owned car from your fleet and walk through every customization section in the shop.',
            primaryCtaAr: 'بدء التصميم في المتجر',
            primaryCtaEn: 'Start Shop Design',
            allowInteractiveHole: true,
          };
    case 'p2_tab_paint':
      return {
        id: step,
        phase: 2,
        phaseLabelAr: 'المرحلة 2/3 · أقسام المتجر (1/6)',
        phaseLabelEn: 'Phase 2/3 · Shop Design (1/6)',
        targetIds: ['tour-garage-catalog'],
        titleAr: '1. الألوان والطلاء وزوائد الهيكل ولوحة الاسم',
        titleEn: '1. Paint, Colors, Aero & Rear Plate',
        bodyAr:
          'في هذا القسم: اختر لون الهيكل ولون الخطوط أو اشترِ ألواناً ونوع طلاء جديد (لامع، ميتاليك، مطفي)، وزوائد الهيكل، ولوحة السيارة الخلفية 3D.',
        bodyEn:
          'Pick or buy primary & accent paint colors, PBR finishes (gloss, metallic, matte), aero kits, and your 3D rear plate.',
        actionHintAr: 'غيّر اللون أو اشترِ طلاءً وشاهد النتيجة 3D ثم اضغط التالي',
        actionHintEn: 'Pick or buy colors/paint, preview 3D, then tap Next',
        primaryCtaAr: 'التالي: قسم الوشوم',
        primaryCtaEn: 'Next: Decals',
        allowInteractiveHole: true,
      };
    case 'p2_tab_decals':
      return {
        id: step,
        phase: 2,
        phaseLabelAr: 'المرحلة 2/3 · أقسام المتجر (2/6)',
        phaseLabelEn: 'Phase 2/3 · Shop Design (2/6)',
        targetIds: ['tour-garage-catalog'],
        titleAr: '2. الوشوم والملصقات ولون الحبر (Decals)',
        titleEn: '2. Decals, Wraps & Ink Color',
        bodyAr:
          'من قسم الوشوم: جهّز أو اشترِ أول وشم رياضي لسيارتك مثل خطوط السباق واللهب أو الصقر، واختر لون الوشم الذي يبرز تصميمها.',
        bodyEn:
          'Equip or buy your first decal wrap (racing stripes, flames, falcon crest, etc.) and choose the decal ink color.',
        actionHintAr: 'اختر أو اشترِ وشماً من القائمة ثم اضغط التالي',
        actionHintEn: 'Equip or buy a decal style, then tap Next',
        primaryCtaAr: 'التالي: قسم الطواقي',
        primaryCtaEn: 'Next: Hats',
        allowInteractiveHole: true,
      };
    case 'p2_tab_toppers':
      return {
        id: step,
        phase: 2,
        phaseLabelAr: 'المرحلة 2/3 · أقسام المتجر (3/6)',
        phaseLabelEn: 'Phase 2/3 · Shop Design (3/6)',
        targetIds: ['tour-garage-catalog'],
        titleAr: '3. الطواقي والقبعات 3D (Hats)',
        titleEn: '3. 3D Roof Hats & Toppers',
        bodyAr:
          'من قسم الطواقي: اشترِ أو عاين أول طاقية 3D توضع فوق سقف سيارتك (مثل الكاب، الشماغ، الخوذة أو التاج) لتظهر في الملعب!',
        bodyEn:
          'Buy or preview your first 3D roof hat (cap, helmet, crown, or fin) mounted live on top of your car!',
        actionHintAr: 'اختر أو اشترِ طاقية من القائمة ثم اضغط التالي',
        actionHintEn: 'Preview or buy a roof hat, then tap Next',
        primaryCtaAr: 'التالي: قسم الأعلام',
        primaryCtaEn: 'Next: Flags',
        allowInteractiveHole: true,
      };
    case 'p2_tab_flags':
      return {
        id: step,
        phase: 2,
        phaseLabelAr: 'المرحلة 2/3 · أقسام المتجر (4/6)',
        phaseLabelEn: 'Phase 2/3 · Shop Design (4/6)',
        targetIds: ['tour-garage-catalog'],
        titleAr: '4. الأعلام والأنتينا 3D (Flags)',
        titleEn: '4. World Flags & 3D Antennas',
        bodyAr:
          'ابحث عن علم بلدك المفضل أو اشترِ أنتينا 3D مميزة ترفرف خلف السيارة طوال المباراة.',
        bodyEn:
          'Search for your country flag or unlock a 3D antenna that waves behind your car in every match.',
        actionHintAr: 'تصفح أو اشترِ علماً أو أنتينا ثم تابع',
        actionHintEn: 'Pick or buy a flag or antenna, then continue',
        primaryCtaAr: 'التالي: التيربو والعادم',
        primaryCtaEn: 'Next: Boost & Exhaust',
        allowInteractiveHole: true,
      };
    case 'p2_tab_exhaust':
      return {
        id: step,
        phase: 2,
        phaseLabelAr: 'المرحلة 2/3 · أقسام المتجر (5/6)',
        phaseLabelEn: 'Phase 2/3 · Shop Design (5/6)',
        targetIds: ['tour-garage-catalog'],
        titleAr: '5. النيترو وأنابيب العادم والدخان',
        titleEn: '5. Boost Flame, Exhaust & Smoke',
        bodyAr:
          'اختر شكل أنابيب العادم ولون الدخان ولون لهب النيترو النفاث الذي يشتعل من سيارتك عند استخدام السرعة القصوى!',
        bodyEn:
          'Customize exhaust pipe style, smoke density & color, and the rocket boost flame color!',
        actionHintAr: 'جرّب لهب النيترو وألوان الدخان ثم تابع',
        actionHintEn: 'Try exhaust & boost flames live, then continue',
        primaryCtaAr: 'التالي: الجنوط وانفجارات الأهداف',
        primaryCtaEn: 'Next: Wheels & Goal FX',
        allowInteractiveHole: true,
      };
    case 'p2_tab_wheels_fx':
      return {
        id: step,
        phase: 2,
        phaseLabelAr: 'المرحلة 2/3 · أقسام المتجر (6/6)',
        phaseLabelEn: 'Phase 2/3 · Shop Design (6/6)',
        targetIds: ['tour-garage-catalog'],
        titleAr: '6. الجنوط وانفجارات الأهداف 3D',
        titleEn: '6. Wheel Rims & 3D Goal Explosions',
        bodyAr:
          'اختر تصميم الجنوط ومعدنها ولونها، وشاهد وفعّل انفجارات الأهداف الاحتفالية 3D التي تنفجر في الملعب عند تسجيلك هدفاً!',
        bodyEn:
          'Select wheel rim styles, finishes, and colors, plus preview or unlock 3D Goal Explosions!',
        actionHintAr: 'أنهِ لمساتك الأخيرة ثم انتقل لحفظ السيارة',
        actionHintEn: 'Finish wheel & goal FX touches, then save',
        primaryCtaAr: 'حفظ وإنهاء التصميم',
        primaryCtaEn: 'Save & Finish Build',
        allowInteractiveHole: true,
      };
    case 'p2_finish_garage':
      return {
        id: step,
        phase: 2,
        phaseLabelAr: 'المرحلة 2/3 · حفظ تصميمك',
        phaseLabelEn: 'Phase 2/3 · Save Custom Build',
        targetIds: ['tour-garage-done'],
        titleAr: 'اضغط «حفظ» لتأكيد سيارتك الجديدة',
        titleEn: 'Tap "Done" to Save Your Custom Car',
        bodyAr:
          'تصميمك أصبح جاهزاً! اضغط زر «حفظ» المضاء للخروج من المرآب والانتقال لآخر مرحلة: ربط الإيميل، دعوة الأصدقاء، ورومات الأوفلاين.',
        bodyEn:
          'Your build is ready! Tap the highlighted "Done" button to exit and enter the final phase: Account, Friends & Offline Rooms.',
        actionHintAr: 'اضغط زر حفظ المضاء بالأعلى',
        actionHintEn: 'Tap the highlighted Done button',
        primaryCtaAr: 'حفظ والانتقال للمرحلة 3',
        primaryCtaEn: 'Save & Go to Phase 3',
        requireTargetClick: true,
        allowInteractiveHole: true,
      };

    // ===== PHASE 3 (Email + Flexible ID Friends + Offline QR + Room Code) =====
    case 'p3_account_link':
      return {
        id: step,
        phase: 3,
        phaseLabelAr: 'المرحلة 3/3 · ربط الإيميل والحساب',
        phaseLabelEn: 'Phase 3/3 · Link Email & Cloud Save',
        targetIds: ['tour-account-link'],
        titleAr: 'سجّل بإيميلك لحفظ سياراتك وعملاتك',
        titleEn: 'Link Your Email for Cloud Save',
        bodyAr:
          'ادخل هنا وسجّل بحسابك (Google / الإيميل) لحفظ سياراتك وعملاتك ومستواك وأصدقائك سحابياً تلقائياً حتى لا يضيع تقدمك إذا بدّلت جهازك.',
        bodyEn:
          'Sign in with your Google/email account here to back up your cars, coins, rank, and friends across any device automatically.',
        actionHintAr: 'يمكنك تسجيل الدخول بالإيميل الآن أو المتابعة فوراً',
        actionHintEn: 'Sign in anytime or continue right away',
        primaryCtaAr: 'فهمت · التالي: دعوة الأصدقاء',
        primaryCtaEn: 'Got it · Next: Friends by ID',
        allowInteractiveHole: true,
      };
    case 'p3_friends_invite':
      return {
        id: step,
        phase: 3,
        phaseLabelAr: 'المرحلة 3/3 · الأصدقاء (اختياري ومرن)',
        phaseLabelEn: 'Phase 3/3 · Friends by ID (Flexible)',
        targetIds: ['tour-friends-invite'],
        titleAr: 'أضف وادعُ أصدقاءك برقم الـ ID',
        titleEn: 'Add & Invite Friends with 6-Digit ID',
        bodyAr:
          'لإضافة صديق أو دعوته إلى فريقك: اكتب رقم الـ ID المكون من 6 أرقام واضغط «إضافة» أو «دعوة». هذه الخطوة مرنة ولن توقف اللعبة أبداً إذا لم يكن معك ID صديقك حالياً!',
        bodyEn:
          'Enter a friend’s 6-digit Player ID here and tap Add or Invite. This step is completely optional and never blocks your game if you do not have an ID handy!',
        actionHintAr: 'خطوة مرنة — اضغط التالي للمتابعة في أي وقت',
        actionHintEn: 'Non-blocking — tap Next anytime even without a friend ID',
        primaryCtaAr: 'التالي: رومات الأوفلاين QR',
        primaryCtaEn: 'Next: Offline QR Rooms',
        allowInteractiveHole: true,
      };
    case 'p3_offline_qr':
      return {
        id: step,
        phase: 3,
        phaseLabelAr: 'المرحلة 3/3 · رومات الأوفلاين (QR)',
        phaseLabelEn: 'Phase 3/3 · Offline Rooms (QR Code)',
        targetIds: ['tour-lan-offline-rooms', 'tour-lan-rooms-switcher'],
        titleAr: 'رومات الأوفلاين عبر باركود الـ QR',
        titleEn: 'Create & Join Offline Rooms via QR',
        bodyAr:
          'للعب مع أصدقائك بجانبك حتى بدون إنترنت (نقطة اتصال أو واي فاي): من تبويب «باركود أوفلاين QR»، ينشئ المضيف غرفة ليظهر باركود QR، ويمسحه الضيف بالكاميرا أو الصورة للانضمام فوراً!',
        bodyEn:
          'To play nearby even offline via Hotspot/Wi-Fi: in the "Offline QR" tab, Host creates a room QR and Guests scan it with their camera or image to join immediately!',
        actionHintAr: 'القائمة مفتوحة أمامك على تبويب الـ QR — اضغط التالي لطريقة الكود',
        actionHintEn: 'QR menu is live right here — tap Next for Room Code mode',
        primaryCtaAr: 'التالي: الرومات بالكود (4 أرقام)',
        primaryCtaEn: 'Next: 4-Digit Room Code',
        allowInteractiveHole: true,
      };
    case 'p3_offline_code':
      return {
        id: step,
        phase: 3,
        phaseLabelAr: 'المرحلة 3/3 · الرومات بالكود القصير',
        phaseLabelEn: 'Phase 3/3 · Rooms via 4-Digit Code',
        targetIds: ['tour-lan-offline-rooms', 'tour-lan-rooms-switcher'],
        titleAr: 'إنشاء ودخول الغرف بالكود (4 أرقام)',
        titleEn: 'Host & Join via 4-Digit Room Code',
        bodyAr:
          'وهذه طريقة الكود السريع: ينشئ المضيف غرفة بكود من 4 أرقام، ويدخل الضيف على «دخول غرفة (ضيف)» ويكتب الكود لينضم معك للملعب مباشرة!',
        bodyEn:
          'And here is the Room Code method: Host creates a 4-digit room code, and Guests switch to Join Room and type the code to enter your match!',
        actionHintAr: 'اكتملت جولة اللعبة بنجاح — انطلق واستمتع باللعب!',
        actionHintEn: 'All onboarding complete — enjoy the game!',
        primaryCtaAr: 'إنهاء الجولة والانطلاق للعب!',
        primaryCtaEn: 'Finish Tour & Play!',
        allowInteractiveHole: true,
      };
    default:
      return null;
  }
}
