/**
 * UUNOO Procedural Web Audio API Sound, Music & Voice Callout Engine
 * - Separate independent Music ON/OFF and Sound FX (+ Voice Callout) ON/OFF toggles
 * - Crisp voice announcements + signature SFX for every special card (+2, +4, Skip, Reverse, Wild, UUNOO!, Caught!)
 */

export interface AudioSettings {
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  notificationsVolume: number; // 0..1
  musicEnabled: boolean;
  sfxEnabled: boolean;
  muted: boolean;
  hapticsEnabled: boolean;
}

const AUDIO_PREFS_KEY = 'uunoo_audio_prefs_v2';

function loadAudioPrefs(): Partial<AudioSettings> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(AUDIO_PREFS_KEY);
    return raw ? (JSON.parse(raw) as Partial<AudioSettings>) : {};
  } catch {
    return {};
  }
}

class UunooSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private ambientInterval: number | null = null;
  private ambientActive = false;
  private userUnlocked = false;
  private musicStep = 0;

  public settings: AudioSettings = {
    masterVolume: 0.85,
    musicVolume: 0.45,
    sfxVolume: 0.92,
    notificationsVolume: 0.9,
    musicEnabled: true,
    sfxEnabled: true,
    muted: false,
    hapticsEnabled: true,
    ...loadAudioPrefs(),
  };

  private savePrefs() {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.15;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.settings.muted ? 0 : this.settings.masterVolume;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.settings.muted ? 0 : this.settings.masterVolume,
        this.ctx.currentTime,
        0.02
      );
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.userUnlocked = true;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const startIfReady = () => {
      if (
        !this.settings.muted &&
        this.settings.musicEnabled &&
        this.settings.musicVolume > 0.01 &&
        !this.ambientActive
      ) {
        this.startAmbient();
      }
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(startIfReady).catch(() => {});
    } else {
      startIfReady();
    }
  }

  public updateSettings(partial: Partial<AudioSettings>) {
    this.settings = { ...this.settings, ...partial };
    this.savePrefs();

    const ctx = this.ensureContext();
    if (ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.settings.muted ? 0 : this.settings.masterVolume,
        ctx.currentTime,
        0.02
      );
    }

    if (this.settings.muted || !this.settings.musicEnabled || this.settings.musicVolume <= 0.01) {
      this.stopAmbient();
    } else if (this.userUnlocked) {
      this.startAmbient();
    }

    if (this.settings.muted || !this.settings.sfxEnabled) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore speech cancel error
        }
      }
    }
  }

  public vibrate(pattern: number | number[]) {
    if (!this.userUnlocked || !this.settings.hapticsEnabled || typeof navigator === 'undefined') {
      return;
    }
    const ua = (navigator as unknown as { userActivation?: { hasBeenActive?: boolean } })
      .userActivation;
    if (ua && !ua.hasBeenActive) return;
    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported haptic calls
      }
    }
  }

  private gainFor(channel: 'sfx' | 'music' | 'notification'): number {
    if (this.settings.muted) return 0;
    if (channel === 'music' && !this.settings.musicEnabled) return 0;
    if ((channel === 'sfx' || channel === 'notification') && !this.settings.sfxEnabled) return 0;
    const ch =
      channel === 'sfx'
        ? this.settings.sfxVolume
        : channel === 'music'
          ? this.settings.musicVolume
          : this.settings.notificationsVolume;
    return Math.max(0, Math.min(1, ch));
  }

  /**
   * Energetic arcade voice callout for special cards (+2, +4, Skip, Reverse, Wild, UUNOO!, Caught!)
   */
  public speakCallout(phrase: string, pitch = 1.15, rate = 1.18) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const vol = this.gainFor('sfx');
    if (vol <= 0.01) return;

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(phrase);
      utter.volume = Math.min(1, vol * this.settings.masterVolume);
      utter.pitch = pitch;
      utter.rate = rate;
      utter.lang = 'en-US';
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on unsupported browsers
    }
  }

  private withRunningContext(fn: (ctx: AudioContext, dest: AudioNode) => void) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const dest = this.compressor;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => fn(ctx, dest))
        .catch(() => {});
    } else {
      fn(ctx, dest);
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    channel: 'sfx' | 'music' | 'notification' = 'sfx',
    endFreq?: number,
    delaySec = 0,
    gainScale = 0.45
  ) {
    const vol = this.gainFor(channel);
    if (vol <= 0.001) return;

    this.withRunningContext((ctx, dest) => {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
      }

      const peak = Math.min(0.85, vol * gainScale);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + durationSec + 0.03);
    });
  }

  private playNoiseBurst(
    durationSec: number,
    delaySec = 0,
    highpassHz = 1200,
    gainScale = 0.28,
    channel: 'sfx' | 'music' = 'sfx'
  ) {
    const vol = this.gainFor(channel);
    if (vol <= 0.001) return;

    this.withRunningContext((ctx, dest) => {
      const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.32));
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = highpassHz;

      const gain = ctx.createGain();
      const now = ctx.currentTime + delaySec;
      gain.gain.setValueAtTime(Math.min(0.7, vol * gainScale), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(now);
    });
  }

  public playButtonClick() {
    this.playTone(760, 0.06, 'sine', 'sfx', 1040, 0, 0.36);
    this.vibrate(8);
  }

  public playColorPick() {
    this.playTone(587.33, 0.09, 'triangle', 'sfx', 880, 0, 0.48);
    this.playTone(1174.66, 0.16, 'sine', 'sfx', undefined, 0.05, 0.42);
    this.vibrate(14);
  }

  public playCardDraw() {
    this.playNoiseBurst(0.085, 0, 1700, 0.34);
    this.playTone(320, 0.095, 'triangle', 'sfx', 580, 0.01, 0.36);
    this.vibrate(12);
  }

  public playPassTurn() {
    this.playTone(340, 0.1, 'triangle', 'sfx', 230, 0, 0.34);
    this.vibrate(8);
  }

  public playCardPlace() {
    this.playNoiseBurst(0.055, 0, 1300, 0.38);
    this.playTone(240, 0.085, 'triangle', 'sfx', 110, 0, 0.48);
    this.playTone(620, 0.09, 'sine', 'sfx', 820, 0.02, 0.36);
    this.vibrate(16);
  }

  public playSkipCard() {
    this.playNoiseBurst(0.07, 0, 1400, 0.34);
    this.playTone(640, 0.12, 'sawtooth', 'sfx', 240, 0, 0.4);
    this.playTone(320, 0.16, 'square', 'sfx', 130, 0.09, 0.34);
    this.speakCallout('Skip!', 1.2, 1.25);
    this.vibrate([22, 20, 22]);
  }

  public playReverseCard() {
    const notes = [440, 554.37, 659.25, 880, 659.25, 554.37];
    notes.forEach((n, i) => {
      this.playTone(n, 0.08, 'triangle', 'sfx', undefined, i * 0.035, 0.42);
    });
    this.speakCallout('Reverse!', 1.15, 1.2);
    this.vibrate([16, 16, 20]);
  }

  public playDrawTwoCard() {
    this.playTone(170, 0.13, 'sawtooth', 'sfx', 95, 0, 0.48);
    this.playTone(523.25, 0.12, 'triangle', 'sfx', 659.25, 0.05, 0.44);
    this.playTone(170, 0.15, 'sawtooth', 'sfx', 85, 0.14, 0.5);
    this.playTone(659.25, 0.18, 'triangle', 'sfx', 880, 0.17, 0.46);
    this.speakCallout('Plus Two!', 1.1, 1.18);
    this.vibrate([30, 25, 35]);
  }

  public playWildCard() {
    const sparkle = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    sparkle.forEach((n, i) => {
      this.playTone(n, 0.18, 'triangle', 'sfx', n * 1.03, i * 0.042, 0.42);
    });
    this.speakCallout('Wild Card!', 1.2, 1.15);
    this.vibrate([18, 15, 25]);
  }

  public playWildFourCard() {
    [0, 0.085, 0.17, 0.255].forEach((d, idx) => {
      this.playTone(145 + idx * 35, 0.14, 'sawtooth', 'sfx', 85, d, 0.5);
    });
    const fanfare = [587.33, 739.99, 880, 1174.66];
    fanfare.forEach((n, i) => {
      this.playTone(n, 0.28, 'triangle', 'sfx', undefined, 0.14 + i * 0.048, 0.46);
    });
    this.speakCallout('Plus Four!', 1.05, 1.12);
    this.vibrate([35, 20, 35, 20, 50]);
  }

  public playChaosCard(label = 'Chaos!') {
    this.playTone(300, 0.24, 'sawtooth', 'sfx', 1240, 0, 0.42);
    this.playTone(1140, 0.24, 'sine', 'sfx', 260, 0.12, 0.42);
    this.speakCallout(label, 1.18, 1.15);
    this.vibrate([25, 20, 40]);
  }

  public playDrawerFlushCard() {
    // Cascading rapid-fire multi-card whoosh + magical rising chord + voice callout!
    for (let i = 0; i < 4; i++) {
      this.playNoiseBurst(0.055, i * 0.045, 1400, 0.34);
      this.playTone(440 + i * 140, 0.14, 'triangle', 'sfx', 520 + i * 160, i * 0.045, 0.42);
    }
    this.speakCallout('Drawer! Color Flush!', 1.2, 1.15);
    this.vibrate([20, 15, 20, 15, 45]);
  }

  public playCardByKind(kind?: string) {
    switch (kind) {
      case 'skip':
        this.playSkipCard();
        break;
      case 'reverse':
        this.playReverseCard();
        break;
      case 'draw2':
        this.playDrawTwoCard();
        break;
      case 'color_drawer':
        this.playDrawerFlushCard();
        break;
      case 'wild':
        this.playWildCard();
        break;
      case 'wild4':
        this.playWildFourCard();
        break;
      case 'mirror_shield':
        this.playChaosCard('Mirror Shield!');
        break;
      case 'hand_swap':
        this.playChaosCard('Hand Swap!');
        break;
      case 'color_storm':
        this.playChaosCard('Color Storm!');
        break;
      default:
        this.playCardPlace();
        break;
    }
  }

  public playShuffle() {
    for (let i = 0; i < 6; i++) {
      this.playNoiseBurst(0.04, i * 0.035, 1600, 0.28);
      this.playTone(280 + i * 45, 0.05, 'triangle', 'sfx', 180, i * 0.035, 0.3);
    }
  }

  public playTurnNotify() {
    this.playTone(587.33, 0.12, 'triangle', 'notification', undefined, 0, 0.42);
    this.playTone(880, 0.18, 'sine', 'notification', undefined, 0.08, 0.45);
    this.vibrate([12, 24, 12]);
  }

  public playTimerWarning() {
    this.playTone(980, 0.075, 'triangle', 'notification', 760, 0, 0.4);
  }

  public playSpecialCard() {
    this.playTone(440, 0.15, 'sawtooth', 'sfx', 880, 0, 0.42);
    this.playTone(660, 0.19, 'sine', 'sfx', 1120, 0.06, 0.42);
    this.vibrate([25, 20, 35]);
  }

  public playUunooCall() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((n, idx) => {
      this.playTone(n, 0.16, 'triangle', 'sfx', undefined, idx * 0.065, 0.56);
      this.playTone(n * 1.5, 0.14, 'sine', 'sfx', undefined, idx * 0.065 + 0.01, 0.28);
    });
    this.playTone(1046.5, 0.4, 'sawtooth', 'sfx', 1174.66, 0.24, 0.36);
    this.playTone(1318.5, 0.42, 'triangle', 'sfx', undefined, 0.26, 0.48);
    this.speakCallout('Uno!', 1.25, 1.15);
    this.vibrate([40, 25, 60]);
  }

  public playCatchPenalty() {
    this.playTone(260, 0.18, 'sawtooth', 'sfx', 175, 0, 0.52);
    this.playTone(185, 0.28, 'sawtooth', 'sfx', 105, 0.15, 0.52);
    this.speakCallout('Caught! Plus Two!', 1.0, 1.15);
    this.vibrate([50, 30, 50]);
  }

  public playCoinReward() {
    this.playTone(987.77, 0.1, 'triangle', 'notification', undefined, 0, 0.48);
    this.playTone(1318.51, 0.26, 'sine', 'notification', undefined, 0.08, 0.5);
    this.vibrate([15, 20, 25]);
  }

  public playMatchFound() {
    this.playTone(440, 0.14, 'triangle', 'notification', undefined, 0, 0.42);
    this.playTone(554.37, 0.14, 'triangle', 'notification', undefined, 0.09, 0.42);
    this.playTone(659.25, 0.26, 'triangle', 'notification', undefined, 0.18, 0.48);
    this.vibrate([20, 30, 40]);
  }

  public playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.28, 'triangle', 'notification', undefined, idx * 0.09, 0.5);
    });
    this.speakCallout('Victory!', 1.2, 1.05);
    this.vibrate([40, 30, 40, 30, 80]);
  }

  public playDefeat() {
    this.playTone(392, 0.22, 'triangle', 'notification', 349.23, 0, 0.42);
    this.playTone(329.63, 0.36, 'sine', 'notification', 261.63, 0.18, 0.42);
  }

  public startAmbient() {
    this.ambientActive = true;
    if (typeof window === 'undefined') return;
    if (this.ambientInterval !== null) return;

    const progression = [
      { bass: 130.81, chord: [261.63, 329.63, 392.0, 493.88], arp: [523.25, 659.25, 783.99, 659.25] },
      { bass: 110.0, chord: [220.0, 261.63, 329.63, 392.0], arp: [440.0, 523.25, 659.25, 523.25] },
      { bass: 87.31, chord: [174.61, 220.0, 261.63, 329.63], arp: [523.25, 440.0, 659.25, 523.25] },
      { bass: 98.0, chord: [196.0, 246.94, 293.66, 329.63], arp: [587.33, 493.88, 659.25, 783.99] },
    ];

    const playBar = () => {
      if (this.settings.muted || !this.settings.musicEnabled || this.settings.musicVolume <= 0.01) {
        return;
      }
      const bar = progression[this.musicStep % progression.length];

      this.playTone(bar.bass, 0.85, 'triangle', 'music', undefined, 0, 0.26);
      this.playTone(bar.bass, 0.75, 'triangle', 'music', undefined, 1.0, 0.22);
      bar.chord.forEach((freq) => this.playTone(freq, 1.85, 'sine', 'music', undefined, 0, 0.14));
      bar.arp.forEach((freq, i) => {
        this.playTone(freq, 0.28, 'triangle', 'music', undefined, i * 0.5, 0.18);
        this.playNoiseBurst(0.025, i * 0.5 + 0.25, 5500, 0.08, 'music');
      });

      this.musicStep++;
    };

    playBar();
    this.ambientInterval = window.setInterval(playBar, 2000);
  }

  public stopAmbient() {
    this.ambientActive = false;
    if (this.ambientInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.ambientInterval);
      this.ambientInterval = null;
    }
  }
}

export const soundEngine = new UunooSoundEngine();
