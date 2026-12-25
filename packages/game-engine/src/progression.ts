import { RankTier } from '@uunoo/shared-types';

export interface RankThreshold {
  tier: RankTier;
  minMmr: number;
  badgeColor: string;
}

export const RANK_THRESHOLDS: RankThreshold[] = [
  { tier: 'Bronze', minMmr: 0, badgeColor: '#CD7F32' },
  { tier: 'Silver', minMmr: 1100, badgeColor: '#CBD5E1' },
  { tier: 'Gold', minMmr: 1300, badgeColor: '#FACC15' },
  { tier: 'Platinum', minMmr: 1550, badgeColor: '#22D3EE' },
  { tier: 'Diamond', minMmr: 1850, badgeColor: '#3B82F6' },
  { tier: 'Master', minMmr: 2200, badgeColor: '#8B5CF6' },
  { tier: 'Grandmaster', minMmr: 2600, badgeColor: '#EC4899' },
  { tier: 'UUNOO Legend', minMmr: 3000, badgeColor: '#FB923C' },
];

export function computeRankFromMmr(mmr: number): RankTier {
  let current: RankTier = 'Bronze';
  for (const threshold of RANK_THRESHOLDS) {
    if (mmr >= threshold.minMmr) {
      current = threshold.tier;
    }
  }
  return current;
}

export function computeLevelFromXp(xp: number): { level: number; currentXp: number; nextLevelXp: number } {
  const perLevel = 500;
  const level = Math.floor(xp / perLevel) + 1;
  const currentXp = xp % perLevel;
  return { level, currentXp, nextLevelXp: perLevel };
}

export function computeEloDelta(
  playerMmr: number,
  averageOpponentMmr: number,
  won: boolean,
  playerCount: number
): number {
  const expected = 1 / (1 + Math.pow(10, (averageOpponentMmr - playerMmr) / 400));
  const kFactor = playerCount > 2 ? 36 : 28;
  const actual = won ? 1 : 0;
  const delta = Math.round(kFactor * (actual - expected));
  return won ? Math.max(12, delta) : Math.min(-8, delta);
}
