"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { OBJECT_MAP, STARS, fa, starRadius, type StarData } from "./data";
import { hover, nav, pick } from "./nav";
import { useNavSelector } from "./useNav";
import { glowTexture, spikeTexture } from "./materials";
import { Label, noRay } from "./ui3d";

function StarMark({ s, active, selected }: { s: StarData; active: boolean; selected: boolean }) {
  const glow = useMemo(() => glowTexture(), []);
  const spikes = useMemo(() => spikeTexture(), []);
  const color = useMemo(() => new THREE.Color(s.color).multiplyScalar(1.5), [s.color]);
  const k = selected ? 1.35 : 1;
  return (
    <group position={s.vec}>
      <sprite scale={[s.size * 7 * k, s.size * 7 * k, 1]} raycast={noRay}>
        <spriteMaterial map={glow} color={color} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite scale={[s.size * 16 * k, s.size * 16 * k, 1]} raycast={noRay}>
        <spriteMaterial map={spikes} color={color} transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <mesh scale={6} onClick={pick(s.id)} {...hover}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {active && <Label text={s.name} dy={-(s.size * 3.2 + 5)} tone={s.color} />}
    </group>
  );
}

function Ring({ ly }: { ly: number }) {
  const r = starRadius(ly);
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 192; i++) {
      const a = (i / 192) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [r]);
  return (
    <group>
      <lineLoop geometry={geo}>
        <lineBasicMaterial color="#7e93d0" transparent opacity={0.22} />
      </lineLoop>
      <group position={[r, 0, 0]}>
        <Label text={`${fa(ly, 0)} سال نوری`} dy={6} />
      </group>
    </group>
  );
}

export default function StarsLayer() {
  const root = useRef<THREE.Group>(null);
  const active = useNavSelector((n) => n.mode === "stars");
  const selected = useNavSelector((n) => n.selected);
  const glow = useMemo(() => glowTexture(), []);

  const dust = useMemo(() => {
    const n = 3500;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = 25 + Math.sqrt(Math.random()) * 320;
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      pos[i * 3] = Math.cos(a) * s * r;
      pos[i * 3 + 1] = u * r * 0.8;
      pos[i * 3 + 2] = Math.sin(a) * s * r;
      c.setHSL(0.58 + Math.random() * 0.1, 0.5, 0.65 + Math.random() * 0.3);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, []);

  // خط از خورشید تا ستاره‌ی انتخاب‌شده
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: "#ffd9a0", transparent: true, opacity: 0.55 }));
    l.frustumCulled = false;
    return l;
  }, []);
  useEffect(
    () => () => {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    },
    [line],
  );

  useFrame(() => {
    if (root.current) root.current.visible = nav.mode === "stars";
    const o = nav.selected ? OBJECT_MAP[nav.selected] : null;
    const show = !!o && o.layer === "stars" && nav.mode === "stars";
    line.visible = show;
    if (show && o) {
      const a = line.geometry.attributes.position as THREE.BufferAttribute;
      const v = new THREE.Vector3();
      o.pos(v, nav.simMs);
      a.setXYZ(0, 0, 0, 0);
      a.setXYZ(1, v.x, v.y, v.z);
      a.needsUpdate = true;
    }
  });

  return (
    <group ref={root}>
      <points geometry={dust} raycast={noRay}>
        <pointsMaterial size={3} map={glow} vertexColors transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
      </points>

      {[10, 100, 1000, 3000].map((ly) => (
        <Ring key={ly} ly={ly} />
      ))}

      {/* خورشید، مرکز نقشه */}
      <sprite scale={[26, 26, 1]} raycast={noRay}>
        <spriteMaterial map={glow} color="#ffb060" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      {active && <Label text="خورشید (ما اینجاییم)" dy={-14} tone="#ffd9a0" />}

      {STARS.map((s) => (
        <StarMark key={s.id} s={s} active={active} selected={selected === s.id} />
      ))}

      <primitive object={line} />
    </group>
  );
}
