import React, { useEffect, useState } from 'react';
import {
  Award,
  Bot,
  Check,
  Crown,
  Flame,
  KeyRound,
  Lock,
  Palette,
  PlusSquare,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AiDifficulty, GameMode, PlayerProfile } from '@uunoo/shared-types';
import { GraphicsQuality, useGameStore } from '../../store/useGameStore';

export const SecondaryModals: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    serverUrl,
    profile,
    onlinePlayers,
    createRoom,
    joinRoom,
    startOfflinePractice,
    upgradeOrRegister,
    loginRegistered,
    equipCosmetic,
    sendChallenge,
    graphicsQuality,
    setGraphicsQuality,
    reducedMotion,
    setReducedMotion,
    colorblindMode,
    setColorblindMode,
    audioSettings,
    updateAudio,
  } = useGameStore();

  // Create room form state
  const [roomMode, setRoomMode] = useState<GameMode>('private');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [roomPassword, setRoomPassword] = useState('');
  const [aiFillCount, setAiFillCount] = useState(0);
  const [aiDiff, setAiDiff] = useState<AiDifficulty>('normal');
  const [stackDraw, setStackDraw] = useState(true);
  const [chaosEnabled, setChaosEnabled] = useState(false);

  // Join room form state
  const [joinCode, setJoinCode] = useState('');
  const [joinPass, setJoinPass] = useState('');

  // AI Practice state
  const [practiceDiff, setPracticeDiff] = useState<AiDifficulty>('normal');
  const [practiceCount, setPracticeCount] = useState(4);

  // Auth upgrade/login state
  const [authTab, setAuthTab] = useState<'upgrade' | 'login'>('upgrade');
  const [authUser, setAuthUser] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  // Leaderboard data
  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);

  useEffect(() => {
    if (activeModal === 'leaderboard') {
      fetch(`${serverUrl}/api/leaderboard`)
        .then((r) => r.json())
        .then((d) => setLeaderboard(d.leaderboard ?? []))
        .catch(() => {});
    }
  }, [activeModal, serverUrl]);

  if (!activeModal) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-white/45 backdrop-blur-md p-6"
      role="dialog"
      aria-modal="true"
    >
      <div className="liquid-glass-elevated rounded-3xl max-w-2xl w-full max-h-[86vh] overflow-y-auto p-6 lg:p-8 relative">
        <button
          type="button"
          onClick={() => setActiveModal(null)}
          aria-label="Close Modal"
          className="absolute top-5 right-5 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* ================================================================
            1. CREATE PRIVATE ROOM MODAL
           ================================================================ */}
        {activeModal === 'create_room' && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-indigo-600">
                <PlusSquare className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Create Multiplayer Room</h2>
                <p className="text-xs text-slate-600">
                  Configure room capacity, privacy password, AI bots, and house rules.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1.5">Game Mode</label>
                <select
                  value={roomMode}
                  onChange={(e) => setRoomMode(e.target.value as GameMode)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900 font-bold"
                >
                  <option value="private">Classic Custom</option>
                  <option value="blitz">Blitz (8s Turn Clock)</option>
                  <option value="chaos">Chaos Mode</option>
                  <option value="squad_2v2">Squad Battle (2v2)</option>
                  <option value="survival">Survival Elimination</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1.5">Max Players (2–8)</label>
                <select
                  value={maxPlayers}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setMaxPlayers(val);
                    if (aiFillCount >= val) setAiFillCount(val - 1);
                  }}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900 font-bold"
                >
                  {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} Players
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1.5">
                  Optional Room Password
                </label>
                <input
                  type="password"
                  placeholder="Leave blank for open invite"
                  value={roomPassword}
                  onChange={(e) => setRoomPassword(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1.5">Initial AI Fill Bots</label>
                <select
                  value={aiFillCount}
                  onChange={(e) => setAiFillCount(Number(e.target.value))}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900 font-bold"
                >
                  {Array.from({ length: maxPlayers }).map((_, idx) => (
                    <option key={idx} value={idx}>
                      {idx} AI Bots
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-6 text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-semibold">
                <input
                  type="checkbox"
                  checked={stackDraw}
                  onChange={(e) => setStackDraw(e.target.checked)}
                  className="accent-cyan-400"
                />
                Allow +2 / +4 Stacking
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-semibold">
                <input
                  type="checkbox"
                  checked={chaosEnabled}
                  onChange={(e) => setChaosEnabled(e.target.checked)}
                  className="accent-cyan-400"
                />
                Include Chaos Action Cards
              </label>
            </div>

            <button
              type="button"
              onClick={() =>
                createRoom({
                  mode: roomMode,
                  maxPlayers,
                  isPrivate: true,
                  password: roomPassword || undefined,
                  aiFillCount,
                  aiDifficulty: aiDiff,
                  houseRules: {
                    stackDrawCards: stackDraw,
                    enableChaosCards: chaosEnabled || roomMode === 'chaos',
                  },
                })
              }
              className="liquid-btn-primary w-full py-3.5 rounded-2xl font-extrabold text-sm cursor-pointer"
            >
              CREATE & ENTER LOBBY
            </button>
          </div>
        )}

        {/* ================================================================
            2. JOIN ROOM MODAL
           ================================================================ */}
        {activeModal === 'join_room' && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-pink-500/20 border border-pink-400/40 flex items-center justify-center text-pink-600">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Join Private Room</h2>
                <p className="text-xs text-slate-600">
                  Enter the 6-character room code shared by your host.
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1.5">Room Code</label>
                <input
                  type="text"
                  maxLength={8}
                  placeholder="e.g. X7K9P2"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="w-full bg-white border border-white/25 rounded-xl px-4 py-3 font-mono text-lg font-extrabold tracking-widest text-sky-600 uppercase"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1.5">
                  Password (if required)
                </label>
                <input
                  type="password"
                  placeholder="Optional"
                  value={joinPass}
                  onChange={(e) => setJoinPass(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-slate-900"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={joinCode.trim().length < 4}
              onClick={() => joinRoom(joinCode.trim(), joinPass || undefined)}
              className="liquid-btn-primary w-full py-3.5 rounded-2xl font-extrabold text-sm disabled:opacity-40 cursor-pointer"
            >
              JOIN ARENA
            </button>
          </div>
        )}

        {/* ================================================================
            3. AI PRACTICE MODAL
           ================================================================ */}
        {activeModal === 'ai_practice' && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-600">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">AI Tactical Practice</h2>
                <p className="text-xs text-slate-600">
                  Fair-play AI bots inspect only public table state and their own hand. Works offline.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {(
                [
                  { id: 'beginner', title: 'Beginner', desc: 'Casual pacing, forgiving plays' },
                  { id: 'normal', title: 'Normal', desc: 'Balanced color & action awareness' },
                  { id: 'advanced', title: 'Advanced', desc: 'Tracks discards & targets leaders' },
                  { id: 'expert', title: 'Expert', desc: 'Probability card-counting & traps' },
                ] as Array<{ id: AiDifficulty; title: string; desc: string }>
              ).map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setPracticeDiff(tier.id)}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                    practiceDiff === tier.id
                      ? 'bg-cyan-500/20 border-cyan-300 text-slate-900'
                      : 'bg-slate-100/80 border-slate-200 text-slate-600'
                  }`}
                >
                  <div className="font-extrabold text-sm">{tier.title}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">{tier.desc}</div>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-600">Total Table Players (You + AI)</span>
              <div className="flex gap-2">
                {[2, 4, 6, 8].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPracticeCount(n)}
                    className={`px-3.5 py-1.5 rounded-xl font-bold cursor-pointer ${
                      practiceCount === n
                        ? 'bg-purple-500 text-slate-900'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {n}P
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => startOfflinePractice(practiceDiff, practiceCount)}
              className="liquid-btn-primary w-full py-3.5 rounded-2xl font-extrabold text-sm cursor-pointer"
            >
              LAUNCH PRACTICE MATCH
            </button>
          </div>
        )}

        {/* ================================================================
            4. PROFILE & GUEST ACCOUNT UPGRADE
           ================================================================ */}
        {activeModal === 'profile' && profile && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-400 via-purple-500 to-pink-500 flex items-center justify-center font-black text-xl text-slate-950">
                {profile.username.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-extrabold text-slate-900">{profile.username}</h2>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-cyan-400/20 text-cyan-200 border border-cyan-400/40">
                    {profile.isGuest ? 'GUEST SESSION' : 'REGISTERED'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Rank: <strong className="text-amber-600">{profile.rank}</strong> ({profile.mmr}{' '}
                  MMR) • Level {profile.level} ({profile.xp} XP)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="liquid-glass-panel p-3 rounded-2xl">
                <div className="text-lg font-black text-emerald-600">{profile.wins}</div>
                <div className="text-[11px] text-slate-500">Wins</div>
              </div>
              <div className="liquid-glass-panel p-3 rounded-2xl">
                <div className="text-lg font-black text-rose-300">{profile.losses}</div>
                <div className="text-[11px] text-slate-500">Losses</div>
              </div>
              <div className="liquid-glass-panel p-3 rounded-2xl">
                <div className="text-lg font-black text-sky-600">
                  {profile.wins + profile.losses > 0
                    ? `${Math.round((profile.wins / (profile.wins + profile.losses)) * 100)}%`
                    : '0%'}
                </div>
                <div className="text-[11px] text-slate-500">Win Rate</div>
              </div>
            </div>

            <div className="liquid-glass-panel p-4 rounded-2xl space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAuthTab('upgrade')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    authTab === 'upgrade'
                      ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/50'
                      : 'text-slate-500'
                  }`}
                >
                  {profile.isGuest ? 'Upgrade Guest Account' : 'Create New Account'}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('login')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-purple-500/30 text-purple-200 border border-purple-400/50'
                      : 'text-slate-500'
                  }`}
                >
                  Sign In Existing
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <input
                  type="text"
                  placeholder="Choose Username"
                  value={authUser}
                  onChange={(e) => setAuthUser(e.target.value)}
                  className="bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900"
                />
                <input
                  type="password"
                  placeholder="Password (min 4 chars)"
                  value={authPass}
                  onChange={(e) => setAuthPass(e.target.value)}
                  className="bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900"
                />
              </div>

              {authSuccess && (
                <div className="text-xs text-emerald-600 font-semibold flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  {authSuccess}
                </div>
              )}

              <button
                type="button"
                onClick={async () => {
                  const ok =
                    authTab === 'upgrade'
                      ? await upgradeOrRegister(authUser, authPass)
                      : await loginRegistered(authUser, authPass);
                  if (ok) {
                    setAuthSuccess('Account synced and saved!');
                    setAuthUser('');
                    setAuthPass('');
                  }
                }}
                className="liquid-btn-primary px-5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                {authTab === 'upgrade' ? 'Save Progress & Register' : 'Sign In'}
              </button>
            </div>
          </div>
        )}

        {/* ================================================================
            5. FRIENDS & LIVE CHALLENGES
           ================================================================ */}
        {activeModal === 'friends' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Users className="w-6 h-6 text-emerald-600" />
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Online Players & Challenges</h2>
                <p className="text-xs text-slate-600">
                  Challenge any active player in the lobby to an instant 1v1 duel.
                </p>
              </div>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {onlinePlayers.filter((p) => p.id !== profile?.id).length === 0 ? (
                <div className="liquid-glass-panel p-5 rounded-2xl text-center text-xs text-slate-500">
                  No other human players online right now. Open a second browser tab or share a
                  Private Room link to play multiplayer!
                </div>
              ) : (
                onlinePlayers
                  .filter((p) => p.id !== profile?.id)
                  .map((p) => (
                    <div
                      key={p.id}
                      className="liquid-glass-panel px-4 py-3 rounded-2xl flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">{p.username}</span>
                        <span className="ml-2 text-sky-600">{p.rank}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => sendChallenge(p.id, 'challenge')}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 font-bold flex items-center gap-1.5 hover:bg-emerald-500/40 cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5" />
                        Challenge 1v1
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        {/* ================================================================
            6. GLOBAL LEADERBOARD
           ================================================================ */}
        {activeModal === 'leaderboard' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Trophy className="w-6 h-6 text-amber-600" />
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Global Ranked Leaderboard</h2>
                <p className="text-xs text-slate-600">
                  Top UUNOO competitors ranked by seasonal MMR.
                </p>
              </div>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {leaderboard.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="liquid-glass-panel px-4 py-2.5 rounded-xl flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-black text-amber-600 w-6">#{idx + 1}</span>
                    <span className="font-bold text-slate-900">{entry.username}</span>
                    <span className="px-2 py-0.5 rounded-full bg-purple-500/25 text-purple-200 text-[10px] font-bold">
                      {entry.rank}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 font-mono">
                    <span className="text-slate-500">
                      {entry.wins}W / {entry.losses}L
                    </span>
                    <span className="font-extrabold text-sky-600">{entry.mmr} MMR</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================
            7. ACHIEVEMENTS & DAILY MISSIONS
           ================================================================ */}
        {activeModal === 'achievements' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Award className="w-6 h-6 text-pink-600" />
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Daily Missions & Achievements</h2>
                <p className="text-xs text-slate-600">
                  Fair cosmetic & XP progression — zero pay-to-win mechanics.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { title: 'First Victory', desc: 'Win your first UUNOO match (+150 XP)', done: (profile?.wins ?? 0) >= 1 },
                { title: 'Prism Tactician', desc: 'Play 3 matches in any multiplayer mode (+200 XP)', done: ((profile?.wins ?? 0) + (profile?.losses ?? 0)) >= 3 },
                { title: 'Hot Streak', desc: 'Achieve a 3-match win streak (+350 XP)', done: (profile?.winStreak ?? 0) >= 3 },
              ].map((m) => (
                <div
                  key={m.title}
                  className="liquid-glass-panel p-3.5 rounded-2xl flex items-center justify-between"
                >
                  <div>
                    <div className="font-extrabold text-slate-900">{m.title}</div>
                    <div className="text-slate-600 mt-0.5">{m.desc}</div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full font-extrabold ${
                      m.done
                        ? 'bg-emerald-500/25 text-emerald-600 border border-emerald-400/40'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {m.done ? 'COMPLETED' : 'ACTIVE'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================
            8. COSMETICS COLLECTION
           ================================================================ */}
        {activeModal === 'cosmetics' && profile && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Palette className="w-6 h-6 text-indigo-600" />
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Liquid Prism Cosmetics</h2>
                <p className="text-xs text-slate-600">
                  Customize your card finish and arena aesthetic.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {(
                [
                  { id: 'liquid-prism', name: 'Liquid Prism (Default)', desc: 'Iridescent frosted glass border' },
                  { id: 'obsidian-gold', name: 'Obsidian Sovereign', desc: '24K gold specular edge trim' },
                  { id: 'cyber-aurora', name: 'Cyber Aurora', desc: 'Cyan-violet plasma refraction' },
                  { id: 'emerald-glass', name: 'Emerald Nexus', desc: 'Deep emerald crystalline sheen' },
                ] as const
              ).map((skin) => {
                const equipped = profile.cosmetics.cardSkin === skin.id;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => equipCosmetic('cardSkin', skin.id)}
                    className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                      equipped
                        ? 'bg-purple-500/25 border-cyan-300 text-slate-900'
                        : 'bg-slate-100/80 border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="font-extrabold text-sm">{skin.name}</div>
                    <div className="text-[11px] opacity-80 mt-1">{skin.desc}</div>
                    <div className="mt-2 text-[10px] font-black uppercase text-sky-600">
                      {equipped ? 'EQUIPPED' : 'CLICK TO EQUIP'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ================================================================
            9. SETTINGS (AUDIO, GRAPHICS QUALITY, ACCESSIBILITY)
           ================================================================ */}
        {activeModal === 'settings' && (
          <div className="space-y-5 text-xs">
            <h2 className="text-xl font-extrabold text-slate-900">Arena Settings</h2>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between font-bold text-slate-600 mb-1">
                  <span>Master Volume</span>
                  <span>{Math.round(audioSettings.masterVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioSettings.masterVolume}
                  onChange={(e) => updateAudio({ masterVolume: Number(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <div className="flex justify-between font-bold text-slate-600 mb-1">
                  <span>Sound Effects (SFX)</span>
                  <span>{Math.round(audioSettings.sfxVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioSettings.sfxVolume}
                  onChange={(e) => updateAudio({ sfxVolume: Number(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <div className="flex justify-between font-bold text-slate-600 mb-1">
                  <span>Ambient Synth Music</span>
                  <span>{Math.round(audioSettings.musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioSettings.musicVolume}
                  onChange={(e) => updateAudio({ musicVolume: Number(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <span className="font-bold text-slate-700">Adaptive Liquid Glass Quality</span>
              <div className="flex gap-1.5">
                {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setGraphicsQuality(q)}
                    className={`px-3 py-1.5 rounded-xl font-extrabold uppercase cursor-pointer ${
                      graphicsQuality === q
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between pt-2 border-t border-slate-200 cursor-pointer">
              <span className="font-bold text-slate-700">
                Colorblind Geometric Symbols on Cards
              </span>
              <input
                type="checkbox"
                checked={colorblindMode}
                onChange={(e) => setColorblindMode(e.target.checked)}
                className="accent-cyan-400 w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between pt-2 border-t border-slate-200 cursor-pointer">
              <span className="font-bold text-slate-700">Reduced Motion Accessibility</span>
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="accent-cyan-400 w-4 h-4"
              />
            </label>
          </div>
        )}

        {/* ================================================================
            10. TOURNAMENTS PREVIEW
           ================================================================ */}
        {activeModal === 'tournaments' && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <Crown className="w-6 h-6 text-amber-600" />
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  UUNOO Championship Series (Preview)
                </h2>
                <p className="text-slate-600">
                  Scheduled brackets unlock once seasonal ranked pools reach full concurrency.
                </p>
              </div>
            </div>
            <div className="liquid-glass-panel p-4 rounded-2xl space-y-2">
              <div className="flex justify-between font-bold text-slate-900">
                <span>Daily Prism Cup (16-Player Single Elimination)</span>
                <span className="text-sky-600">Opens 20:00 UTC</span>
              </div>
              <p className="text-slate-500">
                Top 4 finalists earn exclusive seasonal avatar halos and bonus Ranked MMR.
              </p>
            </div>
          </div>
        )}

        {/* ================================================================
            11. RULES & HOW TO PLAY
           ================================================================ */}
        {activeModal === 'rules' && (
          <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
            <h2 className="text-xl font-extrabold text-slate-900">Official UUNOO Ruleset</h2>
            <p>
              <strong>Objective:</strong> Be the first player to empty your hand. Match the top
              discard card by <strong>Prism Color</strong>, <strong>Number (0–9)</strong>, or{' '}
              <strong>Action Symbol</strong>.
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
              <li>
                <strong>Skip (SKP):</strong> Next player in turn direction loses their turn.
              </li>
              <li>
                <strong>Reverse (REV):</strong> Flips turn direction (acts as Skip in 2-player
                duels).
              </li>
              <li>
                <strong>Draw +2 & Wild +4:</strong> Forces the next player to draw cards (stackable
                when house rule is active).
              </li>
              <li>
                <strong>UUNOO Call:</strong> Press <strong>UUNOO!</strong> when down to 1 or 2
                cards. If you finish a turn with 1 card without calling UUNOO, opponents can click{' '}
                <strong>CATCH!</strong> to deal you +2 penalty cards.
              </li>
              <li>
                <strong>Chaos Action Cards:</strong> Mirror Shield reflects draw stacks; Color
                Storm makes every opponent draw 1; Hand Swap exchanges hands with a target; Time
                Freeze skips the next turn.
              </li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
