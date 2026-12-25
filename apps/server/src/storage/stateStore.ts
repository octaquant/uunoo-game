import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PlayerProfile } from '@uunoo/shared-types';
import { computeLevelFromXp, computeRankFromMmr } from '@uunoo/game-engine';
import { hashPassword, sanitizeUsername, verifyPassword } from '../security/authCrypto';

export interface StoredAccountRecord {
  profile: PlayerProfile;
  email?: string;
  passwordHash?: string;
  updatedAt: number;
}

export interface MatchHistoryRecord {
  matchId: string;
  mode: string;
  winnerId: string;
  winnerName: string;
  playerIds: string[];
  rounds: number;
  finishedAt: number;
}

interface PersistedSnapshot {
  accounts: Record<string, StoredAccountRecord>;
  matchHistory: MatchHistoryRecord[];
}

export class LocalStateStore {
  private accounts = new Map<string, StoredAccountRecord>();
  private matchHistory: MatchHistoryRecord[] = [];
  private snapshotPath: string;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(dataDir = path.resolve(process.cwd(), 'data')) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.snapshotPath = path.join(dataDir, 'uunoo-db.json');
    this.loadFromDisk();
    this.seedLeaderboardBots();
  }

  private loadFromDisk() {
    try {
      if (fs.existsSync(this.snapshotPath)) {
        const raw = fs.readFileSync(this.snapshotPath, 'utf8');
        const parsed = JSON.parse(raw) as PersistedSnapshot;
        for (const [id, rec] of Object.entries(parsed.accounts ?? {})) {
          this.accounts.set(id, rec);
        }
        this.matchHistory = parsed.matchHistory ?? [];
      }
    } catch {
      // Start fresh if snapshot is absent or unreadable
    }
  }

  private scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      try {
        const payload: PersistedSnapshot = {
          accounts: Object.fromEntries(this.accounts.entries()),
          matchHistory: this.matchHistory.slice(-200),
        };
        fs.writeFileSync(this.snapshotPath, JSON.stringify(payload, null, 2), 'utf8');
      } catch {
        // Non-fatal disk write error
      }
    }, 600);
  }

  private seedLeaderboardBots() {
    const seeds: Array<{ id: string; username: string; mmr: number; wins: number; losses: number }> = [
      { id: 'seed_legend_1', username: 'AetherValkyrie', mmr: 3140, wins: 184, losses: 62 },
      { id: 'seed_gm_2', username: 'KuroPrism', mmr: 2780, wins: 142, losses: 71 },
      { id: 'seed_master_3', username: 'NeonSolstice', mmr: 2340, wins: 98, losses: 59 },
      { id: 'seed_diamond_4', username: 'ZephyrDeck', mmr: 1960, wins: 74, losses: 51 },
      { id: 'seed_plat_5', username: 'VortexPulse', mmr: 1620, wins: 52, losses: 43 },
    ];
    for (const s of seeds) {
      if (!this.accounts.has(s.id)) {
        const xp = s.wins * 140;
        const { level } = computeLevelFromXp(xp);
        this.accounts.set(s.id, {
          profile: {
            id: s.id,
            username: s.username,
            avatarId: 'prism-wolf',
            isGuest: false,
            isBot: false,
            rank: computeRankFromMmr(s.mmr),
            mmr: s.mmr,
            xp,
            level,
            wins: s.wins,
            losses: s.losses,
            winStreak: 3,
            cosmetics: {
              cardSkin: 'liquid-prism',
              tableTheme: 'midnight-nebula',
              avatarFrame: 'aurora-ring',
            },
            friends: [],
            blockedIds: [],
            achievements: ['first_win', 'uunoo_master'],
          },
          updatedAt: Date.now(),
        });
      }
    }
  }

  public createGuestProfile(requestedName?: string): PlayerProfile {
    const id = `gst_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const username = requestedName
      ? sanitizeUsername(requestedName)
      : `Guest_${crypto.randomInt(1000, 9999)}`;

    const profile: PlayerProfile = {
      id,
      username,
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

    this.accounts.set(id, { profile, updatedAt: Date.now() });
    this.scheduleSave();
    return profile;
  }

  public registerAccount(usernameRaw: string, password: string, existingGuestId?: string): PlayerProfile {
    const username = sanitizeUsername(usernameRaw);
    for (const rec of this.accounts.values()) {
      if (!rec.profile.isGuest && rec.profile.username.toLowerCase() === username.toLowerCase()) {
        throw new Error('Username is already taken.');
      }
    }

    if (existingGuestId && this.accounts.has(existingGuestId)) {
      const existing = this.accounts.get(existingGuestId)!;
      existing.profile.username = username;
      existing.profile.isGuest = false;
      existing.passwordHash = hashPassword(password);
      existing.updatedAt = Date.now();
      this.scheduleSave();
      return existing.profile;
    }

    const id = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const profile: PlayerProfile = {
      id,
      username,
      avatarId: 'cyber-owl',
      isGuest: false,
      isBot: false,
      rank: 'Bronze',
      mmr: 1000,
      xp: 100,
      level: 1,
      wins: 0,
      losses: 0,
      winStreak: 0,
      cosmetics: {
        cardSkin: 'liquid-prism',
        tableTheme: 'midnight-nebula',
        avatarFrame: 'aurora-ring',
      },
      friends: [],
      blockedIds: [],
      achievements: ['registered_player'],
    };

    this.accounts.set(id, {
      profile,
      passwordHash: hashPassword(password),
      updatedAt: Date.now(),
    });
    this.scheduleSave();
    return profile;
  }

  public loginAccount(usernameRaw: string, password: string): PlayerProfile {
    const username = sanitizeUsername(usernameRaw);
    for (const rec of this.accounts.values()) {
      if (
        !rec.profile.isGuest &&
        rec.passwordHash &&
        rec.profile.username.toLowerCase() === username.toLowerCase()
      ) {
        if (verifyPassword(password, rec.passwordHash)) {
          return rec.profile;
        }
        throw new Error('Invalid password.');
      }
    }
    throw new Error('Account not found.');
  }

  public getProfile(playerId: string): PlayerProfile | null {
    return this.accounts.get(playerId)?.profile ?? null;
  }

  public updateProfileAfterMatch(
    playerId: string,
    won: boolean,
    xpEarned: number,
    mmrDelta: number
  ): PlayerProfile | null {
    const rec = this.accounts.get(playerId);
    if (!rec) return null;
    const p = rec.profile;
    p.xp += xpEarned;
    p.level = computeLevelFromXp(p.xp).level;
    p.mmr = Math.max(100, p.mmr + mmrDelta);
    p.rank = computeRankFromMmr(p.mmr);
    if (won) {
      p.wins += 1;
      p.winStreak += 1;
      if (!p.achievements.includes('first_win')) {
        p.achievements.push('first_win');
      }
      if (p.winStreak >= 3 && !p.achievements.includes('hot_streak_3')) {
        p.achievements.push('hot_streak_3');
      }
    } else {
      p.losses += 1;
      p.winStreak = 0;
    }
    rec.updatedAt = Date.now();
    this.scheduleSave();
    return p;
  }

  public recordMatch(record: MatchHistoryRecord) {
    this.matchHistory.push(record);
    this.scheduleSave();
  }

  public getLeaderboard(limit = 20): PlayerProfile[] {
    return Array.from(this.accounts.values())
      .map((r) => r.profile)
      .filter((p) => !p.isBot)
      .sort((a, b) => b.mmr - a.mmr)
      .slice(0, limit);
  }

  public getRecentMatches(playerId?: string, limit = 15): MatchHistoryRecord[] {
    const filtered = playerId
      ? this.matchHistory.filter((m) => m.playerIds.includes(playerId))
      : this.matchHistory;
    return filtered.slice(-limit).reverse();
  }
}
