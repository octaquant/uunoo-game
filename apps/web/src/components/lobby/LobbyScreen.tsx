import React, { useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  Play,
  Send,
  Settings2,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { UunooLogo, soundEngine } from '@uunoo/assets';
import { useGameStore } from '../../store/useGameStore';
import { AdBannerSlot } from '../monetization/MonetizationUI';

export const LobbyScreen: React.FC = () => {
  const {
    gameView,
    leaveRoom,
    toggleReady,
    updateRoomRules,
    addBotToRoom,
    startMatch,
  } = useGameStore();

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!gameView) return null;

  const isHost = gameView.hostId === gameView.myPlayerId;
  const me = gameView.players.find((p) => p.id === gameView.myPlayerId);
  const inviteUrl = `${window.location.origin}/?room=${gameView.roomCode}`;

  const copyRoomCode = () => {
    soundEngine.playButtonClick();
    navigator.clipboard?.writeText(gameView.roomCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const copyInviteLink = () => {
    soundEngine.playButtonClick();
    navigator.clipboard?.writeText(inviteUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const shareText = `Join my UUNOO ${gameView.mode === 'squad_2v2' ? '2v2 Team Up' : 'Multiplayer'} match! No download needed — tap to play now. Room Code: ${gameView.roomCode} ${inviteUrl}`;

  const shareWhatsApp = () => {
    soundEngine.playButtonClick();
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };

  const shareTelegram = () => {
    soundEngine.playButtonClick();
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(
        `Join my UUNOO match! Room Code: ${gameView.roomCode}`
      )}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <div className="w-full h-full flex flex-col overflow-y-auto lg:overflow-hidden thin-scroll px-3.5 py-2.5 sm:px-6 sm:py-4 lg:px-10 lg:py-6 gap-3.5 lg:justify-between">
      {/* Top Lobby Header */}
      <header className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-4">
          <UunooLogo size="sm" />
          <div className="liquid-glass-panel px-3 py-1.5 rounded-full flex items-center gap-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-sky-700">
            <span>{gameView.mode.replace('_', ' ')}</span>
            <span className="text-slate-300">•</span>
            <span>
              {gameView.players.length}/{gameView.maxPlayers}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={copyRoomCode}
            className="liquid-glass-panel hover:border-sky-400 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl flex items-center gap-2 cursor-pointer"
          >
            <span className="text-[10px] sm:text-xs text-slate-500 font-bold">CODE</span>
            <span className="font-mono text-sm sm:text-base font-extrabold tracking-widest text-indigo-700">
              {gameView.roomCode}
            </span>
            {copiedCode ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Copy className="w-4 h-4 text-slate-500" />
            )}
          </button>

          <button
            type="button"
            onClick={shareWhatsApp}
            className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white flex items-center gap-1.5 text-xs font-extrabold shadow-sm cursor-pointer transition"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={shareTelegram}
            className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white flex items-center gap-1.5 text-xs font-extrabold shadow-sm cursor-pointer transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Telegram</span>
          </button>

          <button
            type="button"
            onClick={copyInviteLink}
            className="liquid-glass-panel hover:border-purple-400 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <Link2 className="w-4 h-4 text-purple-600" />
            <span className="hidden sm:inline">{copiedLink ? 'Copied!' : 'Invite Link'}</span>
          </button>

          <button
            type="button"
            onClick={leaveRoom}
            className="liquid-glass-panel hover:bg-rose-50 border-rose-200 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold text-rose-600 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Leave</span>
          </button>
        </div>
      </header>

      {/* Main Lobby Grid */}
      <main className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-6 lg:my-auto">
        <section className="md:col-span-7 liquid-glass-elevated rounded-3xl p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-600" />
              <h2
                className="text-base sm:text-lg font-extrabold text-slate-900"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Arena Seats
              </h2>
            </div>
            {isHost && gameView.players.length < gameView.maxPlayers && (
              <button
                type="button"
                onClick={() => addBotToRoom('normal')}
                className="px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200 text-xs font-bold text-purple-700 hover:bg-purple-100 flex items-center gap-1.5 cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                + Add AI Bot
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {Array.from({ length: gameView.maxPlayers }).map((_, idx) => {
              const player = gameView.players[idx];
              if (!player) {
                return (
                  <div
                    key={`empty_${idx}`}
                    className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-3 flex items-center justify-between"
                  >
                    <span className="text-xs font-semibold text-slate-400">
                      Seat {idx + 1} • Waiting for player...
                    </span>
                  </div>
                );
              }

              return (
                <div
                  key={player.id}
                  className="liquid-glass-panel rounded-2xl p-3 flex items-center justify-between border border-slate-200"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center font-extrabold text-white text-xs shrink-0">
                      {player.isBot ? 'AI' : player.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {player.username}
                        </span>
                        {player.id === gameView.hostId && (
                          <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 font-semibold">
                        <span>{player.rank}</span>
                        {player.team && (
                          <span className="uppercase font-bold text-sky-600">
                            Team {player.team}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 text-[10px] font-extrabold px-2.5 py-1 rounded-full ${
                      player.ready
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {player.ready ? 'READY' : 'WAITING'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Configurable House Rules Panel */}
        <section className="md:col-span-5 liquid-glass-elevated rounded-3xl p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Settings2 className="w-5 h-5 text-indigo-600" />
              <h2
                className="text-base sm:text-lg font-extrabold text-slate-900"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Match Ruleset
              </h2>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-200">
                <span className="text-slate-600 font-semibold">Table Capacity</span>
                <select
                  disabled={!isHost}
                  value={gameView.maxPlayers}
                  onChange={(e) => updateRoomRules({}, Number(e.target.value))}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-slate-900 font-bold"
                >
                  {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} Players
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-slate-200">
                <span className="text-slate-600 font-semibold">Starting Hand</span>
                <select
                  disabled={!isHost}
                  value={gameView.houseRules.initialHandSize}
                  onChange={(e) => updateRoomRules({ initialHandSize: Number(e.target.value) })}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-slate-900 font-bold"
                >
                  {[5, 7, 9, 10].map((n) => (
                    <option key={n} value={n}>
                      {n} Cards
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-slate-200">
                <span className="text-slate-600 font-semibold">Turn Timer</span>
                <select
                  disabled={!isHost}
                  value={gameView.houseRules.turnTimerSeconds}
                  onChange={(e) => updateRoomRules({ turnTimerSeconds: Number(e.target.value) })}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-slate-900 font-bold"
                >
                  {[8, 12, 15, 20, 30].map((sec) => (
                    <option key={sec} value={sec}>
                      {sec} Seconds
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center justify-between py-1.5 border-b border-slate-200 cursor-pointer">
                <span className="text-slate-600 font-semibold">Stack +2 / +4 Draw Cards</span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={gameView.houseRules.stackDrawCards}
                  onChange={(e) => updateRoomRules({ stackDrawCards: e.target.checked })}
                  className="accent-indigo-600 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between py-1.5 border-b border-slate-200 cursor-pointer">
                <span className="text-slate-600 font-semibold">Zero-Seven Hand Swap</span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={gameView.houseRules.zeroSevenSwap}
                  onChange={(e) => updateRoomRules({ zeroSevenSwap: e.target.checked })}
                  className="accent-indigo-600 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between py-1.5 cursor-pointer">
                <span className="text-slate-600 font-semibold">Chaos Action Cards</span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={gameView.houseRules.enableChaosCards}
                  onChange={(e) => updateRoomRules({ enableChaosCards: e.target.checked })}
                  className="accent-indigo-600 w-4 h-4"
                />
              </label>
            </div>
          </div>

          <div className="pt-2">
            {isHost ? (
              <button
                type="button"
                onClick={startMatch}
                className="liquid-btn-primary w-full py-3.5 rounded-2xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                START MATCH
              </button>
            ) : (
              <button
                type="button"
                onClick={() => toggleReady(!me?.ready)}
                className="liquid-btn-primary w-full py-3.5 rounded-2xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-5 h-5" />
                {me?.ready ? 'READY (CLICK TO UNREADY)' : 'MARK READY'}
              </button>
            )}
          </div>
        </section>
      </main>

      <AdBannerSlot slotId="uunoo-lobby-banner" variant="compact" className="shrink-0" />
    </div>
  );
};
