"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import Rig from "./Rig";
import DeepSpaceEnv from "./DeepSpaceEnv";
import EarthLayer from "./EarthLayer";
import SolarLayer from "./SolarLayer";
import StarsLayer from "./StarsLayer";
import GalaxyLayer from "./GalaxyLayer";
import { OBJECT_MAP } from "./data";
import { nav } from "./nav";
import { useNavSelector } from "./useNav";

// @react-three/fiber 9.x still creates `new THREE.Clock()` internally, and three r183+
// warns that Clock is deprecated in favor of Timer. Filter out only that warning and
// forward all other three.js log/warn/error calls to the browser console.
if (typeof window !== "undefined") {
  THREE.setConsoleFunction((type, message, ...params) => {
    if (type === "warn" && message.includes("Clock: This module has been deprecated")) return;
    console[type](message, ...params);
  });
}

function ReadySignal({ onReady }: { onReady: () => void }) {
  const n = useRef(0);
  useFrame(() => {
    n.current += 1;
    if (n.current === 4) onReady();
  });
  return null;
}

/** حلقه‌ی انتخاب دور جرم انتخاب‌شده */
function Reticle() {
  const ref = useRef<THREE.Group>(null);
  const show = useNavSelector((n) => {
    const o = n.selected ? OBJECT_MAP[n.selected] : null;
    return !!o && o.layer === n.mode && !o.catalogStarId;
  });
  useFrame(() => {
    const o = nav.selected ? OBJECT_MAP[nav.selected] : null;
    if (o && ref.current) o.pos(ref.current.position, nav.simMs);
  });
  return (
    <group ref={ref}>
      {show && (
        <Html center zIndexRange={[30, 0]} style={{ pointerEvents: "none" }}>
          <div className="ex-reticle" />
        </Html>
      )}
    </group>
  );
}

export default function ExplorerCanvas({ onReady }: { onReady: () => void }) {
  const mobile = useMemo(() => window.matchMedia("(max-width: 768px)").matches, []);
  return (
    <Canvas
      dpr={mobile ? [1, 1.5] : [1, 2]}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 0.96,
        outputColorSpace: THREE.SRGBColorSpace,
      }}
      camera={{ fov: 46, near: 0.15, far: 28000, position: [0, 2, 8] }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={["#02040a"]} />
      <Rig />
      <DeepSpaceEnv />
      <EarthLayer />
      <SolarLayer />
      <StarsLayer />
      <GalaxyLayer count={mobile ? 55000 : 150000} dustCount={mobile ? 2200 : 4400} />
      <Reticle />
      <ReadySignal onReady={onReady} />
      <EffectComposer multisampling={0}>
        <Bloom
          intensity={0.34}
          luminanceThreshold={1.04}
          luminanceSmoothing={0.26}
          mipmapBlur
          radius={0.52}
        />
        <Noise opacity={0.018} blendFunction={BlendFunction.SOFT_LIGHT} />
        <Vignette eskil={false} offset={0.36} darkness={0.46} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  );
}
