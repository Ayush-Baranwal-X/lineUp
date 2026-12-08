const MUTE_KEY = 'lineup_sfx_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    this.muted = localStorage.getItem(MUTE_KEY) === 'true';
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    localStorage.setItem(MUTE_KEY, String(val));
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playPop(): void {
    this.tone(520, 0.07, 'triangle', 0.06);
  }

  public playTurnStart(): void {
    this.tone(440, 0.12, 'triangle', 0.07, 0);
    this.tone(554.37, 0.14, 'triangle', 0.07, 0.09);
    this.tone(659.25, 0.18, 'triangle', 0.08, 0.18);
  }

  public playGuessCorrect(): void {
    this.tone(587.33, 0.11, 'sine', 0.09, 0);
    this.tone(783.99, 0.12, 'sine', 0.09, 0.08);
    this.tone(1046.5, 0.22, 'sine', 0.1, 0.16);
  }

  public playCloseGuess(): void {
    this.tone(392, 0.09, 'triangle', 0.06, 0);
    this.tone(440, 0.11, 'triangle', 0.06, 0.08);
  }

  public playTick(): void {
    this.tone(880, 0.04, 'square', 0.025);
  }

  public playTurnEnd(): void {
    this.tone(523.25, 0.14, 'triangle', 0.07, 0);
    this.tone(392, 0.2, 'triangle', 0.07, 0.12);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.22, 'triangle', 0.09, idx * 0.1);
    });
  }
}

export const sfx = new SoundEngine();
