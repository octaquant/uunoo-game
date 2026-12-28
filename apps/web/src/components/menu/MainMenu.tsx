import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Bot,
  Coins,
  Compass,
  Crown,
  Flame,
  Gift,
  KeyRound,
  Music,
  Palette,
  Play,
  PlayCircle,
  PlusSquare,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { GameMode } from '@uunoo/shared-types';
import { UunooCardFace, UunooLogo, soundEngine } from '@uunoo/assets';
import { computeLevelFromXp } from '@uunoo/game-engine';
import { useGameStore } from '../../store/useGameStore';
import { useMonetizationStore } from '../../store/useMonetizationStore';
import { AdBannerSlot } from '../monetization/MonetizationUI';

const INSTANT_MODES: Array<{ id: GameMode; label: string; desc: string }> = [
  { id: 'instant', label: 'Classic', desc: '108-Card Standard Rules' },
  { id: 'blitz', label: 'Blitz 8s', desc: 'Hyper-Fast 8s Turn Clock' },
  { id: 'chaos', label: 'Chaos', desc: 'Mirror Shield, Hand Swap & Storms' },
  { id: 'squad_2v2', label: '2v2 Team Up', desc: 'Partner Cards Visible!' },
  { id: 'survival', label: 'Survival', desc: 'Multi-Round Elimination' },
];

export const MainMenu: React.FC = () => {
  const {
    profile,
    connected,
    offlineMode,
    latencyMs,
    onlineCount,
    queueStatus,
    audioSettings,
    updateAudio,
    setActiveModal,
    startInstantPlay,
    joinQueue,
    leaveQueue,
  } = useGameStore();

  const {
    coins,
    canClaimDailyBonus,
    setShopModalOpen,
    openRewardedAd,
    addCoins,
  } = useMonetizationStore();

  const handleViralShare = async () => {
    soundEngine.playButtonClick();
    const shareUrl = window.location.origin;
    const shareMsg = `Play UUNOO 2v2 Team Up with me! Free in browser — featuring the Magic DRAWER card! ${shareUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'UUNOO — 4-Color Card Arena', text: shareMsg, url: shareUrl });
      } catch {
        // User cancelled native share
      }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(shareMsg)}`, '_blank', 'noopener,noreferrer');
    }
    const shareKey = `uunoo_shared_${new Date().toISOString().slice(0, 10)}`;
    if (!localStorage.getItem(shareKey)) {
      localStorage.setItem(shareKey, '1');
      addCoins(150, 'Invite Shared! +150 Referral Coins!');
    }
  };

  const [selectedInstantMode, setSelectedInstantMode] = useState<GameMode>('instant');
  const levelInfo = computeLevelFromXp(profile?.xp ?? 0);
  const xpPercent = Math.min(100, Math.round((levelInfo.currentXp / levelInfo.nextLevelXp) * 100));
  const dailyReady = canClaimDailyBonus();

  return (
    <div
      onClick={() => soundEngine.unlock()}
      className="relative w-full h-full flex flex-col overflow-y-auto lg:overflow-hidden thin-scroll px-3.5 py-2.5 sm:px-6 sm:py-4 lg:px-10 lg:py-5 gap-3 lg:gap-4 lg:justify-between"
    >
      {/* Soft Pastel Pearl Ambient Lighting Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="aurora-ambient absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full opacity-45 blur-3xl"
          style={{ background: 'radial-gradient(circle, #C7D2FE 0%, transparent 70%)' }}
        />
        <div
          className="aurora-ambient absolute -bottom-32 right-6 w-[480px] h-[480px] rounded-full opacity-45 blur-3xl"
          style={{ background: 'radial-gradient(circle, #BAE6FD 0%, transparent 70%)' }}
        />
        <div
          className="aurora-ambient absolute top-1/3 left-1/2 w-[340px] h-[340px] rounded-full opacity-35 blur-3xl"
          style={{ background: 'radial-gradient(circle, #FDE68A 0%, transparent 70%)' }}
        />
      </div>

      {/* TOP NAVIGATION HUD */}
      <header className="relative z-10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="sm:hidden">
            <UunooLogo size="sm" />
          </div>
          <div className="hidden sm:block">
            <UunooLogo size="md" showTagline />
          </div>

          <div className="hidden xl:flex items-center gap-2 liquid-glass-panel px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-600">
            {connected ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">LIVE</span>
                <span className="text-slate-300">|</span>
                <span>{latencyMs} ms</span>
                <span className="text-slate-300">|</span>
                <Users className="w-3.5 h-3.5 text-sky-600" />
                <span>{onlineCount} Online</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                <span className="text-amber-700">
                  {offlineMode ? 'Local AI Ready' : 'Connecting...'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right: Coin Vault + Profile + Sound + Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonClick();
              setShopModalOpen(true);
            }}
            className="relative liquid-glass-panel hover:border-amber-400 border-amber-300/80 bg-amber-50/70 transition px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl sm:rounded-2xl flex items-center gap-1.5 sm:gap-2 cursor-pointer"
          >
            <Coins className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-mono text-xs sm:text-sm font-black text-amber-900">
              {coins.toLocaleString()}
            </span>
            <span className="w-4 h-4 rounded-full bg-amber-500 text-white font-black text-[11px] flex items-center justify-center leading-none">
              +
            </span>
            {dailyReady && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('profile')}
            className="liquid-glass-panel hover:border-sky-400 transition p-1.5 sm:px-3.5 sm:py-2 rounded-xl sm:rounded-2xl flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-pink-500 flex items-center justify-center font-extrabold text-xs sm:text-sm text-white shrink-0">
              {profile?.username.slice(0, 2).toUpperCase() ?? 'UU'}
            </div>
            <div className="text-left hidden md:block">
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold text-slate-900">{profile?.username}</span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800">
                  {profile?.rank ?? 'Bronze'}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[11px] font-bold text-sky-700">LVL {levelInfo.level}</span>
                <div className="w-20 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-sky-500 to-amber-500"
                    style={{ width: `${xpPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </button>

          {/* Separate Music ON/OFF Toggle */}
          <button
            type="button"
            onClick={() => updateAudio({ musicEnabled: !audioSettings.musicEnabled, muted: false })}
            aria-label="Toggle Music"
            title={audioSettings.musicEnabled ? 'Music ON (Click to Mute)' : 'Music OFF (Click to Enable)'}
            className={`liquid-glass-panel px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl sm:rounded-2xl transition cursor-pointer flex items-center gap-1.5 text-xs font-extrabold ${
              audioSettings.musicEnabled && !audioSettings.muted
                ? 'border-indigo-300 text-indigo-700 bg-indigo-50/70'
                : 'border-slate-200 text-slate-400'
            }`}
          >
            <Music className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">
              {audioSettings.musicEnabled && !audioSettings.muted ? 'Music' : 'No Music'}
            </span>
          </button>

          {/* Separate Sound FX & Voice ON/OFF Toggle */}
          <button
            type="button"
            onClick={() => updateAudio({ sfxEnabled: !audioSettings.sfxEnabled, muted: false })}
            aria-label="Toggle Sound FX"
            title={audioSettings.sfxEnabled ? 'Sound FX ON (Click to Mute)' : 'Sound FX OFF (Click to Enable)'}
            className={`liquid-glass-panel px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-xl sm:rounded-2xl transition cursor-pointer flex items-center gap-1.5 text-xs font-extrabold ${
              audioSettings.sfxEnabled && !audioSettings.muted
                ? 'border-sky-300 text-sky-700 bg-sky-50/70'
                : 'border-slate-200 text-rose-400'
            }`}
          >
            {audioSettings.sfxEnabled && !audioSettings.muted ? (
              <Volume2 className="w-4 h-4 shrink-0" />
            ) : (
              <VolumeX className="w-4 h-4 shrink-0" />
            )}
            <span className="hidden lg:inline">
              {audioSettings.sfxEnabled && !audioSettings.muted ? 'SFX' : 'Muted'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('settings')}
            aria-label="Settings"
            className="liquid-glass-panel p-2 sm:p-3 rounded-xl sm:rounded-2xl hover:border-slate-300 transition cursor-pointer"
          >
            <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-slate-700" />
          </button>
        </div>
      </header>

      {/* CENTER ARENA GRID */}
      <main className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-3.5 lg:gap-5 lg:flex-1 lg:min-h-0 items-stretch">
        {/* LEFT HERO CARD */}
        <section className="md:col-span-5 liquid-glass-elevated rounded-3xl p-4 sm:p-6 flex flex-col justify-between gap-2.5 relative overflow-hidden">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] sm:text-xs font-extrabold tracking-wider uppercase">
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-600" />
                Season 01 • Pearl Prism
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonClick();
                  openRewardedAd({
                    title: 'Free Vault Drop',
                    subtitle: 'Watch a 5s partner clip to earn instant coins.',
                    rewardCoins: 150,
                  });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-700 text-[10px] sm:text-[11px] font-extrabold cursor-pointer transition"
              >
                <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                +150 Free
              </button>
            </div>

            <h1
              className="text-xl sm:text-3xl xl:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Rule the Deck in Real Time.
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Instant 2–8 player matches with live sync, daily rewards, and tactical special cards.
            </p>

            {/* Instant Play Mode Pills */}
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {INSTANT_MODES.map((m) => {
                const active = selectedInstantMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setSelectedInstantMode(m.id);
                    }}
                    className={`px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'bg-indigo-600 border border-indigo-600 text-white shadow-sm'
                        : 'bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200/70'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fanned Decorative Showcase Cards */}
          <div className="relative h-20 sm:h-28 xl:h-34 flex items-center justify-center my-0.5 pointer-events-none">
            <div className="w-14 sm:w-20 xl:w-24 -rotate-12 -mr-4 drop-shadow-xl">
              <UunooCardFace card={{ id: 'demo1', color: 'crimson', kind: 'reverse' }} />
            </div>
            <div className="w-14 sm:w-20 xl:w-24 z-10 -translate-y-1.5 drop-shadow-xl">
              <UunooCardFace card={{ id: 'demo2', color: 'wild', kind: 'wild4' }} />
            </div>
            <div className="w-14 sm:w-20 xl:w-24 rotate-12 -ml-4 drop-shadow-xl">
              <UunooCardFace card={{ id: 'demo3', color: 'azure', kind: 'number', value: 7 }} />
            </div>
          </div>

          {/* Primary Instant Play CTA */}
          {queueStatus.inQueue ? (
            <div className="liquid-glass-panel rounded-2xl p-3 flex items-center justify-between border border-sky-400">
              <div>
                <div className="text-xs font-extrabold text-sky-700 uppercase tracking-wider">
                  Searching Match ({queueStatus.mode})...
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Players: {queueStatus.playersFound}/{queueStatus.targetPlayers} •{' '}
                  {(queueStatus.elapsedMs / 1000).toFixed(1)}s
                </div>
              </div>
              <button
                type="button"
                onClick={leaveQueue}
                className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-xs font-bold hover:bg-rose-100 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => startInstantPlay(selectedInstantMode)}
              className="liquid-btn-primary w-full py-3 sm:py-4 px-6 rounded-2xl flex items-center justify-center gap-2.5 text-sm sm:text-lg font-extrabold tracking-wide cursor-pointer"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
              INSTANT PLAY
            </button>
          )}
        </section>

        {/* RIGHT MODE MATRIX */}
        <section className="md:col-span-7 grid grid-cols-3 lg:grid-rows-3 gap-2.5 sm:gap-3.5">
          {[
            {
              title: 'Quick Match',
              desc: 'Public 4-player match',
              icon: <Zap className="w-4 h-4 sm:w-5 sm:h-5" />,
              iconBg: 'bg-sky-50 border-sky-200 text-sky-600',
              hover: 'hover:border-sky-400',
              onClick: () => joinQueue('quick', 4),
            },
            {
              title: 'Create Room',
              desc: '2–8 players, custom rules',
              icon: <PlusSquare className="w-4 h-4 sm:w-5 sm:h-5" />,
              iconBg: 'bg-purple-50 border-purple-200 text-purple-600',
              hover: 'hover:border-purple-400',
              onClick: () => setActiveModal('create_room'),
            },
            {
              title: 'Join Room',
              desc: 'Enter 6-digit invite code',
              icon: <KeyRound className="w-4 h-4 sm:w-5 sm:h-5" />,
              iconBg: 'bg-pink-50 border-pink-200 text-pink-600',
              hover: 'hover:border-pink-400',
              onClick: () => setActiveModal('join_room'),
            },
            {
              title: 'Ranked Arena',
              desc: 'Climb Bronze to Legend',
              badge: `MMR ${profile?.mmr ?? 1000}`,
              icon: <Crown className="w-4 h-4 sm:w-5 sm:h-5" />,
              iconBg: 'bg-amber-50 border-amber-200 text-amber-600',
              hover: 'hover:border-amber-400',
              onClick: () => joinQueue('ranked', 4),
            },
            {
              title: 'Challenge Duel',
              desc: '1v1 rival invites & friends',
              icon: <Swords className="w-4 h-4 sm:w-5 sm:h-5" />,
              iconBg: 'bg-emerald-50 border-emerald-200 text-emerald-600',
              hover: 'hover:border-emerald-400',
              onClick: () => setActiveModal('friends'),
            },
            {
              title: 'AI Practice',
              desc: '4 fair-play tiers • Offline',
              icon: <Bot className="w-4 h-4 sm:w-5 sm:h-5" />,
              iconBg: 'bg-blue-50 border-blue-200 text-blue-600',
              hover: 'hover:border-blue-400',
              onClick: () => setActiveModal('ai_practice'),
            },
            {
              title: 'Chaos Deck',
              desc: 'Mirror Shield & Hand Swap',
              icon: <Flame className="w-4 h-4 sm:w-5 sm:h-5" />,
              iconBg: 'bg-orange-50 border-orange-200 text-orange-600',
              hover: 'hover:border-orange-400',
              onClick: () => joinQueue('chaos', 4),
            },
            {
              title: '2v2 Team Up',
              desc: "See partner's cards • 2v2",
              badge: 'TEAM',
              icon: <Shield className="w-4 h-4 sm:w-5 sm:h-5" />,
              iconBg: 'bg-emerald-50 border-emerald-200 text-emerald-600',
              hover: 'hover:border-emerald-400',
              onClick: () => joinQueue('squad_2v2', 4),
            },
            {
              title: 'Tournaments',
              desc: 'Daily brackets & prizes',
              badge: 'EVENTS',
              icon: <Compass className="w-4 h-4 sm:w-5 sm:h-5" />,
              iconBg: 'bg-fuchsia-50 border-fuchsia-200 text-fuchsia-600',
              hover: 'hover:border-fuchsia-400',
              onClick: () => setActiveModal('tournaments'),
            },
          ].map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={item.onClick}
              className={`liquid-glass-panel ${item.hover} transition rounded-2xl p-3 sm:p-4 text-left flex flex-col justify-between gap-2 group cursor-pointer`}
            >
              <div className="flex items-center justify-between gap-1">
                <div
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center group-hover:scale-105 transition shrink-0 ${item.iconBg}`}
                >
                  {item.icon}
                </div>
                {item.badge && (
                  <span className="text-[9px] sm:text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap">
                    {item.badge}
                  </span>
                )}
              </div>
              <div>
                <div className="font-extrabold text-xs sm:text-base text-slate-900">
                  {item.title}
                </div>
                <div className="text-[10px] sm:text-xs text-slate-500 mt-0.5 leading-snug">
                  {item.desc}
                </div>
              </div>
            </button>
          ))}
        </section>
      </main>

      {/* NON-INTRUSIVE AD BANNER SLOT */}
      <div className="relative z-10 shrink-0">
        <AdBannerSlot slotId="uunoo-menu-banner" variant="leaderboard" />
      </div>

      {/* BOTTOM SECONDARY NAVIGATION BAR */}
      <footer className="relative z-10 flex items-center justify-between gap-2 shrink-0 pb-0.5">
        <nav className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonClick();
              setShopModalOpen(true);
            }}
            className="shrink-0 liquid-btn-gold px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-black cursor-pointer"
          >
            <Gift className="w-4 h-4" />
            {dailyReady ? 'Daily Bonus!' : 'Vault'}
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('profile')}
            className="shrink-0 liquid-glass-panel hover:bg-white transition px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <User className="w-4 h-4 text-sky-600" />
            Profile
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('friends')}
            className="shrink-0 liquid-glass-panel hover:bg-white transition px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <Users className="w-4 h-4 text-emerald-600" />
            Friends
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('leaderboard')}
            className="shrink-0 liquid-glass-panel hover:bg-white transition px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-600" />
            Ranks
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('achievements')}
            className="shrink-0 liquid-glass-panel hover:bg-white transition px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <Award className="w-4 h-4 text-pink-600" />
            Missions
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('cosmetics')}
            className="shrink-0 liquid-glass-panel hover:bg-white transition px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <Palette className="w-4 h-4 text-purple-600" />
            Skins
          </button>
          <button
            type="button"
            onClick={handleViralShare}
            className="shrink-0 bg-emerald-500 hover:bg-emerald-600 text-white transition px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-extrabold shadow-sm cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            Invite (+150)
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('rules')}
            className="shrink-0 liquid-glass-panel hover:bg-white transition px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-blue-600" />
            Rules
          </button>
        </nav>

        <div className="text-[11px] text-slate-600 font-semibold flex flex-wrap items-center gap-2.5 shrink-0">
          <a href="/how-to-play.html" className="hover:text-slate-900 underline">
            How to Play
          </a>
          <a href="/faq.html" className="hover:text-slate-900 underline">
            FAQ
          </a>
          <a href="/about.html" className="hover:text-slate-900 underline">
            About
          </a>
          <a href="/privacy.html" className="hover:text-slate-900 underline">
            Privacy
          </a>
          <a href="/terms.html" className="hover:text-slate-900 underline">
            Terms
          </a>
          <span>UUNOO v1.4</span>
        </div>
      </footer>
    </div>
  );
};
