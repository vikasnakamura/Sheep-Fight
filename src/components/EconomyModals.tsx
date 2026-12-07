import {
  ArrowUpCircle,
  Calendar,
  Check,
  Coins,
  Crown,
  Gift,
  Palette,
  ScrollText,
  Sparkles,
  Trees,
  Trophy,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  ARENA_THEMES,
  type ArenaThemeId,
  canClaimDailyReward,
  DAILY_LOGIN_REWARDS,
  FLOCK_SKINS,
  type FlockSkinId,
  FLOCK_UPGRADE_ORDER,
  FLOCK_UPGRADES,
  getLeagueForTrophies,
  getLevelFromXp,
  LEAGUE_TIERS,
  type PlayerProfile,
  SHOP_FREE_CHEST_COINS,
  SHOP_FREE_CHEST_DAILY_LIMIT,
} from '../game/progression';
import type { FlockUpgradeId } from '../game/types';

interface ShopModalProps {
  profile: PlayerProfile;
  onClose: () => void;
  onBuyTheme: (id: ArenaThemeId) => void;
  onEquipTheme: (id: ArenaThemeId) => void;
  onBuySkin: (id: FlockSkinId) => void;
  onEquipSkin: (id: FlockSkinId) => void;
  onBuyUpgrade?: (id: FlockUpgradeId) => void;
  onWatchFreeCoinAd: () => void;
}

export function ShopModal({
  profile,
  onClose,
  onBuyTheme,
  onEquipTheme,
  onBuySkin,
  onEquipSkin,
  onBuyUpgrade,
  onWatchFreeCoinAd,
}: ShopModalProps) {
  const [tab, setTab] = useState<'arenas' | 'skins' | 'upgrades'>('arenas');
  const chestsRemaining = Math.max(0, SHOP_FREE_CHEST_DAILY_LIMIT - profile.freeChestClaimsToday);

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Meadow Shop"
    >
      <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-3xl bg-[#fffdf7] border-4 border-[#854d0e] shadow-2xl overflow-hidden text-slate-900">
        <div className="px-5 py-4 bg-gradient-to-b from-[#6d3b14] to-[#4f290d] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold leading-tight">Meadow Shop</h2>
              <div className="text-xs text-amber-200">
                3D Cosmetics &amp; Solo Flock Lab · Fair Play in Online 1v1
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="px-3 py-1.5 rounded-xl bg-black/40 border border-amber-400/40 flex items-center gap-1.5 font-mono text-sm font-bold text-amber-300 tabular-nums">
              <Coins className="w-4 h-4 text-amber-400" />
              <span>{profile.coins}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close shop"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Rewarded Ad Coin Chest Banner */}
          <div className="rounded-2xl bg-gradient-to-r from-indigo-900 via-indigo-800 to-violet-800 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow">
                <Gift className="w-6 h-6" />
              </div>
              <div>
                <div className="font-display text-base font-bold">
                  Free Wool Coin Chest (+{SHOP_FREE_CHEST_COINS} Coins)
                </div>
                <div className="text-xs text-indigo-100 tabular-nums">
                  Watch a short rewarded ad · {chestsRemaining}/{SHOP_FREE_CHEST_DAILY_LIMIT} chests
                  left today
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={chestsRemaining <= 0}
              onClick={onWatchFreeCoinAd}
              className="min-h-[44px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 border-b-3 border-amber-600 text-slate-950 font-bold text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              {chestsRemaining > 0 ? `Watch Ad (+${SHOP_FREE_CHEST_COINS})` : 'Limit Reached'}
            </button>
          </div>

          {/* Shop Category Switcher */}
          <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#efe2c4] rounded-2xl border border-[#dec89c]">
            <button
              type="button"
              onClick={() => setTab('arenas')}
              className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'arenas'
                  ? 'bg-emerald-600 text-white border-b-2 border-emerald-800 shadow-sm'
                  : 'text-[#6b4423] hover:text-slate-900'
              }`}
            >
              <Trees className="w-4 h-4 shrink-0" />
              <span>Arenas ({profile.ownedThemes.length}/4)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('skins')}
              className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'skins'
                  ? 'bg-blue-600 text-white border-b-2 border-blue-900 shadow-sm'
                  : 'text-[#6b4423] hover:text-slate-900'
              }`}
            >
              <Palette className="w-4 h-4 shrink-0" />
              <span>Skins ({profile.ownedSkins.length}/4)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'upgrades'
                  ? 'bg-rose-600 text-white border-b-2 border-rose-900 shadow-sm'
                  : 'text-[#6b4423] hover:text-slate-900'
              }`}
            >
              <ArrowUpCircle className="w-4 h-4 shrink-0" />
              <span>Flock Lab</span>
            </button>
          </div>

          {tab === 'arenas' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(Object.keys(ARENA_THEMES) as ArenaThemeId[]).map((id) => {
                const item = ARENA_THEMES[id];
                const owned = profile.ownedThemes.includes(id);
                const equipped = profile.equippedTheme === id;
                const canAfford = profile.coins >= item.price;

                return (
                  <div
                    key={id}
                    className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 ${
                      equipped
                        ? 'bg-emerald-50 border-emerald-500'
                        : 'bg-[#f8f1df] border-[#dec89c]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="w-12 h-12 rounded-2xl shrink-0 border-2 border-black/15 shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${item.swatchPrimary} 0%, ${item.swatchPrimary} 55%, ${item.swatchSecondary} 55%, ${item.swatchSecondary} 100%)`,
                        }}
                      />
                      <div className="min-w-0">
                        <div className="font-display text-base font-bold text-slate-900">
                          {item.name}
                        </div>
                        <p className="text-xs text-[#5c3d1e] mt-0.5 leading-snug">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#e5d5b0]">
                      <span className="font-mono text-xs font-bold text-[#6b4423] tabular-nums">
                        {owned ? (equipped ? 'Equipped' : 'Owned') : `${item.price} Coins`}
                      </span>
                      {owned ? (
                        <button
                          type="button"
                          disabled={equipped}
                          onClick={() => onEquipTheme(id)}
                          className={`min-h-[38px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                            equipped
                              ? 'bg-emerald-600 text-white cursor-default'
                              : 'bg-slate-800 hover:bg-slate-700 text-white'
                          }`}
                        >
                          {equipped && <Check className="w-3.5 h-3.5" />}
                          <span>{equipped ? 'Active' : 'Equip'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyTheme(id)}
                          className="min-h-[38px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 border-b-2 border-amber-600 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          Unlock ({item.price})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : tab === 'skins' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(Object.keys(FLOCK_SKINS) as FlockSkinId[]).map((id) => {
                const item = FLOCK_SKINS[id];
                const owned = profile.ownedSkins.includes(id);
                const equipped = profile.equippedSkin === id;
                const canAfford = profile.coins >= item.price;

                return (
                  <div
                    key={id}
                    className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 ${
                      equipped ? 'bg-blue-50 border-blue-500' : 'bg-[#f8f1df] border-[#dec89c]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="w-12 h-12 rounded-2xl shrink-0 border-2 border-black/15 shadow-inner flex items-center justify-center"
                        style={{ backgroundColor: item.swatchWool }}
                      >
                        <div
                          className="w-5 h-5 rounded-full border-2 border-white shadow"
                          style={{ backgroundColor: item.swatchAccent }}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-base font-bold text-slate-900">
                          {item.name}
                        </div>
                        <p className="text-xs text-[#5c3d1e] mt-0.5 leading-snug">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#e5d5b0]">
                      <span className="font-mono text-xs font-bold text-[#6b4423] tabular-nums">
                        {owned ? (equipped ? 'Equipped' : 'Owned') : `${item.price} Coins`}
                      </span>
                      {owned ? (
                        <button
                          type="button"
                          disabled={equipped}
                          onClick={() => onEquipSkin(id)}
                          className={`min-h-[38px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                            equipped
                              ? 'bg-blue-600 text-white cursor-default'
                              : 'bg-slate-800 hover:bg-slate-700 text-white'
                          }`}
                        >
                          {equipped && <Check className="w-3.5 h-3.5" />}
                          <span>{equipped ? 'Active' : 'Equip'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuySkin(id)}
                          className="min-h-[38px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 border-b-2 border-amber-600 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          Unlock ({item.price})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl bg-[#f5ebd0] border border-[#dec89c] px-3.5 py-2 text-xs font-semibold text-[#5c3d1e]">
                Flock Lab boosts apply in <strong className="text-slate-900">Solo, Campaign &amp; Endless Waves</strong>. Online 1v1 stays symmetrical &amp; 100% Fair Play.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FLOCK_UPGRADE_ORDER.map((id) => {
                  const cfg = FLOCK_UPGRADES[id];
                  const level = profile.upgrades[id] ?? 0;
                  const maxLevel = cfg.costs.length;
                  const isMax = level >= maxLevel;
                  const nextCost = isMax ? 0 : cfg.costs[level];
                  const canAfford = !isMax && profile.coins >= nextCost;

                  return (
                    <div
                      key={id}
                      className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 ${
                        isMax ? 'bg-emerald-50 border-emerald-500' : 'bg-[#f8f1df] border-[#dec89c]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-base font-bold text-slate-900">
                            {cfg.name}
                          </span>
                          <span className="font-mono text-xs font-bold text-rose-700 tabular-nums">
                            Lv.{level + 1}/{maxLevel + 1}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-emerald-800 mt-0.5">
                          {cfg.perLevelLabel} per rank
                        </div>
                        <p className="text-xs text-[#5c3d1e] mt-1 leading-snug">
                          {cfg.description}
                        </p>
                        <div className="flex items-center gap-1.5 mt-2.5">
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

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#e5d5b0]">
                        <span className="font-mono text-xs font-bold text-[#6b4423] tabular-nums">
                          {isMax ? 'Max Rank' : `${nextCost} Coins`}
                        </span>
                        <button
                          type="button"
                          disabled={isMax || !canAfford || !onBuyUpgrade}
                          onClick={() => onBuyUpgrade?.(id)}
                          className={`min-h-[38px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                            isMax
                              ? 'bg-emerald-600 text-white cursor-default'
                              : 'bg-amber-400 hover:bg-amber-300 disabled:opacity-45 border-b-2 border-amber-600 text-slate-950'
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
                              <span>Upgrade</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface DailyRewardsModalProps {
  profile: PlayerProfile;
  onClose: () => void;
  onClaimNormal: () => void;
  onClaimDoubleWithAd: () => void;
}

export function DailyRewardsModal({
  profile,
  onClose,
  onClaimNormal,
  onClaimDoubleWithAd,
}: DailyRewardsModalProps) {
  const claimable = canClaimDailyReward(profile);
  const currentDay = profile.dailyStreakDay % DAILY_LOGIN_REWARDS.length;
  const todayReward = DAILY_LOGIN_REWARDS[currentDay];

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Login Rewards"
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#fffdf7] border-4 border-[#854d0e] shadow-2xl overflow-hidden text-slate-900">
        <div className="px-5 py-4 bg-gradient-to-b from-[#6d3b14] to-[#4f290d] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold leading-tight">Daily Flock Bonus</h2>
              <div className="text-xs text-amber-200">
                Return every day to climb up to +350 Wool Coins
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close daily rewards"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {DAILY_LOGIN_REWARDS.map((amount, idx) => {
              const isPast = idx < currentDay;
              const isToday = idx === currentDay;
              return (
                <div
                  key={idx}
                  className={`rounded-2xl p-2.5 text-center border-2 flex flex-col items-center justify-between gap-1 ${
                    isToday && claimable
                      ? 'bg-amber-100 border-amber-500 shadow-sm'
                      : isPast
                        ? 'bg-emerald-50 border-emerald-300 opacity-85'
                        : 'bg-[#f5ebd0] border-[#dec89c]'
                  }`}
                >
                  <span className="text-[11px] font-bold text-[#6b4423]">Day {idx + 1}</span>
                  <div className="w-7 h-7 rounded-full bg-amber-400/25 flex items-center justify-center">
                    {isPast ? (
                      <Check className="w-4 h-4 text-emerald-700" />
                    ) : (
                      <Coins className="w-4 h-4 text-amber-600" />
                    )}
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                    +{amount}
                  </span>
                </div>
              );
            })}
          </div>

          {claimable ? (
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClaimNormal}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#efe2c4] hover:bg-[#e5d2a7] border-b-3 border-[#cbb78c] text-slate-900 font-bold text-sm cursor-pointer whitespace-nowrap"
              >
                Claim +{todayReward} Coins
              </button>
              <button
                type="button"
                onClick={onClaimDoubleWithAd}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-gradient-to-b from-indigo-500 to-indigo-700 hover:from-indigo-400 border-b-4 border-indigo-950 text-white font-display font-bold text-base inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Gift className="w-4 h-4" />
                <span>Watch Ad for +{todayReward * 2}</span>
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-center text-sm font-bold text-emerald-900">
              Today’s bonus is claimed! Come back tomorrow for Day {currentDay + 1}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface QuestsModalProps {
  profile: PlayerProfile;
  onClose: () => void;
  onClaimQuest: (questId: string) => void;
}

export function QuestsModal({ profile, onClose, onClaimQuest }: QuestsModalProps) {
  const league = getLeagueForTrophies(profile.trophies);
  const lvl = getLevelFromXp(profile.xp);

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Quests and League Rank"
    >
      <div className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl bg-[#fffdf7] border-4 border-[#854d0e] shadow-2xl overflow-hidden text-slate-900">
        <div className="px-5 py-4 bg-gradient-to-b from-[#6d3b14] to-[#4f290d] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-400 text-slate-950 flex items-center justify-center">
              <ScrollText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold leading-tight">
                Daily Quests &amp; League
              </h2>
              <div className="text-xs text-amber-200 tabular-nums">
                Level {lvl.level} Shepherd · {profile.trophies} Trophies · {league.name}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quests"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Shepherd XP & Trophy League Bar */}
          <div className="rounded-2xl bg-[#f5ebd0] border border-[#dec89c] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-600" />
                <span className="font-display font-bold text-base text-slate-900">
                  {league.name}
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-[#6b4423] tabular-nums">
                {profile.trophies} Trophies
                {league.nextTrophies ? ` / ${league.nextTrophies}` : ' · Max Tier'}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1">
              {LEAGUE_TIERS.map((t) => {
                const reached = profile.trophies >= t.minTrophies;
                return (
                  <div
                    key={t.name}
                    className={`rounded-lg py-1.5 px-1 text-center text-[10px] font-bold ${
                      reached ? 'bg-amber-400 text-slate-950' : 'bg-white/70 text-slate-500'
                    }`}
                  >
                    {t.name.split(' ').pop()}
                  </div>
                );
              })}
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-bold text-[#5c3d1e] mb-1 tabular-nums">
                <span>Shepherd Level {lvl.level} (+50 Coins on Level Up)</span>
                <span>
                  {lvl.currentLevelXp}/{lvl.nextLevelXp} XP
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#e3d2ab] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-green-400 transition-all"
                  style={{ width: `${lvl.pct}%` }}
                />
              </div>
            </div>
          </div>

          {/* 3 Daily Quests */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Today’s Quests
              </h3>
              <span className="text-xs font-semibold text-[#6b4423]">
                Resets daily at midnight
              </span>
            </div>

            {profile.quests.map((q) => {
              const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
              const ready = !q.claimed && q.progress >= q.target;

              return (
                <div
                  key={q.id}
                  className={`rounded-2xl p-3.5 border-2 flex items-center justify-between gap-3 ${
                    ready
                      ? 'bg-emerald-50 border-emerald-500'
                      : q.claimed
                        ? 'bg-[#f4ebd4]/60 border-[#e5d5b0] opacity-75'
                        : 'bg-white border-[#dec89c]'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-sm font-bold text-slate-900">
                      <span className="truncate">{q.title}</span>
                      <span className="font-mono text-xs text-amber-700 tabular-nums shrink-0">
                        +{q.rewardCoins} Coins
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-[#efe2c4] overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] font-bold text-[#6b4423] tabular-nums shrink-0">
                        {q.progress}/{q.target}
                      </span>
                    </div>
                  </div>

                  {q.claimed ? (
                    <span className="shrink-0 text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                      <Check className="w-4 h-4" />
                      <span>Claimed</span>
                    </span>
                  ) : ready ? (
                    <button
                      type="button"
                      onClick={() => onClaimQuest(q.id)}
                      className="shrink-0 min-h-[40px] px-4 rounded-xl bg-gradient-to-b from-[#22c55e] to-[#16a34a] border-b-3 border-[#14532d] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Claim
                    </button>
                  ) : (
                    <Trophy className="w-5 h-5 text-[#cbb78c] shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
