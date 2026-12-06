import { Gift } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { getAdRuntimeConfig } from '../game/ads';

interface AdBannerProps {
  onOpenPrivacy: () => void;
  onOpenFreeCoins?: () => void;
}

export function AdBanner({ onOpenPrivacy, onOpenFreeCoins }: AdBannerProps) {
  const pushedRef = useRef(false);
  const cfg = getAdRuntimeConfig();
  const hasLiveSlot = Boolean(cfg.adsenseClient && cfg.bannerSlot);

  useEffect(() => {
    if (!hasLiveSlot || pushedRef.current) return;
    pushedRef.current = true;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ignore AdSense push errors when blocked or offline
    }
  }, [hasLiveSlot]);

  return (
    <div className="w-full rounded-2xl bg-[#f5ebd0] border-2 border-[#dec89c] px-3 py-2.5 flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[11px] font-semibold text-[#6b4423]">
        <span>Sponsored · Wool Clash</span>
        <div className="flex items-center gap-3">
          <a href="/privacy" target="_blank" rel="noreferrer" className="underline hover:text-slate-900">
            Privacy Policy
          </a>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="underline hover:text-slate-900 cursor-pointer"
          >
            Ad &amp; Store Settings
          </button>
        </div>
      </div>

      {hasLiveSlot ? (
        <div className="w-full min-h-[60px] flex items-center justify-center overflow-hidden rounded-xl bg-white/70">
          <ins
            className="adsbygoogle block w-full"
            style={{ display: 'block', minHeight: 60 }}
            data-ad-client={cfg.adsenseClient}
            data-ad-slot={cfg.bannerSlot}
            data-ad-format="auto"
            data-full-width-responsive="true"
            data-adtest={cfg.testMode ? 'on' : undefined}
          />
        </div>
      ) : (
        <div className="w-full min-h-[56px] rounded-xl bg-gradient-to-r from-emerald-950/95 via-emerald-900/95 to-teal-900/95 border border-emerald-700/60 px-4 py-2 flex items-center justify-between gap-3 text-white">
          <div className="min-w-0">
            <div className="text-xs font-bold text-amber-300 truncate">
              Unlock 3D Arenas &amp; Golden Fleece Faster
            </div>
            <div className="text-[11px] text-emerald-100/85 truncate">
              Earn Wool Coins from Daily Quests, Campaign Bosses, or optional Rewarded Coin Chests.
            </div>
          </div>
          {onOpenFreeCoins && (
            <button
              type="button"
              onClick={onOpenFreeCoins}
              className="shrink-0 min-h-[36px] rounded-xl bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-bold text-slate-950 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>Free Coins</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
