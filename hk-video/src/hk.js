// Hong Kong Island skyline as seen from the Tsim Sha Tsui waterfront (looking south across Victoria Harbour).
// Blocky interpretations of the landmark silhouettes: IFC, Bank of China Tower, Central Plaza, Jardine House,
// Cheung Kong Center, HSBC building, Hopewell Centre, Convention Centre, Observation Wheel, Victoria Peak + Mid-Levels.
import * as THREE from 'three';
import { rng } from './tex.js';
import { cbox } from './props.js';

function tex(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}
// facade generator. style: floors | pin | x | round | grid | gold
function facade(seed, w, h, style, { facade = '#3a3f48', dark = '#1a2029', lit = 0.6, warm = 0.7, mode }) {
  let r = rng(seed); const pw = Math.max(8, Math.round(w * 3)), ph = Math.max(8, Math.round(h * 3));
  const dusk = mode === 'dusk'; const warmC = () => ['#ffd690', '#ffcb78', '#ffe3a8'][(r() * 3) | 0]; const coolC = () => ['#d8ecff', '#bfe0ff', '#eaf4ff'][(r() * 3) | 0];
  const paint = (g, emis) => {
    r = rng(seed);
    g.fillStyle = emis ? '#000' : facade; g.fillRect(0, 0, pw, ph);
    if (style === 'floors' || style === 'gold' || style === 'grid') {
      for (let y = 1; y < ph - 1; y += 3) {
        const on = r() < lit * 1.2; const c = style === 'gold' ? '#ffcf6a' : (r() < warm ? warmC() : coolC());
        for (let x = 1; x < pw - 1; x += (style === 'grid' ? 3 : 2)) { const l = on ? r() < 0.88 : r() < lit * 0.12; g.fillStyle = l ? c : (emis ? '#000' : (dusk ? '#5c6470' : dark)); g.fillRect(x, y, style === 'grid' ? 2 : 2, style === 'gold' ? 1 : 2); }
      }
      if (style === 'gold') { g.fillStyle = emis ? '#ffbf50' : '#d8a050'; for (let y = 0; y < ph; y += 3) g.fillRect(0, y, pw, 1); }
    } else if (style === 'pin') { // IFC: vertical pinstripes
      for (let x = 1; x < pw; x += 2) { g.fillStyle = emis ? (r() < lit + 0.2 ? '#cfe4ff' : '#4a5a70') : (dusk ? '#8a96a6' : '#596a80'); g.fillRect(x, 0, 1, ph); }
      for (let y = 0; y < ph; y += 3) { g.fillStyle = emis ? '#000' : facade; g.fillRect(0, y, pw, 1); }
    } else if (style === 'x') { // Bank of China: big X braces per section
      g.fillStyle = emis ? '#000' : '#26364a'; g.fillRect(0, 0, pw, ph);
      if (!emis || mode === 'night') {
        g.fillStyle = emis ? '#e8f2ff' : '#d8dee6'; const sec = pw;
        for (let s = 0; s * sec < ph; s++) for (let i = 0; i < sec; i++) { g.fillRect(i, s * sec + i, 1, 1); g.fillRect(pw - 1 - i, s * sec + i, 1, 1); }
        g.fillRect(0, 0, 1, ph); g.fillRect(pw - 1, 0, 1, ph);
      }
      if (emis) for (let y = 2; y < ph; y += 3) for (let x = 2; x < pw - 2; x += 3) if (r() < lit * 0.5) { g.fillStyle = coolC(); g.fillRect(x, y, 1, 1); }
    } else if (style === 'round') { // Jardine House: round porthole windows
      for (let y = 1; y < ph - 1; y += 3) for (let x = 1; x < pw - 1; x += 3) { const l = r() < lit; g.fillStyle = l ? warmC() : (emis ? '#000' : (dusk ? '#7a7e86' : '#20262e')); g.fillRect(x, y, 2, 2); if (!emis) { g.fillStyle = facade; g.fillRect(x, y, 1, 1); } }
    }
  };
  return { map: tex(pw, ph, (g) => paint(g, false)), em: tex(pw, ph, (g) => paint(g, true)) };
}
function box(w, h, d, mats) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats); return m; }

export function makeHKIsland(mode) {
  const night = mode === 'night'; const G = new THREE.Group(); const r = rng(night ? 808 : 707);
  const lights = []; // {x, set(k)}
  const roofM = new THREE.MeshStandardMaterial({ color: night ? '#1c2026' : '#6c6a6e', roughness: 0.9 });
  function tower(x, z, w, h, style, opts = {}) {
    const { map, em } = facade((x * 31 + z * 7) | 0, w, h, style, { mode, lit: night ? 0.62 : 0.2, ...opts });
    const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: night ? 2.1 : 1.0, roughness: 0.6 });
    const m = box(w, h, opts.d || w, [mat, mat, roofM, roofM, mat, mat]); m.position.set(x, (opts.y0 || 0) + h / 2, z); G.add(m);
    lights.push({ x, set: (k) => (mat.emissiveIntensity = (night ? 2.1 : 1.0) * k) }); return m;
  }
  // ---- Victoria Peak ridge + slopes (stepped voxels) ----
  const ridge = (x) => 150 + 120 * Math.exp(-(((x - 70) / 170) ** 2)) + 40 * Math.exp(-(((x + 260) / 120) ** 2)) + 14 * Math.sin(x / 37) + 9 * Math.sin(x / 13.7);
  const slope = (x, z) => { const t = THREE.MathUtils.clamp((-z - 500) / 360, 0, 1); return ridge(x) * Math.pow(t, 0.8); };
  const cell = 12; const mx = [], mz = [];
  for (let x = -600; x <= 600; x += cell) for (let z = -500; z >= -880; z -= cell) { mx.push(x); mz.push(z); }
  const mountMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(cell, 1, cell), mountMat, mx.length); const o = new THREE.Object3D(); const col = new THREE.Color();
  for (let i = 0; i < mx.length; i++) {
    const h = Math.max(1, Math.round(slope(mx[i], mz[i]) / 4) * 4); o.position.set(mx[i], h / 2 - 2, mz[i]); o.scale.set(1, h, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    const n = r(); if (night) col.setRGB(0.025 + n * 0.012, 0.035 + n * 0.015, 0.04 + n * 0.012); else col.set(n < 0.5 ? '#5d6b55' : n < 0.8 ? '#667560' : '#525f4c');
    im.setColorAt(i, col);
  }
  G.add(im);
  // Mid-Levels residential towers climbing the slope + scattered lights on the hill
  for (let i = 0; i < 70; i++) {
    const x = -260 + r() * 520, z = -505 - r() * 150; const base = slope(x, z) - 2;
    tower(x, z, 5 + r() * 3, 28 + r() * 30, 'floors', { y0: base, facade: night ? '#2c3038' : '#b8b4aa', warm: 0.85 });
  }
  if (night) {
    const n = 500; const dots = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 1.4) }), n);
    for (let i = 0; i < n; i++) { const x = -500 + r() * 1000, z = -520 - r() * 300; o.position.set(x, slope(x, z) + 1, z); o.scale.setScalar(1); o.updateMatrix(); dots.setMatrixAt(i, o.matrix); }
    G.add(dots); lights.push({ x: 999, set: (k) => (dots.visible = k > 0.5) });
  }
  // ---- generic waterfront & mid towers (Central / Admiralty / Wan Chai / Causeway Bay / Sheung Wan) ----
  const facs = night ? ['#2f3440', '#3a3f48', '#262b33', '#3d4a55'] : ['#8f97a3', '#a7a9a8', '#7b8694', '#b3aea4', '#8a9aa6'];
  for (let i = 0; i < 110; i++) {
    const x = -320 + r() * 640; const cluster = Math.exp(-(((x - 40) / 150) ** 2)); const z = -425 - r() * 75;
    if (Math.abs(x - 95) < 9 || Math.abs(x - 55) < 9 || Math.abs(x + 45) < 8) continue;
    tower(x, z, 7 + r() * 9, 16 + r() * 20 + cluster * (10 + r() * 40), r() < 0.2 ? 'grid' : 'floors', { facade: facs[(r() * facs.length) | 0] });
  }
  // ---- landmarks ----
  const gl = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
  // IFC (tallest, tapered with crown fins) — right of center
  { const x = 95, z = -455; const segs = [[15, 0, 72], [13.5, 72, 96], [12, 96, 108], [10.5, 108, 116], [9, 116, 121]];
    segs.forEach(([w, a, b], i) => tower(x, z, w, b - a, 'pin', { y0: a, facade: night ? '#3c4a5c' : '#8ea0b4' }));
    for (const [dx, dz] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]]) { const f = cbox(1.2, 9, 1.2, night ? '#dfefff' : '#c8d2dc', night ? { emissive: 2.2 } : {}); f.position.set(x + dx, 125.5, z + dz); G.add(f); lights.push({ x, set: (k) => (f.visible = k > 0.5) }); }
    if (night) { const edge = cbox(15.4, 72, 15.4, '#6fb8ff', { emissive: 0.0 }); edge.visible = false; G.add(edge); } }
  // Bank of China Tower — angular, X-braced, two masts
  { const x = 55, z = -470; [[16, 0, 52], [12, 52, 78], [9, 78, 96], [6, 96, 106]].forEach(([w, a, b], i) => tower(x + (i > 1 ? 2 : 0), z, w, b - a, 'x', { y0: a }));
    const roofTri = new THREE.Mesh(new THREE.ConeGeometry(4.6, 8, 4, 1), new THREE.MeshStandardMaterial({ color: night ? '#30425a' : '#5a6a80', roughness: 0.4, metalness: 0.4 })); roofTri.rotation.y = PI4; roofTri.position.set(x + 2, 110, z); G.add(roofTri);
    for (const dx of [-1.6, 1.8]) { const m = cbox(0.6, 18, 0.6, night ? '#ffffff' : '#d0d0d0', night ? { emissive: 1.8 } : {}); m.position.set(x + 2 + dx, 115, z); G.add(m); lights.push({ x, set: (k) => (m.visible = k > 0.5) }); } }
  // Cheung Kong Center (dark glass box) and HSBC building (grey grid) beside BOC
  tower(72, -462, 11, 84, 'grid', { facade: night ? '#1c2430' : '#4a5664', warm: 0.1 });
  tower(36, -455, 13, 54, 'grid', { facade: night ? '#3a3e44' : '#9a9ea4' });
  // Jardine House (porthole windows) on the waterfront
  tower(108, -432, 11, 52, 'round', { facade: night ? '#c9c6bd' : '#e6e2d8', lit: night ? 0.55 : 0.12 });
  // Central Plaza (gold bands + pyramid top + mast) — left of center
  { const x = -45, z = -468; tower(x, z, 13, 96, 'gold', { facade: night ? '#3a3326' : '#a8987a' });
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(8.5, 13, 4, 1), night ? gl('#ffc860', 2.2) : new THREE.MeshStandardMaterial({ color: '#c8b07a' })); pyr.rotation.y = PI4; pyr.position.set(x, 102.5, z); G.add(pyr);
    const mast = cbox(0.7, 16, 0.7, night ? '#ffe0a0' : '#c0b090', night ? { emissive: 2 } : {}); mast.position.set(x, 117, z); G.add(mast);
    lights.push({ x, set: (k) => { pyr.visible = k > 0.5; mast.visible = k > 0.5; } }); }
  // Hopewell Centre (cylinder)
  { const x = -92, z = -485; const { map, em } = facade(77, 30, 66, 'floors', { mode, lit: night ? 0.6 : 0.2, facade: night ? '#353a42' : '#a8aaa8' });
    const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: night ? 2.1 : 1, roughness: 0.6 });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 66, 16), [mat, roofM, roofM]); cyl.position.set(x, 33, z); G.add(cyl); lights.push({ x, set: (k) => (mat.emissiveIntensity = (night ? 2.1 : 1) * k) }); }
  // Convention Centre (low, curved wing roof on the water)
  { const x = -30, z = -418; const base = box(70, 7, 26, new THREE.MeshStandardMaterial({ color: night ? '#2a3240' : '#b8bcc0', roughness: 0.5 })); base.position.set(x, 3.5, z); G.add(base);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 74, 16, 1, false, -0.9, 1.8), new THREE.MeshStandardMaterial({ color: night ? '#3a4658' : '#d4d8dc', roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide }));
    roof.rotation.z = PI2; roof.position.set(x, -8, z); G.add(roof);
    const glass = cbox(70, 5, 0.5, night ? '#ffe2a8' : '#7a8a9a', night ? { emissive: 1.6 } : {}); glass.position.set(x, 3.5, z + 13.1); G.add(glass); lights.push({ x, set: (k) => (glass.visible = k > 0.5) }); }
  // Hong Kong Observation Wheel near the Central piers
  { const wg = new THREE.Group(); wg.position.set(75, 14.5, -420); G.add(wg); const R = 12; const rim = new THREE.Group(); wg.add(rim);
    const rimM = night ? gl('#ffffff', 2.2) : new THREE.MeshStandardMaterial({ color: '#e8e8e8' });
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.2, 0.5), rimM); b.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); b.rotation.z = a; rim.add(b);
      if (i % 3 === 0) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.15, R, 0.15), rimM); s.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0); s.rotation.z = a + PI2; rim.add(s); const gd = cbox(1.1, 1.1, 1.1, night ? '#bfe6ff' : '#f0f0f0', night ? { emissive: 1.6 } : {}); gd.position.set(Math.cos(a) * (R + 1), Math.sin(a) * (R + 1), 0); rim.add(gd); } }
    const leg = (dx) => { const l = cbox(0.6, 16, 0.6, '#bbbbbb'); l.position.set(dx, -7, 0); l.rotation.z = dx > 0 ? 0.2 : -0.2; wg.add(l); }; leg(-3); leg(3);
    G.userData.wheel = rim; lights.push({ x: 75, set: (k) => (rim.visible = k > 0.5 || !night) }); }
  // Symphony of Lights: rooftop beams + LED edge lines (night only)
  const beams = [];
  if (night) {
    for (const [x, y, z, c] of [[95, 128, -455, '#5cff8a'], [55, 118, -470, '#5ab8ff'], [-45, 112, -468, '#ff5cd6'], [72, 86, -462, '#5cff8a'], [-92, 67, -485, '#5ab8ff'], [20, 70, -470, '#ff5cd6']]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 500, 6, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.7), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
      b.geometry.translate(0, 250, 0); b.position.set(x, y, z); G.add(b); beams.push(b); b.userData.ph = r() * 6;
    }
    lights.push({ x: 1000, set: (k) => beams.forEach((b) => (b.visible = k > 0.5)) });
    // coloured LED outlines on a few towers
    for (const [x, z, w, h, c] of [[-120, -440, 12, 48, '#a05cff'], [140, -446, 10, 56, '#5ab8ff'], [-10, -450, 11, 60, '#ff5cd6'], [180, -470, 12, 44, '#5cffd0']]) {
      tower(x, z, w, h, 'floors', { facade: '#262b33' });
      for (const [dx, dz] of [[-w / 2, w / 2], [w / 2, w / 2]]) { const e = cbox(0.4, h, 0.4, c, { emissive: 2.4 }); e.position.set(x + dx, h / 2, z + dz); G.add(e); lights.push({ x, set: (k) => (e.visible = k > 0.5) }); }
    }
  }
  G.userData.update = (T) => { if (G.userData.wheel) G.userData.wheel.rotation.z = T * 0.05; beams.forEach((b) => { b.rotation.z = Math.sin(T * 0.5 + b.userData.ph) * 0.35; b.rotation.x = Math.cos(T * 0.4 + b.userData.ph) * 0.2 - 0.1; }); };
  G.userData.lights = lights; return G;
}
const PI4 = Math.PI / 4, PI2 = Math.PI / 2;

// Star Ferry: green hull, white upper deck, faces +x
export function makeStarFerry(night) {
  const g = new THREE.Group();
  const hull = cbox(16, 1.6, 5, '#2e6b3e'); hull.position.y = 0.6; g.add(hull);
  const deck1 = cbox(13, 1.6, 4.4, '#f0f0ea'); deck1.position.y = 2.2; g.add(deck1);
  const deck2 = cbox(11, 1.4, 4.2, '#2e6b3e'); deck2.position.y = 3.7; g.add(deck2);
  const roof = cbox(11.4, 0.3, 4.6, '#f0f0ea'); roof.position.y = 4.55; g.add(roof);
  const funnel = cbox(1, 1.4, 1, '#f0f0ea'); funnel.position.set(0, 5.3, 0); g.add(funnel);
  for (const y of [2.3, 3.75]) for (const s of [-1, 1]) { const w = cbox(11, 0.6, 0.05, night ? '#ffe0a0' : '#304050', night ? { emissive: 2 } : {}); w.position.set(0, y, s * (y < 3 ? 2.23 : 2.13)); g.add(w); }
  return g;
}
