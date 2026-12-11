import * as THREE from 'three';
import { Engine, setSize } from './engine.js';
import { makeAtlas } from './tex.js';
import { setAtlas } from './props.js';
import { sVoid, sHelipad, sEscalator, sTram, sTemple, sRunway, sWhite } from './scenes2.js';

export const FPS = 30, DURATION = 35;
const W = 720, H = 1280; setSize(W, H);
export const TIMELINE = [
  { id: 'void', t0: 0, t1: 4.0, make: sVoid },
  { id: 'helipad', t0: 4.0, t1: 7.6, make: sHelipad },
  { id: 'escalator', t0: 7.6, t1: 13.1, make: sEscalator },
  { id: 'tram', t0: 13.1, t1: 20.1, make: sTram },
  { id: 'temple', t0: 20.1, t1: 27.3, make: sTemple },
  { id: 'runway', t0: 27.3, t1: 30.5, make: sRunway },
  { id: 'white', t0: 30.5, t1: 35.0, make: sWhite },
];
// [mode, half-width]: 0 crossfade · 2 whip pan · 6 light leak · 7 vertical fall smear · 8 green glow wipe
const TRANS = { helipad: [0, 0.12], escalator: [7, 0.22], tram: [8, 0.28], temple: [2, 0.18], runway: [0, 0.07], white: [6, 0.32] };
export const LINES = [[0.3, 3.8], [4.1, 5.0], [5.0, 7.6], [10.9, 13.1], [14.0, 16.6], [16.6, 20.1], [20.8, 24.4], [24.5, 27.3], [28.0, 30.4], [30.4, 34.4]];
function punchAt(t) { let p = 0; for (const [s] of LINES) { const d = t - s; if (d >= 0 && d < 0.8) p = Math.max(p, 0.04 * Math.exp(-d * 7)); } return p; }

const canvas = document.getElementById('c'); canvas.width = W; canvas.height = H;
await document.fonts.load('16px "Unifont-JP"');
const eng = new Engine(canvas);
const { tex: atlas, canvas: atlasCanvas } = makeAtlas(); setAtlas(atlasCanvas);
const ctx = { atlas, u: { uTime: { value: 0 }, uWind: { value: 0 } } };
const cache = {};
function get(i) { const e = TIMELINE[i]; if (!cache[e.id]) cache[e.id] = e.make(ctx); return cache[e.id]; }
function drop(keep) { for (const id in cache) if (!keep.includes(id)) { cache[id].scene.traverse((o) => o.geometry?.dispose?.()); delete cache[id]; } }
function shotAt(i, t) { const e = TIMELINE[i]; const sc = get(i); const post = sc.update(t - e.t0); sc.camera.aspect = W / H; sc.camera.updateProjectionMatrix(); return { scene: sc.scene, camera: sc.camera, post, t }; }
function subframe(t) {
  let i = TIMELINE.findIndex((e) => t >= e.t0 && t < e.t1); if (i < 0) i = TIMELINE.length - 1;
  const e = TIMELINE[i]; const punch = punchAt(t); const tr = (j) => TRANS[TIMELINE[j].id] || [0, 0.2];
  if (i > 0) { const [mode, hw] = tr(i); if (t < e.t0 + hw) { const k = (t - (e.t0 - hw)) / (2 * hw); return { a: shotAt(i - 1, t), b: shotAt(i, t), k, mode, punch }; } }
  if (i < TIMELINE.length - 1) { const [mode, hw] = tr(i + 1); if (t > e.t1 - hw) { const k = (t - (e.t1 - hw)) / (2 * hw); return { a: shotAt(i, t), b: shotAt(i + 1, t), k, mode, punch }; } }
  return { a: shotAt(i, t), punch };
}
const needed = (t) => TIMELINE.filter((e) => t > e.t0 - 0.45 && t < e.t1 + 0.45).map((e) => e.id);
window.renderAt = (frame, nSub = 2) => {
  const t = frame / FPS; drop(needed(t));
  const near = TIMELINE.some((e) => Math.abs(t - e.t0) < 0.15 && e.t0 > 0);
  const n = near ? Math.max(nSub, 4) : nSub; const shutter = 0.5 / FPS; const subs = [];
  for (let s = 0; s < n; s++) subs.push(subframe(t + (n > 1 ? (s / (n - 1) - 0.5) * shutter : 0)));
  eng.renderFrame(subs); return true;
};
window.grab = () => canvas.toDataURL('image/png');
window.ready = true;
