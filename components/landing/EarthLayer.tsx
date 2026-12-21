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
  // Textures uploaded with SRGBColorSpace are hardware-decoded to linear on WebGL2!
  vec3 albedo;
  if (uHasDay > 0.5) {
    albedo = texture2D(uDay, vUv).rgb;
  } else {
    float n = fbm(vObj * 2.2);
    float lat = abs(vObj.y);
    float landMask = smoothstep(0.50, 0.54, n);
    vec3 ocean = mix(vec3(0.002, 0.015, 0.055), vec3(0.005, 0.032, 0.11), smoothstep(0.2, 0.5, n));
    vec3 land = mix(vec3(0.018, 0.058, 0.018), vec3(0.14, 0.10, 0.05), smoothstep(0.54, 0.72, n));
    albedo = mix(ocean, land, landMask);
    albedo = mix(albedo, vec3(0.68, 0.74, 0.82), smoothstep(0.82, 0.92, lat));
  }

  vec3 geomN = normalize(vWN);
  vec3 N = uHasNormal > 0.5
    ? perturbNormal(geomN, vWP, vUv, texture2D(uNormal, vUv).xyz, 1.38)
    : geomN;
  vec3 V = normalize(cameraPosition - vWP);
  vec3 L = normalize(uSunDir);

  float waterMask = uHasSpec > 0.5
    ? texture2D(uSpec, vUv).r
    : smoothstep(0.02, 0.10, albedo.b - albedo.r);

  // Subtle multi-octave wind ripple normal perturbation on oceans so sun glint dances authentically
  if (waterMask > 0.25) {
    vec3 wpDir = normalize(vObj);
    float w1 = noise(wpDir * 135.0 + vec3(uCloudOffset * 80.0, 0.0, -uCloudOffset * 55.0)) - 0.5;
    float w2 = noise(wpDir * 240.0 - vec3(0.0, uCloudOffset * 65.0, uCloudOffset * 40.0)) - 0.5;
    vec3 tX = normalize(cross(vec3(0.0, 1.0, 0.001), geomN));
    vec3 tY = cross(geomN, tX);
    N = normalize(N + (tX * w1 + tY * w2) * 0.032 * waterMask);
  }

  // Soft 2-tap cloud shadows cast onto oceans and continents
  float cloudShadow = 1.0;
  if (uHasClouds > 0.5) {
    vec2 cuv = vec2(fract(vUv.x + uCloudOffset), vUv.y);
    vec2 sunTan = vec2(-dot(L, cross(vec3(0.0, 1.0, 0.0), geomN)), -L.y);
    float cd1 = texture2D(uClouds, vec2(fract(cuv.x + sunTan.x * 0.0028), clamp(cuv.y + sunTan.y * 0.0016, 0.0, 1.0))).r;
    float cd2 = texture2D(uClouds, vec2(fract(cuv.x + sunTan.x * 0.0052), clamp(cuv.y + sunTan.y * 0.0028, 0.0, 1.0))).r;
    float cd = cd1 * 0.65 + cd2 * 0.35;
    cloudShadow = 1.0 - smoothstep(0.16, 0.86, cd) * 0.58;
  }

  float geomNdl = dot(geomN, L);
  float ndl = dot(N, L);
  float dayAmt = smoothstep(-0.10, 0.16, geomNdl);
  float diff = clamp((ndl + 0.02) / 1.02, 0.0, 1.0) * smoothstep(-0.08, 0.12, geomNdl);

  // Deeper sapphire-cobalt oceans matching Earth-in-space reference photography
  albedo = mix(albedo * 0.94, albedo * vec3(0.68, 0.88, 1.24), waterMask * 0.46);

  // Crisp Cook-Torrance GGX sun glint strictly on oceans not occluded by thick cloud decks
  float rough = mix(0.9, 0.145, waterMask);
  vec3 H = normalize(L + V);
  float D = distributionGGX(max(dot(N, H), 0.0), rough);
  float F = 0.022 + 0.978 * pow(clamp(1.0 - max(dot(V, H), 0.0), 0.0, 1.0), 5.0) * mix(0.12, 1.0, waterMask);
  float spec = D * F * max(ndl, 0.0) * smoothstep(-0.03, 0.12, geomNdl) * mix(0.04, 1.15, waterMask) * cloudShadow;

  vec3 sunCol = vec3(1.0, 0.98, 0.94) * 2.25;
  vec3 dayLin = albedo * (0.004 + diff * sunCol * cloudShadow) + sunCol * spec * 0.58;

  // Authentic Black Marble city lights (true dark ocean floors, warm sodium/LED clusters under clouds)
  vec3 nightLin = albedo * 0.0012;
  if (uHasNight > 0.5) {
    vec3 rawNight = texture2D(uNight, vUv).rgb;
    float lum = dot(rawNight, vec3(0.2126, 0.7152, 0.0722));
    float mask = smoothstep(0.035, 0.22, lum);
    float cloudDim = 1.0;
    if (uHasClouds > 0.5) {
      vec2 cuv = vec2(fract(vUv.x + uCloudOffset), vUv.y);
      cloudDim = 1.0 - smoothstep(0.28, 0.88, texture2D(uClouds, cuv).r) * 0.68;
    }
    vec3 cityTint = mix(vec3(1.0, 0.56, 0.18), vec3(1.0, 0.84, 0.58), smoothstep(0.18, 0.72, lum));
    nightLin += cityTint * pow(mask, 1.35) * 1.24 * cloudDim;
  }

  vec3 colLin = mix(nightLin, dayLin, dayAmt);

  // Subtle Rayleigh horizon aerial perspective + warm sunset terminator band (linear HDR)
  float twilight = exp(-pow((geomNdl + 0.015) * 6.8, 2.0));
  colLin += vec3(0.48, 0.15, 0.04) * twilight * 0.11;

  float mu = max(dot(geomN, V), 0.0);
  float rim = pow(1.0 - mu, 3.6);
  vec3 skyScat = vec3(0.14, 0.44, 1.0);
  colLin += skyScat * rim * (0.015 + 0.62 * smoothstep(-0.22, 0.42, geomNdl));

  gl_FragColor = vec4(max(colLin, 0.0), 1.0);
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
  vec2 sunShift = vec2(
    dot(normalize(uSunDir), cross(vec3(0.0, 1.0, 0.0), normalize(vWN))) * 0.0024,
    normalize(uSunDir).y * 0.0014
  );
  float c;
  float cSun;
  if (uHasClouds > 0.5) {
    c = texture2D(uClouds, vUv).r;
    cSun = texture2D(uClouds, vec2(fract(vUv.x + sunShift.x), clamp(vUv.y + sunShift.y, 0.0, 1.0))).r;
  } else {
    c = smoothstep(0.54, 0.82, fbm(vObj * 3.0 + vec3(uTime * 0.008, 0.0, 0.0)));
    cSun = c;
  }
  vec3 N = normalize(vWN);
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(cameraPosition - vWP);
  float ndl = dot(N, L);
  // 2-tap self-shadowing gives cumulus bands crisp 3D depth
  float selfShadow = clamp(1.0 - (cSun - c) * 2.4, 0.48, 1.24);
  float day = smoothstep(-0.10, 0.22, ndl);
  float twi = exp(-pow((ndl + 0.01) * 6.4, 2.0));
  float forwardSilver = pow(max(dot(-V, L), 0.0), 5.0) * (1.0 - c * 0.5) * 0.35;
  vec3 dayCol = vec3(0.98, 0.99, 1.0) * (0.14 + max(ndl, 0.0) * 1.72 * selfShadow + forwardSilver);
  vec3 litCol = mix(vec3(0.002, 0.004, 0.009), dayCol, day);
  litCol += vec3(0.85, 0.34, 0.12) * twi * 0.28 * selfShadow;
  gl_FragColor = vec4(max(litCol, 0.0), smoothstep(0.08, 0.88, c) * 0.94);
}`;

const innerAtmoFrag = /* glsl */ `
uniform vec3 uSunDir;
varying vec3 vWN;
varying vec3 vWP;
void main() {
  vec3 N = normalize(vWN);
  vec3 V = normalize(cameraPosition - vWP);
  vec3 L = normalize(uSunDir);
  float mu = max(dot(N, V), 0.0);
  float ndl = dot(N, L);
  float fresnel = pow(1.0 - mu, 3.2);
  float dayLit = smoothstep(-0.22, 0.35, ndl);
  float twi = exp(-pow((ndl + 0.02) * 5.8, 2.0));
  vec3 blue = vec3(0.16, 0.48, 1.0);
  vec3 gold = vec3(1.0, 0.48, 0.18);
  vec3 col = mix(blue, gold, clamp(twi * 0.65, 0.0, 0.72));
  float alpha = fresnel * (dayLit * 0.58 + twi * 0.34);
  gl_FragColor = vec4(col * (0.95 + dayLit * 0.45), clamp(alpha, 0.0, 0.72));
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
        toneMapped: true,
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
        toneMapped: true,
      }),
    [sunDir],
  );

  const innerAtmoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSunDir: { value: sunDir } },
        vertexShader: earthVert,
        fragmentShader: innerAtmoFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: true,
      }),
    [sunDir],
  );

  const atmoMat = useMemo(
    () =>
      makeAtmosphereMaterial({
        sunPos: sunDir,
        isDir: true,
        color: "#4d98ff",
        sunsetColor: "#ff7e3d",
        intensity: 1.12,
        mie: 0.48,
      }),
    [sunDir],
  );

  const moonMat = useMemo(
    () =>
      makePlanetPBRMaterial({
        lightPos: moonLight,
        isDir: false,
        roughness: 0.97,
        ambient: 0.008,
        airless: true,
        bumpStrength: 1.45,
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
    moonMat.uniforms.uColor.value.set(moonTex ? "#ffffff" : "#9c9994");
    moonMat.uniforms.uEarthshineAmt.value = 0.04;
  }, [day, night, normalTex, specTex, cloudTex, moonTex, earthMat, cloudMat, moonMat]);

  useEffect(
    () => () => {
      earthMat.dispose();
      cloudMat.dispose();
      innerAtmoMat.dispose();
      atmoMat.dispose();
      moonMat.dispose();
    },
    [earthMat, cloudMat, innerAtmoMat, atmoMat, moonMat],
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
      moon.current.rotation.y = Math.atan2(-tmp.x, -tmp.z);
      moonMat.uniforms.uEarthshineDir.value.copy(tmp).negate().normalize();
    }
    moonLight.copy(sunDir).multiplyScalar(1000);
    sunSprite.current?.position.copy(sunDir).multiplyScalar(175);
    sunFlare.current?.position.copy(sunDir).multiplyScalar(175);
  });

  return (
    <group ref={root}>
      {/* پخ‌شدگی قطبی واقعی زمین (f = 0.00335) در دستگاه استوایی */}
      <group scale={[1, 1 - 0.00335, 1]}>
        <mesh ref={earth} material={earthMat} onClick={pick("earth-close")} {...hover}>
          <sphereGeometry args={[1, 160, 128]} />
        </mesh>
        <mesh ref={clouds} material={cloudMat} scale={1.011} raycast={noRay}>
          <sphereGeometry args={[1, 112, 96]} />
        </mesh>
        <mesh material={innerAtmoMat} scale={1.019} raycast={noRay}>
          <sphereGeometry args={[1, 96, 80]} />
        </mesh>
        <mesh material={atmoMat} scale={1.046} raycast={noRay}>
          <sphereGeometry args={[1, 80, 64]} />
        </mesh>
      </group>

      <mesh ref={moon} material={moonMat} scale={0.2727} onClick={pick("moon")} {...hover}>
        <sphereGeometry args={[1, 96, 80]} />
      </mesh>

      <sprite ref={sunSprite} scale={[26, 26, 1]} raycast={noRay}>
        <spriteMaterial map={glow} color="#fff7ea" transparent opacity={0.95} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={true} />
      </sprite>
      <sprite ref={sunFlare} scale={[68, 68, 1]} raycast={noRay}>
        <spriteMaterial map={spikes} color="#fff0d8" transparent opacity={0.24} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={true} />
      </sprite>
    </group>
  );
}
