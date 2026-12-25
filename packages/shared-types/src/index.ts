import { z } from 'zod';

export type CardColor = 'crimson' | 'azure' | 'emerald' | 'amber' | 'wild';
export type PlayableColor = Exclude<CardColor, 'wild'>;

export type ClassicCardKind =
  | 'number'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'color_drawer'
  | 'wild'
  | 'wild4';

export type ChaosCardKind =
  | 'mirror_shield'
  | 'color_storm'
  | 'hand_swap'
  | 'time_freeze'
  | 'double_trouble';

export type CardKind = ClassicCardKind | ChaosCardKind;

export interface Card {
  id: string;
  color: CardColor;
  kind: CardKind;
  value?: number; // 0-9 for number cards
}

export const COLOR_ACCESSIBILITY_META: Record<
  CardColor,
  { label: string; symbolName: string; hex: string; glowHex: string; shortCode: string }
> = {
  crimson: {
    label: 'Solar Crimson',
    symbolName: 'Solar Triangle',
    hex: '#EC4899',
    glowHex: '#F43F5E',
    shortCode: 'CRIM',
  },
  azure: {
    label: 'Aurora Azure',
    symbolName: 'Wave Diamond',
    hex: '#22D3EE',
    glowHex: '#3B82F6',
    shortCode: 'AZUR',
  },
  emerald: {
    label: 'Neon Emerald',
    symbolName: 'Leaf Hexagon',
    hex: '#10B981',
    glowHex: '#34D399',
    shortCode: 'EMER',
  },
  amber: {
    label: 'Solar Amber',
    symbolName: 'Star Burst',
    hex: '#FACC15',
    glowHex: '#FB923C',
    shortCode: 'AMBR',
  },
  wild: {
    label: 'Prismatic Wild',
    symbolName: 'Prismatic Nexus',
    hex: '#8B5CF6',
    glowHex: '#22D3EE',
    shortCode: 'WILD',
  },
};

export type GameMode =
  | 'instant'
  | 'quick'
  | 'private'
  | 'challenge'
  | 'ranked'
  | 'blitz'
  | 'chaos'
  | 'squad_2v2'
  | 'squad_4v4'
  | 'survival'
  | 'ai_practice'
  | 'tournament';

export type AiDifficulty = 'beginner' | 'normal' | 'advanced' | 'expert';

export type RankTier =
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Platinum'
  | 'Diamond'
  | 'Master'
  | 'Grandmaster'
  | 'UUNOO Legend';

export interface HouseRules {
  initialHandSize: number; // default 7
  turnTimerSeconds: number; // default 20 (8 for blitz)
  stackDrawCards: boolean; // +2 on +2, +4 on +4
  forcePlayDrawnCard: boolean; // false = optional play after draw
  strictWild4Check: boolean; // true = Wild+4 only legal if no matching color
  zeroSevenSwap: boolean; // 0 rotates hands, 7 swaps with chosen player
  uunooPenaltyCards: number; // default 2
  enableChaosCards: boolean;
  targetScore: number; // default 0 (single round win) or 500
}

export const DEFAULT_HOUSE_RULES: HouseRules = {
  initialHandSize: 7,
  turnTimerSeconds: 20,
  stackDrawCards: true,
  forcePlayDrawnCard: false,
  strictWild4Check: false,
  zeroSevenSwap: false,
  uunooPenaltyCards: 2,
  enableChaosCards: false,
  targetScore: 0,
};

export interface PlayerCosmetics {
  cardSkin: 'liquid-prism' | 'obsidian-gold' | 'cyber-aurora' | 'emerald-glass';
  tableTheme: 'midnight-nebula' | 'violet-horizon' | 'abyssal-cyan';
  avatarFrame: 'default' | 'aurora-ring' | 'solar-crown' | 'legend-halo';
}

export interface PlayerProfile {
  id: string;
  username: string;
  avatarId: string;
  isGuest: boolean;
  isBot: boolean;
  botDifficulty?: AiDifficulty;
  rank: RankTier;
  mmr: number;
  xp: number;
  level: number;
  wins: number;
  losses: number;
  winStreak: number;
  cosmetics: PlayerCosmetics;
  friends: string[];
  blockedIds: string[];
  achievements: string[];
}

export interface PublicPlayerSlot {
  id: string;
  username: string;
  avatarId: string;
  seatIndex: number;
  team?: 'alpha' | 'omega';
  isBot: boolean;
  botDifficulty?: AiDifficulty;
  rank: RankTier;
  avatarFrame: PlayerCosmetics['avatarFrame'];
  cardCount: number;
  declaredUunoo: boolean;
  vulnerableToCatch: boolean;
  connected: boolean;
  ready: boolean;
  score: number;
  eliminated?: boolean;
  shieldActive?: boolean;
}

export type TurnDirection = 1 | -1;

export type MatchPhase = 'lobby' | 'countdown' | 'playing' | 'round_over' | 'match_over';

export interface GameEventLogItem {
  id: string;
  timestamp: number;
  type:
    | 'match_start'
    | 'card_played'
    | 'card_drawn'
    | 'turn_skipped'
    | 'direction_reversed'
    | 'color_changed'
    | 'uunoo_declared'
    | 'uunoo_caught'
    | 'chaos_triggered'
    | 'deck_reshuffled'
    | 'timeout_auto'
    | 'player_eliminated'
    | 'round_won'
    | 'match_won';
  actorId?: string;
  actorName?: string;
  targetId?: string;
  targetName?: string;
  card?: Card;
  chosenColor?: PlayableColor;
  count?: number;
  summary: string;
}

/**
 * Authoritative server state (NEVER sent raw to clients; contains hidden deck & all hands)
 */
export interface AuthoritativeMatchState {
  roomId: string;
  roomCode: string;
  mode: GameMode;
  phase: MatchPhase;
  stateVersion: number;
  hostId: string;
  isPrivate: boolean;
  passwordHash?: string;
  maxPlayers: number;
  houseRules: HouseRules;
  roundNumber: number;
  deck: Card[];
  discardPile: Card[];
  activeColor: PlayableColor;
  currentTurnSeat: number;
  direction: TurnDirection;
  pendingDrawCount: number;
  pendingDrawKind: 'draw2' | 'wild4' | null;
  hasDrawnThisTurn: boolean;
  drawnCardId: string | null;
  turnStartedAt: number;
  turnDeadlineAt: number;
  players: PublicPlayerSlot[];
  hands: Record<string, Card[]>; // playerId -> Card[] (PRIVATE)
  processedActionIds: string[];
  events: GameEventLogItem[];
  winnerId?: string;
  winningTeam?: 'alpha' | 'omega';
}

/**
 * Client-safe projection: contains ONLY public table state + the recipient player's own hand
 */
export interface ClientGameView {
  roomId: string;
  roomCode: string;
  mode: GameMode;
  phase: MatchPhase;
  stateVersion: number;
  hostId: string;
  isPrivate: boolean;
  hasPassword: boolean;
  maxPlayers: number;
  houseRules: HouseRules;
  roundNumber: number;
  drawPileCount: number;
  topDiscard: Card | null;
  recentDiscards: Card[];
  activeColor: PlayableColor;
  currentTurnSeat: number;
  direction: TurnDirection;
  pendingDrawCount: number;
  pendingDrawKind: 'draw2' | 'wild4' | null;
  hasDrawnThisTurn: boolean;
  drawnCardId: string | null;
  turnStartedAt: number;
  turnDeadlineAt: number;
  serverNow: number;
  players: PublicPlayerSlot[];
  myPlayerId: string;
  myHand: Card[];
  teammateId?: string;
  teammateHand?: Card[];
  playableCardIds: string[];
  events: GameEventLogItem[];
  winnerId?: string;
  winningTeam?: 'alpha' | 'omega';
}

// ============================================================================
// ZOD VALIDATION SCHEMAS FOR MULTIPLAYER PROTOCOL
// ============================================================================

export const PlayableColorSchema = z.enum(['crimson', 'azure', 'emerald', 'amber']);
export const GameModeSchema = z.enum([
  'instant',
  'quick',
  'private',
  'challenge',
  'ranked',
  'blitz',
  'chaos',
  'squad_2v2',
  'squad_4v4',
  'survival',
  'ai_practice',
  'tournament',
]);
export const AiDifficultySchema = z.enum(['beginner', 'normal', 'advanced', 'expert']);

export const HouseRulesSchema = z.object({
  initialHandSize: z.number().int().min(4).max(12).default(7),
  turnTimerSeconds: z.number().int().min(5).max(60).default(20),
  stackDrawCards: z.boolean().default(true),
  forcePlayDrawnCard: z.boolean().default(false),
  strictWild4Check: z.boolean().default(false),
  zeroSevenSwap: z.boolean().default(false),
  uunooPenaltyCards: z.number().int().min(1).max(4).default(2),
  enableChaosCards: z.boolean().default(false),
  targetScore: z.number().int().min(0).max(1000).default(0),
});

export const PlayCardPayloadSchema = z.object({
  actionId: z.string().min(6).max(64),
  roomId: z.string().min(4).max(64),
  cardId: z.string().min(2).max(64),
  chosenColor: PlayableColorSchema.optional(),
  targetPlayerId: z.string().optional(),
});

export const DrawCardPayloadSchema = z.object({
  actionId: z.string().min(6).max(64),
  roomId: z.string().min(4).max(64),
});

export const PassTurnPayloadSchema = z.object({
  actionId: z.string().min(6).max(64),
  roomId: z.string().min(4).max(64),
});

export const DeclareUunooPayloadSchema = z.object({
  actionId: z.string().min(6).max(64),
  roomId: z.string().min(4).max(64),
});

export const CatchUunooPayloadSchema = z.object({
  actionId: z.string().min(6).max(64),
  roomId: z.string().min(4).max(64),
  targetPlayerId: z.string().min(2).max(64),
});

export const CreateRoomPayloadSchema = z.object({
  mode: GameModeSchema.default('private'),
  maxPlayers: z.number().int().min(2).max(8).default(4),
  isPrivate: z.boolean().default(true),
  password: z.string().max(32).optional(),
  aiFillCount: z.number().int().min(0).max(7).default(0),
  aiDifficulty: AiDifficultySchema.default('normal'),
  houseRules: HouseRulesSchema.partial().optional(),
});

export const JoinRoomPayloadSchema = z.object({
  roomCode: z.string().min(4).max(12),
  password: z.string().max(32).optional(),
});

export const QuickChatPayloadSchema = z.object({
  roomId: z.string().min(4).max(64),
  presetId: z.enum([
    'nice_play',
    'uunoo_alert',
    'close_one',
    'good_game',
    'hurry_up',
    'no_mercy',
    'unbelievable',
    'well_played',
  ]),
});

export const ReactionPayloadSchema = z.object({
  roomId: z.string().min(4).max(64),
  reactionId: z.enum(['fire', 'shock', 'crown', 'laugh', 'sparkle', 'shield']),
});

export const QUICK_CHAT_PRESETS: Record<string, string> = {
  nice_play: 'Brilliant move!',
  uunoo_alert: 'Watch out — UUNOO incoming!',
  close_one: 'That was way too close!',
  good_game: 'Great match everyone!',
  hurry_up: 'Clock is ticking!',
  no_mercy: 'Rule the deck!',
  unbelievable: 'No way you had that card!',
  well_played: 'Well played!',
};

export interface ChallengeInvite {
  challengeId: string;
  fromPlayerId: string;
  fromUsername: string;
  fromRank: RankTier;
  toPlayerId: string;
  mode: GameMode;
  createdAt: number;
  expiresAt: number;
}
