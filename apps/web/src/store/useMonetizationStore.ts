import { create } from 'zustand';
import { soundEngine } from '@uunoo/assets';
import { tryShowNativeRewardedAd } from '../services/adManager';

const STORAGE_KEY = 'uunoo_monetization_v1';

interface PersistedEconomy {
  coins: number;
  dailyStreak: number;
  lastClaimDate: string | null;
  isVipAdFree: boolean;
}

function loadEconomy(): PersistedEconomy {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedEconomy>;
      return {
        coins: typeof parsed.coins === 'number' ? parsed.coins : 500,
        dailyStreak: typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 1,
        lastClaimDate: typeof parsed.lastClaimDate === 'string' ? parsed.lastClaimDate : null,
        isVipAdFree: Boolean(parsed.isVipAdFree),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    coins: 500,
    dailyStreak: 1,
    lastClaimDate: null,
    isVipAdFree: false,
  };
}

function saveEconomy(state: PersistedEconomy) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export interface RewardedAdRequest {
  title: string;
  subtitle: string;
  rewardCoins: number;
  onComplete?: () => void;
}

interface MonetizationState extends PersistedEconomy {
  shopModalOpen: boolean;
  rewardedAd: RewardedAdRequest | null;
  lastToast: string | null;

  addCoins: (amount: number, reason?: string) => void;
  claimDailyBonus: () => boolean;
  canClaimDailyBonus: () => boolean;
  toggleVipDemo: () => void;
  setShopModalOpen: (open: boolean) => void;
  openRewardedAd: (req: RewardedAdRequest) => void;
  closeRewardedAd: (completed: boolean) => void;
  clearMonetizationToast: () => void;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

const initial = loadEconomy();

export const useMonetizationStore = create<MonetizationState>((set, get) => ({
  ...initial,
  shopModalOpen: false,
  rewardedAd: null,
  lastToast: null,

  addCoins: (amount, reason) => {
    const nextCoins = Math.max(0, get().coins + amount);
    const next: PersistedEconomy = {
      coins: nextCoins,
      dailyStreak: get().dailyStreak,
      lastClaimDate: get().lastClaimDate,
      isVipAdFree: get().isVipAdFree,
    };
    saveEconomy(next);
    soundEngine.playCoinReward();
    set({
      coins: nextCoins,
      lastToast: reason ?? `+${amount} Coins added to your Vault!`,
    });
  },

  canClaimDailyBonus: () => get().lastClaimDate !== todayIso(),

  claimDailyBonus: () => {
    if (!get().canClaimDailyBonus()) return false;
    const streak = get().dailyStreak;
    const reward = 100 + Math.min(streak, 7) * 50;
    const nextStreak = streak >= 7 ? 1 : streak + 1;
    const next: PersistedEconomy = {
      coins: get().coins + reward,
      dailyStreak: nextStreak,
      lastClaimDate: todayIso(),
      isVipAdFree: get().isVipAdFree,
    };
    saveEconomy(next);
    soundEngine.playCoinReward();
    set({
      ...next,
      lastToast: `Day ${streak} Bonus Claimed: +${reward} Coins!`,
    });
    return true;
  },

  toggleVipDemo: () => {
    const nextVip = !get().isVipAdFree;
    const next: PersistedEconomy = {
      coins: get().coins,
      dailyStreak: get().dailyStreak,
      lastClaimDate: get().lastClaimDate,
      isVipAdFree: nextVip,
    };
    saveEconomy(next);
    set({
      isVipAdFree: nextVip,
      lastToast: nextVip
        ? 'VIP Ad-Free Pass Activated! All banner ads hidden.'
        : 'Standard Ad-Supported Mode restored.',
    });
  },

  setShopModalOpen: (open) => set({ shopModalOpen: open }),

  openRewardedAd: (req) => {
    const handledNatively = tryShowNativeRewardedAd(
      req.title.toLowerCase().replace(/\s+/g, '_'),
      () => {
        get().addCoins(req.rewardCoins, `Reward Unlocked: +${req.rewardCoins} Coins!`);
        req.onComplete?.();
      }
    );
    if (!handledNatively) {
      set({ rewardedAd: req });
    }
  },

  closeRewardedAd: (completed) => {
    const req = get().rewardedAd;
    set({ rewardedAd: null });
    if (completed && req) {
      get().addCoins(req.rewardCoins, `Reward Unlocked: +${req.rewardCoins} Coins!`);
      req.onComplete?.();
    }
  },

  clearMonetizationToast: () => set({ lastToast: null }),
}));
