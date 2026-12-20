"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import * as THREE from "three";
import { nav } from "./nav";
import { useNavSelector } from "./useNav";

export default function Rig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const bg = useRef<THREE.Group>(null);
  const center = useRef(new THREE.Vector3());
  const projRef = useRef({ fov: -1, near: -1, far: -1 });
  const mode = useNavSelector((n) => n.mode);

  // ورودی کاربر: چرخش آزاد ۳۶۰ درجه با کشیدن، زوم نرم با اسکرول/پینچ
  useEffect(() => {
    const el = gl.domElement;
    const pts = new Map<number, { x: number; y: number }>();
    let lastPinch = 0;

    const down = (e: PointerEvent) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      nav.markInteracted();
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        lastPinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (nav.flying || nav.detailStarId) return;
      if (pts.size === 1) {
        nav.goal.az -= dx * 0.0052;
        nav.goal.el = THREE.MathUtils.clamp(nav.goal.el + dy * 0.0052, -1.52, 1.52);
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinch > 0) nav.zoomBy(-Math.log(d / lastPinch));
        lastPinch = d;
      }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      lastPinch = 0;
    };
    const wheel = (e: WheelEvent) => {
      if (nav.detailStarId) return;
      e.preventDefault();
      nav.markInteracted();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      nav.zoomBy(THREE.MathUtils.clamp(dy, -90, 90) * 0.00145);
    };

    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    nav.tick(dt);
    const { cur, goal } = nav;

    if (nav.intro && !nav.flying) goal.az += dt * 0.05;
    if (nav.follow) nav.follow(goal.target, nav.simMs);

    const k = 1 - Math.exp(-dt * 5.2);
    cur.az += (goal.az - cur.az) * k;
    cur.el += (goal.el - cur.el) * k;
    cur.logd += (goal.logd - cur.logd) * k;
    cur.target.lerp(goal.target, 1 - Math.exp(-dt * 4.4));

    const targetFov = nav.flying ? 64 : nav.mode === "stars" && nav.followId ? 42 : 46;
    cur.fov += (targetFov - cur.fov) * (1 - Math.exp(-dt * 3.8));

    // در دسکتاپ، زمین هنگام معرفی به چپ می‌رود تا متن جا داشته باشد
    const aspect = size.width / size.height;
    const wantShift = nav.intro && aspect > 1.1 ? 0.3 : 0;
    nav.introShift += (wantShift - nav.introShift) * (1 - Math.exp(-dt * 3));

    const dist = Math.exp(cur.logd);
    const ce = Math.cos(cur.el);
    const c = center.current.copy(cur.target);
    c.x += Math.cos(cur.az) * nav.introShift * dist;
    c.z += -Math.sin(cur.az) * nav.introShift * dist;

    camera.position.set(
      c.x + Math.sin(cur.az) * ce * dist,
      c.y + Math.sin(cur.el) * dist,
      c.z + Math.cos(cur.az) * ce * dist,
    );
    camera.lookAt(c);

    // Near/far planes tuned for deep-space precision and zero clipping into star surfaces
    const nextNear = Math.max(0.15, Math.min(dist * 0.025, 2.0));
    const nextFar = Math.max(dist * 12 + 18000, 32000);
    const prev = projRef.current;
    if (
      Math.abs(cur.fov - prev.fov) > 1e-3 ||
      Math.abs(nextNear - prev.near) > 1e-3 ||
      Math.abs(nextFar - prev.far) > 1e-3
    ) {
      camera.fov = cur.fov;
      camera.near = nextNear;
      camera.far = nextFar;
      camera.updateProjectionMatrix();
      prev.fov = cur.fov;
      prev.near = nextNear;
      prev.far = nextFar;
    }

    bg.current?.position.copy(camera.position);
  }, -2);

  return (
    <group ref={bg}>
      {mode !== "stars" && (
        <Stars radius={300} depth={80} count={4200} factor={5.5} saturation={0.18} fade speed={0.25} />
      )}
    </group>
  );
}
