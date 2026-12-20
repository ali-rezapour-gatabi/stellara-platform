import { useEffect, useState } from "react";
import * as THREE from "three";

const cache = new Map<string, THREE.Texture>();
const pending = new Map<string, Promise<THREE.Texture | null>>();

function loadCached(url: string, srgb: boolean): Promise<THREE.Texture | null> {
  const key = `${url}|${srgb ? "srgb" : "lin"}`;
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  const inflight = pending.get(key);
  if (inflight) return inflight;

  const p = new Promise<THREE.Texture | null>((resolve) => {
    new THREE.TextureLoader().load(
      url,
      (t) => {
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = 8;
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.ClampToEdgeWrapping;
        t.needsUpdate = true;
        cache.set(key, t);
        pending.delete(key);
        resolve(t);
      },
      undefined,
      () => {
        pending.delete(key);
        resolve(null);
      },
    );
  });
  pending.set(key, p);
  return p;
}

/** تکسچر محلی از public/textures با کش مشترک — در صورت نبود فایل، null برمی‌گرداند */
export function useOptionalTexture(url: string | undefined, srgb = true) {
  const key = url ? `${url}|${srgb ? "srgb" : "lin"}` : "";
  const [state, setState] = useState<{ key: string; tex: THREE.Texture | null }>({
    key: "",
    tex: null,
  });

  useEffect(() => {
    if (!url || cache.has(key)) return;
    let alive = true;
    loadCached(url, srgb).then((t) => {
      if (alive && t) setState({ key, tex: t });
    });
    return () => {
      alive = false;
    };
  }, [url, srgb, key]);

  if (!key) return null;
  const cached = cache.get(key);
  if (cached) return cached;
  return state.key === key ? state.tex : null;
}
