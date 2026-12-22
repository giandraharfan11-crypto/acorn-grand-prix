// audio.js — procedural WebAudio: a cheerful marimba-and-bass race loop,
// engine hum that follows speed, and one-shot effects. No audio files.

export class RaceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.step = 0;
    this.nextNoteAt = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 6;
    this.master.connect(compressor);
    compressor.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'square';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();
    this.nextNoteAt = this.ctx.currentTime + 0.1;
    return true;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  setEngine(speedRatio, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 165;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing && !this.muted ? 0.055 + speedRatio * 0.05 : 0, t, 0.1);
  }

  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = 0, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.15, filterFreq = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  // Named one-shots the game calls.
  sfx(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'count': this.tone(440, 0.16, 'square', 0.16); break;
      case 'go': this.tone(880, 0.42, 'square', 0.2); this.tone(1320, 0.42, 'sine', 0.14, 0, 0.02); break;
      case 'pickup': this.tone(660, 0.1, 'sine', 0.2); this.tone(990, 0.14, 'sine', 0.2, 0, 0.08); break;
      case 'roulette': this.tone(520 + Math.random() * 500, 0.05, 'square', 0.07); break;
      case 'itemReady': [784, 988, 1175].forEach((f, i) => this.tone(f, 0.13, 'triangle', 0.2, 0, i * 0.07)); break;
      case 'boost': this.noise(0.5, 0.2, 900); this.tone(300, 0.5, 'sawtooth', 0.1, 900); break;
      case 'driftBoost': this.noise(0.35, 0.16, 1400); this.tone(500, 0.35, 'sawtooth', 0.08, 1100); break;
      case 'fire': this.tone(900, 0.22, 'sine', 0.18, 240); break;
      case 'drop': this.tone(300, 0.25, 'sine', 0.16, 140); this.noise(0.18, 0.08, 2400); break;
      case 'shield': this.tone(1046, 0.3, 'sine', 0.16); this.tone(1568, 0.3, 'sine', 0.1, 0, 0.05); break;
      case 'hit': this.noise(0.3, 0.25, 500); this.tone(220, 0.35, 'square', 0.16, 90); break;
      case 'spin': this.tone(700, 0.7, 'sine', 0.16, 180); break;
      case 'bump': this.noise(0.14, 0.18, 350); this.tone(150, 0.14, 'square', 0.12, 80); break;
      case 'pad': this.tone(587, 0.2, 'triangle', 0.18, 1175); break;
      case 'lap': [659, 880].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.2, 0, i * 0.1)); break;
      case 'finalLap': [659, 784, 988, 1319].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.2, 0, i * 0.09)); break;
      case 'fanfare':
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.22, 0, i * 0.16));
        this.noise(0.8, 0.05, 3000, 0.2);
        break;
      case 'click': this.tone(740, 0.07, 'triangle', 0.16); break;
      default: break;
    }
  }

  // A bouncy 16-step loop in C major: marimba melody, walking bass, hats.
  updateMusic(racing) {
    if (!this.ctx || this.muted || !racing) return;
    const stepDur = 60 / 132 / 2; // 132 bpm eighth notes
    while (this.nextNoteAt < this.ctx.currentTime + 0.18) {
      const delay = Math.max(0, this.nextNoteAt - this.ctx.currentTime);
      const s = this.step % 32;
      const melody = [
        523, 0, 659, 784, 0, 659, 784, 0, 880, 0, 784, 659, 587, 0, 523, 0,
        523, 0, 659, 784, 0, 880, 1047, 0, 988, 880, 784, 659, 587, 659, 523, 0,
      ];
      const bassLine = [131, 0, 196, 0, 165, 0, 196, 0, 175, 0, 262, 0, 147, 0, 196, 0,
        131, 0, 196, 0, 165, 0, 196, 0, 147, 0, 196, 0, 131, 0, 98, 0];
      if (melody[s]) this.tone(melody[s], 0.22, 'triangle', 0.13, 0, delay);
      if (bassLine[s]) this.tone(bassLine[s], 0.24, 'sine', 0.2, 0, delay);
      if (s % 2 === 0) this.noise(0.04, 0.03, 6000, delay);
      if (s % 8 === 4) this.noise(0.09, 0.06, 1800, delay);
      this.step++;
      this.nextNoteAt += stepDur;
    }
  }
}
