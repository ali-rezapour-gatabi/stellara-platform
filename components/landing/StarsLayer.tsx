"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  CATALOG_STARS,
  GUIDED_TOUR_BY_ID,
  displayStarRadius,
  displayStarSize,
  starScenePosition,
  type CatalogStar,
} from "./catalog";
import { OBJECT_MAP, fa } from "./data";
import { hover, nav, pick } from "./nav";
import { useNavSelector } from "./useNav";
import { glowTexture, seededRandom, spikeTexture } from "./materials";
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
        <sphereGeometry args={[1, 32, 24]} />
      </mesh>
      <mesh material={coronaMat} scale={comp.sizeRatio * cProfile.coronaScale} raycast={noRay}>
        <sphereGeometry args={[1, 24, 18]} />
      </mesh>
      <sprite scale={[comp.sizeRatio * 4.4, comp.sizeRatio * 4.4, 1]} raycast={noRay}>
        <spriteMaterial
          map={glow}
          color={comp.colorHex}
          transparent
          opacity={comp.isWhiteDwarf ? 0.6 : 0.35}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
    </group>
  );
}

function StarNode({
  star,
  active,
  glow,
  spikes,
}: {
  star: CatalogStar;
  active: boolean;
  glow: THREE.Texture;
  spikes: THREE.Texture;
}) {
  const grp = useRef<THREE.Group>(null);
  const bodyWrap = useRef<THREE.Group>(null);
  const glowMatRef = useRef<THREE.SpriteMaterial>(null);
  const spikeMatRef = useRef<THREE.SpriteMaterial>(null);

  const objId = star.id === "sun" ? "sol" : star.id;
  const size = useMemo(() => displayStarSize(star), [star]);
  const r = size * 0.9;
  const profile = useMemo(() => getStarProfile(star), [star]);
  const photoMat = useMemo(() => makeStellarPhotosphereMaterial(profile), [profile]);
  const coronaMat = useMemo(() => makeStellarCoronaMaterial(profile), [profile]);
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

  const isBright = star.magnitude < 1.2 || star.id === "sun";
  const initialPos = useMemo(
    () => starScenePosition(star, Date.UTC(2026, 11, 20), displayStarRadius, new THREE.Vector3()),
    [star],
  );

  useEffect(
    () => () => {
      photoMat.dispose();
      coronaMat.dispose();
      promGeos.forEach((g) => g.dispose());
      promMat?.dispose();
      diskGeo?.dispose();
      diskMat?.dispose();
    },
    [photoMat, coronaMat, promGeos, promMat, diskGeo, diskMat],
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
    const farFade = THREE.MathUtils.smoothstep(camDist / Math.max(r, 0.5), 2.8, 11.0);
    if (glowMatRef.current) {
      const baseOp = star.id === "sun" ? 0.85 : 0.72;
      glowMatRef.current.opacity = baseOp * (0.14 + 0.86 * farFade);
    }
    if (spikeMatRef.current) {
      spikeMatRef.current.opacity = 0.28 * farFade;
    }
  });

  const sub =
    star.id === "sun"
      ? "مبدأ مختصات (۱ AU)"
      : `${star.catalog_ids.hip ? `HIP ${star.catalog_ids.hip} · ` : ""}${fa(star.distance_ly, 1)} س.ن`;

  return (
    <group ref={grp} position={initialPos}>
      <group scale={r}>
        <group ref={bodyWrap} scale={[1, profile.polarScale, 1]}>
          <mesh material={photoMat} onClick={pick(objId)} {...hover}>
            <sphereGeometry args={[1, 64, 48]} />
          </mesh>
          {promMat &&
            promGeos.map((g, idx) => (
              <mesh key={idx} geometry={g} material={promMat} raycast={noRay} />
            ))}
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

      <sprite scale={[size * 5.0, size * 5.0, 1]} raycast={noRay}>
        <spriteMaterial
          ref={glowMatRef}
          map={glow}
          color={star.color_hex}
          transparent
          opacity={star.id === "sun" ? 0.85 : 0.72}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      {isBright && (
        <sprite scale={[size * 9.0, size * 9.0, 1]} raycast={noRay}>
          <spriteMaterial
            ref={spikeMatRef}
            map={spikes}
            color={star.color_hex}
            transparent
            opacity={0.28}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
      )}
      <mesh scale={Math.max(size * 2.1, 6)} onClick={pick(objId)} {...hover}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {active && <Label text={star.name_fa} sub={sub} tone={star.color_hex} dy={size * 1.9 + 2.4} />}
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
      const s = CATALOG_STARS.find((st) => st.id === stopId);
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
  const active = useNavSelector((n) => n.mode === "stars");
  const glow = useMemo(() => glowTexture(), []);
  const spikes = useMemo(() => spikeTexture(), []);

  const field = useMemo(() => {
    const rand = seededRandom(91262);
    const n = 2200;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = 24 + Math.sqrt(rand()) * 290;
      const u = rand() * 2 - 1;
      const a = rand() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      pos[i * 3] = Math.cos(a) * s * r;
      pos[i * 3 + 1] = u * r * 0.85;
      pos[i * 3 + 2] = Math.sin(a) * s * r;
      const temp = rand();
      if (temp < 0.25) c.set("#cbdcff");
      else if (temp < 0.72) c.set("#eef2ff");
      else c.set("#ffe8c8");
      const lum = 0.45 + rand() * 0.5;
      col.set([c.r * lum, c.g * lum, c.b * lum], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, []);

  const distLine = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const mat = new THREE.LineBasicMaterial({ color: "#8bb4ff", transparent: true, opacity: 0.48 });
    return new THREE.Line(geo, mat);
  }, []);

  useEffect(
    () => () => {
      field.dispose();
      distLine.geometry.dispose();
      (distLine.material as THREE.Material).dispose();
    },
    [field, distLine],
  );

  const scratchVec = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    if (root.current) root.current.visible = nav.mode === "stars";
    const o = nav.selected ? OBJECT_MAP[nav.selected] : null;
    const show = !!o && o.layer === "stars" && o.id !== "sol" && nav.mode === "stars";
    distLine.visible = show;
    if (show && o) {
      const a = distLine.geometry.attributes.position as THREE.BufferAttribute;
      const v = o.pos(scratchVec, nav.simMs);
      a.setXYZ(0, 0, 0, 0);
      a.setXYZ(1, v.x, v.y, v.z);
      a.needsUpdate = true;
    }
  });

  return (
    <group ref={root}>
      <points geometry={field} raycast={noRay}>
        <pointsMaterial size={1.15} vertexColors transparent opacity={0.62} sizeAttenuation depthWrite={false} />
      </points>
      <primitive object={distLine} />
      <TourPathStars />
      {CATALOG_STARS.map((star) => (
        <StarNode key={star.id} star={star} active={active} glow={glow} spikes={spikes} />
      ))}
    </group>
  );
}
