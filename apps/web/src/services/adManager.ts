import { Capacitor } from '@capacitor/core';
import { AdMob } from '@capacitor-community/admob';

/**
 * UUNOO Universal Ad & Portal SDK Bridge
 * Automatically detects and connects to:
 *  1. Native Android / iOS App via Capacitor + Google AdMob (@capacitor-community/admob)
 *  2. CrazyGames SDK v3 (window.CrazyGames.SDK)
 *  3. Google AdSense H5 Games Ads (window.adBreak)
 *  4. Local/Preview Interactive Demo Fallback (RewardedAdModal)
 */

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: {
        ad?: {
          requestAd: (
            type: 'midgame' | 'rewarded',
            callbacks: {
              adStarted?: () => void;
              adFinished?: () => void;
              adError?: (error: unknown) => void;
            }
          ) => void;
        };
        game?: {
          gameplayStart?: () => void;
          gameplayStop?: () => void;
          happytime?: () => void;
        };
      };
    };
    adBreak?: (config: {
      type: 'start' | 'pause' | 'next' | 'browse' | 'reward';
      name: string;
      beforeAd?: () => void;
      afterAd?: () => void;
      beforeReward?: (showAdFn: () => void) => void;
      adDismissed?: () => void;
      adViewed?: () => void;
      adBreakDone?: (placementInfo: unknown) => void;
    }) => void;
    Telegram?: {
      WebApp?: {
        ready?: () => void;
        expand?: () => void;
      };
    };
  }
}

// Official Google AdMob Test Unit IDs (replace via VITE_ADMOB_* env vars for production store builds)
const ADMOB_REWARDED_ID =
  import.meta.env.VITE_ADMOB_REWARDED_ID || 'ca-app-pub-3940256099942544/5224354917';
const ADMOB_INTERSTITIAL_ID =
  import.meta.env.VITE_ADMOB_INTERSTITIAL_ID || 'ca-app-pub-3940256099942544/1033173712';

let admobInitialized = false;

export type AdProvider = 'admob_native' | 'crazygames' | 'adsense_h5' | 'demo';

export function detectAdProvider(): AdProvider {
  if (typeof window === 'undefined') return 'demo';
  if (Capacitor.isNativePlatform()) return 'admob_native';
  if (window.CrazyGames?.SDK?.ad) return 'crazygames';
  if (typeof window.adBreak === 'function') return 'adsense_h5';
  return 'demo';
}

/**
 * Notify portal / native SDKs (AdMob / CrazyGames / Telegram) on lifecycle events.
 */
export const portalLifecycle = {
  async init() {
    try {
      window.Telegram?.WebApp?.ready?.();
      window.Telegram?.WebApp?.expand?.();
    } catch {
      // Ignore outside Telegram
    }

    if (Capacitor.isNativePlatform() && !admobInitialized) {
      try {
        await AdMob.initialize({
          initializeForTesting: !import.meta.env.VITE_ADMOB_REWARDED_ID,
        });
        admobInitialized = true;
      } catch {
        // Ignore AdMob init failure in preview
      }
    }
  },
  gameplayStart() {
    try {
      window.CrazyGames?.SDK?.game?.gameplayStart?.();
    } catch {
      // Ignore outside portal
    }
  },
  gameplayStop() {
    try {
      window.CrazyGames?.SDK?.game?.gameplayStop?.();
    } catch {
      // Ignore outside portal
    }
  },
  happytime() {
    try {
      window.CrazyGames?.SDK?.game?.happytime?.();
    } catch {
      // Ignore outside portal
    }
  },
};

/**
 * Requests a live Rewarded Video Ad from Native AdMob, CrazyGames, or Google H5 Games Ads.
 * Returns true if handled natively by an external ad network, or false to fall back to the built-in preview modal.
 */
export function tryShowNativeRewardedAd(
  placementName: string,
  onRewardGranted: () => void,
  onSkippedOrFailed?: () => void
): boolean {
  const provider = detectAdProvider();

  if (provider === 'admob_native') {
    (async () => {
      try {
        await AdMob.prepareRewardVideoAd({
          adId: ADMOB_REWARDED_ID,
          isTesting: !import.meta.env.VITE_ADMOB_REWARDED_ID,
        });
        const reward = await AdMob.showRewardVideoAd();
        if (reward) {
          onRewardGranted();
        } else {
          onSkippedOrFailed?.();
        }
      } catch {
        onSkippedOrFailed?.();
      }
    })();
    return true;
  }

  if (provider === 'crazygames' && window.CrazyGames?.SDK?.ad) {
    window.CrazyGames.SDK.ad.requestAd('rewarded', {
      adFinished: () => onRewardGranted(),
      adError: () => onSkippedOrFailed?.(),
    });
    return true;
  }

  if (provider === 'adsense_h5' && typeof window.adBreak === 'function') {
    window.adBreak({
      type: 'reward',
      name: placementName,
      beforeReward: (showAdFn) => showAdFn(),
      adViewed: () => onRewardGranted(),
      adDismissed: () => onSkippedOrFailed?.(),
    });
    return true;
  }

  return false;
}

/**
 * Policy-compliant between-match interstitial (NEVER called during active card play!).
 */
export function showBetweenMatchAd(placementName = 'between_matches') {
  const provider = detectAdProvider();

  if (provider === 'admob_native') {
    (async () => {
      try {
        await AdMob.prepareInterstitial({
          adId: ADMOB_INTERSTITIAL_ID,
          isTesting: !import.meta.env.VITE_ADMOB_INTERSTITIAL_ID,
        });
        await AdMob.showInterstitial();
      } catch {
        // Ignore ad load failure
      }
    })();
    return;
  }

  if (provider === 'crazygames' && window.CrazyGames?.SDK?.ad) {
    window.CrazyGames.SDK.ad.requestAd('midgame', {});
    return;
  }

  if (provider === 'adsense_h5' && typeof window.adBreak === 'function') {
    window.adBreak({
      type: 'next',
      name: placementName,
    });
  }
}
