import {
  AiDifficulty,
  ChallengeInvite,
  ClientGameView,
  GameMode,
  HouseRules,
  PlayableColor,
  PlayerProfile,
} from '@uunoo/shared-types';

export const SOCKET_EVENTS = {
  // Client -> Server
  AUTH_SESSION: 'client:auth_session',
  QUEUE_JOIN: 'client:queue_join',
  QUEUE_LEAVE: 'client:queue_leave',
  ROOM_CREATE: 'client:room_create',
  ROOM_JOIN: 'client:room_join',
  ROOM_LEAVE: 'client:room_leave',
  ROOM_READY: 'client:room_ready',
  ROOM_UPDATE_RULES: 'client:room_update_rules',
  ROOM_ADD_BOT: 'client:room_add_bot',
  ROOM_START: 'client:room_start',
  ROOM_REMATCH: 'client:room_rematch',
  PLAY_CARD: 'client:play_card',
  DRAW_CARD: 'client:draw_card',
  PASS_TURN: 'client:pass_turn',
  DECLARE_UUNOO: 'client:declare_uunoo',
  CATCH_UUNOO: 'client:catch_uunoo',
  QUICK_CHAT: 'client:quick_chat',
  REACTION: 'client:reaction',
  CHALLENGE_SEND: 'client:challenge_send',
  CHALLENGE_RESPOND: 'client:challenge_respond',
  PING_CHECK: 'client:ping_check',

  // Server -> Client
  AUTH_OK: 'server:auth_ok',
  QUEUE_STATUS: 'server:queue_status',
  STATE_SYNC: 'server:state_sync',
  ROOM_LEFT: 'server:room_left',
  ACTION_ERROR: 'server:action_error',
  CHAT_MESSAGE: 'server:chat_message',
  REACTION_BURST: 'server:reaction_burst',
  CHALLENGE_RECEIVED: 'server:challenge_received',
  ONLINE_PLAYERS: 'server:online_players',
  PONG_CHECK: 'server:pong_check',
} as const;

export interface ClientToServerEvents {
  [SOCKET_EVENTS.AUTH_SESSION]: (payload: { token: string }) => void;
  [SOCKET_EVENTS.QUEUE_JOIN]: (payload: { mode: GameMode; maxPlayers?: number }) => void;
  [SOCKET_EVENTS.QUEUE_LEAVE]: () => void;
  [SOCKET_EVENTS.ROOM_CREATE]: (payload: {
    mode?: GameMode;
    maxPlayers?: number;
    isPrivate?: boolean;
    password?: string;
    aiFillCount?: number;
    aiDifficulty?: AiDifficulty;
    houseRules?: Partial<HouseRules>;
  }) => void;
  [SOCKET_EVENTS.ROOM_JOIN]: (payload: { roomCode: string; password?: string }) => void;
  [SOCKET_EVENTS.ROOM_LEAVE]: (payload: { roomId: string }) => void;
  [SOCKET_EVENTS.ROOM_READY]: (payload: { roomId: string; ready: boolean }) => void;
  [SOCKET_EVENTS.ROOM_UPDATE_RULES]: (payload: {
    roomId: string;
    houseRules: Partial<HouseRules>;
    maxPlayers?: number;
  }) => void;
  [SOCKET_EVENTS.ROOM_ADD_BOT]: (payload: { roomId: string; difficulty?: AiDifficulty }) => void;
  [SOCKET_EVENTS.ROOM_START]: (payload: { roomId: string }) => void;
  [SOCKET_EVENTS.ROOM_REMATCH]: (payload: { roomId: string }) => void;
  [SOCKET_EVENTS.PLAY_CARD]: (payload: {
    actionId: string;
    roomId: string;
    cardId: string;
    chosenColor?: PlayableColor;
    targetPlayerId?: string;
  }) => void;
  [SOCKET_EVENTS.DRAW_CARD]: (payload: { actionId: string; roomId: string }) => void;
  [SOCKET_EVENTS.PASS_TURN]: (payload: { actionId: string; roomId: string }) => void;
  [SOCKET_EVENTS.DECLARE_UUNOO]: (payload: { actionId: string; roomId: string }) => void;
  [SOCKET_EVENTS.CATCH_UUNOO]: (payload: {
    actionId: string;
    roomId: string;
    targetPlayerId: string;
  }) => void;
  [SOCKET_EVENTS.QUICK_CHAT]: (payload: { roomId: string; presetId: string }) => void;
  [SOCKET_EVENTS.REACTION]: (payload: { roomId: string; reactionId: string }) => void;
  [SOCKET_EVENTS.CHALLENGE_SEND]: (payload: { targetPlayerId: string; mode: GameMode }) => void;
  [SOCKET_EVENTS.CHALLENGE_RESPOND]: (payload: { challengeId: string; accept: boolean }) => void;
  [SOCKET_EVENTS.PING_CHECK]: (payload: { clientTime: number }) => void;
}

export interface ServerToClientEvents {
  [SOCKET_EVENTS.AUTH_OK]: (payload: { profile: PlayerProfile }) => void;
  [SOCKET_EVENTS.QUEUE_STATUS]: (payload: {
    inQueue: boolean;
    mode?: GameMode;
    elapsedMs: number;
    playersFound: number;
    targetPlayers: number;
  }) => void;
  [SOCKET_EVENTS.STATE_SYNC]: (view: ClientGameView) => void;
  [SOCKET_EVENTS.ROOM_LEFT]: (payload: { roomId: string; reason?: string }) => void;
  [SOCKET_EVENTS.ACTION_ERROR]: (payload: { code: string; message: string }) => void;
  [SOCKET_EVENTS.CHAT_MESSAGE]: (payload: {
    id: string;
    senderId: string;
    senderName: string;
    text: string;
    timestamp: number;
  }) => void;
  [SOCKET_EVENTS.REACTION_BURST]: (payload: {
    id: string;
    senderId: string;
    senderName: string;
    reactionId: string;
    timestamp: number;
  }) => void;
  [SOCKET_EVENTS.CHALLENGE_RECEIVED]: (invite: ChallengeInvite) => void;
  [SOCKET_EVENTS.ONLINE_PLAYERS]: (payload: {
    count: number;
    players: Array<{ id: string; username: string; rank: string; status: 'online' | 'in_match' }>;
  }) => void;
  [SOCKET_EVENTS.PONG_CHECK]: (payload: { clientTime: number; serverTime: number }) => void;
}

export function createActionId(prefix = 'act'): string {
  const rand = Math.random().toString(36).substring(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}
