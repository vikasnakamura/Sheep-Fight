import type {
  Difficulty,
  DoctrineId,
  FlockUpgradeId,
  FlockUpgrades,
  GameMode,
  RelicId,
} from './types';

export type ArenaThemeId = 'meadow' | 'autumn' | 'frost' | 'night';
export type FlockSkinId = 'classic' | 'sakura' | 'obsidian' | 'golden';

export interface ArenaThemeConfig {
  id: ArenaThemeId;
  name: string;
  subtitle: string;
  price: number;
  swatchPrimary: string;
  swatchSecondary: string;
  skyHex: number;
  groundHex: number;
  laneEvenHex: string;
  laneOddHex: string;
  pathTint: string;
  flowerA: string;
  flowerB: string;
  woodHex: number;
  treeTrunkHex: number;
  treeLeafHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunHex: number;
  sunIntensity: number;
  rimHex: number;
  rimIntensity: number;
}

export interface FlockSkinConfig {
  id: FlockSkinId;
  name: string;
  subtitle: string;
  price: number;
  swatchWool: string;
  swatchAccent: string;
  woolHex: number;
  woolRoughness: number;
  woolMetalness: number;
  faceHex: number;
  scarfHex: number;
}

export interface CampaignStage {
  id: string;
  stageNumber: number;
  bossName: string;
  title: string;
  tagline: string;
  difficulty: Difficulty;
  arenaTheme: ArenaThemeId;
  enemyHp: number;
  enemyStartMana: number;
  firstClearCoins: number;
  repeatCoins: number;
}

export type QuestMetric = 'wins' | 'matches' | 'spawned' | 'spells' | 'pickups' | 'damage';

export interface DailyQuest {
  id: string;
  title: string;
  metric: QuestMetric;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
}

export interface LeagueTier {
  name: string;
  minTrophies: number;
  nextTrophies: number | null;
  accentClass: string;
}

export interface DoctrineConfig {
  id: DoctrineId;
  name: string;
  tagline: string;
  bonusText: string;
  accentClass: string;
}

export interface FlockUpgradeConfig {
  id: FlockUpgradeId;
  name: string;
  description: string;
  perLevelLabel: string;
  costs: [number, number, number, number];
}

export interface RelicConfig {
  id: RelicId;
  name: string;
  tag: string;
  description: string;
  accentClass: string;
}

export const DEFAULT_FLOCK_UPGRADES: FlockUpgrades = {
  might: 0,
  bastion: 0,
  mana_spring: 0,
  warhorn: 0,
};

export const DOCTRINES: Record<DoctrineId, DoctrineConfig> = {
  balanced: {
    id: 'balanced',
    name: 'Meadow Tactician',
    tagline: 'Balanced flock & extra starting crate luck',
    bonusText: 'All-around sheep odds · +10% Stampede charge',
    accentClass: 'bg-emerald-600 border-emerald-900 text-white',
  },
  swarm: {
    id: 'swarm',
    name: 'Swarm Rush',
    tagline: 'Relentless speed & multi-lane pressure',
    bonusText: '-14% spawn cooldown · Higher Lamb, Medic & King odds',
    accentClass: 'bg-sky-600 border-sky-900 text-white',
  },
  fortress: {
    id: 'fortress',
    name: 'Iron Fortress',
    tagline: 'Heavy armor, tanky rams & Clutch heals',
    bonusText: '+25 Barn HP · Higher Knight, Glacier & Titan odds · Clutch +4 HP',
    accentClass: 'bg-amber-600 border-amber-900 text-white',
  },
  arcane: {
    id: 'arcane',
    name: 'Arcane Storm',
    tagline: 'Non-stop spell combos & fast mana flow',
    bonusText: 'Start +2 Mana · +22% Mana regen · -25% Spell cooldowns',
    accentClass: 'bg-indigo-600 border-indigo-900 text-white',
  },
};

export const DOCTRINE_ORDER: DoctrineId[] = ['balanced', 'swarm', 'fortress', 'arcane'];

export const FLOCK_UPGRADES: Record<FlockUpgradeId, FlockUpgradeConfig> = {
  might: {
    id: 'might',
    name: 'Wool Might',
    description: 'Boosts barn breakthrough damage and improves rare heavy sheep odds in Solo, Campaign & Endless.',
    perLevelLabel: '+3 Barn DMG & +Rare Odds',
    costs: [110, 220, 360, 540],
  },
  bastion: {
    id: 'bastion',
    name: 'Oak Bastion',
    description: 'Reinforces your barn walls and heals your barn slightly whenever you pull off a Clutch Block.',
    perLevelLabel: '+12 Max HP & +2 Clutch Heal',
    costs: [100, 200, 340, 500],
  },
  mana_spring: {
    id: 'mana_spring',
    name: 'Arcane Spring',
    description: 'Accelerates mana regeneration and reduces spell recharge cooldowns across the match.',
    perLevelLabel: '+8% Mana & -1.8s Cooldown',
    costs: [120, 240, 380, 560],
  },
  warhorn: {
    id: 'warhorn',
    name: 'Stampede Horn',
    description: 'Charges your Stampede Ultimate faster and extends Fury duration on all Stampede sheep.',
    perLevelLabel: '+10% Ult Charge & +0.5s Fury',
    costs: [110, 220, 360, 520],
  },
};

export const FLOCK_UPGRADE_ORDER: FlockUpgradeId[] = ['might', 'bastion', 'mana_spring', 'warhorn'];

export const RELIC_CATALOG: Record<RelicId, RelicConfig> = {
  twin_lambs: {
    id: 'twin_lambs',
    name: 'Twin Lambs',
    tag: 'Swarm',
    description: 'Every 3rd sheep you deploy brings a free Speedy Lamb right behind it!',
    accentClass: 'from-sky-500 to-blue-700 border-sky-300',
  },
  chain_bomber: {
    id: 'chain_bomber',
    name: 'Chain Bomber',
    tag: 'Explosive',
    description: 'Wool Bombers blast adjacent lanes too and knock enemies back even further.',
    accentClass: 'from-orange-500 to-red-700 border-amber-300',
  },
  vampiric_wool: {
    id: 'vampiric_wool',
    name: 'Vampiric Wool',
    tag: 'Sustain',
    description: 'Every enemy barn breakthrough restores +6 HP to your own barn.',
    accentClass: 'from-emerald-500 to-green-700 border-emerald-300',
  },
  frostbite_horns: {
    id: 'frostbite_horns',
    name: 'Frostbite Horns',
    tag: 'Control',
    description: 'Heavy sheep (WT 3+) chill clashing enemies for 1.6s on impact.',
    accentClass: 'from-cyan-500 to-sky-700 border-cyan-300',
  },
  overclock_swap: {
    id: 'overclock_swap',
    name: 'Overclock Swap',
    tag: 'Tempo',
    description: 'Swap cooldown is halved and swapped-in sheep launch with 2.5s Fury!',
    accentClass: 'from-violet-500 to-indigo-700 border-violet-300',
  },
  arcane_conduit: {
    id: 'arcane_conduit',
    name: 'Arcane Conduit',
    tag: 'Magic',
    description: 'Crates & Clutch Blocks grant +2 Mana and cut active spell cooldowns by 4s.',
    accentClass: 'from-indigo-500 to-purple-700 border-indigo-300',
  },
  royal_stampede: {
    id: 'royal_stampede',
    name: 'Royal Stampede',
    tag: 'Ultimate',
    description: 'Stampede summons a Golden King + 2 Horned Rams instead of light sheep!',
    accentClass: 'from-amber-400 to-orange-600 border-yellow-200',
  },
  flock_surge: {
    id: 'flock_surge',
    name: 'Flock Surge',
    tag: 'Synergy',
    description: 'Stacking 3+ ally sheep in one lane grants +2 extra Weight & speed.',
    accentClass: 'from-rose-500 to-pink-700 border-rose-300',
  },
};

export const RELIC_POOL: RelicId[] = Object.keys(RELIC_CATALOG) as RelicId[];

export interface PlayerProfile {
  coins: number;
  xp: number;
  trophies: number;
  wins: number;
  matches: number;
  streak: number;
  bestStreak: number;
  bestEndlessWave: number;
  ownedThemes: ArenaThemeId[];
  equippedTheme: ArenaThemeId;
  ownedSkins: FlockSkinId[];
  equippedSkin: FlockSkinId;
  equippedDoctrine: DoctrineId;
  upgrades: FlockUpgrades;
  campaignStars: Record<string, number>; // stageId -> 1 | 2 | 3
  dailyLoginDate: string | null;
  dailyStreakDay: number; // 0..6 (next day index to claim)
  questsDate: string;
  quests: DailyQuest[];
  freeChestDate: string;
  freeChestClaimsToday: number;
}

export interface MatchRewardSummary {
  baseCoins: number;
  winBonus: number;
  bossBounty: number;
  performanceBonus: number;
  totalCoins: number;
  xpGained: number;
  trophyDelta: number;
  leveledUp: boolean;
  newLevel: number;
  starsEarned: number;
  doubled: boolean;
}

export const SHOP_FREE_CHEST_COINS = 75;
export const SHOP_FREE_CHEST_DAILY_LIMIT = 5;

export const DAILY_LOGIN_REWARDS = [50, 75, 100, 130, 175, 225, 350];

export const LEAGUE_TIERS: LeagueTier[] = [
  { name: 'Meadow Bronze', minTrophies: 0, nextTrophies: 150, accentClass: 'text-amber-700' },
  { name: 'Clover Silver', minTrophies: 150, nextTrophies: 350, accentClass: 'text-slate-600' },
  { name: 'Golden Fleece', minTrophies: 350, nextTrophies: 650, accentClass: 'text-amber-500' },
  { name: 'Royal Pasture', minTrophies: 650, nextTrophies: 1000, accentClass: 'text-indigo-600' },
  { name: 'Grand Shepherd', minTrophies: 1000, nextTrophies: null, accentClass: 'text-emerald-700' },
];

export const ARENA_THEMES: Record<ArenaThemeId, ArenaThemeConfig> = {
  meadow: {
    id: 'meadow',
    name: 'Sunlit Meadow',
    subtitle: 'Classic spring grass & oak fences',
    price: 0,
    swatchPrimary: '#2f9e38',
    swatchSecondary: '#7c3f0c',
    skyHex: 0x38bdf8,
    groundHex: 0x1e6b2d,
    laneEvenHex: '#2f9e38',
    laneOddHex: '#3db846',
    pathTint: 'rgba(218, 178, 104, 0.30)',
    flowerA: 'rgba(255,255,255,0.88)',
    flowerB: 'rgba(250,204,21,0.92)',
    woodHex: 0x7c3f0c,
    treeTrunkHex: 0x5c2d0c,
    treeLeafHex: 0x166534,
    hemiSkyHex: 0xdbeafe,
    hemiGroundHex: 0x1b4d23,
    hemiIntensity: 0.54,
    sunHex: 0xfff3d1,
    sunIntensity: 1.52,
    rimHex: 0x60a5fa,
    rimIntensity: 0.42,
  },
  autumn: {
    id: 'autumn',
    name: 'Autumn Harvest',
    subtitle: 'Golden wheat lanes & crimson trees',
    price: 250,
    swatchPrimary: '#d97706',
    swatchSecondary: '#b91c1c',
    skyHex: 0xc97b36,
    groundHex: 0xa45d28,
    laneEvenHex: '#d49a3a',
    laneOddHex: '#e2ab4b',
    pathTint: 'rgba(133, 77, 14, 0.18)',
    flowerA: 'rgba(254,215,170,0.75)',
    flowerB: 'rgba(239,68,68,0.6)',
    woodHex: 0x6b3410,
    treeTrunkHex: 0x5c2b0e,
    treeLeafHex: 0xdc4a1e,
    hemiSkyHex: 0xffedd5,
    hemiGroundHex: 0x7c2d12,
    hemiIntensity: 0.9,
    sunHex: 0xffd28a,
    sunIntensity: 1.95,
    rimHex: 0xfb923c,
    rimIntensity: 0.55,
  },
  frost: {
    id: 'frost',
    name: 'Frostbite Valley',
    subtitle: 'Crisp snowfields & alpine pines',
    price: 450,
    swatchPrimary: '#7dd3fc',
    swatchSecondary: '#0284c7',
    skyHex: 0x93c5fd,
    groundHex: 0xbfe3f7,
    laneEvenHex: '#cdebfb',
    laneOddHex: '#dff4ff',
    pathTint: 'rgba(56, 189, 248, 0.14)',
    flowerA: 'rgba(255,255,255,0.9)',
    flowerB: 'rgba(125,211,252,0.75)',
    woodHex: 0x64748b,
    treeTrunkHex: 0x475569,
    treeLeafHex: 0x0f766e,
    hemiSkyHex: 0xe0f2fe,
    hemiGroundHex: 0x64748b,
    hemiIntensity: 1.0,
    sunHex: 0xf0f9ff,
    sunIntensity: 1.75,
    rimHex: 0x38bdf8,
    rimIntensity: 0.65,
  },
  night: {
    id: 'night',
    name: 'Royal Night Tourney',
    subtitle: 'Moonlit emerald stadium turf',
    price: 750,
    swatchPrimary: '#1e3a5f',
    swatchSecondary: '#10b981',
    skyHex: 0x132a3e,
    groundHex: 0x164037,
    laneEvenHex: '#1f6e50',
    laneOddHex: '#27825f',
    pathTint: 'rgba(250, 204, 21, 0.12)',
    flowerA: 'rgba(250,204,21,0.7)',
    flowerB: 'rgba(125,211,252,0.65)',
    woodHex: 0x334155,
    treeTrunkHex: 0x1e293b,
    treeLeafHex: 0x0d5c46,
    hemiSkyHex: 0x93c5fd,
    hemiGroundHex: 0x0f2922,
    hemiIntensity: 0.9,
    sunHex: 0xe0f2fe,
    sunIntensity: 1.55,
    rimHex: 0xfacc15,
    rimIntensity: 0.6,
  },
};

export const FLOCK_SKINS: Record<FlockSkinId, FlockSkinConfig> = {
  classic: {
    id: 'classic',
    name: 'Classic Fleece',
    subtitle: 'Fluffy cream wool & royal blue scarf',
    price: 0,
    swatchWool: '#fffef8',
    swatchAccent: '#2563eb',
    woolHex: 0xfffef8,
    woolRoughness: 0.88,
    woolMetalness: 0.0,
    faceHex: 0xfde6b8,
    scarfHex: 0x2563eb,
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Blossom',
    subtitle: 'Blush-pink wool & plum trim',
    price: 200,
    swatchWool: '#fbcfe8',
    swatchAccent: '#db2777',
    woolHex: 0xfbcfe8,
    woolRoughness: 0.82,
    woolMetalness: 0.04,
    faceHex: 0xfee2e2,
    scarfHex: 0xdb2777,
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Shadow',
    subtitle: 'Charcoal velvet wool & electric cyan',
    price: 400,
    swatchWool: '#27272a',
    swatchAccent: '#06b6d4',
    woolHex: 0x27272a,
    woolRoughness: 0.72,
    woolMetalness: 0.14,
    faceHex: 0x52525b,
    scarfHex: 0x06b6d4,
  },
  golden: {
    id: 'golden',
    name: 'Golden Fleece',
    subtitle: 'Champagne metallic wool & royal indigo',
    price: 800,
    swatchWool: '#fde047',
    swatchAccent: '#4f46e5',
    woolHex: 0xfde047,
    woolRoughness: 0.34,
    woolMetalness: 0.42,
    faceHex: 0xfef3c7,
    scarfHex: 0x4f46e5,
  },
};

export const CAMPAIGN_STAGES: CampaignStage[] = [
  {
    id: 'stage_1',
    stageNumber: 1,
    bossName: 'Farmer Pip',
    title: 'Pasture Warmup',
    tagline: 'A friendly rival herding speedy lambs.',
    difficulty: 'CASUAL',
    arenaTheme: 'meadow',
    enemyHp: 85,
    enemyStartMana: 0,
    firstClearCoins: 100,
    repeatCoins: 35,
  },
  {
    id: 'stage_2',
    stageNumber: 2,
    bossName: 'Bramble Baron',
    title: 'Harvest Stampede',
    tagline: 'Heavy rams charging across autumn lanes.',
    difficulty: 'NORMAL',
    arenaTheme: 'autumn',
    enemyHp: 100,
    enemyStartMana: 1,
    firstClearCoins: 150,
    repeatCoins: 45,
  },
  {
    id: 'stage_3',
    stageNumber: 3,
    bossName: 'Frost Witch Freya',
    title: 'Glacial Siege',
    tagline: 'Starts with extra mana for Freeze & Gust.',
    difficulty: 'NORMAL',
    arenaTheme: 'frost',
    enemyHp: 110,
    enemyStartMana: 3,
    firstClearCoins: 220,
    repeatCoins: 60,
  },
  {
    id: 'stage_4',
    stageNumber: 4,
    bossName: 'Ironclad Rex',
    title: 'Midnight Vanguard',
    tagline: 'Relentless fierce AI with fortified barn.',
    difficulty: 'FIERCE',
    arenaTheme: 'night',
    enemyHp: 120,
    enemyStartMana: 3,
    firstClearCoins: 300,
    repeatCoins: 75,
  },
  {
    id: 'stage_5',
    stageNumber: 5,
    bossName: 'Grand Shepherd Magnus',
    title: 'Crown of the Meadow',
    tagline: 'Ultimate championship showdown.',
    difficulty: 'FIERCE',
    arenaTheme: 'night',
    enemyHp: 135,
    enemyStartMana: 4,
    firstClearCoins: 450,
    repeatCoins: 100,
  },
];

const PROFILE_STORAGE_KEY = 'wool_clash_profile_v2';
const LEGACY_STATS_KEY = 'wool_clash_stats_v1';

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  pct: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  let required = 100;
  while (remaining >= required) {
    remaining -= required;
    level += 1;
    required = Math.round(100 + (level - 1) * 45);
  }
  return {
    level,
    currentLevelXp: remaining,
    nextLevelXp: required,
    pct: Math.min(100, Math.round((remaining / required) * 100)),
  };
}

export function getLeagueForTrophies(trophies: number): LeagueTier {
  let current = LEAGUE_TIERS[0];
  for (const tier of LEAGUE_TIERS) {
    if (trophies >= tier.minTrophies) current = tier;
  }
  return current;
}

const QUEST_POOL: Array<Omit<DailyQuest, 'progress' | 'claimed'>> = [
  { id: 'win_2', title: 'Win 2 Battles', metric: 'wins', target: 2, rewardCoins: 90 },
  { id: 'play_3', title: 'Complete 3 Matches', metric: 'matches', target: 3, rewardCoins: 75 },
  { id: 'spawn_30', title: 'Deploy 30 Sheep', metric: 'spawned', target: 30, rewardCoins: 70 },
  { id: 'spells_5', title: 'Cast 5 Magic Spells', metric: 'spells', target: 5, rewardCoins: 80 },
  { id: 'pickups_4', title: 'Grab 4 Meadow Crates', metric: 'pickups', target: 4, rewardCoins: 85 },
  { id: 'damage_140', title: 'Deal 140 Barn Damage', metric: 'damage', target: 140, rewardCoins: 95 },
];

export function generateDailyQuests(dateKey: string): DailyQuest[] {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const indices: number[] = [];
  let cursor = hash % QUEST_POOL.length;
  while (indices.length < 3) {
    if (!indices.includes(cursor)) {
      indices.push(cursor);
    }
    cursor = (cursor + 2) % QUEST_POOL.length;
    if (indices.includes(cursor)) {
      cursor = (cursor + 1) % QUEST_POOL.length;
    }
  }
  return indices.map((idx) => ({
    ...QUEST_POOL[idx],
    progress: 0,
    claimed: false,
  }));
}

export function createDefaultProfile(): PlayerProfile {
  const today = getTodayKey();
  let legacy = { wins: 0, matches: 0, streak: 0, bestStreak: 0 };
  try {
    const rawLegacy = localStorage.getItem(LEGACY_STATS_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy) as Partial<typeof legacy>;
      legacy = {
        wins: Number(parsed.wins) || 0,
        matches: Number(parsed.matches) || 0,
        streak: Number(parsed.streak) || 0,
        bestStreak: Number(parsed.bestStreak) || 0,
      };
    }
  } catch {
    // Ignore storage read errors
  }

  return {
    coins: 120 + legacy.wins * 25,
    xp: legacy.matches * 30 + legacy.wins * 40,
    trophies: legacy.wins * 20,
    wins: legacy.wins,
    matches: legacy.matches,
    streak: legacy.streak,
    bestStreak: legacy.bestStreak,
    bestEndlessWave: 0,
    ownedThemes: ['meadow'],
    equippedTheme: 'meadow',
    ownedSkins: ['classic'],
    equippedSkin: 'classic',
    equippedDoctrine: 'balanced',
    upgrades: { ...DEFAULT_FLOCK_UPGRADES },
    campaignStars: {},
    dailyLoginDate: null,
    dailyStreakDay: 0,
    questsDate: today,
    quests: generateDailyQuests(today),
    freeChestDate: today,
    freeChestClaimsToday: 0,
  };
}

export function loadProfile(): PlayerProfile {
  const today = getTodayKey();
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultProfile();
      saveProfile(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const base = createDefaultProfile();
    const ownedThemes = Array.isArray(parsed.ownedThemes)
      ? (parsed.ownedThemes.filter((t): t is ArenaThemeId => t in ARENA_THEMES))
      : ['meadow' as ArenaThemeId];
    if (!ownedThemes.includes('meadow')) ownedThemes.unshift('meadow');

    const ownedSkins = Array.isArray(parsed.ownedSkins)
      ? (parsed.ownedSkins.filter((s): s is FlockSkinId => s in FLOCK_SKINS))
      : ['classic' as FlockSkinId];
    if (!ownedSkins.includes('classic')) ownedSkins.unshift('classic');

    const equippedTheme =
      parsed.equippedTheme && ownedThemes.includes(parsed.equippedTheme)
        ? parsed.equippedTheme
        : 'meadow';
    const equippedSkin =
      parsed.equippedSkin && ownedSkins.includes(parsed.equippedSkin)
        ? parsed.equippedSkin
        : 'classic';

    const questsDate = parsed.questsDate === today ? today : today;
    const quests =
      parsed.questsDate === today && Array.isArray(parsed.quests) && parsed.quests.length === 3
        ? parsed.quests
        : generateDailyQuests(today);

    const freeChestClaimsToday =
      parsed.freeChestDate === today ? Math.max(0, Number(parsed.freeChestClaimsToday) || 0) : 0;

    return {
      coins: Math.max(0, Number(parsed.coins) ?? base.coins),
      xp: Math.max(0, Number(parsed.xp) ?? base.xp),
      trophies: Math.max(0, Number(parsed.trophies) ?? base.trophies),
      wins: Math.max(0, Number(parsed.wins) || 0),
      matches: Math.max(0, Number(parsed.matches) || 0),
      streak: Math.max(0, Number(parsed.streak) || 0),
      bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
      bestEndlessWave: Math.max(0, Number(parsed.bestEndlessWave) || 0),
      ownedThemes,
      equippedTheme,
      ownedSkins,
      equippedSkin,
      equippedDoctrine:
        parsed.equippedDoctrine && parsed.equippedDoctrine in DOCTRINES
          ? parsed.equippedDoctrine
          : 'balanced',
      upgrades: {
        might: Math.max(0, Math.min(4, Number(parsed.upgrades?.might) || 0)),
        bastion: Math.max(0, Math.min(4, Number(parsed.upgrades?.bastion) || 0)),
        mana_spring: Math.max(0, Math.min(4, Number(parsed.upgrades?.mana_spring) || 0)),
        warhorn: Math.max(0, Math.min(4, Number(parsed.upgrades?.warhorn) || 0)),
      },
      campaignStars:
        parsed.campaignStars && typeof parsed.campaignStars === 'object'
          ? parsed.campaignStars
          : {},
      dailyLoginDate: typeof parsed.dailyLoginDate === 'string' ? parsed.dailyLoginDate : null,
      dailyStreakDay: Math.max(0, Math.min(6, Number(parsed.dailyStreakDay) || 0)),
      questsDate,
      quests,
      freeChestDate: today,
      freeChestClaimsToday,
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota errors
  }
}

export function canClaimDailyReward(profile: PlayerProfile): boolean {
  return profile.dailyLoginDate !== getTodayKey();
}

export function claimDailyReward(
  profile: PlayerProfile,
  doubled: boolean,
): { profile: PlayerProfile; coinsAwarded: number } {
  const today = getTodayKey();
  const base = DAILY_LOGIN_REWARDS[profile.dailyStreakDay % DAILY_LOGIN_REWARDS.length];
  const coinsAwarded = doubled ? base * 2 : base;
  const updated: PlayerProfile = {
    ...profile,
    coins: profile.coins + coinsAwarded,
    dailyLoginDate: today,
    dailyStreakDay: (profile.dailyStreakDay + 1) % DAILY_LOGIN_REWARDS.length,
  };
  saveProfile(updated);
  return { profile: updated, coinsAwarded };
}

export function getUnclaimedQuestCount(profile: PlayerProfile): number {
  return profile.quests.filter((q) => !q.claimed && q.progress >= q.target).length;
}

export function claimQuestReward(
  profile: PlayerProfile,
  questId: string,
): { profile: PlayerProfile; coinsAwarded: number } {
  let coinsAwarded = 0;
  const quests = profile.quests.map((q) => {
    if (q.id === questId && !q.claimed && q.progress >= q.target) {
      coinsAwarded = q.rewardCoins;
      return { ...q, claimed: true };
    }
    return q;
  });
  if (coinsAwarded === 0) return { profile, coinsAwarded: 0 };
  const updated: PlayerProfile = {
    ...profile,
    coins: profile.coins + coinsAwarded,
    xp: profile.xp + 25,
    quests,
  };
  saveProfile(updated);
  return { profile: updated, coinsAwarded };
}

export function claimFreeShopChest(profile: PlayerProfile): {
  profile: PlayerProfile;
  coinsAwarded: number;
} {
  const today = getTodayKey();
  const used = profile.freeChestDate === today ? profile.freeChestClaimsToday : 0;
  if (used >= SHOP_FREE_CHEST_DAILY_LIMIT) {
    return { profile, coinsAwarded: 0 };
  }
  const updated: PlayerProfile = {
    ...profile,
    coins: profile.coins + SHOP_FREE_CHEST_COINS,
    freeChestDate: today,
    freeChestClaimsToday: used + 1,
  };
  saveProfile(updated);
  return { profile: updated, coinsAwarded: SHOP_FREE_CHEST_COINS };
}

export function isCampaignStageUnlocked(profile: PlayerProfile, stageIndex: number): boolean {
  if (stageIndex <= 0) return true;
  const prevStage = CAMPAIGN_STAGES[stageIndex - 1];
  return Boolean(prevStage && (profile.campaignStars[prevStage.id] ?? 0) > 0);
}

export function buyFlockUpgrade(
  profile: PlayerProfile,
  id: FlockUpgradeId,
): { profile: PlayerProfile; upgraded: boolean; newLevel: number } {
  const cfg = FLOCK_UPGRADES[id];
  const curr = profile.upgrades[id] ?? 0;
  if (curr >= cfg.costs.length) {
    return { profile, upgraded: false, newLevel: curr + 1 };
  }
  const cost = cfg.costs[curr];
  if (profile.coins < cost) {
    return { profile, upgraded: false, newLevel: curr + 1 };
  }
  const updated: PlayerProfile = {
    ...profile,
    coins: profile.coins - cost,
    upgrades: {
      ...profile.upgrades,
      [id]: curr + 1,
    },
  };
  saveProfile(updated);
  return { profile: updated, upgraded: true, newLevel: curr + 2 };
}

export function equipDoctrine(profile: PlayerProfile, doctrine: DoctrineId): PlayerProfile {
  const updated: PlayerProfile = {
    ...profile,
    equippedDoctrine: doctrine,
  };
  saveProfile(updated);
  return updated;
}

export function applyMatchOutcome(
  profile: PlayerProfile,
  opts: {
    mode: GameMode;
    difficulty: Difficulty;
    won: boolean;
    draw: boolean;
    myHpPct: number;
    mySpawned: number;
    mySpells: number;
    myPickups: number;
    myDamage: number;
    campaignStage: CampaignStage | null;
    endlessWavesCleared?: number;
  },
): { profile: PlayerProfile; reward: MatchRewardSummary } {
  const today = getTodayKey();
  const prevLevel = getLevelFromXp(profile.xp).level;

  const baseCoins = opts.mode === 'LOCAL_2P' ? 15 : 20;
  const diffMult =
    opts.mode === 'ONLINE'
      ? 1.5
      : opts.difficulty === 'FIERCE'
        ? 1.4
        : opts.difficulty === 'NORMAL'
          ? 1.15
          : 1.0;

  let winBonus = 0;
  if (opts.won) {
    winBonus = Math.round(35 * diffMult);
  } else if (opts.draw) {
    winBonus = 15;
  }

  let bossBounty = 0;
  let starsEarned = 0;
  const nextCampaignStars = { ...profile.campaignStars };
  if (opts.campaignStage && opts.won) {
    starsEarned = opts.myHpPct >= 70 ? 3 : opts.myHpPct >= 35 ? 2 : 1;
    const prevStars = nextCampaignStars[opts.campaignStage.id] ?? 0;
    bossBounty = prevStars === 0 ? opts.campaignStage.firstClearCoins : opts.campaignStage.repeatCoins;
    nextCampaignStars[opts.campaignStage.id] = Math.max(prevStars, starsEarned);
  }

  const endlessCleared = Math.max(0, opts.endlessWavesCleared ?? 0);
  if (endlessCleared > 0) {
    bossBounty += endlessCleared * 45;
  }

  const performanceBonus = Math.min(35, Math.floor(opts.myDamage / 18) + opts.myPickups * 4);
  const totalCoins = baseCoins + winBonus + bossBounty + performanceBonus;

  const xpGained = (opts.won ? 55 : 25) + Math.min(35, opts.mySpawned) + endlessCleared * 25;
  const nextXp = profile.xp + xpGained;
  const newLevel = getLevelFromXp(nextXp).level;
  const leveledUp = newLevel > prevLevel;

  let trophyDelta = 0;
  if (opts.mode === 'ONLINE' || opts.mode === 'VS_AI') {
    if (opts.won || endlessCleared >= 2) {
      trophyDelta =
        endlessCleared >= 2
          ? Math.min(45, endlessCleared * 10)
          : opts.mode === 'ONLINE'
            ? 30
            : opts.difficulty === 'FIERCE'
              ? 24
              : opts.difficulty === 'NORMAL'
                ? 18
                : 12;
    } else if (!opts.draw && profile.trophies > 0) {
      trophyDelta = opts.mode === 'ONLINE' ? -12 : -6;
    }
  }

  const nextStreak =
    opts.mode === 'LOCAL_2P'
      ? profile.streak
      : opts.won || endlessCleared >= 2
        ? profile.streak + 1
        : 0;

  const activeQuests =
    profile.questsDate === today ? profile.quests : generateDailyQuests(today);

  const updatedQuests = activeQuests.map((q) => {
    if (q.claimed) return q;
    let delta = 0;
    switch (q.metric) {
      case 'wins':
        delta = opts.won || endlessCleared >= 1 ? 1 : 0;
        break;
      case 'matches':
        delta = 1;
        break;
      case 'spawned':
        delta = opts.mySpawned;
        break;
      case 'spells':
        delta = opts.mySpells;
        break;
      case 'pickups':
        delta = opts.myPickups;
        break;
      case 'damage':
        delta = opts.myDamage;
        break;
    }
    return { ...q, progress: Math.min(q.target, q.progress + delta) };
  });

  const updated: PlayerProfile = {
    ...profile,
    coins: profile.coins + totalCoins + (leveledUp ? 50 : 0),
    xp: nextXp,
    trophies: Math.max(0, profile.trophies + trophyDelta),
    wins: profile.wins + (opts.mode !== 'LOCAL_2P' && (opts.won || endlessCleared >= 1) ? 1 : 0),
    matches: profile.matches + (opts.mode !== 'LOCAL_2P' ? 1 : 0),
    streak: nextStreak,
    bestStreak: Math.max(profile.bestStreak, nextStreak),
    bestEndlessWave: Math.max(profile.bestEndlessWave, endlessCleared),
    campaignStars: nextCampaignStars,
    questsDate: today,
    quests: updatedQuests,
  };
  saveProfile(updated);

  return {
    profile: updated,
    reward: {
      baseCoins,
      winBonus,
      bossBounty,
      performanceBonus,
      totalCoins,
      xpGained,
      trophyDelta,
      leveledUp,
      newLevel,
      starsEarned,
      doubled: false,
    },
  };
}
