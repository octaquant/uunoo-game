import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { Server } from 'socket.io';
import { z } from 'zod';
import {
  CatchUunooPayloadSchema,
  CreateRoomPayloadSchema,
  DeclareUunooPayloadSchema,
  DrawCardPayloadSchema,
  GameModeSchema,
  JoinRoomPayloadSchema,
  PassTurnPayloadSchema,
  PlayCardPayloadSchema,
  QuickChatPayloadSchema,
  ReactionPayloadSchema,
} from '@uunoo/shared-types';
import {
  ClientToServerEvents,
  ServerToClientEvents,
  SOCKET_EVENTS,
} from '@uunoo/networking';
import { LocalStateStore } from './storage/stateStore';
import { signSessionToken, verifySessionToken } from './security/authCrypto';
import { TokenBucketRateLimiter } from './security/rateLimiter';
import { RoomManager } from './game/RoomManager';

export async function buildUunooServer() {
  const fastify = Fastify({ logger: false });

  await fastify.register(helmet, { contentSecurityPolicy: false });
  await fastify.register(cors, {
    origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true,
    credentials: true,
  });

  const store = new LocalStateStore();
  const rateLimiter = new TokenBucketRateLimiter(180, 30);

  // Health & Readiness Endpoint
  fastify.get('/health', async () => ({
    status: 'ok',
    service: 'uunoo-authoritative-server',
    timestamp: Date.now(),
  }));

  // Guest Session Creation (Zero-Friction Instant Play)
  fastify.post('/api/auth/guest', async (request, reply) => {
    const ip = request.ip || 'unknown';
    if (!rateLimiter.consume(`http:${ip}`, 2)) {
      return reply.code(429).send({ error: 'Too many requests.' });
    }
    const body = (request.body as { username?: string } | undefined) ?? {};
    const profile = store.createGuestProfile(body.username);
    const token = signSessionToken({
      playerId: profile.id,
      username: profile.username,
      isGuest: true,
    });
    return { token, profile };
  });

  // Account Registration or Guest-to-Registered Upgrade
  fastify.post('/api/auth/register', async (request, reply) => {
    const schema = z.object({
      username: z.string().min(2).max(20),
      password: z.string().min(4).max(64),
      guestToken: z.string().optional(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Username (2-20 chars) and password (min 4 chars) required.' });
    }

    let existingGuestId: string | undefined;
    if (parsed.data.guestToken) {
      const session = verifySessionToken(parsed.data.guestToken);
      if (session?.isGuest) {
        existingGuestId = session.playerId;
      }
    }

    try {
      const profile = store.registerAccount(
        parsed.data.username,
        parsed.data.password,
        existingGuestId
      );
      const token = signSessionToken({
        playerId: profile.id,
        username: profile.username,
        isGuest: false,
      });
      return { token, profile };
    } catch (err) {
      return reply.code(409).send({ error: (err as Error).message });
    }
  });

  // Registered Login
  fastify.post('/api/auth/login', async (request, reply) => {
    const schema = z.object({
      username: z.string().min(2).max(20),
      password: z.string().min(4).max(64),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid credentials format.' });
    }
    try {
      const profile = store.loginAccount(parsed.data.username, parsed.data.password);
      const token = signSessionToken({
        playerId: profile.id,
        username: profile.username,
        isGuest: false,
      });
      return { token, profile };
    } catch (err) {
      return reply.code(401).send({ error: (err as Error).message });
    }
  });

  // Global Ranked Leaderboard
  fastify.get('/api/leaderboard', async () => ({
    leaderboard: store.getLeaderboard(25),
  }));

  // Player Profile & Match History
  fastify.get('/api/profile/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const profile = store.getProfile(id);
    if (!profile) {
      return reply.code(404).send({ error: 'Player not found.' });
    }
    return {
      profile,
      recentMatches: store.getRecentMatches(id, 15),
    };
  });

  const io = new Server<ClientToServerEvents, ServerToClientEvents>(fastify.server, {
    cors: {
      origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true,
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 8000,
  });

  const roomManager = new RoomManager(io, store);

  io.on('connection', (socket) => {
    socket.on(SOCKET_EVENTS.AUTH_SESSION, ({ token }) => {
      const session = verifySessionToken(token);
      let profile = session ? store.getProfile(session.playerId) : null;
      if (!profile) {
        profile = store.createGuestProfile();
      }
      roomManager.registerAuthenticatedSocket(socket, profile);
      socket.emit(SOCKET_EVENTS.AUTH_OK, { profile });
    });

    socket.on(SOCKET_EVENTS.PING_CHECK, ({ clientTime }) => {
      socket.emit(SOCKET_EVENTS.PONG_CHECK, {
        clientTime,
        serverTime: Date.now(),
      });
    });

    socket.on(SOCKET_EVENTS.QUEUE_JOIN, (payload) => {
      if (!rateLimiter.consume(`sock:${socket.id}`, 2)) return;
      const modeParsed = GameModeSchema.safeParse(payload?.mode);
      if (!modeParsed.success) return;
      roomManager.joinMatchmakingQueue(socket, modeParsed.data, payload?.maxPlayers ?? 4);
    });

    socket.on(SOCKET_EVENTS.QUEUE_LEAVE, () => {
      roomManager.leaveMatchmakingQueue(socket);
    });

    socket.on(SOCKET_EVENTS.ROOM_CREATE, (payload) => {
      if (!rateLimiter.consume(`sock:${socket.id}`, 3)) return;
      const parsed = CreateRoomPayloadSchema.safeParse(payload ?? {});
      if (!parsed.success) {
        socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
          code: 'VALIDATION_ERROR',
          message: 'Invalid room creation settings.',
        });
        return;
      }
      roomManager.createRoom(socket, parsed.data);
    });

    socket.on(SOCKET_EVENTS.ROOM_JOIN, (payload) => {
      if (!rateLimiter.consume(`sock:${socket.id}`, 3)) return;
      const parsed = JoinRoomPayloadSchema.safeParse(payload);
      if (!parsed.success) {
        socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
          code: 'VALIDATION_ERROR',
          message: 'Enter a valid 6-character room code.',
        });
        return;
      }
      roomManager.joinRoom(socket, parsed.data.roomCode, parsed.data.password);
    });

    socket.on(SOCKET_EVENTS.ROOM_LEAVE, () => {
      const prof = roomManager.getProfileForSocket(socket);
      if (prof) roomManager.leaveCurrentRoom(prof.id);
    });

    socket.on(SOCKET_EVENTS.ROOM_READY, ({ roomId, ready }) => {
      roomManager.toggleReady(socket, roomId, Boolean(ready));
    });

    socket.on(SOCKET_EVENTS.ROOM_UPDATE_RULES, ({ roomId, houseRules, maxPlayers }) => {
      roomManager.updateRules(socket, roomId, houseRules, maxPlayers);
    });

    socket.on(SOCKET_EVENTS.ROOM_ADD_BOT, ({ roomId, difficulty }) => {
      roomManager.addBotToRoom(socket, roomId, difficulty ?? 'normal');
    });

    socket.on(SOCKET_EVENTS.ROOM_START, ({ roomId }) => {
      roomManager.startRoomMatch(socket, roomId);
    });

    socket.on(SOCKET_EVENTS.ROOM_REMATCH, ({ roomId }) => {
      roomManager.rematchRoom(socket, roomId);
    });

    socket.on(SOCKET_EVENTS.PLAY_CARD, (payload) => {
      if (!rateLimiter.consume(`sock:${socket.id}`, 1)) return;
      const parsed = PlayCardPayloadSchema.safeParse(payload);
      if (!parsed.success) {
        socket.emit(SOCKET_EVENTS.ACTION_ERROR, {
          code: 'INVALID_PAYLOAD',
          message: 'Invalid play card payload.',
        });
        return;
      }
      roomManager.handlePlayCard(socket, parsed.data);
    });

    socket.on(SOCKET_EVENTS.DRAW_CARD, (payload) => {
      if (!rateLimiter.consume(`sock:${socket.id}`, 1)) return;
      const parsed = DrawCardPayloadSchema.safeParse(payload);
      if (!parsed.success) return;
      roomManager.handleDrawCard(socket, parsed.data);
    });

    socket.on(SOCKET_EVENTS.PASS_TURN, (payload) => {
      if (!rateLimiter.consume(`sock:${socket.id}`, 1)) return;
      const parsed = PassTurnPayloadSchema.safeParse(payload);
      if (!parsed.success) return;
      roomManager.handlePassTurn(socket, parsed.data);
    });

    socket.on(SOCKET_EVENTS.DECLARE_UUNOO, (payload) => {
      if (!rateLimiter.consume(`sock:${socket.id}`, 1)) return;
      const parsed = DeclareUunooPayloadSchema.safeParse(payload);
      if (!parsed.success) return;
      roomManager.handleDeclareUunoo(socket, parsed.data);
    });

    socket.on(SOCKET_EVENTS.CATCH_UUNOO, (payload) => {
      if (!rateLimiter.consume(`sock:${socket.id}`, 1)) return;
      const parsed = CatchUunooPayloadSchema.safeParse(payload);
      if (!parsed.success) return;
      roomManager.handleCatchUunoo(socket, parsed.data);
    });

    socket.on(SOCKET_EVENTS.QUICK_CHAT, (payload) => {
      if (!rateLimiter.consume(`sock:${socket.id}`, 2)) return;
      const parsed = QuickChatPayloadSchema.safeParse(payload);
      if (!parsed.success) return;
      roomManager.handleQuickChat(socket, parsed.data.roomId, parsed.data.presetId);
    });

    socket.on(SOCKET_EVENTS.REACTION, (payload) => {
      if (!rateLimiter.consume(`sock:${socket.id}`, 2)) return;
      const parsed = ReactionPayloadSchema.safeParse(payload);
      if (!parsed.success) return;
      roomManager.handleReaction(socket, parsed.data.roomId, parsed.data.reactionId);
    });

    socket.on(SOCKET_EVENTS.CHALLENGE_SEND, ({ targetPlayerId, mode }) => {
      if (!rateLimiter.consume(`sock:${socket.id}`, 3)) return;
      roomManager.sendChallenge(socket, targetPlayerId, mode);
    });

    socket.on(SOCKET_EVENTS.CHALLENGE_RESPOND, ({ challengeId, accept }) => {
      roomManager.respondChallenge(socket, challengeId, accept);
    });

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket);
    });
  });

  const pruneTimer = setInterval(() => rateLimiter.prune(), 60_000);
  fastify.addHook('onClose', async () => {
    clearInterval(pruneTimer);
    roomManager.destroy();
  });

  return { fastify, io, store, roomManager };
}

// Start server when run directly
const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));
if (isMain || process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || '0.0.0.0';
  buildUunooServer()
    .then(({ fastify }) => fastify.listen({ port, host }))
    .then(() => {
      console.log(`[UUNOO Server] Authoritative multiplayer server running on http://localhost:${port}`);
    })
    .catch((err) => {
      console.error('[UUNOO Server] Fatal startup error:', err);
      process.exit(1);
    });
}
