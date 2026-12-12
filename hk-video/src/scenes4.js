// "Kiss Me" v2 — Claude's concept: it all happens inside a painting on a cottage wall.
// Floating diorama sets, characters always acting, props in hands, ≥95% Minecraft blocks/items.
import * as THREE from 'three';
import { World, buildWorld } from './world.js';
import { makeCharacter, pose, act, makeItem, holdItem, ITEMS, paintGirl, paintBoy, paintGirlDress, paintBoyFormal, paintExtra } from './character.js';
import { makeSky, makeClouds, clamp, smooth, lerp, ease, camPath, v3 } from './engine.js';
import { rng } from './tex.js';

const PI = Math.PI;
const cam = (fov = 50) => new THREE.PerspectiveCamera(fov, 9 / 16, 0.1, 1500);
const look = (c, p, t, roll = 0) => { c.position.copy(p); c.up.set(0, 1, 0); c.lookAt(t); if (roll) c.rotateZ(roll); };
function sun(S, color, intensity, dir, size = 18) {
  const l = new THREE.DirectionalLight(color, intensity); l.castShadow = true; l.shadow.mapSize.set(2048, 2048);
  const c = l.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 1; c.far = 300; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03; l.shadow.radius = 2.5;
  l.userData.dir = new THREE.Vector3(...dir).normalize(); S.add(l); S.add(l.target);
  l.userData.follow = (p) => { l.position.copy(p).addScaledVector(l.userData.dir, 100); l.target.position.copy(p); }; return l;
}
const GIRL = () => makeCharacter(paintGirl(), { slim: true, puffy: 1 });
const GIRL_DRESS = () => makeCharacter(paintGirlDress(), { slim: true, puffy: 1 });
const BOY = () => makeCharacter(paintBoy());
const BOY_FORMAL = () => makeCharacter(paintBoyFormal());
const STEP = (amp) => 4 * 0.75 * Math.sin(amp);
function walkTo(ch, a, b, k, amp = 0.5, extra = {}) { // walk from a to b (k=0..1) facing the direction, feet locked to distance
  const p = a.clone().lerp(b, k); ch.position.copy(p); const d = b.clone().sub(a); ch.rotation.y = Math.atan2(d.x, d.z);
  const moving = k > 0 && k < 1 ? 1 : 0; const ph = (d.length() * k / STEP(amp)) * PI * 2; pose(ch, { walk: amp * moving, phase: ph, ...extra }); ch.position.y += Math.abs(Math.sin(ph)) * 0.045 * moving; }
function faceEach(G, Bo, c, ang, gap = 0.42) { const dx = Math.cos(ang) * gap / 2, dz = -Math.sin(ang) * gap / 2; G.position.set(c.x + dx, c.y, c.z + dz); Bo.position.set(c.x - dx, c.y, c.z - dz); G.rotation.y = ang - PI / 2; Bo.rotation.y = ang + PI / 2; }
function kiss(G, Bo, k) { pose(G, {}); pose(Bo, {}); act(G, 'tug', k); act(Bo, 'catch', k * 0.8); G.userData.rig.head.rotation.x = -0.22 * k; G.userData.rig.head.rotation.z = 0.1 * k; Bo.userData.rig.head.rotation.x = 0.06 * k; }

// ---------- particles (Minecraft-style billboard sprites) ----------
function spriteTex(rows, pal) { const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; const g = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t; }
const T_HEART = spriteTex([' rr rr ', 'rRRrRRr', 'rRRRRRr', 'rRRRRRr', ' rRRRr ', '  rRr  ', '   r   '], { r: '#a01020', R: '#ff3048' });
const T_NOTE = spriteTex(['    ww', '   www', '   w w', '   w  ', '   w  ', ' www  ', 'wwww  ', ' ww   '], { w: '#ffffff' });
const T_DOT = spriteTex(['ww', 'ww'], { w: '#ffffff' });
const T_SMOKE = spriteTex(['.gg.', 'gGGg', 'gGGg', '.gg.'], { g: '#9a9a9a', G: '#c8c8c8' });
function parts(n, tex, { size = 0.25, glow = 1 } = {}) {
  const m = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(glow, glow, glow), transparent: true, alphaTest: 0.5, depthWrite: false, side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size), m, n); im.frustumCulled = false; const o = new THREE.Object3D(); const c0 = new THREE.Color(1, 1, 1);
  for (let i = 0; i < n; i++) im.setColorAt(i, c0);
  im.userData.set = (i, p, s, q, c) => { o.position.copy(p); o.quaternion.copy(q); o.scale.setScalar(Math.max(1e-4, s)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (c) im.setColorAt(i, c); };
  im.userData.done = () => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; };
  return im;
}
// ---------- builders ----------
function island(w, r, cx, cz, R, top = 0, { flowers = 0.12, grass = 0.3, surface = 'grass' } = {}) {
  const fl = ['rose', 'cornflower', 'daisy', 'allium', 'flower_pink', 'flower_yellow'];
  for (let z = -R - 2; z <= R + 2; z++) for (let x = -R - 2; x <= R + 2; x++) {
    const d = Math.hypot(x, z) + Math.sin(x * 1.3 + z * 0.7) * 0.8; if (d > R) continue;
    const depth = Math.max(1, Math.round((R - d) * 0.9 + r() * 1.5));
    for (let y = top - depth; y <= top; y++) w.set(cx + x, y, cz + z, y === top ? surface : y > top - 3 ? 'dirt' : 'stone');
    if (surface === 'grass') { const v = r(); if (v < grass) w.set(cx + x, top + 1, cz + z, 'tall_grass'); else if (v < grass + flowers) w.set(cx + x, top + 1, cz + z, fl[(r() * fl.length) | 0]); }
  }
}
function oak(w, r, x, y, z, h = 5, R = 2.6, leaves = 'leaves') { for (let i = 0; i < h; i++) w.set(x, y + i, z, 'oak_log');
  for (let dy = -2; dy <= 2; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { if (Math.hypot(dx, dy * 1.3, dz) < R + (r() - 0.5) * 0.6 && !w.get(x + dx, y + h + dy, z + dz)) w.set(x + dx, y + h + dy, z + dz, leaves); } }
function cottage(w, X0, Z0, X1, Z1, y0 = 0, H = 5, open = []) {
  for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) { w.set(x, y0, z, 'oak_planks'); for (let y = y0 + 1; y < y0 + H; y++) if (x === X0 || x === X1 || z === Z0 || z === Z1) w.set(x, y, z, (x === X0 || x === X1) && (z === Z0 || z === Z1) ? 'spruce_log' : y === y0 + 1 ? 'cobble' : 'oak_planks'); }
  for (let i = 0; i <= Math.ceil((X1 - X0) / 2) + 1; i++) for (let z = Z0 - 1; z <= Z1 + 1; z++) for (let x = X0 - 1 + i; x <= X1 + 1 - i; x++) if (x === X0 - 1 + i || x === X1 + 1 - i || x === Math.round((X0 + X1) / 2)) w.set(x, y0 + H + i, z, i % 2 ? 'spruce_planks' : 'dark_planks');
  for (const [x, y, z] of open) w.set(x, y, z, 'air');
}
// pixel-art paintings (32x48), the frame is built from blocks around it
function paintingTex(kind) { const c = document.createElement('canvas'); c.width = 32; c.height = 48; const g = c.getContext('2d'); const r = rng(kind === 'wheat' ? 11 : 12);
  const sky = kind === 'wheat' ? ['#8fb4e0', '#f4c898', '#ffb070'] : ['#2a2a5a', '#7a5a9a', '#f0a0b0'];
  for (let y = 0; y < 22; y++) { g.fillStyle = y < 8 ? sky[0] : y < 16 ? sky[1] : sky[2]; g.fillRect(0, y, 32, 1); }
  if (kind === 'wheat') { g.fillStyle = '#fff2c0'; g.fillRect(21, 10, 5, 5); for (let y = 22; y < 48; y++) for (let x = 0; x < 32; x++) { g.fillStyle = ['#d8b850', '#c9a640', '#e6c968', '#a68a30'][(r() * 4) | 0]; g.fillRect(x, y, 1, 1); }
    g.fillStyle = '#1a1a1e'; g.fillRect(13, 27, 2, 5); g.fillStyle = '#ef9a8a'; g.fillRect(16, 27, 2, 5); g.fillStyle = '#86624f'; g.fillRect(16, 26, 2, 1); }
  else { for (let i = 0; i < 30; i++) { g.fillStyle = '#ffffff'; g.fillRect((r() * 32) | 0, (r() * 14) | 0, 1, 1); } for (let y = 22; y < 48; y++) for (let x = 0; x < 32; x++) { g.fillStyle = r() < 0.5 ? '#3f7a2c' : '#4b8a33'; g.fillRect(x, y, 1, 1); }
    const heart = (x, y) => { const X = (x - 16) / 10, Y = -(y - 35) / 9 + 0.2; return (X * X + Y * Y - 1) ** 3 - X * X * Y * Y * Y < 0; }; for (let y = 22; y < 48; y++) for (let x = 0; x < 32; x++) if (heart(x, y)) { g.fillStyle = r() < 0.6 ? '#d42a2a' : '#f49ac2'; g.fillRect(x, y, 1, 1); }
    g.fillStyle = '#e6cdf2'; g.fillRect(15, 32, 1, 3); g.fillStyle = '#f2f2ee'; g.fillRect(17, 32, 1, 3); }
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t; }

// ============ 0 / 10. The cottage wall with the painting (start: fly in · end: pull out) ============
export function kWall(ctx, ending = false) {
  const S = new THREE.Scene(); const w = new World(-8, -1, -8, 8, 10, 8);
  for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) { w.set(x, 0, z, 'oak_planks'); }
  for (let x = -6; x <= 6; x++) for (let y = 1; y <= 7; y++) w.set(x, y, -4, y === 1 ? 'cobble' : (x === -6 || x === 6) ? 'spruce_log' : 'oak_planks');
  for (let y = 2; y <= 6; y++) { w.set(-2, y, -3, 'dark_planks'); w.set(2, y, -3, 'dark_planks'); } for (let x = -2; x <= 2; x++) { w.set(x, 1, -3, 'dark_planks'); w.set(x, 7, -3, 'dark_planks'); }
  w.set(-4, 1, -3, 'bookshelf'); w.set(-4, 2, -3, 'bookshelf'); w.set(4, 1, -3, 'oak_slab'); w.set(4, 2, -3, 'air'); w.set(-5, 1, -2, 'red_carpet'); w.set(4, 3, -3, 'lantern_mc');
  w.set(-4, 3, -3, 'chain'); for (let x = -1; x <= 1; x++) w.set(x, 0, 2, 'red_carpet');
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.85, 0.6] }));
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(3, 4.5), new THREE.MeshStandardMaterial({ map: paintingTex(ending ? 'heart' : 'wheat'), roughness: 0.9 })); pm.position.set(0.5, 4.25, -2.98); S.add(pm);
  S.userData.clear = '#2a1e14'; S.fog = new THREE.Fog('#2a1e14', 12, 40);
  const L = new THREE.PointLight('#ffc070', 14, 12, 2); L.position.set(4.5, 3.5, -2.2); S.add(L); const fill = new THREE.PointLight('#ffd8a0', 6, 14, 2); fill.position.set(-1, 5, 3); S.add(fill);
  S.add(new THREE.HemisphereLight('#ffe0c0', '#3a2a1a', 0.6));
  const C = cam(48);
  return { scene: S, camera: C, update(lt) {
    const k = ending ? ease(clamp(lt / 0.9)) : ease(clamp(lt / 1.4)); const tgt = v3(0.5, 4.25, -3);
    const p = ending ? v3(0.5, 4.25, lerp(-1.4, 4.2, k)) : v3(0.5 + (1 - k) * 0.8, lerp(3.4, 4.25, k), lerp(5.5, -1.45, k * k));
    look(C, p, tgt);
    return { focus: p.distanceTo(tgt), aperture: 0.012, maxBlur: 0.008, bloom: 0.6, bloomThreshold: 0.75, exposure: 1.15, gain: [1.06, 1.0, 0.94], lift: [0.01, 0.01, 0.03], sat: 1.08, ao: 0.9, fade: ending ? smooth(41.1, 41.5, lt + 40.6) : 0, fadeCol: [1, 1, 1] };
  } };
}

// ============ 1. She runs through the wheat pulling him, then pulls him in (1.35–5.15) ============
export function k1(ctx) {
  const S = new THREE.Scene(); const r = rng(21); const w = new World(-20, -12, -24, 20, 12, 20);
  island(w, r, 0, -2, 16, 0, { flowers: 0, grass: 0 });
  for (let z = -18; z <= 14; z++) for (let x = -16; x <= 16; x++) { if (!w.get(x, 0, z)) continue; const lane = Math.abs(x) <= 1; if (!lane && ((x % 5) + 5) % 5 !== 0) { w.set(x, 0, z, 'farmland'); w.set(x, 1, z, 'wheat'); } else if (lane) w.set(x, 0, z, 'path'); }
  for (const [x, z] of [[7, -9], [-8, 6], [9, 7], [-6, -12]]) { w.set(x, 1, z, 'hay'); w.set(x, 2, z, 'hay'); w.set(x + 1, 1, z, 'hay'); }
  w.set(5, 1, -2, 'oak_fence'); w.set(5, 2, -2, 'hay'); w.set(5, 3, -2, 'jack'); w.set(4, 2, -2, 'oak_fence'); w.set(6, 2, -2, 'oak_fence');
  oak(w, r, -10, 1, -14, 5); oak(w, r, 11, 1, -15, 6, 2.8, 'cherry_leaves'); oak(w, r, -12, 1, 9, 5);
  for (let x = -3; x <= 3; x++) { w.set(x, 1, 13, 'oak_fence'); } w.set(0, 1, 13, 'air');
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u }));
  S.add(makeSky({ top: '#7fa2d6', mid: '#f2c690', hor: '#ffb066', sunDir: [0.55, 0.1, -1], sunCol: '#ffd08a', sunSize: 0.045 }));
  S.add(makeClouds({ y: 40, cell: 8, color: '#ffd2a8', emissive: 0.6, seed: 2, thresh: 0.58 }));
  S.fog = new THREE.Fog('#f6c690', 40, 220); S.userData.clear = '#f6c690';
  const L = sun(S, '#ffc27a', 3.4, [0.55, 0.22, -1]); S.add(new THREE.HemisphereLight('#ffe8c8', '#6a5030', 1.0));
  const G = GIRL(), Bo = BOY(); S.add(G, Bo);
  const seeds = parts(80, T_DOT, { size: 0.05, glow: 1.4 }); S.add(seeds); const q = new THREE.Quaternion(); const sc = new THREE.Color('#fff2b0');
  const C = cam(50);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 1.35; ctx.u.uTime.value = T; ctx.u.uWind.value = 0.7;
    const run = clamp((T - 1.35) / 2.3); const z = lerp(10, 0.5, run); const stopK = smooth(3.6, 4.1, T);
    if (T < 3.75) { G.position.set(0.2, 1, z - 0.9); Bo.position.set(-0.3, 1, z + 0.4); G.rotation.y = PI; Bo.rotation.y = PI;
      const ph = ((10 - z) / 1.6) * PI * 2; pose(G, {}); pose(Bo, {}); act(G, 'run', 1, { ph }); act(Bo, 'run', 1, { ph: ph + PI }); act(G, 'pullHand', 1); act(Bo, 'beingPulled', 1); }
    else { faceEach(G, Bo, v3(-0.05, 1, 0.0), PI / 2 + 0.25 - stopK * 0.0, lerp(0.9, 0.42, smooth(3.8, 4.4, T))); kiss(G, Bo, smooth(4.2, 4.9, T)); }
    // drone: comes out of the painting, low tracking shot beside the runners, swings round to the kiss
    const k = ease(clamp((T - 1.35) / 3.8));
    const enter = ease(clamp((T - 1.35) / 0.7)), endK = smooth(3.6, 4.6, T);
    const track = v3(3.3, 2.5, z + 1.6), trackT = v3(0, 1.5, z - 0.4); const kissP = v3(2.1, 2.2, 2.4), kissT = v3(0, 1.65, 0);
    const p = v3(0.5, 4.6, 15).lerp(track, enter).lerp(kissP, endK); const t = v3(0, 1.5, 6).lerp(trackT, enter).lerp(kissT, endK);
    look(C, p, t);
    C.getWorldQuaternion(q); for (let i = 0; i < 80; i++) { const f = (i * 0.618) % 1; seeds.userData.set(i, v3(((i * 7.3 + T * 2.2) % 12) - 6, 1.2 + Math.sin(i + T * 2) * 0.6 + f, z - 3 + (i % 9) - 2), 1, q, sc); } seeds.userData.done();
    L.userData.follow(v3(0, 1, z));
    return { focus: p.distanceTo(t), aperture: 0.014, maxBlur: 0.008, bloom: 0.6, bloomThreshold: 0.78, exposure: 1.08, gain: [1.08, 1.0, 0.9], lift: [0, 0.01, 0.03], sat: 1.12, contrast: 1.07, ao: 0.8 };
  } };
}

// ============ 2. Lying in the grass under the stars, campfire smoke (5.15–10.02) ============
export function k2(ctx) {
  const S = new THREE.Scene(); const r = rng(22); const w = new World(-18, -12, -18, 18, 12, 18);
  island(w, r, 0, 0, 13, 0, { flowers: 0.1, grass: 0.25 });
  for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) if (w.get(x, 1, z)) w.set(x, 1, z, 'air');
  w.set(3, 1, 2, 'cobble'); w.set(4, 1, 2, 'cobble'); w.set(3, 1, 3, 'cobble'); w.set(4, 1, 3, 'oak_log'); // campfire ring
  for (const [x, z] of [[-4, 4], [5, -3]]) { w.set(x, 1, z, 'oak_fence'); w.set(x, 2, z, 'lantern_mc'); }
  oak(w, r, -7, 1, -6, 5); oak(w, r, 8, 1, -7, 6, 2.6, 'cherry_leaves'); w.set(6, 1, 6, 'hay');
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.85, 0.6] }));
  S.add(makeSky({ top: '#0a1030', mid: '#2a2a60', hor: '#a05a7a', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0, stars: 1.8, milky: 0.8 }));
  S.fog = new THREE.Fog('#1a1a3a', 40, 200); S.userData.clear = '#1a1a3a';
  const L = sun(S, '#a0b0ff', 0.7, [0.3, 1, 0.4]); S.add(new THREE.HemisphereLight('#5a6aaa', '#141018', 0.7));
  const fire = new THREE.PointLight('#ff9040', 12, 10, 2); fire.position.set(4, 1.6, 3); S.add(fire);
  const fireB = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.8, 0.5) })); fireB.position.set(4, 1.35, 3); S.add(fireB);
  for (const [x, z] of [[-4, 4], [5, -3]]) { const p = new THREE.PointLight('#ffb060', 4, 7, 2); p.position.set(x + 0.5, 2.5, z + 0.5); S.add(p); }
  const smoke = parts(26, T_SMOKE, { size: 0.35, glow: 0.8 }); S.add(smoke); const q = new THREE.Quaternion();
  const G = GIRL(), Bo = BOY(); S.add(G, Bo);
  const C = cam(48);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 5.15; ctx.u.uTime.value = T; ctx.u.uWind.value = 0.15;
    // lying on their backs, heads together, pointing up at the stars
    for (const [ch, x, flip] of [[G, 0.3, 1], [Bo, -0.3, -1]]) { pose(ch, {}); act(ch, 'lie', 1, { turn: flip * 0.25 }); ch.rotation.set(-PI / 2, 0, 0); ch.position.set(x, 1.125, 1.0); }
    const point = smooth(6.6, 7.2, T) * (1 - smooth(8.4, 9.0, T)); G.userData.rig.armL.rotation.set(-2.9 * point - 0.2 * (1 - point), 0, -0.3 * (1 - point)); // she points at the sky
    Bo.userData.rig.head.rotation.y = -0.25 + 0.5 * smooth(8.6, 9.4, T); // he turns to look at her
    fireB.scale.setScalar(0.85 + Math.sin(T * 13) * 0.1); fire.intensity = 11 + Math.sin(T * 17) * 2;
    // drone: straight top-down, slowly turning and lowering
    const k = ease(clamp(lt / 4.9)); const yaw = lerp(0.6, -0.5, k); const h = lerp(13, 3.4, k);
    const p = v3(Math.sin(yaw) * 0.6, 1.2 + h, Math.cos(yaw) * 0.6 + 0.2); C.position.copy(p); C.up.set(Math.sin(yaw + PI), 0, Math.cos(yaw + PI)); C.lookAt(0, 1.1, 0.0);
    C.getWorldQuaternion(q); for (let i = 0; i < 26; i++) { const a = ((T * 0.7 + i * 0.13) % 2.4); smoke.userData.set(i, v3(4 + Math.sin(i + T) * 0.2 * a, 1.6 + a * 1.4, 3 + Math.cos(i) * 0.15 * a), (1 - a / 2.4) * 1.2, q); } smoke.userData.done();
    L.userData.follow(v3(0, 1, 0));
    return { focus: p.distanceTo(v3(0, 1.1, 0)), aperture: 0.01, maxBlur: 0.007, bloom: 0.8, bloomThreshold: 0.65, exposure: 1.3, gain: [1.02, 0.98, 1.06], lift: [0, 0.01, 0.06], sat: 1.1, contrast: 1.08, ao: 0.8 };
  } };
}

// ============ 3. He pushes the swing, she leaps off, he catches her and spins her (10.02–14.52) ============
export function k3(ctx) {
  const S = new THREE.Scene(); const r = rng(23); const w = new World(-18, -12, -18, 18, 20, 18);
  island(w, r, 0, 0, 12, 0, { flowers: 0.14, grass: 0.22 });
  for (let i = 0; i < 9; i++) w.set(-2, 1 + i, -1, 'oak_log'); for (let x = -1; x <= 3; x++) w.set(x, 8, -1, 'oak_log');
  for (let dy = -2; dy <= 3; dy++) for (let dz = -5; dz <= 5; dz++) for (let dx = -6; dx <= 6; dx++) { if (Math.hypot(dx, dy * 1.4, dz) < 4.8 && r() > 0.06 && !w.get(dx, 10 + dy, -1 + dz)) w.set(dx, 10 + dy, -1 + dz, r() < 0.3 ? 'cherry_leaves' : 'leaves'); }
  for (let z = -10; z <= 10; z++) for (let x = -10; x <= 10; x++) if (r() < 0.05 && w.get(x, 0, z) && !w.get(x, 1, z)) w.set(x, 1, z, 'pink_petals');
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u }));
  const sw = new World(0, 0, 0, 3, 6, 1); for (let y = 1; y < 6; y++) { sw.set(0, y, 0, 'chain'); sw.set(2, y, 0, 'chain'); } for (let x = 0; x < 3; x++) sw.set(x, 0, 0, 'oak_slab');
  const swing = new THREE.Group(); const swm = buildWorld(sw, ctx.atlas, {}); swm.position.set(-1.5, -6, -0.5); swing.add(swm); swing.position.set(1, 8, -1); S.add(swing);
  S.add(makeSky({ top: '#3a4a88', mid: '#c08ab0', hor: '#ffbc90', sunDir: [0.5, 0.06, -1], sunCol: '#ffb070', sunSize: 0.04, stars: 0.2 }));
  S.add(makeClouds({ y: 34, cell: 8, color: '#f8c0c0', emissive: 0.55, seed: 7, thresh: 0.6 }));
  S.fog = new THREE.Fog('#c8a0b8', 40, 200); S.userData.clear = '#c8a0b8';
  const L = sun(S, '#ffc090', 2.4, [0.5, 0.25, -1]); S.add(new THREE.HemisphereLight('#d0b8e0', '#40303a', 0.95));
  const petals = parts(70, T_DOT, { size: 0.08 }); S.add(petals); const q = new THREE.Quaternion(); const pc = new THREE.Color('#f8b8d0');
  const G = GIRL(), Bo = BOY(); S.add(G, Bo); const C = cam(50);
  const seatAt = (ang) => new THREE.Vector3(0, -6 + 0.5, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), ang).add(swing.position);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 10.02; ctx.u.uTime.value = T; ctx.u.uWind.value = 0.3;
    const LEAP = 11.95, CATCH = 12.55; const amp = 0.35 + 0.3 * smooth(10.0, 11.6, T); const ang = Math.sin((T - 10.02) * 2.6 + 1.2) * amp;
    swing.rotation.x = T < LEAP ? ang : Math.sin((T - 10.02) * 2.6 + 1.2) * amp * Math.exp(-(T - LEAP) * 1.2);
    const catchPos = v3(1, 1, 2.9);
    if (T < LEAP) { const s = seatAt(ang); G.position.set(s.x, s.y - 0.75 + 2 / 16, s.z); G.rotation.set(ang, PI, 0); pose(G, { sit: true, headUp: 0.3 }); G.userData.rig.armR.rotation.x = -2.6; G.userData.rig.armL.rotation.x = -2.6;
      Bo.position.set(1, 1, -3.4); Bo.rotation.y = 0; pose(Bo, {}); act(Bo, 'push', ang < -0.1 ? 1 : 0.4); }
    else if (T < CATCH) { const f = (T - LEAP) / (CATCH - LEAP); const s0 = seatAt(Math.sin((LEAP - 10.02) * 2.6 + 1.2) * amp); const p = s0.clone().lerp(catchPos.clone().add(v3(0, 1.0, 0)), f); p.y += Math.sin(f * PI) * 1.4;
      G.position.copy(p).add(v3(0, -0.75, 0)); G.rotation.set(-0.4 * f, PI, 0); pose(G, {}); act(G, 'jump', 1);
      walkTo(Bo, v3(1, 1, -3.4), v3(1, 1, 2.5), smooth(LEAP - 0.1, CATCH - 0.05, T), 0.6); act(Bo, 'catch', smooth(12.2, CATCH, T)); }
    else { const spin = (T - CATCH) * 3.6 * (1 - smooth(14.2, 14.5, T) * 0.6); Bo.position.copy(catchPos); Bo.rotation.y = spin; pose(Bo, {}); act(Bo, 'catch', 1);
      const fwd = v3(Math.sin(spin), 0, Math.cos(spin)); G.position.copy(catchPos).addScaledVector(fwd, 0.45).add(v3(0, 0.55, 0)); G.rotation.set(0, spin + PI / 2, -PI / 2 + 0.25, 'YXZ'); pose(G, {}); act(G, 'carried'); }
    const k = clamp(lt / 4.5); const orb = lerp(1.25, 2.0, ease(k)) + smooth(12.5, 14.5, T) * 1.4; const rad = lerp(8.0, 5.4, ease(k));
    const cz = lerp(-1.5, 2.9, smooth(11.6, 12.8, T)); const p = v3(1 + Math.sin(orb) * rad, lerp(3.0, 2.2, k), cz + Math.cos(orb) * rad);
    const roll = smooth(14.15, 14.75, T) * PI * 0.6; look(C, p, v3(1, lerp(3.2, 1.7, smooth(11.6, 12.6, T)), cz), roll);
    C.getWorldQuaternion(q); for (let i = 0; i < 70; i++) { const y = 9 - ((T * 0.6 + (i * 0.618 % 1) * 10) % 10); petals.userData.set(i, v3(1 + Math.sin(i * 7.1 + T * 0.4) * 6, y, Math.cos(i * 3.3 + T * 0.3) * 6), 1, q, pc); } petals.userData.done();
    L.userData.follow(v3(1, 1, 0));
    return { focus: rad, aperture: 0.013, maxBlur: 0.008, bloom: 0.6, bloomThreshold: 0.8, exposure: 1.08, gain: [1.06, 0.98, 1.0], lift: [0, 0.01, 0.04], sat: 1.1, contrast: 1.06, ao: 0.8, zoomBlur: smooth(14.2, 14.75, T) * 0.4 };
  } };
}

// ============ 4. The giant chest opens: an inventory of boots and a dress (14.52–19.22) ============
export function k4(ctx) {
  const S = new THREE.Scene(); const r = rng(24); const w = new World(-14, -8, -14, 14, 16, 14);
  island(w, r, 0, 0, 9, 0, { flowers: 0.06, grass: 0.05 });
  // a big chest built from blocks: planks body, dark rim, iron latch
  for (let y = 1; y <= 3; y++) for (let z = -2; z <= 1; z++) for (let x = -3; x <= 3; x++) if (x === -3 || x === 3 || z === -2 || z === 1 || y === 1) w.set(x, y, z, (y === 3 || x === -3 || x === 3) ? 'dark_planks' : 'oak_planks');
  w.set(0, 3, 1, 'iron_block'); oak(w, r, -6, 1, -5, 5); oak(w, r, 6, 1, -4, 4, 2.4, 'cherry_leaves');
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u }));
  const lw = new World(-3, 0, -2, 4, 1, 2); for (let z = -2; z <= 1; z++) for (let x = -3; x <= 3; x++) lw.set(x, 0, z, x === -3 || x === 3 || z === -2 || z === 1 ? 'dark_planks' : 'oak_planks'); lw.set(0, 0, 1, 'iron_block');
  const lid = new THREE.Group(); const lidM = buildWorld(lw, ctx.atlas, {}); lidM.position.set(0, 0, 2); lid.add(lidM); lid.position.set(0, 4, -2); S.add(lid);
  // inventory: a wall of slots inside the chest light, items float in them
  const inv = new THREE.Group(); inv.position.set(0, 9, -3.5); S.add(inv);
  const slotM = new THREE.MeshStandardMaterial({ color: '#8b8b8b', roughness: 0.8 }), slotIn = new THREE.MeshStandardMaterial({ color: '#373737', roughness: 0.9 });
  for (let row = 0; row < 3; row++) for (let col = 0; col < 9; col++) { const fr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.12), slotM); fr.position.set((col - 4) * 1.0, (1 - row) * 1.0, 0); inv.add(fr); const ins = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.14), slotIn); ins.position.copy(fr.position); ins.position.z = 0.01; inv.add(ins); }
  const boots = makeItem(...ITEMS.boots, 0.75), dress = makeItem(...ITEMS.dress, 0.8), heart = makeItem(...ITEMS.heart, 0.7), bucket = makeItem(...ITEMS.bucket, 0.7);
  [[boots, -2, 0], [dress, 2, 0], [heart, 0, 1], [bucket, -4, -1]].forEach(([it, c, rw]) => { it.position.set(c, rw, 0.35); inv.add(it); it.userData.home = it.position.clone(); });
  const glowL = new THREE.PointLight('#ffe0a0', 12, 14, 2); glowL.position.set(0, 6, -0.5); S.add(glowL);
  S.add(makeSky({ top: '#3a4a8a', mid: '#b08ab0', hor: '#f0a080', sunDir: [0.5, 0.05, 1], sunCol: '#ff9a60', sunSize: 0.035, stars: 0.3 }));
  S.fog = new THREE.Fog('#b090a8', 40, 180); S.userData.clear = '#b090a8';
  const L = sun(S, '#ffb080', 2.0, [0.5, 0.35, 1]); S.add(new THREE.HemisphereLight('#c8b0e0', '#40302a', 0.9));
  const poof = parts(40, T_SMOKE, { size: 0.3, glow: 1.4 }); S.add(poof); const sparks = parts(40, T_DOT, { size: 0.06, glow: 2.4 }); S.add(sparks); const q = new THREE.Quaternion(); const pc = new THREE.Color('#ffffff'), yc = new THREE.Color('#fff2b0');
  const G = GIRL(), GD = GIRL_DRESS(), Bo = BOY(); S.add(G, GD, Bo); const C = cam(50);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 14.52; ctx.u.uTime.value = T;
    lid.rotation.x = -1.9 * ease(smooth(14.6, 15.4, T));
    inv.visible = T > 15.2; inv.scale.setScalar(ease(smooth(15.2, 15.9, T)));
    for (const it of [heart, bucket]) { it.rotation.y = T * 1.5; it.position.y = it.userData.home.y + Math.sin(T * 2 + it.userData.home.x) * 0.06; }
    // boots fly to him (he kneels to put them on), the dress flies to her (poof → she's in the dress)
    const bF = smooth(16.6, 17.4, T), dF = smooth(17.0, 17.8, T); const POOF = 17.8;
    Bo.position.set(-0.9, 1, 4.4); Bo.rotation.y = 0.35; G.position.set(0.8, 1, 4.2); G.rotation.y = -0.35; GD.position.copy(G.position); GD.rotation.y = G.rotation.y;
    pose(Bo, {}); if (T > 17.3) act(Bo, 'kneel', smooth(17.3, 17.7, T), { ph: T * 9 }); else act(Bo, 'lookUp', smooth(15.2, 15.8, T));
    pose(G, {}); act(G, 'lookUp', smooth(15.2, 15.8, T)); act(G, 'reach', smooth(16.8, 17.4, T)); G.visible = T < POOF; GD.visible = T >= POOF;
    pose(GD, {}); act(GD, 'twirl', smooth(POOF, POOF + 0.4, T)); GD.rotation.y = -0.35 + (T > POOF ? (T - POOF) * 5.5 * (1 - smooth(18.6, 19.0, T)) : 0);
    const bootW = new THREE.Vector3(-0.9, 1.15, 4.6), dressW = new THREE.Vector3(0.8, 2.0, 4.3);
    const homeW = (it) => inv.localToWorld(it.userData.home.clone());
    if (T > 16.6) { boots.position.copy(inv.worldToLocal(homeW(boots).lerp(bootW, ease(bF)))); boots.visible = bF < 0.98; boots.rotation.y = T * 4; }
    if (T > 17.0) { dress.position.copy(inv.worldToLocal(homeW(dress).lerp(dressW, ease(dF)))); dress.visible = dF < 0.98; dress.rotation.y = T * 4; }
    C.getWorldQuaternion(q); const pa = Math.max(0, T - POOF); for (let i = 0; i < 40; i++) { const a = i * 2.4; poof.userData.set(i, v3(0.8 + Math.cos(a) * pa * 1.6, 1.4 + Math.sin(i) * 0.6 + pa * 0.5, 4.2 + Math.sin(a) * pa * 1.6), T > POOF ? Math.max(0, 1 - pa * 1.6) * 1.4 : 0, q, pc);
      sparks.userData.set(i, v3(-0.9 + Math.cos(a + T) * 0.5, 1.0 + (i % 5) * 0.12, 4.6 + Math.sin(a + T) * 0.5), T > 17.35 && T < 18.6 ? 0.8 : 0, q, yc); } poof.userData.done(); sparks.userData.done();
    // drone: down onto the closed chest, the lid opens, fly up into the inventory, then down to them
    const p = camPath([[4, 9, 9], [1.5, 6.5, 4.5], [0, 7.5, 2.0], [0, 9, 1.6], [0.2, 4.5, 9.5], [0, 2.6, 8.8]], ease(clamp((T - 14.52) / 4.7)));
    const t = camPath([[0, 2, -0.5], [0, 2.5, -0.5], [0, 8.5, -3.5], [0, 9, -3.5], [0, 2.0, 4], [0, 1.6, 4]], ease(clamp((T - 14.52) / 4.7 * 1.02)));
    look(C, p, t); L.userData.follow(v3(0, 1, 2));
    return { focus: p.distanceTo(t), aperture: 0.012, maxBlur: 0.008, bloom: 0.7, bloomThreshold: 0.72, exposure: 1.1, gain: [1.06, 0.98, 0.98], lift: [0, 0.01, 0.04], sat: 1.1, contrast: 1.06, ao: 0.85 };
  } };
}

// ============ 5. On the cottage roof: a milk bucket splashes into the Milky Way (19.22–24.27) ============
export function k5(ctx) {
  const S = new THREE.Scene(); const r = rng(25); const w = new World(-16, -10, -16, 16, 16, 16);
  island(w, r, 0, 0, 11, 0, { flowers: 0.1, grass: 0.22 });
  cottage(w, -3, -3, 3, 2, 0, 4, [[0, 1, 2], [0, 2, 2]]); w.set(-3, 2, 0, 'pane'); w.set(3, 2, 0, 'pane'); w.set(1, 3, 2, 'lantern_mc');
  oak(w, r, -8, 1, -6, 6); oak(w, r, 7, 1, 5, 5, 2.4, 'cherry_leaves'); for (const [x, z] of [[-5, 5], [5, -6]]) w.set(x, 1, z, 'amethyst');
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.85, 0.6] }));
  const sky = makeSky({ top: '#0a0c2a', mid: '#3a2a6a', hor: '#d08aa0', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0, stars: 1.4, milky: 0, below: '#2a2040' }); S.add(sky);
  S.fog = new THREE.Fog('#4a3a6a', 40, 200); S.userData.clear = '#4a3a6a';
  const L = sun(S, '#b0a8ff', 0.8, [0.3, 1, 0.5]); S.add(new THREE.HemisphereLight('#8a7ad0', '#20182a', 1.0));
  const winL = new THREE.PointLight('#ffc070', 6, 8, 2); winL.position.set(1, 3, 3); S.add(winL);
  const milk = parts(260, T_DOT, { size: 0.09, glow: 1.6 }); S.add(milk); const q = new THREE.Quaternion(); const mc = new THREE.Color('#ffffff');
  const RIDGE = 4 + 4; // roof ridge height
  const G = GIRL_DRESS(), Bo = BOY(); S.add(G, Bo); const bucket = makeItem(...ITEMS.bucket, 0.5); const hold = holdItem(Bo, bucket, 'armR');
  const C = cam(50);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 19.22; ctx.u.uTime.value = T; const THROW = 20.4;
    for (const [ch, x] of [[G, 0.45], [Bo, -0.45]]) { ch.position.set(x, RIDGE - 0.75 + 2 / 16 + 0.5, -0.4); ch.rotation.y = 0; pose(ch, { sit: true }); }
    act(Bo, 'throwUp', smooth(19.7, THROW, T)); hold.visible = T < THROW; act(G, 'lookUp', smooth(THROW, THROW + 0.5, T) * (1 - smooth(22.3, 22.8, T)));
    Bo.userData.rig.head.rotation.x = -0.5 * smooth(THROW, THROW + 0.5, T) * (1 - smooth(22.3, 22.8, T));
    if (T > 22.4) { const k2 = smooth(22.4, 23.2, T); G.rotation.y = -0.9 * k2; Bo.rotation.y = 0.9 * k2; G.position.x = lerp(0.45, 0.24, k2); Bo.position.x = lerp(-0.45, -0.24, k2); G.userData.rig.head.rotation.x = -0.2 * k2; }
    sky.material.uniforms.milky.value = 2.4 * smooth(THROW + 0.3, 22.6, T); sky.material.uniforms.stars.value = 1.4 + smooth(THROW, 22.6, T);
    C.getWorldQuaternion(q); const a = Math.max(0, T - THROW);
    for (let i = 0; i < 260; i++) { const f = i / 260; const sp = (f * 37.3) % 1; const tr = Math.max(0, a - f * 0.6) * 5; const spread = tr * 0.12; const p = v3(-0.6 + (sp - 0.5) * spread * 2, RIDGE + 1.6 + tr * 1.1, -0.4 - tr * 1.4 + (((f * 91.7) % 1) - 0.5) * spread);
      milk.userData.set(i, p, T > THROW ? Math.max(0, 1 - a * 0.45) * (0.6 + (i % 4) * 0.25) : 0, q, mc); } milk.userData.done();
    const k = ease(clamp(lt / 5)); const rise = ease(smooth(22.8, 24.3, T));
    const p = v3(lerp(3.5, 1.6, k), lerp(RIDGE + 0.6, RIDGE + 1.4, k) + rise * 6, lerp(6.5, 4.2, k) + rise * 3); const t = v3(0, RIDGE + 1.4 + smooth(THROW, 21.5, T) * 5 * (1 - smooth(22.2, 22.8, T)) + rise * 10, -0.4 - smooth(THROW, 21.5, T) * 6 * (1 - smooth(22.2, 22.8, T)));
    look(C, p, t); L.userData.follow(v3(0, RIDGE, 0));
    return { focus: p.distanceTo(v3(0, RIDGE + 1, -0.4)), aperture: 0.012, maxBlur: 0.008, bloom: 0.9, bloomThreshold: 0.62, exposure: 1.2, gain: [1.02, 0.98, 1.06], lift: [0.01, 0.0, 0.06], sat: 1.12, contrast: 1.07, ao: 0.8 };
  } };
}

// ============ 6. Dancing on the moon, the world far below (24.27–29.46) ============
export function k6(ctx) {
  const S = new THREE.Scene(); const r = rng(26); const w = new World(-12, -8, -12, 12, 4, 12);
  for (let z = -9; z <= 9; z++) for (let x = -9; x <= 9; x++) { if (Math.max(Math.abs(x), Math.abs(z)) > 9) continue; const crater = Math.hypot(x - 4, z + 3) < 2.2 || Math.hypot(x + 5, z - 4) < 1.6;
    for (let y = -7; y <= (crater ? -1 : 0); y++) w.set(x, y, z, r() < 0.2 ? 'smooth_stone' : r() < 0.5 ? 'white' : 'quartz'); }
  for (const [x, z] of [[-6, -6], [6, 6], [-6, 6], [6, -6]]) { w.set(x, 1, z, 'end_rod'); }
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u }));
  const ew = new World(-14, -8, -14, 14, 8, 14); island(ew, r, 0, 0, 10, 0, { flowers: 0.1, grass: 0.2 }); cottage(ew, -2, -2, 2, 2, 0, 3); oak(ew, r, 5, 1, 3, 4);
  const earth = buildWorld(ew, ctx.atlas, { uniforms: ctx.u }); earth.position.set(10, -70, -40); S.add(earth);
  S.add(makeSky({ top: '#020310', mid: '#060a24', hor: '#10163a', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0, stars: 2.2, milky: 1.6 }));
  S.fog = new THREE.Fog('#060a1e', 80, 400); S.userData.clear = '#060a1e';
  const L = sun(S, '#dfe8ff', 2.2, [0.4, 0.8, 0.6], 14); S.add(new THREE.HemisphereLight('#8090d0', '#202030', 0.7));
  const G = GIRL_DRESS(), Bo = BOY_FORMAL(); S.add(G, Bo); const C = cam(52);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 24.27;
    // waltz box-step: the pair turns while travelling around a small square, feet stepping in time
    const beat = (T - 24.6) * 1.6; const box = [v3(0.6, 1, 0.6), v3(-0.6, 1, 0.6), v3(-0.6, 1, -0.6), v3(0.6, 1, -0.6)];
    const i0 = Math.floor(Math.max(0, beat)) % 4, f = ease(Math.max(0, beat) % 1); const c = box[i0].clone().lerp(box[(i0 + 1) % 4], f);
    const ang = (T - 24.6) * 1.3; faceEach(G, Bo, c, ang, 0.55);
    for (const ch of [G, Bo]) { pose(ch, { danceHold: true }); const st = Math.sin(beat * PI); ch.userData.rig.legR.rotation.x = st * 0.35; ch.userData.rig.legL.rotation.x = -st * 0.35; ch.position.y += Math.abs(st) * 0.035; }
    if (T > 28.3) act(G, 'twirl', smooth(28.3, 28.7, T));
    // drone: rise from far below past the floating world, up to the moon, then circle the dancers
    const up = ease(clamp((T - 24.27) / 2.0)); const orb = (T - 25.8) * 0.5;
    const p = T < 26.3 ? v3(lerp(14, 6, up), lerp(-60, 4.5, up), lerp(-20, 7, up)) : v3(Math.sin(orb) * 6.2, 3.4 + Math.sin(T) * 0.2, Math.cos(orb) * 6.2);
    const t = T < 26.3 ? v3(0, lerp(-30, 1.5, up), 0) : v3(0, 1.7, 0);
    look(C, p, t); L.userData.follow(v3(0, 0, 0));
    return { focus: p.distanceTo(t), aperture: 0.012, maxBlur: 0.008, bloom: 0.7, bloomThreshold: 0.75, exposure: 1.1, gain: [0.98, 1.0, 1.06], lift: [-0.01, 0.01, 0.06], sat: 1.06, contrast: 1.1, ao: 0.85 };
  } };
}

// ============ 7. His open hand · note blocks pop out of the ground into a band (29.46–33.64) ============
export function k7(ctx) {
  const S = new THREE.Scene(); const r = rng(27); const w = new World(-14, -10, -14, 14, 10, 14);
  island(w, r, 0, 0, 10, 0, { flowers: 0.12, grass: 0.2 });
  for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) if (w.get(x, 1, z)) w.set(x, 1, z, 'air');
  for (const [x, z] of [[-6, -3], [6, -2]]) { for (let y = 1; y <= 3; y++) w.set(x, y, z, 'spruce_fence'); w.set(x, 4, z, 'lantern_mc'); }
  oak(w, r, -7, 1, 5, 5); oak(w, r, 7, 1, 5, 5, 2.4, 'cherry_leaves');
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.9, 0.7] }));
  const nbs = []; const ring = 9; const nbMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const nbWorld = new World(0, 0, 0, 1, 1, 1); nbWorld.set(0, 0, 0, 'note_block'); const jbWorld = new World(0, 0, 0, 1, 1, 1); jbWorld.set(0, 0, 0, 'jukebox');
  for (let i = 0; i < ring; i++) { const a = PI + (i / (ring - 1) - 0.5) * PI * 1.1; const g = new THREE.Group(); const m = buildWorld(i === 4 ? jbWorld : nbWorld, ctx.atlas, {}); m.position.set(-0.5, 0, -0.5); g.add(m); g.position.set(Math.sin(a) * 4.2, 1, Math.cos(a) * 4.2 - 1); S.add(g); nbs.push(g); }
  S.add(makeSky({ top: '#05081e', mid: '#121a40', hor: '#4a2a5a', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0, stars: 1.3, milky: 0.6 }));
  S.fog = new THREE.Fog('#1a1838', 40, 180); S.userData.clear = '#1a1838';
  const L = sun(S, '#b0b8ff', 1.0, [0.2, 1, 0.6]); S.add(new THREE.HemisphereLight('#7a7ac0', '#141018', 0.85));
  const key = new THREE.PointLight('#ffd8b0', 10, 10, 2); key.position.set(0.5, 3.5, 3.2); S.add(key);
  for (const [x, z] of [[-6, -3], [6, -2]]) { const p = new THREE.PointLight('#ffb060', 5, 8, 2); p.position.set(x + 0.5, 4.5, z + 0.5); S.add(p); }
  const notes = parts(90, T_NOTE, { size: 0.32, glow: 2.2 }); S.add(notes); const q = new THREE.Quaternion(); const nc = new THREE.Color();
  const G = GIRL_DRESS(), Bo = BOY_FORMAL(); S.add(G, Bo); const C = cam(50);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 29.46;
    nbs.forEach((g, i) => { const t0 = 30.3 + i * 0.32; const k = smooth(t0, t0 + 0.22, T); g.position.y = 1 - 1 + k + Math.max(0, Math.sin((T - t0) * 9)) * 0.06 * k; g.scale.setScalar(Math.max(0.01, k)); g.visible = k > 0.01; });
    Bo.position.set(-0.5, 1, 1.2); Bo.rotation.y = PI / 2 + 0.3; pose(Bo, {}); act(Bo, 'reach', smooth(29.6, 30.1, T));
    const take = smooth(31.4, 32.0, T); G.position.set(lerp(1.8, 0.35, take), 1, lerp(1.9, 1.3, take)); G.rotation.y = -PI / 2 - 0.2;
    if (take > 0 && take < 1) walkTo(G, v3(1.8, 1, 1.9), v3(0.35, 1, 1.3), take, 0.4); else pose(G, {}); G.rotation.y = -PI / 2 - 0.2; act(G, 'take', smooth(31.7, 32.1, T));
    if (T > 32.4) { const sp = (T - 32.4) * 2.0; faceEach(G, Bo, v3(-0.05, 1, 1.25), sp + PI / 2, 0.55); pose(G, { danceHold: true }); pose(Bo, { danceHold: true }); }
    // drone: right in front of his open hand (first beat), then rise and pull back to see the band form
    const k = clamp(lt / 3.0); const p = camPath([[0.9, 1.65, 1.35], [2.4, 2.4, 4.4], [2.6, 3.0, 6.4], [1.0, 2.6, 6.4], [0.2, 2.2, 5.2]], ease(k));
    const t = camPath([[-0.4, 1.55, 1.25], [-0.4, 1.6, 1.25], [0, 1.4, 0], [0, 1.5, 0.5], [0, 1.6, 1.25]], ease(k));
    look(C, p, t);
    C.getWorldQuaternion(q); for (let i = 0; i < 90; i++) { const src = nbs[i % ring]; const t0 = 30.3 + (i % ring) * 0.32; const age = ((T - t0) * 0.8 + (i / ring | 0) * 0.17) % 1.6; const hue = ((i * 0.11 + T * 0.1) % 1);
      notes.userData.set(i, src.position.clone().add(v3(Math.sin(i * 3.7 + age * 3) * 0.5, 1.0 + age * 2.2, Math.cos(i * 1.7) * 0.4)), T > t0 + 0.2 ? (1 - age / 1.6) : 0, q, nc.setHSL(hue, 0.9, 0.62)); } notes.userData.done();
    L.userData.follow(v3(0, 1, 0));
    return { focus: p.distanceTo(t), aperture: 0.014, maxBlur: 0.009, bloom: 0.85, bloomThreshold: 0.62, exposure: 1.22, gain: [1.04, 0.98, 1.02], lift: [0, 0.01, 0.05], sat: 1.12, contrast: 1.07, ao: 0.85 };
  } };
}

// ============ 8. Fireflies swirl into a staircase of light they climb (33.64–38.57) ============
export function k8(ctx) {
  const S = new THREE.Scene(); const r = rng(28); const w = new World(-14, -10, -14, 14, 24, 14);
  island(w, r, 0, 0, 10, 0, { flowers: 0.08, grass: 0.3 });
  for (let i = 0; i < 26; i++) { const x = ((r() - 0.5) * 16) | 0, z = ((r() - 0.5) * 16) | 0; if (w.get(x, 0, z) && Math.hypot(x, z) > 2.5) w.set(x, 1, z, 'firefly_bush'); }
  w.set(-2, 1, 1, 'oak_fence'); w.set(-2, 2, 1, 'lantern_mc'); oak(w, r, -7, 1, -5, 6); oak(w, r, 6, 1, -6, 5);
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.9, 0.7] }));
  // the staircase: glowing slab steps that appear one by one, spiralling up
  const steps = []; const stepW = new World(0, 0, 0, 1, 1, 1); stepW.set(0, 0, 0, 'sea_lantern');
  for (let i = 0; i < 16; i++) { const a = i * 0.55; const g = new THREE.Group(); const m = buildWorld(stepW, ctx.atlas, { glowTint: [0.4, 0.46, 0.32] }); m.position.set(-0.5, -0.5, -0.5); g.add(m); g.scale.set(1.2, 0.5, 1.2); g.position.set(Math.cos(a) * 2.2, 1.25 + i * 0.5, Math.sin(a) * 2.2); g.userData.a = a; S.add(g); steps.push(g); }
  S.add(makeSky({ top: '#03051a', mid: '#0a1236', hor: '#1e2450', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0, stars: 1.6, milky: 1.0 }));
  S.fog = new THREE.Fog('#0c1230', 40, 180); S.userData.clear = '#0c1230';
  const L = sun(S, '#c0d0ff', 0.9, [-0.1, 0.6, -1]); S.add(new THREE.HemisphereLight('#4a5aa0', '#0a0a12', 0.7));
  const lan = new THREE.PointLight('#ffc070', 6, 8, 2); lan.position.set(-1.5, 2.6, 1.5); S.add(lan);
  const ff = parts(260, T_DOT, { size: 0.04, glow: 1.8 }); S.add(ff); const q = new THREE.Quaternion(); const fc = new THREE.Color('#e8ff70');
  const glow = new THREE.PointLight('#d8ff80', 3, 8, 2); S.add(glow);
  const G = GIRL_DRESS(), Bo = BOY_FORMAL(); S.add(G, Bo); const C = cam(52);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 33.64;
    steps.forEach((g, i) => { const t0 = 34.4 + i * 0.13; g.visible = T > t0; const k = smooth(t0, t0 + 0.25, T); g.scale.set(1.2 * k, 0.5 * k, 1.2 * k); });
    // they walk to the first step, then climb hand in hand (feet land on each step)
    const climb = clamp((T - 35.3) / 3.1) * 11; const si = Math.floor(climb), sf = climb - si;
    const stepPos = (i) => { const s = steps[Math.min(15, Math.max(0, i))]; return s.position.clone().add(v3(0, 0.25, 0)); };
    if (T < 35.3) { const k = smooth(34.0, 35.3, T); walkTo(Bo, v3(-1.2, 1, 2.2), stepPos(0).add(v3(-0.25, 0, 0.25)), k, 0.45, { holdHandR: true }); walkTo(G, v3(-0.6, 1, 2.5), stepPos(0).add(v3(0.25, 0, 0.35)), k, 0.45, { holdHand: true }); }
    else { for (const [ch, off, hand] of [[Bo, -0.22, 'holdHandR'], [G, 0.22, 'holdHand']]) { const a = stepPos(si), b = stepPos(si + 1); const p = a.lerp(b, ease(sf)); p.y += Math.sin(sf * PI) * 0.18; const tang = steps[Math.min(15, si)].userData.a + PI / 2;
      ch.position.copy(p).add(v3(Math.cos(tang - PI / 2) * off, 0, Math.sin(tang - PI / 2) * off)); ch.rotation.y = -steps[Math.min(15, si)].userData.a; pose(ch, { walk: 0.5, phase: climb * PI, [hand]: true }); } }
    const orb = -0.4 + (T - 33.64) * 0.42; const h = 2.2 + Math.max(0, climb) * 0.45; const p = v3(Math.sin(orb) * 6.0, h + 1.2, Math.cos(orb) * 6.0); const t = v3(0, h, 0);
    look(C, p, t);
    C.getWorldQuaternion(q); for (let i = 0; i < 260; i++) { const a = i * 2.39996 + T * (0.3 + (i % 7) * 0.05); const rad = 0.8 + (i % 23) * 0.2; const y = 0.8 + ((i * 0.37 + T * 0.5) % 9);
      const pull = smooth(34.0, 35.0, T); const pp = v3(Math.cos(a) * rad, y, Math.sin(a) * rad).lerp(v3(Math.cos(a) * 2.3, 1 + (i % 16) * 0.5, Math.sin(a) * 2.3), pull * 0.5);
      ff.userData.set(i, pp, (0.5 + 0.5 * Math.sin(T * (3 + (i % 5)) + i)) * 1.1, q, fc); } ff.userData.done();
    glow.position.set(0, h + 0.5, 0); L.userData.follow(v3(0, 1, 0));
    return { focus: p.distanceTo(t), aperture: 0.014, maxBlur: 0.009, bloom: 0.55, bloomThreshold: 0.82, exposure: 1.05, gain: [1.0, 1.02, 1.06], lift: [-0.01, 0.01, 0.06], sat: 1.1, contrast: 1.08, ao: 0.8 };
  } };
}

// ============ 9. At the top: she pulls him into the last kiss (38.57–40.6) ============
export function k9(ctx) {
  const S = new THREE.Scene(); const r = rng(29); const w = new World(-24, -10, -24, 24, 6, 24);
  const heart = (x, z) => { const X = x / 9, Z = -z / 9 + 0.15; return (X * X + Z * Z - 1) ** 3 - X * X * Z * Z * Z < 0; };
  island(w, r, 0, 0, 14, 0, { flowers: 0, grass: 0.2 });
  for (let z = -14; z <= 14; z++) for (let x = -14; x <= 14; x++) if (heart(x, z) && w.get(x, 0, z)) { w.set(x, 1, z, r() < 0.6 ? 'rose' : 'flower_pink'); }
  for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) w.set(x, 1, z, 'pink_petals');
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u }));
  S.add(makeSky({ top: '#1a1a48', mid: '#6a4a8a', hor: '#f0a0b0', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0, stars: 1.0, milky: 0.8 }));
  S.fog = new THREE.Fog('#7a5a8a', 40, 200); S.userData.clear = '#7a5a8a';
  const L = sun(S, '#ffd0e0', 1.8, [0.3, 1, 0.4]); S.add(new THREE.HemisphereLight('#c8a8e0', '#302030', 1.0));
  const hearts = parts(46, T_HEART, { size: 0.28, glow: 1.6 }); S.add(hearts); const q = new THREE.Quaternion();
  const G = GIRL_DRESS(), Bo = BOY_FORMAL(); S.add(G, Bo); const C = cam(48);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 38.57; ctx.u.uTime.value = T;
    faceEach(G, Bo, v3(0, 1, 0), 0.3, lerp(0.7, 0.42, smooth(38.6, 39.3, T))); kiss(G, Bo, smooth(38.9, 39.5, T));
    const rise = ease(smooth(39.4, 40.6, T)); const p = v3(lerp(2.0, 0.05, rise), lerp(2.0, 26, rise), lerp(3.3, 0.3, rise)); const t = v3(0, lerp(1.7, 0, rise), 0);
    look(C, p, t);
    C.getWorldQuaternion(q); for (let i = 0; i < 46; i++) { const age = ((T - 39.0) * 0.8 + i * 0.07) % 1.4; hearts.userData.set(i, v3(Math.sin(i * 2.3) * 0.5, 2.2 + age * 1.6, Math.cos(i * 1.9) * 0.4), T > 39.0 ? (1 - age / 1.4) : 0, q); } hearts.userData.done();
    L.userData.follow(v3(0, 1, 0));
    return { focus: lerp(2.2, 26, rise), aperture: lerp(0.016, 0.004, rise), maxBlur: 0.009, bloom: 0.8, bloomThreshold: 0.65, exposure: 1.15, gain: [1.06, 0.98, 1.02], lift: [0.01, 0.0, 0.05], sat: 1.1, contrast: 1.06, ao: 0.8 };
  } };
}
