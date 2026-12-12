export type CameraPresetId =
  | 'chase'
  | 'orbit'
  | 'broadcast'
  | 'pitch'
  | 'goal'
  | 'stands';

export type AtmospherePresetId = 'morning' | 'golden' | 'daylight' | 'evening' | 'night';

export type WeatherPresetId = 'dynamic' | 'clear' | 'fog' | 'rain' | 'storm';

export type ArenaThemeId = 'cyber' | 'sunset' | 'orbital';

export type ArenaLayoutId = 'classic' | 'long' | 'compact' | 'wide' | 'grand' | 'oasis' | 'skydeck';

export type CrowdMoodId = 'calm' | 'hype';

export type DifficultyId = 'easy' | 'medium' | 'hard' | 'impossible';

export type QualityPresetId = 'nokia' | 'low' | 'medium' | 'high' | 'ultra';

export type GameModeId = '1p' | '2p' | 'freeplay';

export type SplitScreenLayout = 'split' | 'shared';

export type CarCategoryId =
  | 'all'
  | 'supercar'
  | 'sport'
  | 'muscle'
  | 'track'
  | 'offroad'
  | 'vip';

export type CarModelId =
  | 'octane'
  | 'dominus'
  | 'fennec'
  | 'cyclone'
  | 'veneno'
  | 'breakout'
  | 'merc'
  | 'takumi'
  | 'scarab'
  | 'mantis'
  | 'jager'
  | 'ripper'
  | 'viper_acr'
  | 'huracan_gt3'
  | 'gtr_nismo'
  | 'mustang_dark'
  | 'raptor_baja'
  | 'monza_lmp'
  | 'countach_88'
  | 'impreza_wrc'
  | 'bugatti_chiron'
  | 'corvette_z06'
  | 'valkyrie_amr'
  | 'porsche_918'
  | 'rubicon_4x4'
  | 'goliath_6x6'
  | 'defender_safari'
  | 'wrangler_titan'
  | 'bronco_baja'
  | 'hummer_atlas'
  | 'phantom_gt'
  | 'hyperion_x'
  | 'solaris_f1'
  | 'obsidian_apex'
  | 'ferrari_458_vip'
  | 'milk_truck_vip'
  | 'techno_buggy_vip'
  | 'toy_car_vip'
  | 'concept_hyper_vip'
  | 'classic_roadster_vip'
  | 'aero_stunt_vip'
  | 'pirate_galleon_vip';

export type BoostColorId = 'fire' | 'blue' | 'purple' | 'emerald';

export type WheelFinishId = 'alloy' | 'gold' | 'carbon';

export type PaintFinishId = 'gloss' | 'metallic' | 'matte' | 'pearl' | 'chrome';

export type WheelStyleId = 'sport' | 'turbine' | 'aero_blade' | 'forged_star' | 'crown_gold';

export type ExhaustStyleId = 'dual' | 'quad' | 'center_hex' | 'side_burner' | 'twin_titan';

export type ChassisTrimStyleId = 'stock' | 'carbon_aero' | 'gt_wide' | 'cyber_neon';

export type TopperStyleId =
  | 'none'
  | 'turbo_fin'
  | 'propeller'
  | 'viking_horns'
  | 'halo'
  | 'crown'
  | 'baseball_cap'
  | 'top_hat'
  | 'cowboy_hat'
  | 'wizard_hat'
  | 'sombrero'
  | 'mohawk'
  | 'devil_horns'
  | 'party_hat'
  | 'police_siren'
  | 'fez_hat'
  | 'shemagh_agal'
  | 'samurai_helmet'
  | 'pirate_hat'
  | 'chef_hat'
  | 'royal_turban'
  | 'cat_ears'
  | 'astronaut_helmet'
  | 'shark_fin'
  | 'flame_crown';

export type DecalStyleId =
  | 'none'
  | 'racing_stripes'
  | 'flames'
  | 'lightning'
  | 'tribal_dragon'
  | 'wolf_pack'
  | 'cyber_circuit'
  | 'carbon_hex'
  | 'tiger_claws'
  | 'skull_king'
  | 'phoenix_wings'
  | 'samurai_slash'
  | 'camo_stealth'
  | 'galaxy_stars'
  | 'checker_flag'
  | 'hazard_stripes'
  | 'arabic_kufic'
  | 'shark_teeth'
  | 'viper_scales'
  | 'golden_crown'
  | 'sakura_drift'
  | 'neon_pulse'
  | 'venom_web'
  | 'falcon_crest';

export type AntennaId = string; // 'none' | 'flag_XX' (ISO-2 world countries) | 'ant_XXX' (3D antennas)

export type GoalExplosionId =
  | 'classic'
  | 'singularity'
  | 'lightning'
  | 'dragon_nova'
  | 'golden_wave'
  | 'sky_squadron'
  | 'phoenix_nova'
  | 'galaxy_vortex'
  | 'cyber_pulse'
  | 'frost_shatter';

export type LanguageId = 'ar' | 'en';

export type DevicePlatform = 'pc' | 'mobile';

export type MobileSteeringMode = 'analog' | 'arrows';

export type MobileButtonId =
  | 'steerPad'
  | 'throttleFwd'
  | 'throttleBack'
  | 'jump'
  | 'boost'
  | 'drift'
  | 'ballCam';

export interface MobileControlSlot {
  xPct: number; // 4..96 horizontal % from left
  yPct: number; // 12..94 vertical % from top
  scale: number; // 0.7..1.45
  opacity: number; // 0.4..1.0
}

export interface MobileHudConfig {
  steeringMode: MobileSteeringMode;
  slots: Record<MobileButtonId, MobileControlSlot>;
}

export type GarageFocusArea = 'default' | 'paint' | 'wheels' | 'spoiler' | 'exhaust' | 'roof' | 'antenna';

export type ColorWheelSlotId = 'body' | 'accent' | 'decal' | 'wheel' | 'smoke';

export interface UnlockedPartsState {
  paintFinishes: PaintFinishId[];
  wheelStyles: WheelStyleId[];
  exhaustStyles: ExhaustStyleId[];
  chassisTrims: ChassisTrimStyleId[];
  goalExplosions: GoalExplosionId[];
  decalStyles?: DecalStyleId[];
  topperStyles?: TopperStyleId[];
  antennas?: AntennaId[];
  colors?: string[];
  colorWheels?: ColorWheelSlotId[];
  boostColors?: BoostColorId[];
  wheelFinishes?: WheelFinishId[];
}

export interface CarCustomization {
  model: CarModelId;
  bodyColor: string;
  accentColor: string;
  boostColor: BoostColorId;
  wheelFinish: WheelFinishId;
  paintFinish?: PaintFinishId;
  wheelStyle?: WheelStyleId;
  wheelColor?: string;
  exhaustStyle?: ExhaustStyleId;
  exhaustSmokeColor?: string;
  exhaustSmokeIntensity?: number;
  chassisTrimStyle?: ChassisTrimStyleId;
  goalExplosion?: GoalExplosionId;
  decalStyle?: DecalStyleId;
  decalColor?: string;
  topperStyle?: TopperStyleId;
  antennaId?: AntennaId;
  plateText?: string;
  skyText?: string;
}

export interface CarDecalPreset {
  decalStyle: DecalStyleId;
  decalColor?: string;
}

export type CarDecalsByModel = Partial<Record<CarModelId, CarDecalPreset>>;

export interface CarCatalogItem {
  id: CarModelId;
  name: string;
  category?: Exclude<CarCategoryId, 'all'>;
  tierLabel: string;
  tagline: string;
  perk: string;
  price: number;
  requiredLevel?: number;
  isStoreExclusive?: boolean;
  storePackageId?: string;
  storePriceLabel?: string;
  defaultBodyColor: string;
  defaultAccentColor: string;
  stats: {
    speed: number;
    accel: number;
    power: number;
    control: number;
  };
  physics: {
    topSpeedMul: number;
    accelMul: number;
    boostBurnMul: number;
    turnGripMul: number;
    airControlMul: number;
    hitPowerMul: number;
    hitboxHalfW: number;
    hitboxHalfL: number;
    hitboxHalfH: number;
  };
}

export type ControlAction =
  | 'throttleFwd'
  | 'throttleBack'
  | 'steerLeft'
  | 'steerRight'
  | 'jump'
  | 'boost'
  | 'drift'
  | 'rollLeft'
  | 'rollRight'
  | 'ballCam';

export type KeyBindings = Record<ControlAction, string>;

export type GamepadBindingAction = ControlAction | 'pause';

export type GamepadBindings = Record<GamepadBindingAction, string>;

export type KickoffStep = 3 | 2 | 1 | 'go' | null;

export type MatchPhase = 'playing' | 'overtime' | 'ended';

export type SlotIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface PlayerMatchStat {
  slotIndex: SlotIndex;
  name: string;
  team: 'blue' | 'orange';
  isBot: boolean;
  goals: number;
  assists?: number;
  shots: number;
  saves: number;
  demos: number;
  points: number;
  pingMs: number;
}

export interface MatchStats {
  blueGoals: number;
  orangeGoals: number;
  blueShots: number;
  orangeShots: number;
  blueSaves: number;
  orangeSaves: number;
  blueDemos: number;
  orangeDemos: number;
  bluePoints: number;
  orangePoints: number;
  mvp: 'blue' | 'orange';
  players?: PlayerMatchStat[];
}

export interface QuickChatMessage {
  id: number;
  senderName: string;
  team: 'blue' | 'orange' | 'spectate';
  text: string;
}

export interface MatchEventBanner {
  id: number;
  team: 'blue' | 'orange';
  kind: 'shot' | 'save' | 'demo';
  label: string;
  playerName?: string;
  isEpicSave?: boolean;
}

export interface MatchState {
  phase: MatchPhase;
  timeRemainingSec: number;
  overtimeElapsedSec: number;
  durationSec: number;
  blueScore: number;
  orangeScore: number;
  zeroSecondActive: boolean;
  overtimeBanner: boolean;
  winner: 'blue' | 'orange' | null;
  paused: boolean;
  gameMode: GameModeId;
  difficulty: DifficultyId;
  isLanMatch?: boolean;
  lanRole?: 'host' | 'guest' | null;
  lanHasRemotePlayers?: boolean;
  hostPaused?: boolean;
}

export type ReplayAngleId = 'scorer' | 'broadcast' | 'goalpost';

export interface ReplayHudState {
  active: boolean;
  scoringTeam: 'blue' | 'orange' | null;
  scorerName?: string;
  scorerSlot?: SlotIndex;
  assisterName?: string;
  assisterSlot?: SlotIndex | null;
  progress: number; // 0..1
  angleId: ReplayAngleId;
  slowMo: boolean;
}

export interface CarHudState {
  speedKmh: number;
  braking: boolean;
  drifting: boolean;
  reversing: boolean;
  headlightsOn: boolean;
  boost: number;
  boosting: boolean;
  supersonic: boolean;
  airborne: boolean;
  flipping: boolean;
  demolished: boolean;
  respawnSec: number;
}

export interface DualCarHudState {
  p1: CarHudState;
  p2: CarHudState;
}

export interface LoadingProgressState {
  progress: number; // 0..100
  ready: boolean;
}

export type MatchSizeId = '1v1' | '2v2' | '3v3' | '4v4';

export type LanTeamChoice = 'blue' | 'orange' | 'spectate';

export interface LanSlotInfo {
  slotIndex: SlotIndex;
  team: 'blue' | 'orange';
  playerId: string | null;
  socialId?: string;
  playerName: string;
  isBot: boolean;
  isHost: boolean;
  custom: CarCustomization;
}

export interface LanRoomMemberInfo {
  clientId: string;
  socialId?: string;
  name: string;
  role: 'host' | 'guest';
  slotIndex: SlotIndex | null;
  custom?: CarCustomization;
}

export interface LobbyMemberInfo {
  id: string;
  name: string;
  role: 'host' | 'guest';
  custom: CarCustomization;
}

export interface RoomFriendSignal {
  kind: 'request' | 'accept';
  fromSocialId: string;
  fromName: string;
  targetSocialId?: string;
}

export interface StartMatchConfig {
  durationSec?: number;
  gameMode?: GameModeId;
  matchSize?: MatchSizeId;
  difficulty?: DifficultyId;
  splitLayout?: SplitScreenLayout;
  arenaTheme?: ArenaThemeId;
  arenaLayout?: ArenaLayoutId;
}

export interface LanRoomInfo {
  code: string;
  name: string;
  hostName: string;
  guestName: string | null;
  mapTheme: ArenaThemeId;
  arenaLayout?: ArenaLayoutId;
  durationSec: number;
  matchSize: MatchSizeId;
  hasPassword: boolean;
  isPrivate?: boolean;
  botFill: boolean;
  playerCount: number;
  maxPlayers: number;
  status: 'waiting' | 'playing';
  createdAt: number;
  slots: LanSlotInfo[];
  members?: LanRoomMemberInfo[];
  hostIp?: string;
  wsUrl?: string;
  isRemote?: boolean;
  isRankedMatch?: boolean;
  activeMatchId?: string | null;
}

export interface StartLanMatchConfig {
  role: 'host' | 'guest';
  myClientId: string;
  mySlot: SlotIndex | null;
  matchSize: MatchSizeId;
  durationSec: number;
  arenaTheme: ArenaThemeId;
  arenaLayout?: ArenaLayoutId;
  slots: LanSlotInfo[];
  botFill?: boolean;
  playerCount?: number;
}

export interface OnboardingStepInfo {
  active: boolean;
  stepIndex: number; // 0..4
  totalSteps: number;
  title: string;
  instruction: string;
  actionHint: string;
  requiredAction: 'steer' | 'boost' | 'jump' | 'flip' | 'save' | 'ballCam';
  steerDirection?: 'left' | 'right';
  waitingForAction: boolean;
  inSlowMoCue?: boolean;
  stepCompletedFlash?: boolean;
  completed: boolean;
}

export interface PerfStats {
  fps: number;
  drawCalls: number;
  frameMs: number;
}

export interface LobbyOverlayMemberPos {
  id: string;
  name: string;
  role: 'host' | 'guest';
  xPct: number;
  yPct: number;
  visible: boolean;
}

export interface LobbyOverlayScreenPos {
  selfScreenPos: { xPct: number; yPct: number; visible: boolean };
  partnerScreenPos: { xPct: number; yPct: number; visible: boolean };
  memberScreenPositions?: LobbyOverlayMemberPos[];
  inviteSpotScreenPos?: { xPct: number; yPct: number; visible: boolean };
}

export interface StadiumCameraSettings {
  cameraFov: number;
  cameraDistance: number;
  cameraHeight: number;
  cameraAngle: number;
  cameraStiffness: number;
  cameraShake: boolean;
  autoBallCam: boolean;
}

export interface StadiumControlSettings {
  steerSensitivity: number;
  aerialSensitivity: number;
  invertAirPitch: boolean;
  gamepadDeadzone: number;
}

export interface StadiumController {
  setCameraPreset: (preset: CameraPresetId) => void;
  setBallCam: (enabled: boolean, playerIndex?: 1 | 2) => void;
  setCameraSettings?: (cfg: Partial<StadiumCameraSettings>) => void;
  setControlSettings?: (cfg: Partial<StadiumControlSettings>) => void;
  setAtmosphere: (atmosphere: AtmospherePresetId) => void;
  setWeather: (weather: WeatherPresetId) => void;
  setArenaTheme: (theme: ArenaThemeId) => void;
  setArenaLayout: (layout: ArenaLayoutId) => void;
  setCrowdMood: (mood: CrowdMoodId) => void;
  setQuality: (quality: QualityPresetId) => void;
  setDifficulty: (difficulty: DifficultyId) => void;
  setPlayerLevel: (level: number) => void;
  setGameMode: (mode: GameModeId, splitLayout?: SplitScreenLayout) => void;
  setPaused: (paused: boolean) => void;
  setRenderSuspended: (suspended: boolean) => void;
  setPerfStatsEnabled: (enabled: boolean) => void;
  setKeyBindings: (p1: KeyBindings, p2: KeyBindings) => void;
  setGamepadBindings?: (p1: GamepadBindings, p2: GamepadBindings) => void;
  setCarCustomization: (playerIndex: 1 | 2, custom: CarCustomization) => void;
  setPlayerName: (name: string) => void;
  setLanguage?: (lang: LanguageId) => void;
  triggerWave: () => void;
  setAutoRotate: (enabled: boolean) => void;
  setHeadlights: (on: boolean) => void;
  setAirGravityScale: (scale: number) => void;
  getAirGravityScale: () => number;
  resetCar: () => void;
  resetFreeplayBall: () => void;
  cycleSpectateTarget: () => string;
  startNewMatch: (config?: StartMatchConfig) => void;
  startLanMatch: (config: StartLanMatchConfig, netClient: unknown) => void;
  updateLanRoster: (
    slots: LanSlotInfo[],
    mySlot: SlotIndex | null,
    notice?: string,
    playerCount?: number,
    myClientId?: string
  ) => void;
  exitLanMatch: () => void;
  skipReplay: () => void;
  startOnboarding: () => void;
  restartOnboardingStep: () => void;
  nextOnboardingStep: () => void;
  stopOnboarding: () => void;
  setVirtualInput: (input: {
    throttle?: number;
    steer?: number;
    dodgePitch?: number;
    jump?: boolean;
    boost?: boolean;
    drift?: boolean;
    rollLeft?: boolean;
    rollRight?: boolean;
  }) => void;
  enterMenuShowcase: () => void;
  setSplashShowcase: (active: boolean) => void;
  setLobbyPartner: (partner: { name: string; custom: CarCustomization } | null) => void;
  setLobbyMembers?: (members: LobbyMemberInfo[]) => void;
  captureScreenshotDataUrl?: (mimeType?: string, quality?: number) => string | null;
  dispose: () => void;
}
