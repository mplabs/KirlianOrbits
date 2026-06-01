/**
 * Minimal Web Audio synth for the spike.
 *
 * The full port will grow this into a proper polyphonic voice; here it just
 * needs to make an audible, pitched blip so we can confirm Python is reaching
 * the Web Audio API through the bridge.
 */
export class Synth {
  private ctx: AudioContext;
  private master: GainNode;

  constructor() {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.18;
    this.master.connect(this.ctx.destination);
  }

  /** Browsers start the AudioContext suspended until a user gesture. */
  resume(): void {
    if (this.ctx.state !== "running") {
      void this.ctx.resume();
    }
  }

  get state(): AudioContextState {
    return this.ctx.state;
  }

  noteOn(midi: number, velocity = 100, _channel = 0, gateSec = 0.3): void {
    const now = this.ctx.currentTime;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const peak = Math.max(0.02, Math.min(1, velocity / 127));

    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(peak, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + gateSec);

    osc.connect(env).connect(this.master);
    osc.start(now);
    osc.stop(now + gateSec + 0.05);
  }
}
