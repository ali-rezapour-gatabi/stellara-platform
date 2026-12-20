import * as THREE from "three";
import { GLSL_NOISE, seededRandom } from "@/components/landing/materials";
import type { StarProfile } from "@/components/landing/starShaders";
import type { StarDiskSpec, StarMorph, StarNebulaSpec } from "./giftedStars";

/* -------------------------------------------------------------------------- */
/* 1. Photorealistic 4-Arm Logarithmic Spiral Galaxy (Points + Custom GLSL)   */
/* -------------------------------------------------------------------------- */

export function makeSpiralGalaxyGeometry(starCount: number, radius = 58): THREE.BufferGeometry {
  const rand = seededRandom(0x57e11a);
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const phases = new Float32Array(starCount);
  const speeds = new Float32Array(starCount);

  const arms = 4;
  const spin = 2.85;
  const cCoreWhite = new THREE.Color("#fff3d9");
  const cCoreGold = new THREE.Color("#ffddaa");
  const cCoreAmber = new THREE.Color("#ffaa55");
  const cArmCyan = new THREE.Color("#6ed2ff");
  const cArmBlue = new THREE.Color("#4b7bff");
  const cArmDeep = new THREE.Color("#1b3984");
  const cArmViolet = new THREE.Color("#674ab3");
  const cRoseNeb = new THREE.Color("#e87aa4");
  const tmpColor = new THREE.Color();

  const gauss = () => {
    const u = Math.max(rand(), 1e-6);
    const v = rand();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  };

  for (let i = 0; i < starCount; i++) {
    const i3 = i * 3;
    const isCoreBulge = i < starCount * 0.16;
    const isHalo = !isCoreBulge && i < starCount * 0.24;

    let x = 0;
    let y = 0;
    let z = 0;
    let normR = 0;

    if (isCoreBulge) {
      const r = Math.pow(rand(), 1.9) * (radius * 0.24);
      const theta = rand() * Math.PI * 2;
      x = Math.cos(theta) * r * 1.28;
      z = Math.sin(theta) * r * 0.86;
      const hScale = (1 - Math.min(r / (radius * 0.26), 1)) * 3.8 + 0.6;
      y = gauss() * hScale * 0.62;
      normR = r / radius;

      const coreMix = Math.pow(Math.min(r / (radius * 0.22), 1), 0.72);
      tmpColor.copy(cCoreWhite).lerp(cCoreGold, coreMix * 0.75).lerp(cCoreAmber, coreMix * 0.35);
      sizes[i] = (0.75 + Math.pow(rand(), 2.8) * 3.2) * (1.28 - coreMix * 0.35);
    } else if (isHalo) {
      const r = Math.pow(rand(), 0.72) * radius * 1.08;
      const theta = rand() * Math.PI * 2;
      x = Math.cos(theta) * r;
      z = Math.sin(theta) * r;
      y = gauss() * (2.6 + (r / radius) * 3.5);
      normR = Math.min(r / radius, 1.0);

      tmpColor.copy(cCoreGold).lerp(cArmBlue, 0.3 + normR * 0.62).lerp(cArmDeep, normR * 0.35);
      sizes[i] = 0.45 + Math.pow(rand(), 3.4) * 1.9;
    } else {
      const armIndex = i % arms;
      const baseAngle = (armIndex / arms) * Math.PI * 2;
      const u = Math.pow(rand(), 0.92);
      const r = 3.2 + u * (radius - 3.2);
      normR = r / radius;

      const spinAngle = Math.log(1 + r * 0.14) * spin * 1.15;
      const scatterScale = (0.28 + Math.pow(normR, 1.35) * 0.88) * 5.2;
      const radSpread = gauss() * scatterScale * 0.72;
      const angSpread = gauss() * (0.095 + normR * 0.21);

      const rr = Math.max(0.4, r + radSpread);
      const theta = baseAngle + spinAngle + angSpread;

      x = Math.cos(theta) * rr;
      z = Math.sin(theta) * rr;
      const diskThickness = 1.6 * (1 - normR * 0.55) + 0.55;
      y = gauss() * diskThickness;

      const t = Math.min(Math.max((normR - 0.04) / 0.92, 0), 1);
      if (t < 0.28) {
        tmpColor.copy(cCoreGold).lerp(cCoreAmber, t / 0.28);
      } else if (t < 0.52) {
        tmpColor.copy(cCoreAmber).lerp(cArmCyan, (t - 0.28) / 0.24);
      } else if (t < 0.78) {
        tmpColor.copy(cArmCyan).lerp(cArmBlue, (t - 0.52) / 0.26);
      } else {
        tmpColor.copy(cArmBlue).lerp(cArmDeep, (t - 0.78) / 0.22);
      }

      const knot = rand();
      if (knot > 0.935 && t > 0.22) {
        tmpColor.lerp(cRoseNeb, 0.58);
      } else if (knot > 0.84 && t > 0.35) {
        tmpColor.lerp(cArmViolet, 0.52);
      } else if (knot < 0.09 && t > 0.18) {
        tmpColor.lerp(cArmCyan, 0.65);
      }

      const brightSpike = rand() > 0.988 ? 2.15 : 1.0;
      sizes[i] = (0.52 + Math.pow(rand(), 3.6) * 2.85) * brightSpike;
    }

    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;

    colors[i3] = tmpColor.r;
    colors[i3 + 1] = tmpColor.g;
    colors[i3 + 2] = tmpColor.b;

    phases[i] = rand() * Math.PI * 2;
    speeds[i] = 0.0085 / (0.45 + normR * 1.45);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geo.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
  return geo;
}

export function makeSpiralGalaxyMaterial(pixelRatio: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(pixelRatio, 2) },
      uFade: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      attribute float aSpeed;
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vDist;

      void main() {
        float ang = uTime * aSpeed;
        float c = cos(ang);
        float s = sin(ang);
        vec3 p = vec3(
          position.x * c - position.z * s,
          position.y,
          position.x * s + position.z * c
        );

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mvPosition.z, 1.0);
        vDist = dist;

        float twinkle = 0.84 + 0.16 * sin(uTime * 1.65 + aPhase * 6.2831);
        vTwinkle = twinkle;
        vColor = aColor;

        float ptSize = aSize * uPixelRatio * (112.0 / dist);
        gl_PointSize = clamp(ptSize, 1.0, 26.0);
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFade;
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vDist;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float core = exp(-d * d * 42.0);
        float halo = pow(clamp(1.0 - d * 2.0, 0.0, 1.0), 2.8) * 0.48;
        float alpha = (core + halo) * vTwinkle * uFade;

        float nearFade = smoothstep(2.0, 14.0, vDist);
        vec3 col = vColor * (0.62 + core * 1.15) * mix(0.45, 1.0, nearFade);
        gl_FragColor = vec4(col, clamp(alpha * mix(0.55, 0.94, nearFade), 0.0, 1.0));
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/* -------------------------------------------------------------------------- */
/* 2. Soft Layered Cosmic Dust & Nebula Clouds                                */
/* -------------------------------------------------------------------------- */

function makeSoftCloudTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, "rgba(255,255,255,0.65)");
  g.addColorStop(0.22, "rgba(255,255,255,0.34)");
  g.addColorStop(0.52, "rgba(255,255,255,0.09)");
  g.addColorStop(0.82, "rgba(255,255,255,0.015)");
  g.addColorStop(1.0, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeNebulaDustBundle(count = 160, radius = 52) {
  const rand = seededRandom(0xc05a1c);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  const cCoreWarm = new THREE.Color("#ffbf78");
  const cCoreSoft = new THREE.Color("#ffdca8");
  const cCyan = new THREE.Color("#3b8ee8");
  const cDeepBlue = new THREE.Color("#1f3a8f");
  const cViolet = new THREE.Color("#5c3ba8");
  const cRose = new THREE.Color("#b55084");
  const tmp = new THREE.Color();

  const arms = 4;
  const spin = 2.85;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const isCore = i < 24;
    if (isCore) {
      const r = Math.pow(rand(), 1.2) * 11.5;
      const th = rand() * Math.PI * 2;
      positions[i3] = Math.cos(th) * r * 1.18;
      positions[i3 + 1] = (rand() - 0.5) * 2.2;
      positions[i3 + 2] = Math.sin(th) * r * 0.92;
      tmp.copy(cCoreSoft).lerp(cCoreWarm, rand() * 0.7);
      sizes[i] = 16 + rand() * 20;
    } else {
      const arm = i % arms;
      const u = 0.14 + Math.pow(rand(), 0.95) * 0.84;
      const r = u * radius;
      const th = (arm / arms) * Math.PI * 2 + Math.log(1 + r * 0.14) * spin * 1.15 + (rand() - 0.5) * 0.52;
      positions[i3] = Math.cos(th) * r;
      positions[i3 + 1] = (rand() - 0.5) * 2.4;
      positions[i3 + 2] = Math.sin(th) * r;

      const pick = rand();
      if (u < 0.34) {
        tmp.copy(cCoreWarm).lerp(cCyan, (u - 0.14) / 0.2);
      } else if (pick > 0.78) {
        tmp.copy(cRose).lerp(cViolet, 0.45);
      } else if (pick > 0.42) {
        tmp.copy(cViolet).lerp(cDeepBlue, 0.45);
      } else {
        tmp.copy(cCyan).lerp(cDeepBlue, u * 0.65);
      }
      sizes[i] = 14 + rand() * 22;
    }

    colors[i3] = tmp.r;
    colors[i3 + 1] = tmp.g;
    colors[i3 + 2] = tmp.b;
    phases[i] = rand() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

  const tex = makeSoftCloudTexture();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uTime: { value: 0 },
      uOpacity: { value: 0.14 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        float ang = uTime * 0.004;
        float c = cos(ang);
        float s = sin(ang);
        vec3 p = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mv.z, 2.0);
        vColor = aColor;
        vPhase = aPhase;
        gl_PointSize = clamp(aSize * (290.0 / dist), 16.0, 280.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vColor * (0.78 + 0.22 * sin(vPhase)), a * uOpacity);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });

  return { geo, mat, tex };
}

/* -------------------------------------------------------------------------- */
/* 3. Subtle Distant Deep Starfield Sphere (#020308 Backdrop)                 */
/* -------------------------------------------------------------------------- */

export function makeDeepStarfieldGeometry(count = 4200, shellRadius = 260): THREE.BufferGeometry {
  const rand = seededRandom(0xd33b57);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  const palette = [
    new THREE.Color("#dbe8ff"),
    new THREE.Color("#ffffff"),
    new THREE.Color("#ffe6c7"),
    new THREE.Color("#9bc2ff"),
  ];

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const u = rand();
    const v = rand();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = shellRadius * (0.85 + rand() * 0.35);

    positions[i3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i3 + 1] = r * Math.cos(phi);
    positions[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const c = palette[Math.floor(rand() * palette.length)];
    const dim = 0.28 + Math.pow(rand(), 2.2) * 0.72;
    colors[i3] = c.r * dim;
    colors[i3 + 1] = c.g * dim;
    colors[i3 + 2] = c.b * dim;
    sizes[i] = 0.9 + Math.pow(rand(), 3.8) * 2.2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  return geo;
}

export function makeDeepStarfieldMaterial(pixelRatio: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(pixelRatio, 2) },
    },
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      attribute vec3 aColor;
      attribute float aSize;
      varying vec3 vColor;
      void main() {
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio, 0.9, 4.2);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = exp(-d * d * 24.0);
        gl_FragColor = vec4(vColor, a * 0.85);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/* -------------------------------------------------------------------------- */
/* 4. Gifted Star Far Beacon (Pulsing Glow + Crisp 4-Point Diffraction Flare) */
/* -------------------------------------------------------------------------- */

export function makeGiftedBeaconMaterial(colorHex: string, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed * 0.37 },
      uColor: { value: new THREE.Color(colorHex) },
      uHover: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uColor;
      uniform float uHover;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float d = length(p);
        if (d > 1.0) discard;

        float pulse = 0.88 + 0.12 * sin(uTime * 2.15 + uSeed) + 0.06 * sin(uTime * 4.3 + uSeed * 1.7);
        float hoverBoost = 1.0 + uHover * 0.55;

        float core = exp(-d * d * 68.0) * 1.85;
        float halo = exp(-d * 5.6) * 0.58;
        float spikeH = exp(-abs(p.y) * 58.0) * exp(-abs(p.x) * 3.1) * 0.85;
        float spikeV = exp(-abs(p.x) * 58.0) * exp(-abs(p.y) * 3.1) * 0.85;
        vec2 pd = vec2(p.x * 0.7071 - p.y * 0.7071, p.x * 0.7071 + p.y * 0.7071);
        float diag = (exp(-abs(pd.y) * 90.0) * exp(-abs(pd.x) * 6.5) + exp(-abs(pd.x) * 90.0) * exp(-abs(pd.y) * 6.5)) * 0.24;
        float ring = exp(-pow((d - 0.34) * 28.0, 2.0)) * uHover * 0.65;

        float energy = (core + halo + spikeH + spikeV + diag + ring) * pulse * hoverBoost;
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.95), clamp(core * 0.62 + (spikeH + spikeV) * 0.22, 0.0, 1.0));
        gl_FragColor = vec4(col * energy, clamp(energy * uOpacity, 0.0, 1.0));
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/* -------------------------------------------------------------------------- */
/* 5. Close-Up Flickering Light Rays & Solar Flare Burst                      */
/* -------------------------------------------------------------------------- */

export function makeStellarRaysMaterial(colorHex: string, hotHex: string, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: (seed % 311) * 0.19 },
      uColor: { value: new THREE.Color(colorHex) },
      uHot: { value: new THREE.Color(hotHex) },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uColor;
      uniform vec3 uHot;
      uniform float uOpacity;
      varying vec2 vUv;
      ${GLSL_NOISE}

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        float n1 = fbm(vec3(cos(ang * 3.0 + uTime * 0.08) * 1.8, sin(ang * 3.0 + uTime * 0.08) * 1.8, uTime * 0.12 + uSeed));
        float n2 = fbm(vec3(cos(ang * 7.0 - uTime * 0.11) * 2.4, sin(ang * 7.0 - uTime * 0.11) * 2.4, uSeed * 1.7));
        float rayMask = pow(clamp(n1 * 0.58 + n2 * 0.42, 0.0, 1.0), 1.9);

        float limbFade = smoothstep(0.28, 0.44, r) * pow(smoothstep(1.0, 0.34, r), 1.75);
        float glint = (exp(-abs(p.y) * 56.0) * exp(-abs(p.x) * 3.2) + exp(-abs(p.x) * 56.0) * exp(-abs(p.y) * 3.2)) * 0.12;

        float alpha = (limbFade * (0.11 + rayMask * 0.62) + glint * smoothstep(0.22, 0.38, r)) * uOpacity;
        vec3 col = mix(uColor, uHot, clamp(rayMask * 0.52 + glint * 1.3, 0.0, 1.0));
        gl_FragColor = vec4(col * 0.78, clamp(alpha, 0.0, 0.58));
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/* -------------------------------------------------------------------------- */
/* 6. Morphologically Accurate Photosphere Shader (6 Real Star Classes)       */
/* -------------------------------------------------------------------------- */

const MORPH_INDEX: Record<StarMorph, number> = {
  solar: 0,
  supergiant: 1,
  bluewind: 2,
  oblate: 3,
  giant: 4,
  cyanhot: 5,
};

const CELLULAR_GLSL = /* glsl */ `
float ridgedFbm(vec3 p) {
  float f = 0.0;
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
    f += a * n * n;
    p *= 2.12;
    a *= 0.48;
  }
  return f;
}

// Returns vec2(centerHeight, crackEdge) for genuine boiling plasma bubbles
vec2 voronoiCells(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 cell = i + g;
        vec3 o = vec3(
          hash(cell + vec3(1.7, 9.2, 3.1)),
          hash(cell + vec3(8.3, 2.8, 5.7)),
          hash(cell + vec3(4.1, 6.4, 7.9))
        );
        vec3 r = g + o - f;
        float d = dot(r, r);
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) {
          d2 = d;
        }
      }
    }
  }
  float edge = sqrt(d2) - sqrt(d1);
  return vec2(clamp(1.0 - sqrt(d1) * 1.15, 0.0, 1.0), clamp(edge, 0.0, 1.0));
}
`;

export function makeBalancedPhotosphereMaterial(
  profile: StarProfile,
  morph: StarMorph,
  sdoTex?: THREE.Texture | null
): THREE.ShaderMaterial {
  const seedOff = ((profile.seed % 997) / 997) * 31.4;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seedOff },
      uMorph: { value: MORPH_INDEX[morph] },
      uTex: { value: sdoTex ?? null },
      uHasTex: { value: sdoTex ? 1 : 0 },
      uCoolColor: { value: new THREE.Color(profile.coolColor) },
      uBaseColor: { value: new THREE.Color(profile.baseColor) },
      uHotColor: { value: new THREE.Color(profile.hotColor) },
      uLimbColor: { value: new THREE.Color(profile.limbColor) },
      uCellScale: { value: profile.cellScale },
      uGranuleContrast: { value: profile.granuleContrast },
      uSpotAmount: { value: profile.spotAmount },
      uSpotScale: { value: profile.spotScale },
      uFaculaeAmount: { value: profile.faculaeAmount },
      uFlowSpeed: { value: profile.flowSpeed },
      uDisplaceAmp: { value: profile.displaceAmp },
      uLimbPower: { value: profile.limbPower },
      uGravDark: { value: profile.gravityDarkening },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform float uMorph;
      uniform float uCellScale;
      uniform float uFlowSpeed;
      uniform float uDisplaceAmp;
      varying vec3 vObj;
      varying vec3 vWN;
      varying vec3 vWP;
      ${GLSL_NOISE}
      ${CELLULAR_GLSL}

      void main() {
        vec3 nPos = normalize(position);
        float t = uTime * uFlowSpeed;

        // Genuine 3D boiling limb silhouette for red supergiants (Antares) & orange giants (Arcturus)
        float disp = fbm(nPos * (uCellScale * 0.6) + vec3(uSeed, t * 0.34, -t * 0.25)) - 0.5;
        if (abs(uMorph - 1.0) < 0.25) {
          vec2 cell = voronoiCells(nPos * 2.15 + vec3(uSeed * 0.1, t * 0.16, -t * 0.1));
          float lump = smoothstep(0.05, 0.72, cell.x) - 0.42;
          disp = lump * 0.95 + disp * 0.38;
        } else if (abs(uMorph - 4.0) < 0.25) {
          vec2 cell = voronoiCells(nPos * 3.1 + vec3(uSeed * 0.1, t * 0.12, 0.0));
          disp = (cell.x - 0.45) * 0.68 + disp * 0.32;
        }

        vec3 displaced = position + normal * (disp * uDisplaceAmp * 2.6);
        vObj = nPos;
        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform float uMorph;
      uniform sampler2D uTex;
      uniform float uHasTex;
      uniform vec3 uCoolColor;
      uniform vec3 uBaseColor;
      uniform vec3 uHotColor;
      uniform vec3 uLimbColor;
      uniform float uCellScale;
      uniform float uGranuleContrast;
      uniform float uSpotAmount;
      uniform float uSpotScale;
      uniform float uFaculaeAmount;
      uniform float uFlowSpeed;
      uniform float uLimbPower;
      uniform float uGravDark;
      varying vec3 vObj;
      varying vec3 vWN;
      varying vec3 vWP;
      ${GLSL_NOISE}
      ${CELLULAR_GLSL}

      vec3 diffRotate(vec3 p, float t) {
        float lat = p.y;
        float ang = t * (0.22 + 0.18 * (1.0 - lat * lat));
        float c = cos(ang);
        float s = sin(ang);
        return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
      }

      vec2 sphUv(vec3 dir) {
        float u = atan(dir.z, dir.x) * 0.15915494 + 0.5;
        float v = asin(clamp(dir.y, -1.0, 1.0)) * 0.31830989 + 0.5;
        return vec2(u, v);
      }

      void main() {
        vec3 geomN = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        vec3 dir0 = normalize(vObj);
        float lat = abs(dir0.y);
        float t = uTime * uFlowSpeed;
        vec3 p0 = diffRotate(dir0, t * 0.28) + vec3(uSeed, uSeed * 0.37, -uSeed * 0.51);

        // Turbulent domain warp mimicking convective MHD flow
        vec3 warp = vec3(
          fbm(p0 * 2.2 + vec3(t * 0.15, 0.0, -t * 0.12)),
          fbm(p0 * 2.2 + vec3(4.3, t * 0.14, 2.1)),
          fbm(p0 * 2.2 + vec3(-2.7, 5.1, t * 0.15))
        ) - 0.5;
        vec3 pw = p0 + warp * 0.42;

        float plasma = 0.5;
        float relief = 0.0;
        float fissureGlow = 0.0;

        if (uMorph < 0.5) {
          // MODE 0: SOLAR (NASA SDO G2V — crisp granules + magnetic filaments)
          float macro = fbm(pw * (uCellScale * 0.46) + vec3(0.0, t * 0.09, 0.0));
          vec2 cells = voronoiCells(pw * (uCellScale * 1.15) + vec3(t * 0.06, -t * 0.04, 0.0));
          float ridges = ridgedFbm(pw * (uCellScale * 1.9) - vec3(t * 0.11, 0.0, t * 0.08));
          float proc = macro * 0.30 + smoothstep(0.0, 0.32, cells.y) * 0.34 + ridges * 0.36;
          plasma = mix(0.5, proc, uGranuleContrast);
          relief = cells.x * 0.55 + ridges * 0.45;

          if (uHasTex > 0.5) {
            vec3 dA = diffRotate(dir0, t * 0.045 + uSeed * 0.1);
            vec3 dB = diffRotate(dir0, -t * 0.032 + uSeed * 0.37 + 1.57);
            float lA = dot(texture2D(uTex, sphUv(normalize(dA + warp * 0.07))).rgb, vec3(0.2126, 0.7152, 0.0722));
            float lB = dot(texture2D(uTex, sphUv(normalize(dB - warp * 0.05))).rgb, vec3(0.2126, 0.7152, 0.0722));
            float poleFade = 1.0 - smoothstep(0.75, 0.96, lat);
            float sdo = clamp((lA * 0.62 + lB * 0.38) * 1.48, 0.0, 1.0);
            plasma = mix(plasma, sdo * 0.62 + plasma * 0.44, 0.66 * poleFade);
          }
        } else if (uMorph < 1.5) {
          // MODE 1: RED SUPERGIANT (ESO VLT Antares / Betelgeuse — massive boiling convection domes!)
          vec3 pBig = dir0 * 2.15 + warp * 0.68 + vec3(uSeed * 0.13, t * 0.12, -t * 0.09);
          vec2 bigCells = voronoiCells(pBig);
          vec2 midCells = voronoiCells(pBig * 2.05 - warp * 0.45);
          float boil = fbm(pBig * 2.4 + vec3(0.0, t * 0.16, 0.0));
          float magmaCrack = 1.0 - smoothstep(0.015, 0.24, bigCells.y);
          float subCrack = 1.0 - smoothstep(0.02, 0.22, midCells.y);
          float cellDome = smoothstep(0.12, 0.95, bigCells.x) * 0.72 + boil * 0.28;
          plasma = clamp(cellDome * 0.78 + magmaCrack * 0.32 + subCrack * 0.14 - (1.0 - midCells.x) * 0.18, 0.0, 1.0);
          relief = bigCells.x * 1.35 + midCells.x * 0.45;
          fissureGlow = clamp(magmaCrack * 0.95 + subCrack * 0.38, 0.0, 1.0);
        } else if (uMorph < 2.5) {
          // MODE 2: BLUE SUPERGIANT / HYPERGIANT (Rigel / Alnilam — silky fast radiative wind bands)
          vec3 zonal = vec3(p0.x * 2.2, p0.y * 6.5, p0.z * 2.2) + warp * 0.55;
          float bands = fbm(zonal + vec3(t * 0.28, 0.0, -t * 0.22));
          float wind = ridgedFbm(zonal * 1.85 - vec3(t * 0.34, t * 0.06, 0.0));
          float fine = fbm(pw * 10.5 + vec3(t * 0.22, -t * 0.18, 0.0));
          plasma = clamp(bands * 0.44 + wind * 0.38 + fine * 0.18, 0.0, 1.0);
          relief = wind * 0.55 + bands * 0.25;
        } else if (uMorph < 3.5) {
          // MODE 3: OBLATE RAPID ROTATOR (CHARA Vega — crisp silky photosphere + dramatic hot poles)
          float silk = fbm(vec3(p0.x * 4.5, p0.y * 9.0, p0.z * 4.5) + warp * 0.35 + vec3(t * 0.2, 0.0, 0.0));
          float micro = ridgedFbm(pw * 9.2 - vec3(t * 0.16, 0.0, t * 0.12));
          plasma = clamp(0.46 + (silk - 0.5) * 0.42 + micro * 0.22, 0.0, 1.0);
          relief = micro * 0.22;
        } else if (uMorph < 4.5) {
          // MODE 4: ORANGE K-GIANT (Arcturus — moody medium-coarse amber convection cells)
          vec3 pG = dir0 * 3.2 + warp * 0.55 + vec3(uSeed * 0.2, t * 0.13, -t * 0.08);
          vec2 cells = voronoiCells(pG);
          vec2 fineCells = voronoiCells(pG * 2.25);
          float crack = 1.0 - smoothstep(0.02, 0.22, cells.y);
          float fbmG = fbm(pG * 2.8);
          plasma = clamp(cells.x * 0.58 + fineCells.x * 0.24 + fbmG * 0.22 - crack * 0.22, 0.0, 1.0);
          relief = cells.x * 0.95 + fineCells.x * 0.35;
          fissureGlow = crack * 0.42;
        } else {
          // MODE 5: HOT O-STAR (Mintaka — blistering electric-cyan radiative turbulence)
          float turb = ridgedFbm(pw * 5.6 + vec3(t * 0.32, -t * 0.24, t * 0.18));
          float sheen = fbm(vec3(p0.x * 3.0, p0.y * 7.8, p0.z * 3.0) + warp * 0.48 - vec3(t * 0.25));
          plasma = clamp(turb * 0.48 + sheen * 0.52, 0.0, 1.0);
          relief = turb * 0.42;
        }

        // Screen-space micro-relief normal perturbation so giant cells catch dramatic grazing depth
        vec3 N = geomN;
        float bumpStrength = (uMorph > 0.5 && uMorph < 1.5) ? 0.58 : (uMorph > 3.5 && uMorph < 4.5) ? 0.36 : 0.18;
        vec3 dpdx = dFdx(vWP);
        vec3 dpdy = dFdy(vWP);
        float dldx = dFdx(relief);
        float dldy = dFdy(relief);
        vec3 r1 = cross(dpdy, N);
        vec3 r2 = cross(N, dpdx);
        float det = dot(dpdx, r1);
        if (abs(det) > 1e-6) {
          vec3 surfGrad = sign(det) * (dldx * r1 + dldy * r2);
          N = normalize(abs(det) * N - surfGrad * bumpStrength);
        }

        float mu = clamp(dot(geomN, V), 0.0, 1.0);
        float muBump = clamp(dot(N, V), 0.0, 1.0);

        // Active sunspot belts (strongest on Solar & Giant, minimal on hot O/B/A stars)
        float spotBelt = smoothstep(0.05, 0.22, lat) * smoothstep(0.75, 0.35, lat);
        float spotNoise = fbm(pw * (uSpotScale * 1.08) + vec3(11.4, -t * 0.04, 6.2));
        float spotThresh = mix(0.25, 0.39, spotBelt);
        float penumbra = smoothstep(spotThresh + 0.02, spotThresh - 0.10, spotNoise) * uSpotAmount * (0.4 + 0.6 * spotBelt);
        float umbra = smoothstep(spotThresh - 0.05, spotThresh - 0.13, spotNoise) * uSpotAmount * (0.4 + 0.6 * spotBelt);

        float faculae = smoothstep(0.50, 0.80, ridgedFbm(pw * (uCellScale * 1.6))) * smoothstep(0.28, 0.52, spotNoise) * (1.0 - mu * 0.24) * uFaculaeAmount;

        // True thermal color mapping (dark cool troughs -> rich base -> incandescent ridges)
        float pSharp = clamp(pow(clamp(plasma, 0.0, 1.0), 1.32), 0.0, 1.0);
        vec3 col = mix(uCoolColor * 0.38, uBaseColor * 0.9, smoothstep(0.16, 0.58, pSharp));
        col = mix(col, uHotColor * 1.18, smoothstep(0.58, 0.94, pSharp) * 0.88 + faculae * 0.4);

        // Red-supergiant & giant incandescent magma fissures between convection domes
        if (fissureGlow > 0.001) {
          col = mix(col, uHotColor * 1.28, fissureGlow * 0.62);
        }

        // Apply umbra & penumbra spots
        col = mix(col, uCoolColor * 0.46, clamp(penumbra * 0.85, 0.0, 0.82));
        col = mix(col, uCoolColor * 0.06, clamp(umbra * 0.94, 0.0, 0.92));

        // Dramatic Von Zeipel gravity darkening (especially iconic on rapid oblate rotator Vega!)
        float polarFactor = lat * lat;
        float grav = 1.0 - uGravDark * (1.0 - polarFactor) * 0.72;
        float polarBoost = mix(1.0, 1.52, uGravDark * pow(polarFactor, 0.75));
        col = mix(col * grav, mix(col, uHotColor * 1.32, 0.55) * polarBoost, clamp(uGravDark * polarFactor, 0.0, 0.75));

        // Bumped grazing highlight depth on giant convection cells
        float cellShade = mix(0.76, 1.18, pow(muBump, 0.55));
        col *= mix(1.0, cellShade, bumpStrength * 1.2);

        // Physical Eddington solar limb darkening + fiery spicule Fresnel rim
        float limbDark = mix(0.22, 1.0, pow(mu, uLimbPower + 0.16));
        col = mix(uLimbColor * (0.42 + 0.58 * col), col, smoothstep(0.0, 0.62, mu)) * limbDark;

        float fresnel = pow(1.0 - mu, 3.1);
        float spicule = ridgedFbm(dir0 * 22.0 + vec3(t * 0.32, -t * 0.24, t * 0.16));
        col += mix(uLimbColor * 1.2, uHotColor * 1.25, 0.35) * fresnel * (0.45 + spicule * 0.72) * 0.86;

        // Selective HDR peaks catch cinematic bloom while preserving cell textures
        float hotPeak = smoothstep(0.76, 0.98, pSharp) * (1.0 - umbra * 0.85);
        col += uHotColor * (hotPeak * 0.44 + faculae * 0.22);

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }`,
    toneMapped: true,
  });
}

/* -------------------------------------------------------------------------- */
/* 7. Circumstellar Debris Disks, Dust Tori & Decretion Gas Rings             */
/* -------------------------------------------------------------------------- */

export function makeStarDiskGeometry(inner: number, outer: number, segs = 128): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(inner, outer, segs, 1);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    const a = (Math.atan2(y, x) + Math.PI) / (Math.PI * 2);
    uv.setXY(i, (r - inner) / Math.max(outer - inner, 0.001), a);
  }
  g.rotateX(-Math.PI / 2);
  return g;
}

export function makeStarDiskMaterial(spec: StarDiskSpec, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: (seed % 257) * 0.17 },
      uColor: { value: new THREE.Color(spec.colorHex) },
      uSecondary: { value: new THREE.Color(spec.secondaryHex) },
      uOpacity: { value: spec.opacity },
      uKind: { value: spec.kind === "icy" ? 0 : spec.kind === "dust" ? 1 : 2 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWP;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uColor;
      uniform vec3 uSecondary;
      uniform float uOpacity;
      uniform float uKind;
      varying vec2 vUv;
      varying vec3 vWP;
      ${GLSL_NOISE}

      void main() {
        float r = vUv.x;
        float theta = vUv.y * 6.2831853;
        float spin = theta + uTime * (uKind < 0.5 ? 0.05 : 0.08) * (1.2 - r * 0.4);
        vec3 p = vec3(cos(spin) * 2.4, r * 4.5, sin(spin) * 2.4) + vec3(uSeed);

        float n = fbm(p * (uKind > 0.5 ? 2.4 : 4.2));
        float fine = fbm(p * 11.5 - vec3(uSeed * 0.4));

        // Feathered inner/outer silhouette so ring never has sharp polygon edges
        float env = smoothstep(0.0, 0.22, r) * smoothstep(1.0, 0.16, r);
        float alpha = 0.0;
        vec3 col = uColor;

        if (uKind < 0.5) {
          // JWST / Spitzer icy circumstellar debris disk (Vega)
          float ringletA = 0.65 + 0.35 * sin(r * 42.0 + n * 1.4);
          float ringletB = 0.72 + 0.28 * sin(r * 98.0 + fine * 1.2);
          float gap = 1.0 - 0.68 * exp(-pow((r - 0.54) * 22.0, 2.0));
          float glint = pow(max(fine, 0.0), 3.0) * 0.42;
          alpha = env * (0.28 + n * 0.56 + glint) * ringletA * ringletB * gap * uOpacity;
          col = mix(uSecondary, uColor * 1.28, n * 0.6 + glint * 1.2);
        } else if (uKind < 1.5) {
          // Billowing warm circumstellar mass-loss dust shell (Antares)
          float clumps = smoothstep(0.22, 0.88, n * 0.65 + fine * 0.35);
          alpha = env * (0.12 + clumps * 0.92) * uOpacity;
          col = mix(uSecondary, uColor * 1.25, clumps);
        } else {
          // Luminous translucent decretion gas ring (Be-type / Alnilam)
          float spiral = 0.65 + 0.35 * sin(theta * 2.0 + r * 9.0 - uTime * 0.18 + n * 1.6);
          float wisps = smoothstep(0.18, 0.86, n * 0.58 + fine * 0.42);
          alpha = env * (0.22 + wisps * 0.78) * spiral * uOpacity;
          col = mix(uSecondary, uColor * 1.32, wisps * 0.78);
        }

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/* -------------------------------------------------------------------------- */
/* 8. 3D Volumetric Reflection Nebula, Bow-Shock Arc & Mass-Loss Envelope     */
/* -------------------------------------------------------------------------- */

export function makeNebulaEnvelopeMaterial(spec: StarNebulaSpec, seed: number): THREE.ShaderMaterial {
  const styleIdx = spec.style === "reflection" ? 0 : spec.style === "bowshock" ? 1 : 2;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: (seed % 419) * 0.13 },
      uColor: { value: new THREE.Color(spec.colorHex) },
      uOuter: { value: new THREE.Color(spec.outerHex) },
      uOpacity: { value: spec.opacity },
      uStyle: { value: styleIdx },
    },
    vertexShader: /* glsl */ `
      varying vec3 vObj;
      varying vec3 vWN;
      varying vec3 vWP;
      void main() {
        vObj = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uColor;
      uniform vec3 uOuter;
      uniform float uOpacity;
      uniform float uStyle;
      varying vec3 vObj;
      varying vec3 vWN;
      varying vec3 vWP;
      ${GLSL_NOISE}

      void main() {
        vec3 d = normalize(vObj);
        vec3 N = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        // BackSide shell: soft fade near outer silhouette, stronger inner wisps
        float core = clamp(dot(-N, V), 0.0, 1.0);

        float t = uTime * 0.035;
        vec3 warp = vec3(
          fbm(d * 2.4 + vec3(uSeed, t, 0.0)),
          fbm(d * 2.4 + vec3(3.1, uSeed * 0.4, -t)),
          fbm(d * 2.4 + vec3(-1.9, t * 0.8, uSeed * 0.7))
        ) - 0.5;
        float cloud = fbm(d * 3.1 + warp * 1.1 + vec3(uSeed * 0.5, -t * 0.6, t * 0.4));
        float wisps = fbm(d * 6.8 - warp * 0.7);

        float alpha = 0.0;
        vec3 col = uOuter;

        if (uStyle < 0.5) {
          // Reflection nebula wisps cradling Rigel / Alnilam
          float density = smoothstep(0.28, 0.84, cloud * 0.65 + wisps * 0.35);
          float shellFade = pow(core, 1.9) * smoothstep(0.0, 0.32, core);
          float asym = 0.48 + 0.52 * smoothstep(-0.3, 0.8, d.x * 0.7 + d.y * 0.4);
          alpha = density * shellFade * asym * uOpacity;
          col = mix(uOuter, uColor * 1.25, smoothstep(0.32, 0.86, density));
        } else if (uStyle < 1.5) {
          // Parabolic O-star bow-shock arc glowing sharply ahead of stellar wind (Mintaka)
          float front = smoothstep(0.12, 0.92, dot(d, normalize(vec3(0.86, 0.25, 0.42))));
          float arcRim = exp(-pow((core - 0.26) * 4.8, 2.0));
          float veil = smoothstep(0.22, 0.84, cloud * 0.6 + wisps * 0.4);
          alpha = (arcRim * 0.95 + pow(core, 2.4) * 0.25) * front * (0.45 + veil * 0.75) * uOpacity;
          col = mix(uOuter, uColor * 1.38, clamp(arcRim * 0.85 + veil * 0.35, 0.0, 1.0));
        } else {
          // Asymmetric red/amber mass-loss dust plume (Antares / Arcturus)
          float plume = smoothstep(0.30, 0.88, cloud * 0.72 + wisps * 0.28);
          float shell = pow(core, 1.65) * (1.0 - pow(core, 4.2) * 0.5);
          alpha = plume * shell * uOpacity;
          col = mix(uOuter, uColor * 1.2, smoothstep(0.36, 0.88, plume));
        }

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.68));
      }`,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/* -------------------------------------------------------------------------- */
/* 9. Miniature Realistic Companion Star Photosphere                          */
/* -------------------------------------------------------------------------- */

export function makeCompanionMaterial(
  coolHex: string,
  baseHex: string,
  hotHex: string,
  seed: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed * 0.21 },
      uCool: { value: new THREE.Color(coolHex) },
      uBase: { value: new THREE.Color(baseHex) },
      uHot: { value: new THREE.Color(hotHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vObj;
      varying vec3 vWN;
      varying vec3 vWP;
      void main() {
        vObj = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uCool;
      uniform vec3 uBase;
      uniform vec3 uHot;
      varying vec3 vObj;
      varying vec3 vWN;
      varying vec3 vWP;
      ${GLSL_NOISE}
      void main() {
        vec3 N = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        float mu = clamp(dot(N, V), 0.0, 1.0);
        float g = fbm(vObj * 5.8 + vec3(uSeed, uTime * 0.14, -uTime * 0.1));
        vec3 col = mix(uCool, uBase, smoothstep(0.18, 0.56, g));
        col = mix(col, uHot * 1.24, smoothstep(0.56, 0.92, g));
        col *= mix(0.32, 1.08, pow(mu, 0.55));
        col += uHot * pow(1.0 - mu, 3.4) * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }`,
    toneMapped: true,
  });
}
