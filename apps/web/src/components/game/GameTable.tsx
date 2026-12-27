import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Bot,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Flag,
  MessageSquare,
  Music,
  PlayCircle,
  RotateCcw,
  RotateCw,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  Card,
  COLOR_ACCESSIBILITY_META,
  PlayableColor,
  PublicPlayerSlot,
  QUICK_CHAT_PRESETS,
} from '@uunoo/shared-types';
import {
  UunooCardBack,
  UunooCardFace,
  soundEngine,
} from '@uunoo/assets';
import { sortHand } from '@uunoo/game-engine';
import { useGameStore } from '../../store/useGameStore';
import { useMonetizationStore } from '../../store/useMonetizationStore';
import { Uunoo3DButton } from './Uunoo3DButton';

const REACTION_ITEMS: Array<{ id: string; label: string; color: string; icon: React.ReactNode }> = [
  { id: 'fire', label: 'Fire', color: '#EA580C', icon: <Flame className="w-4 h-4" /> },
  { id: 'sparkle', label: 'GG', color: '#0284C7', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'crown', label: 'King', color: '#D97706', icon: <Crown className="w-4 h-4" /> },
  { id: 'shield', label: 'Shield', color: '#059669', icon: <Shield className="w-4 h-4" /> },
];

const PURE_WILD_SWATCHES: Array<{ color: PlayableColor; bg: string; glow: string }> = [
  {
    color: 'crimson',
    bg: 'radial-gradient(circle at 32% 28%, #FF7878 0%, #EF4444 55%, #B91C1C 100%)',
    glow: 'rgba(239, 68, 68, 0.45)',
  },
  {
    color: 'azure',
    bg: 'radial-gradient(circle at 32% 28%, #60A5FA 0%, #2563EB 55%, #1D4ED8 100%)',
    glow: 'rgba(37, 99, 235, 0.45)',
  },
  {
    color: 'emerald',
    bg: 'radial-gradient(circle at 32% 28%, #34D399 0%, #10B981 55%, #047857 100%)',
    glow: 'rgba(16, 185, 129, 0.45)',
  },
  {
    color: 'amber',
    bg: 'radial-gradient(circle at 32% 28%, #FEF08A 0%, #FACC15 55%, #CA8A04 100%)',
    glow: 'rgba(234, 179, 8, 0.48)',
  },
];

/**
 * Bright Royal Luxury jewel-and-gold arena backgrounds matching the active card color
 * so the table pops like a AAA Royal Casino / UNO! Mobile arena!
 */
const DYNAMIC_ARENA_BG: Record<PlayableColor, { gradient: string; accent: string }> = {
  crimson: {
    gradient:
      'radial-gradient(ellipse at 50% 42%, #FF6B8B 0%, #E11D48 36%, #9F1239 74%, #500724 100%)',
    accent: '#E11D48',
  },
  azure: {
    gradient:
      'radial-gradient(ellipse at 50% 42%, #38BDF8 0%, #2563EB 38%, #1E40AF 74%, #0F172A 100%)',
    accent: '#2563EB',
  },
  emerald: {
    gradient:
      'radial-gradient(ellipse at 50% 42%, #34D399 0%, #059669 38%, #065F46 74%, #022C22 100%)',
    accent: '#059669',
  },
  amber: {
    gradient:
      'radial-gradient(ellipse at 50% 42%, #FDE047 0%, #F59E0B 38%, #B45309 74%, #451A03 100%)',
    accent: '#D97706',
  },
};

function getCardScatter(cardId: string, index: number) {
  let hash = 0;
  for (let i = 0; i < cardId.length; i++) {
    hash = (hash * 31 + cardId.charCodeAt(i)) | 0;
  }
  const abs = Math.abs(hash + index * 17);
  const rot = (abs % 29) - 14;
  const dx = (abs % 15) - 7;
  const dy = ((abs >> 3) % 13) - 6;
  return { rot, dx, dy };
}

export const GameTable: React.FC = () => {
  const {
    gameView,
    profile,
    bubbles,
    colorblindMode,
    autoSortHand,
    setAutoSortHand,
    audioSettings,
    updateAudio,
    setActiveModal,
    playCard,
    drawCard,
    passTurn,
    declareUunoo,
    catchUunoo,
    sendQuickChat,
    sendReaction,
    leaveRoom,
    rematch,
  } = useGameStore();

  const { openRewardedAd } = useMonetizationStore();

  const [pendingWildCard, setPendingWildCard] = useState<Card | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [showChatMenu, setShowChatMenu] = useState(false);
  const [showSurrenderConfirm, setShowSurrenderConfirm] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [dragOverDiscard, setDragOverDiscard] = useState(false);
  const [doubledReward, setDoubledReward] = useState(false);
  const [optimisticThrownId, setOptimisticThrownId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    cardId: string;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
    moved: boolean;
  } | null>(null);

  // Opening Riffle-Shuffle -> Deal 7 Cards Intro State (StrictMode-safe!)
  const [introPhase, setIntroPhase] = useState<'none' | 'shuffling' | 'dealing'>('none');

  useEffect(() => {
    if (!gameView || gameView.phase !== 'playing') {
      setIntroPhase('none');
      return;
    }

    setDoubledReward(false);
    setIntroPhase('shuffling');
    soundEngine.playShuffle();

    const tickTimers: number[] = [];
    const t1 = window.setTimeout(() => {
      setIntroPhase('dealing');
      for (let i = 0; i < 6; i++) {
        tickTimers.push(window.setTimeout(() => soundEngine.playCardDraw(), i * 110));
      }
    }, 850);

    const t2 = window.setTimeout(() => {
      setIntroPhase('none');
    }, 1850);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      tickTimers.forEach((id) => window.clearTimeout(id));
    };
  }, [gameView?.roomId, gameView?.roundNumber, gameView?.phase]);

  const me = gameView?.players.find((p) => p.id === gameView.myPlayerId);
  const isMyTurn =
    gameView?.phase === 'playing' &&
    me !== undefined &&
    !me.eliminated &&
    me.seatIndex === gameView.currentTurnSeat;

  // Live 250ms countdown clock + last-3-seconds warning beep
  useEffect(() => {
    if (!gameView || gameView.phase !== 'playing') return;
    let lastBeepSecond = -1;
    const updateClock = () => {
      const remaining = Math.max(0, Math.ceil((gameView.turnDeadlineAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (isMyTurn && remaining > 0 && remaining <= 3 && remaining !== lastBeepSecond) {
        lastBeepSecond = remaining;
        soundEngine.playTimerWarning();
      }
    };
    updateClock();
    const timer = window.setInterval(updateClock, 250);
    return () => window.clearInterval(timer);
  }, [gameView?.turnDeadlineAt, gameView?.phase, gameView?.stateVersion, isMyTurn]);

  const sortedHand = useMemo(() => {
    if (!gameView) return [];
    return autoSortHand ? sortHand(gameView.myHand) : gameView.myHand;
  }, [gameView, autoSortHand]);

  const opponents = useMemo(() => {
    if (!gameView) return [];
    const total = gameView.players.length;
    const mySeat = me?.seatIndex ?? 0;
    const ordered: PublicPlayerSlot[] = [];
    for (let offset = 1; offset < total; offset++) {
      const targetSeat = (mySeat + offset) % total;
      const slot = gameView.players.find((p) => p.seatIndex === targetSeat);
      if (slot) ordered.push(slot);
    }
    return ordered;
  }, [gameView, me?.seatIndex]);

  const { leftOpps, topOpps, rightOpps } = useMemo(() => {
    if (opponents.length === 0) return { leftOpps: [], topOpps: [], rightOpps: [] };
    if (opponents.length === 1) return { leftOpps: [], topOpps: [opponents[0]], rightOpps: [] };
    if (opponents.length === 2) return { leftOpps: [opponents[0]], topOpps: [], rightOpps: [opponents[1]] };
    if (opponents.length === 3) {
      return { leftOpps: [opponents[0]], topOpps: [opponents[1]], rightOpps: [opponents[2]] };
    }
    return {
      leftOpps: [opponents[0]],
      topOpps: opponents.slice(1, opponents.length - 1),
      rightOpps: [opponents[opponents.length - 1]],
    };
  }, [opponents]);

  // Auto-close pending Wild color picker if turn changes or card is already played
  useEffect(() => {
    if (!pendingWildCard) return;
    if (!isMyTurn || !gameView?.myHand.some((c) => c.id === pendingWildCard.id)) {
      setPendingWildCard(null);
    }
  }, [pendingWildCard, isMyTurn, gameView?.myHand]);

  // Trigger multi-card staggered flying draw animation (+1, +2, +4, +6...) from Top-Left DRAW pile!
  const [drawAnim, setDrawAnim] = useState<{
    id: string;
    tx: string;
    ty: string;
    count: number;
    actorName?: string;
  } | null>(null);
  const lastDrawEvent = useMemo(
    () => [...(gameView?.events ?? [])].reverse().find((e) => e.type === 'card_drawn'),
    [gameView?.events]
  );

  useEffect(() => {
    if (!lastDrawEvent || introPhase !== 'none') return;
    const actorId = lastDrawEvent.actorId;
    const count = Math.max(1, Math.min(8, lastDrawEvent.count ?? 1));
    let tx = '340px';
    let ty = '420px';
    if (actorId && actorId !== gameView?.myPlayerId) {
      if (leftOpps.some((o) => o.id === actorId)) {
        tx = '12px';
        ty = '220px';
      } else if (rightOpps.some((o) => o.id === actorId)) {
        tx = '780px';
        ty = '220px';
      } else {
        tx = '420px';
        ty = '-10px';
      }
    }
    setDrawAnim({
      id: lastDrawEvent.id,
      tx,
      ty,
      count,
      actorName: lastDrawEvent.actorName,
    });
    // Rapid tactile draw sound ticks for each card in a +2 / +4 penalty draw!
    const tickIds: number[] = [];
    if (count > 1) {
      for (let i = 1; i < count; i++) {
        tickIds.push(window.setTimeout(() => soundEngine.playCardDraw(), i * 105));
      }
    }
    const totalMs = 420 + (count - 1) * 105 + 220;
    const t = window.setTimeout(() => setDrawAnim(null), totalMs);
    return () => {
      window.clearTimeout(t);
      tickIds.forEach((id) => window.clearTimeout(id));
    };
  }, [lastDrawEvent?.id]);

  // Brief celebratory banner when anyone plays a Magic DRAWER color-flush card!
  const [drawerBanner, setDrawerBanner] = useState<string | null>(null);
  const latestCardPlayedEvt = useMemo(
    () => [...(gameView?.events ?? [])].reverse().find((e) => e.type === 'card_played'),
    [gameView?.events]
  );
  useEffect(() => {
    if (latestCardPlayedEvt?.card?.kind !== 'color_drawer' || introPhase !== 'none') return;
    setDrawerBanner(latestCardPlayedEvt.summary);
    const t = window.setTimeout(() => setDrawerBanner(null), 2600);
    return () => window.clearTimeout(t);
  }, [latestCardPlayedEvt?.id]);

  if (!gameView) return null;

  const vulnerableOpponent = opponents.find(
    (o) => !o.eliminated && o.vulnerableToCatch && o.cardCount === 1
  );

  const activeColorMeta = COLOR_ACCESSIBILITY_META[gameView.activeColor];
  const arenaTheme = DYNAMIC_ARENA_BG[gameView.activeColor];
  const skin = profile?.cosmetics.cardSkin ?? 'liquid-prism';

  const getSeatSide = (playerId?: string): 'bottom' | 'left' | 'top' | 'right' => {
    if (!playerId || playerId === gameView.myPlayerId) return 'bottom';
    if (leftOpps.some((o) => o.id === playerId)) return 'left';
    if (rightOpps.some((o) => o.id === playerId)) return 'right';
    return 'top';
  };

  // Smooth rotating turn pointer arrow around the huge center Discard Pile
  const activeTurnPlayer = gameView.players.find((p) => p.seatIndex === gameView.currentTurnSeat);
  const activeTurnSide = getSeatSide(activeTurnPlayer?.id);
  const turnArrowDeg =
    activeTurnSide === 'top'
      ? 0
      : activeTurnSide === 'right'
        ? 90
        : activeTurnSide === 'bottom'
          ? 180
          : 270;

  // Directional card throw animation
  const lastPlayedEvent = [...gameView.events].reverse().find((e) => e.type === 'card_played');
  const lastThrowSide = getSeatSide(lastPlayedEvent?.actorId);
  const throwAnimClass =
    lastThrowSide === 'bottom'
      ? 'throw-from-bottom'
      : lastThrowSide === 'left'
        ? 'throw-from-left'
        : lastThrowSide === 'right'
          ? 'throw-from-right'
          : 'throw-from-top';

  const discardStack =
    gameView.recentDiscards && gameView.recentDiscards.length > 0
      ? gameView.recentDiscards
      : gameView.topDiscard
        ? [gameView.topDiscard]
        : [];

  const canCallUunoo = Boolean(
    me && !me.eliminated && sortedHand.length >= 1 && sortedHand.length <= 2 && !me.declaredUunoo
  );
  const mustDrawNow =
    introPhase === 'none' &&
    isMyTurn &&
    (gameView.playableCardIds.length === 0 || gameView.pendingDrawCount > 0);

  // Clear optimistic thrown card once server state updates
  useEffect(() => {
    setOptimisticThrownId(null);
  }, [gameView?.stateVersion]);

  const handleCardActivate = (card: Card) => {
    soundEngine.unlock();
    if (!isMyTurn || introPhase !== 'none') return;
    if (!gameView.playableCardIds.includes(card.id)) return;
    if (optimisticThrownId === card.id) return;

    if (card.color === 'wild' || card.kind === 'wild' || card.kind === 'wild4') {
      soundEngine.playButtonClick();
      setPendingWildCard(card);
      return;
    }

    setPendingWildCard(null);
    setSelectedCardId(null);
    setOptimisticThrownId(card.id);
    soundEngine.playCardPlace();
    playCard(card.id);
  };

  const handleWildColorSelect = (color: PlayableColor) => {
    if (!pendingWildCard) return;
    soundEngine.playColorPick();
    const cardId = pendingWildCard.id;
    setPendingWildCard(null);
    setSelectedCardId(null);
    playCard(cardId, color);
  };

  const totalTimer = Math.max(1, gameView.houseRules.turnTimerSeconds);
  const timerProgress = Math.max(0, Math.min(1, secondsLeft / totalTimer));

  // Deal trajectories for the opening 7-card deal animation
  const dealTargets = [
    { x: '0px', y: '210px', rot: '-8deg' }, // Bottom (You)
    { x: '-260px', y: '0px', rot: '-24deg' }, // Left
    { x: '0px', y: '-210px', rot: '10deg' }, // Top
    { x: '260px', y: '0px', rot: '24deg' }, // Right
  ];

  const renderTopSeat = (opp: PublicPlayerSlot) => {
    const isTurn = opp.seatIndex === gameView.currentTurnSeat && !opp.eliminated;
    const isTeammate = opp.id === gameView.teammateId && Array.isArray(gameView.teammateHand);
    const visibleCards = isTeammate ? sortHand(gameView.teammateHand!) : [];
    const backCount = Math.min(8, Math.max(0, opp.cardCount));
    const oppBubble = [...bubbles].reverse().find((b) => b.senderId === opp.id);

    return (
      <div
        key={opp.id}
        className={`relative flex flex-col items-center gap-1.5 transition-all duration-300 ${
          opp.eliminated ? 'opacity-40 grayscale' : ''
        } ${introPhase === 'shuffling' ? 'opacity-20 scale-95' : 'opacity-100 scale-100'}`}
      >
        <div className="flex items-center justify-center">
          {isTeammate ? (
            <div className="flex items-center justify-center">
              {visibleCards.slice(0, 9).map((card, i) => (
                <div
                  key={card.id}
                  style={{ marginLeft: i === 0 ? 0 : '-20px', zIndex: i + 1 }}
                  className="w-[46px] h-[68px] sm:w-[66px] sm:h-[96px] lg:w-[80px] lg:h-[116px] [@media(max-height:500px)]:w-[44px] [@media(max-height:500px)]:h-[64px] rounded-xl shadow-lg ring-2 ring-emerald-400/80 shrink-0"
                >
                  <UunooCardFace card={card} skin={skin} colorblindMode={colorblindMode} />
                </div>
              ))}
              {visibleCards.length > 9 && (
                <span className="ml-1.5 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shadow">
                  +{visibleCards.length - 9}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center">
              {Array.from({ length: backCount }).map((_, i) => (
                <div
                  key={i}
                  style={{ marginLeft: i === 0 ? 0 : '-20px', zIndex: i + 1 }}
                  className="w-[46px] h-[68px] sm:w-[66px] sm:h-[96px] lg:w-[78px] lg:h-[112px] [@media(max-height:500px)]:w-[42px] [@media(max-height:500px)]:h-[60px] rounded-xl shadow-lg shrink-0"
                >
                  <UunooCardBack skin={skin} />
                </div>
              ))}
              {opp.cardCount > 8 && (
                <span className="ml-1.5 px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-black shadow">
                  +{opp.cardCount - 8}
                </span>
              )}
            </div>
          )}
        </div>

        <div
          className={`rounded-full px-3 py-0.5 flex items-center gap-1.5 text-[10px] sm:text-xs font-extrabold shadow-md backdrop-blur-md border ${
            isTurn
              ? 'border-slate-900 ring-2 ring-white bg-white text-slate-900 scale-105'
              : isTeammate
                ? 'border-emerald-400 bg-emerald-50/95 text-emerald-950'
                : 'border-white/80 bg-white/85 text-slate-800'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isTeammate ? 'bg-emerald-500' : opp.connected ? 'bg-sky-500' : 'bg-amber-400'
            }`}
          />
          <span className="truncate max-w-[96px]">{opp.username.replace(' [AI]', '')}</span>
          {isTeammate && (
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[8px] sm:text-[9px] font-black uppercase tracking-wider">
              PARTNER
            </span>
          )}
          <span
            className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] font-black ${
              opp.cardCount === 1
                ? 'bg-rose-500 text-white animate-pulse'
                : 'bg-slate-900/10 text-slate-900'
            }`}
          >
            {opp.cardCount}
          </span>
          {opp.declaredUunoo && (
            <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[8px] font-black animate-pulse">
              UUNOO!
            </span>
          )}
          {opp.vulnerableToCatch && opp.cardCount === 1 && !opp.eliminated && (
            <button
              type="button"
              onClick={() => catchUunoo(opp.id)}
              className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black animate-bounce cursor-pointer"
            >
              CATCH!
            </button>
          )}
        </div>

        {oppBubble && (
          <div
            className="absolute -bottom-6 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold shadow-lg"
            style={{ animation: 'floatPop 3s ease forwards' }}
          >
            {oppBubble.content.toUpperCase()}
          </div>
        )}
      </div>
    );
  };

  const renderSideSeat = (opp: PublicPlayerSlot, side: 'left' | 'right') => {
    const isTurn = opp.seatIndex === gameView.currentTurnSeat && !opp.eliminated;
    const backCount = Math.min(7, Math.max(0, opp.cardCount));
    const oppBubble = [...bubbles].reverse().find((b) => b.senderId === opp.id);

    return (
      <div
        key={opp.id}
        className={`relative flex flex-col items-center gap-1.5 transition-all duration-300 ${
          opp.eliminated ? 'opacity-40 grayscale' : ''
        } ${introPhase === 'shuffling' ? 'opacity-20 scale-95' : 'opacity-100 scale-100'}`}
      >
        <div
          className={`rounded-full px-2.5 py-1 flex items-center gap-1.5 shadow-md backdrop-blur-md border ${
            isTurn
              ? 'border-slate-900 ring-2 ring-white bg-white scale-105'
              : 'border-white/80 bg-white/85'
          }`}
        >
          <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-[9px] font-black shrink-0">
            {opp.isBot ? <Bot className="w-3 h-3" /> : opp.username.slice(0, 2).toUpperCase()}
          </div>
          <span className="text-[10px] sm:text-xs font-extrabold text-slate-900 max-w-[60px] truncate">
            {opp.username.replace(' [AI]', '')}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] font-black ${
              opp.cardCount === 1
                ? 'bg-rose-500 text-white animate-pulse'
                : opp.cardCount === 2
                  ? 'bg-amber-200 text-amber-950'
                  : 'bg-slate-900/10 text-slate-900'
            }`}
          >
            {opp.cardCount}
          </span>
        </div>

        <div className="flex flex-col items-center justify-center">
          {Array.from({ length: backCount }).map((_, i) => (
            <div
              key={i}
              style={{ marginTop: i === 0 ? 0 : '-26px', zIndex: i + 1 }}
              className="w-[58px] h-[40px] sm:w-[80px] sm:h-[54px] lg:w-[98px] lg:h-[66px] [@media(max-height:500px)]:w-[50px] [@media(max-height:500px)]:h-[34px] rounded-lg shadow-md shrink-0 overflow-hidden"
            >
              <div className="w-full h-full rotate-90 scale-[1.42] flex items-center justify-center">
                <UunooCardBack skin={skin} />
              </div>
            </div>
          ))}
        </div>

        {opp.declaredUunoo && (
          <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black animate-pulse shadow">
            UUNOO!
          </span>
        )}
        {opp.vulnerableToCatch && opp.cardCount === 1 && !opp.eliminated && (
          <button
            type="button"
            onClick={() => catchUunoo(opp.id)}
            className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] font-black animate-bounce shadow-lg cursor-pointer"
          >
            CATCH +2!
          </button>
        )}

        {oppBubble && (
          <div
            className={`absolute top-8 ${
              side === 'left' ? 'left-full ml-2' : 'right-full mr-2'
            } z-30 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold shadow-lg`}
            style={{ animation: 'floatPop 3s ease forwards' }}
          >
            {oppBubble.content.toUpperCase()}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden flex flex-col justify-between p-2 sm:p-3.5 transition-all duration-700"
      style={{
        /* DYNAMIC FULL-SCREEN BACKGROUND COLOR MATCHING THE ACTIVE CARD COLOR! */
        background: arenaTheme.gradient,
      }}
    >
      {/* Subtle Luxury Woven Felt Pattern + Royal Golden Table Filigree Frame */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.45) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      />
      <div className="pointer-events-none absolute inset-2.5 sm:inset-5 rounded-[36px] border-2 border-amber-200/45 shadow-[inset_0_0_90px_rgba(255,255,255,0.22)]" />

      {/* Magic DRAWER Color-Flush Celebratory Toast */}
      {drawerBanner && (
        <div className="pointer-events-none fixed top-14 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-pink-500 text-white font-black text-xs sm:text-sm shadow-2xl border-2 border-white animate-bounce whitespace-nowrap">
          ✨ {drawerBanner}
        </div>
      )}

      {/* ====================================================================
          TOP-LEFT CORNER: MODE BADGE + DRAW DECK + 3D BOUNCING DRAW ARROW!
         ==================================================================== */}
      <div className="absolute top-2.5 left-3 z-30 flex flex-col items-start gap-2">
        <div className="rounded-full px-3 py-1 bg-white/90 backdrop-blur-md border border-white shadow-sm flex items-center gap-1.5 text-[10px] sm:text-xs font-extrabold text-slate-800">
          <span className="uppercase tracking-wider" style={{ color: arenaTheme.accent }}>
            {gameView.mode === 'squad_2v2' ? '2v2 TEAM UP' : gameView.mode.replace('_', ' ')}
          </span>
          <span className="text-slate-300">•</span>
          <span>R{gameView.roundNumber}</span>
        </div>

        {/* DRAW PILE IN TOP-LEFT CORNER */}
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              if (isMyTurn && introPhase === 'none') drawCard();
            }}
            disabled={!isMyTurn || introPhase !== 'none'}
            aria-label="Draw Card"
            className={`group relative w-[52px] h-[74px] sm:w-[74px] sm:h-[108px] [@media(max-height:500px)]:w-[48px] [@media(max-height:500px)]:h-[68px] rounded-xl sm:rounded-2xl transition-transform duration-200 shadow-xl ${
              mustDrawNow
                ? 'cursor-pointer hover:scale-108 ring-4 ring-amber-400'
                : isMyTurn
                  ? 'cursor-pointer hover:scale-105 ring-2 ring-white'
                  : 'opacity-90 cursor-default'
            }`}
          >
            {/* Physical 3D stacked deck depth */}
            <div className="pointer-events-none absolute inset-0 translate-x-1 translate-y-1 rounded-xl sm:rounded-2xl bg-slate-900/25" />
            <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden">
              <UunooCardBack skin={skin} />
            </div>
            {/* Crisp '+' Draw Badge */}
            <span className="absolute -top-2 -right-2 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-emerald-500 border-2 border-white text-white font-black text-xs sm:text-sm flex items-center justify-center shadow-md leading-none">
              +
            </span>
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-slate-900 text-white text-[8px] sm:text-[10px] font-extrabold whitespace-nowrap shadow">
              DRAW ({gameView.drawPileCount})
            </div>
            {/* Staggered Multi-Card Flying Draw Animation (+1, +2, +4...) from Top-Left Deck */}
            {drawAnim &&
              Array.from({ length: drawAnim.count }).map((_, i) => (
                <div
                  key={`${drawAnim.id}_${i}`}
                  className="draw-card-glide pointer-events-none absolute inset-0 z-40 rounded-xl sm:rounded-2xl shadow-xl"
                  style={
                    {
                      animationDelay: `${i * 105}ms`,
                      '--draw-tx': drawAnim.tx,
                      '--draw-ty': drawAnim.ty,
                    } as React.CSSProperties
                  }
                >
                  <UunooCardBack skin={skin} />
                </div>
              ))}
          </button>

          {/* Animated Penalty Draw Callout Badge (+2 / +4 CARDS!) */}
          {drawAnim && drawAnim.count >= 2 && (
            <div className="pointer-events-none px-3 py-1 rounded-full bg-rose-600 text-white font-black text-xs shadow-xl border-2 border-white animate-bounce whitespace-nowrap">
              +{drawAnim.count} CARDS → {drawAnim.actorName?.replace(' [AI]', '') ?? 'Player'}!
            </div>
          )}

          {/* 3D BOUNCING ARROW INDICATOR WHEN PLAYER NEEDS TO DRAW! */}
          {mustDrawNow && (
            <div
              className="arrow-3d-bounce pointer-events-none flex items-center gap-1"
              aria-label="Draw Card Indicator"
            >
              <svg
                viewBox="0 0 64 48"
                className="w-11 h-9 sm:w-14 sm:h-11 drop-shadow-[0_6px_12px_rgba(234,88,12,0.45)]"
                fill="none"
              >
                <defs>
                  <linearGradient id="arrow3dTop" x1="0" y1="0" x2="64" y2="48" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FEF08A" />
                    <stop offset="50%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#EA580C" />
                  </linearGradient>
                </defs>
                {/* 3D Extruded Back Depth */}
                <path
                  d="M8 26 L30 10 V19 H58 V33 H30 V42 L8 26 Z"
                  fill="#9A3412"
                />
                {/* Glossy 3D Front Arrow */}
                <path
                  d="M6 22 L28 6 V15 H56 V29 H28 V38 L6 22 Z"
                  fill="url(#arrow3dTop)"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="px-2 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] sm:text-xs shadow-md whitespace-nowrap border border-white">
                {gameView.pendingDrawCount > 0 ? `TAKE +${gameView.pendingDrawCount}!` : 'DRAW!'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ====================================================================
          TOP-RIGHT CORNER: MINIMAL ICON CONTROLS
         ==================================================================== */}
      <div className="absolute top-2.5 right-3 z-30 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => updateAudio({ musicEnabled: !audioSettings.musicEnabled, muted: false })}
          aria-label="Toggle Music"
          title={audioSettings.musicEnabled ? 'Music ON' : 'Music OFF'}
          className={`p-2 rounded-full backdrop-blur-md border shadow-sm transition cursor-pointer ${
            audioSettings.musicEnabled && !audioSettings.muted
              ? 'bg-white/95 border-indigo-200 text-indigo-600'
              : 'bg-white/60 border-slate-200 text-slate-400'
          }`}
        >
          <Music className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => updateAudio({ sfxEnabled: !audioSettings.sfxEnabled, muted: false })}
          aria-label="Toggle Sound FX"
          title={audioSettings.sfxEnabled ? 'Sound FX ON' : 'Sound FX OFF'}
          className={`p-2 rounded-full backdrop-blur-md border shadow-sm transition cursor-pointer ${
            audioSettings.sfxEnabled && !audioSettings.muted
              ? 'bg-white/95 border-sky-200 text-sky-600'
              : 'bg-white/60 border-slate-200 text-rose-400'
          }`}
        >
          {audioSettings.sfxEnabled && !audioSettings.muted ? (
            <Volume2 className="w-4 h-4" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('settings')}
          aria-label="Settings"
          title="Settings"
          className="p-2 rounded-full bg-white/95 border border-white text-slate-700 hover:bg-white shadow-sm transition cursor-pointer"
        >
          <Settings className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playButtonClick();
            setShowSurrenderConfirm(true);
          }}
          aria-label="Leave Match"
          title="Leave Match"
          className="p-2 rounded-full bg-rose-50/95 hover:bg-rose-100 border border-rose-200 text-rose-600 shadow-sm transition cursor-pointer"
        >
          <Flag className="w-4 h-4" />
        </button>
      </div>

      {/* ====================================================================
          TOP EDGE: PARTNER (2v2 FACE-UP!) OR TOP OPPONENT
         ==================================================================== */}
      <div className="relative z-20 flex items-start justify-center gap-4 shrink-0 pt-0.5">
        {topOpps.map((opp) => renderTopSeat(opp))}
      </div>

      {/* ====================================================================
          MIDDLE ROW: LEFT EDGE | DEAD-CENTER HUGE DISCARD STACK + ORBITAL TURN ARROW | RIGHT EDGE
         ==================================================================== */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-between gap-2 px-1 sm:px-3">
        {/* LEFT EDGE */}
        <div className="flex flex-col items-start justify-center shrink-0">
          {leftOpps.map((opp) => renderSideSeat(opp, 'left'))}
        </div>

        {/* DEAD-CENTER HUGE DISCARD PILE + ORBITAL TURN RING */}
        <div className="flex-1 min-w-0 flex flex-col items-center justify-center gap-2 sm:gap-3">
          {/* Center Orbital Ring Wrapping the Huge Discard Pile */}
          <div className="relative flex items-center justify-center">
            {/* Glowing White/Color Circular Table Halo + Rotating Turn Arrow */}
            <div
              className="relative w-[170px] h-[170px] sm:w-[248px] sm:h-[248px] lg:w-[280px] lg:h-[280px] [@media(max-height:500px)]:w-[152px] [@media(max-height:500px)]:h-[152px] rounded-full bg-white/75 backdrop-blur-xl border-[3px] flex items-center justify-center transition-all duration-500"
              style={{
                borderColor: `${activeColorMeta.hex}95`,
                boxShadow: `0 22px 55px rgba(15, 23, 42, 0.12), 0 0 44px ${activeColorMeta.hex}35, inset 0 2px 3px #FFFFFF`,
              }}
            >
              {/* Spinning Dashed Direction Track */}
              <div
                className="pointer-events-none absolute inset-2.5 rounded-full border-2 border-dashed opacity-35"
                style={{
                  borderColor: activeColorMeta.hex,
                  animation: `${
                    gameView.direction === 1 ? 'spinSlow' : 'spinSlowReverse'
                  } 26s linear infinite`,
                }}
              />

              {/* ROTATING 3D TURN POINTER ARROW AROUND THE CENTER DISCARD RING */}
              <div
                aria-label={`Turn arrow pointing ${activeTurnSide}`}
                className="pointer-events-none absolute -inset-3.5 transition-transform duration-500 ease-out z-20"
                style={{ transform: `rotate(${turnArrowDeg}deg)` }}
              >
                <svg
                  viewBox="0 0 120 120"
                  className="w-full h-full drop-shadow-[0_4px_10px_rgba(15,23,42,0.28)]"
                  fill="none"
                >
                  <path
                    d="M60 1 L70 17 H50 L60 1 Z"
                    fill={activeColorMeta.hex}
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              {/* OPENING SHUFFLE & DEAL-7-CARDS ANIMATION OVERLAY IN CENTER */}
              {introPhase === 'shuffling' ? (
                <div className="relative z-30 flex flex-col items-center justify-center gap-2">
                  <div className="relative w-[78px] h-[112px] sm:w-[104px] sm:h-[150px]">
                    <div className="riffle-left absolute inset-0 rounded-2xl shadow-xl">
                      <UunooCardBack skin={skin} />
                    </div>
                    <div className="riffle-right absolute inset-0 rounded-2xl shadow-xl">
                      <UunooCardBack skin={skin} />
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-slate-900 text-white text-[10px] sm:text-xs font-black tracking-wider uppercase shadow-lg">
                    Shuffling Deck...
                  </span>
                </div>
              ) : introPhase === 'dealing' ? (
                <div className="relative z-30 flex flex-col items-center justify-center gap-2">
                  <div className="relative w-[78px] h-[112px] sm:w-[104px] sm:h-[150px]">
                    <UunooCardBack skin={skin} />
                    {dealTargets.map((target, idx) => (
                      <div
                        key={idx}
                        className="deal-fly absolute inset-0 rounded-2xl shadow-xl"
                        style={
                          {
                            animationDelay: `${idx * 95}ms`,
                            '--deal-x': target.x,
                            '--deal-y': target.y,
                            '--deal-rot': target.rot,
                          } as React.CSSProperties
                        }
                      >
                        <UunooCardBack skin={skin} />
                      </div>
                    ))}
                  </div>
                  <span className="px-3 py-1 rounded-full bg-indigo-600 text-white text-[10px] sm:text-xs font-black tracking-wider uppercase shadow-lg">
                    Dealing 7 Cards...
                  </span>
                </div>
              ) : (
                /* HUGE DEAD-CENTER SCATTERED DISCARD PILE */
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverDiscard(true);
                  }}
                  onDragLeave={() => setDragOverDiscard(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverDiscard(false);
                    const cardId = e.dataTransfer.getData('text/plain');
                    const card = gameView.myHand.find((c) => c.id === cardId);
                    if (card) handleCardActivate(card);
                  }}
                  className={`relative z-10 w-[84px] h-[122px] sm:w-[122px] sm:h-[176px] lg:w-[144px] lg:h-[208px] [@media(max-height:500px)]:w-[74px] [@media(max-height:500px)]:h-[108px] rounded-2xl transition-transform ${
                    dragOverDiscard ? 'scale-110 ring-4 ring-sky-400' : ''
                  }`}
                >
                  {discardStack.length > 0 ? (
                    discardStack.map((card, idx) => {
                      const isTop = idx === discardStack.length - 1;
                      const { rot, dx, dy } = getCardScatter(card.id, idx);
                      return (
                        <div
                          key={card.id}
                          className={`absolute inset-0 rounded-2xl shadow-2xl ${
                            isTop ? throwAnimClass : ''
                          }`}
                          style={
                            {
                              zIndex: idx + 1,
                              transform: isTop
                                ? undefined
                                : `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg)`,
                              '--land-rot': `${rot}deg`,
                              '--land-x': `${dx}px`,
                              '--land-y': `${dy}px`,
                            } as React.CSSProperties
                          }
                        >
                          <UunooCardFace
                            card={card}
                            skin={skin}
                            colorblindMode={colorblindMode}
                          />
                        </div>
                      );
                    })
                  ) : (
                    <div className="w-full h-full rounded-2xl border-2 border-dashed border-slate-300" />
                  )}
                </div>
              )}

              {/* Compact CW / CCW Direction Badge on the Rim */}
              <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 text-[9px] sm:text-[10px] font-extrabold text-slate-700 bg-white px-2.5 py-0.5 rounded-full border border-slate-200 shadow-sm">
                {gameView.direction === 1 ? (
                  <>
                    <RotateCw className="w-3 h-3 text-sky-600" />
                    <span>CW</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3 h-3 text-pink-600" />
                    <span>CCW</span>
                  </>
                )}
              </div>
            </div>

            {/* CENTERED ZERO-BLUR ANIMATED 4-COLOR WILD / +4 PICKER (ALL 4 ORBS HUGE & CLEAR!) */}
            {pendingWildCard && (
              <div
                role="group"
                aria-label="Choose Color"
                className="color-picker-pop absolute inset-0 z-40 flex items-center justify-center pointer-events-none"
              >
                <div className="pointer-events-auto w-max flex flex-col items-center gap-3 px-5 py-4 rounded-[32px] bg-white/95 border-[3px] border-white shadow-[0_24px_60px_rgba(15,23,42,0.28)]">
                  <div className="grid grid-cols-2 gap-3.5">
                    {PURE_WILD_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.color}
                        type="button"
                        onClick={() => handleWildColorSelect(swatch.color)}
                        aria-label={swatch.color}
                        className="w-13 h-13 sm:w-16 sm:h-16 shrink-0 rounded-full border-[3px] border-white transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer relative overflow-hidden"
                        style={{
                          background: swatch.bg,
                          boxShadow: `0 10px 22px ${swatch.glow}, inset 0 3px 6px rgba(255,255,255,0.7)`,
                        }}
                      >
                        <span
                          className="pointer-events-none absolute top-1.5 left-2.5 right-2.5 h-3.5 rounded-full opacity-55"
                          style={{
                            background:
                              'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 100%)',
                          }}
                        />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setPendingWildCard(null);
                    }}
                    aria-label="Cancel Color Choice"
                    className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shadow-sm"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* CENTER ACTION ROW: YOUR TURN PILL + ROUND 3D UUNOO! BUTTON */}
          <div className="flex items-center justify-center gap-3 z-20">
            {isMyTurn ? (
              <div className="px-4 py-1 sm:px-5 sm:py-1.5 rounded-full bg-slate-900 text-white font-extrabold text-[10px] sm:text-xs tracking-wider uppercase shadow-lg flex items-center gap-2">
                <Zap className="w-3.5 h-3.5 text-amber-400 fill-current" />
                <span>YOUR TURN • {secondsLeft}s</span>
                <div className="w-12 h-1.5 bg-white/25 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-200"
                    style={{ width: `${timerProgress * 100}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="px-4 py-1 rounded-full bg-white/90 backdrop-blur-md border border-white text-[11px] sm:text-xs font-bold text-slate-700 shadow-sm">
                Turn:{' '}
                <span className="font-extrabold" style={{ color: arenaTheme.accent }}>
                  {gameView.players
                    .find((p) => p.seatIndex === gameView.currentTurnSeat)
                    ?.username.replace(' [AI]', '') ?? 'Opponent'}
                </span>
              </div>
            )}

            <Uunoo3DButton
              canCall={canCallUunoo}
              alreadyCalled={Boolean(me?.declaredUunoo)}
              onClick={() => {
                if (!canCallUunoo) return;
                soundEngine.unlock();
                declareUunoo();
              }}
            />

            {isMyTurn && gameView.hasDrawnThisTurn && (
              <button
                type="button"
                onClick={passTurn}
                className="px-3.5 py-1.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-md cursor-pointer"
              >
                PASS
              </button>
            )}

            {vulnerableOpponent && (
              <button
                type="button"
                onClick={() => catchUunoo(vulnerableOpponent.id)}
                className="px-3 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase shadow-lg animate-bounce flex items-center gap-1 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>CATCH!</span>
              </button>
            )}
          </div>
        </div>

        {/* RIGHT EDGE */}
        <div className="flex flex-col items-end justify-center shrink-0">
          {rightOpps.map((opp) => renderSideSeat(opp, 'right'))}
        </div>
      </div>

      {/* ====================================================================
          BOTTOM ROW: MINIMAL TOOLS + LARGE CENTERED PLAYER HAND
         ==================================================================== */}
      <footer
        className={`relative z-20 flex items-end justify-between gap-2 shrink-0 transition-all duration-300 ${
          introPhase === 'shuffling' ? 'opacity-20 translate-y-4' : 'opacity-100 translate-y-0'
        }`}
      >
        <div className="flex flex-col gap-1 shrink-0 pb-0.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonClick();
                setAutoSortHand(!autoSortHand);
              }}
              title={autoSortHand ? 'Sorted' : 'Sort Hand'}
              className="bg-white/95 hover:bg-white border border-white px-2.5 py-1.5 rounded-full flex items-center gap-1 text-[11px] font-bold text-slate-700 shadow-sm cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-sky-600" />
              <span className="hidden sm:inline">{autoSortHand ? 'Sorted' : 'Sort'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonClick();
                  setShowChatMenu((v) => !v);
                }}
                title="Quick Chat"
                className="bg-white/95 hover:bg-white border border-white px-2.5 py-1.5 rounded-full flex items-center gap-1 text-[11px] font-bold text-slate-700 shadow-sm cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
                <span className="hidden sm:inline">Chat</span>
              </button>

              {showChatMenu && (
                <div className="absolute bottom-10 left-0 w-56 sm:w-64 liquid-glass-elevated rounded-2xl p-3 z-50 space-y-2 border border-slate-200">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    {REACTION_ITEMS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonClick();
                          sendReaction(r.id);
                          setShowChatMenu(false);
                        }}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
                        style={{ color: r.color }}
                        title={r.label}
                      >
                        {r.icon}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-1 max-h-36 overflow-y-auto thin-scroll">
                    {Object.entries(QUICK_CHAT_PRESETS).map(([key, text]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonClick();
                          sendQuickChat(key);
                          setShowChatMenu(false);
                        }}
                        className="text-left text-xs px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-800 font-semibold cursor-pointer"
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-slate-800 font-extrabold pl-1">
            <span>{sortedHand.length} Cards</span>
            {me?.team && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black uppercase flex items-center gap-0.5 shadow-sm">
                <Users className="w-2.5 h-2.5" />
                {me.team}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0 overflow-x-auto overflow-y-visible hand-scroll pt-4 pb-0.5 px-2 flex items-end justify-center">
          <div className="flex items-end min-w-max mx-auto">
            {sortedHand.map((card, index) => {
              const playable =
                introPhase === 'none' &&
                isMyTurn &&
                gameView.playableCardIds.includes(card.id) &&
                optimisticThrownId !== card.id;
              const isBeingThrown = optimisticThrownId === card.id;
              const isDragging = dragState?.cardId === card.id;
              const isSelected = selectedCardId === card.id;
              const count = sortedHand.length;
              const overlap = count > 10 ? -28 : count > 6 ? -20 : -10;

              const translateX = isDragging ? dragState.dx : 0;
              const translateY = isBeingThrown
                ? -180
                : isDragging
                  ? dragState.dy - 18
                  : playable
                    ? isSelected
                      ? -14
                      : -9
                    : 2;
              const scale = isBeingThrown ? 0.8 : isDragging ? 1.14 : 1;

              return (
                <button
                  key={card.id}
                  type="button"
                  onPointerDown={(e) => {
                    if (!playable) return;
                    soundEngine.unlock();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setSelectedCardId(card.id);
                    setDragState({
                      cardId: card.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      dx: 0,
                      dy: 0,
                      moved: false,
                    });
                  }}
                  onPointerMove={(e) => {
                    if (!dragState || dragState.cardId !== card.id) return;
                    const dx = e.clientX - dragState.startX;
                    const dy = e.clientY - dragState.startY;
                    const moved = dragState.moved || Math.hypot(dx, dy) > 12;
                    setDragState({ ...dragState, dx, dy, moved });
                    setDragOverDiscard(dy < -55);
                  }}
                  onPointerUp={(e) => {
                    if (!dragState || dragState.cardId !== card.id) return;
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    const shouldThrow = !dragState.moved || dragState.dy < -55;
                    setDragState(null);
                    setDragOverDiscard(false);
                    if (shouldThrow && playable) {
                      handleCardActivate(card);
                    } else {
                      setSelectedCardId(null);
                    }
                  }}
                  onPointerCancel={() => {
                    if (dragState?.cardId === card.id) {
                      setDragState(null);
                      setDragOverDiscard(false);
                      setSelectedCardId(null);
                    }
                  }}
                  style={{
                    marginLeft: index === 0 ? 0 : `${overlap}px`,
                    transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`,
                    opacity: isBeingThrown ? 0 : undefined,
                    zIndex: isDragging ? 80 : isSelected ? 40 : index + 1,
                    touchAction: playable ? 'none' : 'pan-x',
                    transition: isDragging
                      ? 'none'
                      : 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease',
                  }}
                  className={`relative w-[62px] h-[90px] sm:w-[90px] sm:h-[130px] lg:w-[110px] lg:h-[160px] [@media(max-height:500px)]:w-[58px] [@media(max-height:500px)]:h-[84px] rounded-xl sm:rounded-2xl shrink-0 focus:outline-none shadow-lg select-none ${
                    playable
                      ? 'cursor-grab active:cursor-grabbing hover:-translate-y-4 hover:scale-105 ring-2 ring-amber-200 shadow-[0_12px_28px_rgba(0,0,0,0.38)]'
                      : 'opacity-75 cursor-not-allowed'
                  }`}
                >
                  <UunooCardFace card={card} skin={skin} colorblindMode={colorblindMode} />
                </button>
              );
            })}
          </div>
        </div>

        <div className="hidden sm:block w-24 shrink-0" />
      </footer>

      {/* SURRENDER / LEAVE CONFIRMATION */}
      {showSurrenderConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-md p-4">
          <div className="liquid-glass-elevated rounded-3xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">Leave Active Match?</h3>
            <p className="text-xs text-slate-600">
              Leaving early forfeits match rewards and replaces your seat with an AI substitute.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowSurrenderConfirm(false)}
                className="liquid-glass-panel px-4 py-2 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
              >
                Stay in Match
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSurrenderConfirm(false);
                  leaveRoom();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                Leave Match
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MATCH VICTORY / SUMMARY PODIUM OVERLAY */}
      {gameView.phase === 'match_over' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-lg p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Match Summary"
        >
          <div className="liquid-glass-elevated rounded-3xl p-6 sm:p-8 max-w-lg w-full text-center space-y-4 border border-amber-300">
            <div className="w-14 h-14 sm:w-16 sm:h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 flex items-center justify-center text-white shadow-xl">
              <Trophy className="w-8 h-8 sm:w-9 sm:h-9" />
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-sky-600">
                {gameView.winningTeam
                  ? `Team ${gameView.winningTeam.toUpperCase()} Wins!`
                  : 'Match Complete'}
              </div>
              <h2
                className="text-2xl sm:text-3xl font-black text-slate-900 mt-1"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {gameView.winnerId === gameView.myPlayerId ||
                (gameView.winningTeam && me?.team === gameView.winningTeam)
                  ? 'VICTORY! YOU RULED THE DECK'
                  : `${
                      gameView.players.find((p) => p.id === gameView.winnerId)?.username ?? 'Winner'
                    } Wins!`}
              </h2>
            </div>

            <div className="space-y-2 text-left">
              {[...gameView.players]
                .sort((a, b) => b.score - a.score)
                .map((p, idx) => (
                  <div
                    key={p.id}
                    className="liquid-glass-panel px-4 py-2.5 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-black text-amber-600">#{idx + 1}</span>
                      <span className="font-bold text-slate-900">{p.username}</span>
                      {p.team && (
                        <span className="text-[10px] font-black uppercase text-emerald-700">
                          ({p.team})
                        </span>
                      )}
                      {p.id === gameView.winnerId && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      )}
                    </div>
                    <span className="font-mono font-extrabold text-sky-600">{p.score} PTS</span>
                  </div>
                ))}
            </div>

            {!doubledReward ? (
              <button
                type="button"
                onClick={() =>
                  openRewardedAd({
                    title: '2× Match Reward Multiplier',
                    subtitle: 'Watch a short 5s sponsor clip to claim +200 bonus coins!',
                    rewardCoins: 200,
                    onComplete: () => setDoubledReward(true),
                  })
                }
                className="liquid-btn-gold w-full py-3 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <PlayCircle className="w-4 h-4" />
                <span>WATCH AD → 2× COINS (+200)</span>
              </button>
            ) : (
              <div className="py-2.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-700 text-xs font-extrabold flex items-center justify-center gap-1.5">
                <Coins className="w-4 h-4 text-amber-500" />
                2× Match Bonus Claimed (+200 Coins)!
              </div>
            )}

            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={rematch}
                className="liquid-btn-primary flex-1 py-3 rounded-2xl font-extrabold text-sm cursor-pointer"
              >
                Play Rematch
              </button>
              <button
                type="button"
                onClick={leaveRoom}
                className="liquid-glass-panel hover:bg-slate-100 flex-1 py-3 rounded-2xl font-bold text-sm text-slate-700 cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
