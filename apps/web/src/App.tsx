import React, { useEffect } from 'react';
import { Coins, Swords, X } from 'lucide-react';
import { soundEngine } from '@uunoo/assets';
import { LandscapeGuard } from '@uunoo/ui';
import { portalLifecycle } from './services/adManager';
import { useGameStore } from './store/useGameStore';
import { useMonetizationStore } from './store/useMonetizationStore';
import { MainMenu } from './components/menu/MainMenu';
import { LobbyScreen } from './components/lobby/LobbyScreen';
import { GameTable } from './components/game/GameTable';
import { SecondaryModals } from './components/modals/SecondaryModals';
import { MonetizationShopModal, RewardedAdModal } from './components/monetization/MonetizationUI';

export const App: React.FC = () => {
  const {
    initializeApp,
    gameView,
    toastError,
    clearToast,
    incomingChallenge,
    respondChallenge,
  } = useGameStore();

  const { lastToast, clearMonetizationToast } = useMonetizationStore();

  useEffect(() => {
    portalLifecycle.init();
    initializeApp();
  }, [initializeApp]);

  // Global first-gesture audio unlock so background music & SFX play reliably on every screen
  useEffect(() => {
    const unlockAudio = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  useEffect(() => {
    if (!lastToast) return;
    const t = window.setTimeout(clearMonetizationToast, 3500);
    return () => window.clearTimeout(t);
  }, [lastToast, clearMonetizationToast]);

  return (
    <LandscapeGuard>
      {/* Active View Router: Main Menu -> Lobby -> Live Multiplayer Table */}
      {!gameView && <MainMenu />}
      {gameView && gameView.phase === 'lobby' && <LobbyScreen />}
      {gameView && gameView.phase !== 'lobby' && <GameTable />}

      {/* Modals */}
      <SecondaryModals />
      <MonetizationShopModal />
      <RewardedAdModal />

      {/* Incoming 1v1 Challenge Notification Toast */}
      {incomingChallenge && (
        <div className="fixed top-4 right-4 z-[900] liquid-glass-elevated rounded-2xl p-4 max-w-[92vw] sm:max-w-sm border border-emerald-300 shadow-xl space-y-3">
          <div className="flex items-center gap-2.5">
            <Swords className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="text-xs">
              <div className="font-extrabold text-slate-900">
                {incomingChallenge.fromUsername} ({incomingChallenge.fromRank})
              </div>
              <div className="text-slate-600">Challenged you to a 1v1 Duel!</div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => respondChallenge(incomingChallenge.challengeId, true)}
              className="liquid-btn-primary flex-1 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
            >
              Accept Duel
            </button>
            <button
              type="button"
              onClick={() => respondChallenge(incomingChallenge.challengeId, false)}
              className="liquid-glass-panel px-3 py-2 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Coin / Reward Success Toast */}
      {lastToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[960] liquid-glass-elevated border border-amber-300 px-4 py-2.5 rounded-full flex items-center gap-2.5 text-xs font-extrabold text-amber-900 shadow-xl max-w-[92vw]">
          <Coins className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="truncate">{lastToast}</span>
          <button
            type="button"
            onClick={clearMonetizationToast}
            className="text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Non-intrusive Server Validation Toast */}
      {toastError && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[950] liquid-glass-elevated border border-rose-300 px-4 py-2.5 rounded-full flex items-center gap-3 text-xs font-bold text-rose-700 shadow-xl max-w-[92vw]">
          <span className="truncate">{toastError}</span>
          <button
            type="button"
            onClick={clearToast}
            className="text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </LandscapeGuard>
  );
};
