/* Крошечный синтезатор на Web Audio: звуки собираются на лету, без файлов. */

let audio: AudioContext | null = null;
let enabled = true;

export function setSfxEnabled(value: boolean) {
  enabled = value;
}

function ctx(): AudioContext | null {
  if (!enabled || typeof window === "undefined") return null;
  if (audio) {
    if (audio.state === "suspended") void audio.resume().catch(() => {});
    return audio;
  }
  const w = window as typeof window & { webkitAudioContext?: typeof AudioContext };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return null;
  try {
    audio = new Ctor();
  } catch {
    return null;
  }
  return audio;
}

type ToneOpts = { type?: OscillatorType; gain?: number; delay?: number; slideTo?: number };

function tone(freq: number, dur = 0.16, opts: ToneOpts = {}) {
  const c = ctx();
  if (!c) return;
  try {
    const t0 = c.currentTime + (opts.delay ?? 0);
    const osc = c.createOscillator();
    const vol = c.createGain();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.slideTo), t0 + dur);
    vol.gain.setValueAtTime(0.0001, t0);
    vol.gain.exponentialRampToValueAtTime(opts.gain ?? 0.045, t0 + 0.02);
    vol.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(vol).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    /* звук не критичен для игры */
  }
}

function noise(dur = 0.16, gain = 0.04, delay = 0, highpass = 600) {
  const c = ctx();
  if (!c) return;
  try {
    const frames = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, frames, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = highpass;
    const vol = c.createGain();
    vol.gain.value = gain;
    src.connect(filter).connect(vol).connect(c.destination);
    src.start(c.currentTime + delay);
  } catch {
    /* тишина */
  }
}

export const sfx = {
  tap() {
    tone(520, 0.06, { type: "triangle", gain: 0.028 });
  },
  text() {
    tone(660, 0.045, { type: "triangle", gain: 0.02 });
  },
  select() {
    tone(740, 0.08, { type: "triangle", gain: 0.032 });
    tone(988, 0.1, { type: "triangle", gain: 0.024, delay: 0.05 });
  },
  step() {
    noise(0.05, 0.012, 0, 1400);
  },
  hit() {
    noise(0.14, 0.07, 0, 700);
    tone(200, 0.13, { type: "triangle", gain: 0.05, slideTo: 120 });
  },
  crit() {
    noise(0.2, 0.09, 0, 500);
    tone(160, 0.22, { type: "sawtooth", gain: 0.04, slideTo: 80 });
  },
  hurt() {
    tone(300, 0.2, { gain: 0.055, slideTo: 170 });
  },
  heal() {
    [523, 659, 784].forEach((f, i) => tone(f, 0.24, { gain: 0.035, delay: i * 0.07 }));
  },
  pickup() {
    tone(660, 0.1, { gain: 0.04 });
    tone(880, 0.16, { gain: 0.036, delay: 0.08 });
  },
  open() {
    tone(330, 0.14, { type: "triangle", gain: 0.04 });
    tone(494, 0.2, { type: "triangle", gain: 0.04, delay: 0.1 });
  },
  levelUp() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, { gain: 0.045, delay: i * 0.1 }));
  },
  victory() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, { gain: 0.05, delay: i * 0.11 }));
    tone(1318, 0.6, { gain: 0.035, delay: 0.46 });
  },
  defeat() {
    [392, 330, 262].forEach((f, i) => tone(f, 0.4, { gain: 0.045, delay: i * 0.16 }));
  },
  portal() {
    tone(300, 0.3, { gain: 0.04, slideTo: 600 });
    tone(600, 0.3, { gain: 0.035, slideTo: 300, delay: 0.08 });
  },
  denied() {
    tone(220, 0.14, { type: "square", gain: 0.025 });
    tone(180, 0.18, { type: "square", gain: 0.025, delay: 0.12 });
  },
  encounter() {
    tone(440, 0.18, { type: "triangle", gain: 0.05, slideTo: 880 });
    tone(880, 0.3, { type: "triangle", gain: 0.04, delay: 0.1 });
  },
};
