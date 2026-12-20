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

        // Deep cosmic navy-black base (never flat pure black, never white)
        vec3 base = mix(vec3(0.008, 0.013, 0.028), vec3(0.004, 0.006, 0.015), abs(g.y));

        // Galactic band mask along galactic equator
        float band = exp(-abs(g.y) * 5.2);
        float broad = exp(-abs(g.y) * 2.1);

        float n1 = fbm(g * 3.4 + vec3(2.1, -0.8, 4.7));
        float n2 = fbm(g * 7.5 + vec3(-3.4, 1.2, 0.9) + n1 * 0.65);
        float dust = fbm(g * 10.2 + vec3(5.3, 2.7, -1.9));

        // Subtle galactic core bulge direction
        float core = pow(max(0.0, dot(g, normalize(vec3(-0.18, 0.02, 0.98)))), 5.0);

        // Cool blue/indigo nebula arms + very subtle warm core dust
        vec3 coldNeb = vec3(0.036, 0.062, 0.135);
        vec3 cyanWisp = vec3(0.03, 0.075, 0.12);
        vec3 warmCore = vec3(0.11, 0.072, 0.045);

        vec3 mw = coldNeb * band * smoothstep(0.28, 0.82, n1) * 0.85;
        mw += cyanWisp * broad * smoothstep(0.45, 0.88, n2) * 0.55;
        mw += warmCore * core * band * (0.45 + n1 * 0.65) * 0.62;

        // Interstellar dark dust lanes carving realistic structure inside the Milky Way
        float lane = smoothstep(0.36, 0.72, dust) * exp(-abs(g.y + (n1 - 0.5) * 0.16) * 11.5);
        mw *= (1.0 - lane * 0.62);

        // Very faint distant deep-space nebula wisps off the plane
        float offNeb = smoothstep(0.56, 0.92, fbm(d * 2.4 + vec3(7.2, -3.1, 1.4)));
        vec3 faintIndigo = vec3(0.018, 0.026, 0.058) * offNeb * 0.55;

        vec3 col = base + (mw + faintIndigo) * uGalIntensity;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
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
        float falloff = pow(max(0.0, 1.0 - r), 2.4);
        float n = fbm(vec3(c * 2.6 + vec2(uSeed, -uSeed * 0.6), uSeed * 0.17));
        float n2 = fbm(vec3(c * 5.2 - vec2(uSeed * 0.4, uSeed), 1.3));
        float mask = smoothstep(0.28, 0.88, n * 0.68 + n2 * 0.32) * falloff;
        gl_FragColor = vec4(uColor * (0.75 + n2 * 0.55), mask * uOpacity);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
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
    else if (t < 0.38) c.set("#d8e6ff"); // A/F white
    else if (t < 0.66) c.set("#f2f4ff"); // neutral
    else if (t < 0.86) c.set("#ffe4b8"); // G/K warm
    else c.set("#ffb884"); // M cool orange

    const lum = brightMin + Math.pow(rand(), 2.2) * (brightMax - brightMin);
    col[i * 3] = c.r * lum;
    col[i * 3 + 1] = c.g * lum;
    col[i * 3 + 2] = c.b * lum;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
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
  { pos: [-3800, 760, -5600], scale: 4200, rot: [0.25, 0.5, 0.2], color: "#1d428f", opacity: 0.18, seed: 1.7 },
  { pos: [4400, -920, -4200], scale: 4800, rot: [-0.18, -0.8, 0.4], color: "#1e3775", opacity: 0.16, seed: 4.3 },
  { pos: [1100, 1550, 5100], scale: 3900, rot: [0.42, 2.8, -0.3], color: "#2b5796", opacity: 0.14, seed: 7.9 },
  { pos: [-5100, -600, 3400], scale: 4500, rot: [-0.35, 1.9, 0.15], color: "#543578", opacity: 0.12, seed: 11.2 },
  { pos: [1900, -420, -7200], scale: 5400, rot: [0.12, 0.2, -0.5], color: "#78412a", opacity: 0.1, seed: 15.6 },
  { pos: [-1650, -1200, -3400], scale: 3400, rot: [0.3, -0.4, 0.1], color: "#245d7a", opacity: 0.13, seed: 19.4 },
];

export default function DeepSpaceEnv() {
  const camera = useThree((s) => s.camera);
  const mode = useNavSelector((n) => n.mode);
  const domeRef = useRef<THREE.Mesh>(null);

  const domeMat = useMemo(() => makeSpaceDomeMaterial(), []);

  // 3 vast parallax layers spanning real deep space (never cramped near the focused star)
  const nearDust = useMemo(() => buildParallaxLayer(1100, 260, 2100, 41201, 0.18, 0.56, 0.88), []);
  const midStars = useMemo(() => buildParallaxLayer(3200, 2100, 5600, 77319, 0.26, 0.82, 0.92), []);
  const farStars = useMemo(() => buildParallaxLayer(5000, 5600, 10800, 19843, 0.32, 0.95, 1.0), []);

  const cloudMats = useMemo(
    () => NEBULA_CLOUDS.map((c) => makeNebulaCloudMaterial(c.color, c.opacity, c.seed)),
    [],
  );

  useEffect(
    () => () => {
      domeMat.dispose();
      nearDust.dispose();
      midStars.dispose();
      farStars.dispose();
      cloudMats.forEach((m) => m.dispose());
    },
    [domeMat, nearDust, midStars, farStars, cloudMats],
  );

  useFrame(({ clock }) => {
    if (domeRef.current) {
      domeRef.current.position.copy(camera.position);
      // Scale dome safely within far clipping plane across all modes
      const s = Math.max(12000, nav.cur.logd > 7 ? 36000 : 14500);
      domeRef.current.scale.setScalar(s);
    }
    domeMat.uniforms.uTime.value = clock.getElapsedTime();
    domeMat.uniforms.uGalIntensity.value = nav.mode === "stars" ? 1.18 : nav.mode === "galaxy" ? 0.55 : 0.78;
  });

  const showParallaxLayers = mode === "stars";

  return (
    <group>
      <mesh ref={domeRef} material={domeMat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[1, 40, 28]} />
      </mesh>

      {showParallaxLayers && (
        <group>
          <points geometry={nearDust} frustumCulled={false}>
            <pointsMaterial
              size={2.2}
              vertexColors
              transparent
              opacity={0.44}
              sizeAttenuation
              depthWrite={false}
            />
          </points>
          <points geometry={midStars} frustumCulled={false}>
            <pointsMaterial
              size={6.4}
              vertexColors
              transparent
              opacity={0.72}
              sizeAttenuation
              depthWrite={false}
            />
          </points>
          <points geometry={farStars} frustumCulled={false}>
            <pointsMaterial
              size={14.0}
              vertexColors
              transparent
              opacity={0.82}
              sizeAttenuation
              depthWrite={false}
            />
          </points>

          {NEBULA_CLOUDS.map((c, idx) => (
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
