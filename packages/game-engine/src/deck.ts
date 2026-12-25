import {
  Card,
  CardColor,
  ChaosCardKind,
  PlayableColor,
} from '@uunoo/shared-types';

const PLAYABLE_COLORS: PlayableColor[] = ['crimson', 'azure', 'emerald', 'amber'];

/**
 * Cryptographically secure random integer in [0, maxExclusive).
 * Works in both Node.js (webcrypto) and modern browsers.
 */
export function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const range = 0xffffffff;
    const limit = range - (range % maxExclusive);
    const buf = new Uint32Array(1);
    let value = 0;
    do {
      cryptoObj.getRandomValues(buf);
      value = buf[0];
    } while (value >= limit);
    return value % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

/**
 * Cryptographically secure Fisher-Yates shuffle.
 */
export function secureShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Builds an original 108-card UUNOO Classic deck (plus optional 10-card Chaos expansion).
 */
export function buildUunooDeck(enableChaosCards = false): Card[] {
  const cards: Card[] = [];
  let seq = 1;
  const nextId = (prefix: string) => `${prefix}_${seq++}`;

  for (const color of PLAYABLE_COLORS) {
    // One 0 card per color (4 total)
    cards.push({ id: nextId(`c_${color}_0`), color, kind: 'number', value: 0 });

    // Two each of 1..9 per color (72 total)
    for (let v = 1; v <= 9; v++) {
      cards.push({ id: nextId(`c_${color}_${v}a`), color, kind: 'number', value: v });
      cards.push({ id: nextId(`c_${color}_${v}b`), color, kind: 'number', value: v });
    }

    // Two each of Skip, Reverse, Draw +2, and Magic DRAWER per color (32 total)
    for (let copy = 0; copy < 2; copy++) {
      cards.push({ id: nextId(`c_${color}_skip`), color, kind: 'skip' });
      cards.push({ id: nextId(`c_${color}_rev`), color, kind: 'reverse' });
      cards.push({ id: nextId(`c_${color}_d2`), color, kind: 'draw2' });
      cards.push({ id: nextId(`c_${color}_drw`), color, kind: 'color_drawer' });
    }
  }

  // Four Wild & Four Wild +4 (8 total -> 108 total Classic deck)
  for (let i = 0; i < 4; i++) {
    cards.push({ id: nextId('c_wild'), color: 'wild', kind: 'wild' });
    cards.push({ id: nextId('c_wild4'), color: 'wild', kind: 'wild4' });
  }

  if (enableChaosCards) {
    const chaosKinds: ChaosCardKind[] = [
      'mirror_shield',
      'color_storm',
      'hand_swap',
      'time_freeze',
      'double_trouble',
    ];
    for (const kind of chaosKinds) {
      cards.push({ id: nextId(`c_chaos_${kind}`), color: 'wild', kind });
      cards.push({ id: nextId(`c_chaos_${kind}`), color: 'wild', kind });
    }
  }

  return secureShuffle(cards);
}

export function calculateCardPoints(card: Card): number {
  if (card.kind === 'number') return card.value ?? 0;
  if (card.kind === 'skip' || card.kind === 'reverse' || card.kind === 'draw2') return 20;
  if (card.kind === 'color_drawer') return 30;
  return 50;
}

export function calculateHandPoints(hand: readonly Card[]): number {
  return hand.reduce((sum, c) => sum + calculateCardPoints(c), 0);
}

export function sortHand(hand: readonly Card[]): Card[] {
  const colorOrder: Record<CardColor, number> = {
    crimson: 0,
    azure: 1,
    emerald: 2,
    amber: 3,
    wild: 4,
  };
  const kindOrder: Record<string, number> = {
    number: 0,
    skip: 10,
    reverse: 11,
    draw2: 12,
    color_drawer: 13,
    wild: 20,
    wild4: 21,
    mirror_shield: 30,
    color_storm: 31,
    hand_swap: 32,
    time_freeze: 33,
    double_trouble: 34,
  };
  return [...hand].sort((a, b) => {
    const cDiff = colorOrder[a.color] - colorOrder[b.color];
    if (cDiff !== 0) return cDiff;
    const kDiff = (kindOrder[a.kind] ?? 99) - (kindOrder[b.kind] ?? 99);
    if (kDiff !== 0) return kDiff;
    return (a.value ?? 0) - (b.value ?? 0);
  });
}
