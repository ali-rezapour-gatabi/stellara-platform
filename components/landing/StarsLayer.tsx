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
import { OBJECT_MAP, fa } from "./data";
import { nav } from "./nav";
import { useNavSelector } from "./useNav";
import { glowTexture, spikeTexture } from "./materials";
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
import { Label, noRay } from "./ui3d";

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _vec = new THREE.Vector3();

function CompanionStar({
  comp,
  parentSeed,
  glow,
}: {
  comp: StarCompanion;
  parentSeed: number;
  glow: THREE.Texture;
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
      coronaScale: comp.isWhiteDwarf ? 1.6 : 1.38,
      coronaIntensity: comp.isWhiteDwarf ? 0.85 : 0.68,
      prominenceCount: 0,
      prominenceColor: comp.colorHex,
      prominenceHeight: 0,
      rotationSpeed: 0.25,
      companions: [],
      seed: parentSeed ^ Math.round(comp.temp * 13),
    };
  }, [comp, parentSeed]);

  const photoMat = useMemo(() => makeStellarPhotosphereMaterial(cProfile), [cProfile]);
  const coronaMat = useMemo(() => makeStellarCoronaMaterial(cProfile), [cProfile]);

  useEffect(
    () => () => {
      photoMat.dispose();
      coronaMat.dispose();
    },
    [photoMat, coronaMat],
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
    coronaMat.uniforms.uTime.value = t;
    if (body.current) body.current.rotation.y = t * cProfile.rotationSpeed;
  });

  return (
    <group ref={grp}>
      <mesh ref={body} material={photoMat} scale={comp.sizeRatio} raycast={noRay}>
        <sphereGeometry args={[1, 28, 22]} />
      </mesh>
      <mesh material={coronaMat} scale={comp.sizeRatio * cProfile.coronaScale} raycast={noRay}>
        <sphereGeometry args={[1, 22, 16]} />
      </mesh>
      <sprite scale={[comp.sizeRatio * 3.6, comp.sizeRatio * 3.6, 1]} raycast={noRay}>
        <spriteMaterial
          map={glow}
          color={comp.colorHex}
          transparent
          opacity={comp.isWhiteDwarf ? 0.36 : 0.24}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={true}
        />
      </sprite>
    </group>
  );
}

function makeVolumetricHaloMaterial(colorHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: 0.26 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vec3 V = normalize(vViewPos);
        // BackSide sphere: rim is grazing (N·V near 0), center behind star is facing (-N·V near 1)
        float core = clamp(dot(-normalize(vNormalV), V), 0.0, 1.0);
        float halo = pow(core, 3.6) * uIntensity;
        gl_FragColor = vec4(uColor * halo, halo);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

function HeroStar({
  star,
  glow,
  spikes,
}: {
  star: CatalogStar;
  glow: THREE.Texture;
  spikes: THREE.Texture;
}) {
  const grp = useRef<THREE.Group>(null);
  const bodyWrap = useRef<THREE.Group>(null);
  const glowMatRef = useRef<THREE.SpriteMaterial>(null);
  const spikeMatRef = useRef<THREE.SpriteMaterial>(null);

  const size = useMemo(() => displayStarSize(star), [star]);
  const r = size * 0.92;
  const profile = useMemo(() => getStarProfile(star), [star]);
  const photoMat = useMemo(() => makeStellarPhotosphereMaterial(profile), [profile]);
  const coronaMat = useMemo(() => makeStellarCoronaMaterial(profile), [profile]);
  const volHaloMat = useMemo(
    () => makeVolumetricHaloMaterial(profile.coronaOuterColor || star.color_hex),
    [profile.coronaOuterColor, star.color_hex],
  );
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

  useEffect(
    () => () => {
      photoMat.dispose();
      coronaMat.dispose();
      volHaloMat.dispose();
      promGeos.forEach((g) => g.dispose());
      promMat?.dispose();
      diskGeo?.dispose();
      diskMat?.dispose();
    },
    [photoMat, coronaMat, volHaloMat, promGeos, promMat, diskGeo, diskMat],
  );

  useFrame((state) => {
    if (nav.mode !== "stars" || !grp.current) return;
    starScenePosition(star, nav.simMs, displayStarRadius, grp.current.position);
    const t = state.clock.elapsedTime;
    photoMat.uniforms.uTime.value = t;
    coronaMat.uniforms.uTime.value = t;
    if (promMat) promMat.uniforms.uTime.value = t;
    if (diskMat) diskMat.uniforms.uTime.value = t;
    if (bodyWrap.current) bodyWrap.current.rotation.y = t * profile.rotationSpeed;

    const camDist = state.camera.position.distanceTo(grp.current.position);
    const distRatio = camDist / Math.max(r, 0.5);
    // Fade additive sprites completely to 0 inside 5.2 radii so close-up surface detail stays crisp
    const spriteFade = THREE.MathUtils.smoothstep(distRatio, 5.2, 16.0);
    if (glowMatRef.current) glowMatRef.current.opacity = 0.52 * spriteFade;
    if (spikeMatRef.current) spikeMatRef.current.opacity = 0.22 * spriteFade;
    // Keep outer volumetric atmospheric illumination delicate up close, stronger at mid-range
    volHaloMat.uniforms.uIntensity.value = 0.14 + 0.18 * THREE.MathUtils.smoothstep(distRatio, 3.0, 14.0);
  });

  return (
    <group ref={grp} position={initialPos}>
      <group scale={r}>
        <mesh material={volHaloMat} scale={2.55} raycast={noRay}>
          <sphereGeometry args={[1, 32, 24]} />
        </mesh>

        <group ref={bodyWrap} scale={[1, profile.polarScale, 1]}>
          <mesh material={photoMat} raycast={noRay}>
            <sphereGeometry args={[1, 64, 48]} />
          </mesh>
          {promMat && promGeos.map((g, idx) => <mesh key={idx} geometry={g} material={promMat} raycast={noRay} />)}
          <mesh material={coronaMat} scale={profile.coronaScale} raycast={noRay}>
            <sphereGeometry args={[1, 40, 28]} />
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
          <CompanionStar key={idx} comp={comp} parentSeed={profile.seed} glow={glow} />
        ))}
      </group>

      <sprite scale={[size * 4.4, size * 4.4, 1]} raycast={noRay}>
        <spriteMaterial
          ref={glowMatRef}
          map={glow}
          color={star.color_hex}
          transparent
          opacity={0.52}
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
      dashSize: 5,
      gapSize: 3.5,
      transparent: true,
      opacity: 0.75,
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

export default function StarsLayer() {
  const root = useRef<THREE.Group>(null);
  const bodyInstRef = useRef<THREE.InstancedMesh>(null);
  const hitInstRef = useRef<THREE.InstancedMesh>(null);
  const haloInstRef = useRef<THREE.InstancedMesh>(null);
  const active = useNavSelector((n) => n.mode === "stars");
  const selectedId = useNavSelector((n) => n.selected);
  const focusStarId = useNavSelector((n) => n.focusStarId);
  const detailStarId = useNavSelector((n) => n.detailStarId);
  const hoverStarId = useNavSelector((n) => n.hoverStar?.starId ?? null);
  const filters = useNavSelector((n) => n.starFilters);

  const [nearestId, setNearestId] = useState<string>("sun");
  const lastYearRef = useRef<number>(-99999);
  const nearestCheckRef = useRef<number>(0);

  const glow = useMemo(() => glowTexture(), []);
  const spikes = useMemo(() => spikeTexture(), []);

  const bodyGeo = useMemo(() => new THREE.SphereGeometry(1, 18, 14), []);
  const bodyMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        toneMapped: true,
        depthTest: true,
      }),
    [],
  );
  const haloGeo = useMemo(() => new THREE.SphereGeometry(1, 14, 10), []);
  const haloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        toneMapped: true,
      }),
    [],
  );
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

  const distLine = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const mat = new THREE.LineBasicMaterial({ color: "#8bb4ff", transparent: true, opacity: 0.32 });
    return new THREE.Line(geo, mat);
  }, []);

  const promotedIds = useMemo(() => {
    const set = new Set<string>();
    const selStar = selectedId === "sol" ? "sun" : selectedId;
    if (focusStarId && CATALOG_STAR_BY_ID[focusStarId]) set.add(focusStarId);
    if (detailStarId && CATALOG_STAR_BY_ID[detailStarId]) set.add(detailStarId);
    if (selStar && CATALOG_STAR_BY_ID[selStar]) set.add(selStar);
    if (hoverStarId && CATALOG_STAR_BY_ID[hoverStarId]) set.add(hoverStarId);
    if (nearestId && CATALOG_STAR_BY_ID[nearestId]) set.add(nearestId);
    set.add("sun");
    return Array.from(set).slice(0, 4);
  }, [focusStarId, detailStarId, selectedId, hoverStarId, nearestId]);

  const promotedSet = useMemo(() => new Set(promotedIds), [promotedIds]);

  const matchFlags = useMemo(
    () => CATALOG_STARS.map((s) => matchesStarFilters(s, filters)),
    [filters],
  );

  // Sync instance colors & scales immediately whenever filter or promoted list changes
  useEffect(() => {
    const body = bodyInstRef.current;
    const halo = haloInstRef.current;
    const hit = hitInstRef.current;
    if (!body || !halo || !hit) return;

    CATALOG_STARS.forEach((star, i) => {
      const isPromoted = promotedSet.has(star.id);
      const matched = matchFlags[i];
      const baseSize = displayStarSize(star);

      starScenePosition(star, nav.simMs, displayStarRadius, _vec);

      _dummy.position.copy(_vec);
      _dummy.scale.setScalar(isPromoted ? 0.0001 : matched ? baseSize * 0.72 : baseSize * 0.34);
      _dummy.updateMatrix();
      body.setMatrixAt(i, _dummy.matrix);

      _dummy.scale.setScalar(isPromoted ? 0.0001 : matched ? baseSize * 2.15 : baseSize * 0.65);
      _dummy.updateMatrix();
      halo.setMatrixAt(i, _dummy.matrix);

      _dummy.scale.setScalar(matched ? Math.max(baseSize * 2.0, 5.2) : 0.0001);
      _dummy.updateMatrix();
      hit.setMatrixAt(i, _dummy.matrix);

      _color.set(star.color_hex);
      if (!matched) _color.multiplyScalar(0.16);
      else _color.multiplyScalar(star.apparent_magnitude < 1.2 ? 1.18 : 0.96);
      body.setColorAt(i, _color);

      _color.set(star.color_hex).multiplyScalar(matched ? 0.72 : 0.1);
      halo.setColorAt(i, _color);
    });

    body.instanceMatrix.needsUpdate = true;
    halo.instanceMatrix.needsUpdate = true;
    hit.instanceMatrix.needsUpdate = true;
    if (body.instanceColor) body.instanceColor.needsUpdate = true;
    if (halo.instanceColor) halo.instanceColor.needsUpdate = true;
    body.computeBoundingSphere();
    halo.computeBoundingSphere();
    hit.computeBoundingSphere();
  }, [matchFlags, promotedSet]);

  useEffect(
    () => () => {
      bodyGeo.dispose();
      bodyMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      hitGeo.dispose();
      hitMat.dispose();
      distLine.geometry.dispose();
      (distLine.material as THREE.Material).dispose();
    },
    [bodyGeo, bodyMat, haloGeo, haloMat, hitGeo, hitMat, distLine],
  );

  useFrame((state) => {
    if (root.current) root.current.visible = nav.mode === "stars";
    if (nav.mode !== "stars") return;

    // Update instance positions only when simulated year changes (proper motion)
    const yearBucket = Math.floor(nav.simMs / (86400 * 1000 * 365.25));
    if (yearBucket !== lastYearRef.current) {
      lastYearRef.current = yearBucket;
      const body = bodyInstRef.current;
      const halo = haloInstRef.current;
      const hit = hitInstRef.current;
      if (body && halo && hit) {
        CATALOG_STARS.forEach((star, i) => {
          const isPromoted = promotedSet.has(star.id);
          const matched = matchFlags[i];
          const baseSize = displayStarSize(star);
          starScenePosition(star, nav.simMs, displayStarRadius, _vec);
          _dummy.position.copy(_vec);
          _dummy.scale.setScalar(isPromoted ? 0.0001 : matched ? baseSize * 0.72 : baseSize * 0.34);
          _dummy.updateMatrix();
          body.setMatrixAt(i, _dummy.matrix);
          _dummy.scale.setScalar(isPromoted ? 0.0001 : matched ? baseSize * 2.15 : baseSize * 0.65);
          _dummy.updateMatrix();
          halo.setMatrixAt(i, _dummy.matrix);
          _dummy.scale.setScalar(matched ? Math.max(baseSize * 2.0, 5.2) : 0.0001);
          _dummy.updateMatrix();
          hit.setMatrixAt(i, _dummy.matrix);
        });
        body.instanceMatrix.needsUpdate = true;
        halo.instanceMatrix.needsUpdate = true;
        hit.instanceMatrix.needsUpdate = true;
      }
    }

    // Periodically promote the closest star to the camera to full procedural shader detail
    const now = state.clock.elapsedTime;
    if (now - nearestCheckRef.current > 0.35) {
      nearestCheckRef.current = now;
      let bestId = "sun";
      let bestD2 = Infinity;
      for (let i = 0; i < CATALOG_STARS.length; i++) {
        if (!matchFlags[i]) continue;
        const s = CATALOG_STARS[i];
        starScenePosition(s, nav.simMs, displayStarRadius, _vec);
        const d2 = _vec.distanceToSquared(state.camera.position);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestId = s.id;
        }
      }
      if (bestId !== nearestId && bestD2 < 850 * 850) {
        setNearestId(bestId);
      }
    }

    const o = nav.selected ? OBJECT_MAP[nav.selected] : null;
    const show = !!o && o.layer === "stars" && o.id !== "sol" && nav.mode === "stars";
    distLine.visible = show;
    if (show && o) {
      const a = distLine.geometry.attributes.position as THREE.BufferAttribute;
      const v = o.pos(_vec, nav.simMs);
      a.setXYZ(0, 0, 0, 0);
      a.setXYZ(1, v.x, v.y, v.z);
      a.needsUpdate = true;
    }
  });

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (nav.detailStarId || e.instanceId == null) return;
    const star = CATALOG_STARS[e.instanceId];
    if (!star || !matchFlags[e.instanceId]) return;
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

  const labeledStars = useMemo(() => {
    return CATALOG_STARS.filter((s, i) => {
      if (!matchFlags[i]) return false;
      if (focusStarId && s.id === focusStarId) return false;
      if (promotedSet.has(s.id)) return true;
      return s.apparent_magnitude < 1.3 || (s.featured && s.apparent_magnitude < 3.0);
    }).slice(0, 26);
  }, [matchFlags, promotedSet, focusStarId]);

  return (
    <group ref={root}>
      <primitive object={distLine} />
      <TourPathStars />

      <instancedMesh
        ref={bodyInstRef}
        args={[bodyGeo, bodyMat, CATALOG_STARS.length]}
        frustumCulled={false}
        raycast={noRay}
      />
      <instancedMesh
        ref={haloInstRef}
        args={[haloGeo, haloMat, CATALOG_STARS.length]}
        frustumCulled={false}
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
        return star ? <HeroStar key={star.id} star={star} glow={glow} spikes={spikes} /> : null;
      })}

      {active &&
        !detailStarId &&
        labeledStars.map((star) => {
          const p = starScenePosition(star, Date.UTC(2026, 11, 20), displayStarRadius, new THREE.Vector3());
          const size = displayStarSize(star);
          const sub =
            star.id === "sun"
              ? "مبدأ مختصات (۱ AU)"
              : star.distance_ly != null
                ? `${fa(star.distance_ly, 1)} س.ن`
                : undefined;
          return (
            <group key={`lbl-${star.id}`} position={p}>
              <Label text={star.name_fa} sub={sub} tone={star.color_hex} dy={size * 1.65 + 1.8} />
            </group>
          );
        })}
    </group>
  );
}
