"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import SpiralGalaxyScene, { type HoverState } from "./SpiralGalaxyScene";
import GalaxyHUD from "./GalaxyHUD";
import {
  GIFTED_STARS,
  GALAXY_OVERVIEW_POS,
  type GiftedStar,
} from "./giftedStars";
import "./galaxy.css";

// Suppress Three.js r187 Clock deprecation warning triggered by R3F internals
const consoleFilterFlag = "__stellaraClockFiltered";
if (
  typeof window !== "undefined" &&
  !(window as unknown as Record<string, boolean>)[consoleFilterFlag]
) {
  (window as unknown as Record<string, boolean>)[consoleFilterFlag] = true;
  if (typeof THREE.setConsoleFunction === "function") {
    THREE.setConsoleFunction((type, message, ...params) => {
      if (
        typeof message === "string" &&
        message.includes("THREE.Clock") &&
        message.includes("deprecated")
      ) {
        return;
      }
      if (type === "warn") console.warn(message, ...params);
      else if (type === "error") console.error(message, ...params);
      else console.log(message, ...params);
    });
  }
}

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window === "undefined") return () => {};
      const mql = window.matchMedia(query);
      mql.addEventListener("change", cb);
      return () => mql.removeEventListener("change", cb);
    },
    () => (typeof window !== "undefined" ? window.matchMedia(query).matches : false),
    () => false
  );
}

type GiftedGalaxyAppProps = {
  initialStarId?: string | null;
};

export default function GiftedGalaxyApp({ initialStarId = null }: GiftedGalaxyAppProps) {
  const isMobile = useMediaQuery("(max-width: 820px)");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  const [selectedStar, setSelectedStar] = useState<GiftedStar | null>(() => {
    if (!initialStarId) return null;
    return GIFTED_STARS.find((s) => s.id === initialStarId) ?? null;
  });
  const [hoverState, setHoverState] = useState<HoverState>(null);
  const [ready, setReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const handleReady = useCallback(() => setReady(true), []);

  const syncUrlStar = useCallback((starId: string | null) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (starId) url.searchParams.set("star", starId);
    else url.searchParams.delete("star");
    window.history.replaceState({}, "", url.toString());
  }, []);

  const handleSelectStar = useCallback(
    (star: GiftedStar) => {
      setHoverState(null);
      setSelectedStar(star);
      syncUrlStar(star.id);
    },
    [syncUrlStar]
  );

  const handleBackToGalaxy = useCallback(() => {
    setHoverState(null);
    setSelectedStar(null);
    syncUrlStar(null);
  }, [syncUrlStar]);

  const handleCycle = useCallback(
    (dir: 1 | -1) => {
      if (!selectedStar) {
        const first = dir === 1 ? GIFTED_STARS[0] : GIFTED_STARS[GIFTED_STARS.length - 1];
        handleSelectStar(first);
        return;
      }
      const idx = GIFTED_STARS.findIndex((s) => s.id === selectedStar.id);
      const nextIdx = (idx + dir + GIFTED_STARS.length) % GIFTED_STARS.length;
      handleSelectStar(GIFTED_STARS[nextIdx]);
    },
    [selectedStar, handleSelectStar]
  );

  // Keyboard navigation: Escape returns to galaxy, arrows cycle gifted stars
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.key === "Escape" && selectedStar) {
        handleBackToGalaxy();
      } else if (e.key === "ArrowLeft") {
        handleCycle(1);
      } else if (e.key === "ArrowRight") {
        handleCycle(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedStar, handleBackToGalaxy, handleCycle]);

  return (
    <main className="sg-root">
      {/* Loading overlay while WebGL shaders & textures initialize */}
      <div className={`sg-loader ${ready ? "is-ready" : ""}`} aria-hidden={ready}>
        <div className="sg-loader-brand">STELLARA</div>
        <div className="sg-loader-bar" />
        <div className="sg-loader-sub">در حال بارگذاری کهکشان…</div>
      </div>

      {/* WebGL Canvas */}
      {!contextLost ? (
        <div className="sg-canvas-wrap">
          <Canvas
            dpr={isMobile ? [1, 1.5] : [1, 2]}
            camera={{
              position: GALAXY_OVERVIEW_POS,
              fov: isMobile ? 52 : 44,
              near: 0.1,
              far: 600,
            }}
            gl={{
              antialias: true,
              powerPreference: "high-performance",
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.0,
            }}
            onCreated={({ gl }) => {
              const canvas = gl.domElement;
              const onLost = (ev: Event) => {
                ev.preventDefault();
                setContextLost(true);
              };
              const onRestored = () => {
                setContextLost(false);
              };
              canvas.addEventListener("webglcontextlost", onLost, false);
              canvas.addEventListener("webglcontextrestored", onRestored, false);
            }}
          >
            <SpiralGalaxyScene
              selectedStar={selectedStar}
              onSelectStar={handleSelectStar}
              onHoverStar={setHoverState}
              isMobile={isMobile}
              reducedMotion={reducedMotion}
              onReady={handleReady}
            />
          </Canvas>
        </div>
      ) : (
        <div className="sg-fallback">
          <div className="sg-loader-brand">STELLARA</div>
          <p className="text-sm text-slate-300">
            اتصال گرافیکی WebGL متوقف شد. لطفاً صفحه را دوباره بارگذاری کنید.
          </p>
        </div>
      )}

      {/* HUD & Dedication Card */}
      <GalaxyHUD
        selectedStar={selectedStar}
        hoverState={hoverState}
        onSelectStar={handleSelectStar}
        onBackToGalaxy={handleBackToGalaxy}
        onCycle={handleCycle}
      />
    </main>
  );
}
