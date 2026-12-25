import crypto from 'node:crypto';
import { Server, Socket } from 'socket.io';
import {
  AiDifficulty,
  AuthoritativeMatchState,
  ChallengeInvite,
  DEFAULT_HOUSE_RULES,
  GameMode,
  HouseRules,
  PlayableColor,
  PlayerProfile,
  PublicPlayerSlot,
  QUICK_CHAT_PRESETS,
} from '@uunoo/shared-types';
import {
  applyCatchUunoo,
  applyDeclareUunoo,
  applyDrawCard,
  applyPassTurn,
  applyPlayCard,
  applyTurnTimeout,
  computeBotDecision,
  computeEloDelta,
  initializeRound,
  projectClientView,
} from '@uunoo/game-engine';
import {
  ClientToServerEvents,
  ServerToClientEvents,
  SOCKET_EVENTS,
  createActionId,
} from '@uunoo/networking';
import { LocalStateStore } from '../storage/stateStore';
import { hashPassword, verifyPassword } from '../security/authCrypto';

const BOT_ROSTER: Array<{ name: string; avatar: string }> = [
  { name: 'NOVA [AI]', avatar: 'bot-nova' },
  { name: 'KAI [AI]', avatar: 'bot-kai' },
  { name: 'LYRA [AI]', avatar: 'bot-lyra' },
  { name: 'ORION [AI]', avatar: 'bot-orion' },
  { name: 'VEGA [AI]', avatar: 'bot-vega' },
  { name: 'ECHO [AI]', avatar: 'bot-echo' },
  { name: 'SOL [AI]', avatar: 'bot-sol' },
];

interface QueueEntry {
  playerId: string;
  socketId: string;
  mode: GameMode;
  targetPlayers: number;
  joinedAt: number;
}

export class RoomManager {
  private rooms = new Map<string, AuthoritativeMatchState>();
  private roomCodeIndex = new Map<string, string>(); // roomCode -> roomId
  private playerRoomMap = new Map<string, string>(); // playerId -> roomId
  private playerSockets = new Map<string, string>(); // playerId -> socketId
  private socketProfiles = new Map<string, PlayerProfile>(); // socketId -> PlayerProfile
  private queue = new Map<string, QueueEntry>(); // playerId -> QueueEntry
  private challenges = new Map<string, ChallengeInvite>();
  private botTimers = new Map<string, NodeJS.Timeout>();
  private tickInterval: NodeJS.Timeout;

  constructor(
    private readonly io: Server<ClientToServerEvents, ServerToClientEvents>,
    private readonly store: LocalStateStore
  ) {
    // Authoritative 500ms server tick for turn timeouts & matchmaking queue
    this.tickInterval = setInterval(() => this.onServerTick(), 500);
  }

  public destroy() {
    clearInterval(this.tickInterval);
    for (const timer of this.botTimers.values()) {
      clearTimeout(timer);
    }
    this.botTimers.clear();
  }

  public registerAuthenticatedSocket(socket: Socket, profile: PlayerProfile) {
    this.socketProfiles.set(socket.id, profile);
    this.playerSockets.set(profile.id, socket.id);

    // Check if player has an active room for seamless reconnection
    const existingRoomId = this.playerRoomMap.get(profile.id);
    if (existingRoomId) {
      const room = this.rooms.get(existingRoomId);
      if (room && room.phase !== 'match_over') {
        const slot = room.players.find((p) => p.id === profile.id);
        if (slot) {
          slot.connected = true;
          socket.join(room.roomId);
          this.broadcastRoomState(room);
        }
      }
    }

    this.broadcastOnlinePresence();
  }

  public handleDisconnect(socket: Socket) {
    const profile = this.socketProfiles.get(socket.id);
    this.socketProfiles.delete(socket.id);
    if (!profile) return;

    this.queue.delete(profile.id);
    if (this.playerSockets.get(profile.id) === socket.id) {
      this.playerSockets.delete(profile.id);
    }

    const roomId = this.playerRoomMap.get(profile.id);
    if (roomId) {
      const room = this.rooms.get(roomId);
      if (room) {
        const slot = room.players.find((p) => p.id === profile.id);
        if (slot) {
          slot.connected = false;
          this.broadcastRoomState(room);
        }
      }
    }

    this.broadcastOnlinePresence();
  }

  public getProfileForSocket(socket: Socket): PlayerProfile | undefined {
    return this.socketProfiles.get(socket.id);
  }

  private generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    do {
      code = '';
      for (let i = 0; i < 6; i++) {
        code += chars[crypto.randomInt(0, chars.length)];
      }
    } while (this.roomCodeIndex.has(code));
    return code;
  }

  private createBotSlot(seatIndex: number, difficulty: AiDifficulty, team?: 'alpha' | 'omega'): PublicPlayerSlot {
    const template = BOT_ROSTER[seatIndex % BOT_ROSTER.length];
    return {
      id: `bot_${crypto.randomUUID().slice(0, 8)}`,
      username: template.name,
      avatarId: template.avatar,
      seatIndex,
      team,
      isBot: true,
      botDifficulty: difficulty,
      rank: difficulty === 'expert' ? 'Master' : difficulty === 'advanced' ? 'Diamond' : difficulty === 'normal' ? 'Gold' : 'Silver',
      avatarFrame: 'default',
      cardCount: 0,
      declaredUunoo: false,
      vulnerableToCatch: false,
      connected: true,
      ready: true,
      score: 0,
    };
  }

  private profileToSlot(profile: PlayerProfile, seatIndex: number, team?: 'alpha' | 'omega'): PublicPlayerSlot {
    return {
      id: profile.id,
      username: profile.username,
      avatarId: profile.avatarId,
      seatIndex,
      team,
      isBot: false,
      rank: profile.rank,
      avatarFrame: profile.cosmetics.avatarFrame,
      cardCount: 0,
      declaredUunoo: false,
      vulnerableToCatch: false,
      connected: true,
      ready: true,
      score: 0,
    };
  }

  public createRoom(
    hostSocket: Socket,
    options: {
      mode?: GameMode;
      maxPlayers?: number;
      isPrivate?: boolean;
      password?: string;
      aiFillCount?: number;
      aiDifficulty?: AiDifficulty;
      houseRules?: Partial<HouseRules>;
      autoStart?: boolean;
    }
  ): AuthoritativeMatchState | null {
    const host = this.getProfileForSocket(hostSocket);
    if (!host) {
      hostSocket.emit(SOCKET_EVENTS.ACTION_ERROR, {
        code: 'UNAUTHENTICATED',
        message: 'Authenticate first before creating a room.',
      });
      return null;
    }

    // Leave prior room if any
    this.leaveCurrentRoom(host.id);

    const mode: GameMode = options.mode ?? 'private';
    const maxPlayers =
      mode === 'squad_2v2'
        ? 4
        : mode === 'squad_4v4'
          ? 8
          : Math.max(2, Math.min(8, options.maxPlayers ?? 4));

    const roomId = `room_${crypto.randomUUID().slice(0, 12)}`;
    const roomCode = this.generateRoomCode();
    const isSquad = mode === 'squad_2v2' || mode === 'squad_4v4';

    const players: PublicPlayerSlot[] = [
      this.profileToSlot(host, 0, isSquad ? 'alpha' : undefined),
    ];

    const aiCount = Math.max(0, Math.min(maxPlayers - 1, options.aiFillCount ?? 0));
    const aiDifficulty: AiDifficulty = options.aiDifficulty ?? 'normal';

    for (let i = 0; i < aiCount; i++) {
      const seat = players.length;
      const team = isSquad ? (seat % 2 === 0 ? 'alpha' : 'omega') : undefined;
      players.push(this.createBotSlot(seat, aiDifficulty, team));
    }

    const rules: HouseRules = {
      ...DEFAULT_HOUSE_RULES,
      ...(options.houseRules ?? {}),
      enableChaosCards: mode === 'chaos' || Boolean(options.houseRules?.enableChaosCards),
      turnTimerSeconds: mode === 'blitz' ? 8 : options.houseRules?.turnTimerSeconds ?? 20,
    };

    let state: AuthoritativeMatchState = {
      roomId,
      roomCode,
      mode,
      phase: 'lobby',
      stateVersion: 1,
      hostId: host.id,
      isPrivate: options.isPrivate ?? true,
      passwordHash: options.password ? hashPassword(options.password) : undefined,
      maxPlayers,
      houseRules: rules,
      roundNumber: 1,
      deck: [],
      discardPile: [],
      activeColor: 'azure',
      currentTurnSeat: 0,
      direction: 1,
      pendingDrawCount: 0,
      pendingDrawKind: null,
      hasDrawnThisTurn: false,
      drawnCardId: null,
      turnStartedAt: Date.now(),
      turnDeadlineAt: Date.now() + rules.turnTimerSeconds * 1000,
      players,
      hands: {},
      processedActionIds: [],
      events: [],
    };

    this.rooms.set(roomId, state);
    this.roomCodeIndex.set(roomCode, roomId);
    this.playerRoomMap.set(host.id, roomId);
    hostSocket.join(roomId);

    if (options.autoStart && players.length >= 2) {
      state = initializeRound(state);
      this.rooms.set(roomId, state);
      this.scheduleBotIfNeeded(state);
    }

    this.broadcastRoomState(state);
    return state;
  }

  public joinRoom(socket: Socket, roomCodeRaw: string, password?: string) {
    const profile = this.getProfileForSocket(socket);
    if (!profile) {
      socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
        code: 'UNAUTHENTICATED',
        message: 'Authenticate before joining a room.',
      });
      return;
    }

    const code = roomCodeRaw.trim().toUpperCase();
    const roomId = this.roomCodeIndex.get(code);
    if (!roomId) {
      socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
        code: 'ROOM_NOT_FOUND',
        message: `No active room found with code "${code}".`,
      });
      return;
    }

    const room = this.rooms.get(roomId);
    if (!room) return;

    // Allow reconnect if already in room
    const existing = room.players.find((p) => p.id === profile.id);
    if (existing) {
      existing.connected = true;
      this.playerRoomMap.set(profile.id, room.roomId);
      socket.join(room.roomId);
      this.broadcastRoomState(room);
      return;
    }

    if (room.phase !== 'lobby') {
      socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
        code: 'MATCH_IN_PROGRESS',
        message: 'This match has already started.',
      });
      return;
    }

    if (room.passwordHash) {
      if (!password || !verifyPassword(password, room.passwordHash)) {
        socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
          code: 'INVALID_PASSWORD',
          message: 'Incorrect room password.',
        });
        return;
      }
    }

    if (room.players.length >= room.maxPlayers) {
      // Replace a bot slot if available
      const botIndex = room.players.findIndex((p) => p.isBot);
      if (botIndex !== -1) {
        room.players.splice(botIndex, 1);
      } else {
        socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
          code: 'ROOM_FULL',
          message: 'This room is full.',
        });
        return;
      }
    }

    this.leaveCurrentRoom(profile.id);
    const isSquad = room.mode === 'squad_2v2' || room.mode === 'squad_4v4';
    const seat = room.players.length;
    const team = isSquad ? (seat % 2 === 0 ? 'alpha' : 'omega') : undefined;
    room.players.push(this.profileToSlot(profile, seat, team));
    room.players.forEach((p, idx) => (p.seatIndex = idx));
    room.stateVersion++;

    this.playerRoomMap.set(profile.id, room.roomId);
    socket.join(room.roomId);
    this.broadcastRoomState(room);
  }

  public leaveCurrentRoom(playerId: string) {
    const roomId = this.playerRoomMap.get(playerId);
    if (!roomId) return;
    this.playerRoomMap.delete(playerId);

    const room = this.rooms.get(roomId);
    if (!room) return;

    const socketId = this.playerSockets.get(playerId);
    if (socketId) {
      const sock = this.io.sockets.sockets.get(socketId);
      sock?.leave(roomId);
      sock?.emit(SOCKET_EVENTS.ROOM_LEFT, { roomId });
    }

    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx !== -1) {
      if (room.phase === 'lobby') {
        room.players.splice(idx, 1);
      } else {
        // Convert disconnected leaver to AI replacement so active match continues smoothly
        const leaving = room.players[idx];
        leaving.isBot = true;
        leaving.botDifficulty = 'normal';
        leaving.username = `${leaving.username} [AI]`;
        leaving.connected = true;
      }
    }

    const remainingHumans = room.players.filter((p) => !p.isBot);
    if (remainingHumans.length === 0) {
      this.cleanupRoom(roomId);
      return;
    }

    if (room.hostId === playerId) {
      room.hostId = remainingHumans[0].id;
    }

    room.stateVersion++;
    this.broadcastRoomState(room);
    if (room.phase === 'playing') {
      this.scheduleBotIfNeeded(room);
    }
  }

  public toggleReady(socket: Socket, roomId: string, ready: boolean) {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(roomId);
    if (!profile || !room) return;
    const slot = room.players.find((p) => p.id === profile.id);
    if (!slot) return;
    slot.ready = ready;
    room.stateVersion++;
    this.broadcastRoomState(room);
  }

  public updateRules(
    socket: Socket,
    roomId: string,
    houseRules: Partial<HouseRules>,
    maxPlayers?: number
  ) {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(roomId);
    if (!profile || !room || room.hostId !== profile.id || room.phase !== 'lobby') return;

    room.houseRules = { ...room.houseRules, ...houseRules };
    if (maxPlayers && maxPlayers >= room.players.length && maxPlayers <= 8) {
      room.maxPlayers = maxPlayers;
    }
    room.stateVersion++;
    this.broadcastRoomState(room);
  }

  public addBotToRoom(socket: Socket, roomId: string, difficulty: AiDifficulty = 'normal') {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(roomId);
    if (!profile || !room || room.hostId !== profile.id || room.phase !== 'lobby') return;
    if (room.players.length >= room.maxPlayers) return;

    const isSquad = room.mode === 'squad_2v2' || room.mode === 'squad_4v4';
    const seat = room.players.length;
    const team = isSquad ? (seat % 2 === 0 ? 'alpha' : 'omega') : undefined;
    room.players.push(this.createBotSlot(seat, difficulty, team));
    room.stateVersion++;
    this.broadcastRoomState(room);
  }

  public startRoomMatch(socket: Socket, roomId: string) {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(roomId);
    if (!profile || !room || room.hostId !== profile.id) return;

    if (room.players.length < 2) {
      // Auto-add 1 AI bot if host starts solo so game never stalls
      room.players.push(this.createBotSlot(1, 'normal'));
    }

    const started = initializeRound(room);
    this.rooms.set(roomId, started);
    this.broadcastRoomState(started);
    this.scheduleBotIfNeeded(started);
  }

  public rematchRoom(socket: Socket, roomId: string) {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(roomId);
    if (!profile || !room || room.phase !== 'match_over') return;

    room.players.forEach((p) => {
      p.score = 0;
      p.eliminated = false;
      p.declaredUunoo = false;
      p.vulnerableToCatch = false;
    });
    room.roundNumber = 1;
    room.winnerId = undefined;
    room.winningTeam = undefined;

    const restarted = initializeRound(room);
    this.rooms.set(roomId, restarted);
    this.broadcastRoomState(restarted);
    this.scheduleBotIfNeeded(restarted);
  }

  public joinMatchmakingQueue(socket: Socket, mode: GameMode, targetPlayers = 4) {
    const profile = this.getProfileForSocket(socket);
    if (!profile) return;

    // Instant Play or AI Practice starts immediately with seamless AI opponents if queue is quiet
    if (mode === 'ai_practice') {
      this.createRoom(socket, {
        mode: 'ai_practice',
        maxPlayers: targetPlayers,
        isPrivate: true,
        aiFillCount: targetPlayers - 1,
        aiDifficulty: 'normal',
        autoStart: true,
      });
      return;
    }

    this.queue.set(profile.id, {
      playerId: profile.id,
      socketId: socket.id,
      mode,
      targetPlayers: Math.max(2, Math.min(8, targetPlayers)),
      joinedAt: Date.now(),
    });

    socket.emit(SOCKET_EVENTS.QUEUE_STATUS, {
      inQueue: true,
      mode,
      elapsedMs: 0,
      playersFound: 1,
      targetPlayers,
    });

    this.processMatchmakingQueue();
  }

  public leaveMatchmakingQueue(socket: Socket) {
    const profile = this.getProfileForSocket(socket);
    if (!profile) return;
    this.queue.delete(profile.id);
    socket.emit(SOCKET_EVENTS.QUEUE_STATUS, {
      inQueue: false,
      elapsedMs: 0,
      playersFound: 0,
      targetPlayers: 0,
    });
  }

  private processMatchmakingQueue() {
    const now = Date.now();
    const botFillThreshold = Number(process.env.QUICK_MATCH_BOT_FILL_MS || 3500);

    // Group queued entries by mode
    const byMode = new Map<GameMode, QueueEntry[]>();
    for (const entry of this.queue.values()) {
      const list = byMode.get(entry.mode) ?? [];
      list.push(entry);
      byMode.set(entry.mode, list);
    }

    for (const [mode, entries] of byMode.entries()) {
      entries.sort((a, b) => a.joinedAt - b.joinedAt);
      const oldest = entries[0];
      if (!oldest) continue;

      const waitMs = now - oldest.joinedAt;
      const needed = mode === 'instant' ? 4 : oldest.targetPlayers;

      if (entries.length >= needed || (mode !== 'ranked' && waitMs >= botFillThreshold)) {
        const batch = entries.slice(0, needed);
        for (const b of batch) {
          this.queue.delete(b.playerId);
          const s = this.io.sockets.sockets.get(b.socketId);
          s?.emit(SOCKET_EVENTS.QUEUE_STATUS, {
            inQueue: false,
            mode,
            elapsedMs: waitMs,
            playersFound: batch.length,
            targetPlayers: needed,
          });
        }

        const leadSocket = this.io.sockets.sockets.get(batch[0].socketId);
        if (!leadSocket) continue;

        const aiFill = Math.max(0, needed - batch.length);
        const room = this.createRoom(leadSocket, {
          mode,
          maxPlayers: needed,
          isPrivate: false,
          aiFillCount: 0,
          autoStart: false,
        });

        if (room) {
          for (let i = 1; i < batch.length; i++) {
            const pSocket = this.io.sockets.sockets.get(batch[i].socketId);
            if (pSocket) {
              this.joinRoom(pSocket, room.roomCode);
            }
          }
          const isSquad = room.mode === 'squad_2v2' || room.mode === 'squad_4v4';
          for (let b = 0; b < aiFill; b++) {
            const seat = room.players.length;
            const team = isSquad ? (seat % 2 === 0 ? 'alpha' : 'omega') : undefined;
            room.players.push(this.createBotSlot(seat, 'normal', team));
          }
          const started = initializeRound(room);
          this.rooms.set(room.roomId, started);
          this.broadcastRoomState(started);
          this.scheduleBotIfNeeded(started);
        }
      } else {
        for (const e of entries) {
          const s = this.io.sockets.sockets.get(e.socketId);
          s?.emit(SOCKET_EVENTS.QUEUE_STATUS, {
            inQueue: true,
            mode,
            elapsedMs: now - e.joinedAt,
            playersFound: entries.length,
            targetPlayers: needed,
          });
        }
      }
    }
  }

  public handlePlayCard(
    socket: Socket,
    payload: {
      actionId: string;
      roomId: string;
      cardId: string;
      chosenColor?: PlayableColor;
      targetPlayerId?: string;
    }
  ) {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(payload.roomId);
    if (!profile || !room) return;

    const prevPhase = room.phase;
    const res = applyPlayCard(
      room,
      profile.id,
      payload.actionId,
      payload.cardId,
      payload.chosenColor,
      payload.targetPlayerId
    );
    if (!res.ok) {
      socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
        code: 'ILLEGAL_MOVE',
        message: res.error ?? 'Invalid card play.',
      });
      return;
    }

    this.rooms.set(room.roomId, res.state);
    this.broadcastRoomState(res.state);

    if (prevPhase !== 'match_over' && res.state.phase === 'match_over') {
      this.finalizeMatchProgression(res.state);
    } else {
      this.scheduleBotIfNeeded(res.state);
    }
  }

  public handleDrawCard(socket: Socket, payload: { actionId: string; roomId: string }) {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(payload.roomId);
    if (!profile || !room) return;

    const res = applyDrawCard(room, profile.id, payload.actionId);
    if (!res.ok) {
      socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
        code: 'DRAW_ERROR',
        message: res.error ?? 'Cannot draw right now.',
      });
      return;
    }

    this.rooms.set(room.roomId, res.state);
    this.broadcastRoomState(res.state);
    this.scheduleBotIfNeeded(res.state);
  }

  public handlePassTurn(socket: Socket, payload: { actionId: string; roomId: string }) {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(payload.roomId);
    if (!profile || !room) return;

    const res = applyPassTurn(room, profile.id, payload.actionId);
    if (!res.ok) {
      socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
        code: 'PASS_ERROR',
        message: res.error ?? 'Cannot pass turn right now.',
      });
      return;
    }

    this.rooms.set(room.roomId, res.state);
    this.broadcastRoomState(res.state);
    this.scheduleBotIfNeeded(res.state);
  }

  public handleDeclareUunoo(socket: Socket, payload: { actionId: string; roomId: string }) {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(payload.roomId);
    if (!profile || !room) return;

    const res = applyDeclareUunoo(room, profile.id, payload.actionId);
    if (!res.ok) {
      socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
        code: 'UUNOO_ERROR',
        message: res.error ?? 'Cannot declare UUNOO now.',
      });
      return;
    }

    this.rooms.set(room.roomId, res.state);
    this.broadcastRoomState(res.state);
  }

  public handleCatchUunoo(
    socket: Socket,
    payload: { actionId: string; roomId: string; targetPlayerId: string }
  ) {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(payload.roomId);
    if (!profile || !room) return;

    const res = applyCatchUunoo(room, profile.id, payload.actionId, payload.targetPlayerId);
    if (!res.ok) {
      socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
        code: 'CATCH_ERROR',
        message: res.error ?? 'Cannot catch player.',
      });
      return;
    }

    this.rooms.set(room.roomId, res.state);
    this.broadcastRoomState(res.state);
  }

  public handleQuickChat(socket: Socket, roomId: string, presetId: string) {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(roomId);
    const text = QUICK_CHAT_PRESETS[presetId];
    if (!profile || !room || !text) return;

    this.io.to(roomId).emit(SOCKET_EVENTS.CHAT_MESSAGE, {
      id: createActionId('chat'),
      senderId: profile.id,
      senderName: profile.username,
      text,
      timestamp: Date.now(),
    });
  }

  public handleReaction(socket: Socket, roomId: string, reactionId: string) {
    const profile = this.getProfileForSocket(socket);
    const room = this.rooms.get(roomId);
    if (!profile || !room) return;

    this.io.to(roomId).emit(SOCKET_EVENTS.REACTION_BURST, {
      id: createActionId('react'),
      senderId: profile.id,
      senderName: profile.username,
      reactionId,
      timestamp: Date.now(),
    });
  }

  public sendChallenge(socket: Socket, targetPlayerId: string, mode: GameMode) {
    const sender = this.getProfileForSocket(socket);
    if (!sender || sender.id === targetPlayerId) return;

    const targetSocketId = this.playerSockets.get(targetPlayerId);
    if (!targetSocketId) {
      socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
        code: 'PLAYER_OFFLINE',
        message: 'Player is currently offline.',
      });
      return;
    }

    const invite: ChallengeInvite = {
      challengeId: createActionId('chl'),
      fromPlayerId: sender.id,
      fromUsername: sender.username,
      fromRank: sender.rank,
      toPlayerId: targetPlayerId,
      mode,
      createdAt: Date.now(),
      expiresAt: Date.now() + 45_000,
    };

    this.challenges.set(invite.challengeId, invite);
    this.io.to(targetSocketId).emit(SOCKET_EVENTS.CHALLENGE_RECEIVED, invite);
  }

  public respondChallenge(socket: Socket, challengeId: string, accept: boolean) {
    const responder = this.getProfileForSocket(socket);
    const invite = this.challenges.get(challengeId);
    if (!responder || !invite || invite.toPlayerId !== responder.id) return;

    this.challenges.delete(challengeId);
    if (!accept || Date.now() > invite.expiresAt) return;

    const challengerSocketId = this.playerSockets.get(invite.fromPlayerId);
    if (!challengerSocketId) return;
    const challengerSocket = this.io.sockets.sockets.get(challengerSocketId);
    if (!challengerSocket) return;

    const room = this.createRoom(challengerSocket, {
      mode: invite.mode,
      maxPlayers: 2,
      isPrivate: true,
      autoStart: false,
    });
    if (room) {
      this.joinRoom(socket, room.roomCode);
      const started = initializeRound(room);
      this.rooms.set(room.roomId, started);
      this.broadcastRoomState(started);
      this.scheduleBotIfNeeded(started);
    }
  }

  private scheduleBotIfNeeded(room: AuthoritativeMatchState) {
    if (room.phase !== 'playing') return;
    const activeSlot = room.players.find((p) => p.seatIndex === room.currentTurnSeat);
    if (!activeSlot || !activeSlot.isBot || activeSlot.eliminated) return;

    const existingTimer = this.botTimers.get(room.roomId);
    if (existingTimer) clearTimeout(existingTimer);

    const delayMs = room.mode === 'blitz' ? 750 : 1150;
    const timer = setTimeout(() => {
      this.botTimers.delete(room.roomId);
      const currentRoom = this.rooms.get(room.roomId);
      if (!currentRoom || currentRoom.phase !== 'playing') return;
      const botSlot = currentRoom.players.find((p) => p.seatIndex === currentRoom.currentTurnSeat);
      if (!botSlot || !botSlot.isBot) return;

      // Fair-play guarantee: Bot ONLY receives projected ClientGameView!
      const sanitizedBotView = projectClientView(currentRoom, botSlot.id);
      const decision = computeBotDecision(sanitizedBotView, botSlot.botDifficulty ?? 'normal');

      const prevPhase = currentRoom.phase;
      if (decision.type === 'declare_uunoo') {
        applyDeclareUunoo(currentRoom, botSlot.id, createActionId('bot_uunoo'));
        // Immediately follow with card play
        const nextView = projectClientView(currentRoom, botSlot.id);
        const followUp = computeBotDecision(nextView, botSlot.botDifficulty ?? 'normal');
        if (followUp.type === 'play' && followUp.cardId) {
          applyPlayCard(
            currentRoom,
            botSlot.id,
            createActionId('bot_play'),
            followUp.cardId,
            followUp.chosenColor,
            followUp.targetPlayerId
          );
        }
      } else if (decision.type === 'catch_uunoo' && decision.targetPlayerId) {
        applyCatchUunoo(
          currentRoom,
          botSlot.id,
          createActionId('bot_catch'),
          decision.targetPlayerId
        );
      } else if (decision.type === 'play' && decision.cardId) {
        applyPlayCard(
          currentRoom,
          botSlot.id,
          createActionId('bot_play'),
          decision.cardId,
          decision.chosenColor,
          decision.targetPlayerId
        );
      } else if (decision.type === 'draw') {
        applyDrawCard(currentRoom, botSlot.id, createActionId('bot_draw'));
      } else if (decision.type === 'pass') {
        applyPassTurn(currentRoom, botSlot.id, createActionId('bot_pass'));
      }

      this.rooms.set(currentRoom.roomId, currentRoom);
      this.broadcastRoomState(currentRoom);

      if (prevPhase !== 'match_over' && currentRoom.phase === 'match_over') {
        this.finalizeMatchProgression(currentRoom);
      } else {
        this.scheduleBotIfNeeded(currentRoom);
      }
    }, delayMs);

    this.botTimers.set(room.roomId, timer);
  }

  private onServerTick() {
    const now = Date.now();
    this.processMatchmakingQueue();

    for (const room of this.rooms.values()) {
      if (room.phase === 'playing' && now >= room.turnDeadlineAt) {
        const updated = applyTurnTimeout(room);
        this.rooms.set(room.roomId, updated);
        this.broadcastRoomState(updated);
        this.scheduleBotIfNeeded(updated);
      }
    }
  }

  private finalizeMatchProgression(room: AuthoritativeMatchState) {
    const winner = room.players.find((p) => p.id === room.winnerId);
    if (!winner) return;

    const humanPlayers = room.players.filter((p) => !p.isBot);
    const avgMmr = 1200;

    for (const slot of humanPlayers) {
      const won =
        slot.id === winner.id ||
        (room.winningTeam !== undefined && slot.team === room.winningTeam);
      const profile = this.store.getProfile(slot.id);
      if (profile) {
        const mmrDelta =
          room.mode === 'ranked' ? computeEloDelta(profile.mmr, avgMmr, won, room.players.length) : won ? 8 : 0;
        const xpEarned = won ? 180 : 65;
        const updated = this.store.updateProfileAfterMatch(slot.id, won, xpEarned, mmrDelta);
        const sockId = this.playerSockets.get(slot.id);
        if (updated && sockId) {
          this.io.to(sockId).emit(SOCKET_EVENTS.AUTH_OK, { profile: updated });
        }
      }
    }

    this.store.recordMatch({
      matchId: room.roomId,
      mode: room.mode,
      winnerId: winner.id,
      winnerName: winner.username,
      playerIds: room.players.map((p) => p.id),
      rounds: room.roundNumber,
      finishedAt: Date.now(),
    });
  }

  private broadcastRoomState(room: AuthoritativeMatchState) {
    for (const slot of room.players) {
      if (slot.isBot) continue;
      const socketId = this.playerSockets.get(slot.id);
      if (!socketId) continue;
      const sanitizedView = projectClientView(room, slot.id);
      this.io.to(socketId).emit(SOCKET_EVENTS.STATE_SYNC, sanitizedView);
    }
  }

  private broadcastOnlinePresence() {
    const list: Array<{ id: string; username: string; rank: string; status: 'online' | 'in_match' }> = [];
    for (const [playerId, socketId] of this.playerSockets.entries()) {
      const prof = this.socketProfiles.get(socketId);
      if (prof) {
        list.push({
          id: prof.id,
          username: prof.username,
          rank: prof.rank,
          status: this.playerRoomMap.has(playerId) ? 'in_match' : 'online',
        });
      }
    }
    this.io.emit(SOCKET_EVENTS.ONLINE_PLAYERS, {
      count: list.length,
      players: list.slice(0, 50),
    });
  }

  private cleanupRoom(roomId: string) {
    const room = this.rooms.get(roomId);
    if (room) {
      this.roomCodeIndex.delete(room.roomCode);
    }
    const timer = this.botTimers.get(roomId);
    if (timer) {
      clearTimeout(timer);
      this.botTimers.delete(roomId);
    }
    this.rooms.delete(roomId);
  }
}
