// The tavern score, composed in code with WebAudio: no files, fully original.
// Three layers crossfade by scene: the cellar (plucked strings over a low
// drone, in D dorian), the workbench (a clock tick, a muted thump, a tense
// pad), and a short brass-and-strings sting for a heist. It ducks under the
// Barkeep's lines and the sting. Loaded only once the player turns sound on.
export type Scene = 'cellar' | 'bench' | 'off';

let ctx: AudioContext | null = null;
let master: GainNode, cellar: GainNode, bench: GainNode, echo: DelayNode;
let scene: Scene = 'off';
let timer = 0, nextPluck = 0, nextTick = 0, beat = 0, step = 0;
const LEVEL = 0.32;

// D dorian, two octaves of the lower register: the plucked melody wanders these.
const SCALE = [146.8, 164.8, 174.6, 196, 220, 246.9, 261.6, 293.7, 329.6, 349.2, 392];

function init() {
  if (ctx) return ctx;
  ctx = new AudioContext();
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  cellar = ctx.createGain(); cellar.gain.value = 0; cellar.connect(master);
  bench = ctx.createGain(); bench.gain.value = 0; bench.connect(master);
  // a dark room echo for the plucks
  echo = ctx.createDelay(1); echo.delayTime.value = 0.37;
  const fb = ctx.createGain(); fb.gain.value = 0.32;
  const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 1800;
  echo.connect(tone).connect(fb).connect(echo); tone.connect(cellar);
  drone(ctx);
  pad(ctx);
  timer = window.setInterval(schedule, 120);
  return ctx;
}

/** The cellar's floor: a low D and A, slowly breathing. */
function drone(c: AudioContext) {
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
  const g = c.createGain(); g.gain.value = 0.16;
  lp.connect(g).connect(cellar);
  for (const f of [73.4, 73.9, 110]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start();
  }
  const lfo = c.createOscillator(), lg = c.createGain();
  lfo.frequency.value = 0.06; lg.gain.value = 0.06; lfo.connect(lg).connect(g.gain); lfo.start();
}

/** The workbench's unease: a low A with a slow tremolo, a semitone rubbing against it. */
function pad(c: AudioContext) {
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
  const g = c.createGain(); g.gain.value = 0.07;
  lp.connect(g).connect(bench);
  for (const f of [110, 116.5]) {
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(lp); o.start();
  }
  const lfo = c.createOscillator(), lg = c.createGain();
  lfo.frequency.value = 3.2; lg.gain.value = 0.03; lfo.connect(lg).connect(g.gain); lfo.start();
}

/** A plucked string: a bright attack that dulls and dies, sent into the echo. */
function pluck(c: AudioContext, f: number, t: number, vel: number) {
  const o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.value = f; o2.type = 'triangle'; o2.frequency.value = f * 2.003;
  lp.type = 'lowpass'; lp.Q.value = 2;
  lp.frequency.setValueAtTime(f * 8, t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + 0.5);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22 * vel, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(cellar); g.connect(echo);
  o.start(t); o2.start(t); o.stop(t + 1.7); o2.stop(t + 1.7);
}

function click(c: AudioContext, t: number, accent: boolean) {
  const len = Math.ceil(c.sampleRate * 0.03), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
  const s = c.createBufferSource(), hp = c.createBiquadFilter(), g = c.createGain();
  s.buffer = buf; hp.type = 'bandpass'; hp.frequency.value = accent ? 2600 : 3800; hp.Q.value = 4;
  g.gain.value = accent ? 0.5 : 0.3;
  s.connect(hp).connect(g).connect(bench); s.start(t);
}

function thump(c: AudioContext, t: number) {
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.25);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  o.connect(g).connect(bench); o.start(t); o.stop(t + 0.45);
}

/** Look-ahead scheduler: queues the next notes a little before they are due. */
function schedule() {
  const c = ctx!;
  const until = c.currentTime + 0.4;
  while (nextPluck < until) {
    if (nextPluck < c.currentTime) nextPluck = c.currentTime + 0.05;
    // a slow wandering line: mostly steps, sometimes a leap, rests now and then
    step = Math.max(0, Math.min(SCALE.length - 1, step + [-2, -1, -1, 0, 1, 1, 2, 4][Math.floor(Math.random() * 8)]));
    if (Math.random() > 0.18) pluck(c, SCALE[step], nextPluck, 0.6 + Math.random() * 0.4);
    if (Math.random() > 0.7) pluck(c, SCALE[Math.max(0, step - 4)], nextPluck + 0.01, 0.4);
    nextPluck += [0.9, 0.9, 1.35, 1.8][Math.floor(Math.random() * 4)];
  }
  while (nextTick < until) {
    if (nextTick < c.currentTime) nextTick = c.currentTime + 0.05;
    click(c, nextTick, beat % 4 === 0);
    if (beat % 8 === 0 || beat % 8 === 5) thump(c, nextTick);
    beat++;
    nextTick += 0.5;
  }
}

function fade(g: GainNode, to: number, seconds: number) {
  const t = ctx!.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.linearRampToValueAtTime(to, t + seconds);
}

/** Crossfades to a scene's layer; 'off' fades everything out and stops the clock. */
export function setScene(next: Scene) {
  if (next === scene) return;
  scene = next;
  if (next === 'off') {
    if (!ctx) return;
    fade(master, 0, 0.8);
    window.setTimeout(() => { if (scene === 'off') ctx?.suspend(); }, 900);
    return;
  }
  const c = init();
  c.resume();
  fade(master, LEVEL, 1.5);
  fade(cellar, next === 'cellar' ? 1 : 0, 2.5);
  fade(bench, next === 'bench' ? 1 : 0, 2.5);
}

/** Dips the score for a moment, under a Barkeep line or a sting. */
export function duck(seconds = 1.6, depth = 0.35) {
  if (!ctx || scene === 'off') return;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(master.gain.value, t);
  master.gain.linearRampToValueAtTime(LEVEL * depth, t + 0.15);
  master.gain.setValueAtTime(LEVEL * depth, t + seconds);
  master.gain.linearRampToValueAtTime(LEVEL, t + seconds + 0.8);
}

/** The heist sting: a brass D major swelling under strings, then a held fifth. */
export function sting() {
  if (!ctx || scene === 'off') return;
  const c = ctx, t = c.currentTime + 0.05;
  duck(2.6, 0.15);
  const out = c.createGain(); out.gain.value = 0.55; out.connect(c.destination);
  const hits: [number, number, number][] = [[146.8, 0, 0.5], [185, 0, 0.5], [220, 0, 0.5], [293.7, 0.45, 2.2], [370, 0.45, 2.2], [440, 0.45, 2.2], [587.3, 0.9, 1.8]];
  for (const [f, at, len] of hits) {
    const lp = c.createBiquadFilter(), g = c.createGain();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t + at); lp.frequency.linearRampToValueAtTime(2600, t + at + 0.25);
    g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(0.12, t + at + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
    lp.connect(g).connect(out);
    for (const [type, mult] of [['sawtooth', 1], ['sawtooth', 1.004], ['triangle', 0.5]] as const) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f * mult; o.connect(lp); o.start(t + at); o.stop(t + at + len + 0.05);
    }
  }
}

export function stop() { window.clearInterval(timer); ctx?.close(); ctx = null; scene = 'off'; }
