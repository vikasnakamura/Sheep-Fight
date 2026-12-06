import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Coins,
  Crown,
  Flame,
  Gift,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Snowflake,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AdBreakModal, PrivacyAndAdsModal } from './components/AdModals';
import { DailyRewardsModal, QuestsModal, ShopModal } from './components/EconomyModals';
import { PastoralBackdrop } from './components/PastoralBackdrop';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SheepPreview } from './components/SheepPreview';
import { type OnlineLobbyState, TitleScreen } from './components/TitleScreen';
import {
  initAdService,
  recordMatchCompleted,
  type RewardedPlacement,
  shouldShowPostMatchInterstitial,
  syncAdSoundState,
  triggerNativeOrFallbackInterstitial,
  triggerNativeOrFallbackRewarded,
} from './game/ads';
import {
  castPower,
  createSimulation,
  FINAL_RUSH_THRESHOLD_SEC,
  FREEZE_DURATION_SEC,
  FURY_DURATION_SEC,
  LANE_COUNT,
  POWER_CATALOG,
  POWER_ORDER,
  SHEEP_CATALOG,
  spawnSheep,
  STAMPEDE_MAX_CHARGE,
  stepParticlesAndCallouts,
  stepSimulation,
  swapSheepQueue,
  triggerStampede,
} from './game/engine';
import { type ConnectionStatus, MultiplayerSocketClient } from './game/multiplayerClient';
import {
  applyMatchOutcome,
  ARENA_THEMES,
  type ArenaThemeId,
  type CampaignStage,
  claimDailyReward,
  claimFreeShopChest,
  claimQuestReward,
  FLOCK_SKINS,
  type FlockSkinId,
  loadProfile,
  type MatchRewardSummary,
  type PlayerProfile,
  saveProfile,
  SHOP_FREE_CHEST_COINS,
} from './game/progression';
import { renderArena } from './game/renderer';
import { SheepArena3D } from './game/scene3d';
import { gameAudio } from './game/sound';
import type {
  ActiveMeadowEvent,
  CastBannerEvent,
  Difficulty,
  GameMode,
  GameState,
  PowerKind,
  SheepKind,
  SimulationState,
  Team,
} from './game/types';
import {
  EMOTE_LIST,
  type EmoteId,
  type RoomPlayerInfo,
  type ServerMessage,
} from './shared/protocol';

interface HudSnapshot {
  p1Hp: number;
  p2Hp: number;
  p1MaxHp: number;
  p2MaxHp: number;
  p1Mana: number;
  p2Mana: number;
  p1MaxMana: number;
  p2MaxMana: number;
  p1Queue: [SheepKind, SheepKind];
  p2Queue: [SheepKind, SheepKind];
  p1ReadyRatio: number;
  p2ReadyRatio: number;
  p1SwapLeft: number;
  p2SwapLeft: number;
  p1Spawned: number;
  p2Spawned: number;
  p1Pickups: number;
  p2Pickups: number;
  p1Damage: number;
  p2Damage: number;
  p1Powers: number;
  p2Powers: number;
  p1UsedPowers: PowerKind[];
  p2UsedPowers: PowerKind[];
  p1Stampede: number;
  p2Stampede: number;
  p1Streak: number;
  p2Streak: number;
  activeEvent: ActiveMeadowEvent | null;
  laneInfo: Array<{
    p1Weight: number;
    p2Weight: number;
    hasPickup: boolean;
    p1Danger: boolean;
    p2Danger: boolean;
  }>;
  activeSheepCount: number;
  timeRemaining: number;
  overtime: boolean;
  finalRush: boolean;
  winner: Team | 'DRAW' | null;
  castBanner: CastBannerEvent | null;
  p1FrozenLeft: number;
  p2FrozenLeft: number;
  p1FuryLeft: number;
  p2FuryLeft: number;
}

interface EmoteBubble {
  id: number;
  team: Team;
  playerName: string;
  label: string;
}

function formatClock(sec: number): string {
  const whole = Math.max(0, Math.ceil(sec));
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function snapshotFromSim(sim: SimulationState): HudSnapshot {
  let p1FrozenLeft = 0;
  let p2FrozenLeft = 0;
  let p1FuryLeft = 0;
  let p2FuryLeft = 0;
  const heavyGravity = sim.activeEvent?.kind === 'heavy_gravity';
  const laneInfo = Array.from({ length: LANE_COUNT }, () => ({
    p1Weight: 0,
    p2Weight: 0,
    hasPickup: false,
    p1Danger: false,
    p2Danger: false,
  }));

  for (const p of sim.pickups) {
    if (laneInfo[p.lane]) laneInfo[p.lane].hasPickup = true;
  }

  for (const s of sim.sheep) {
    const effW = s.weight + (s.furyTimer > 0 ? 1 : 0) + (heavyGravity && s.weight >= 3 ? 2 : 0);
    const info = laneInfo[s.lane];
    if (s.team === 'P1') {
      if (s.frozenTimer > p1FrozenLeft) p1FrozenLeft = s.frozenTimer;
      if (s.furyTimer > p1FuryLeft) p1FuryLeft = s.furyTimer;
      if (info) {
        info.p1Weight += effW;
        if (s.y < 0.28) info.p2Danger = true;
      }
    } else {
      if (s.frozenTimer > p2FrozenLeft) p2FrozenLeft = s.frozenTimer;
      if (s.furyTimer > p2FuryLeft) p2FuryLeft = s.furyTimer;
      if (info) {
        info.p2Weight += effW;
        if (s.y > 0.72) info.p1Danger = true;
      }
    }
  }

  return {
    p1Hp: sim.p1.hp,
    p2Hp: sim.p2.hp,
    p1MaxHp: sim.p1.maxHp,
    p2MaxHp: sim.p2.maxHp,
    p1Mana: sim.p1.mana,
    p2Mana: sim.p2.mana,
    p1MaxMana: sim.p1.maxMana,
    p2MaxMana: sim.p2.maxMana,
    p1Queue: [...sim.p1.queue] as [SheepKind, SheepKind],
    p2Queue: [...sim.p2.queue] as [SheepKind, SheepKind],
    p1ReadyRatio: Math.max(0, Math.min(1, 1 - sim.p1.cooldown / sim.p1.maxCooldown)),
    p2ReadyRatio: Math.max(0, Math.min(1, 1 - sim.p2.cooldown / sim.p2.maxCooldown)),
    p1SwapLeft: sim.p1.swapCooldown,
    p2SwapLeft: sim.p2.swapCooldown,
    p1Spawned: sim.p1.spawnedCount,
    p2Spawned: sim.p2.spawnedCount,
    p1Pickups: sim.p1.pickupsClaimed,
    p2Pickups: sim.p2.pickupsClaimed,
    p1Damage: sim.p1.gateDamageDealt,
    p2Damage: sim.p2.gateDamageDealt,
    p1Powers: sim.p1.powersUsed,
    p2Powers: sim.p2.powersUsed,
    p1UsedPowers: [...(sim.p1.usedPowers ?? [])],
    p2UsedPowers: [...(sim.p2.usedPowers ?? [])],
    p1Stampede: sim.p1.stampedeCharge ?? 0,
    p2Stampede: sim.p2.stampedeCharge ?? 0,
    p1Streak: sim.p1.streak ?? 0,
    p2Streak: sim.p2.streak ?? 0,
    activeEvent: sim.activeEvent ? { ...sim.activeEvent } : null,
    laneInfo,
    activeSheepCount: sim.sheep.length,
    timeRemaining: sim.timeRemaining,
    overtime: sim.overtime,
    finalRush: !sim.overtime && sim.timeRemaining <= FINAL_RUSH_THRESHOLD_SEC,
    winner: sim.winner,
    castBanner: sim.castBanner ? { ...sim.castBanner } : null,
    p1FrozenLeft,
    p2FrozenLeft,
    p1FuryLeft,
    p2FuryLeft,
  };
}

function PowerGlyph({ kind, className }: { kind: PowerKind; className?: string }) {
  switch (kind) {
    case 'freeze':
      return <Snowflake className={className} />;
    case 'bomb':
      return <Flame className={className} />;
    case 'vanish':
      return <Sparkles className={className} />;
    case 'gust':
      return <Wind className={className} />;
    case 'fury':
      return <Zap className={className} />;
  }
}

const POWER_STYLES: Record<
  PowerKind,
  { active: string; bannerBorder: string; glowColor: string }
> = {
  freeze: {
    active: 'bg-gradient-to-b from-cyan-400 to-cyan-600 hover:from-cyan-300 border-cyan-800 text-white',
    bannerBorder: 'border-cyan-400',
    glowColor: 'rgba(34, 211, 238, 0.55)',
  },
  bomb: {
    active: 'bg-gradient-to-b from-orange-400 to-orange-600 hover:from-orange-300 border-orange-800 text-white',
    bannerBorder: 'border-orange-400',
    glowColor: 'rgba(249, 115, 22, 0.58)',
  },
  vanish: {
    active: 'bg-gradient-to-b from-purple-500 to-purple-700 hover:from-purple-400 border-purple-900 text-white',
    bannerBorder: 'border-purple-400',
    glowColor: 'rgba(192, 132, 252, 0.55)',
  },
  gust: {
    active: 'bg-gradient-to-b from-teal-400 to-teal-600 hover:from-teal-300 border-teal-800 text-white',
    bannerBorder: 'border-teal-300',
    glowColor: 'rgba(45, 212, 191, 0.52)',
  },
  fury: {
    active: 'bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 border-amber-700 text-slate-950',
    bannerBorder: 'border-amber-300',
    glowColor: 'rgba(250, 204, 21, 0.58)',
  },
};

interface SidePowerRailProps {
  side: 'left' | 'right';
  label: string;
  accent: 'wood' | 'red';
  mana: number;
  usedPowers: PowerKind[];
  freezeActiveLeft: number;
  furyActiveLeft: number;
  stampedeCharge: number;
  onCast: (kind: PowerKind) => void;
  onStampede: () => void;
}

function SidePowerRail({
  side,
  label,
  accent,
  mana,
  usedPowers,
  freezeActiveLeft,
  furyActiveLeft,
  stampedeCharge,
  onCast,
  onStampede,
}: SidePowerRailProps) {
  const remaining = Math.max(0, POWER_ORDER.length - usedPowers.length);
  const railSurface =
    accent === 'red'
      ? 'bg-gradient-to-b from-[#5c1212] to-[#3a0a0a] border-[#2a0606]'
      : 'bg-gradient-to-b from-[#5c3314] to-[#3d1f0a] border-[#2a1205]';
  const borderEdge = side === 'left' ? 'border-r-2' : 'border-l-2';

  return (
    <div
      aria-label={`${label} powers`}
      className={`w-[64px] sm:w-[74px] shrink-0 ${railSurface} ${borderEdge} flex flex-col p-1 gap-1 select-none`}
    >
      <div className="shrink-0 rounded-lg bg-black/35 border border-white/10 px-1 py-0.5 text-center leading-tight">
        <div className="text-[9px] font-bold uppercase tracking-wider text-amber-200/90 whitespace-nowrap">
          {label}
        </div>
        <div className="font-mono text-[10px] font-bold text-white tabular-nums whitespace-nowrap">
          {remaining}/5 · 1×
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col gap-1">
        {POWER_ORDER.map((kind) => {
          const cfg = POWER_CATALOG[kind];
          const used = usedPowers.includes(kind);
          const activeLeft =
            kind === 'freeze'
              ? freezeActiveLeft
              : kind === 'fury'
                ? furyActiveLeft
                : 0;
          const isRunning = used && activeLeft > 0.05;
          const canCast = !used && mana >= cfg.cost;
          const chargePct = Math.min(100, Math.max(0, Math.round((mana / cfg.cost) * 100)));
          const activeDuration = kind === 'freeze' ? FREEZE_DURATION_SEC : FURY_DURATION_SEC;

          return (
            <button
              key={kind}
              type="button"
              disabled={!canCast}
              onPointerDown={(e) => {
                e.preventDefault();
                if (canCast) onCast(kind);
              }}
              title={`${cfg.name} (${cfg.cost} Mana) — ${cfg.description}`}
              className={`relative overflow-hidden flex-1 min-h-[44px] rounded-xl border-b-3 px-0.5 py-1 flex flex-col items-center justify-center gap-0.5 transition-all ${
                isRunning
                  ? kind === 'freeze'
                    ? 'bg-cyan-950 border-cyan-500 text-cyan-100 ring-2 ring-cyan-300/90 cursor-default'
                    : 'bg-amber-950 border-amber-500 text-amber-100 ring-2 ring-amber-300/90 cursor-default'
                  : used
                    ? 'bg-black/35 border-black/50 text-white/35 cursor-not-allowed'
                    : canCast
                      ? `${POWER_STYLES[kind].active} active:translate-y-0.5 active:border-b-1 shadow-md cursor-pointer`
                      : accent === 'red'
                        ? 'bg-[#2e0909]/90 border-[#1c0404] text-rose-100/75 cursor-not-allowed'
                        : 'bg-[#2c1507]/90 border-[#1a0b03] text-amber-100/80 cursor-not-allowed'
              }`}
            >
              {!used && !canCast && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 bg-indigo-500/35 pointer-events-none transition-all duration-100"
                  style={{ height: `${chargePct}%` }}
                />
              )}

              {isRunning && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 right-0 pointer-events-none transition-all duration-75 ${
                    kind === 'freeze' ? 'bg-cyan-400/35' : 'bg-amber-400/35'
                  }`}
                  style={{
                    height: `${Math.min(100, Math.round((activeLeft / activeDuration) * 100))}%`,
                  }}
                />
              )}

              <div className="relative z-10 flex flex-col items-center justify-center gap-0.5 leading-none">
                {isRunning ? (
                  <>
                    <PowerGlyph kind={kind} className="w-4 h-4 shrink-0" />
                    <span className="text-[10px] font-bold whitespace-nowrap">{cfg.name}</span>
                    <span className="font-mono text-[10px] font-bold tabular-nums whitespace-nowrap">
                      {activeLeft.toFixed(1)}s
                    </span>
                  </>
                ) : used ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400/80 shrink-0" />
                    <span className="text-[9px] font-bold line-through whitespace-nowrap">
                      {cfg.name}
                    </span>
                    <span className="text-[9px] font-mono font-bold uppercase tracking-wide text-emerald-300/75 whitespace-nowrap">
                      Used
                    </span>
                  </>
                ) : (
                  <>
                    <PowerGlyph kind={kind} className="w-4 h-4 shrink-0" />
                    <span className="text-[10px] font-bold whitespace-nowrap">{cfg.name}</span>
                    <span
                      className={`font-mono text-[10px] font-bold tabular-nums whitespace-nowrap ${
                        canCast ? 'opacity-95' : 'text-indigo-200/90'
                      }`}
                    >
                      {cfg.cost}M
                    </span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Stampede Ultimate Meter & Launch Button */}
      {(() => {
        const pct = Math.min(100, Math.max(0, Math.round((stampedeCharge / STAMPEDE_MAX_CHARGE) * 100)));
        const ready = stampedeCharge >= STAMPEDE_MAX_CHARGE;
        return (
          <button
            type="button"
            disabled={!ready}
            onPointerDown={(e) => {
              e.preventDefault();
              if (ready) onStampede();
            }}
            title="Stampede Ultimate (Press E): Unleash 3 Fury-charged sheep across top-priority lanes!"
            className={`relative overflow-hidden shrink-0 min-h-[50px] rounded-xl border-b-3 px-0.5 py-1 flex flex-col items-center justify-center gap-0.5 transition-all ${
              ready
                ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-amber-800 text-slate-950 shadow-lg ring-2 ring-yellow-200 active:translate-y-0.5 cursor-pointer'
                : 'bg-[#221005] border-[#140802] text-amber-200/75 cursor-not-allowed'
            }`}
          >
            {!ready && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-amber-500/45 to-yellow-400/25 pointer-events-none transition-all duration-150"
                style={{ height: `${pct}%` }}
              />
            )}
            <div className="relative z-10 flex flex-col items-center justify-center leading-none gap-0.5">
              <Crown className={`w-3.5 h-3.5 shrink-0 ${ready ? 'text-slate-950' : 'text-amber-400'}`} />
              <span className="text-[9px] font-display font-bold uppercase tracking-tight whitespace-nowrap">
                {ready ? 'RUSH ×3' : 'Stampede'}
              </span>
              <span className="font-mono text-[10px] font-bold tabular-nums whitespace-nowrap">
                {ready ? 'GO!' : `${pct}%`}
              </span>
            </div>
          </button>
        );
      })()}
    </div>
  );
}

export default function App() {
  const initialRoomParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('room')?.toUpperCase().slice(0, 8) ?? ''
      : '';

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>(initialRoomParam ? 'ONLINE' : 'VS_AI');
  const [difficulty, setDifficulty] = useState<Difficulty>('NORMAL');
  const [muted, setMuted] = useState(false);
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [webglFallback, setWebglFallback] = useState(false);

  // Campaign, Economy Modals & Post-Match Reward State
  const [activeCampaignStage, setActiveCampaignStage] = useState<CampaignStage | null>(null);
  const activeCampaignRef = useRef<CampaignStage | null>(null);
  activeCampaignRef.current = activeCampaignStage;
  const [lastMatchReward, setLastMatchReward] = useState<MatchRewardSummary | null>(null);
  const [showShopModal, setShowShopModal] = useState(false);
  const [showDailyModal, setShowDailyModal] = useState(false);
  const [showQuestsModal, setShowQuestsModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Online Lobby & Match State
  const [playerName, setPlayerName] = useState('Shepherd');
  const [joinCode, setJoinCode] = useState(initialRoomParam);
  const [onlineLobby, setOnlineLobby] = useState<OnlineLobbyState>({
    connectionStatus: 'DISCONNECTED',
    onlineCount: 0,
    activeMatches: 0,
    queueCount: 0,
    inQueue: false,
    queuePosition: 0,
    waitingRoomCode: null,
    error: null,
  });
  const [onlineRoomCode, setOnlineRoomCode] = useState<string | null>(null);
  const [onlineTeam, setOnlineTeam] = useState<Team>('P1');
  const [onlinePlayers, setOnlinePlayers] = useState<RoomPlayerInfo[]>([]);
  const [onlineCountdown, setOnlineCountdown] = useState<number | null>(null);
  const [rematchVotes, setRematchVotes] = useState<Team[]>([]);
  const [opponentNotice, setOpponentNotice] = useState<string | null>(null);
  const [activeEmote, setActiveEmote] = useState<EmoteBubble | null>(null);
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);

  // Production Ads, Multi-Placement Rewarded Hooks & Privacy State
  const [soloManaBoostReady, setSoloManaBoostReady] = useState(false);
  const [adModalState, setAdModalState] = useState<{
    kind: 'interstitial' | 'rewarded';
    placement?: RewardedPlacement;
    label?: string;
  } | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [, setAdConfigReady] = useState(0);
  const pendingPostAdActionRef = useRef<(() => void) | null>(null);
  const pendingRewardCallbackRef = useRef<(() => void) | null>(null);

  const simRef = useRef<SimulationState>(createSimulation('VS_AI', 'NORMAL'));
  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;
  const modeRef = useRef<GameMode>(mode);
  modeRef.current = mode;
  const onlineTeamRef = useRef<Team>(onlineTeam);
  onlineTeamRef.current = onlineTeam;

  const socketRef = useRef<MultiplayerSocketClient | null>(null);
  const lastAudioSeqRef = useRef<number>(0);
  const emoteSeqRef = useRef<number>(1);
  const emoteTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() => snapshotFromSim(simRef.current));
  const viewportMountRef = useRef<HTMLDivElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const arena3dRef = useRef<SheepArena3D | null>(null);
  const hoveredLaneRef = useRef<number | null>(null);
  const resultRecordedRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2800);
  }, []);

  const drainAudioCues = useCallback((sim: SimulationState, perspectiveTeam: Team) => {
    if (!sim.audioCues || sim.audioCues.length === 0) return;
    for (const cue of sim.audioCues) {
      if (cue.seq > lastAudioSeqRef.current) {
        lastAudioSeqRef.current = cue.seq;
        gameAudio.playCue(cue, perspectiveTeam);
      }
    }
  }, []);

  const recordOutcomeIfNeeded = useCallback(
    (winner: Team | 'DRAW' | null, currentMode: GameMode, myTeam: Team) => {
      if (winner === null || resultRecordedRef.current) return;
      resultRecordedRef.current = true;
      recordMatchCompleted();

      const sim = simRef.current;
      const myRt = myTeam === 'P1' ? sim.p1 : sim.p2;
      const myHpPct = Math.round((myRt.hp / Math.max(1, myRt.maxHp)) * 100);
      const won = winner === myTeam;
      const draw = winner === 'DRAW';

      setProfile((prev) => {
        const { profile: nextProfile, reward } = applyMatchOutcome(prev, {
          mode: currentMode,
          difficulty: sim.difficulty,
          won,
          draw,
          myHpPct,
          mySpawned: myRt.spawnedCount,
          mySpells: myRt.powersUsed,
          myPickups: myRt.pickupsClaimed,
          myDamage: myRt.gateDamageDealt,
          campaignStage: currentMode === 'VS_AI' ? activeCampaignRef.current : null,
        });
        setLastMatchReward(reward);
        return nextProfile;
      });
    },
    [],
  );

  useEffect(() => {
    void initAdService(muted).then(() => {
      setAdConfigReady((v) => v + 1);
    });
    // Initialize AdSense / H5 Games runtime config once on startup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Connect WebSocket client when Online mode is selected or an Online match is active
  useEffect(() => {
    if (!socketRef.current) {
      socketRef.current = new MultiplayerSocketClient();
    }
    const client = socketRef.current;

    const unsubStatus = client.subscribeStatus((status: ConnectionStatus) => {
      setOnlineLobby((prev) => ({ ...prev, connectionStatus: status }));
    });

    const unsubMsg = client.subscribe((msg: ServerMessage) => {
      switch (msg.type) {
        case 'welcome':
        case 'stats': {
          setOnlineLobby((prev) => ({
            ...prev,
            onlineCount: msg.onlineCount,
            activeMatches: msg.activeMatches,
            queueCount: msg.queueCount,
          }));
          break;
        }
        case 'queue_joined': {
          setOnlineLobby((prev) => ({
            ...prev,
            inQueue: true,
            queuePosition: msg.position,
            error: null,
          }));
          break;
        }
        case 'queue_cancelled': {
          setOnlineLobby((prev) => ({ ...prev, inQueue: false }));
          break;
        }
        case 'room_created': {
          client.setRoomCredentials(msg.roomCode, msg.playerToken);
          setOnlineRoomCode(msg.roomCode);
          setOnlineTeam(msg.team);
          setOnlinePlayers(msg.players);
          setOnlineLobby((prev) => ({
            ...prev,
            inQueue: false,
            waitingRoomCode: msg.roomCode,
            error: null,
          }));
          break;
        }
        case 'room_joined': {
          client.setRoomCredentials(msg.roomCode, msg.playerToken);
          setOnlineRoomCode(msg.roomCode);
          setOnlineTeam(msg.team);
          onlineTeamRef.current = msg.team;
          setOnlinePlayers(msg.players);
          setOnlineLobby((prev) => ({
            ...prev,
            inQueue: false,
            waitingRoomCode: null,
            error: null,
          }));
          if (msg.status === 'COUNTDOWN' || msg.status === 'PLAYING') {
            gameAudio.playMatchFound();
            const fresh = createSimulation('ONLINE', 'NORMAL');
            simRef.current = fresh;
            lastAudioSeqRef.current = 0;
            resultRecordedRef.current = false;
            setRematchVotes([]);
            setHud(snapshotFromSim(fresh));
            setMode('ONLINE');
            setGameState('PLAYING');
          }
          break;
        }
        case 'match_countdown': {
          if (msg.secondsLeft === 3) {
            gameAudio.playMatchFound();
            const fresh = createSimulation('ONLINE', 'NORMAL');
            simRef.current = fresh;
            lastAudioSeqRef.current = 0;
            resultRecordedRef.current = false;
            setRematchVotes([]);
            setHud(snapshotFromSim(fresh));
            setMode('ONLINE');
            setGameState('PLAYING');
          }
          setOnlinePlayers(msg.players);
          setOnlineCountdown(msg.secondsLeft);
          break;
        }
        case 'state_sync': {
          setOnlineCountdown(null);
          setOnlinePlayers(msg.players);
          setRematchVotes(msg.rematchVotes);
          simRef.current = msg.sim;
          drainAudioCues(msg.sim, onlineTeamRef.current);
          setHud(snapshotFromSim(msg.sim));
          if (msg.status === 'FINISHED' && msg.sim.winner !== null) {
            recordOutcomeIfNeeded(msg.sim.winner, 'ONLINE', onlineTeamRef.current);
            setGameState('GAME_OVER');
          } else if (msg.status === 'PLAYING' && gameStateRef.current !== 'PLAYING') {
            setGameState('PLAYING');
          }
          break;
        }
        case 'emote': {
          gameAudio.playEmote();
          setActiveEmote({
            id: emoteSeqRef.current++,
            team: msg.team,
            playerName: msg.playerName,
            label: msg.label,
          });
          if (emoteTimerRef.current) clearTimeout(emoteTimerRef.current);
          emoteTimerRef.current = window.setTimeout(() => setActiveEmote(null), 2400);
          break;
        }
        case 'opponent_status': {
          setOpponentNotice(msg.message);
          if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
          noticeTimerRef.current = window.setTimeout(() => setOpponentNotice(null), 4500);
          break;
        }
        case 'error': {
          setOnlineLobby((prev) => ({ ...prev, error: msg.message }));
          break;
        }
      }
    });

    if (mode === 'ONLINE' || gameState !== 'TITLE_MENU') {
      client.connect();
    }

    return () => {
      unsubStatus();
      unsubMsg();
    };
  }, [mode, gameState, drainAudioCues, recordOutcomeIfNeeded]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      gameAudio.setMuted(next);
      syncAdSoundState(next);
      if (!next) {
        gameAudio.playClick();
      }
      return next;
    });
  }, []);

  const runRewardedPlacement = useCallback(
    (placement: RewardedPlacement, label: string | undefined, onReward: () => void) => {
      gameAudio.playClick();
      pendingRewardCallbackRef.current = onReward;
      triggerNativeOrFallbackRewarded({
        placement,
        onOpenFallback: () => setAdModalState({ kind: 'rewarded', placement, label }),
        onRewardEarned: () => {
          const cb = pendingRewardCallbackRef.current;
          pendingRewardCallbackRef.current = null;
          cb?.();
        },
        onDismissed: () => {
          pendingRewardCallbackRef.current = null;
        },
      });
    },
    [],
  );

  const startNewMatch = useCallback(
    (
      nextMode: GameMode = mode,
      nextDiff: Difficulty = difficulty,
      campaignStage: CampaignStage | null = null,
    ) => {
      if (nextMode === 'ONLINE') return;
      gameAudio.playClick();
      const effectiveDiff = campaignStage ? campaignStage.difficulty : nextDiff;
      const fresh = createSimulation(nextMode, effectiveDiff);
      if (campaignStage) {
        fresh.p2.hp = campaignStage.enemyHp;
        fresh.p2.maxHp = campaignStage.enemyHp;
        fresh.p2.mana = campaignStage.enemyStartMana;
      }
      if (nextMode === 'VS_AI' && soloManaBoostReady) {
        fresh.p1.mana = Math.min(fresh.p1.maxMana, fresh.p1.mana + 2);
        setSoloManaBoostReady(false);
      }
      setActiveCampaignStage(campaignStage);
      setLastMatchReward(null);
      simRef.current = fresh;
      lastAudioSeqRef.current = 0;
      resultRecordedRef.current = false;
      setHud(snapshotFromSim(fresh));
      setGameState('PLAYING');
    },
    [mode, difficulty, soloManaBoostReady],
  );

  const handleStartCampaignStage = useCallback(
    (stage: CampaignStage) => {
      setMode('VS_AI');
      setDifficulty(stage.difficulty);
      startNewMatch('VS_AI', stage.difficulty, stage);
    },
    [startNewMatch],
  );

  const handlePlayAgainWithAd = useCallback(() => {
    const replay = () => startNewMatch(mode, difficulty, activeCampaignRef.current);
    if (shouldShowPostMatchInterstitial()) {
      pendingPostAdActionRef.current = replay;
      triggerNativeOrFallbackInterstitial({
        onOpenFallback: () => setAdModalState({ kind: 'interstitial' }),
        onComplete: () => {
          const action = pendingPostAdActionRef.current;
          pendingPostAdActionRef.current = null;
          action?.();
        },
      });
      return;
    }
    replay();
  }, [difficulty, mode, startNewMatch]);

  const handleWatchStarterManaAd = useCallback(() => {
    runRewardedPlacement('solo_starting_mana_boost', 'Earn +2 Starting Mana', () => {
      gameAudio.playCoin();
      setSoloManaBoostReady(true);
      showToast('+2 Starting Mana ready for your next Solo/Boss match!');
    });
  }, [runRewardedPlacement, showToast]);

  const handleWatchDoubleMatchCoinsAd = useCallback(() => {
    if (!lastMatchReward || lastMatchReward.doubled) return;
    const bonus = lastMatchReward.totalCoins;
    runRewardedPlacement('post_match_double_coins', `Double Coins (+${bonus} Bonus)`, () => {
      gameAudio.playCoin();
      setProfile((prev) => {
        const next = { ...prev, coins: prev.coins + bonus };
        saveProfile(next);
        return next;
      });
      setLastMatchReward((prev) =>
        prev ? { ...prev, totalCoins: prev.totalCoins * 2, doubled: true } : prev,
      );
      showToast(`Doubled! +${bonus} bonus Wool Coins added.`);
    });
  }, [lastMatchReward, runRewardedPlacement, showToast]);

  const handleClaimDailyNormal = useCallback(() => {
    gameAudio.playCoin();
    setProfile((prev) => {
      const { profile: next, coinsAwarded } = claimDailyReward(prev, false);
      showToast(`Daily Bonus claimed: +${coinsAwarded} Wool Coins!`);
      return next;
    });
  }, [showToast]);

  const handleClaimDailyDouble = useCallback(() => {
    runRewardedPlacement('daily_reward_double', 'Double Daily Login Bonus', () => {
      gameAudio.playCoin();
      setProfile((prev) => {
        const { profile: next, coinsAwarded } = claimDailyReward(prev, true);
        showToast(`2× Daily Bonus claimed: +${coinsAwarded} Wool Coins!`);
        return next;
      });
    });
  }, [runRewardedPlacement, showToast]);

  const handleClaimQuest = useCallback(
    (questId: string) => {
      gameAudio.playCoin();
      setProfile((prev) => {
        const { profile: next, coinsAwarded } = claimQuestReward(prev, questId);
        if (coinsAwarded > 0) {
          showToast(`Quest complete! +${coinsAwarded} Wool Coins & +25 XP.`);
        }
        return next;
      });
    },
    [showToast],
  );

  const handleBuyTheme = useCallback(
    (id: ArenaThemeId) => {
      const item = ARENA_THEMES[id];
      setProfile((prev) => {
        if (prev.ownedThemes.includes(id) || prev.coins < item.price) return prev;
        gameAudio.playUnlock();
        const next: PlayerProfile = {
          ...prev,
          coins: prev.coins - item.price,
          ownedThemes: [...prev.ownedThemes, id],
          equippedTheme: id,
        };
        saveProfile(next);
        showToast(`Unlocked & equipped ${item.name}!`);
        return next;
      });
    },
    [showToast],
  );

  const handleEquipTheme = useCallback(
    (id: ArenaThemeId) => {
      gameAudio.playClick();
      setProfile((prev) => {
        if (!prev.ownedThemes.includes(id)) return prev;
        const next: PlayerProfile = { ...prev, equippedTheme: id };
        saveProfile(next);
        return next;
      });
    },
    [],
  );

  const handleBuySkin = useCallback(
    (id: FlockSkinId) => {
      const item = FLOCK_SKINS[id];
      setProfile((prev) => {
        if (prev.ownedSkins.includes(id) || prev.coins < item.price) return prev;
        gameAudio.playUnlock();
        const next: PlayerProfile = {
          ...prev,
          coins: prev.coins - item.price,
          ownedSkins: [...prev.ownedSkins, id],
          equippedSkin: id,
        };
        saveProfile(next);
        showToast(`Unlocked & equipped ${item.name}!`);
        return next;
      });
    },
    [showToast],
  );

  const handleEquipSkin = useCallback(
    (id: FlockSkinId) => {
      gameAudio.playClick();
      setProfile((prev) => {
        if (!prev.ownedSkins.includes(id)) return prev;
        const next: PlayerProfile = { ...prev, equippedSkin: id };
        saveProfile(next);
        return next;
      });
    },
    [],
  );

  const handleWatchShopFreeCoinsAd = useCallback(() => {
    runRewardedPlacement(
      'shop_free_coin_chest',
      `Free Coin Chest (+${SHOP_FREE_CHEST_COINS} Coins)`,
      () => {
        gameAudio.playCoin();
        setProfile((prev) => {
          const { profile: next, coinsAwarded } = claimFreeShopChest(prev);
          if (coinsAwarded > 0) {
            showToast(`Opened Chest: +${coinsAwarded} Wool Coins!`);
          }
          return next;
        });
      },
    );
  }, [runRewardedPlacement, showToast]);

  const leaveOnlineMatch = useCallback(() => {
    gameAudio.playClick();
    socketRef.current?.send({ type: 'leave_room' });
    socketRef.current?.setRoomCredentials(null, null);
    setOnlineRoomCode(null);
    setOnlineCountdown(null);
    setRematchVotes([]);
    setOpponentNotice(null);
    setOnlineLobby((prev) => ({ ...prev, inQueue: false, waitingRoomCode: null }));
    setGameState('TITLE_MENU');
  }, []);

  const handleDeploy = useCallback((team: Team, lane: number) => {
    if (gameStateRef.current !== 'PLAYING') return;
    if (modeRef.current === 'ONLINE') {
      if (onlineCountdown !== null) return;
      socketRef.current?.send({ type: 'spawn_sheep', lane });
      return;
    }
    const spawned = spawnSheep(simRef.current, team, lane);
    if (spawned) {
      drainAudioCues(simRef.current, 'P1');
      setHud(snapshotFromSim(simRef.current));
    }
  }, [drainAudioCues, onlineCountdown]);

  const handleCastPower = useCallback((team: Team, kind: PowerKind) => {
    if (gameStateRef.current !== 'PLAYING') return;
    if (modeRef.current === 'ONLINE') {
      if (onlineCountdown !== null) return;
      socketRef.current?.send({ type: 'cast_power', kind });
      return;
    }
    const cast = castPower(simRef.current, team, kind);
    if (cast) {
      drainAudioCues(simRef.current, 'P1');
      setHud(snapshotFromSim(simRef.current));
    }
  }, [drainAudioCues, onlineCountdown]);

  const handleSwapQueue = useCallback((team: Team) => {
    if (gameStateRef.current !== 'PLAYING') return;
    if (modeRef.current === 'ONLINE') {
      if (onlineCountdown !== null) return;
      socketRef.current?.send({ type: 'swap_queue' });
      return;
    }
    const swapped = swapSheepQueue(simRef.current, team);
    if (swapped) {
      drainAudioCues(simRef.current, 'P1');
      setHud(snapshotFromSim(simRef.current));
    }
  }, [drainAudioCues, onlineCountdown]);

  const handleTriggerStampede = useCallback((team: Team) => {
    if (gameStateRef.current !== 'PLAYING') return;
    if (modeRef.current === 'ONLINE') {
      if (onlineCountdown !== null) return;
      socketRef.current?.send({ type: 'trigger_stampede' });
      return;
    }
    const fired = triggerStampede(simRef.current, team);
    if (fired) {
      drainAudioCues(simRef.current, 'P1');
      setHud(snapshotFromSim(simRef.current));
    }
  }, [drainAudioCues, onlineCountdown]);

  const handleSendEmote = useCallback((emoteId: EmoteId) => {
    if (modeRef.current !== 'ONLINE') return;
    socketRef.current?.send({ type: 'send_emote', emoteId });
    setEmoteMenuOpen(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState === 'TITLE_MENU') return;

      if (e.key === 'Escape' || e.key === ' ') {
        if (mode !== 'ONLINE') {
          if (gameState === 'PLAYING') {
            e.preventDefault();
            setGameState('PAUSED');
          } else if (gameState === 'PAUSED') {
            e.preventDefault();
            setGameState('PLAYING');
          }
        }
        return;
      }

      if (gameState !== 'PLAYING') return;

      const lower = e.key.toLowerCase();
      const myTeam: Team = mode === 'ONLINE' ? onlineTeamRef.current : 'P1';

      if (lower === 'q' && mode !== 'LOCAL_2P') {
        e.preventDefault();
        handleSwapQueue(myTeam);
        return;
      }

      if (lower === 'e' && mode !== 'LOCAL_2P') {
        e.preventDefault();
        handleTriggerStampede(myTeam);
        return;
      }

      const p1Index = ['1', '2', '3', '4', '5'].indexOf(lower);
      if (p1Index !== -1) {
        handleDeploy(myTeam, p1Index);
        return;
      }

      const p1PowerIdx = ['z', 'x', 'c', 'v', 'b'].indexOf(lower);
      if (p1PowerIdx !== -1) {
        handleCastPower(myTeam, POWER_ORDER[p1PowerIdx]);
        return;
      }

      if (mode === 'LOCAL_2P') {
        const p2Index = ['q', 'w', 'e', 'r', 't'].indexOf(lower);
        if (p2Index !== -1) {
          handleDeploy('P2', p2Index);
          return;
        }
        const p2PowerIdx = ['a', 's', 'd', 'f', 'g'].indexOf(lower);
        if (p2PowerIdx !== -1) {
          handleCastPower('P2', POWER_ORDER[p2PowerIdx]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, handleDeploy, handleCastPower, handleSwapQueue, handleTriggerStampede, mode]);

  // Mount Three.js 3D Arena (with equipped 3D Biome & Flock Skin + automatic 2D Canvas fallback)
  const inArena = gameState !== 'TITLE_MENU';
  const activeArenaTheme: ArenaThemeId =
    mode === 'VS_AI' && activeCampaignStage
      ? activeCampaignStage.arenaTheme
      : profile.equippedTheme;
  const activePlayerSkin: FlockSkinId = profile.equippedSkin;

  useEffect(() => {
    if (!inArena) return;

    const mount = viewportMountRef.current;
    if (!mount) return;

    let arena3d: SheepArena3D | null = null;
    try {
      arena3d = new SheepArena3D(mount, {
        arenaTheme: activeArenaTheme,
        playerSkin: activePlayerSkin,
      });
      arena3d.resize();
      arena3dRef.current = arena3d;
      setWebglFallback(false);
    } catch {
      arena3dRef.current = null;
      setWebglFallback(true);
      return;
    }

    const domEl = arena3d.renderer.domElement;

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
    };
    domEl.addEventListener('webglcontextlost', onContextLost);

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;
      const flip = modeRef.current === 'ONLINE' && onlineTeamRef.current === 'P2';
      const hit = arena3d?.pickLane(e.clientX, e.clientY, flip);
      hoveredLaneRef.current = hit ? hit.lane : null;
    };
    const onPointerLeave = () => {
      hoveredLaneRef.current = null;
    };
    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      const flip = modeRef.current === 'ONLINE' && onlineTeamRef.current === 'P2';
      const hit = arena3d?.pickLane(e.clientX, e.clientY, flip);
      if (!hit) return;
      if (modeRef.current === 'LOCAL_2P' && hit.yNorm < 0.45) {
        handleDeploy('P2', hit.lane);
      } else {
        handleDeploy(modeRef.current === 'ONLINE' ? onlineTeamRef.current : 'P1', hit.lane);
      }
    };

    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerleave', onPointerLeave);
    domEl.addEventListener('pointerdown', onPointerDown);

    const ro = new ResizeObserver(() => {
      arena3d?.resize();
    });
    ro.observe(mount);

    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let hudSyncAcc = 0;
    let lastBannerId: number | null = null;

    const afterDraw = (cb: () => void) => {
      if (!arena3d || disposed) return;
      const gl = arena3d.renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        timerId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 80);
        }
      };
      timerId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed || !arena3d) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;

      if (gameStateRef.current === 'PLAYING') {
        if (modeRef.current === 'ONLINE') {
          // Smoothly animate local 60fps trot, bobbing, particles, and callouts between 20Hz server ticks
          const sim = simRef.current;
          sim.elapsedSec += dt;
          for (const p of sim.pickups) {
            p.bobPhase += dt * 4;
          }
          for (const s of sim.sheep) {
            if (s.frozenTimer <= 0) {
              const furyMul = s.furyTimer > 0 ? 1.65 : 1;
              s.phase += dt * (s.baseSpeed * furyMul * 46);
              if (!s.clashing) {
                const dir = s.team === 'P1' ? -1 : 1;
                s.y = Math.max(0.055, Math.min(0.945, s.y + dir * s.baseSpeed * furyMul * dt));
              }
            }
          }
          stepParticlesAndCallouts(sim, dt);
        } else {
          stepSimulation(simRef.current, dt, now / 1000);
          drainAudioCues(simRef.current, 'P1');
          hudSyncAcc += dt;

          const currentBannerId = simRef.current.castBanner?.id ?? null;
          const bannerChanged = currentBannerId !== lastBannerId;
          if (bannerChanged) {
            lastBannerId = currentBannerId;
          }

          if (simRef.current.winner !== null && !resultRecordedRef.current) {
            recordOutcomeIfNeeded(simRef.current.winner, simRef.current.mode, 'P1');
            setHud(snapshotFromSim(simRef.current));
            setGameState('GAME_OVER');
          } else if (bannerChanged || hudSyncAcc >= 0.06) {
            hudSyncAcc = 0;
            setHud(snapshotFromSim(simRef.current));
          }
        }
      }

      const flip = modeRef.current === 'ONLINE' && onlineTeamRef.current === 'P2';
      arena3d.syncAndRender(simRef.current, hoveredLaneRef.current, flip);

      if (arena3d.isSoftwareGl) {
        afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      ro.disconnect();
      domEl.removeEventListener('webglcontextlost', onContextLost);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerleave', onPointerLeave);
      domEl.removeEventListener('pointerdown', onPointerDown);
      arena3d?.dispose();
      arena3dRef.current = null;
    };
  }, [inArena, activeArenaTheme, activePlayerSkin, handleDeploy, drainAudioCues, recordOutcomeIfNeeded]);

  // Graceful 2D Canvas loop ONLY if WebGL failed
  useEffect(() => {
    if (!inArena || !webglFallback) return;
    const canvas = fallbackCanvasRef.current;
    const container = viewportMountRef.current;
    if (!canvas || !container) return;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;
    let lastBannerId: number | null = null;

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (gameStateRef.current === 'PLAYING' && modeRef.current !== 'ONLINE') {
        stepSimulation(simRef.current, dt, now / 1000);
        drainAudioCues(simRef.current, 'P1');
        hudSyncAcc += dt;
        const currentBannerId = simRef.current.castBanner?.id ?? null;
        const bannerChanged = currentBannerId !== lastBannerId;
        if (bannerChanged) lastBannerId = currentBannerId;

        if (simRef.current.winner !== null && !resultRecordedRef.current) {
          recordOutcomeIfNeeded(simRef.current.winner, simRef.current.mode, 'P1');
          setHud(snapshotFromSim(simRef.current));
          setGameState('GAME_OVER');
        } else if (bannerChanged || hudSyncAcc >= 0.06) {
          hudSyncAcc = 0;
          setHud(snapshotFromSim(simRef.current));
        }
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const flip = modeRef.current === 'ONLINE' && onlineTeamRef.current === 'P2';
        ctx.save();
        ctx.scale(dpr, dpr);
        renderArena(ctx, canvas.width / dpr, canvas.height / dpr, simRef.current, hoveredLaneRef.current, flip);
        ctx.restore();
      }
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [inArena, webglFallback, drainAudioCues, recordOutcomeIfNeeded]);

  const resolveFallbackLane = (
    clientX: number,
    clientY: number,
  ): { lane: number; yNorm: number } | null => {
    const canvas = fallbackCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const fenceMargin = Math.max(9, rect.width * 0.025);
    const fieldW = rect.width - fenceMargin * 2;
    const lane = Math.floor(((clientX - rect.left - fenceMargin) / fieldW) * LANE_COUNT);
    if (lane < 0 || lane >= LANE_COUNT) return null;
    const rawY = (clientY - rect.top) / rect.height;
    const flip = mode === 'ONLINE' && onlineTeam === 'P2';
    return { lane, yNorm: flip ? 1 - rawY : rawY };
  };

  const renderGlobalOverlays = () => (
    <>
      <OfflineIndicator />
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[80] bg-slate-900 text-amber-200 border-2 border-amber-400 rounded-2xl px-4 py-2.5 shadow-2xl text-xs sm:text-sm font-bold whitespace-nowrap pointer-events-none">
          {toastMessage}
        </div>
      )}
      {showShopModal && (
        <ShopModal
          profile={profile}
          onClose={() => setShowShopModal(false)}
          onBuyTheme={handleBuyTheme}
          onEquipTheme={handleEquipTheme}
          onBuySkin={handleBuySkin}
          onEquipSkin={handleEquipSkin}
          onWatchFreeCoinAd={handleWatchShopFreeCoinsAd}
        />
      )}
      {showDailyModal && (
        <DailyRewardsModal
          profile={profile}
          onClose={() => setShowDailyModal(false)}
          onClaimNormal={handleClaimDailyNormal}
          onClaimDoubleWithAd={handleClaimDailyDouble}
        />
      )}
      {showQuestsModal && (
        <QuestsModal
          profile={profile}
          onClose={() => setShowQuestsModal(false)}
          onClaimQuest={handleClaimQuest}
        />
      )}
      {adModalState && (
        <AdBreakModal
          kind={adModalState.kind}
          rewardPlacement={adModalState.placement}
          rewardLabel={adModalState.label}
          onComplete={(rewarded) => {
            setAdModalState(null);
            if (rewarded) {
              const cb = pendingRewardCallbackRef.current;
              pendingRewardCallbackRef.current = null;
              cb?.();
            } else {
              const action = pendingPostAdActionRef.current;
              pendingPostAdActionRef.current = null;
              action?.();
            }
          }}
          onCancel={() => {
            pendingPostAdActionRef.current = null;
            pendingRewardCallbackRef.current = null;
            setAdModalState(null);
          }}
        />
      )}
      {showPrivacyModal && (
        <PrivacyAndAdsModal onClose={() => setShowPrivacyModal(false)} />
      )}
    </>
  );

  if (gameState === 'TITLE_MENU') {
    return (
      <>
        <TitleScreen
          mode={mode}
          difficulty={difficulty}
          muted={muted}
          profile={profile}
          playerName={playerName}
          joinCode={joinCode}
          online={onlineLobby}
          soloManaBoostReady={soloManaBoostReady}
          onChangePlayerName={setPlayerName}
          onChangeJoinCode={setJoinCode}
          onSelectMode={(m) => {
            gameAudio.playClick();
            setMode(m);
          }}
          onSelectDifficulty={(d) => {
            gameAudio.playClick();
            setDifficulty(d);
          }}
          onToggleMute={toggleMute}
          onStartGame={() => startNewMatch(mode, difficulty, null)}
          onStartCampaignStage={handleStartCampaignStage}
          onWatchRewardedAd={handleWatchStarterManaAd}
          onOpenShop={() => {
            gameAudio.playClick();
            setShowShopModal(true);
          }}
          onOpenQuests={() => {
            gameAudio.playClick();
            setShowQuestsModal(true);
          }}
          onOpenDailyRewards={() => {
            gameAudio.playClick();
            setShowDailyModal(true);
          }}
          onOpenPrivacy={() => setShowPrivacyModal(true)}
          onQuickMatch={() => {
            gameAudio.playClick();
            setActiveCampaignStage(null);
            socketRef.current?.connect();
            socketRef.current?.send({ type: 'quick_match', playerName });
          }}
          onCancelQueue={() => {
            gameAudio.playClick();
            socketRef.current?.send({ type: 'cancel_queue' });
          }}
          onCreateRoom={() => {
            gameAudio.playClick();
            setActiveCampaignStage(null);
            socketRef.current?.connect();
            socketRef.current?.send({ type: 'create_room', playerName });
          }}
          onJoinRoom={(code) => {
            gameAudio.playClick();
            setActiveCampaignStage(null);
            socketRef.current?.connect();
            socketRef.current?.send({ type: 'join_room', roomCode: code, playerName });
          }}
          onLeaveWaitingRoom={() => {
            gameAudio.playClick();
            socketRef.current?.send({ type: 'leave_room' });
            socketRef.current?.setRoomCredentials(null, null);
            setOnlineLobby((prev) => ({ ...prev, waitingRoomCode: null }));
          }}
        />
        {renderGlobalOverlays()}
      </>
    );
  }

  const myTeam: Team = mode === 'ONLINE' ? onlineTeam : 'P1';
  const enemyTeam: Team = myTeam === 'P1' ? 'P2' : 'P1';

  const myHp = myTeam === 'P1' ? hud.p1Hp : hud.p2Hp;
  const myMaxHp = myTeam === 'P1' ? hud.p1MaxHp : hud.p2MaxHp;
  const myMana = myTeam === 'P1' ? hud.p1Mana : hud.p2Mana;
  const myMaxMana = myTeam === 'P1' ? hud.p1MaxMana : hud.p2MaxMana;
  const myQueue = myTeam === 'P1' ? hud.p1Queue : hud.p2Queue;
  const myReadyRatio = myTeam === 'P1' ? hud.p1ReadyRatio : hud.p2ReadyRatio;
  const mySwapLeft = myTeam === 'P1' ? hud.p1SwapLeft : hud.p2SwapLeft;
  const mySpawned = myTeam === 'P1' ? hud.p1Spawned : hud.p2Spawned;
  const myUsedPowers = myTeam === 'P1' ? hud.p1UsedPowers : hud.p2UsedPowers;
  const myStampede = myTeam === 'P1' ? hud.p1Stampede : hud.p2Stampede;
  const myFreezeActiveLeft = myTeam === 'P1' ? hud.p2FrozenLeft : hud.p1FrozenLeft;
  const myFuryActiveLeft = myTeam === 'P1' ? hud.p1FuryLeft : hud.p2FuryLeft;

  const enemyHp = enemyTeam === 'P1' ? hud.p1Hp : hud.p2Hp;
  const enemyMaxHp = enemyTeam === 'P1' ? hud.p1MaxHp : hud.p2MaxHp;
  const enemySpawned = enemyTeam === 'P1' ? hud.p1Spawned : hud.p2Spawned;

  const myInfo = onlinePlayers.find((p) => p.team === myTeam);
  const enemyInfo = onlinePlayers.find((p) => p.team === enemyTeam);
  const myLabel = mode === 'ONLINE' ? `${myInfo?.name ?? playerName} (You)` : 'Blue (You)';
  const enemyLabel =
    mode === 'ONLINE'
      ? `${enemyInfo?.name ?? 'Rival'}`
      : mode === 'VS_AI'
        ? activeCampaignStage
          ? `Boss: ${activeCampaignStage.bossName}`
          : `AI (${difficulty.toLowerCase()})`
        : 'P2 Red';

  const myCurrentCfg = SHEEP_CATALOG[myQueue[0]];
  const p2CurrentCfg = SHEEP_CATALOG[hud.p2Queue[0]];
  const myHpPct = Math.round((myHp / myMaxHp) * 100);
  const enemyHpPct = Math.round((enemyHp / enemyMaxHp) * 100);

  const laneButtonStyle =
    myTeam === 'P1'
      ? 'bg-gradient-to-b from-sky-400 to-blue-600 hover:from-sky-300 text-white border-blue-900 shadow-md'
      : 'bg-gradient-to-b from-rose-400 to-red-600 hover:from-rose-300 text-white border-red-900 shadow-md';

  const hasTimedOverlay =
    hud.p1FrozenLeft > 0 || hud.p2FrozenLeft > 0 || hud.p1FuryLeft > 0 || hud.p2FuryLeft > 0;

  return (
    <div className="h-dvh w-full flex flex-col lg:items-center lg:justify-center overflow-hidden touch-game-surface relative">
      <PastoralBackdrop />

      <div className="w-full h-full lg:h-[98dvh] lg:max-w-[1380px] mx-auto flex flex-col lg:grid lg:grid-cols-12 lg:gap-4 lg:p-2.5">
        {/* Tall Vertical 3D Meadow Arena */}
        <div className="flex-1 min-h-0 lg:col-span-7 w-full mx-auto flex flex-col bg-[#5c3314] lg:rounded-3xl lg:border-4 lg:border-[#854d0e] lg:shadow-2xl overflow-hidden relative">
          {/* Carved Oak Top HUD */}
          <header className="shrink-0 bg-gradient-to-b from-[#6d3b14] to-[#4f290d] text-white px-2.5 py-1 flex items-center justify-between gap-2 border-b-2 border-[#381b07]">
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (mode === 'ONLINE') {
                    leaveOnlineMatch();
                  } else {
                    gameAudio.playClick();
                    setGameState('TITLE_MENU');
                  }
                }}
                aria-label="Back to main menu"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-[#854d0e] hover:bg-[#a16207] border-b-2 border-[#422006] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              {mode !== 'ONLINE' && (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playClick();
                    setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
                  }}
                  aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
                  className="min-h-[36px] min-w-[36px] rounded-xl bg-[#854d0e] hover:bg-[#a16207] border-b-2 border-[#422006] flex items-center justify-center transition-colors cursor-pointer"
                >
                  {gameState === 'PAUSED' ? (
                    <Play className="w-4 h-4" />
                  ) : (
                    <Pause className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>

            <div className="flex-1 min-w-0 flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-[11px] font-bold mb-0.5">
                  <span
                    className={`truncate ${enemyTeam === 'P2' ? 'text-rose-200' : 'text-sky-200'}`}
                  >
                    {enemyLabel}
                  </span>
                  <span className="font-mono tabular-nums text-white ml-1.5">
                    {enemyHp}/{enemyMaxHp}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[#2a1205] rounded-full overflow-hidden border border-white/15">
                  <div
                    className={`h-full transition-all duration-150 ${
                      enemyTeam === 'P2'
                        ? 'bg-gradient-to-r from-rose-500 to-red-400'
                        : 'bg-gradient-to-r from-blue-500 to-sky-400'
                    }`}
                    style={{ width: `${enemyHpPct}%` }}
                  />
                </div>
              </div>

              <div
                className={`shrink-0 px-2.5 py-0.5 rounded-xl font-mono text-xs font-bold tabular-nums border-b-2 ${
                  hud.overtime
                    ? 'bg-amber-400 text-slate-950 border-amber-700'
                    : hud.finalRush
                      ? 'bg-amber-500 text-slate-950 border-amber-800'
                      : 'bg-[#2a1205] text-amber-200 border-black'
                }`}
              >
                {hud.overtime
                  ? 'OT'
                  : hud.finalRush
                    ? `RUSH ${formatClock(hud.timeRemaining)}`
                    : formatClock(hud.timeRemaining)}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {mode === 'ONLINE' && (
                <button
                  type="button"
                  onClick={() => setEmoteMenuOpen((prev) => !prev)}
                  aria-label="Send emote"
                  className={`min-h-[36px] min-w-[36px] rounded-xl border-b-2 flex items-center justify-center transition-colors cursor-pointer ${
                    emoteMenuOpen
                      ? 'bg-emerald-600 border-emerald-900 text-white'
                      : 'bg-[#854d0e] hover:bg-[#a16207] border-[#422006] text-white'
                  }`}
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-[#854d0e] hover:bg-[#a16207] border-b-2 border-[#422006] flex items-center justify-center transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </header>

          {/* Live Dynamic Meadow Event Strip (Zero WebGL obstruction) */}
          {hud.activeEvent && (
            <div
              className={`shrink-0 relative overflow-hidden px-2.5 py-1 flex items-center justify-between gap-2 border-b-2 ${
                hud.activeEvent.kind === 'golden_lane'
                  ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 border-amber-700'
                  : hud.activeEvent.kind === 'tailwind'
                    ? 'bg-gradient-to-r from-teal-700 to-cyan-700 text-white border-teal-950'
                    : hud.activeEvent.kind === 'heavy_gravity'
                      ? 'bg-gradient-to-r from-purple-700 to-indigo-700 text-white border-purple-950'
                      : 'bg-gradient-to-r from-emerald-600 to-green-600 text-white border-emerald-900'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                {hud.activeEvent.kind === 'golden_lane' ? (
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                ) : hud.activeEvent.kind === 'tailwind' ? (
                  <Wind className="w-3.5 h-3.5 shrink-0" />
                ) : hud.activeEvent.kind === 'heavy_gravity' ? (
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Gift className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="font-display text-xs font-bold whitespace-nowrap">
                  {hud.activeEvent.title}
                </span>
                <span className="text-[11px] font-semibold opacity-90 truncate">
                  · {hud.activeEvent.subtitle}
                </span>
              </div>
              <span className="font-mono text-[11px] font-bold tabular-nums shrink-0">
                {hud.activeEvent.timeLeft.toFixed(1)}s
              </span>
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 h-0.5 bg-white/75 transition-all duration-100"
                style={{
                  width: `${Math.min(100, Math.round((hud.activeEvent.timeLeft / hud.activeEvent.duration) * 100))}%`,
                }}
              />
            </div>
          )}

          {/* Player 2 Top Touch Strip (Local 2P Mode — P2 Powers sit on Left Side Rail) */}
          {mode === 'LOCAL_2P' && (
            <div className="shrink-0 bg-gradient-to-b from-[#691414] to-[#450a0a] px-2 py-1 border-b-2 border-[#2a0606]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleSwapQueue('P2');
                  }}
                  title="Tap to swap next sheep"
                  className="relative w-9 h-9 rounded-lg bg-red-950 border border-red-400/50 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <SheepPreview kind={hud.p2Queue[0]} team="P2" size={26} />
                  <span className="absolute -bottom-1 -right-1 px-1 rounded bg-red-600 text-[9px] font-mono font-bold text-white tabular-nums">
                    {p2CurrentCfg.weight}
                  </span>
                </button>
                <div className="flex-1 grid grid-cols-5 gap-1">
                  {[0, 1, 2, 3, 4].map((lane) => {
                    const isGolden =
                      hud.activeEvent?.kind === 'golden_lane' && hud.activeEvent.lane === lane;
                    const danger = hud.laneInfo[lane]?.p2Danger;
                    return (
                      <button
                        key={lane}
                        type="button"
                        disabled={hud.p2ReadyRatio < 0.999}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          handleDeploy('P2', lane);
                        }}
                        className={`relative min-h-[38px] rounded-lg font-display font-bold text-sm border-b-3 transition-all active:translate-y-0.5 flex items-center justify-center cursor-pointer ${
                          hud.p2ReadyRatio >= 0.999
                            ? 'bg-gradient-to-b from-rose-500 to-red-600 border-red-900 text-white shadow-sm'
                            : 'bg-rose-950/70 border-red-950 text-rose-300/50'
                        } ${isGolden ? 'ring-2 ring-yellow-300' : ''}`}
                      >
                        {isGolden && (
                          <span className="absolute top-0.5 right-0.5 text-[8px] font-mono font-bold bg-yellow-300 text-slate-950 px-1 rounded">
                            2×
                          </span>
                        )}
                        {danger && !isGolden && (
                          <AlertTriangle className="absolute top-0.5 left-0.5 w-3 h-3 text-amber-300" />
                        )}
                        {lane + 1}
                      </button>
                    );
                  })}
                </div>
                <div className="shrink-0 px-1.5 py-1 rounded-lg bg-black/45 text-amber-300 font-mono text-[10px] font-bold tabular-nums border border-amber-400/30 whitespace-nowrap">
                  {Math.floor(hud.p2Mana)}M
                </div>
              </div>
            </div>
          )}

          {/* Middle Section: Side Power Rails + 3D WebGL Arena Container */}
          <div className="flex-1 min-h-0 flex w-full overflow-hidden">
            {mode === 'LOCAL_2P' && (
              <SidePowerRail
                side="left"
                label="P2"
                accent="red"
                mana={hud.p2Mana}
                usedPowers={hud.p2UsedPowers}
                freezeActiveLeft={hud.p1FrozenLeft}
                furyActiveLeft={hud.p2FuryLeft}
                stampedeCharge={hud.p2Stampede}
                onCast={(kind) => handleCastPower('P2', kind)}
                onStampede={() => handleTriggerStampede('P2')}
              />
            )}

            <div className="flex-1 min-w-0 relative h-full bg-[#52c45a]">
            <div ref={viewportMountRef} className="w-full h-full">
              {webglFallback && (
                <canvas
                  ref={fallbackCanvasRef}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    const hit = resolveFallbackLane(e.clientX, e.clientY);
                    if (!hit) return;
                    if (mode === 'LOCAL_2P' && hit.yNorm < 0.45) {
                      handleDeploy('P2', hit.lane);
                    } else {
                      handleDeploy(myTeam, hit.lane);
                    }
                  }}
                  className="block w-full h-full cursor-pointer touch-none"
                />
              )}
            </div>

            {/* Elemental Arena Edge Glow Flash on Spell Cast (no backdrop-blur over WebGL) */}
            {hud.castBanner && hud.castBanner.life > hud.castBanner.maxLife * 0.35 && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none z-10"
                style={{
                  opacity: Math.min(
                    1,
                    (hud.castBanner.life - hud.castBanner.maxLife * 0.35) /
                      (hud.castBanner.maxLife * 0.45),
                  ),
                  boxShadow: `inset 0 0 42px ${POWER_STYLES[hud.castBanner.kind].glowColor}, inset 0 0 0 4px ${POWER_STYLES[hud.castBanner.kind].glowColor}`,
                }}
              />
            )}

            {/* Quick Emote Picker Tray (Online Mode) */}
            {mode === 'ONLINE' && emoteMenuOpen && (
              <div className="absolute top-2 right-2 z-30 bg-slate-950/95 border-2 border-emerald-400 rounded-2xl p-1.5 flex items-center gap-1 shadow-xl">
                {EMOTE_LIST.map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => handleSendEmote(em.id)}
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    {em.label}
                  </button>
                ))}
              </div>
            )}

            {/* Emote Speech Bubble Overlay */}
            {activeEmote && (
              <div
                className={`absolute left-1/2 -translate-x-1/2 z-30 pointer-events-none ${
                  activeEmote.team === myTeam ? 'bottom-3' : 'top-3'
                }`}
              >
                <div
                  className={`px-3.5 py-1.5 rounded-2xl border-2 shadow-xl text-xs font-bold text-white flex items-center gap-2 ${
                    activeEmote.team === 'P1'
                      ? 'bg-blue-700/95 border-sky-300'
                      : 'bg-rose-700/95 border-rose-300'
                  }`}
                >
                  <span className="opacity-85">{activeEmote.playerName}:</span>
                  <span className="font-display text-sm">{activeEmote.label}</span>
                </div>
              </div>
            )}

            {/* Opponent Disconnect / Reconnect Notice */}
            {opponentNotice && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none bg-amber-950/95 border-2 border-amber-400 text-amber-100 px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-lg whitespace-nowrap">
                {opponentNotice}
              </div>
            )}

            {/* Online Match 3-2-1 Countdown Overlay */}
            {mode === 'ONLINE' && onlineCountdown !== null && (
              <div className="absolute inset-0 z-30 bg-black/50 flex flex-col items-center justify-center pointer-events-none">
                <div className="bg-slate-950/95 border-4 border-emerald-400 rounded-3xl px-8 py-5 text-center shadow-2xl">
                  <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                    Room {onlineRoomCode}
                  </div>
                  <div className="font-display text-5xl font-bold text-white tabular-nums mt-1">
                    {onlineCountdown}
                  </div>
                  <div className="text-xs text-slate-200 mt-1">
                    {myLabel} vs {enemyLabel}
                  </div>
                </div>
              </div>
            )}

            {/* Live Timed Effect Countdown Badges (Freeze & Fury) */}
            {hasTimedOverlay && (
              <div className="absolute top-1.5 left-2 right-2 z-20 pointer-events-none flex flex-wrap justify-center gap-1.5">
                {hud.p1FrozenLeft > 0 && (
                  <div className="bg-slate-950/90 border-2 border-cyan-400 rounded-xl px-2.5 py-1 shadow-lg flex items-center gap-2 text-white">
                    <Snowflake className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <div className="leading-none">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        <span>Blue Frozen</span>
                        <span className="font-mono text-cyan-300 tabular-nums">
                          {hud.p1FrozenLeft.toFixed(1)}s
                        </span>
                      </div>
                      <div className="h-1 w-20 bg-white/15 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-cyan-400 transition-all duration-75"
                          style={{
                            width: `${Math.min(100, (hud.p1FrozenLeft / FREEZE_DURATION_SEC) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {hud.p2FrozenLeft > 0 && (
                  <div className="bg-slate-950/90 border-2 border-cyan-400 rounded-xl px-2.5 py-1 shadow-lg flex items-center gap-2 text-white">
                    <Snowflake className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <div className="leading-none">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        <span>{mode === 'VS_AI' ? 'AI Frozen' : 'Red Frozen'}</span>
                        <span className="font-mono text-cyan-300 tabular-nums">
                          {hud.p2FrozenLeft.toFixed(1)}s
                        </span>
                      </div>
                      <div className="h-1 w-20 bg-white/15 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-cyan-400 transition-all duration-75"
                          style={{
                            width: `${Math.min(100, (hud.p2FrozenLeft / FREEZE_DURATION_SEC) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {hud.p1FuryLeft > 0 && (
                  <div className="bg-slate-950/90 border-2 border-amber-400 rounded-xl px-2.5 py-1 shadow-lg flex items-center gap-2 text-white">
                    <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <div className="leading-none">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        <span>Blue Fury</span>
                        <span className="font-mono text-amber-300 tabular-nums">
                          {hud.p1FuryLeft.toFixed(1)}s
                        </span>
                      </div>
                      <div className="h-1 w-20 bg-white/15 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-amber-400 transition-all duration-75"
                          style={{
                            width: `${Math.min(100, (hud.p1FuryLeft / FURY_DURATION_SEC) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {hud.p2FuryLeft > 0 && (
                  <div className="bg-slate-950/90 border-2 border-amber-400 rounded-xl px-2.5 py-1 shadow-lg flex items-center gap-2 text-white">
                    <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <div className="leading-none">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        <span>{mode === 'VS_AI' ? 'AI Fury' : 'Red Fury'}</span>
                        <span className="font-mono text-amber-300 tabular-nums">
                          {hud.p2FuryLeft.toFixed(1)}s
                        </span>
                      </div>
                      <div className="h-1 w-20 bg-white/15 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-amber-400 transition-all duration-75"
                          style={{
                            width: `${Math.min(100, (hud.p2FuryLeft / FURY_DURATION_SEC) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* High-Contrast Spell Cast Announcement Banner */}
            {hud.castBanner && (
              <div
                aria-live="polite"
                className={`absolute left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[min(92%,340px)] transition-opacity duration-150 ${
                  hasTimedOverlay ? 'top-12' : 'top-2.5'
                }`}
                style={{
                  opacity: Math.min(1, hud.castBanner.life / Math.min(0.4, hud.castBanner.maxLife)),
                }}
              >
                <div
                  className={`bg-slate-950/95 border-2 ${POWER_STYLES[hud.castBanner.kind].bannerBorder} rounded-2xl px-3 py-2 shadow-2xl flex items-center gap-2.5`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl border-b-2 flex items-center justify-center shrink-0 ${POWER_STYLES[hud.castBanner.kind].active}`}
                  >
                    <PowerGlyph kind={hud.castBanner.kind} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold leading-none ${
                          hud.castBanner.team === 'P1'
                            ? 'bg-blue-600 text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {mode === 'ONLINE'
                          ? hud.castBanner.team === myTeam
                            ? 'YOU'
                            : 'RIVAL'
                          : hud.castBanner.team === 'P1'
                            ? mode === 'LOCAL_2P'
                              ? 'P1'
                              : 'YOU'
                            : mode === 'VS_AI'
                              ? 'AI'
                              : 'P2'}
                      </span>
                      <span className="font-display text-sm font-bold text-white truncate">
                        {hud.castBanner.headline}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-200 leading-tight mt-0.5 truncate">
                      {hud.castBanner.detail}
                    </p>
                  </div>
                </div>
              </div>
            )}
            </div>

            <SidePowerRail
              side="right"
              label={mode === 'LOCAL_2P' ? 'P1' : 'Powers'}
              accent="wood"
              mana={myMana}
              usedPowers={myUsedPowers}
              freezeActiveLeft={myFreezeActiveLeft}
              furyActiveLeft={myFuryActiveLeft}
              stampedeCharge={myStampede}
              onCast={(kind) => handleCastPower(myTeam, kind)}
              onStampede={() => handleTriggerStampede(myTeam)}
            />
          </div>

          {/* Warm Arcade Bottom Control Deck */}
          <div className="shrink-0 bg-gradient-to-b from-[#fffdf7] to-[#f7eccd] px-1.5 pt-1 pb-1 border-t-4 border-[#854d0e] space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="flex items-center gap-1.5 bg-[#efe0bc] px-2 py-0.5 rounded-xl border border-[#d6be8a] shadow-inner">
                  <SheepPreview kind={myQueue[0]} team={myTeam} size={30} />
                  <div className="leading-tight">
                    <div className="text-[11px] font-bold text-slate-900 whitespace-nowrap">
                      {myCurrentCfg.name}
                    </div>
                    <div
                      className={`text-[10px] font-mono font-bold tabular-nums ${
                        myTeam === 'P1' ? 'text-blue-700' : 'text-rose-700'
                      }`}
                    >
                      Wt {myCurrentCfg.weight} · Dmg {myCurrentCfg.damage}
                    </div>
                  </div>
                </div>

                {/* Interactive Next Sheep Swap Button */}
                <button
                  type="button"
                  disabled={mySwapLeft > 0.01}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleSwapQueue(myTeam);
                  }}
                  title="Tap Next Sheep (or press Q) to swap with current sheep"
                  className={`relative h-9 px-1.5 rounded-xl border flex items-center gap-1 shrink-0 transition-all cursor-pointer ${
                    mySwapLeft <= 0.01
                      ? 'bg-[#efe0bc] hover:bg-[#e5d2a7] border-[#b89b62] active:scale-95'
                      : 'bg-[#e6d7b4] border-[#d6be8a] opacity-75'
                  }`}
                >
                  <SheepPreview kind={myQueue[1]} team={myTeam} size={24} />
                  {mySwapLeft <= 0.01 ? (
                    <ArrowLeftRight className="w-3 h-3 text-[#78350f]" />
                  ) : (
                    <span className="font-mono text-[10px] font-bold text-[#78350f] tabular-nums">
                      {Math.ceil(mySwapLeft)}s
                    </span>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2 flex-1 max-w-[205px] justify-end">
                <div className="w-16">
                  <div className="flex items-center justify-between text-[10px] font-bold text-indigo-800">
                    <span>Mana</span>
                    <span className="font-mono tabular-nums">{Math.floor(myMana)}</span>
                  </div>
                  <div className="h-2 w-full bg-indigo-100 rounded-full overflow-hidden border border-indigo-200">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-100"
                      style={{ width: `${Math.round((myMana / myMaxMana) * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="w-20">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-700">
                    <span>Barn</span>
                    <span
                      className={`font-mono tabular-nums ${
                        myTeam === 'P1' ? 'text-blue-700' : 'text-rose-700'
                      }`}
                    >
                      {myHp}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden border border-slate-300">
                    <div
                      className={`h-full transition-all duration-150 ${
                        myTeam === 'P1'
                          ? 'bg-gradient-to-r from-blue-600 to-sky-400'
                          : 'bg-gradient-to-r from-rose-600 to-red-400'
                      }`}
                      style={{ width: `${myHpPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 5 Tactile 3D Lane Deploy Buttons with Live Tug-of-War, Golden 2x, Pickup & Danger Intel */}
            <div className="grid grid-cols-5 gap-1.5">
              {[0, 1, 2, 3, 4].map((lane) => {
                const ready = myReadyRatio >= 0.999;
                const info = hud.laneInfo[lane];
                const myW = info ? (myTeam === 'P1' ? info.p1Weight : info.p2Weight) : 0;
                const enemyW = info ? (myTeam === 'P1' ? info.p2Weight : info.p1Weight) : 0;
                const totalW = myW + enemyW;
                const mySharePct = totalW > 0 ? Math.round((myW / totalW) * 100) : 50;
                const danger = info ? (myTeam === 'P1' ? info.p1Danger : info.p2Danger) : false;
                const hasPickup = Boolean(info?.hasPickup);
                const isGolden =
                  hud.activeEvent?.kind === 'golden_lane' && hud.activeEvent.lane === lane;

                return (
                  <button
                    key={lane}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleDeploy(myTeam, lane);
                    }}
                    className={`relative overflow-hidden min-h-[48px] rounded-xl font-display font-bold text-lg transition-all active:translate-y-0.5 active:border-b-2 flex flex-col items-center justify-center border-b-4 cursor-pointer ${
                      ready
                        ? laneButtonStyle
                        : 'bg-[#e6d7b4] text-[#7a643e] border-[#cbb78c]'
                    } ${
                      isGolden
                        ? 'ring-2 ring-yellow-400'
                        : danger
                          ? 'ring-2 ring-rose-500'
                          : ''
                    }`}
                  >
                    {/* Live per-lane tug-of-war balance bar at top edge */}
                    {totalW > 0 && (
                      <div className="absolute top-0 left-0 right-0 h-1.5 flex bg-black/25 pointer-events-none">
                        <span
                          className={myTeam === 'P1' ? 'bg-sky-300' : 'bg-rose-300'}
                          style={{ width: `${mySharePct}%` }}
                        />
                        <span
                          className={myTeam === 'P1' ? 'bg-rose-500' : 'bg-blue-500'}
                          style={{ width: `${100 - mySharePct}%` }}
                        />
                      </div>
                    )}

                    {!ready && (
                      <span
                        className={`absolute bottom-0 left-0 top-0 pointer-events-none ${
                          myTeam === 'P1' ? 'bg-blue-500/25' : 'bg-rose-500/25'
                        }`}
                        style={{ width: `${Math.round(myReadyRatio * 100)}%` }}
                      />
                    )}

                    {isGolden && (
                      <span className="absolute top-1 right-1 px-1 rounded bg-yellow-300 text-slate-950 font-mono text-[8px] font-bold leading-tight z-10">
                        2×
                      </span>
                    )}

                    {danger && (
                      <AlertTriangle className="absolute top-1 left-1 w-3 h-3 text-amber-300 drop-shadow-xs z-10" />
                    )}

                    {hasPickup && !isGolden && (
                      <Gift className="absolute top-1 right-1 w-3 h-3 text-emerald-200 drop-shadow-xs z-10" />
                    )}

                    <span className="relative z-10 drop-shadow-xs leading-none mt-0.5">
                      {lane + 1}
                    </span>
                    {totalW > 0 && (
                      <span className="relative z-10 font-mono text-[9px] font-bold tabular-nums leading-none mt-0.5 opacity-90">
                        {myW}:{enemyW}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Desktop Right Dashboard */}
        <aside className="hidden lg:flex lg:col-span-5 flex-col gap-3 min-h-0">
          <div className="bg-gradient-to-b from-[#fffdf7] to-[#fef8e6] rounded-3xl border-4 border-[#854d0e] p-3.5 shadow-2xl flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white border-b-2 border-emerald-800 flex items-center justify-center">
                  <Swords className="w-4 h-4" />
                </div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Battle Command
                </h2>
              </div>
              <div className="flex items-center gap-1 text-[11px] font-bold text-[#6b4423] tabular-nums">
                <span>{hud.activeSheepCount} sheep</span>
                <span aria-hidden="true">·</span>
                <span>
                  {mode === 'ONLINE'
                    ? `Room ${onlineRoomCode ?? ''}`
                    : mode === 'VS_AI'
                      ? activeCampaignStage
                        ? `Stage ${activeCampaignStage.stageNumber}: ${activeCampaignStage.bossName}`
                        : difficulty
                      : '2P Split'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="bg-gradient-to-b from-blue-50 to-blue-100/70 rounded-xl p-2.5 border border-blue-200">
                <div className="text-[11px] font-bold text-blue-700 truncate">
                  {myTeam === 'P1' ? myLabel : enemyLabel}
                </div>
                <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                  {hud.p1Hp} HP
                </div>
                <div className="text-[10px] text-slate-600 mt-0.5 tabular-nums truncate">
                  {hud.p1Spawned} sheep · {hud.p1Pickups} crates
                </div>
              </div>
              <div className="bg-gradient-to-b from-rose-50 to-rose-100/70 rounded-xl p-2.5 border border-rose-200">
                <div className="text-[11px] font-bold text-rose-700 truncate">
                  {myTeam === 'P2' ? myLabel : enemyLabel}
                </div>
                <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                  {hud.p2Hp} HP
                </div>
                <div className="text-[10px] text-slate-600 mt-0.5 tabular-nums truncate">
                  {hud.p2Spawned} sheep · {hud.p2Pickups} crates
                </div>
              </div>
              <div className="bg-gradient-to-b from-indigo-50 to-indigo-100/70 rounded-xl p-2.5 border border-indigo-200 flex flex-col justify-between">
                <div className="text-[11px] font-bold text-indigo-700 truncate">
                  {hud.finalRush ? 'Mana (1.6×)' : 'Mana'}
                </div>
                <div className="font-mono text-lg font-bold text-indigo-950 tabular-nums">
                  {Math.floor(myMana)}/{myMaxMana}
                </div>
                <div className="h-2 w-full bg-indigo-200 rounded-full overflow-hidden mt-1">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-100"
                    style={{ width: `${Math.round((myMana / myMaxMana) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {(hud.castBanner || hasTimedOverlay) && (
              <div className="bg-slate-900 text-white rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <PowerGlyph
                    kind={
                      hud.castBanner?.kind ??
                      (hud.p1FrozenLeft > 0 || hud.p2FrozenLeft > 0 ? 'freeze' : 'fury')
                    }
                    className="w-4 h-4 text-amber-300 shrink-0"
                  />
                  <span className="font-bold truncate">
                    {hud.castBanner
                      ? `${hud.castBanner.headline} ${hud.castBanner.detail}`
                      : 'Active Spell Effect'}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px] font-bold tabular-nums shrink-0">
                  {hud.p1FrozenLeft > 0 && (
                    <span className="text-cyan-300">P1 Ice {hud.p1FrozenLeft.toFixed(1)}s</span>
                  )}
                  {hud.p2FrozenLeft > 0 && (
                    <span className="text-cyan-300">P2 Ice {hud.p2FrozenLeft.toFixed(1)}s</span>
                  )}
                  {hud.p1FuryLeft > 0 && (
                    <span className="text-amber-300">P1 Fury {hud.p1FuryLeft.toFixed(1)}s</span>
                  )}
                  {hud.p2FuryLeft > 0 && (
                    <span className="text-amber-300">P2 Fury {hud.p2FuryLeft.toFixed(1)}s</span>
                  )}
                </div>
              </div>
            )}

            {/* Desktop Stampede Ultimate Gauge & Launch Button */}
            {(() => {
              const pct = Math.min(100, Math.max(0, Math.round((myStampede / STAMPEDE_MAX_CHARGE) * 100)));
              const ready = myStampede >= STAMPEDE_MAX_CHARGE;
              return (
                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => handleTriggerStampede(myTeam)}
                  className={`relative overflow-hidden w-full min-h-[44px] px-3.5 py-2 rounded-2xl border-b-3 font-display font-bold text-sm flex items-center justify-between gap-2 transition-all ${
                    ready
                      ? 'bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-400 hover:from-yellow-200 border-amber-700 text-slate-950 shadow-md active:translate-y-0.5 cursor-pointer'
                      : 'bg-[#efe0bc] border-[#cbb78c] text-[#6b4423] cursor-not-allowed'
                  }`}
                >
                  {!ready && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-400/45 to-yellow-300/40 pointer-events-none transition-all duration-150"
                      style={{ width: `${pct}%` }}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2 whitespace-nowrap">
                    <Crown className="w-4 h-4 shrink-0" />
                    <span>
                      {ready
                        ? 'UNLEASH STAMPEDE! (3× Fury Wave · E)'
                        : 'Stampede Ultimate (Press E)'}
                    </span>
                  </span>
                  <span className="relative z-10 font-mono text-xs font-bold tabular-nums shrink-0">
                    {ready ? 'READY!' : `${pct}%`}
                  </span>
                </button>
              );
            })()}

            {mode === 'ONLINE' ? (
              <div className="flex items-center gap-1.5">
                {EMOTE_LIST.map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => handleSendEmote(em.id)}
                    className="flex-1 min-h-[38px] px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 border-b-2 border-emerald-900 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    {em.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => startNewMatch(mode, difficulty, activeCampaignStage)}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-3 border-amber-600 active:translate-y-0.5 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Restart Match</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playClick();
                    setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
                  }}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border-b-3 border-slate-950 active:translate-y-0.5 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  {gameState === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  <span>{gameState === 'PAUSED' ? 'Resume' : 'Pause'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="bg-gradient-to-b from-[#fffdf7] to-[#fef8e6] rounded-3xl border-4 border-[#854d0e] p-4 shadow-2xl flex-1 min-h-0 flex flex-col justify-between overflow-y-auto gap-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Magic Powers · 1× Each (Z–B)
                </h3>
                <span className="text-xs font-semibold text-[#6b4423] tabular-nums">
                  {Math.max(0, POWER_ORDER.length - myUsedPowers.length)}/5 left · Q swaps
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {POWER_ORDER.map((kind, idx) => {
                  const power = POWER_CATALOG[kind];
                  const hotkey = ['Z', 'X', 'C', 'V', 'B'][idx];
                  const used = myUsedPowers.includes(kind);
                  const activeLeft =
                    kind === 'freeze'
                      ? myFreezeActiveLeft
                      : kind === 'fury'
                        ? myFuryActiveLeft
                        : 0;
                  const isRunning = used && activeLeft > 0.05;
                  const canCast = !used && myMana >= power.cost;
                  return (
                    <button
                      key={kind}
                      type="button"
                      disabled={!canCast}
                      onClick={() => handleCastPower(myTeam, kind)}
                      className={`text-left p-2 rounded-2xl border-2 transition-all flex items-center justify-between gap-2.5 ${
                        isRunning
                          ? kind === 'freeze'
                            ? 'bg-cyan-50 border-cyan-400 shadow-sm cursor-default'
                            : 'bg-amber-50 border-amber-400 shadow-sm cursor-default'
                          : used
                            ? 'bg-[#efe6cf]/60 border-[#e2d4b0] opacity-55 cursor-not-allowed'
                            : canCast
                              ? 'bg-white border-[#dec89c] hover:border-amber-500 shadow-sm active:scale-[0.98] cursor-pointer'
                              : 'bg-[#f4ebd4]/75 border-[#e6d7b4] opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl border-b-2 flex items-center justify-center shrink-0 ${
                            isRunning
                              ? POWER_STYLES[kind].active
                              : used
                                ? 'bg-emerald-100 border-emerald-300 text-emerald-700'
                                : canCast
                                  ? POWER_STYLES[kind].active
                                  : 'bg-[#dfd1ae] border-[#cbb78c] text-[#7a643e]'
                          }`}
                        >
                          {used && !isRunning ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <PowerGlyph kind={kind} className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-bold leading-tight ${
                              used && !isRunning
                                ? 'text-slate-500 line-through'
                                : 'text-slate-900'
                            }`}
                          >
                            {power.name} ({hotkey})
                          </div>
                          <p className="text-xs text-slate-600 leading-snug">
                            {power.description}
                          </p>
                        </div>
                      </div>
                      {isRunning ? (
                        <span
                          className={`font-mono text-xs font-bold tabular-nums shrink-0 px-2 py-0.5 rounded-lg ${
                            kind === 'freeze'
                              ? 'bg-cyan-600 text-white'
                              : 'bg-amber-500 text-slate-950'
                          }`}
                        >
                          {activeLeft.toFixed(1)}s
                        </span>
                      ) : used ? (
                        <span className="font-mono text-[11px] font-bold uppercase text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-lg shrink-0">
                          Used
                        </span>
                      ) : (
                        <span className="font-mono text-xs font-bold text-indigo-700 tabular-nums shrink-0">
                          {power.cost} Mana
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-[#e8d7b2]">
              <h3 className="font-display text-sm font-bold text-slate-900 mb-1.5">
                Flock Roster (7)
              </h3>
              <div className="grid grid-cols-7 gap-1">
                {Object.values(SHEEP_CATALOG).map((unit) => (
                  <div
                    key={unit.kind}
                    title={`${unit.name}: Wt ${unit.weight}, Dmg ${unit.damage} — ${unit.trait}`}
                    className="bg-[#f4ebd4] border border-[#dec89c] rounded-xl p-1 flex flex-col items-center text-center"
                  >
                    <SheepPreview kind={unit.kind} team={myTeam} size={28} />
                    <div className="text-[10px] font-bold text-slate-900 mt-0.5 leading-tight truncate w-full">
                      {unit.name.split(' ').pop()}
                    </div>
                    <div className="text-[10px] font-mono text-blue-700 font-bold tabular-nums">
                      Wt {unit.weight}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Pause Modal (Local Modes Only) */}
      {gameState === 'PAUSED' && mode !== 'ONLINE' && (
        <div className="fixed inset-0 z-40 bg-black/65 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#fffdf7] rounded-3xl p-6 shadow-2xl border-4 border-[#854d0e] text-center">
            <h2 className="font-display text-2xl font-bold text-slate-900">Battle Paused</h2>
            <p className="text-sm font-semibold text-[#5c3d1e] mt-1 tabular-nums">
              Blue {hud.p1Hp} HP · Red {hud.p2Hp} HP
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playClick();
                  setGameState('PLAYING');
                }}
                className="min-h-[48px] w-full rounded-xl bg-gradient-to-b from-[#22c55e] to-[#16a34a] border-b-4 border-[#14532d] text-white font-display font-bold text-base cursor-pointer"
              >
                Resume Battle
              </button>
              <button
                type="button"
                onClick={() => startNewMatch(mode, difficulty, activeCampaignStage)}
                className="min-h-[48px] w-full rounded-xl bg-amber-400 hover:bg-amber-300 border-b-3 border-amber-600 text-slate-950 font-bold text-sm cursor-pointer"
              >
                Restart Match
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playClick();
                  setGameState('TITLE_MENU');
                }}
                className="min-h-[44px] w-full rounded-xl text-[#5c3d1e] hover:text-slate-900 font-bold text-sm cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory / Defeat Modal */}
      {gameState === 'GAME_OVER' && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#fffdf7] rounded-3xl p-6 sm:p-7 shadow-2xl border-4 border-[#854d0e] text-center">
            <div className="flex justify-center mb-3">
              <SheepPreview
                kind={hud.winner === myTeam ? 'king' : 'knight'}
                team={hud.winner === 'P2' ? 'P2' : 'P1'}
                size={84}
              />
            </div>

            <h2 className="font-display text-3xl font-bold text-slate-900">
              {hud.winner === 'DRAW'
                ? 'Meadow Draw!'
                : mode === 'LOCAL_2P'
                  ? hud.winner === 'P1'
                    ? 'Blue Flock Wins!'
                    : 'Red Flock Wins!'
                  : hud.winner === myTeam
                    ? 'Victory!'
                    : 'Defeat!'}
            </h2>
            <p className="text-sm text-[#5c3d1e] mt-1">
              {hud.winner === 'DRAW'
                ? 'Both barns stood strong until the final whistle.'
                : hud.winner === myTeam
                  ? 'Your flock bulldozed the lanes and broke the rival barn!'
                  : 'The rival flock pushed through your defenses.'}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 text-left bg-[#f4ebd4] border border-[#dec89c] rounded-2xl p-3.5 tabular-nums">
              <div>
                <div className="text-xs font-bold text-blue-700">
                  {myTeam === 'P1' ? myLabel : enemyLabel}
                </div>
                <div className="font-mono text-xl font-bold text-slate-900">{hud.p1Hp} HP</div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {hud.p1Spawned} sheep · {hud.p1Powers} spells
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-rose-700">
                  {myTeam === 'P2' ? myLabel : enemyLabel}
                </div>
                <div className="font-mono text-xl font-bold text-slate-900">{hud.p2Hp} HP</div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {hud.p2Spawned} sheep · {hud.p2Powers} spells
                </div>
              </div>
            </div>

            {lastMatchReward && (
              <div className="mt-3 rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-left space-y-2 tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-display text-lg font-bold text-amber-800">
                    <Coins className="w-5 h-5 text-amber-500" />
                    <span>+{lastMatchReward.totalCoins} Wool Coins</span>
                  </span>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="text-emerald-700">+{lastMatchReward.xpGained} XP</span>
                    {lastMatchReward.trophyDelta !== 0 && (
                      <span
                        className={
                          lastMatchReward.trophyDelta > 0 ? 'text-amber-700' : 'text-rose-700'
                        }
                      >
                        <Trophy className="w-3.5 h-3.5 inline mr-0.5" />
                        {lastMatchReward.trophyDelta > 0
                          ? `+${lastMatchReward.trophyDelta}`
                          : lastMatchReward.trophyDelta}
                      </span>
                    )}
                  </div>
                </div>

                {lastMatchReward.starsEarned > 0 && (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#78350f]">
                    <span>Boss Cleared:</span>
                    <span className="inline-flex items-center gap-0.5">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`w-4 h-4 ${
                            n <= lastMatchReward.starsEarned
                              ? 'fill-amber-400 text-amber-600'
                              : 'text-[#cbb78c]'
                          }`}
                        />
                      ))}
                    </span>
                    {lastMatchReward.bossBounty > 0 && (
                      <span>· +{lastMatchReward.bossBounty} Boss Bounty</span>
                    )}
                  </div>
                )}

                {lastMatchReward.leveledUp && (
                  <div className="text-xs font-bold text-emerald-800">
                    Level Up! You reached Shepherd Level {lastMatchReward.newLevel} (+50 Bonus Coins)
                  </div>
                )}

                <button
                  type="button"
                  disabled={lastMatchReward.doubled}
                  onClick={handleWatchDoubleMatchCoinsAd}
                  className={`w-full min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    lastMatchReward.doubled
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default'
                      : 'bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 border-b-3 border-amber-700 text-slate-950'
                  }`}
                >
                  <Gift className="w-4 h-4 shrink-0" />
                  <span>
                    {lastMatchReward.doubled
                      ? '2× Match Coins Claimed!'
                      : `Watch Ad for 2× Coins (+${lastMatchReward.totalCoins} Extra)`}
                  </span>
                </button>
              </div>
            )}

            {mode === 'ONLINE' && rematchVotes.length > 0 && (
              <div className="mt-3 text-xs font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 rounded-xl py-1.5 px-3">
                {rematchVotes.includes(myTeam)
                  ? 'Rematch requested — waiting for rival...'
                  : `${enemyLabel} wants a rematch!`}
              </div>
            )}

            <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
              {mode === 'ONLINE' ? (
                <>
                  <button
                    type="button"
                    disabled={rematchVotes.includes(myTeam)}
                    onClick={() => {
                      gameAudio.playClick();
                      socketRef.current?.send({ type: 'request_rematch' });
                    }}
                    className="flex-1 min-h-[48px] rounded-xl bg-gradient-to-b from-[#22c55e] to-[#16a34a] disabled:opacity-60 border-b-4 border-[#14532d] text-white font-display font-bold text-base shadow-md cursor-pointer"
                  >
                    {rematchVotes.includes(myTeam) ? 'Waiting...' : 'Rematch'}
                  </button>
                  <button
                    type="button"
                    onClick={leaveOnlineMatch}
                    className="flex-1 min-h-[48px] rounded-xl bg-amber-400 hover:bg-amber-300 border-b-3 border-amber-600 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    Leave Room
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handlePlayAgainWithAd}
                    className="flex-1 min-h-[48px] rounded-xl bg-gradient-to-b from-[#22c55e] to-[#16a34a] border-b-4 border-[#14532d] text-white font-display font-bold text-base shadow-md cursor-pointer"
                  >
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playClick();
                      setGameState('TITLE_MENU');
                    }}
                    className="flex-1 min-h-[48px] rounded-xl bg-amber-400 hover:bg-amber-300 border-b-3 border-amber-600 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    Main Menu
                  </button>
                </>
              )}
            </div>
            {mode === 'VS_AI' && (
              <button
                type="button"
                disabled={soloManaBoostReady}
                onClick={handleWatchStarterManaAd}
                className={`mt-2.5 w-full min-h-[40px] rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  soloManaBoostReady
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white border-b-2 border-indigo-900'
                }`}
              >
                {soloManaBoostReady
                  ? '+2 Starting Mana Boost Active for Next Battle'
                  : 'Watch Ad for +2 Starting Mana Next Round'}
              </button>
            )}
          </div>
        </div>
      )}
      {renderGlobalOverlays()}
    </div>
  );
}
