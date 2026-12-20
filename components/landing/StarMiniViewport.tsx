"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { CatalogStar } from "./catalog";
import { seededRandom } from "./materials";
import {
  createProminenceGeometry,
  getStarProfile,
  makeDebrisDiskMaterial,
  makeDiskRingGeo,
  makeProminenceMaterial,
  makeStellarCoronaMaterial,
  makeStellarPhotosphereMaterial,
  type StarCompanion,
  type StarProfile,
} from "./starShaders";

function CompanionOrb({ comp, radius }: { comp: StarCompanion; radius: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const shaderRef = useRef<THREE.ShaderMaterial | null>(null);

  const compMat = useMemo(() => {
    const base = new THREE.Color(comp.colorHex);
    const hot = base.clone().lerp(new THREE.Color("#ffffff"), 0.55);
    const limb = base.clone().multiplyScalar(0.55);
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBase: { value: base },
        uHot: { value: hot },
        uLimb: { value: limb },
      },
      vertexShader: /* glsl */ `
        varying vec3 vN;
        varying vec3 vWP;
        varying vec3 vObj;
        void main() {
          vObj = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWP = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uBase;
        uniform vec3 uHot;
        uniform vec3 uLimb;
        varying vec3 vN;
        varying vec3 vWP;
        varying vec3 vObj;
        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vWP);
          float mu = clamp(dot(N, V), 0.0, 1.0);
          float pulse = 0.85 + 0.15 * sin(uTime * 1.4 + vObj.y * 8.0);
          vec3 col = mix(uLimb, uBase, smoothstep(0.0, 0.55, mu));
          col = mix(col, uHot, pow(mu, 2.2) * 0.65) * pulse * 1.25;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
  }, [comp.colorHex]);

  useEffect(() => {
    shaderRef.current = compMat;
    return () => {
      shaderRef.current = null;
      compMat.dispose();
    };
  }, [compMat]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value = t;
    }
    if (groupRef.current) {
      const a = comp.phase + t * comp.speed;
      const dist = radius * comp.orbitRatio;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      const y = Math.sin(a) * Math.sin(comp.inclination) * dist * 0.55;
      groupRef.current.position.set(x, y, z);
    }
  });

  const cRad = Math.max(0.08, radius * comp.sizeRatio * 0.62);

  return (
    <group ref={groupRef}>
      <mesh material={compMat}>
        <sphereGeometry args={[cRad, 32, 32]} />
      </mesh>
      <mesh>
        <sphereGeometry args={[cRad * (comp.isWhiteDwarf ? 2.1 : 1.55), 24, 24]} />
        <meshBasicMaterial
          color={comp.colorHex}
          transparent
          opacity={comp.isWhiteDwarf ? 0.28 : 0.16}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.BackSide}
        />
      </mesh>
    </group>
  );
}

function BackdropField({ seed }: { seed: number }) {
  const geo = useMemo(() => {
    const rand = seededRandom(seed ^ 0x9e3779b9);
    const count = 260;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const u = rand();
      const v = rand();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const r = 16 + rand() * 14;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = rand();
      if (tint < 0.22) c.set("#9ec5ff");
      else if (tint < 0.36) c.set("#ffd8a8");
      else c.set("#dbe6ff");
      c.multiplyScalar(0.35 + rand() * 0.55);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, [seed]);

  useEffect(() => () => geo.dispose(), [geo]);

  return (
    <points geometry={geo}>
      <pointsMaterial size={0.12} vertexColors transparent opacity={0.78} sizeAttenuation depthWrite={false} />
    </points>
  );
}

function StarModel({ profile }: { profile: StarProfile }) {
  const bodyRef = useRef<THREE.Mesh>(null);
  const diskRef = useRef<THREE.Mesh>(null);
  const matsRef = useRef<{
    photo: THREE.ShaderMaterial | null;
    corona: THREE.ShaderMaterial | null;
    prom: THREE.ShaderMaterial | null;
    disk: THREE.ShaderMaterial | null;
  }>({ photo: null, corona: null, prom: null, disk: null });

  const assets = useMemo(() => {
    const photoMat = makeStellarPhotosphereMaterial(profile);
    const coronaMat = makeStellarCoronaMaterial(profile);
    const promMat = makeProminenceMaterial(profile.prominenceColor, profile.seed);
    const promGeos = createProminenceGeometry(profile.prominenceCount, profile.prominenceHeight, profile.seed);
    const diskMat = profile.disk ? makeDebrisDiskMaterial(profile.disk, profile.seed) : null;
    const diskGeo = profile.disk ? makeDiskRingGeo(profile.disk.innerRatio, profile.disk.outerRatio, 96) : null;
    return { photoMat, coronaMat, promMat, promGeos, diskMat, diskGeo };
  }, [profile]);

  useEffect(() => {
    matsRef.current = {
      photo: assets.photoMat,
      corona: assets.coronaMat,
      prom: assets.promMat,
      disk: assets.diskMat,
    };
    return () => {
      matsRef.current = { photo: null, corona: null, prom: null, disk: null };
      assets.photoMat.dispose();
      assets.coronaMat.dispose();
      assets.promMat.dispose();
      assets.promGeos.forEach((g) => g.dispose());
      assets.diskMat?.dispose();
      assets.diskGeo?.dispose();
    };
  }, [assets]);

  useFrame(({ clock }, dt) => {
    const t = clock.getElapsedTime();
    const m = matsRef.current;
    if (m.photo) m.photo.uniforms.uTime.value = t;
    if (m.corona) m.corona.uniforms.uTime.value = t;
    if (m.prom) m.prom.uniforms.uTime.value = t;
    if (m.disk) m.disk.uniforms.uTime.value = t;
    if (bodyRef.current) {
      bodyRef.current.rotation.y += dt * profile.rotationSpeed * 0.45;
    }
    if (diskRef.current) {
      diskRef.current.rotation.y += dt * 0.04;
    }
  });

  return (
    <group>
      <BackdropField seed={profile.seed} />
      <group scale={[1, profile.polarScale, 1]}>
        <mesh ref={bodyRef} material={assets.photoMat}>
          <sphereGeometry args={[1, 72, 72]} />
        </mesh>
        {assets.promGeos.map((g, idx) => (
          <mesh key={idx} geometry={g} material={assets.promMat} />
        ))}
        <mesh material={assets.coronaMat}>
          <sphereGeometry args={[profile.coronaScale, 48, 48]} />
        </mesh>
      </group>

      {profile.disk && assets.diskGeo && assets.diskMat && (
        <mesh
          ref={diskRef}
          geometry={assets.diskGeo}
          material={assets.diskMat}
          rotation={[profile.disk.tiltX, 0, profile.disk.tiltZ]}
        />
      )}

      {profile.companions.map((comp, idx) => (
        <CompanionOrb key={idx} comp={comp} radius={1} />
      ))}
    </group>
  );
}

export default function StarMiniViewport({ star }: { star: CatalogStar }) {
  const [lost, setLost] = useState(false);
  const profile = useMemo(() => getStarProfile(star), [star]);

  const initialDist = profile.disk ? 5.1 : profile.companions.length > 0 ? 4.4 : 3.35;

  return (
    <div className="ex-mini-vp">
      <div className="ex-mini-canvas-wrap">
        {lost ? (
          <div className="ex-mini-fallback">
            <span
              className="ex-mini-orb"
              style={{
                background: `radial-gradient(circle at 38% 36%, #fff 0%, ${star.color_hex} 46%, rgba(4,6,12,0.92) 78%)`,
                boxShadow: `0 0 60px ${star.color_hex}66`,
              }}
              aria-hidden="true"
            />
            <p>نمای سه‌بعدی در این مرورگر در دسترس نیست؛ بازسازی رنگی بر مبنای دمای سطح نمایش داده می‌شود.</p>
          </div>
        ) : (
          <Canvas
            dpr={[1, 1.75]}
            camera={{ position: [0, 0.75, initialDist], fov: 42, near: 0.1, far: 80 }}
            gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
            onCreated={({ gl }) => {
              const canvas = gl.domElement;
              const onLost = (e: Event) => {
                e.preventDefault();
                setLost(true);
              };
              canvas.addEventListener("webglcontextlost", onLost, false);
            }}
          >
            <color attach="background" args={["#040711"]} />
            <StarModel key={star.id} profile={profile} />
            <OrbitControls
              enablePan={false}
              enableDamping
              dampingFactor={0.07}
              autoRotate
              autoRotateSpeed={0.35}
              minDistance={2.1}
              maxDistance={7.5}
            />
          </Canvas>
        )}
      </div>
      <div className="ex-mini-caption">
        <strong>بازسازی علمی سه‌بعدی (نه تصویر مستقیم سطح ستاره)</strong>
        <span>
          رنگ جسم سیاه، گرانول‌بندی، تاریکی لبه، لکه‌های سطحی و تاج
          {profile.companions.length > 0 ? " به‌همراه همدم دوتایی شناخته‌شده" : ""}
          {profile.disk ? " و دیسک پیراستاره‌ای مستند" : ""} با شیدر روی GPU بازآفرینی شده‌اند. برای چرخاندن بکشید و برای زوم اسکرول کنید.
        </span>
      </div>
    </div>
  );
}
