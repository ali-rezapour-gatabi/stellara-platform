"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import {
  CATALOG_STARS,
  CATALOG_STAR_BY_ID,
  GUIDED_TOUR_BY_ID,
  displayStarRadius,
  displayStarSize,
  matchesStarFilters,
  starScenePosition,
  type CatalogStar,
} from "./catalog";
import { fa } from "./data";
import { nav } from "./nav";
import { useNavSelector } from "./useNav";
import { glowTexture, spikeTexture } from "./materials";
import { useOptionalTexture } from "./useOptionalTexture";
import {
  createProminenceGeometry,
  getStarProfile,
  makeChromosphereRimMaterial,
  makeDebrisDiskMaterial,
  makeDiskRingGeo,
  makeInstancedCoronaMaterial,
  makeInstancedFlareMaterial,
  makeInstancedPhotosphereMaterial,
  makeOuterCoronaVeilMaterial,
  makeProminenceMaterial,
  makeStellarCoronaMaterial,
  makeStellarPhotosphereMaterial,
  type StarCompanion,
  type StarProfile,
} from "./starShaders";
import { Label, noRay } from "./ui3d";

const _dummy = new THREE.Object3D();
const _vec = new THREE.Vector3();
const _cTmp = new THREE.Color();

function CompanionStar({
  comp,
  parentSeed,
  glow,
  sdoTex,
}: {
  comp: StarCompanion;
  parentSeed: number;
  glow: THREE.Texture;
  sdoTex: THREE.Texture | null;
}) {
  const grp = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const cProfile = useMemo<StarProfile>(() => {
    const base = new THREE.Color(comp.colorHex);
    const cool = base.clone().multiplyScalar(0.35);
    const hot = base.clone().lerp(new THREE.Color("#ffffff"), 0.72);
    const limb = base.clone().multiplyScalar(0.68);
    return {
      coolColor: `#${cool.getHexString()}`,
      baseColor: comp.colorHex,
      hotColor: `#${hot.getHexString()}`,
      limbColor: `#${limb.getHexString()}`,
      coronaColor: `#${base.clone().lerp(new THREE.Color("#ffffff"), 0.25).getHexString()}`,
      coronaOuterColor: `#${base.clone().multiplyScalar(0.55).getHexString()}`,
      cellScale: comp.isWhiteDwarf ? 9.5 : 5.4,
      granuleContrast: comp.isWhiteDwarf ? 0.42 : 0.68,
      spotAmount: comp.isWhiteDwarf ? 0.08 : 0.26,
      spotScale: 2.8,
      faculaeAmount: 0.62,
      flowSpeed: comp.isWhiteDwarf ? 0.45 : 0.24,
      displaceAmp: comp.isWhiteDwarf ? 0.004 : 0.012,
      limbPower: 0.48,
      polarScale: 0.99,
      gravityDarkening: 0,
      coronaScale: 1.62,
      coronaIntensity: comp.isWhiteDwarf ? 0.9 : 0.72,
      prominenceCount: 0,
      prominenceColor: comp.colorHex,
      prominenceHeight: 0,
      rotationSpeed: 0.25,
      companions: [],
      seed: parentSeed ^ Math.round(comp.temp * 13),
    };
  }, [comp, parentSeed]);

  const photoMat = useMemo(() => makeStellarPhotosphereMaterial(cProfile), [cProfile]);
  const chromoMat = useMemo(() => makeChromosphereRimMaterial(cProfile), [cProfile]);
  const coronaMat = useMemo(() => makeStellarCoronaMaterial(cProfile), [cProfile]);

  useEffect(() => {
    photoMat.uniforms.uTex.value = sdoTex;
    photoMat.uniforms.uHasTex.value = sdoTex ? 1 : 0;
  }, [photoMat, sdoTex]);

  useEffect(
    () => () => {
      photoMat.dispose();
      chromoMat.dispose();
      coronaMat.dispose();
    },
    [photoMat, chromoMat, coronaMat],
  );

  useFrame((state) => {
    if (nav.mode !== "stars" || !grp.current) return;
    const t = state.clock.elapsedTime;
    const a = comp.phase + t * comp.speed;
    grp.current.position.set(
      Math.cos(a) * comp.orbitRatio,
      Math.sin(a) * Math.sin(comp.inclination) * comp.orbitRatio,
      Math.sin(a) * Math.cos(comp.inclination) * comp.orbitRatio,
    );
    photoMat.uniforms.uTime.value = t;
    chromoMat.uniforms.uTime.value = t;
    coronaMat.uniforms.uTime.value = t;
    if (body.current) body.current.rotation.y = t * cProfile.rotationSpeed;
  });

  return (
    <group ref={grp}>
      <mesh ref={body} material={photoMat} scale={comp.sizeRatio} raycast={noRay}>
        <sphereGeometry args={[1, 36, 28]} />
      </mesh>
      <mesh material={chromoMat} scale={comp.sizeRatio * 1.024} raycast={noRay}>
        <sphereGeometry args={[1, 28, 22]} />
      </mesh>
      <mesh material={coronaMat} scale={comp.sizeRatio * 1.62} raycast={noRay}>
        <sphereGeometry args={[1, 28, 20]} />
      </mesh>
      <sprite scale={[comp.sizeRatio * 3.6, comp.sizeRatio * 3.6, 1]} raycast={noRay}>
        <spriteMaterial
          map={glow}
          color={comp.colorHex}
          transparent
          opacity={comp.isWhiteDwarf ? 0.34 : 0.22}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={true}
        />
      </sprite>
    </group>
  );
}

function HeroStar({
  star,
  glow,
  spikes,
  sdoTex,
}: {
  star: CatalogStar;
  glow: THREE.Texture;
  spikes: THREE.Texture;
  sdoTex: THREE.Texture | null;
}) {
  const grp = useRef<THREE.Group>(null);
  const bodyWrap = useRef<THREE.Group>(null);
  const glowMatRef = useRef<THREE.SpriteMaterial>(null);
  const spikeMatRef = useRef<THREE.SpriteMaterial>(null);

  const size = useMemo(() => displayStarSize(star), [star]);
  const r = size * 0.92;
  const profile = useMemo(() => getStarProfile(star), [star]);
  const photoMat = useMemo(() => makeStellarPhotosphereMaterial(profile), [profile]);
  const chromoMat = useMemo(() => makeChromosphereRimMaterial(profile), [profile]);
  const coronaMat = useMemo(() => makeStellarCoronaMaterial(profile), [profile]);
  const outerVeilMat = useMemo(() => makeOuterCoronaVeilMaterial(profile), [profile]);
  const promGeos = useMemo(
    () =>
      profile.prominenceCount > 0
        ? createProminenceGeometry(profile.prominenceCount, profile.prominenceHeight, profile.seed)
        : [],
    [profile.prominenceCount, profile.prominenceHeight, profile.seed],
  );
  const promMat = useMemo(
    () => (profile.prominenceCount > 0 ? makeProminenceMaterial(profile.prominenceColor, profile.seed) : null),
    [profile.prominenceCount, profile.prominenceColor, profile.seed],
  );
  const diskGeo = useMemo(
    () => (profile.disk ? makeDiskRingGeo(profile.disk.innerRatio, profile.disk.outerRatio, 96) : null),
    [profile.disk],
  );
  const diskMat = useMemo(
    () => (profile.disk ? makeDebrisDiskMaterial(profile.disk, profile.seed) : null),
    [profile.disk, profile.seed],
  );
  const initialPos = useMemo(
    () => starScenePosition(star, Date.UTC(2026, 11, 20), displayStarRadius, new THREE.Vector3()),
    [star],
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
      outerVeilMat.dispose();
      promGeos.forEach((g) => g.dispose());
      promMat?.dispose();
      diskGeo?.dispose();
      diskMat?.dispose();
    },
    [photoMat, chromoMat, coronaMat, outerVeilMat, promGeos, promMat, diskGeo, diskMat],
  );

  useFrame((state) => {
    if (nav.mode !== "stars" || !grp.current) return;
    starScenePosition(star, nav.simMs, displayStarRadius, grp.current.position);
    const t = state.clock.elapsedTime;
    photoMat.uniforms.uTime.value = t;
    chromoMat.uniforms.uTime.value = t;
    coronaMat.uniforms.uTime.value = t;
    outerVeilMat.uniforms.uTime.value = t;
    if (promMat) promMat.uniforms.uTime.value = t;
    if (diskMat) diskMat.uniforms.uTime.value = t;
    if (bodyWrap.current) bodyWrap.current.rotation.y = t * profile.rotationSpeed;

    const camDist = state.camera.position.distanceTo(grp.current.position);
    const distRatio = camDist / Math.max(r, 0.5);
    const spriteFade = THREE.MathUtils.smoothstep(distRatio, 5.8, 16.5);
    if (glowMatRef.current) glowMatRef.current.opacity = 0.44 * spriteFade;
    if (spikeMatRef.current) spikeMatRef.current.opacity = 0.2 * spriteFade;
    outerVeilMat.uniforms.uIntensity.value =
      profile.coronaIntensity * (0.22 + 0.14 * THREE.MathUtils.smoothstep(distRatio, 2.8, 12.0));
  });

  return (
    <group ref={grp} position={initialPos}>
      <group scale={r}>
        {/* Layer 3: Extended K-corona solar-wind streamer veil */}
        <mesh material={outerVeilMat} scale={2.85} raycast={noRay}>
          <sphereGeometry args={[1, 40, 28]} />
        </mesh>

        <group ref={bodyWrap} scale={[1, profile.polarScale, 1]}>
          {/* Layer 0: NASA SDO + MHD granulated photosphere */}
          <mesh material={photoMat} raycast={noRay}>
            <sphereGeometry args={[1, 80, 64]} />
          </mesh>
          {/* Layer 1: Boiling fiery chromosphere spicule rim */}
          <mesh material={chromoMat} scale={1.022} raycast={noRay}>
            <sphereGeometry args={[1, 64, 48]} />
          </mesh>
          {/* Tapered wispy magnetic prominence loop bundles */}
          {promMat && promGeos.map((g, idx) => <mesh key={idx} geometry={g} material={promMat} raycast={noRay} />)}
          {/* Layer 2: True 10-step volumetric raymarched corona */}
          <mesh material={coronaMat} scale={1.62} raycast={noRay}>
            <sphereGeometry args={[1, 48, 36]} />
          </mesh>
        </group>

        {diskGeo && diskMat && profile.disk && (
          <mesh
            geometry={diskGeo}
            material={diskMat}
            rotation={[profile.disk.tiltX, 0, profile.disk.tiltZ]}
            raycast={noRay}
          />
        )}

        {profile.companions.map((comp, idx) => (
          <CompanionStar key={idx} comp={comp} parentSeed={profile.seed} glow={glow} sdoTex={sdoTex} />
        ))}
      </group>

      <sprite scale={[size * 4.4, size * 4.4, 1]} raycast={noRay}>
        <spriteMaterial
          ref={glowMatRef}
          map={glow}
          color={star.color_hex}
          transparent
          opacity={0.5}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={true}
        />
      </sprite>
      <sprite scale={[size * 7.8, size * 7.8, 1]} raycast={noRay}>
        <spriteMaterial
          ref={spikeMatRef}
          map={spikes}
          color={star.color_hex}
          transparent
          opacity={0.22}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={true}
        />
      </sprite>
    </group>
  );
}

function TourPathStars() {
  const activeTourId = useNavSelector((n) => n.activeTourId);
  const lastKeyRef = useRef<string>("");
  const lineObj = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const mat = new THREE.LineDashedMaterial({
      color: "#ffcf8a",
      dashSize: 18,
      gapSize: 12,
      transparent: true,
      opacity: 0.65,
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
    if (!tour || nav.mode !== "stars") {
      lineObj.visible = false;
      return;
    }
    const yearBucket = Math.floor(nav.simMs / (86400 * 1000 * 365.25));
    const key = `${activeTourId}:${yearBucket}`;
    if (key === lastKeyRef.current) {
      lineObj.visible = lineObj.geometry.attributes.position != null;
      return;
    }
    lastKeyRef.current = key;
    const pts: THREE.Vector3[] = [];
    for (const stopId of tour.stops) {
      const s = CATALOG_STAR_BY_ID[stopId];
      if (s) pts.push(starScenePosition(s, nav.simMs, displayStarRadius, new THREE.Vector3()));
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

/** Attach per-instance attribute arrays once for all 100 stars so every star renders cinematically from frame 1 */
function buildInstancedStarAttributes(count: number) {
  const seeds = new Float32Array(count);
  const granScales = new Float32Array(count);
  const coolColors = new Float32Array(count * 3);
  const baseColors = new Float32Array(count * 3);
  const hotColors = new Float32Array(count * 3);
  const limbColors = new Float32Array(count * 3);
  const coronaColors = new Float32Array(count * 3);
  const flareColors = new Float32Array(count * 3);
  const flareSizes = new Float32Array(count);
  const worldPositions = new Float32Array(count * 3);
  const boosts = new Float32Array(count);
  const flareBoosts = new Float32Array(count);

  CATALOG_STARS.forEach((star, i) => {
    const profile = getStarProfile(star);
    seeds[i] = (profile.seed % 1000) * 0.137;
    granScales[i] = profile.cellScale;

    _cTmp.set(profile.coolColor);
    coolColors[i * 3] = _cTmp.r;
    coolColors[i * 3 + 1] = _cTmp.g;
    coolColors[i * 3 + 2] = _cTmp.b;

    _cTmp.set(profile.baseColor);
    baseColors[i * 3] = _cTmp.r;
    baseColors[i * 3 + 1] = _cTmp.g;
    baseColors[i * 3 + 2] = _cTmp.b;

    _cTmp.set(profile.hotColor);
    hotColors[i * 3] = _cTmp.r;
    hotColors[i * 3 + 1] = _cTmp.g;
    hotColors[i * 3 + 2] = _cTmp.b;

    _cTmp.set(profile.limbColor);
    limbColors[i * 3] = _cTmp.r;
    limbColors[i * 3 + 1] = _cTmp.g;
    limbColors[i * 3 + 2] = _cTmp.b;

    _cTmp.set(profile.coronaColor);
    coronaColors[i * 3] = _cTmp.r;
    coronaColors[i * 3 + 1] = _cTmp.g;
    coronaColors[i * 3 + 2] = _cTmp.b;

    _cTmp.set(star.color_hex).lerp(new THREE.Color(profile.coronaColor), 0.35);
    flareColors[i * 3] = _cTmp.r;
    flareColors[i * 3 + 1] = _cTmp.g;
    flareColors[i * 3 + 2] = _cTmp.b;

    flareSizes[i] = displayStarSize(star) * 1.15;
    boosts[i] = 1;
    flareBoosts[i] = 1;
  });

  return {
    seeds,
    granScales,
    coolColors,
    baseColors,
    hotColors,
    limbColors,
    coronaColors,
    flareColors,
    flareSizes,
    worldPositions,
    boosts,
    flareBoosts,
  };
}

export default function StarsLayer() {
  const root = useRef<THREE.Group>(null);
  const bodyInstRef = useRef<THREE.InstancedMesh>(null);
  const coronaInstRef = useRef<THREE.InstancedMesh>(null);
  const flareInstRef = useRef<THREE.InstancedMesh>(null);
  const hitInstRef = useRef<THREE.InstancedMesh>(null);

  const active = useNavSelector((n) => n.mode === "stars");
  const focusStarId = useNavSelector((n) => n.focusStarId);
  const detailStarId = useNavSelector((n) => n.detailStarId);
  const hoverStarId = useNavSelector((n) => n.hoverStar?.starId ?? null);
  const filters = useNavSelector((n) => n.starFilters);

  const [nearestId, setNearestId] = useState<string>("sirius");
  const lastYearRef = useRef<number>(-99999);
  const hitUpdateRef = useRef<number>(0);

  const glow = useMemo(() => glowTexture(), []);
  const spikes = useMemo(() => spikeTexture(), []);
  const sdoTex = useOptionalTexture("/textures/sun.jpg", true);

  const instAttrs = useMemo(() => buildInstancedStarAttributes(CATALOG_STARS.length), []);

  const bodyGeo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 28, 20);
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(instAttrs.seeds, 1));
    g.setAttribute("aGranScale", new THREE.InstancedBufferAttribute(instAttrs.granScales, 1));
    g.setAttribute("aCoolColor", new THREE.InstancedBufferAttribute(instAttrs.coolColors, 3));
    g.setAttribute("aBaseColor", new THREE.InstancedBufferAttribute(instAttrs.baseColors, 3));
    g.setAttribute("aHotColor", new THREE.InstancedBufferAttribute(instAttrs.hotColors, 3));
    g.setAttribute("aLimbColor", new THREE.InstancedBufferAttribute(instAttrs.limbColors, 3));
    g.setAttribute("aBoost", new THREE.InstancedBufferAttribute(instAttrs.boosts, 1));
    return g;
  }, [instAttrs]);

  const coronaGeo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 20, 14);
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(instAttrs.seeds, 1));
    g.setAttribute("aCoronaColor", new THREE.InstancedBufferAttribute(instAttrs.coronaColors, 3));
    g.setAttribute("aBoost", new THREE.InstancedBufferAttribute(instAttrs.boosts, 1));
    return g;
  }, [instAttrs]);

  const flareGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.setAttribute("aWorldPos", new THREE.InstancedBufferAttribute(instAttrs.worldPositions, 3));
    g.setAttribute("aFlareColor", new THREE.InstancedBufferAttribute(instAttrs.flareColors, 3));
    g.setAttribute("aFlareSize", new THREE.InstancedBufferAttribute(instAttrs.flareSizes, 1));
    g.setAttribute("aFlareBoost", new THREE.InstancedBufferAttribute(instAttrs.flareBoosts, 1));
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(instAttrs.seeds, 1));
    return g;
  }, [instAttrs]);

  const bodyMat = useMemo(() => makeInstancedPhotosphereMaterial(), []);
  const coronaMat = useMemo(() => makeInstancedCoronaMaterial(), []);
  const flareMat = useMemo(() => makeInstancedFlareMaterial(), []);

  const hitGeo = useMemo(() => new THREE.SphereGeometry(1, 8, 8), []);
  const hitMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  );

  // Promote active focused star (+ hovered/detail) to ultra-high-detail HeroStar with prominences/disks/binaries
  const promotedIds = useMemo(() => {
    const set = new Set<string>();
    if (focusStarId && CATALOG_STAR_BY_ID[focusStarId]) set.add(focusStarId);
    if (detailStarId && CATALOG_STAR_BY_ID[detailStarId]) set.add(detailStarId);
    if (hoverStarId && CATALOG_STAR_BY_ID[hoverStarId]) set.add(hoverStarId);
    if (set.size === 0 && nearestId && CATALOG_STAR_BY_ID[nearestId]) set.add(nearestId);
    return Array.from(set).slice(0, 3);
  }, [focusStarId, detailStarId, hoverStarId, nearestId]);

  const promotedSet = useMemo(() => new Set(promotedIds), [promotedIds]);

  const matchFlags = useMemo(
    () => CATALOG_STARS.map((s) => matchesStarFilters(s, filters)),
    [filters],
  );

  // Sync all 100 instanced GLSL photospheres, coronas, and distant optical flares immediately
  useEffect(() => {
    const body = bodyInstRef.current;
    const corona = coronaInstRef.current;
    const flare = flareInstRef.current;
    const hit = hitInstRef.current;
    if (!body || !corona || !flare || !hit) return;

    const boostAttr = bodyGeo.getAttribute("aBoost") as THREE.InstancedBufferAttribute;
    const coronaBoostAttr = coronaGeo.getAttribute("aBoost") as THREE.InstancedBufferAttribute;
    const flarePosAttr = flareGeo.getAttribute("aWorldPos") as THREE.InstancedBufferAttribute;
    const flareBoostAttr = flareGeo.getAttribute("aFlareBoost") as THREE.InstancedBufferAttribute;

    CATALOG_STARS.forEach((star, i) => {
      const isPromoted = promotedSet.has(star.id);
      const matched = matchFlags[i];
      const baseSize = displayStarSize(star);

      starScenePosition(star, nav.simMs, displayStarRadius, _vec);

      flarePosAttr.setXYZ(i, _vec.x, _vec.y, _vec.z);
      const magBoost = THREE.MathUtils.clamp(1.22 - star.apparent_magnitude * 0.12, 0.45, 1.35);
      const bVal = isPromoted ? 0 : matched ? 1.0 : 0.22;
      boostAttr.setX(i, bVal);
      coronaBoostAttr.setX(i, isPromoted ? 0 : matched ? 0.92 : 0.16);
      flareBoostAttr.setX(i, isPromoted ? 0 : matched ? magBoost : 0.18);

      _dummy.position.copy(_vec);
      _dummy.scale.setScalar(isPromoted ? 0.0001 : baseSize * 0.92);
      _dummy.updateMatrix();
      body.setMatrixAt(i, _dummy.matrix);

      _dummy.scale.setScalar(isPromoted ? 0.0001 : baseSize * 2.1);
      _dummy.updateMatrix();
      corona.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      flare.setMatrixAt(i, _dummy.matrix);

      _dummy.position.copy(_vec);
      _dummy.scale.setScalar(matched && !isPromoted ? Math.max(baseSize * 2.8, 12.0) : 0.0001);
      _dummy.updateMatrix();
      hit.setMatrixAt(i, _dummy.matrix);
    });

    boostAttr.needsUpdate = true;
    coronaBoostAttr.needsUpdate = true;
    flarePosAttr.needsUpdate = true;
    flareBoostAttr.needsUpdate = true;
    body.instanceMatrix.needsUpdate = true;
    corona.instanceMatrix.needsUpdate = true;
    flare.instanceMatrix.needsUpdate = true;
    hit.instanceMatrix.needsUpdate = true;
    body.computeBoundingSphere();
    corona.computeBoundingSphere();
    hit.computeBoundingSphere();
  }, [matchFlags, promotedSet, bodyGeo, coronaGeo, flareGeo]);

  useEffect(
    () => () => {
      bodyGeo.dispose();
      coronaGeo.dispose();
      flareGeo.dispose();
      bodyMat.dispose();
      coronaMat.dispose();
      flareMat.dispose();
      hitGeo.dispose();
      hitMat.dispose();
    },
    [bodyGeo, coronaGeo, flareGeo, bodyMat, coronaMat, flareMat, hitGeo, hitMat],
  );

  useFrame((state) => {
    if (root.current) root.current.visible = nav.mode === "stars";
    if (nav.mode !== "stars") return;

    const t = state.clock.elapsedTime;
    bodyMat.uniforms.uTime.value = t;
    coronaMat.uniforms.uTime.value = t;
    flareMat.uniforms.uTime.value = t;

    const yearBucket = Math.floor(nav.simMs / (86400 * 1000 * 365.25));
    const refreshPositions = yearBucket !== lastYearRef.current;
    const refreshHits = refreshPositions || t - hitUpdateRef.current > 0.22;

    if (refreshHits) {
      hitUpdateRef.current = t;
      const body = bodyInstRef.current;
      const corona = coronaInstRef.current;
      const hit = hitInstRef.current;
      const flarePosAttr = flareGeo.getAttribute("aWorldPos") as THREE.InstancedBufferAttribute;
      let bestId = focusStarId ?? "sirius";
      let bestD2 = Infinity;

      if (hit) {
        CATALOG_STARS.forEach((star, i) => {
          const isPromoted = promotedSet.has(star.id);
          const matched = matchFlags[i];
          const baseSize = displayStarSize(star);
          starScenePosition(star, nav.simMs, displayStarRadius, _vec);
          const camDist = _vec.distanceTo(state.camera.position);

          if (camDist * camDist < bestD2 && matched) {
            bestD2 = camDist * camDist;
            bestId = star.id;
          }

          if (refreshPositions && body && corona) {
            flarePosAttr.setXYZ(i, _vec.x, _vec.y, _vec.z);
            _dummy.position.copy(_vec);
            _dummy.scale.setScalar(isPromoted ? 0.0001 : baseSize * 0.92);
            _dummy.updateMatrix();
            body.setMatrixAt(i, _dummy.matrix);
            _dummy.scale.setScalar(isPromoted ? 0.0001 : baseSize * 2.1);
            _dummy.updateMatrix();
            corona.setMatrixAt(i, _dummy.matrix);
          }

          // Scale click target proportionally with distance so every distant star is effortless to focus
          _dummy.position.copy(_vec);
          const hitScale =
            matched && !isPromoted ? Math.max(baseSize * 2.4, Math.min(camDist * 0.036, 175)) : 0.0001;
          _dummy.scale.setScalar(hitScale);
          _dummy.updateMatrix();
          hit.setMatrixAt(i, _dummy.matrix);
        });

        hit.instanceMatrix.needsUpdate = true;
        if (refreshPositions && body && corona) {
          lastYearRef.current = yearBucket;
          flarePosAttr.needsUpdate = true;
          body.instanceMatrix.needsUpdate = true;
          corona.instanceMatrix.needsUpdate = true;
        }
        if (bestId !== nearestId && !focusStarId) {
          setNearestId(bestId);
        }
      }
    }
  });

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (nav.detailStarId || e.instanceId == null) return;
    const star = CATALOG_STARS[e.instanceId];
    if (!star || !matchFlags[e.instanceId] || promotedSet.has(star.id)) return;
    e.stopPropagation();
    document.body.style.cursor = "pointer";
    nav.setHoverStar({ starId: star.id, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
  };

  const handlePointerOut = () => {
    document.body.style.cursor = "";
    nav.setHoverStar(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4 || e.instanceId == null) return;
    const star = CATALOG_STARS[e.instanceId];
    if (!star || !matchFlags[e.instanceId]) return;
    e.stopPropagation();
    nav.flyToStar(star.id);
  };

  // Show labels cleanly only for the hovered star (plus a few nearby landmark stars) so the deep vault stays cinematic
  const labeledStars = useMemo(() => {
    const focusStar = focusStarId ? CATALOG_STAR_BY_ID[focusStarId] : null;
    const focusPos = focusStar
      ? starScenePosition(focusStar, Date.UTC(2026, 11, 20), displayStarRadius, new THREE.Vector3())
      : null;

    const picks = new Map<string, CatalogStar>();
    if (hoverStarId && hoverStarId !== focusStarId && CATALOG_STAR_BY_ID[hoverStarId]) {
      picks.set(hoverStarId, CATALOG_STAR_BY_ID[hoverStarId]);
    }
    if (focusPos) {
      const nearest = CATALOG_STARS.filter((s, i) => matchFlags[i] && s.id !== focusStarId)
        .map((s) => ({
          s,
          d: starScenePosition(s, Date.UTC(2026, 11, 20), displayStarRadius, new THREE.Vector3()).distanceTo(focusPos),
        }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 6);
      nearest.forEach(({ s }) => picks.set(s.id, s));
    }
    return Array.from(picks.values());
  }, [matchFlags, focusStarId, hoverStarId]);

  return (
    <group ref={root}>
      <TourPathStars />

      <instancedMesh
        ref={bodyInstRef}
        args={[bodyGeo, bodyMat, CATALOG_STARS.length]}
        frustumCulled={false}
        raycast={noRay}
      />
      <instancedMesh
        ref={coronaInstRef}
        args={[coronaGeo, coronaMat, CATALOG_STARS.length]}
        frustumCulled={false}
        raycast={noRay}
      />
      <instancedMesh
        ref={flareInstRef}
        args={[flareGeo, flareMat, CATALOG_STARS.length]}
        frustumCulled={false}
        renderOrder={2}
        raycast={noRay}
      />
      <instancedMesh
        ref={hitInstRef}
        args={[hitGeo, hitMat, CATALOG_STARS.length]}
        frustumCulled={false}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      />

      {promotedIds.map((id) => {
        const star = CATALOG_STAR_BY_ID[id];
        return star ? <HeroStar key={star.id} star={star} glow={glow} spikes={spikes} sdoTex={sdoTex} /> : null;
      })}

      {active &&
        !detailStarId &&
        labeledStars.map((star) => {
          const p = starScenePosition(star, Date.UTC(2026, 11, 20), displayStarRadius, new THREE.Vector3());
          const size = displayStarSize(star);
          const sub =
            star.id === "sun"
              ? "مبدأ مختصات"
              : star.distance_ly != null
                ? `${fa(star.distance_ly, 1)} س.ن`
                : undefined;
          return (
            <group key={`lbl-${star.id}`} position={p}>
              <Label text={star.name_fa} sub={sub} tone={star.color_hex} dy={size * 1.9 + 2.4} />
            </group>
          );
        })}
    </group>
  );
}
