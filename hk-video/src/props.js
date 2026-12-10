// Props: tile-textured boxes, taxi, bus, junk boat, umbrella, neon signs, sign post, skyline towers.
import * as THREE from 'three';
import { TILE, textTexture, rng } from './tex.js';

let ATLAS = null; const tileCache = {};
export function setAtlas(c) { ATLAS = c; }
export function tileTex(name) {
  if (tileCache[name]) return tileCache[name];
  const id = TILE[name]; const c = document.createElement('canvas'); c.width = c.height = 16;
  c.getContext('2d').drawImage(ATLAS, (id % 8) * 16, ((id / 8) | 0) * 16, 16, 16, 0, 0, 16, 16);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return (tileCache[name] = t);
}
export function scaledBox(w, h, d, s = 1) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] * s, uv.getY(i) * dims[f][1] * s); }
  return g;
}
export function tbox(w, h, d, tile, opts = {}) {
  const mat = opts.mat || new THREE.MeshStandardMaterial({ map: tileTex(tile), roughness: opts.rough ?? 0.9, metalness: opts.metal ?? 0, color: opts.color || 0xffffff });
  const m = new THREE.Mesh(scaledBox(w, h, d, opts.s ?? 1), mat); m.castShadow = opts.shadow !== false; m.receiveShadow = true; return m;
}
export function cbox(w, h, d, color, opts = {}) {
  const mat = opts.emissive ? new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(opts.emissive) }) : new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.8, metalness: opts.metal ?? 0 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = opts.shadow !== false && !opts.emissive; m.receiveShadow = true; return m;
}
function canvasTex(w, h, fn, mip = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; t.generateMipmaps = mip; t.anisotropy = mip ? 4 : 1; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------- red HK taxi (的士) — faces -z ----------------
export function makeTaxi() {
  const g = new THREE.Group(); const L = 4.4, Wd = 1.9;
  const side = canvasTex(64, 16, (c) => {
    c.fillStyle = '#b81d22'; c.fillRect(0, 0, 64, 16); c.fillStyle = '#d32a2c'; c.fillRect(0, 0, 64, 5);
    c.fillStyle = '#8c1418'; c.fillRect(0, 14, 64, 2); c.fillRect(20, 2, 1, 12); c.fillRect(38, 2, 1, 12);
    c.fillStyle = '#e8e8e8'; c.font = '8px "Unifont-JP"'; c.textBaseline = 'top'; c.fillText('的士', 23, 5); c.font = '6px monospace'; c.fillText('TAXI', 41, 7);
  });
  const bodyM = new THREE.MeshStandardMaterial({ map: side, roughness: 0.35, metalness: 0.2 });
  const redM = new THREE.MeshStandardMaterial({ color: '#c01f24', roughness: 0.35, metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(Wd, 0.75, L), [bodyM, bodyM, redM, redM, redM, redM]); body.position.y = 0.72; body.castShadow = body.receiveShadow = true; g.add(body);
  const glassM = new THREE.MeshStandardMaterial({ color: '#141a22', roughness: 0.05, metalness: 0.6 });
  const cab = new THREE.Mesh(new THREE.BoxGeometry(Wd - 0.12, 0.62, 2.3), [glassM, glassM, new THREE.MeshStandardMaterial({ color: '#d8d8d8', roughness: 0.4, metalness: 0.4 }), redM, glassM, glassM]);
  cab.position.set(0, 1.4, 0.25); cab.castShadow = true; g.add(cab);
  const pillar = (z) => { const p = cbox(Wd - 0.1, 0.62, 0.12, '#c01f24'); p.position.set(0, 1.4, z); g.add(p); }; pillar(-0.88); pillar(0.25); pillar(1.38);
  const roofSign = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.35), [new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.05, 1.0) }), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.05, 1.0) }), new THREE.MeshBasicMaterial({ color: '#ddd' }), new THREE.MeshBasicMaterial({ color: '#ddd' }),
    new THREE.MeshBasicMaterial({ map: textTexture('的士', { color: '#c01f24', bg: '#f2f0ea', px: 12 }).tex, color: new THREE.Color(1.1, 1.1, 1.1) }), new THREE.MeshBasicMaterial({ map: textTexture('的士', { color: '#c01f24', bg: '#f2f0ea', px: 12 }).tex, color: new THREE.Color(1.1, 1.1, 1.1) })]);
  roofSign.position.set(0, 1.83, 0.3); g.add(roofSign);
  const head = (x) => { const h = cbox(0.38, 0.16, 0.05, '#fff4d8', { emissive: 2.2 }); h.position.set(x, 0.82, -L / 2 - 0.01); g.add(h); }; head(-0.65); head(0.65);
  const tail = (x) => { const h = cbox(0.32, 0.18, 0.05, '#ff1a1a', { emissive: 2.6 }); h.position.set(x, 0.84, L / 2 + 0.01); g.add(h); }; tail(-0.7); tail(0.7);
  const plate = cbox(0.6, 0.16, 0.03, '#f2e24a'); plate.position.set(0, 0.55, L / 2 + 0.02); g.add(plate);
  const plateF = cbox(0.6, 0.16, 0.03, '#f4f4f4'); plateF.position.set(0, 0.55, -L / 2 - 0.02); g.add(plateF);
  const bump = cbox(Wd + 0.04, 0.16, 0.1, '#9a9a9a', { metal: 0.6, rough: 0.3 }); bump.position.set(0, 0.45, -L / 2 - 0.04); g.add(bump); const b2 = bump.clone(); b2.position.z = L / 2 + 0.04; g.add(b2);
  const wheels = [];
  for (const [x, z] of [[-0.86, -1.35], [0.86, -1.35], [-0.86, 1.35], [0.86, 1.35]]) { const w = cbox(0.3, 0.62, 0.62, '#161616'); w.position.set(x, 0.31, z); g.add(w); const hub = cbox(0.32, 0.26, 0.26, '#9a9a9a', { metal: .7 }); hub.position.copy(w.position); g.add(hub); wheels.push(w); }
  const door = new THREE.Group(); const dm = cbox(0.06, 0.62, 1.0, '#141a22'); dm.position.set(0, 0, -0.5); door.add(dm); const dl = cbox(0.07, 0.7, 1.0, '#b81d22'); dl.position.set(0, -0.62, -0.5); door.add(dl);
  door.position.set(-Wd / 2 - 0.03, 1.4, 0.75); door.visible = false; g.add(door); g.userData.door = door;
  g.userData.lights = { head: true };
  return g;
}

// ---------------- double-decker bus — faces -z ----------------
export function makeBus(seed = 1) {
  const g = new THREE.Group(); const r = rng(seed); const L = 11, Wd = 2.5;
  const side = canvasTex(110, 42, (c) => {
    c.fillStyle = '#efe6cc'; c.fillRect(0, 0, 110, 42); c.fillStyle = '#c3272b'; c.fillRect(0, 18, 110, 3); c.fillRect(0, 38, 110, 4);
    for (const y0 of [4, 23]) for (let x = 6; x < 104; x += 10) { c.fillStyle = r() < .7 ? '#ffd890' : '#2a3038'; c.fillRect(x, y0, 8, 9); }
    c.fillStyle = '#2a3038'; c.fillRect(2, 24, 3, 13);
  });
  const lit = canvasTex(110, 42, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 110, 42); const rr = rng(seed); for (const y0 of [4, 23]) for (let x = 6; x < 104; x += 10) { c.fillStyle = rr() < .7 ? '#ffd890' : '#000'; c.fillRect(x, y0, 8, 9); } });
  const sm = new THREE.MeshStandardMaterial({ map: side, emissiveMap: lit, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 1.6, roughness: 0.5 });
  const cm = new THREE.MeshStandardMaterial({ color: '#efe6cc', roughness: 0.5 });
  const front = canvasTex(25, 42, (c) => { c.fillStyle = '#efe6cc'; c.fillRect(0, 0, 25, 42); c.fillStyle = '#20262e'; c.fillRect(2, 4, 21, 10); c.fillRect(2, 22, 21, 12); c.fillStyle = '#ff9a2a'; c.fillRect(4, 1, 17, 3); c.fillStyle = '#c3272b'; c.fillRect(0, 38, 25, 4); });
  const fm = new THREE.MeshStandardMaterial({ map: front, roughness: 0.4 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(Wd, 4.2, L), [sm, sm, cm, cm, cm, fm]); b.position.y = 2.45; b.castShadow = b.receiveShadow = true; g.add(b);
  for (const [x, z] of [[-1.1, -3.5], [1.1, -3.5], [-1.1, 3.6], [1.1, 3.6]]) { const w = cbox(0.35, 0.8, 0.8, '#151515'); w.position.set(x, 0.4, z); g.add(w); }
  const hl = (x) => { const h = cbox(0.3, 0.2, 0.05, '#fff4d8', { emissive: 4 }); h.position.set(x, 0.75, -L / 2 - 0.02); g.add(h); }; hl(-0.9); hl(0.9);
  return g;
}

// ---------------- junk boat with red battened sails ----------------
export function makeJunk(seed = 2) {
  const g = new THREE.Group(); const r = rng(seed);
  const hull = tbox(2.2, 1.0, 7, 'dark_planks'); hull.position.y = 0.3; g.add(hull);
  const stern = tbox(2.2, 1.2, 1.6, 'dark_planks'); stern.position.set(0, 1.2, 2.6); g.add(stern);
  const bow = tbox(1.6, 0.6, 1.2, 'dark_planks'); bow.position.set(0, 1.0, -3.2); g.add(bow);
  const sailTex = tileTex('sail');
  const sails = [[0, -1.6, 5.5, 3.2], [0, 0.6, 7.0, 4.0], [0, 2.4, 4.5, 2.6]];
  for (const [x, z, h, w] of sails) {
    const mast = cbox(0.12, h + 1, 0.12, '#3a2a1a'); mast.position.set(x, 0.8 + (h + 1) / 2, z); g.add(mast);
    const sm = new THREE.MeshStandardMaterial({ map: sailTex, color: '#ffffff', side: THREE.DoubleSide, roughness: 0.9, emissive: new THREE.Color('#5a1810'), emissiveIntensity: 0.25 });
    const geo = new THREE.PlaneGeometry(w, h, 1, 1); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    // fan shape: top wider aft
    const p = geo.attributes.position; p.setX(0, p.getX(0) - w * 0.25); p.setX(1, p.getX(1) + w * 0.15);
    const s = new THREE.Mesh(geo, sm); s.rotation.y = Math.PI / 2 + 0.25; s.position.set(x + 0.2, 1.6 + h / 2, z + 0.4); s.castShadow = true; g.add(s);
  }
  const lampp = cbox(0.25, 0.3, 0.25, '#ffcf7a', { emissive: 3 }); lampp.position.set(0, 2.0, 2.6); g.add(lampp);
  return g;
}

// ---------------- red umbrella (pixel canopy) ----------------
export function makeUmbrella() {
  const g = new THREE.Group(); const c = new THREE.Group(); g.add(c);
  const red = new THREE.MeshStandardMaterial({ color: '#c8262b', roughness: 0.55, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: '#8e171c', roughness: 0.6 });
  const tiers = [[1.6, 0.0, red], [1.3, 0.12, red], [0.95, 0.24, dark], [0.55, 0.34, red]];
  for (const [w, y, m] of tiers) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, w), m); b.position.y = y; b.castShadow = true; c.add(b); }
  const tip = cbox(0.08, 0.2, 0.08, '#333'); tip.position.y = 0.5; c.add(tip);
  const stick = cbox(0.05, 1.05, 0.05, '#2a2a2a'); stick.position.y = -0.5; c.add(stick);
  const hook = cbox(0.06, 0.06, 0.16, '#3a2216'); hook.position.set(0, -1.02, 0.06); c.add(hook);
  c.position.y = 1.0; return g;
}

// ---------------- neon sign (box + glowing text faces) ----------------
export function neonSign(text, color, { vertical = true, px = 16, scale = 1 / 16 * 1.4, frame = '#1a1a1f' } = {}) {
  const tt = textTexture(text, { vertical, color, bg: '#0b0b10', px, border: color, pad: 4 });
  const w = tt.w * scale, h = tt.h * scale; const g = new THREE.Group();
  const bm = new THREE.MeshStandardMaterial({ color: frame, roughness: 0.6, metalness: 0.4 });
  const glow = new THREE.MeshBasicMaterial({ map: tt.tex, color: new THREE.Color(3.2, 3.2, 3.2) });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, w), [bm, bm, bm, bm, bm, bm]); g.add(box); box.castShadow = true;
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow); f1.rotation.y = Math.PI / 2; f1.position.x = 0.115; g.add(f1);
  const f2 = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow); f2.rotation.y = -Math.PI / 2; f2.position.x = -0.115; g.add(f2);
  g.userData.size = [w, h]; g.userData.glow = glow; return g;
}
// flat wall sign facing +z
export function wallSign(text, color, { px = 16, scale = 0.09, vertical = false, bg = '#0b0b10', glow = 3 } = {}) {
  const tt = textTexture(text, { vertical, color, bg, px, border: color, pad: 3 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(tt.w * scale, tt.h * scale), new THREE.MeshBasicMaterial({ map: tt.tex, color: new THREE.Color(glow, glow, glow), transparent: !bg, alphaTest: bg ? 0 : 0.5 }));
  m.userData.size = [tt.w * scale, tt.h * scale]; return m;
}

// ---------------- Minecraft-style standing sign ----------------
export function signPost(text) {
  const g = new THREE.Group(); const px = 1 / 16;
  const post = tbox(2 * px, 14 * px, 2 * px, 'oak_planks', { s: 1 }); post.position.y = 7 * px; g.add(post);
  const tt = textTexture(text, { color: '#2a1d10', px: 16, pad: 4, w: 64, h: 32 });
  const face = new THREE.MeshStandardMaterial({ map: tt.tex, transparent: true, alphaTest: 0.5 });
  const board = tbox(24 * px, 12 * px, 2 * px, 'oak_planks', { s: 1 }); board.position.y = 14 * px + 6 * px; g.add(board);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(22 * px, 11 * px), face); f.position.set(0, 20 * px, px + 0.002); g.add(f);
  return g;
}

// ---------------- skyline towers (box + pixel window texture) ----------------
export function makeTower(seed, w, h, { litFrac = 0.5, facade = '#3a3f48', warm = 0.7, mode = 'night' } = {}) {
  const r = rng(seed); const cols = Math.max(2, Math.round(w / 1.4)), floors = Math.max(3, Math.round(h / 2.2));
  const cw = cols * 4, ch = floors * 4; const cells = [];
  for (let y = 0; y < floors; y++) { const floorLit = r() < litFrac * 1.25; const fc = r() < warm ? ['#ffd690', '#ffcb78', '#ffe3a8'][(r() * 3) | 0] : ['#d8ecff', '#bfe0ff'][(r() * 2) | 0];
    for (let x = 0; x < cols; x++) cells.push(floorLit && r() < 0.85 ? fc : (r() < litFrac * 0.15 ? fc : null)); }
  const stripe = r() < 0.3;
  const map = canvasTex(cw, ch, (c) => { c.fillStyle = facade; c.fillRect(0, 0, cw, ch); cells.forEach((col, i) => { const x = i % cols, y = (i / cols) | 0; c.fillStyle = col || (mode === 'dusk' ? '#59606b' : '#1a2029'); c.fillRect(x * 4, y * 4 + 1, 4, 2); }); }, true);
  const em = canvasTex(cw, ch, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, cw, ch); cells.forEach((col, i) => { if (!col) return; const x = i % cols, y = (i / cols) | 0; c.fillStyle = col; c.fillRect(x * 4, y * 4 + 1, 4, 2); }); }, true);
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 2.2, roughness: 0.7 });
  const roof = new THREE.MeshStandardMaterial({ color: '#2a2e35', roughness: 0.9 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), [mat, mat, roof, roof, mat, mat]); m.position.y = h / 2;
  m.userData.mat = mat; return m;
}

// Hong Kong public light bus (minibus): cream body, red roof band, orange destination board — faces -z
export function makeMinibus(dest = '旺角') {
  const g = new THREE.Group(); const L = 6.2, Wd = 2.0;
  const body = cbox(Wd, 1.2, L, '#efe8d2', { rough: 0.4 }); body.position.y = 1.0; g.add(body);
  const win = cbox(Wd + 0.02, 0.75, L - 1.2, '#1a222c', { rough: 0.1, metal: 0.5 }); win.position.set(0, 1.95, 0.3); g.add(win);
  const lit = cbox(Wd + 0.03, 0.5, L - 1.6, '#ffe0a8', { emissive: 0.9 }); lit.position.set(0, 1.95, 0.4); lit.scale.set(1, 1, 1); g.add(lit);
  const top = cbox(Wd, 0.45, L - 0.3, '#c8262b', { rough: 0.5 }); top.position.set(0, 2.55, 0.1); g.add(top);
  const roof = cbox(Wd - 0.1, 0.12, L - 0.6, '#efe8d2'); roof.position.set(0, 2.84, 0.2); g.add(roof);
  const front = cbox(Wd, 0.9, 0.06, '#1a222c', { rough: 0.1, metal: 0.5 }); front.position.set(0, 1.95, -L / 2 + 0.25); g.add(front);
  const t = textTexture(dest, { color: '#ffb02a', bg: '#140c06', px: 12 });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.3), new THREE.MeshBasicMaterial({ map: t.tex, color: new THREE.Color(2, 2, 2) })); board.rotation.y = Math.PI; board.position.set(0, 2.55, -L / 2 + 0.14); board.rotation.y = 0; board.position.z = -L / 2 + 0.12; board.rotateY(Math.PI); g.add(board);
  for (const [x, z] of [[-0.85, -2], [0.85, -2], [-0.85, 2], [0.85, 2]]) { const w = cbox(0.3, 0.64, 0.64, '#151515'); w.position.set(x, 0.32, z); g.add(w); }
  const hl = (x) => { const h = cbox(0.3, 0.16, 0.05, '#fff4d8', { emissive: 2.2 }); h.position.set(x, 0.8, -L / 2 - 0.02); g.add(h); }; hl(-0.7); hl(0.7);
  const tl = (x) => { const h = cbox(0.25, 0.2, 0.05, '#ff1a1a', { emissive: 2.4 }); h.position.set(x, 0.9, L / 2 + 0.02); g.add(h); }; tl(-0.75); tl(0.75);
  return g;
}
