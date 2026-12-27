// Every letter that gets home plays a note, so a program that flows sounds like music.
let ac: AudioContext | null = null, out: GainNode, noise: AudioBuffer, step = 0, lastNote = 0; export let muted = false; let vol = 1; const level = () => muted ? 0 : .5 * vol;
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
export function wake() { if (ac) { ac.resume(); return } ac = new AudioContext(); out = ac.createGain(); out.gain.value = level(); const c = ac.createDynamicsCompressor(), d = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(); d.delayTime.value = .29; fb.gain.value = .38; wet.gain.value = .35; out.connect(c); out.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(c); c.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const a = noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; ambience() }
// The night itself: wind, and a low hum when the furnace is near. Very quiet, and silent while the tab is hidden.
let bed: GainNode, windF: BiquadFilterNode, windG: GainNode, humG: GainNode, now = { storm: 0, furnace: 0 };
function ambience() {
  const a = ac!; bed = a.createGain(); bed.gain.value = 0; bed.connect(out); windF = a.createBiquadFilter(); windF.type = 'lowpass'; windF.frequency.value = 320; windF.Q.value = 1.2; windG = a.createGain(); windG.gain.value = 0; windF.connect(windG); windG.connect(bed); humG = a.createGain(); humG.gain.value = 0; humG.connect(bed);
  for (const r of [1, .83]) { const s = a.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = r; s.connect(windF); s.start() } // two speeds, so the loop is never heard
  for (const [f, depth, to] of [[.07, 110, windF.frequency], [.11, .03, windG.gain]] as [number, number, AudioParam][]) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.value = depth; o.connect(g); g.connect(to); o.start() } // gusts
  for (const [f, v] of [[55, 1], [55.6, .8], [110.3, .35]]) { const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(humG); o.start() }
  const show = () => bed.gain.setTargetAtTime(document.hidden ? 0 : 1, a.currentTime, document.hidden ? .1 : 1.2); document.addEventListener('visibilitychange', show); show(); air(now.storm, now.furnace);
}
/** How hard the wind blows and how close the furnace is, both 0 to 1. The scene calls this a few times a second. */
export function air(storm: number, furnace: number) { now = { storm, furnace }; if (!ac) return; const t = ac.currentTime; windG.gain.setTargetAtTime(.1 + storm * .26, t, .8); windF.frequency.setTargetAtTime(320 + storm * 520, t, .8); humG.gain.setTargetAtTime(furnace * .04, t, .6) }
const turn = () => { if (ac) out.gain.setTargetAtTime(level(), ac.currentTime, .05) };
export function mute(v: boolean) { muted = v; turn() }
/** 0 to 1. */
export function volume(v: number) { vol = v; turn() }
function tone(f: number, dur: number, vol: number, type: OscillatorType = 'triangle', at = 0) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05) }
const hz = (n: number) => 196 * 2 ** (n / 12);
export function home(road: number) { if (!ac) return; const t = ac.currentTime; if (t - lastNote < .07) return; lastNote = t; step = (step + 1 + road % 3) % SCALE.length; tone(hz(SCALE[step]), .7, .12); if (step % 4 === 0) tone(hz(SCALE[step] - 12), 1.1, .07, 'sine') }
export function bad() { if (!ac || ac.currentTime - lastNote < .12) return; lastNote = ac.currentTime; tone(92, .35, .14, 'sawtooth') }
export function thunder() { if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(60, t + 1.6); g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.9); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 2) }
export function wave() { [0, 7, 12].forEach((n, i) => tone(hz(n), 1.2, .13, 'triangle', i * .11)) }
export function win() { [0, 3, 7, 12, 15, 19, 24].forEach((n, i) => tone(hz(n), 1.9, .15, 'triangle', i * .13)); [-12, -5].forEach(n => tone(hz(n), 3.5, .12, 'sine', .2)) }
export function fail() { [7, 3, 0, -5].forEach((n, i) => tone(hz(n), .9, .1, 'sine', i * .2)) }
let lastLink = 0, lastDark = 0, lastHeat = 0, warm = 0;
/** A letter goes from village to village: a small high pluck. */
export function link(n: number) { if (!ac || ac.currentTime - lastLink < .11) return; lastLink = ac.currentTime; tone(hz(SCALE[n % SCALE.length] + 12), .28, .035, 'sine') }
/** A village goes out: two soft falling notes. */
export function dark() { if (!ac || ac.currentTime - lastDark < .3) return; lastDark = ac.currentTime; tone(hz(-5), .5, .09, 'sine'); tone(hz(-12), .9, .09, 'sine', .14) }
/** The furnace takes a breath when it gets hotter. */
export function heat(n: number) { const up = n - warm; if (up < 0) warm = n; if (!ac || up < .06 || ac.currentTime - lastHeat < .7) return; warm = n; const t = lastHeat = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(140, t); f.frequency.linearRampToValueAtTime(300 + n * 260, t + .3); f.frequency.linearRampToValueAtTime(90, t + 1.1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.1 + n * .12, t + .3); g.gain.exponentialRampToValueAtTime(.0001, t + 1.2); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + 1.3) }
