import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import { soundEngine } from '@uunoo/assets';
import { useMonetizationStore } from '../../store/useMonetizationStore';

interface AdBannerSlotProps {
  slotId: string;
  variant?: 'leaderboard' | 'compact';
  className?: string;
}

export const AdBannerSlot: React.FC<AdBannerSlotProps> = ({
  slotId,
  variant = 'leaderboard',
  className = '',
}) => {
  const { isVipAdFree, setShopModalOpen } = useMonetizationStore();

  if (isVipAdFree) return null;

  return (
    <div
      data-ad-slot={slotId}
      className={`relative overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-r from-white via-amber-50/70 to-white px-3 py-1.5 sm:px-4 sm:py-2 flex items-center justify-between gap-3 shadow-sm ${
        variant === 'leaderboard' ? 'min-h-[48px] sm:min-h-[58px]' : 'min-h-[46px]'
      } ${className}`}
    >
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <span className="shrink-0 text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
          AD
        </span>
        <div className="min-w-0">
          <div className="text-[11px] sm:text-xs font-extrabold text-slate-800 truncate">
            Partner Sponsor Slot • Google AdSense / H5 Games Ready
          </div>
          <div className="text-[10px] text-slate-500 truncate hidden sm:block">
            728×90 Desktop / 320×50 Mobile Banner • Zero gameplay interruption
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          soundEngine.playButtonClick();
          setShopModalOpen(true);
        }}
        className="shrink-0 px-2.5 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-[10px] sm:text-[11px] font-extrabold text-amber-900 transition cursor-pointer flex items-center gap-1"
      >
        <Crown className="w-3 h-3 text-amber-600" />
        <span>No Ads</span>
      </button>
    </div>
  );
};

export const RewardedAdModal: React.FC = () => {
  const { rewardedAd, closeRewardedAd } = useMonetizationStore();
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    if (!rewardedAd) return;
    setSecondsLeft(5);
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [rewardedAd]);

  if (!rewardedAd) return null;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 backdrop-blur-lg p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Rewarded Video Ad"
    >
      <div className="liquid-glass-elevated rounded-3xl max-w-md w-full p-6 border border-amber-300 space-y-5 text-center relative overflow-hidden">
        <div className="flex items-center justify-between text-xs">
          <span className="px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-800 font-black uppercase tracking-wider text-[10px]">
            Rewarded Sponsor Video
          </span>
          {secondsLeft > 0 ? (
            <span className="font-mono font-bold text-slate-600">Reward in {secondsLeft}s</span>
          ) : (
            <span className="text-emerald-600 font-extrabold flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> Ready!
            </span>
          )}
        </div>

        <div className="relative h-40 rounded-2xl bg-gradient-to-br from-indigo-50 via-sky-50 to-amber-50 border border-indigo-200 flex flex-col items-center justify-center p-4 overflow-hidden">
          <div className="shimmer-bar absolute inset-0 pointer-events-none" />
          <Tv className="w-10 h-10 text-indigo-600 mb-2" />
          <div className="text-base font-extrabold text-slate-900">{rewardedAd.title}</div>
          <div className="text-xs text-slate-600 mt-1">{rewardedAd.subtitle}</div>
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-black">
            <Coins className="w-3.5 h-3.5 text-amber-600" />+{rewardedAd.rewardCoins} COINS
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-400 via-orange-400 to-emerald-500 transition-all duration-1000"
            style={{ width: `${((5 - secondsLeft) / 5) * 100}%` }}
          />
        </div>

        <div className="flex items-center gap-3">
          {secondsLeft > 0 ? (
            <button
              type="button"
              onClick={() => closeRewardedAd(false)}
              className="w-full py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
            >
              Skip (Forfeit Reward)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => closeRewardedAd(true)}
              className="liquid-btn-gold w-full py-3.5 rounded-2xl text-sm font-black tracking-wide cursor-pointer flex items-center justify-center gap-2"
            >
              <Gift className="w-4 h-4" />
              CLAIM +{rewardedAd.rewardCoins} COINS
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const MonetizationShopModal: React.FC = () => {
  const {
    shopModalOpen,
    setShopModalOpen,
    coins,
    dailyStreak,
    canClaimDailyBonus,
    claimDailyBonus,
    isVipAdFree,
    toggleVipDemo,
    openRewardedAd,
    addCoins,
  } = useMonetizationStore();

  if (!shopModalOpen) return null;

  const canClaim = canClaimDailyBonus();
  const nextDailyReward = 100 + Math.min(dailyStreak, 7) * 50;

  return (
    <div
      className="fixed inset-0 z-[950] flex items-center justify-center bg-slate-900/45 backdrop-blur-md p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="UUNOO Vault & Rewards"
    >
      <div className="liquid-glass-elevated rounded-3xl max-w-xl w-full max-h-[90dvh] overflow-y-auto thin-scroll p-5 sm:p-7 relative space-y-5 border border-amber-300">
        <button
          type="button"
          onClick={() => setShopModalOpen(false)}
          aria-label="Close Vault"
          className="absolute top-4 right-4 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 pr-10">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 flex items-center justify-center text-white shadow-md">
            <Coins className="w-6 h-6" />
          </div>
          <div>
            <h2
              className="text-xl font-extrabold text-slate-900"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              UUNOO Vault & Rewards
            </h2>
            <p className="text-xs text-slate-600">
              Balance:{' '}
              <span className="font-mono font-black text-amber-700">{coins.toLocaleString()} Coins</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="liquid-glass-panel rounded-2xl p-4 border border-emerald-200 bg-emerald-50/40 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                  Daily Streak • Day {dailyStreak}/7
                </span>
                <Gift className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-1">
                +{nextDailyReward} Free Coins
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Come back daily to multiply your coin chest.
              </p>
            </div>
            <button
              type="button"
              disabled={!canClaim}
              onClick={() => claimDailyBonus()}
              className={`w-full py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                canClaim
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-slate-200 text-slate-500 cursor-default'
              }`}
            >
              {canClaim ? 'CLAIM DAILY BONUS' : 'CLAIMED TODAY ✓'}
            </button>
          </div>

          <div className="liquid-glass-panel rounded-2xl p-4 border border-amber-200 bg-amber-50/40 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-700">
                  Watch & Earn
                </span>
                <PlayCircle className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-1">+150 Bonus Coins</div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Watch a short 5s sponsor clip for instant coins.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShopModalOpen(false);
                openRewardedAd({
                  title: 'UUNOO Sponsor Showcase',
                  subtitle: 'Thanks for supporting free real-time multiplayer!',
                  rewardCoins: 150,
                });
              }}
              className="liquid-btn-gold w-full py-2.5 rounded-xl text-xs font-black cursor-pointer"
            >
              WATCH AD (+150)
            </button>
          </div>
        </div>

        <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-amber-50 via-indigo-50 to-pink-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-700">
              <Crown className="w-3.5 h-3.5 text-amber-600" />
              UUNOO Royal Pass • Monthly
            </div>
            <div className="text-base font-extrabold text-slate-900">
              100% Ad-Free + 2× XP + Exclusive Gold Deck
            </div>
            <div className="text-xs text-slate-600">
              Removes all banner & interstitial ads permanently while active.
            </div>
          </div>

          <button
            type="button"
            onClick={toggleVipDemo}
            className={`shrink-0 px-4 py-2.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center justify-center gap-1.5 ${
              isVipAdFree
                ? 'bg-emerald-100 border border-emerald-400 text-emerald-800'
                : 'liquid-btn-gold'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            {isVipAdFree ? 'VIP ACTIVE (TOGGLE)' : '₹149 / MO (DEMO)'}
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            Coin Bundles (Skins, Tables & Tournaments)
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { coins: 1000, price: '₹79', tag: 'Starter' },
              { coins: 3000, price: '₹199', tag: 'Popular' },
              { coins: 8500, price: '₹499', tag: 'Best Value' },
            ].map((pack) => (
              <button
                key={pack.coins}
                type="button"
                onClick={() => addCoins(pack.coins, `Demo Pack: +${pack.coins.toLocaleString()} Coins!`)}
                className="liquid-glass-panel hover:border-amber-400 transition rounded-2xl p-3 text-center flex flex-col items-center gap-1 cursor-pointer"
              >
                <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  {pack.tag}
                </span>
                <span className="font-mono text-sm sm:text-base font-black text-slate-900 mt-1">
                  {pack.coins.toLocaleString()}
                </span>
                <span className="text-[10px] text-amber-700 font-bold">COINS</span>
                <span className="mt-1 w-full py-1 rounded-lg bg-slate-100 text-xs font-extrabold text-indigo-700">
                  {pack.price}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
