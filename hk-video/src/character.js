// Original Minecraft-proportion characters built from 64x64 skins (standard skin layout).
import * as THREE from 'three';
import { rng } from './tex.js';

// Standard 64x64 skin layout: [u, v, w, h, d] for base and overlay
const LAYOUT = (slim) => ({
  head: { b: [0, 0, 8, 8, 8], o: [32, 0, 8, 8, 8] },
  body: { b: [16, 16, 8, 12, 4], o: [16, 32, 8, 12, 4] },
  armR: { b: [40, 16, slim ? 3 : 4, 12, 4], o: [40, 32, slim ? 3 : 4, 12, 4] },
  armL: { b: [32, 48, slim ? 3 : 4, 12, 4], o: [48, 48, slim ? 3 : 4, 12, 4] },
  legR: { b: [0, 16, 4, 12, 4], o: [0, 32, 4, 12, 4] },
  legL: { b: [16, 48, 4, 12, 4], o: [0, 48, 4, 12, 4] },
});
// rect of a face inside a box's texture region
function faceRect([u, v, w, h, d], f) {
  switch (f) {
    case 'top': return [u + d, v, w, d];
    case 'bottom': return [u + d + w, v, w, d];
    case 'right': return [u, v + d, d, h];   // character's right side (-x)
    case 'front': return [u + d, v + d, w, h];
    case 'left': return [u + d + w, v + d, d, h]; // +x
    case 'back': return [u + 2 * d + w, v + d, w, h];
  }
}

class SkinPainter {
  constructor(slim) { this.c = document.createElement('canvas'); this.c.width = 64; this.c.height = 64; this.g = this.c.getContext('2d'); this.L = LAYOUT(slim); this.slim = slim; }
  px(x, y, col) { if (!col) return; this.g.fillStyle = col; this.g.fillRect(x, y, 1, 1); }
  // paint face: fn(x,y,w,h) -> color|null
  face(part, layer, f, fn) { const [fx, fy, fw, fh] = faceRect(this.L[part][layer], f); for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) this.px(fx + x, fy + y, fn(x, y, fw, fh)); }
  all(part, layer, fn) { for (const f of ['top', 'bottom', 'right', 'front', 'left', 'back']) this.face(part, layer, f, (x, y, w, h) => fn(f, x, y, w, h)); }
}

// ---------- GIRL (original: ash-brown puffy hair, coral hoodie, white knee socks) ----------
export function paintGirl() {
  const S = new SkinPainter(true); const r = rng(77);
  const H = { l: '#b8968a', m: '#a07b6c', d: '#86624f', k: '#6e4f40' };
  const COLS = [H.m, H.l, H.m, H.m, H.l, H.m, H.d, H.m]; const strand = (x, y) => { const c = COLS[(x + (y >> 2)) % 8]; return y > 5 && c === H.l ? H.m : (y > 6 && c === H.m && x % 3 === 0) ? H.d : c; };
  const SK = { b: '#f7dccb', s: '#eec7b2', blush: '#f4aaa4' };
  const C = { l: '#f7b3a5', b: '#ef9a8a', s: '#da8274', d: '#c06b61' };
  // head base
  S.face('head', 'b', 'front', (x, y) => {
    if (y < 4) return y === 3 ? ((x % 3 === 1) ? H.d : H.m) : strand(x, y);
    if (y === 4) return (x === 1 || x === 2 || x === 5 || x === 6) ? '#3d2b2b' : SK.b;
    if (y === 5) return x === 1 || x === 6 ? '#ffffff' : (x === 2 || x === 5) ? '#e8899c' : SK.b;
    if (y === 6) return (x === 1 || x === 6) ? SK.blush : SK.b;
    return SK.b;
  });
  S.face('head', 'b', 'top', (x, y) => (x === 3 ? H.d : strand(x, y)));
  S.face('head', 'b', 'bottom', () => SK.s);
  for (const f of ['right', 'left', 'back']) S.face('head', 'b', f, (x, y) => strand(x, y));
  // hat layer (puffy hair volume, side strands, clips)
  S.face('head', 'o', 'front', (x, y) => {
    if (x === 0 || x === 7) return y < 8 ? (y === 7 ? H.d : strand(x + 1, y)) : null;
    if (y < 2) return strand(x, y);
    if (y === 2 && (x === 1 || x === 3 || x === 4 || x === 6)) return H.m;
    return null;
  });
  S.face('head', 'o', 'top', (x, y) => (x === 3 ? H.d : (r() < .2 ? H.l : H.m)));
  for (const f of ['right', 'left', 'back']) S.face('head', 'o', f, (x, y) => (y === 7 && x % 2 ? H.d : strand(x + (f === 'back' ? 2 : 0), y)));
  S.face('head', 'o', 'bottom', (x, y) => (y > 5 || x === 0 || x === 7) ? H.d : null);
  // two white hair clips on her left side (+x / viewer's right)
  S.face('head', 'o', 'left', (x, y) => ((y === 1 || y === 3) && (x === 6 || x === 7)) ? '#ffffff' : null);
  S.face('head', 'o', 'front', (x, y) => ((y === 1 || y === 3) && x === 7) ? '#f2f2f2' : null);
  // body: oversized coral hoodie
  S.face('body', 'b', 'front', (x, y) => {
    if (y === 0) return C.s;
    if ((x === 3 || x === 4) && y > 0 && y < 4) return y === 3 ? '#ffffff' : '#fbe9e4'; // drawstrings
    if (y >= 7 && y <= 9 && x >= 1 && x <= 6) return (y === 7 || x === 1 || x === 6) ? C.s : C.b; // pocket
    if (y === 11) return C.d;
    return (x === 0 || x === 7) ? C.s : C.b;
  });
  S.face('body', 'b', 'back', (x, y) => (y < 3 ? (y === 2 ? C.d : C.s) : y === 11 ? C.d : C.b));
  for (const f of ['right', 'left']) S.face('body', 'b', f, (x, y) => (y === 11 ? C.d : C.s));
  S.face('body', 'b', 'top', () => C.l); S.face('body', 'b', 'bottom', () => C.d);
  // long hair strands over the front of hoodie + down her back (overlay)
  S.face('body', 'o', 'front', (x, y) => { if ((x === 0 || x === 7) && y < 6) return y === 5 ? H.d : strand(x, y); if ((x === 1 || x === 6) && y < 3) return H.m; return null; });
  S.face('body', 'o', 'back', (x, y) => (y < 8 || (y === 8 && x % 2 === 0)) ? (y >= 7 ? H.d : strand(x, y)) : null);
  S.face('body', 'o', 'top', (x, y) => (y >= 2 || x === 0 || x === 7) ? H.m : null);
  for (const f of ['right', 'left']) S.face('body', 'o', f, (x, y) => (y < 7 && (x >= 2 || y < 4)) ? strand(x, y) : null);
  // arms: puffy sleeves covering hands
  for (const a of ['armR', 'armL']) {
    S.all(a, 'b', (f, x, y) => (f === 'bottom' ? C.d : f === 'top' ? C.l : y >= 10 ? C.l : C.b));
    S.all(a, 'o', (f, x, y, w) => {
      if (f === 'top') return C.l; if (f === 'bottom') return C.s;
      if (y === 9) return C.d; // cuff seam
      if (y >= 10) return C.l;
      const edge = (f === 'front' || f === 'back') && (x === 0 || x === w - 1);
      return edge ? C.s : (y < 2 ? C.l : C.b);
    });
  }
  // legs: bare skin, white knee socks, small shoes
  for (const l of ['legR', 'legL']) {
    S.all(l, 'b', (f, x, y) => { if (f === 'top') return SK.s; if (f === 'bottom') return '#5b4038'; if (y >= 11) return '#7a5649'; if (y >= 6) return y === 6 ? '#e4e0dc' : '#f6f4f1'; return (f === 'back' || f === 'right' && l === 'legR' || f === 'left' && l === 'legL') ? SK.s : SK.b; });
    // hoodie hem over the thighs
    S.all(l, 'o', (f, x, y) => { if (f === 'top' || f === 'bottom') return null; if (y < 3) return y === 2 ? C.d : C.b; return null; });
  }
  return S.c;
}

// ---------- BOY (original: messy black hair, grey eyes, black tee, baggy jeans, white sneakers) ----------
export function paintBoy() {
  const S = new SkinPainter(false); const r = rng(91);
  const H = { k: '#141318', d: '#1d1c22', m: '#29272f', l: '#3a3842' };
  const hair = () => [H.d, H.m, H.d, H.l][(r() * 4) | 0];
  const SK = { b: '#c99670', s: '#b5815d', d: '#986a4b' };
  const T = { b: '#1f1f24', s: '#16161a', l: '#2e2e35' };
  const J = { b: '#2c3445', s: '#222838', l: '#3a4458', d: '#1a1f2b' };
  S.face('head', 'b', 'front', (x, y) => {
    if (y < 3) return hair();
    if (y === 3) return [0, 1, 3, 4, 6, 7].includes(x) ? hair() : SK.b; // fringe
    if (y === 4) return x === 1 || x === 6 ? '#e9e9ea' : (x === 2 || x === 5) ? '#7d848c' : (x === 0 || x === 7) ? H.d : SK.b;
    if (y === 5) return (x === 0 || x === 7) ? SK.s : SK.b;
    return SK.b;
  });
  S.face('head', 'b', 'top', () => hair()); S.face('head', 'b', 'bottom', () => SK.s);
  S.face('head', 'b', 'back', (x, y) => (y < 6 ? hair() : y === 6 && x % 3 ? H.d : SK.s));
  for (const f of ['right', 'left']) S.face('head', 'b', f, (x, y) => (y < 4 || (x > 4 && y < 7) ? hair() : (x === 3 && y === 4) ? SK.d : SK.b));
  // messy tufts on hat layer
  S.face('head', 'o', 'front', (x, y) => (y === 0 || (y === 1 && x % 2 === 0) || (y === 2 && (x === 2 || x === 5)) || (y === 3 && x === 2) || (y === 4 && x === 2 && false)) ? hair() : null);
  S.face('head', 'o', 'top', (x, y) => (r() < .7 ? hair() : null));
  for (const f of ['right', 'left', 'back']) S.face('head', 'o', f, (x, y) => (y < 2 || (y < 4 && r() < .6) || (f === 'back' && y < 6 && r() < .5)) ? hair() : null);
  // tee
  S.face('body', 'b', 'front', (x, y) => (y === 0 && (x >= 2 && x <= 5)) ? (x === 2 || x === 5 ? T.s : SK.s) : (x === 0 || x === 7) ? T.s : (y === 11 ? T.s : (y === 1 && x === 3 ? T.l : T.b)));
  S.face('body', 'b', 'back', (x, y) => (y === 11 ? T.s : T.b)); for (const f of ['right', 'left']) S.face('body', 'b', f, () => T.s);
  S.face('body', 'b', 'top', () => T.l); S.face('body', 'b', 'bottom', () => T.s);
  S.face('body', 'o', 'front', (x, y) => (y === 11 && x % 3 === 0) ? T.s : null);
  for (const a of ['armR', 'armL']) {
    S.all(a, 'b', (f, x, y) => { if (f === 'top') return T.l; if (f === 'bottom') return SK.s; if (y < 4) return y === 3 ? T.s : T.b; if (y >= 10) return SK.s; return f === 'back' ? SK.s : SK.b; });
    S.all(a, 'o', (f, x, y) => (f !== 'top' && f !== 'bottom' && y < 3) ? T.b : null);
  }
  for (const l of ['legR', 'legL']) {
    S.all(l, 'b', (f, x, y) => { if (f === 'top') return J.b; if (f === 'bottom') return '#9c9c9c'; if (y === 11) return '#b9b9b9'; if (y >= 9) return y === 9 && (x === 1 || x === 2) && f === 'front' ? '#d8d8d8' : '#efefef'; return (x === 0) ? J.s : (x === 3 ? J.d : (y % 4 === 1 && x === 2 ? J.l : J.b)); });
    // baggy cuff crumple
    S.all(l, 'o', (f, x, y) => (f === 'top' || f === 'bottom') ? null : (y === 8 ? J.d : (y === 7 && x % 2) ? J.s : (y < 1 ? J.s : null)));
  }
  return S.c;
}

// ---- outfit changes (same faces): girl's dress, boy's formal clothes ----
function restyle(canvas, slim, paint) { const S = new SkinPainter(slim); S.g.drawImage(canvas, 0, 0);
  for (const part of ['body', 'armR', 'armL', 'legR', 'legL']) for (const lay of ['b', 'o']) { const [u, v, w, h, d] = S.L[part][lay]; S.g.clearRect(u, v, 2 * (w + d), h + d); }
  paint(S); return S.c; }
export function paintGirlDress() {
  const D = { l: '#f4e6fb', b: '#e6cdf2', s: '#cfaee0', d: '#b48fca' }, SK = { b: '#f7dccb', s: '#eec7b2' }, H = { m: '#a07b6c', l: '#b8968a', d: '#86624f' };
  return restyle(paintGirl(), true, (S) => {
    S.all('body', 'b', (f, x, y) => (f === 'top' ? D.l : y === 0 && f === 'front' && x > 1 && x < 6 ? '#ffffff' : y === 4 || y === 5 ? (f === 'front' && (x === 3 || x === 4) ? '#ffffff' : D.d) : y % 4 === 3 && x % 3 === 0 ? D.l : D.b));
    S.face('body', 'o', 'back', (x, y) => (y < 8 ? [H.m, H.l, H.m, H.d][(x + (y >> 2)) % 4] : null));
    S.face('body', 'o', 'front', (x, y) => ((x === 0 || x === 7) && y < 5 ? H.m : null));
    for (const a of ['armR', 'armL']) { S.all(a, 'b', (f, x, y) => (f === 'top' ? D.l : y < 3 ? D.b : f === 'back' ? SK.s : SK.b)); S.all(a, 'o', (f, x, y) => (f !== 'bottom' && y < 3 ? (y === 2 ? D.d : D.l) : null)); }
    for (const l of ['legR', 'legL']) { S.all(l, 'b', (f, x, y) => (f === 'bottom' ? '#d8d0e0' : y >= 11 ? '#f4f0f6' : y === 10 ? '#cfc4d8' : SK.b));
      S.all(l, 'o', (f, x, y) => (f === 'top' ? D.b : f === 'bottom' ? null : y < 7 ? (y === 6 ? D.d : y % 3 === 2 && x % 2 ? D.l : D.b) : null)); }
  });
}
export function paintBoyFormal() {
  const W = { b: '#f2f2ee', s: '#d8d8d2' }, N = { b: '#1e2432', s: '#141824' }, SK = { b: '#c99670', s: '#b5815d' };
  return restyle(paintBoy(), false, (S) => {
    S.all('body', 'b', (f, x, y) => (f === 'top' ? W.b : f === 'front' && (x === 3 || x === 4) && y > 0 && y < 10 && y % 3 === 1 ? '#c8c8c0' : f === 'front' && y === 0 && (x === 3 || x === 4) ? SK.s : (f === 'left' || f === 'right') ? W.s : y === 11 ? N.b : W.b));
    for (const a of ['armR', 'armL']) S.all(a, 'b', (f, x, y) => (f === 'top' ? W.b : y >= 10 ? SK.b : y === 9 ? W.s : f === 'back' ? W.s : W.b));
    for (const l of ['legR', 'legL']) S.all(l, 'b', (f, x, y) => (f === 'bottom' ? '#111' : y >= 11 ? '#151515' : y === 10 ? '#1c1c1c' : x === 0 && f === 'front' ? N.s : N.b));
  });
}
// random background pedestrians
export function paintExtra(seed) {
  const S = new SkinPainter(false); const r = rng(seed);
  const pick = (a) => a[(r() * a.length) | 0];
  const skin = pick(['#e8c4a8', '#d4a785', '#c08e68', '#f0d2bc']);
  const hairC = pick(['#1b1a1f', '#2d221d', '#4a3426', '#6b6b70', '#1b1a1f']);
  const shirt = pick(['#d94a3a', '#3a6fd9', '#f0f0f0', '#2f2f35', '#e6b84a', '#5a9a5a', '#9a5ac8', '#e88aa0', '#7a5a40']);
  const pants = pick(['#2c3445', '#1d1d22', '#6a6a70', '#c8b89a', '#3a3a52']);
  S.all('head', 'b', (f, x, y) => (f === 'top' || y < 2 || f === 'back' || (f !== 'front' && x > 4 && y < 6)) ? hairC : (f === 'front' && y === 4 && (x === 2 || x === 5)) ? '#222' : skin);
  S.all('body', 'b', () => shirt);
  for (const a of ['armR', 'armL']) S.all(a, 'b', (f, x, y) => (y < 4 ? shirt : skin));
  for (const l of ['legR', 'legL']) S.all(l, 'b', (f, x, y) => (y >= 11 ? '#222' : pants));
  return S.c;
}

// ------------- geometry --------------
function skinBox(rect, sx, sy, sz, inflate) {
  // rect=[u,v,w,h,d]; box size in px (sx=w, sy=h, sz=d); centered at origin
  const px = 1 / 16; const hx = sx * px / 2 + inflate, hy = sy * px / 2 + inflate, hz = sz * px / 2 + inflate;
  const pos = [], uv = [], nrm = [], idx = [];
  const U = (x, y) => [x / 64, 1 - y / 64];
  const quad = (TL, TR, BR, BL, fr, n) => {
    const [fx, fy, fw, fh] = fr; const b = pos.length / 3;
    const uvs = [U(fx, fy), U(fx + fw, fy), U(fx + fw, fy + fh), U(fx, fy + fh)];
    [TL, TR, BR, BL].forEach((p, i) => { pos.push(...p); uv.push(...uvs[i]); nrm.push(...n); });
    idx.push(b, b + 3, b + 2, b, b + 2, b + 1);
  };
  const f = (n) => faceRect(rect, n);
  quad([-hx, hy, hz], [hx, hy, hz], [hx, -hy, hz], [-hx, -hy, hz], f('front'), [0, 0, 1]);
  quad([hx, hy, -hz], [-hx, hy, -hz], [-hx, -hy, -hz], [hx, -hy, -hz], f('back'), [0, 0, -1]);
  quad([-hx, hy, -hz], [-hx, hy, hz], [-hx, -hy, hz], [-hx, -hy, -hz], f('right'), [-1, 0, 0]);
  quad([hx, hy, hz], [hx, hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], f('left'), [1, 0, 0]);
  quad([-hx, hy, -hz], [hx, hy, -hz], [hx, hy, hz], [-hx, hy, hz], f('top'), [0, 1, 0]);
  quad([-hx, -hy, hz], [hx, -hy, hz], [hx, -hy, -hz], [-hx, -hy, -hz], f('bottom'), [0, -1, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setIndex(idx);
  return g;
}

export function makeCharacter(skinCanvas, { slim = false, puffy = 0 } = {}) {
  const tex = new THREE.CanvasTexture(skinCanvas); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  const matB = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, alphaTest: 0.5 });
  const matO = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, alphaTest: 0.5, side: THREE.DoubleSide });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  const L = LAYOUT(slim); const px = 1 / 16; const aw = slim ? 3 : 4;
  const root = new THREE.Group(); const rig = {};
  function part(name, w, h, d, pivot, offset, inflO) {
    const pv = new THREE.Group(); pv.position.set(...pivot);
    for (const [lay, inf, mat] of [['b', 0, matB], ['o', inflO, matO]]) {
      const m = new THREE.Mesh(skinBox(L[name][lay], w, h, d, inf), mat); m.position.set(...offset); m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = depth; pv.add(m);
    }
    root.add(pv); rig[name] = pv; return pv;
  }
  part('legR', 4, 12, 4, [-2 * px, 12 * px, 0], [0, -6 * px, 0], 0.25 * px + puffy * 0.3 * px);
  part('legL', 4, 12, 4, [2 * px, 12 * px, 0], [0, -6 * px, 0], 0.25 * px + puffy * 0.3 * px);
  part('body', 8, 12, 4, [0, 12 * px, 0], [0, 6 * px, 0], 0.25 * px + puffy * 0.25 * px);
  part('armR', aw, 12, 4, [-(4 + aw / 2) * px, 22 * px, 0], [0, -4 * px, 0], 0.25 * px + puffy * px);
  part('armL', aw, 12, 4, [(4 + aw / 2) * px, 22 * px, 0], [0, -4 * px, 0], 0.25 * px + puffy * px);
  part('head', 8, 8, 8, [0, 24 * px, 0], [0, 4 * px, 0], 0.5 * px + puffy * 0.35 * px);
  root.userData.rig = rig;
  return root;
}

// poses ---------------------------------------------------------
export function pose(ch, p = {}) {
  const R = ch.userData.rig; const px = 1 / 16;
  const walk = p.walk || 0, ph = p.phase || 0; const sw = Math.sin(ph) * walk;
  for (const k in R) R[k].rotation.set(0, 0, 0);
  R.legR.rotation.x = sw * 0.7; R.legL.rotation.x = -sw * 0.7;
  R.armR.rotation.x = -sw * 0.55; R.armL.rotation.x = sw * 0.55;
  R.armR.rotation.z = -0.03; R.armL.rotation.z = 0.03;
  R.body.position.y = 12 * px; R.legR.position.y = R.legL.position.y = 12 * px;
  R.head.position.set(0, 24 * px, 0); R.armR.position.y = R.armL.position.y = 22 * px;
  if (p.sit) { R.legR.rotation.x = R.legL.rotation.x = -Math.PI / 2 + 0.15; R.legR.rotation.y = 0.08; R.legL.rotation.y = -0.08; }
  const slump = p.slump || 0; // shoulders forward + head down
  R.body.rotation.x = slump * 0.18;
  if (slump) { const a = slump * 0.18; const by = 12 * px; R.head.position.set(0, by + Math.cos(a) * 12 * px, Math.sin(a) * 12 * px); R.armR.position.set(R.armR.position.x, by + Math.cos(a) * 10 * px, Math.sin(a) * 10 * px); R.armL.position.set(R.armL.position.x, by + Math.cos(a) * 10 * px, Math.sin(a) * 10 * px); }
  R.head.rotation.x = (p.headDown || 0) * 0.55 + (p.headUp ? -p.headUp * 0.4 : 0);
  R.head.rotation.y = p.headTurn || 0;
  if (p.armsDown) { R.armR.rotation.x = -0.1 * slump - 0.25; R.armL.rotation.x = -0.1 * slump - 0.25; R.armR.rotation.z = 0.12; R.armL.rotation.z = -0.12; }
  if (p.holdUp != null) { R.armR.rotation.x = -1.2 * p.holdUp; R.armR.rotation.z = 0.12 * p.holdUp; }
  if (p.reachUp != null) { R.armR.rotation.x = -2.6 * p.reachUp; R.armL.rotation.x = -2.2 * p.reachUp; }
  if (p.handOnRail) { R.armR.rotation.x = -0.75; R.armL.rotation.x = -0.75; R.armR.rotation.z = 0.15; R.armL.rotation.z = -0.15; }
  if (p.holdHand) { R.armL.rotation.x = -0.15 + sw * 0.15; R.armL.rotation.z = 0.25; }
  if (p.holdHandR) { R.armR.rotation.x = -0.15 + sw * 0.15; R.armR.rotation.z = -0.25; }
  if (p.windLean) { R.body.rotation.x -= p.windLean * 0.15; R.head.rotation.x += p.windLean * 0.3; R.armR.rotation.x = -0.9 * p.windLean; R.armR.rotation.z = 0.5 * p.windLean; }
  if (p.offerHand) { R.armR.rotation.x = -1.25 * p.offerHand; R.armR.rotation.y = 0.2 * p.offerHand; }
  if (p.danceHold) { R.armR.rotation.set(-1.1, 0, 0.35); R.armL.rotation.set(-1.0, 0, -0.55); }
  if (p.kiss) { R.head.rotation.x = -0.18 * p.kiss; R.head.rotation.z = 0.12 * p.kiss; R.body.rotation.x -= 0.03 * p.kiss; }
  if (p.sit) { R.armR.rotation.x = -0.55; R.armL.rotation.x = -0.55; R.armR.rotation.z = 0.1; R.armL.rotation.z = -0.1; }
}

// ---------- acting: clear, readable actions layered on top of pose() ----------
// k = progress 0..1 of the action, ph = cycle phase for repeating actions
export function act(ch, name, k = 1, o = {}) {
  const R = ch.userData.rig, px = 1 / 16;
  switch (name) {
    case 'run': { const sw = Math.sin(o.ph || 0); R.legR.rotation.x = sw * 0.95; R.legL.rotation.x = -sw * 0.95; R.armR.rotation.x = -sw * 0.9 - 0.2; R.armL.rotation.x = sw * 0.9 - 0.2; R.body.rotation.x = 0.18; R.head.rotation.x = -0.12; ch.position.y += Math.abs(sw) * 0.07; break; }
    case 'pullHand': R.armL.rotation.set(0.9 * k, 0, -0.35 * k); R.head.rotation.y = 0.6 * k; break;     // reaching back holding someone's hand
    case 'beingPulled': R.armR.rotation.set(-1.2 * k, 0, -0.1); break;                              // arm stretched forward
    case 'push': R.armR.rotation.set(-1.55 * k, 0, 0.15); R.armL.rotation.set(-1.55 * k, 0, -0.15); R.body.rotation.x = 0.2 * k; break;
    case 'catch': R.armR.rotation.set(-1.25 * k, 0, 0.3 * k); R.armL.rotation.set(-1.25 * k, 0, -0.3 * k); R.head.rotation.x = -0.25 * k; break;
    case 'carried': R.armR.rotation.set(-2.4, 0, 0.6); R.armL.rotation.set(-0.6, 0, -0.3); R.legR.rotation.x = -0.25; R.legL.rotation.x = -0.4; R.head.rotation.x = -0.3; break;
    case 'jump': R.legR.rotation.x = 0.5 * k; R.legL.rotation.x = -0.3 * k; R.armR.rotation.set(-2.6 * k, 0, 0.3 * k); R.armL.rotation.set(-2.6 * k, 0, -0.3 * k); break;
    case 'lie': R.armR.rotation.set(-2.9, 0, 0.2); R.armL.rotation.set(-0.2, 0, -0.35); R.head.rotation.y = (o.turn || 0); break; // arm behind the head
    case 'kneel': ch.position.y -= 0.42; R.legL.rotation.x = 1.45; R.legR.rotation.x = -1.35; R.body.rotation.x = 0.45 * k; R.head.rotation.x = 0.5 * k;
      R.armR.rotation.set(-0.9 - Math.sin(o.ph || 0) * 0.15, 0, 0.1); R.armL.rotation.set(-0.95 + Math.sin(o.ph || 0) * 0.15, 0, -0.1); break;
    case 'reach': R.armR.rotation.set(-1.5 * k, 0.25 * k, 0); R.head.rotation.x = -0.1 * k; break;     // open hand toward someone
    case 'take': R.armL.rotation.set(-1.35 * k, -0.25 * k, 0); break;
    case 'throwUp': { const a = k < 0.5 ? k * 2 : 1; R.armR.rotation.set(lerpA(-0.3, -3.0, a), 0, 0.2); R.head.rotation.x = -0.5 * k; break; }
    case 'tug': R.armL.rotation.set(-1.35 * k, 0, 0.45 * k); R.body.rotation.x = -0.08 * k; R.head.rotation.x = -0.2 * k; break; // pulls him in by the collar
    case 'lookUp': R.head.rotation.x = -0.55 * k; break;
    case 'wave': R.armR.rotation.set(-2.7, 0, 0.3 + Math.sin(o.ph || 0) * 0.4); break;
    case 'twirl': R.armR.rotation.set(-2.9 * k, 0, 0.2); R.armL.rotation.set(0, 0, -0.9 * k); break;
  }
}
const lerpA = (a, b, t) => a + (b - a) * t;

// ---------- held items: extruded pixel sprites (like Minecraft held items) ----------
export function makeItem(rows, pal, size = 0.6) {
  const n = rows.length, s = size / n, g = new THREE.BoxGeometry(s, s, s * 1.4);
  const pos = [], nor = [], col = []; const c = new THREE.Color();
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (!pal[ch]) return; c.set(pal[ch]); const gi = g.clone(); gi.translate((x - n / 2 + 0.5) * s, (n / 2 - y - 0.5) * s, 0);
    const a = gi.toNonIndexed(); pos.push(...a.attributes.position.array); nor.push(...a.attributes.normal.array); for (let i = 0; i < a.attributes.position.count; i++) col.push(c.r, c.g, c.b); }));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); m.castShadow = true; return m;
}
export function holdItem(ch, item, hand = 'armR') { const p = new THREE.Group(); p.position.set(0, -10 / 16, -0.12); p.rotation.set(-PI2, 0, 0); p.add(item); ch.userData.rig[hand].add(p); return p; }
const PI2 = Math.PI / 2;
export const ITEMS = {
  bucket: [['....gggg....', '...g....g...', '..g......g..', '.gwwwwwwwwg.', '.gwwwwwwwwg.', '.gwwwwwwwwg.', '..gwwwwwwg..', '..gGGGGGGg..', '...gGGGGg...', '...gGGGGg...', '....gggg....', '............'], { g: '#5a5f68', G: '#9aa0a8', w: '#f8f8f4' }],
  boots: [['............', '..bbb.......', '..bBb.......', '..bBb.......', '..bBb.......', '..bBb.......', '..bBbbbb....', '..bBBBBBb...', '..bBBBBBBb..', '..wwwwwwww..', '............', '............'], { b: '#3a2416', B: '#6a4428', w: '#e8e8e8' }],
  dress: [['...pp..pp...', '...pPPPPp...', '....pPPp....', '...pPPPPp...', '...pPPPPp...', '..pPPPPPPp..', '..pPPWPPPp..', '.pPPPPPPPPp.', '.pPPPPPPPPp.', 'pPPPPPPPPPPp', 'pppppppppppp', '............'], { p: '#b48fca', P: '#e6cdf2', W: '#ffffff' }],
  heart: [['............', '..rr...rr...', '.rRRr.rRRr..', '.rRRRrRRRr..', '.rRRRRRRRr..', '..rRRRRRr...', '...rRRRr....', '....rRr.....', '.....r......', '............', '............', '............'], { r: '#a01020', R: '#ff3048' }],
};
