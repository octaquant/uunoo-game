import {
  AuthoritativeMatchState,
  Card,
  ClientGameView,
  DEFAULT_HOUSE_RULES,
  GameEventLogItem,
  GameMode,
  HouseRules,
  PlayableColor,
  PublicPlayerSlot,
} from '@uunoo/shared-types';
import {
  buildUunooDeck,
  calculateHandPoints,
  secureRandomInt,
  secureShuffle,
} from './deck';

const PLAYABLE_COLORS: PlayableColor[] = ['crimson', 'azure', 'emerald', 'amber'];

export function isCardPlayable(
  card: Card,
  state: Pick<
    AuthoritativeMatchState,
    'activeColor' | 'discardPile' | 'pendingDrawCount' | 'pendingDrawKind' | 'houseRules'
  >,
  playerHand: readonly Card[]
): boolean {
  const topCard = state.discardPile[state.discardPile.length - 1];
  if (!topCard) return true;

  // When there is a pending draw penalty (+2 or +4 stack)
  if (state.pendingDrawCount > 0 && state.pendingDrawKind) {
    if (!state.houseRules.stackDrawCards) {
      return false; // Must draw first when stacking is disabled
    }
    if (state.pendingDrawKind === 'draw2' && card.kind === 'draw2') return true;
    if (state.pendingDrawKind === 'wild4' && card.kind === 'wild4') return true;
    if (card.kind === 'mirror_shield') return true;
    return false;
  }

  // Wild & Chaos wild cards
  if (card.color === 'wild') {
    if (card.kind === 'wild4' && state.houseRules.strictWild4Check) {
      const hasMatchingColor = playerHand.some(
        (c) => c.id !== card.id && c.color === state.activeColor
      );
      return !hasMatchingColor;
    }
    return true;
  }

  // Color match against active color
  if (card.color === state.activeColor) return true;

  // Number value match
  if (
    card.kind === 'number' &&
    topCard.kind === 'number' &&
    card.value !== undefined &&
    card.value === topCard.value
  ) {
    return true;
  }

  // Action symbol match (skip on skip, reverse on reverse, draw2 on draw2)
  if (card.kind !== 'number' && card.kind === topCard.kind) {
    return true;
  }

  return false;
}

export function getPlayableCardIds(
  state: Pick<
    AuthoritativeMatchState,
    'activeColor' | 'discardPile' | 'pendingDrawCount' | 'pendingDrawKind' | 'houseRules'
  >,
  playerHand: readonly Card[]
): string[] {
  return playerHand.filter((c) => isCardPlayable(c, state, playerHand)).map((c) => c.id);
}

export function getNextActiveSeat(
  players: readonly PublicPlayerSlot[],
  currentSeat: number,
  direction: 1 | -1,
  steps = 1
): number {
  const total = players.length;
  if (total === 0) return 0;
  let seat = currentSeat;
  let remaining = steps;
  let guard = 0;

  while (remaining > 0 && guard < total * 4) {
    seat = (seat + direction + total) % total;
    const slot = players.find((p) => p.seatIndex === seat);
    if (slot && !slot.eliminated) {
      remaining--;
    }
    guard++;
  }
  return seat;
}

function drawFromDeck(state: AuthoritativeMatchState, count: number): Card[] {
  const drawn: Card[] = [];
  for (let i = 0; i < count; i++) {
    if (state.deck.length === 0) {
      if (state.discardPile.length <= 1) {
        break; // No more cards anywhere
      }
      const top = state.discardPile[state.discardPile.length - 1];
      const recyclable = state.discardPile.slice(0, -1);
      state.deck = secureShuffle(recyclable);
      state.discardPile = [top];
      appendEvent(state, {
        type: 'deck_reshuffled',
        summary: `Reshuffled ${state.deck.length} discard cards back into the draw pile.`,
      });
    }
    const card = state.deck.pop();
    if (card) drawn.push(card);
  }
  return drawn;
}

function appendEvent(
  state: AuthoritativeMatchState,
  partial: Omit<GameEventLogItem, 'id' | 'timestamp'>
) {
  const evt: GameEventLogItem = {
    id: `evt_${state.stateVersion}_${Date.now()}_${secureRandomInt(9999)}`,
    timestamp: Date.now(),
    ...partial,
  };
  state.events.push(evt);
  if (state.events.length > 40) {
    state.events = state.events.slice(-40);
  }
}

export function initializeRound(
  base: Omit<
    AuthoritativeMatchState,
    | 'deck'
    | 'discardPile'
    | 'activeColor'
    | 'currentTurnSeat'
    | 'direction'
    | 'pendingDrawCount'
    | 'pendingDrawKind'
    | 'hasDrawnThisTurn'
    | 'drawnCardId'
    | 'turnStartedAt'
    | 'turnDeadlineAt'
    | 'hands'
    | 'processedActionIds'
  > & { houseRules?: Partial<HouseRules> }
): AuthoritativeMatchState {
  const rules: HouseRules = {
    ...DEFAULT_HOUSE_RULES,
    ...(base.houseRules ?? {}),
    enableChaosCards: base.mode === 'chaos' || Boolean(base.houseRules?.enableChaosCards),
    turnTimerSeconds:
      base.mode === 'blitz'
        ? 8
        : base.houseRules?.turnTimerSeconds ?? DEFAULT_HOUSE_RULES.turnTimerSeconds,
  };

  const deck = buildUunooDeck(rules.enableChaosCards);
  const hands: Record<string, Card[]> = {};
  const players: PublicPlayerSlot[] = base.players.map((p, idx) => ({
    ...p,
    seatIndex: idx,
    declaredUunoo: false,
    vulnerableToCatch: false,
    shieldActive: false,
  }));

  for (const p of players) {
    if (p.eliminated) {
      hands[p.id] = [];
      p.cardCount = 0;
      continue;
    }
    const dealt = deck.splice(0, rules.initialHandSize);
    hands[p.id] = dealt;
    p.cardCount = dealt.length;
  }

  // Flip first non-wild-4 starter card
  let starterIndex = deck.findIndex((c) => c.color !== 'wild' && c.kind === 'number');
  if (starterIndex === -1) starterIndex = 0;
  const [starterCard] = deck.splice(starterIndex, 1);
  const activeColor: PlayableColor =
    starterCard.color === 'wild'
      ? PLAYABLE_COLORS[secureRandomInt(PLAYABLE_COLORS.length)]
      : starterCard.color;

  const now = Date.now();
  const activePlayers = players.filter((p) => !p.eliminated);
  const firstSeat = activePlayers[0]?.seatIndex ?? 0;

  const state: AuthoritativeMatchState = {
    ...base,
    phase: 'playing',
    stateVersion: (base.stateVersion || 0) + 1,
    houseRules: rules,
    deck,
    discardPile: [starterCard],
    activeColor,
    currentTurnSeat: firstSeat,
    direction: 1,
    pendingDrawCount: 0,
    pendingDrawKind: null,
    hasDrawnThisTurn: false,
    drawnCardId: null,
    turnStartedAt: now,
    turnDeadlineAt: now + rules.turnTimerSeconds * 1000,
    players,
    hands,
    processedActionIds: [],
    events: base.events ? [...base.events] : [],
  };

  appendEvent(state, {
    type: 'match_start',
    summary: `Round ${state.roundNumber} started! Active color: ${activeColor.toUpperCase()}.`,
  });

  return state;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  state: AuthoritativeMatchState;
}

export function applyPlayCard(
  state: AuthoritativeMatchState,
  playerId: string,
  actionId: string,
  cardId: string,
  chosenColor?: PlayableColor,
  targetPlayerId?: string
): ActionResult {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'Match is not currently in active play.', state };
  }
  if (state.processedActionIds.includes(actionId)) {
    return { ok: true, state }; // Idempotent replay protection
  }

  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) {
    return { ok: false, error: 'Player is not active in this match.', state };
  }
  if (player.seatIndex !== state.currentTurnSeat) {
    return { ok: false, error: 'Not your turn.', state };
  }

  const hand = state.hands[playerId] ?? [];
  const cardIdx = hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) {
    return { ok: false, error: 'Card not found in your hand.', state };
  }

  const card = hand[cardIdx];
  if (!isCardPlayable(card, state, hand)) {
    return { ok: false, error: 'Illegal move: card does not match active color, value, or stack.', state };
  }

  if (card.color === 'wild' && !chosenColor) {
    return { ok: false, error: 'Must choose a color when playing a Wild card.', state };
  }

  // Commit move
  state.processedActionIds.push(actionId);
  if (state.processedActionIds.length > 200) {
    state.processedActionIds = state.processedActionIds.slice(-200);
  }
  state.stateVersion++;
  state.hasDrawnThisTurn = false;
  state.drawnCardId = null;

  // Remove card from hand & push to discard
  hand.splice(cardIdx, 1);

  // MAGIC DRAWER CARD: Automatically flush ALL other cards of the SAME color in one combo move!
  let drawerFlushedCount = 1;
  if (card.kind === 'color_drawer' && card.color !== 'wild') {
    const sameColorCards = hand.filter((c) => c.color === card.color);
    if (sameColorCards.length > 0) {
      for (let i = hand.length - 1; i >= 0; i--) {
        if (hand[i].color === card.color) {
          hand.splice(i, 1);
        }
      }
      // Push flushed cards first, then the DRAWER card on top so ANY color's DRAWER can be stacked on it!
      state.discardPile.push(...sameColorCards);
      drawerFlushedCount += sameColorCards.length;
    }
  }

  player.cardCount = hand.length;
  state.discardPile.push(card);

  // Update active color
  if (card.color === 'wild' && chosenColor) {
    state.activeColor = chosenColor;
  } else if (card.color !== 'wild') {
    state.activeColor = card.color;
  }

  // Update UUNOO vulnerability
  if (hand.length === 1) {
    player.vulnerableToCatch = !player.declaredUunoo;
  } else {
    player.declaredUunoo = false;
    player.vulnerableToCatch = false;
  }

  appendEvent(state, {
    type: 'card_played',
    actorId: player.id,
    actorName: player.username,
    card,
    count: drawerFlushedCount,
    chosenColor: card.color === 'wild' ? state.activeColor : undefined,
    summary:
      card.kind === 'color_drawer'
        ? `${player.username} played ${card.color.toUpperCase()} DRAWER — flushed ${drawerFlushedCount} ${card.color.toUpperCase()} card${drawerFlushedCount > 1 ? 's' : ''}!`
        : `${player.username} played ${card.color.toUpperCase()} ${card.kind === 'number' ? card.value : card.kind.toUpperCase()}${card.color === 'wild' ? ` → ${state.activeColor.toUpperCase()}` : ''}`,
  });

  // Check round victory (hand emptied!)
  if (hand.length === 0) {
    return resolveRoundVictory(state, player);
  }

  // Apply special card effects & advance turn
  const activeCount = state.players.filter((p) => !p.eliminated).length;
  let stepsToAdvance = 1;

  if (card.kind === 'skip') {
    stepsToAdvance = 2;
    const skippedSeat = getNextActiveSeat(state.players, state.currentTurnSeat, state.direction, 1);
    const skippedPlayer = state.players.find((p) => p.seatIndex === skippedSeat);
    appendEvent(state, {
      type: 'turn_skipped',
      actorId: player.id,
      targetId: skippedPlayer?.id,
      targetName: skippedPlayer?.username,
      summary: `${skippedPlayer?.username ?? 'Next player'} was skipped!`,
    });
  } else if (card.kind === 'reverse') {
    if (activeCount === 2) {
      // In 2-player matches, Reverse acts like Skip
      stepsToAdvance = 2;
    } else {
      state.direction = (state.direction * -1) as 1 | -1;
      stepsToAdvance = 1;
    }
    appendEvent(state, {
      type: 'direction_reversed',
      actorId: player.id,
      summary: `Turn direction reversed (${state.direction === 1 ? 'Clockwise' : 'Counter-Clockwise'})!`,
    });
  } else if (card.kind === 'draw2') {
    if (state.houseRules.stackDrawCards) {
      state.pendingDrawCount += 2;
      state.pendingDrawKind = 'draw2';
      stepsToAdvance = 1;
    } else {
      const targetSeat = getNextActiveSeat(state.players, state.currentTurnSeat, state.direction, 1);
      const targetPlayer = state.players.find((p) => p.seatIndex === targetSeat);
      if (targetPlayer) {
        const drawn = drawFromDeck(state, 2);
        state.hands[targetPlayer.id].push(...drawn);
        targetPlayer.cardCount = state.hands[targetPlayer.id].length;
        targetPlayer.declaredUunoo = false;
        targetPlayer.vulnerableToCatch = false;
      }
      stepsToAdvance = 2;
    }
  } else if (card.kind === 'wild4') {
    if (state.houseRules.stackDrawCards) {
      state.pendingDrawCount += 4;
      state.pendingDrawKind = 'wild4';
      stepsToAdvance = 1;
    } else {
      const targetSeat = getNextActiveSeat(state.players, state.currentTurnSeat, state.direction, 1);
      const targetPlayer = state.players.find((p) => p.seatIndex === targetSeat);
      if (targetPlayer) {
        const drawn = drawFromDeck(state, 4);
        state.hands[targetPlayer.id].push(...drawn);
        targetPlayer.cardCount = state.hands[targetPlayer.id].length;
        targetPlayer.declaredUunoo = false;
        targetPlayer.vulnerableToCatch = false;
      }
      stepsToAdvance = 2;
    }
  } else if (card.kind === 'mirror_shield') {
    player.shieldActive = true;
    if (state.pendingDrawCount > 0) {
      // Reflect pending draw stack back to previous player
      state.direction = (state.direction * -1) as 1 | -1;
    }
    appendEvent(state, {
      type: 'chaos_triggered',
      actorId: player.id,
      summary: `${player.username} activated Mirror Shield!`,
    });
  } else if (card.kind === 'color_storm') {
    for (const p of state.players) {
      if (p.id !== player.id && !p.eliminated) {
        const drawn = drawFromDeck(state, 1);
        state.hands[p.id].push(...drawn);
        p.cardCount = state.hands[p.id].length;
      }
    }
    appendEvent(state, {
      type: 'chaos_triggered',
      actorId: player.id,
      summary: `${player.username} unleashed Color Storm — all opponents draw 1 card!`,
    });
  } else if (card.kind === 'hand_swap') {
    const others = state.players.filter((p) => p.id !== player.id && !p.eliminated);
    const target =
      others.find((p) => p.id === targetPlayerId) ??
      others.sort((a, b) => a.cardCount - b.cardCount)[0];
    if (target) {
      const myCards = state.hands[player.id];
      state.hands[player.id] = state.hands[target.id];
      state.hands[target.id] = myCards;
      player.cardCount = state.hands[player.id].length;
      target.cardCount = state.hands[target.id].length;
      appendEvent(state, {
        type: 'chaos_triggered',
        actorId: player.id,
        targetId: target.id,
        summary: `${player.username} swapped hands with ${target.username}!`,
      });
    }
  } else if (card.kind === 'time_freeze') {
    stepsToAdvance = 2;
    appendEvent(state, {
      type: 'chaos_triggered',
      actorId: player.id,
      summary: `${player.username} froze time — next turn skipped!`,
    });
  } else if (card.kind === 'double_trouble') {
    const targetSeat = getNextActiveSeat(state.players, state.currentTurnSeat, state.direction, 1);
    const target = state.players.find((p) => p.seatIndex === targetSeat);
    if (target) {
      const drawn = drawFromDeck(state, 2);
      state.hands[target.id].push(...drawn);
      target.cardCount = state.hands[target.id].length;
      appendEvent(state, {
        type: 'chaos_triggered',
        actorId: player.id,
        targetId: target.id,
        summary: `${player.username} hit ${target.username} with Double Trouble (+2 cards)!`,
      });
    }
  }

  // Zero-Seven House Rule
  if (state.houseRules.zeroSevenSwap && card.kind === 'number') {
    if (card.value === 0) {
      const activeSeats = state.players.filter((p) => !p.eliminated);
      const snapshotHands = activeSeats.map((p) => state.hands[p.id]);
      for (let i = 0; i < activeSeats.length; i++) {
        const fromIdx = (i - state.direction + activeSeats.length) % activeSeats.length;
        state.hands[activeSeats[i].id] = snapshotHands[fromIdx];
        activeSeats[i].cardCount = snapshotHands[fromIdx].length;
      }
    } else if (card.value === 7 && targetPlayerId && state.hands[targetPlayerId]) {
      const target = state.players.find((p) => p.id === targetPlayerId);
      if (target && target.id !== player.id) {
        const temp = state.hands[player.id];
        state.hands[player.id] = state.hands[target.id];
        state.hands[target.id] = temp;
        player.cardCount = state.hands[player.id].length;
        target.cardCount = state.hands[target.id].length;
      }
    }
  }

  advanceTurn(state, stepsToAdvance);
  return { ok: true, state };
}

export function applyDrawCard(
  state: AuthoritativeMatchState,
  playerId: string,
  actionId: string
): ActionResult {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'Match is not active.', state };
  }
  if (state.processedActionIds.includes(actionId)) {
    return { ok: true, state };
  }

  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) {
    return { ok: false, error: 'Player not active.', state };
  }
  if (player.seatIndex !== state.currentTurnSeat) {
    return { ok: false, error: 'Not your turn.', state };
  }

  state.processedActionIds.push(actionId);
  state.stateVersion++;

  // Case 1: Resolve pending +2 / +4 stack
  if (state.pendingDrawCount > 0) {
    const count = state.pendingDrawCount;
    const drawn = drawFromDeck(state, count);
    state.hands[player.id].push(...drawn);
    player.cardCount = state.hands[player.id].length;
    player.declaredUunoo = false;
    player.vulnerableToCatch = false;
    state.pendingDrawCount = 0;
    state.pendingDrawKind = null;

    appendEvent(state, {
      type: 'card_drawn',
      actorId: player.id,
      actorName: player.username,
      count: drawn.length,
      summary: `${player.username} drew +${drawn.length} penalty cards!`,
    });

    advanceTurn(state, 1);
    return { ok: true, state };
  }

  // Case 2: Standard single card draw
  if (state.hasDrawnThisTurn) {
    return { ok: false, error: 'You already drew a card this turn.', state };
  }

  const [drawnCard] = drawFromDeck(state, 1);
  if (!drawnCard) {
    advanceTurn(state, 1);
    return { ok: true, state };
  }

  state.hands[player.id].push(drawnCard);
  player.cardCount = state.hands[player.id].length;
  player.declaredUunoo = false;
  player.vulnerableToCatch = false;

  appendEvent(state, {
    type: 'card_drawn',
    actorId: player.id,
    actorName: player.username,
    count: 1,
    summary: `${player.username} drew 1 card.`,
  });

  const canPlayDrawn = isCardPlayable(drawnCard, state, state.hands[player.id]);
  if (canPlayDrawn) {
    state.hasDrawnThisTurn = true;
    state.drawnCardId = drawnCard.id;
    // Give brief window to play drawn card or pass
    state.turnDeadlineAt = Date.now() + Math.min(10, state.houseRules.turnTimerSeconds) * 1000;
  } else {
    advanceTurn(state, 1);
  }

  return { ok: true, state };
}

export function applyPassTurn(
  state: AuthoritativeMatchState,
  playerId: string,
  actionId: string
): ActionResult {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'Match is not active.', state };
  }
  if (state.processedActionIds.includes(actionId)) {
    return { ok: true, state };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.seatIndex !== state.currentTurnSeat) {
    return { ok: false, error: 'Not your turn.', state };
  }
  if (!state.hasDrawnThisTurn) {
    return { ok: false, error: 'You must draw a card before passing.', state };
  }

  state.processedActionIds.push(actionId);
  state.stateVersion++;
  advanceTurn(state, 1);
  return { ok: true, state };
}

export function applyDeclareUunoo(
  state: AuthoritativeMatchState,
  playerId: string,
  actionId: string
): ActionResult {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'Match is not active.', state };
  }
  if (state.processedActionIds.includes(actionId)) {
    return { ok: true, state };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) {
    return { ok: false, error: 'Invalid player.', state };
  }
  const hand = state.hands[player.id] ?? [];
  if (hand.length > 2) {
    return { ok: false, error: 'You can only call UUNOO when you have 1 or 2 cards left.', state };
  }

  state.processedActionIds.push(actionId);
  state.stateVersion++;
  player.declaredUunoo = true;
  player.vulnerableToCatch = false;
  // Give the active player at least 8s grace to comfortably play their card after shouting UUNOO!
  if (player.seatIndex === state.currentTurnSeat) {
    state.turnDeadlineAt = Math.max(state.turnDeadlineAt, Date.now() + 8000);
  }

  appendEvent(state, {
    type: 'uunoo_declared',
    actorId: player.id,
    actorName: player.username,
    summary: `${player.username} shouted UUNOO!`,
  });

  return { ok: true, state };
}

export function applyCatchUunoo(
  state: AuthoritativeMatchState,
  catcherId: string,
  actionId: string,
  targetPlayerId: string
): ActionResult {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'Match is not active.', state };
  }
  if (state.processedActionIds.includes(actionId)) {
    return { ok: true, state };
  }
  const catcher = state.players.find((p) => p.id === catcherId);
  const target = state.players.find((p) => p.id === targetPlayerId);
  if (!catcher || !target || catcher.id === target.id) {
    return { ok: false, error: 'Invalid catch target.', state };
  }
  if (!target.vulnerableToCatch || (state.hands[target.id]?.length ?? 0) !== 1) {
    return { ok: false, error: 'Target player is not vulnerable to UUNOO catch.', state };
  }

  state.processedActionIds.push(actionId);
  state.stateVersion++;
  target.vulnerableToCatch = false;
  target.declaredUunoo = false;

  const penalty = drawFromDeck(state, state.houseRules.uunooPenaltyCards);
  state.hands[target.id].push(...penalty);
  target.cardCount = state.hands[target.id].length;

  appendEvent(state, {
    type: 'uunoo_caught',
    actorId: catcher.id,
    actorName: catcher.username,
    targetId: target.id,
    targetName: target.username,
    summary: `${catcher.username} caught ${target.username} without UUNOO (+${penalty.length} cards)!`,
  });

  return { ok: true, state };
}

export function applyTurnTimeout(state: AuthoritativeMatchState): AuthoritativeMatchState {
  if (state.phase !== 'playing') return state;
  const activePlayer = state.players.find((p) => p.seatIndex === state.currentTurnSeat);
  if (!activePlayer) return state;

  const timeoutActionId = `timeout_${state.stateVersion}_${Date.now()}`;
  if (state.hasDrawnThisTurn) {
    return applyPassTurn(state, activePlayer.id, timeoutActionId).state;
  }
  const res = applyDrawCard(state, activePlayer.id, timeoutActionId);
  if (res.state.hasDrawnThisTurn && res.state.currentTurnSeat === activePlayer.seatIndex) {
    return applyPassTurn(res.state, activePlayer.id, `${timeoutActionId}_pass`).state;
  }
  return res.state;
}

function advanceTurn(state: AuthoritativeMatchState, steps: number) {
  state.hasDrawnThisTurn = false;
  state.drawnCardId = null;
  state.currentTurnSeat = getNextActiveSeat(
    state.players,
    state.currentTurnSeat,
    state.direction,
    steps
  );
  const now = Date.now();
  state.turnStartedAt = now;
  state.turnDeadlineAt = now + state.houseRules.turnTimerSeconds * 1000;
}

function resolveRoundVictory(
  state: AuthoritativeMatchState,
  winner: PublicPlayerSlot
): ActionResult {
  // Sum opponents' remaining hand points
  let roundPoints = 0;
  for (const p of state.players) {
    if (p.id !== winner.id && !p.eliminated) {
      roundPoints += calculateHandPoints(state.hands[p.id] ?? []);
    }
  }
  winner.score += Math.max(roundPoints, 25);

  // Survival mode: eliminate highest-point player until 1 remains
  if (state.mode === 'survival') {
    const remaining = state.players.filter((p) => !p.eliminated && p.id !== winner.id);
    if (remaining.length > 1) {
      const worst = remaining.sort(
        (a, b) =>
          calculateHandPoints(state.hands[b.id] ?? []) -
          calculateHandPoints(state.hands[a.id] ?? [])
      )[0];
      worst.eliminated = true;
      appendEvent(state, {
        type: 'player_eliminated',
        targetId: worst.id,
        targetName: worst.username,
        summary: `${worst.username} was eliminated from Survival!`,
      });
      state.roundNumber++;
      return { ok: true, state: initializeRound(state) };
    }
  }

  // Multi-round score mode check
  if (state.houseRules.targetScore > 0 && winner.score < state.houseRules.targetScore) {
    appendEvent(state, {
      type: 'round_won',
      actorId: winner.id,
      actorName: winner.username,
      summary: `${winner.username} won Round ${state.roundNumber} (+${roundPoints} pts, Total: ${winner.score}/${state.houseRules.targetScore})!`,
    });
    state.roundNumber++;
    return { ok: true, state: initializeRound(state) };
  }

  state.phase = 'match_over';
  state.winnerId = winner.id;
  if (state.mode === 'squad_2v2' || state.mode === 'squad_4v4') {
    state.winningTeam = winner.team;
  }

  appendEvent(state, {
    type: 'match_won',
    actorId: winner.id,
    actorName: winner.username,
    summary: `${winner.username} wins the match with ${winner.score} points!`,
  });

  return { ok: true, state };
}

/**
 * Projects AuthoritativeMatchState into a strictly sanitized ClientGameView.
 * Never leaks hidden deck order or opponent private cards.
 */
export function projectClientView(
  state: AuthoritativeMatchState,
  recipientPlayerId: string
): ClientGameView {
  const myHand = state.hands[recipientPlayerId] ? [...state.hands[recipientPlayerId]] : [];
  const recipientSlot = state.players.find((p) => p.id === recipientPlayerId);
  const isMyTurn =
    state.phase === 'playing' &&
    recipientSlot !== undefined &&
    !recipientSlot.eliminated &&
    recipientSlot.seatIndex === state.currentTurnSeat;

  let playableCardIds: string[] = [];
  if (isMyTurn) {
    if (state.hasDrawnThisTurn && state.drawnCardId) {
      const drawnCard = myHand.find((c) => c.id === state.drawnCardId);
      if (drawnCard && isCardPlayable(drawnCard, state, myHand)) {
        playableCardIds = [drawnCard.id];
      }
    } else {
      playableCardIds = getPlayableCardIds(state, myHand);
    }
  }

  // In 2v2 Team-Up mode, teammates ALWAYS see each other's actual face-up cards!
  let teammateId: string | undefined;
  let teammateHand: Card[] | undefined;
  if ((state.mode === 'squad_2v2' || state.mode === 'squad_4v4') && recipientSlot) {
    let partner = recipientSlot.team
      ? state.players.find(
          (p) => p.id !== recipientPlayerId && p.team === recipientSlot.team && !p.eliminated
        )
      : undefined;
    // Bulletproof fallback: in 4-player 2v2, opposite seat (+2) is always your partner
    if (!partner && state.mode === 'squad_2v2' && state.players.length === 4) {
      const oppSeat = (recipientSlot.seatIndex + 2) % 4;
      partner = state.players.find((p) => p.seatIndex === oppSeat && !p.eliminated);
    }
    if (partner) {
      teammateId = partner.id;
      teammateHand = state.hands[partner.id] ? [...state.hands[partner.id]] : [];
    }
  }

  return {
    roomId: state.roomId,
    roomCode: state.roomCode,
    mode: state.mode,
    phase: state.phase,
    stateVersion: state.stateVersion,
    hostId: state.hostId,
    isPrivate: state.isPrivate,
    hasPassword: Boolean(state.passwordHash),
    maxPlayers: state.maxPlayers,
    houseRules: state.houseRules,
    roundNumber: state.roundNumber,
    drawPileCount: state.deck.length,
    topDiscard: state.discardPile[state.discardPile.length - 1] ?? null,
    recentDiscards: state.discardPile.slice(-7),
    activeColor: state.activeColor,
    currentTurnSeat: state.currentTurnSeat,
    direction: state.direction,
    pendingDrawCount: state.pendingDrawCount,
    pendingDrawKind: state.pendingDrawKind,
    hasDrawnThisTurn: state.hasDrawnThisTurn,
    drawnCardId: state.drawnCardId,
    turnStartedAt: state.turnStartedAt,
    turnDeadlineAt: state.turnDeadlineAt,
    serverNow: Date.now(),
    players: state.players.map((p) => ({
      ...p,
      cardCount: state.hands[p.id]?.length ?? p.cardCount,
    })),
    myPlayerId: recipientPlayerId,
    myHand,
    teammateId,
    teammateHand,
    playableCardIds,
    events: state.events.slice(-12),
    winnerId: state.winnerId,
    winningTeam: state.winningTeam,
  };
}
