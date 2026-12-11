// Hong Kong v2 (portrait 9:16). Six scenes built from Minecraft-style block types.
import * as THREE from 'three';
import { World, B, buildWorld } from './world.js';
import { makeCharacter, pose, paintExtra } from './character.js';
import { girl, boy } from './scenes.js';
import { makeSky, makeClouds, makeWater, makeRain, makeFlutter, clamp, smooth, lerp, ease, camPath, v3 } from './engine.js';
import { tbox, cbox, neonSign, wallSign, makeTower, tileTex, makeTaxi } from './props.js';
import { rng } from './tex.js';

const PI = Math.PI;
const cam = (fov = 56) => new THREE.PerspectiveCamera(fov, 9 / 16, 0.1, 1500);
function sun(S, color, intensity, dir, size = 30, res = 2048) {
  const l = new THREE.DirectionalLight(color, intensity); l.castShadow = true; l.shadow.mapSize.set(res, res);
  const c = l.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 1; c.far = 300; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03; l.shadow.radius = 3;
  l.userData.dir = new THREE.Vector3(...dir).normalize(); S.add(l); S.add(l.target);
  l.userData.follow = (p) => { l.position.copy(p).addScaledVector(l.userData.dir, 140); l.target.position.copy(p); };
  return l;
}
// walk cycle locked to distance travelled, so feet don't slide; small body bob
function stride(ch, dist, amp, moving, extra = {}) {
  const stepLen = 4 * 0.75 * Math.sin(Math.max(0.05, amp)); const phase = (dist / stepLen) * PI * 2;
  pose(ch, { walk: amp * moving, phase, ...extra }); ch.position.y += Math.abs(Math.sin(phase)) * 0.045 * moving;
  ch.userData.rig.body.rotation.x += 0.05 * moving;
}
const look = (c, p, t, roll = 0) => { c.position.copy(p); c.up.set(0, 1, 0); c.lookAt(t); if (roll) c.rotateZ(roll); };
const shake = (t, amt) => v3(Math.sin(t * 13.1) * amt + Math.sin(t * 29.7) * amt * 0.4, Math.cos(t * 11.3) * amt + Math.sin(t * 23.9) * amt * 0.4, 0);
function hug(ch, side) { // side: +1 girl, -1 boy
  const R = ch.userData.rig; pose(ch, {});
  R.armR.rotation.set(-1.35, 0, 0.55); R.armL.rotation.set(-1.35, 0, -0.55);
  R.head.rotation.set(side > 0 ? 0.25 : -0.05, side * 0.25, side * 0.1); R.body.rotation.x = side > 0 ? 0.06 : -0.02;
}
// burst of small pieces (glass shards / debris)
function makeBurst(n, { size = 0.12, color = '#cfe8ff', glow = 0, seed = 1, speed = 4, opacity = 0.8 } = {}) {
  const r = rng(seed); const P = []; for (let i = 0; i < n; i++) { const a = r() * PI * 2, e = r() * PI - PI / 2; const s = speed * (0.4 + r()); P.push({ vx: Math.cos(a) * Math.cos(e) * s, vy: Math.sin(e) * s, vz: Math.sin(a) * Math.cos(e) * s, rx: r() * 9, ry: r() * 9, k: 0.4 + r() }); }
  const m = glow ? new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(glow), transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color, roughness: 0.05, metalness: 0.4, transparent: true, opacity, side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size * 0.7), m, n); im.frustumCulled = false; const o = new THREE.Object3D();
  im.userData.update = (a, origin, g = -6) => { im.visible = a > 0; for (let i = 0; i < n; i++) { const p = P[i]; o.position.set(origin.x + p.vx * a, origin.y + p.vy * a + 0.5 * g * a * a, origin.z + p.vz * a); o.rotation.set(p.rx * a, p.ry * a, 0); o.scale.setScalar(p.k); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.instanceMatrix.needsUpdate = true; };
  return im;
}
// building row facing a street that runs along z. side -1 = left (x<0), +1 = right
function buildRow(w, r, { side, xf, depth = 6, z0, z1, base = () => 0, hMin = 10, hMax = 26, mats, signs, signTxt, signCol, signChance = 0.6, shopLit = 0.6 }) {
  const out = [];
  for (let z = z0; z > z1;) {
    const len = 4 + ((r() * 5) | 0), h = hMin + ((r() * (hMax - hMin)) | 0), f = mats[(r() * mats.length) | 0];
    for (let zz = z; zz > z - len && zz > z1; zz--) { const b0 = Math.floor(base(zz));
      for (let y = b0 - 2; y <= b0 + h; y++) for (let d = 0; d < depth; d++) {
        const x = xf + side * d; let b = f; const ly = y - b0;
        if (d === 0 && ly >= 1) {
          if (ly <= 3) b = ly === 3 ? 'dark_metal' : (((zz - z) % 3 + 3) % 3 === 0 ? f : (r() < shopLit ? 'win_lit' : 'glass'));
          else if ((ly - 4) % 3 !== 2 && ((zz % 2) + 2) % 2 === 0) b = r() < 0.45 ? 'win_lit' : 'win_dark';
          else if (r() < 0.03) b = 'paper_wall';
        }
        w.set(x, y, zz, b);
      }
      if (r() < 0.25) { const y = b0 + 5 + ((r() * (h - 6)) | 0); if (!w.get(xf - side, y, zz)) w.set(xf - side, y, zz, r() < 0.5 ? 'ac' : 'iron_bars'); }
    }
    if (signs && r() < signChance) out.push({ z: z - 1 - ((r() * Math.max(1, len - 2)) | 0), y: Math.floor(base(z)) + 4 + r() * Math.min(10, h - 6), h });
    z -= len;
  }
  return out;
}
function hangSigns(S, list, side, xf, r, txts, cols, swayList, { scale = 1 / 16 * 1.5, extra = 1.5 } = {}) {
  for (const s of list) {
    const txt = txts[(r() * txts.length) | 0], col = cols[(r() * cols.length) | 0]; const sg = neonSign(txt, col, { vertical: r() < 0.75, scale: scale * (0.8 + r() * 0.5) });
    const [sw, sh] = sg.userData.size; const e = r() * extra; const piv = new THREE.Group(); sg.rotation.y = PI / 2; sg.position.set(-side * (sw / 2 + 0.25 + e), -sh / 2, 0); piv.add(sg);
    const arm = cbox(sw + 0.3 + e, 0.07, 0.07, '#1a1a1a'); arm.position.set(-side * ((sw + e) / 2 + 0.15), 0.03, 0); piv.add(arm);
    piv.position.set(xf + (side < 0 ? 1 : 0), s.y + sh / 2, s.z + 0.5); piv.userData.ph = r() * 6; S.add(piv); swayList.push(piv);
  }
}
const WALLS = ['cream', 'teal', 'pink', 'brick', 'white', 'terracotta', 'c_light_gray', 'smooth_sandstone', 'c_cyan', 'quartz', 'andesite', 'c_light_blue'];
const SHOP = ['茶餐廳', '酒家', '大藥房', '金行', '冰室', '麻雀館', '旅館', '押', '海鮮', '涼茶', '麵家', '士多', '電器', '糖水', '燒臘', '眼鏡', '找換'];
const NEON = ['#ff3a6a', '#3ff0ff', '#ffd84a', '#ff4fa8', '#4aff7a', '#ff5a2a', '#b06aff'];

// ============ 1. VOID EMBRACE (0–4 s) ============
export function sVoid(ctx) {
  const S = new THREE.Scene(); S.userData.clear = '#02030a'; S.fog = new THREE.Fog('#02030a', 30, 160);
  const sky = makeSky({ top: '#010208', mid: '#050a1c', hor: '#101a3a', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0, stars: 1.6, below: '#02030a' }); S.add(sky);
  const water = makeWater(500, { color: '#010309', y: 0, tint: 0.18, strength: 0.012, res: 720 }); S.add(water);
  const G = girl(), Bo = boy(); S.add(G, Bo); G.position.set(0.2, 0, 0); G.rotation.y = -PI / 2; Bo.position.set(-0.2, 0, 0); Bo.rotation.y = PI / 2;
  const rim = new THREE.PointLight('#ff8a40', 14, 10, 2); rim.position.set(0, 2.4, -1.6); S.add(rim);
  const fill = new THREE.PointLight('#7a9cff', 6, 12, 2); fill.position.set(0.5, 1.6, 2.6); S.add(fill);
  S.add(new THREE.HemisphereLight('#203060', '#000000', 0.25));
  const embers = makeFlutter(320, { size: 0.045, color: '#ffa850', glow: 3.2, seed: 21, area: [7, 6, 7] }); S.add(embers);
  // floating glowing blocks far away
  const r = rng(5); const floats = [];
  for (let i = 0; i < 26; i++) { const t = ['sea_lantern', 'glowstone', 'redstone_lamp'][i % 3]; const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: tileTex(t), color: new THREE.Color(1.6, 1.6, 1.6) })); const a = r() * PI * 2, d = 14 + r() * 40; b.position.set(Math.cos(a) * d, 2 + r() * 14, Math.sin(a) * d); b.scale.setScalar(0.6 + r() * 1.2); b.userData.ph = r() * 6; S.add(b); floats.push(b); }
  // particle bird
  const bird = new THREE.Group(); const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.3, 1.8) }); const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.35), bm); bird.add(body);
  const wings = [-1, 1].map((s) => { const wg = new THREE.Group(); for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.14 - i * 0.012), bm); c.position.set(s * (0.1 + i * 0.1), 0, -i * 0.02); wg.add(c); } bird.add(wg); return wg; });
  S.add(bird);
  const C = cam(52);
  return { scene: S, camera: C, update(lt) {
    const T = lt; water.material.uniforms.time.value = T + 2; ctx.u.uTime.value = T;
    hug(G, 1); hug(Bo, -1); const breathe = Math.sin(T * 2) * 0.01; G.userData.rig.body.position.y += breathe; Bo.userData.rig.body.position.y += breathe;
    embers.userData.update(T + 4, v3(0, 0, 0), [0.15, 0.05], -0.45);
    floats.forEach((b) => { b.position.y += Math.sin(T * 0.8 + b.userData.ph) * 0.004; b.rotation.y = T * 0.3 + b.userData.ph; b.rotation.x = T * 0.2; });
    const bp = camPath([[-6, 3.2, 3], [-1.5, 2.3, 1.4], [2.5, 2.0, -0.5], [7, 3.5, -3]], clamp((T - 0.6) / 3.0)); bird.position.copy(bp); bird.lookAt(camPath([[-6, 3.2, 3], [-1.5, 2.3, 1.4], [2.5, 2.0, -0.5], [7, 3.5, -3]], clamp((T - 0.55) / 3.0) + 0.02)); bird.rotateY(PI);
    wings.forEach((wg, i) => (wg.rotation.z = (i ? -1 : 1) * Math.sin(T * 14) * 0.6));
    const a = lerp(0.4, -0.5, ease(clamp(T / 4))); const rad = lerp(5.6, 4.4, ease(clamp(T / 4)));
    const tilt = smooth(3.45, 4.15, T); // horizon tilt for the match-cut
    const p = v3(Math.sin(a) * rad, lerp(1.0, 1.35, clamp(T / 4)) - tilt * 0.4, Math.cos(a) * rad).add(shake(T, 0.01));
    look(C, p, v3(0, 1.15 - tilt * 0.6, 0), tilt * PI / 2);
    return { focus: rad, aperture: 0.016, maxBlur: 0.009, bloom: 0.95, bloomThreshold: 0.55, bloomRadius: 0.7, exposure: 1.12, gain: [1.06, 0.98, 1.02], lift: [-0.01, 0.0, 0.05], sat: 1.12, contrast: 1.1, vig: 0.55, zoomBlur: tilt * 0.3 };
  } };
}

// ============ 2. HELIPAD AT DAWN (4–7.6 s) ============
export function sHelipad(ctx) {
  const S = new THREE.Scene(); const r = rng(42);
  const w = new World(-13, -4, -13, 13, 4, 13);
  for (let z = -12; z <= 12; z++) for (let x = -12; x <= 12; x++) {
    const d = Math.hypot(x, z); w.set(x, -1, z, 'andesite');
    w.set(x, 0 - 1, z, d < 8.5 ? (d > 6.6 && d < 7.6 ? 'c_yellow' : 'smooth_stone') : 'deepslate');
    if (Math.max(Math.abs(x), Math.abs(z)) === 12 && z !== 12) { w.set(x, 0, z, 'andesite'); w.set(x, 1, z, 'iron_bars'); }
    if (d > 8.4 && d < 8.9 && ((x + z) & 1)) w.set(x, 0, z, 'sea_lantern');
  }
  for (let z = -3; z <= 3; z++) { w.set(-2, -1, z, 'white'); w.set(2, -1, z, 'white'); } w.set(-1, -1, 0, 'white'); w.set(0, -1, 0, 'white'); w.set(1, -1, 0, 'white');
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [0.7, 0.8, 0.9] }));
  const wet = makeWater(25, { color: '#585e6c', y: 0.005, tint: 0.82, strength: 0.004, res: 512 }); S.add(wet);
  const core = makeTower(7, 25, 220, { litFrac: 0.15, facade: '#9aa3b2', mode: 'dusk' }); core.position.set(0, -220 - 1, 0); core.position.y = -1 - 110; S.add(core);
  // sea of block towers below, tops below the roof
  for (let i = 0; i < 150; i++) { const a = r() * PI * 2, d = 70 + r() * 300; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > 30 && Math.abs(x) < 40) continue;
    const h = 120 + r() * 160; const top = -18 + r() * 70 - d * 0.04; const t = makeTower(i * 11 + 3, 10 + r() * 14, h, { litFrac: 0.18, facade: ['#8f97a3', '#a7a9a8', '#7b8694', '#b3aea4', '#c2b5a8'][(r() * 5) | 0], mode: 'dusk' }); t.position.set(x, top - h / 2, z); S.add(t); }
  for (let i = 0; i < 20; i++) { const hh = 80 + r() * 140; const m = cbox(90, hh, 50, '#8a7a90', { rough: 1 }); m.position.set(-700 + i * 75, -120 + hh / 2, -650 - r() * 80); S.add(m); }
  S.add(makeSky({ top: '#4f6fa6', mid: '#aebbdc', hor: '#f6b8a8', sunDir: [0.55, 0.05, -1], sunCol: '#ffd2a0', sunSize: 0.032, below: '#c9b8c8' }));
  S.add(makeClouds({ y: 70, cell: 14, color: '#f3c8c8', emissive: 0.55, seed: 9, thresh: 0.6 }));
  S.fog = new THREE.Fog('#b9c3e0', 140, 950); S.userData.clear = '#b9c3e0';
  const L = sun(S, '#ffd2b4', 2.4, [0.55, 0.12, -1], 16); S.add(new THREE.HemisphereLight('#c8d8ff', '#6a5a5a', 0.95));
  const G = girl(), Bo = boy(); S.add(G, Bo);
  const C = cam(56);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 4; wet.material.uniforms.time.value = T; ctx.u.uTime.value = T;
    // embrace -> turn -> step apart toward the edge
    const ap = smooth(4.7, 7.2, T), turn = smooth(4.5, 5.0, T);
    G.position.set(lerp(0.2, 2.4, ap), 0, lerp(-6, -8.6, ap)); Bo.position.set(lerp(-0.2, -2.4, ap), 0, lerp(-6, -8.6, ap));
    G.rotation.y = lerp(-PI / 2, PI - 0.25, turn); Bo.rotation.y = lerp(PI / 2, PI + 0.25, turn);
    if (T < 4.5) { hug(G, 1); hug(Bo, -1); } else { const mv = clamp(Math.min(ap, 1 - ap) * 10); stride(G, ap * 3.4, 0.5, mv, { headDown: 0.5, slump: 0.4 }); stride(Bo, ap * 3.4 + 0.85, 0.5, mv, { headDown: 0.4, slump: 0.3 }); }
    const unroll = 1 - smooth(4.0, 4.7, T); const drop = smooth(6.75, 7.75, T);
    let p = v3(lerp(0.6, 0, ease(clamp((T - 4) / 2.6))), lerp(3.2, 3.8, clamp((T - 4) / 2.6)), lerp(0.5, 3.0, ease(clamp((T - 4) / 2.6))));
    p.z += drop * 14; p.y -= drop * drop * 38; // fall backward off the ledge
    const tgt = v3(0, lerp(1.0, 0.6, ap) + drop * 10, -9.5 + drop * 4);
    look(C, p.add(shake(T, 0.006)), tgt, unroll * PI / 2 - drop * 0.4);
    L.userData.follow(v3(0, 0, -4));
    return { focus: Math.max(2, p.distanceTo(G.position)), aperture: 0.01, maxBlur: 0.007, bloom: 0.5, bloomThreshold: 0.88, exposure: 0.92, gain: [1.05, 1.0, 1.02], lift: [0.01, 0.01, 0.04], sat: 1.05, contrast: 1.05, zoomBlur: unroll * 0.25 + drop * 0.2 };
  } };
}

// ============ 3. MID-LEVELS ESCALATOR (7.6–13.1 s) ============
export function sEscalator(ctx) {
  const S = new THREE.Scene(); const r = rng(77); const slope = (z) => Math.max(0, -z / 3);
  const w = new World(-16, -3, -70, 16, 60, 12);
  for (let z = 11; z > -70; z--) { const b = Math.floor(slope(z));
    for (let x = -4; x <= 4; x++) for (let y = -2; y <= b; y++) w.set(x, y, z, y === b ? (Math.abs(x) <= 1 ? 'dark_metal' : Math.abs(x) === 2 ? 'andesite' : 'sidewalk') : 'stone');
    for (const x of [-2, 2]) { w.set(x, b + 1, z, 'iron_bars'); if (z % 4 === 0) for (let y = b + 1; y <= b + 4; y++) w.set(x, y, z, 'iron_block'); }
    for (let x = -2; x <= 2; x++) w.set(x, b + 5, z, z % 4 === 0 ? 'iron_block' : 'glass');
  }
  const signs = [];
  for (const side of [-1, 1]) signs.push([side, buildRow(w, r, { side, xf: side * 5, depth: 7, z0: 11, z1: -69, base: slope, hMin: 12, hMax: 30, mats: WALLS, signs: true, signChance: 1, shopLit: 0.8 })]);
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.95, 0.85] }));
  const sway = []; signs.forEach(([side, list]) => hangSigns(S, side > 0 ? list.filter((g) => g.z > -12 || g.z < -40) : list, side, side * 5, r, SHOP, NEON, sway, { extra: 0.6 }));
  // moving escalator steps
  const stepGeo = new THREE.BoxGeometry(2.6, 0.12, 0.42); const stepM = new THREE.MeshStandardMaterial({ map: tileTex('dark_metal'), metalness: 0.7, roughness: 0.35 });
  const N = 200; const steps = new THREE.InstancedMesh(stepGeo, stepM, N); steps.receiveShadow = true; S.add(steps); const so = new THREE.Object3D();
  // real-style direction sign (place name) + green payphone at the landing
  const sg = wallSign('半山扶手電梯', '#ffffff', { px: 16, scale: 0.075, bg: '#1d6b3a', glow: 1.4 }); sg.position.set(0, slope(2) + 4.4, 2.4); S.add(sg);
  const PZ = -36, PY = slope(PZ) + 1; const phone = new THREE.Group(); phone.position.set(1.6, PY, PZ); phone.scale.setScalar(1.6); S.add(phone);
  const ph = cbox(0.55, 0.9, 0.35, '#1f7a3a', { metal: 0.3, rough: 0.4 }); ph.position.y = 1.35; phone.add(ph);
  const scr = wallSign('電話', '#c8ffd8', { px: 16, scale: 0.012, bg: '#0a3a18', glow: 2.2 }); scr.position.set(0, 1.55, 0.18); phone.add(scr);
  const keys = cbox(0.3, 0.25, 0.02, '#c8c8c8'); keys.position.set(0, 1.2, 0.18); phone.add(keys); const post = cbox(0.12, 0.9, 0.12, '#333'); post.position.y = 0.45; phone.add(post);
  const pl = new THREE.PointLight('#6aff9a', 9, 6, 2); pl.position.set(1.5, PY + 1.6, PZ + 0.6); S.add(pl);
  const neonL = []; for (let i = 0; i < 4; i++) { const p = new THREE.PointLight(NEON[i], 10, 12, 2); p.position.set(i % 2 ? 3.5 : -3.5, slope(-6 - i * 9) + 5, -6 - i * 9); S.add(p); neonL.push(p); }
  const shards = makeBurst(140, { size: 0.16, seed: 4, speed: 3 }); S.add(shards);
  S.add(makeSky({ top: '#1c2c50', mid: '#3a5a8a', hor: '#8fa6cc', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0 }));
  S.fog = new THREE.FogExp2('#4a5a80', 0.016); S.userData.clear = '#4a5a80';
  const L = sun(S, '#c8d4ff', 1.2, [0.3, 1, 0.2], 20); S.add(new THREE.HemisphereLight('#90a8e0', '#3a3040', 1.2));
  const Bo = boy(); S.add(Bo); Bo.rotation.y = PI;
  const C = cam(58);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 7.6; ctx.u.uTime.value = T; ctx.u.uWind.value = 0.3;
    const off = (T * 1.3) % 0.42; for (let i = 0; i < N; i++) { const z = 10 - i * 0.42 - off; so.position.set(0, slope(z) + 0.95, z); so.rotation.set(Math.atan(1 / 3), 0, 0); so.updateMatrix(); steps.setMatrixAt(i, so.matrix); } steps.instanceMatrix.needsUpdate = true;
    sway.forEach((s) => (s.rotation.x = Math.sin(T * 1.6 + s.userData.ph) * 0.04));
    const bz = -8 - (T - 7.6) * 1.3; Bo.position.set(-0.3, slope(bz) + 1.02, bz); pose(Bo, { headDown: 0.25, armsDown: true });
    Bo.rotation.y = PI;
    // camera: drops through the glass roof, follows behind him, then rushes to the payphone screen
    const enter = clamp((T - 7.6) / 0.9), rush = smooth(12.0, 13.15, T);
    const follow = v3(0.7, slope(bz + 4.6) + 2.9, bz + 4.6);
    let p = v3(0.3, slope(bz + 2) + 9 - ease(enter) * 6.7, bz + 2).lerp(follow, ease(enter));
    const scrW = new THREE.Vector3(); scr.getWorldPosition(scrW);
    p.lerp(scrW.clone().add(v3(0, 0, 0.35)), ease(rush) * 0.985);
    const tgt = v3(-0.2, slope(bz - 4) + 1.6, bz - 4).lerp(scrW, smooth(11.5, 12.3, T));
    look(C, p.add(shake(T, 0.008)), tgt);
    shards.userData.update(T > 8.15 ? T - 8.15 : 0, v3(0.3, slope(bz + 2) + 5, bz + 2));
    L.userData.follow(v3(0, slope(bz), bz));
    return { focus: Math.max(1, p.distanceTo(Bo.position)), aperture: 0.012, maxBlur: 0.008, bloom: 0.75, bloomThreshold: 0.75, exposure: 1.25, gain: [1.0, 1.02, 1.04], lift: [-0.01, 0.02, 0.05], sat: 1.12, contrast: 1.08, zoomBlur: (1 - enter) * 0.25 + rush * 0.2 };
  } };
}

// ============ 4. DING-DING TRAM UPPER DECK (13.1–20.1 s) ============
export function sTram(ctx) {
  const S = new THREE.Scene(); const r = rng(13);
  // the city street (moves past the tram)
  const city = new THREE.Group(); S.add(city);
  const w = new World(-18, -3, -170, 18, 40, 30);
  for (let z = 29; z > -170; z--) for (let x = -18; x < 18; x++) { const ax = Math.abs(x); w.set(x, -3, z, ax < 6 ? 'asphalt' : 'sidewalk'); if ((x === -1 || x === 1) && true) w.set(x, -3, z, 'dark_metal'); }
  const sigs = []; for (const side of [-1, 1]) sigs.push([side, buildRow(w, r, { side, xf: side * 8, depth: 6, z0: 29, z1: -169, base: () => -3, hMin: 14, hMax: 32, mats: WALLS, signs: true, signChance: 0.8 })]);
  city.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.92, 0.8] }));
  const sway = []; sigs.forEach(([side, list]) => { const g = new THREE.Group(); city.add(g); hangSigns(g, list, side, side * 8, r, SHOP, NEON, sway, { extra: 2.5 }); });
  const road = makeWater(220, { color: '#07080c', y: -1.98, tint: 0.55, strength: 0.012, res: 512 }); road.geometry.dispose(); road.geometry = new THREE.PlaneGeometry(14, 220); road.position.z = -70; city.add(road);
  for (const [x, z] of [[-3.5, -30], [3.5, -70], [-3.5, -110]]) { const t = makeTaxi(); t.position.set(x, -2, z); t.rotation.y = x < 0 ? 0 : PI; city.add(t); }
  // the tram: upper deck interior + green body shell
  const tram = new THREE.Group(); S.add(tram); const L0 = 8, Wd = 2.2;
  const floor = tbox(Wd, 0.1, L0, 'dark_planks'); floor.position.set(0, -0.05, -L0 / 2); tram.add(floor);
  const roof = tbox(Wd + 0.1, 0.12, L0, 'spruce_planks'); roof.position.set(0, 2.05, -L0 / 2); tram.add(roof);
  for (const s of [-0.55, 0.55]) { const tube = cbox(0.06, 0.04, L0 - 0.6, '#fff4e0', { emissive: 1.1 }); tube.position.set(s, 1.97, -L0 / 2); tram.add(tube); }
  for (const s of [-1, 1]) {
    const lower = tbox(0.08, 0.85, L0, 'green_wool'); lower.position.set(s * Wd / 2, 0.42, -L0 / 2); tram.add(lower);
    const top = tbox(0.08, 0.3, L0, 'concrete_cream'); top.position.set(s * Wd / 2, 1.9, -L0 / 2); tram.add(top);
    for (let z = 0; z <= L0; z += 1.0) { const p = tbox(0.1, 1.05, 0.12, 'spruce_planks'); p.position.set(s * Wd / 2, 1.27, -z); tram.add(p); }
  }
  const back = tbox(Wd, 2.1, 0.1, 'concrete_cream'); back.position.set(0, 1.05, 0.05); tram.add(back);
  const frontLow = tbox(Wd, 0.85, 0.1, 'green_wool'); frontLow.position.set(0, 0.42, -L0); tram.add(frontLow);
  const fwin = new THREE.Mesh(new THREE.PlaneGeometry(Wd - 0.1, 1.05), new THREE.MeshStandardMaterial({ color: '#9fb8d0', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.18 })); fwin.position.set(0, 1.27, -L0 + 0.02); tram.add(fwin);
  const blind = wallSign('堅尼地城', '#ffffff', { px: 16, scale: 0.02, bg: '#111111', glow: 1.6 }); blind.position.set(0, 1.92, -L0 - 0.06); blind.rotation.y = PI; tram.add(blind);
  for (let row = 0; row < 6; row++) for (const s of [-1, 1]) { const z = -L0 + 1.0 + row * 1.15; const seat = tbox(0.8, 0.1, 0.45, 'spruce_planks'); seat.position.set(s * 0.6, 0.45, z); tram.add(seat); const bk = tbox(0.8, 0.5, 0.08, 'spruce_planks'); bk.position.set(s * 0.6, 0.75, z + 0.24); tram.add(bk); const leg = cbox(0.06, 0.45, 0.06, '#333'); leg.position.set(s * 0.6, 0.22, z); tram.add(leg); }
  const lowerDeck = tbox(Wd + 0.1, 2.1, L0 + 0.4, 'green_wool'); lowerDeck.position.set(0, -1.16, -L0 / 2); tram.add(lowerDeck);
  const lowWin = cbox(Wd + 0.12, 0.6, L0 - 1, '#ffd890', { emissive: 1.2 }); lowWin.position.set(0, -0.7, -L0 / 2); tram.add(lowWin);
  const pole = cbox(0.06, 2.4, 0.06, '#222'); pole.position.set(0, 2.9, -2.5); pole.rotation.x = 0.55; tram.add(pole);
  const wire = cbox(0.03, 0.03, 400, '#111'); wire.position.set(0, 3.95, -150); S.add(wire);
  const cabin = new THREE.PointLight('#fff0d8', 1.6, 6, 2); cabin.position.set(0, 1.5, -3.5); tram.add(cabin); const cabin2 = new THREE.PointLight('#fff0d8', 1.4, 5, 2); cabin2.position.set(0, 1.5, -6.6); tram.add(cabin2);
  const spark = new THREE.PointLight('#aee0ff', 0, 14, 2); spark.position.set(0, 3.8, -3.2); S.add(spark);
  const sparks = makeBurst(60, { size: 0.06, color: '#cfeaff', glow: 4, seed: 8, speed: 2.5, opacity: 1 }); S.add(sparks);
  const drops = makeFlutter(90, { size: 0.03, color: '#cfe0f0', seed: 6, area: [2, 1.1, 0.02], aspect: 2.5 }); drops.material.transparent = true; drops.material.opacity = 0.5; S.add(drops);
  const Bo = boy(); tram.add(Bo); Bo.position.set(-0.6, 0.45 - 0.75 + 2 / 16, -L0 + 1.0); Bo.rotation.y = PI;
  const rain = makeRain(3000, 30, 22, 7); S.add(rain);
  S.add(makeSky({ top: '#04050b', mid: '#0c1022', hor: '#2a1830', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0 }));
  S.fog = new THREE.FogExp2('#1a1222', 0.02); S.userData.clear = '#1a1222';
  const L = sun(S, '#8090c0', 0.3, [0.3, 1, 0.4], 14); S.add(new THREE.HemisphereLight('#4a3a6a', '#100a14', 0.5));
  const C = cam(60);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 13.1; ctx.u.uTime.value = T; road.material.uniforms.time.value = T; road.material.uniforms.rain.value = 1;
    city.position.z = (T - 13.1) * 6.5; const rock = Math.sin(T * 7) * 0.006 + Math.sin(T * 2.3) * 0.004; tram.rotation.z = rock; tram.position.y = Math.abs(Math.sin(T * 5)) * 0.01;
    sway.forEach((s) => (s.rotation.x = Math.sin(T * 1.8 + s.userData.ph) * 0.05));
    pose(Bo, { sit: true, headTurn: 0.15 + Math.sin(T * 0.5) * 0.05, headDown: 0.1 });
    // overhead electric sparks
    let sp = 0; for (const s of [15.0, 17.55, 18.9]) sp = Math.max(sp, Math.exp(-Math.max(0, T - s) * 9) * (T >= s ? 1 : 0)); spark.intensity = sp * 60;
    const lastS = [15.0, 17.55, 18.9].filter((s) => T >= s).pop(); sparks.userData.update(lastS && T - lastS < 0.45 ? T - lastS : 0, v3(0, 3.85, -3.2), -9);
    drops.userData.update(T, v3(0, 1.0, -L0 + 0.08), [0, 0], 0.35);
    const k = ease(clamp((T - 13.1) / 6)); const out = smooth(19.15, 20.2, T);
    let p = v3(lerp(0.45, 0.25, k), lerp(1.5, 1.42, k), lerp(-1.4, -4.2, k)).add(shake(T, 0.012));
    p.x += out * 4.2; p.y += out * out * 3; p.z -= out * out * 10;
    const tgt = v3(-0.45, 1.1, -L0 - 1).lerp(v3(3, 1.5, -L0 - 30), out);
    look(C, p, tgt, rock * 1.5 + out * 0.25);
    rain.userData.update(T, v3(p.x, p.y, p.z - 6 - 17 * (1 - out)), [1, 3], 28, 1.0);
    L.userData.follow(v3(0, 0, -6));
    return { focus: out > 0.3 ? 20 : Math.max(0.8, p.distanceTo(v3(-0.6, 1.2, -L0 + 1))), aperture: 0.014, maxBlur: 0.009, bloom: 0.9, bloomThreshold: 0.62, bloomRadius: 0.6, exposure: 1.05 + sp * 0.4, gain: [1.0, 1.04, 0.98], lift: [-0.02, 0.03, 0.03], sat: 1.15, contrast: 1.1, zoomBlur: out * 0.2 };
  } };
}

// ============ 5. TEMPLE STREET NIGHT MARKET IN A STORM (20.1–27.3 s) ============
export function sTemple(ctx) {
  const S = new THREE.Scene(); const r = rng(99);
  const w = new World(-14, -2, -80, 14, 40, 16);
  for (let z = 15; z > -80; z--) for (let x = -14; x < 14; x++) w.set(x, 0, z, Math.abs(x) < 4 ? 'asphalt' : 'sidewalk');
  const sigs = []; for (const side of [-1, 1]) sigs.push([side, buildRow(w, r, { side, xf: side * 4, depth: 7, z0: 15, z1: -79, base: () => 0, hMin: 10, hMax: 22, mats: WALLS, signs: true, signChance: 0.9 })]);
  // market stalls: planks tables + goods blocks
  const goods = ['c_red', 'c_yellow', 'c_blue', 'c_lime', 'c_orange', 'c_magenta', 'white_wool', 'copper', 'c_cyan'];
  for (const side of [-1, 1]) for (let z = 12; z > -70; z -= 3) { const x0 = side * 2.5; w.fill(x0, 1, z, x0 + side, 1, z - 1, 'spruce_planks'); if (r() < 0.8) w.set(x0, 2, z - ((r() * 2) | 0), goods[(r() * goods.length) | 0]); if (r() < 0.5) w.set(x0 + side, 2, z, goods[(r() * goods.length) | 0]); }
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.9, 0.8] }));
  const sway = []; sigs.forEach(([side, list]) => hangSigns(S, list, side, side * 4, r, SHOP, NEON, sway, { extra: 0.8 }));
  // canvas stall roofs that flap in the wind
  const tarps = []; const tc = ['#c8262b', '#2a5fb0', '#2f8a4a', '#e8e4dc', '#d9822b'];
  for (const side of [-1, 1]) for (let z = 12; z > -70; z -= 3) { const g = new THREE.Group(); g.position.set(side * 3.6, 3.2, z - 0.5); const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.8, 4, 1), new THREE.MeshStandardMaterial({ color: tc[(r() * tc.length) | 0], roughness: 0.9, side: THREE.DoubleSide })); m.rotation.set(-PI / 2, 0, PI / 2); m.position.x = -side * 1.1; g.add(m); g.userData.side = side; g.userData.ph = r() * 6; S.add(g); tarps.push(g); }
  // red plastic lampshades on wires (swing)
  const shades = []; const shadeM = new THREE.MeshStandardMaterial({ color: '#d2202a', roughness: 0.5, side: THREE.DoubleSide, emissive: new THREE.Color('#5a0808') }); const bulbM = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.2, 2) });
  for (let z = 10; z > -70; z -= 2.2) for (const x of [-1.6, 1.6]) { const g = new THREE.Group(); g.position.set(x, 4.3, z); const cord = cbox(0.02, 0.6, 0.02, '#111'); cord.position.y = -0.3; g.add(cord); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.3, 8, 1, true), shadeM); sh.position.y = -0.7; g.add(sh); const bb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), bulbM); bb.position.y = -0.78; g.add(bb); g.userData.ph = r() * 6; S.add(g); shades.push(g); }
  const wireL = cbox(0.02, 0.02, 90, '#111'); wireL.position.set(-1.6, 4.3, -30); S.add(wireL); const wireR = wireL.clone(); wireR.position.x = 1.6; S.add(wireR);
  // Temple Street gate (place name)
  const gate = new THREE.Group(); gate.position.set(0, 0, -4); S.add(gate);
  for (const s of [-1, 1]) { const p = tbox(0.6, 6.5, 0.6, 'c_red'); p.position.set(s * 3.3, 3.25, 0); gate.add(p); }
  const beam = tbox(7.6, 0.9, 0.7, 'c_red'); beam.position.set(0, 6.6, 0); gate.add(beam);
  const gs = wallSign('廟街', '#ffd46a', { px: 16, scale: 0.09, bg: '#8a0f12', glow: 2.0 }); gs.position.set(0, 6.6, 0.37); gate.add(gs); const gs2 = gs.clone(); gs2.rotation.y = PI; gs2.position.z = -0.37; gate.add(gs2);
  const lights = []; for (let i = 0; i < 4; i++) { const p = new THREE.PointLight(i % 2 ? '#ff5a3a' : '#ffb060', 10, 10, 2); p.position.set(i % 2 ? 1.5 : -1.5, 3.6, 4 - i * 6); S.add(p); lights.push(p); }
  const steam = makeFlutter(120, { size: 0.35, color: '#ffffff', seed: 3, area: [6, 5, 30] }); steam.material.transparent = true; steam.material.opacity = 0.12; steam.material.depthWrite = false; S.add(steam);
  const debris = makeFlutter(80, { size: 0.16, color: '#d8c8a8', seed: 12, area: [8, 6, 24], aspect: 1.3 }); S.add(debris);
  const rain = makeRain(3500, 26, 22, 3); S.add(rain);
  const crowd = []; for (let i = 0; i < 14; i++) { const p = makeCharacter(paintExtra(300 + i)); p.position.set((r() < .5 ? -1 : 1) * (0.6 + r() * 1.2), 1, 8 - r() * 60); p.userData.dir = r() < .5 ? 1 : -1; p.userData.z0 = p.position.z; p.userData.sp = 0.7 + r() * 0.5; p.rotation.y = p.userData.dir > 0 ? 0 : PI; S.add(p); crowd.push(p); }
  // the red tarp that flies into the lens
  const flyer = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.4, 6, 4), new THREE.MeshStandardMaterial({ map: tileTex('red_wool'), color: '#ffffff', side: THREE.DoubleSide, roughness: 0.9, emissive: new THREE.Color('#300404') })); flyer.material.map.repeat.set(3, 2.4); S.add(flyer);
  const G = girl(); S.add(G);
  S.add(makeSky({ top: '#05040a', mid: '#140c1c', hor: '#3a1a22', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0 }));
  S.fog = new THREE.FogExp2('#24121a', 0.028); S.userData.clear = '#24121a';
  const L = sun(S, '#a08080', 0.3, [0.2, 1, 0.5], 14); S.add(new THREE.HemisphereLight('#6a3a4a', '#140a0c', 0.55));
  const C = cam(56);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 20.1; ctx.u.uTime.value = T;
    const gust = 0.45 + 1.4 * Math.exp(-(((T - 24.1) / 0.5) ** 2)) + 0.3 * smooth(25, 27, T); ctx.u.uWind.value = gust;
    const gz = -7 + (T - 20.1) * 0.75; G.position.set(0.1, 1, gz); G.rotation.y = 0.05;
    shades.forEach((g) => { g.rotation.x = Math.sin(T * (2 + gust) + g.userData.ph) * 0.18 * gust + 0.25 * gust; g.rotation.z = Math.sin(T * 2.7 + g.userData.ph) * 0.08 * gust; });
    tarps.forEach((g) => { g.rotation.z = g.userData.side * (Math.sin(T * 5 + g.userData.ph) * 0.06 * gust + 0.08 * gust); });
    sway.forEach((s) => (s.rotation.x = Math.sin(T * (2 + gust) + s.userData.ph) * 0.05 * gust + 0.1 * gust));
    crowd.forEach((p) => { const z = p.userData.z0 + p.userData.dir * (T - 20) * p.userData.sp; p.position.z = z; p.visible = Math.abs(z - (gz + 6)) > 3 && z < gz + 3; stride(p, (T - 20) * p.userData.sp + p.userData.ph, 0.45, 1); });
    stride(G, (T - 20.1) * 0.75, lerp(0.5, 0.32, clamp(gust - 0.4)), 1, { windLean: clamp(gust - 0.3), headDown: 0.35 });
    // camera: low dolly backwards in front of her, dolly-zoom on the big gust, then the tarp hits the lens
    const vz = smooth(24.0, 24.9, T); C.fov = lerp(56, 30, vz) + lerp(0, 18, smooth(24.9, 25.6, T)); C.updateProjectionMatrix();
    const back = lerp(5.2, 9.5, vz) - smooth(24.9, 25.6, T) * 4.0;
    let p = v3(-0.6, 1.9 + vz * 0.3, gz + back).add(shake(T, 0.01 + 0.05 * Math.exp(-(((T - 24.1) / 0.3) ** 2))));
    look(C, p, v3(0.1, 1.9, gz - 2.5));
    const tf = clamp((T - 26.3) / 0.95); const camF = new THREE.Vector3(); C.getWorldDirection(camF);
    const start = v3(1.5, 4.5, gz - 4), end = p.clone().addScaledVector(camF, 0.22);
    flyer.position.copy(start).lerp(end, ease(tf)); flyer.quaternion.copy(C.quaternion); flyer.rotateZ((1 - tf) * 2.5); flyer.rotateX((1 - tf) * 1.2); flyer.visible = tf > 0;
    const pa = flyer.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.sin(pa.getX(i) * 2 + T * 14) * 0.15 * (1 - tf * 0.7)); pa.needsUpdate = true;
    steam.userData.update(T, v3(0, 1.4, gz - 8), [1.5 * gust, 0], -0.4);
    debris.userData.update(T, v3(0, 1, gz - 6), [3 + gust * 5, 1], 0.2, gust);
    rain.userData.update(T, v3(p.x, p.y, p.z - 6), [3 + gust * 6, -1], 28, 1.1);
    L.userData.follow(v3(0, 1, gz - 4));
    return { focus: p.distanceTo(G.position), aperture: 0.013, maxBlur: 0.009, bloom: 0.85, bloomThreshold: 0.62, exposure: 1.05, gain: [1.08, 0.98, 0.95], lift: [-0.01, 0.02, 0.03], sat: 1.15, contrast: 1.1, zoomBlur: vz * (1 - smooth(24.9, 25.6, T)) * 0.15 };
  } };
}

// ============ 6. KAI TAK RUNWAY SHATTERS (27.3–30.5 s) ============
export function sRunway(ctx) {
  const S = new THREE.Scene(); const r = rng(27);
  const cells = []; const LEN = 150;
  for (let z = 6; z > -LEN; z--) for (let x = -8; x <= 8; x++) {
    let t = 'asphalt'; if (x === 0 && ((z % 8) + 8) % 8 < 4) t = 'road_white'; if (Math.abs(x) === 7) t = 'road_white'; if (z < -8 && z > -14 && Math.abs(x) < 6 && (x & 1)) t = 'road_white'; if (r() < 0.06) t = 'gravel';
    cells.push([x, -0.5, z, t]);
  }
  for (let z = 6; z > -LEN; z -= 3) for (const x of [-9, 9]) cells.push([x, -0.3, z, 'lamp']);
  const groups = {}; for (const c of cells) (groups[c[3]] ||= []).push(c);
  const geo = new THREE.BoxGeometry(1, 1, 1); const meshes = []; const o = new THREE.Object3D();
  for (const k in groups) { const lamp = k === 'lamp'; const list = groups[k];
    const mat = lamp ? new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3.6) }) : new THREE.MeshStandardMaterial({ map: tileTex(k === 'asphalt' ? 'asphalt' : k), roughness: 0.6 });
    const im = new THREE.InstancedMesh(geo, mat, list.length); im.receiveShadow = !lamp; im.frustumCulled = false; if (lamp) im.scale.set(1, 1, 1);
    im.userData.cells = list.map(([x, y, z]) => ({ x, y, z, s: lamp ? 0.3 : 1, vx: (x + (r() - 0.5) * 2) * (0.25 + r() * 0.4), vy: 2.5 + r() * 5, vz: (r() - 0.5) * 2, rx: (r() - 0.5) * 5, ry: (r() - 0.5) * 5, j: r() }));
    S.add(im); meshes.push(im); }
  // painted place name on the tarmac
  const kt = wallSign('啟德', '#e8e4d8', { px: 16, scale: 0.18, bg: null, glow: 0.9 }); kt.rotation.x = -PI / 2; kt.position.set(0, 0.02, -24); S.add(kt);
  const water = makeWater(900, { color: '#03060c', y: -0.6, tint: 0.3, strength: 0.02, res: 512 }); S.add(water);
  for (let i = 0; i < 70; i++) { const x = -420 + i * 12 + r() * 6; const h = 15 + r() * 40 + Math.exp(-(((x + 40) / 150) ** 2)) * 50; const t = makeTower(i * 7 + 1, 8 + r() * 8, h, { litFrac: 0.6, mode: 'night' }); t.position.set(x, -0.6 + h / 2, -420 - r() * 60); S.add(t); }
  const sky = makeSky({ top: '#02030a', mid: '#0c1022', hor: '#3a2a3a', sunDir: [0, -1, 0], sunCol: '#000', sunSize: 0, stars: 0.6 }); S.add(sky);
  S.fog = new THREE.Fog('#0e0c16', 20, 600); S.userData.clear = '#0e0c16';
  const L = sun(S, '#a0b0ff', 0.6, [0.3, 1, 0.6], 30); const hemi = new THREE.HemisphereLight('#7a8ac0', '#2a2a3a', 0.6); S.add(hemi);
  const rain = makeRain(2200, 30, 20, 11); S.add(rain);
  const C = cam(62);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 27.3; water.material.uniforms.time.value = T;
    const camZ = 4 - (T - 27.3) * 16 + Math.max(0, T - 28.8) * 11;
    const white = smooth(28.9, 30.5, T); const col = new THREE.Color('#0e0c16').lerp(new THREE.Color('#f4f3f0'), white);
    S.fog.color.copy(col); S.userData.clear = col.getHex(); S.fog.near = lerp(20, 8, white); S.fog.far = lerp(600, 60, white);
    ['top', 'mid', 'hor'].forEach((k) => sky.material.uniforms[k].value.lerp(col, white * 0.2)); if (white > 0.6) ['top', 'mid', 'hor'].forEach((k) => sky.material.uniforms[k].value.copy(col));
    const cp = v3(Math.sin(T * 1.3) * 0.3, 0.55 + Math.max(0, T - 28.2) * 0.9, camZ); const cf = new THREE.Vector3();
    meshes.forEach((im) => { im.userData.cells.forEach((c, i) => {
      const st = 28.15 + Math.max(0, -(c.z - camZ)) * 0.012 + c.j * 0.25 - Math.max(0, (c.z - camZ)) * 0.02; const a = Math.max(0, T - st);
      o.position.set(c.x + c.vx * a, c.y + c.vy * a - 0.4 * a * a, c.z + c.vz * a);
      if (a > 0) { cf.subVectors(o.position, cp); const d = Math.hypot(cf.x, cf.y); if (Math.abs(cf.z) < 7 && d < 3.2) { const k = (3.2 - d) / Math.max(d, 0.05); o.position.x += cf.x * k + (cf.x === 0 ? 3 : 0); o.position.y += cf.y * k; } } o.rotation.set(c.rx * a, c.ry * a, 0); o.scale.setScalar(Math.max(0.001, c.s * (1 - smooth(0.8, 2.4, a) * 0.8))); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    }); im.instanceMatrix.needsUpdate = true; });
    kt.visible = T < 28.3;
    const p = v3(Math.sin(T * 1.3) * 0.3, 0.55 + Math.max(0, T - 28.2) * 0.9, camZ).add(shake(T, 0.015 + 0.03 * smooth(28.1, 28.4, T) * (1 - white)));
    look(C, p, v3(0, 0.6 + Math.max(0, T - 28.2) * 1.4, camZ - 20), Math.sin(T * 0.9) * 0.05 + smooth(28.2, 29.5, T) * 0.25);
    rain.userData.update(T, v3(p.x, p.y, p.z - 8), [0, 6], 30, 1.2); rain.visible = white < 0.5;
    L.userData.follow(v3(0, 0, camZ - 10));
    const flash = smooth(28.1, 28.3, T) * (1 - smooth(28.3, 29.4, T)); hemi.intensity = 0.6 + flash * 2.5 + smooth(28.3, 29.6, T) * 1.5;
    return { focus: 15, aperture: 0.006, maxBlur: 0.006, bloom: lerp(0.95, 0.45, white), bloomThreshold: 0.65, exposure: lerp(1.1, 1.0, white) + flash * 0.6 + smooth(28.4, 29.4, T) * 0.4 * (1 - white), gain: [1.0, 1.0, 1.04], lift: [-0.01, 0.01, 0.05], sat: lerp(1.1, 0.85, white), contrast: 1.08, vig: lerp(0.55, 0.25, white), zoomBlur: 0.12 + smooth(28.1, 28.5, T) * 0.15 * (1 - white) };
  } };
}

// ============ 7. ALONE IN THE WHITE VOID (30.5–35 s) ============
export function sWhite(ctx) {
  const S = new THREE.Scene(); const r = rng(31); S.userData.clear = '#f4f3f0'; S.fog = new THREE.Fog('#f4f3f0', 10, 55);
  S.add(makeSky({ top: '#f4f3f0', mid: '#f4f3f0', hor: '#f4f3f0', sunDir: [0, 1, 0], sunCol: '#000', sunSize: 0 }));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.25 })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; S.add(fl);
  const G = girl(); S.add(G); G.position.set(0, 0.125 - 0.75, 0); G.rotation.y = -0.4;
  // tall crimson block sign standing beside her (place name)
  const sg = neonSign('香港', '#ff2a3a', { vertical: true, px: 16, scale: 1 / 16 * 1.25 }); const [sw, sh] = sg.userData.size; sg.rotation.y = PI / 2 - 0.5; sg.position.set(1.5, sh / 2, -0.8); S.add(sg);
  const floats = []; for (let i = 0; i < 26; i++) { const t = ['asphalt', 'road_white', 'c_red', 'spruce_planks', 'sea_lantern', 'cherry_leaves', 'andesite', 'green_wool'][(r() * 8) | 0]; const b = tbox(1, 1, 1, t); const a = r() * PI * 2, d = 6 + r() * 20; b.position.set(Math.cos(a) * d, 0.8 + r() * 8, -Math.abs(Math.sin(a)) * d - 3); b.userData.ph = r() * 6; b.scale.setScalar(0.3 + r() * 0.6); S.add(b); floats.push(b); }
  const L = sun(S, '#ffffff', 2.0, [-0.6, 1, 0.5], 8); S.add(new THREE.HemisphereLight('#ffffff', '#cfc8c0', 1.2));
  const C = cam(42);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 30.5; pose(G, { sit: true, slump: 1, headDown: 1.05 + Math.sin(T * 0.7) * 0.03 });
    floats.forEach((b) => { b.position.y += Math.sin(T * 0.6 + b.userData.ph) * 0.003; b.rotation.y = T * 0.15 + b.userData.ph; b.rotation.x = T * 0.1; });
    const k = ease(clamp(lt / 4.5)); const p = v3(lerp(3.2, 2.2, k), lerp(1.7, 1.25, k), lerp(7.2, 4.6, k)); look(C, p, v3(0.7, 0.95, -0.3));
    L.userData.follow(v3(0, 0, 0));
    const grey = smooth(32.7, 33.7, T), black = smooth(33.7, 34.8, T);
    return { focus: p.distanceTo(v3(0, 0.8, 0)), aperture: 0.018, maxBlur: 0.01, bloom: 0.35, bloomThreshold: 0.9, exposure: 1.0, gain: [1, 1, 0.99], lift: [0, 0.005, 0.015], sat: 0.92, vig: 0.3, grain: 0.04,
      fade: black > 0 ? 0.55 + black * 0.45 : grey * 0.55, fadeCol: black > 0 ? [0.5 * (1 - black), 0.5 * (1 - black), 0.5 * (1 - black)] : [0.5, 0.5, 0.5] };
  } };
}
