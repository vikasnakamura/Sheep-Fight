import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Coins,
  Crown,
  Droplet,
  Flame,
  Gift,
  MessageCircle,
  PanelLeft,
  PanelRight,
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
  X,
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

type PowerRole = 'CONTROL' | 'OFFENSE' | 'BUFF';

const POWER_STYLES: Record<
  PowerKind,
  {
    role: PowerRole;
    roleLabel: string;
    roleBadgeClass: string;
    shortTip: string;
    active: string;
    bannerBorder: string;
    glowColor: string;
  }
> = {
  // Crowd Control = Sky / Blue
  freeze: {
    role: 'CONTROL',
    roleLabel: 'Control',
    roleBadgeClass: 'bg-sky-500/25 text-sky-200 border-sky-400/50',
    shortTip: 'Freezes enemy sheep for 5s and cuts their push in half. Shield Knights resist it.',
    active: 'bg-gradient-to-b from-sky-400 to-blue-600 hover:from-sky-300 border-blue-900 text-white',
    bannerBorder: 'border-sky-400',
    glowColor: 'rgba(56, 189, 248, 0.58)',
  },
  gust: {
    role: 'CONTROL',
    roleLabel: 'Control',
    roleBadgeClass: 'bg-sky-500/25 text-sky-200 border-sky-400/50',
    shortTip: 'Sweeps wind across all 5 lanes, knocking every enemy sheep back toward their barn.',
    active: 'bg-gradient-to-b from-sky-500 to-blue-700 hover:from-sky-400 border-blue-950 text-white',
    bannerBorder: 'border-sky-300',
    glowColor: 'rgba(14, 165, 233, 0.55)',
  },
  // Offense / Removal = Crimson / Orange
  bomb: {
    role: 'OFFENSE',
    roleLabel: 'Damage',
    roleBadgeClass: 'bg-rose-500/25 text-rose-200 border-rose-400/50',
    shortTip: 'Blasts the densest enemy sheep cluster, instantly clearing up to 5 nearby enemies.',
    active: 'bg-gradient-to-b from-orange-500 to-red-600 hover:from-orange-400 border-red-900 text-white',
    bannerBorder: 'border-orange-400',
    glowColor: 'rgba(249, 115, 22, 0.6)',
  },
  vanish: {
    role: 'OFFENSE',
    roleLabel: 'Removal',
    roleBadgeClass: 'bg-rose-500/25 text-rose-200 border-rose-400/50',
    shortTip: 'Instantly removes up to 4 of the heaviest enemy sheep currently on the meadow.',
    active: 'bg-gradient-to-b from-rose-500 to-red-700 hover:from-rose-400 border-red-950 text-white',
    bannerBorder: 'border-rose-400',
    glowColor: 'rgba(244, 63, 94, 0.58)',
  },
  // Buff / Support = Emerald / Green
  fury: {
    role: 'BUFF',
    roleLabel: 'Buff + Heal',
    roleBadgeClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
    shortTip: 'Boosts all your sheep (+1 Weight & speed) for 5s and restores +10 Barn HP.',
    active: 'bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 border-emerald-900 text-white',
    bannerBorder: 'border-emerald-400',
    glowColor: 'rgba(16, 185, 129, 0.58)',
  },
};

interface AbilityTooltipInfo {
  title: string;
  roleLabel: string;
  roleBadgeClass: string;
  cost: number | null;
  manaGap: number;
  description: string;
  used: boolean;
}

interface SidePowerRailProps {
  side: 'left' | 'right';
  label: string;
  accent: 'wood' | 'red';
  team: Team;
  queue: [SheepKind, SheepKind];
  readyRatio: number;
  swapLeft: number;
  mana: number;
  maxMana: number;
  usedPowers: PowerKind[];
  freezeActiveLeft: number;
  furyActiveLeft: number;
  stampedeCharge: number;
  onSwap: () => void;
  onCast: (kind: PowerKind) => void;
  onStampede: () => void;
  onInspectAbility?: (info: AbilityTooltipInfo | null) => void;
}

function SidePowerRail({
  side,
  label,
  accent,
  team,
  queue,
  readyRatio,
  swapLeft,
  mana,
  maxMana,
  usedPowers,
  freezeActiveLeft,
  furyActiveLeft,
  stampedeCharge,
  onSwap,
  onCast,
  onStampede,
  onInspectAbility,
}: SidePowerRailProps) {
  const holdTimerRef = useRef<number | null>(null);
  const autoHideTimerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const clearAutoHide = useCallback(() => {
    if (autoHideTimerRef.current !== null) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearHold();
      clearAutoHide();
    };
  }, [clearHold, clearAutoHide]);

  const handleAbilityPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    info: AbilityTooltipInfo,
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    clearHold();
    clearAutoHide();
    longPressedRef.current = false;
    activePointerIdRef.current = e.pointerId;
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }
    holdTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      onInspectAbility?.(info);
    }, 320);
  };

  const handleAbilityPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !pressStartRef.current) return;
    const dist = Math.hypot(
      e.clientX - pressStartRef.current.x,
      e.clientY - pressStartRef.current.y,
    );
    if (dist > 28) {
      clearHold();
    }
  };

  const handleAbilityPointerUp = (
    e: React.PointerEvent<HTMLButtonElement>,
    info: AbilityTooltipInfo,
    action: () => void,
    canAct: boolean,
  ) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    clearHold();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    const start = pressStartRef.current;
    activePointerIdRef.current = null;
    pressStartRef.current = null;

    if (longPressedRef.current) {
      longPressedRef.current = false;
      onInspectAbility?.(null);
      return;
    }

    const drift = start ? Math.hypot(e.clientX - start.x, e.clientY - start.y) : 0;
    if (drift > 36) return;

    if (canAct) {
      onInspectAbility?.(null);
      action();
    } else {
      // Quick tap on a locked/unaffordable ability briefly previews its tooltip
      onInspectAbility?.(info);
      clearAutoHide();
      autoHideTimerRef.current = window.setTimeout(() => {
        autoHideTimerRef.current = null;
        onInspectAbility?.(null);
      }, 2200);
    }
  };

  const handleAbilityPointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointerIdRef.current === e.pointerId) {
      activePointerIdRef.current = null;
      pressStartRef.current = null;
    }
    clearHold();
    longPressedRef.current = false;
    onInspectAbility?.(null);
  };

  const currentCfg = SHEEP_CATALOG[queue[0]];
  const ready = readyRatio >= 0.999;
  const manaFloor = Math.floor(mana);
  const manaPct = Math.min(100, Math.max(0, Math.round((mana / maxMana) * 100)));
  const railSurface =
    accent === 'red'
      ? 'bg-gradient-to-b from-[#5c1212] to-[#3a0a0a] border-[#2a0606]'
      : 'bg-gradient-to-b from-[#5c3314] to-[#3d1f0a] border-[#2a1205]';
  const borderEdge = side === 'left' ? 'border-r-2' : 'border-l-2';

  return (
    <div
      aria-label={`${label} controls and powers`}
      onContextMenu={(e) => e.preventDefault()}
      className={`w-[58px] sm:w-[66px] shrink-0 ${railSurface} ${borderEdge} flex flex-col p-1 gap-1 select-none touch-none`}
    >
      {/* Active Sheep Queue + Tap-to-Swap */}
      <div className="shrink-0 rounded-xl bg-[#fff8e7] border border-[#c4a265] p-1 flex flex-col items-center gap-0.5 shadow-inner relative overflow-hidden">
        <div
          className="relative w-full flex flex-col items-center leading-none"
          title={`${currentCfg.name} — Weight ${currentCfg.weight}, Damage ${currentCfg.damage}. Tap any lane on the field to send!`}
        >
          <SheepPreview kind={queue[0]} team={team} size={26} />
          <span
            className={`font-mono text-[8.5px] font-bold tabular-nums mt-0.5 whitespace-nowrap ${
              team === 'P1' ? 'text-blue-700' : 'text-rose-700'
            }`}
          >
            WT {currentCfg.weight}
          </span>
        </div>

        {/* Spawn readiness bar */}
        <div className="h-1.5 w-full bg-[#e3d1a8] rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-75 ${
              ready
                ? team === 'P1'
                  ? 'bg-sky-500'
                  : 'bg-rose-500'
                : 'bg-amber-500/80'
            }`}
            style={{ width: `${Math.round(readyRatio * 100)}%` }}
          />
        </div>

        {/* Next Sheep Swap button */}
        <button
          type="button"
          disabled={swapLeft > 0.01}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            e.preventDefault();
            if (swapLeft <= 0.01) onSwap();
          }}
          onContextMenu={(e) => e.preventDefault()}
          title="Tap to swap next sheep (or press Q)"
          className={`w-full py-0.5 px-0.5 rounded-lg border flex items-center justify-center gap-0.5 transition-all touch-none ${
            swapLeft <= 0.01
              ? 'bg-[#efe0bc] hover:bg-[#e5d2a7] border-[#b89b62] active:scale-95 cursor-pointer'
              : 'bg-[#e6d7b4]/80 border-[#d6be8a] opacity-75 cursor-not-allowed'
          }`}
        >
          <SheepPreview kind={queue[1]} team={team} size={16} />
          {swapLeft <= 0.01 ? (
            <ArrowLeftRight className="w-2.5 h-2.5 text-[#78350f] shrink-0" />
          ) : (
            <span className="font-mono text-[8.5px] font-bold text-[#78350f] tabular-nums">
              {Math.ceil(swapLeft)}s
            </span>
          )}
        </button>
      </div>

      {/* Clear Mana Meter with Droplet Icon */}
      <div
        className="shrink-0 rounded-lg bg-slate-950/75 border border-sky-400/35 px-1 py-1"
        title="Mana regenerates over time. Spend Mana to cast 1-use powers."
      >
        <div className="flex items-center justify-center gap-0.5 text-[10px] font-bold leading-none mb-1">
          <Droplet className="w-3 h-3 text-sky-400 fill-sky-400 shrink-0" />
          <span className="font-mono text-white tabular-nums">
            {manaFloor}/{maxMana}
          </span>
        </div>
        <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-sky-400 to-indigo-400 transition-all duration-100"
            style={{ width: `${manaPct}%` }}
          />
        </div>
      </div>

      {/* Semantic Role-Coded Powers (Hold for Tooltip, Tap to Cast) */}
      <div className="flex-1 min-h-0 flex flex-col gap-1">
        {POWER_ORDER.map((kind) => {
          const cfg = POWER_CATALOG[kind];
          const style = POWER_STYLES[kind];
          const used = usedPowers.includes(kind);
          const activeLeft =
            kind === 'freeze'
              ? freezeActiveLeft
              : kind === 'fury'
                ? furyActiveLeft
                : 0;
          const isRunning = used && activeLeft > 0.05;
          const canCast = !used && mana >= cfg.cost;
          const manaGap = Math.max(0, Math.ceil(cfg.cost - mana));
          const chargePct = Math.min(100, Math.max(0, Math.round((mana / cfg.cost) * 100)));
          const activeDuration = kind === 'freeze' ? FREEZE_DURATION_SEC : FURY_DURATION_SEC;

          const tooltipInfo: AbilityTooltipInfo = {
            title: cfg.name,
            roleLabel: style.roleLabel,
            roleBadgeClass: style.roleBadgeClass,
            cost: cfg.cost,
            manaGap,
            description: style.shortTip,
            used,
          };

          return (
            <button
              key={kind}
              type="button"
              onPointerDown={(e) => handleAbilityPointerDown(e, tooltipInfo)}
              onPointerMove={handleAbilityPointerMove}
              onPointerUp={(e) =>
                handleAbilityPointerUp(e, tooltipInfo, () => onCast(kind), canCast)
              }
              onPointerCancel={handleAbilityPointerCancel}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') {
                  clearAutoHide();
                  onInspectAbility?.(tooltipInfo);
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === 'mouse') {
                  onInspectAbility?.(null);
                }
              }}
              onContextMenu={(e) => e.preventDefault()}
              aria-label={`${cfg.name} (${style.roleLabel}, costs ${cfg.cost} mana)`}
              className={`relative overflow-hidden flex-1 min-h-[38px] rounded-xl border-b-3 px-0.5 py-0.5 flex flex-col items-center justify-center gap-0.5 transition-all touch-none ${
                isRunning
                  ? kind === 'freeze'
                    ? 'bg-sky-950 border-sky-400 text-sky-100 ring-2 ring-sky-300 cursor-default'
                    : 'bg-emerald-950 border-emerald-400 text-emerald-100 ring-2 ring-emerald-300 cursor-default'
                  : used
                    ? 'bg-black/45 border-black/60 text-white/30 opacity-45 cursor-not-allowed'
                    : canCast
                      ? `${style.active} ring-1 ring-white/55 active:translate-y-0.5 active:border-b-1 shadow-md cursor-pointer`
                      : 'bg-slate-900/85 border-slate-950 text-slate-400 opacity-60 cursor-not-allowed'
              }`}
            >
              {/* Subtle vertical fill showing mana progress toward locked cost */}
              {!used && !canCast && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 bg-sky-500/20 pointer-events-none transition-all duration-100"
                  style={{ height: `${chargePct}%` }}
                />
              )}

              {isRunning && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 right-0 pointer-events-none transition-all duration-75 ${
                    kind === 'freeze' ? 'bg-sky-400/35' : 'bg-emerald-400/35'
                  }`}
                  style={{
                    height: `${Math.min(100, Math.round((activeLeft / activeDuration) * 100))}%`,
                  }}
                />
              )}

              <div className="relative z-10 flex flex-col items-center justify-center gap-0.5 leading-none">
                {isRunning ? (
                  <>
                    <PowerGlyph kind={kind} className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[9px] font-bold whitespace-nowrap">{cfg.name}</span>
                    <span className="font-mono text-[9.5px] font-bold tabular-nums whitespace-nowrap">
                      {activeLeft.toFixed(1)}s
                    </span>
                  </>
                ) : used ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400/75 shrink-0" />
                    <span className="text-[8.5px] font-bold line-through whitespace-nowrap">
                      {cfg.name}
                    </span>
                    <span className="text-[7.5px] font-mono font-bold uppercase text-emerald-300/65 whitespace-nowrap">
                      Used
                    </span>
                  </>
                ) : canCast ? (
                  <>
                    <PowerGlyph kind={kind} className="w-3.5 h-3.5 shrink-0 drop-shadow-xs" />
                    <span className="text-[9.5px] font-bold whitespace-nowrap">{cfg.name}</span>
                    <span className="inline-flex items-center gap-0.5 font-mono text-[9px] font-bold tabular-nums bg-black/25 px-1 py-0.5 rounded-md">
                      <Droplet className="w-2.5 h-2.5 text-sky-200 fill-sky-200 shrink-0" />
                      {cfg.cost}
                    </span>
                  </>
                ) : (
                  <>
                    <PowerGlyph kind={kind} className="w-3 h-3 shrink-0 opacity-65" />
                    <span className="text-[9px] font-bold whitespace-nowrap opacity-75">
                      {cfg.name}
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-mono text-[8.5px] font-bold tabular-nums text-amber-300/95 bg-black/50 px-1 py-0.5 rounded-md whitespace-nowrap">
                      +{manaGap}
                      <Droplet className="w-2 h-2 text-sky-400 fill-sky-400 shrink-0" />
                    </span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Standout Stampede Ultimate Meter & Glowing Launch Button */}
      {(() => {
        const pct = Math.min(100, Math.max(0, Math.round((stampedeCharge / STAMPEDE_MAX_CHARGE) * 100)));
        const readyStampede = stampedeCharge >= STAMPEDE_MAX_CHARGE;
        const nearReady = !readyStampede && pct >= 70;

        const ultTooltip: AbilityTooltipInfo = {
          title: 'Stampede Ultimate',
          roleLabel: 'Ultimate',
          roleBadgeClass: 'bg-amber-400/25 text-amber-200 border-amber-300/60',
          cost: null,
          manaGap: 0,
          description:
            'Charges from clashes, crates & barn hits. At 100%, launches 3 Fury-boosted sheep across priority lanes!',
          used: false,
        };

        return (
          <button
            type="button"
            onPointerDown={(e) => handleAbilityPointerDown(e, ultTooltip)}
            onPointerMove={handleAbilityPointerMove}
            onPointerUp={(e) =>
              handleAbilityPointerUp(e, ultTooltip, onStampede, readyStampede)
            }
            onPointerCancel={handleAbilityPointerCancel}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') {
                clearAutoHide();
                onInspectAbility?.(ultTooltip);
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') {
                onInspectAbility?.(null);
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
            aria-label={`Stampede Ultimate (${readyStampede ? 'Ready' : `${pct}% charged`})`}
            className={`relative overflow-hidden shrink-0 min-h-[58px] rounded-xl border-b-4 px-0.5 py-1 flex flex-col items-center justify-center gap-0.5 transition-all touch-none ${
              readyStampede
                ? 'bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 border-amber-800 text-slate-950 shadow-[0_0_18px_rgba(250,204,21,0.85)] ring-2 ring-yellow-200 animate-pulse active:translate-y-0.5 cursor-pointer'
                : nearReady
                  ? 'bg-[#331a05] border-amber-700 text-amber-100 ring-2 ring-amber-400/75 shadow-[0_0_12px_rgba(245,158,11,0.45)] cursor-not-allowed'
                  : 'bg-[#221005] border-[#140802] text-amber-200/80 ring-1 ring-amber-500/35 cursor-not-allowed'
            }`}
          >
            {!readyStampede && (
              <span
                aria-hidden="true"
                className={`absolute bottom-0 left-0 right-0 pointer-events-none transition-all duration-150 ${
                  nearReady
                    ? 'bg-gradient-to-t from-amber-500/75 via-yellow-400/55 to-yellow-200/35'
                    : 'bg-gradient-to-t from-amber-500/50 to-yellow-400/25'
                }`}
                style={{ height: `${pct}%` }}
              />
            )}
            <div className="relative z-10 flex flex-col items-center justify-center leading-none gap-0.5">
              <span
                className={`text-[7px] font-mono font-extrabold uppercase tracking-wider px-1 rounded ${
                  readyStampede
                    ? 'bg-slate-950/20 text-slate-950'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                ULT
              </span>
              <Crown
                className={`w-4 h-4 shrink-0 ${
                  readyStampede ? 'text-slate-950' : nearReady ? 'text-yellow-300' : 'text-amber-400'
                }`}
              />
              <span className="text-[8.5px] font-display font-bold uppercase tracking-tight whitespace-nowrap">
                {readyStampede ? 'RUSH ×3' : 'Stampede'}
              </span>
              <span className="font-mono text-[9.5px] font-extrabold tabular-nums whitespace-nowrap">
                {readyStampede ? 'TAP!' : `${pct}%`}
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
  const [leftHanded, setLeftHanded] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem('wool_clash_left_handed') === '1';
    } catch {
      return false;
    }
  });
  const [inspectedAbility, setInspectedAbility] = useState<AbilityTooltipInfo | null>(null);
  const [showObjectiveBanner, setShowObjectiveBanner] = useState(false);
  const objectiveTimerRef = useRef<number | null>(null);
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
  const onlineCountdownRef = useRef<number | null>(onlineCountdown);
  onlineCountdownRef.current = onlineCountdown;
  const bufferedDeployRef = useRef<{ team: Team; lane: number; expiresAt: number } | null>(null);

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

  useEffect(() => {
    return () => {
      if (objectiveTimerRef.current) clearTimeout(objectiveTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (emoteTimerRef.current) clearTimeout(emoteTimerRef.current);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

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
            setShowObjectiveBanner(true);
            if (objectiveTimerRef.current) clearTimeout(objectiveTimerRef.current);
            objectiveTimerRef.current = window.setTimeout(() => setShowObjectiveBanner(false), 5500);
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
      bufferedDeployRef.current = null;
      lastAudioSeqRef.current = 0;
      resultRecordedRef.current = false;
      setInspectedAbility(null);
      setHud(snapshotFromSim(fresh));
      setGameState('PLAYING');
      setShowObjectiveBanner(true);
      if (objectiveTimerRef.current) clearTimeout(objectiveTimerRef.current);
      objectiveTimerRef.current = window.setTimeout(() => setShowObjectiveBanner(false), 5000);
    },
    [mode, difficulty, soloManaBoostReady],
  );

  const toggleHandedness = useCallback(() => {
    gameAudio.playClick();
    setLeftHanded((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('wool_clash_left_handed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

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

  const handleDeploy = useCallback(
    (team: Team, lane: number) => {
      if (gameStateRef.current !== 'PLAYING') return;
      setShowObjectiveBanner(false);
      setEmoteMenuOpen(false);
      if (modeRef.current === 'ONLINE') {
        if (onlineCountdownRef.current !== null) return;
        socketRef.current?.send({ type: 'spawn_sheep', lane });
        return;
      }
      const spawned = spawnSheep(simRef.current, team, lane);
      if (spawned) {
        bufferedDeployRef.current = null;
        drainAudioCues(simRef.current, 'P1');
        setHud(snapshotFromSim(simRef.current));
      } else {
        // Buffer taps made a split-second before spawn cooldown finishes so mobile tapping feels instant
        const rt = team === 'P1' ? simRef.current.p1 : simRef.current.p2;
        if (simRef.current.winner === null && rt.cooldown > 0 && rt.cooldown <= 0.22) {
          bufferedDeployRef.current = { team, lane, expiresAt: performance.now() + 240 };
        }
      }
    },
    [drainAudioCues],
  );

  const handleCastPower = useCallback(
    (team: Team, kind: PowerKind) => {
      if (gameStateRef.current !== 'PLAYING') return;
      if (modeRef.current === 'ONLINE') {
        if (onlineCountdownRef.current !== null) return;
        socketRef.current?.send({ type: 'cast_power', kind });
        return;
      }
      const sim = simRef.current;
      const cast = castPower(sim, team, kind);
      if (cast) {
        drainAudioCues(sim, 'P1');
        setHud(snapshotFromSim(sim));
      } else if (sim.winner === null) {
        const caster = team === 'P1' ? sim.p1 : sim.p2;
        const cfg = POWER_CATALOG[kind];
        const needsEnemies =
          kind === 'freeze' || kind === 'bomb' || kind === 'vanish' || kind === 'gust';
        const enemyTeam: Team = team === 'P1' ? 'P2' : 'P1';
        const hasEnemies = sim.sheep.some((s) => s.team === enemyTeam);
        if (needsEnemies && !hasEnemies && !caster.usedPowers.includes(kind) && caster.mana >= cfg.cost) {
          gameAudio.playClick();
          showToast('Wait for enemy sheep on the field!');
        }
      }
    },
    [drainAudioCues, showToast],
  );

  const handleSwapQueue = useCallback(
    (team: Team) => {
      if (gameStateRef.current !== 'PLAYING') return;
      if (modeRef.current === 'ONLINE') {
        if (onlineCountdownRef.current !== null) return;
        socketRef.current?.send({ type: 'swap_queue' });
        return;
      }
      const swapped = swapSheepQueue(simRef.current, team);
      if (swapped) {
        drainAudioCues(simRef.current, 'P1');
        setHud(snapshotFromSim(simRef.current));
      }
    },
    [drainAudioCues],
  );

  const handleTriggerStampede = useCallback(
    (team: Team) => {
      if (gameStateRef.current !== 'PLAYING') return;
      if (modeRef.current === 'ONLINE') {
        if (onlineCountdownRef.current !== null) return;
        socketRef.current?.send({ type: 'trigger_stampede' });
        return;
      }
      const fired = triggerStampede(simRef.current, team);
      if (fired) {
        drainAudioCues(simRef.current, 'P1');
        setHud(snapshotFromSim(simRef.current));
      }
    },
    [drainAudioCues],
  );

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
      // Only show hover highlight on mouse devices so mobile taps never leave a stuck highlight
      if (e.pointerType !== 'mouse') return;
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
    const onContextMenu = (e: Event) => {
      e.preventDefault();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      if (e.pointerType !== 'mouse') {
        hoveredLaneRef.current = null;
      }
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
    domEl.addEventListener('pointercancel', onPointerLeave);
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('contextmenu', onContextMenu);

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
          const tailwindMul = sim.activeEvent?.kind === 'tailwind' ? 1.38 : 1;
          for (const s of sim.sheep) {
            if (s.frozenTimer <= 0) {
              const furyMul = s.furyTimer > 0 ? 1.35 : 1;
              const turbo = sim.laneTurbo[s.lane];
              const turboMul = turbo && turbo.team === s.team && turbo.timer > 0 ? 1.38 : 1;
              const speedMul = furyMul * tailwindMul * turboMul;
              s.phase += dt * (s.baseSpeed * speedMul * 40);
              if (!s.clashing) {
                const dir = s.team === 'P1' ? -1 : 1;
                s.y = Math.max(0.055, Math.min(0.945, s.y + dir * s.baseSpeed * speedMul * dt));
              }
            }
          }
          stepParticlesAndCallouts(sim, dt);
        } else {
          stepSimulation(simRef.current, dt, now / 1000);

          // Flush buffered mobile lane tap the instant spawn cooldown hits zero
          const buffered = bufferedDeployRef.current;
          if (buffered) {
            if (now > buffered.expiresAt || simRef.current.winner !== null) {
              bufferedDeployRef.current = null;
            } else {
              const rt = buffered.team === 'P1' ? simRef.current.p1 : simRef.current.p2;
              if (rt.cooldown <= 0.001) {
                if (spawnSheep(simRef.current, buffered.team, buffered.lane)) {
                  bufferedDeployRef.current = null;
                  hudSyncAcc = 1;
                }
              }
            }
          }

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
      domEl.removeEventListener('pointercancel', onPointerLeave);
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('contextmenu', onContextMenu);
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
    if (rect.width <= 0 || rect.height <= 0) return null;
    const fenceMargin = Math.max(9, rect.width * 0.025);
    const fieldW = Math.max(1, rect.width - fenceMargin * 2);
    const rawLane = Math.floor(((clientX - rect.left - fenceMargin) / fieldW) * LANE_COUNT);
    const lane = Math.max(0, Math.min(LANE_COUNT - 1, rawLane));
    const rawY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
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
  const myLabel = mode === 'ONLINE' ? `${myInfo?.name ?? playerName}` : 'You';
  const enemyLabel =
    mode === 'ONLINE'
      ? `${enemyInfo?.name ?? 'Rival'}`
      : mode === 'VS_AI'
        ? activeCampaignStage
          ? activeCampaignStage.bossName
          : `AI · ${difficulty.charAt(0) + difficulty.slice(1).toLowerCase()}`
        : 'P2 Red';

  const myHpPct = Math.round((myHp / myMaxHp) * 100);
  const enemyHpPct = Math.round((enemyHp / enemyMaxHp) * 100);
  const flipRailLeft = mode !== 'LOCAL_2P' && leftHanded;

  const hasTimedOverlay =
    hud.p1FrozenLeft > 0 || hud.p2FrozenLeft > 0 || hud.p1FuryLeft > 0 || hud.p2FuryLeft > 0;

  return (
    <div className="h-dvh w-full flex flex-col lg:items-center lg:justify-center overflow-hidden touch-game-surface relative">
      <PastoralBackdrop />

      <div className="w-full h-full lg:h-[98dvh] lg:max-w-[1440px] mx-auto flex flex-col lg:grid lg:grid-cols-12 lg:gap-3 lg:p-2">
        {/* Tall Vertical 3D Meadow Arena (Expanded Full-Height Battlefield) */}
        <div className="flex-1 min-h-0 lg:col-span-8 w-full mx-auto flex flex-col bg-[#5c3314] lg:rounded-3xl lg:border-4 lg:border-[#854d0e] lg:shadow-2xl overflow-hidden relative">
          {/* Carved Oak Top HUD — Back on far left, Pause/Flip/Mute on far right, clear Barn HP bars in center */}
          <header className="shrink-0 bg-gradient-to-b from-[#6d3b14] to-[#4f290d] text-white px-2 py-1.5 flex items-center justify-between gap-2 border-b-2 border-[#381b07]">
            {/* Far Left: Back button isolated so it can't be tapped by mistake next to Pause */}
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
              aria-label="Exit to main menu"
              title="Back to Main Menu"
              className="shrink-0 min-h-[36px] min-w-[36px] rounded-xl bg-[#7c2d12] hover:bg-[#9a3412] border-b-2 border-[#431407] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            {/* Center: Uncramped Dual Barn HP Progress Bars + Match Clock */}
            <div className="flex-1 min-w-0 flex items-center gap-2">
              {/* Player Barn HP */}
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-1 text-[11px] font-bold leading-none mb-1">
                  <span
                    className={`truncate ${myTeam === 'P1' ? 'text-sky-200' : 'text-rose-200'}`}
                  >
                    {myLabel}
                  </span>
                  <span className="font-mono text-[11px] font-extrabold tabular-nums text-white shrink-0">
                    {myHp} <span className="text-[9px] font-semibold text-white/70">HP</span>
                  </span>
                </div>
                <div className="h-3 w-full bg-[#240e04] rounded-full overflow-hidden border border-white/20 p-0.5">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      myTeam === 'P1'
                        ? 'bg-gradient-to-r from-blue-500 to-sky-300'
                        : 'bg-gradient-to-r from-rose-500 to-red-300'
                    }`}
                    style={{ width: `${myHpPct}%` }}
                  />
                </div>
              </div>

              <div
                className={`shrink-0 px-2 py-1 rounded-xl font-mono text-xs font-extrabold tabular-nums border-b-2 leading-none ${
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

              {/* Enemy Barn HP */}
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-1 text-[11px] font-bold leading-none mb-1">
                  <span className="font-mono text-[11px] font-extrabold tabular-nums text-white shrink-0">
                    {enemyHp} <span className="text-[9px] font-semibold text-white/70">HP</span>
                  </span>
                  <span
                    className={`truncate text-right ${enemyTeam === 'P2' ? 'text-rose-200' : 'text-sky-200'}`}
                  >
                    {enemyLabel}
                  </span>
                </div>
                <div className="h-3 w-full bg-[#240e04] rounded-full overflow-hidden border border-white/20 p-0.5">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ml-auto ${
                      enemyTeam === 'P2'
                        ? 'bg-gradient-to-r from-red-300 to-rose-500'
                        : 'bg-gradient-to-r from-sky-300 to-blue-500'
                    }`}
                    style={{ width: `${enemyHpPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Far Right: Pause + Handedness Flip + Emote + Sound (safely away from Back) */}
            <div className="flex items-center gap-1 shrink-0">
              {mode !== 'ONLINE' && (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playClick();
                    setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
                  }}
                  aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
                  title="Pause Battle"
                  className="min-h-[36px] min-w-[36px] rounded-xl bg-[#854d0e] hover:bg-[#a16207] border-b-2 border-[#422006] flex items-center justify-center transition-colors cursor-pointer"
                >
                  {gameState === 'PAUSED' ? (
                    <Play className="w-4 h-4" />
                  ) : (
                    <Pause className="w-4 h-4" />
                  )}
                </button>
              )}
              {mode !== 'LOCAL_2P' && (
                <button
                  type="button"
                  onClick={toggleHandedness}
                  aria-label={leftHanded ? 'Move abilities to right side' : 'Move abilities to left side'}
                  title={leftHanded ? 'Right-handed layout (Powers on Right)' : 'Left-handed layout (Powers on Left)'}
                  className={`min-h-[36px] min-w-[36px] rounded-xl border-b-2 flex items-center justify-center transition-colors cursor-pointer ${
                    leftHanded
                      ? 'bg-sky-700 hover:bg-sky-600 border-sky-950 text-white'
                      : 'bg-[#854d0e] hover:bg-[#a16207] border-[#422006] text-white'
                  }`}
                >
                  {leftHanded ? (
                    <PanelLeft className="w-4 h-4" />
                  ) : (
                    <PanelRight className="w-4 h-4" />
                  )}
                </button>
              )}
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
                title={muted ? 'Unmute Sound' : 'Mute Sound'}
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

          {/* Full-Height 3D WebGL Arena + Ergonomic Side Power Rails (Flippable Left/Right) */}
          <div
            className={`flex-1 min-h-0 flex w-full overflow-hidden ${
              flipRailLeft ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            {mode === 'LOCAL_2P' && (
              <SidePowerRail
                side="left"
                label="P2"
                accent="red"
                team="P2"
                queue={hud.p2Queue}
                readyRatio={hud.p2ReadyRatio}
                swapLeft={hud.p2SwapLeft}
                mana={hud.p2Mana}
                maxMana={hud.p2MaxMana}
                usedPowers={hud.p2UsedPowers}
                freezeActiveLeft={hud.p1FrozenLeft}
                furyActiveLeft={hud.p2FuryLeft}
                stampedeCharge={hud.p2Stampede}
                onSwap={() => handleSwapQueue('P2')}
                onCast={(kind) => handleCastPower('P2', kind)}
                onStampede={() => handleTriggerStampede('P2')}
                onInspectAbility={setInspectedAbility}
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
            {/* Start-of-Match Opponent & Objective Briefing Banner */}
            {showObjectiveBanner && !hud.castBanner && onlineCountdown === null && (
              <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 w-[min(94%,360px)]">
                <div className="bg-slate-950/95 border-2 border-amber-400 rounded-2xl px-3 py-2.5 shadow-2xl text-white flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center shrink-0 mt-0.5">
                    <Swords className="w-4 h-4 text-amber-300" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-display text-sm font-bold text-amber-300 leading-tight">
                        {activeCampaignStage
                          ? `Stage ${activeCampaignStage.stageNumber}: ${activeCampaignStage.bossName}`
                          : mode === 'ONLINE'
                            ? `1v1 vs ${enemyLabel}`
                            : mode === 'LOCAL_2P'
                              ? 'Local 2P Duel'
                              : `vs ${enemyLabel}`}
                      </span>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-rose-600/80 text-white">
                        {enemyMaxHp} Barn HP
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-200 leading-snug mt-0.5">
                      {activeCampaignStage
                        ? activeCampaignStage.tagline
                        : 'Tap any numbered lane (1–5) to send sheep.'}
                    </p>
                    <p className="text-[10.5px] font-semibold text-sky-300 leading-snug mt-0.5">
                      {mode === 'LOCAL_2P'
                        ? 'Bottom = P1 Blue · Top = P2 Red. Tap your half of any lane to deploy!'
                        : `Goal: Push sheep into the top ${enemyTeam === 'P2' ? 'Red' : 'Blue'} Barn to drop HP to 0. Hold any power for info.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowObjectiveBanner(false)}
                    aria-label="Dismiss objective banner"
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Long-Press / Hover Ability Tooltip Card */}
            {inspectedAbility && (
              <div
                className={`absolute bottom-3 z-30 pointer-events-none w-[min(86%,260px)] ${
                  flipRailLeft ? 'left-2.5' : 'right-2.5'
                }`}
              >
                <div className="bg-slate-950/95 border-2 border-sky-400/80 rounded-2xl px-3 py-2 shadow-2xl text-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white leading-tight">
                      {inspectedAbility.title}
                    </span>
                    <span
                      className={`text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded-md border ${inspectedAbility.roleBadgeClass}`}
                    >
                      {inspectedAbility.roleLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-200 leading-snug mt-1">
                    {inspectedAbility.description}
                  </p>
                  {inspectedAbility.cost !== null && (
                    <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono font-bold">
                      <span className="inline-flex items-center gap-1 text-sky-300">
                        <Droplet className="w-3 h-3 fill-sky-400 text-sky-400" />
                        Cost: {inspectedAbility.cost} Mana (1×/match)
                      </span>
                      {inspectedAbility.used ? (
                        <span className="text-emerald-400">Used</span>
                      ) : inspectedAbility.manaGap > 0 ? (
                        <span className="text-amber-300">Need +{inspectedAbility.manaGap}</span>
                      ) : (
                        <span className="text-emerald-300">Ready!</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
            </div>

            <SidePowerRail
              side={flipRailLeft ? 'left' : 'right'}
              label={mode === 'LOCAL_2P' ? 'P1' : 'Powers'}
              accent="wood"
              team={myTeam}
              queue={myQueue}
              readyRatio={myReadyRatio}
              swapLeft={mySwapLeft}
              mana={myMana}
              maxMana={myMaxMana}
              usedPowers={myUsedPowers}
              freezeActiveLeft={myFreezeActiveLeft}
              furyActiveLeft={myFuryActiveLeft}
              stampedeCharge={myStampede}
              onSwap={() => handleSwapQueue(myTeam)}
              onCast={(kind) => handleCastPower(myTeam, kind)}
              onStampede={() => handleTriggerStampede(myTeam)}
              onInspectAbility={setInspectedAbility}
            />
          </div>
        </div>

        {/* Desktop Right Dashboard */}
        <aside className="hidden lg:flex lg:col-span-4 flex-col gap-3 min-h-0">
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
                  {hud.finalRush ? 'Mana (1.4×)' : 'Mana'}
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
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-sm font-bold leading-tight ${
                                used && !isRunning
                                  ? 'text-slate-500 line-through'
                                  : 'text-slate-900'
                              }`}
                            >
                              {power.name} ({hotkey})
                            </span>
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-900/10 text-slate-700">
                              {POWER_STYLES[kind].roleLabel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-snug">
                            {POWER_STYLES[kind].shortTip}
                          </p>
                        </div>
                      </div>
                      {isRunning ? (
                        <span
                          className={`font-mono text-xs font-bold tabular-nums shrink-0 px-2 py-0.5 rounded-lg ${
                            kind === 'freeze'
                              ? 'bg-sky-600 text-white'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {activeLeft.toFixed(1)}s
                        </span>
                      ) : used ? (
                        <span className="font-mono text-[11px] font-bold uppercase text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-lg shrink-0">
                          Used
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-sky-700 tabular-nums shrink-0">
                          <Droplet className="w-3.5 h-3.5 fill-sky-500 text-sky-500" />
                          {power.cost}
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
