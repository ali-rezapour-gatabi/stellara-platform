"use client";

import { Html } from "@react-three/drei";
import * as THREE from "three";

export const noRay: THREE.Object3D["raycast"] = () => {};

/** برچسب متنی شناور در صحنه */
export function Label({
  text,
  sub,
  dy = 0,
  tone,
}: {
  text: string;
  sub?: string;
  dy?: number;
  tone?: string;
}) {
  return (
    <Html center position={[0, dy, 0]} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
      <div className="ex-label" style={tone ? ({ "--c": tone } as React.CSSProperties) : undefined}>
        {text}
        {sub && <small>{sub}</small>}
      </div>
    </Html>
  );
}
