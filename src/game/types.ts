export type GameState = 'title' | 'playing' | 'paused' | 'gameover';
export type MapId = 'city' | 'desert' | 'village';
export type GameMode = 'survival' | 'boss_rush' | 'time_attack';
export type WeaponId = 'pistol' | 'rifle' | 'shotgun' | 'sniper';
export type ZombieKind = 'walker' | 'runner' | 'boss';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type BuffKind = 'double_damage' | 'rapid_fire';

export interface WeaponSpec {
  id: WeaponId;
  slot: 1 | 2 | 3 | 4;
  name: string;
  role: string;
  damage: number;
  headshotMult: number;
  fireRate: number; // shots per second
  magSize: number;
  maxReserve: number;
  reloadTime: number; // seconds
  spread: number; // radians
  adsSpread: number;
  pellets: number;
  range: number;
  recoilKick: number;
  automatic: boolean;
  adsFov: number;
  unlockCost: number;
  ammoCost: number;
  ammoPack: number;
}

export interface MapMeta {
  id: MapId;
  name: string;
  subtitle: string;
  accentHex: string;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
}

export interface ModeMeta {
  id: GameMode;
  name: string;
  subtitle: string;
  accentHex: string;
}

export interface RankInfo {
  id: string;
  name: string;
  minXp: number;
  nextXp: number | null;
  primaryColor: string;
  borderColor: string;
}

export interface PlayerProgress {
  totalXp: number;
  bestScore: number;
  totalKills: number;
  highestWave: number;
}

export type TouchControlsMode = 'auto' | 'on' | 'off';

export interface GameSettings {
  quality: GraphicsQuality;
  sensitivity: number; // 0.5 to 2.0
  muted: boolean;
  musicVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
  touchControls: TouchControlsMode;
}

export interface UpgradeLevels {
  damage: number; // 0..5
  maxHp: number; // 0..5
  speed: number; // 0..5
}

export interface WeaponRuntimeState {
  id: WeaponId;
  unlocked: boolean;
  ammo: number;
  reserve: number;
}

export interface FloatingDamagePopup {
  id: number;
  text: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  isHeadshot: boolean;
  isVehicle: boolean;
  isHeal?: boolean;
}

export interface RadarEntity {
  dx: number; // normalized -1..1 relative to player forward/right
  dz: number;
  kind: 'walker' | 'runner' | 'boss' | 'vehicle' | 'airdrop' | 'barrel';
}

export interface HudBanner {
  id: number;
  title: string;
  subtitle: string;
  tone: 'gold' | 'crimson' | 'emerald';
}

export interface RunSummary {
  victory: boolean;
  reasonTitle: string;
  mode: GameMode;
  map: MapId;
  score: number;
  bestScore: number;
  kills: number;
  headshots: number;
  waveReached: number;
  coinsEarned: number;
  xpEarned: number;
  durationSec: number;
  rankBefore: RankInfo;
  rankAfter: RankInfo;
}

export interface HudSnapshot {
  state: GameState;
  mode: GameMode;
  map: MapId;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  coins: number;
  score: number;
  kills: number;
  headshots: number;
  streak: number;
  wave: number;
  zombiesRemaining: number;
  timeRemainingSec: number | null;
  activeWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponRuntimeState>;
  isReloading: boolean;
  reloadProgress: number; // 0..1
  isAds: boolean;
  grenades: number;
  medkits: number;
  inVehicle: boolean;
  nearVehicle: boolean;
  vehicleSpeedKmh: number;
  vehicleHp: number;
  vehicleMaxHp: number;
  nearAirdrop: boolean;
  activeBuff: { kind: BuffKind; label: string; remainingSec: number } | null;
  bossBar: { name: string; hp: number; maxHp: number } | null;
  hitMarker: 'none' | 'body' | 'head';
  damageFlash: number; // 0..1
  dodgeCooldownRatio: number; // 0..1
  upgrades: UpgradeLevels;
  shopOpen: boolean;
  pointerLocked: boolean;
  radar: RadarEntity[];
  playerYaw: number;
  popups: FloatingDamagePopup[];
  banner: HudBanner | null;
  summary: RunSummary | null;
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  pistol: {
    id: 'pistol',
    slot: 1,
    name: 'مسدس تكتيكي',
    role: 'سريع ودقيق',
    damage: 28,
    headshotMult: 2.1,
    fireRate: 4.5,
    magSize: 15,
    maxReserve: 150,
    reloadTime: 1.15,
    spread: 0.018,
    adsSpread: 0.005,
    pellets: 1,
    range: 75,
    recoilKick: 0.025,
    automatic: false,
    adsFov: 48,
    unlockCost: 0,
    ammoCost: 35,
    ammoPack: 45,
  },
  rifle: {
    id: 'rifle',
    slot: 2,
    name: 'بندقية هجومية',
    role: 'إطلاق آلي متوازن',
    damage: 34,
    headshotMult: 2.0,
    fireRate: 9.2,
    magSize: 30,
    maxReserve: 240,
    reloadTime: 1.65,
    spread: 0.028,
    adsSpread: 0.009,
    pellets: 1,
    range: 95,
    recoilKick: 0.032,
    automatic: true,
    adsFov: 44,
    unlockCost: 0,
    ammoCost: 60,
    ammoPack: 60,
  },
  shotgun: {
    id: 'shotgun',
    slot: 3,
    name: 'شوزن قتالي',
    role: 'ضرر مدمر قريب',
    damage: 19,
    headshotMult: 1.75,
    fireRate: 1.35,
    magSize: 8,
    maxReserve: 64,
    reloadTime: 1.95,
    spread: 0.095,
    adsSpread: 0.055,
    pellets: 7,
    range: 42,
    recoilKick: 0.075,
    automatic: false,
    adsFov: 50,
    unlockCost: 220,
    ammoCost: 70,
    ammoPack: 16,
  },
  sniper: {
    id: 'sniper',
    slot: 4,
    name: 'قناصة ثقيلة',
    role: 'إصابة قاتلة بعيدة',
    damage: 135,
    headshotMult: 2.5,
    fireRate: 0.9,
    magSize: 5,
    maxReserve: 40,
    reloadTime: 2.15,
    spread: 0.012,
    adsSpread: 0.001,
    pellets: 1,
    range: 145,
    recoilKick: 0.095,
    automatic: false,
    adsFov: 26,
    unlockCost: 340,
    ammoCost: 85,
    ammoPack: 10,
  },
};

export const WEAPON_ORDER: WeaponId[] = ['pistol', 'rifle', 'shotgun', 'sniper'];

export const MAPS: Record<MapId, MapMeta> = {
  city: {
    id: 'city',
    name: 'المدينة المدمرة',
    subtitle: 'شوارع متصدعة ومتاريس خرسانية وإنارة متقطعة',
    accentHex: '#f59e0b',
    skyHex: 0x161d29,
    fogHex: 0x161d29,
    fogDensity: 0.0145,
    sunHex: 0xffc88a,
    sunIntensity: 1.9,
    hemiSkyHex: 0x4b6587,
    hemiGroundHex: 0x1f242c,
    hemiIntensity: 0.85,
  },
  desert: {
    id: 'desert',
    name: 'القاعدة الصحراوية',
    subtitle: 'رمال ذهبية ومخابئ محصنة وبراميل وقود متفجرة',
    accentHex: '#ea580c',
    skyHex: 0x4c3524,
    fogHex: 0x4c3524,
    fogDensity: 0.012,
    sunHex: 0xffe0a3,
    sunIntensity: 2.4,
    hemiSkyHex: 0x9c7b5c,
    hemiGroundHex: 0x4d351e,
    hemiIntensity: 0.95,
  },
  village: {
    id: 'village',
    name: 'القرية المهجورة',
    subtitle: 'ضباب الغسق وبيوت حجرية ونيران مخيمات مشتعلة',
    accentHex: '#ef4444',
    skyHex: 0x131922,
    fogHex: 0x131922,
    fogDensity: 0.0185,
    sunHex: 0xaec6f0,
    sunIntensity: 1.45,
    hemiSkyHex: 0x3b4d6b,
    hemiGroundHex: 0x1a1e18,
    hemiIntensity: 0.8,
  },
};

export const MODES: Record<GameMode, ModeMeta> = {
  survival: {
    id: 'survival',
    name: 'طور البقاء',
    subtitle: 'موجات زومبي متصاعدة مع إمدادات جوية ومتجر تكتيكي',
    accentHex: '#f59e0b',
  },
  boss_rush: {
    id: 'boss_rush',
    name: 'طور الزعماء',
    subtitle: 'معارك ضارية ضد الزعماء العمالقة ومكافآت مضاعفة',
    accentHex: '#ef4444',
  },
  time_attack: {
    id: 'time_attack',
    name: 'طور التحدي الزمني',
    subtitle: '٣ دقائق من القتال المتواصل لأعلى نتيجة وسلسلة قتلى',
    accentHex: '#38bdf8',
  },
};

export const RANKS: RankInfo[] = [
  {
    id: 'bronze',
    name: 'برونزي',
    minXp: 0,
    nextXp: 1500,
    primaryColor: '#cd7f32',
    borderColor: '#a16207',
  },
  {
    id: 'silver',
    name: 'فضي',
    minXp: 1500,
    nextXp: 4000,
    primaryColor: '#cbd5e1',
    borderColor: '#64748b',
  },
  {
    id: 'gold',
    name: 'ذهبي',
    minXp: 4000,
    nextXp: 9000,
    primaryColor: '#f59e0b',
    borderColor: '#b45309',
  },
  {
    id: 'platinum',
    name: 'بلاتيني',
    minXp: 9000,
    nextXp: 18000,
    primaryColor: '#38bdf8',
    borderColor: '#0284c7',
  },
  {
    id: 'heroic',
    name: 'بطولي',
    minXp: 18000,
    nextXp: null,
    primaryColor: '#ef4444',
    borderColor: '#b91c1c',
  },
];

export const ARENA_HALF_SIZE = 54;
export const TIME_ATTACK_SECONDS = 180;
