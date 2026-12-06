import type { Difficulty, GameMode } from './types';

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

export interface PlayerProfile {
  coins: number;
  xp: number;
  trophies: number;
  wins: number;
  matches: number;
  streak: number;
  bestStreak: number;
  ownedThemes: ArenaThemeId[];
  equippedTheme: ArenaThemeId;
  ownedSkins: FlockSkinId[];
  equippedSkin: FlockSkinId;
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
    swatchPrimary: '#49c43f',
    swatchSecondary: '#854d0e',
    skyHex: 0x52c45a,
    groundHex: 0x3ba845,
    laneEvenHex: '#49c43f',
    laneOddHex: '#58d44c',
    pathTint: 'rgba(217, 185, 118, 0.16)',
    flowerA: 'rgba(255,255,255,0.65)',
    flowerB: 'rgba(253,224,71,0.7)',
    woodHex: 0x854d0e,
    treeTrunkHex: 0x78350f,
    treeLeafHex: 0x16a34a,
    hemiSkyHex: 0xdbeafe,
    hemiGroundHex: 0x2f6e33,
    hemiIntensity: 0.85,
    sunHex: 0xfff4d2,
    sunIntensity: 1.85,
    rimHex: 0x93c5fd,
    rimIntensity: 0.45,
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
    enemyHp: 100,
    enemyStartMana: 3,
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
    enemyHp: 120,
    enemyStartMana: 4,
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
    enemyHp: 130,
    enemyStartMana: 6,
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
    enemyHp: 140,
    enemyStartMana: 6,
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
    enemyHp: 160,
    enemyStartMana: 7,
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
    ownedThemes: ['meadow'],
    equippedTheme: 'meadow',
    ownedSkins: ['classic'],
    equippedSkin: 'classic',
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
      ownedThemes,
      equippedTheme,
      ownedSkins,
      equippedSkin,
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

  const performanceBonus = Math.min(25, Math.floor(opts.myDamage / 18) + opts.myPickups * 4);
  const totalCoins = baseCoins + winBonus + bossBounty + performanceBonus;

  const xpGained = (opts.won ? 55 : 25) + Math.min(30, opts.mySpawned);
  const nextXp = profile.xp + xpGained;
  const newLevel = getLevelFromXp(nextXp).level;
  const leveledUp = newLevel > prevLevel;

  let trophyDelta = 0;
  if (opts.mode === 'ONLINE' || opts.mode === 'VS_AI') {
    if (opts.won) {
      trophyDelta = opts.mode === 'ONLINE' ? 30 : opts.difficulty === 'FIERCE' ? 24 : opts.difficulty === 'NORMAL' ? 18 : 12;
    } else if (!opts.draw && profile.trophies > 0) {
      trophyDelta = opts.mode === 'ONLINE' ? -12 : -6;
    }
  }

  const nextStreak =
    opts.mode === 'LOCAL_2P'
      ? profile.streak
      : opts.won
        ? profile.streak + 1
        : 0;

  const activeQuests =
    profile.questsDate === today ? profile.quests : generateDailyQuests(today);

  const updatedQuests = activeQuests.map((q) => {
    if (q.claimed) return q;
    let delta = 0;
    switch (q.metric) {
      case 'wins':
        delta = opts.won ? 1 : 0;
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
    wins: profile.wins + (opts.mode !== 'LOCAL_2P' && opts.won ? 1 : 0),
    matches: profile.matches + (opts.mode !== 'LOCAL_2P' ? 1 : 0),
    streak: nextStreak,
    bestStreak: Math.max(profile.bestStreak, nextStreak),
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
