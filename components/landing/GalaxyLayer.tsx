"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GAL_R, GAL_SUN, GAL_UNIT } from "./data";
import { hover, nav, pick } from "./nav";
import { useNavSelector } from "./useNav";
import { glowTexture } from "./materials";
import { makeAccretionDiskMaterial, makeLensedHaloMaterial } from "./starShaders";
import { Label, noRay } from "./ui3d";

const GALAXY = {
  radius: 12,
  arms: 4,
  spin: 0.32,
  inner: "#ffe4b8",
  mid: "#c9d9f5",
  outer: "#6f9be8",
  dust: ["#d8b484", "#8aafe8", "#9e4d5a", "#6689cf"],
  darkDust: ["#0c0807", "#140d0a", "#080608"],
};

const vertexShader = /* glsl */ `
uniform float uTime; uniform float uSize; uniform float uPixelRatio;
uniform float uMaxSize; uniform float uUnit;
attribute float aScale; attribute float aRandom; attribute vec3 aColor;
varying vec3 vColor; varying float vFade;
void main() {
  vec3 p = position;
  float r = length(p.xz);
  float ang = atan(p.z, p.x) + uTime * 0.032 / (1.0 + r * 0.02);
  p.x = cos(ang) * r;
  p.z = sin(ang) * r;
  p.y += sin(uTime * 0.35 + aRandom * 40.0) * 0.012;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 0.001);
  float tw = 0.86 + 0.14 * sin(uTime * 1.2 + aRandom * 80.0);
  gl_PointSize = min(uSize * aScale * uPixelRatio * tw / dist, uMaxSize * uPixelRatio);
  vFade = smoothstep(0.4 * uUnit, 2.2 * uUnit, dist);
  vColor = aColor;
}`;

const fragmentShader = /* glsl */ `
uniform float uAlpha; uniform float uSoft;
varying vec3 vColor; varying float vFade;
void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = length(c);
  if (d > 0.5) discard;
  float a = pow(clamp(1.0 - d * 2.0, 0.0, 1.0), uSoft);
  gl_FragColor = vec4(vColor, a * uAlpha * vFade);
}`;

type Layer = {
  count: number; bulge: number; scatterK: number;
  sizeMin: number; sizeRange: number; sizePow: number; palette?: string[];
  armOffset?: number;
};

function build(o: Layer) {
  const { radius, arms, spin } = GALAXY;
  const pos = new Float32Array(o.count * 3);
  const col = new Float32Array(o.count * 3);
  const scale = new Float32Array(o.count);
  const rnd = new Float32Array(o.count);
  const cIn = new THREE.Color(GALAXY.inner);
  const cMid = new THREE.Color(GALAXY.mid);
  const cOut = new THREE.Color(GALAXY.outer);
  const white = new THREE.Color("#f4f6ff");
  const palette = o.palette?.map((c) => new THREE.Color(c));
  const tmp = new THREE.Color();
  const off = () => Math.pow(Math.random(), 2.8) * (Math.random() < 0.5 ? -1 : 1);

  for (let i = 0; i < o.count; i++) {
    const isBulge = Math.random() < o.bulge;
    let r: number;
    let angle: number;
    if (isBulge) {
      r = Math.pow(Math.random(), 2.1) * 2.9;
      angle = Math.random() * Math.PI * 2;
    } else {
      r = 0.85 + Math.pow(Math.random(), 1.28) * (radius - 0.85);
      angle = ((i % arms) / arms) * Math.PI * 2 + r * spin + (o.armOffset ?? 0);
    }
    const t = r / radius;
    const scatter = (isBulge ? 0.65 : 0.28 + t * 1.15) * o.scatterK;
    const diffuse = Math.random() < 0.16 ? 2.9 : 1;
    // Slight central galactic bar elongation inside the inner bulge
    const barScaleX = isBulge ? 1.38 : 1.0;
    const barScaleZ = isBulge ? 0.72 : 1.0;
    pos[i * 3] = (Math.cos(angle) * r + off() * scatter * diffuse) * barScaleX;
    pos[i * 3 + 1] = off() * scatter * (isBulge ? 0.78 : 0.26 * (1 - t * 0.45)) * diffuse;
    pos[i * 3 + 2] = (Math.sin(angle) * r + off() * scatter * diffuse) * barScaleZ;

    if (palette) tmp.copy(palette[Math.floor(Math.random() * palette.length)]);
    else if (isBulge) tmp.copy(cIn).lerp(white, Math.random() * 0.35);
    else if (t < 0.42) tmp.copy(cIn).lerp(cMid, t / 0.42);
    else tmp.copy(cMid).lerp(cOut, (t - 0.42) / 0.58);
    if (!palette) tmp.lerp(white, Math.random() * 0.24);
    col[i * 3] = tmp.r;
    col[i * 3 + 1] = tmp.g;
    col[i * 3 + 2] = tmp.b;
    scale[i] = (o.sizeMin + Math.pow(Math.random(), o.sizePow) * o.sizeRange) * (isBulge ? 0.58 : 1);
    rnd[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aScale", new THREE.BufferAttribute(scale, 1));
  g.setAttribute("aRandom", new THREE.BufferAttribute(rnd, 1));
  return g;
}

function mat(o: { size: number; alpha: number; soft: number; maxSize: number; dark?: boolean }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: o.size * GAL_UNIT * 1.5 },
      uPixelRatio: { value: 1 },
      uAlpha: { value: o.alpha },
      uSoft: { value: o.soft },
      uMaxSize: { value: o.maxSize },
      uUnit: { value: GAL_UNIT },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: o.dark ? THREE.NormalBlending : THREE.AdditiveBlending,
    toneMapped: true,
  });
}

export default function GalaxyLayer({ count, dustCount }: { count: number; dustCount: number }) {
  const root = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const active = useNavSelector((n) => n.mode === "galaxy");
  const glow = useMemo(() => glowTexture(), []);

  const L = useMemo(
    () => ({
      starsGeo: build({ count, bulge: 0.17, scatterK: 0.92, sizeMin: 0.36, sizeRange: 2.0, sizePow: 4.5 }),
      dustGeo: build({ count: dustCount, bulge: 0.1, scatterK: 1.9, sizeMin: 3.0, sizeRange: 5.5, sizePow: 1.6, palette: GALAXY.dust }),
      darkDustGeo: build({
        count: Math.round(dustCount * 0.6),
        bulge: 0.04,
        scatterK: 0.72,
        sizeMin: 2.8,
        sizeRange: 5.0,
        sizePow: 1.4,
        palette: GALAXY.darkDust,
        armOffset: -0.22,
      }),
      starsMat: mat({ size: 22, alpha: 0.56, soft: 2.8, maxSize: 38 }),
      dustMat: mat({ size: 145, alpha: 0.036, soft: 1.25, maxSize: 290 }),
      darkDustMat: mat({ size: 130, alpha: 0.14, soft: 1.5, maxSize: 260, dark: true }),
      diskMat: makeAccretionDiskMaterial(),
      haloMat: makeLensedHaloMaterial(),
    }),
    [count, dustCount],
  );
  useEffect(
    () => () => {
      L.starsGeo.dispose();
      L.dustGeo.dispose();
      L.darkDustGeo.dispose();
      L.starsMat.dispose();
      L.dustMat.dispose();
      L.darkDustMat.dispose();
      L.diskMat.dispose();
      L.haloMat.dispose();
    },
    [L],
  );

  useFrame((state) => {
    if (root.current) root.current.visible = nav.mode === "galaxy";
    if (nav.mode !== "galaxy") return;
    const t = state.clock.elapsedTime;
    for (const m of [L.starsMat, L.dustMat, L.darkDustMat]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uPixelRatio.value = state.viewport.dpr;
    }
    L.diskMat.uniforms.uTime.value = t;
    L.haloMat.uniforms.uTime.value = t;
    // Gently orient the gravitational Einstein lensing arch toward the camera
    if (haloRef.current) {
      haloRef.current.quaternion.copy(state.camera.quaternion);
    }
  });

  return (
    <group ref={root}>
      <group scale={GAL_UNIT}>
        <points geometry={L.dustGeo} material={L.dustMat} frustumCulled={false} raycast={noRay} />
        <points geometry={L.starsGeo} material={L.starsMat} frustumCulled={false} raycast={noRay} />
        <points geometry={L.darkDustGeo} material={L.darkDustMat} frustumCulled={false} renderOrder={1} raycast={noRay} />
      </group>

      {/* Sagittarius A* — Interstellar Gargantua-style relativistic lensed black hole */}
      <group>
        <mesh scale={148} renderOrder={2} raycast={noRay}>
          <sphereGeometry args={[1, 64, 48]} />
          <meshBasicMaterial color="#000000" />
        </mesh>
        <mesh rotation={[-Math.PI / 2 + 0.24, 0, 0.14]} material={L.diskMat} renderOrder={3} raycast={noRay}>
          <planeGeometry args={[1240, 1240]} />
        </mesh>
        <mesh ref={haloRef} material={L.haloMat} renderOrder={4} raycast={noRay}>
          <planeGeometry args={[920, 920]} />
        </mesh>
        <sprite scale={[GAL_R * 0.12, GAL_R * 0.12, 1]} raycast={noRay}>
          <spriteMaterial map={glow} color="#ffd99a" transparent opacity={0.34} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={true} />
        </sprite>
        <mesh scale={260} onClick={pick("sgr-a")} {...hover}>
          <sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {active && <Label text="مرکز کهکشان" sub="Sagittarius A*" dy={-440} tone="#ffd99a" />}
      </group>

      {/* Solar System marker — refined optical pinpoint + delicate dashed orbit marker ring */}
      <group position={GAL_SUN}>
        <mesh scale={22} raycast={noRay}>
          <sphereGeometry args={[1, 24, 18]} />
          <meshBasicMaterial color="#fff8e8" toneMapped={true} />
        </mesh>
        <mesh scale={118} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
          <ringGeometry args={[0.96, 1.0, 64]} />
          <meshBasicMaterial color="#ffe0a6" transparent opacity={0.38} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <sprite scale={[320, 320, 1]} raycast={noRay}>
          <spriteMaterial map={glow} color="#fff1d2" transparent opacity={0.74} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={true} />
        </sprite>
        <mesh scale={170} onClick={pick("milkyway-sun")} {...hover}>
          <sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {active && <Label text="ما اینجاییم" sub="منظومه‌ی شمسی" dy={-330} tone="#ffd9a0" />}
      </group>
    </group>
  );
}
