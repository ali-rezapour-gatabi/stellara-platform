"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { gmst, moonDirection, sunDirection } from "./data";
import { hover, nav, pick } from "./nav";
import { GLSL_NOISE, glowTexture, makeLitMaterial, spikeTexture } from "./materials";
import { useOptionalTexture } from "./useOptionalTexture";
import { noRay } from "./ui3d";

const earthVert = /* glsl */ `
varying vec2 vUv; varying vec3 vWN; varying vec3 vWP; varying vec3 vObj;
void main() {
  vUv = uv;
  vObj = normalize(position);
  vWN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const earthFrag = /* glsl */ `
uniform vec3 uSunDir;
uniform sampler2D uDay; uniform sampler2D uNight;
uniform float uHasDay; uniform float uHasNight;
varying vec2 vUv; varying vec3 vWN; varying vec3 vWP; varying vec3 vObj;
${GLSL_NOISE}
void main() {
  vec3 base;
  if (uHasDay > 0.5) {
    base = texture2D(uDay, vUv).rgb;
  } else {
    float n = fbm(vObj * 2.2);
    float lat = abs(vObj.y);
    float landMask = smoothstep(0.50, 0.54, n);
    vec3 ocean = mix(vec3(0.005, 0.04, 0.16), vec3(0.015, 0.14, 0.36), smoothstep(0.2, 0.5, n));
    vec3 land = mix(vec3(0.05, 0.2, 0.05), vec3(0.4, 0.31, 0.16), smoothstep(0.54, 0.72, n));
    base = mix(ocean, land, landMask);
    base = mix(base, vec3(0.85, 0.9, 0.95), smoothstep(0.8, 0.9, lat));
  }
  vec3 N = normalize(vWN);
  vec3 V = normalize(cameraPosition - vWP);
  float ndl = dot(N, uSunDir);
  float dayAmt = smoothstep(-0.08, 0.25, ndl);
  float oceanMask = smoothstep(0.0, 0.12, base.b - base.r);
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(N, H), 0.0), 90.0) * oceanMask;
  vec3 lit = base * (0.03 + max(ndl, 0.0) * 1.2) + spec * vec3(1.0, 0.95, 0.85) * 0.55;
  vec3 nightCol = uHasNight > 0.5 ? texture2D(uNight, vUv).rgb * 1.7 : vec3(0.0);
  vec3 col = mix(base * 0.015 + nightCol, lit, dayAmt);
  float twi = exp(-pow(ndl * 5.0, 2.0));
  col += vec3(1.0, 0.42, 0.18) * twi * 0.1 * (0.3 + base);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col += vec3(0.25, 0.5, 1.0) * rim * (0.12 + 0.8 * smoothstep(-0.3, 0.5, ndl));
  gl_FragColor = vec4(col, 1.0);
}`;

const atmoVert = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying vec3 vWN;
void main() {
  vN = normalize(normalMatrix * normal);
  vWN = normalize(mat3(modelMatrix) * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const atmoFrag = /* glsl */ `
uniform vec3 uSunDir; varying vec3 vN; varying vec3 vV; varying vec3 vWN;
void main() {
  float t = clamp(-dot(normalize(vN), normalize(vV)), 0.0, 1.0);
  float a = smoothstep(0.0, 0.33, t);
  a = a * a;
  float sun = smoothstep(-0.3, 0.45, dot(normalize(vWN), uSunDir));
  gl_FragColor = vec4(vec3(0.25, 0.5, 1.0) * 1.5, a * sun * 0.9);
}`;

const cloudFrag = /* glsl */ `
uniform vec3 uSunDir; uniform sampler2D uClouds; uniform float uHasClouds; uniform float uTime;
varying vec2 vUv; varying vec3 vWN; varying vec3 vObj;
${GLSL_NOISE}
void main() {
  float c = uHasClouds > 0.5
    ? texture2D(uClouds, vUv).r
    : smoothstep(0.55, 0.8, fbm(vObj * 3.0 + vec3(uTime * 0.01, 0.0, 0.0)));
  float lit = max(dot(normalize(vWN), uSunDir), 0.0) * 1.1 + 0.02;
  gl_FragColor = vec4(vec3(lit), c * 0.85);
}`;

export default function EarthLayer() {
  const root = useRef<THREE.Group>(null);
  const earth = useRef<THREE.Mesh>(null);
  const clouds = useRef<THREE.Mesh>(null);
  const moon = useRef<THREE.Mesh>(null);
  const sunSprite = useRef<THREE.Sprite>(null);
  const sunFlare = useRef<THREE.Sprite>(null);

  const day = useOptionalTexture("/textures/earth_day.jpg");
  const night = useOptionalTexture("/textures/earth_night.jpg");
  const cloudTex = useOptionalTexture("/textures/earth_clouds.jpg");
  const moonTex = useOptionalTexture("/textures/moon.jpg");

  const sunDir = useMemo(() => new THREE.Vector3(1, 0, 0), []);
  const moonLight = useMemo(() => new THREE.Vector3(1000, 0, 0), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const glow = useMemo(() => glowTexture(), []);
  const spikes = useMemo(() => spikeTexture(), []);

  const earthMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: sunDir },
          uDay: { value: null as THREE.Texture | null },
          uNight: { value: null as THREE.Texture | null },
          uHasDay: { value: 0 },
          uHasNight: { value: 0 },
        },
        vertexShader: earthVert,
        fragmentShader: earthFrag,
      }),
    [sunDir],
  );
  const cloudMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: sunDir },
          uClouds: { value: null as THREE.Texture | null },
          uHasClouds: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: earthVert,
        fragmentShader: cloudFrag,
        transparent: true,
        depthWrite: false,
      }),
    [sunDir],
  );
  const atmoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSunDir: { value: sunDir } },
        vertexShader: atmoVert,
        fragmentShader: atmoFrag,
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
      }),
    [sunDir],
  );
  const moonMat = useMemo(() => makeLitMaterial({ lightPos: moonLight, ambient: 0.03 }), [moonLight]);

  useEffect(() => {
    earthMat.uniforms.uDay.value = day;
    earthMat.uniforms.uHasDay.value = day ? 1 : 0;
    earthMat.uniforms.uNight.value = night;
    earthMat.uniforms.uHasNight.value = night ? 1 : 0;
    cloudMat.uniforms.uClouds.value = cloudTex;
    cloudMat.uniforms.uHasClouds.value = cloudTex ? 1 : 0;
    moonMat.uniforms.uMap.value = moonTex;
    moonMat.uniforms.uHasMap.value = moonTex ? 1 : 0;
    moonMat.uniforms.uColor.value.set(moonTex ? "#ffffff" : "#b9b6b0");
  }, [day, night, cloudTex, moonTex, earthMat, cloudMat, moonMat]);

  useEffect(
    () => () => {
      earthMat.dispose();
      cloudMat.dispose();
      atmoMat.dispose();
      moonMat.dispose();
    },
    [earthMat, cloudMat, atmoMat, moonMat],
  );

  useFrame((state) => {
    const g = root.current;
    if (!g) return;
    g.visible = nav.mode === "earth";
    if (!g.visible) return;
    const t = state.clock.elapsedTime;

    sunDirection(nav.simMs, sunDir);
    const rot = gmst(nav.simMs);
    if (earth.current) earth.current.rotation.y = rot;
    if (clouds.current) clouds.current.rotation.y = rot + t * 0.002;
    cloudMat.uniforms.uTime.value = t;

    if (moon.current) {
      moonDirection(nav.simMs, tmp);
      moon.current.position.copy(tmp).multiplyScalar(16);
    }
    moonLight.copy(sunDir).multiplyScalar(1000);
    sunSprite.current?.position.copy(sunDir).multiplyScalar(150);
    sunFlare.current?.position.copy(sunDir).multiplyScalar(150);
  });

  return (
    <group ref={root}>
      <mesh ref={earth} material={earthMat} onClick={pick("earth-close")} {...hover}>
        <sphereGeometry args={[1, 96, 96]} />
      </mesh>
      <mesh ref={clouds} material={cloudMat} scale={1.012} raycast={noRay}>
        <sphereGeometry args={[1, 96, 96]} />
      </mesh>
      <mesh material={atmoMat} scale={1.07} raycast={noRay}>
        <sphereGeometry args={[1, 64, 64]} />
      </mesh>

      <mesh ref={moon} material={moonMat} scale={0.2727} onClick={pick("moon")} {...hover}>
        <sphereGeometry args={[1, 48, 48]} />
      </mesh>

      <sprite ref={sunSprite} scale={[60, 60, 1]} raycast={noRay}>
        <spriteMaterial map={glow} color="#ffd9a0" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite ref={sunFlare} scale={[170, 170, 1]} raycast={noRay}>
        <spriteMaterial map={spikes} color="#ffe2b8" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}
