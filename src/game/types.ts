export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type GameMode = 'VS_AI' | 'LOCAL_2P' | 'ONLINE';

export type Difficulty = 'CASUAL' | 'NORMAL' | 'FIERCE';

export type Team = 'P1' | 'P2';

export type SheepKind = 'lamb' | 'standard' | 'ram' | 'bomber' | 'knight' | 'giant' | 'king';

export type PowerKind = 'freeze' | 'bomb' | 'vanish' | 'gust' | 'fury';

export type PickupKind = 'mana' | 'heal' | 'berry' | 'turbo';

export type MeadowEventKind = 'golden_lane' | 'tailwind' | 'heavy_gravity' | 'crate_rain';

export interface ActiveMeadowEvent {
  id: number;
  kind: MeadowEventKind;
  lane: number; // 0-4 when kind === 'golden_lane', otherwise -1
  title: string;
  subtitle: string;
  timeLeft: number;
  duration: number;
}

export interface PowerConfig {
  kind: PowerKind;
  name: string;
  cost: number;
  description: string;
}

export interface SheepConfig {
  kind: SheepKind;
  name: string;
  weight: number;
  speed: number;
  damage: number;
  halfHeight: number;
  visualScale: number;
  spawnOdds: number;
  trait?: string;
}

export interface SheepEntity {
  id: number;
  team: Team;
  kind: SheepKind;
  lane: number; // 0 to 4
  y: number; // 0 (top P2 gate) to 1 (bottom P1 gate)
  weight: number;
  baseSpeed: number;
  damage: number;
  halfHeight: number;
  visualScale: number;
  clashing: boolean;
  winningPush: number;
  phase: number;
  frozenTimer: number; // > 0 means encased in ice
  furyTimer: number; // > 0 means boosted speed & +1 weight
  berryBuffed: boolean; // true if claimed a Weight Berry pickup
  hasExploded: boolean; // used by bomber sheep
}

export interface MeadowPickup {
  id: number;
  kind: PickupKind;
  lane: number;
  y: number;
  life: number;
  maxLife: number;
  bobPhase: number;
}

export interface DustParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color: string;
}

export interface ShockwaveEffect {
  id: number;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface PlayerRuntime {
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  queue: [SheepKind, SheepKind];
  cooldown: number;
  maxCooldown: number;
  swapCooldown: number;
  maxSwapCooldown: number;
  spawnedCount: number;
  gateDamageDealt: number;
  powersUsed: number;
  usedPowers: PowerKind[];
  pickupsClaimed: number;
  stampedeCharge: number; // 0..100
  stampedeUsed: number;
  streak: number;
  lastGateHitAt: number;
  gateFlash: number;
}

export interface LaneEffect {
  flash: number;
  team: Team;
}

export interface LaneTurboZone {
  timer: number;
  team: Team;
}

export interface SpellEffectEvent {
  id: number;
  kind: PowerKind;
  team: Team;
  x: number; // 0..1 normalized field x
  y: number; // 0..1 normalized field y
  life: number;
  maxLife: number;
  targets: Array<{ x: number; y: number }>;
}

export interface CastBannerEvent {
  id: number;
  kind: PowerKind;
  team: Team;
  headline: string;
  detail: string;
  life: number;
  maxLife: number;
}

export interface AudioCue {
  seq: number;
  type:
    | 'spawn'
    | 'power'
    | 'clash'
    | 'gateHit'
    | 'victory'
    | 'pickup'
    | 'bomber'
    | 'shield'
    | 'swap'
    | 'stampede'
    | 'event';
  sheepKind?: SheepKind;
  powerKind?: PowerKind;
  eventKind?: MeadowEventKind;
  damage?: number;
  winnerTeam?: Team | 'DRAW';
}

export interface SimulationState {
  mode: GameMode;
  difficulty: Difficulty;
  timeRemaining: number;
  elapsedSec: number;
  overtime: boolean;
  finalRushAnnounced: boolean;
  p1: PlayerRuntime;
  p2: PlayerRuntime;
  sheep: SheepEntity[];
  pickups: MeadowPickup[];
  pickupSpawnTimer: number;
  particles: DustParticle[];
  shockwaves: ShockwaveEffect[];
  spellEffects: SpellEffectEvent[];
  castBanner: CastBannerEvent | null;
  callouts: FloatingCallout[];
  laneEffects: LaneEffect[];
  laneTurbo: LaneTurboZone[];
  activeEvent: ActiveMeadowEvent | null;
  nextEventTimer: number;
  windFlash: { timer: number; dir: -1 | 1 } | null;
  nextId: number;
  nextAudioSeq: number;
  audioCues: AudioCue[];
  aiThinkTimer: number;
  aiPowerTimer: number;
  screenShake: number;
  winner: Team | 'DRAW' | null;
  lastClashSoundAt: number;
}
