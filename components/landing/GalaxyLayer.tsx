"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GAL_R, GAL_SUN, GAL_UNIT } from "./data";
import { hover, nav, pick } from "./nav";
import { useNavSelector } from "./useNav";
import { glowTexture } from "./materials";
import { makeAccretionDiskMaterial } from "./starShaders";
import { Label, noRay } from "./ui3d";

const GALAXY = {
  radius: 12,
  arms: 4,
  spin: 0.3,
  inner: "#ffcf8a",
  mid: "#ff9bb5",
  outer: "#5d86ff",
  dust: ["#7a5cff", "#ff7ab0", "#ffb86b", "#4b7bff"],
};

const vertexShader = /* glsl */ `
uniform float uTime; uniform float uSize; uniform float uPixelRatio;
uniform float uMaxSize; uniform float uUnit;
attribute float aScale; attribute float aRandom; attribute vec3 aColor;
varying vec3 vColor; varying float vFade;
void main() {
  vec3 p = position;
  float r = length(p.xz);
  float ang = atan(p.z, p.x) + uTime * 0.04 / (1.0 + r * 0.02);
  p.x = cos(ang) * r;
  p.z = sin(ang) * r;
  p.y += sin(uTime * 0.4 + aRandom * 40.0) * 0.015;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 0.001);
  float tw = 0.8 + 0.2 * sin(uTime * 1.3 + aRandom * 80.0);
  gl_PointSize = min(uSize * aScale * uPixelRatio * tw / dist, uMaxSize * uPixelRatio);
  vFade = smoothstep(0.4 * uUnit, 2.2 * uUnit, dist);
  vColor = aColor;
}`;

const fragmentShader = /* glsl */ `
uniform float uAlpha; uniform float uSoft;
varying vec3 vColor; varying float vFade;
void main() {
  float d = length(gl_PointCoord - vec2(0.5));
  float a = pow(clamp(1.0 - d * 2.0, 0.0, 1.0), uSoft);
  gl_FragColor = vec4(vColor, a * uAlpha * vFade);
}`;

type Layer = {
  count: number; bulge: number; scatterK: number;
  sizeMin: number; sizeRange: number; sizePow: number; palette?: string[];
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
  const white = new THREE.Color("#ffffff");
  const palette = o.palette?.map((c) => new THREE.Color(c));
  const tmp = new THREE.Color();
  const off = () => Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? -1 : 1);

  for (let i = 0; i < o.count; i++) {
    const isBulge = Math.random() < o.bulge;
    let r: number;
    let angle: number;
    if (isBulge) {
      r = Math.pow(Math.random(), 2.0) * 2.8;
      angle = Math.random() * Math.PI * 2;
    } else {
      r = 0.9 + Math.pow(Math.random(), 1.3) * (radius - 0.9);
      angle = ((i % arms) / arms) * Math.PI * 2 + r * spin;
    }
    const t = r / radius;
    const scatter = (isBulge ? 0.6 : 0.3 + t * 1.1) * o.scatterK;
    const diffuse = Math.random() < 0.18 ? 3 : 1;
    pos[i * 3] = Math.cos(angle) * r + off() * scatter * diffuse;
    pos[i * 3 + 1] = off() * scatter * (isBulge ? 0.9 : 0.35 * (1 - t * 0.5)) * diffuse;
    pos[i * 3 + 2] = Math.sin(angle) * r + off() * scatter * diffuse;

    if (palette) tmp.copy(palette[Math.floor(Math.random() * palette.length)]);
    else if (isBulge) tmp.copy(cIn).lerp(white, 0.35);
    else if (t < 0.5) tmp.copy(cIn).lerp(cMid, t * 2);
    else tmp.copy(cMid).lerp(cOut, (t - 0.5) * 2);
    if (!palette) tmp.lerp(white, Math.random() * 0.3);
    col[i * 3] = tmp.r;
    col[i * 3 + 1] = tmp.g;
    col[i * 3 + 2] = tmp.b;
    scale[i] = (o.sizeMin + Math.pow(Math.random(), o.sizePow) * o.sizeRange) * (isBulge ? 0.6 : 1);
    rnd[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aScale", new THREE.BufferAttribute(scale, 1));
  g.setAttribute("aRandom", new THREE.BufferAttribute(rnd, 1));
  return g;
}

function mat(o: { size: number; alpha: number; soft: number; maxSize: number }) {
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
    blending: THREE.AdditiveBlending,
  });
}

export default function GalaxyLayer({ count, dustCount }: { count: number; dustCount: number }) {
  const root = useRef<THREE.Group>(null);
  const active = useNavSelector((n) => n.mode === "galaxy");
  const glow = useMemo(() => glowTexture(), []);

  const L = useMemo(
    () => ({
      starsGeo: build({ count, bulge: 0.14, scatterK: 1, sizeMin: 0.45, sizeRange: 2.2, sizePow: 4 }),
      dustGeo: build({ count: dustCount, bulge: 0.08, scatterK: 2.2, sizeMin: 3.5, sizeRange: 6, sizePow: 1.5, palette: GALAXY.dust }),
      starsMat: mat({ size: 26, alpha: 0.6, soft: 2.4, maxSize: 48 }),
      dustMat: mat({ size: 150, alpha: 0.045, soft: 1.0, maxSize: 300 }),
      diskMat: makeAccretionDiskMaterial(),
    }),
    [count, dustCount],
  );
  useEffect(
    () => () => {
      L.starsGeo.dispose();
      L.dustGeo.dispose();
      L.starsMat.dispose();
      L.dustMat.dispose();
      L.diskMat.dispose();
    },
    [L],
  );

  useFrame((state) => {
    if (root.current) root.current.visible = nav.mode === "galaxy";
    if (nav.mode !== "galaxy") return;
    const t = state.clock.elapsedTime;
    for (const m of [L.starsMat, L.dustMat]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uPixelRatio.value = state.viewport.dpr;
    }
    L.diskMat.uniforms.uTime.value = t;
  });

  return (
    <group ref={root}>
      <group scale={GAL_UNIT}>
        <points geometry={L.dustGeo} material={L.dustMat} frustumCulled={false} raycast={noRay} />
        <points geometry={L.starsGeo} material={L.starsMat} frustumCulled={false} raycast={noRay} />
      </group>

      <group>
        <mesh scale={140} raycast={noRay}>
          <sphereGeometry args={[1, 48, 36]} />
          <meshBasicMaterial color="#020205" />
        </mesh>
        <mesh rotation={[-Math.PI / 2 + 0.28, 0, 0.18]} material={L.diskMat} raycast={noRay}>
          <planeGeometry args={[1120, 1120]} />
        </mesh>
        <mesh rotation={[0.22, 0.18, 0]} material={L.diskMat} raycast={noRay}>
          <planeGeometry args={[640, 640]} />
        </mesh>
        <sprite scale={[GAL_R * 0.14, GAL_R * 0.14, 1]} raycast={noRay}>
          <spriteMaterial map={glow} color="#ffcf8a" transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
        <mesh scale={260} onClick={pick("sgr-a")} {...hover}>
          <sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {active && <Label text="مرکز کهکشان" sub="Sagittarius A*" dy={-420} tone="#ffcf8a" />}
      </group>

      <group position={GAL_SUN}>
        <mesh scale={58} raycast={noRay}>
          <sphereGeometry args={[1, 24, 18]} />
          <meshBasicMaterial color="#fff1cc" />
        </mesh>
        <mesh scale={110} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
          <ringGeometry args={[0.92, 1.0, 48]} />
          <meshBasicMaterial color="#ffd99a" transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <sprite scale={[380, 380, 1]} raycast={noRay}>
          <spriteMaterial map={glow} color="#fff2d0" transparent opacity={0.62} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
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
