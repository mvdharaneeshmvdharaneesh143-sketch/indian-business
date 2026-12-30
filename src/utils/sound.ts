// Pure Web Audio API sound effects synthesizer — no external audio files needed!
class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.08, delay = 0): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDiceRoll(): void {
    for (let i = 0; i < 5; i++) {
      this.tone(180 + Math.random() * 220, 0.055, 'triangle', 0.07, i * 0.065);
    }
  }

  playBuy(): void {
    this.tone(523.25, 0.14, 'triangle', 0.09, 0);
    this.tone(659.25, 0.16, 'triangle', 0.09, 0.08);
    this.tone(783.99, 0.24, 'sine', 0.09, 0.16);
  }

  playRent(): void {
    this.tone(330, 0.12, 'sawtooth', 0.05, 0);
    this.tone(247, 0.22, 'triangle', 0.06, 0.09);
  }

  playBuild(): void {
    this.tone(392, 0.09, 'square', 0.04, 0);
    this.tone(523.25, 0.14, 'triangle', 0.08, 0.08);
  }

  playCard(): void {
    this.tone(440, 0.08, 'sine', 0.06, 0);
    this.tone(587.33, 0.14, 'sine', 0.07, 0.07);
  }

  playJail(): void {
    this.tone(160, 0.2, 'sawtooth', 0.07, 0);
    this.tone(120, 0.3, 'sawtooth', 0.07, 0.15);
  }

  playBid(): void {
    this.tone(698.46, 0.09, 'sine', 0.06, 0);
  }

  playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.28, 'triangle', 0.1, i * 0.12));
  }
}

export const sound = new SoundEngine();
