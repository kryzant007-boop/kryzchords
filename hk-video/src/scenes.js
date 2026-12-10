// The seven scenes. Each: build(ctx) -> { scene, camera, update(lt) -> post params }
import * as THREE from 'three';
import { World, B, buildWorld } from './world.js';
import { makeCharacter, pose, paintGirl, paintBoy, paintExtra } from './character.js';
import { makeSky, makeClouds, makeWater, makeRain, makeFlutter, clamp, smooth, lerp, ease, camPath, v3 } from './engine.js';
import { makeHKIsland, makeStarFerry } from './hk.js';
import { makeMinibus } from './props.js';
import { tbox, cbox, makeTaxi, makeBus, makeJunk, makeUmbrella, neonSign, wallSign, signPost, makeTower, tileTex } from './props.js';
import { rng } from './tex.js';

const PI = Math.PI;
function cam(fov = 45) { return new THREE.PerspectiveCamera(fov, 1, 0.1, 1500); }
function sun(scene, color, intensity, dir, size = 30, res = 2048) {
  const l = new THREE.DirectionalLight(color, intensity); l.castShadow = true; l.shadow.mapSize.set(res, res);
  const c = l.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 1; c.far = 260; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03; l.shadow.radius = 3;
  l.userData.dir = new THREE.Vector3(...dir).normalize(); scene.add(l); scene.add(l.target);
  l.userData.follow = (p) => { l.position.copy(p).addScaledVector(l.userData.dir, 120); l.target.position.copy(p); };
  return l;
}
export function girl() { const g = makeCharacter(paintGirl(), { slim: true, puffy: 1 }); return g; }
export function boy() { return makeCharacter(paintBoy(), { slim: false }); }
const look = (c, p, t) => { c.position.copy(p); c.lookAt(t); };

// ============ 1. GOLDEN-HOUR CHERRY BLOSSOM MEMORY ============
export function sceneGarden(ctx) {
  const S = new THREE.Scene(); const r = rng(11);
  const w = new World(-34, 0, -80, 34, 24, 24);
  const hgt = (x, z) => Math.max(0, Math.round(Math.max(0, Math.abs(x) - 14) * 0.35 + Math.sin(z * 0.11) * 1.2 + Math.sin(x * 0.2) * 0.8));
  for (let z = -80; z < 24; z++) for (let x = -34; x < 34; x++) {
    const h = Math.abs(x) < 3 ? 0 : hgt(x, z);
    for (let y = 0; y <= h; y++) w.set(x, y, z, y === h ? 'grass' : 'dirt');
    if (Math.abs(x) <= 1) w.set(x, 0, z, r() < 0.12 ? 'gravel' : 'path');
    else if (Math.abs(x) === 2 && r() < 0.5) w.set(x, 0, z, 'path');
    else if (h + 1 < 24) { const v = r(); const top = h + 1; if (v < 0.30) w.set(x, top, z, 'tall_grass'); else if (v < 0.36) w.set(x, top, z, 'flower_pink'); else if (v < 0.40) w.set(x, top, z, 'flower_white'); else if (v < 0.42) w.set(x, top, z, 'flower_yellow'); }
  }
  const tree = (x, z) => {
    const h0 = hgt(x, z) + 1, th = 4 + ((r() * 2) | 0);
    for (let y = 0; y < th; y++) w.set(x, h0 + y, z, 'cherry_log');
    w.set(x + 1, h0 + th - 1, z, 'cherry_log'); w.set(x - 1, h0 + th - 2, z, 'cherry_log');
    const cy = h0 + th + 1, R = 3.2 + r() * 1.3;
    for (let dy = -2; dy <= 3; dy++) for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) {
      const d = Math.sqrt(dx * dx + (dy * 1.5) ** 2 + dz * dz); if (d < R && r() > 0.08 && !w.get(x + dx, cy + dy, z + dz)) w.set(x + dx, cy + dy, z + dz, 'cherry_leaves');
      if (dy === -2 && d < R + 0.5 && r() < 0.18) w.set(x + dx, cy + dy - 1, z + dz, 'cherry_leaves'); // drooping petals
    }
  };
  for (let z = 18; z > -78; z -= 6 + ((r() * 3) | 0)) { tree(-6 - ((r() * 3) | 0), z); tree(6 + ((r() * 3) | 0), z + 3); }
  for (let i = 0; i < 16; i++) tree(((r() < .5 ? -1 : 1) * (14 + r() * 16)) | 0, (-78 + r() * 96) | 0);
  for (let z = 16; z > -78; z -= 8) for (const x of [-4, 4]) { w.set(x, 1, z, 'dark_planks'); w.set(x, 2, z, 'dark_planks'); w.set(x, 3, z, 'lantern'); }
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u }));
  const sky = makeSky({ top: '#7f9cc4', mid: '#f1c191', hor: '#ffb06a', sunDir: [0.12, 0.09, -1], sunCol: '#ffd08a', sunSize: 0.035 }); S.add(sky);
  const cl = makeClouds({ y: 95, color: '#ffc9a0', emissive: 0.55, seed: 4, thresh: 0.58 }); S.add(cl);
  S.fog = new THREE.Fog('#f4b884', 18, 120); S.userData.clear = '#f4b884';
  const L = sun(S, '#ffbf80', 3.4, [0.12, 0.12, -1], 22);
  S.add(new THREE.HemisphereLight('#ffd6b0', '#5c4a30', 0.9));
  const lamps = []; for (const z of [0, -8]) for (const x of [-4, 4]) { const p = new THREE.PointLight('#ff9a50', 3, 7, 2); p.position.set(x + 0.5, 3.5, z + 0.5); S.add(p); lamps.push(p); }
  const G = girl(), Bo = boy(); S.add(G, Bo); G.rotation.y = PI; Bo.rotation.y = PI;
  const pet = makeFlutter(420, { size: 0.09, color: '#f6b3cb', seed: 8, area: [26, 12, 26] }); S.add(pet);
  const C = cam(42);
  return { scene: S, camera: C, update(lt) {
    ctx.u.uTime.value = lt + 3; ctx.u.uWind.value = 0.2;
    const z = 4 - lt * 1.55; G.position.set(0.42, 1, z); Bo.position.set(-0.42, 1, z - 0.05);
    pose(G, { walk: 0.55, phase: lt * 5.6, holdHand: true, headTurn: -0.18 }); pose(Bo, { walk: 0.55, phase: lt * 5.6 + PI, holdHandR: true, headTurn: 0.12 });
    const k = clamp(lt / 4); const push = smooth(3.55, 4.25, lt);
    const p = v3(lerp(-2.4, -1.0, ease(k)), lerp(2.15, 3.2, ease(k)) + push * 1.5, z + lerp(5.0, 3.6, ease(k)) - push * 7);
    look(C, p, v3(0.1, 2.35 + push * 2.5, z - 5 - push * 8));
    L.userData.follow(v3(0, 1, z - 6)); pet.userData.update(lt + 5, v3(p.x, 0, p.z - 6), [0.6, 0.3], 0.55);
    return { focus: p.distanceTo(G.position), aperture: 0.012, maxBlur: 0.008, bloom: 0.55, bloomThreshold: 0.85, exposure: 1.0, gain: [1.07, 1.0, 0.9], lift: [0.0, 0.01, 0.03], zoomBlur: push * 0.25 };
  } };
}

// ============ 2 & 4. HARBOR (dusk | night) ============
export function sceneHarbor(ctx, mode) {
  const night = mode === 'night'; const S = new THREE.Scene(); const r = rng(night ? 41 : 21);
  const w = new World(-40, -4, -2, 40, 10, 24);
  for (let z = -2; z < 24; z++) for (let x = -40; x < 40; x++) { for (let y = -4; y < 0; y++) w.set(x, y, z, z < 1 ? 'stone_bricks' : 'stone'); w.set(x, 0, z, z < 1 ? 'smooth_stone' : 'sidewalk'); }
  for (let x = -40; x < 40; x++) { w.set(x, 1, 0, 'iron_bars'); }
  for (let x = -36; x < 40; x += 9) { if (x === 0) continue; w.set(x, 1, 3, 'dark_metal'); w.set(x, 2, 3, 'dark_metal'); w.set(x, 3, 3, 'dark_metal'); w.set(x, 4, 3, 'lamp'); }
  for (let x = -38; x < 40; x += 6) { w.fill(x, 1, 10, x + 2, 1, 11, 'hedge'); if (r() < 0.6) { w.set(x + 1, 2, 10, 'leaves'); w.set(x + 1, 3, 10, 'leaves'); w.set(x + 1, 2, 11, 'leaves'); } }
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: night ? [1, 0.95, 0.85] : [0.6, 0.55, 0.5] }));
  const rail = cbox(80, 0.1, 0.12, '#3a3d42', { metal: 0.6, rough: 0.4 }); rail.position.set(0, 2.0, 0.5); S.add(rail);
  // water
  const water = makeWater(1600, { color: night ? '#050a12' : '#3a2a26', y: -1.4, tint: night ? 0.35 : 0.42, strength: 0.03, res: 640 }); S.add(water);
  // Hong Kong Island skyline across Victoria Harbour
  const isl = makeHKIsland(mode); isl.position.set(-22, -1.4, 0); S.add(isl);
  const hkL = isl.userData.lights; const order = [...hkL].sort((a, b) => Math.abs(b.x - 10) - Math.abs(a.x - 10));
  order.forEach((l, i) => (l.off = 15.0 + (i / order.length) * 4.1 + r() * 0.12));
  const ferry = makeStarFerry(night); ferry.position.set(-60, -1.6, -130); S.add(ferry);
  // junk boats
  const junks = []; for (const [x, z, ry] of [[-26, -60, 0.6], [22, -62, -0.9], [-48, -90, 1.2], [60, -110, 0.3]]) { const j = makeJunk(x | 0); j.position.set(x, -1.6, z); j.rotation.y = ry; S.add(j); junks.push(j); }
  // sky
  const sky = night ? makeSky({ top: '#03050b', mid: '#08101e', hor: '#16203a', sunDir: [0.4, 0.35, -1], sunCol: '#cfdcff', sunSize: 0.018, stars: 1 })
    : makeSky({ top: '#3f4d6a', mid: '#c98258', hor: '#ffad66', sunDir: [-0.18, 0.06, -1], sunCol: '#ffcf8a', sunSize: 0.03, below: '#3a2a22' });
  S.add(sky);
  S.add(makeClouds({ y: 140, cell: 14, color: night ? '#1a2030' : '#e39a6c', emissive: night ? 0.15 : 0.6, seed: night ? 7 : 3, thresh: 0.6 }));
  S.fog = new THREE.Fog(night ? '#0a1222' : '#c88a62', 80, night ? 1300 : 900); S.userData.clear = night ? '#0a1222' : '#c88a62';
  const L = sun(S, night ? '#9fb4ff' : '#ffb070', night ? 0.35 : 2.8, night ? [0.4, 0.6, -1] : [-0.18, 0.14, -1], 26);
  S.add(new THREE.HemisphereLight(night ? '#2a3a60' : '#ffc89a', night ? '#0a0c10' : '#40302a', night ? 0.35 : 0.8));
  const lampLights = []; for (const x of [-9, 0.01, 9]) { const p = new THREE.PointLight('#ffcf8a', night ? 6 : 1.5, 12, 2); p.position.set(x + 0.5, 4.6, 3.5); S.add(p); lampLights.push(p); }
  const G = girl(); S.add(G); G.position.set(0.5, 1, 1.35); G.rotation.y = PI;
  const C = cam(night ? 40 : 38);
  return { scene: S, camera: C, water, update(lt) {
    const T = lt + (night ? 13 : 4); water.material.uniforms.time.value = T; ctx.u.uTime.value = T; ctx.u.uWind.value = 0.3;
    isl.userData.update(T); ferry.position.x = -60 + T * 2.2; ferry.position.y = -1.6 + Math.sin(T) * 0.05;
    junks.forEach((j, i) => { j.position.y = -1.6 + Math.sin(T * 1.2 + i) * 0.08; j.rotation.z = Math.sin(T * 0.9 + i) * 0.03; j.position.x += 0; });
    let post;
    if (!night) {
      pose(G, { handOnRail: true, headDown: 0.15 + smooth(1.5, 3, lt) * 0.25, slump: 0.4 });
      const k = clamp(lt / 3); const push = smooth(2.55, 3.25, lt);
      const p = camPath([[2.7, 3.0, 7.6], [1.9, 3.1, 6.7], [1.3, 3.2, 5.9]], ease(k)); p.z -= push * 30; p.y += push * 3;
      look(C, p, v3(-0.2 - push * 1, 2.3 + push * 3, -8 - push * 60));
      L.userData.follow(v3(0, 1, 0));
      post = { focus: push > 0.05 ? 80 : p.distanceTo(G.position) + 0.3, aperture: 0.006, maxBlur: 0.006, bloom: 0.55, bloomThreshold: 0.85, exposure: 1.0, gain: [1.08, 0.99, 0.88], lift: [0.0, 0.02, 0.04], zoomBlur: push * 0.25 };
    } else {
      const lightsOff = (t) => smooth(t, t + 0.18, T);
      hkL.forEach((l) => l.set(1 - lightsOff(l.off)));
      lampLights.forEach((p, i) => (p.intensity = i === 1 ? 6 : 6 * (1 - lightsOff(17.5 + i * 0.4))));
      pose(G, { handOnRail: lt < 3.5, armsDown: lt >= 3.5, headDown: 0.35 + smooth(3, 6, lt) * 0.5, slump: 0.6 + smooth(3, 6, lt) * 0.4 });
      const k = ease(clamp(lt / 7)); const dive = smooth(6.55, 7.25, lt);
      const p = camPath([[2.4, 3.3, 7.4], [1.0, 5.5, 13], [-3, 11, 28], [-6, 19, 46]], k);
      const tgt = v3(lerp(0.2, 0, k), lerp(2.3, 1.5, k), lerp(-6, -40, k));
      p.y -= dive * 14; p.z -= dive * 40; tgt.y -= dive * 8;
      look(C, p, tgt); L.userData.follow(v3(0, 1, 0));
      post = { focus: lerp(7, 55, k), aperture: lerp(0.006, 0.003, k), maxBlur: 0.006, bloom: 0.6, bloomThreshold: 0.85, exposure: 1.05, gain: [0.98, 1.0, 1.06], lift: [-0.02, 0.02, 0.06], sat: 1.1, zoomBlur: dive * 0.25 + (1 - smooth(0, 0.35, lt)) * 0.2 };
    }
    return post;
  } };
}

// ============ 3 & 5. NEON STREET (wind) | RAINY STREET + TAXI + TUNNEL ============
export function sceneStreet(ctx, mode) {
  const rainy = mode === 'rain'; const S = new THREE.Scene(); const r = rng(rainy ? 55 : 33);
  const Z0 = -96, Z1 = 24; const w = new World(-20, 0, Z0, 20, 44, Z1);
  for (let z = Z0; z < Z1; z++) for (let x = -20; x < 20; x++) {
    const ax = Math.abs(x);
    w.set(x, 0, z, ax < 5 ? 'asphalt' : ax < 9 ? 'sidewalk' : 'concrete');
    if (ax === 5) w.set(x, 0, z, 'smooth_stone');
    if (x === 0 && ((z % 6) + 6) % 6 < 3) w.set(x, 0, z, 'road_white');
    if (ax === 4) w.set(x, 0, z, 'road_yellow');
  }
  const facs = ['cream', 'concrete', 'teal', 'pink', 'brick', 'white', 'terracotta', 'cream'];
  const signs = []; const lights = [];
  const neonTxt = ['茶餐廳', '酒家', '大藥房', '金行', '冰室', '麻雀館', '旅館', '押', '海鮮', '涼茶', '麵家', '士多', '電器', '夜市', '糖水', '燒臘'];
  const neonCol = ['#ff3a6a', '#3ff0ff', '#ffd84a', '#ff4fa8', '#4aff7a', '#ff5a2a', '#b06aff'];
  const signEnd = rainy ? -66 : Z0 + 2;
  for (const side of [-1, 1]) {
    for (let z = Z1; z > Z0;) {
      const len = 6 + ((r() * 6) | 0), h = 16 + ((r() * 22) | 0), f = facs[(r() * facs.length) | 0];
      const xf = side * 9; // facade plane
      for (let zz = z; zz > z - len && zz > Z0; zz--) for (let y = 1; y <= h; y++) for (let d = 0; d < 8; d++) {
        const x = side * (9 + d); const front = d === 0; let b = f;
        if (front) {
          if (y <= 4) { b = (y === 4) ? 'dark_metal' : (((zz - z) % 4 + 4) % 4 === 0 ? 'concrete' : (r() < 0.65 ? 'win_lit' : 'glass')); if (y === 1 && r() < 0.3) b = 'metal'; }
          else if ((y - 5) % 3 !== 2 && ((zz % 2) + 2) % 2 === 0) b = r() < (rainy ? 0.4 : 0.5) ? 'win_lit' : 'win_dark';
          else if (y > 4 && r() < 0.04) b = 'paper_wall';
        }
        w.set(x, y, zz, b);
      }
      // AC units
      for (let k = 0; k < len * h / 18; k++) { const zz = z - ((r() * len) | 0), y = 6 + ((r() * (h - 6)) | 0); if (w.get(xf, y, zz) === B.win_dark || r() < 0.3) w.set(xf - side, y, zz, 'ac'); }
      // projecting neon signs
      if (z > signEnd) for (let k = 0; k < 4; k++) {
        const zz = z - 1 - ((r() * (len - 2)) | 0); const y = 5 + r() * Math.min(24, h - 7); const e = r() < 0.5 ? r() * 3.2 : 0;
        const txt = neonTxt[(r() * neonTxt.length) | 0]; const col = neonCol[(r() * neonCol.length) | 0];
        const s = neonSign(txt, col, { vertical: r() < 0.75, scale: (1 / 16) * (1.3 + r() * 0.9) }); const piv = new THREE.Group();
        const [sw, sh] = s.userData.size; s.rotation.y = PI / 2; // face along street (normal ±z)
        s.position.set(side * -(sw / 2 + 0.3 + e), -sh / 2, 0);
        piv.add(s); piv.position.set(xf + (side < 0 ? 1 : 0), y + sh / 2, zz + 0.5); S.add(piv);
        const arm = cbox(sw + 0.4 + e, 0.08, 0.08, '#222'); arm.position.set(side * -((sw + e) / 2 + 0.2), 0.04, 0); piv.add(arm); const arm2 = arm.clone(); arm2.position.y = -sh; piv.add(arm2);
        piv.userData.ph = r() * 6; piv.userData.m = 0.6 + r() * 0.6; signs.push(piv);
        if (lights.length < 6 && r() < 0.5) { const pl = new THREE.PointLight(col, 14, 13, 2); pl.position.set(side * 6, y, zz); S.add(pl); lights.push(pl); }
      }
      z -= len;
    }
  }
  // overhead horizontal signs spanning the street
  for (const [z, txt, col] of [[-18, '香港大押', '#ff3a3a'], [-42, '金龍酒家', '#ffd84a'], [-58, '夜市', '#3ff0ff']]) {
    if (rainy && z < -60) continue; const s = wallSign(txt, col, { px: 16, scale: 0.16 }); s.position.set(0, 15, z); S.add(s); const s2 = s.clone(); s2.rotation.y = PI; s2.position.z -= 0.01; S.add(s2);
  }
  hkStreetDetails(S, w, r, Z0, Z1, rainy);
  // tunnel portal (rain scene)
  let tunnelSign = null;
  if (rainy) {
    w.fill(-20, 1, -80, 20, 22, -82, 'concrete'); w.fill(-5, 1, -80, 4, 7, -82, 0); w.fill(-5, 8, -80, 4, 8, -80, 'dark_metal');
    for (let z = -82; z > Z0; z--) { w.fill(-20, 1, z, -6, 40, z, 'stone'); w.fill(5, 1, z, 20, 40, z, 'stone'); w.fill(-5, 8, z, 4, 40, z, 'stone'); w.set(-6, 3, z, 'tunnel_red'); w.set(5, 3, z, 'tunnel_red'); for (let y = 1; y <= 7; y++) { if (y !== 3) { w.set(-6, y, z, 'tunnel_tile'); w.set(5, y, z, 'tunnel_tile'); } } if (z % 4 === 0) { w.set(-5, 7, z, 'lamp'); w.set(4, 7, z, 'lamp'); } }
    for (let z = -80; z > -83; z--) for (let x = -20; x < 20; x++) for (let y = 23; y < 30; y++) if (r() < 0.9) w.set(x, y, z, y === 29 ? 'grass' : 'dirt');
    tunnelSign = wallSign('海底隧道', '#ffffff', { px: 16, scale: 0.14, bg: '#1f6e3a', glow: 1.6 }); tunnelSign.position.set(0, 11, -79.9); S.add(tunnelSign);
    const tl = new THREE.PointLight('#ffe2b0', 20, 18, 2); tl.position.set(0, 6, -86); S.add(tl);
  }
  S.add(buildWorld(w, ctx.atlas, { uniforms: ctx.u, glowTint: [1, 0.92, 0.8] }));
  const road = makeWater(240, { color: '#08090d', y: 1.02, tint: 0.6, strength: 0.012, res: 640 }); road.position.z = -36; road.scale.x = 0.04; // narrow wet strip
  const roadGeoFix = new THREE.PlaneGeometry(10, 120); road.geometry.dispose(); road.geometry = roadGeoFix; road.scale.x = 1; S.add(road);
  // vehicles
  const taxis = []; for (const [x, z, ry] of [[3, -24, 0], [-3, -40, PI], [3, -55, 0], [-3.2, 10, PI]]) { const t = makeTaxi(); t.position.set(x, 1, z); t.rotation.y = ry; S.add(t); taxis.push(t); }
  for (const [x, z, ry] of [[-3.1, -31, PI], [3.2, -47, 0], [3.2, -14, 0]]) { if (rainy && x > 0) continue; const mb = makeMinibus(r() < 0.5 ? '旺角' : '尖沙咀'); mb.position.set(x, 1, z); mb.rotation.y = ry; S.add(mb); }
  if (rainy) { taxis[0].visible = false; taxis[2].visible = false; }
  const bus = makeBus(3); bus.position.set(-2.6, 1, -70); bus.rotation.y = PI; S.add(bus);
  // crowd
  const crowd = []; for (let i = 0; i < 26; i++) { const p = makeCharacter(paintExtra(100 + i)); const side = r() < 0.5 ? -1 : 1; p.position.set(side * (6.2 + r() * 2.2), 1, 16 - r() * 85); p.userData.dir = r() < 0.5 ? 1 : -1; p.userData.sp = 0.9 + r() * 0.6; p.userData.ph = r() * 6; p.userData.z0 = p.position.z; p.rotation.y = p.userData.dir > 0 ? 0 : PI; S.add(p); crowd.push(p); }
  // sky / atmosphere
  S.add(makeSky({ top: '#05060c', mid: '#0d1020', hor: '#2a1a2e', sunDir: [0, -1, 0], sunCol: '#000000', sunSize: 0 }));
  S.fog = new THREE.FogExp2('#1a1426', rainy ? 0.022 : 0.016); S.userData.clear = '#1a1426';
  const L = sun(S, '#8090c0', 0.35, [0.3, 1, 0.4], 30); S.add(new THREE.HemisphereLight('#4a3a6a', '#100a14', 0.45));
  const rain = makeRain(rainy ? 4200 : 2600, 34, 26, 4); S.add(rain);
  const papers = makeFlutter(rainy ? 10 : 70, { size: 0.28, color: '#e9e4d6', seed: 12, area: [14, 9, 30], aspect: 1.3 }); S.add(papers);
  const G = girl(), Bo = boy(); S.add(G);
  const key = new THREE.PointLight('#ffd2a8', 5, 9, 2); S.add(key); const taxiL = new THREE.PointLight('#ffe0c0', rainy ? 10 : 0, 12, 2); S.add(taxiL);
  const C = cam(rainy ? 42 : 40);
  let umb = null, myTaxi = null;
  if (rainy) { umb = makeUmbrella(); S.add(umb); S.add(Bo); myTaxi = makeTaxi(); myTaxi.position.set(3, 1, 5.2); S.add(myTaxi); myTaxi.userData.door.visible = true; }
  const base = { exposure: 0.95, bloom: 0.6, bloomThreshold: 0.9, bloomRadius: 0.5, gain: [1.02, 0.98, 1.04], lift: [-0.01, 0.01, 0.05], sat: 1.12 };
  return { scene: S, camera: C, update(lt) {
    const T = lt + (rainy ? 20 : 7); road.material.uniforms.time.value = T; road.material.uniforms.rain.value = 1;
    // wind: builds through scene 3, peak gust at 11s
    const gust = rainy ? (0.3 + 1.2 * Math.exp(-(((T - 24.1) / 0.35) ** 2))) : (0.35 + 0.35 * smooth(7, 10.5, T) + 1.3 * Math.exp(-(((T - 11) / 0.45) ** 2)));
    ctx.u.uTime.value = T; ctx.u.uWind.value = gust;
    signs.forEach((s) => { s.rotation.x = Math.sin(T * (2.2 + gust) + s.userData.ph) * 0.06 * gust * s.userData.m + 0.12 * gust * s.userData.m; s.rotation.z = Math.sin(T * 3.1 + s.userData.ph) * 0.02 * gust; });
    crowd.forEach((p) => { const z = p.userData.z0 + p.userData.dir * T * p.userData.sp; p.position.z = ((z - Z0) % 100 + 100) % 100 + Z0 - 4; pose(p, { walk: 0.5, phase: T * 5 * p.userData.sp + p.userData.ph }); });
    bus.position.z = -70 + T * 4.5 - (rainy ? 90 : 31);
    taxis[1].position.z = -40 + (T - 7) * 6; taxis[3].position.z = 10 - (T - 7) * 3;
    let p, tgt, post = { ...base };
    if (!rainy) {
      // girl walks toward camera against the wind
      const gz = -6 + lt * 0.9 - smooth(3.6, 4.4, lt) * 0.5; G.position.set(0.8, 1, gz); G.rotation.y = 0.05;
      pose(G, { walk: lerp(0.45, 0.25, gust / 1.6), phase: lt * 4.6, windLean: clamp(gust - 0.2), headDown: 0.4 });
      const k = ease(clamp(lt / 6)); const up = smooth(5.5, 6.25, lt);
      p = v3(lerp(-1.4, 0.2, k), lerp(2.2, 3.0, k) + up * 14, gz + lerp(5.5, 3.8, k) - up * 4);
      const shake = Math.exp(-(((T - 11) / 0.4) ** 2)) * 0.08; p.x += Math.sin(T * 47) * shake; p.y += Math.cos(T * 53) * shake;
      tgt = v3(0.6, 2.4 + up * 30, gz - 4 - up * 2);
      post.focus = p.distanceTo(G.position); post.aperture = 0.012; post.maxBlur = 0.008; post.zoomBlur = up * 0.25 + (1 - smooth(0, 0.35, lt)) * 0.2;
      rain.userData.update(T, v3(p.x, p.y, p.z - 10), [gust * 9, 0], 26, 1.0);
      papers.userData.update(T, v3(0, 1, gz - 4), [3 + gust * 6, 1.5], 0.25 - gust * 0.2, gust);
    } else {
      // 20-24: under red umbrella, boy walks to taxi; 24.1 umbrella ripped away; 24.6+: taxi leaves into tunnel
      G.position.set(5.8, 1, 2.6); G.rotation.y = -PI / 2 - 0.25;
      const reach = smooth(24.1, 24.5, T) * (1 - smooth(25, 26, T));
      pose(G, { holdUp: T < 24.1 ? 1 : 0, reachUp: T >= 24.1 ? reach : null, headDown: T > 25 ? 0.6 : 0.1, slump: T > 25 ? 0.6 : 0, headUp: reach });
      // umbrella
      const fly = clamp((T - 24.1) / 2.5);
      const hand = new THREE.Vector3(); G.userData.rig.armR.localToWorld(hand.set(0, -0.7, 0));
      if (T < 24.1) { umb.position.copy(hand); umb.position.y -= 0.0; umb.rotation.set(0, 0, 0); }
      else { const e = fly; umb.position.set(5.8 - e * 6 - e * e * 10, hand.y + e * 9 + e * e * 6, 2.6 - e * 3); umb.rotation.set(e * 4, e * 6, e * 5); }
      // boy: walks from girl to taxi door, gets in (gone by 22.8)
      const bw = clamp((T - 20.3) / 1.9);
      Bo.position.set(lerp(5.0, 1.7, bw), 1, lerp(3.2, 5.7, bw)); Bo.rotation.y = -PI / 2 + 0.6;
      pose(Bo, { walk: bw < 1 ? 0.5 : 0, phase: T * 5.5, headDown: 0.3 });
      Bo.visible = T < 22.6; myTaxi.userData.door.rotation.y = -1.1 * (smooth(20.6, 21.2, T) - smooth(22.6, 23.0, T));
      // taxi drives away down the street into the tunnel
      const d = Math.max(0, T - 24.3); const tz = 5.2 - (d * d * 10 + d * 3);
      myTaxi.position.set(lerp(3, 2.2, clamp(d / 1.5)), 1, tz); myTaxi.rotation.y = 0.04 * Math.sin(d * 2);
      const k = clamp((T - 20) / 4.4);
      if (T < 25.0) { p = camPath([[-1.2, 3.0, -6.5], [-1.5, 2.7, -4.8], [-1.6, 2.5, -3.8]], ease(k)); tgt = v3(lerp(4.4, 5.0, ease(k)), 2.3 + smooth(24, 24.5, T) * 1.4 - smooth(24.6, 25, T) * 1.0, lerp(3.4, 2.8, ease(k))).lerp(v3(myTaxi.position.x, 1.6, myTaxi.position.z), smooth(24.5, 25.0, T) * 0.6); post.focus = p.distanceTo(G.position) + 0.5; post.aperture = 0.012; }
      else {
        // chase cam behind the taxi
        const c2 = clamp((T - 25.0) / 0.7);
        const chase = v3(myTaxi.position.x + 1.4, 3.0 - 0.6 * smooth(25.5, 26.5, T), myTaxi.position.z + 7 - 1.8 * smooth(25.5, 26.6, T));
        p = v3(-1.6, 2.5, -3.8).lerp(chase, ease(c2)); tgt = v3(myTaxi.position.x, 1.5, myTaxi.position.z - 6);
        post.focus = p.distanceTo(myTaxi.position); post.aperture = 0.008;
      }
      post.zoomBlur = smooth(26.6, 27.2, T) * 0.25 + (1 - smooth(20, 20.35, T)) * 0.2; post.maxBlur = 0.008;
      rain.userData.update(T, v3(p.x, p.y, p.z - 8), [2 + gust * 6, -1], 30, 1.1);
      papers.userData.update(T, v3(4, 1, 0), [2 + gust * 4, 1], 0.2, gust);
    }
    key.position.set(G.position.x - 1.5, 3.2, G.position.z + 2.2); if (myTaxi) taxiL.position.set(myTaxi.position.x - 1, 4.5, myTaxi.position.z + 4);
    look(C, p, tgt); L.userData.follow(v3(0, 1, p.z - 8));
    return post;
  } };
}

// ============ 6. THE WORLD SHATTERS INTO FLOATING BLOCKS ============
export function sceneShatter(ctx) {
  const S = new THREE.Scene(); const r = rng(66);
  const cells = [];
  for (let z = 0; z > -70; z--) {
    for (let x = -5; x <= 5; x++) cells.push([x, 0, z, x === 0 && (((z % 6) + 6) % 6) < 3 ? 'road_white' : Math.abs(x) === 4 ? 'road_yellow' : 'asphalt']);
    for (let y = 1; y <= 7; y++) { cells.push([-6, y, z, y === 3 ? 'tunnel_red' : 'tunnel_tile']); cells.push([6, y, z, y === 3 ? 'tunnel_red' : 'tunnel_tile']); }
    for (let x = -6; x <= 6; x++) cells.push([x, 8, z, (x === -5 || x === 5) && z % 4 === 0 ? 'lamp' : 'concrete_grey']);
  }
  const geo = new THREE.BoxGeometry(1, 1, 1); const groups = {};
  for (const c of cells) (groups[c[3]] ||= []).push(c);
  const meshes = [];
  for (const k in groups) {
    const isLamp = k === 'lamp'; const list = groups[k];
    const mat = isLamp ? new THREE.MeshBasicMaterial({ map: tileTex('lamp'), color: new THREE.Color(3, 2.8, 2.4) }) : new THREE.MeshStandardMaterial({ map: tileTex(k === 'concrete_grey' ? 'concrete_grey' : k), roughness: 0.85 });
    const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = !isLamp; im.receiveShadow = true; im.frustumCulled = false;
    im.userData.cells = list.map(([x, y, z]) => ({ x: x, y: y + 0.5, z: z, d: 27.25 + (-z) / 70 * -0.9 + 0.9 + r() * 0.35 - Math.max(0, (6 - Math.abs(x)) * 0.0), vx: (x || (r() - .5)) * (0.4 + r() * 0.8), vy: (y - 4) * (0.15 + r() * 0.3) + (r() - .3) * 1.2, vz: (r() - 0.5) * 1.2 + 1.8, rx: (r() - .5) * 3, ry: (r() - .5) * 3, s: 1 }));
    S.add(im); meshes.push(im);
  }
  const taxi = makeTaxi(); S.add(taxi);
  S.fog = new THREE.Fog('#ffffff', 10, 90); S.userData.clear = '#ffffff';
  const sky = makeSky({ top: '#ffffff', mid: '#fafafa', hor: '#ffffff', sunDir: [0, 1, 0], sunCol: '#000000', sunSize: 0 }); S.add(sky);
  const L = sun(S, '#ffffff', 1.6, [0.3, 1, 0.5], 30); S.add(new THREE.HemisphereLight('#ffffff', '#b0b0b0', 1.2));
  const tl = []; for (let i = 0; i < 4; i++) { const p = new THREE.PointLight('#ffe2b0', 12, 14, 2); S.add(p); tl.push(p); }
  const C = cam(48); const o = new THREE.Object3D();
  return { scene: S, camera: C, update(lt) {
    const T = lt + 27;
    // the wave of breaking runs from far end toward the camera
    const white = smooth(27.6, 29.6, T);
    S.fog.color.setRGB(lerp(0.12, 1, white), lerp(0.1, 1, white), lerp(0.1, 1, white)); S.fog.near = lerp(6, 30, white); S.fog.far = lerp(70, 160, white);
    S.userData.clear = S.fog.color.getHex(); sky.visible = white > 0.02; sky.material.uniforms.top.value.copy(S.fog.color); sky.material.uniforms.mid.value.copy(S.fog.color); sky.material.uniforms.hor.value.copy(S.fog.color);
    const camZ = 2 - lt * 4.2 + lt * lt * 0.35;
    meshes.forEach((im) => { im.userData.cells.forEach((c, i) => {
      const startT = 27.35 + ((c.z - (camZ - 70)) / 70) * -1.0 + 1.0 + (Math.sin(c.x * 3.1 + c.z * 1.7 + c.y) * 0.5 + 0.5) * 0.4; const a = Math.max(0, T - startT);
      o.position.set(c.x + c.vx * a + Math.sign(c.x) * a * a * 0.6, c.y + c.vy * a + a * a * 0.3, c.z + c.vz * a * 0.5);
      o.rotation.set(c.rx * a, c.ry * a, c.rx * a * 0.5); o.scale.setScalar(Math.max(0.001, 1 - smooth(1.2, 3.2, a) * 0.85)); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    }); im.instanceMatrix.needsUpdate = true; });
    taxi.position.set(2.2, 1, camZ - 18 - lt * 9); taxi.visible = T < 28.6; taxi.scale.setScalar(1 - smooth(28.0, 28.6, T));
    tl.forEach((p, i) => { p.position.set(i % 2 ? 4 : -4, 6.5, camZ - 4 - i * 8); p.intensity = 12 * (1 - white); });
    const p = v3(0.6 + Math.sin(lt * 0.8) * 0.2, 3.0 + lt * 0.2, camZ); look(C, p, v3(0.2, 2.6 + lt * 0.25, camZ - 20));
    L.userData.follow(v3(0, 1, camZ - 12));
    return { focus: 12, aperture: 0.01, maxBlur: 0.01, bloom: lerp(0.9, 0.5, white), bloomThreshold: 0.7, exposure: lerp(1.15, 1.0, white), gain: [1.02, 1.0, 0.98], lift: [0, 0.01, 0.03], sat: lerp(1.05, 0.85, white), vig: lerp(0.45, 0.25, white), zoomBlur: (1 - smooth(0, 0.35, lt)) * 0.2 };
  } };
}

// ============ 7. ALONE IN THE WHITE VOID ============
export function sceneVoid(ctx) {
  const S = new THREE.Scene(); const r = rng(77);
  S.userData.clear = '#f3f2ef'; S.fog = new THREE.Fog('#f3f2ef', 12, 60);
  S.add(makeSky({ top: '#f3f2ef', mid: '#f3f2ef', hor: '#f3f2ef', sunDir: [0, 1, 0], sunCol: '#000000', sunSize: 0 }));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.28 })); floor.rotation.x = -PI / 2; floor.receiveShadow = true; S.add(floor);
  const block = tbox(1, 1, 1, 'stone'); block.position.set(0, 0.5, 0); S.add(block);
  const sign = signPost('香港'); sign.position.set(1.15, 0, -0.1); sign.rotation.y = -0.25; S.add(sign);
  const G = girl(); S.add(G); G.position.set(0, 1 - 0.75 + 2 / 16, 0.05); G.rotation.y = -0.35;
  const floaters = [];
  for (let i = 0; i < 22; i++) { const t = ['grass_side', 'stone', 'oak_planks', 'cherry_leaves', 'tunnel_tile', 'concrete_teal', 'brick', 'window_lit'][(r() * 8) | 0]; const b = tbox(1, 1, 1, t); const a = r() * PI * 2, d = 7 + r() * 22; b.position.set(Math.cos(a) * d, 1 + r() * 9, -Math.abs(Math.sin(a)) * d - 4); b.userData.ph = r() * 6; b.scale.setScalar(0.4 + r() * 0.6); S.add(b); floaters.push(b); }
  const L = sun(S, '#ffffff', 2.2, [-0.6, 1, 0.5], 8, 2048); S.add(new THREE.HemisphereLight('#ffffff', '#cfcac2', 1.25));
  const C = cam(36);
  return { scene: S, camera: C, update(lt) {
    const T = lt + 30.5;
    pose(G, { sit: true, slump: 1, headDown: 1 + Math.sin(T * 0.7) * 0.03 });
    floaters.forEach((b) => { b.position.y += Math.sin(T * 0.6 + b.userData.ph) * 0.003; b.rotation.y = T * 0.15 + b.userData.ph; b.rotation.x = T * 0.08 + b.userData.ph; });
    const k = ease(clamp(lt / 4.5));
    const p = v3(lerp(3.9, 2.3, k), lerp(2.2, 1.55, k), lerp(5.4, 3.3, k)); look(C, p, v3(0.35, lerp(1.25, 1.3, k), 0));
    L.userData.follow(v3(0, 0, 0));
    const grey = smooth(32.7, 33.7, T), black = smooth(33.7, 34.8, T);
    return { focus: p.distanceTo(v3(0, 1.3, 0)), aperture: 0.015, maxBlur: 0.008, bloom: 0.35, bloomThreshold: 0.9, exposure: 1.0, gain: [1.0, 1.0, 0.99], lift: [0, 0.005, 0.015], sat: 0.92, vig: 0.3, grain: 0.04,
      fade: black > 0 ? 0.55 + black * 0.45 : grey * 0.55, fadeCol: black > 0 ? [0.5 * (1 - black), 0.5 * (1 - black), 0.5 * (1 - black)] : [0.5, 0.5, 0.5], zoomBlur: (1 - smooth(0, 0.3, lt)) * 0.15 };
  } };
}

// Mong Kok-style street dressing: window cages, laundry poles, bamboo scaffolding, roadside railings,
// tall sodium street lamps, a zebra crossing with "look right" painted on the road.
function hkStreetDetails(S, w, r, Z0, Z1, rainy) {
  const metal = new THREE.MeshStandardMaterial({ color: '#8d949b', roughness: 0.45, metalness: 0.6 });
  // window cages (iron grilles bolted outside windows)
  for (const side of [-1, 1]) { const xf = side * 9; for (let z = Z1 - 1; z > Z0 + 2; z--) for (let y = 6; y < 36; y++) { const b = w.get(xf, y, z); if ((b === B.win_lit || b === B.win_dark) && r() < 0.22 && !w.get(xf - side, y, z)) w.set(xf - side, y, z, 'iron_bars'); } }
  // laundry poles with clothes
  const clothCols = ['#e8e4dc', '#d94a3a', '#3a6fd9', '#f0d060', '#7ac0a0', '#e88aa0', '#ffffff'];
  for (let i = 0; i < 46; i++) {
    const side = r() < 0.5 ? -1 : 1; const z = Z1 - 2 - r() * (Z1 - Z0 - 20); const y = 7 + ((r() * 20) | 0) + 0.8; const face = side < 0 ? -8 : 9; const len = 1.6 + r() * 1.2;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.05), metal); pole.position.set(face - side * len / 2, y, z); S.add(pole);
    const n = 1 + ((r() * 3) | 0); for (let k = 0; k < n; k++) { const cw = 0.35 + r() * 0.25, ch = 0.4 + r() * 0.35; const c = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.03), new THREE.MeshStandardMaterial({ color: clothCols[(r() * clothCols.length) | 0], roughness: 0.9 })); c.rotation.y = PI / 2; c.position.set(face - side * (0.4 + k * len / n), y - ch / 2, z); c.castShadow = true; S.add(c); }
  }
  // bamboo scaffolding on one building
  { const bam = new THREE.MeshStandardMaterial({ color: '#c9a860', roughness: 0.8 }); const net = new THREE.MeshStandardMaterial({ color: '#3c7a4a', roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    const x = 8.4, z0 = -2, z1 = -16, top = 22;
    for (let z = z0; z >= z1; z -= 1.4) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, top, 0.07), bam); p.position.set(x, 1 + top / 2, z); S.add(p); }
    for (let y = 2; y <= top; y += 1.6) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, z0 - z1), bam); p.position.set(x, 1 + y, (z0 + z1) / 2); S.add(p); }
    const n = new THREE.Mesh(new THREE.PlaneGeometry(z0 - z1, top - 8), net); n.rotation.y = PI / 2; n.position.set(x - 0.05, 1 + 8 + (top - 8) / 2, (z0 + z1) / 2); S.add(n); }
  // roadside guardrails (with gaps at the crossing and the taxi stand)
  for (const [x, gaps] of [[-4.5, [[-11, -16]]], [5.5, [[-11, -16], [10, -2]]]]) for (let z = Z1 - 1; z > Z0 + 18; z -= 2) {
    if (gaps.some(([a, b]) => z <= a && z >= b)) continue;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 2), metal); rail.position.set(x, 2.0, z - 1); S.add(rail);
    const rail2 = rail.clone(); rail2.position.y = 1.35; S.add(rail2);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), metal); post.position.set(x, 1.52, z); S.add(post);
    for (let k = 0.4; k < 2; k += 0.4) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.62, 0.03), metal); v.position.set(x, 1.67, z - k); S.add(v); }
  }
  // tall sodium street lamps arching over the road
  const lampHead = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffa64a').multiplyScalar(3) });
  let nl = 0;
  for (let z = 16; z > Z0 + 14; z -= 16) for (const side of [-1, 1]) {
    const x = side < 0 ? -4.4 : 5.4; const pole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 8.5, 0.22), metal); pole.position.set(x, 1 + 4.25, z + (side > 0 ? 8 : 0)); S.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.14), metal); arm.position.set(x - side * 1.2, 9.4, pole.position.z); S.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.4), lampHead); head.position.set(x - side * 2.3, 9.25, pole.position.z); S.add(head);
    if (nl < 3 && pole.position.z > -30) { const pl = new THREE.PointLight('#ff9a40', 18, 16, 2); pl.position.set(head.position.x, 8.8, head.position.z); S.add(pl); nl++; }
  }
  // zebra crossing + painted "look right" (望右)
  const white = new THREE.MeshStandardMaterial({ color: '#d8d8d2', roughness: 0.6 });
  for (let x = -3.6; x < 4.8; x += 0.9) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 4.2), white); st.position.set(x, 1.035, -13.5); st.receiveShadow = true; S.add(st); }
  for (const [x, rot] of [[2.6, 0], [-1.6, PI]]) { const t = wallSign('望右', '#e8e0c0', { px: 16, scale: 0.07, bg: null, glow: 0.9 }); t.rotation.set(-PI / 2, 0, rot); t.position.set(x, 1.04, -10.4); S.add(t); }
}
