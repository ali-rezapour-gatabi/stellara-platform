"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  PLANETS,
  planetOrbitPoints,
  planetPos,
  type PlanetData,
} from "./data";
import { hover, nav, pick } from "./nav";
import { useNavSelector } from "./useNav";
import {
  glowTexture,
  makeAtmosphereMaterial,
  makePlanetPBRMaterial,
  makeRingMaterial,
  radialRing,
  ringTexture,
  spikeTexture,
  uranusRingTexture,
} from "./materials";
import {
  createProminenceGeometry,
  makeChromosphereRimMaterial,
  makeOuterCoronaVeilMaterial,
  makeProminenceMaterial,
  makeStellarCoronaMaterial,
  makeStellarPhotosphereMaterial,
  type StarProfile,
} from "./starShaders";
import { useOptionalTexture } from "./useOptionalTexture";
import { Label, noRay } from "./ui3d";

const SUN_ORIGIN = new THREE.Vector3(0, 0, 0);
const SUN_RADIUS = 12;

const SUN_PROFILE: StarProfile = {
  coolColor: "#421804",
  baseColor: "#e69c35",
  hotColor: "#fff3c7",
  limbColor: "#a8440c",
  coronaColor: "#ffaa44",
  coronaOuterColor: "#7d2f0a",
  cellScale: 7.4,
  granuleContrast: 0.78,
  spotAmount: 0.36,
  spotScale: 3.2,
  faculaeAmount: 0.58,
  flowSpeed: 0.24,
  displaceAmp: 0.012,
  limbPower: 0.56,
  polarScale: 0.99,
  gravityDarkening: 0,
  coronaScale: 1.48,
  coronaIntensity: 0.85,
  prominenceCount: 7,
  prominenceColor: "#ff7c29",
  prominenceHeight: 0.32,
  rotationSpeed: 0.075,
  companions: [],
  seed: 77,
};

function SolarSun() {
  const bodyRef = useRef<THREE.Mesh>(null);
  const sdoTex = useOptionalTexture("/textures/sun.jpg", true);
  const glow = useMemo(() => glowTexture(), []);
  const spikes = useMemo(() => spikeTexture(), []);

  const photoMat = useMemo(() => makeStellarPhotosphereMaterial(SUN_PROFILE), []);
  const chromoMat = useMemo(() => makeChromosphereRimMaterial(SUN_PROFILE), []);
  const coronaMat = useMemo(() => makeStellarCoronaMaterial(SUN_PROFILE), []);
  const veilMat = useMemo(() => makeOuterCoronaVeilMaterial(SUN_PROFILE), []);
  const promGeos = useMemo(
    () =>
      createProminenceGeometry(
        SUN_PROFILE.prominenceCount,
        SUN_PROFILE.prominenceHeight,
        SUN_PROFILE.seed,
      ),
    [],
  );
  const promMat = useMemo(
    () => makeProminenceMaterial(SUN_PROFILE.prominenceColor, SUN_PROFILE.seed),
    [],
  );

  useEffect(() => {
    photoMat.uniforms.uTex.value = sdoTex;
    photoMat.uniforms.uHasTex.value = sdoTex ? 1 : 0;
  }, [photoMat, sdoTex]);

  useEffect(
    () => () => {
      photoMat.dispose();
      chromoMat.dispose();
      coronaMat.dispose();
      veilMat.dispose();
      promGeos.forEach((g) => g.dispose());
      promMat.dispose();
    },
    [photoMat, chromoMat, coronaMat, veilMat, promGeos, promMat],
  );

  useFrame((state, delta) => {
    if (nav.mode !== "solar") return;
    const t = state.clock.elapsedTime;
    photoMat.uniforms.uTime.value = t;
    chromoMat.uniforms.uTime.value = t;
    coronaMat.uniforms.uTime.value = t;
    veilMat.uniforms.uTime.value = t;
    promMat.uniforms.uTime.value = t;
    if (bodyRef.current) bodyRef.current.rotation.y += Math.min(delta, 0.05) * SUN_PROFILE.rotationSpeed;
  });

  return (
    <group>
      <group scale={SUN_RADIUS}>
        <mesh ref={bodyRef} material={photoMat} onClick={pick("sun")} {...hover}>
          <sphereGeometry args={[1, 80, 64]} />
        </mesh>
        <mesh material={chromoMat} scale={1.024} raycast={noRay}>
          <sphereGeometry args={[1, 56, 42]} />
        </mesh>
        {promGeos.map((g, idx) => (
          <mesh key={idx} geometry={g} material={promMat} raycast={noRay} />
        ))}
        <mesh material={coronaMat} scale={SUN_PROFILE.coronaScale} raycast={noRay}>
          <sphereGeometry args={[1, 40, 32]} />
        </mesh>
        <mesh material={veilMat} scale={2.5} raycast={noRay}>
          <sphereGeometry args={[1, 32, 24]} />
        </mesh>
      </group>

      <sprite scale={[SUN_RADIUS * 5.4, SUN_RADIUS * 5.4, 1]} raycast={noRay}>
        <spriteMaterial
          map={glow}
          color="#ffdca0"
          transparent
          opacity={0.44}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={true}
        />
      </sprite>
      <sprite scale={[SUN_RADIUS * 9.2, SUN_RADIUS * 9.2, 1]} raycast={noRay}>
        <spriteMaterial
          map={spikes}
          color="#ffe3b5"
          transparent
          opacity={0.14}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={true}
        />
      </sprite>
    </group>
  );
}

function SolarPlanet({ planet }: { planet: PlanetData }) {
  const grpRef = useRef<THREE.Group>(null);
  const tiltRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Mesh>(null);
  const cloudRef = useRef<THREE.Mesh>(null);
  const isSelected = useNavSelector((n) => n.selected === planet.id);
  const trueScale = useNavSelector((n) => n.trueScale);

  const mapTex = useOptionalTexture(`/textures/${planet.tex}.jpg`, true);
  const normalTex = useOptionalTexture(
    planet.normalTex ? `/textures/${planet.normalTex}.jpg` : undefined,
    false,
  );
  const specTex = useOptionalTexture(
    planet.specularTex ? `/textures/${planet.specularTex}.jpg` : undefined,
    false,
  );
  const cloudTex = useOptionalTexture(
    planet.cloudTex
      ? `/textures/${planet.cloudTex}.${planet.id === "earth" ? "png" : "jpg"}`
      : undefined,
    true,
  );
  const saturnRingTex = useOptionalTexture(
    planet.ring?.kind === "saturn" ? planet.ring.tex : undefined,
    true,
  );

  const fallbackRingTex = useMemo(() => {
    if (!planet.ring) return null;
    return planet.ring.kind === "uranus" ? uranusRingTexture() : ringTexture();
  }, [planet.ring]);

  const planetMat = useMemo(
    () =>
      makePlanetPBRMaterial({
        lightPos: SUN_ORIGIN,
        isDir: false,
        roughness: planet.roughness,
        ambient: 0.028,
        airless: planet.airless,
        bumpStrength: planet.bumpStrength ?? 0,
        ringShadow: !!planet.ring,
        ringInner: planet.ring?.innerRatio ?? 1.24,
        ringOuter: planet.ring?.outerRatio ?? 2.33,
      }),
    [planet],
  );

  const atmoMat = useMemo(
    () =>
      planet.atmo
        ? makeAtmosphereMaterial({
            sunPos: SUN_ORIGIN,
            isDir: false,
            color: planet.atmo.color,
            sunsetColor: planet.atmo.sunsetColor,
            intensity: planet.atmo.intensity,
            mie: planet.atmo.mie,
          })
        : null,
    [planet.atmo],
  );

  const cloudMat = useMemo(() => {
    if (!planet.cloudTex) return null;
    return new THREE.MeshStandardMaterial({
      transparent: true,
      opacity: planet.id === "earth" ? 0.72 : 0.42,
      roughness: 0.9,
      metalness: 0,
      depthWrite: false,
    });
  }, [planet.cloudTex, planet.id]);

  const ringGeo = useMemo(
    () =>
      planet.ring
        ? radialRing(planet.ring.innerRatio, planet.ring.outerRatio, 192)
        : null,
    [planet.ring],
  );

  const ringMat = useMemo(
    () =>
      planet.ring
        ? makeRingMaterial({
            lightPos: SUN_ORIGIN,
            ambient: 0.055,
          })
        : null,
    [planet.ring],
  );

  const orbitLine = useMemo(() => {
    const pts = planetOrbitPoints(planet, 256);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: "#a9c6e8",
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    return new THREE.LineLoop(geo, mat);
  }, [planet]);

  useEffect(() => {
    planetMat.uniforms.uMap.value = mapTex;
    planetMat.uniforms.uHasMap.value = mapTex ? 1 : 0;
    planetMat.uniforms.uColor.value.set(planet.color);
    planetMat.uniforms.uNormalMap.value = normalTex;
    planetMat.uniforms.uHasNormal.value = normalTex ? 1 : 0;
    planetMat.uniforms.uSpecMap.value = specTex;
    planetMat.uniforms.uHasSpec.value = specTex ? 1 : 0;
    planetMat.uniforms.uCloudMap.value = cloudTex;
    planetMat.uniforms.uHasClouds.value = cloudTex && planet.id === "earth" ? 1 : 0;
    if (planet.atmo) {
      planetMat.uniforms.uAtmoTint.value.set(planet.atmo.color);
      planetMat.uniforms.uAtmoAmt.value = planet.atmo.intensity * 0.34;
    }
    if (cloudMat && cloudTex) {
      cloudMat.map = cloudTex;
      cloudMat.needsUpdate = true;
    }
    if (ringMat) {
      const chosen = saturnRingTex ?? fallbackRingTex;
      ringMat.uniforms.uMap.value = chosen;
      ringMat.uniforms.uHasMap.value = chosen ? 1 : 0;
      planetMat.uniforms.uRingMap.value = chosen;
    }
  }, [
    mapTex,
    normalTex,
    specTex,
    cloudTex,
    saturnRingTex,
    fallbackRingTex,
    planet,
    planetMat,
    cloudMat,
    ringMat,
  ]);

  useEffect(() => {
    const mat = orbitLine.material as THREE.LineBasicMaterial;
    mat.color.set(isSelected ? planet.color : "#a9c6e8");
    mat.opacity = isSelected ? 0.88 : 0.34;
  }, [isSelected, orbitLine]);

  useEffect(
    () => () => {
      planetMat.dispose();
      atmoMat?.dispose();
      cloudMat?.dispose();
      ringGeo?.dispose();
      ringMat?.dispose();
      fallbackRingTex?.dispose();
      orbitLine.geometry.dispose();
      (orbitLine.material as THREE.Material).dispose();
    },
    [planetMat, atmoMat, cloudMat, ringGeo, ringMat, fallbackRingTex, orbitLine],
  );

  const radius = trueScale ? Math.max(planet.relRadius * 1.15, 0.55) : planet.size;
  const _axis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const _pos = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    if (nav.mode !== "solar" || !grpRef.current) return;
    planetPos(planet, _pos, nav.simMs);
    grpRef.current.position.copy(_pos);

    const spinRate = (24 / planet.spinH) * 0.16;
    if (bodyRef.current) {
      bodyRef.current.rotation.y += Math.min(delta, 0.05) * spinRate;
    }
    if (cloudRef.current) {
      cloudRef.current.rotation.y +=
        Math.min(delta, 0.05) * spinRate * (planet.cloudSpinFactor ?? 1.08);
      planetMat.uniforms.uCloudRotOffset.value =
        -((cloudRef.current.rotation.y - (bodyRef.current?.rotation.y ?? 0)) / (Math.PI * 2));
    }

    planetMat.uniforms.uPlanetCenter.value.copy(_pos);
    planetMat.uniforms.uPlanetRadius.value = radius;
    if (ringMat) {
      ringMat.uniforms.uPlanetCenter.value.copy(_pos);
      ringMat.uniforms.uPlanetRadius.value = radius;
    }
    if (tiltRef.current) {
      _axis.set(0, 1, 0).applyEuler(tiltRef.current.rotation).normalize();
      planetMat.uniforms.uRingAxis.value.copy(_axis);
    }
  });

  return (
    <>
      <primitive object={orbitLine} raycast={noRay} />
      <group ref={grpRef}>
        <group ref={tiltRef} rotation={[0, 0, planet.tilt]} scale={radius}>
          <mesh
            ref={bodyRef}
            material={planetMat}
            scale={[1, 1 - planet.oblateness, 1]}
            onClick={pick(planet.id)}
            {...hover}
          >
            <sphereGeometry args={[1, 72, 56]} />
          </mesh>

          {cloudMat && (
            <mesh
              ref={cloudRef}
              material={cloudMat}
              scale={[1.016, 1.016 * (1 - planet.oblateness), 1.016]}
              raycast={noRay}
            >
              <sphereGeometry args={[1, 56, 42]} />
            </mesh>
          )}

          {atmoMat && planet.atmo && (
            <mesh
              material={atmoMat}
              scale={[
                planet.atmo.scale,
                planet.atmo.scale * (1 - planet.oblateness),
                planet.atmo.scale,
              ]}
              raycast={noRay}
            >
              <sphereGeometry args={[1, 48, 36]} />
            </mesh>
          )}

          {ringGeo && ringMat && (
            <mesh geometry={ringGeo} material={ringMat} raycast={noRay} />
          )}
        </group>

        <Label
          text={planet.name}
          tone={planet.color}
          dy={radius * (1 - planet.oblateness) + (planet.ring ? radius * 0.65 : radius * 0.45) + 1.8}
        />
      </group>
    </>
  );
}

export default function SolarLayer() {
  const root = useRef<THREE.Group>(null);
  const active = useNavSelector((n) => n.mode === "solar");

  useFrame(() => {
    if (root.current) root.current.visible = nav.mode === "solar";
  });

  return (
    <group ref={root} visible={active}>
      {/* Central illumination matching real sunlight inside the Solar System */}
      <pointLight position={[0, 0, 0]} intensity={2.4} decay={0} color="#fff4df" />
      <SolarSun />
      {PLANETS.map((p) => (
        <SolarPlanet key={p.id} planet={p} />
      ))}
    </group>
  );
}
