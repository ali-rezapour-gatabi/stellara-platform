"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GUIDED_TOUR_BY_ID } from "./catalog";
import { OBJECT_MAP, PLANETS, daysSince, orbitR, planetOrbitPoints, planetPos, type PlanetData } from "./data";
import { hover, nav, pick } from "./nav";
import { useNavSelector } from "./useNav";
import {
  glowTexture,
  makeAtmosphereMaterial,
  makePlanetPBRMaterial,
  makeRingMaterial,
  makeSunMaterial,
  radialRing,
  ringTexture,
  seededRandom,
  uranusRingTexture,
} from "./materials";
import { useOptionalTexture } from "./useOptionalTexture";
import {
  createProminenceGeometry,
  getStarProfile,
  makeProminenceMaterial,
  makeStellarCoronaMaterial,
} from "./starShaders";
import { CATALOG_STAR_BY_ID } from "./catalog";
import { Label, noRay } from "./ui3d";

const ZERO = new THREE.Vector3(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

function OrbitLine({ p }: { p: PlanetData }) {
  const geo = useMemo(() => {
    const pts = planetOrbitPoints(p, 256);
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [p]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <lineLoop geometry={geo}>
      <lineBasicMaterial color="#7d95c9" transparent opacity={0.22} />
    </lineLoop>
  );
}

function Planet({ p, active, trueScale }: { p: PlanetData; active: boolean; trueScale: boolean }) {
  const group = useRef<THREE.Group>(null);
  const tiltGroup = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const cloudMesh = useRef<THREE.Mesh>(null);
  const axisVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const curRadius = useRef(p.size);

  const tex = useOptionalTexture(`/textures/${p.tex}.jpg`, true);
  const cloudTex = useOptionalTexture(
    p.cloudTex ? (p.id === "earth" ? `/textures/${p.cloudTex}.png` : `/textures/${p.cloudTex}.jpg`) : undefined,
    true,
  );
  const normalTex = useOptionalTexture(p.normalTex ? `/textures/${p.normalTex}.jpg` : undefined, false);
  const specTex = useOptionalTexture(p.specularTex ? `/textures/${p.specularTex}.jpg` : undefined, false);
  const ringImg = useOptionalTexture(p.ring?.tex, true);

  const mat = useMemo(
    () =>
      makePlanetPBRMaterial({
        lightPos: ZERO,
        isDir: false,
        roughness: p.roughness,
        ambient: 0.022,
        airless: p.airless,
        bumpStrength: p.bumpStrength,
        ringShadow: p.ring?.kind === "saturn",
        ringInner: p.ring?.innerRatio ?? 1.24,
        ringOuter: p.ring?.outerRatio ?? 2.33,
      }),
    [p.roughness, p.airless, p.bumpStrength, p.ring?.kind, p.ring?.innerRatio, p.ring?.outerRatio],
  );

  const atmoMat = useMemo(
    () =>
      p.atmo
        ? makeAtmosphereMaterial({
            sunPos: ZERO,
            isDir: false,
            color: p.atmo.color,
            sunsetColor: p.atmo.sunsetColor,
            intensity: p.atmo.intensity,
            mie: p.atmo.mie,
          })
        : null,
    [p.atmo],
  );

  const cloudMat = useMemo(() => {
    if (p.id !== "earth") return null;
    return new THREE.ShaderMaterial({
      uniforms: {
        uSunPos: { value: ZERO },
        uClouds: { value: null as THREE.Texture | null },
        uHasClouds: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vWN; varying vec3 vWP;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWP = wp.xyz;
          vWN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunPos; uniform sampler2D uClouds; uniform float uHasClouds;
        varying vec2 vUv; varying vec3 vWN; varying vec3 vWP;
        void main() {
          if (uHasClouds < 0.5) discard;
          float c = texture2D(uClouds, vUv).r;
          vec3 L = normalize(uSunPos - vWP);
          float ndl = max(dot(normalize(vWN), L), 0.0);
          gl_FragColor = vec4(vec3(0.95, 0.97, 1.0) * (0.04 + ndl * 1.25), smoothstep(0.08, 0.9, c) * 0.85);
        }`,
      transparent: true,
      depthWrite: false,
    });
  }, [p.id]);

  const ringMat = useMemo(() => (p.ring ? makeRingMaterial({ lightPos: ZERO, ambient: p.ring.kind === "uranus" ? 0.06 : 0.03 }) : null), [p.ring]);
  const ringGeo = useMemo(
    () => (p.ring ? radialRing(p.ring.innerRatio, p.ring.outerRatio, p.ring.kind === "saturn" ? 192 : 128) : null),
    [p.ring],
  );
  const ringFallback = useMemo(() => (p.ring ? (p.ring.kind === "uranus" ? uranusRingTexture() : ringTexture()) : null), [p.ring]);

  useEffect(() => {
    mat.uniforms.uMap.value = tex;
    mat.uniforms.uHasMap.value = tex ? 1 : 0;
    mat.uniforms.uColor.value.set(p.color);
    mat.uniforms.uNormalMap.value = normalTex;
    mat.uniforms.uHasNormal.value = normalTex ? 1 : 0;
    mat.uniforms.uSpecMap.value = specTex;
    mat.uniforms.uHasSpec.value = specTex ? 1 : 0;
    if (p.id === "earth" && cloudTex) {
      mat.uniforms.uCloudMap.value = cloudTex;
      mat.uniforms.uHasClouds.value = 1;
    } else {
      mat.uniforms.uHasClouds.value = 0;
    }
    if (p.atmo) {
      mat.uniforms.uAtmoTint.value.set(p.atmo.color);
      mat.uniforms.uAtmoAmt.value = p.atmo.intensity * 0.42;
    }
  }, [tex, normalTex, specTex, cloudTex, mat, p.color, p.id, p.atmo]);

  useEffect(() => {
    if (!cloudMat) return;
    cloudMat.uniforms.uClouds.value = cloudTex;
    cloudMat.uniforms.uHasClouds.value = cloudTex ? 1 : 0;
  }, [cloudTex, cloudMat]);

  useEffect(() => {
    if (!ringMat) return;
    const t = ringImg ?? ringFallback;
    ringMat.uniforms.uMap.value = t;
    ringMat.uniforms.uHasMap.value = t ? 1 : 0;
    if (p.ring?.kind === "saturn") {
      mat.uniforms.uRingMap.value = t;
    }
  }, [ringImg, ringFallback, ringMat, mat, p.ring?.kind]);

  useEffect(
    () => () => {
      mat.dispose();
      atmoMat?.dispose();
      cloudMat?.dispose();
      ringMat?.dispose();
      ringGeo?.dispose();
      ringFallback?.dispose();
    },
    [mat, atmoMat, cloudMat, ringMat, ringGeo, ringFallback],
  );

  useFrame((state, delta) => {
    if (nav.mode !== "solar" || !group.current || !body.current || !tiltGroup.current) return;
    planetPos(p, group.current.position, nav.simMs);

    // نسبت واقعی شعاع‌ها نسبت به زمین در حالت مقیاس نسبی واقعی
    const targetR = trueScale ? p.relRadius * 1.15 : p.size;
    curRadius.current = THREE.MathUtils.damp(curRadius.current, targetR, 4.5, Math.min(delta, 0.05));
    const r = curRadius.current;
    tiltGroup.current.scale.setScalar(r);

    const rot = ((daysSince(nav.simMs) * 24) / p.spinH) * Math.PI * 2;
    body.current.rotation.y = rot;
    if (cloudMesh.current) {
      const drift = state.clock.elapsedTime * 0.008;
      cloudMesh.current.rotation.y = rot + drift;
      mat.uniforms.uCloudRotOffset.value = -drift / (Math.PI * 2);
    }

    if (p.ring) {
      axisVec.copy(UP).applyQuaternion(tiltGroup.current.quaternion).normalize();
      if (ringMat) {
        ringMat.uniforms.uPlanetCenter.value.copy(group.current.position);
        ringMat.uniforms.uPlanetRadius.value = r * (1 - p.oblateness * 0.5);
      }
      if (p.ring.kind === "saturn") {
        mat.uniforms.uRingAxis.value.copy(axisVec);
        mat.uniforms.uPlanetCenter.value.copy(group.current.position);
        mat.uniforms.uPlanetRadius.value = r;
      }
    }
  });

  const polarScale = 1 - p.oblateness;

  return (
    <group ref={group}>
      {/* انحراف محور واقعی (Obliquity) و پخ‌شدگی قطبی (Oblateness) */}
      <group ref={tiltGroup} rotation={[0, 0, p.tilt]} scale={p.size}>
        <group scale={[1, polarScale, 1]}>
          <mesh ref={body} material={mat}>
            <sphereGeometry args={[1, 64, 64]} />
          </mesh>
          {cloudMat && (
            <mesh ref={cloudMesh} material={cloudMat} scale={1.014} raycast={noRay}>
              <sphereGeometry args={[1, 48, 48]} />
            </mesh>
          )}
          {atmoMat && p.atmo && (
            <mesh material={atmoMat} scale={p.atmo.scale} raycast={noRay}>
              <sphereGeometry args={[1, 48, 48]} />
            </mesh>
          )}
        </group>
        {ringGeo && ringMat && <mesh geometry={ringGeo} material={ringMat} raycast={noRay} />}
      </group>

      {/* محدوده‌ی کلیک نامرئی متناسب با اندازه‌ی سیاره */}
      <mesh scale={Math.max((trueScale ? p.relRadius * 1.15 : p.size) * 1.7, 6)} onClick={pick(p.id)} {...hover}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {active && <Label text={p.name} dy={Math.max((trueScale ? p.relRadius * 1.15 : p.size) * 1.8, 6.5) + 2} />}
    </group>
  );
}

function Sun({ active }: { active: boolean }) {
  const sunTex = useOptionalTexture("/textures/sun.jpg", true);
  const mat = useMemo(() => makeSunMaterial(), []);
  const glow = useMemo(() => glowTexture(), []);
  const glowMatRef = useRef<THREE.SpriteMaterial>(null);
  const haloMatRef = useRef<THREE.SpriteMaterial>(null);
  const promWrapRef = useRef<THREE.Group>(null);
  const profile = useMemo(() => getStarProfile(CATALOG_STAR_BY_ID.sun), []);
  const coronaMat = useMemo(() => makeStellarCoronaMaterial(profile), [profile]);
  const promGeos = useMemo(() => createProminenceGeometry(8, 0.34, profile.seed), [profile.seed]);
  const promMat = useMemo(() => makeProminenceMaterial(profile.prominenceColor, profile.seed), [profile]);

  useEffect(() => {
    mat.uniforms.uMap.value = sunTex;
    mat.uniforms.uHasMap.value = sunTex ? 1 : 0;
  }, [sunTex, mat]);

  useEffect(
    () => () => {
      mat.dispose();
      coronaMat.dispose();
      promGeos.forEach((g) => g.dispose());
      promMat.dispose();
    },
    [mat, coronaMat, promGeos, promMat],
  );

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    mat.uniforms.uTime.value = t;
    coronaMat.uniforms.uTime.value = t;
    promMat.uniforms.uTime.value = t;
    if (promWrapRef.current) promWrapRef.current.rotation.y = t * 0.04;
    const d = s.camera.position.length();
    const farFade = THREE.MathUtils.smoothstep(d, 48, 220);
    if (glowMatRef.current) glowMatRef.current.opacity = 0.22 + 0.54 * farFade;
    if (haloMatRef.current) haloMatRef.current.opacity = 0.06 + 0.1 * farFade;
  });

  return (
    <group>
      <group scale={19}>
        <mesh material={mat} onClick={pick("sun")} {...hover}>
          <sphereGeometry args={[1, 64, 64]} />
        </mesh>
        <group ref={promWrapRef}>
          {promGeos.map((g, i) => (
            <mesh key={i} geometry={g} material={promMat} raycast={noRay} />
          ))}
        </group>
        <mesh material={coronaMat} scale={1.34} raycast={noRay}>
          <sphereGeometry args={[1, 48, 36]} />
        </mesh>
      </group>
      <sprite scale={[92, 92, 1]} raycast={noRay}>
        <spriteMaterial
          ref={glowMatRef}
          map={glow}
          color="#fff2d8"
          transparent
          opacity={0.72}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      <sprite scale={[240, 240, 1]} raycast={noRay}>
        <spriteMaterial
          ref={haloMatRef}
          map={glow}
          color="#ffd09a"
          transparent
          opacity={0.14}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      {active && <Label text="خورشید" dy={30} />}
    </group>
  );
}

function TourPathSolar() {
  const activeTourId = useNavSelector((n) => n.activeTourId);
  const lastKeyRef = useRef<string>("");
  const lineObj = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const mat = new THREE.LineDashedMaterial({
      color: "#ffcf8a",
      dashSize: 10,
      gapSize: 6,
      transparent: true,
      opacity: 0.7,
    });
    return new THREE.Line(geo, mat);
  }, []);

  useEffect(
    () => () => {
      lineObj.geometry.dispose();
      (lineObj.material as THREE.Material).dispose();
    },
    [lineObj],
  );

  useFrame(() => {
    const tour = activeTourId ? GUIDED_TOUR_BY_ID[activeTourId] : null;
    if (!tour || nav.mode !== "solar" || tour.mode === "stars") {
      lineObj.visible = false;
      return;
    }
    const hourBucket = Math.floor(nav.simMs / 3600000);
    const key = `${activeTourId}:${hourBucket}`;
    if (key === lastKeyRef.current) {
      lineObj.visible = lineObj.geometry.attributes.position != null;
      return;
    }
    lastKeyRef.current = key;
    const pts: THREE.Vector3[] = [];
    for (const stopId of tour.stops) {
      const o = OBJECT_MAP[stopId];
      if (o && o.layer === "solar") {
        pts.push(o.pos(new THREE.Vector3(), nav.simMs));
      }
    }
    if (pts.length < 2) {
      lineObj.visible = false;
      return;
    }
    lineObj.geometry.dispose();
    lineObj.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    lineObj.computeLineDistances();
    lineObj.visible = true;
  });

  return <primitive object={lineObj} />;
}

export default function SolarLayer() {
  const root = useRef<THREE.Group>(null);
  const active = useNavSelector((n) => n.mode === "solar");
  const trueScale = useNavSelector((n) => n.trueScale);

  // کمربند اصلی سیارک‌ها (۲٫۲ تا ۳٫۲ AU) با مولد قطعی seededRandom
  const belt = useMemo(() => {
    const rand = seededRandom(42071);
    const n = 2800;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = orbitR(2.15) + rand() * (orbitR(3.25) - orbitR(2.15));
      const a = rand() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (rand() - 0.5) * 3.8;
      pos[i * 3 + 2] = Math.sin(a) * r;
      // رنگ طبیعی سیارک‌های نوع C (تیره کربنی) و S (سیلیکاتی خاکستری-قهوه‌ای)
      const lum = 0.38 + rand() * 0.28;
      c.setRGB(lum * 1.05, lum * 0.98, lum * 0.9);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, []);

  useEffect(() => () => belt.dispose(), [belt]);

  useFrame(() => {
    if (root.current) root.current.visible = nav.mode === "solar";
  });

  return (
    <group ref={root}>
      <Sun active={active} />
      {PLANETS.map((p) => (
        <OrbitLine key={`o-${p.id}`} p={p} />
      ))}
      <TourPathSolar />
      <points geometry={belt} raycast={noRay}>
        <pointsMaterial size={1.2} vertexColors transparent opacity={0.58} sizeAttenuation depthWrite={false} />
      </points>
      {PLANETS.map((p) => (
        <Planet key={p.id} p={p} active={active} trueScale={trueScale} />
      ))}
    </group>
  );
}
