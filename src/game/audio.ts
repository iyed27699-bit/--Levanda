import { WeaponId } from './types';

export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private musicVolume = 0.45;
  private sfxVolume = 0.75;

  private menuMusicTimer: number | null = null;
  private menuStep = 0;
  private isMenuMusicPlaying = false;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyVolumes();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolumes();
  }

  public setVolumes(music: number, sfx: number): void {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.42, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.72, now, 0.04);
  }

  public startMenuMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.isMenuMusicPlaying) return;
    this.isMenuMusicPlaying = true;
    this.menuStep = 0;

    // Dark cinematic post-apocalyptic bass + minor pulse (D minor)
    const bassNotes = [73.42, 73.42, 65.41, 58.27, 73.42, 73.42, 87.31, 65.41];
    const arpNotes = [293.66, 349.23, 440.0, 329.63, 293.66, 261.63, 220.0, 261.63];

    const playStep = () => {
      if (!this.isMenuMusicPlaying || !this.ctx || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const idx = this.menuStep % bassNotes.length;

      // Deep cinematic sub/saw bass pad
      const bassOsc = this.ctx.createOscillator();
      const bassFilter = this.ctx.createBiquadFilter();
      const bassEnv = this.ctx.createGain();
      bassOsc.type = 'sawtooth';
      bassOsc.frequency.setValueAtTime(bassNotes[idx], now);
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(220, now);
      bassFilter.frequency.exponentialRampToValueAtTime(95, now + 0.72);
      bassEnv.gain.setValueAtTime(0.001, now);
      bassEnv.gain.linearRampToValueAtTime(0.32, now + 0.06);
      bassEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      bassOsc.connect(bassFilter);
      bassFilter.connect(bassEnv);
      bassEnv.connect(this.musicGain);
      bassOsc.start(now);
      bassOsc.stop(now + 0.8);

      // Haunting filtered synth pluck every second beat
      if (this.menuStep % 2 === 0) {
        const arpOsc = this.ctx.createOscillator();
        const arpFilter = this.ctx.createBiquadFilter();
        const arpEnv = this.ctx.createGain();
        arpOsc.type = 'triangle';
        arpOsc.frequency.setValueAtTime(arpNotes[(this.menuStep / 2) % arpNotes.length], now);
        arpFilter.type = 'bandpass';
        arpFilter.frequency.setValueAtTime(750, now);
        arpFilter.Q.value = 3;
        arpEnv.gain.setValueAtTime(0.001, now);
        arpEnv.gain.linearRampToValueAtTime(0.16, now + 0.03);
        arpEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        arpOsc.connect(arpFilter);
        arpFilter.connect(arpEnv);
        arpEnv.connect(this.musicGain);
        arpOsc.start(now);
        arpOsc.stop(now + 0.68);
      }

      // Subtle dark industrial pulse thump
      if (this.menuStep % 4 === 0) {
        const kickOsc = this.ctx.createOscillator();
        const kickEnv = this.ctx.createGain();
        kickOsc.type = 'sine';
        kickOsc.frequency.setValueAtTime(98, now);
        kickOsc.frequency.exponentialRampToValueAtTime(34, now + 0.24);
        kickEnv.gain.setValueAtTime(0.28, now);
        kickEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        kickOsc.connect(kickEnv);
        kickEnv.connect(this.musicGain);
        kickOsc.start(now);
        kickOsc.stop(now + 0.3);
      }

      this.menuStep++;
    };

    playStep();
    this.menuMusicTimer = window.setInterval(playStep, 460);
  }

  public stopMenuMusic(): void {
    this.isMenuMusicPlaying = false;
    if (this.menuMusicTimer !== null) {
      window.clearInterval(this.menuMusicTimer);
      this.menuMusicTimer = null;
    }
  }

  public playUiHover(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.045);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.07);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playWeaponShot(weaponId: WeaponId): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;

    // Noise crack layer
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    const noiseGain = ctx.createGain();

    // Punch body oscillator
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();

    if (weaponId === 'pistol') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600 * pitchJitter, now);
      filter.Q.value = 1.1;
      noiseGain.gain.setValueAtTime(0.32, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.075);
      oscGain.gain.setValueAtTime(0.28, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    } else if (weaponId === 'rifle') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1350 * pitchJitter, now);
      filter.Q.value = 0.9;
      noiseGain.gain.setValueAtTime(0.42, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.09);
      oscGain.gain.setValueAtTime(0.32, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    } else if (weaponId === 'shotgun') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800 * pitchJitter, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.26);
      noiseGain.gain.setValueAtTime(0.65, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(165 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.22);
      oscGain.gain.setValueAtTime(0.55, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    } else {
      // Sniper crack + thunder tail
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(600 * pitchJitter, now);
      noiseGain.gain.setValueAtTime(0.62, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
      oscGain.gain.setValueAtTime(0.5, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    }

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.sfxGain);
    osc.connect(oscGain);
    oscGain.connect(this.sfxGain);

    noise.start(now);
    noise.stop(now + 0.38);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playReload(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const clicks = [0, 0.22, 0.55];
    const freqs = [480, 320, 740];
    clicks.forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freqs[i], now + offset);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.6, now + offset + 0.05);
      g.gain.setValueAtTime(0.14, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.065);
    });
  }

  public playExplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(980, now);
    lp.frequency.exponentialRampToValueAtTime(90, now + 0.85);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.85, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    noise.connect(lp);
    lp.connect(ng);
    ng.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.95);

    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.65);
    sg.gain.setValueAtTime(0.8, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.75);
  }

  public playZombieHit(isHeadshot: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (isHeadshot) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1250, now);
      osc.frequency.exponentialRampToValueAtTime(1750, now + 0.09);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210 + Math.random() * 40, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.06);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    }
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playPlayerHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.2);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playDodgeRoll(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.exponentialRampToValueAtTime(920, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.24);
  }

  public playHeal(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      g.gain.setValueAtTime(0.18, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.24);
    });
  }

  public playAirdropSiren(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.linearRampToValueAtTime(760, now + 0.45);
    osc.frequency.linearRampToValueAtTime(460, now + 0.9);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.98);
  }

  public playWaveVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const chord = [293.66, 369.99, 440.0, 587.33];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.62);
    });
  }

  public playGameOver(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = [293.66, 261.63, 220.0, 146.83];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      const t = now + i * 0.16;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public updateVehicleEngine(active: boolean, speedRatio: number): void {
    if (!active) {
      this.stopVehicleEngine();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.engineOsc) {
      this.engineOsc = ctx.createOscillator();
      this.engineSubOsc = ctx.createOscillator();
      this.engineGain = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;

      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'triangle';
      this.engineGain.gain.value = 0.01;

      this.engineOsc.connect(lp);
      this.engineSubOsc.connect(lp);
      lp.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);

      this.engineOsc.start();
      this.engineSubOsc.start();
    }
    const now = ctx.currentTime;
    const clamped = Math.max(0, Math.min(1.4, speedRatio));
    const baseFreq = 46 + clamped * 68;
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineSubOsc?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.06);
    this.engineGain?.gain.setTargetAtTime(0.11 + clamped * 0.14, now, 0.08);
  }

  public stopVehicleEngine(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.engineOsc?.disconnect();
      this.engineSubOsc?.disconnect();
      this.engineGain?.disconnect();
    } catch {
      // ignore if already stopped
    }
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineGain = null;
  }

  public dispose(): void {
    this.stopMenuMusic();
    this.stopVehicleEngine();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
