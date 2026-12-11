// Procedural 16x16 Minecraft-style pixel textures packed into one atlas.
import * as THREE from 'three';

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const T = 16, COLS = 8, ROWS = 16;
export const TILE = {};
const painters = [];
function tile(name, fn) { TILE[name] = painters.length; painters.push(fn); }

// helper: pick from a hue-shifted ramp by noise
function ramp(px, r, cols, weights) {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let v = r(); let i = 0, acc = 0;
    for (; i < weights.length - 1; i++) { acc += weights[i]; if (v < acc) break; }
    px(x, y, cols[i]);
  }
}

tile('grass_top', (px, r) => ramp(px, r, ['#5f9e3a', '#6dab42', '#7cba4c', '#548f33', '#88c457'], [.25, .3, .2, .15, .1]));
tile('grass_side', (px, r) => {
  ramp(px, r, ['#8a5f3c', '#7a5233', '#9a6c46', '#6b462b'], [.35, .3, .2, .15]);
  for (let x = 0; x < T; x++) { const h = 3 + (r() < .5 ? 1 : 0) + (r() < .25 ? 1 : 0); for (let y = 0; y < h; y++) px(x, y, ['#5f9e3a', '#6dab42', '#7cba4c'][(r() * 3) | 0]); }
});
tile('dirt', (px, r) => ramp(px, r, ['#8a5f3c', '#7a5233', '#9a6c46', '#6b462b'], [.35, .3, .2, .15]));
tile('stone', (px, r) => ramp(px, r, ['#7d7d7d', '#888888', '#727272', '#959595', '#6a6a6a'], [.3, .25, .2, .15, .1]));
tile('cobble', (px, r) => {
  ramp(px, r, ['#7a7a7a', '#8c8c8c', '#666666'], [.4, .35, .25]);
  for (let i = 0; i < 26; i++) { const x = (r() * 16) | 0, y = (r() * 16) | 0; px(x, y, '#4f4f4f'); px((x + 1) & 15, y, '#555555'); }
});
tile('oak_planks', (px, r) => {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = (y / 4) | 0; const seam = y % 4 === 3 || (x === ((row * 7 + 3) % 16) && true);
    px(x, y, seam ? '#7a5c32' : ['#b8945a', '#a9864f', '#c19d62', '#9f7d49'][(r() * 4) | 0]);
  }
});
tile('dark_planks', (px, r) => {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = (y / 4) | 0; const seam = y % 4 === 3 || x === ((row * 7 + 5) % 16);
    px(x, y, seam ? '#2c1d10' : ['#4c331c', '#432d18', '#55391f', '#3d2915'][(r() * 4) | 0]);
  }
});
tile('cherry_log', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, (x % 4 === 0) ? '#2e1a1e' : ['#3e2328', '#4a2b30', '#36201f'][(r() * 3) | 0]); });
tile('log_top', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); px(x, y, d > 6.5 ? '#3e2328' : (d | 0) % 2 ? '#c89a9a' : '#b48585'); } });
tile('cherry_leaves', (px, r) => {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const v = r(); if (v < .22) continue; // holes -> cutout
    px(x, y, ['#f4b8cf', '#e99dbb', '#fbd0df', '#d985a8', '#ffe1ec'][(r() * 5) | 0]);
  }
});
tile('green_leaves', (px, r) => {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { if (r() < .2) continue; px(x, y, ['#3f7a2c', '#4b8a33', '#346826', '#5a9a3e'][(r() * 4) | 0]); }
});
tile('path', (px, r) => ramp(px, r, ['#9c7a4a', '#a88655', '#8e6d40', '#b39262'], [.35, .3, .2, .15]));
tile('stone_bricks', (px, r) => {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const off = ((y / 8) | 0) % 2 ? 8 : 0; const mortar = y % 8 === 7 || (x + off) % 16 === 15;
    px(x, y, mortar ? '#555555' : ['#8a8a8a', '#7e7e7e', '#939393'][(r() * 3) | 0]);
  }
});
tile('smooth_stone', (px, r) => { ramp(px, r, ['#a8a8a8', '#b0b0b0', '#a0a0a0'], [.4, .35, .25]); for (let x = 0; x < T; x++) { px(x, 0, '#c2c2c2'); px(x, 15, '#8a8a8a'); } });
tile('concrete_grey', (px, r) => ramp(px, r, ['#6b6e72', '#707377', '#67696d'], [.5, .3, .2]));
tile('concrete_white', (px, r) => ramp(px, r, ['#d8d6cf', '#dedcd5', '#d2d0c9'], [.5, .3, .2]));
tile('concrete_black', (px, r) => ramp(px, r, ['#1d1f24', '#23252b', '#191b1f'], [.5, .3, .2]));
tile('concrete_cream', (px, r) => ramp(px, r, ['#cfbf9e', '#d6c7a6', '#c6b593', '#bba98a'], [.4, .3, .2, .1]));
tile('concrete_teal', (px, r) => ramp(px, r, ['#4f7c7a', '#568583', '#487270'], [.5, .3, .2]));
tile('terracotta', (px, r) => ramp(px, r, ['#a4553d', '#9a4f39', '#ad5d44'], [.5, .3, .2]));
tile('brick', (px, r) => {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const off = ((y / 4) | 0) % 2 ? 4 : 0; const mortar = y % 4 === 3 || (x + off) % 8 === 7;
    px(x, y, mortar ? '#a09a90' : ['#96503e', '#8a4636', '#a25a46'][(r() * 3) | 0]);
  }
});
tile('glass', (px, r) => { for (let i = 0; i < T; i++) { px(i, 0, '#dfeff5'); px(i, 15, '#dfeff5'); px(0, i, '#dfeff5'); px(15, i, '#dfeff5'); } px(3, 3, '#ffffff'); px(4, 4, '#ffffff'); px(5, 5, '#ffffff'); px(4, 3, '#ffffff'); });
tile('window_lit', (px, r) => {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const frame = x < 1 || x > 14 || y < 1 || y > 14 || x === 7 || x === 8;
    px(x, y, frame ? '#2a2420' : (y > 10 ? '#f7c56c' : ['#ffd88a', '#ffe2a0', '#ffcf78'][(r() * 3) | 0]));
  }
});
tile('window_dark', (px, r) => {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const frame = x < 1 || x > 14 || y < 1 || y > 14 || x === 7 || x === 8;
    px(x, y, frame ? '#2a2420' : ((x + y) % 9 === 0 ? '#4a5866' : '#26313b'));
  }
});
tile('iron_bars', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { if (x % 4 === 1 || x % 4 === 2 || y === 1 || y === 2) px(x, y, (x % 4 === 1) ? '#6f6f6f' : '#4d4d4d'); } });
tile('asphalt', (px, r) => ramp(px, r, ['#2f2f33', '#36363a', '#28282c', '#3e3e42'], [.35, .3, .25, .1]));
tile('road_white', (px, r) => ramp(px, r, ['#d9d9d4', '#cfcfca', '#e3e3de'], [.5, .3, .2]));
tile('road_yellow', (px, r) => ramp(px, r, ['#d8b23a', '#cca630', '#e0bc48'], [.5, .3, .2]));
tile('sidewalk', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, (x % 8 === 0 || y % 8 === 0) ? '#77736d' : ['#9a958d', '#a39e96', '#928d85'][(r() * 3) | 0]); });
tile('lantern', (px, r) => {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const rib = y % 4 === 0; const edge = x < 2 || x > 13;
    px(x, y, (y < 2 || y > 13) ? '#3a2a1a' : rib ? '#c2402c' : edge ? '#e0533a' : ['#ff7a4a', '#ff8c56', '#ff6c3e'][(r() * 3) | 0]);
  }
});
tile('lamp', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, (x % 5 === 0 || y % 5 === 0) ? '#c8a050' : ['#ffe6a0', '#fff2c4', '#ffd780'][(r() * 3) | 0]); });
tile('tall_grass', (px, r) => {
  for (let x = 0; x < T; x++) { if (r() < .35) continue; const h = 6 + ((r() * 10) | 0); for (let y = 16 - h; y < 16; y++) px(x, y, ['#6aa83e', '#5c9a35', '#7cbc4c'][(r() * 3) | 0]); }
});
function flower(petal, center) {
  return (px, r) => {
    for (let y = 8; y < 16; y++) px(7, y, '#3f8a2c'); px(6, 12, '#4f9a36'); px(8, 10, '#4f9a36');
    [[7, 4], [6, 5], [8, 5], [7, 6], [6, 3], [8, 3], [5, 4], [9, 4], [7, 2]].forEach(([x, y]) => px(x, y, petal));
    px(7, 4, center);
  };
}
tile('flower_pink', flower('#f49ac2', '#fff0a0'));
tile('flower_white', flower('#f4f4f4', '#f2c84b'));
tile('flower_yellow', flower('#f2d04b', '#c87f20'));
tile('red_wool', (px, r) => ramp(px, r, ['#a92a25', '#b8332d', '#9c241f', '#c43c34'], [.35, .3, .2, .15]));
tile('sail', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, y % 5 === 0 ? '#5a1c16' : ['#b43c2c', '#a8352a', '#bf4634'][(r() * 3) | 0]); });
tile('sand', (px, r) => ramp(px, r, ['#d8c99a', '#cfbf8f', '#e0d2a6'], [.5, .3, .2]));
tile('neon_pink', (px, r) => ramp(px, r, ['#ff4fa8', '#ff66b6'], [.6, .4]));
tile('neon_cyan', (px, r) => ramp(px, r, ['#3ff0ff', '#66f4ff'], [.6, .4]));
tile('neon_red', (px, r) => ramp(px, r, ['#ff3a3a', '#ff5555'], [.6, .4]));
tile('neon_yellow', (px, r) => ramp(px, r, ['#ffd84a', '#ffe36e'], [.6, .4]));
tile('neon_green', (px, r) => ramp(px, r, ['#4aff7a', '#6eff96'], [.6, .4]));
tile('tile_floor', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const c = ((x >> 2) + (y >> 2)) % 2; px(x, y, c ? '#d9d2c3' : '#8f3a33'); } });
tile('void', (px, r) => ramp(px, r, ['#f4f4f2', '#f0f0ee', '#f7f7f5'], [.5, .3, .2]));
tile('quartz', (px, r) => ramp(px, r, ['#ece6dc', '#e5dfd4', '#f1ebe2'], [.5, .3, .2]));
tile('cherry_planks', (px, r) => {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const seam = y % 4 === 3 || x === (((y >> 2) * 7 + 2) % 16); px(x, y, seam ? '#a86a66' : ['#e2b2a8', '#d9a69c', '#ebbdb2'][(r() * 3) | 0]); }
});
tile('tunnel_tile', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, (x % 4 === 0 || y % 4 === 0) ? '#b9b3a6' : ['#e8e2d4', '#e1dbcc', '#ece6d9'][(r() * 3) | 0]); });
tile('tunnel_red', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, (x % 4 === 0 || y % 4 === 0) ? '#7a2420' : ['#b8342c', '#ad2f28', '#c23a30'][(r() * 3) | 0]); });
tile('metal', (px, r) => ramp(px, r, ['#8d9399', '#979da3', '#838990'], [.5, .3, .2]));
tile('dark_metal', (px, r) => ramp(px, r, ['#3a3d42', '#34373b', '#42454a'], [.5, .3, .2]));
tile('hedge', (px, r) => ramp(px, r, ['#3d6e2a', '#457a30', '#356224', '#4f8737'], [.3, .3, .25, .15]));
tile('roof_tile', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, y % 4 === 3 ? '#3a2b26' : ['#5c4840', '#665047', '#524038'][(r() * 3) | 0]); });
tile('pink_concrete', (px, r) => ramp(px, r, ['#d68a96', '#dd94a0', '#cc808c'], [.5, .3, .2]));
tile('water', (px, r) => ramp(px, r, ['#2a4f73', '#2f5880', '#264868'], [.5, .3, .2]));
tile('paper_wall', (px, r) => {
  ramp(px, r, ['#bdb3a0', '#b3a995', '#c6bca9'], [.5, .3, .2]);
  const cols = ['#e8d27a', '#d8584a', '#f0efe8', '#6aa0c8'];
  for (let i = 0; i < 4; i++) { const x0 = (r() * 11) | 0, y0 = (r() * 10) | 0, c = cols[i]; for (let y = y0; y < y0 + 5; y++) for (let x = x0; x < x0 + 4; x++) px(x, y, c); px(x0 + 1, y0 + 1, '#333'); px(x0 + 2, y0 + 1, '#333'); px(x0 + 1, y0 + 3, '#555'); }
});
tile('ac_unit', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const grill = x > 2 && x < 13 && y > 2 && y < 13 && (y % 2 === 0); px(x, y, grill ? '#8f918c' : ['#d0d0c8', '#c8c8c0'][(r() * 2) | 0]); } });
tile('gravel', (px, r) => ramp(px, r, ['#827b77', '#6e6763', '#958e8a', '#5c5652'], [.3, .3, .25, .15]));


// ---- more block types in the style of real Minecraft blocks (original pixel art) ----
const planks = (cols, seam) => (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const sm = y % 4 === 3 || x === (((y >> 2) * 7 + 3) % 16); px(x, y, sm ? seam : cols[(r() * cols.length) | 0]); } };
tile('spruce_planks', planks(['#6e4f2f', '#654829', '#775633'], '#3f2c18'));
tile('birch_planks', planks(['#d7c58a', '#cdbb80', '#e0cf95'], '#a8955c'));
tile('deepslate_tiles', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, (x % 8 === 7 || y % 8 === 7) ? '#1f1f24' : ['#3c3c43', '#36363d', '#42424a'][(r() * 3) | 0]); });
tile('polished_andesite', (px, r) => { ramp(px, r, ['#868a8b', '#8f9394', '#7e8283'], [.5, .3, .2]); for (let i = 0; i < T; i++) { px(i, 0, '#a2a6a7'); px(0, i, '#a2a6a7'); px(i, 15, '#6a6e6f'); px(15, i, '#6a6e6f'); } });
tile('mossy_cobble', (px, r) => { ramp(px, r, ['#7a7a7a', '#8c8c8c', '#666666'], [.4, .35, .25]); for (let i = 0; i < 70; i++) px((r() * 16) | 0, (r() * 16) | 0, ['#5b7a34', '#6b8a3c', '#4c6a2c'][(r() * 3) | 0]); });
tile('quartz_pillar', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, (x === 0 || x === 15) ? '#cfc8bb' : (x === 1 || x === 14) ? '#f6f1e8' : ['#ebe5da', '#e6e0d4'][(r() * 2) | 0]); });
tile('prismarine', (px, r) => ramp(px, r, ['#5e9e90', '#6aa89a', '#538b7f', '#78b5a7', '#4f7f8a'], [.3, .25, .2, .15, .1]));
tile('copper', (px, r) => { ramp(px, r, ['#c06b4a', '#b4613f', '#cc7a56'], [.5, .3, .2]); for (let i = 0; i < T; i += 5) for (let x = 0; x < T; x++) px(x, i, '#9a4f33'); });
tile('oxidized_copper', (px, r) => { ramp(px, r, ['#52a283', '#4b9579', '#5bb090', '#468a70'], [.35, .3, .2, .15]); });
tile('sea_lantern', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const e = x < 2 || x > 13 || y < 2 || y > 13; px(x, y, e ? '#a8cfc4' : ((x + y) % 5 === 0 ? '#ffffff' : ['#d8f0ea', '#c8e8e0', '#eaf8f4'][(r() * 3) | 0])); } });
tile('redstone_lamp', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const g = x % 5 === 0 || y % 5 === 0; px(x, y, g ? '#7a4a22' : ['#ffcf6a', '#ffbf4a', '#ffe08a'][(r() * 3) | 0]); } });
tile('glowstone', (px, r) => ramp(px, r, ['#ffd27a', '#f2b75a', '#ffe7a8', '#c8913f'], [.35, .3, .2, .15]));
for (const [n, c] of [['red', '#9c2a24'], ['green', '#4a6b24'], ['lime', '#5fa418'], ['yellow', '#e9b31c'], ['orange', '#df6a0c'], ['blue', '#2c2e8c'], ['light_blue', '#2389c6'], ['cyan', '#157788'], ['purple', '#641f9c'], ['magenta', '#a9309f'], ['brown', '#603b1f'], ['light_gray', '#7d7d73']]) tile('c_' + n, (px, r) => { const b = hex(c); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const k = 1 + (r() - 0.5) * 0.06; px(x, y, `rgb(${b[0] * k | 0},${b[1] * k | 0},${b[2] * k | 0})`); } });
tile('white_wool', (px, r) => ramp(px, r, ['#e9ecec', '#dfe2e2', '#f2f4f4'], [.5, .3, .2]));
tile('green_wool', (px, r) => ramp(px, r, ['#3e6b23', '#467728', '#365e1e'], [.5, .3, .2]));
tile('iron_block', (px, r) => { ramp(px, r, ['#dcdcdc', '#d2d2d2', '#e6e6e6'], [.5, .3, .2]); for (let i = 0; i < T; i++) { px(i, 0, '#f4f4f4'); px(i, 15, '#a8a8a8'); } });
tile('smooth_sandstone', (px, r) => ramp(px, r, ['#d8cb9b', '#dfd3a5', '#d1c393'], [.5, .3, .2]));
tile('spruce_log', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, x % 3 === 0 ? '#2e1f12' : ['#3d2a17', '#46311c'][(r() * 2) | 0]); });
tile('tinted_glass', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const e = x === 0 || y === 0 || x === 15 || y === 15; if (e) px(x, y, '#3a3040'); else if (r() < 0.1) px(x, y, '#5a4a62'); } });


// ---- "Kiss Me" set: farm, music, night blocks (original pixel art in Minecraft style) ----
tile('wheat', (px, r) => { for (const x0 of [1, 4, 7, 10, 13]) { const h = 9 + ((r() * 5) | 0); for (let y = 16 - h; y < 16; y++) px(x0 + (y % 3 === 0 ? 1 : 0), y, y < 16 - h + 4 ? ['#d8b850', '#c9a640', '#e6c968'][(r() * 3) | 0] : ['#b89a3a', '#a68a30'][(r() * 2) | 0]); for (let y = 16 - h; y < 16 - h + 4; y++) px(x0 + 1, y, '#e2c45c'); } });
tile('hay_side', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, (y === 3 || y === 12) ? '#7a4a1e' : ['#d4b24a', '#c8a43e', '#dcbc58', '#b8942f'][(r() * 4) | 0]); });
tile('hay_top', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); px(x, y, d > 6.5 ? '#b8942f' : ['#d4b24a', '#c8a43e', '#e0c262'][(r() * 3) | 0]); } });
tile('pumpkin_side', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, (x % 5 === 0) ? '#b8620e' : ['#e0801c', '#d47414', '#ea8c28'][(r() * 3) | 0]); });
tile('jack_face', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const eye = (y >= 4 && y <= 6 && ((x >= 3 && x <= 5) || (x >= 10 && x <= 12))); const mouth = (y >= 9 && y <= 11 && x >= 3 && x <= 12 && !(y === 9 && (x === 6 || x === 9))); px(x, y, eye || mouth ? '#ffd860' : (x % 5 === 0 ? '#b8620e' : ['#e0801c', '#d47414'][(r() * 2) | 0])); } });
tile('note_block', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const edge = x === 0 || y === 0 || x === 15 || y === 15; px(x, y, edge ? '#3a2416' : ['#6a4428', '#5e3c22', '#74492b'][(r() * 3) | 0]); } for (let y = 4; y < 12; y++) px(9, y, '#1e120a'); for (let x = 6; x < 10; x++) { px(x, 11, '#1e120a'); px(x, 10, '#1e120a'); } px(10, 4, '#1e120a'); px(11, 5, '#1e120a'); });
tile('jukebox_side', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const edge = x < 2 || x > 13 || y < 2 || y > 13; px(x, y, edge ? '#4a2e1a' : ['#7a5030', '#6e4628'][(r() * 2) | 0]); } });
tile('jukebox_top', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = Math.hypot(x - 7.5, y - 7.5); px(x, y, d < 5 ? (d < 1.5 ? '#c83030' : '#1a1a1e') : ['#6e4628', '#7a5030'][(r() * 2) | 0]); } });
tile('chain', (px, r) => { for (let y = 0; y < T; y++) { const a = (y >> 2) % 2; if (a) { px(7, y, '#3a3f4a'); px(8, y, '#5a6070'); } else { px(6, y, '#3a3f4a'); px(9, y, '#3a3f4a'); if (y % 4 === 0 || y % 4 === 3) { px(7, y, '#5a6070'); px(8, y, '#5a6070'); } } } });
tile('lantern', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const edge = x < 2 || x > 13 || y < 2 || y > 13; px(x, y, edge ? '#2c2f36' : ((x + y) % 4 === 0 ? '#fff2b0' : ['#ffc85a', '#ffb840', '#ffd878'][(r() * 3) | 0])); } });
tile('end_rod', (px, r) => { for (let y = 0; y < T; y++) for (let x = 6; x < 10; x++) px(x, y, ['#fdf6f0', '#f4ece6'][(r() * 2) | 0]); });
tile('amethyst', (px, r) => ramp(px, r, ['#8a5cc8', '#9d6fd8', '#7a4cb4', '#b48ae8', '#6a3ca4'], [.3, .25, .2, .15, .1]));
tile('firefly_bush', (px, r) => { for (let x = 0; x < T; x++) { if (r() < .3) continue; const h = 7 + ((r() * 8) | 0); for (let y = 16 - h; y < 16; y++) px(x, y, ['#2f5a24', '#3a6a2c', '#24481c'][(r() * 3) | 0]); } for (let i = 0; i < 5; i++) px((r() * 16) | 0, (r() * 9) | 0, '#f4ff8a'); });
tile('oak_log', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, x % 4 === 0 ? '#4a3620' : ['#6b5032', '#5f472c', '#755a38'][(r() * 3) | 0]); });
tile('flower_rose', flower('#d42a2a', '#8a1010'));
tile('flower_corn', flower('#4a6ae0', '#2a3aa0'));
tile('flower_daisy', flower('#f6f6f2', '#f2c84b'));
tile('flower_allium', flower('#b86ae0', '#8a3ab8'));
tile('pink_petals', (px, r) => { for (let i = 0; i < 26; i++) { const x = (r() * 15) | 0, y = (r() * 15) | 0; px(x, y, '#f4a8c8'); px(x + 1, y, '#e88ab4'); px(x, y + 1, '#fbc8dc'); } });
tile('farmland', (px, r) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, y % 4 === 0 ? '#3e2814' : ['#5a3a1e', '#4e3218', '#64422a'][(r() * 3) | 0]); });
tile('bookshelf', (px, r) => { const cols = ['#8a2a2a', '#2a5a8a', '#2a7a3a', '#c8a040', '#6a3a8a']; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const shelf = y === 0 || y === 7 || y === 8 || y === 15; px(x, y, shelf ? '#b8945a' : (x % 2 ? cols[((x >> 1) + (y > 7 ? 3 : 0)) % 5] : '#3a2614')); } });
tile('moss', (px, r) => ramp(px, r, ['#5a7a2c', '#4e6c26', '#668a34', '#43601e'], [.35, .3, .2, .15]));
tile('glass_pane', (px, r) => { for (let i = 0; i < T; i++) { px(i, 0, '#cfe4ee'); px(i, 15, '#cfe4ee'); px(0, i, '#cfe4ee'); px(15, i, '#cfe4ee'); px(7, i, '#cfe4ee'); px(i, 7, '#cfe4ee'); } px(3, 3, '#ffffff'); px(4, 4, '#ffffff'); });
tile('white_concrete2', (px, r) => ramp(px, r, ['#e8e8e4', '#eeeeea', '#e2e2de'], [.5, .3, .2]));
tile('red_carpet', (px, r) => ramp(px, r, ['#b02a2a', '#a02424', '#bc3232'], [.5, .3, .2]));

export function makeAtlas() {
  const c = document.createElement('canvas'); c.width = T * COLS; c.height = T * ROWS;
  const g = c.getContext('2d');
  painters.forEach((fn, i) => {
    const ox = (i % COLS) * T, oy = ((i / COLS) | 0) * T; const r = rng(1234 + i * 977);
    fn((x, y, col) => { g.fillStyle = col; g.fillRect(ox + x, oy + y, 1, 1); }, r);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, canvas: c };
}
export function tileUV(id) {
  const x = id % COLS, y = (id / COLS) | 0; const e = 0.002;
  return [x / COLS + e, 1 - (y + 1) / ROWS + e, (x + 1) / COLS - e, 1 - y / ROWS - e]; // u0 v0 u1 v1
}

// Pixel-text texture (for neon signs / road signs / sign posts)
export function textTexture(text, { vertical = false, color = '#ff3a6a', bg = null, px = 16, font = 'Unifont-JP', pad = 2, border = null, w = null, h = null } = {}) {
  const chars = [...text];
  const cw = vertical ? px + pad * 2 : chars.length * px + pad * 2;
  const ch = vertical ? chars.length * px + pad * 2 : px + pad * 2;
  const c = document.createElement('canvas'); c.width = w || cw; c.height = h || ch;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  if (border) { g.strokeStyle = border; g.lineWidth = 2; g.strokeRect(1, 1, c.width - 2, c.height - 2); }
  g.fillStyle = color; g.font = `${px}px "${font}"`; g.textBaseline = 'top'; g.textAlign = 'center';
  const ox = ((w || cw) - cw) / 2, oy = ((h || ch) - ch) / 2;
  chars.forEach((chr, i) => {
    if (vertical) g.fillText(chr, ox + cw / 2, oy + pad + i * px);
    else g.fillText(chr, ox + pad + i * px + px / 2, oy + pad);
  });
  // hard threshold the alpha to keep pixels crisp
  const d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 100 ? 255 : (bg ? 255 : 0);
  g.putImageData(d, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, w: c.width, h: c.height };
}
