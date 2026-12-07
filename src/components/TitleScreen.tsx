import {
  ArrowUpCircle,
  Calendar,
  Check,
  Coins,
  Copy,
  Crown,
  Flame,
  Gift,
  Globe,
  Link2,
  Lock,
  Repeat,
  ScrollText,
  Share2,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { POWER_CATALOG, POWER_ORDER, SHEEP_CATALOG } from '../game/engine';
import type { ConnectionStatus } from '../game/multiplayerClient';
import {
  ARENA_THEMES,
  CAMPAIGN_STAGES,
  type CampaignStage,
  canClaimDailyReward,
  DOCTRINE_ORDER,
  DOCTRINES,
  FLOCK_SKINS,
  FLOCK_UPGRADE_ORDER,
  FLOCK_UPGRADES,
  getLeagueForTrophies,
  getLevelFromXp,
  getUnclaimedQuestCount,
  isCampaignStageUnlocked,
  type PlayerProfile,
} from '../game/progression';
import type { Difficulty, DoctrineId, FlockUpgradeId, GameMode, PowerKind } from '../game/types';
import { AdBanner } from './AdBanner';
import { PastoralBackdrop } from './PastoralBackdrop';
import { PWAInstallButton } from './PWAInstallButton';
import { SheepPreview } from './SheepPreview';

export interface OnlineLobbyState {
  connectionStatus: ConnectionStatus;
  onlineCount: number;
  activeMatches: number;
  queueCount: number;
  inQueue: boolean;
  queuePosition: number;
  waitingRoomCode: string | null;
  error: string | null;
}

interface TitleScreenProps {
  mode: GameMode;
  difficulty: Difficulty;
  muted: boolean;
  profile: PlayerProfile;
  playerName: string;
  joinCode: string;
  online: OnlineLobbyState;
  soloManaBoostReady: boolean;
  onChangePlayerName: (name: string) => void;
  onChangeJoinCode: (code: string) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (difficulty: Difficulty) => void;
  onSelectDoctrine: (doctrine: DoctrineId) => void;
  onBuyUpgrade: (id: FlockUpgradeId) => void;
  onToggleMute: () => void;
  onStartGame: () => void;
  onStartEndless: () => void;
  onStartCampaignStage: (stage: CampaignStage) => void;
  onWatchRewardedAd: () => void;
  onOpenShop: () => void;
  onOpenQuests: () => void;
  onOpenDailyRewards: () => void;
  onOpenPrivacy: () => void;
  onQuickMatch: () => void;
  onCancelQueue: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveWaitingRoom: () => void;
}

const BANNER_SRC = '/src/assets/images/sheep_fight_banner_1796407293415.jpg';

const POWER_ICON_BADGE: Record<PowerKind, string> = {
  freeze: 'bg-cyan-500 text-white border-b-2 border-cyan-700',
  bomb: 'bg-orange-500 text-white border-b-2 border-orange-700',
  vanish: 'bg-purple-600 text-white border-b-2 border-purple-800',
  gust: 'bg-teal-500 text-white border-b-2 border-teal-700',
  fury: 'bg-amber-400 text-slate-950 border-b-2 border-amber-600',
};

function PowerIcon({ kind, className }: { kind: PowerKind; className?: string }) {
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

export function TitleScreen({
  mode,
  difficulty,
  muted,
  profile,
  playerName,
  joinCode,
  online,
  soloManaBoostReady,
  onChangePlayerName,
  onChangeJoinCode,
  onSelectMode,
  onSelectDifficulty,
  onSelectDoctrine,
  onBuyUpgrade,
  onToggleMute,
  onStartGame,
  onStartEndless,
  onStartCampaignStage,
  onWatchRewardedAd,
  onOpenShop,
  onOpenQuests,
  onOpenDailyRewards,
  onOpenPrivacy,
  onQuickMatch,
  onCancelQueue,
  onCreateRoom,
  onJoinRoom,
  onLeaveWaitingRoom,
}: TitleScreenProps) {
  const [imgError, setImgError] = useState(false);
  const [guideTab, setGuideTab] = useState<'campaign' | 'lab' | 'powers' | 'flock'>('campaign');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | 'share' | null>(null);

  const roster = Object.values(SHEEP_CATALOG);
  const activeDoctrine = DOCTRINES[profile.equippedDoctrine];
  const levelInfo = getLevelFromXp(profile.xp);
  const league = getLeagueForTrophies(profile.trophies);
  const dailyReady = canClaimDailyReward(profile);
  const unclaimedQuests = getUnclaimedQuestCount(profile);
  const totalCampaignStars = Object.values(profile.campaignStars).reduce((a, b) => a + b, 0);

  const handleCopy = (type: 'code' | 'link' | 'share', text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedType(type);
    window.setTimeout(() => setCopiedType(null), 1800);
  };

  const handleShareGame = () => {
    if (typeof window === 'undefined') return;
    const shareUrl = window.location.origin;
    if (navigator.share) {
      navigator
        .share({
          title: 'Wool Clash: Sheep Fight',
          text: 'Challenge me in 5-lane 3D sheep tug-of-war battles!',
          url: shareUrl,
        })
        .catch(() => {});
    } else {
      handleCopy('share', shareUrl);
    }
  };

  const inviteUrl =
    online.waitingRoomCode && typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${online.waitingRoomCode}`
      : '';

  return (
    <div className="min-h-dvh w-full text-slate-900 flex flex-col justify-center p-4 sm:p-6 lg:p-8 relative">
      <PastoralBackdrop />

      {/* Top Economy & Retention Bar */}
      <div className="w-full max-w-6xl mx-auto mb-4 bg-[#fffdf7] rounded-2xl border-3 border-[#854d0e] shadow-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-bold text-[#5c3d1e] tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-amber-700 font-mono text-sm sm:text-base">
            <Coins className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{profile.coins} Coins</span>
          </span>
          <span aria-hidden="true" className="text-[#cbb78c]">
            ·
          </span>
          <span className="inline-flex items-center gap-1">
            <Crown className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Lv.{levelInfo.level} {league.name}
            </span>
          </span>
          <span aria-hidden="true" className="text-[#cbb78c] hidden sm:inline">
            ·
          </span>
          <span className="hidden sm:inline text-xs text-[#6b4423]">
            {ARENA_THEMES[profile.equippedTheme].name} · {FLOCK_SKINS[profile.equippedSkin].name}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenDailyRewards}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer border-b-2 transition-colors ${
              dailyReady
                ? 'bg-amber-400 hover:bg-amber-300 border-amber-600 text-slate-950'
                : 'bg-[#efe2c4] hover:bg-[#e5d2a7] border-[#cbb78c] text-[#5c3d1e]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span>{dailyReady ? 'Daily Bonus!' : 'Daily'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenQuests}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer border-b-2 transition-colors ${
              unclaimedQuests > 0
                ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-900 text-white'
                : 'bg-[#efe2c4] hover:bg-[#e5d2a7] border-[#cbb78c] text-[#5c3d1e]'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5 shrink-0" />
            <span>{unclaimedQuests > 0 ? `Quests (${unclaimedQuests})` : 'Quests'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="min-h-[40px] px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-2 border-indigo-900 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span>Shop</span>
          </button>

          <button
            type="button"
            onClick={handleShareGame}
            aria-label="Share game with friends"
            className="min-h-[40px] px-3 rounded-xl bg-[#efe2c4] hover:bg-[#e5d2a7] border-b-2 border-[#cbb78c] text-[#5c3d1e] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            {copiedType === 'share' ? (
              <Check className="w-3.5 h-3.5 text-emerald-700" />
            ) : (
              <Share2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{copiedType === 'share' ? 'Link Copied' : 'Share'}</span>
          </button>
        </div>
      </div>

      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Hero Art + Launch / Online Lobby Controls */}
        <div className="lg:col-span-7 bg-[#fffdf7] rounded-3xl shadow-2xl overflow-hidden flex flex-col border-4 border-[#854d0e]">
          <div className="relative w-full aspect-video bg-gradient-to-br from-emerald-500 via-green-500 to-lime-400 overflow-hidden">
            {!imgError ? (
              <img
                src={BANNER_SRC}
                alt="Fluffy blue-scarf white sheep facing rival dark-horned red-scarf sheep across five sunlit meadow lanes"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center gap-6 px-6">
                <SheepPreview kind="ram" team="P1" size={88} />
                <Swords className="w-10 h-10 text-white" />
                <SheepPreview kind="knight" team="P2" size={88} />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

            <div className="absolute top-3 right-3 flex items-center gap-2">
              <PWAInstallButton />
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-black/55 hover:bg-black/75 text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            </div>

            <div className="absolute bottom-4 left-5 right-5 text-white">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance drop-shadow-md">
                Wool Clash: Sheep Fight
              </h1>
              <p className="text-sm sm:text-base text-white/95 mt-1 max-w-xl drop-shadow-sm">
                Conquer 5 Boss Arenas, battle live Online 1v1 rivals, and unlock 3D Biomes &amp; Flock Skins across five grass lanes.
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex flex-col gap-4 flex-1 justify-between bg-gradient-to-b from-[#fffdf7] to-[#fef8e6]">
            {/* 3-Way Battle Mode Switcher */}
            <div>
              <span className="block text-xs font-bold text-[#78350f] mb-2">
                Battle Mode
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#efe2c4] rounded-2xl border border-[#dec89c]">
                <button
                  type="button"
                  onClick={() => onSelectMode('VS_AI')}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                    mode === 'VS_AI'
                      ? 'bg-[#2563eb] text-white shadow-sm border-b-2 border-[#1e3a8a]'
                      : 'text-[#6b4423] hover:text-slate-900'
                  }`}
                >
                  <Swords className="w-4 h-4 shrink-0" />
                  <span>Solo vs AI</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectMode('ONLINE')}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                    mode === 'ONLINE'
                      ? 'bg-[#059669] text-white shadow-sm border-b-2 border-[#064e3b]'
                      : 'text-[#6b4423] hover:text-slate-900'
                  }`}
                >
                  <Globe className="w-4 h-4 shrink-0" />
                  <span>Online 1v1</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectMode('LOCAL_2P')}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                    mode === 'LOCAL_2P'
                      ? 'bg-[#dc2626] text-white shadow-sm border-b-2 border-[#7f1d1d]'
                      : 'text-[#6b4423] hover:text-slate-900'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>2P Touch</span>
                </button>
              </div>
            </div>

            {/* Mode-Specific Panel */}
            {mode === 'VS_AI' && (
              <div className="space-y-3">
                <div>
                  <span className="block text-xs font-bold text-[#78350f] mb-1.5">
                    Quick Skirmish Skill
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#efe2c4] rounded-2xl border border-[#dec89c]">
                    {(['CASUAL', 'NORMAL', 'FIERCE'] as Difficulty[]).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => onSelectDifficulty(level)}
                        className={`min-h-[42px] px-2 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                          difficulty === level
                            ? 'bg-amber-400 text-slate-950 shadow-sm border-b-2 border-amber-600'
                            : 'text-[#6b4423] hover:text-slate-900'
                        }`}
                      >
                        {level === 'CASUAL'
                          ? 'Casual'
                          : level === 'NORMAL'
                            ? 'Normal'
                            : 'Fierce'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Playstyle Doctrine Selector */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-bold text-[#78350f]">
                      Flock Doctrine
                    </span>
                    <span className="text-[11px] font-semibold text-[#6b4423]">
                      Mid-match Relic Drafts active
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 bg-[#efe2c4] rounded-2xl border border-[#dec89c]">
                    {DOCTRINE_ORDER.map((docId) => {
                      const doc = DOCTRINES[docId];
                      const selected = profile.equippedDoctrine === docId;
                      return (
                        <button
                          key={docId}
                          type="button"
                          onClick={() => onSelectDoctrine(docId)}
                          className={`min-h-[40px] px-2 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer leading-tight ${
                            selected
                              ? `${doc.accentClass} shadow-sm border-b-2`
                              : 'text-[#6b4423] hover:text-slate-900'
                          }`}
                        >
                          {doc.name}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1.5 px-1 text-[11px] font-semibold text-[#5c3d1e]">
                    <span className="font-bold text-[#78350f]">{activeDoctrine.name}:</span>{' '}
                    {activeDoctrine.bonusText}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#f5ebd0] border border-[#dec89c] px-3.5 py-2.5">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#78350f]">
                      {soloManaBoostReady
                        ? 'Starter Mana Boost Ready (+2 Mana)'
                        : 'Optional Solo Boost'}
                    </div>
                    <div className="text-[11px] text-[#5c3d1e] truncate">
                      {soloManaBoostReady
                        ? 'Applies to your next Solo, Campaign, or Endless battle.'
                        : 'Watch a short ad to begin with +2 extra Mana.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={soloManaBoostReady}
                    onClick={onWatchRewardedAd}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                      soloManaBoostReady
                        ? 'bg-emerald-600 text-white border-b-2 border-emerald-800 cursor-default'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white border-b-2 border-indigo-900'
                    }`}
                  >
                    <Gift className="w-3.5 h-3.5 shrink-0" />
                    <span>{soloManaBoostReady ? 'Active' : 'Watch Ad'}</span>
                  </button>
                </div>
              </div>
            )}

            {mode === 'LOCAL_2P' && (
              <div className="bg-[#f5ebd0] rounded-2xl px-4 py-3 flex flex-col justify-center border border-[#dec89c]">
                <span className="text-xs font-bold text-[#78350f]">
                  2-Player Split Touch
                </span>
                <p className="text-xs text-[#5c3d1e] mt-0.5">
                  Blue controls bottom lanes (1–5) and Red controls top lanes (Q–T). Both players swap queues, grab Meadow Crates, and cast spells!
                </p>
              </div>
            )}

            {mode === 'ONLINE' && (
              <div className="bg-[#f5ebd0] rounded-2xl p-4 border border-[#dec89c] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor="player-name" className="text-xs font-bold text-[#78350f]">
                      Nickname
                    </label>
                    <input
                      id="player-name"
                      type="text"
                      maxLength={16}
                      value={playerName}
                      onChange={(e) => onChangePlayerName(e.target.value)}
                      placeholder="Shepherd"
                      className="w-36 px-2.5 py-1.5 rounded-xl bg-white border border-[#cbb78c] text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="text-xs font-semibold text-[#5c3d1e] tabular-nums">
                    {online.connectionStatus === 'CONNECTED'
                      ? `${online.onlineCount} online · ${online.activeMatches} live · ${online.queueCount} queued`
                      : online.connectionStatus === 'CONNECTING'
                        ? 'Connecting to arena server...'
                        : 'Reconnecting to server...'}
                  </div>
                </div>

                {online.error && (
                  <div className="bg-rose-100 border border-rose-300 text-rose-900 text-xs font-bold px-3 py-2 rounded-xl">
                    {online.error}
                  </div>
                )}

                {online.waitingRoomCode ? (
                  <div className="bg-white rounded-2xl p-3.5 border border-[#dec89c] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#78350f]">
                          Private Room Code (Share with a Friend)
                        </div>
                        <div className="font-mono text-2xl font-bold tracking-widest text-emerald-700 mt-0.5">
                          {online.waitingRoomCode}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopy('code', online.waitingRoomCode!)}
                          className="min-h-[40px] px-3 rounded-xl bg-[#efe2c4] hover:bg-[#e5d2a7] text-slate-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedType === 'code' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedType === 'code' ? 'Copied' : 'Code'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy('link', inviteUrl)}
                          className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedType === 'link' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Link2 className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedType === 'link' ? 'Copied' : 'Link'}</span>
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#5c3d1e]">
                      <span>Waiting for opponent to join room...</span>
                      <button
                        type="button"
                        onClick={onLeaveWaitingRoom}
                        className="text-rose-700 hover:text-rose-900 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Cancel Room</span>
                      </button>
                    </div>
                  </div>
                ) : online.inQueue ? (
                  <div className="bg-white rounded-2xl p-3.5 border border-emerald-300 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-emerald-900">
                        Searching for Online Rival...
                      </div>
                      <div className="text-xs text-emerald-700 mt-0.5 tabular-nums">
                        Queue position #{online.queuePosition} · Match starts automatically when paired
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onCancelQueue}
                      className="min-h-[40px] px-3.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold cursor-pointer shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={online.connectionStatus !== 'CONNECTED'}
                      onClick={onQuickMatch}
                      className="w-full min-h-[48px] px-5 py-2.5 rounded-2xl bg-gradient-to-b from-[#22c55e] to-[#16a34a] hover:from-[#4ade80] disabled:opacity-50 border-b-4 border-[#14532d] active:translate-y-0.5 text-white font-display text-lg font-bold tracking-wide shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Globe className="w-5 h-5" />
                      <span>Quick Match (+1.5× Coins &amp; Trophies)</span>
                    </button>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        disabled={online.connectionStatus !== 'CONNECTED'}
                        onClick={onCreateRoom}
                        className="min-h-[44px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 border-b-3 border-amber-600 text-slate-950 font-bold text-sm whitespace-nowrap cursor-pointer"
                      >
                        Create Private Room
                      </button>
                      <div className="flex-1 flex gap-1.5">
                        <input
                          type="text"
                          maxLength={8}
                          value={joinCode}
                          onChange={(e) => onChangeJoinCode(e.target.value.toUpperCase())}
                          placeholder="Room Code"
                          aria-label="Room code"
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#cbb78c] font-mono text-sm font-bold uppercase tracking-wider text-slate-900 focus:outline-none focus:border-blue-600"
                        />
                        <button
                          type="button"
                          disabled={
                            online.connectionStatus !== 'CONNECTED' || joinCode.trim().length < 4
                          }
                          onClick={() => onJoinRoom(joinCode)}
                          className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 border-b-3 border-blue-900 text-white font-bold text-sm whitespace-nowrap cursor-pointer"
                        >
                          Join
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Footer Career Stats + Local Launch CTA */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#e8d7b2]">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#5c3d1e] tabular-nums flex-wrap">
                <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{profile.trophies} Trophies</span>
                <span aria-hidden="true">·</span>
                <span>{profile.wins} Wins</span>
                <span aria-hidden="true">·</span>
                <span>Streak {profile.bestStreak}</span>
                {profile.bestEndlessWave > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-700 font-bold">
                      Best Wave {profile.bestEndlessWave}
                    </span>
                  </>
                )}
              </div>

              {mode === 'VS_AI' && (
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <button
                    type="button"
                    onClick={onStartEndless}
                    className="min-h-[52px] px-4 py-2.5 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 border-b-4 border-orange-800 active:border-b-2 active:translate-y-0.5 text-slate-950 font-display text-base font-bold tracking-wide shadow-md transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Repeat className="w-4 h-4 shrink-0" />
                    <span>Endless Waves</span>
                  </button>
                  <button
                    type="button"
                    onClick={onStartGame}
                    className="min-h-[52px] px-7 py-2.5 rounded-2xl bg-gradient-to-b from-[#22c55e] to-[#16a34a] hover:from-[#4ade80] hover:to-[#16a34a] border-b-4 border-[#14532d] active:border-b-2 active:translate-y-0.5 text-white font-display text-lg font-bold tracking-wide shadow-lg shadow-emerald-950/25 transition-all whitespace-nowrap cursor-pointer"
                  >
                    Start Battle
                  </button>
                </div>
              )}

              {mode === 'LOCAL_2P' && (
                <button
                  type="button"
                  onClick={onStartGame}
                  className="min-h-[52px] px-8 py-2.5 rounded-2xl bg-gradient-to-b from-[#22c55e] to-[#16a34a] hover:from-[#4ade80] hover:to-[#16a34a] border-b-4 border-[#14532d] active:border-b-2 active:translate-y-0.5 text-white font-display text-lg font-bold tracking-wide shadow-lg shadow-emerald-950/25 transition-all whitespace-nowrap cursor-pointer"
                >
                  Start 2P Battle
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Wooden Arcade Card: Boss Campaign, Flock Lab, Magic Powers & Roster */}
        <div className="lg:col-span-5 bg-[#fffdf7] rounded-3xl shadow-2xl p-5 sm:p-6 flex flex-col justify-between border-4 border-[#854d0e]">
          <div>
            <div className="grid grid-cols-4 gap-1 p-1.5 bg-[#efe2c4] rounded-2xl border border-[#dec89c] mb-4">
              <button
                type="button"
                onClick={() => setGuideTab('campaign')}
                className={`min-h-[42px] px-1.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  guideTab === 'campaign'
                    ? 'bg-amber-500 text-slate-950 shadow-sm border-b-2 border-amber-700'
                    : 'text-[#6b4423] hover:text-slate-900'
                }`}
              >
                Bosses {totalCampaignStars}/15★
              </button>
              <button
                type="button"
                onClick={() => setGuideTab('lab')}
                className={`min-h-[42px] px-1.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  guideTab === 'lab'
                    ? 'bg-rose-600 text-white shadow-sm border-b-2 border-rose-900'
                    : 'text-[#6b4423] hover:text-slate-900'
                }`}
              >
                Flock Lab
              </button>
              <button
                type="button"
                onClick={() => setGuideTab('powers')}
                className={`min-h-[42px] px-1.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  guideTab === 'powers'
                    ? 'bg-indigo-600 text-white shadow-sm border-b-2 border-indigo-800'
                    : 'text-[#6b4423] hover:text-slate-900'
                }`}
              >
                Spells (5)
              </button>
              <button
                type="button"
                onClick={() => setGuideTab('flock')}
                className={`min-h-[42px] px-1.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  guideTab === 'flock'
                    ? 'bg-emerald-600 text-white shadow-sm border-b-2 border-emerald-800'
                    : 'text-[#6b4423] hover:text-slate-900'
                }`}
              >
                Flock ({roster.length})
              </button>
            </div>

            {guideTab === 'campaign' ? (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {CAMPAIGN_STAGES.map((stage, idx) => {
                  const unlocked = isCampaignStageUnlocked(profile, idx);
                  const stars = profile.campaignStars[stage.id] ?? 0;
                  const bounty = stars === 0 ? stage.firstClearCoins : stage.repeatCoins;

                  return (
                    <div
                      key={stage.id}
                      className={`rounded-2xl p-3 border-2 flex items-center justify-between gap-2.5 ${
                        unlocked
                          ? 'bg-[#f8f1df] border-[#dec89c]'
                          : 'bg-[#f2e8cf]/55 border-[#e5d5b0] opacity-70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <span>
                            {stage.stageNumber}. {stage.bossName}
                          </span>
                          <span className="text-[11px] font-semibold text-[#6b4423]">
                            · {ARENA_THEMES[stage.arenaTheme].name}
                          </span>
                        </div>
                        <div className="text-xs text-[#5c3d1e] truncate mt-0.5">
                          {stage.tagline}
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[11px] font-bold text-amber-700 tabular-nums">
                          <span className="inline-flex items-center gap-0.5">
                            {[1, 2, 3].map((n) => (
                              <Star
                                key={n}
                                className={`w-3.5 h-3.5 ${
                                  n <= stars
                                    ? 'fill-amber-400 text-amber-600'
                                    : 'text-[#cbb78c]'
                                }`}
                              />
                            ))}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {stars === 0 ? `First Clear +${bounty} Coins` : `Replay +${bounty} Coins`}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onStartCampaignStage(stage)}
                        className={`shrink-0 min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                          unlocked
                            ? 'bg-gradient-to-b from-[#22c55e] to-[#16a34a] border-b-3 border-[#14532d] text-white'
                            : 'bg-[#dfd1ae] text-[#7a643e] cursor-not-allowed'
                        }`}
                      >
                        {unlocked ? (
                          <span>{stars > 0 ? 'Replay' : 'Battle'}</span>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>Locked</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : guideTab === 'lab' ? (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                <div className="text-[11px] font-semibold text-[#6b4423] px-1">
                  Permanent Solo, Campaign &amp; Endless upgrades · Online 1v1 stays 100% Fair Play
                </div>
                {FLOCK_UPGRADE_ORDER.map((upgradeId) => {
                  const cfg = FLOCK_UPGRADES[upgradeId];
                  const level = profile.upgrades[upgradeId] ?? 0;
                  const maxLevel = cfg.costs.length;
                  const isMax = level >= maxLevel;
                  const nextCost = isMax ? 0 : cfg.costs[level];
                  const canAfford = !isMax && profile.coins >= nextCost;

                  return (
                    <div
                      key={upgradeId}
                      className="rounded-2xl p-3 border-2 bg-[#f8f1df] border-[#dec89c] flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{cfg.name}</span>
                          <span className="font-mono text-[11px] font-bold text-rose-700 tabular-nums">
                            Lv.{level + 1}/{maxLevel + 1}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-emerald-800 mt-0.5">
                          {cfg.perLevelLabel} per rank
                        </div>
                        <div className="flex items-center gap-1 mt-1.5">
                          {[0, 1, 2, 3].map((pip) => (
                            <span
                              key={pip}
                              className={`h-2 flex-1 rounded-full ${
                                pip < level ? 'bg-rose-500' : 'bg-[#dfd1ae]'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isMax || !canAfford}
                        onClick={() => onBuyUpgrade(upgradeId)}
                        className={`shrink-0 min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                          isMax
                            ? 'bg-emerald-600 text-white cursor-default'
                            : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 border-b-3 border-amber-600 text-slate-950'
                              : 'bg-[#dfd1ae] text-[#7a643e] cursor-not-allowed'
                        }`}
                      >
                        {isMax ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Maxed</span>
                          </>
                        ) : (
                          <>
                            <ArrowUpCircle className="w-3.5 h-3.5" />
                            <span>{nextCost}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : guideTab === 'powers' ? (
              <div className="divide-y divide-[#efe2c4]">
                {POWER_ORDER.map((kind) => {
                  const power = POWER_CATALOG[kind];
                  return (
                    <div key={kind} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-sm ${POWER_ICON_BADGE[kind]}`}
                        >
                          <PowerIcon kind={kind} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900">
                            {power.name}
                          </div>
                          <p className="text-xs text-slate-600 leading-snug mt-0.5">
                            {power.description}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 mt-0.5">
                        <div className="font-mono text-xs font-bold text-indigo-700 tabular-nums">
                          {power.cost} Mana
                        </div>
                        <div className="font-mono text-[10px] font-bold text-[#78350f] tabular-nums">
                          {power.cooldownSec}s CD
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-[#efe2c4] max-h-[380px] overflow-y-auto pr-1">
                {roster.map((unit) => (
                  <div key={unit.kind} className="py-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <SheepPreview kind={unit.kind} team="P1" size={38} />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate">
                          {unit.name}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          Dmg {unit.damage} · {unit.trait ?? 'Meadow fighter'}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-bold text-blue-700 tabular-nums shrink-0">
                      Wt {unit.weight}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3.5 border-t border-[#e8d7b2] text-xs text-[#5c3d1e] space-y-1">
            <div className="font-bold text-[#78350f]">Battle Tactics &amp; Combos</div>
            <p>
              Stack <strong className="text-slate-900">3+ sheep in one lane</strong> for Flock Charge (+1 WT), break{' '}
              <strong className="text-slate-900">2 different lanes</strong> for Pincer Mana, and pick mid-match{' '}
              <strong className="text-amber-700">Relic Upgrades</strong>! Spells recharge on cooldown.
            </p>
          </div>
        </div>
      </div>

      {/* Lobby Banner Ad + Privacy & Store Readiness */}
      <div className="w-full max-w-6xl mx-auto mt-4">
        <AdBanner onOpenPrivacy={onOpenPrivacy} onOpenFreeCoins={onOpenShop} />
      </div>
    </div>
  );
}
