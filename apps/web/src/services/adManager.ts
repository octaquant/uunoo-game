/**
 * UUNOO Universal Ad & Portal SDK Bridge
 * Automatically detects and connects to:
 *  1. CrazyGames SDK v3 (window.CrazyGames.SDK)
 *  2. Google AdSense H5 Games Ads (window.adBreak)
 *  3. Local/Preview Interactive Demo Fallback (RewardedAdModal)
 *
 * Zero code changes needed when moving from localhost -> CrazyGames -> Own Domain with AdSense!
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

export type AdProvider = 'crazygames' | 'adsense_h5' | 'demo';

export function detectAdProvider(): AdProvider {
  if (typeof window === 'undefined') return 'demo';
  if (window.CrazyGames?.SDK?.ad) return 'crazygames';
  if (typeof window.adBreak === 'function') return 'adsense_h5';
  return 'demo';
}

/**
 * Notify portal SDKs (CrazyGames / Telegram) when gameplay starts, stops, or player wins.
 */
export const portalLifecycle = {
  init() {
    try {
      window.Telegram?.WebApp?.ready?.();
      window.Telegram?.WebApp?.expand?.();
    } catch {
      // Ignore outside Telegram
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
 * Requests a live Rewarded Video Ad from CrazyGames or Google H5 Games Ads.
 * Returns true if handled natively by an external ad network, or false to fall back to the built-in preview modal.
 */
export function tryShowNativeRewardedAd(
  placementName: string,
  onRewardGranted: () => void,
  onSkippedOrFailed?: () => void
): boolean {
  const provider = detectAdProvider();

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
