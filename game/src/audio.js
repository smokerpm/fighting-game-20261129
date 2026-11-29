// Synthesized sound effects, built with the Web Audio API from oscillators
// and filtered noise. No audio files: the game loads nothing over the network.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, gainValue, slideTo) {
    const ac = ensure();
    if (!ac || !master) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  }

  function noise(dur, gainValue, filterFreq) {
    const ac = ensure();
    if (!ac || !master) return;
    const length = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    gain.gain.value = gainValue;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    /** Call on the first user gesture so the context is allowed to start. */
    unlock() {
      ensure();
    },
    hit(heavy) {
      noise(heavy ? 0.16 : 0.09, heavy ? 0.9 : 0.6, heavy ? 900 : 1400);
      tone(heavy ? 120 : 170, heavy ? 0.18 : 0.1, 'sine', 0.9, 55);
    },
    block() {
      tone(620, 0.07, 'square', 0.22, 420);
      noise(0.05, 0.25, 3200);
    },
    jump() {
      noise(0.12, 0.18, 900);
    },
    ko() {
      tone(90, 0.5, 'sine', 1.0, 38);
      noise(0.4, 0.7, 500);
    },
    bell() {
      tone(880, 0.5, 'sine', 0.5);
      tone(1318, 0.7, 'sine', 0.3);
    },
    win() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.22, 'triangle', 0.4), i * 110);
      });
    },
  };
}
