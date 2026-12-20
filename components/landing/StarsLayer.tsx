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
import { Label, noRay } from "./ui3d";

/** شیدر فیزیکی ستاره — رنگ و شدت از دمای مؤثر فوتومتریک (B-V) و رده‌ی طیفی */
function makeStarSurfaceMaterial(hex: string) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWN;
      varying vec3 vWP;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vWN;
      varying vec3 vWP;
      void main() {
        vec3 N = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        float mu = clamp(dot(N, V), 0.0, 1.0);
        // مرکز داغ سفید-رنگی + تیرگی ملایم لبه منطبق با رنگ طیف فیزیکی
        float limb = mix(0.62, 1.0, pow(mu, 0.48));
        vec3 core = mix(uColor, vec3(1.0, 0.99, 0.97), smoothstep(0.45, 0.96, mu) * 0.65);
        gl_FragColor = vec4(core * limb * 1.48, 1.0);
      }`,
  });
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
  const objId = star.id === "sun" ? "sol" : star.id;
  const size = useMemo(() => displayStarSize(star), [star]);
  const mat = useMemo(() => makeStarSurfaceMaterial(star.color_hex), [star.color_hex]);
  const isBright = star.magnitude < 1.2 || star.id === "sun";
  const initialPos = useMemo(
    () => starScenePosition(star, Date.UTC(2026, 11, 20), displayStarRadius, new THREE.Vector3()),
    [star],
  );

  useEffect(() => () => mat.dispose(), [mat]);

  useFrame(() => {
    if (nav.mode !== "stars" || !grp.current) return;
    starScenePosition(star, nav.simMs, displayStarRadius, grp.current.position);
  });

  const sub =
    star.id === "sun"
      ? "مبدأ مختصات (۱ AU)"
      : `${star.catalog_ids.hip ? `HIP ${star.catalog_ids.hip} · ` : ""}${fa(star.distance_ly, 1)} س.ن`;

  return (
    <group ref={grp} position={initialPos}>
      <mesh material={mat} scale={size * 0.68} onClick={pick(objId)} {...hover}>
        <sphereGeometry args={[1, 32, 32]} />
      </mesh>
      <sprite scale={[size * 5.2, size * 5.2, 1]} raycast={noRay}>
        <spriteMaterial
          map={glow}
          color={star.color_hex}
          transparent
          opacity={star.id === "sun" ? 0.9 : 0.72}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      {isBright && (
        <sprite scale={[size * 9.5, size * 9.5, 1]} raycast={noRay}>
          <spriteMaterial
            map={spikes}
            color={star.color_hex}
            transparent
            opacity={0.3}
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

  // میدان ستارگان پس‌زمینه با مولد قطعی (seededRandom) — بدون رنگ‌های تصادفی فانتزی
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

  // خط فاصله از خورشید (مبدأ) تا ستاره‌ی انتخاب‌شده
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
