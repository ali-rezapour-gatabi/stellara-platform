"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLSL_NOISE, seededRandom } from "./materials";
import { nav } from "./nav";
import { useNavSelector } from "./useNav";

function makeSpaceDomeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uGalIntensity: { value: 0.9 },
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

        // Rotate direction roughly into galactic coordinates (inclined ~60.2 deg to equatorial)
        float cg = cos(1.05);
        float sg = sin(1.05);
        vec3 g = vec3(
          d.x,
          d.y * cg - d.z * sg,
          d.y * sg + d.z * cg
        );

        // Authentic deep-space obsidian-indigo base (linear HDR for ACES Filmic)
        vec3 base = mix(vec3(0.0022, 0.0036, 0.0085), vec3(0.0008, 0.0014, 0.0035), abs(g.y));

        // Galactic band mask along galactic equator
        float band = exp(-abs(g.y) * 5.6);
        float broad = exp(-abs(g.y) * 2.2);

        float n1 = fbm(g * 3.8 + vec3(2.1, -0.8, 4.7));
        float n2 = fbm(g * 8.6 + vec3(-3.4, 1.2, 0.9) + n1 * 0.72);
        float dust = fbm(g * 12.0 + vec3(5.3, 2.7, -1.9));
        float fineDust = fbm(g * 22.0 + vec3(-1.8, 4.4, 2.6));

        // Subtle galactic core bulge direction (Sagittarius)
        float core = pow(max(0.0, dot(g, normalize(vec3(-0.18, 0.02, 0.98)))), 5.8);

        // Authentic Gaia Milky Way colors: silver-blue arms + warm cream/amber core
        vec3 coldNeb = vec3(0.018, 0.032, 0.068);
        vec3 silverWisp = vec3(0.024, 0.038, 0.064);
        vec3 warmCore = vec3(0.095, 0.058, 0.028);

        vec3 mw = coldNeb * band * smoothstep(0.28, 0.84, n1) * 0.82;
        mw += silverWisp * broad * smoothstep(0.46, 0.88, n2) * 0.56;
        mw += warmCore * core * band * (0.42 + n1 * 0.72) * 0.78;

        // Sharp dark Great Rift interstellar dust lanes carving authentic structure
        float lane = smoothstep(0.32, 0.74, dust * 0.68 + fineDust * 0.32) * exp(-abs(g.y + (n1 - 0.5) * 0.14) * 11.0);
        mw *= (1.0 - lane * 0.78);

        // Very faint distant deep-space cloud wisps off the plane
        float offNeb = smoothstep(0.60, 0.94, fbm(d * 2.6 + vec3(7.2, -3.1, 1.4)));
        vec3 faintIndigo = vec3(0.008, 0.012, 0.028) * offNeb * 0.5;

        vec3 col = base + (mw + faintIndigo) * uGalIntensity;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: true,
  });
}

function makeStarfieldMaterial(size: number, opacity: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: size },
      uOpacity: { value: opacity },
      uPixelRatio: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSize;
      uniform float uPixelRatio;
      attribute vec3 color;
      attribute float aSeed;
      attribute float aMag;
      varying vec3 vColor;
      varying float vBright;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = max(-mv.z, 1.0);
        float twinkle = 0.9 + 0.1 * sin(uTime * (0.6 + fract(aSeed) * 1.4) + aSeed * 37.0);
        gl_PointSize = clamp(uSize * aMag * uPixelRatio * (4800.0 / dist), 1.0, 26.0 * uPixelRatio);
        vColor = color;
        vBright = twinkle * (0.55 + 0.65 * aMag);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vBright;
      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0) discard;
        // Crisp optical Airy-like star PSF (zero square pixels!)
        float core = exp(-r * r * 14.0);
        float halo = exp(-r * r * 3.8) * 0.28;
        float a = (core + halo) * uOpacity * vBright;
        vec3 col = mix(vColor, vec3(1.0, 0.98, 0.96), clamp(core * 0.55, 0.0, 1.0));
        gl_FragColor = vec4(col * (core * 1.45 + halo), clamp(a, 0.0, 1.0));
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
        float falloff = pow(max(0.0, 1.0 - r), 2.8);
        float n = fbm(vec3(c * 2.8 + vec2(uSeed, -uSeed * 0.6), uSeed * 0.17));
        float n2 = fbm(vec3(c * 6.4 - vec2(uSeed * 0.4, uSeed), 1.3));
        float filament = 1.0 - abs(noise(vec3(c * 5.0 + vec2(uSeed), uSeed * 0.3)) * 2.0 - 1.0);
        float mask = smoothstep(0.30, 0.90, n * 0.58 + n2 * 0.28 + filament * 0.14) * falloff;
        gl_FragColor = vec4(uColor * (0.65 + n2 * 0.5), mask * uOpacity);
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
    if (t < 0.14) c.set("#9ec2ff"); // O/B blue-white
    else if (t < 0.38) c.set("#dce8ff"); // A/F white
    else if (t < 0.68) c.set("#f2f4fa"); // neutral
    else if (t < 0.87) c.set("#ffdfb0"); // G/K warm
    else c.set("#ffa870"); // M cool orange

    const mag = Math.pow(rand(), 3.2);
    const lum = brightMin + mag * (brightMax - brightMin);
    col[i * 3] = c.r * lum;
    col[i * 3 + 1] = c.g * lum;
    col[i * 3 + 2] = c.b * lum;
    seeds[i] = rand() * 100.0;
    mags[i] = 0.42 + mag * 1.45;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  g.setAttribute("aMag", new THREE.BufferAttribute(mags, 1));
  return g;
}

const NEBULA_CLOUDS: Array<{
  pos: [number, number, number];
  scale: number;
  rot: [number, number, number];
  color: string;
  opacity: number;
  seed: number;
}> = [
  { pos: [-3800, 760, -5600], scale: 4400, rot: [0.25, 0.5, 0.2], color: "#1c3c7a", opacity: 0.14, seed: 1.7 },
  { pos: [4400, -920, -4200], scale: 5000, rot: [-0.18, -0.8, 0.4], color: "#162d5e", opacity: 0.12, seed: 4.3 },
  { pos: [1100, 1550, 5100], scale: 4000, rot: [0.42, 2.8, -0.3], color: "#274a7a", opacity: 0.11, seed: 7.9 },
  { pos: [-5100, -600, 3400], scale: 4600, rot: [-0.35, 1.9, 0.15], color: "#5c2e2a", opacity: 0.08, seed: 11.2 },
  { pos: [1900, -420, -7200], scale: 5600, rot: [0.12, 0.2, -0.5], color: "#704224", opacity: 0.09, seed: 15.6 },
  { pos: [-1650, -1200, -3400], scale: 3600, rot: [0.3, -0.4, 0.1], color: "#1d4a66", opacity: 0.1, seed: 19.4 },
];

export default function DeepSpaceEnv() {
  const camera = useThree((s) => s.camera);
  const mode = useNavSelector((n) => n.mode);
  const domeRef = useRef<THREE.Mesh>(null);

  const domeMat = useMemo(() => makeSpaceDomeMaterial(), []);
  const nearMat = useMemo(() => makeStarfieldMaterial(2.1, 0.62), []);
  const midMat = useMemo(() => makeStarfieldMaterial(3.4, 0.85), []);
  const farMat = useMemo(() => makeStarfieldMaterial(5.2, 0.94), []);

  const nearDust = useMemo(() => buildParallaxLayer(1400, 260, 2100, 41201, 0.22, 0.72, 0.88), []);
  const midStars = useMemo(() => buildParallaxLayer(4200, 2100, 5600, 77319, 0.28, 0.95, 0.92), []);
  const farStars = useMemo(() => buildParallaxLayer(7000, 5600, 11200, 19843, 0.32, 1.05, 1.0), []);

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
      nearDust.dispose();
      midStars.dispose();
      farStars.dispose();
      cloudMats.forEach((m) => m.dispose());
    },
    [domeMat, nearMat, midMat, farMat, nearDust, midStars, farStars, cloudMats],
  );

  useFrame(({ clock, viewport }) => {
    const t = clock.getElapsedTime();
    if (domeRef.current) {
      domeRef.current.position.copy(camera.position);
      const s = Math.max(12000, nav.cur.logd > 7 ? 36000 : 14500);
      domeRef.current.scale.setScalar(s);
    }
    domeMat.uniforms.uTime.value = t;
    domeMat.uniforms.uGalIntensity.value = nav.mode === "stars" ? 1.15 : nav.mode === "galaxy" ? 0.52 : 0.78;
    for (const m of [nearMat, midMat, farMat]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uPixelRatio.value = viewport.dpr;
    }
  });

  const showParallaxLayers = mode === "stars" || mode === "earth";

  return (
    <group>
      <mesh ref={domeRef} material={domeMat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[1, 48, 32]} />
      </mesh>

      {showParallaxLayers && (
        <group>
          <points geometry={nearDust} material={nearMat} frustumCulled={false} />
          <points geometry={midStars} material={midMat} frustumCulled={false} />
          <points geometry={farStars} material={farMat} frustumCulled={false} />

          {mode === "stars" &&
            NEBULA_CLOUDS.map((c, idx) => (
              <mesh
                key={c.seed}
                position={c.pos}
                rotation={c.rot}
                scale={[c.scale, c.scale * 0.68, 1]}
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
