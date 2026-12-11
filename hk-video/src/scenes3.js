// "Kiss Me" edit (portrait). Nine scenes built from Minecraft block types; each shows its line's key words.
import * as THREE from 'three';
import { World, buildWorld } from './world.js';
import { makeCharacter, pose, paintGirl, paintBoy, paintGirlDress, paintBoyFormal, paintExtra } from './character.js';
import { makeSky, makeClouds, makeWater, clamp, smooth, lerp, ease, camPath, v3 } from './engine.js';
import { rng } from './tex.js';

const PI = Math.PI;
const cam = (fov = 50) => new THREE.PerspectiveCamera(fov, 9 / 16, 0.1, 1500);
const look = (c, p, t, roll = 0) => { c.position.copy(p); c.up.set(0, 1, 0); c.lookAt(t); if (roll) c.rotateZ(roll); };
function sun(S, color, intensity, dir, size = 24) {
  const l = new THREE.DirectionalLight(color, intensity); l.castShadow = true; l.shadow.mapSize.set(2048, 2048);
  const c = l.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 1; c.far = 300; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03; l.shadow.radius = 3;
  l.userData.dir = new THREE.Vector3(...dir).normalize(); S.add(l); S.add(l.target);
  l.userData.follow = (p) => { l.position.copy(p).addScaledVector(l.userData.dir, 120); l.target.position.copy(p); }; return l;
}
const GIRL = () => makeCharacter(paintGirl(), { slim: true, puffy: 1 });
const GIRL_DRESS = () => { const g = makeCharacter(paintGirlDress(), { slim: true, puffy: 1 }); return g; };
const BOY = () => makeCharacter(paintBoy());
const BOY_FORMAL = () => makeCharacter(paintBoyFormal());
function stride(ch, dist, amp, moving, extra = {}) { const stepLen = 4 * 0.75 * Math.sin(Math.max(0.05, amp)); const phase = (dist / stepLen) * PI * 2; pose(ch, { walk: amp * moving, phase, ...extra }); ch.position.y += Math.abs(Math.sin(phase)) * 0.045 * moving; }
// face-to-face pair helper: girl at +x, boy at -x, both facing each other around center c, rotated by ang
function pair(G, Bo, c, ang, gap = 0.42) { const dx = Math.cos(ang) * gap / 2, dz = -Math.sin(ang) * gap / 2;
  G.position.set(c.x + dx, c.y, c.z + dz); Bo.position.set(c.x - dx, c.y, c.z - dz); G.rotation.y = ang - PI / 2; Bo.rotation.y = ang + PI / 2; }
function kissPose(G, Bo, k) { pose(G, { kiss: k, holdHand: true }); pose(Bo, { kiss: k, holdHandR: true }); const R = G.userData.rig, Q = Bo.userData.rig; R.armL.rotation.set(-1.3 * k, 0, -0.5 * k); Q.armR.rotation.set(-1.3 * k, 0, 0.5 * k); R.head.rotation.x = -0.2 * k; Q.head.rotation.x = 0.05 * k; }

// ---------- Minecraft-style particles (billboard pixel sprites) ----------
function spriteTex(rows, pal) { const h = rows.length, w = rows[0].length; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t; }
const HEART = spriteTex([' rr rr ', 'rRRrRRr', 'rRRRRRr', 'rRRRRRr', ' rRRRr ', '  rRr  ', '   r   '], { r: '#a01020', R: '#ff3048' });
const NOTE = spriteTex(['    ww', '   www', '   w w', '   w  ', '   w  ', ' www  ', 'wwww  ', ' ww   '], { w: '#ffffff' });
const DOT = spriteTex(['ww', 'ww'], { w: '#ffffff' });
function particles(n, tex, { size = 0.25, glow = 1, alphaTest = 0.5 } = {}) {
  const m = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(glow, glow, glow), transparent: true, alphaTest, depthWrite: false, side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size), m, n); im.frustumCulled = false; const o = new THREE.Object3D(); const col = new THREE.Color();
  for (let i = 0; i < n; i++) im.setColorAt(i, col.setRGB(1, 1, 1));
  im.userData.set = (i, p, s, camQ, c) => { o.position.copy(p); o.quaternion.copy(camQ); o.scale.setScalar(Math.max(0.0001, s)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (c) im.setColorAt(i, c); };
  im.userData.done = () => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; };
  return im;
}
// ---------- builders ----------
function oakTree(w, x, y, z, r, h = 5, leaves = 'leaves', R = 2.6) {
  for (let i = 0; i < h; i++) w.set(x, y + i, z, 'oak_log');
  for (let dy = -2; dy <= 2; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const d = Math.hypot(dx, dy * 1.3, dz); if (d < R + (r() - 0.5) * 0.6 && !w.get(x + dx, y + h + dy, z + dz)) w.set(x + dx, y + h + dy, z + dz, leaves); }
}
function meadow(w, r, x0, x1, z0, z1, { flowers = 0.12, grass = 0.35, y = 0 } = {}) {
  const fl = ['rose', 'cornflower', 'daisy', 'allium', 'flower_pink', 'flower_yellow'];
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { w.set(x, y, z, 'grass'); const v = r(); if (v < grass) w.set(x, y + 1, z, 'tall_grass'); else if (v < grass + flowers) w.set(x, y + 1, z, fl[(r() * fl.length) | 0]); }
}
function moonMesh(size = 40) { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); const r = rng(4);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const e = x < 2 || y < 2 || x > 13 || y > 13; if (e) continue; g.fillStyle = r() < 0.18 ? '#c8ccd8' : '#f4f6ff'; g.fillRect(x, y, 1, 1); }
  [[5, 5], [9, 8], [6, 10], [10, 4]].forEach(([x, y]) => { g.fillStyle = '#b4b8c8'; g.fillRect(x, y, 2, 2); });
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(2.2, 2.2, 2.4), transparent: true, fog: false, depthWrite: false })); m.renderOrder = -5; return m; }
const POST = (lt) => lt; // local time helper

// ============ 1. Barley field kiss (0–5.15) ============
export function k1(ctx) {
  const S = new THREE.Scene(); const r = rng(1); const w = new World(-36, -1, -40, 36, 14, 30);
  for (let z = -40; z < 30; z++) for (let x = -36; x < 36; x++) { const row = ((x % 6) + 6) % 6 === 0; w.set(x, 0, z, Math.abs(x) < 2 && Math.abs(z) < 2 ? 'grass' : row ? 'grass' : 'farmland'); if (!row && !(Math.abs(x) < 2 && Math.abs(z) < 2)) w.set(x, 1, z, 'wheat'); }
  for (let i = 0; i < 14; i++) { const x = ((r() - 0.5) * 60) | 0, z = (-35 + r() * 60) | 0; if (Math.abs(x) < 6 && Math.abs(z) < 6) continue; w.set(x, 1, z, 'hay'); if (r() < 0.5) w.set(x, 2, z, 'hay'); if (r() < 0.4) w.set(x + 1, 1, z, 'hay'); }
  for (let x = -36; x < 36; x++) { w.set(x, 1, 29, 'oak_fence'); w.set(x, 1, -40, 'oak_fence'); }
  w.set(6, 1, -6, 'oak_fence'); w.set(6, 2, -6, 'hay'); w.set(6, 3, -6, 'jack'); // scarecrow
  for (const [x, z] of [[-28, -30], [26, -24], [-20, 22], [30, 18], [-33, 0]]) oakTree(w, x, 1, z, r, 5);
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u }));
  S.add(makeSky({ top: '#7fa2d6', mid: '#f2c690', hor: '#ffb066', sunDir: [0.5, 0.08, -1], sunCol: '#ffd08a', sunSize: 0.04 }));
  S.add(makeClouds({ y: 80, color: '#ffd2a8', emissive: 0.6, seed: 2, thresh: 0.58 }));
  S.fog = new THREE.Fog('#f2c08a', 25, 140); S.userData.clear = '#f2c08a';
  const L = sun(S, '#ffc27a', 3.2, [0.5, 0.16, -1]); S.add(new THREE.HemisphereLight('#ffe0b8', '#6a5030', 0.9));
  const G = GIRL(), Bo = BOY(); S.add(G, Bo); const C = cam(48);
  return { scene: S, camera: C, update(lt) {
    const T = lt; ctx.u.uTime.value = T + 2; ctx.u.uWind.value = 0.6;
    pair(G, Bo, v3(0, 1, 0), 0.35); const k = smooth(2.6, 3.8, T); kissPose(G, Bo, k);
    const d = ease(clamp(T / 4.2)); const dip = smooth(4.55, 5.4, T);
    const p = v3(lerp(0.3, 3.2, d), lerp(34, 1.9, d) - dip * 1.15, lerp(0.6, 4.6, d) - dip * 3);
    const t = v3(0, 1.4 - dip * 0.4, -dip * 4); look(C, p, t, lerp(0.0, 0, d));
    L.userData.follow(v3(0, 1, 0));
    return { focus: Math.max(1.5, p.distanceTo(t)), aperture: d * 0.012, maxBlur: 0.008, bloom: 0.6, bloomThreshold: 0.8, exposure: 1.02, gain: [1.08, 1.0, 0.9], lift: [0, 0.01, 0.03], sat: 1.08, contrast: 1.05 };
  } };
}

// ============ 2. Green grass at night (5.15–10.02) ============
export function k2(ctx) {
  const S = new THREE.Scene(); const r = rng(2); const w = new World(-32, -1, -40, 32, 14, 24);
  meadow(w, r, -32, 32, -40, 24, { flowers: 0.1, grass: 0.45 });
  for (let x = -2; x <= 2; x++) { w.set(x, 1, -2, 'oak_log'); } // fallen log bench
  w.set(-3, 1, -2, 'air'); for (let x = -3; x <= 3; x++) w.set(x, 1, -1, 'air');
  // village well
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { w.set(7 + dx, 1, -8 + dz, 'cobble'); }
  w.set(7, 1, -8, 'air'); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { w.set(7 + dx, 2, -8 + dz, 'oak_fence'); w.set(7 + dx, 3, -8 + dz, 'oak_fence'); }
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.set(7 + dx, 4, -8 + dz, 'oak_slab');
  for (const [x, z] of [[-5, 2], [4, 3], [-9, -6]]) { w.set(x, 1, z, 'oak_fence'); w.set(x, 2, z, 'lantern_mc'); }
  for (const [x, z] of [[-14, -18], [12, -22], [-22, -6], [18, -4], [-6, -30], [24, -32]]) oakTree(w, x, 1, z, r, 5);
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.9, 0.7] }));
  const wellW = makeWater(1, { color: '#0a1830', y: 0.9, tint: 0.4, res: 128 }); wellW.position.set(7.5, 0.9, -7.5); S.add(wellW);
  S.add(makeSky({ top: '#1a2450', mid: '#7a5a8a', hor: '#f09a6a', sunDir: [-0.6, -0.02, -1], sunCol: '#ff9a5a', sunSize: 0.0, stars: 0.6 }));
  S.fog = new THREE.Fog('#5a4a6a', 20, 120); S.userData.clear = '#5a4a6a';
  const L = sun(S, '#ffa070', 1.0, [-0.6, 0.12, -1]); S.add(new THREE.HemisphereLight('#7080c0', '#302030', 0.7));
  for (const [x, z] of [[-5, 2], [4, 3]]) { const p = new THREE.PointLight('#ffb060', 4, 8, 2); p.position.set(x + 0.5, 2.5, z + 0.5); S.add(p); }
  const G = GIRL(), Bo = BOY(); S.add(G, Bo); G.position.set(0.9, 1.4, -1.6); Bo.position.set(-0.3, 1.4, -1.6); G.rotation.y = 0.1; Bo.rotation.y = -0.1;
  const C = cam(50);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 5.15; ctx.u.uTime.value = T; ctx.u.uWind.value = 0.25;
    pose(G, { sit: true, headTurn: -0.35, holdHand: true }); pose(Bo, { sit: true, headTurn: 0.3, holdHandR: true }); G.position.y = 1.5 - 0.75 + 2 / 16 + 0.1; Bo.position.y = G.position.y;
    G.userData.rig.head.rotation.z = -0.15 * smooth(7.5, 8.5, T);
    const k = ease(clamp(lt / 4.8));
    const p = v3(lerp(-1.0, 2.2, k), lerp(2.15, 2.3, k), lerp(10, 3.6, k)); const t = v3(0.3, lerp(1.7, 1.8, k), -1.6);
    look(C, p, t); wellW.material.uniforms.time.value = T;
    L.userData.follow(v3(0, 1, -2));
    return { focus: p.distanceTo(t), aperture: 0.014, maxBlur: 0.009, bloom: 0.7, bloomThreshold: 0.7, exposure: 1.3, gain: [1.04, 0.98, 1.02], lift: [0, 0.01, 0.05], sat: 1.08, contrast: 1.06 };
  } };
}

// ============ 3. Swing and spin under the oak (10.02–14.52) ============
export function k3(ctx) {
  const S = new THREE.Scene(); const r = rng(3); const w = new World(-30, -1, -36, 30, 20, 24);
  meadow(w, r, -30, 30, -36, 24, { flowers: 0.14, grass: 0.3 });
  for (let i = 0; i < 9; i++) w.set(0, 1 + i, -4, 'oak_log'); for (let x = 1; x <= 4; x++) w.set(x, 8, -4, 'oak_log');
  for (let dy = -2; dy <= 3; dy++) for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 7; dx++) { const d = Math.hypot(dx - 1, dy * 1.4, dz); if (d < 4.8 && r() > 0.06 && !w.get(dx, 10 + dy, -4 + dz)) w.set(dx, 10 + dy, -4 + dz, 'leaves'); }
  for (let z = -36; z < 24; z += 1) if (r() < 0.04) w.set(((r() - 0.5) * 50) | 0, 1, z, 'pink_petals');
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u }));
  // the swing: chain blocks + oak slab seat, built as its own little block world that pivots from the branch
  const sw = new World(0, 0, 0, 3, 6, 1); for (let y = 1; y < 6; y++) { sw.set(0, y, 0, 'chain'); sw.set(2, y, 0, 'chain'); } sw.set(0, 0, 0, 'oak_slab'); sw.set(1, 0, 0, 'oak_slab'); sw.set(2, 0, 0, 'oak_slab');
  const swing = new THREE.Group(); const swm = buildWorld(sw, ctx.atlas, {}); swm.position.set(-1.5, -6, -0.5); swing.add(swm); swing.position.set(3, 8, -4); S.add(swing);
  S.add(makeSky({ top: '#2a3a70', mid: '#9a7aa8', hor: '#f4b48a', sunDir: [0.4, 0.02, -1], sunCol: '#ffb070', sunSize: 0.03, stars: 0.3 }));
  S.fog = new THREE.Fog('#a888a8', 25, 130); S.userData.clear = '#a888a8';
  const L = sun(S, '#ffb880', 1.8, [0.4, 0.15, -1]); S.add(new THREE.HemisphereLight('#b0a0d0', '#40303a', 0.85));
  const pet = particles(60, DOT, { size: 0.08, glow: 1 }); S.add(pet);
  const G = GIRL(), Bo = BOY(); S.add(G, Bo); const C = cam(50); const q = new THREE.Quaternion(); const pc = new THREE.Color('#f8b8d0');
  return { scene: S, camera: C, update(lt) {
    const T = lt + 10.02; ctx.u.uTime.value = T; ctx.u.uWind.value = 0.3;
    const sw1 = 1 - smooth(12.0, 12.4, T); const ang = Math.sin(T * 2.4) * 0.55 * sw1; swing.rotation.x = ang;
    if (T < 12.2) { const seat = new THREE.Vector3(0, -6 + 0.5, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), ang).add(swing.position);
      G.position.set(seat.x, seat.y - 0.75 + 2 / 16 + 0.02, seat.z); G.rotation.set(ang, 0, 0); pose(G, { sit: true, headUp: 0.3 }); G.userData.rig.armR.rotation.x = -2.6; G.userData.rig.armL.rotation.x = -2.6;
      Bo.position.set(5.2, 1, -2.2); Bo.rotation.y = -2.2; pose(Bo, { headTurn: 0.4, offerHand: 0.3 }); }
    else { G.rotation.set(0, 0, 0); const sp = (T - 12.2) * 4.2; pair(G, Bo, v3(3, 1, 1.6), sp, 0.9); pose(G, { danceHold: true }); pose(Bo, { danceHold: true }); G.position.y += Math.abs(Math.sin(sp * 2)) * 0.04; }
    const k = clamp(lt / 4.5); const orb = lerp(-0.6, 1.9, ease(k)) + smooth(12.2, 14.5, T) * 1.2; const rad = lerp(7.5, 5.0, k);
    const cz = lerp(-1.5, 1.6, smooth(11.9, 12.6, T)); const p = v3(3 + Math.sin(orb) * rad, lerp(2.6, 2.0, k), cz + Math.abs(Math.cos(orb)) * rad); const roll = smooth(14.1, 14.75, T) * PI * 0.6;
    look(C, p, v3(3, lerp(3.6, 1.5, smooth(11.8, 12.6, T)), lerp(-2, 1.6, smooth(11.9, 12.6, T))), roll);
    C.getWorldQuaternion(q); for (let i = 0; i < 60; i++) { const f = (i * 0.618) % 1; const y = 8 - ((T * 0.6 + f * 9) % 9); pet.userData.set(i, v3(3 + Math.sin(i * 7.1 + T * 0.4) * 5, y, -3 + Math.cos(i * 3.3 + T * 0.3) * 5), 1, q, pc); } pet.userData.done();
    L.userData.follow(v3(3, 1, -3));
    return { focus: rad, aperture: 0.013, maxBlur: 0.008, bloom: 0.6, bloomThreshold: 0.8, exposure: 1.05, gain: [1.06, 0.98, 1.0], lift: [0, 0.01, 0.04], sat: 1.06, zoomBlur: smooth(14.2, 14.75, T) * 0.4 };
  } };
}

// ============ 4. Shoes and dress in the cottage (14.52–19.22) ============
export function k4(ctx) {
  const S = new THREE.Scene(); const r = rng(4); const w = new World(-20, -1, -20, 20, 14, 20);
  meadow(w, r, -20, 20, -20, 20, { flowers: 0.1, grass: 0.25 });
  const X0 = -4, X1 = 4, Z0 = -5, Z1 = 3, H = 5;
  for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) { w.set(x, 0, z, 'oak_planks'); for (let y = 1; y < H; y++) if (x === X0 || x === X1 || z === Z0 || z === Z1) w.set(x, y, z, (x === X0 || x === X1) && (z === Z0 || z === Z1) ? 'spruce_log' : y === 1 ? 'cobble' : 'oak_planks'); }
  for (const [x, z] of [[X0, -2], [X0, 0], [X1, -2], [X1, 0], [-2, Z0], [0, Z0], [2, Z0], [-2, Z1], [2, Z1]]) { w.set(x, 2, z, 'pane'); w.set(x, 3, z, 'pane'); }
  for (let y = 1; y <= 2; y++) w.set(0, y, Z1, 'air');
  for (let i = 0; i <= 5; i++) for (let x = X0 - 1 + i; x <= X1 + 1 - i; x++) for (let z = Z0 - 1; z <= Z1 + 1; z++) if (x === X0 - 1 + i || x === X1 + 1 - i) w.set(x, H + i, z, 'spruce_planks'); else if (i === 5) w.set(x, H + i, z, 'spruce_planks');
  for (let z = Z0 - 1; z <= Z1 + 1; z++) for (let x = X0; x <= X1; x++) if (!w.get(x, H, z)) w.set(x, H, z, 'spruce_planks');
  for (let x = X0 + 1; x < X1; x++) for (let z = Z0 + 1; z < Z1; z++) if (Math.abs(x) <= 1) w.set(x, 1, z, 'red_carpet');
  for (let z = Z0 + 1; z < Z1; z++) { w.set(X1 - 1, 1, z, 'bookshelf'); w.set(X1 - 1, 2, z, 'bookshelf'); }
  w.set(X0 + 1, 3, Z0 + 1, 'chain'); w.set(X0 + 1, 2, Z0 + 1, 'lantern_mc'); w.set(1, 4, -1, 'chain'); w.set(1, 3, -1, 'lantern_mc');
  for (let y = 1; y <= 3; y++) for (let x = -3; x <= -2; x++) w.set(x, y, Z0 + 1, 'pane'); // mirror of glass panes
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.85, 0.6] }));
  S.add(makeSky({ top: '#3a4a8a', mid: '#b08ab0', hor: '#f0a080', sunDir: [0.5, 0.03, 1], sunCol: '#ff9a60', sunSize: 0.03, stars: 0.3 }));
  S.fog = new THREE.Fog('#b090a8', 20, 100); S.userData.clear = '#b090a8';
  const L = sun(S, '#ffb080', 1.6, [0.5, 0.3, 1]); S.add(new THREE.HemisphereLight('#c0a8d8', '#40302a', 0.7));
  for (const [x, y, z] of [[-2.5, 2.4, -3.5], [1.5, 3.4, -0.5]]) { const p = new THREE.PointLight('#ffc070', 4, 7, 2); p.position.set(x, y, z); S.add(p); }
  const G = GIRL_DRESS(), Bo = BOY(); S.add(G, Bo);
  const sh = particles(40, DOT, { size: 0.035, glow: 1.8 }); S.add(sh); const q = new THREE.Quaternion(); const sc = new THREE.Color('#fff0c0');
  const C = cam(52);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 14.52; ctx.u.uTime.value = T;
    Bo.position.set(-0.6, 1.06, 0.8); Bo.rotation.y = PI * 0.85; pose(Bo, { headDown: 0.2 });
    const turn = (T - 16.4) * 2.6; G.position.set(0.4, 1.06, -2.4); G.rotation.y = T < 16.4 ? PI : PI + turn * smooth(16.4, 17.2, T) * (1 - smooth(18.2, 18.9, T)) + 0; pose(G, { headTurn: 0 });
    G.userData.rig.armR.rotation.z = 0.35 * smooth(16.4, 17, T); G.userData.rig.armL.rotation.z = -0.35 * smooth(16.4, 17, T);
    // drone: from outside through the open door, skim the floor past his shoes, rise to her dress, out the back window
    const a = clamp((T - 14.52) / 4.7);
    const p = camPath([[0.5, 2.2, 12], [0.5, 1.7, 5], [0.4, 1.5, 3.4], [0.4, 0.75, 2.6], [0.3, 1.75, 0.9], [0.4, 2.0, 0.3], [0.4, 2.6, -5.5]], ease(a));
    const t = camPath([[0.3, 1.6, 0], [0.3, 1.4, 0], [-0.6, 0.6, 0.8], [-0.6, 0.6, 0.8], [0.4, 1.75, -2.4], [0.4, 1.9, -2.4], [0.4, 2.6, -12]], ease(clamp(a * 1.03)));
    look(C, p, t);
    C.getWorldQuaternion(q); for (let i = 0; i < 40; i++) { const f = i / 40; const ph = T * 2 + i; sh.userData.set(i, v3(0.4 + Math.cos(ph) * (0.5 + f * 0.4), 1 + f * 1.6 + Math.sin(T * 3 + i) * 0.1, -2.4 + Math.sin(ph) * (0.5 + f * 0.4)), smooth(16.5, 17, T) * (1 - smooth(18.5, 19, T)) * (0.6 + (i % 3) * 0.3), q, sc); } sh.userData.done();
    L.userData.follow(v3(0, 1, 0));
    return { focus: Math.max(0.6, p.distanceTo(t) * 0.85), aperture: 0.012, maxBlur: 0.008, bloom: 0.55, bloomThreshold: 0.8, exposure: 1.05, gain: [1.06, 0.98, 0.96], lift: [0, 0.01, 0.04], sat: 1.08 };
  } };
}

// ============ 5. Kiss beneath the milky twilight (19.22–24.27) ============
export function k5(ctx) {
  const S = new THREE.Scene(); const r = rng(5); const w = new World(-40, -1, -40, 40, 16, 40);
  for (let z = -40; z < 40; z++) for (let x = -40; x < 40; x++) { const h = Math.max(0, Math.round(4 - Math.hypot(x, z) * 0.14 + Math.sin(x * 0.2) * 0.6)); for (let y = 0; y <= h; y++) w.set(x, y, z, y === h ? 'grass' : 'dirt'); if (r() < 0.2) w.set(x, h + 1, z, 'tall_grass'); else if (r() < 0.04) w.set(x, h + 1, z, r() < 0.5 ? 'daisy' : 'allium'); }
  for (const [x, z] of [[-3, -2], [3, -1], [-2, 3], [4, 3]]) { const y = Math.max(0, Math.round(4 - Math.hypot(x, z) * 0.14 + Math.sin(x * 0.2) * 0.6)) + 1; w.set(x, y, z, 'end_rod'); }
  for (const [x, z] of [[-6, 1], [6, -4], [1, -7]]) { const y = Math.max(0, Math.round(4 - Math.hypot(x, z) * 0.14 + Math.sin(x * 0.2) * 0.6)) + 1; w.set(x, y, z, 'amethyst'); }
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u }));
  const top = Math.round(4 + Math.sin(0) * 0.6);
  S.add(makeSky({ top: '#0a0c2a', mid: '#3a2a6a', hor: '#c87a9a', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0, stars: 2.2, milky: 2.2, below: '#2a2040' }));
  S.fog = new THREE.Fog('#4a3a6a', 30, 160); S.userData.clear = '#4a3a6a';
  const L = sun(S, '#a8a0ff', 0.6, [0.3, 1, 0.5]); S.add(new THREE.HemisphereLight('#7a6ac0', '#20182a', 0.9));
  const glow = new THREE.PointLight('#ffe0f0', 5, 8, 2); glow.position.set(0, top + 3, 1.5); S.add(glow);
  const G = GIRL_DRESS(), Bo = BOY(); S.add(G, Bo); const C = cam(52);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 19.22; ctx.u.uTime.value = T; const slow = 19.22 + lt * 0.55; // slow-motion kiss
    pair(G, Bo, v3(0, top + 1, 0), 0.2); kissPose(G, Bo, smooth(19.4, 21.0, slow));
    const rise = ease(smooth(20.6, 24.3, T));
    const p = v3(lerp(1.6, 0.6, rise), top + 1 + lerp(1.6, 26, rise * rise), lerp(2.6, 3.5, rise)); const t = v3(0, top + 1.6 + rise * 40, lerp(0, -30, rise));
    look(C, p, t);
    L.userData.follow(v3(0, top, 0));
    return { focus: lerp(2.5, 60, rise), aperture: lerp(0.018, 0.004, rise), maxBlur: 0.01, bloom: 0.9, bloomThreshold: 0.6, exposure: 1.15, gain: [1.02, 0.98, 1.06], lift: [0.01, 0.0, 0.06], sat: 1.12, contrast: 1.06 };
  } };
}

// ============ 6. The moonlit dance floor (24.27–29.46) ============
export function k6(ctx) {
  const S = new THREE.Scene(); const r = rng(6); const w = new World(-34, -1, -34, 34, 10, 34);
  meadow(w, r, -34, 34, -34, 34, { flowers: 0.05, grass: 0.3 });
  for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) { for (let y = 1; y <= 2; y++) w.set(x, y, z, 'air'); w.set(x, 1, z, (x % 3 === 0 && z % 3 === 0) ? 'sea_lantern' : 'quartz'); }
  for (let z = -7; z <= 7; z++) for (let x = -7; x <= 7; x++) if (Math.abs(x) === 7 || Math.abs(z) === 7) w.set(x, 1, z, 'quartz_slab');
  for (const [x, z] of [[-7, -7], [7, -7], [-7, 7], [7, 7], [0, -7], [-7, 0], [7, 0]]) { for (let y = 2; y <= 4; y++) w.set(x, y, z, 'spruce_fence'); w.set(x, 5, z, 'chain'); w.set(x, 4, z, 'air'); w.set(x, 4, z, 'lantern_mc'); }
  for (const [x, z] of [[-20, -16], [18, -20], [-24, 10], [22, 14]]) oakTree(w, x, 1, z, r, 6);
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [0.45, 0.48, 0.55] }));
  const moon = moonMesh(46); S.add(moon); const moonDir = v3(0.15, 0.55, -1).normalize(); moon.position.copy(moonDir).multiplyScalar(400);
  S.add(makeSky({ top: '#04061a', mid: '#0c1438', hor: '#2a2a5a', sunDir: [0.15, 0.55, -1], sunCol: '#c0d0ff', sunSize: 0.0, stars: 1.2 }));
  S.fog = new THREE.Fog('#141a3a', 45, 220); S.userData.clear = '#141a3a';
  const L = sun(S, '#b8c8ff', 1.4, [0.15, 0.55, -1]); S.add(new THREE.HemisphereLight('#5a6ab0', '#10101a', 0.7));
  const G = GIRL_DRESS(), Bo = BOY_FORMAL(); S.add(G, Bo); const C = cam(50);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 24.27; moon.lookAt(C.position);
    const lead = smooth(24.6, 26.0, T); const walkD = lead * 2.2; Bo.position.set(-0.4, 2, 2.5 - walkD); G.position.set(0.4, 2, 3.2 - walkD);
    if (T < 26.1) { Bo.rotation.y = PI; G.rotation.y = PI; stride(Bo, walkD, 0.45, lead > 0.02 && lead < 0.98 ? 1 : 0, { holdHandR: true }); stride(G, walkD + 0.8, 0.45, lead > 0.02 && lead < 0.98 ? 1 : 0, { holdHand: true }); }
    else { const sp = (T - 26.1) * 2.2; pair(G, Bo, v3(0, 2, 0.4), sp, 0.6); pose(G, { danceHold: true }); pose(Bo, { danceHold: true }); const st = Math.sin(sp * 3); G.position.y += Math.abs(st) * 0.03; Bo.position.y += Math.abs(st) * 0.03; }
    const crane = ease(clamp((T - 24.27) / 2.2)); const orb = (T - 25.5) * 0.45;
    let p, t;
    if (T < 26.4) { p = v3(lerp(0.5, 2, crane), lerp(30, 4.5, crane), lerp(-6, 7.5, crane)); t = v3(0, lerp(60, 1.8, crane), lerp(-120, 0, crane)); }
    else { const k = smooth(26.4, 27.4, T); p = v3(lerp(2, Math.sin(orb) * 6, k), lerp(4.5, 3.4, k), lerp(7.5, Math.cos(orb) * 6, k)); t = v3(0, 2.8, 0.4); }
    look(C, p, t);
    L.userData.follow(v3(0, 1, 0));
    return { focus: p.distanceTo(t), aperture: 0.012, maxBlur: 0.008, bloom: 0.6, bloomThreshold: 0.85, exposure: 0.98, gain: [0.96, 1.0, 1.08], lift: [-0.01, 0.01, 0.06], sat: 1.05, contrast: 1.08 };
  } };
}

// ============ 7. Open hand, the band strikes up (29.46–33.64) ============
export function k7(ctx) {
  const S = new THREE.Scene(); const r = rng(7); const w = new World(-24, -1, -24, 24, 10, 24);
  meadow(w, r, -24, 24, -24, 24, { flowers: 0.06, grass: 0.25 });
  for (let z = -9; z <= -5; z++) for (let x = -5; x <= 5; x++) w.set(x, 1, z, 'spruce_planks');
  for (let x = -5; x <= 5; x++) { w.set(x, 2, -9, 'spruce_planks'); w.set(x, 3, -9, x % 2 ? 'bookshelf' : 'spruce_planks'); }
  const nb = [[-4, -6], [-2, -7], [0, -6], [2, -7], [4, -6], [-3, -8], [3, -8]]; for (const [x, z] of nb) w.set(x, 2, z, x === 0 ? 'jukebox' : 'note_block');
  for (const [x, z] of [[-5, -5], [5, -5]]) { for (let y = 2; y <= 4; y++) w.set(x, y, z, 'spruce_fence'); w.set(x, 5, z, 'lantern_mc'); }
  for (let z = -3; z <= 4; z++) for (let x = -3; x <= 3; x++) if (!w.get(x, 1, z) || true) { w.set(x, 1, z, 'air'); w.set(x, 0, z, (x + z) % 2 ? 'quartz' : 'oak_planks'); }
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.9, 0.75] }));
  S.add(makeSky({ top: '#05081e', mid: '#121a40', hor: '#3a2a5a', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0, stars: 1 }));
  S.fog = new THREE.Fog('#1a1838', 25, 120); S.userData.clear = '#1a1838';
  const L = sun(S, '#b0b8ff', 0.8, [0.2, 1, 0.6]); S.add(new THREE.HemisphereLight('#6a6ab0', '#141018', 0.75));
  const stageL = new THREE.PointLight('#ffd080', 16, 14, 2); stageL.position.set(0, 5, -5); S.add(stageL); const coupleL = new THREE.PointLight('#ffe0c0', 8, 8, 2); coupleL.position.set(0.5, 3.5, 3); S.add(coupleL);
  const band = []; for (let i = 0; i < 3; i++) { const p = makeCharacter(paintExtra(500 + i)); p.position.set(-3 + i * 3, 2, -8); S.add(p); band.push(p); }
  const notes = particles(70, NOTE, { size: 0.32, glow: 2.2 }); S.add(notes); const q = new THREE.Quaternion(); const nc = new THREE.Color();
  const G = GIRL_DRESS(), Bo = BOY_FORMAL(); S.add(G, Bo); const C = cam(50);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 29.46;
    band.forEach((b, i) => { pose(b, { headDown: 0.2 + Math.sin(T * 6 + i) * 0.15 }); b.userData.rig.armR.rotation.x = -0.9 + Math.sin(T * 9 + i * 2) * 0.35; b.userData.rig.armL.rotation.x = -0.9 + Math.cos(T * 9 + i) * 0.35; b.position.y = 2 + Math.abs(Math.sin(T * 4.5 + i)) * 0.06; });
    const offer = smooth(30.2, 30.9, T), take = smooth(31.6, 32.3, T);
    Bo.position.set(-0.7, 1, 1.5); Bo.rotation.y = PI / 2 - 0.3; pose(Bo, { offerHand: offer * (1 - take * 0.5) });
    G.position.set(lerp(1.6, 0.4, take), 1, lerp(1.9, 1.6, take)); G.rotation.y = -PI / 2 - 0.2; pose(G, { offerHand: take * 0.8, headDown: 0.2 - take * 0.3 });
    const k = clamp(lt / 4.2); const p = camPath([[-6, 3.2, -1.5], [-1, 3.0, -2.0], [3.5, 2.8, 0.5], [3.0, 2.3, 4.8], [0.4, 2.2, 5.4]], ease(k));
    const t = camPath([[-1, 2.6, -7], [1, 2.4, -7], [0.5, 1.8, 1.0], [0, 1.6, 1.6], [-0.1, 1.6, 1.6]], ease(k));
    look(C, p, t);
    C.getWorldQuaternion(q); for (let i = 0; i < 70; i++) { const src = nb[i % nb.length]; const age = ((T * 0.9 + i * 0.137) % 1.6); const hue = ((i * 0.11 + T * 0.1) % 1);
      notes.userData.set(i, v3(src[0] + 0.5 + Math.sin(i * 3.7 + age * 3) * 0.6, 2.6 + age * 2.4, src[1] + 0.5 + Math.cos(i * 1.7) * 0.4), (1 - age / 1.6) * smooth(29.5, 29.9, T), q, nc.setHSL(hue, 0.9, 0.6)); } notes.userData.done();
    L.userData.follow(v3(0, 1, -2));
    return { focus: p.distanceTo(t), aperture: 0.013, maxBlur: 0.008, bloom: 0.85, bloomThreshold: 0.62, exposure: 1.12, gain: [1.04, 0.98, 1.02], lift: [0, 0.01, 0.05], sat: 1.12, contrast: 1.06 };
  } };
}

// ============ 8. Fireflies dance, the silver moon sparkles (33.64–38.57) ============
export function k8(ctx) {
  const S = new THREE.Scene(); const r = rng(8); const w = new World(-30, -2, -30, 30, 10, 30);
  meadow(w, r, -30, 30, -30, 30, { flowers: 0.06, grass: 0.35 });
  for (let z = -14; z <= -6; z++) for (let x = -9; x <= 6; x++) if (Math.hypot((x + 1.5) / 8, (z + 10) / 4.5) < 1) { w.set(x, 0, z, 'air'); w.set(x, 1, z, 'air'); w.set(x, -1, z, 'gravel'); }
  for (let i = 0; i < 40; i++) { const x = ((r() - 0.5) * 30) | 0, z = ((r() - 0.5) * 30) | 0; if (w.get(x, 0, z) && Math.abs(x) + Math.abs(z) > 3) w.set(x, 1, z, 'firefly_bush'); }
  for (const [x, z] of [[-14, -20], [12, -18], [-18, 6], [16, 10]]) oakTree(w, x, 1, z, r, 6);
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u }));
  const pond = makeWater(16, { color: '#040a18', y: -0.2, tint: 0.2, strength: 0.01, res: 512 }); pond.position.set(-1.5, -0.2, -10); S.add(pond);
  const moon = moonMesh(60); S.add(moon); const md = v3(-0.1, 0.42, -1).normalize(); moon.position.copy(md).multiplyScalar(420);
  S.add(makeSky({ top: '#03051a', mid: '#0a1236', hor: '#1e2450', sunDir: [-0.1, 0.42, -1], sunCol: '#000', sunSize: 0, stars: 1.4, milky: 0.5 }));
  S.fog = new THREE.Fog('#0c1230', 25, 160); S.userData.clear = '#0c1230';
  const L = sun(S, '#c0d0ff', 1.1, [-0.1, 0.42, -1]); S.add(new THREE.HemisphereLight('#4a5aa0', '#0a0a12', 0.6));
  const ff = particles(220, DOT, { size: 0.045, glow: 2.4 }); S.add(ff); const q = new THREE.Quaternion(); const fc = new THREE.Color('#e8ff70');
  const ffl = new THREE.PointLight('#d8ff80', 3, 6, 2); S.add(ffl);
  const G = GIRL_DRESS(), Bo = BOY_FORMAL(); S.add(G, Bo); const C = cam(50);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 33.64; pond.material.uniforms.time.value = T; moon.lookAt(C.position);
    const sp = (T - 33.64) * 1.4; pair(G, Bo, v3(0, 1, 0), sp, 0.6); pose(G, { danceHold: true }); pose(Bo, { danceHold: true }); G.position.y += Math.abs(Math.sin(sp * 3)) * 0.03;
    const orb = -0.3 + (T - 33.64) * 0.32; const p = v3(Math.sin(orb) * 4.2, 1.9 + Math.sin(T * 0.5) * 0.2, Math.cos(orb) * 4.2); const t = v3(0, 1.6, 0);
    const push = smooth(37.8, 38.6, T); p.lerp(t, push * 0.6);
    look(C, p, t);
    C.getWorldQuaternion(q); for (let i = 0; i < 220; i++) { const a = i * 2.39996 + T * (0.25 + (i % 7) * 0.05); const rad = 0.6 + (i % 23) * 0.22; const y = 0.6 + ((i * 0.37 + T * 0.15) % 3);
      const blink = 0.5 + 0.5 * Math.sin(T * (3 + (i % 5)) + i); ff.userData.set(i, v3(Math.cos(a) * rad, y, Math.sin(a) * rad), (0.5 + blink * 0.8) * smooth(33.7, 34.4, T), q, fc); } ff.userData.done();
    ffl.position.set(Math.sin(T) * 1.2, 1.6, Math.cos(T) * 1.2);
    L.userData.follow(v3(0, 1, 0));
    return { focus: p.distanceTo(t), aperture: 0.015, maxBlur: 0.01, bloom: 0.75, bloomThreshold: 0.7, bloomRadius: 0.6, exposure: 1.1, gain: [1.0, 1.02, 1.06], lift: [-0.01, 0.01, 0.06], sat: 1.1, contrast: 1.08 };
  } };
}

// ============ 9. So kiss me: heart-shaped flower field (38.57–41.5) ============
export function k9(ctx) {
  const S = new THREE.Scene(); const r = rng(9); const w = new World(-30, -1, -30, 30, 6, 30);
  const heart = (x, z) => { const X = x / 11, Z = -z / 11 + 0.15; return (X * X + Z * Z - 1) ** 3 - X * X * Z * Z * Z < 0; };
  for (let z = -30; z < 30; z++) for (let x = -30; x < 30; x++) { w.set(x, 0, z, 'grass'); const inH = heart(x, z); if (inH) { w.set(x, 0, z, 'c_red'); w.set(x, 1, z, r() < 0.6 ? 'rose' : 'flower_pink'); } else if (r() < 0.3) w.set(x, 1, z, 'tall_grass'); else if (r() < 0.05) w.set(x, 1, z, 'daisy'); }
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) w.set(x, 1, z, 'pink_petals');
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u }));
  S.add(makeSky({ top: '#1a1a48', mid: '#6a4a8a', hor: '#f0a0b0', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0, stars: 0.8, milky: 0.4 }));
  S.fog = new THREE.Fog('#7a5a8a', 30, 160); S.userData.clear = '#7a5a8a';
  const L = sun(S, '#ffd0e0', 1.4, [0.3, 1, 0.4]); S.add(new THREE.HemisphereLight('#c0a0d8', '#302030', 0.9));
  const hearts = particles(40, HEART, { size: 0.3, glow: 1.6 }); S.add(hearts); const q = new THREE.Quaternion(); const hc = new THREE.Color('#ffffff');
  const G = GIRL_DRESS(), Bo = BOY_FORMAL(); S.add(G, Bo); const C = cam(50);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 38.57; ctx.u.uTime.value = T;
    pair(G, Bo, v3(0, 1, 0), 0.3); kissPose(G, Bo, smooth(38.6, 39.4, T));
    const rise = ease(smooth(39.3, 41.4, T));
    const p = v3(lerp(1.5, 0.05, rise), lerp(1.9, 44, rise), lerp(2.4, 0.4, rise)); const t = v3(0, lerp(1.7, 0, rise), lerp(0, -0.05, rise));
    look(C, p, t);
    C.getWorldQuaternion(q); for (let i = 0; i < 40; i++) { const age = ((T - 38.9) * 0.8 + i * 0.07) % 1.4; hearts.userData.set(i, v3(Math.sin(i * 2.3) * 0.5, 2.2 + age * 1.6, Math.cos(i * 1.9) * 0.4), T > 38.9 ? (1 - age / 1.4) * 1.1 : 0, q, hc); } hearts.userData.done();
    L.userData.follow(v3(0, 1, 0)); const white = smooth(40.8, 41.5, T);
    return { focus: lerp(2.2, 34, rise), aperture: lerp(0.016, 0.004, rise), maxBlur: 0.009, bloom: 0.8, bloomThreshold: 0.65, exposure: 1.12, gain: [1.06, 0.98, 1.02], lift: [0.01, 0.0, 0.05], sat: 1.1, fade: white, fadeCol: [1, 1, 1] };
  } };
}
