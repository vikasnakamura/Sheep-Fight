import type {
  AudioCue,
  Difficulty,
  DoctrineId,
  FlockUpgrades,
  GameMode,
  MeadowEventKind,
  PickupKind,
  PowerConfig,
  PowerKind,
  RelicId,
  SheepConfig,
  SheepEntity,
  SheepKind,
  SimulationState,
  Team,
} from './types.ts';

export const LANE_COUNT = 5;
export const MATCH_DURATION_SEC = 120;
export const MAX_BARN_HP = 120;
export const SPAWN_COOLDOWN_SEC = 1.05;
export const SWAP_COOLDOWN_SEC = 4.0;
export const MAX_MANA = 10;
export const STARTING_MANA = 2;
export const MANA_REGEN_PER_SEC = 0.48;
export const FINAL_RUSH_THRESHOLD_SEC = 20;
export const FINAL_RUSH_MANA_MULT = 1.4;
export const FREEZE_DURATION_SEC = 5.0;
export const FURY_DURATION_SEC = 5.0;
export const TURBO_LANE_DURATION_SEC = 6.5;
export const MEADOW_EVENT_DURATION_SEC = 11.0;
export const MEADOW_EVENT_FIRST_SEC = 20.0;
export const MEADOW_EVENT_INTERVAL_SEC = 28.0;
export const STAMPEDE_MAX_CHARGE = 100;

// Scaled for tall vertical lanes so 20+ sheep can stack, march, and clash
export const SHEEP_CATALOG: Record<SheepKind, SheepConfig> = {
  lamb: {
    kind: 'lamb',
    name: 'Speedy Lamb',
    weight: 1,
    speed: 0.064,
    damage: 8,
    halfHeight: 0.018,
    visualScale: 0.72,
    spawnOdds: 0.23,
    trait: 'Swift runner',
  },
  standard: {
    kind: 'standard',
    name: 'Meadow Sheep',
    weight: 2,
    speed: 0.052,
    damage: 13,
    halfHeight: 0.022,
    visualScale: 0.9,
    spawnOdds: 0.28,
    trait: 'Balanced wool',
  },
  ram: {
    kind: 'ram',
    name: 'Horned Ram',
    weight: 3,
    speed: 0.042,
    damage: 19,
    halfHeight: 0.026,
    visualScale: 1.04,
    spawnOdds: 0.17,
    trait: 'Heavy push',
  },
  bomber: {
    kind: 'bomber',
    name: 'Wool Bomber',
    weight: 2,
    speed: 0.055,
    damage: 14,
    halfHeight: 0.022,
    visualScale: 0.92,
    spawnOdds: 0.11,
    trait: 'Blasts on clash',
  },
  knight: {
    kind: 'knight',
    name: 'Shield Knight',
    weight: 4,
    speed: 0.039,
    damage: 20,
    halfHeight: 0.027,
    visualScale: 1.08,
    spawnOdds: 0.1,
    trait: 'Freeze immune',
  },
  giant: {
    kind: 'giant',
    name: 'Mega Titan',
    weight: 5,
    speed: 0.033,
    damage: 30,
    halfHeight: 0.032,
    visualScale: 1.24,
    spawnOdds: 0.07,
    trait: 'Titan weight',
  },
  king: {
    kind: 'king',
    name: 'Golden King',
    weight: 4,
    speed: 0.057,
    damage: 24,
    halfHeight: 0.028,
    visualScale: 1.1,
    spawnOdds: 0.05,
    trait: 'Royal sprinter',
  },
  medic: {
    kind: 'medic',
    name: 'Clover Medic',
    weight: 2,
    speed: 0.049,
    damage: 11,
    halfHeight: 0.022,
    visualScale: 0.92,
    spawnOdds: 0.09,
    trait: 'Heals & buffs lane',
  },
  glacier: {
    kind: 'glacier',
    name: 'Glacier Ram',
    weight: 3,
    speed: 0.044,
    damage: 17,
    halfHeight: 0.026,
    visualScale: 1.04,
    spawnOdds: 0.09,
    trait: 'Frost Nova on clash',
  },
};

export const POWER_CATALOG: Record<PowerKind, PowerConfig> = {
  freeze: {
    kind: 'freeze',
    name: 'Freeze',
    cost: 3,
    cooldownSec: 22,
    description: 'Freezes enemy sheep (except Shield Knights) for 5s and halves their push.',
  },
  gust: {
    kind: 'gust',
    name: 'Gust',
    cost: 3,
    cooldownSec: 20,
    description: 'Sweeps a windstorm across all lanes, knocking enemy sheep backward.',
  },
  bomb: {
    kind: 'bomb',
    name: 'Bomb',
    cost: 4,
    cooldownSec: 25,
    description: 'Drops a wool bomb onto the densest enemy cluster, blasting sheep away.',
  },
  fury: {
    kind: 'fury',
    name: 'Fury',
    cost: 4,
    cooldownSec: 24,
    description: 'Boosts your active flock speed & weight (+1 Wt) for 5s and heals +10 Barn HP.',
  },
  vanish: {
    kind: 'vanish',
    name: 'Vanish',
    cost: 5,
    cooldownSec: 28,
    description: 'Magically teleports away up to 4 of the heaviest enemy sheep on the meadow.',
  },
};

export const POWER_ORDER: PowerKind[] = ['freeze', 'bomb', 'vanish', 'gust', 'fury'];

const ALL_RELICS: RelicId[] = [
  'twin_lambs',
  'chain_bomber',
  'vampiric_wool',
  'frostbite_horns',
  'overclock_swap',
  'arcane_conduit',
  'royal_stampede',
  'flock_surge',
];

const ENDLESS_WAVE_TITLES = [
  'Meadow Scouts',
  'Bomber Blitz',
  'Glacier Front',
  'Iron Vanguard',
  'Royal Armada',
  'Titan Stampede',
];

const ZERO_UPGRADES: FlockUpgrades = {
  might: 0,
  bastion: 0,
  mana_spring: 0,
  warhorn: 0,
};

function pushAudio(sim: SimulationState, cue: Omit<AudioCue, 'seq'>) {
  sim.audioCues.push({ seq: sim.nextAudioSeq++, ...cue });
  if (sim.audioCues.length > 32) {
    sim.audioCues.splice(0, sim.audioCues.length - 32);
  }
}

export function rollRandomSheep(doctrine: DoctrineId = 'balanced', mightLevel = 0): SheepKind {
  const entries = Object.values(SHEEP_CATALOG).map((item) => {
    let odds = item.spawnOdds;
    if (doctrine === 'swarm') {
      if (item.kind === 'lamb' || item.kind === 'medic' || item.kind === 'king') odds *= 1.45;
      if (item.kind === 'giant') odds *= 0.7;
    } else if (doctrine === 'fortress') {
      if (item.kind === 'knight' || item.kind === 'glacier' || item.kind === 'giant') odds *= 1.45;
      if (item.kind === 'lamb') odds *= 0.72;
    } else if (doctrine === 'arcane') {
      if (item.kind === 'medic' || item.kind === 'bomber' || item.kind === 'glacier') odds *= 1.3;
    }
    if (mightLevel > 0 && (item.kind === 'ram' || item.kind === 'knight' || item.kind === 'giant' || item.kind === 'king' || item.kind === 'glacier')) {
      odds *= 1 + mightLevel * 0.1;
    }
    return { kind: item.kind, odds };
  });
  const total = entries.reduce((acc, item) => acc + item.odds, 0);
  let r = Math.random() * total;
  for (const item of entries) {
    r -= item.odds;
    if (r <= 0) {
      return item.kind;
    }
  }
  return 'standard';
}

export function rollRelicDraftOptions(owned: RelicId[]): RelicId[] {
  const available = ALL_RELICS.filter((r) => !owned.includes(r));
  const pool = available.length >= 3 ? available : ALL_RELICS;
  return [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
}

export function chooseRelic(sim: SimulationState, relic: RelicId): boolean {
  if (!sim.pendingDraft || !sim.pendingDraft.includes(relic)) return false;
  if (!sim.p1.relics.includes(relic)) {
    sim.p1.relics.push(relic);
  }
  if (relic === 'overclock_swap') {
    sim.p1.maxSwapCooldown = SWAP_COOLDOWN_SEC * 0.5;
    sim.p1.swapCooldown = Math.min(sim.p1.swapCooldown, sim.p1.maxSwapCooldown);
  }
  sim.pendingDraft = null;
  sim.callouts.push({
    id: sim.nextId++,
    x: 0.5,
    y: 0.62,
    text: `UPGRADE EQUIPPED!`,
    color: '#d97706',
    life: 1.3,
    maxLife: 1.3,
    scale: 1.25,
  });
  pushAudio(sim, { type: 'pickup' });
  return true;
}

function rollRandomPickupKind(): PickupKind {
  const r = Math.random();
  if (r < 0.3) return 'mana';
  if (r < 0.55) return 'heal';
  if (r < 0.8) return 'berry';
  return 'turbo';
}

export interface CreateSimulationOptions {
  endless?: boolean;
  doctrine?: DoctrineId;
  upgrades?: FlockUpgrades;
}

export function createSimulation(
  mode: GameMode,
  difficulty: Difficulty,
  options?: CreateSimulationOptions,
): SimulationState {
  const endless = Boolean(options?.endless && mode === 'VS_AI');
  const applyLoadout = mode === 'VS_AI';
  const p1Doctrine: DoctrineId = applyLoadout ? options?.doctrine ?? 'balanced' : 'balanced';
  const p1Upgrades: FlockUpgrades = applyLoadout
    ? { ...(options?.upgrades ?? ZERO_UPGRADES) }
    : { ...ZERO_UPGRADES };

  const aiMaxCooldown =
    mode === 'VS_AI'
      ? endless
        ? 1.5
        : difficulty === 'CASUAL'
          ? 1.65
          : difficulty === 'NORMAL'
            ? 1.32
            : 1.12
      : SPAWN_COOLDOWN_SEC;

  const p1MaxCooldown =
    p1Doctrine === 'swarm' ? SPAWN_COOLDOWN_SEC * 0.86 : SPAWN_COOLDOWN_SEC;
  const p1MaxHp =
    MAX_BARN_HP +
    p1Upgrades.bastion * 12 +
    (p1Doctrine === 'fortress' ? 25 : 0);
  const p1StartMana = Math.min(
    MAX_MANA,
    STARTING_MANA + (p1Doctrine === 'arcane' ? 2 : 0),
  );
  const p2MaxHp = endless ? 85 : MAX_BARN_HP;

  const initialAiThink =
    difficulty === 'CASUAL' ? 2.2 : difficulty === 'NORMAL' ? 1.5 : 1.0;

  const initialAiPowerTimer =
    difficulty === 'CASUAL' ? 16.0 : difficulty === 'NORMAL' ? 12.0 : 8.5;

  return {
    mode,
    difficulty,
    endless,
    waveNumber: 1,
    waveTitle: endless ? ENDLESS_WAVE_TITLES[0] : '',
    p1Doctrine,
    p1Upgrades,
    pendingDraft: null,
    draftsOffered: 0,
    timeRemaining: MATCH_DURATION_SEC,
    elapsedSec: 0,
    overtime: false,
    finalRushAnnounced: false,
    p1: {
      hp: p1MaxHp,
      maxHp: p1MaxHp,
      mana: p1StartMana,
      maxMana: MAX_MANA,
      queue: [
        rollRandomSheep(p1Doctrine, p1Upgrades.might),
        rollRandomSheep(p1Doctrine, p1Upgrades.might),
        rollRandomSheep(p1Doctrine, p1Upgrades.might),
      ],
      cooldown: 0.2,
      maxCooldown: p1MaxCooldown,
      swapCooldown: 0,
      maxSwapCooldown: SWAP_COOLDOWN_SEC,
      spawnedCount: 0,
      gateDamageDealt: 0,
      powersUsed: 0,
      usedPowers: [],
      powerCooldowns: {},
      relics: [],
      pickupsClaimed: 0,
      stampedeCharge: 0,
      stampedeUsed: 0,
      streak: 0,
      lastGateHitAt: -10,
      lastGateLane: -1,
      gateFlash: 0,
    },
    p2: {
      hp: p2MaxHp,
      maxHp: p2MaxHp,
      mana: mode === 'VS_AI' && (difficulty === 'CASUAL' || endless) ? 1 : STARTING_MANA,
      maxMana: MAX_MANA,
      queue: [rollRandomSheep(), rollRandomSheep(), rollRandomSheep()],
      cooldown: mode === 'VS_AI' ? 0.8 : 0.35,
      maxCooldown: aiMaxCooldown,
      swapCooldown: 0,
      maxSwapCooldown: SWAP_COOLDOWN_SEC,
      spawnedCount: 0,
      gateDamageDealt: 0,
      powersUsed: 0,
      usedPowers: [],
      powerCooldowns: {},
      relics: [],
      pickupsClaimed: 0,
      stampedeCharge: 0,
      stampedeUsed: 0,
      streak: 0,
      lastGateHitAt: -10,
      lastGateLane: -1,
      gateFlash: 0,
    },
    sheep: [],
    pickups: [],
    pickupSpawnTimer: 11.0,
    particles: [],
    shockwaves: [],
    spellEffects: [],
    castBanner: null,
    callouts: [],
    laneEffects: Array.from({ length: LANE_COUNT }, () => ({ flash: 0, team: 'P1' })),
    laneTurbo: Array.from({ length: LANE_COUNT }, () => ({ timer: 0, team: 'P1' })),
    activeEvent: null,
    nextEventTimer: MEADOW_EVENT_FIRST_SEC,
    windFlash: null,
    nextId: 1,
    nextAudioSeq: 1,
    audioCues: [],
    aiThinkTimer: initialAiThink,
    aiPowerTimer: initialAiPowerTimer,
    screenShake: 0,
    winner: null,
    lastClashSoundAt: 0,
  };
}

export function swapSheepQueue(sim: SimulationState, team: Team): boolean {
  if (sim.winner !== null || sim.pendingDraft !== null) return false;
  const player = team === 'P1' ? sim.p1 : sim.p2;
  if (player.swapCooldown > 0.001) return false;

  const [first, second, third] = player.queue;
  player.queue = [second, first, third];
  player.swapCooldown = player.maxSwapCooldown;
  pushAudio(sim, { type: 'swap' });
  return true;
}

export function spawnSheep(sim: SimulationState, team: Team, lane: number): boolean {
  if (sim.winner !== null || sim.pendingDraft !== null) return false;
  if (lane < 0 || lane >= LANE_COUNT) return false;

  const player = team === 'P1' ? sim.p1 : sim.p2;
  if (player.cooldown > 0.001) return false;

  const kind = player.queue[0];
  const cfg = SHEEP_CATALOG[kind];

  const spawnY = team === 'P1' ? 0.94 : 0.06;
  const nearGate = sim.sheep.some(
    (s) => s.lane === lane && Math.abs(s.y - spawnY) < cfg.halfHeight * 1.05,
  );
  if (nearGate) {
    return false;
  }

  const enemyTeam: Team = team === 'P1' ? 'P2' : 'P1';
  const allowClutch = !(sim.mode === 'VS_AI' && team === 'P2');
  const urgentThreat =
    allowClutch &&
    sim.sheep.some(
      (s) =>
        s.lane === lane &&
        s.team === enemyTeam &&
        (team === 'P1' ? s.y >= 0.68 : s.y <= 0.32),
    );

  const isP1Loadout = team === 'P1' && sim.mode === 'VS_AI';
  const damageBonus = isP1Loadout ? sim.p1Upgrades.might * 3 : 0;
  const hasOverclockSwap = player.relics.includes('overclock_swap');
  const swapJustUsed = hasOverclockSwap && player.swapCooldown > player.maxSwapCooldown - 1.5;

  const entity: SheepEntity = {
    id: sim.nextId++,
    team,
    kind,
    lane,
    y: spawnY,
    weight: cfg.weight,
    baseSpeed: cfg.speed,
    damage: cfg.damage + damageBonus,
    halfHeight: cfg.halfHeight,
    visualScale: cfg.visualScale,
    clashing: false,
    winningPush: 0,
    phase: Math.random() * Math.PI * 2,
    frozenTimer: 0,
    furyTimer: Math.max(urgentThreat ? 1.8 : 0, swapJustUsed ? 2.5 : 0),
    berryBuffed: false,
    hasExploded: false,
    hasChilled: false,
    abilityTimer: kind === 'medic' ? 2.0 : 0,
  };

  sim.sheep.push(entity);
  const nextRoll =
    team === 'P1' && sim.mode === 'VS_AI'
      ? rollRandomSheep(sim.p1Doctrine, sim.p1Upgrades.might)
      : rollRandomSheep();
  player.queue = [player.queue[1], player.queue[2], nextRoll];
  player.cooldown = player.maxCooldown;
  player.spawnedCount += 1;

  const chargeMult = isP1Loadout
    ? 1 + sim.p1Upgrades.warhorn * 0.1 + (sim.p1Doctrine === 'balanced' ? 0.1 : 0)
    : 1;
  player.stampedeCharge = Math.min(
    STAMPEDE_MAX_CHARGE,
    player.stampedeCharge + (urgentThreat ? 9 : 3) * chargeMult,
  );
  sim.laneEffects[lane] = { flash: 1, team };

  // Twin Lambs relic: every 3rd deployed sheep brings a free Speedy Lamb buddy!
  if (player.relics.includes('twin_lambs') && player.spawnedCount % 3 === 0) {
    const lambCfg = SHEEP_CATALOG.lamb;
    const companionY = team === 'P1' ? 0.985 : 0.015;
    sim.sheep.push({
      id: sim.nextId++,
      team,
      kind: 'lamb',
      lane,
      y: companionY,
      weight: lambCfg.weight,
      baseSpeed: lambCfg.speed,
      damage: lambCfg.damage + damageBonus,
      halfHeight: lambCfg.halfHeight,
      visualScale: lambCfg.visualScale,
      clashing: false,
      winningPush: 0,
      phase: Math.random() * Math.PI * 2,
      frozenTimer: 0,
      furyTimer: 1.2,
      berryBuffed: false,
      hasExploded: false,
      hasChilled: false,
      abilityTimer: 0,
    });
    sim.callouts.push({
      id: sim.nextId++,
      x: (lane + 0.5) / LANE_COUNT,
      y: team === 'P1' ? 0.89 : 0.11,
      text: 'TWIN LAMB!',
      color: '#0284c7',
      life: 0.9,
      maxLife: 0.9,
      scale: 0.95,
    });
  }

  const laneX = (lane + 0.5) / LANE_COUNT;
  // Crisp launch shockwave & subtle camera kick for heavy sheep
  sim.shockwaves.push({
    id: sim.nextId++,
    x: laneX,
    y: spawnY,
    radius: 0.015,
    maxRadius: urgentThreat ? 0.17 : cfg.weight >= 4 ? 0.14 : 0.1,
    alpha: 0.9,
    color: urgentThreat ? '#facc15' : team === 'P1' ? '#38bdf8' : '#fb7185',
  });
  if (cfg.weight >= 4 || urgentThreat) {
    sim.screenShake = Math.min(1, sim.screenShake + (urgentThreat ? 0.18 : 0.09));
  }

  for (let i = 0; i < (urgentThreat ? 10 : 7); i++) {
    sim.particles.push({
      id: sim.nextId++,
      x: laneX + (Math.random() - 0.5) * 0.05,
      y: spawnY,
      vx: (Math.random() - 0.5) * 0.13,
      vy: (team === 'P1' ? -1 : 1) * (0.03 + Math.random() * 0.06),
      radius: 3.5 + Math.random() * 4.5,
      alpha: 0.85,
      color: urgentThreat ? '#fde047' : i % 2 === 0 ? '#fefce8' : team === 'P1' ? '#93c5fd' : '#fda4af',
    });
  }

  if (urgentThreat) {
    const clutchMana = player.relics.includes('arcane_conduit') ? 2.0 : 0.5;
    player.mana = Math.min(player.maxMana, player.mana + clutchMana);
    if (player.relics.includes('arcane_conduit')) {
      for (const pk of POWER_ORDER) {
        const rem = player.powerCooldowns[pk] ?? 0;
        if (rem > 0) player.powerCooldowns[pk] = Math.max(0, rem - 4);
      }
    }
    const clutchHeal =
      (isP1Loadout && sim.p1Doctrine === 'fortress' ? 4 : 0) +
      (isP1Loadout ? sim.p1Upgrades.bastion * 2 : 0);
    if (clutchHeal > 0) {
      player.hp = Math.min(player.maxHp, player.hp + clutchHeal);
    }
    sim.callouts.push({
      id: sim.nextId++,
      x: laneX,
      y: team === 'P1' ? 0.84 : 0.16,
      text: clutchHeal > 0 ? `CLUTCH! +${clutchHeal} HP` : 'CLUTCH BLOCK! ⚡',
      color: '#d97706',
      life: 1.05,
      maxLife: 1.05,
      scale: 1.15,
    });
    pushAudio(sim, { type: 'clutch' });
  }

  pushAudio(sim, { type: 'spawn', sheepKind: kind });
  return true;
}

export function triggerStampede(sim: SimulationState, team: Team): boolean {
  if (sim.winner !== null) return false;
  const player = team === 'P1' ? sim.p1 : sim.p2;
  if (player.stampedeCharge < STAMPEDE_MAX_CHARGE) return false;

  player.stampedeCharge = 0;
  player.stampedeUsed += 1;

  const enemyTeam: Team = team === 'P1' ? 'P2' : 'P1';
  const spawnY = team === 'P1' ? 0.93 : 0.07;

  // Score lanes: prioritize lanes under enemy threat or active Golden Lane
  const scoredLanes = [0, 1, 2, 3, 4].map((lane) => {
    const laneSheep = sim.sheep.filter((s) => s.lane === lane);
    const enemyWeight = laneSheep
      .filter((s) => s.team === enemyTeam)
      .reduce((sum, s) => sum + s.weight, 0);
    const allyWeight = laneSheep
      .filter((s) => s.team === team)
      .reduce((sum, s) => sum + s.weight, 0);
    const goldenBonus =
      sim.activeEvent?.kind === 'golden_lane' && sim.activeEvent.lane === lane ? 10 : 0;
    const threatBonus = Math.max(0, enemyWeight - allyWeight) * 3;
    const pickupBonus = sim.pickups.some((p) => p.lane === lane) ? 5 : 0;
    const centerPref = lane === 2 ? 1.2 : lane === 1 || lane === 3 ? 0.6 : 0.2;
    return {
      lane,
      score: goldenBonus + threatBonus + pickupBonus + centerPref + Math.random() * 0.8,
    };
  });

  scoredLanes.sort((a, b) => b.score - a.score);
  const chosenLanes = scoredLanes.slice(0, 3).map((x) => x.lane);
  const waveKinds: SheepKind[] = player.relics.includes('royal_stampede')
    ? ['king', 'ram', 'ram']
    : ['ram', 'standard', 'lamb'];
  const stampedeFury =
    3.2 + (team === 'P1' && sim.mode === 'VS_AI' ? sim.p1Upgrades.warhorn * 0.5 : 0);
  const stampedeDmgBonus = team === 'P1' && sim.mode === 'VS_AI' ? sim.p1Upgrades.might * 3 : 0;

  chosenLanes.forEach((lane, idx) => {
    const kind = waveKinds[idx] ?? 'standard';
    const cfg = SHEEP_CATALOG[kind];
    // Slight y stagger if a friendly unit sits right on the gate
    let y = spawnY;
    const occupied = sim.sheep.some((s) => s.lane === lane && Math.abs(s.y - y) < cfg.halfHeight * 1.15);
    if (occupied) {
      y = team === 'P1' ? 0.87 : 0.13;
    }

    sim.sheep.push({
      id: sim.nextId++,
      team,
      kind,
      lane,
      y,
      weight: cfg.weight,
      baseSpeed: cfg.speed * 1.05,
      damage: cfg.damage + stampedeDmgBonus,
      halfHeight: cfg.halfHeight,
      visualScale: cfg.visualScale,
      clashing: false,
      winningPush: 0,
      phase: Math.random() * Math.PI * 2,
      frozenTimer: 0,
      furyTimer: stampedeFury,
      berryBuffed: false,
      hasExploded: false,
      hasChilled: false,
      abilityTimer: 0,
    });

    player.spawnedCount += 1;
    sim.laneEffects[lane] = { flash: 1, team };
    const lx = (lane + 0.5) / LANE_COUNT;
    for (let p = 0; p < 7; p++) {
      sim.particles.push({
        id: sim.nextId++,
        x: lx + (Math.random() - 0.5) * 0.05,
        y,
        vx: (Math.random() - 0.5) * 0.14,
        vy: (team === 'P1' ? -1 : 1) * (0.04 + Math.random() * 0.1),
        radius: 4 + Math.random() * 4,
        alpha: 0.95,
        color: p % 2 === 0 ? '#facc15' : '#fef08a',
      });
    }
  });

  sim.screenShake = Math.min(1, sim.screenShake + 0.65);
  sim.shockwaves.push({
    id: sim.nextId++,
    x: 0.5,
    y: spawnY,
    radius: 0.04,
    maxRadius: 0.65,
    alpha: 0.92,
    color: '#facc15',
  });
  sim.callouts.push({
    id: sim.nextId++,
    x: 0.5,
    y: team === 'P1' ? 0.72 : 0.28,
    text: 'STAMPEDE!! ×3',
    color: '#d97706',
    life: 1.4,
    maxLife: 1.4,
    scale: 1.35,
  });
  pushAudio(sim, { type: 'stampede' });
  return true;
}

function triggerRandomMeadowEvent(sim: SimulationState) {
  const pool: MeadowEventKind[] = ['golden_lane', 'tailwind', 'heavy_gravity', 'crate_rain'];
  const prevKind = sim.activeEvent?.kind ?? null;
  const candidates = prevKind ? pool.filter((k) => k !== prevKind) : pool;
  const kind = candidates[Math.floor(Math.random() * candidates.length)];

  if (kind === 'golden_lane') {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    sim.activeEvent = {
      id: sim.nextId++,
      kind,
      lane,
      title: `Golden Lane ${lane + 1}`,
      subtitle: '2× Barn Damage & +1 Mana on breakthrough!',
      timeLeft: MEADOW_EVENT_DURATION_SEC,
      duration: MEADOW_EVENT_DURATION_SEC,
    };
    const lx = (lane + 0.5) / LANE_COUNT;
    sim.shockwaves.push({
      id: sim.nextId++,
      x: lx,
      y: 0.5,
      radius: 0.03,
      maxRadius: 0.36,
      alpha: 0.9,
      color: '#facc15',
    });
    sim.callouts.push({
      id: sim.nextId++,
      x: lx,
      y: 0.5,
      text: `GOLDEN LANE ${lane + 1}! 2×`,
      color: '#d97706',
      life: 1.5,
      maxLife: 1.5,
      scale: 1.25,
    });
  } else if (kind === 'tailwind') {
    sim.activeEvent = {
      id: sim.nextId++,
      kind,
      lane: -1,
      title: 'Tailwind Surge',
      subtitle: 'All flocks sprint 28% faster!',
      timeLeft: MEADOW_EVENT_DURATION_SEC,
      duration: MEADOW_EVENT_DURATION_SEC,
    };
    sim.windFlash = { timer: 0.85, dir: -1 };
    sim.callouts.push({
      id: sim.nextId++,
      x: 0.5,
      y: 0.5,
      text: 'TAILWIND! 1.28× SPEED',
      color: '#0d9488',
      life: 1.5,
      maxLife: 1.5,
      scale: 1.25,
    });
  } else if (kind === 'heavy_gravity') {
    sim.activeEvent = {
      id: sim.nextId++,
      kind,
      lane: -1,
      title: 'Titan Gravity',
      subtitle: 'Heavy sheep (Wt 3+) gain +2 Weight!',
      timeLeft: MEADOW_EVENT_DURATION_SEC,
      duration: MEADOW_EVENT_DURATION_SEC,
    };
    sim.screenShake = Math.min(1, sim.screenShake + 0.4);
    sim.shockwaves.push({
      id: sim.nextId++,
      x: 0.5,
      y: 0.5,
      radius: 0.04,
      maxRadius: 0.6,
      alpha: 0.85,
      color: '#a855f7',
    });
    sim.callouts.push({
      id: sim.nextId++,
      x: 0.5,
      y: 0.5,
      text: 'TITAN GRAVITY! +2 WT',
      color: '#7e22ce',
      life: 1.5,
      maxLife: 1.5,
      scale: 1.25,
    });
  } else {
    sim.activeEvent = {
      id: sim.nextId++,
      kind: 'crate_rain',
      lane: -1,
      title: 'Crate Rain!',
      subtitle: '3 bonus Power Crates dropped on the meadow!',
      timeLeft: 6.5,
      duration: 6.5,
    };
    const lanes = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5).slice(0, 3);
    for (const lane of lanes) {
      if (sim.pickups.some((p) => p.lane === lane)) continue;
      sim.pickups.push({
        id: sim.nextId++,
        kind: rollRandomPickupKind(),
        lane,
        y: 0.38 + Math.random() * 0.24,
        life: 16,
        maxLife: 16,
        bobPhase: Math.random() * Math.PI * 2,
      });
      const lx = (lane + 0.5) / LANE_COUNT;
      sim.shockwaves.push({
        id: sim.nextId++,
        x: lx,
        y: 0.5,
        radius: 0.02,
        maxRadius: 0.16,
        alpha: 0.85,
        color: '#22c55e',
      });
    }
    sim.callouts.push({
      id: sim.nextId++,
      x: 0.5,
      y: 0.5,
      text: 'CRATE RAIN!!',
      color: '#16a34a',
      life: 1.5,
      maxLife: 1.5,
      scale: 1.3,
    });
  }

  pushAudio(sim, { type: 'event', eventKind: kind });
}

export function castPower(sim: SimulationState, team: Team, kind: PowerKind): boolean {
  if (sim.winner !== null || sim.pendingDraft !== null) return false;
  const caster = team === 'P1' ? sim.p1 : sim.p2;
  const enemyTeam: Team = team === 'P1' ? 'P2' : 'P1';
  const cfg = POWER_CATALOG[kind];

  if ((caster.powerCooldowns[kind] ?? 0) > 0.05) return false;
  if (caster.mana < cfg.cost) return false;

  const enemies = sim.sheep.filter((s) => s.team === enemyTeam);
  const allies = sim.sheep.filter((s) => s.team === team);

  if ((kind === 'freeze' || kind === 'bomb' || kind === 'vanish' || kind === 'gust') && enemies.length === 0) {
    return false;
  }

  caster.mana = Math.max(0, caster.mana - cfg.cost);
  caster.powersUsed += 1;
  const isP1Loadout = team === 'P1' && sim.mode === 'VS_AI';
  const doctrineMult = isP1Loadout && sim.p1Doctrine === 'arcane' ? 0.75 : 1;
  const upgradeReduction = isP1Loadout ? sim.p1Upgrades.mana_spring * 1.8 : 0;
  caster.powerCooldowns[kind] = Math.max(9, cfg.cooldownSec * doctrineMult - upgradeReduction);
  if (!caster.usedPowers.includes(kind)) {
    caster.usedPowers.push(kind);
  }
  pushAudio(sim, { type: 'power', powerKind: kind });

  const casterLabel =
    sim.mode === 'ONLINE'
      ? team === 'P1'
        ? 'Blue Flock'
        : 'Red Flock'
      : team === 'P1'
        ? sim.mode === 'LOCAL_2P'
          ? 'Blue'
          : 'You'
        : sim.mode === 'VS_AI'
          ? 'AI'
          : 'Red';
  const targetLabel =
    sim.mode === 'ONLINE'
      ? enemyTeam === 'P1'
        ? 'Blue'
        : 'Red'
      : enemyTeam === 'P1'
        ? sim.mode === 'LOCAL_2P'
          ? 'Blue'
          : 'Your'
        : sim.mode === 'VS_AI'
          ? 'AI'
          : 'Red';

  if (kind === 'freeze') {
    let blockedCount = 0;
    let frozenCount = 0;
    const freezeTargets: Array<{ x: number; y: number }> = [];

    for (const s of enemies) {
      const lx = (s.lane + 0.5) / LANE_COUNT;
      if (s.kind === 'knight') {
        blockedCount += 1;
        sim.callouts.push({
          id: sim.nextId++,
          x: lx,
          y: s.y,
          text: 'BLOCKED!',
          color: '#cbd5e1',
          life: 0.9,
          maxLife: 0.9,
          scale: 0.95,
        });
        continue;
      }

      frozenCount += 1;
      s.frozenTimer = FREEZE_DURATION_SEC;
      freezeTargets.push({ x: lx, y: s.y });
      for (let i = 0; i < 4; i++) {
        sim.particles.push({
          id: sim.nextId++,
          x: lx + (Math.random() - 0.5) * 0.05,
          y: s.y + (Math.random() - 0.5) * 0.03,
          vx: (Math.random() - 0.5) * 0.09,
          vy: (Math.random() - 0.5) * 0.09,
          radius: 3 + Math.random() * 3.5,
          alpha: 0.9,
          color: i % 2 === 0 ? '#67e8f9' : '#e0f2fe',
        });
      }
    }

    if (blockedCount > 0) {
      pushAudio(sim, { type: 'shield' });
    }

    sim.screenShake = Math.min(1, sim.screenShake + 0.45);
    sim.shockwaves.push({
      id: sim.nextId++,
      x: 0.5,
      y: team === 'P1' ? 0.35 : 0.65,
      radius: 0.04,
      maxRadius: 0.65,
      alpha: 0.85,
      color: '#38bdf8',
    });
    sim.spellEffects.push({
      id: sim.nextId++,
      kind: 'freeze',
      team,
      x: 0.5,
      y: team === 'P1' ? 0.35 : 0.65,
      life: 1.1,
      maxLife: 1.1,
      targets: freezeTargets,
    });
    sim.castBanner = {
      id: sim.nextId++,
      kind: 'freeze',
      team,
      headline: `${casterLabel} cast Freeze!`,
      detail:
        blockedCount > 0
          ? `Froze ${frozenCount} · ${blockedCount} Knight immune`
          : `${targetLabel} flock frozen for ${FREEZE_DURATION_SEC.toFixed(1)}s`,
      life: 1.9,
      maxLife: 1.9,
    };
    sim.callouts.push({
      id: sim.nextId++,
      x: 0.5,
      y: team === 'P1' ? 0.35 : 0.65,
      text: `FROZEN ×${frozenCount}!`,
      color: '#0284c7',
      life: 1.2,
      maxLife: 1.2,
      scale: 1.25,
    });
  } else if (kind === 'bomb') {
    let bestTarget = enemies[0];
    let bestClusterScore = -1;
    for (const candidate of enemies) {
      let score = 0;
      for (const other of enemies) {
        if (Math.abs(other.lane - candidate.lane) <= 1 && Math.abs(other.y - candidate.y) <= 0.16) {
          score += other.weight;
        }
      }
      const threat = team === 'P1' ? candidate.y : 1 - candidate.y;
      score += threat * 2;
      if (score > bestClusterScore) {
        bestClusterScore = score;
        bestTarget = candidate;
      }
    }

    const blastX = (bestTarget.lane + 0.5) / LANE_COUNT;
    const blastY = bestTarget.y;
    const blastedIds = new Set<number>();

    const inRadius = enemies
      .filter((e) => Math.abs(e.lane - bestTarget.lane) <= 1 && Math.abs(e.y - blastY) <= 0.17)
      .sort((a, b) => Math.abs(a.y - blastY) - Math.abs(b.y - blastY))
      .slice(0, 5);

    for (const victim of inRadius) {
      blastedIds.add(victim.id);
      const vx = (victim.lane + 0.5) / LANE_COUNT;
      for (let i = 0; i < 8; i++) {
        sim.particles.push({
          id: sim.nextId++,
          x: vx,
          y: victim.y,
          vx: (Math.random() - 0.5) * 0.32,
          vy: (Math.random() - 0.5) * 0.28,
          radius: 4 + Math.random() * 5,
          alpha: 0.95,
          color: i % 2 === 0 ? '#f97316' : '#fde047',
        });
      }
    }

    sim.sheep = sim.sheep.filter((s) => !blastedIds.has(s.id));
    sim.screenShake = Math.min(1, sim.screenShake + 0.85);
    sim.shockwaves.push({
      id: sim.nextId++,
      x: blastX,
      y: blastY,
      radius: 0.02,
      maxRadius: 0.36,
      alpha: 0.95,
      color: '#f97316',
    });
    sim.spellEffects.push({
      id: sim.nextId++,
      kind: 'bomb',
      team,
      x: blastX,
      y: blastY,
      life: 0.95,
      maxLife: 0.95,
      targets: inRadius.map((v) => ({ x: (v.lane + 0.5) / LANE_COUNT, y: v.y })),
    });
    sim.castBanner = {
      id: sim.nextId++,
      kind: 'bomb',
      team,
      headline: `${casterLabel} cast Bomb!`,
      detail: `Blasted ${inRadius.length} sheep in Lane ${bestTarget.lane + 1}`,
      life: 1.9,
      maxLife: 1.9,
    };
    sim.callouts.push({
      id: sim.nextId++,
      x: blastX,
      y: blastY,
      text: `BOOM! -${inRadius.length}`,
      color: '#ea580c',
      life: 1.15,
      maxLife: 1.15,
      scale: 1.25,
    });
  } else if (kind === 'vanish') {
    const sortedTargets = [...enemies]
      .sort((a, b) => {
        if (b.weight !== a.weight) return b.weight - a.weight;
        return team === 'P1' ? b.y - a.y : a.y - b.y;
      })
      .slice(0, 4);

    const vanishedIds = new Set(sortedTargets.map((s) => s.id));
    for (const target of sortedTargets) {
      const tx = (target.lane + 0.5) / LANE_COUNT;
      sim.shockwaves.push({
        id: sim.nextId++,
        x: tx,
        y: target.y,
        radius: 0.015,
        maxRadius: 0.14,
        alpha: 0.9,
        color: '#a855f7',
      });
      for (let i = 0; i < 8; i++) {
        sim.particles.push({
          id: sim.nextId++,
          x: tx,
          y: target.y,
          vx: (Math.random() - 0.5) * 0.22,
          vy: (Math.random() - 0.5) * 0.22,
          radius: 3.5 + Math.random() * 4,
          alpha: 0.95,
          color: i % 2 === 0 ? '#c084fc' : '#f0abfc',
        });
      }
    }

    sim.screenShake = Math.min(1, sim.screenShake + 0.55);
    sim.spellEffects.push({
      id: sim.nextId++,
      kind: 'vanish',
      team,
      x: 0.5,
      y: 0.5,
      life: 1.0,
      maxLife: 1.0,
      targets: sortedTargets.map((t) => ({ x: (t.lane + 0.5) / LANE_COUNT, y: t.y })),
    });
    sim.sheep = sim.sheep.filter((s) => !vanishedIds.has(s.id));
    sim.castBanner = {
      id: sim.nextId++,
      kind: 'vanish',
      team,
      headline: `${casterLabel} cast Vanish!`,
      detail: `Teleported ${sortedTargets.length} heavy sheep away`,
      life: 1.9,
      maxLife: 1.9,
    };
    sim.callouts.push({
      id: sim.nextId++,
      x: 0.5,
      y: team === 'P1' ? 0.45 : 0.55,
      text: `VANISHED ×${sortedTargets.length}!`,
      color: '#dc2626',
      life: 1.2,
      maxLife: 1.2,
      scale: 1.25,
    });
  } else if (kind === 'gust') {
    const pushDir = team === 'P1' ? -1 : 1;
    for (const s of enemies) {
      const knock = s.kind === 'knight' ? 0.08 : 0.18;
      s.y = Math.max(0.08, Math.min(0.92, s.y + pushDir * knock));
      const sx = (s.lane + 0.5) / LANE_COUNT;
      for (let i = 0; i < 3; i++) {
        sim.particles.push({
          id: sim.nextId++,
          x: sx + (Math.random() - 0.5) * 0.05,
          y: s.y,
          vx: (Math.random() - 0.5) * 0.06,
          vy: pushDir * 0.18,
          radius: 3 + Math.random() * 3,
          alpha: 0.8,
          color: '#e2e8f0',
        });
      }
    }
    sim.screenShake = Math.min(1, sim.screenShake + 0.48);
    sim.windFlash = { timer: 0.65, dir: pushDir };
    sim.spellEffects.push({
      id: sim.nextId++,
      kind: 'gust',
      team,
      x: 0.5,
      y: team === 'P1' ? 0.72 : 0.28,
      life: 0.9,
      maxLife: 0.9,
      targets: [],
    });
    sim.castBanner = {
      id: sim.nextId++,
      kind: 'gust',
      team,
      headline: `${casterLabel} cast Gust!`,
      detail: `Swept ${enemies.length} sheep backward`,
      life: 1.9,
      maxLife: 1.9,
    };
    sim.callouts.push({
      id: sim.nextId++,
      x: 0.5,
      y: 0.5,
      text: `GUST! ×${enemies.length}`,
      color: '#0284c7',
      life: 1.15,
      maxLife: 1.15,
      scale: 1.25,
    });
  } else if (kind === 'fury') {
    for (const s of allies) {
      s.furyTimer = FURY_DURATION_SEC;
      const sx = (s.lane + 0.5) / LANE_COUNT;
      for (let i = 0; i < 4; i++) {
        sim.particles.push({
          id: sim.nextId++,
          x: sx,
          y: s.y,
          vx: (Math.random() - 0.5) * 0.1,
          vy: (team === 'P1' ? -1 : 1) * 0.08,
          radius: 3.5 + Math.random() * 3,
          alpha: 0.9,
          color: '#facc15',
        });
      }
    }
    caster.hp = Math.min(caster.maxHp, caster.hp + 10);
    sim.screenShake = Math.min(1, sim.screenShake + 0.42);
    sim.shockwaves.push({
      id: sim.nextId++,
      x: 0.5,
      y: team === 'P1' ? 0.9 : 0.1,
      radius: 0.03,
      maxRadius: 0.45,
      alpha: 0.85,
      color: '#10b981',
    });
    sim.spellEffects.push({
      id: sim.nextId++,
      kind: 'fury',
      team,
      x: 0.5,
      y: team === 'P1' ? 0.88 : 0.12,
      life: 0.95,
      maxLife: 0.95,
      targets: allies.map((a) => ({ x: (a.lane + 0.5) / LANE_COUNT, y: a.y })),
    });
    sim.castBanner = {
      id: sim.nextId++,
      kind: 'fury',
      team,
      headline: `${casterLabel} cast Fury!`,
      detail: `+1 Weight & speed · +10 Barn HP`,
      life: 1.9,
      maxLife: 1.9,
    };
    sim.callouts.push({
      id: sim.nextId++,
      x: 0.5,
      y: team === 'P1' ? 0.78 : 0.22,
      text: `FURY ×${allies.length}! +10 HP`,
      color: '#059669',
      life: 1.2,
      maxLife: 1.2,
      scale: 1.22,
    });
  }

  return true;
}

function chooseAiLane(sim: SimulationState): number {
  const aiKind = sim.p2.queue[0];
  const aiWeight = SHEEP_CATALOG[aiKind].weight;
  const isCasual = sim.difficulty === 'CASUAL';
  const isNormal = sim.difficulty === 'NORMAL';

  // Human-like mistake/exploration chance so AI isn't a flawless math engine
  const randomLaneChance = isCasual ? 0.55 : isNormal ? 0.25 : 0.08;
  if (Math.random() < randomLaneChance) {
    const openLanes = [0, 1, 2, 3, 4].filter(
      (l) => !sim.sheep.some((s) => s.lane === l && s.y < 0.1),
    );
    if (openLanes.length > 0) {
      return openLanes[Math.floor(Math.random() * openLanes.length)];
    }
    return Math.floor(Math.random() * LANE_COUNT);
  }

  const laneScores: number[] = [];
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    const laneSheep = sim.sheep.filter((s) => s.lane === lane);
    const hasPickup = sim.pickups.some((p) => p.lane === lane);
    const p1Total = laneSheep
      .filter((s) => s.team === 'P1')
      .reduce((sum, s) => sum + s.weight, 0);
    const p2Total = laneSheep
      .filter((s) => s.team === 'P2')
      .reduce((sum, s) => sum + s.weight, 0);

    const closestP1 = laneSheep
      .filter((s) => s.team === 'P1')
      .reduce((minY, s) => Math.min(minY, s.y), 1);

    let score = Math.random() * (isCasual ? 4.5 : isNormal ? 2.6 : 1.4);

    if (!isCasual && hasPickup && p2Total === 0) {
      score += isNormal ? 4.5 : 7.0;
    }

    if (!isCasual && sim.activeEvent?.kind === 'golden_lane' && sim.activeEvent.lane === lane) {
      score += isNormal ? 5.0 : 8.0;
    }

    if (p1Total > p2Total) {
      const urgencyMul = isCasual ? 7.5 : isNormal ? 10.5 : 13.5;
      const urgency = (1 - closestP1) * urgencyMul;
      const canBeat = p2Total + aiWeight >= p1Total ? (isCasual ? 3 : 5.5) : -1;
      score += urgency + canBeat;
    }

    if (p1Total === 0 && p2Total === 0) {
      score += aiKind === 'lamb' || aiKind === 'king' ? 7 : 4.5;
    }

    if (p1Total > 0 && p1Total === p2Total) {
      score += isCasual ? 4 : 6.5;
    }

    if (p2Total - p1Total >= 5) {
      score -= 5;
    }

    const spawnBlocked = laneSheep.some((s) => s.y < 0.1);
    if (spawnBlocked) {
      score -= 100;
    }

    laneScores.push(score);
  }

  let bestLane = 0;
  let bestScore = -Infinity;
  for (let i = 0; i < LANE_COUNT; i++) {
    if (laneScores[i] > bestScore) {
      bestScore = laneScores[i];
      bestLane = i;
    }
  }
  return bestLane;
}

function tryAiCastPower(sim: SimulationState) {
  const p1Enemies = sim.sheep.filter((s) => s.team === 'P1');
  const isCasual = sim.difficulty === 'CASUAL';
  const isNormal = sim.difficulty === 'NORMAL';

  if (p1Enemies.length < (isCasual ? 4 : isNormal ? 3 : 2)) return;

  const canUse = (k: PowerKind) =>
    (sim.p2.powerCooldowns[k] ?? 0) <= 0.05 && sim.p2.mana >= POWER_CATALOG[k].cost;

  const urgentNearTop = p1Enemies.filter((s) => s.y < 0.25);
  const heavyEnemies = p1Enemies.filter((s) => s.weight >= 3);

  if (urgentNearTop.length >= (isCasual ? 3 : 2) && canUse('gust')) {
    castPower(sim, 'P2', 'gust');
    return;
  }
  // Casual AI avoids punishing board-wipes (Bomb & Vanish) so new players aren't overwhelmed
  if (!isCasual && p1Enemies.length >= (isNormal ? 5 : 4) && canUse('bomb')) {
    castPower(sim, 'P2', 'bomb');
    return;
  }
  if (!isCasual && heavyEnemies.length >= (isNormal ? 3 : 2) && canUse('vanish')) {
    castPower(sim, 'P2', 'vanish');
    return;
  }
  if (p1Enemies.length >= (isCasual ? 5 : isNormal ? 4 : 3) && canUse('freeze')) {
    castPower(sim, 'P2', 'freeze');
    return;
  }
  if (sim.p2.hp < sim.p2.maxHp * (isCasual ? 0.45 : 0.55) && canUse('fury')) {
    castPower(sim, 'P2', 'fury');
  }
}

function advanceEndlessWave(sim: SimulationState) {
  sim.waveNumber += 1;
  const titleIdx = (sim.waveNumber - 1) % ENDLESS_WAVE_TITLES.length;
  sim.waveTitle = ENDLESS_WAVE_TITLES[titleIdx];

  const nextEnemyHp = 85 + (sim.waveNumber - 1) * 24;
  sim.p2.maxHp = nextEnemyHp;
  sim.p2.hp = nextEnemyHp;
  sim.p2.maxCooldown = Math.max(0.86, 1.5 - (sim.waveNumber - 1) * 0.09);
  sim.p2.mana = Math.min(sim.p2.maxMana, 2 + Math.floor(sim.waveNumber * 0.5));
  sim.p2.powerCooldowns = {};
  sim.p2.usedPowers = [];

  // Reward P1 with Barn Heal + Mana + Clear enemy wave + Offer Tactical Relic Draft!
  sim.p1.hp = Math.min(sim.p1.maxHp, sim.p1.hp + 35);
  sim.p1.mana = Math.min(sim.p1.maxMana, sim.p1.mana + 2.5);
  sim.sheep = sim.sheep.filter((s) => s.team === 'P1');
  sim.screenShake = Math.min(1, sim.screenShake + 0.75);
  sim.shockwaves.push({
    id: sim.nextId++,
    x: 0.5,
    y: 0.14,
    radius: 0.04,
    maxRadius: 0.75,
    alpha: 0.95,
    color: '#facc15',
  });
  sim.callouts.push({
    id: sim.nextId++,
    x: 0.5,
    y: 0.42,
    text: `WAVE ${sim.waveNumber}: ${sim.waveTitle.toUpperCase()}!`,
    color: '#d97706',
    life: 2.0,
    maxLife: 2.0,
    scale: 1.35,
  });
  pushAudio(sim, { type: 'stampede' });

  // Open 3-card Relic Draft after clearing each wave (if unowned relics remain)
  if (sim.p1.relics.length < ALL_RELICS.length) {
    sim.pendingDraft = rollRelicDraftOptions(sim.p1.relics);
    sim.draftsOffered += 1;
  }
}

export function stepSimulation(sim: SimulationState, dt: number, nowSec: number): void {
  if (sim.winner !== null) {
    sim.screenShake = Math.max(0, sim.screenShake - dt * 3);
    stepParticlesAndCallouts(sim, dt);
    return;
  }

  // Pause simulation cleanly while player picks a Mid-Match Relic Draft card
  if (sim.pendingDraft !== null) {
    stepParticlesAndCallouts(sim, Math.min(dt, 0.05) * 0.4);
    return;
  }

  const clampedDt = Math.min(dt, 0.05);
  sim.elapsedSec += clampedDt;

  // Trigger Mid-Match Relic Draft at 32s & 72s in standard Solo / Campaign matches
  if (sim.mode === 'VS_AI' && !sim.endless && sim.p1.relics.length < ALL_RELICS.length) {
    if (sim.draftsOffered === 0 && sim.elapsedSec >= 32) {
      sim.pendingDraft = rollRelicDraftOptions(sim.p1.relics);
      sim.draftsOffered = 1;
      return;
    }
    if (sim.draftsOffered === 1 && sim.elapsedSec >= 72) {
      sim.pendingDraft = rollRelicDraftOptions(sim.p1.relics);
      sim.draftsOffered = 2;
      return;
    }
  }

  const isFinalRush =
    !sim.endless && (sim.overtime || sim.timeRemaining <= FINAL_RUSH_THRESHOLD_SEC);
  const manaRate = MANA_REGEN_PER_SEC * (isFinalRush ? FINAL_RUSH_MANA_MULT : 1);

  const p1ManaMult =
    sim.mode === 'VS_AI'
      ? (1 + sim.p1Upgrades.mana_spring * 0.08) * (sim.p1Doctrine === 'arcane' ? 1.22 : 1)
      : 1;

  const aiManaMult =
    sim.mode === 'VS_AI'
      ? sim.endless
        ? Math.min(1.15, 0.65 + (sim.waveNumber - 1) * 0.1)
        : sim.difficulty === 'CASUAL'
          ? 0.6
          : sim.difficulty === 'NORMAL'
            ? 0.78
            : 0.94
      : 1;

  sim.p1.cooldown = Math.max(0, sim.p1.cooldown - clampedDt);
  sim.p2.cooldown = Math.max(0, sim.p2.cooldown - clampedDt);
  sim.p1.swapCooldown = Math.max(0, sim.p1.swapCooldown - clampedDt);
  sim.p2.swapCooldown = Math.max(0, sim.p2.swapCooldown - clampedDt);
  sim.p1.mana = Math.min(sim.p1.maxMana, sim.p1.mana + manaRate * p1ManaMult * clampedDt);
  sim.p2.mana = Math.min(sim.p2.maxMana, sim.p2.mana + manaRate * aiManaMult * clampedDt);

  // Tick down reusable power cooldowns for both players
  for (const pl of [sim.p1, sim.p2]) {
    const activeCooling: PowerKind[] = [];
    for (const pk of POWER_ORDER) {
      const rem = pl.powerCooldowns[pk] ?? 0;
      if (rem > 0) {
        const nextRem = Math.max(0, rem - clampedDt);
        if (nextRem > 0.02) {
          pl.powerCooldowns[pk] = nextRem;
          activeCooling.push(pk);
        } else {
          delete pl.powerCooldowns[pk];
        }
      }
    }
    pl.usedPowers = activeCooling;
  }

  sim.p1.gateFlash = Math.max(0, sim.p1.gateFlash - clampedDt * 3.5);
  sim.p2.gateFlash = Math.max(0, sim.p2.gateFlash - clampedDt * 3.5);
  sim.screenShake = Math.max(0, sim.screenShake - clampedDt * 3.5);

  if (sim.windFlash) {
    sim.windFlash.timer -= clampedDt;
    if (sim.windFlash.timer <= 0) {
      sim.windFlash = null;
    }
  }

  for (const eff of sim.laneEffects) {
    eff.flash = Math.max(0, eff.flash - clampedDt * 3.8);
  }
  for (const turbo of sim.laneTurbo) {
    if (turbo.timer > 0) {
      turbo.timer = Math.max(0, turbo.timer - clampedDt);
    }
  }

  // Dynamic Meadow Event lifecycle
  if (sim.activeEvent) {
    sim.activeEvent.timeLeft -= clampedDt;
    if (sim.activeEvent.timeLeft <= 0) {
      sim.activeEvent = null;
    }
  }
  sim.nextEventTimer -= clampedDt;
  if (sim.nextEventTimer <= 0 && !sim.activeEvent) {
    triggerRandomMeadowEvent(sim);
    sim.nextEventTimer = MEADOW_EVENT_INTERVAL_SEC;
  }

  // Final Rush Announcement at 20s remaining (standard timed matches only)
  if (!sim.endless && !sim.finalRushAnnounced && sim.timeRemaining <= FINAL_RUSH_THRESHOLD_SEC && !sim.overtime) {
    sim.finalRushAnnounced = true;
    sim.callouts.push({
      id: sim.nextId++,
      x: 0.5,
      y: 0.5,
      text: 'FINAL RUSH! 1.4× MANA',
      color: '#f59e0b',
      life: 1.7,
      maxLife: 1.7,
      scale: 1.25,
    });
  }

  if (!sim.endless && !sim.overtime) {
    sim.timeRemaining = Math.max(0, sim.timeRemaining - clampedDt);
    if (sim.timeRemaining <= 0) {
      if (sim.p1.hp > sim.p2.hp) {
        finishMatch(sim, 'P1');
        return;
      } else if (sim.p2.hp > sim.p1.hp) {
        finishMatch(sim, 'P2');
        return;
      } else {
        sim.overtime = true;
        sim.callouts.push({
          id: sim.nextId++,
          x: 0.5,
          y: 0.5,
          text: 'SUDDEN DEATH!',
          color: '#f59e0b',
          life: 1.6,
          maxLife: 1.6,
          scale: 1.35,
        });
      }
    }
  }

  // Meadow Power Crate spawning
  sim.pickupSpawnTimer -= clampedDt;
  if (sim.pickupSpawnTimer <= 0) {
    if (sim.pickups.length < 2) {
      const occupiedLanes = new Set(sim.pickups.map((p) => p.lane));
      const freeLanes = [0, 1, 2, 3, 4].filter((l) => !occupiedLanes.has(l));
      const lane =
        freeLanes.length > 0
          ? freeLanes[Math.floor(Math.random() * freeLanes.length)]
          : Math.floor(Math.random() * LANE_COUNT);
      const kind = rollRandomPickupKind();
      sim.pickups.push({
        id: sim.nextId++,
        kind,
        lane,
        y: 0.4 + Math.random() * 0.2,
        life: 16,
        maxLife: 16,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }
    sim.pickupSpawnTimer = 15.0 + Math.random() * 5.0;
  }

  for (const p of sim.pickups) {
    p.life -= clampedDt;
    p.bobPhase += clampedDt * 4;
  }
  sim.pickups = sim.pickups.filter((p) => p.life > 0);

  // AI Opponent Tick (only in VS_AI)
  if (sim.mode === 'VS_AI') {
    // Only count reaction think time AFTER spawn cooldown is ready so AI doesn't spawn frame-perfectly
    if (sim.p2.cooldown <= 0.001) {
      sim.aiThinkTimer -= clampedDt;
      if (sim.aiThinkTimer <= 0) {
        const lane = chooseAiLane(sim);
        spawnSheep(sim, 'P2', lane);
        const reactionDelay =
          sim.difficulty === 'FIERCE'
            ? 0.18 + Math.random() * 0.24
            : sim.difficulty === 'NORMAL'
              ? 0.35 + Math.random() * 0.4
              : 0.55 + Math.random() * 0.5;
        sim.aiThinkTimer = reactionDelay;
      }
    }

    sim.aiPowerTimer -= clampedDt;
    if (sim.aiPowerTimer <= 0) {
      if (
        sim.p2.stampedeCharge >= STAMPEDE_MAX_CHARGE &&
        (sim.difficulty === 'FIERCE' ||
          (sim.difficulty === 'NORMAL' && Math.random() < 0.7) ||
          Math.random() < 0.3)
      ) {
        triggerStampede(sim, 'P2');
      } else if (sim.difficulty !== 'CASUAL' || Math.random() < 0.35) {
        tryAiCastPower(sim);
      }
      sim.aiPowerTimer =
        sim.difficulty === 'FIERCE' ? 7.5 : sim.difficulty === 'NORMAL' ? 11.0 : 15.0;
    }
  }

  // Step status timers & Clover Medic healing pulses on all sheep
  for (const s of sim.sheep) {
    if (s.frozenTimer > 0) s.frozenTimer = Math.max(0, s.frozenTimer - clampedDt);
    if (s.furyTimer > 0) s.furyTimer = Math.max(0, s.furyTimer - clampedDt);

    if (s.kind === 'medic' && s.frozenTimer <= 0) {
      s.abilityTimer = (s.abilityTimer ?? 2.0) - clampedDt;
      if (s.abilityTimer <= 0) {
        s.abilityTimer = 3.2;
        const owner = s.team === 'P1' ? sim.p1 : sim.p2;
        owner.hp = Math.min(owner.maxHp, owner.hp + 2);
        const lx = (s.lane + 0.5) / LANE_COUNT;
        for (const ally of sim.sheep) {
          if (ally.team === s.team && ally.lane === s.lane && Math.abs(ally.y - s.y) <= 0.22) {
            ally.furyTimer = Math.max(ally.furyTimer, 1.6);
          }
        }
        sim.shockwaves.push({
          id: sim.nextId++,
          x: lx,
          y: s.y,
          radius: 0.015,
          maxRadius: 0.14,
          alpha: 0.85,
          color: '#10b981',
        });
        sim.callouts.push({
          id: sim.nextId++,
          x: lx,
          y: s.y,
          text: 'MEDIC +2 HP!',
          color: '#059669',
          life: 0.85,
          maxLife: 0.85,
          scale: 0.92,
        });
      }
    }
  }

  const explodedRemoveIds = new Set<number>();

  // Lane-by-lane 1D sheep tug-of-war physics
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    const laneSheep = sim.sheep
      .filter((s) => s.lane === lane && !explodedRemoveIds.has(s.id))
      .sort((a, b) => a.y - b.y);

    if (laneSheep.length === 0) continue;

    const turbo = sim.laneTurbo[lane];

    const tailwindMul = sim.activeEvent?.kind === 'tailwind' ? 1.28 : 1;
    const heavyGravityActive = sim.activeEvent?.kind === 'heavy_gravity';

    const wasClashingIds = new Set<number>();
    for (const s of laneSheep) {
      if (s.clashing) wasClashingIds.add(s.id);
      s.clashing = false;
      s.winningPush = 0;
      if (s.frozenTimer <= 0) {
        const furyMul = s.furyTimer > 0 ? 1.3 : 1;
        const turboMul = turbo && turbo.timer > 0 && turbo.team === s.team ? 1.24 : 1;
        s.phase += clampedDt * (s.baseSpeed * furyMul * turboMul * tailwindMul * 50);
      }
    }

    const clusters: SheepEntity[][] = [];
    let currentCluster: SheepEntity[] = [laneSheep[0]];

    for (let i = 1; i < laneSheep.length; i++) {
      const prev = laneSheep[i - 1];
      const curr = laneSheep[i];
      const contactDist = prev.halfHeight + curr.halfHeight + 0.004;
      if (curr.y - prev.y <= contactDist) {
        currentCluster.push(curr);
      } else {
        clusters.push(currentCluster);
        currentCluster = [curr];
      }
    }
    clusters.push(currentCluster);

    const p1LaneCount = laneSheep.filter((s) => s.team === 'P1').length;
    const p2LaneCount = laneSheep.filter((s) => s.team === 'P2').length;

    for (const cluster of clusters) {
      const p1Units = cluster.filter((s) => s.team === 'P1');
      const p2Units = cluster.filter((s) => s.team === 'P2');

      const effectiveSpeed = (s: SheepEntity) => {
        if (s.frozenTimer > 0) return 0;
        const furyMul = s.furyTimer > 0 ? 1.3 : 1;
        const turboMul = turbo && turbo.timer > 0 && turbo.team === s.team ? 1.24 : 1;
        const surgeMul =
          s.team === 'P1' && p1LaneCount >= 3 && sim.p1.relics.includes('flock_surge') ? 1.12 : 1;
        return s.baseSpeed * furyMul * turboMul * tailwindMul * surgeMul;
      };

      const effectiveWeight = (s: SheepEntity) => {
        const furyBonus = s.furyTimer > 0 ? 1 : 0;
        const gravityBonus = heavyGravityActive && s.weight >= 3 ? 2 : 0;
        const raw = s.weight + furyBonus + gravityBonus;
        return s.frozenTimer > 0 ? raw * 0.45 : raw;
      };

      if (p1Units.length > 0 && p2Units.length === 0) {
        const leadSpeed = Math.min(...cluster.map(effectiveSpeed));
        const dy = -leadSpeed * clampedDt;
        for (const s of cluster) {
          s.y += dy;
          if (
            s.frozenTimer <= 0 &&
            (s.furyTimer > 0 || s.weight >= 3 || (turbo && turbo.timer > 0 && turbo.team === 'P1')) &&
            Math.random() < clampedDt * 5.2
          ) {
            sim.particles.push({
              id: sim.nextId++,
              x: (lane + 0.5) / LANE_COUNT + (Math.random() - 0.5) * 0.03,
              y: s.y + 0.02,
              vx: (Math.random() - 0.5) * 0.03,
              vy: 0.025 + Math.random() * 0.025,
              radius: 2.2 + Math.random() * 2.2,
              alpha: 0.55,
              color: s.furyTimer > 0 ? '#fde047' : '#fef9c3',
            });
          }
        }
      } else if (p2Units.length > 0 && p1Units.length === 0) {
        const leadSpeed = Math.min(...cluster.map(effectiveSpeed));
        const dy = leadSpeed * clampedDt;
        for (const s of cluster) {
          s.y += dy;
          if (
            s.frozenTimer <= 0 &&
            (s.furyTimer > 0 || s.weight >= 3 || (turbo && turbo.timer > 0 && turbo.team === 'P2')) &&
            Math.random() < clampedDt * 5.2
          ) {
            sim.particles.push({
              id: sim.nextId++,
              x: (lane + 0.5) / LANE_COUNT + (Math.random() - 0.5) * 0.03,
              y: s.y - 0.02,
              vx: (Math.random() - 0.5) * 0.03,
              vy: -(0.025 + Math.random() * 0.025),
              radius: 2.2 + Math.random() * 2.2,
              alpha: 0.55,
              color: s.furyTimer > 0 ? '#fde047' : '#fecdd3',
            });
          }
        }
      } else {
        // Check Wool Bomber contact detonation!
        let bomberDetonated = false;
        for (const bomber of cluster) {
          if (
            bomber.kind === 'bomber' &&
            !bomber.hasExploded &&
            bomber.frozenTimer <= 0 &&
            !explodedRemoveIds.has(bomber.id)
          ) {
            bomber.hasExploded = true;
            explodedRemoveIds.add(bomber.id);
            bomberDetonated = true;

            const enemyTeam: Team = bomber.team === 'P1' ? 'P2' : 'P1';
            const pushDir = bomber.team === 'P1' ? -1 : 1;
            const bx = (lane + 0.5) / LANE_COUNT;

            const bomberOwner = bomber.team === 'P1' ? sim.p1 : sim.p2;
            const hasChainBomber = bomberOwner.relics.includes('chain_bomber');
            const nearbyEnemies = sim.sheep
              .filter(
                (e) =>
                  e.team === enemyTeam &&
                  !explodedRemoveIds.has(e.id) &&
                  (hasChainBomber ? Math.abs(e.lane - lane) <= 1 : e.lane === lane) &&
                  Math.abs(e.y - bomber.y) <= (hasChainBomber ? 0.19 : 0.16),
              )
              .sort((a, b) => Math.abs(a.y - bomber.y) - Math.abs(b.y - bomber.y));

            const stoppedHeavy = nearbyEnemies.some((e) => e.weight >= 4);
            const lightVictim = nearbyEnemies.find((e) => e.weight <= 2);
            if (lightVictim) {
              explodedRemoveIds.add(lightVictim.id);
            }
            for (const e of nearbyEnemies) {
              if (!explodedRemoveIds.has(e.id)) {
                e.y = Math.max(0.08, Math.min(0.92, e.y + pushDir * (hasChainBomber ? 0.17 : 0.12)));
              }
            }
            if (stoppedHeavy) {
              bomberOwner.stampedeCharge = Math.min(STAMPEDE_MAX_CHARGE, bomberOwner.stampedeCharge + 10);
            }

            sim.screenShake = Math.min(1, sim.screenShake + 0.45);
            pushAudio(sim, { type: 'bomber' });
            sim.shockwaves.push({
              id: sim.nextId++,
              x: bx,
              y: bomber.y,
              radius: 0.015,
              maxRadius: hasChainBomber ? 0.28 : 0.2,
              alpha: 0.9,
              color: '#f97316',
            });
            sim.callouts.push({
              id: sim.nextId++,
              x: bx,
              y: bomber.y,
              text: stoppedHeavy ? 'COUNTER BOOM! +10% ULT' : hasChainBomber ? 'CHAIN BOOM!' : 'KABOOM!',
              color: '#ea580c',
              life: 0.95,
              maxLife: 0.95,
              scale: 1.08,
            });
            for (let k = 0; k < 10; k++) {
              sim.particles.push({
                id: sim.nextId++,
                x: bx,
                y: bomber.y,
                vx: (Math.random() - 0.5) * 0.26,
                vy: (Math.random() - 0.5) * 0.24,
                radius: 3.5 + Math.random() * 4,
                alpha: 0.95,
                color: k % 2 === 0 ? '#f97316' : '#fde047',
              });
            }
          }
        }
        if (bomberDetonated) {
          continue;
        }

        // Glacier Ram first-clash Frost Nova & Frostbite Horns relic!
        for (const unit of cluster) {
          if (unit.kind === 'glacier' && !unit.hasChilled && unit.frozenTimer <= 0) {
            unit.hasChilled = true;
            const targets = unit.team === 'P1' ? p2Units : p1Units;
            let chilledAny = false;
            let stoppedHeavy = false;
            for (const enemy of targets) {
              if (enemy.kind !== 'knight') {
                enemy.frozenTimer = Math.max(enemy.frozenTimer, 2.4);
                chilledAny = true;
                if (enemy.weight >= 4) stoppedHeavy = true;
              }
            }
            if (chilledAny) {
              const gx = (lane + 0.5) / LANE_COUNT;
              if (stoppedHeavy) {
                const owner = unit.team === 'P1' ? sim.p1 : sim.p2;
                owner.stampedeCharge = Math.min(STAMPEDE_MAX_CHARGE, owner.stampedeCharge + 10);
              }
              sim.shockwaves.push({
                id: sim.nextId++,
                x: gx,
                y: unit.y,
                radius: 0.015,
                maxRadius: 0.17,
                alpha: 0.9,
                color: '#38bdf8',
              });
              sim.callouts.push({
                id: sim.nextId++,
                x: gx,
                y: unit.y,
                text: stoppedHeavy ? 'FROST COUNTER!' : 'FROST NOVA!',
                color: '#0284c7',
                life: 0.95,
                maxLife: 0.95,
                scale: 1.05,
              });
            }
          }
        }

        // Lane Synergy: Flock Charge bonus when 3+ allied sheep push together in a lane!
        const p1SynergyBonus =
          p1LaneCount >= 3 ? (sim.p1.relics.includes('flock_surge') ? 2 : 1) : 0;
        const p2SynergyBonus = p2LaneCount >= 3 ? 1 : 0;
        const p1Weight =
          p1Units.reduce((sum, s) => sum + effectiveWeight(s), 0) + p1SynergyBonus;
        const p2Weight =
          p2Units.reduce((sum, s) => sum + effectiveWeight(s), 0) + p2SynergyBonus;
        const net = p1Weight - p2Weight;

        const pushSpeed =
          Math.abs(net) < 0.05 ? 0 : Math.min(0.055, 0.013 + Math.abs(net) * 0.0085);
        const dy =
          Math.abs(net) < 0.05 ? 0 : (net > 0 ? -pushSpeed : pushSpeed) * clampedDt;

        for (const s of cluster) {
          s.clashing = true;
          if (Math.abs(net) < 0.05) {
            s.winningPush = 0;
          } else if (s.team === 'P1') {
            s.winningPush = net > 0 ? 1 : -1;
          } else {
            s.winningPush = net < 0 ? 1 : -1;
          }
          s.y += dy;
        }

        // Clashing builds Stampede excitement for both sides
        const p1ChargeRate =
          2.2 * (sim.mode === 'VS_AI' ? 1 + sim.p1Upgrades.warhorn * 0.1 + (sim.p1Doctrine === 'balanced' ? 0.1 : 0) : 1);
        sim.p1.stampedeCharge = Math.min(STAMPEDE_MAX_CHARGE, sim.p1.stampedeCharge + clampedDt * p1ChargeRate);
        sim.p2.stampedeCharge = Math.min(STAMPEDE_MAX_CHARGE, sim.p2.stampedeCharge + clampedDt * 2.2);

        const isFreshImpact = cluster.some((s) => !wasClashingIds.has(s.id));
        const lowestP2 = p2Units[p2Units.length - 1];
        const highestP1 = p1Units[0];
        const seamY =
          lowestP2 && highestP1 ? (lowestP2.y + highestP1.y) * 0.5 : cluster[Math.floor(cluster.length / 2)].y;
        const seamX = (lane + 0.5) / LANE_COUNT;

        if (isFreshImpact) {
          // Frostbite Horns relic: heavy P1 sheep chill enemies on fresh clash
          if (
            sim.p1.relics.includes('frostbite_horns') &&
            p1Units.some((u) => u.weight >= 3 && u.frozenTimer <= 0)
          ) {
            for (const enemy of p2Units) {
              if (enemy.kind !== 'knight') {
                enemy.frozenTimer = Math.max(enemy.frozenTimer, 1.6);
              }
            }
          }
          const heavyImpact = Math.max(p1Weight, p2Weight) >= 4;
          sim.screenShake = Math.min(1, sim.screenShake + (heavyImpact ? 0.2 : 0.11));
          sim.shockwaves.push({
            id: sim.nextId++,
            x: seamX,
            y: seamY,
            radius: 0.012,
            maxRadius: heavyImpact ? 0.14 : 0.1,
            alpha: 0.9,
            color: Math.abs(net) < 0.05 ? '#fde047' : net > 0 ? '#60a5fa' : '#fb7185',
          });
          for (let k = 0; k < 6; k++) {
            sim.particles.push({
              id: sim.nextId++,
              x: seamX + (Math.random() - 0.5) * 0.025,
              y: seamY,
              vx: (Math.random() - 0.5) * 0.18,
              vy: (Math.random() - 0.5) * 0.12,
              radius: 3 + Math.random() * 3.5,
              alpha: 0.92,
              color: k % 2 === 0 ? '#fde047' : '#ffffff',
            });
          }
          pushAudio(sim, { type: 'clash' });
          sim.lastClashSoundAt = nowSec;
        } else if (nowSec - sim.lastClashSoundAt > 0.36) {
          pushAudio(sim, { type: 'clash' });
          sim.lastClashSoundAt = nowSec;
        }

        if (Math.random() < 0.45) {
          sim.particles.push({
            id: sim.nextId++,
            x: seamX + (Math.random() - 0.5) * 0.04,
            y: seamY + (Math.random() - 0.5) * 0.015,
            vx: (Math.random() - 0.5) * 0.11,
            vy: (Math.random() - 0.5) * 0.04,
            radius: 2.8 + Math.random() * 3.8,
            alpha: 0.8,
            color: Math.abs(net) < 0.05 ? '#fde047' : net > 0 ? '#93c5fd' : '#fda4af',
          });
        }
      }
    }

    const resorted = laneSheep
      .filter((s) => !explodedRemoveIds.has(s.id))
      .sort((a, b) => a.y - b.y);
    for (let i = 1; i < resorted.length; i++) {
      const upper = resorted[i - 1];
      const lower = resorted[i];
      const minGap = upper.halfHeight + lower.halfHeight;
      const gap = lower.y - upper.y;
      if (gap < minGap) {
        const fix = (minGap - gap) * 0.5;
        upper.y -= fix;
        lower.y += fix;
      }
    }
  }

  if (explodedRemoveIds.size > 0) {
    sim.sheep = sim.sheep.filter((s) => !explodedRemoveIds.has(s.id));
  }

  // Meadow Pickup Claiming
  if (sim.pickups.length > 0) {
    const claimedIds = new Set<number>();
    for (const pickup of sim.pickups) {
      const claimerSheep = sim.sheep.find(
        (s) => s.lane === pickup.lane && Math.abs(s.y - pickup.y) <= s.halfHeight + 0.025,
      );
      if (!claimerSheep) continue;

      claimedIds.add(pickup.id);
      const teamPlayer = claimerSheep.team === 'P1' ? sim.p1 : sim.p2;
      teamPlayer.pickupsClaimed += 1;
      teamPlayer.stampedeCharge = Math.min(STAMPEDE_MAX_CHARGE, teamPlayer.stampedeCharge + 12);
      if (teamPlayer.relics.includes('arcane_conduit')) {
        teamPlayer.mana = Math.min(teamPlayer.maxMana, teamPlayer.mana + 2.0);
        for (const pk of POWER_ORDER) {
          const rem = teamPlayer.powerCooldowns[pk] ?? 0;
          if (rem > 0) teamPlayer.powerCooldowns[pk] = Math.max(0, rem - 4);
        }
      }
      pushAudio(sim, { type: 'pickup' });

      const px = (pickup.lane + 0.5) / LANE_COUNT;
      let calloutText = '';
      let calloutColor = '#16a34a';

      if (pickup.kind === 'mana') {
        teamPlayer.mana = Math.min(teamPlayer.maxMana, teamPlayer.mana + 2.0);
        calloutText = '+2 MANA!';
        calloutColor = '#6366f1';
      } else if (pickup.kind === 'heal') {
        teamPlayer.hp = Math.min(teamPlayer.maxHp, teamPlayer.hp + 14);
        calloutText = '+14 BARN HP!';
        calloutColor = '#16a34a';
      } else if (pickup.kind === 'berry') {
        claimerSheep.berryBuffed = true;
        claimerSheep.weight += 2;
        claimerSheep.baseSpeed *= 1.15;
        claimerSheep.visualScale *= 1.12;
        calloutText = '+2 WT BERRY!';
        calloutColor = '#e11d48';
      } else {
        sim.laneTurbo[pickup.lane] = {
          timer: TURBO_LANE_DURATION_SEC,
          team: claimerSheep.team,
        };
        calloutText = 'TURBO LANE!';
        calloutColor = '#d97706';
      }

      sim.shockwaves.push({
        id: sim.nextId++,
        x: px,
        y: pickup.y,
        radius: 0.015,
        maxRadius: 0.14,
        alpha: 0.85,
        color: calloutColor,
      });
      sim.callouts.push({
        id: sim.nextId++,
        x: px,
        y: pickup.y,
        text: calloutText,
        color: calloutColor,
        life: 1.1,
        maxLife: 1.1,
        scale: 1.0,
      });
      for (let i = 0; i < 8; i++) {
        sim.particles.push({
          id: sim.nextId++,
          x: px,
          y: pickup.y,
          vx: (Math.random() - 0.5) * 0.2,
          vy: (Math.random() - 0.5) * 0.2,
          radius: 3 + Math.random() * 3.5,
          alpha: 0.9,
          color: calloutColor,
        });
      }
    }
    if (claimedIds.size > 0) {
      sim.pickups = sim.pickups.filter((p) => !claimedIds.has(p.id));
    }
  }

  // Gate Breakthrough Checks + Stampede Streak Bonus
  const survivors: SheepEntity[] = [];
  for (const s of sim.sheep) {
    const isGoldenLane =
      sim.activeEvent?.kind === 'golden_lane' && sim.activeEvent.lane === s.lane;

    if (s.team === 'P1' && s.y <= 0.052) {
      const dealt = isGoldenLane ? s.damage * 2 : s.damage;
      sim.p2.hp = Math.max(0, sim.p2.hp - dealt);
      sim.p1.gateDamageDealt += dealt;
      const isPincer =
        sim.p1.lastGateLane !== -1 &&
        sim.p1.lastGateLane !== s.lane &&
        sim.elapsedSec - sim.p1.lastGateHitAt <= 6.5;
      if (sim.elapsedSec - sim.p1.lastGateHitAt <= 5.5) {
        sim.p1.streak += 1;
      } else {
        sim.p1.streak = 1;
      }
      sim.p1.lastGateHitAt = sim.elapsedSec;
      sim.p1.lastGateLane = s.lane;
      const streakMana = sim.p1.streak >= 2 ? 0.5 : 0;
      const goldenMana = isGoldenLane ? 1.0 : 0;
      const pincerMana = isPincer ? 1.5 : 0;
      sim.p1.mana = Math.min(sim.p1.maxMana, sim.p1.mana + 0.45 + streakMana + goldenMana + pincerMana);
      sim.p1.stampedeCharge = Math.min(
        STAMPEDE_MAX_CHARGE,
        sim.p1.stampedeCharge + 12 + (sim.p1.streak >= 2 ? 4 : 0) + (isPincer ? 8 : 0),
      );
      if (sim.p1.relics.includes('vampiric_wool')) {
        sim.p1.hp = Math.min(sim.p1.maxHp, sim.p1.hp + 6);
      }
      sim.p2.stampedeCharge = Math.min(STAMPEDE_MAX_CHARGE, sim.p2.stampedeCharge + 8);
      sim.p2.gateFlash = 1;
      sim.screenShake = Math.min(1, sim.screenShake + (isGoldenLane || dealt >= 24 ? 0.92 : 0.5));
      pushAudio(sim, { type: 'gateHit', damage: dealt, streak: sim.p1.streak });

      const laneX = (s.lane + 0.5) / LANE_COUNT;
      sim.shockwaves.push({
        id: sim.nextId++,
        x: laneX,
        y: 0.06,
        radius: 0.02,
        maxRadius: isGoldenLane || dealt >= 24 ? 0.34 : 0.24,
        alpha: 0.95,
        color: isGoldenLane ? '#facc15' : '#38bdf8',
      });
      const hitLabel = isGoldenLane
        ? `2× GOLDEN -${dealt}!`
        : isPincer
          ? `PINCER -${dealt}! +1.5M`
          : sim.p1.streak >= 2
            ? `-${dealt} (${sim.p1.streak}×!)`
            : `-${dealt}`;
      sim.callouts.push({
        id: sim.nextId++,
        x: laneX,
        y: 0.08,
        text: hitLabel,
        color: isGoldenLane || isPincer ? '#d97706' : '#2563eb',
        life: isGoldenLane || isPincer ? 1.25 : 0.95,
        maxLife: isGoldenLane || isPincer ? 1.25 : 0.95,
        scale: isGoldenLane || isPincer || dealt >= 24 || sim.p1.streak >= 2 ? 1.35 : 1.05,
      });

      for (let i = 0; i < (isGoldenLane ? 14 : 11); i++) {
        sim.particles.push({
          id: sim.nextId++,
          x: laneX,
          y: 0.055,
          vx: (Math.random() - 0.5) * 0.28,
          vy: Math.random() * 0.18,
          radius: 4 + Math.random() * 5,
          alpha: 0.95,
          color: isGoldenLane ? '#facc15' : i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#60a5fa' : '#fde047',
        });
      }
    } else if (s.team === 'P2' && s.y >= 0.948) {
      const dealt = isGoldenLane ? s.damage * 2 : s.damage;
      sim.p1.hp = Math.max(0, sim.p1.hp - dealt);
      sim.p2.gateDamageDealt += dealt;
      if (sim.elapsedSec - sim.p2.lastGateHitAt <= 5.5) {
        sim.p2.streak += 1;
      } else {
        sim.p2.streak = 1;
      }
      sim.p2.lastGateHitAt = sim.elapsedSec;
      const streakMana = sim.p2.streak >= 2 ? 0.5 : 0;
      const goldenMana = isGoldenLane ? 1.0 : 0;
      sim.p2.mana = Math.min(sim.p2.maxMana, sim.p2.mana + 0.45 + streakMana + goldenMana);
      sim.p2.stampedeCharge = Math.min(
        STAMPEDE_MAX_CHARGE,
        sim.p2.stampedeCharge + 12 + (sim.p2.streak >= 2 ? 4 : 0),
      );
      sim.p1.stampedeCharge = Math.min(STAMPEDE_MAX_CHARGE, sim.p1.stampedeCharge + 8);
      sim.p1.gateFlash = 1;
      sim.screenShake = Math.min(1, sim.screenShake + (isGoldenLane || dealt >= 24 ? 0.92 : 0.5));
      pushAudio(sim, { type: 'gateHit', damage: dealt, streak: sim.p2.streak });

      const laneX = (s.lane + 0.5) / LANE_COUNT;
      sim.shockwaves.push({
        id: sim.nextId++,
        x: laneX,
        y: 0.94,
        radius: 0.02,
        maxRadius: isGoldenLane || dealt >= 24 ? 0.34 : 0.24,
        alpha: 0.95,
        color: isGoldenLane ? '#facc15' : '#fb7185',
      });
      const hitLabel = isGoldenLane
        ? `2× GOLDEN -${dealt}!`
        : sim.p2.streak >= 2
          ? `-${dealt} (${sim.p2.streak}×!)`
          : `-${dealt}`;
      sim.callouts.push({
        id: sim.nextId++,
        x: laneX,
        y: 0.92,
        text: hitLabel,
        color: isGoldenLane ? '#d97706' : '#dc2626',
        life: isGoldenLane ? 1.25 : 0.95,
        maxLife: isGoldenLane ? 1.25 : 0.95,
        scale: isGoldenLane || dealt >= 24 || sim.p2.streak >= 2 ? 1.35 : 1.05,
      });

      for (let i = 0; i < (isGoldenLane ? 14 : 11); i++) {
        sim.particles.push({
          id: sim.nextId++,
          x: laneX,
          y: 0.945,
          vx: (Math.random() - 0.5) * 0.28,
          vy: -Math.random() * 0.18,
          radius: 4 + Math.random() * 5,
          alpha: 0.95,
          color: isGoldenLane ? '#facc15' : i % 3 === 0 ? '#fca5a5' : i % 3 === 1 ? '#fef08a' : '#f97316',
        });
      }
    } else {
      survivors.push(s);
    }
  }
  sim.sheep = survivors;

  stepParticlesAndCallouts(sim, clampedDt);

  if (sim.endless) {
    if (sim.p1.hp <= 0) {
      finishMatch(sim, 'P2');
    } else if (sim.p2.hp <= 0) {
      advanceEndlessWave(sim);
    }
  } else if (sim.p2.hp <= 0 && sim.p1.hp <= 0) {
    finishMatch(sim, 'DRAW');
  } else if (sim.p2.hp <= 0) {
    finishMatch(sim, 'P1');
  } else if (sim.p1.hp <= 0) {
    finishMatch(sim, 'P2');
  }
}

function finishMatch(sim: SimulationState, winner: Team | 'DRAW') {
  sim.winner = winner;
  pushAudio(sim, { type: 'victory', winnerTeam: winner });
}

export function stepParticlesAndCallouts(sim: SimulationState, dt: number) {
  sim.particles = sim.particles.filter((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.alpha -= dt * 1.45;
    return p.alpha > 0.02;
  });

  sim.shockwaves = sim.shockwaves.filter((sw) => {
    sw.radius += (sw.maxRadius - sw.radius) * dt * 8;
    sw.alpha -= dt * 1.9;
    return sw.alpha > 0.02;
  });

  sim.spellEffects = sim.spellEffects.filter((se) => {
    se.life -= dt;
    return se.life > 0;
  });

  if (sim.castBanner) {
    sim.castBanner.life -= dt;
    if (sim.castBanner.life <= 0) {
      sim.castBanner = null;
    }
  }

  sim.callouts = sim.callouts.filter((c) => {
    c.y -= dt * 0.045;
    c.life -= dt;
    return c.life > 0;
  });
}
