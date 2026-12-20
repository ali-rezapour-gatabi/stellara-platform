import { useEffect, useState } from "react";
import * as THREE from "three";

/** تکسچر اختیاری از public/textures — اگر فایل نبود، null برمی‌گرداند */
export function useOptionalTexture(url: string, srgb = true) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let alive = true;
    let loaded: THREE.Texture | null = null;
    new THREE.TextureLoader().load(
      url,
      (t) => {
        if (!alive) {
          t.dispose();
          return;
        }
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = 8;
        loaded = t;
        setTex(t);
      },
      undefined,
      () => {},
    );
    return () => {
      alive = false;
      loaded?.dispose();
    };
  }, [url, srgb]);
  return tex;
}
