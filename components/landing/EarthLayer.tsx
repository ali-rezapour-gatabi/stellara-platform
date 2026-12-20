"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { gmst, moonDirection, sunDirection } from "./data";
import { hover, nav, pick } from "./nav";
import {
  GLSL_NOISE,
  glowTexture,
  makeAtmosphereMaterial,
  makePlanetPBRMaterial,
  spikeTexture,
} from "./materials";
import { useOptionalTexture } from "./useOptionalTexture";
import { noRay } from "./ui3d";

const earthVert = /* glsl */ `
varying vec2 vUv;
varying vec3 vWN;
varying vec3 vWP;
varying vec3 vObj;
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
uniform sampler2D uDay;
uniform sampler2D uNight;
uniform sampler2D uNormal;
uniform sampler2D uSpec;
uniform sampler2D uClouds;
uniform float uHasDay;
uniform float uHasNight;
uniform float uHasNormal;
uniform float uHasSpec;
uniform float uHasClouds;
uniform float uCloudOffset;
varying vec2 vUv;
varying vec3 vWN;
varying vec3 vWP;
varying vec3 vObj;
${GLSL_NOISE}

const float PI = 3.14159265;

float distributionGGX(float NdotH, float r) {
  float a = r * r;
  float a2 = a * a;
  float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
  return a2 / max(PI * d * d, 0.0001);
}

vec3 perturbNormal(vec3 N, vec3 pos, vec2 uv, vec3 mapN, float scale) {
  vec3 q0 = dFdx(pos);
  vec3 q1 = dFdy(pos);
  vec2 st0 = dFdx(uv);
  vec2 st1 = dFdy(uv);
  vec3 S = normalize(q0 * st1.t - q1 * st0.t + 1e-6);
  vec3 T = normalize(-q0 * st1.s + q1 * st0.s + 1e-6);
  mat3 tbn = mat3(S, T, N);
  vec3 n = mapN * 2.0 - 1.0;
  n.xy *= scale;
  return normalize(tbn * n);
}

void main() {
  vec3 base;
  if (uHasDay > 0.5) {
    base = texture2D(uDay, vUv).rgb;
  } else {
    float n = fbm(vObj * 2.2);
    float lat = abs(vObj.y);
    float landMask = smoothstep(0.50, 0.54, n);
    vec3 ocean = mix(vec3(0.008, 0.045, 0.16), vec3(0.02, 0.12, 0.32), smoothstep(0.2, 0.5, n));
    vec3 land = mix(vec3(0.06, 0.18, 0.06), vec3(0.36, 0.28, 0.16), smoothstep(0.54, 0.72, n));
    base = mix(ocean, land, landMask);
    base = mix(base, vec3(0.84, 0.88, 0.92), smoothstep(0.82, 0.92, lat));
  }

  vec3 albedo = pow(max(base, 0.0001), vec3(2.2));
  vec3 geomN = normalize(vWN);
  vec3 N = uHasNormal > 0.5
    ? perturbNormal(geomN, vWP, vUv, texture2D(uNormal, vUv).xyz, 1.15)
    : geomN;
  vec3 V = normalize(cameraPosition - vWP);
  vec3 L = normalize(uSunDir);

  float waterMask = uHasSpec > 0.5
    ? texture2D(uSpec, vUv).r
    : smoothstep(0.02, 0.14, base.b - base.r);

  // سایه‌ی نرم ابرها روی سطح زمین (با اختلاف چرخش لحظه‌ای ابرها)
  float cloudShadow = 1.0;
  if (uHasClouds > 0.5) {
    vec2 cuv = vec2(fract(vUv.x + uCloudOffset), vUv.y);
    // انحراف بسیار جزئی سایه در جهت مخالف خورشید برای عمق واقعی
    vec2 shift = vec2(-dot(L, cross(vec3(0.0, 1.0, 0.0), geomN)) * 0.0022, -L.y * 0.0012);
    float cd = texture2D(uClouds, vec2(fract(cuv.x + shift.x), clamp(cuv.y + shift.y, 0.0, 1.0))).r;
    cloudShadow = 1.0 - smoothstep(0.18, 0.88, cd) * 0.45;
  }

  float geomNdl = dot(geomN, L);
  float ndl = dot(N, L);
  float dayAmt = smoothstep(-0.10, 0.18, geomNdl);
  float diff = clamp((ndl + 0.03) / 1.03, 0.0, 1.0) * smoothstep(-0.12, 0.12, geomNdl);

  // بازتاب آینه‌ای اقیانوس‌ها با GGX (فقط روی آب، نه خشکی و نه زیر ابر ضخیم)
  float rough = mix(0.88, 0.16, waterMask);
  vec3 H = normalize(L + V);
  float D = distributionGGX(max(dot(N, H), 0.0), rough);
  float F = 0.02 + 0.98 * pow(clamp(1.0 - max(dot(V, H), 0.0), 0.0, 1.0), 5.0) * mix(0.15, 1.0, waterMask);
  float spec = D * F * max(ndl, 0.0) * smoothstep(-0.04, 0.12, geomNdl) * mix(0.06, 0.9, waterMask) * cloudShadow;

  vec3 sunCol = vec3(1.0, 0.98, 0.94) * 1.65;
  vec3 dayLin = albedo * (0.015 + diff * sunCol * cloudShadow) + sunCol * spec * 0.42;

  // حذف کف آبی تیره در نقشه‌ی Black Marble تا قاره‌ها در شب کاملاً واقعی و تاریک باشند
  vec3 nightLin = albedo * 0.008;
  if (uHasNight > 0.5) {
    vec3 rawNight = texture2D(uNight, vUv).rgb;
    float lum = dot(rawNight, vec3(0.299, 0.587, 0.114));
    float mask = smoothstep(0.10, 0.32, lum);
    // رنگ گرم چراغ‌های شهری (سدیم و LED)
    vec3 cityTint = mix(vec3(1.0, 0.72, 0.38), vec3(1.0, 0.9, 0.72), smoothstep(0.35, 0.85, lum));
    nightLin += cityTint * pow(mask, 1.25) * 0.95;
  }

  vec3 colLin = mix(nightLin, dayLin, dayAmt);

  // پراکندگی Rayleigh در امتداد خط غروب (Terminator) و لبه‌ی جو
  float twilight = exp(-pow((geomNdl + 0.02) * 6.0, 2.0));
  colLin += vec3(0.55, 0.22, 0.08) * twilight * 0.09;
  float rim = pow(1.0 - max(dot(geomN, V), 0.0), 3.6);
  colLin += vec3(0.18, 0.42, 0.95) * rim * (0.04 + 0.58 * smoothstep(-0.26, 0.42, geomNdl));

  vec3 col = pow(max(colLin, 0.0), vec3(1.0 / 2.2));
  gl_FragColor = vec4(col, 1.0);
}`;

const cloudFrag = /* glsl */ `
uniform vec3 uSunDir;
uniform sampler2D uClouds;
uniform float uHasClouds;
uniform float uTime;
varying vec2 vUv;
varying vec3 vWN;
varying vec3 vWP;
varying vec3 vObj;
${GLSL_NOISE}
void main() {
  float c = uHasClouds > 0.5
    ? texture2D(uClouds, vUv).r
    : smoothstep(0.54, 0.82, fbm(vObj * 3.0 + vec3(uTime * 0.008, 0.0, 0.0)));
  vec3 N = normalize(vWN);
  vec3 L = normalize(uSunDir);
  float ndl = dot(N, L);
  float day = smoothstep(-0.14, 0.25, ndl);
  float twi = exp(-pow((ndl + 0.02) * 5.8, 2.0));
  vec3 litCol = mix(vec3(0.015, 0.02, 0.03), vec3(0.96, 0.97, 0.99) * (0.28 + max(ndl, 0.0) * 1.15), day);
  litCol += vec3(0.9, 0.46, 0.22) * twi * 0.16;
  gl_FragColor = vec4(litCol, smoothstep(0.06, 0.92, c) * 0.88);
}`;

export default function EarthLayer() {
  const root = useRef<THREE.Group>(null);
  const earth = useRef<THREE.Mesh>(null);
  const clouds = useRef<THREE.Mesh>(null);
  const moon = useRef<THREE.Mesh>(null);
  const sunSprite = useRef<THREE.Sprite>(null);
  const sunFlare = useRef<THREE.Sprite>(null);

  const day = useOptionalTexture("/textures/earth_day.jpg", true);
  const night = useOptionalTexture("/textures/earth_night.png", true);
  const cloudTex = useOptionalTexture("/textures/earth_clouds.png", true);
  const normalTex = useOptionalTexture("/textures/earth_normal.jpg", false);
  const specTex = useOptionalTexture("/textures/earth_specular.jpg", false);
  const moonTex = useOptionalTexture("/textures/moon.jpg", true);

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
          uNormal: { value: null as THREE.Texture | null },
          uSpec: { value: null as THREE.Texture | null },
          uClouds: { value: null as THREE.Texture | null },
          uHasDay: { value: 0 },
          uHasNight: { value: 0 },
          uHasNormal: { value: 0 },
          uHasSpec: { value: 0 },
          uHasClouds: { value: 0 },
          uCloudOffset: { value: 0 },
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
      makeAtmosphereMaterial({
        sunPos: sunDir,
        isDir: true,
        color: "#4a90ff",
        sunsetColor: "#ff8c4c",
        intensity: 0.78,
        mie: 0.35,
      }),
    [sunDir],
  );

  const moonMat = useMemo(
    () =>
      makePlanetPBRMaterial({
        lightPos: moonLight,
        isDir: false,
        roughness: 0.96,
        ambient: 0.018, // Earthshine بسیار لطیف
        airless: true, // Lommel-Seeliger برای سنگ‌پوش بی‌هوای ماه
        bumpStrength: 0.9,
      }),
    [moonLight],
  );

  useEffect(() => {
    earthMat.uniforms.uDay.value = day;
    earthMat.uniforms.uHasDay.value = day ? 1 : 0;
    earthMat.uniforms.uNight.value = night;
    earthMat.uniforms.uHasNight.value = night ? 1 : 0;
    earthMat.uniforms.uNormal.value = normalTex;
    earthMat.uniforms.uHasNormal.value = normalTex ? 1 : 0;
    earthMat.uniforms.uSpec.value = specTex;
    earthMat.uniforms.uHasSpec.value = specTex ? 1 : 0;
    earthMat.uniforms.uClouds.value = cloudTex;
    earthMat.uniforms.uHasClouds.value = cloudTex ? 1 : 0;
    cloudMat.uniforms.uClouds.value = cloudTex;
    cloudMat.uniforms.uHasClouds.value = cloudTex ? 1 : 0;
    moonMat.uniforms.uMap.value = moonTex;
    moonMat.uniforms.uHasMap.value = moonTex ? 1 : 0;
    moonMat.uniforms.uColor.value.set(moonTex ? "#ffffff" : "#b3b0aa");
  }, [day, night, normalTex, specTex, cloudTex, moonTex, earthMat, cloudMat, moonMat]);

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
    const cloudDrift = t * 0.0014;
    if (earth.current) earth.current.rotation.y = rot;
    if (clouds.current) clouds.current.rotation.y = rot + cloudDrift;
    earthMat.uniforms.uCloudOffset.value = -cloudDrift / (Math.PI * 2);
    cloudMat.uniforms.uTime.value = t;

    if (moon.current) {
      moonDirection(nav.simMs, tmp);
      moon.current.position.copy(tmp).multiplyScalar(14);
      // قفل گرانشی واقعی ماه — یک سمت همواره رو به زمین است
      moon.current.rotation.y = Math.atan2(-tmp.x, -tmp.z);
    }
    moonLight.copy(sunDir).multiplyScalar(1000);
    sunSprite.current?.position.copy(sunDir).multiplyScalar(170);
    sunFlare.current?.position.copy(sunDir).multiplyScalar(170);
  });

  return (
    <group ref={root}>
      {/* پخ‌شدگی قطبی واقعی زمین (f = 0.00335) در دستگاه استوایی */}
      <group scale={[1, 1 - 0.00335, 1]}>
        <mesh ref={earth} material={earthMat} onClick={pick("earth-close")} {...hover}>
          <sphereGeometry args={[1, 128, 128]} />
        </mesh>
        <mesh ref={clouds} material={cloudMat} scale={1.011} raycast={noRay}>
          <sphereGeometry args={[1, 96, 96]} />
        </mesh>
        <mesh material={atmoMat} scale={1.045} raycast={noRay}>
          <sphereGeometry args={[1, 64, 64]} />
        </mesh>
      </group>

      <mesh ref={moon} material={moonMat} scale={0.2727} onClick={pick("moon")} {...hover}>
        <sphereGeometry args={[1, 64, 64]} />
      </mesh>

      <sprite ref={sunSprite} scale={[38, 38, 1]} raycast={noRay}>
        <spriteMaterial map={glow} color="#fff7e8" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite ref={sunFlare} scale={[95, 95, 1]} raycast={noRay}>
        <spriteMaterial map={spikes} color="#fff2dd" transparent opacity={0.26} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}
