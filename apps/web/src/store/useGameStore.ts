import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import {
  AiDifficulty,
  AuthoritativeMatchState,
  ChallengeInvite,
  ClientGameView,
  DEFAULT_HOUSE_RULES,
  GameMode,
  HouseRules,
  PlayableColor,
  PlayerProfile,
} from '@uunoo/shared-types';
import {
  applyCatchUunoo,
  applyDeclareUunoo,
  applyDrawCard,
  applyPassTurn,
  applyPlayCard,
  computeBotDecision,
  initializeRound,
  projectClientView,
} from '@uunoo/game-engine';
import {
  ClientToServerEvents,
  ServerToClientEvents,
  SOCKET_EVENTS,
  createActionId,
} from '@uunoo/networking';
import { AudioSettings, soundEngine } from '@uunoo/assets';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type ActiveModal =
  | null
  | 'create_room'
  | 'join_room'
  | 'ai_practice'
  | 'profile'
  | 'friends'
  | 'leaderboard'
  | 'achievements'
  | 'cosmetics'
  | 'settings'
  | 'rules'
  | 'tournaments';

export interface FloatingBubble {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  kind: 'chat' | 'reaction';
  timestamp: number;
}

interface GameStore {
  serverUrl: string;
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;
  connected: boolean;
  offlineMode: boolean;
  latencyMs: number;
  sessionToken: string | null;
  profile: PlayerProfile | null;
  onlineCount: number;
  onlinePlayers: Array<{ id: string; username: string; rank: string; status: 'online' | 'in_match' }>;

  queueStatus: {
    inQueue: boolean;
    mode?: GameMode;
    elapsedMs: number;
    playersFound: number;
    targetPlayers: number;
  };

  gameView: ClientGameView | null;
  offlineState: AuthoritativeMatchState | null;
  bubbles: FloatingBubble[];
  incomingChallenge: ChallengeInvite | null;
  toastError: string | null;

  activeModal: ActiveModal;
  graphicsQuality: GraphicsQuality;
  reducedMotion: boolean;
  colorblindMode: boolean;
  autoSortHand: boolean;
  audioSettings: AudioSettings;

  // Actions
  initializeApp: () => Promise<void>;
  setActiveModal: (modal: ActiveModal) => void;
  setGraphicsQuality: (q: GraphicsQuality) => void;
  setReducedMotion: (v: boolean) => void;
  setColorblindMode: (v: boolean) => void;
  setAutoSortHand: (v: boolean) => void;
  updateAudio: (partial: Partial<AudioSettings>) => void;
  clearToast: () => void;

  // Auth
  upgradeOrRegister: (username: string, password: string) => Promise<boolean>;
  loginRegistered: (username: string, password: string) => Promise<boolean>;
  equipCosmetic: (key: 'cardSkin' | 'tableTheme' | 'avatarFrame', value: string) => void;

  // Matchmaking & Rooms
  startInstantPlay: (mode?: GameMode) => void;
  joinQueue: (mode: GameMode, maxPlayers?: number) => void;
  leaveQueue: () => void;
  createRoom: (opts: {
    mode?: GameMode;
    maxPlayers?: number;
    isPrivate?: boolean;
    password?: string;
    aiFillCount?: number;
    aiDifficulty?: AiDifficulty;
    houseRules?: Partial<HouseRules>;
  }) => void;
  joinRoom: (roomCode: string, password?: string) => void;
  leaveRoom: () => void;
  toggleReady: (ready: boolean) => void;
  updateRoomRules: (rules: Partial<HouseRules>, maxPlayers?: number) => void;
  addBotToRoom: (difficulty?: AiDifficulty) => void;
  startMatch: () => void;
  rematch: () => void;

  // Offline AI Practice fallback (supports Classic & 2v2 Team Up!)
  startOfflinePractice: (difficulty: AiDifficulty, playerCount: number, mode?: GameMode) => void;

  // In-Game Actions
  playCard: (cardId: string, chosenColor?: PlayableColor, targetPlayerId?: string) => void;
  drawCard: () => void;
  passTurn: () => void;
  declareUunoo: () => void;
  catchUunoo: (targetPlayerId: string) => void;
  sendQuickChat: (presetId: string) => void;
  sendReaction: (reactionId: string) => void;
  sendChallenge: (targetPlayerId: string, mode: GameMode) => void;
  respondChallenge: (challengeId: string, accept: boolean) => void;
}

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export const useGameStore = create<GameStore>((set, get) => ({
  serverUrl: SERVER_URL,
  socket: null,
  connected: false,
  offlineMode: false,
  latencyMs: 24,
  sessionToken: localStorage.getItem('uunoo_token'),
  profile: null,
  onlineCount: 1,
  onlinePlayers: [],

  queueStatus: {
    inQueue: false,
    elapsedMs: 0,
    playersFound: 0,
    targetPlayers: 0,
  },

  gameView: null,
  offlineState: null,
  bubbles: [],
  incomingChallenge: null,
  toastError: null,

  activeModal: null,
  graphicsQuality: (localStorage.getItem('uunoo_gfx') as GraphicsQuality) || 'high',
  reducedMotion: localStorage.getItem('uunoo_motion') === 'true',
  colorblindMode: localStorage.getItem('uunoo_cb') !== 'false',
  autoSortHand: localStorage.getItem('uunoo_sort') !== 'false',
  audioSettings: soundEngine.settings,

  initializeApp: async () => {
    // Detect weaker hardware automatically to calibrate default graphics
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    if (!localStorage.getItem('uunoo_gfx') && cores <= 2) {
      get().setGraphicsQuality('medium');
    }

    let token = localStorage.getItem('uunoo_token');
    let profile: PlayerProfile | null = null;

    try {
      if (!token) {
        const res = await fetch(`${SERVER_URL}/api/auth/guest`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        if (res.ok) {
          const data = await res.json();
          token = data.token;
          profile = data.profile;
          if (token) localStorage.setItem('uunoo_token', token);
        }
      }
    } catch {
      // Server unreachable; enable seamless local offline guest profile
    }

    if (!profile) {
      profile = {
        id: `local_${Math.random().toString(36).slice(2, 10)}`,
        username: `Player_${Math.floor(1000 + Math.random() * 9000)}`,
        avatarId: 'neon-fox',
        isGuest: true,
        isBot: false,
        rank: 'Bronze',
        mmr: 1000,
        xp: 0,
        level: 1,
        wins: 0,
        losses: 0,
        winStreak: 0,
        cosmetics: {
          cardSkin: 'liquid-prism',
          tableTheme: 'midnight-nebula',
          avatarFrame: 'default',
        },
        friends: [],
        blockedIds: [],
        achievements: [],
      };
    }

    set({ sessionToken: token, profile });

    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      set({ connected: true, offlineMode: false });
      const tok = get().sessionToken || '';
      socket.emit(SOCKET_EVENTS.AUTH_SESSION, { token: tok });
      socket.emit(SOCKET_EVENTS.PING_CHECK, { clientTime: Date.now() });

      // Auto-join room from invite URL (?room=XXXXXX)
      const params = new URLSearchParams(window.location.search);
      const inviteCode = params.get('room');
      if (inviteCode && inviteCode.length >= 4) {
        setTimeout(() => {
          socket.emit(SOCKET_EVENTS.ROOM_JOIN, { roomCode: inviteCode.toUpperCase() });
          window.history.replaceState({}, '', window.location.pathname);
        }, 300);
      }
    });

    socket.on('disconnect', () => {
      set({ connected: false });
    });

    socket.on('connect_error', () => {
      set({ connected: false, offlineMode: true });
    });

    socket.on(SOCKET_EVENTS.AUTH_OK, ({ profile: authed }) => {
      set({ profile: authed });
    });

    socket.on(SOCKET_EVENTS.PONG_CHECK, ({ clientTime }) => {
      const rtt = Math.max(4, Math.round((Date.now() - clientTime) / 2));
      set({ latencyMs: rtt });
    });

    socket.on(SOCKET_EVENTS.QUEUE_STATUS, (status) => {
      set({ queueStatus: status });
    });

    socket.on(SOCKET_EVENTS.STATE_SYNC, (newView) => {
      const prev = get().gameView;
      if (!prev && newView.phase === 'playing') {
        soundEngine.playMatchFound();
        soundEngine.playShuffle();
      } else if (prev && prev.stateVersion !== newView.stateVersion) {
        const prevEventIds = new Set(prev.events.map((e) => e.id));
        const newEvents = newView.events.filter((e) => !prevEventIds.has(e.id));
        const eventsToCheck = newEvents.length > 0 ? newEvents : newView.events.slice(-1);

        const uunooEvt = eventsToCheck.find((e) => e.type === 'uunoo_declared');
        const catchEvt = eventsToCheck.find((e) => e.type === 'uunoo_caught');
        const playedEvt = eventsToCheck.find((e) => e.type === 'card_played');
        const drawnEvt = eventsToCheck.find((e) => e.type === 'card_drawn');

        if (uunooEvt) soundEngine.playUunooCall();
        else if (catchEvt) soundEngine.playCatchPenalty();
        else if (playedEvt) soundEngine.playCardByKind(playedEvt.card?.kind);
        else if (drawnEvt) soundEngine.playCardDraw();

        const mySlot = newView.players.find((p) => p.id === newView.myPlayerId);
        if (
          newView.phase === 'playing' &&
          mySlot &&
          mySlot.seatIndex === newView.currentTurnSeat &&
          prev.currentTurnSeat !== newView.currentTurnSeat
        ) {
          soundEngine.playTurnNotify();
        }
        if (prev.phase !== 'match_over' && newView.phase === 'match_over') {
          if (newView.winnerId === newView.myPlayerId) soundEngine.playVictory();
          else soundEngine.playDefeat();
        }
      }
      set({ gameView: newView, activeModal: null });
    });

    socket.on(SOCKET_EVENTS.ROOM_LEFT, () => {
      set({ gameView: null });
    });

    socket.on(SOCKET_EVENTS.ACTION_ERROR, ({ message }) => {
      set({ toastError: message });
      setTimeout(() => {
        if (get().toastError === message) set({ toastError: null });
      }, 4000);
    });

    socket.on(SOCKET_EVENTS.CHAT_MESSAGE, (msg) => {
      const bubble: FloatingBubble = {
        id: msg.id,
        senderId: msg.senderId,
        senderName: msg.senderName,
        content: msg.text,
        kind: 'chat',
        timestamp: msg.timestamp,
      };
      set((s) => ({ bubbles: [...s.bubbles.slice(-6), bubble] }));
      setTimeout(() => {
        set((s) => ({ bubbles: s.bubbles.filter((b) => b.id !== bubble.id) }));
      }, 3600);
    });

    socket.on(SOCKET_EVENTS.REACTION_BURST, (react) => {
      const bubble: FloatingBubble = {
        id: react.id,
        senderId: react.senderId,
        senderName: react.senderName,
        content: react.reactionId,
        kind: 'reaction',
        timestamp: react.timestamp,
      };
      set((s) => ({ bubbles: [...s.bubbles.slice(-6), bubble] }));
      setTimeout(() => {
        set((s) => ({ bubbles: s.bubbles.filter((b) => b.id !== bubble.id) }));
      }, 3000);
    });

    socket.on(SOCKET_EVENTS.CHALLENGE_RECEIVED, (invite) => {
      soundEngine.playMatchFound();
      set({ incomingChallenge: invite });
    });

    socket.on(SOCKET_EVENTS.ONLINE_PLAYERS, ({ count, players }) => {
      set({ onlineCount: Math.max(1, count), onlinePlayers: players });
    });

    setInterval(() => {
      if (socket.connected) {
        socket.emit(SOCKET_EVENTS.PING_CHECK, { clientTime: Date.now() });
      }
    }, 8000);

    set({ socket });
  },

  setActiveModal: (modal) => {
    soundEngine.unlock();
    soundEngine.playButtonClick();
    set({ activeModal: modal });
  },

  setGraphicsQuality: (q) => {
    localStorage.setItem('uunoo_gfx', q);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-graphics', q);
    }
    set({ graphicsQuality: q });
  },

  setReducedMotion: (v) => {
    localStorage.setItem('uunoo_motion', String(v));
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-reduced-motion', String(v));
    }
    set({ reducedMotion: v });
  },

  setColorblindMode: (v) => {
    localStorage.setItem('uunoo_cb', String(v));
    set({ colorblindMode: v });
  },

  setAutoSortHand: (v) => {
    localStorage.setItem('uunoo_sort', String(v));
    set({ autoSortHand: v });
  },

  updateAudio: (partial) => {
    soundEngine.unlock();
    soundEngine.updateSettings(partial);
    set({ audioSettings: { ...soundEngine.settings } });
  },

  clearToast: () => set({ toastError: null }),

  upgradeOrRegister: async (username, password) => {
    try {
      const res = await fetch(`${SERVER_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          password,
          guestToken: get().sessionToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        set({ toastError: data.error || 'Registration failed.' });
        return false;
      }
      localStorage.setItem('uunoo_token', data.token);
      set({ sessionToken: data.token, profile: data.profile });
      get().socket?.emit(SOCKET_EVENTS.AUTH_SESSION, { token: data.token });
      return true;
    } catch {
      set({ toastError: 'Server offline — cannot register right now.' });
      return false;
    }
  },

  loginRegistered: async (username, password) => {
    try {
      const res = await fetch(`${SERVER_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        set({ toastError: data.error || 'Login failed.' });
        return false;
      }
      localStorage.setItem('uunoo_token', data.token);
      set({ sessionToken: data.token, profile: data.profile });
      get().socket?.emit(SOCKET_EVENTS.AUTH_SESSION, { token: data.token });
      return true;
    } catch {
      set({ toastError: 'Server offline — cannot login right now.' });
      return false;
    }
  },

  equipCosmetic: (key, value) => {
    const prof = get().profile;
    if (!prof) return;
    set({
      profile: {
        ...prof,
        cosmetics: {
          ...prof.cosmetics,
          [key]: value,
        },
      },
    });
    soundEngine.playButtonClick();
  },

  startInstantPlay: (mode = 'instant') => {
    soundEngine.unlock();
    soundEngine.playButtonClick();
    const { socket, connected } = get();
    if (socket && connected) {
      socket.emit(SOCKET_EVENTS.QUEUE_JOIN, { mode, maxPlayers: 4 });
    } else {
      get().startOfflinePractice('normal', 4, mode);
    }
  },

  joinQueue: (mode, maxPlayers = 4) => {
    soundEngine.unlock();
    soundEngine.playButtonClick();
    const { socket, connected } = get();
    if (socket && connected) {
      socket.emit(SOCKET_EVENTS.QUEUE_JOIN, { mode, maxPlayers });
    } else {
      get().startOfflinePractice('normal', maxPlayers, mode);
    }
  },

  leaveQueue: () => {
    get().socket?.emit(SOCKET_EVENTS.QUEUE_LEAVE);
    set({
      queueStatus: { inQueue: false, elapsedMs: 0, playersFound: 0, targetPlayers: 0 },
    });
  },

  createRoom: (opts) => {
    soundEngine.unlock();
    soundEngine.playButtonClick();
    const { socket, connected } = get();
    if (socket && connected) {
      socket.emit(SOCKET_EVENTS.ROOM_CREATE, opts);
    } else {
      get().startOfflinePractice(opts.aiDifficulty ?? 'normal', opts.maxPlayers ?? 4);
    }
  },

  joinRoom: (roomCode, password) => {
    soundEngine.unlock();
    soundEngine.playButtonClick();
    get().socket?.emit(SOCKET_EVENTS.ROOM_JOIN, { roomCode, password });
  },

  leaveRoom: () => {
    const { socket, gameView, offlineState } = get();
    if (offlineState) {
      set({ offlineState: null, gameView: null });
      return;
    }
    if (socket && gameView) {
      socket.emit(SOCKET_EVENTS.ROOM_LEAVE, { roomId: gameView.roomId });
    }
    set({ gameView: null });
  },

  toggleReady: (ready) => {
    const { socket, gameView } = get();
    if (socket && gameView) {
      socket.emit(SOCKET_EVENTS.ROOM_READY, { roomId: gameView.roomId, ready });
    }
  },

  updateRoomRules: (houseRules, maxPlayers) => {
    const { socket, gameView } = get();
    if (socket && gameView) {
      socket.emit(SOCKET_EVENTS.ROOM_UPDATE_RULES, {
        roomId: gameView.roomId,
        houseRules,
        maxPlayers,
      });
    }
  },

  addBotToRoom: (difficulty = 'normal') => {
    const { socket, gameView } = get();
    if (socket && gameView) {
      socket.emit(SOCKET_EVENTS.ROOM_ADD_BOT, { roomId: gameView.roomId, difficulty });
    }
  },

  startMatch: () => {
    const { socket, gameView } = get();
    if (socket && gameView) {
      socket.emit(SOCKET_EVENTS.ROOM_START, { roomId: gameView.roomId });
    }
  },

  rematch: () => {
    const { socket, gameView, offlineState } = get();
    if (offlineState) {
      const restarted = initializeRound({
        ...offlineState,
        roundNumber: 1,
        winnerId: undefined,
      });
      set({
        offlineState: restarted,
        gameView: projectClientView(restarted, restarted.hostId),
      });
      return;
    }
    if (socket && gameView) {
      socket.emit(SOCKET_EVENTS.ROOM_REMATCH, { roomId: gameView.roomId });
    }
  },

  startOfflinePractice: (difficulty, playerCount, mode = 'ai_practice') => {
    const prof = get().profile!;
    const isTeamUp = mode === 'squad_2v2';
    const totalSeats = isTeamUp ? 4 : playerCount;
    const botNames = isTeamUp
      ? ['RIVAL-1 [AI]', 'PARTNER [AI]', 'RIVAL-2 [AI]']
      : ['NOVA [AI]', 'KAI [AI]', 'LYRA [AI]', 'ORION [AI]', 'VEGA [AI]', 'ECHO [AI]', 'SOL [AI]'];
    const players = [
      {
        id: prof.id,
        username: prof.username,
        avatarId: prof.avatarId,
        seatIndex: 0,
        team: isTeamUp ? ('alpha' as const) : undefined,
        isBot: false,
        rank: prof.rank,
        avatarFrame: prof.cosmetics.avatarFrame,
        cardCount: 0,
        declaredUunoo: false,
        vulnerableToCatch: false,
        connected: true,
        ready: true,
        score: 0,
      },
      ...Array.from({ length: Math.max(1, totalSeats - 1) }).map((_, i) => ({
        id: `offline_bot_${i + 1}`,
        username: botNames[i % botNames.length],
        avatarId: `bot-${i}`,
        seatIndex: i + 1,
        team: isTeamUp ? ((i + 1) % 2 === 0 ? ('alpha' as const) : ('omega' as const)) : undefined,
        isBot: true,
        botDifficulty: difficulty,
        rank: 'Gold' as const,
        avatarFrame: 'default' as const,
        cardCount: 0,
        declaredUunoo: false,
        vulnerableToCatch: false,
        connected: true,
        ready: true,
        score: 0,
      })),
    ];

    const state = initializeRound({
      roomId: 'offline_arena',
      roomCode: 'LOCAL',
      mode,
      phase: 'playing',
      stateVersion: 1,
      hostId: prof.id,
      isPrivate: true,
      maxPlayers: totalSeats,
      houseRules: DEFAULT_HOUSE_RULES,
      roundNumber: 1,
      players,
      events: [],
    });

    soundEngine.playMatchFound();
    soundEngine.playShuffle();
    set({
      offlineState: state,
      gameView: projectClientView(state, prof.id),
      activeModal: null,
    });
  },

  playCard: (cardId, chosenColor, targetPlayerId) => {
    const { socket, gameView, offlineState } = get();
    if (!gameView) return;

    if (offlineState) {
      const res = applyPlayCard(
        offlineState,
        gameView.myPlayerId,
        createActionId('loc_play'),
        cardId,
        chosenColor,
        targetPlayerId
      );
      if (!res.ok) {
        set({ toastError: res.error || 'Illegal move.' });
        return;
      }
      const playedCard = gameView.myHand.find((c) => c.id === cardId);
      soundEngine.playCardByKind(playedCard?.kind);
      set({
        offlineState: res.state,
        gameView: projectClientView(res.state, gameView.myPlayerId),
      });
      runOfflineBotLoop(get, set);
      return;
    }

    socket?.emit(SOCKET_EVENTS.PLAY_CARD, {
      actionId: createActionId('play'),
      roomId: gameView.roomId,
      cardId,
      chosenColor,
      targetPlayerId,
    });
  },

  drawCard: () => {
    const { socket, gameView, offlineState } = get();
    if (!gameView) return;

    if (offlineState) {
      const res = applyDrawCard(offlineState, gameView.myPlayerId, createActionId('loc_draw'));
      if (res.ok) {
        soundEngine.playCardDraw();
        set({
          offlineState: res.state,
          gameView: projectClientView(res.state, gameView.myPlayerId),
        });
        runOfflineBotLoop(get, set);
      }
      return;
    }

    socket?.emit(SOCKET_EVENTS.DRAW_CARD, {
      actionId: createActionId('draw'),
      roomId: gameView.roomId,
    });
  },

  passTurn: () => {
    const { socket, gameView, offlineState } = get();
    if (!gameView) return;

    if (offlineState) {
      const res = applyPassTurn(offlineState, gameView.myPlayerId, createActionId('loc_pass'));
      if (res.ok) {
        soundEngine.playPassTurn();
        set({
          offlineState: res.state,
          gameView: projectClientView(res.state, gameView.myPlayerId),
        });
        runOfflineBotLoop(get, set);
      }
      return;
    }

    socket?.emit(SOCKET_EVENTS.PASS_TURN, {
      actionId: createActionId('pass'),
      roomId: gameView.roomId,
    });
  },

  declareUunoo: () => {
    const { socket, gameView, offlineState } = get();
    if (!gameView) return;

    if (offlineState) {
      const res = applyDeclareUunoo(offlineState, gameView.myPlayerId, createActionId('loc_uunoo'));
      if (res.ok) {
        soundEngine.playUunooCall();
        set({
          offlineState: res.state,
          gameView: projectClientView(res.state, gameView.myPlayerId),
        });
      }
      return;
    }

    socket?.emit(SOCKET_EVENTS.DECLARE_UUNOO, {
      actionId: createActionId('uunoo'),
      roomId: gameView.roomId,
    });
  },

  catchUunoo: (targetPlayerId) => {
    const { socket, gameView, offlineState } = get();
    if (!gameView) return;

    if (offlineState) {
      const res = applyCatchUunoo(
        offlineState,
        gameView.myPlayerId,
        createActionId('loc_catch'),
        targetPlayerId
      );
      if (res.ok) {
        soundEngine.playCatchPenalty();
        set({
          offlineState: res.state,
          gameView: projectClientView(res.state, gameView.myPlayerId),
        });
      }
      return;
    }

    socket?.emit(SOCKET_EVENTS.CATCH_UUNOO, {
      actionId: createActionId('catch'),
      roomId: gameView.roomId,
      targetPlayerId,
    });
  },

  sendQuickChat: (presetId) => {
    const { socket, gameView } = get();
    if (socket && gameView) {
      socket.emit(SOCKET_EVENTS.QUICK_CHAT, { roomId: gameView.roomId, presetId });
    }
  },

  sendReaction: (reactionId) => {
    const { socket, gameView } = get();
    if (socket && gameView) {
      socket.emit(SOCKET_EVENTS.REACTION, { roomId: gameView.roomId, reactionId });
    }
  },

  sendChallenge: (targetPlayerId, mode) => {
    get().socket?.emit(SOCKET_EVENTS.CHALLENGE_SEND, { targetPlayerId, mode });
    soundEngine.playButtonClick();
  },

  respondChallenge: (challengeId, accept) => {
    get().socket?.emit(SOCKET_EVENTS.CHALLENGE_RESPOND, { challengeId, accept });
    set({ incomingChallenge: null });
  },
}));

function runOfflineBotLoop(get: () => GameStore, set: (partial: Partial<GameStore>) => void) {
  setTimeout(() => {
    const st = get().offlineState;
    const view = get().gameView;
    if (!st || !view || st.phase !== 'playing') return;

    const active = st.players.find((p) => p.seatIndex === st.currentTurnSeat);
    if (!active || !active.isBot) return;

    const botView = projectClientView(st, active.id);
    const dec = computeBotDecision(botView, active.botDifficulty ?? 'normal');

    if (dec.type === 'catch_uunoo' && dec.targetPlayerId) {
      applyCatchUunoo(st, active.id, createActionId('ob_catch'), dec.targetPlayerId);
      soundEngine.playCatchPenalty();
    } else if (dec.type === 'declare_uunoo') {
      applyDeclareUunoo(st, active.id, createActionId('ob_uunoo'));
      soundEngine.playUunooCall();
      const nextBotView = projectClientView(st, active.id);
      const nextDec = computeBotDecision(nextBotView, active.botDifficulty ?? 'normal');
      if (nextDec.type === 'play' && nextDec.cardId) {
        const botCard = st.hands[active.id]?.find((c) => c.id === nextDec.cardId);
        applyPlayCard(st, active.id, createActionId('ob_play'), nextDec.cardId, nextDec.chosenColor, nextDec.targetPlayerId);
        soundEngine.playCardByKind(botCard?.kind);
      }
    } else if (dec.type === 'play' && dec.cardId) {
      const botCard = st.hands[active.id]?.find((c) => c.id === dec.cardId);
      applyPlayCard(st, active.id, createActionId('ob_play'), dec.cardId, dec.chosenColor, dec.targetPlayerId);
      soundEngine.playCardByKind(botCard?.kind);
    } else if (dec.type === 'draw') {
      applyDrawCard(st, active.id, createActionId('ob_draw'));
      soundEngine.playCardDraw();
    } else if (dec.type === 'pass') {
      applyPassTurn(st, active.id, createActionId('ob_pass'));
      soundEngine.playPassTurn();
    }

    const updatedView = projectClientView(st, view.myPlayerId);
    if (updatedView.phase === 'match_over') {
      if (updatedView.winnerId === view.myPlayerId) soundEngine.playVictory();
      else soundEngine.playDefeat();
    }
    set({ offlineState: { ...st }, gameView: updatedView });
    runOfflineBotLoop(get, set);
  }, 950);
}
