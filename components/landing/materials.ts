import * as THREE from "three";

export const GLSL_NOISE = /* glsl */ `
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float f = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    f += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return f;
}
`;

/* ---------- تکسچرهای هاله ---------- */
let glow: THREE.CanvasTexture | null = null;
let spikes: THREE.CanvasTexture | null = null;

export function glowTexture() {
  if (glow) return glow;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.12, "rgba(255,255,255,0.6)");
  g.addColorStop(0.35, "rgba(255,255,255,0.14)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  glow = new THREE.CanvasTexture(c);
  glow.colorSpace = THREE.SRGBColorSpace;
  return glow;
}

export function spikeTexture() {
  if (spikes) return spikes;
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const beam = (angle: number, thick: number, alpha: number) => {
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-S / 2, 0, S / 2, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-S / 2, -thick / 2, S, thick);
    ctx.restore();
  };
  beam(0, 5, 1);
  beam(Math.PI / 2, 5, 1);
  beam(Math.PI / 4, 3, 0.4);
  beam(-Math.PI / 4, 3, 0.4);
  spikes = new THREE.CanvasTexture(c);
  spikes.colorSpace = THREE.SRGBColorSpace;
  return spikes;
}

/* ---------- نوارهای رنگی برای غول‌های گازی ---------- */
export function bandTexture(colors: string[]) {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const pal = colors.map((s) => new THREE.Color(s));
  const tmp = new THREE.Color();
  for (let y = 0; y < 256; y++) {
    const t = y / 255;
    const v = 0.5 + 0.5 * Math.sin(t * 22 + Math.sin(t * 7) * 2);
    const i = Math.floor(((Math.sin(t * 13) * 0.5 + 0.5) * 0.999) * pal.length);
    tmp.copy(pal[i]).lerp(pal[(i + 1) % pal.length], v);
    ctx.fillStyle = `#${tmp.getHexString()}`;
    ctx.fillRect(0, y, 8, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function ringTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 4;
  const ctx = c.getContext("2d")!;
  for (let x = 0; x < 512; x++) {
    const t = x / 511;
    let a = 0.15 + 0.85 * Math.abs(Math.sin(t * 40 + t * t * 30));
    if (t < 0.1) a *= t * 10;
    if (t > 0.6 && t < 0.66) a *= 0.08;
    if (t > 0.92) a *= (1 - t) / 0.08;
    ctx.fillStyle = `rgba(222,200,160,${a.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** حلقه با UV شعاعی (inner → outer روی محور u) */
export function radialRing(inner: number, outer: number) {
  const g = new THREE.RingGeometry(inner, outer, 128, 1);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (r - inner) / (outer - inner), 0.5);
  }
  g.rotateX(-Math.PI / 2);
  return g;
}

/* ---------- متریال نورپردازی‌شده (بدون نور صحنه، تا شیدر دوباره کامپایل نشود) ---------- */
export function makeLitMaterial(o: {
  lightPos: THREE.Vector3;
  ambient?: number;
  twoSided?: boolean;
  transparent?: boolean;
}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null as THREE.Texture | null },
      uHasMap: { value: 0 },
      uColor: { value: new THREE.Color("#ffffff") },
      uLightPos: { value: o.lightPos },
      uAmbient: { value: o.ambient ?? 0.08 },
      uTwoSided: { value: o.twoSided ? 1 : 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWN; varying vec3 vWP;
      void main() {
        vUv = uv;
        vWN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uHasMap; uniform vec3 uColor;
      uniform vec3 uLightPos; uniform float uAmbient; uniform float uTwoSided;
      varying vec2 vUv; varying vec3 vWN; varying vec3 vWP;
      void main() {
        vec4 t = uHasMap > 0.5 ? texture2D(uMap, vUv) : vec4(1.0);
        vec3 N = normalize(vWN);
        if (uTwoSided > 0.5 && !gl_FrontFacing) N = -N;
        vec3 L = normalize(uLightPos - vWP);
        float d = uTwoSided > 0.5 ? abs(dot(N, L)) : max(dot(N, L), 0.0);
        vec3 col = uColor * t.rgb * (uAmbient + d * 1.25);
        gl_FragColor = vec4(col, t.a);
      }`,
    transparent: o.transparent ?? false,
    side: o.twoSided ? THREE.DoubleSide : THREE.FrontSide,
    depthWrite: !o.transparent,
  });
}

export function makeSunMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vObj;
      void main() {
        vObj = position;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vObj;
      ${GLSL_NOISE}
      void main() {
        float g = fbm(vObj * 3.0 + vec3(0.0, uTime * 0.05, 0.0));
        float g2 = fbm(vObj * 8.0 - vec3(uTime * 0.08));
        float rim = pow(1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), 2.0);
        vec3 c = mix(vec3(1.0, 0.45, 0.08), vec3(1.0, 0.85, 0.45), g * 0.8 + g2 * 0.4);
        gl_FragColor = vec4(c * (1.6 + rim * 0.8), 1.0);
      }`,
  });
}
