// Foley. Kenney CC0 clips through Howler; cork, candle and the cellar drone are
// synthesized with WebAudio (no files, no licences). Muted unless the player
// turns the bell on; nothing loads until then.
import { Howl } from 'howler';
import { useStore } from '../state/store';

const CLIPS = ['coin-1', 'coin-2', 'coin-stack', 'lock-tumbler', 'lock-click', 'cask-door', 'cask-burst', 'plank-thud',
  'parchment-flip', 'ledger-open', 'quill', 'dice-throw', 'ui-click', 'ui-select', 'ui-confirm', 'ui-error', 'creak'] as const;
export type Clip = (typeof CLIPS)[number];

const howls = new Map<Clip, Howl>();
const on = () => useStore.getState().sound;

export function play(name: Clip, opts: { rate?: number; volume?: number } = {}) {
  if (!on()) return;
  let h = howls.get(name);
  if (!h) {
    h = new Howl({ src: [`/assets/audio/${name}.ogg`, `/assets/audio/${name}.mp3`], volume: 0.6 });
    howls.set(name, h);
  }
  const id = h.play();
  if (opts.rate) h.rate(opts.rate, id);
  if (opts.volume !== undefined) h.volume(opts.volume, id);
}

/** A rising coin clink: the nth coin in a count plays a little higher. */
export function coinLadder(n: number) {
  play(n % 2 ? 'coin-1' : 'coin-2', { rate: Math.min(1.6, 0.9 + n * 0.035), volume: 0.45 });
}

// --- synthesis ---
let ctx: AudioContext | null = null;
const ac = () => (ctx ??= new AudioContext());

function noise(c: AudioContext, seconds: number) {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  return src;
}

/** Cork pop: a pitched thump that drops an octave, plus a short air burst. */
export function cork() {
  if (!on()) return;
  const c = ac(), t = c.currentTime;
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(620, t);
  o.frequency.exponentialRampToValueAtTime(180, t + 0.09);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + 0.15);
  const n = noise(c, 0.08), f = c.createBiquadFilter(), ng = c.createGain();
  f.type = 'highpass'; f.frequency.value = 2500;
  ng.gain.setValueAtTime(0.18, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  n.connect(f).connect(ng).connect(c.destination);
  n.start(t);
}

/** A match strike: a dry scratch of high noise, then the soft whoomph of the head catching. */
export function strike() {
  if (!on()) return;
  const c = ac(), t = c.currentTime;
  const s = noise(c, 0.16), sf = c.createBiquadFilter(), sg = c.createGain();
  sf.type = 'bandpass'; sf.frequency.value = 3200; sf.Q.value = 0.9;
  sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(0.35, t + 0.02); sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  s.connect(sf).connect(sg).connect(c.destination);
  s.start(t);
  const w = noise(c, 0.7), wf = c.createBiquadFilter(), wg = c.createGain();
  wf.type = 'lowpass'; wf.frequency.setValueAtTime(400, t + 0.12); wf.frequency.exponentialRampToValueAtTime(1600, t + 0.3);
  wg.gain.setValueAtTime(0.0001, t + 0.12); wg.gain.exponentialRampToValueAtTime(0.3, t + 0.22); wg.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  w.connect(wf).connect(wg).connect(c.destination);
  w.start(t + 0.12);
}

/** Candle blow-out: a soft breath of band-passed noise that falls away. */
export function blowOut() {
  if (!on()) return;
  const c = ac(), t = c.currentTime;
  const n = noise(c, 0.6), f = c.createBiquadFilter(), g = c.createGain();
  f.type = 'bandpass'; f.Q.value = 0.7;
  f.frequency.setValueAtTime(1400, t);
  f.frequency.exponentialRampToValueAtTime(500, t + 0.5);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.32, t + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  n.connect(f).connect(g).connect(c.destination);
  n.start(t);
}

let drone: { stop(): void } | null = null;
/** The cellar drone: two detuned low tones and filtered air, breathing slowly. */
export function setDrone(playing: boolean) {
  if (!playing || !on()) { drone?.stop(); drone = null; return; }
  if (drone) return;
  const c = ac(), t = c.currentTime;
  const master = c.createGain();
  master.gain.setValueAtTime(0.0001, t);
  master.gain.exponentialRampToValueAtTime(0.09, t + 3);
  master.connect(c.destination);
  const tones = [55, 55.6, 82.4].map(freq => {
    const o = c.createOscillator();
    o.type = 'sine'; o.frequency.value = freq;
    o.connect(master); o.start();
    return o;
  });
  const air = noise(c, 4); air.loop = true;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
  const ag = c.createGain(); ag.gain.value = 0.25;
  air.connect(lp).connect(ag).connect(master); air.start();
  const lfo = c.createOscillator(), lg = c.createGain();
  lfo.frequency.value = 0.07; lg.gain.value = 0.03;
  lfo.connect(lg).connect(master.gain); lfo.start();
  drone = {
    stop() {
      const now = c.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      setTimeout(() => { [...tones, air, lfo].forEach(n => n.stop()); master.disconnect(); }, 1300);
    },
  };
}

// Follow the bell: turning sound off silences the drone at once.
useStore.subscribe(s => { if (!s.sound) setDrone(false); });
