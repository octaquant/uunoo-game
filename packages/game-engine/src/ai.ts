import {
  AiDifficulty,
  Card,
  ClientGameView,
  PlayableColor,
} from '@uunoo/shared-types';
import { secureRandomInt } from './deck';

const COLORS: PlayableColor[] = ['crimson', 'azure', 'emerald', 'amber'];

export interface BotDecision {
  type: 'play' | 'draw' | 'pass' | 'declare_uunoo' | 'catch_uunoo';
  cardId?: string;
  chosenColor?: PlayableColor;
  targetPlayerId?: string;
}

/**
 * Strictly fair-play AI agent.
 * Receives ONLY ClientGameView (its own hand + public table info).
 * Physically has zero access to AuthoritativeMatchState, hidden deck, or opponent hands.
 */
export function computeBotDecision(
  view: ClientGameView,
  difficulty: AiDifficulty = 'normal'
): BotDecision {
  // 1. Check if an opponent forgot to declare UUNOO
  const vulnerableOpponent = view.players.find(
    (p) => p.id !== view.myPlayerId && !p.eliminated && p.vulnerableToCatch && p.cardCount === 1
  );
  if (vulnerableOpponent) {
    const catchChance =
      difficulty === 'beginner'
        ? 0.25
        : difficulty === 'normal'
          ? 0.65
          : difficulty === 'advanced'
            ? 0.9
            : 1.0;
    if (Math.random() < catchChance) {
      return { type: 'catch_uunoo', targetPlayerId: vulnerableOpponent.id };
    }
  }

  // 2. Declare UUNOO if down to 1 or 2 cards and not yet declared
  const me = view.players.find((p) => p.id === view.myPlayerId);
  if (me && !me.declaredUunoo && view.myHand.length <= 2 && view.playableCardIds.length > 0) {
    const declareChance =
      difficulty === 'beginner'
        ? 0.45
        : difficulty === 'normal'
          ? 0.8
          : difficulty === 'advanced'
            ? 0.95
            : 1.0;
    if (Math.random() < declareChance) {
      return { type: 'declare_uunoo' };
    }
  }

  // 3. If no playable cards, draw (or pass if already drawn)
  if (view.playableCardIds.length === 0) {
    return view.hasDrawnThisTurn ? { type: 'pass' } : { type: 'draw' };
  }

  const playableCards = view.myHand.filter((c) => view.playableCardIds.includes(c.id));
  const chosenCard = selectBestCard(playableCards, view, difficulty);
  const chosenColor =
    chosenCard.color === 'wild' ? selectBestColor(view.myHand, view, difficulty) : undefined;

  const opponents = view.players.filter((p) => p.id !== view.myPlayerId && !p.eliminated);
  const leadingOpponent = [...opponents].sort((a, b) => a.cardCount - b.cardCount)[0];

  return {
    type: 'play',
    cardId: chosenCard.id,
    chosenColor,
    targetPlayerId: leadingOpponent?.id,
  };
}

function selectBestCard(
  playable: Card[],
  view: ClientGameView,
  difficulty: AiDifficulty
): Card {
  if (difficulty === 'beginner') {
    return playable[secureRandomInt(playable.length)];
  }

  const opponents = view.players.filter((p) => p.id !== view.myPlayerId && !p.eliminated);
  const minOpponentCards = Math.min(...opponents.map((o) => o.cardCount), 99);
  const dangerMode = minOpponentCards <= 2;

  const scored = playable.map((card) => {
    let score = 0;

    // Prefer non-wild colored cards first to save wilds for emergencies
    if (card.color !== 'wild') score += 25;
    if (card.color === view.activeColor) score += 10;

    // High-value numbers shed points early
    if (card.kind === 'number') {
      score += (card.value ?? 0) * 1.5;
    }

    // Action cards gain huge priority when an opponent is close to winning
    if (card.kind === 'draw2' || card.kind === 'wild4' || card.kind === 'double_trouble') {
      score += dangerMode ? 70 : 12;
    }
    if (card.kind === 'skip' || card.kind === 'reverse' || card.kind === 'time_freeze') {
      score += dangerMode ? 55 : 15;
    }

    // Expert card-counting bonus: switch to a color heavily depleted in recent discards
    if (difficulty === 'expert' && card.color !== 'wild') {
      const sameColorInHand = view.myHand.filter((c) => c.color === card.color).length;
      score += sameColorInHand * 8;
    }

    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].card;
}

function selectBestColor(
  hand: readonly Card[],
  view: ClientGameView,
  difficulty: AiDifficulty
): PlayableColor {
  const counts: Record<PlayableColor, number> = {
    crimson: 0,
    azure: 0,
    emerald: 0,
    amber: 0,
  };

  for (const c of hand) {
    if (c.color !== 'wild') {
      counts[c.color] += c.kind === 'number' ? 1 : 1.4;
    }
  }

  if (difficulty === 'advanced' || difficulty === 'expert') {
    // Slightly favor colors that were recently discarded (fewer left for opponents)
    for (const d of view.recentDiscards) {
      if (d.color !== 'wild') {
        counts[d.color] += 0.35;
      }
    }
  }

  let best: PlayableColor = COLORS[0];
  let bestScore = -1;
  for (const color of COLORS) {
    if (counts[color] > bestScore) {
      bestScore = counts[color];
      best = color;
    }
  }
  return best;
}
