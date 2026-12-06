import { Check, Copy, ExternalLink, Gift, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type AdConsentChoice,
  getAdRuntimeConfig,
  getStoredAdConsent,
  type RewardedPlacement,
  setStoredAdConsent,
} from '../game/ads';

interface AdBreakModalProps {
  kind: 'interstitial' | 'rewarded';
  rewardPlacement?: RewardedPlacement;
  rewardLabel?: string;
  onComplete: (rewarded: boolean) => void;
  onCancel: () => void;
}

const REWARD_COPY: Record<
  RewardedPlacement,
  { title: string; cta: string; subtitle: string }
> = {
  solo_starting_mana_boost: {
    title: 'Earn +2 Starting Mana',
    cta: 'Claim +2 Mana Boost',
    subtitle: 'Begin your next Solo or Campaign match with 6 Mana ready for an opening spell.',
  },
  post_match_double_coins: {
    title: 'Double Match Wool Coins',
    cta: 'Claim 2× Coins',
    subtitle: 'Double your Wool Coins from this battle to unlock 3D Arenas and Flock Skins faster.',
  },
  daily_reward_double: {
    title: 'Double Daily Login Bonus',
    cta: 'Claim 2× Daily Bonus',
    subtitle: 'Collect twice as many Wool Coins for today’s login streak reward.',
  },
  shop_free_coin_chest: {
    title: 'Open Free Coin Chest',
    cta: 'Claim +75 Wool Coins',
    subtitle: 'Sponsor gift chest filled with 75 Wool Coins for the Meadow Shop.',
  },
};

export function AdBreakModal({
  kind,
  rewardPlacement = 'solo_starting_mana_boost',
  rewardLabel,
  onComplete,
  onCancel,
}: AdBreakModalProps) {
  const initialSec = kind === 'rewarded' ? 5 : 3;
  const [secondsLeft, setSecondsLeft] = useState(initialSec);

  useEffect(() => {
    setSecondsLeft(initialSec);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [initialSec, kind, rewardPlacement]);

  const canFinish = secondsLeft === 0;
  const copy = REWARD_COPY[rewardPlacement];

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={kind === 'rewarded' ? 'Rewarded Advertisement' : 'Sponsored Break'}
    >
      <div className="w-full max-w-md rounded-3xl bg-[#fffdf7] border-4 border-[#854d0e] shadow-2xl overflow-hidden">
        <div className="bg-slate-900 px-5 py-3 flex items-center justify-between text-white">
          <span className="text-xs font-bold tracking-wide text-amber-300">
            {kind === 'rewarded' ? 'Rewarded Sponsor Break' : 'Sponsored Break'}
          </span>
          <span className="font-mono text-xs font-bold tabular-nums text-slate-300">
            {canFinish ? 'Ready' : `${secondsLeft}s`}
          </span>
        </div>

        <div className="p-6 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 border-2 border-amber-700 flex items-center justify-center text-slate-950 shadow-md mb-4">
            {kind === 'rewarded' ? <Gift className="w-7 h-7" /> : <Sparkles className="w-7 h-7" />}
          </div>

          <h3 className="font-display text-2xl font-bold text-slate-900">
            {kind === 'rewarded' ? rewardLabel || copy.title : 'Quick Meadow Break'}
          </h3>
          <p className="text-sm text-[#5c3d1e] mt-1.5 leading-relaxed">
            {kind === 'rewarded'
              ? copy.subtitle
              : 'Thanks for playing Wool Clash! Your next match is ready right after this short break.'}
          </p>

          <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
            {kind === 'rewarded' && (
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 min-h-[46px] rounded-xl bg-[#efe2c4] hover:bg-[#e5d3aa] text-[#5c3d1e] font-bold text-sm cursor-pointer whitespace-nowrap"
              >
                No Thanks
              </button>
            )}
            <button
              type="button"
              disabled={!canFinish}
              onClick={() => onComplete(kind === 'rewarded')}
              className="flex-1 min-h-[46px] rounded-xl bg-gradient-to-b from-[#22c55e] to-[#16a34a] disabled:opacity-55 border-b-4 border-[#14532d] text-white font-display font-bold text-base cursor-pointer whitespace-nowrap"
            >
              {canFinish
                ? kind === 'rewarded'
                  ? copy.cta
                  : 'Continue to Match'
                : `Wait ${secondsLeft}s...`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PrivacyAndAdsModalProps {
  onClose: () => void;
}

export function PrivacyAndAdsModal({ onClose }: PrivacyAndAdsModalProps) {
  const [consent, setConsent] = useState<AdConsentChoice>(
    () => getStoredAdConsent() ?? 'non-personalized',
  );
  const [copiedPrivacy, setCopiedPrivacy] = useState(false);
  const adCfg = getAdRuntimeConfig();
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const privacyUrl = `${origin}/privacy`;

  const handleSelect = (choice: AdConsentChoice) => {
    setConsent(choice);
    setStoredAdConsent(choice);
  };

  const handleCopyPrivacy = () => {
    navigator.clipboard?.writeText(privacyUrl).catch(() => {});
    setCopiedPrivacy(true);
    window.setTimeout(() => setCopiedPrivacy(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Privacy Policy and Ad Settings"
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#fffdf7] border-4 border-[#854d0e] shadow-2xl p-6 text-slate-900">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#dec89c]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-700" />
            <h2 className="font-display text-xl font-bold">Privacy, Ads &amp; Store Setup</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy settings"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#efe2c4] hover:bg-[#e3d2ab] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm text-[#4a3219] leading-relaxed">
          <p>
            <strong>Wool Clash: Sheep Fight</strong> stores coins, unlocked 3D themes, flock skins,
            campaign stars, and match stats locally on your device. No account registration or
            personal contacts are required to play.
          </p>
          <p>
            Online 1v1 transmits only your display nickname and real-time match actions over
            encrypted WebSockets. Rewarded ads are always optional and never give pay-to-win
            advantages in Online 1v1.
          </p>
        </div>

        <div className="mt-5 rounded-2xl bg-[#f5ebd0] border border-[#dec89c] p-4">
          <div className="text-xs font-bold text-[#78350f] mb-2">
            Ad Personalization Preference
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleSelect('non-personalized')}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border-2 cursor-pointer ${
                consent === 'non-personalized'
                  ? 'bg-emerald-600 border-emerald-800 text-white'
                  : 'bg-white border-[#dec89c] text-slate-800'
              }`}
            >
              Non-Personalized Ads (Privacy First)
            </button>
            <button
              type="button"
              onClick={() => handleSelect('personalized')}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border-2 cursor-pointer ${
                consent === 'personalized'
                  ? 'bg-emerald-600 border-emerald-800 text-white'
                  : 'bg-white border-[#dec89c] text-slate-800'
              }`}
            >
              Personalized Ads
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-2xl bg-white border border-[#dec89c] p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#78350f]">Play Store &amp; Monetization Links</span>
            <a
              href="/privacy"
              target="_blank"
              rel="noreferrer"
              className="text-emerald-700 hover:text-emerald-900 font-bold inline-flex items-center gap-1"
            >
              <span>Open /privacy</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="flex items-center justify-between gap-2 bg-[#f5ebd0] rounded-xl px-3 py-2">
            <span className="font-mono text-[11px] text-slate-800 truncate">{privacyUrl}</span>
            <button
              type="button"
              onClick={handleCopyPrivacy}
              className="shrink-0 min-h-[32px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedPrivacy ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedPrivacy ? 'Copied' : 'Copy URL'}</span>
            </button>
          </div>

          <div className="divide-y divide-[#efe2c4] text-[#4a3219]">
            <div className="py-1.5 flex items-center justify-between">
              <span>Google AdSense / H5 Games Ads</span>
              <span className="font-bold">
                {adCfg.adsenseClient ? 'Live' : 'Preview Mode'}
              </span>
            </div>
            <div className="py-1.5 flex items-center justify-between">
              <span>Seller Authorization (/ads.txt)</span>
              <span className="font-bold">{adCfg.adsTxtReady ? 'Configured' : 'Needs Publisher ID'}</span>
            </div>
            <div className="py-1.5 flex items-center justify-between">
              <span>Play Store TWA Asset Links</span>
              <span className="font-bold">
                {adCfg.playStoreLinked ? 'Verified' : 'Needs SHA-256'}
              </span>
            </div>
            <div className="py-1.5 flex items-center justify-between">
              <span>Rewarded Ad Placements Active</span>
              <span className="font-mono font-bold tabular-nums">4 Placements</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[46px] rounded-xl bg-gradient-to-b from-[#22c55e] to-[#16a34a] border-b-4 border-[#14532d] text-white font-display font-bold text-base cursor-pointer"
        >
          Save &amp; Close
        </button>
      </div>
    </div>
  );
}
