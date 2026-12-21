"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLSL_NOISE, seededRandom } from "./materials";
import { nav } from "./nav";
import { useNavSelector } from "./useNav";

/**
 * NASA Eyes on Exoplanets–inspired obsidian deep-space backdrop:
 * near-black void, delicate photographic Milky Way with dark Great Rift dust lanes,
 * faint distant amber/indigo nebula wisps, thousands of razor-sharp pinpoint stars,
 * and a sparse layer of bright diamond-spike background stars.
 */
function makeSpaceDomeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uGalIntensity: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uGalIntensity;
      varying vec3 vDir;
      ${GLSL_NOISE}

      void main() {
        vec3 d = normalize(vDir);

        // Rotate into galactic coordinates (tilted ~60.2° to celestial equator)
        float cg = cos(1.05);
        float sg = sin(1.05);
        vec3 g = vec3(
          d.x,
          d.y * cg - d.z * sg,
          d.y * sg + d.z * cg
        );

        // True deep-space obsidian void (matching NASA Eyes & reference photography)
        vec3 base = mix(vec3(0.0005, 0.0008, 0.0020), vec3(0.0001, 0.0002, 0.0005), smoothstep(0.0, 0.85, abs(g.y)));

        // Subtle photographic Milky Way plane
        float band = exp(-abs(g.y) * 6.2);
        float broad = exp(-abs(g.y) * 2.6);

        float n1 = fbm(g * 3.6 + vec3(2.1, -0.8, 4.7));
        float n2 = fbm(g * 8.4 + vec3(-3.4, 1.2, 0.9) + n1 * 0.75);
        float dust = fbm(g * 11.5 + vec3(5.3, 2.7, -1.9));
        float fineDust = fbm(g * 22.0 + vec3(-1.8, 4.4, 2.6));

        // Subtle galactic core bulge direction (Sagittarius)
        float core = pow(max(0.0, dot(g, normalize(vec3(-0.22, 0.02, 0.97)))), 6.2);

        // Authentic Gaia / Hubble deep-space palette: whisper-thin indigo dust + warm amber rift edges
        vec3 coldNeb = vec3(0.0085, 0.016, 0.036);
        vec3 amberDust = vec3(0.032, 0.016, 0.006);
        vec3 warmCore = vec3(0.056, 0.032, 0.015);

        vec3 mw = coldNeb * band * smoothstep(0.32, 0.84, n1) * 0.75;
        mw += amberDust * broad * smoothstep(0.46, 0.88, n2) * smoothstep(0.36, 0.78, dust) * 0.58;
        mw += warmCore * core * band * (0.35 + n1 * 0.75) * 0.72;

        // Sharp dark Great Rift interstellar dust lanes carving authentic photographic depth
        float lane = smoothstep(0.34, 0.72, dust * 0.65 + fineDust * 0.35) * exp(-abs(g.y + (n1 - 0.5) * 0.14) * 11.5);
        mw *= (1.0 - lane * 0.88);

        // Whisper-faint burnt-amber cosmic dust clouds off-plane (seen in Blue Star reference)
        float offNeb = smoothstep(0.58, 0.92, fbm(d * 3.1 + vec3(7.2, -3.1, 1.4)));
        float offFine = smoothstep(0.42, 0.86, fbm(d * 9.5 + vec3(-2.4, 5.1, 0.8)));
        vec3 farAmber = vec3(0.018, 0.009, 0.0035) * offNeb * offFine * 0.55;
        vec3 farBlue = vec3(0.0035, 0.007, 0.018) * smoothstep(0.62, 0.94, fbm(d * 2.4 - vec3(4.1, 1.8, 3.3))) * 0.5;

        vec3 col = base + (mw + farAmber + farBlue) * uGalIntensity;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: true,
  });
}

/** Razor-sharp pinpoint Airy-disk starfield (zero blurry cotton dots) */
function makeStarfieldMaterial(minPx: number, maxPx: number, opacity: number, withSpikes = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMinPx: { value: minPx },
      uMaxPx: { value: maxPx },
      uOpacity: { value: opacity },
      uPixelRatio: { value: 1 },
      uSpikes: { value: withSpikes ? 1 : 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uMinPx;
      uniform float uMaxPx;
      uniform float uPixelRatio;
      attribute vec3 color;
      attribute float aSeed;
      attribute float aMag;
      varying vec3 vColor;
      varying float vBright;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float twinkle = 0.88 + 0.12 * sin(uTime * (0.7 + fract(aSeed) * 1.9) + aSeed * 43.0);
        float px = mix(uMinPx, uMaxPx, aMag);
        gl_PointSize = px * uPixelRatio;
        vColor = color;
        vBright = twinkle * (0.36 + 0.98 * aMag);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uSpikes;
      varying vec3 vColor;
      varying float vBright;
      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0) discard;
        // Crisp optical pinpoint PSF
        float core = exp(-r * r * (uSpikes > 0.5 ? 58.0 : 28.0));
        float halo = exp(-r * r * (uSpikes > 0.5 ? 11.0 : 7.0)) * (uSpikes > 0.5 ? 0.34 : 0.18);
        float spike = 0.0;
        if (uSpikes > 0.5) {
          float sx = exp(-abs(c.y) * 52.0) * pow(max(0.0, 1.0 - abs(c.x)), 2.2);
          float sy = exp(-abs(c.x) * 52.0) * pow(max(0.0, 1.0 - abs(c.y)), 2.2);
          spike = (sx + sy) * 0.72;
        }
        float lum = (core * 1.85 + halo + spike) * uOpacity * vBright;
        vec3 col = mix(vColor, vec3(1.0, 0.99, 0.97), clamp(core * 0.78, 0.0, 1.0));
        gl_FragColor = vec4(col * lum, clamp(lum, 0.0, 1.0));
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

function makeNebulaCloudMaterial(colorHex: string, opacity: number, seed: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uSeed: { value: seed },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uSeed;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0) discard;
        float falloff = pow(max(0.0, 1.0 - r), 2.9);
        vec3 p = vec3(c * 2.9 + vec2(uSeed, -uSeed * 0.6), uSeed * 0.17);
        float warp = fbm(p * 1.6);
        float n = fbm(p * 1.3 + vec3(warp * 0.85, -warp * 0.45, 0.0));
        float filament = 1.0 - abs(noise(vec3(c * 6.5 + vec2(uSeed + warp), uSeed * 0.3)) * 2.0 - 1.0);
        float mask = smoothstep(0.36, 0.92, n * 0.66 + filament * 0.34) * falloff;
        gl_FragColor = vec4(uColor * (0.55 + filament * 0.85), mask * uOpacity);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
}

function buildParallaxLayer(
  count: number,
  minR: number,
  maxR: number,
  seed: number,
  brightMin: number,
  brightMax: number,
  magPow = 3.8,
  flatten = 1.0,
) {
  const rand = seededRandom(seed);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const mags = new Float32Array(count);
  const c = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const r = minR + Math.pow(rand(), 0.72) * (maxR - minR);
    const u = rand() * 2 - 1;
    const a = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    pos[i * 3] = Math.cos(a) * s * r;
    pos[i * 3 + 1] = u * r * flatten;
    pos[i * 3 + 2] = Math.sin(a) * s * r;

    const t = rand();
    if (t < 0.14) c.set("#9ac4ff"); // O/B crisp ice-blue
    else if (t < 0.38) c.set("#e6eeff"); // A/F cool white
    else if (t < 0.74) c.set("#f8f9fc"); // pure starlight white
    else if (t < 0.9) c.set("#ffe2b5"); // G/K warm amber-white
    else c.set("#ffb27a"); // M copper tint

    const mag = Math.pow(rand(), magPow);
    const lum = brightMin + mag * (brightMax - brightMin);
    col[i * 3] = c.r * lum;
    col[i * 3 + 1] = c.g * lum;
    col[i * 3 + 2] = c.b * lum;
    seeds[i] = rand() * 100.0;
    mags[i] = mag;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  g.setAttribute("aMag", new THREE.BufferAttribute(mags, 1));
  return g;
}

// Whisper-subtle dark burnt-amber & deep-cobalt interstellar dust wisps matching the reference Blue Star backdrop
const NEBULA_CLOUDS: Array<{
  pos: [number, number, number];
  scale: number;
  rot: [number, number, number];
  color: string;
  opacity: number;
  seed: number;
}> = [
  { pos: [-4200, 620, -5600], scale: 5200, rot: [0.22, 0.55, 0.35], color: "#8c4a18", opacity: 0.085, seed: 1.7 },
  { pos: [4400, -820, -4400], scale: 5400, rot: [-0.2, -0.78, 0.4], color: "#6e3914", opacity: 0.075, seed: 4.3 },
  { pos: [1400, 1450, 5100], scale: 4600, rot: [0.42, 2.75, -0.3], color: "#1c3c72", opacity: 0.065, seed: 7.9 },
  { pos: [-5100, -520, 3200], scale: 5000, rot: [-0.32, 1.9, 0.15], color: "#7c3f18", opacity: 0.07, seed: 11.2 },
  { pos: [1900, -380, -7200], scale: 6200, rot: [0.1, 0.22, -0.45], color: "#162d5a", opacity: 0.06, seed: 15.6 },
];

export default function DeepSpaceEnv() {
  const camera = useThree((s) => s.camera);
  const mode = useNavSelector((n) => n.mode);
  const domeRef = useRef<THREE.Mesh>(null);

  const domeMat = useMemo(() => makeSpaceDomeMaterial(), []);
  // Fine dust-like pinpoints, crisp mid starfield, bright far pinpoints, and sparse spiked diamond stars
  const nearMat = useMemo(() => makeStarfieldMaterial(1.0, 2.6, 0.72, false), []);
  const midMat = useMemo(() => makeStarfieldMaterial(1.0, 3.2, 0.88, false), []);
  const farMat = useMemo(() => makeStarfieldMaterial(1.1, 3.8, 0.96, false), []);
  const spikeMat = useMemo(() => makeStarfieldMaterial(8.5, 16.0, 0.92, true), []);

  const nearStars = useMemo(() => buildParallaxLayer(2600, 320, 2200, 41201, 0.16, 0.9, 4.0, 0.92), []);
  const midStars = useMemo(() => buildParallaxLayer(6500, 2200, 5600, 77319, 0.22, 1.15, 3.8, 0.95), []);
  const farStars = useMemo(() => buildParallaxLayer(9500, 5600, 11400, 19843, 0.26, 1.25, 3.6, 1.0), []);
  const diamondStars = useMemo(() => buildParallaxLayer(220, 2800, 9600, 91277, 0.72, 1.55, 1.9, 1.0), []);

  const cloudMats = useMemo(
    () => NEBULA_CLOUDS.map((c) => makeNebulaCloudMaterial(c.color, c.opacity, c.seed)),
    [],
  );

  useEffect(
    () => () => {
      domeMat.dispose();
      nearMat.dispose();
      midMat.dispose();
      farMat.dispose();
      spikeMat.dispose();
      nearStars.dispose();
      midStars.dispose();
      farStars.dispose();
      diamondStars.dispose();
      cloudMats.forEach((m) => m.dispose());
    },
    [domeMat, nearMat, midMat, farMat, spikeMat, nearStars, midStars, farStars, diamondStars, cloudMats],
  );

  useFrame(({ clock, viewport }) => {
    const t = clock.getElapsedTime();
    if (domeRef.current) {
      domeRef.current.position.copy(camera.position);
      const s = Math.max(12000, nav.cur.logd > 7 ? 36000 : 14500);
      domeRef.current.scale.setScalar(s);
    }
    domeMat.uniforms.uTime.value = t;
    domeMat.uniforms.uGalIntensity.value = nav.mode === "stars" ? 0.88 : nav.mode === "solar" ? 0.56 : 0.68;
    for (const m of [nearMat, midMat, farMat, spikeMat]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uPixelRatio.value = viewport.dpr;
    }
  });

  const showStarfield = mode === "stars" || mode === "earth" || mode === "solar";

  return (
    <group>
      <mesh ref={domeRef} material={domeMat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[1, 48, 32]} />
      </mesh>

      {showStarfield && (
        <group>
          <points geometry={nearStars} material={nearMat} frustumCulled={false} />
          <points geometry={midStars} material={midMat} frustumCulled={false} />
          <points geometry={farStars} material={farMat} frustumCulled={false} />
          <points geometry={diamondStars} material={spikeMat} frustumCulled={false} />

          {mode === "stars" &&
            NEBULA_CLOUDS.map((c, idx) => (
              <mesh
                key={c.seed}
                position={c.pos}
                rotation={c.rot}
                scale={[c.scale, c.scale * 0.64, 1]}
                material={cloudMats[idx]}
                renderOrder={-5}
              >
                <planeGeometry args={[1, 1]} />
              </mesh>
            ))}
        </group>
      )}
    </group>
  );
}
