"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Bloom, EffectComposer, Noise, ToneMapping } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import type { CatalogStar } from "./catalog";
import { GLSL_NOISE, seededRandom } from "./materials";
import { useOptionalTexture } from "./useOptionalTexture";
import {
  createProminenceGeometry,
  getStarProfile,
  makeChromosphereRimMaterial,
  makeDebrisDiskMaterial,
  makeDiskRingGeo,
  makeOuterCoronaVeilMaterial,
  makeProminenceMaterial,
  makeStellarCoronaMaterial,
  makeStellarPhotosphereMaterial,
  type StarCompanion,
  type StarProfile,
} from "./starShaders";

function MiniSpaceDome({ accentHex }: { accentHex: string }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uAccent: { value: new THREE.Color(accentHex) },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uAccent;
          varying vec3 vDir;
          ${GLSL_NOISE}
          void main() {
            vec3 d = normalize(vDir);
            vec3 base = mix(vec3(0.009, 0.014, 0.032), vec3(0.004, 0.007, 0.018), abs(d.y));
            float band = exp(-abs(d.y * 0.85 + d.x * 0.45) * 4.2);
            float n = fbm(d * 3.6 + vec3(1.8, -0.7, 3.2));
            vec3 neb = mix(vec3(0.025, 0.048, 0.11), uAccent * 0.09, 0.35) * band * smoothstep(0.3, 0.85, n);
            gl_FragColor = vec4(base + neb, 1.0);
          }`,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [accentHex],
  );

  useEffect(() => () => mat.dispose(), [mat]);

  return (
    <mesh material={mat} scale={42}>
      <sphereGeometry args={[1, 32, 24]} />
    </mesh>
  );
}

function CompanionOrb({ comp, radius }: { comp: StarCompanion; radius: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const shaderRef = useRef<THREE.ShaderMaterial | null>(null);

  const compMat = useMemo(() => {
    const base = new THREE.Color(comp.colorHex);
    const hot = base.clone().lerp(new THREE.Color("#e8f2ff"), 0.45);
    const limb = base.clone().multiplyScalar(0.45);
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
          float pulse = 0.88 + 0.12 * sin(uTime * 1.4 + vObj.y * 8.0);
          vec3 col = mix(uLimb, uBase, smoothstep(0.0, 0.55, mu));
          col = mix(col, uHot, pow(mu, 2.2) * 0.55) * pulse * 0.98;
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
        <sphereGeometry args={[cRad * (comp.isWhiteDwarf ? 1.95 : 1.48), 24, 24]} />
        <meshBasicMaterial
          color={comp.colorHex}
          transparent
          opacity={comp.isWhiteDwarf ? 0.22 : 0.13}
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
    const count = 420;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const u = rand();
      const v = rand();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const r = 12 + rand() * 22;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = rand();
      if (tint < 0.22) c.set("#9ec5ff");
      else if (tint < 0.42) c.set("#ffe2b6");
      else c.set("#dbe6ff");
      const lum = 0.28 + Math.pow(rand(), 1.9) * 0.62;
      c.multiplyScalar(lum);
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
      <pointsMaterial size={0.11} vertexColors transparent opacity={0.82} sizeAttenuation depthWrite={false} />
    </points>
  );
}

function StarModel({ profile, accentHex }: { profile: StarProfile; accentHex: string }) {
  const sdoTex = useOptionalTexture("/textures/sun.jpg", true);
  const bodyRef = useRef<THREE.Mesh>(null);
  const diskRef = useRef<THREE.Mesh>(null);
  const matsRef = useRef<{
    photo: THREE.ShaderMaterial | null;
    chromo: THREE.ShaderMaterial | null;
    corona: THREE.ShaderMaterial | null;
    veil: THREE.ShaderMaterial | null;
    prom: THREE.ShaderMaterial | null;
    disk: THREE.ShaderMaterial | null;
  }>({ photo: null, chromo: null, corona: null, veil: null, prom: null, disk: null });

  const assets = useMemo(() => {
    const photoMat = makeStellarPhotosphereMaterial(profile);
    const chromoMat = makeChromosphereRimMaterial(profile);
    const coronaMat = makeStellarCoronaMaterial(profile);
    const veilMat = makeOuterCoronaVeilMaterial(profile);
    const promMat = makeProminenceMaterial(profile.prominenceColor, profile.seed);
    const promGeos = createProminenceGeometry(profile.prominenceCount, profile.prominenceHeight, profile.seed);
    const diskMat = profile.disk ? makeDebrisDiskMaterial(profile.disk, profile.seed) : null;
    const diskGeo = profile.disk ? makeDiskRingGeo(profile.disk.innerRatio, profile.disk.outerRatio, 96) : null;
    return { photoMat, chromoMat, coronaMat, veilMat, promMat, promGeos, diskMat, diskGeo };
  }, [profile]);

  useEffect(() => {
    assets.photoMat.uniforms.uTex.value = sdoTex;
    assets.photoMat.uniforms.uHasTex.value = sdoTex ? 1 : 0;
  }, [assets.photoMat, sdoTex]);

  useEffect(() => {
    matsRef.current = {
      photo: assets.photoMat,
      chromo: assets.chromoMat,
      corona: assets.coronaMat,
      veil: assets.veilMat,
      prom: assets.promMat,
      disk: assets.diskMat,
    };
    return () => {
      matsRef.current = { photo: null, chromo: null, corona: null, veil: null, prom: null, disk: null };
      assets.photoMat.dispose();
      assets.chromoMat.dispose();
      assets.coronaMat.dispose();
      assets.veilMat.dispose();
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
    if (m.chromo) m.chromo.uniforms.uTime.value = t;
    if (m.corona) m.corona.uniforms.uTime.value = t;
    if (m.veil) m.veil.uniforms.uTime.value = t;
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
      <MiniSpaceDome accentHex={accentHex} />
      <BackdropField seed={profile.seed} />
      <mesh material={assets.veilMat} scale={2.8}>
        <sphereGeometry args={[1, 40, 28]} />
      </mesh>
      <group scale={[1, profile.polarScale, 1]}>
        <mesh ref={bodyRef} material={assets.photoMat}>
          <sphereGeometry args={[1, 80, 64]} />
        </mesh>
        <mesh material={assets.chromoMat} scale={1.022}>
          <sphereGeometry args={[1, 64, 48]} />
        </mesh>
        {assets.promGeos.map((g, idx) => (
          <mesh key={idx} geometry={g} material={assets.promMat} />
        ))}
        <mesh material={assets.coronaMat} scale={1.62}>
          <sphereGeometry args={[1, 48, 36]} />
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

  const initialDist = profile.disk ? 5.2 : profile.companions.length > 0 ? 4.5 : 3.5;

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
            camera={{ position: [0, 0.72, initialDist], fov: 42, near: 0.1, far: 100 }}
            gl={{
              antialias: true,
              alpha: false,
              powerPreference: "high-performance",
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 0.96,
              outputColorSpace: THREE.SRGBColorSpace,
            }}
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
            <StarModel key={star.id} profile={profile} accentHex={star.color_hex} />
            <OrbitControls
              enablePan={false}
              enableDamping
              dampingFactor={0.07}
              autoRotate
              autoRotateSpeed={0.32}
              minDistance={2.25}
              maxDistance={8.0}
            />
            <EffectComposer multisampling={0}>
              <Bloom intensity={0.32} luminanceThreshold={1.04} luminanceSmoothing={0.26} mipmapBlur radius={0.5} />
              <Noise opacity={0.016} blendFunction={BlendFunction.SOFT_LIGHT} />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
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
