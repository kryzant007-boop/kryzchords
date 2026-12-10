// Renderer, post-processing (DOF, bloom, grade, grain, vignette, zoom-blur), sky, water, weather.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { rng } from './tex.js';

export const W = 720, H = 720;
const FSQ = new THREE.PlaneGeometry(2, 2); const qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function fsPass(frag, uniforms) {
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: frag, depthTest: false, depthWrite: false });
  const s = new THREE.Scene(); s.add(new THREE.Mesh(FSQ, m)); return { m, s, u: uniforms };
}

export class Engine {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setSize(W, H, false); r.setPixelRatio(1);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    const hf = { type: THREE.HalfFloatType };
    this.sceneRT = new THREE.WebGLRenderTarget(W, H, { ...hf, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.FloatType) });
    this.rtA = new THREE.WebGLRenderTarget(W, H, hf); this.rtB = new THREE.WebGLRenderTarget(W, H, hf);
    this.ldr = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(W, H, hf));
    this.accum = new THREE.WebGLRenderTarget(W, H, hf);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.6, 0.55, 0.82);
    this.dof = fsPass(`
      uniform sampler2D tCol; uniform sampler2D tDepth; uniform float focus; uniform float aperture; uniform float maxBlur; uniform float near; uniform float far; varying vec2 vUv;
      float lin(float d){ float z=d*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }
      float coc(float d){ float z=lin(d); return clamp(abs(z-focus)/z*aperture, 0., maxBlur); }
      void main(){
        float c0 = coc(texture2D(tDepth,vUv).x); vec3 acc=texture2D(tCol,vUv).rgb; float wsum=1.;
        if(c0>0.0008){
          for(int i=0;i<28;i++){ float fi=float(i); float r=sqrt((fi+.5)/28.)*c0; float a=fi*2.39996;
            vec2 o=vec2(cos(a),sin(a))*r; vec2 uv=vUv+o;
            float cs=coc(texture2D(tDepth,uv).x); float w = smoothstep(0., 1., cs/max(r,1e-4)+0.35);
            acc+=texture2D(tCol,uv).rgb*w; wsum+=w; }
        }
        gl_FragColor=vec4(acc/wsum,1.);
      }`, { tCol: { value: null }, tDepth: { value: null }, focus: { value: 10 }, aperture: { value: 0.02 }, maxBlur: { value: 0.012 }, near: { value: 0.1 }, far: { value: 1000 } });
    this.grade = fsPass(`
      uniform sampler2D tCol; uniform float exposure; uniform float time; uniform float grain; uniform float vig; uniform vec3 lift; uniform vec3 gain; uniform float sat; uniform float zoomBlur; uniform float ca;
      uniform vec3 fadeCol; uniform float fade; uniform float contrast; varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      vec3 samp(vec2 uv){ vec2 d=(uv-.5); vec3 c; c.r=texture2D(tCol,uv+d*ca).r; c.g=texture2D(tCol,uv).g; c.b=texture2D(tCol,uv-d*ca).b; return c; }
      void main(){
        vec3 c=vec3(0.);
        if(zoomBlur>0.001){ for(int i=0;i<16;i++){ float s=1.-zoomBlur*float(i)/15.; c+=samp((vUv-.5)*s+.5); } c/=16.; } else c=samp(vUv);
        c*=exposure; c=aces(c);
        c=pow(c,vec3(1./2.2));
        float l=dot(c,vec3(.299,.587,.114));
        c=mix(vec3(l),c,sat);
        c=(c-.5)*contrast+.5;
        // split-tone: teal shadows, warm highlights
        c=c*gain + lift*(1.-l);
        float d=length(vUv-.5); c*=1.-vig*smoothstep(.35,.85,d);
        c+= (h(vUv*vec2(731.,577.)+fract(time*7.1))-.5)*grain;
        c=mix(c,fadeCol,fade);
        gl_FragColor=vec4(clamp(c,0.,1.),1.);
      }`, { tCol: { value: null }, exposure: { value: 1 }, time: { value: 0 }, grain: { value: 0.045 }, vig: { value: 0.45 }, lift: { value: new THREE.Vector3(-0.02, 0.025, 0.04) }, gain: { value: new THREE.Vector3(1.04, 1.0, 0.95) }, sat: { value: 1.05 }, zoomBlur: { value: 0 }, ca: { value: 0.004 }, fadeCol: { value: new THREE.Vector3() }, fade: { value: 0 }, contrast: { value: 1.06 } });
    this.blend = fsPass(`uniform sampler2D a; uniform sampler2D b; uniform float k; uniform float w; varying vec2 vUv; void main(){ gl_FragColor=vec4(mix(texture2D(a,vUv).rgb,texture2D(b,vUv).rgb,k)*w,1.); }`, { a: { value: null }, b: { value: null }, k: { value: 0 }, w: { value: 1 } });
    this.blend.m.blending = THREE.AdditiveBlending; this.blend.m.transparent = true;
    this.copy = fsPass(`uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(t,vUv).rgb,1.); }`, { t: { value: null } });
  }
  // render one shot (scene+camera+post params) into an LDR target
  renderShot(shot, target) {
    const r = this.r; const { scene, camera, post = {} } = shot;
    r.setRenderTarget(this.sceneRT); r.setClearColor(scene.userData.clear || 0x000000, 1); r.clear(); r.render(scene, camera);
    // DOF
    const D = this.dof.u; D.tCol.value = this.sceneRT.texture; D.tDepth.value = this.sceneRT.depthTexture;
    D.focus.value = post.focus ?? 10; D.aperture.value = post.aperture ?? 0.02; D.maxBlur.value = post.maxBlur ?? 0.012; D.near.value = camera.near; D.far.value = camera.far;
    r.setRenderTarget(this.rtA); r.render(this.dof.s, qcam);
    // bloom (composites into rtA)
    this.bloom.strength = post.bloom ?? 0.6; this.bloom.radius = post.bloomRadius ?? 0.55; this.bloom.threshold = post.bloomThreshold ?? 0.82;
    this.bloom.render(r, null, this.rtA, 0, false);
    const G = this.grade.u; G.tCol.value = this.rtA.texture;
    G.exposure.value = post.exposure ?? 1; G.time.value = shot.t || 0; G.zoomBlur.value = post.zoomBlur ?? 0; G.vig.value = post.vig ?? 0.45;
    G.sat.value = post.sat ?? 1.05; G.contrast.value = post.contrast ?? 1.06; G.grain.value = post.grain ?? 0.045; G.ca.value = post.ca ?? 0.0035;
    G.lift.value.set(...(post.lift || [-0.02, 0.025, 0.04])); G.gain.value.set(...(post.gain || [1.04, 1.0, 0.95]));
    G.fade.value = post.fade ?? 0; G.fadeCol.value.set(...(post.fadeCol || [0, 0, 0]));
    r.setRenderTarget(target); r.render(this.grade.s, qcam);
  }
  // frame = list of subframes; each subframe = {a: shot, b?: shot, k}
  renderFrame(subs) {
    const r = this.r; r.setRenderTarget(this.accum); r.setClearColor(0, 1); r.clear();
    for (const s of subs) {
      this.renderShot(s.a, this.ldr[0]);
      if (s.b) this.renderShot(s.b, this.ldr[1]);
      const B = this.blend.u; B.a.value = this.ldr[0].texture; B.b.value = s.b ? this.ldr[1].texture : this.ldr[0].texture; B.k.value = s.b ? s.k : 0; B.w.value = 1 / subs.length;
      r.setRenderTarget(this.accum); r.autoClear = false; r.render(this.blend.s, qcam); r.autoClear = true;
    }
    this.copy.u.t.value = this.accum.texture; r.setRenderTarget(null); r.render(this.copy.s, qcam);
  }
}

// ---------------- sky dome with gradient + sun + stars ----------------
export function makeSky(p) {
  const u = { top: { value: new THREE.Color(p.top) }, mid: { value: new THREE.Color(p.mid) }, hor: { value: new THREE.Color(p.hor) }, sunDir: { value: new THREE.Vector3(...p.sunDir).normalize() }, sunCol: { value: new THREE.Color(p.sunCol || '#ffd9a0') }, sunSize: { value: p.sunSize ?? 0.03 }, stars: { value: p.stars || 0 }, below: { value: new THREE.Color(p.below || p.hor) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `uniform vec3 top,mid,hor,sunCol,below; uniform vec3 sunDir; uniform float sunSize,stars; varying vec3 vD;
      float h(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
      void main(){ vec3 d=normalize(vD); float y=d.y;
        vec3 c = y>0. ? mix(mix(hor,mid,smoothstep(0.,.18,y)),top,smoothstep(.18,.7,y)) : mix(hor,below,smoothstep(0.,-.15,y));
        float sd=dot(d,sunDir);
        // square minecraft sun
        vec3 sx=normalize(cross(sunDir,vec3(0,1,0))); vec3 sy=cross(sx,sunDir);
        vec2 sp=vec2(dot(d,sx),dot(d,sy)); float sq=step(max(abs(sp.x),abs(sp.y)),sunSize)*step(0.,sd);
        c+=sunCol*sq*6.; c+=sunCol*pow(max(sd,0.),18.)*0.55 + sunCol*pow(max(sd,0.),400.)*1.5;
        if(stars>0.){ vec3 q=floor(d*260.); float s=step(.9992,h(q))*stars*smoothstep(0.02,.25,y); c+=vec3(s); }
        gl_FragColor=vec4(c,1.); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), m); mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.userData.u = u; return mesh;
}

// blocky Minecraft-like clouds: merged boxes from noise grid
export function makeClouds({ y = 110, cell = 12, n = 60, seed = 5, color = '#ffffff', emissive = 0.0, thresh = 0.6, opacity = 1 }) {
  const r = rng(seed); const grid = []; for (let i = 0; i < n * n; i++) grid.push(r());
  // smooth noise
  const val = (x, z) => { let s = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) s += grid[((z + dz + n) % n) * n + ((x + dx + n) % n)]; return s / 9; };
  const geos = []; const box = new THREE.BoxGeometry(cell, 4, cell);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) if (val(x, z) > thresh) { const g = box.clone(); g.translate((x - n / 2) * cell, y, (z - n / 2) * cell); geos.push(g); }
  const pos = [], nor = []; for (const g of geos) { const gi = g.toNonIndexed(); pos.push(...gi.attributes.position.array); nor.push(...gi.attributes.normal.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color), emissiveIntensity: emissive, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

// reflective water with ripples
export function makeWater(size, { color = '#0d1f2e', y = 0, strength = 0.025, tint = 0.55, res = 512 } = {}) {
  const shader = {
    uniforms: { color: { value: new THREE.Color(color) }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, strength: { value: strength }, tint: { value: tint }, rain: { value: 0 } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv=textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform float time,strength,tint,rain; varying vec4 vUv; varying vec3 vW;
      void main(){ vec2 p=vW.xz;
        vec2 d=vec2(sin(p.y*0.9+time*1.3)+sin(p.x*0.37+p.y*0.21+time*0.7)*1.4, cos(p.x*0.8+time*1.1)+sin(p.y*1.7-time*1.9)*0.5)*strength*0.5;
        d.x+= sin(p.y*6.+time*4.)*strength*0.15*(1.+rain*3.);
        vec4 uv=vUv; uv.xy+=d*uv.w; vec3 refl=texture2DProj(tDiffuse,uv).rgb;
        // stretch reflections vertically like real harbors
        vec3 acc=refl; for(int i=1;i<6;i++){ vec4 u2=uv; u2.y+=0.006*float(i)*uv.w; u2.x+=0.0015*float(i-3)*uv.w; acc+=texture2DProj(tDiffuse,u2).rgb; } refl=acc/6.;
        gl_FragColor=vec4(mix(refl,color,tint)+color*0.15,1.); }`,
  };
  const w = new Reflector(new THREE.PlaneGeometry(size, size), { textureWidth: res, textureHeight: res, clipBias: 0.003, shader, color: new THREE.Color(color) });
  w.rotation.x = -Math.PI / 2; w.position.y = y; return w;
}

// rain streaks
export function makeRain(n = 2500, area = 40, height = 30, seed = 9) {
  const r = rng(seed); const base = new Float32Array(n * 3); for (let i = 0; i < n; i++) { base[i * 3] = (r() - 0.5) * area; base[i * 3 + 1] = r() * height; base[i * 3 + 2] = (r() - 0.5) * area; }
  const g = new THREE.BufferGeometry(); const pos = new Float32Array(n * 6); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 1.7, 1.9), transparent: true, opacity: 0.35, depthWrite: false });
  const l = new THREE.LineSegments(g, m); l.frustumCulled = false;
  l.userData.update = (t, center, wind = [0, 0], speed = 26, len = 0.9) => {
    for (let i = 0; i < n; i++) {
      const y = ((base[i * 3 + 1] - t * speed) % height + height) % height; const k = (height - y);
      const x = center.x + base[i * 3] + wind[0] * k * 0.05, z = center.z + base[i * 3 + 2] + wind[1] * k * 0.05; const yy = center.y - 6 + y;
      pos.set([x, yy, z, x - wind[0] * len * 0.04, yy + len, z - wind[1] * len * 0.04], i * 6);
    }
    g.attributes.position.needsUpdate = true;
  };
  return l;
}

// instanced flutter particles (petals / papers)
export function makeFlutter(n, { size = 0.12, color = '#f7b6cf', seed = 3, area = [20, 10, 20], aspect = 1 } = {}) {
  const r = rng(seed); const P = []; for (let i = 0; i < n; i++) P.push({ x: (r() - .5) * area[0], y: r() * area[1], z: (r() - .5) * area[2], s: 0.5 + r(), ph: r() * 6.28, sp: 0.6 + r() * 0.8, c: r() });
  const geo = new THREE.PlaneGeometry(size, size * aspect);
  const m = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 });
  const im = new THREE.InstancedMesh(geo, m, n); im.castShadow = false; im.frustumCulled = false;
  const tint = new THREE.Color(); for (let i = 0; i < n; i++) { tint.set(color).offsetHSL(0, 0, (P[i].c - 0.5) * 0.12); im.setColorAt(i, tint); }
  const o = new THREE.Object3D();
  im.userData.update = (t, center, wind = [0.5, 0], fall = 0.6, gust = 0) => {
    for (let i = 0; i < n; i++) {
      const p = P[i]; const H = area[1];
      const y = ((p.y - t * fall * p.sp) % H + H) % H;
      const ax = area[0], az = area[2];
      const x = (((p.x + t * wind[0] * p.sp * (1 + gust) + Math.sin(t * 1.3 + p.ph) * 0.6) % ax + ax * 1.5) % ax) - ax / 2;
      const z = (((p.z + t * wind[1] * p.sp * (1 + gust) + Math.cos(t * 1.1 + p.ph) * 0.4) % az + az * 1.5) % az) - az / 2;
      o.position.set(center.x + x, center.y + y, center.z + z);
      o.rotation.set(t * 2.1 * p.sp + p.ph, t * 1.7 + p.ph * 2, t * 1.3 * p.sp); o.scale.setScalar(p.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  return im;
}

// generic easing helpers
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function camPath(points, t) { // catmull-rom through points over t in [0,1]
  const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))); return c.getPoint(clamp(t));
}
