import { Engine, setSize } from './engine.js';
import { makeAtlas } from './tex.js';
import { setAtlas } from './props.js';
import { kWall, k1, k2, k3, k4, k5, k6, k7, k8, k9 } from './scenes4.js';

export const FPS = 30, DURATION = 41.5;
const W = 720, H = 1280; setSize(W, H);
// scene windows follow the user's line timings (each scene covers its line + the gap before the next)
export const TIMELINE = [
  { id: 'w0', t0: 0, t1: 1.35, make: (c) => kWall(c, false) }, { id: 'k1', t0: 1.35, t1: 5.15, make: k1 }, { id: 'k2', t0: 5.15, t1: 10.02, make: k2 },
  { id: 'k3', t0: 10.02, t1: 14.52, make: k3 }, { id: 'k4', t0: 14.52, t1: 19.22, make: k4 }, { id: 'k5', t0: 19.22, t1: 24.27, make: k5 },
  { id: 'k6', t0: 24.27, t1: 29.46, make: k6 }, { id: 'k7', t0: 29.46, t1: 33.64, make: k7 }, { id: 'k8', t0: 33.64, t1: 38.57, make: k8 },
  { id: 'k9', t0: 38.57, t1: 40.6, make: k9 }, { id: 'w1', t0: 40.6, t1: 41.5, make: (c) => kWall(c, true) },
];
// transition INTO each scene: [mode, half-width]. 0 crossfade · 1 pixel mosaic · 3 flash punch · 6 light leak. k9 = hard cut, datamoshed afterwards
const TRANS = { k1: [0, 0.22], k2: [1, 0.2], k3: [0, 0.25], k4: [0, 0.16], k5: [6, 0.3], k6: [0, 0.25], k7: [3, 0.2], k8: [0, 0.25], k9: [0, 0.0001], w1: [0, 0.2] };
// the user's line start times: a small camera "pop" when each line appears
export const LINES = [0.0, 5.47, 10.20, 14.78, 19.40, 24.46, 29.60, 33.72, 39.05];
function punchAt(t) { let p = 0; for (const s of LINES) { const d = t - s; if (d >= 0 && d < 0.8) p = Math.max(p, 0.035 * Math.exp(-d * 7)); } return p; }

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
  const near = TIMELINE.some((e) => Math.abs(t - e.t0) < 0.15 && e.t0 > 0 && e.id !== 'k9');
  const n = near ? Math.max(nSub, 4) : nSub; const shutter = 0.5 / FPS; const subs = [];
  for (let s = 0; s < n; s++) { const ts = t + (n > 1 ? (s / (n - 1) - 0.5) * shutter : 0); subs.push(subframe(Math.abs(ts - 38.57) < 0.02 ? t : ts)); }
  eng.renderFrame(subs); return true;
};
window.grab = () => canvas.toDataURL('image/png');
window.ready = true;
