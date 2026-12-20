"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import gsap from "gsap";
import {
  GIFTED_STARS,
  GALAXY_OVERVIEW_POS,
  GALAXY_OVERVIEW_TARGET,
  type GiftedStar,
} from "./giftedStars";
import {
  makeSpiralGalaxyGeometry,
  makeSpiralGalaxyMaterial,
  makeNebulaDustBundle,
  makeDeepStarfieldGeometry,
  makeDeepStarfieldMaterial,
  makeGiftedBeaconMaterial,
  makeBalancedPhotosphereMaterial,
  makeStellarRaysMaterial,
  makeStarDiskGeometry,
  makeStarDiskMaterial,
  makeNebulaEnvelopeMaterial,
  makeCompanionMaterial,
} from "./galaxyShaders";
import {
  makeChromosphereRimMaterial,
  makeStellarCoronaMaterial,
  makeOuterCoronaVeilMaterial,
  createProminenceGeometry,
  makeProminenceMaterial,
} from "@/components/landing/starShaders";

// Pre-allocated scratch math objects (zero allocations in useFrame)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);

export type HoverState = {
  star: GiftedStar;
  x: number;
  y: number;
} | null;

type SceneProps = {
  selectedStar: GiftedStar | null;
  onSelectStar: (star: GiftedStar) => void;
  onHoverStar: (hover: HoverState) => void;
  isMobile: boolean;
  reducedMotion: boolean;
  onReady: () => void;
};

/* -------------------------------------------------------------------------- */
/* Individual Hyper-Realistic Close-Up Star Sphere                            */
/* -------------------------------------------------------------------------- */

function CloseUpStar({
  star,
  sdoTex,
}: {
  star: GiftedStar;
  sdoTex: THREE.Texture | null;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const photoMeshRef = useRef<THREE.Mesh>(null);
  const raysRef = useRef<THREE.Mesh>(null);
  const companionGroupRef = useRef<THREE.Group>(null);
  const companionHaloRef = useRef<THREE.Mesh>(null);
  const diskMeshRef = useRef<THREE.Mesh>(null);
  const scaleRef = useRef(0.01);

  const bundle = useMemo(() => {
    const r = star.closeupRadius;
    const p = star.profile;

    // High-resolution sphere so Antares' boiling convection domes & Vega's oblate profile are silky smooth
    const photoGeo = new THREE.SphereGeometry(r, 96, 72);
    photoGeo.scale(1, p.polarScale, 1);
    const photoMat = makeBalancedPhotosphereMaterial(p, star.morph, sdoTex);

    const chromoGeo = new THREE.SphereGeometry(r * 1.032, 48, 36);
    chromoGeo.scale(1, p.polarScale, 1);
    const chromoMat = makeChromosphereRimMaterial(p);

    const coronaGeo = new THREE.SphereGeometry(r * p.coronaScale, 48, 36);
    const coronaMat = makeStellarCoronaMaterial(p);

    const veilGeo = new THREE.SphereGeometry(r * (p.coronaScale + 0.95), 32, 24);
    const veilMat = makeOuterCoronaVeilMaterial(p);

    const promGeos = createProminenceGeometry(p.prominenceCount, p.prominenceHeight, p.seed);
    const promMat = makeProminenceMaterial(p.prominenceColor, p.seed);

    const raysGeo = new THREE.PlaneGeometry(r * 6.0, r * 6.0);
    const raysMat = makeStellarRaysMaterial(p.coronaColor, p.hotColor, p.seed);

    // Optional circumstellar debris disk, dust torus, or Be-type gas ring
    const disk = star.debrisDisk
      ? {
          geo: makeStarDiskGeometry(r * star.debrisDisk.innerRatio, r * star.debrisDisk.outerRatio, 128),
          mat: makeStarDiskMaterial(star.debrisDisk, p.seed),
          tiltX: star.debrisDisk.tiltX,
          tiltZ: star.debrisDisk.tiltZ,
        }
      : null;

    // Optional 3D reflection nebula, bow-shock arc, or mass-loss plume
    const nebula = star.nebulaShell
      ? {
          geo: new THREE.SphereGeometry(r * star.nebulaShell.scale, 48, 36),
          mat: makeNebulaEnvelopeMaterial(star.nebulaShell, p.seed),
          tiltX: star.nebulaShell.tiltX,
          tiltY: star.nebulaShell.tiltY,
          tiltZ: star.nebulaShell.tiltZ,
        }
      : null;

    // Optional orbiting binary companion star (e.g. Alpha Centauri B, Antares B, Rigel B)
    const companion = star.companion
      ? {
          geo: new THREE.SphereGeometry(r * star.companion.sizeRatio, 40, 32),
          mat: makeCompanionMaterial(
            star.companion.coolHex,
            star.companion.baseHex,
            star.companion.hotHex,
            p.seed + 13
          ),
          haloGeo: new THREE.PlaneGeometry(r * star.companion.sizeRatio * 5.2, r * star.companion.sizeRatio * 5.2),
          haloMat: makeGiftedBeaconMaterial(star.companion.hotHex, p.seed + 41),
          spec: star.companion,
        }
      : null;

    return {
      photoGeo,
      photoMat,
      chromoGeo,
      chromoMat,
      coronaGeo,
      coronaMat,
      veilGeo,
      veilMat,
      promGeos,
      promMat,
      raysGeo,
      raysMat,
      disk,
      nebula,
      companion,
    };
  }, [star, sdoTex]);

  useEffect(() => {
    return () => {
      bundle.photoGeo.dispose();
      bundle.photoMat.dispose();
      bundle.chromoGeo.dispose();
      bundle.chromoMat.dispose();
      bundle.coronaGeo.dispose();
      bundle.coronaMat.dispose();
      bundle.veilGeo.dispose();
      bundle.veilMat.dispose();
      bundle.promGeos.forEach((g) => g.dispose());
      bundle.promMat.dispose();
      bundle.raysGeo.dispose();
      bundle.raysMat.dispose();
      if (bundle.disk) {
        bundle.disk.geo.dispose();
        bundle.disk.mat.dispose();
      }
      if (bundle.nebula) {
        bundle.nebula.geo.dispose();
        bundle.nebula.mat.dispose();
      }
      if (bundle.companion) {
        bundle.companion.geo.dispose();
        bundle.companion.mat.dispose();
        bundle.companion.haloGeo.dispose();
        bundle.companion.haloMat.dispose();
      }
    };
  }, [bundle]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    scaleRef.current = THREE.MathUtils.damp(scaleRef.current, 1.0, 3.6, dt);
    if (groupRef.current) {
      groupRef.current.scale.setScalar(scaleRef.current);
    }

    if (photoMeshRef.current) {
      photoMeshRef.current.rotation.y += star.profile.rotationSpeed * dt * 0.65;
    }
    if (raysRef.current) {
      raysRef.current.quaternion.copy(state.camera.quaternion);
    }
    if (diskMeshRef.current) {
      diskMeshRef.current.rotation.y += dt * 0.035;
    }

    bundle.photoMat.uniforms.uTime.value = t;
    bundle.chromoMat.uniforms.uTime.value = t;
    bundle.coronaMat.uniforms.uTime.value = t;
    bundle.veilMat.uniforms.uTime.value = t;
    bundle.promMat.uniforms.uTime.value = t;
    bundle.raysMat.uniforms.uTime.value = t;

    if (bundle.disk) {
      bundle.disk.mat.uniforms.uTime.value = t;
    }
    if (bundle.nebula) {
      bundle.nebula.mat.uniforms.uTime.value = t;
    }
    if (bundle.companion && companionGroupRef.current) {
      const c = bundle.companion.spec;
      const orbitR = star.closeupRadius * c.orbitRatio;
      const ang = t * c.speed + c.phase;
      companionGroupRef.current.position.set(
        Math.cos(ang) * orbitR,
        Math.sin(ang) * Math.sin(c.inclination) * orbitR,
        Math.sin(ang) * Math.cos(c.inclination) * orbitR
      );
      bundle.companion.mat.uniforms.uTime.value = t;
      bundle.companion.haloMat.uniforms.uTime.value = t;
      bundle.companion.haloMat.uniforms.uOpacity.value = 0.42;
      if (companionHaloRef.current) {
        companionHaloRef.current.quaternion.copy(state.camera.quaternion);
      }
    }
  });

  return (
    <group ref={groupRef} position={star.position}>
      {/* Optional 3D reflection nebula, bow-shock arc, or mass-loss envelope */}
      {bundle.nebula && (
        <mesh
          geometry={bundle.nebula.geo}
          material={bundle.nebula.mat}
          rotation={[bundle.nebula.tiltX, bundle.nebula.tiltY, bundle.nebula.tiltZ]}
          renderOrder={1}
        />
      )}

      {/* Turbulent boiling photosphere matched to real spectral class morphology */}
      <mesh ref={photoMeshRef} geometry={bundle.photoGeo} material={bundle.photoMat} />

      {/* Fiery chromosphere spicule rim */}
      <mesh geometry={bundle.chromoGeo} material={bundle.chromoMat} />

      {/* Tapered magnetic prominence loops */}
      <group scale={[star.closeupRadius, star.closeupRadius * star.profile.polarScale, star.closeupRadius]}>
        {bundle.promGeos.map((g, idx) => (
          <mesh key={idx} geometry={g} material={bundle.promMat} />
        ))}
      </group>

      {/* Raymarched volumetric corona */}
      <mesh geometry={bundle.coronaGeo} material={bundle.coronaMat} />

      {/* Extended soft outer corona veil */}
      <mesh geometry={bundle.veilGeo} material={bundle.veilMat} />

      {/* Optional circumstellar icy debris disk, dust torus, or gas ring */}
      {bundle.disk && (
        <mesh
          ref={diskMeshRef}
          geometry={bundle.disk.geo}
          material={bundle.disk.mat}
          rotation={[bundle.disk.tiltX, 0, bundle.disk.tiltZ]}
          renderOrder={4}
        />
      )}

      {/* Optional orbiting binary companion star */}
      {bundle.companion && (
        <group ref={companionGroupRef}>
          <mesh geometry={bundle.companion.geo} material={bundle.companion.mat} />
          <mesh
            ref={companionHaloRef}
            geometry={bundle.companion.haloGeo}
            material={bundle.companion.haloMat}
            renderOrder={5}
          />
        </group>
      )}

      {/* Billboarded flickering light rays */}
      <mesh ref={raysRef} geometry={bundle.raysGeo} material={bundle.raysMat} renderOrder={3} />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Individual Gifted Star Far Beacon + Invisible Raycast Hit Sphere           */
/* -------------------------------------------------------------------------- */

function GiftedStarMarker({
  star,
  isSelected,
  onSelect,
  onHover,
}: {
  star: GiftedStar;
  isSelected: boolean;
  onSelect: (star: GiftedStar) => void;
  onHover: (hover: HoverState) => void;
}) {
  const beaconRef = useRef<THREE.Mesh>(null);
  const hoveredRef = useRef(false);
  const hoverLerpRef = useRef(0);
  const opacityLerpRef = useRef(1);

  const { beaconGeo, beaconMat, hitGeo, hitMat } = useMemo(() => {
    const bGeo = new THREE.PlaneGeometry(star.beaconScale * 2.1, star.beaconScale * 2.1);
    const bMat = makeGiftedBeaconMaterial(star.accentHex, star.profile.seed);
    const hGeo = new THREE.SphereGeometry(Math.max(star.beaconScale * 0.72, 1.8), 12, 12);
    const hMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    return { beaconGeo: bGeo, beaconMat: bMat, hitGeo: hGeo, hitMat: hMat };
  }, [star]);

  useEffect(() => {
    return () => {
      beaconGeo.dispose();
      beaconMat.dispose();
      hitGeo.dispose();
      hitMat.dispose();
    };
  }, [beaconGeo, beaconMat, hitGeo, hitMat]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const cam = state.camera;

    beaconMat.uniforms.uTime.value = t;
    hoverLerpRef.current = THREE.MathUtils.damp(
      hoverLerpRef.current,
      hoveredRef.current ? 1 : 0,
      7.5,
      dt
    );
    beaconMat.uniforms.uHover.value = hoverLerpRef.current;

    if (beaconRef.current) {
      beaconRef.current.quaternion.copy(cam.quaternion);
      _vA.set(star.position[0], star.position[1], star.position[2]);
      const dist = cam.position.distanceTo(_vA);
      // Scale slightly up at very long distances so gifted stars remain effortless to spot
      const distScale = THREE.MathUtils.clamp(dist / 52, 0.58, 1.95);
      beaconRef.current.scale.setScalar(distScale);

      const targetOp = isSelected ? 0 : THREE.MathUtils.smoothstep(dist, 5.5, 16.0);
      opacityLerpRef.current = THREE.MathUtils.damp(opacityLerpRef.current, targetOp, 5.5, dt);
      beaconMat.uniforms.uOpacity.value = opacityLerpRef.current;
    }
  });

  return (
    <group position={star.position}>
      <mesh
        ref={beaconRef}
        geometry={beaconGeo}
        material={beaconMat}
        visible={!isSelected}
        renderOrder={6}
      />
      <mesh
        geometry={hitGeo}
        material={hitMat}
        onPointerOver={(e) => {
          e.stopPropagation();
          hoveredRef.current = true;
          document.body.style.cursor = "pointer";
          onHover({ star, x: e.clientX, y: e.clientY });
        }}
        onPointerMove={(e) => {
          if (hoveredRef.current) {
            onHover({ star, x: e.clientX, y: e.clientY });
          }
        }}
        onPointerOut={() => {
          hoveredRef.current = false;
          document.body.style.cursor = "auto";
          onHover(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          onHover(null);
          document.body.style.cursor = "auto";
          onSelect(star);
        }}
      />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Spiral Galaxy Scene                                                   */
/* -------------------------------------------------------------------------- */

export default function SpiralGalaxyScene({
  selectedStar,
  onSelectStar,
  onHoverStar,
  isMobile,
  reducedMotion,
  onReady,
}: SceneProps) {
  const { camera, gl } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const tweensRef = useRef<gsap.core.Tween[]>([]);
  const readyFiredRef = useRef(false);
  const galaxyFadeRef = useRef(1.0);
  const [sdoTex, setSdoTex] = useState<THREE.Texture | null>(null);

  // Load real NASA SDO solar surface texture once for hyper-realistic close-up granulation
  useEffect(() => {
    let disposed = false;
    const loader = new THREE.TextureLoader();
    const tex = loader.load(
      "/textures/sun.jpg",
      (loaded) => {
        if (disposed) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.wrapS = THREE.RepeatWrapping;
        loaded.wrapT = THREE.RepeatWrapping;
        loaded.anisotropy = 4;
        setSdoTex(loaded);
        if (!readyFiredRef.current) {
          readyFiredRef.current = true;
          onReady();
        }
      },
      undefined,
      () => {
        if (!disposed && !readyFiredRef.current) {
          readyFiredRef.current = true;
          onReady();
        }
      }
    );

    const timer = window.setTimeout(() => {
      if (!disposed && !readyFiredRef.current) {
        readyFiredRef.current = true;
        onReady();
      }
    }, 900);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      tex.dispose();
    };
  }, [onReady]);

  // Procedural 4-arm spiral galaxy (82k desktop / 28k mobile), nebula clouds, distant starfield
  const sceneAssets = useMemo(() => {
    const dpr = Math.min(gl.getPixelRatio(), 2);
    const starCount = isMobile ? 28000 : 82000;

    const galaxyGeo = makeSpiralGalaxyGeometry(starCount, 58);
    const galaxyMat = makeSpiralGalaxyMaterial(dpr);

    const nebula = makeNebulaDustBundle(isMobile ? 96 : 165, 52);

    const deepGeo = makeDeepStarfieldGeometry(isMobile ? 2200 : 4200, 260);
    const deepMat = makeDeepStarfieldMaterial(dpr);

    return { galaxyGeo, galaxyMat, nebula, deepGeo, deepMat };
  }, [gl, isMobile]);

  useEffect(() => {
    return () => {
      sceneAssets.galaxyGeo.dispose();
      sceneAssets.galaxyMat.dispose();
      sceneAssets.nebula.geo.dispose();
      sceneAssets.nebula.mat.dispose();
      sceneAssets.nebula.tex.dispose();
      sceneAssets.deepGeo.dispose();
      sceneAssets.deepMat.dispose();
    };
  }, [sceneAssets]);

  // Kill active GSAP camera animations cleanly (used on user drag or new selection)
  const cancelCameraTweens = () => {
    tweensRef.current.forEach((tw) => tw.kill());
    tweensRef.current = [];
  };

  useEffect(() => {
    return () => cancelCameraTweens();
  }, []);

  // Cinematic GSAP fly-to / return choreography
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    cancelCameraTweens();

    const dur = reducedMotion ? 0.01 : 2.15;

    if (selectedStar) {
      const starPos = _vA.set(
        selectedStar.position[0],
        selectedStar.position[1],
        selectedStar.position[2]
      );

      // Compute graceful approach vector slightly elevated from galaxy center
      _vDir.copy(starPos).normalize();
      if (_vDir.lengthSq() < 0.01) _vDir.set(0, 0, 1);
      // Frame using each star's custom framingMult so disks, nebulae, bow-shocks & companions fit cleanly
      const dist = selectedStar.closeupRadius * (isMobile ? selectedStar.framingMult + 0.65 : selectedStar.framingMult);
      _vB
        .copy(starPos)
        .addScaledVector(_vDir, dist * 0.78)
        .add(new THREE.Vector3(-dist * 0.35, dist * 0.24, dist * 0.56));

      // Offset OrbitControls target subtly right in screen-space on desktop so burning star sits clear left-of-center beside the RTL card
      const targetPos = starPos.clone();
      if (!isMobile) {
        const viewDir = starPos.clone().sub(_vB).normalize();
        _vRight.crossVectors(viewDir, _vUp).normalize();
        targetPos.addScaledVector(_vRight, selectedStar.closeupRadius * (selectedStar.framingMult * 0.22));
      } else {
        targetPos.y -= selectedStar.closeupRadius * 0.68;
      }

      const t1 = gsap.to(camera.position, {
        x: _vB.x,
        y: _vB.y,
        z: _vB.z,
        duration: dur,
        ease: "power3.inOut",
      });
      const t2 = gsap.to(controls.target, {
        x: targetPos.x,
        y: targetPos.y,
        z: targetPos.z,
        duration: dur,
        ease: "power3.inOut",
      });
      tweensRef.current = [t1, t2];
    } else {
      const t1 = gsap.to(camera.position, {
        x: GALAXY_OVERVIEW_POS[0],
        y: GALAXY_OVERVIEW_POS[1],
        z: GALAXY_OVERVIEW_POS[2],
        duration: reducedMotion ? 0.01 : 1.95,
        ease: "power3.inOut",
      });
      const t2 = gsap.to(controls.target, {
        x: GALAXY_OVERVIEW_TARGET[0],
        y: GALAXY_OVERVIEW_TARGET[1],
        z: GALAXY_OVERVIEW_TARGET[2],
        duration: reducedMotion ? 0.01 : 1.95,
        ease: "power3.inOut",
      });
      tweensRef.current = [t1, t2];
    }
  }, [selectedStar, camera, isMobile, reducedMotion]);

  // Animate spiral galaxy, nebula dust & gentle ambient fade in close-up
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = reducedMotion ? 0 : state.clock.elapsedTime;

    sceneAssets.galaxyMat.uniforms.uTime.value = t;
    sceneAssets.nebula.mat.uniforms.uTime.value = t;

    const targetFade = selectedStar ? 0.28 : 1.0;
    galaxyFadeRef.current = THREE.MathUtils.damp(galaxyFadeRef.current, targetFade, 2.8, dt);
    sceneAssets.galaxyMat.uniforms.uFade.value = galaxyFadeRef.current;
    sceneAssets.nebula.mat.uniforms.uOpacity.value = selectedStar ? 0.045 : 0.145;
  });

  return (
    <>
      <color attach="background" args={["#020308"]} />

      {/* Subtle distant starfield backdrop sphere */}
      <points geometry={sceneAssets.deepGeo} material={sceneAssets.deepMat} />

      {/* 4-arm custom GLSL spiral galaxy */}
      <points geometry={sceneAssets.galaxyGeo} material={sceneAssets.galaxyMat} />

      {/* Soft layered nebula clouds & cosmic dust */}
      <points geometry={sceneAssets.nebula.geo} material={sceneAssets.nebula.mat} />

      {/* Interactive Gifted Stars (far glowing beacons + raycast pick spheres) */}
      {GIFTED_STARS.map((star) => (
        <GiftedStarMarker
          key={star.id}
          star={star}
          isSelected={selectedStar?.id === star.id}
          onSelect={onSelectStar}
          onHover={onHoverStar}
        />
      ))}

      {/* Hyper-realistic close-up 3D star sphere promoted on selection */}
      {selectedStar && <CloseUpStar star={selectedStar} sdoTex={sdoTex} />}

      {/* Smooth OrbitControls with damping & auto-rotation when idle */}
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.055}
        rotateSpeed={0.58}
        zoomSpeed={0.82}
        enablePan={!selectedStar}
        autoRotate={!selectedStar && !reducedMotion}
        autoRotateSpeed={0.28}
        minDistance={selectedStar ? selectedStar.closeupRadius * 1.9 : 14}
        maxDistance={selectedStar ? selectedStar.closeupRadius * 14 : 155}
        minPolarAngle={0.08}
        maxPolarAngle={Math.PI - 0.08}
        onStart={() => {
          cancelCameraTweens();
        }}
      />

      {/* Cinematic Post-Processing Pipeline */}
      <EffectComposer multisampling={0}>
        <Bloom
          mipmapBlur
          luminanceThreshold={0.34}
          intensity={1.12}
          radius={0.68}
        />
        <Vignette offset={0.28} darkness={0.58} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </>
  );
}
