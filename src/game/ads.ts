export type AdConsentChoice = 'personalized' | 'non-personalized';

export type RewardedPlacement =
  | 'solo_starting_mana_boost'
  | 'post_match_double_coins'
  | 'daily_reward_double'
  | 'shop_free_coin_chest';

export interface AdRuntimeConfig {
  adsenseClient: string;
  bannerSlot: string;
  testMode: boolean;
  adsEnabled: boolean;
  adsTxtReady: boolean;
  playStoreLinked: boolean;
}

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>> & {
      requestNonPersonalizedAds?: 0 | 1;
    };
    adConfig?: (opts: {
      preloadAdBreaks?: 'on' | 'auto';
      sound?: 'on' | 'off';
      onReady?: () => void;
    }) => void;
    adBreak?: (opts: {
      type: 'start' | 'pause' | 'next' | 'browse' | 'reward';
      name: string;
      beforeAd?: () => void;
      afterAd?: () => void;
      beforeReward?: (showAdFn: () => void) => void;
      adDismissed?: () => void;
      adViewed?: () => void;
      adBreakDone?: (placementInfo: {
        breakStatus: string;
      }) => void;
    }) => void;
  }
}

const CONSENT_KEY = 'wool_clash_ad_consent_v1';
const INTERSTITIAL_COOLDOWN_MS = 90_000;

let runtimeConfig: AdRuntimeConfig = {
  adsenseClient:
    typeof import.meta.env.VITE_ADSENSE_CLIENT === 'string' &&
    /^ca-pub-\d{10,20}$/.test(import.meta.env.VITE_ADSENSE_CLIENT.trim())
      ? import.meta.env.VITE_ADSENSE_CLIENT.trim()
      : '',
  bannerSlot:
    typeof import.meta.env.VITE_ADSENSE_BANNER_SLOT === 'string' &&
    /^\d{6,16}$/.test(import.meta.env.VITE_ADSENSE_BANNER_SLOT.trim())
      ? import.meta.env.VITE_ADSENSE_BANNER_SLOT.trim()
      : '',
  testMode: String(import.meta.env.VITE_AD_TEST_MODE || '').toLowerCase() === 'true',
  adsEnabled: true,
  adsTxtReady: false,
  playStoreLinked: false,
};

let scriptLoaded = false;
let lastInterstitialAt = 0;
let completedMatchesSinceAd = 0;

export function getStoredAdConsent(): AdConsentChoice | null {
  try {
    const val = localStorage.getItem(CONSENT_KEY);
    if (val === 'personalized' || val === 'non-personalized') return val;
  } catch {
    // Ignore storage read failures
  }
  return null;
}

export function setStoredAdConsent(choice: AdConsentChoice) {
  try {
    localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // Ignore storage write failures
  }
  if (typeof window !== 'undefined') {
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = choice === 'non-personalized' ? 1 : 0;
  }
}

export function getAdRuntimeConfig(): AdRuntimeConfig {
  return runtimeConfig;
}

export async function initAdService(muted: boolean): Promise<AdRuntimeConfig> {
  try {
    const res = await fetch('/api/config', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as Partial<AdRuntimeConfig>;
      runtimeConfig = {
        adsenseClient:
          typeof data.adsenseClient === 'string' && /^ca-pub-\d{10,20}$/.test(data.adsenseClient)
            ? data.adsenseClient
            : runtimeConfig.adsenseClient,
        bannerSlot:
          typeof data.bannerSlot === 'string' && /^\d{6,16}$/.test(data.bannerSlot)
            ? data.bannerSlot
            : runtimeConfig.bannerSlot,
        testMode: typeof data.testMode === 'boolean' ? data.testMode : runtimeConfig.testMode,
        adsEnabled: typeof data.adsEnabled === 'boolean' ? data.adsEnabled : true,
        adsTxtReady: Boolean(data.adsTxtReady),
        playStoreLinked: Boolean(data.playStoreLinked),
      };
    }
  } catch {
    // Offline fallback uses build-time env configuration
  }

  const consent = getStoredAdConsent() ?? 'non-personalized';
  window.adsbygoogle = window.adsbygoogle || [];
  window.adsbygoogle.requestNonPersonalizedAds = consent === 'non-personalized' ? 1 : 0;

  if (runtimeConfig.adsenseClient && !scriptLoaded && navigator.onLine) {
    scriptLoaded = true;
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
      runtimeConfig.adsenseClient,
    )}`;
    if (runtimeConfig.testMode) {
      script.setAttribute('data-adbreak-test', 'on');
    }
    script.onload = () => {
      window.adConfig?.({
        preloadAdBreaks: 'on',
        sound: muted ? 'off' : 'on',
      });
    };
    document.head.appendChild(script);
  }

  return runtimeConfig;
}

export function syncAdSoundState(muted: boolean) {
  window.adConfig?.({ sound: muted ? 'off' : 'on' });
}

export function recordMatchCompleted() {
  completedMatchesSinceAd += 1;
}

export function shouldShowPostMatchInterstitial(): boolean {
  const now = Date.now();
  // Never interrupt the very first match; cap at once per 2 matches and >=90s apart
  if (completedMatchesSinceAd < 2) return false;
  if (now - lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) return false;
  return true;
}

export function markInterstitialShown() {
  lastInterstitialAt = Date.now();
  completedMatchesSinceAd = 0;
}

export function triggerNativeOrFallbackInterstitial(opts: {
  onOpenFallback: () => void;
  onComplete: () => void;
}) {
  markInterstitialShown();

  if (runtimeConfig.adsenseClient && typeof window.adBreak === 'function') {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      opts.onComplete();
    };
    window.adBreak({
      type: 'next',
      name: 'post_match_interstitial',
      adBreakDone: () => finish(),
    });
    // Safety fallback timeout if ad tag does not respond
    window.setTimeout(finish, 4000);
    return;
  }

  opts.onOpenFallback();
}

export function triggerNativeOrFallbackRewarded(opts: {
  placement: RewardedPlacement;
  onOpenFallback: () => void;
  onRewardEarned: () => void;
  onDismissed: () => void;
}) {
  if (runtimeConfig.adsenseClient && typeof window.adBreak === 'function') {
    let rewardAvailable = false;
    window.adBreak({
      type: 'reward',
      name: opts.placement,
      beforeReward: (showAdFn) => {
        rewardAvailable = true;
        showAdFn();
      },
      adViewed: () => opts.onRewardEarned(),
      adDismissed: () => opts.onDismissed(),
      adBreakDone: (info) => {
        if (!rewardAvailable || info.breakStatus === 'notReady' || info.breakStatus === 'error') {
          opts.onOpenFallback();
        }
      },
    });
    return;
  }

  opts.onOpenFallback();
}
