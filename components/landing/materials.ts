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

/** مولد عدد تصادفی قطعی (Mulberry32) برای پرهیز از Math.random در رندر */
export function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- تکسچرهای هاله‌ی کنترل‌شده ---------- */
let glow: THREE.CanvasTexture | null = null;
let spikes: THREE.CanvasTexture | null = null;

export function glowTexture() {
  if (glow) return glow;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,253,248,1)");
  g.addColorStop(0.1, "rgba(255,244,224,0.62)");
  g.addColorStop(0.28, "rgba(255,222,175,0.16)");
  g.addColorStop(0.62, "rgba(255,205,150,0.03)");
  g.addColorStop(1, "rgba(255,200,140,0)");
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
    g.addColorStop(0, "rgba(255,250,240,0)");
    g.addColorStop(0.45, `rgba(255,246,232,${alpha * 0.45})`);
    g.addColorStop(0.5, `rgba(255,252,245,${alpha})`);
    g.addColorStop(0.55, `rgba(255,246,232,${alpha * 0.45})`);
    g.addColorStop(1, "rgba(255,250,240,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-S / 2, -thick / 2, S, thick);
    ctx.restore();
  };
  beam(0, 2.5, 0.7);
  beam(Math.PI / 2, 2.5, 0.7);
  spikes = new THREE.CanvasTexture(c);
  spikes.colorSpace = THREE.SRGBColorSpace;
  return spikes;
}

/* ---------- حلقه‌ی زحل (پشتیبان) و حلقه‌های کم‌نور اورانوس ---------- */
export function ringTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 4;
  const ctx = c.getContext("2d")!;
  for (let x = 0; x < 512; x++) {
    const t = x / 511;
    // تقریبی بر پایه‌ی C, B, Cassini Division, A, Encke Gap
    let a = 0;
    if (t < 0.04) a = (t / 0.04) * 0.14;
    else if (t < 0.22) a = 0.12 + 0.18 * Math.sin(t * 95) ** 2;
    else if (t < 0.56) a = 0.68 + 0.28 * Math.abs(Math.sin(t * 140));
    else if (t < 0.625) a = 0.04;
    else if (t < 0.87) a = 0.48 + 0.18 * Math.abs(Math.sin(t * 180));
    else if (t < 0.885) a = 0.05;
    else if (t < 0.94) a = 0.36;
    else if (t > 0.985 && t < 0.995) a = 0.28;
    ctx.fillStyle = `rgba(218,204,178,${a.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** حلقه‌های بسیار کم‌نور اورانوس — بازسازی رویه‌ای بر اساس شعاع‌های Voyager 2 */
export function uranusRingTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 4;
  const ctx = c.getContext("2d")!;
  const bands = [
    [0.08, 0.015, 0.08],
    [0.24, 0.01, 0.12],
    [0.36, 0.012, 0.14],
    [0.49, 0.01, 0.1],
    [0.64, 0.018, 0.15],
    [0.86, 0.032, 0.34], // حلقه‌ی Epsilon
  ];
  for (let x = 0; x < 512; x++) {
    const t = x / 511;
    let a = 0;
    for (const [pos, width, strength] of bands) {
      const d = Math.abs(t - pos) / width;
      if (d < 1.5) a = Math.max(a, Math.exp(-d * d * 2.2) * strength);
    }
    ctx.fillStyle = `rgba(176,204,218,${a.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** هندسه حلقه با UV شعاعی (inner → outer روی محور u) */
export function radialRing(inner: number, outer: number, segments = 192) {
  const g = new THREE.RingGeometry(inner, outer, segments, 1);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (r - inner) / (outer - inner), 0.5);
  }
  g.rotateX(-Math.PI / 2);
  return g;
}

/* ---------- متریال جو حجمی (Rayleigh + Mie Single Scattering Approximation — Linear HDR) ---------- */
export function makeAtmosphereMaterial(opts: {
  sunPos: THREE.Vector3;
  isDir?: boolean;
  color: string;
  sunsetColor?: string;
  intensity?: number;
  mie?: number;
}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: opts.sunPos },
      uIsDir: { value: opts.isDir ? 1 : 0 },
      uColor: { value: new THREE.Color(opts.color) },
      uSunset: { value: new THREE.Color(opts.sunsetColor ?? opts.color) },
      uIntensity: { value: opts.intensity ?? 0.72 },
      uMie: { value: opts.mie ?? 0.38 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWN;
      varying vec3 vWP;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun;
      uniform float uIsDir;
      uniform vec3 uColor;
      uniform vec3 uSunset;
      uniform float uIntensity;
      uniform float uMie;
      varying vec3 vWN;
      varying vec3 vWP;
      void main() {
        vec3 N = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        vec3 L = uIsDir > 0.5 ? normalize(uSun) : normalize(uSun - vWP);
        float mu = max(-dot(N, V), 0.0);
        // BackSide outer atmosphere: concentrated razor-sharp ISS horizon arc
        float rim = clamp(1.0 - mu, 0.0, 1.0);
        float limb = pow(rim, 4.4);
        float innerFalloff = smoothstep(0.0, 0.22, mu);
        float ndl = dot(N, L);
        float dayLit = smoothstep(-0.24, 0.38, ndl);
        float twilight = exp(-pow((ndl + 0.04) * 5.6, 2.0));
        // Henyey-Greenstein-inspired forward Mie glow behind the terminator
        float cosTheta = max(dot(-V, L), 0.0);
        float forwardMie = pow(cosTheta, 8.0) * uMie * rim;
        vec3 rayleigh = mix(uColor * 0.82, uColor * 1.35, pow(rim, 2.0));
        vec3 col = mix(rayleigh, uSunset * 1.25, clamp(twilight * 0.72 + forwardMie * 0.42, 0.0, 0.88));
        float alpha = limb * innerFalloff * (dayLit * 0.88 + twilight * 0.48 + forwardMie * 0.82) * uIntensity;
        gl_FragColor = vec4(col * (0.95 + dayLit * 0.42 + forwardMie * 0.6), clamp(alpha, 0.0, 0.94));
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/* ---------- متریال PBR علمی برای سیارات (True Linear HDR برای ACES Filmic) ---------- */
export function makePlanetPBRMaterial(o: {
  lightPos: THREE.Vector3;
  isDir?: boolean;
  roughness?: number;
  ambient?: number;
  airless?: boolean;
  bumpStrength?: number;
  ringShadow?: boolean;
  ringInner?: number;
  ringOuter?: number;
}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null as THREE.Texture | null },
      uHasMap: { value: 0 },
      uNormalMap: { value: null as THREE.Texture | null },
      uHasNormal: { value: 0 },
      uSpecMap: { value: null as THREE.Texture | null },
      uHasSpec: { value: 0 },
      uCloudMap: { value: null as THREE.Texture | null },
      uHasClouds: { value: 0 },
      uCloudRotOffset: { value: 0 },
      uRingMap: { value: null as THREE.Texture | null },
      uHasRingShadow: { value: o.ringShadow ? 1 : 0 },
      uRingInner: { value: o.ringInner ?? 1.24 },
      uRingOuter: { value: o.ringOuter ?? 2.33 },
      uRingAxis: { value: new THREE.Vector3(0, 1, 0) },
      uPlanetCenter: { value: new THREE.Vector3() },
      uPlanetRadius: { value: 1.0 },
      uColor: { value: new THREE.Color("#ffffff") },
      uLight: { value: o.lightPos },
      uIsDir: { value: o.isDir ? 1 : 0 },
      uRoughness: { value: o.roughness ?? 0.9 },
      uAmbient: { value: o.ambient ?? 0.012 },
      uAirless: { value: o.airless ? 1 : 0 },
      uBump: { value: o.bumpStrength ?? 0 },
      uAtmoTint: { value: new THREE.Color("#5298ff") },
      uAtmoAmt: { value: 0 },
      uSunColor: { value: new THREE.Color("#fff7eb") },
      uEarthshineDir: { value: new THREE.Vector3(-1, 0, 0) },
      uEarthshineAmt: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWN;
      varying vec3 vWP;
      varying vec3 vObj;
      void main() {
        vUv = uv;
        vObj = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uHasMap;
      uniform sampler2D uNormalMap; uniform float uHasNormal;
      uniform sampler2D uSpecMap; uniform float uHasSpec;
      uniform sampler2D uCloudMap; uniform float uHasClouds; uniform float uCloudRotOffset;
      uniform sampler2D uRingMap; uniform float uHasRingShadow;
      uniform float uRingInner; uniform float uRingOuter;
      uniform vec3 uRingAxis; uniform vec3 uPlanetCenter; uniform float uPlanetRadius;
      uniform vec3 uColor; uniform vec3 uLight; uniform float uIsDir;
      uniform float uRoughness; uniform float uAmbient; uniform float uAirless; uniform float uBump;
      uniform vec3 uAtmoTint; uniform float uAtmoAmt; uniform vec3 uSunColor;
      uniform vec3 uEarthshineDir; uniform float uEarthshineAmt;
      varying vec2 vUv; varying vec3 vWN; varying vec3 vWP; varying vec3 vObj;
      ${GLSL_NOISE}

      const float PI = 3.14159265;

      float distributionGGX(float NdotH, float r) {
        float a = r * r;
        float a2 = a * a;
        float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
        return a2 / max(PI * d * d, 0.0001);
      }

      float fresnelSchlick(float cosT, float F0) {
        return F0 + (1.0 - F0) * pow(clamp(1.0 - cosT, 0.0, 1.0), 5.0);
      }

      vec3 perturbNormal(vec3 N, vec3 pos, vec2 uv, vec3 mapN, float scale) {
        vec3 q0 = dFdx(pos);
        vec3 q1 = dFdy(pos);
        vec2 st0 = dFdx(uv);
        vec2 st1 = dFdy(uv);
        vec3 S = normalize(q0 * st1.t - q1 * st0.t + 1e-6);
        vec3 T = normalize(-q0 * st1.s + q1 * st0.s + 1e-6);
        mat3 tbn = mat3(S, T, N);
        vec3 n = mapN * 2.0 - 1.0;
        n.xy *= scale;
        return normalize(tbn * n);
      }

      void main() {
        // Textures uploaded with SRGBColorSpace are already hardware-decoded to linear on WebGL2!
        vec3 albedo = uHasMap > 0.5 ? texture2D(uMap, vUv).rgb : uColor;
        vec3 N = normalize(vWN);
        vec3 geomN = N;
        vec3 V = normalize(cameraPosition - vWP);
        vec3 L = uIsDir > 0.5 ? normalize(uLight) : normalize(uLight - vWP);

        if (uHasNormal > 0.5) {
          vec3 mapN = texture2D(uNormalMap, vUv).xyz;
          N = perturbNormal(N, vWP, vUv, mapN, 1.35);
        } else if (uBump > 0.01 && uHasMap > 0.5) {
          float lum = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
          float grain = 0.0;
          if (uAirless > 0.5) {
            // Subtle high-frequency procedural regolith micro-relief so craters never look smooth up close
            vec3 sp = normalize(vObj);
            grain = (fbm(sp * 38.0) - 0.5) * 0.14 + (noise(sp * 110.0) - 0.5) * 0.06;
            albedo *= clamp(1.0 + grain * 0.42, 0.84, 1.16);
          }
          float h = lum + grain * 0.65;
          vec3 dpdx = dFdx(vWP);
          vec3 dpdy = dFdy(vWP);
          float dldx = dFdx(h);
          float dldy = dFdy(h);
          vec3 r1 = cross(dpdy, N);
          vec3 r2 = cross(N, dpdx);
          float det = dot(dpdx, r1);
          if (abs(det) > 1e-6) {
            vec3 surfGrad = sign(det) * (dldx * r1 + dldy * r2);
            N = normalize(abs(det) * N - surfGrad * uBump * 0.92);
          }
        }

        float waterMask = uHasSpec > 0.5 ? texture2D(uSpecMap, vUv).r : 0.0;
        float rough = mix(uRoughness, 0.17, waterMask);

        float ndl = dot(N, L);
        float geomNdl = dot(geomN, L);
        float ndv = max(dot(N, V), 0.001);

        // Airless bodies (Moon) have razor-sharp grazing shadow relief & crisp terminator
        float wrap = uAirless > 0.5 ? 0.0 : 0.025;
        float diff = clamp((ndl + wrap) / (1.0 + wrap), 0.0, 1.0);
        float terminatorGate = uAirless > 0.5
          ? smoothstep(-0.025, 0.045, geomNdl)
          : smoothstep(-0.07, 0.08, geomNdl);
        diff *= terminatorGate;

        if (uAirless > 0.5) {
          // Physically grounded Lommel-Seeliger + Hapke opposition brightening for lunar regolith
          float mu0 = max(ndl, 0.0);
          float ls = mu0 / max(mu0 + ndv * 0.58, 0.075);
          float phase = clamp(dot(L, V), 0.0, 1.0);
          float opposition = 1.0 + 0.16 * pow(phase, 6.0);
          diff = mix(mu0, ls * 1.18, 0.68) * opposition * terminatorGate;
        }

        float ringShadow = 1.0;
        if (uHasRingShadow > 0.5 && geomNdl > -0.15) {
          float denom = dot(L, uRingAxis);
          if (abs(denom) > 0.001) {
            float t = dot(uPlanetCenter - vWP, uRingAxis) / denom;
            if (t > 0.0) {
              vec3 hit = vWP + L * t;
              float dist = length(hit - uPlanetCenter) / uPlanetRadius;
              if (dist >= uRingInner && dist <= uRingOuter) {
                float u = (dist - uRingInner) / (uRingOuter - uRingInner);
                float a = texture2D(uRingMap, vec2(u, 0.5)).a;
                ringShadow = 1.0 - a * 0.94;
              }
            }
          }
        }

        float cloudShadow = 1.0;
        if (uHasClouds > 0.5 && geomNdl > -0.1) {
          vec2 cuv = vec2(fract(vUv.x + uCloudRotOffset), vUv.y);
          float ca = texture2D(uCloudMap, cuv).r;
          cloudShadow = 1.0 - smoothstep(0.18, 0.85, ca) * 0.52;
        }

        vec3 H = normalize(L + V);
        float ndh = max(dot(N, H), 0.0);
        float vdh = max(dot(V, H), 0.0);
        float D = distributionGGX(ndh, rough);
        float F = fresnelSchlick(vdh, mix(0.025, 0.04, waterMask));
        float spec = D * F * max(ndl, 0.0) * terminatorGate * mix(0.12, 2.4, waterMask);

        // True linear HDR sunlight energy for ACES Filmic (deep pitch-black terminators)
        vec3 sun = uSunColor * 2.18 * ringShadow * cloudShadow;
        vec3 earthshine = vec3(0.0);
        if (uEarthshineAmt > 0.001) {
          float es = clamp(dot(geomN, normalize(uEarthshineDir)), 0.0, 1.0);
          earthshine = vec3(0.12, 0.24, 0.48) * es * uEarthshineAmt * (1.0 - terminatorGate * 0.85);
        }

        vec3 colLin = albedo * (uAmbient + earthshine + diff * sun) + sun * spec * 0.52;

        if (uAtmoAmt > 0.001) {
          float rim = pow(1.0 - max(dot(geomN, V), 0.0), 4.1);
          colLin += uAtmoTint * rim * uAtmoAmt * smoothstep(-0.22, 0.48, geomNdl);
        }

        gl_FragColor = vec4(max(colLin, 0.0), 1.0);
      }`,
    toneMapped: true,
  });
}

/* ---------- متریال حلقه‌ی زحل با سایه‌ی سیاره روی حلقه ---------- */
export function makeRingMaterial(o: {
  lightPos: THREE.Vector3;
  ambient?: number;
}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null as THREE.Texture | null },
      uHasMap: { value: 0 },
      uLightPos: { value: o.lightPos },
      uPlanetCenter: { value: new THREE.Vector3() },
      uPlanetRadius: { value: 1.0 },
      uAmbient: { value: o.ambient ?? 0.04 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWP;
      varying vec3 vWN;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform vec3 uLightPos;
      uniform vec3 uPlanetCenter;
      uniform float uPlanetRadius;
      uniform float uAmbient;
      varying vec2 vUv;
      varying vec3 vWP;
      varying vec3 vWN;

      void main() {
        vec4 t = uHasMap > 0.5 ? texture2D(uMap, vUv) : vec4(0.84, 0.78, 0.68, 0.5);
        if (t.a < 0.008) discard;

        vec3 L = normalize(uLightPos - vWP);
        vec3 V = normalize(cameraPosition - vWP);
        vec3 N = normalize(vWN);

        // سایه‌ی کروی سیاره روی حلقه (analytic ray-sphere intersection)
        vec3 oc = vWP - uPlanetCenter;
        float b = dot(oc, L);
        float c = dot(oc, oc) - (uPlanetRadius * uPlanetRadius);
        float h = b * b - c;
        float shadow = 1.0;
        if (b < 0.0 && h > 0.0) {
          // نیم‌سایه‌ی نرم واقعی در مرز سایه‌ی سیاره روی حلقه
          shadow = 1.0 - smoothstep(0.0, uPlanetRadius * 0.14, sqrt(h));
        }

        // پراکندگی به جلو/عقب ذرات یخی حلقه (مطابق تصاویر Cassini)
        float phase = dot(L, V);
        float backScatter = 1.0 + 0.22 * pow(max(phase, 0.0), 2.0);
        // نیم‌رخ روشنایی عبور نور از سمت پشت حلقه
        float sameSide = sign(dot(N, L)) * sign(dot(N, V));
        float trans = sameSide > 0.0 ? 1.0 : mix(0.45, 0.85, 1.0 - t.a);

        float lit = uAmbient + shadow * trans * backScatter * 1.38;
        vec3 col = t.rgb * vec3(1.02, 0.97, 0.9) * lit;
        gl_FragColor = vec4(col, t.a * 0.96);
      }`,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

/* ---------- متریال نورپردازی‌شده ساده (پشتیبان) ---------- */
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
      uAmbient: { value: o.ambient ?? 0.04 },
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
        vec3 col = uColor * t.rgb * (uAmbient + d * 1.2);
        gl_FragColor = vec4(col, t.a);
      }`,
    transparent: o.transparent ?? false,
    side: o.twoSided ? THREE.DoubleSide : THREE.FrontSide,
    depthWrite: !o.transparent,
  });
}

/* ---------- متریال فتوسفر خورشید (تکسچر SDO + قانون تیرگی لبه Eddington) ---------- */
export function makeSunMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMap: { value: null as THREE.Texture | null },
      uHasMap: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWN; varying vec3 vWP; varying vec3 vObj;
      void main() {
        vUv = uv;
        vObj = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uMap;
      uniform float uHasMap;
      varying vec2 vUv; varying vec3 vWN; varying vec3 vWP; varying vec3 vObj;
      ${GLSL_NOISE}
      void main() {
        vec3 N = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        float mu = clamp(dot(N, V), 0.0, 1.0);
        // قانون تیرگی لبه واقعی خورشید (Solar Limb Darkening: u = 0.6)
        float limbDark = mix(0.45, 1.0, pow(mu, 0.52));
        vec3 texCol;
        if (uHasMap > 0.5) {
          vec2 uvA = vec2(fract(vUv.x + uTime * 0.003), vUv.y);
          vec2 uvB = vec2(fract(vUv.x - uTime * 0.0018 + 0.37), clamp(vUv.y + sin(uTime * 0.05 + vUv.x * 6.28) * 0.0025, 0.0, 1.0));
          texCol = mix(texture2D(uMap, uvA).rgb, texture2D(uMap, uvB).rgb, 0.32);
          float gran = fbm(normalize(vObj) * 14.0 + vec3(uTime * 0.08, -uTime * 0.05, uTime * 0.04));
          texCol *= 0.86 + gran * 0.32;
        } else {
          float g = fbm(normalize(vObj) * 6.0 + vec3(0.0, uTime * 0.06, 0.0));
          float g2 = fbm(normalize(vObj) * 15.0 - vec3(uTime * 0.09, 0.0, uTime * 0.05));
          texCol = mix(vec3(0.95, 0.42, 0.1), vec3(1.0, 0.94, 0.72), g * 0.65 + g2 * 0.35);
        }
        vec3 edgeTint = mix(vec3(1.0, 0.52, 0.18), vec3(1.0, 0.97, 0.92), smoothstep(0.0, 0.72, mu));
        float chromo = pow(1.0 - mu, 3.2) * (0.55 + 0.45 * fbm(normalize(vObj) * 10.0 + vec3(uTime * 0.14)));
        vec3 col = texCol * edgeTint * limbDark * 1.48 + vec3(1.0, 0.46, 0.14) * chromo * 0.75;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
