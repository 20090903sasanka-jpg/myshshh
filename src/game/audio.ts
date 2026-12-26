export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private hornActive = false;
  private hornOsc1: OscillatorNode | null = null;
  private hornOsc2: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private footstepTimer = 0;

  private masterVol = 0.75;
  private engineVol = 0.65;
  private sfxVol = 0.75;
  private muted = false;

  public unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);

    this.engineGain = this.ctx.createGain();
    this.engineGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.connect(this.masterGain);

    // Reusable white noise buffer
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Engine synth (dual sawtooth/triangle through warm low-pass filter)
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 180;
    this.engineFilter.Q.value = 3.5;

    const engLevel = this.ctx.createGain();
    engLevel.gain.value = 0;
    this.engineFilter.connect(engLevel);
    engLevel.connect(this.engineGain);
    this.engineSubGain = engLevel;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 55;
    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc1.start();

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 110;
    this.engineOsc2.connect(this.engineFilter);
    this.engineOsc2.start();

    // Tire screech (bandpass filtered noise)
    const screechSrc = this.ctx.createBufferSource();
    screechSrc.buffer = this.noiseBuffer;
    screechSrc.loop = true;

    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1450;
    this.screechFilter.Q.value = 8;

    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;

    screechSrc.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.sfxGain);
    screechSrc.start();

    // Subtle ocean/city ambient breeze
    const ambSrc = this.ctx.createBufferSource();
    ambSrc.buffer = this.noiseBuffer;
    ambSrc.loop = true;

    const ambFilter = this.ctx.createBiquadFilter();
    ambFilter.type = 'lowpass';
    ambFilter.frequency.value = 260;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.03;

    ambSrc.connect(ambFilter);
    ambFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.sfxGain);
    ambSrc.start();

    this.applyVolumes();
  }

  private engineSubGain: GainNode | null = null;

  public setVolumes(master: number, engine: number, sfx: number, muted: boolean) {
    this.masterVol = master;
    this.engineVol = engine;
    this.sfxVol = sfx;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx || !this.masterGain || !this.engineGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.04);
    this.engineGain.gain.setTargetAtTime(this.engineVol, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.04);
  }

  public updateEngine(active: boolean, speedRatio: number, rpmRatio: number, drifting: boolean) {
    if (!this.ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.engineSubGain || !this.screechGain) return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineSubGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const baseFreq = 46 + rpmRatio * 96 + speedRatio * 34;
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(160 + rpmRatio * 520 + speedRatio * 200, now, 0.06);
    this.engineSubGain.gain.setTargetAtTime(0.11 + rpmRatio * 0.08, now, 0.06);

    const screechTarget = drifting && speedRatio > 0.14 ? Math.min(0.12, speedRatio * 0.16) : 0;
    this.screechGain.gain.setTargetAtTime(screechTarget, now, 0.05);
  }

  public updateFootsteps(dt: number, moving: boolean, sprinting: boolean) {
    if (!moving || !this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) {
      this.footstepTimer = 0.08;
      return;
    }
    this.footstepTimer -= dt;
    if (this.footstepTimer <= 0) {
      this.footstepTimer = sprinting ? 0.27 : 0.42;
      this.playFootstep(sprinting);
    }
  }

  private playFootstep(loud: boolean) {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340 + Math.random() * 140;
    filter.Q.value = 2;

    const g = this.ctx.createGain();
    const peak = loud ? 0.09 : 0.055;
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.1);
  }

  public playDoor() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playCrash(intensity = 0.7) {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const clampInt = Math.min(1, Math.max(0.15, intensity));

    // Low thump
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.18);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.28 * clampInt, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);

    // Metallic crunch
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 650;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.18 * clampInt, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    src.connect(f);
    f.connect(ng);
    ng.connect(this.sfxGain);
    src.start(now, Math.random(), 0.22);
  }

  public playPickup() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [587.33, 880, 1174.66];
    freqs.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.14, now + i * 0.055 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.25);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.28);
    });
  }

  public playJump() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.09);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public setHorn(active: boolean) {
    if (!this.ctx || !this.sfxGain) return;
    if (active === this.hornActive) return;
    this.hornActive = active;

    if (active) {
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0.001;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1200;

      this.hornOsc1 = this.ctx.createOscillator();
      this.hornOsc1.type = 'sawtooth';
      this.hornOsc1.frequency.value = 392;

      this.hornOsc2 = this.ctx.createOscillator();
      this.hornOsc2.type = 'sawtooth';
      this.hornOsc2.frequency.value = 493.88;

      this.hornOsc1.connect(filter);
      this.hornOsc2.connect(filter);
      filter.connect(this.hornGain);
      this.hornGain.connect(this.sfxGain);

      this.hornOsc1.start();
      this.hornOsc2.start();
      this.hornGain.gain.setTargetAtTime(0.11, this.ctx.currentTime, 0.02);
    } else {
      const now = this.ctx.currentTime;
      if (this.hornGain) this.hornGain.gain.setTargetAtTime(0.0001, now, 0.025);
      const o1 = this.hornOsc1;
      const o2 = this.hornOsc2;
      window.setTimeout(() => {
        try {
          o1?.stop();
          o2?.stop();
        } catch {
          // already stopped
        }
      }, 90);
      this.hornOsc1 = null;
      this.hornOsc2 = null;
    }
  }

  public dispose() {
    this.setHorn(false);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
