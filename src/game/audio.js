// Library Survivor - Audio Synthesis Engine (Web Audio API)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterVolume = null;
    this.isMuted = false;
    this.volumeVal = 0.3; // Default 30% volume
    this.alarmIntervalId = null;
    this.alarmActive = false;
  }

  init() {
    if (this.ctx) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterVolume = this.ctx.createGain();
      this.masterVolume.gain.setValueAtTime(this.isMuted ? 0 : this.volumeVal, this.ctx.currentTime);
      this.masterVolume.connect(this.ctx.destination);
    } catch (e) {
      console.warn("Web Audio API is not supported in this browser:", e);
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  setVolume(volume) {
    this.init();
    this.volumeVal = volume;
    if (this.masterVolume && !this.isMuted) {
      this.masterVolume.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.05);
    }
  }

  setMute(mute) {
    this.init();
    this.isMuted = mute;
    if (this.masterVolume) {
      this.masterVolume.gain.setTargetAtTime(mute ? 0 : this.volumeVal, this.ctx.currentTime, 0.01);
    }
  }

  // Play a simple frequency sweep (Retro Laser)
  playLaser() {
    this.init();
    this.resume();
    if (!this.ctx || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(800, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1500, this.ctx.currentTime + 0.12);

    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.12);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.12);
  }

  // White noise filtered sweep for Ramona's Sonic SHHH!
  playSonic() {
    this.init();
    this.resume();
    if (!this.ctx || this.isMuted) return;

    const bufferSize = this.ctx.sampleRate * 0.3; // 0.3 seconds duration
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    // Fill buffer with white noise
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1000, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(150, this.ctx.currentTime + 0.3);
    filter.Q.setValueAtTime(3.0, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);

    noiseNode.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterVolume);

    noiseNode.start();
    noiseNode.stop(this.ctx.currentTime + 0.3);
  }

  // Soft thud for book dropping
  playBookDrop() {
    this.init();
    this.resume();
    if (!this.ctx || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  // Double check-in beep (Perfect Intercept or manual return check-in)
  playBookCheckin(isPerfect = false) {
    this.init();
    this.resume();
    if (!this.ctx || this.isMuted) return;

    const playBeep = (freq, delay, duration, vol) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);
      
      gain.gain.setValueAtTime(vol, this.ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + delay + duration);

      osc.connect(gain);
      gain.connect(this.masterVolume);

      osc.start(this.ctx.currentTime + delay);
      osc.stop(this.ctx.currentTime + delay + duration);
    };

    if (isPerfect) {
      // Triumphant perfect beep
      playBeep(660, 0, 0.08, 0.25);
      playBeep(880, 0.08, 0.08, 0.25);
      playBeep(1100, 0.16, 0.15, 0.25);
    } else {
      // Standard return beep
      playBeep(523.25, 0, 0.07, 0.2); // C5
      playBeep(659.25, 0.07, 0.12, 0.2); // E5
    }
  }

  // Classic retro arpeggio for coins
  playCoin() {
    this.init();
    this.resume();
    if (!this.ctx || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "square";
    osc.frequency.setValueAtTime(987.77, this.ctx.currentTime); // B5
    osc.frequency.setValueAtTime(1318.51, this.ctx.currentTime + 0.08); // E6

    gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.15, this.ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.005, this.ctx.currentTime + 0.25);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.25);
  }

  // Triumphant arpeggio for leveling up
  playLevelUp() {
    this.init();
    this.resume();
    if (!this.ctx || this.isMuted) return;

    const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // C major notes
    const noteDuration = 0.08;

    notes.forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + index * noteDuration);

      gain.gain.setValueAtTime(0.2, this.ctx.currentTime + index * noteDuration);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + index * noteDuration + 0.15);

      osc.connect(gain);
      gain.connect(this.masterVolume);

      osc.start(this.ctx.currentTime + index * noteDuration);
      osc.stop(this.ctx.currentTime + index * noteDuration + 0.15);
    });
  }

  // Subdued, sad game-over slide
  playGameOver() {
    this.init();
    this.resume();
    if (!this.ctx || this.isMuted) return;

    // stop any ongoing danger beep
    this.stopDangerAlarm();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(80, this.ctx.currentTime + 1.2);

    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.2);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    osc.start();
    osc.stop(this.ctx.currentTime + 1.2);
  }

  // Triumphant victory fanfare
  playVictory() {
    this.init();
    this.resume();
    if (!this.ctx || this.isMuted) return;

    this.stopDangerAlarm();

    const notes = [
      { f: 523.25, d: 0.15 }, // C5
      { f: 659.25, d: 0.15 }, // E5
      { f: 783.99, d: 0.15 }, // G5
      { f: 1046.50, d: 0.3 }, // C6
      { f: 783.99, d: 0.15 }, // G5
      { f: 1046.50, d: 0.6 }  // C6
    ];

    let timeOffset = 0;
    notes.forEach((note) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(note.f, this.ctx.currentTime + timeOffset);

      gain.gain.setValueAtTime(0.2, this.ctx.currentTime + timeOffset);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + timeOffset + note.d);

      osc.connect(gain);
      gain.connect(this.masterVolume);

      osc.start(this.ctx.currentTime + timeOffset);
      osc.stop(this.ctx.currentTime + timeOffset + note.d);

      timeOffset += note.d * 0.8;
    });
  }

  // Danger alarm when Chaos >= 80%
  startDangerAlarm() {
    this.init();
    this.resume();
    if (!this.ctx || this.alarmActive) return;

    this.alarmActive = true;
    this.alarmIntervalId = setInterval(() => {
      if (this.isMuted || !this.ctx) return;
      
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(350, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(450, this.ctx.currentTime + 0.15);

      gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

      osc.connect(gain);
      gain.connect(this.masterVolume);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.15);
    }, 600);
  }

  stopDangerAlarm() {
    if (this.alarmIntervalId) {
      clearInterval(this.alarmIntervalId);
      this.alarmIntervalId = null;
    }
    this.alarmActive = false;
  }
}

export const audio = new SoundEngine();
export default audio;
