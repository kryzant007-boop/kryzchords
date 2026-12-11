// Voxel world + greedy-free face mesher with Minecraft-style smooth-lighting AO.
import * as THREE from 'three';
import { TILE, tileUV } from './tex.js';

// kind: o=opaque, c=cutout (leaves), e=emissive, g=glass, x=cross plant
export const B = {}; const DEFS = [null];
function def(name, tiles, kind = 'o', glow = 0) {
  const t = Array.isArray(tiles) ? tiles : [tiles, tiles, tiles];
  B[name] = DEFS.length; DEFS.push({ name, top: TILE[t[0]], bottom: TILE[t[1]], side: TILE[t[2]], kind, glow });
}
def('grass', ['grass_top', 'dirt', 'grass_side']); def('dirt', 'dirt'); def('stone', 'stone'); def('cobble', 'cobble');
def('planks', 'oak_planks'); def('dark_planks', 'dark_planks'); def('cherry_log', ['log_top', 'log_top', 'cherry_log']);
def('cherry_leaves', 'cherry_leaves', 'c'); def('leaves', 'green_leaves', 'c'); def('path', 'path');
def('stone_bricks', 'stone_bricks'); def('smooth_stone', 'smooth_stone'); def('concrete', 'concrete_grey');
def('white', 'concrete_white'); def('black', 'concrete_black'); def('cream', 'concrete_cream'); def('teal', 'concrete_teal');
def('terracotta', 'terracotta'); def('brick', 'brick'); def('glass', 'glass', 'g');
def('win_lit', 'window_lit', 'e', 1.3); def('win_dark', 'window_dark'); def('iron_bars', 'iron_bars', 'c');
def('asphalt', 'asphalt'); def('road_white', 'road_white'); def('road_yellow', 'road_yellow'); def('sidewalk', 'sidewalk');
def('lantern', 'lantern', 'e', 2.5); def('lamp', 'lamp', 'e', 2.0);
def('tall_grass', 'tall_grass', 'x'); def('flower_pink', 'flower_pink', 'x'); def('flower_white', 'flower_white', 'x'); def('flower_yellow', 'flower_yellow', 'x');
def('red_wool', 'red_wool'); def('sail', 'sail'); def('sand', 'sand');
def('neon_pink', 'neon_pink', 'e', 3); def('neon_cyan', 'neon_cyan', 'e', 3); def('neon_red', 'neon_red', 'e', 3); def('neon_yellow', 'neon_yellow', 'e', 3); def('neon_green', 'neon_green', 'e', 3);
def('tile_floor', 'tile_floor'); def('void', 'void'); def('quartz', 'quartz'); def('cherry_planks', 'cherry_planks');
def('tunnel_tile', 'tunnel_tile'); def('tunnel_red', 'tunnel_red'); def('metal', 'metal'); def('dark_metal', 'dark_metal');
def('hedge', 'hedge'); def('roof', 'roof_tile'); def('pink', 'pink_concrete'); def('paper_wall', 'paper_wall'); def('ac', 'ac_unit'); def('gravel', 'gravel');
def('spruce_planks', 'spruce_planks'); def('birch_planks', 'birch_planks'); def('deepslate', 'deepslate_tiles'); def('andesite', 'polished_andesite');
def('mossy_cobble', 'mossy_cobble'); def('quartz_pillar', 'quartz_pillar'); def('prismarine', 'prismarine'); def('copper', 'copper'); def('ox_copper', 'oxidized_copper');
def('sea_lantern', 'sea_lantern', 'e', 2.4); def('redstone_lamp', 'redstone_lamp', 'e', 2.2); def('glowstone', 'glowstone', 'e', 2.4);
for (const n of ['red', 'green', 'lime', 'yellow', 'orange', 'blue', 'light_blue', 'cyan', 'purple', 'magenta', 'brown', 'light_gray']) def('c_' + n, 'c_' + n);
def('white_wool', 'white_wool'); def('green_wool', 'green_wool'); def('iron_block', 'iron_block'); def('smooth_sandstone', 'smooth_sandstone');
def('spruce_log', ['log_top', 'log_top', 'spruce_log']); def('tinted_glass', 'tinted_glass', 'g');
def('wheat', 'wheat', 'k'); def('hay', ['hay_top', 'hay_top', 'hay_side']); def('pumpkin', ['hay_top', 'dirt', 'pumpkin_side']);
def('jack', 'jack_face', 'e', 1.4); def('note_block', 'note_block'); def('jukebox', ['jukebox_top', 'jukebox_side', 'jukebox_side']);
def('chain', 'chain', 'x'); def('lantern_mc', 'lantern', 'L', 2.6); def('end_rod', 'end_rod', 'R', 3.0); def('amethyst', 'amethyst');
def('firefly_bush', 'firefly_bush', 'x'); def('oak_log', ['log_top', 'log_top', 'oak_log']); def('rose', 'flower_rose', 'x'); def('cornflower', 'flower_corn', 'x');
def('daisy', 'flower_daisy', 'x'); def('allium', 'flower_allium', 'x'); def('pink_petals', 'pink_petals', 'P'); def('farmland', ['farmland', 'dirt', 'dirt']);
def('bookshelf', ['oak_planks', 'oak_planks', 'bookshelf']); def('moss', 'moss'); def('pane', 'glass_pane', 'N');
def('oak_fence', 'oak_planks', 'F'); def('spruce_fence', 'spruce_planks', 'F'); def('oak_slab', 'oak_planks', 'S'); def('quartz_slab', 'quartz', 'S');
def('stone_slab', 'smooth_stone', 'S'); def('red_carpet', 'red_carpet', 'C'); def('white_carpet', 'white_wool', 'C'); def('moss_carpet', 'moss', 'C');
export const BDEF = DEFS;

export class World {
  constructor(x0, y0, z0, x1, y1, z1) {
    this.x0 = x0; this.y0 = y0; this.z0 = z0; this.sx = x1 - x0; this.sy = y1 - y0; this.sz = z1 - z0;
    this.d = new Uint8Array(this.sx * this.sy * this.sz);
  }
  idx(x, y, z) { x -= this.x0; y -= this.y0; z -= this.z0; if (x < 0 || y < 0 || z < 0 || x >= this.sx || y >= this.sy || z >= this.sz) return -1; return (y * this.sz + z) * this.sx + x; }
  get(x, y, z) { const i = this.idx(x, y, z); return i < 0 ? 0 : this.d[i]; }
  set(x, y, z, b) { const i = this.idx(x, y, z); if (i >= 0) this.d[i] = typeof b === 'string' ? B[b] : b; }
  fill(x0, y0, z0, x1, y1, z1, b) { // inclusive
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, z, b);
  }
  opaqueAt(x, y, z) { const b = this.get(x, y, z); if (!b) return false; const k = DEFS[b].kind; return k === 'o' || k === 'e'; }
}

const FACES = [ // normal, 4 corners (ccw seen from outside), uv corners
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], s: 'side' },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: 'side' },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 'top' },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: 'bottom' },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: 'side' },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], s: 'side' },
];
const UVC = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO = [0.42, 0.62, 0.82, 1.0];

class Buf { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.sw = []; }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.sw.length) g.setAttribute('sway', new THREE.Float32BufferAttribute(this.sw, 1));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  } }

export function swayPatch(mat, uniforms) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime; sh.uniforms.uWind = uniforms.uWind;
    sh.vertexShader = 'attribute float sway;\nuniform float uTime; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      { vec4 wp0 = modelMatrix * vec4(position,1.0); float ph = wp0.x*0.7 + wp0.z*0.5;
        transformed.x += sway * (0.08 + 0.12*uWind) * sin(uTime*2.3 + ph);
        transformed.z += sway * (0.05 + 0.08*uWind) * cos(uTime*1.7 + ph*1.3); }`);
  };
  mat.customProgramCacheKey = () => 'sway';
}


// emit an axis-aligned box (block-space coordinates) with pixel-locked UVs from one tile
function boxInto(bf, b, tid, col = [1, 1, 1], sides = [1, 1, 1, 1, 1, 1]) {
  const uv = tileUV(tid);
  FACES.forEach((F, fi) => {
    if (!sides[fi]) return; const base = bf.p.length / 3;
    const ax = [0, 1, 2].filter((a) => F.n[a] === 0); const uA = F.n[1] !== 0 ? 0 : (F.n[0] !== 0 ? 2 : 0), vA = F.n[1] !== 0 ? 2 : 1;
    F.c.forEach((c) => { const p = [0, 1, 2].map((a) => (c[a] ? b[a + 3] : b[a])); bf.p.push(...p); bf.n.push(...F.n);
      const fu = p[uA] - Math.floor(b[uA] + 1e-6), fv = p[vA] - Math.floor(b[vA] + 1e-6);
      bf.u.push(uv[0] + (uv[2] - uv[0]) * Math.min(1, Math.max(0, fu)), uv[1] + (uv[3] - uv[1]) * Math.min(1, Math.max(0, fv))); bf.c.push(...col); if (bf.isX) bf.sw.push(0); });
    bf.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
}
const P16 = 1 / 16;
export function buildWorld(w, atlas, opts = {}) {
  const bufs = { o: new Buf(), c: new Buf(), e: new Buf(), g: new Buf(), x: new Buf() }; bufs.x.isX = true;
  const glowCol = opts.glowTint || [1, 1, 1];
  for (let y = w.y0; y < w.y0 + w.sy; y++) for (let z = w.z0; z < w.z0 + w.sz; z++) for (let x = w.x0; x < w.x0 + w.sx; x++) {
    const b = w.get(x, y, z); if (!b) continue; const D = DEFS[b];
    if (D.kind === 'x') { // cross plant
      const bf = bufs.x; const uv = tileUV(D.side); const r = (Math.sin(x * 12.9 + z * 78.2) * 43758.5) % 1; const ox = x + 0.5 + (r - 0.5) * 0.3, oz = z + 0.5 + (r - 0.5) * 0.3;
      const quads = [[[-.45, -.45], [.45, .45]], [[-.45, .45], [.45, -.45]]];
      for (const [a, c] of quads) {
        const base = bf.p.length / 3;
        const pts = [[ox + a[0], y, oz + a[1]], [ox + c[0], y, oz + c[1]], [ox + c[0], y + 1, oz + c[1]], [ox + a[0], y + 1, oz + a[1]]];
        pts.forEach((p, k) => { bf.p.push(...p); bf.n.push(0, 1, 0); bf.u.push(UVC[k][0] ? uv[2] : uv[0], UVC[k][1] ? uv[3] : uv[1]); const s = 0.85 + r * 0.15; bf.c.push(s, s, s); bf.sw.push(k >= 2 ? 1 : 0); });
        bf.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      continue;
    }
    if ('kSFLRNCP'.includes(D.kind)) {
      const isK = (n) => { const q = w.get(...n); return q && DEFS[q].kind === D.kind; };
      if (D.kind === 'S') boxInto(bufs.o, [x, y, z, x + 1, y + 0.5, z + 1], D.side);
      else if (D.kind === 'C') boxInto(bufs.o, [x, y, z, x + 1, y + P16, z + 1], D.top);
      else if (D.kind === 'P') { const bf = bufs.x; const uv = tileUV(D.top); const base = bf.p.length / 3; [[x, z + 1], [x + 1, z + 1], [x + 1, z], [x, z]].forEach(([a, c], k) => { bf.p.push(a, y + 0.02, c); bf.n.push(0, 1, 0); bf.u.push(k === 1 || k === 2 ? uv[2] : uv[0], k >= 2 ? uv[3] : uv[1]); bf.c.push(1, 1, 1); bf.sw.push(0); }); bf.i.push(base, base + 1, base + 2, base, base + 2, base + 3); }
      else if (D.kind === 'F') { boxInto(bufs.o, [x + 6 * P16, y, z + 6 * P16, x + 10 * P16, y + 1, z + 10 * P16], D.side);
        for (const [dx, dz] of [[1, 0], [0, 1]]) if (isK([x + dx, y, z + dz])) for (const [r0, r1] of [[6, 9], [12, 15]]) boxInto(bufs.o, dx ? [x + 10 * P16, y + r0 * P16, z + 7 * P16, x + 1 + 6 * P16, y + r1 * P16, z + 9 * P16] : [x + 7 * P16, y + r0 * P16, z + 10 * P16, x + 9 * P16, y + r1 * P16, z + 1 + 6 * P16], D.side); }
      else if (D.kind === 'L') { const g = [D.glow * glowCol[0], D.glow * glowCol[1], D.glow * glowCol[2]]; const hang = w.get(x, y + 1, z) && !w.get(x, y - 1, z); const o = hang ? 6 * P16 : 0;
        boxInto(bufs.e, [x + 5 * P16, y + o, z + 5 * P16, x + 11 * P16, y + o + 7 * P16, z + 11 * P16], D.side, g); boxInto(bufs.o, [x + 6 * P16, y + o + 7 * P16, z + 6 * P16, x + 10 * P16, y + o + 9 * P16, z + 10 * P16], TILE.dark_metal); }
      else if (D.kind === 'R') { const g = [D.glow, D.glow, D.glow]; boxInto(bufs.e, [x + 7 * P16, y, z + 7 * P16, x + 9 * P16, y + 15 * P16, z + 9 * P16], D.side, g); boxInto(bufs.o, [x + 6 * P16, y, z + 6 * P16, x + 10 * P16, y + P16, z + 10 * P16], D.side); }
      else if (D.kind === 'N') { const ew = isK([x + 1, y, z]) || isK([x - 1, y, z]); boxInto(bufs.g, ew ? [x, y, z + 7 * P16, x + 1, y + 1, z + 9 * P16] : [x + 7 * P16, y, z, x + 9 * P16, y + 1, z + 1], D.side); }
      else if (D.kind === 'k') { const bf = bufs.x; const uv = tileUV(D.side);
        for (const [a, b2, alongX] of [[x + 4 * P16, 0, false], [x + 12 * P16, 0, false], [z + 4 * P16, 0, true], [z + 12 * P16, 0, true]]) { const base = bf.p.length / 3;
          const pts = alongX ? [[x, y, a], [x + 1, y, a], [x + 1, y + 1, a], [x, y + 1, a]] : [[a, y, z], [a, y, z + 1], [a, y + 1, z + 1], [a, y + 1, z]];
          pts.forEach((pp, k) => { bf.p.push(...pp); bf.n.push(0, 1, 0); bf.u.push(k === 1 || k === 2 ? uv[2] : uv[0], k >= 2 ? uv[3] : uv[1]); bf.c.push(0.95, 0.95, 0.95); bf.sw.push(k >= 2 ? 1 : 0); });
          bf.i.push(base, base + 1, base + 2, base, base + 2, base + 3); } }
      continue;
    }
    const bf = bufs[D.kind];
    for (const F of FACES) {
      const nx = x + F.n[0], ny = y + F.n[1], nz = z + F.n[2]; const nb = w.get(nx, ny, nz);
      if (nb) { const NK = DEFS[nb].kind; if (NK === 'o' || NK === 'e') continue; if ((D.kind === 'g') && nb === b) continue; }
      const uv = tileUV(D[F.s]); const base = bf.p.length / 3;
      const aos = [];
      F.c.forEach((c, k) => {
        bf.p.push(x + c[0], y + c[1], z + c[2]); bf.n.push(...F.n);
        bf.u.push(UVC[k][0] ? uv[2] : uv[0], UVC[k][1] ? uv[3] : uv[1]);
        let ao = 1;
        if (D.kind !== 'e') {
          // AO: neighbors in the plane of the face adjacent to the corner
          const ax = [0, 1, 2].filter((a) => F.n[a] === 0);
          const d0 = c[ax[0]] ? 1 : -1, d1 = c[ax[1]] ? 1 : -1;
          const q = [nx, ny, nz];
          const s1 = [...q]; s1[ax[0]] += d0; const s2 = [...q]; s2[ax[1]] += d1; const cc = [...q]; cc[ax[0]] += d0; cc[ax[1]] += d1;
          const o1 = w.opaqueAt(...s1), o2 = w.opaqueAt(...s2), oc = w.opaqueAt(...cc);
          ao = AO[o1 && o2 ? 0 : 3 - (o1 + o2 + oc)];
        }
        aos.push(ao);
        const gl = D.kind === 'e' ? D.glow : 1;
        if (D.kind === 'e') bf.c.push(gl * glowCol[0], gl * glowCol[1], gl * glowCol[2]); else bf.c.push(ao, ao, ao);
      });
      if (aos[0] + aos[2] < aos[1] + aos[3]) bf.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      else bf.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const grp = new THREE.Group(); const u = opts.uniforms;
  const mats = {
    o: new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 0.92, metalness: 0 }),
    c: new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 0.8, alphaTest: 0.5, side: THREE.DoubleSide }),
    e: new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true }),
    g: new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35, depthWrite: false }),
    x: new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 0.85, alphaTest: 0.5, side: THREE.DoubleSide }),
  };
  if (u) swayPatch(mats.x, u);
  for (const k in bufs) {
    if (!bufs[k].p.length) continue;
    const m = new THREE.Mesh(bufs[k].geo(), mats[k]);
    m.castShadow = k !== 'e' && k !== 'g'; m.receiveShadow = true;
    if (k === 'x') { m.castShadow = true; m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: 0.5 }); }
    if (k === 'c') m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: 0.5 });
    grp.add(m);
  }
  return grp;
}
