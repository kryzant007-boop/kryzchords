import * as THREE from 'three';
import { Engine } from './engine.js';
import { makeAtlas } from './tex.js';
import { setAtlas } from './props.js';
import { sceneGarden, sceneHarbor, sceneStreet, sceneShatter, sceneVoid, girl, boy } from './scenes.js';
import { pose, paintGirl, paintBoy } from './character.js';

export const FPS = 30, DURATION = 35;
export const TIMELINE = [
  { id: 'garden', t0: 0, t1: 4.0, make: (c) => sceneGarden(c) },
  { id: 'harborDusk', t0: 4.0, t1: 7.0, make: (c) => sceneHarbor(c, 'dusk') },
  { id: 'neon', t0: 7.0, t1: 13.0, make: (c) => sceneStreet(c, 'wind') },
  { id: 'harborNight', t0: 13.0, t1: 20.0, make: (c) => sceneHarbor(c, 'night') },
  { id: 'rain', t0: 20.0, t1: 27.0, make: (c) => sceneStreet(c, 'rain') },
  { id: 'shatter', t0: 27.0, t1: 30.5, make: (c) => sceneShatter(c) },
  { id: 'void', t0: 30.5, t1: 35.0, make: (c) => sceneVoid(c) },
];
const TW = 0.2; // half-width of the fly-through crossfade

const canvas = document.getElementById('c');
await document.fonts.load('16px "Unifont-JP"');
const eng = new Engine(canvas);
const { tex: atlas, canvas: atlasCanvas } = makeAtlas(); setAtlas(atlasCanvas);
const ctx = { atlas, u: { uTime: { value: 0 }, uWind: { value: 0 } } };
const cache = {};
function get(i) { const e = TIMELINE[i]; if (!cache[e.id]) cache[e.id] = e.make(ctx); return cache[e.id]; }
function drop(keep) { for (const id in cache) if (!keep.includes(id)) { cache[id].scene.traverse((o) => { o.geometry?.dispose?.(); }); delete cache[id]; } }

function shotAt(i, t) { const e = TIMELINE[i]; const sc = get(i); const post = sc.update(t - e.t0); return { scene: sc.scene, camera: sc.camera, post, t }; }

function subframe(t) {
  let i = TIMELINE.findIndex((e) => t >= e.t0 && t < e.t1); if (i < 0) i = TIMELINE.length - 1;
  const e = TIMELINE[i];
  if (i > 0 && t < e.t0 + TW) { const k = (t - (e.t0 - TW)) / (2 * TW); return { a: shotAt(i - 1, t), b: shotAt(i, t), k: k * k * (3 - 2 * k) }; }
  if (i < TIMELINE.length - 1 && t > e.t1 - TW) { const k = (t - (e.t1 - TW)) / (2 * TW); return { a: shotAt(i, t), b: shotAt(i + 1, t), k: k * k * (3 - 2 * k) }; }
  return { a: shotAt(i, t) };
}
function needed(t) { return TIMELINE.filter((e) => t > e.t0 - TW - 0.1 && t < e.t1 + TW + 0.1).map((e) => e.id); }

window.renderAt = (frame, nSub = 2) => {
  const t = frame / FPS; drop(needed(t));
  const near = TIMELINE.some((e) => Math.abs(t - e.t0) < TW + 0.05 && e.t0 > 0);
  const n = near ? Math.max(nSub, 4) : nSub; const shutter = 0.5 / FPS; const subs = [];
  for (let s = 0; s < n; s++) subs.push(subframe(t + (n > 1 ? (s / (n - 1) - 0.5) * shutter : 0)));
  eng.renderFrame(subs); return true;
};
window.grab = () => canvas.toDataURL('image/png');

// character showcase for sample frames
window.renderCharacters = (variant = 0) => {
  const S = new THREE.Scene(); S.userData.clear = '#e9e2d8'; const g = girl(), b = boy(); S.add(g, b);
  g.position.set(-0.7, 0, 0); b.position.set(0.7, 0, 0); g.rotation.y = variant === 1 ? PI : 0.25; b.rotation.y = variant === 1 ? Math.PI : -0.25;
  if (variant === 2) { g.rotation.y = -Math.PI / 2 + 0.3; b.rotation.y = Math.PI / 2 - 0.3; }
  pose(g, {}); pose(b, {});
  const sunL = new THREE.DirectionalLight('#fff1e0', 2.6); sunL.position.set(3, 6, 5); sunL.castShadow = true; S.add(sunL);
  S.add(new THREE.HemisphereLight('#ffffff', '#b8a890', 1.3));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.25 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; S.add(fl);
  const C = new THREE.PerspectiveCamera(30, 1, 0.1, 100); C.position.set(0, 1.3, 5.6); C.lookAt(0, 1.0, 0);
  eng.renderFrame([{ a: { scene: S, camera: C, post: { focus: 5.6, aperture: 0.0, bloom: 0.2, bloomThreshold: 0.95, grain: 0.02, vig: 0.25, exposure: 1.0, lift: [0, 0, 0], gain: [1, 1, 1], sat: 1, contrast: 1.0, ca: 0 }, t: 0 } }]);
  return true;
};
const PI = Math.PI;
window.skins = () => [paintGirl().toDataURL(), paintBoy().toDataURL()];
window.ready = true;
