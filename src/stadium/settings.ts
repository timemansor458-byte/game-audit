import {
  ArenaLayoutId,
  ArenaThemeId,
  AtmospherePresetId,
  BoostColorId,
  CarCatalogItem,
  CarCustomization,
  CarDecalPreset,
  CarDecalsByModel,
  CarModelId,
  ChassisTrimStyleId,
  ColorWheelSlotId,
  ControlAction,
  DecalStyleId,
  DevicePlatform,
  DifficultyId,
  ExhaustStyleId,
  GameModeId,
  GamepadBindingAction,
  GamepadBindings,
  GoalExplosionId,
  KeyBindings,
  MatchSizeId,
  MobileButtonId,
  MobileHudConfig,
  PaintFinishId,
  QualityPresetId,
  SplitScreenLayout,
  TopperStyleId,
  UnlockedPartsState,
  WeatherPresetId,
  WheelFinishId,
  WheelStyleId,
} from './types';
import { isValidAntennaId, isValidDecalStyle, isValidTopperStyle } from './cosmeticsData';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  sanitizeNotificationPreferences,
  type NotificationPreferences,
} from './notificationTypes';

// Exact Car Box Collider Half-Extents matching 3D visual meshes (unified 1.70x car scale):
const ENTITY_SCALE = 1.70;
const OCTANE_HALF_W = (33.15 * 0.0254) * 0.5 * 1.01 * ENTITY_SCALE; // 0.7228 m
const OCTANE_HALF_L = (46.46 * 0.0254) * 0.5 * 1.00 * ENTITY_SCALE; // 1.0030 m (exact targetLength * 0.5)
const OCTANE_HALF_H = (14.24 * 0.0254) * 0.5 * 1.06 * ENTITY_SCALE; // 0.3260 m

const DOMINUS_HALF_W = (32.79 * 0.0254) * 0.5 * 1.01 * ENTITY_SCALE; // 0.7150 m
const DOMINUS_HALF_L = (50.37 * 0.0254) * 0.5 * 1.00 * ENTITY_SCALE; // 1.0875 m (exact targetLength * 0.5)
const DOMINUS_HALF_H = (12.32 * 0.0254) * 0.5 * 1.06 * ENTITY_SCALE; // 0.2821 m

export const CAR_CATALOG: ReadonlyArray<CarCatalogItem> = [
  {
    id: 'octane',
    name: 'أوكتين الكلاسيكية',
    category: 'sport',
    tierLabel: 'قياسية',
    tagline: 'هيكل متوازن ومثالي للمبتدئين والمحترفين',
    perk: 'أداء متعادل في السرعة + Hitbox قياسي متوازن للدريبل والتسديد',
    price: 500,
    defaultBodyColor: '#0b57c4',
    defaultAccentColor: '#38bdf8',
    stats: { speed: 90, accel: 90, power: 90, control: 92 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'dominus',
    name: 'دومينوس GT',
    category: 'muscle',
    tierLabel: 'رياضية',
    tagline: 'سيارة عضلات مسطحة للتسديدات ورفع الكرة',
    perk: 'نفس السرعة والقوة التنافسية + هيكل طويل ومسطح للتمريرات (Flicks)',
    price: 750,
    defaultBodyColor: '#dc2626',
    defaultAccentColor: '#fbbf24',
    stats: { speed: 90, accel: 90, power: 93, control: 89 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'fennec',
    name: 'فينيك تيربو',
    category: 'sport',
    tierLabel: 'هجومية',
    tagline: 'هاتشباك عملية تطابق حدود الـ Hitbox بدقة',
    perk: 'أداء متعادل 100% + شكل صندوقي يسهل قراءة لمس الكرة بالملعب',
    price: 1400,
    defaultBodyColor: '#0284c7',
    defaultAccentColor: '#4ade80',
    stats: { speed: 90, accel: 90, power: 90, control: 94 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'cyclone',
    name: 'سايكلون R',
    category: 'supercar',
    tierLabel: 'سوبركار',
    tagline: 'انسيابية رياضية منخفضة لاعتراض الكرات الأرضية',
    perk: 'أداء متعادل 100% + هيكل عريض ومنخفض ممتاز في التحديات الهوائية',
    price: 2400,
    defaultBodyColor: '#6d28d9',
    defaultAccentColor: '#38bdf8',
    stats: { speed: 90, accel: 90, power: 92, control: 90 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'veneno',
    name: 'كاسر الشفق X',
    category: 'supercar',
    tierLabel: 'أسطورية',
    tagline: 'تصميم خارق هجومي حاد الزوايا للمباريات التنافسية',
    perk: 'أداء متكافئ عادِل بدون أفضلية سرعة + هيكل عريض ومميز بصرياً',
    price: 3800,
    defaultBodyColor: '#1e293b',
    defaultAccentColor: '#f87171',
    stats: { speed: 90, accel: 90, power: 92, control: 91 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'breakout',
    name: 'بريك أوت S',
    category: 'sport',
    tierLabel: 'احترافية',
    tagline: 'مقدمة حادة منخفضة مثالية للتحكم الجوي (Air Dribble)',
    perk: 'أطول وأعرض Hitbox مسطّح للتمريرات الهوائية والتسديدات الدقيقة',
    price: 1100,
    defaultBodyColor: '#0284c7',
    defaultAccentColor: '#f8fafc',
    stats: { speed: 90, accel: 91, power: 92, control: 93 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'merc',
    name: 'ميرك فان المدرّعة',
    category: 'offroad',
    tierLabel: 'مدرّعة',
    tagline: 'شاحنة قتالية مرتفعة السقف لصد الكرات والتحديات القريبة',
    perk: 'أعلى واجهة أمامية (Hitbox مرتفع) للفوز بالـ 50/50 وصدّ الأهداف',
    price: 950,
    defaultBodyColor: '#059669',
    defaultAccentColor: '#fbbf24',
    stats: { speed: 89, accel: 90, power: 95, control: 88 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H * 1.12,
    },
  },
  {
    id: 'takumi',
    name: 'تاكومي RXT',
    category: 'sport',
    tierLabel: 'تيربو يابانية',
    tagline: 'كوبيه يابانية مدمجة بانعطاف حاد وثبات عالي',
    perk: 'نفس جسم أوكتين المتوازن مع استجابة بصرية سريعة في الدريبل',
    price: 1650,
    defaultBodyColor: '#dc2626',
    defaultAccentColor: '#38bdf8',
    stats: { speed: 90, accel: 92, power: 90, control: 94 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'scarab',
    name: 'سكاراب باجي الصحراء',
    category: 'vip',
    tierLabel: 'متجر خاص VIP',
    tagline: 'مركبة استكشاف كروية حصرية بعجلات عملاقة وقبة بانورامية ونفاثات مزدوجة',
    perk: 'حصرية VIP · تصميم كروي فريد بقفص حماية وتجاوب خارق حول الكرة',
    price: 7200,
    isStoreExclusive: true,
    storePackageId: 'SCARAB_VIP',
    storePriceLabel: '$5.99',
    defaultBodyColor: '#ea580c',
    defaultAccentColor: '#fbbf24',
    stats: { speed: 95, accel: 96, power: 94, control: 97 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'jager',
    name: 'ياغر 619 GT',
    category: 'sport',
    tierLabel: 'رياضية',
    tagline: 'كوبيه أوروبية فاخرة بانحناء مثالي لرفع الكرات',
    perk: 'هيكل Dominus طويل متوازن يجمع بين الدريبل والقوة',
    price: 2200,
    defaultBodyColor: '#cbd5e1',
    defaultAccentColor: '#0ea5e9',
    stats: { speed: 91, accel: 90, power: 92, control: 92 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'mantis',
    name: 'مانتيس فورمولا',
    category: 'track',
    tierLabel: 'أسطورية',
    tagline: 'سيارة فورمولا فائقة الانخفاض بهيكل لوحي عريض',
    perk: 'لوح منخفض جداً لتمرير الكرة بالهواء وتسديدات صاروخية',
    price: 2800,
    defaultBodyColor: '#1e293b',
    defaultAccentColor: '#fbbf24',
    stats: { speed: 92, accel: 91, power: 94, control: 91 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'ripper',
    name: 'ريبر الصحراوية',
    category: 'muscle',
    tierLabel: 'مدرّعة',
    tagline: 'مقاتلة عضلات بسوبرتشارجر V8 وصدام هجومي شرس',
    perk: 'ثبات ممتاز عند التصادم وهيكل دومينوس القتالي القوي',
    price: 3200,
    requiredLevel: 8,
    defaultBodyColor: '#7c2d12',
    defaultAccentColor: '#f87171',
    stats: { speed: 90, accel: 91, power: 95, control: 90 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'viper_acr',
    name: 'سهم النيزك النفاث',
    category: 'track',
    tierLabel: 'نفاثة أرضية',
    tagline: 'مركبة سرعة قياسية بهيكل صاروخي وزعنفة طائرة مقاتلة ومحركَي حارق لاحق',
    perk: 'مقدمة صاروخية طويلة لتسديدات القوس البعيدة والانطلاق السريع',
    price: 2600,
    defaultBodyColor: '#b91c1c',
    defaultAccentColor: '#f8fafc',
    stats: { speed: 95, accel: 93, power: 95, control: 91 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'huracan_gt3',
    name: 'دبابة الساحة المجنزرة',
    category: 'offroad',
    tierLabel: 'مدرّعة مجنزرة',
    tagline: 'دبابة هجومية بجنازير جانبية وجرّافة أمامية وبرج مدفعَي بلازما مضيئين',
    perk: 'هيبة كاملة في الملعب وثبات مرعب في الالتحامات المباشرة وصدّ الكرات',
    price: 3400,
    defaultBodyColor: '#15803d',
    defaultAccentColor: '#fde047',
    stats: { speed: 92, accel: 92, power: 99, control: 91 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'gtr_nismo',
    name: 'شبح طوكيو القرمزي',
    category: 'sport',
    tierLabel: 'توربو شوارع',
    tagline: 'كوبيه دفع رباعي بشبك أمامي ضخم وحواف حمراء قرمزية وسقف كربوني',
    perk: 'تناسق ممتاز في الدريبل والانعطاف السريع حول الكرة',
    price: 2300,
    defaultBodyColor: '#e2e8f0',
    defaultAccentColor: '#ef4444',
    stats: { speed: 92, accel: 94, power: 91, control: 94 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'mustang_dark',
    name: 'الفارس الأسود V8',
    category: 'muscle',
    tierLabel: 'عضلات حديثة',
    tagline: 'كوبيه عضلات بسوبرتشارجر كروم بارز وفتحات خلفية وجناح ذيل بطة',
    perk: 'قوة فليك وتسديد عاليتان مع ثبات ممتاز في المواجهات المباشرة',
    price: 1800,
    defaultBodyColor: '#1e3a8a',
    defaultAccentColor: '#38bdf8',
    stats: { speed: 91, accel: 91, power: 94, control: 90 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'raptor_baja',
    name: 'صقر الكثبان 4×4',
    category: 'offroad',
    tierLabel: 'بيك أب صحراوي',
    tagline: 'شاحنة بيك أب مفتوحة الصندوق بإطار احتياطي و5 كشافات سقف فولاذية',
    perk: 'ارتفاع إضافي لصد الكرات الهوائية والفوز بالالتحامات القوية',
    price: 2100,
    defaultBodyColor: '#d97706',
    defaultAccentColor: '#0f172a',
    stats: { speed: 90, accel: 92, power: 95, control: 89 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H * 1.1,
    },
  },
  {
    id: 'monza_lmp',
    name: 'قرش العاصفة S1',
    category: 'track',
    tierLabel: 'نموذج تحمل',
    tagline: 'نموذج سباق بزعنفة قرش مركزية كاملة وقمرة فقاعية فائقة الانسيابية',
    perk: 'هيكل سباق طويل مثالي للتحكم بالكرة على السقف والتسديد الجوي',
    price: 3600,
    defaultBodyColor: '#f8fafc',
    defaultAccentColor: '#dc2626',
    stats: { speed: 96, accel: 94, power: 93, control: 94 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'countach_88',
    name: 'موجة الثمانينات 88',
    category: 'supercar',
    tierLabel: 'كلاسيك ريترو',
    tagline: 'إسفين ريترو أسطوري بمصابيح منبثقة مرفوعة وجناح دلتا كلاسيكي',
    perk: 'زاوية أنف حادة تمنح ضربات نظيفة ومباشرة نحو المرمى',
    price: 2900,
    defaultBodyColor: '#eab308',
    defaultAccentColor: '#1e293b',
    stats: { speed: 93, accel: 91, power: 93, control: 91 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'impreza_wrc',
    name: 'إعصار الرالي الذهبي',
    category: 'offroad',
    tierLabel: 'رالي عالمي',
    tagline: 'مقاتلة طرق وعرة بكشافات أمامية رباعية وواقيات طين حمراء وجناح مضاعف',
    perk: 'ثبات هاتشباك متوازن وسهولة فائقة في الدريبل والانعطاف',
    price: 1950,
    defaultBodyColor: '#1d4ed8',
    defaultAccentColor: '#facc15',
    stats: { speed: 91, accel: 93, power: 91, control: 95 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'corvette_z06',
    name: 'لهب الجحيم تارغا',
    category: 'supercar',
    tierLabel: 'سوبركار V8',
    tagline: 'سقف تارغا أسود ومحرك وسطي أحمر مضيء وفتحات جانبية عميقة',
    perk: 'انسيابية ممتازة للمراوغة السريعة وتسديدات الـ Half-Volley',
    price: 3300,
    defaultBodyColor: '#ea580c',
    defaultAccentColor: '#0f172a',
    stats: { speed: 94, accel: 93, power: 94, control: 92 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'porsche_918',
    name: 'نجمة الأفق المكشوفة',
    category: 'supercar',
    tierLabel: 'رودستر مكشوفة',
    tagline: 'سيارة مكشوفة السقف بالكامل بعوادم علوية مزدوجة ومقاعد سباق ظاهرة',
    perk: 'توازن أيروديناميكي مذهل في الطيران واستلام الكرات المرتفعة',
    price: 4100,
    defaultBodyColor: '#94a3b8',
    defaultAccentColor: '#84cc16',
    stats: { speed: 96, accel: 96, power: 93, control: 95 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'bugatti_chiron',
    name: 'إمبراطور السرعة',
    category: 'supercar',
    tierLabel: 'هايبركار فائقة',
    tagline: 'هيكل ثنائي اللون مع قوس كروم جانبي ضخم ومصابيح رباعية جليدية',
    perk: 'فخامة عالية مع هيكل مسطح مثالي للتمريرات الصاروخية',
    price: 4500,
    requiredLevel: 6,
    defaultBodyColor: '#0f172a',
    defaultAccentColor: '#0ea5e9',
    stats: { speed: 98, accel: 95, power: 95, control: 93 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'valkyrie_amr',
    name: 'الشبح الطائر بلازما',
    category: 'track',
    tierLabel: 'مركبة دلتا',
    tagline: 'جناح شبح مثلثي مستقبلي بمفاعل بلازما مضيء و3 محركات حلقية خلفية',
    perk: 'تصميم فضائي خارق للتحكم الجوي المتقدم والتسديدات الدقيقة',
    price: 4900,
    requiredLevel: 10,
    defaultBodyColor: '#064e3b',
    defaultAccentColor: '#a3e635',
    stats: { speed: 97, accel: 97, power: 94, control: 97 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'rubicon_4x4',
    name: 'قاهر الجبال 4×4',
    category: 'offroad',
    tierLabel: 'دفع رباعي مرتفع',
    tagline: 'مركبة جبلية مرتفعة بونش أمامي وسنوركل وبار إضاءة سقف قوي',
    perk: 'خلوص أرضي مرتفع وهيكل صندوقي قوي للاشتباكات القريبة والبلوكات',
    price: 2200,
    defaultBodyColor: '#b45309',
    defaultAccentColor: '#fbbf24',
    stats: { speed: 90, accel: 91, power: 97, control: 92 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'goliath_6x6',
    name: 'جولياث 6×6 المدرّعة',
    category: 'offroad',
    tierLabel: 'وحش دفع سداسي',
    tagline: 'شاحنة دفع سداسي 6×6 حقيقية بـ 6 عجلات وصندوق خلفي مفتوح وقضبان كروم',
    perk: 'أعرض واجهة أمامية في الساحة لصد الكرات وحسم التحديات الهوائية',
    price: 3600,
    requiredLevel: 4,
    defaultBodyColor: '#374151',
    defaultAccentColor: '#f97316',
    stats: { speed: 91, accel: 90, power: 99, control: 90 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'defender_safari',
    name: 'رحّالة الواحة 4×4',
    category: 'offroad',
    tierLabel: 'تخييم وسفاري',
    tagline: 'مركبة رحلات بخيمة سقف بيضاء وسلم ألمنيوم وألواح إنقاذ رملية برتقالية',
    perk: 'توازن مذهل لمركبة عالية بين الدفاع القوي والتحكم بالكرة',
    price: 2800,
    requiredLevel: 2,
    defaultBodyColor: '#047857',
    defaultAccentColor: '#fde047',
    stats: { speed: 91, accel: 92, power: 96, control: 94 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'wrangler_titan',
    name: 'تايتان الصخور المكشوف',
    category: 'offroad',
    tierLabel: 'متسلّق مكشوف',
    tagline: 'مركبة مكشوفة بقفص فولاذي أنبوبي كامل وكشافات عنبرية وعجلات عملاقة',
    perk: 'ارتفاع هيكل عالٍ جداً يمنح أفضلية واضحة في الالتحامات الهوائية القريبة',
    price: 3100,
    requiredLevel: 3,
    defaultBodyColor: '#dc2626',
    defaultAccentColor: '#fbbf24',
    stats: { speed: 91, accel: 92, power: 98, control: 92 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'bronco_baja',
    name: 'عاصفة الرمال تروفي',
    category: 'offroad',
    tierLabel: 'شاحنة سباق صحراوي',
    tagline: 'شاحنة صحراوية بقفص خلفي مائل وعادمين عموديين وإطارين احتياطيين',
    perk: 'ثبات فائق على المنعطفات السريعة وارتداد قوي للكرة عند الصد',
    price: 3400,
    requiredLevel: 4,
    defaultBodyColor: '#0284c7',
    defaultAccentColor: '#f8fafc',
    stats: { speed: 93, accel: 93, power: 97, control: 94 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'hummer_atlas',
    name: 'قلعة أطلس المدرّعة',
    category: 'offroad',
    tierLabel: 'مدرّعة عسكرية',
    tagline: 'مركبة تكتيكية عريضة بسقف مائل وبرج كشافات علوي ودروع جانبية ثقيلة',
    perk: 'حضور مهيب وقوة دفع استثنائية في منتصف الملعب وأمام المرمى',
    price: 4200,
    requiredLevel: 5,
    defaultBodyColor: '#1e293b',
    defaultAccentColor: '#38bdf8',
    stats: { speed: 92, accel: 91, power: 100, control: 91 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'phantom_gt',
    name: 'فانتوم GT الشبحية',
    category: 'vip',
    tierLabel: 'متجر خاص VIP',
    tagline: 'سيارة شبحية بأجنحة نشطة وموزع هواء سفلي وتوربين مضيء',
    perk: 'تصميم حصري لمشتركي المتجر + هيكل هوائي متوازن ودقيق',
    price: 6500,
    isStoreExclusive: true,
    storePackageId: 'PHANTOM_GT',
    storePriceLabel: '$4.99',
    defaultBodyColor: '#0369a1',
    defaultAccentColor: '#38bdf8',
    stats: { speed: 95, accel: 94, power: 93, control: 95 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'hyperion_x',
    name: 'هايبيريون X السيبرانية',
    category: 'vip',
    tierLabel: 'متجر خاص VIP',
    tagline: 'كونسبت مستقبلي بمحرك بلازما خلفي وتفاصيل نيون ثلاثية الأبعاد',
    perk: 'حصرية بالمتجر الرسمي · مظهر سيبربانك مبهر وإضاءة نفاثة متدرجة',
    price: 7800,
    isStoreExclusive: true,
    storePackageId: 'HYPERION_X',
    storePriceLabel: '$6.99',
    defaultBodyColor: '#4c1d95',
    defaultAccentColor: '#e879f9',
    stats: { speed: 96, accel: 95, power: 94, control: 94 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'solaris_f1',
    name: 'سولاريس F1 الهجينة',
    category: 'vip',
    tierLabel: 'متجر خاص VIP',
    tagline: 'مركبة حلبات فورمولا فائقة الانسيابية مع جناح مزدوج وشارات ذهبية',
    perk: 'حصرية بالمتجر الرسمي · قمرة زجاجية بانورامية وتفاصيل سباق خالصة',
    price: 9200,
    isStoreExclusive: true,
    storePackageId: 'SOLARIS_F1',
    storePriceLabel: '$7.99',
    defaultBodyColor: '#b45309',
    defaultAccentColor: '#fde047',
    stats: { speed: 97, accel: 96, power: 92, control: 96 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'obsidian_apex',
    name: 'أوبسيديان أبيكس الملكية',
    category: 'vip',
    tierLabel: 'أسطورة المتجر',
    tagline: 'التحفة الملكية المنحوتة بألياف الكربون وشقوق الإضاءة القرمزية',
    perk: 'أندر سيارة في الملعب · حصرية لكود التفعيل VIP وحزمة الأساطير',
    price: 12000,
    isStoreExclusive: true,
    storePackageId: 'OBSIDIAN_APEX',
    storePriceLabel: '$9.99',
    defaultBodyColor: '#09090b',
    defaultAccentColor: '#ff2e4c',
    stats: { speed: 98, accel: 97, power: 96, control: 96 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'ferrari_458_vip',
    name: 'فيراري 458 إيطاليا (VIP)',
    category: 'vip',
    tierLabel: 'متجر خاص VIP',
    tagline: 'مجسم 3D واقعي ثلاثي الأبعاد محمّل مباشرة عبر GLTFLoader بطلاء معدني لامع وإضاءة RoomEnvironment',
    perk: 'تفاصيل إيطالية أصلية مع طلاء معدني يتغير بالكامل من المرآب',
    price: 10500,
    isStoreExclusive: true,
    storePackageId: 'FERRARI_458_VIP',
    storePriceLabel: '$8.99',
    defaultBodyColor: '#dc2626',
    defaultAccentColor: '#facc15',
    stats: { speed: 98, accel: 97, power: 95, control: 96 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'milk_truck_vip',
    name: 'شاحنة الحليب الكلاسيكية (VIP)',
    category: 'vip',
    tierLabel: 'متجر خاص VIP',
    tagline: 'مجسم شاحنة 3D واقعي من مكتبة Khronos الرسمية مع محاور عجلات دوّارة وطلاء معدني متغير',
    perk: 'تصميم شاحنة أيقوني عريض لصد الكرات مع تغيير فوري لألوان الطلاء',
    price: 8200,
    isStoreExclusive: true,
    storePackageId: 'MILK_TRUCK_VIP',
    storePriceLabel: '$5.99',
    defaultBodyColor: '#f8fafc',
    defaultAccentColor: '#ef4444',
    stats: { speed: 92, accel: 93, power: 99, control: 94 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'techno_buggy_vip',
    name: 'تكنو باجي سداسي الدفع (VIP)',
    category: 'vip',
    tierLabel: 'متجر خاص VIP',
    tagline: 'مجسم باجي هندسي 3D واقعي بست عجلات وتفاصيل ميكانيكية من مستودع Khronos الرسمي',
    perk: 'باجي سداسي الدفع بتوجيه أمامي واقعي وطلاء معدني لامع قابل للتلوين',
    price: 8900,
    isStoreExclusive: true,
    storePackageId: 'TECHNO_BUGGY_VIP',
    storePriceLabel: '$6.99',
    defaultBodyColor: '#16a34a',
    defaultAccentColor: '#38bdf8',
    stats: { speed: 95, accel: 96, power: 96, control: 97 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'toy_car_vip',
    name: 'سيارة الألعاب السباقية (VIP)',
    category: 'vip',
    tierLabel: 'متجر خاص VIP',
    tagline: 'مجسم سيارة ألعاب 3D واقعي محمّل عبر GLTFLoader من مستودعات Khronos الرسمية مع طلاء معدني متغير',
    perk: 'حصرية VIP · تصميم سباقي صغير وفريد مع استجابة سريعة جداً وتغيير فوري للطلاء',
    price: 9500,
    isStoreExclusive: true,
    storePackageId: 'TOY_CAR_VIP',
    storePriceLabel: '$7.99',
    defaultBodyColor: '#3b82f6',
    defaultAccentColor: '#f59e0b',
    stats: { speed: 96, accel: 97, power: 93, control: 98 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'classic_roadster_vip',
    name: 'رودستر بابلون الكلاسيكية (VIP)',
    category: 'vip',
    tierLabel: 'متجر خاص VIP',
    tagline: 'مجسم سيارة رودستر كلاسيكية 3D واقعية بروح السباقات العريقة وطلاء معدني متغير',
    perk: 'حصرية VIP · تصميم عتيق نادر وعجلات أمامية متجاوبة',
    price: 8600,
    isStoreExclusive: true,
    storePackageId: 'CLASSIC_ROADSTER_VIP',
    storePriceLabel: '$6.49',
    defaultBodyColor: '#f59e0b',
    defaultAccentColor: '#fef08a',
    stats: { speed: 94, accel: 95, power: 95, control: 97 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
  {
    id: 'aero_stunt_vip',
    name: 'طائرة الأكروبات النفاثة (VIP)',
    category: 'vip',
    tierLabel: 'متجر خاص VIP',
    tagline: 'مجسم طائرة استعراضية 3D بمروحة دوّارة حقيقية وهيكل قابل لتغيير الطلاء من المرآب',
    perk: 'حصرية VIP · مروحة أمامية تدور مع السرعة وهيكل مجنّح فريد',
    price: 11800,
    isStoreExclusive: true,
    storePackageId: 'AERO_STUNT_VIP',
    storePriceLabel: '$10.99',
    defaultBodyColor: '#ef4444',
    defaultAccentColor: '#facc15',
    stats: { speed: 99, accel: 97, power: 96, control: 98 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: DOMINUS_HALF_W,
      hitboxHalfL: DOMINUS_HALF_L,
      hitboxHalfH: DOMINUS_HALF_H,
    },
  },
  {
    id: 'pirate_galleon_vip',
    name: 'سفينة القراصنة الأسطورية (VIP)',
    category: 'vip',
    tierLabel: 'متجر خاص VIP',
    tagline: 'مجسم سفينة قراصنة 3D ضخمة بأشرعة وبنية خشبية فائقة التفاصيل تجوب الملعب',
    perk: 'حصرية VIP · أشرعة مرفوعة وطلاء قابل للتخصيص داخل الساحة',
    price: 12500,
    isStoreExclusive: true,
    storePackageId: 'PIRATE_GALLEON_VIP',
    storePriceLabel: '$11.99',
    defaultBodyColor: '#1e293b',
    defaultAccentColor: '#d97706',
    stats: { speed: 94, accel: 94, power: 99, control: 95 },
    physics: {
      topSpeedMul: 1.0,
      accelMul: 1.0,
      boostBurnMul: 1.0,
      turnGripMul: 1.0,
      airControlMul: 1.0,
      hitPowerMul: 1.0,
      hitboxHalfW: OCTANE_HALF_W,
      hitboxHalfL: OCTANE_HALF_L,
      hitboxHalfH: OCTANE_HALF_H,
    },
  },
];

export function getCarCatalogItem(id: CarModelId): CarCatalogItem {
  return CAR_CATALOG.find((c) => c.id === id) ?? CAR_CATALOG[0];
}

export const DEFAULT_P1_BINDINGS: KeyBindings = {
  throttleFwd: 'KeyW',
  throttleBack: 'KeyS',
  steerLeft: 'KeyA',
  steerRight: 'KeyD',
  jump: 'Space',
  boost: 'ShiftLeft',
  drift: 'KeyF',
  rollLeft: 'KeyQ',
  rollRight: 'KeyE',
  ballCam: 'KeyC',
};

export const DEFAULT_P2_BINDINGS: KeyBindings = {
  throttleFwd: 'ArrowUp',
  throttleBack: 'ArrowDown',
  steerLeft: 'ArrowLeft',
  steerRight: 'ArrowRight',
  jump: 'KeyM',
  boost: 'ShiftRight',
  drift: 'KeyL',
  rollLeft: 'KeyU',
  rollRight: 'KeyO',
  ballCam: 'KeyN',
};

export const DEFAULT_P1_GAMEPAD_BINDINGS: GamepadBindings = {
  throttleFwd: 'GP_B7',
  throttleBack: 'GP_B6',
  steerLeft: '',
  steerRight: '',
  jump: 'GP_B0',
  boost: 'GP_B1',
  drift: 'GP_B2',
  rollLeft: 'GP_B4',
  rollRight: 'GP_B5',
  ballCam: 'GP_B3',
  pause: 'GP_B9',
};

export const DEFAULT_P2_GAMEPAD_BINDINGS: GamepadBindings = {
  throttleFwd: 'GP_B7',
  throttleBack: 'GP_B6',
  steerLeft: '',
  steerRight: '',
  jump: 'GP_B0',
  boost: 'GP_B1',
  drift: 'GP_B2',
  rollLeft: 'GP_B4',
  rollRight: 'GP_B5',
  ballCam: 'GP_B3',
  pause: 'GP_B9',
};

export const DEFAULT_P1_CUSTOMIZATION: CarCustomization = {
  model: 'octane',
  bodyColor: '#0b57c4',
  accentColor: '#38bdf8',
  boostColor: 'fire',
  wheelFinish: 'alloy',
  paintFinish: 'gloss',
  wheelStyle: 'sport',
  wheelColor: '#d1d5db',
  exhaustStyle: 'dual',
  exhaustSmokeColor: '#cbd5e1',
  exhaustSmokeIntensity: 2,
  chassisTrimStyle: 'stock',
  goalExplosion: 'classic',
};

export const DEFAULT_P2_CUSTOMIZATION: CarCustomization = {
  model: 'octane',
  bodyColor: '#ea580c',
  accentColor: '#fbbf24',
  boostColor: 'fire',
  wheelFinish: 'alloy',
  paintFinish: 'gloss',
  wheelStyle: 'sport',
  wheelColor: '#d1d5db',
  exhaustStyle: 'dual',
  exhaustSmokeColor: '#cbd5e1',
  exhaustSmokeIntensity: 2,
  chassisTrimStyle: 'stock',
  goalExplosion: 'classic',
};

export const DEFAULT_BLUE2_CUSTOMIZATION: CarCustomization = {
  model: 'fennec',
  bodyColor: '#0284c7',
  accentColor: '#4ade80',
  boostColor: 'blue',
  wheelFinish: 'alloy',
  paintFinish: 'metallic',
  wheelStyle: 'turbine',
  wheelColor: '#e2e8f0',
  exhaustStyle: 'quad',
  exhaustSmokeColor: '#38bdf8',
  exhaustSmokeIntensity: 2,
  chassisTrimStyle: 'carbon_aero',
  goalExplosion: 'classic',
};

export const DEFAULT_ORANGE2_CUSTOMIZATION: CarCustomization = {
  model: 'dominus',
  bodyColor: '#dc2626',
  accentColor: '#fbbf24',
  boostColor: 'fire',
  wheelFinish: 'gold',
  paintFinish: 'metallic',
  wheelStyle: 'forged_star',
  wheelColor: '#fbbf24',
  exhaustStyle: 'quad',
  exhaustSmokeColor: '#f59e0b',
  exhaustSmokeIntensity: 2,
  chassisTrimStyle: 'gt_wide',
  goalExplosion: 'classic',
};

export const DEFAULT_BLUE3_CUSTOMIZATION: CarCustomization = {
  model: 'breakout',
  bodyColor: '#1d4ed8',
  accentColor: '#60a5fa',
  boostColor: 'blue',
  wheelFinish: 'carbon',
  paintFinish: 'metallic',
  wheelStyle: 'aero_blade',
  wheelColor: '#cbd5e1',
  exhaustStyle: 'dual',
  exhaustSmokeColor: '#93c5fd',
  exhaustSmokeIntensity: 2,
  chassisTrimStyle: 'carbon_aero',
  goalExplosion: 'classic',
};

export const DEFAULT_BLUE4_CUSTOMIZATION: CarCustomization = {
  model: 'cyclone',
  bodyColor: '#0369a1',
  accentColor: '#22d3ee',
  boostColor: 'emerald',
  wheelFinish: 'alloy',
  paintFinish: 'pearl',
  wheelStyle: 'forged_star',
  wheelColor: '#38bdf8',
  exhaustStyle: 'center_hex',
  exhaustSmokeColor: '#67e8f9',
  exhaustSmokeIntensity: 2,
  chassisTrimStyle: 'cyber_neon',
  goalExplosion: 'classic',
};

export const DEFAULT_ORANGE3_CUSTOMIZATION: CarCustomization = {
  model: 'takumi',
  bodyColor: '#c2410c',
  accentColor: '#fde047',
  boostColor: 'fire',
  wheelFinish: 'alloy',
  paintFinish: 'gloss',
  wheelStyle: 'turbine',
  wheelColor: '#f8fafc',
  exhaustStyle: 'side_burner',
  exhaustSmokeColor: '#fdba74',
  exhaustSmokeIntensity: 2,
  chassisTrimStyle: 'stock',
  goalExplosion: 'classic',
};

export const DEFAULT_ORANGE4_CUSTOMIZATION: CarCustomization = {
  model: 'veneno',
  bodyColor: '#b91c1c',
  accentColor: '#fb923c',
  boostColor: 'purple',
  wheelFinish: 'gold',
  paintFinish: 'chrome',
  wheelStyle: 'crown_gold',
  wheelColor: '#fbbf24',
  exhaustStyle: 'twin_titan',
  exhaustSmokeColor: '#fca5a5',
  exhaustSmokeIntensity: 2,
  chassisTrimStyle: 'gt_wide',
  goalExplosion: 'classic',
};

export const DEFAULT_SLOT_CUSTOMIZATIONS: ReadonlyArray<CarCustomization> = [
  DEFAULT_P1_CUSTOMIZATION,
  DEFAULT_BLUE2_CUSTOMIZATION,
  DEFAULT_BLUE3_CUSTOMIZATION,
  DEFAULT_BLUE4_CUSTOMIZATION,
  DEFAULT_P2_CUSTOMIZATION,
  DEFAULT_ORANGE2_CUSTOMIZATION,
  DEFAULT_ORANGE3_CUSTOMIZATION,
  DEFAULT_ORANGE4_CUSTOMIZATION,
];

export function getDefaultMobileHudConfig(): MobileHudConfig {
  return {
    steeringMode: 'analog',
    slots: {
      steerPad: { xPct: 14, yPct: 69, scale: 0.96, opacity: 0.9 },
      throttleFwd: { xPct: 89, yPct: 78, scale: 0.96, opacity: 0.92 },
      throttleBack: { xPct: 77, yPct: 82, scale: 0.9, opacity: 0.88 },
      boost: { xPct: 88, yPct: 48, scale: 0.94, opacity: 0.92 },
      jump: { xPct: 82, yPct: 77, scale: 0.96, opacity: 0.94 },
      drift: { xPct: 69, yPct: 79, scale: 0.88, opacity: 0.88 },
      ballCam: { xPct: 12, yPct: 24, scale: 0.88, opacity: 0.85 },
    },
  };
}

export const DEFAULT_UNLOCKED_COLORS: ReadonlyArray<string> = [
  '#0b57c4',
  '#38bdf8',
  '#d1d5db',
  '#cbd5e1',
  '#ffffff',
  '#ea580c',
  '#fbbf24',
];

export const DEFAULT_PLAYER_NAME = 'بطل الساحة';
export const NAME_CHANGE_COIN_COST = 500;

export interface PersistedGameSettings {
  language: 'ar' | 'en';
  platformChosen: boolean;
  devicePlatform: DevicePlatform;
  playerName: string;
  nameChosen: boolean;
  coins: number;
  unlockedCars: CarModelId[];
  unlockedParts: UnlockedPartsState;
  difficulty: DifficultyId;
  quality: QualityPresetId;
  gameMode: GameModeId;
  matchSize: MatchSizeId;
  splitLayout: SplitScreenLayout;
  matchDurationSec: number;
  arenaTheme: ArenaThemeId;
  arenaLayout: ArenaLayoutId;
  atmosphere: AtmospherePresetId;
  weather: WeatherPresetId;
  soundEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  showPerformanceStats: boolean;
  cameraFov: number;
  cameraDistance: number;
  cameraHeight: number;
  cameraAngle: number;
  cameraStiffness: number;
  cameraShake: boolean;
  autoBallCam: boolean;
  invertAirPitch: boolean;
  steerSensitivity: number;
  aerialSensitivity: number;
  gamepadDeadzone: number;
  sfxVolume: number;
  engineVolume: number;
  crowdVolume: number;
  musicVolume: number;
  p1Bindings: KeyBindings;
  p2Bindings: KeyBindings;
  p1GamepadBindings: GamepadBindings;
  p2GamepadBindings: GamepadBindings;
  p1Custom: CarCustomization;
  p2Custom: CarCustomization;
  p1DecalsByCar?: CarDecalsByModel;
  p2DecalsByCar?: CarDecalsByModel;
  mobileHud: MobileHudConfig;
  notifications: NotificationPreferences;
}

const STORAGE_KEY = 'champions_arena_settings_v2';
const LEGACY_STORAGE_KEY = 'champions_arena_settings_v1';

export function detectHardwareTouch(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

let cachedDetectedQuality: QualityPresetId | null = null;

export function detectDefaultQuality(): QualityPresetId {
  if (typeof window === 'undefined') return 'medium';
  if (cachedDetectedQuality) return cachedDetectedQuality;
  const isTouch = detectHardwareTouch();
  const minDim = Math.min(window.innerWidth, window.innerHeight);
  const maxDim = Math.max(window.innerWidth, window.innerHeight);
  const cores = navigator.hardwareConcurrency || 4;
  const rawMem = (navigator as { deviceMemory?: number }).deviceMemory;
  const mem = typeof rawMem === 'number' && rawMem > 0 ? rawMem : isTouch && cores <= 4 ? 2 : 8;

  let gpuRenderer = '';
  let maxTexSize = 8192;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      gpuRenderer = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      maxTexSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 8192);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    gpuRenderer = '';
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isNokiaUa = /\bNokia\b|\bHMD\b|\bTA-\d{4}\b/i.test(ua);
  const isGrandPrimeOrLegacy =
    /\bSM-G53[012]\w*\b|Grand\s*Prime|\bSM-J[1235]\d\d\w*\b|\bSM-G3\d\d\w*\b|Android\s+[456]\./i.test(
      ua
    );

  let detected: QualityPresetId = 'high';
  if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuRenderer)) {
    detected = 'nokia';
  } else if (isGrandPrimeOrLegacy) {
    detected = 'nokia';
  } else if (
    /Mali-G52|Mali-G31|Mali-G51|Mali-T\d+|Mali-4\d\d|Vivante|GC\d{4}|VideoCore|PowerVR|IMG|Spreadtrum|Unisoc|MT67\d\d|Adreno.*(2\d\d|3\d\d|4\d\d|50\d|610)/i.test(
      gpuRenderer
    )
  ) {
    detected = 'nokia';
  } else if (isTouch && (mem <= 2 || isNokiaUa || maxTexSize <= 4096)) {
    detected = 'nokia';
  } else if (
    isTouch &&
    cores <= 4 &&
    (typeof rawMem !== 'number' || rawMem <= 3) &&
    maxDim <= 1024 &&
    minDim <= 600
  ) {
    detected = 'nokia';
  } else if (
    isTouch &&
    (mem <= 3 || cores <= 4) &&
    /Mali-G57|Mali-G68|Adreno.*(5[1-3]\d|61[2568])/i.test(gpuRenderer)
  ) {
    detected = 'nokia';
  } else if (/Mali-G57|Mali-G71|Mali-G72|Mali-G68|Adreno.*(5[1-4]\d|61[689]|620|630)/i.test(gpuRenderer)) {
    detected = 'low';
  } else if (isTouch && (cores <= 4 || mem <= 4 || minDim < 440)) {
    detected = 'low';
  } else if (isTouch) {
    detected = 'medium';
  } else if (cores <= 2 || mem <= 2) {
    detected = 'low';
  } else if (/Intel.*(UHD|HD\s*\d{3}|Iris)|AMD Radeon\s*\(TM\)\s*Graphics/i.test(gpuRenderer)) {
    detected = 'medium';
  }
  cachedDetectedQuality = detected;
  return detected;
}

export function getDefaultSettings(): PersistedGameSettings {
  const isTouch = detectHardwareTouch() && typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 760;
  return {
    language: 'ar',
    platformChosen: false,
    devicePlatform: isTouch ? 'mobile' : 'pc',
    playerName: DEFAULT_PLAYER_NAME,
    nameChosen: false,
    coins: 450,
    unlockedCars: ['octane'],
    unlockedParts: {
      paintFinishes: ['gloss'],
      wheelStyles: ['sport'],
      exhaustStyles: ['dual'],
      chassisTrims: ['stock'],
      goalExplosions: ['classic'],
      decalStyles: ['none', 'racing_stripes'],
      topperStyles: ['none'],
      antennas: ['none'],
      colors: [...DEFAULT_UNLOCKED_COLORS],
      colorWheels: [],
      boostColors: ['fire'],
      wheelFinishes: ['alloy'],
    },
    difficulty: 'medium',
    quality: detectDefaultQuality(),
    gameMode: '1p',
    matchSize: '1v1',
    splitLayout: 'split',
    matchDurationSec: 180,
    arenaTheme: 'orbital',
    arenaLayout: 'classic',
    atmosphere: 'golden',
    weather: 'clear',
    soundEnabled: true,
    musicEnabled: true,
    hapticsEnabled: true,
    showPerformanceStats: false,
    cameraFov: 64,
    cameraDistance: 5.2,
    cameraHeight: 1.65,
    cameraAngle: -8,
    cameraStiffness: 0.7,
    cameraShake: true,
    autoBallCam: false,
    invertAirPitch: false,
    steerSensitivity: 1.0,
    aerialSensitivity: 1.0,
    gamepadDeadzone: 0.12,
    sfxVolume: 0.85,
    engineVolume: 0.75,
    crowdVolume: 0.7,
    musicVolume: 0.5,
    p1Bindings: { ...DEFAULT_P1_BINDINGS },
    p2Bindings: { ...DEFAULT_P2_BINDINGS },
    p1GamepadBindings: { ...DEFAULT_P1_GAMEPAD_BINDINGS },
    p2GamepadBindings: { ...DEFAULT_P2_GAMEPAD_BINDINGS },
    p1Custom: { ...DEFAULT_P1_CUSTOMIZATION },
    p2Custom: { ...DEFAULT_P2_CUSTOMIZATION },
    p1DecalsByCar: {},
    p2DecalsByCar: {},
    mobileHud: getDefaultMobileHudConfig(),
    notifications: { ...DEFAULT_NOTIFICATION_PREFERENCES },
  };
}

function sanitizeMobileHud(raw?: Partial<MobileHudConfig>): MobileHudConfig {
  const def = getDefaultMobileHudConfig();
  if (!raw) return def;
  const steeringMode = raw.steeringMode === 'arrows' ? 'arrows' : 'analog';
  const keys: MobileButtonId[] = [
    'steerPad',
    'throttleFwd',
    'throttleBack',
    'jump',
    'boost',
    'drift',
    'ballCam',
  ];
  const slots = { ...def.slots };
  for (const k of keys) {
    const src = raw.slots?.[k];
    if (src && typeof src.xPct === 'number' && typeof src.yPct === 'number') {
      slots[k] = {
        xPct: Math.min(94, Math.max(6, src.xPct)),
        yPct: Math.min(92, Math.max(12, src.yPct)),
        scale: typeof src.scale === 'number' ? Math.min(1.45, Math.max(0.7, src.scale)) : def.slots[k].scale,
        opacity:
          typeof src.opacity === 'number' ? Math.min(1, Math.max(0.35, src.opacity)) : def.slots[k].opacity,
      };
    }
  }
  return { steeringMode, slots };
}

function migrateSplitBindings(
  rawP1?: Partial<KeyBindings>,
  rawP2?: Partial<KeyBindings>,
  rawGp1?: Partial<GamepadBindings>,
  rawGp2?: Partial<GamepadBindings>
): {
  p1Bindings: KeyBindings;
  p2Bindings: KeyBindings;
  p1GamepadBindings: GamepadBindings;
  p2GamepadBindings: GamepadBindings;
} {
  const splitOne = (
    rawKb: Partial<KeyBindings> | undefined,
    defKb: KeyBindings,
    rawGp: Partial<GamepadBindings> | undefined,
    defGp: GamepadBindings
  ) => {
    const kb: KeyBindings = { ...defKb };
    const gp: GamepadBindings = { ...defGp };
    if (rawKb) {
      for (const act of Object.keys(defKb) as ControlAction[]) {
        const val = rawKb[act];
        if (typeof val !== 'string' || !val) continue;
        if (val.startsWith('GP_B')) {
          if (!rawGp || typeof rawGp[act] !== 'string') {
            gp[act] = val;
          }
          kb[act] = defKb[act];
        } else {
          kb[act] = val;
        }
      }
    }
    if (rawGp) {
      for (const act of Object.keys(defGp) as GamepadBindingAction[]) {
        const val = rawGp[act];
        if (typeof val === 'string') {
          if (val.startsWith('GP_B') || (val === '' && (act === 'steerLeft' || act === 'steerRight'))) {
            gp[act] = val;
          }
        }
      }
    }
    return { kb, gp };
  };
  const m1 = splitOne(rawP1, DEFAULT_P1_BINDINGS, rawGp1, DEFAULT_P1_GAMEPAD_BINDINGS);
  const m2 = splitOne(rawP2, DEFAULT_P2_BINDINGS, rawGp2, DEFAULT_P2_GAMEPAD_BINDINGS);
  return {
    p1Bindings: m1.kb,
    p2Bindings: m2.kb,
    p1GamepadBindings: m1.gp,
    p2GamepadBindings: m2.gp,
  };
}

export function loadPersistedSettings(): PersistedGameSettings {
  const def = getDefaultSettings();
  if (typeof window === 'undefined') return def;
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<PersistedGameSettings>;
    const validCars = new Set<CarModelId>(CAR_CATALOG.map((c) => c.id));
    const unlockedRaw = Array.isArray(parsed.unlockedCars)
      ? parsed.unlockedCars.filter((c): c is CarModelId => validCars.has(c as CarModelId))
      : def.unlockedCars;
    if (!unlockedRaw.includes('octane')) unlockedRaw.unshift('octane');

    const p1Custom = sanitizeCustomization(parsed.p1Custom, DEFAULT_P1_CUSTOMIZATION);
    if (!unlockedRaw.includes(p1Custom.model)) p1Custom.model = 'octane';
    const p2Custom = sanitizeCustomization(parsed.p2Custom, DEFAULT_P2_CUSTOMIZATION);
    const p1DecalsByCar = sanitizeDecalsByCar(parsed.p1DecalsByCar, p1Custom);
    const p2DecalsByCar = sanitizeDecalsByCar(parsed.p2DecalsByCar, p2Custom);

    return {
      language: parsed.language === 'en' ? 'en' : 'ar',
      platformChosen: Boolean(parsed.platformChosen),
      devicePlatform:
        parsed.devicePlatform === 'mobile' || parsed.devicePlatform === 'pc'
          ? parsed.devicePlatform
          : def.devicePlatform,
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
          ? parsed.playerName.trim().slice(0, 18)
          : def.playerName,
      nameChosen:
        typeof parsed.nameChosen === 'boolean'
          ? parsed.nameChosen
          : typeof parsed.playerName === 'string' &&
            parsed.playerName.trim().length >= 2 &&
            parsed.playerName.trim() !== DEFAULT_PLAYER_NAME &&
            parsed.playerName.trim().toLowerCase() !== 'arena hero',
      coins:
        typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) && parsed.coins >= 0
          ? Math.floor(parsed.coins)
          : def.coins,
      unlockedCars: unlockedRaw,
      unlockedParts: {
        paintFinishes: Array.isArray(parsed.unlockedParts?.paintFinishes)
          ? parsed.unlockedParts!.paintFinishes.filter((x): x is PaintFinishId => typeof x === 'string')
          : [...def.unlockedParts.paintFinishes],
        wheelStyles: Array.isArray(parsed.unlockedParts?.wheelStyles)
          ? parsed.unlockedParts!.wheelStyles.filter((x): x is WheelStyleId => typeof x === 'string')
          : [...def.unlockedParts.wheelStyles],
        exhaustStyles: Array.isArray(parsed.unlockedParts?.exhaustStyles)
          ? parsed.unlockedParts!.exhaustStyles.filter((x): x is ExhaustStyleId => typeof x === 'string')
          : [...def.unlockedParts.exhaustStyles],
        chassisTrims: Array.isArray(parsed.unlockedParts?.chassisTrims)
          ? parsed.unlockedParts!.chassisTrims.filter((x): x is ChassisTrimStyleId => typeof x === 'string')
          : [...def.unlockedParts.chassisTrims],
        goalExplosions: Array.isArray(parsed.unlockedParts?.goalExplosions)
          ? parsed.unlockedParts!.goalExplosions.filter((x): x is GoalExplosionId => typeof x === 'string')
          : [...def.unlockedParts.goalExplosions],
        decalStyles: Array.isArray(parsed.unlockedParts?.decalStyles)
          ? Array.from(new Set<DecalStyleId>(['none', 'racing_stripes', ...parsed.unlockedParts!.decalStyles.filter(isValidDecalStyle)]))
          : ['none', 'racing_stripes'],
        topperStyles: Array.isArray(parsed.unlockedParts?.topperStyles)
          ? Array.from(new Set<TopperStyleId>(['none', ...parsed.unlockedParts!.topperStyles.filter(isValidTopperStyle)]))
          : ['none'],
        antennas: Array.isArray(parsed.unlockedParts?.antennas)
          ? Array.from(new Set<string>(['none', ...parsed.unlockedParts!.antennas.filter(isValidAntennaId)]))
          : ['none'],
        colors: Array.from(
          new Set<string>([
            ...DEFAULT_UNLOCKED_COLORS.map((c) => c.toLowerCase()),
            p1Custom.bodyColor.toLowerCase(),
            p1Custom.accentColor.toLowerCase(),
            (p1Custom.wheelColor ?? '#d1d5db').toLowerCase(),
            (p1Custom.exhaustSmokeColor ?? '#cbd5e1').toLowerCase(),
            (p1Custom.decalColor ?? '#ffffff').toLowerCase(),
            ...(Array.isArray(parsed.unlockedParts?.colors)
              ? parsed.unlockedParts!.colors
                  .filter((x): x is string => typeof x === 'string')
                  .map((x) => x.toLowerCase())
              : []),
          ])
        ),
        colorWheels: Array.isArray(parsed.unlockedParts?.colorWheels)
          ? parsed.unlockedParts!.colorWheels.filter(
              (x): x is ColorWheelSlotId =>
                x === 'body' || x === 'accent' || x === 'decal' || x === 'wheel' || x === 'smoke'
            )
          : [],
        boostColors: Array.from(
          new Set<BoostColorId>([
            'fire',
            p1Custom.boostColor,
            ...(Array.isArray(parsed.unlockedParts?.boostColors)
              ? parsed.unlockedParts!.boostColors.filter(
                  (x): x is BoostColorId => x === 'fire' || x === 'blue' || x === 'purple' || x === 'emerald'
                )
              : []),
          ])
        ),
        wheelFinishes: Array.from(
          new Set<WheelFinishId>([
            'alloy',
            p1Custom.wheelFinish,
            ...(Array.isArray(parsed.unlockedParts?.wheelFinishes)
              ? parsed.unlockedParts!.wheelFinishes.filter(
                  (x): x is WheelFinishId => x === 'alloy' || x === 'gold' || x === 'carbon'
                )
              : []),
          ])
        ),
      },
      difficulty:
        parsed.difficulty === 'easy' ||
        parsed.difficulty === 'medium' ||
        parsed.difficulty === 'hard' ||
        parsed.difficulty === 'impossible'
          ? parsed.difficulty
          : def.difficulty,
      quality:
        parsed.quality === 'nokia' ||
        parsed.quality === 'low' ||
        parsed.quality === 'medium' ||
        parsed.quality === 'high' ||
        parsed.quality === 'ultra'
          ? parsed.quality
          : def.quality,
      gameMode:
        parsed.gameMode === '2p'
          ? '2p'
          : parsed.gameMode === 'freeplay'
            ? 'freeplay'
            : '1p',
      matchSize:
        parsed.matchSize === '2v2' || parsed.matchSize === '3v3' || parsed.matchSize === '4v4'
          ? parsed.matchSize
          : '1v1',
      splitLayout: parsed.splitLayout === 'shared' ? 'shared' : 'split',
      matchDurationSec: parsed.matchDurationSec === 300 ? 300 : 180,
      arenaTheme:
        parsed.arenaTheme === 'cyber' || parsed.arenaTheme === 'sunset' || parsed.arenaTheme === 'orbital'
          ? parsed.arenaTheme
          : 'orbital',
      arenaLayout:
        parsed.arenaLayout === 'long' ||
        parsed.arenaLayout === 'compact' ||
        parsed.arenaLayout === 'wide' ||
        parsed.arenaLayout === 'grand' ||
        parsed.arenaLayout === 'oasis' ||
        parsed.arenaLayout === 'skydeck'
          ? parsed.arenaLayout
          : 'classic',
      atmosphere:
        parsed.atmosphere === 'daylight' ||
        parsed.atmosphere === 'night' ||
        parsed.atmosphere === 'morning' ||
        parsed.atmosphere === 'evening'
          ? parsed.atmosphere
          : 'golden',
      weather:
        parsed.weather === 'clear' ||
        parsed.weather === 'fog' ||
        parsed.weather === 'dynamic'
          ? parsed.weather
          : 'clear',
      soundEnabled: Boolean(parsed.soundEnabled),
      musicEnabled: parsed.musicEnabled !== false,
      hapticsEnabled: parsed.hapticsEnabled !== false,
      showPerformanceStats: Boolean(parsed.showPerformanceStats),
      cameraFov:
        typeof parsed.cameraFov === 'number' && Number.isFinite(parsed.cameraFov)
          ? Math.max(50, Math.min(85, Math.round(parsed.cameraFov)))
          : def.cameraFov,
      cameraDistance:
        typeof parsed.cameraDistance === 'number' && Number.isFinite(parsed.cameraDistance)
          ? Math.max(3.4, Math.min(7.5, Math.round(parsed.cameraDistance * 10) / 10))
          : def.cameraDistance,
      cameraHeight:
        typeof parsed.cameraHeight === 'number' && Number.isFinite(parsed.cameraHeight)
          ? Math.max(1.0, Math.min(2.8, Math.round(parsed.cameraHeight * 20) / 20))
          : def.cameraHeight,
      cameraAngle:
        typeof parsed.cameraAngle === 'number' && Number.isFinite(parsed.cameraAngle)
          ? Math.max(-18, Math.min(0, Math.round(parsed.cameraAngle)))
          : def.cameraAngle,
      cameraStiffness:
        typeof parsed.cameraStiffness === 'number' && Number.isFinite(parsed.cameraStiffness)
          ? Math.max(0.2, Math.min(1.0, Math.round(parsed.cameraStiffness * 20) / 20))
          : def.cameraStiffness,
      cameraShake: parsed.cameraShake !== false,
      autoBallCam: Boolean(parsed.autoBallCam),
      invertAirPitch: Boolean(parsed.invertAirPitch),
      steerSensitivity:
        typeof parsed.steerSensitivity === 'number' && Number.isFinite(parsed.steerSensitivity)
          ? Math.max(0.5, Math.min(1.8, Math.round(parsed.steerSensitivity * 20) / 20))
          : def.steerSensitivity,
      aerialSensitivity:
        typeof parsed.aerialSensitivity === 'number' && Number.isFinite(parsed.aerialSensitivity)
          ? Math.max(0.5, Math.min(1.8, Math.round(parsed.aerialSensitivity * 20) / 20))
          : def.aerialSensitivity,
      gamepadDeadzone:
        typeof parsed.gamepadDeadzone === 'number' && Number.isFinite(parsed.gamepadDeadzone)
          ? Math.max(0.02, Math.min(0.35, Math.round(parsed.gamepadDeadzone * 100) / 100))
          : def.gamepadDeadzone,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
          ? Math.max(0, Math.min(1, Math.round(parsed.sfxVolume * 20) / 20))
          : def.sfxVolume,
      engineVolume:
        typeof parsed.engineVolume === 'number' && Number.isFinite(parsed.engineVolume)
          ? Math.max(0, Math.min(1, Math.round(parsed.engineVolume * 20) / 20))
          : def.engineVolume,
      crowdVolume:
        typeof parsed.crowdVolume === 'number' && Number.isFinite(parsed.crowdVolume)
          ? Math.max(0, Math.min(1, Math.round(parsed.crowdVolume * 20) / 20))
          : def.crowdVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
          ? Math.max(0, Math.min(1, Math.round(parsed.musicVolume * 20) / 20))
          : def.musicVolume,
      ...migrateSplitBindings(
        parsed.p1Bindings,
        parsed.p2Bindings,
        parsed.p1GamepadBindings,
        parsed.p2GamepadBindings
      ),
      p1Custom,
      p2Custom,
      p1DecalsByCar,
      p2DecalsByCar,
      mobileHud: sanitizeMobileHud(parsed.mobileHud),
      notifications: sanitizeNotificationPreferences(parsed.notifications),
    };
  } catch {
    return def;
  }
}

export function sanitizeCustomization(
  raw: Partial<CarCustomization> | undefined,
  fallback: CarCustomization
): CarCustomization {
  if (!raw) return { ...fallback };
  const validModels = CAR_CATALOG.map((c) => c.id);
  const model: CarModelId = validModels.includes(raw.model as CarModelId)
    ? (raw.model as CarModelId)
    : 'octane';
  const boostColor: BoostColorId =
    raw.boostColor === 'blue' || raw.boostColor === 'purple' || raw.boostColor === 'emerald'
      ? raw.boostColor
      : 'fire';
  const wheelFinish: WheelFinishId =
    raw.wheelFinish === 'gold' || raw.wheelFinish === 'carbon' ? raw.wheelFinish : 'alloy';
  const paintFinish: PaintFinishId =
    raw.paintFinish === 'metallic' ||
    raw.paintFinish === 'matte' ||
    raw.paintFinish === 'pearl' ||
    raw.paintFinish === 'chrome'
      ? raw.paintFinish
      : 'gloss';
  const wheelStyle: WheelStyleId =
    raw.wheelStyle === 'turbine' ||
    raw.wheelStyle === 'aero_blade' ||
    raw.wheelStyle === 'forged_star' ||
    raw.wheelStyle === 'crown_gold'
      ? raw.wheelStyle
      : 'sport';
  const exhaustStyle: ExhaustStyleId =
    raw.exhaustStyle === 'quad' ||
    raw.exhaustStyle === 'center_hex' ||
    raw.exhaustStyle === 'side_burner' ||
    raw.exhaustStyle === 'twin_titan'
      ? raw.exhaustStyle
      : 'dual';
  const chassisTrimStyle: ChassisTrimStyleId =
    raw.chassisTrimStyle === 'carbon_aero' ||
    raw.chassisTrimStyle === 'gt_wide' ||
    raw.chassisTrimStyle === 'cyber_neon'
      ? raw.chassisTrimStyle
      : 'stock';
  const goalExplosion: GoalExplosionId =
    raw.goalExplosion === 'singularity' ||
    raw.goalExplosion === 'lightning' ||
    raw.goalExplosion === 'dragon_nova' ||
    raw.goalExplosion === 'golden_wave' ||
    raw.goalExplosion === 'sky_squadron' ||
    raw.goalExplosion === 'phoenix_nova' ||
    raw.goalExplosion === 'galaxy_vortex' ||
    raw.goalExplosion === 'cyber_pulse' ||
    raw.goalExplosion === 'frost_shatter'
      ? raw.goalExplosion
      : 'classic';
  const intensityRaw = raw.exhaustSmokeIntensity;
  const exhaustSmokeIntensity: number =
    typeof intensityRaw === 'number' && Number.isFinite(intensityRaw)
      ? Math.max(0, Math.min(3, Math.round(intensityRaw * 10) / 10))
      : 2;
  const plateText =
    typeof raw.plateText === 'string' ? raw.plateText.trim().slice(0, 12) : fallback.plateText ?? '';
  const skyText =
    typeof raw.skyText === 'string' ? raw.skyText.trim() : fallback.skyText ?? '';
  return {
    model,
    bodyColor: typeof raw.bodyColor === 'string' && raw.bodyColor.startsWith('#') ? raw.bodyColor : fallback.bodyColor,
    accentColor:
      typeof raw.accentColor === 'string' && raw.accentColor.startsWith('#')
        ? raw.accentColor
        : fallback.accentColor,
    boostColor,
    wheelFinish,
    paintFinish,
    wheelStyle,
    wheelColor:
      typeof raw.wheelColor === 'string' && raw.wheelColor.startsWith('#')
        ? raw.wheelColor
        : fallback.wheelColor ?? '#d1d5db',
    exhaustStyle,
    exhaustSmokeColor:
      typeof raw.exhaustSmokeColor === 'string' && raw.exhaustSmokeColor.startsWith('#')
        ? raw.exhaustSmokeColor
        : fallback.exhaustSmokeColor ?? '#cbd5e1',
    exhaustSmokeIntensity,
    chassisTrimStyle,
    goalExplosion,
    decalStyle: isValidDecalStyle(raw.decalStyle) ? raw.decalStyle : fallback.decalStyle ?? 'none',
    decalColor:
      typeof raw.decalColor === 'string' && raw.decalColor.startsWith('#')
        ? raw.decalColor
        : fallback.decalColor ?? '#ffffff',
    topperStyle: isValidTopperStyle(raw.topperStyle) ? raw.topperStyle : fallback.topperStyle ?? 'none',
    antennaId: isValidAntennaId(raw.antennaId) ? raw.antennaId : fallback.antennaId ?? 'none',
    plateText,
    skyText,
  };
}

export function sanitizeDecalsByCar(
  raw: unknown,
  currentCustom?: CarCustomization
): CarDecalsByModel {
  const validModels = new Set<CarModelId>(CAR_CATALOG.map((c) => c.id));
  const out: CarDecalsByModel = {};
  if (raw && typeof raw === 'object') {
    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
      if (!validModels.has(key as CarModelId) || !val || typeof val !== 'object') continue;
      const entry = val as Partial<CarDecalPreset>;
      const decalStyle: DecalStyleId = isValidDecalStyle(entry.decalStyle)
        ? entry.decalStyle
        : 'none';
      const decalColor =
        typeof entry.decalColor === 'string' && entry.decalColor.startsWith('#')
          ? entry.decalColor
          : undefined;
      out[key as CarModelId] = {
        decalStyle,
        ...(decalColor ? { decalColor } : {}),
      };
    }
  }
  if (
    currentCustom &&
    !out[currentCustom.model] &&
    currentCustom.decalStyle &&
    currentCustom.decalStyle !== 'none'
  ) {
    out[currentCustom.model] = {
      decalStyle: currentCustom.decalStyle,
      ...(currentCustom.decalColor ? { decalColor: currentCustom.decalColor } : {}),
    };
  }
  return out;
}

export function getCarDecalPreset(
  decalsByCar: CarDecalsByModel | undefined,
  model: CarModelId
): CarDecalPreset {
  const found = decalsByCar?.[model];
  if (!found || !isValidDecalStyle(found.decalStyle)) {
    return { decalStyle: 'none', decalColor: '#ffffff' };
  }
  return {
    decalStyle: found.decalStyle,
    decalColor: found.decalColor ?? '#ffffff',
  };
}

export function applyCarSwitchCustomization(
  prevCustom: CarCustomization,
  nextModel: CarModelId,
  decalsByCar?: CarDecalsByModel
): CarCustomization {
  const preset = getCarDecalPreset(decalsByCar, nextModel);
  return {
    ...prevCustom,
    model: nextModel,
    decalStyle: preset.decalStyle,
    decalColor: preset.decalColor ?? '#ffffff',
  };
}

export function syncDecalMapWithCustomization(
  decalsByCar: CarDecalsByModel | undefined,
  custom: CarCustomization
): CarDecalsByModel {
  const next: CarDecalsByModel = { ...(decalsByCar ?? {}) };
  next[custom.model] = {
    decalStyle: custom.decalStyle ?? 'none',
    ...(custom.decalColor ? { decalColor: custom.decalColor } : {}),
  };
  return next;
}

export function savePersistedSettings(settings: PersistedGameSettings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota errors
  }
}

export function clearPersistedSettingsStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export const MOBILE_BUTTON_LABELS: Record<MobileButtonId, string> = {
  steerPad: 'عصا الحركة والتوجيه',
  throttleFwd: 'تسارع (بنزين)',
  throttleBack: 'فرملة / رجوع',
  jump: 'قفز للطيران (ضغطتان: شقلبة)',
  boost: 'نيترو (تيربو)',
  drift: 'تفحيط (Drift)',
  ballCam: 'كاميرا الكرة',
};

export const CONTROL_ACTION_LABELS: Record<ControlAction, string> = {
  throttleFwd: 'تسارع للأمام / خفض الأنف بالجو',
  throttleBack: 'فرملة ورجوع / رفع الأنف للطيران',
  steerLeft: 'انعطاف يسار',
  steerRight: 'انعطاف يمين',
  jump: 'قفز عادي للطيران (ضغطتان مع اتجاه: شقلبة)',
  boost: 'نيترو (تيربو وطيران جوي)',
  drift: 'تفحيط / تثبيت الدوران',
  rollLeft: 'تدوير جوي يسار (Air Roll L)',
  rollRight: 'تدوير جوي يمين (Air Roll R)',
  ballCam: 'تبديل كاميرا الكرة',
};

const GAMEPAD_CODE_LABELS: Record<string, string> = {
  GP_B0: '✕ / A',
  GP_B1: '○ / B',
  GP_B2: '□ / X',
  GP_B3: '△ / Y',
  GP_B4: 'L1 / LB',
  GP_B5: 'R1 / RB',
  GP_B6: 'L2 / LT',
  GP_B7: 'R2 / RT',
  GP_B8: 'Share / View',
  GP_B9: 'Options / Menu',
  GP_B10: 'L3 / LS',
  GP_B11: 'R3 / RS',
  GP_B12: 'D-Pad ↑',
  GP_B13: 'D-Pad ↓',
  GP_B14: 'D-Pad ←',
  GP_B15: 'D-Pad →',
  GP_B16: 'PS / Xbox',
  GP_B17: 'Touchpad',
};

export function formatKeyCodeLabel(code: string): string {
  if (!code) return 'Stick';
  if (code.startsWith('GP_B')) {
    return GAMEPAD_CODE_LABELS[code] ?? `Btn ${code.slice(4)}`;
  }
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  switch (code) {
    case 'Space':
      return 'Space';
    case 'ShiftLeft':
      return 'L-Shift';
    case 'ShiftRight':
      return 'R-Shift';
    case 'ControlLeft':
      return 'L-Ctrl';
    case 'ControlRight':
      return 'R-Ctrl';
    case 'AltLeft':
      return 'L-Alt';
    case 'AltRight':
      return 'R-Alt';
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'Enter':
      return 'Enter';
    case 'Backspace':
      return 'Backspace';
    default:
      return code;
  }
}

export function sortByPriceAsc<T extends { price: number }>(items: ReadonlyArray<T>): T[] {
  return [...items].sort((a, b) => a.price - b.price);
}

export const COLOR_WHEEL_PRICES: Record<ColorWheelSlotId, number> = {
  body: 3500,
  wheel: 2900,
  accent: 2800,
  decal: 2600,
  smoke: 2500,
};

export const PAINT_SWATCHES: ReadonlyArray<{ id: string; label: string; hex: string; price: number }> = [
  { id: 'platinum', label: 'فضي تيتانيوم', hex: '#cbd5e1', price: 1800 },
  { id: 'obsidian', label: 'أسود كربوني', hex: '#1e293b', price: 1500 },
  { id: 'violet', label: 'بنفسجي داكن', hex: '#6d28d9', price: 1200 },
  { id: 'crimson', label: 'أحمر قرمزي', hex: '#dc2626', price: 950 },
  { id: 'cyan', label: 'سماوي نيون', hex: '#0284c7', price: 750 },
  { id: 'emerald', label: 'أخضر سباقات', hex: '#059669', price: 550 },
  { id: 'orange', label: 'برتقالي ناري', hex: '#ea580c', price: 380 },
  { id: 'sky', label: 'أزرق روكيت', hex: '#0b57c4', price: 250 },
];

export const ACCENT_SWATCHES: ReadonlyArray<{ id: string; label: string; hex: string; price: number }> = [
  { id: 'gold', label: 'ذهبي', hex: '#fbbf24', price: 1400 },
  { id: 'pink', label: 'وردي نيون', hex: '#f472b6', price: 1100 },
  { id: 'white', label: 'أبيض لؤلؤي', hex: '#f8fafc', price: 850 },
  { id: 'lime', label: 'أخضر فسفوري', hex: '#4ade80', price: 620 },
  { id: 'ember', label: 'أحمر لهب', hex: '#f87171', price: 420 },
  { id: 'ice', label: 'سماوي فاتح', hex: '#38bdf8', price: 240 },
];

export const WHEEL_COLOR_SWATCHES: ReadonlyArray<{ id: string; label: string; hex: string; price: number }> = [
  { id: 'gold', label: 'ذهبي ملكي', hex: '#fbbf24', price: 1500 },
  { id: 'violet', label: 'بنفسجي', hex: '#a855f7', price: 1250 },
  { id: 'cyan', label: 'نيون سماوي', hex: '#38bdf8', price: 1050 },
  { id: 'crimson', label: 'أحمر سباقات', hex: '#ef4444', price: 850 },
  { id: 'emerald', label: 'أخضر زمردي', hex: '#22c55e', price: 700 },
  { id: 'bronze', label: 'برونزي', hex: '#b45309', price: 550 },
  { id: 'graphite', label: 'كربون داكن', hex: '#334155', price: 420 },
  { id: 'silver', label: 'فضي كروم', hex: '#d1d5db', price: 280 },
];

export const EXHAUST_SMOKE_SWATCHES: ReadonlyArray<{ id: string; label: string; hex: string; price: number }> = [
  { id: 'gold', label: 'غبار ذهبي', hex: '#fde047', price: 1250 },
  { id: 'purple', label: 'بلازما بنفسجي', hex: '#c084fc', price: 1050 },
  { id: 'emerald', label: 'زمردي نيون', hex: '#4ade80', price: 880 },
  { id: 'crimson', label: 'دخان قرمزي', hex: '#f87171', price: 720 },
  { id: 'blue', label: 'سماوي توربو', hex: '#38bdf8', price: 580 },
  { id: 'orange', label: 'ناري برتقالي', hex: '#fb923c', price: 420 },
  { id: 'dark', label: 'دخان كربوني', hex: '#475569', price: 320 },
  { id: 'classic', label: 'رمادي كلاسيكي', hex: '#cbd5e1', price: 220 },
];

export const BOOST_FLAME_META: ReadonlyArray<{
  id: BoostColorId;
  labelAr: string;
  labelEn: string;
  price: number;
}> = [
  { id: 'emerald', labelAr: 'زمردي', labelEn: 'Emerald', price: 1100 },
  { id: 'purple', labelAr: 'بنفسجي', labelEn: 'Purple', price: 900 },
  { id: 'blue', labelAr: 'سماوي', labelEn: 'Cyan', price: 650 },
  { id: 'fire', labelAr: 'ناري', labelEn: 'Fire', price: 300 },
];

export const WHEEL_FINISH_META: ReadonlyArray<{
  id: WheelFinishId;
  labelAr: string;
  labelEn: string;
  price: number;
}> = [
  { id: 'gold', labelAr: 'ذهبي', labelEn: 'Gold', price: 1350 },
  { id: 'carbon', labelAr: 'كربون', labelEn: 'Carbon', price: 950 },
  { id: 'alloy', labelAr: 'فضي', labelEn: 'Silver', price: 300 },
];

export const PAINT_FINISH_META: ReadonlyArray<{ id: PaintFinishId; label: string; price: number }> = [
  { id: 'chrome', label: 'كروم مرآتي', price: 2400 },
  { id: 'pearl', label: 'لؤلؤي متموج', price: 1500 },
  { id: 'metallic', label: 'ميتاليك معدني', price: 850 },
  { id: 'matte', label: 'مطفي (Matte)', price: 450 },
  { id: 'gloss', label: 'لامع سباقات', price: 250 },
];

export const WHEEL_STYLE_META: ReadonlyArray<{ id: WheelStyleId; label: string; price: number }> = [
  { id: 'crown_gold', label: 'تاج ملكي مزدوج', price: 3800 },
  { id: 'forged_star', label: 'نجمة سباق خماسية', price: 2600 },
  { id: 'aero_blade', label: 'شفرات هوائية', price: 1750 },
  { id: 'turbine', label: 'توربيني مروحي', price: 1100 },
  { id: 'sport', label: 'رياضي 10 أذرع', price: 450 },
];

export const EXHAUST_STYLE_META: ReadonlyArray<{
  id: ExhaustStyleId;
  label: string;
  desc: string;
  price: number;
}> = [
  { id: 'twin_titan', label: 'تيتانيوم عملاق', desc: 'توأم ضخم بسحابة دخان عريضة', price: 2800 },
  { id: 'side_burner', label: 'حارق جانبي مزدوج', desc: 'أنابيب مائلة تنفث الدخان للخارج', price: 1950 },
  { id: 'center_hex', label: 'وسط سداسي', desc: 'فتحة سداسية مركزية بدخان كثيف', price: 1300 },
  { id: 'quad', label: 'عادم رباعي', desc: '4 أنابيب تطلق 4 مسارات دخان', price: 800 },
  { id: 'dual', label: 'عادم ثنائي', desc: 'فتحتان خلفيتان متوازنتان', price: 350 },
];

export const CHASSIS_TRIM_META: ReadonlyArray<{ id: ChassisTrimStyleId; label: string; price: number }> = [
  { id: 'cyber_neon', label: 'حواف نيون مضيئة', price: 3600 },
  { id: 'gt_wide', label: 'بدي وايد GT رياضي', price: 2400 },
  { id: 'carbon_aero', label: 'كربون أيرو + جناح', price: 1500 },
  { id: 'stock', label: 'قياسي نظيف', price: 400 },
];

export const GOAL_EXPLOSION_META: ReadonlyArray<{
  id: GoalExplosionId;
  label: string;
  desc: string;
  price: number;
  isVip: boolean;
}> = [
  { id: 'dragon_nova', label: 'نوفا التنين المشتعل', desc: 'تنينان عملاقان من اللهب يلتفان نحو السماء مع عمود بلازما', price: 5500, isVip: true },
  { id: 'galaxy_vortex', label: 'دوامة المجرة الكونية', desc: 'أذرع مجرّية لولبية وسديم نجوم متلألئ يدور حول المرمى', price: 4900, isVip: true },
  { id: 'phoenix_nova', label: 'عنقاء الجحيم المجنّحة', desc: 'طائر عنقاء ناري عملاق يفرد جناحيه ويطلق عاصفة ريش وجمر', price: 4600, isVip: true },
  { id: 'sky_squadron', label: 'أسطول السماء (اسمك بالدخان)', desc: 'سيارات نفاثة تطير بالسماء وتكتب اسمك المخصص بالدخان', price: 4200, isVip: true },
  { id: 'cyber_pulse', label: 'نبضة السايبر الرقمية', desc: 'شبكة هولوغرام ليزرية ومكعبات ديجيتال وموجة نبض كهربائية', price: 3800, isVip: true },
  { id: 'frost_shatter', label: 'انفجار الجليد البلوري', desc: 'بلورات ثلج عملاقة تنبثق من الأرض ثم تتهشم في عاصفة صقيع', price: 3600, isVip: true },
  { id: 'golden_wave', label: 'موجة التتويج الذهبية', desc: 'تاج بطولات ذهبي عملاق وهالات شمسية تملأ السماء', price: 3200, isVip: true },
  { id: 'singularity', label: 'ثقب جاذبية أسود', desc: 'امتصاص أفق الحدث ثم انفجار كونـي هائل عبر الساحة', price: 2200, isVip: true },
  { id: 'lightning', label: 'عاصفة البرق الخارقة', desc: 'صواعق رعدية ثلاثية الأبعاد تغطي نصف الملعب والشاشة', price: 1400, isVip: true },
  { id: 'classic', label: 'انفجار الأبطال الخارق', desc: 'قبة بلازما وشرائط حلزونية وموجات صدمة عملاقة', price: 400, isVip: false },
];
