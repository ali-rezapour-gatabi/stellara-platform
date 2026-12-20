"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PLANETS, daysSince, orbitR, planetPos, type PlanetData } from "./data";
import { hover, nav, pick } from "./nav";
import { useNavSelector } from "./useNav";
import { bandTexture, glowTexture, makeLitMaterial, makeSunMaterial, radialRing, ringTexture } from "./materials";
import { useOptionalTexture } from "./useOptionalTexture";
import { Label, noRay } from "./ui3d";

const ZERO = new THREE.Vector3();

function OrbitLine({ r }: { r: number }) {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 192; i++) {
      const a = (i / 192) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [r]);
  return (
    <lineLoop geometry={geo}>
      <lineBasicMaterial color="#6f86c9" transparent opacity={0.28} />
    </lineLoop>
  );
}

function Planet({ p, active }: { p: PlanetData; active: boolean }) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const tex = useOptionalTexture(`/textures/${p.tex}.jpg`);
  const ringImg = useOptionalTexture("/textures/saturn_ring.png");

  const fallback = useMemo(() => (p.bands ? bandTexture(p.bands) : null), [p.bands]);
  const mat = useMemo(() => makeLitMaterial({ lightPos: ZERO, ambient: 0.08 }), []);
  const ringMat = useMemo(
    () => (p.ring ? makeLitMaterial({ lightPos: ZERO, ambient: 0.25, twoSided: true, transparent: true }) : null),
    [p.ring],
  );
  const ringGeo = useMemo(() => (p.ring ? radialRing(p.size * 1.3, p.size * 2.4) : null), [p.ring, p.size]);
  const ringFallback = useMemo(() => (p.ring ? ringTexture() : null), [p.ring]);

  useEffect(() => {
    const t = tex ?? fallback;
    mat.uniforms.uMap.value = t;
    mat.uniforms.uHasMap.value = t ? 1 : 0;
    mat.uniforms.uColor.value.set(t ? "#ffffff" : p.color);
  }, [tex, fallback, mat, p.color]);

  useEffect(() => {
    if (!ringMat) return;
    const t = ringImg ?? ringFallback;
    ringMat.uniforms.uMap.value = t;
    ringMat.uniforms.uHasMap.value = t ? 1 : 0;
  }, [ringImg, ringFallback, ringMat]);

  useFrame(() => {
    if (nav.mode !== "solar" || !group.current || !body.current) return;
    planetPos(p, group.current.position, nav.simMs);
    body.current.rotation.y = ((daysSince(nav.simMs) * 24) / p.spinH) * Math.PI * 2;
  });

  return (
    <group ref={group}>
      <group rotation={[0, 0, p.tilt ?? 0]}>
        <mesh ref={body} material={mat} scale={p.size}>
          <sphereGeometry args={[1, 48, 48]} />
        </mesh>
        {ringGeo && ringMat && <mesh geometry={ringGeo} material={ringMat} raycast={noRay} />}
      </group>
      <mesh scale={Math.max(p.size * 1.7, 7)} onClick={pick(p.id)} {...hover}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {active && <Label text={p.name} dy={Math.max(p.size * 1.8, 7) + 2} />}
    </group>
  );
}

function Sun({ active }: { active: boolean }) {
  const mat = useMemo(() => makeSunMaterial(), []);
  const glow = useMemo(() => glowTexture(), []);
  useFrame((s) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime;
  });
  return (
    <group>
      <mesh material={mat} scale={18} onClick={pick("sun")} {...hover}>
        <sphereGeometry args={[1, 64, 64]} />
      </mesh>
      <sprite scale={[150, 150, 1]} raycast={noRay}>
        <spriteMaterial map={glow} color="#ffb060" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite scale={[420, 420, 1]} raycast={noRay}>
        <spriteMaterial map={glow} color="#ff8a40" transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      {active && <Label text="خورشید" dy={32} />}
    </group>
  );
}

export default function SolarLayer() {
  const root = useRef<THREE.Group>(null);
  const active = useNavSelector((n) => n.mode === "solar");

  const belt = useMemo(() => {
    const n = 2600;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = orbitR(2.2) + Math.random() * (orbitR(3.2) - orbitR(2.2));
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 3;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame(() => {
    if (root.current) root.current.visible = nav.mode === "solar";
  });

  return (
    <group ref={root}>
      <Sun active={active} />
      {PLANETS.map((p) => (
        <OrbitLine key={`o-${p.id}`} r={orbitR(p.a)} />
      ))}
      <points geometry={belt} raycast={noRay}>
        <pointsMaterial size={1.4} color="#8d8579" transparent opacity={0.7} sizeAttenuation depthWrite={false} />
      </points>
      {PLANETS.map((p) => (
        <Planet key={p.id} p={p} active={active} />
      ))}
    </group>
  );
}
