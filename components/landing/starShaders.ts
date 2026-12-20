import * as THREE from "three";
import { GLSL_NOISE, seededRandom } from "./materials";
import type { CatalogStar } from "./catalog";

export type StarCompanion = {
  colorHex: string;
  temp: number;
  sizeRatio: number;
  orbitRatio: number;
  speed: number;
  inclination: number;
  phase: number;
  isWhiteDwarf?: boolean;
};

export type StarDisk = {
  innerRatio: number;
  outerRatio: number;
  colorHex: string;
  opacity: number;
  tiltX: number;
  tiltZ: number;
  kind: "debris" | "gas" | "dust";
};

export type StarProfile = {
  coolColor: string;
  baseColor: string;
  hotColor: string;
  limbColor: string;
  coronaColor: string;
  coronaOuterColor: string;
  cellScale: number;
  granuleContrast: number;
  spotAmount: number;
  spotScale: number;
  faculaeAmount: number;
  flowSpeed: number;
  displaceAmp: number;
  limbPower: number;
  polarScale: number;
  gravityDarkening: number;
  coronaScale: number;
  coronaIntensity: number;
  prominenceCount: number;
  prominenceColor: string;
  prominenceHeight: number;
  rotationSpeed: number;
  companions: StarCompanion[];
  disk?: StarDisk;
  isBinaryClose?: boolean;
  seed: number;
};

function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rgbFromTemp(tempK: number): {
  cool: THREE.Color;
  base: THREE.Color;
  hot: THREE.Color;
  limb: THREE.Color;
  corona: THREE.Color;
  coronaOuter: THREE.Color;
  prom: THREE.Color;
} {
  if (tempK < 3650) {
    return {
      cool: new THREE.Color("#290701"),
      base: new THREE.Color("#b83e16"),
      hot: new THREE.Color("#f09b4a"),
      limb: new THREE.Color("#6e1404"),
      corona: new THREE.Color("#d94c1a"),
      coronaOuter: new THREE.Color("#5c1406"),
      prom: new THREE.Color("#e85c22"),
    };
  }
  if (tempK < 4050) {
    return {
      cool: new THREE.Color("#360b02"),
      base: new THREE.Color("#c94e1c"),
      hot: new THREE.Color("#f5ae5b"),
      limb: new THREE.Color("#851d07"),
      corona: new THREE.Color("#e66224"),
      coronaOuter: new THREE.Color("#6e1a09"),
      prom: new THREE.Color("#f06e28"),
    };
  }
  if (tempK < 4950) {
    return {
      cool: new THREE.Color("#3d1606"),
      base: new THREE.Color("#d9782e"),
      hot: new THREE.Color("#f7c878"),
      limb: new THREE.Color("#8f330c"),
      corona: new THREE.Color("#e88435"),
      coronaOuter: new THREE.Color("#7a2a0e"),
      prom: new THREE.Color("#f28634"),
    };
  }
  if (tempK < 6100) {
    return {
      cool: new THREE.Color("#3b1a06"),
      base: new THREE.Color("#e0a143"),
      hot: new THREE.Color("#fae6ae"),
      limb: new THREE.Color("#9e4a12"),
      corona: new THREE.Color("#e89a38"),
      coronaOuter: new THREE.Color("#7d330e"),
      prom: new THREE.Color("#f07c28"),
    };
  }
  if (tempK < 7400) {
    return {
      cool: new THREE.Color("#4f341c"),
      base: new THREE.Color("#d8c29e"),
      hot: new THREE.Color("#f7f0df"),
      limb: new THREE.Color("#9c703c"),
      corona: new THREE.Color("#d9be8e"),
      coronaOuter: new THREE.Color("#785630"),
      prom: new THREE.Color("#e0a462"),
    };
  }
  if (tempK < 9400) {
    return {
      cool: new THREE.Color("#38568f"),
      base: new THREE.Color("#9ec0f5"),
      hot: new THREE.Color("#e6f0ff"),
      limb: new THREE.Color("#4b78c7"),
      corona: new THREE.Color("#7caeff"),
      coronaOuter: new THREE.Color("#294d94"),
      prom: new THREE.Color("#72a6ff"),
    };
  }
  if (tempK < 12000) {
    return {
      cool: new THREE.Color("#224285"),
      base: new THREE.Color("#82b0f7"),
      hot: new THREE.Color("#dfeeff"),
      limb: new THREE.Color("#3667cc"),
      corona: new THREE.Color("#639cff"),
      coronaOuter: new THREE.Color("#1f4294"),
      prom: new THREE.Color("#5b96ff"),
    };
  }
  return {
    cool: new THREE.Color("#143075"),
    base: new THREE.Color("#669af2"),
    hot: new THREE.Color("#d4e6ff"),
    limb: new THREE.Color("#2452bd"),
    corona: new THREE.Color("#4c88f5"),
    coronaOuter: new THREE.Color("#17378a"),
    prom: new THREE.Color("#4f8fff"),
  };
}

export function getStarProfile(star: CatalogStar): StarProfile {
  const sp = star.spectral_type || "";
  const T = star.temperature ?? 5800;
  const pal = rgbFromTemp(T);
  const seed = hashStr(star.id);

  const isRedSupergiant = star.id === "betelgeuse" || star.id === "antares" || (/M/.test(sp) && /Ia|Ib/.test(sp));
  const isBlueSupergiant = star.id === "rigel" || (/B|A/.test(sp) && /Ia/.test(sp));
  const isYellowSupergiant = star.id === "polaris" || star.id === "canopus";
  const isGiant = /III/.test(sp) || /II/.test(sp);
  const isHotB = /^B/.test(sp) || T >= 11000;
  const isWhiteA = /^A/.test(sp) || (T >= 7500 && T < 11000);

  let cellScale = 6.2;
  let granuleContrast = 0.65;
  let spotAmount = 0.34;
  let spotScale = 2.8;
  let faculaeAmount = 0.45;
  let flowSpeed = 0.22;
  let displaceAmp = 0.008;
  let limbPower = 0.52;
  let polarScale = 0.99;
  let gravityDarkening = 0.0;
  let coronaScale = 1.32;
  let coronaIntensity = 0.68;
  let prominenceCount = 5;
  let prominenceHeight = 0.26;
  let rotationSpeed = 0.14;
  const companions: StarCompanion[] = [];
  let disk: StarDisk | undefined;
  let isBinaryClose = false;

  if (isRedSupergiant) {
    cellScale = 2.1;
    granuleContrast = 0.92;
    spotAmount = 0.52;
    spotScale = 1.5;
    faculaeAmount = 0.65;
    flowSpeed = 0.18;
    displaceAmp = 0.048;
    limbPower = 0.85;
    coronaScale = 1.58;
    coronaIntensity = 0.9;
    prominenceCount = 9;
    prominenceHeight = 0.46;
    rotationSpeed = 0.05;
    disk = {
      innerRatio: 1.45,
      outerRatio: 2.55,
      colorHex: star.id === "antares" ? "#d94f26" : "#d95b26",
      opacity: 0.2,
      tiltX: 0.4,
      tiltZ: 0.28,
      kind: "dust",
    };
  } else if (isBlueSupergiant) {
    cellScale = 4.5;
    granuleContrast = 0.58;
    spotAmount = 0.18;
    spotScale = 2.2;
    faculaeAmount = 0.7;
    flowSpeed = 0.36;
    displaceAmp = 0.018;
    limbPower = 0.45;
    coronaScale = 1.46;
    coronaIntensity = 0.85;
    prominenceCount = 6;
    prominenceHeight = 0.34;
    rotationSpeed = 0.2;
  } else if (isYellowSupergiant) {
    cellScale = 4.8;
    granuleContrast = 0.66;
    spotAmount = 0.32;
    spotScale = 2.5;
    faculaeAmount = 0.52;
    flowSpeed = 0.24;
    displaceAmp = 0.014;
    limbPower = 0.56;
    coronaScale = 1.38;
    coronaIntensity = 0.72;
    prominenceCount = 6;
    prominenceHeight = 0.3;
    rotationSpeed = 0.1;
  } else if (isGiant) {
    cellScale = 3.2;
    granuleContrast = 0.78;
    spotAmount = 0.45;
    spotScale = 2.0;
    faculaeAmount = 0.55;
    flowSpeed = 0.2;
    displaceAmp = 0.024;
    limbPower = 0.68;
    coronaScale = 1.4;
    coronaIntensity = 0.74;
    prominenceCount = 7;
    prominenceHeight = 0.32;
    rotationSpeed = 0.08;
  } else if (isHotB) {
    cellScale = 5.6;
    granuleContrast = 0.52;
    spotAmount = 0.14;
    spotScale = 3.0;
    faculaeAmount = 0.76;
    flowSpeed = 0.42;
    displaceAmp = 0.01;
    limbPower = 0.42;
    coronaScale = 1.42;
    coronaIntensity = 0.82;
    prominenceCount = 5;
    prominenceHeight = 0.28;
    rotationSpeed = 0.32;
  } else if (isWhiteA) {
    cellScale = 6.8;
    granuleContrast = 0.48;
    spotAmount = 0.16;
    spotScale = 3.2;
    faculaeAmount = 0.6;
    flowSpeed = 0.3;
    displaceAmp = 0.007;
    limbPower = 0.46;
    coronaScale = 1.34;
    coronaIntensity = 0.68;
    prominenceCount = 4;
    prominenceHeight = 0.22;
    rotationSpeed = 0.28;
  }

  switch (star.id) {
    case "sun":
      cellScale = 7.2;
      granuleContrast = 0.72;
      spotAmount = 0.36;
      spotScale = 3.2;
      faculaeAmount = 0.55;
      prominenceCount = 7;
      prominenceHeight = 0.32;
      coronaScale = 1.38;
      coronaIntensity = 0.76;
      break;
    case "sirius":
      companions.push({
        colorHex: "#dceeff",
        temp: 25200,
        sizeRatio: 0.14,
        orbitRatio: 2.35,
        speed: 0.35,
        inclination: 0.52,
        phase: 0.4,
        isWhiteDwarf: true,
      });
      break;
    case "alpha-centauri":
      companions.push({
        colorHex: "#ffab5c",
        temp: 5260,
        sizeRatio: 0.74,
        orbitRatio: 2.65,
        speed: 0.28,
        inclination: 0.36,
        phase: 1.2,
      });
      break;
    case "capella":
      isBinaryClose = true;
      companions.push({
        colorHex: "#ffe199",
        temp: 5700,
        sizeRatio: 0.82,
        orbitRatio: 2.35,
        speed: 0.44,
        inclination: 0.28,
        phase: 0.0,
      });
      break;
    case "procyon":
      companions.push({
        colorHex: "#d8ebff",
        temp: 7740,
        sizeRatio: 0.13,
        orbitRatio: 2.15,
        speed: 0.38,
        inclination: -0.4,
        phase: 2.1,
        isWhiteDwarf: true,
      });
      break;
    case "achernar":
      polarScale = 0.68;
      gravityDarkening = 0.48;
      rotationSpeed = 0.55;
      disk = {
        innerRatio: 1.28,
        outerRatio: 2.4,
        colorHex: "#7db6ff",
        opacity: 0.32,
        tiltX: 0.15,
        tiltZ: 0.08,
        kind: "gas",
      };
      break;
    case "altair":
      polarScale = 0.79;
      gravityDarkening = 0.42;
      rotationSpeed = 0.48;
      break;
    case "regulus":
      polarScale = 0.77;
      gravityDarkening = 0.4;
      rotationSpeed = 0.5;
      companions.push({
        colorHex: "#ffd7a0",
        temp: 4600,
        sizeRatio: 0.32,
        orbitRatio: 2.8,
        speed: 0.24,
        inclination: 0.32,
        phase: 1.8,
      });
      break;
    case "vega":
      polarScale = 0.85;
      gravityDarkening = 0.3;
      rotationSpeed = 0.38;
      disk = {
        innerRatio: 1.65,
        outerRatio: 2.85,
        colorHex: "#9fbcf2",
        opacity: 0.26,
        tiltX: 0.22,
        tiltZ: -0.14,
        kind: "debris",
      };
      break;
    case "fomalhaut":
      disk = {
        innerRatio: 1.8,
        outerRatio: 2.72,
        colorHex: "#ffd2a3",
        opacity: 0.42,
        tiltX: 0.55,
        tiltZ: 0.22,
        kind: "debris",
      };
      break;
    case "antares":
      companions.push({
        colorHex: "#94c2ff",
        temp: 18500,
        sizeRatio: 0.24,
        orbitRatio: 2.7,
        speed: 0.22,
        inclination: -0.25,
        phase: 0.9,
      });
      break;
    case "spica":
      isBinaryClose = true;
      companions.push({
        colorHex: "#9dc6ff",
        temp: 20900,
        sizeRatio: 0.68,
        orbitRatio: 2.15,
        speed: 0.65,
        inclination: 0.16,
        phase: 0.0,
      });
      break;
    case "rigel":
      companions.push({
        colorHex: "#b8d4ff",
        temp: 11000,
        sizeRatio: 0.24,
        orbitRatio: 2.85,
        speed: 0.2,
        inclination: 0.35,
        phase: 2.5,
      });
      break;
    case "hadar":
      companions.push({
        colorHex: "#99c3ff",
        temp: 23000,
        sizeRatio: 0.62,
        orbitRatio: 2.3,
        speed: 0.42,
        inclination: 0.22,
        phase: 1.1,
      });
      break;
    case "acrux":
      companions.push({
        colorHex: "#a6cdff",
        temp: 26000,
        sizeRatio: 0.66,
        orbitRatio: 2.4,
        speed: 0.32,
        inclination: -0.35,
        phase: 0.7,
      });
      break;
    case "polaris":
      companions.push({
        colorHex: "#fff2d1",
        temp: 6900,
        sizeRatio: 0.28,
        orbitRatio: 2.65,
        speed: 0.22,
        inclination: 0.44,
        phase: 1.9,
      });
      break;
    default:
      break;
  }

  return {
    coolColor: `#${pal.cool.getHexString()}`,
    baseColor: `#${pal.base.getHexString()}`,
    hotColor: `#${pal.hot.getHexString()}`,
    limbColor: `#${pal.limb.getHexString()}`,
    coronaColor: `#${pal.corona.getHexString()}`,
    coronaOuterColor: `#${pal.coronaOuter.getHexString()}`,
    cellScale,
    granuleContrast,
    spotAmount,
    spotScale,
    faculaeAmount,
    flowSpeed,
    displaceAmp,
    limbPower,
    polarScale,
    gravityDarkening,
    coronaScale,
    coronaIntensity,
    prominenceCount,
    prominenceColor: `#${pal.prom.getHexString()}`,
    prominenceHeight,
    rotationSpeed,
    companions,
    disk,
    isBinaryClose,
    seed,
  };
}

const STELLAR_NOISE_EXTRA = /* glsl */ `
float ridgedFbm(vec3 p) {
  float f = 0.0;
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
    f += a * n * n;
    p *= 2.12;
    a *= 0.48;
  }
  return f;
}
float cellularGranules(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float minD = 1.0;
  float secD = 1.0;
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 cell = i + g;
        vec3 o = vec3(
          hash(cell + vec3(1.7, 9.2, 3.1)),
          hash(cell + vec3(8.3, 2.8, 5.7)),
          hash(cell + vec3(4.1, 6.4, 7.9))
        );
        vec3 r = g + o - f;
        float d = dot(r, r);
        if (d < minD) {
          secD = minD;
          minD = d;
        } else if (d < secD) {
          secD = d;
        }
      }
    }
  }
  float edge = clamp(sqrt(secD) - sqrt(minD), 0.0, 1.0);
  return smoothstep(0.0, 0.34, edge);
}
`;

export function makeStellarPhotosphereMaterial(profile: StarProfile) {
  const seedOff = ((profile.seed % 997) / 997) * 31.4;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seedOff },
      uCoolColor: { value: new THREE.Color(profile.coolColor) },
      uBaseColor: { value: new THREE.Color(profile.baseColor) },
      uHotColor: { value: new THREE.Color(profile.hotColor) },
      uLimbColor: { value: new THREE.Color(profile.limbColor) },
      uCellScale: { value: profile.cellScale },
      uGranuleContrast: { value: profile.granuleContrast },
      uSpotAmount: { value: profile.spotAmount },
      uSpotScale: { value: profile.spotScale },
      uFaculaeAmount: { value: profile.faculaeAmount },
      uFlowSpeed: { value: profile.flowSpeed },
      uDisplaceAmp: { value: profile.displaceAmp },
      uLimbPower: { value: profile.limbPower },
      uGravDark: { value: profile.gravityDarkening },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform float uCellScale;
      uniform float uFlowSpeed;
      uniform float uDisplaceAmp;
      varying vec3 vObj;
      varying vec3 vWN;
      varying vec3 vWP;
      ${GLSL_NOISE}
      void main() {
        vec3 nPos = normalize(position);
        float t = uTime * uFlowSpeed;
        float disp = fbm(nPos * (uCellScale * 0.55) + vec3(uSeed, t * 0.4, -t * 0.28)) - 0.5;
        vec3 displaced = position + normal * (disp * uDisplaceAmp * 2.0);
        vObj = nPos;
        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uCoolColor;
      uniform vec3 uBaseColor;
      uniform vec3 uHotColor;
      uniform vec3 uLimbColor;
      uniform float uCellScale;
      uniform float uGranuleContrast;
      uniform float uSpotAmount;
      uniform float uSpotScale;
      uniform float uFaculaeAmount;
      uniform float uFlowSpeed;
      uniform float uLimbPower;
      uniform float uGravDark;
      varying vec3 vObj;
      varying vec3 vWN;
      varying vec3 vWP;
      ${GLSL_NOISE}
      ${STELLAR_NOISE_EXTRA}

      vec3 diffRotate(vec3 p, float t) {
        float lat = p.y;
        float ang = t * (0.26 + 0.16 * (1.0 - lat * lat));
        float c = cos(ang);
        float s = sin(ang);
        return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
      }

      void main() {
        vec3 N = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        float mu = clamp(dot(N, V), 0.0, 1.0);

        float t = uTime * uFlowSpeed;
        vec3 p0 = diffRotate(normalize(vObj), t * 0.35) + vec3(uSeed, uSeed * 0.37, -uSeed * 0.51);

        vec3 warp = vec3(
          fbm(p0 * 2.4 + vec3(t * 0.18, 0.0, -t * 0.14)),
          fbm(p0 * 2.4 + vec3(4.3, t * 0.16, 2.1)),
          fbm(p0 * 2.4 + vec3(-2.7, 5.1, t * 0.17))
        ) - 0.5;

        vec3 pw = p0 + warp * 0.42;

        float macro = fbm(pw * (uCellScale * 0.45) + vec3(0.0, t * 0.12, 0.0));
        float granules = cellularGranules(pw * uCellScale + vec3(t * 0.09, -t * 0.06, t * 0.05));
        float fineTurb = ridgedFbm(pw * (uCellScale * 1.45) - vec3(t * 0.11, 0.0, t * 0.09));
        float micro = fbm(pw * (uCellScale * 3.1) + vec3(-t * 0.14, t * 0.1, 0.0));

        float plasma = mix(0.5, macro * 0.44 + granules * 0.36 + fineTurb * 0.20, uGranuleContrast);
        plasma += (micro - 0.5) * 0.22 * uGranuleContrast;

        float lat = abs(vObj.y);
        float spotBelt = smoothstep(0.04, 0.24, lat) * smoothstep(0.76, 0.38, lat);
        float spotNoise = fbm(pw * uSpotScale + vec3(11.4, -t * 0.05, 6.2));
        float spotThresh = mix(0.28, 0.42, spotBelt);
        float spotMask = smoothstep(spotThresh, spotThresh - 0.11, spotNoise) * uSpotAmount * (0.45 + 0.55 * spotBelt);
        float umbra = smoothstep(spotThresh - 0.05, spotThresh - 0.14, spotNoise) * uSpotAmount;

        float faculae = smoothstep(0.56, 0.78, fineTurb) * smoothstep(0.32, 0.54, spotNoise) * (1.0 - mu * 0.35) * uFaculaeAmount;

        vec3 col = mix(uCoolColor, uBaseColor, smoothstep(0.16, 0.56, plasma));
        col = mix(col, uHotColor, smoothstep(0.58, 0.94, plasma) * 0.72 + faculae * 0.32);

        vec3 penumbraCol = mix(uCoolColor, uBaseColor, 0.32);
        col = mix(col, penumbraCol, clamp(spotMask * 0.85, 0.0, 0.85));
        col = mix(col, uCoolColor * 0.58, clamp(umbra * 0.92, 0.0, 0.88));

        float grav = 1.0 - uGravDark * (1.0 - lat * lat) * 0.65;
        float polarBoost = mix(1.0, 1.18, uGravDark * lat * lat);
        col *= grav * polarBoost;

        float limbDark = mix(0.28, 1.0, pow(mu, uLimbPower + 0.12));
        vec3 chromoRim = mix(uLimbColor, uHotColor, 0.22) * pow(1.0 - mu, 3.0) * (0.42 + fineTurb * 0.4);
        col = mix(uLimbColor * (0.45 + 0.55 * col), col, smoothstep(0.0, 0.55, mu)) * limbDark;
        col += chromoRim * 0.58;

        // Calibrated luminance so detail stays crisp under ACES Filmic tone mapping
        col *= 0.94;
        // Subtle hot granulation peaks gently exceed 1.0 for controlled selective bloom
        float hotPeak = smoothstep(0.84, 0.99, plasma) * mu;
        col += uHotColor * (hotPeak * 0.24);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

export function makeStellarCoronaMaterial(profile: StarProfile) {
  const seedOff = ((profile.seed % 613) / 613) * 19.7;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seedOff },
      uInnerColor: { value: new THREE.Color(profile.coronaColor) },
      uOuterColor: { value: new THREE.Color(profile.coronaOuterColor) },
      uIntensity: { value: profile.coronaIntensity },
      uFlowSpeed: { value: profile.flowSpeed },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWN;
      varying vec3 vWP;
      varying vec3 vObj;
      void main() {
        vObj = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      uniform float uIntensity;
      uniform float uFlowSpeed;
      varying vec3 vWN;
      varying vec3 vWP;
      varying vec3 vObj;
      ${GLSL_NOISE}
      void main() {
        vec3 N = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        float ndv = max(-dot(N, V), 0.0);
        float edge = pow(1.0 - ndv, 2.2) * smoothstep(0.0, 0.38, ndv);

        float t = uTime * (0.25 + uFlowSpeed * 0.6);
        vec3 dir = normalize(vObj);
        float streamA = fbm(dir * 3.8 + vec3(uSeed, t * 0.45, -t * 0.32));
        float streamB = fbm(dir * 7.2 - vec3(t * 0.62, uSeed * 0.5, t * 0.35));
        float flare = smoothstep(0.32, 0.85, streamA * 0.6 + streamB * 0.4);

        vec3 col = mix(uOuterColor, uInnerColor, smoothstep(0.12, 0.76, ndv + flare * 0.2));
        float alpha = edge * (0.36 + flare * 0.62) * uIntensity;
        gl_FragColor = vec4(col * (0.85 + flare * 0.35), clamp(alpha, 0.0, 0.62));
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

export function createProminenceGeometry(count: number, height: number, seed: number): THREE.BufferGeometry[] {
  const rand = seededRandom(seed ^ 0x5f3759df);
  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const lat = (rand() - 0.5) * 1.15;
    const lon = rand() * Math.PI * 2;
    const span = 0.24 + rand() * 0.34;
    const tilt = (rand() - 0.5) * 0.9;
    const archH = height * (0.65 + rand() * 0.75);

    const aLat = lat - Math.sin(tilt) * span * 0.5;
    const aLon = lon - Math.cos(tilt) * span * 0.5;
    const bLat = lat + Math.sin(tilt) * span * 0.5;
    const bLon = lon + Math.cos(tilt) * span * 0.5;

    const sph = (la: number, lo: number, r: number) =>
      new THREE.Vector3(
        Math.cos(la) * Math.cos(lo) * r,
        Math.sin(la) * r,
        Math.cos(la) * Math.sin(lo) * r,
      );

    const p0 = sph(aLat, aLon, 0.97);
    const p3 = sph(bLat, bLon, 0.97);
    const mid = sph(lat, lon, 1.0).normalize();
    const side = new THREE.Vector3().subVectors(p3, p0).normalize();
    const p1 = p0.clone().addScaledVector(side, 0.06).addScaledVector(mid, archH * 0.92).setLength(1.0 + archH * 0.85);
    const p2 = p3.clone().addScaledVector(side, -0.06).addScaledVector(mid, archH * 0.92).setLength(1.0 + archH * 0.85);

    const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);
    const radius = 0.018 + rand() * 0.018;
    geos.push(new THREE.TubeGeometry(curve, 24, radius, 8, false));
  }
  return geos;
}

export function makeProminenceMaterial(colorHex: string, seed: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: (seed % 317) * 0.1 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vWP;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vWP;
      void main() {
        float arch = sin(vUv.x * 3.14159265);
        float flow = 0.5 + 0.5 * sin(vUv.x * 16.0 - uTime * 2.2 + uSeed * 6.0 + vUv.y * 6.28);
        float pulse = 0.72 + 0.28 * sin(uTime * 1.4 + uSeed * 11.0);
        vec3 V = normalize(cameraPosition - vWP);
        float soft = pow(max(abs(dot(normalize(vN), V)), 0.0), 0.75);
        vec3 col = mix(uColor, vec3(1.0, 0.9, 0.76), flow * arch * 0.32);
        float alpha = arch * soft * (0.22 + flow * 0.36) * pulse;
        gl_FragColor = vec4(col * 1.08, clamp(alpha, 0.0, 0.68));
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

export function makeDebrisDiskMaterial(disk: StarDisk, seed: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: (seed % 251) * 0.13 },
      uColor: { value: new THREE.Color(disk.colorHex) },
      uOpacity: { value: disk.opacity },
      uKind: { value: disk.kind === "gas" ? 1 : disk.kind === "dust" ? 2 : 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uKind;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        float r = vUv.x;
        float env = smoothstep(0.0, 0.22, r) * smoothstep(1.0, 0.25, r);
        vec3 p = vec3(cos(vUv.y * 6.2831 + uTime * 0.08), r * 3.0, sin(vUv.y * 6.2831 + uTime * 0.08));
        float n = fbm(p * (uKind > 1.5 ? 2.8 : 4.5) + vec3(uSeed));
        float band = uKind < 0.5 ? (0.65 + 0.35 * sin(r * 24.0)) : 1.0;
        float alpha = env * (0.35 + n * 0.85) * band * uOpacity;
        vec3 col = mix(uColor * 0.72, uColor * 1.32, n);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
      }`,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

export function makeAccretionDiskMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWP;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWP;
      ${GLSL_NOISE}
      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        if (r < 0.26 || r > 1.0) discard;
        float ang = atan(c.y, c.x);
        float spin = ang - uTime * (1.2 / (r + 0.12)) + r * 9.0;
        float streaks = fbm(vec3(cos(spin) * 3.0, r * 6.0, sin(spin) * 3.0));
        float ring = smoothstep(0.26, 0.34, r) * smoothstep(1.0, 0.38, r);
        float innerHot = exp(-pow((r - 0.31) * 9.5, 2.0));
        vec3 coldCol = vec3(0.75, 0.22, 0.05);
        vec3 warmCol = vec3(1.0, 0.62, 0.24);
        vec3 hotCol = vec3(1.0, 0.95, 0.85);
        vec3 col = mix(coldCol, warmCol, smoothstep(0.25, 0.75, streaks + innerHot * 0.5));
        col = mix(col, hotCol, clamp(innerHot * 1.1 + streaks * 0.25, 0.0, 1.0));
        float beam = 0.78 + 0.35 * sin(ang + 0.8);
        float alpha = ring * (0.4 + streaks * 0.65) + innerHot * 0.65;
        gl_FragColor = vec4(col * beam * 1.45, clamp(alpha, 0.0, 0.96));
      }`,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

export function makeDiskRingGeo(inner: number, outer: number, segs = 96) {
  const g = new THREE.RingGeometry(inner, outer, segs, 1);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    const a = (Math.atan2(y, x) + Math.PI) / (Math.PI * 2);
    uv.setXY(i, (r - inner) / (outer - inner), a);
  }
  g.rotateX(-Math.PI / 2);
  return g;
}

/**
 * GPU-instanced animated photosphere shader for ALL 100 catalog stars.
 * Ensures every star shows boiling plasma granulation, spots, limb darkening,
 * and accurate spectral colors from frame 1 — zero hover required.
 */
export function makeInstancedPhotosphereMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aGranScale;
      attribute vec3 aCoolColor;
      attribute vec3 aBaseColor;
      attribute vec3 aHotColor;
      attribute vec3 aLimbColor;
      attribute float aBoost;

      varying vec3 vObjPos;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying float vSeed;
      varying float vGranScale;
      varying vec3 vCoolColor;
      varying vec3 vBaseColor;
      varying vec3 vHotColor;
      varying vec3 vLimbColor;
      varying float vBoost;

      void main() {
        vObjPos = normalize(position);
        vSeed = aSeed;
        vGranScale = aGranScale;
        vCoolColor = aCoolColor;
        vBaseColor = aBaseColor;
        vHotColor = aHotColor;
        vLimbColor = aLimbColor;
        vBoost = aBoost;

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec4 mvPos = viewMatrix * worldPos;
        vViewPos = -mvPos.xyz;
        mat3 instN = mat3(modelMatrix) * mat3(instanceMatrix);
        vNormalV = normalize(mat3(viewMatrix) * instN * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;

      varying vec3 vObjPos;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying float vSeed;
      varying float vGranScale;
      varying vec3 vCoolColor;
      varying vec3 vBaseColor;
      varying vec3 vHotColor;
      varying vec3 vLimbColor;
      varying float vBoost;

      ${GLSL_NOISE}

      void main() {
        vec3 p = vObjPos;
        vec3 N = normalize(vNormalV);
        vec3 V = normalize(vViewPos);
        float ndv = clamp(dot(N, V), 0.0, 1.0);

        float t = uTime * 0.08 + vSeed * 0.13;
        vec3 flow = vec3(t * 0.45, -t * 0.22, t * 0.31);

        // Two-octave boiling plasma granulation
        float g1 = fbm(p * vGranScale + flow + vec3(vSeed * 0.07));
        float g2 = fbm(p * (vGranScale * 2.2) - flow * 0.7 + vec3(-vSeed * 0.11));
        float plasma = clamp(g1 * 0.65 + g2 * 0.35, 0.0, 1.0);

        // Magnetic starspots & subtle bright faculae
        float spotMask = smoothstep(0.68, 0.88, fbm(p * 2.4 + vec3(vSeed * 0.19, t * 0.06, -vSeed * 0.09)));

        // Thermal color ramp
        vec3 col = mix(vCoolColor, vBaseColor, smoothstep(0.18, 0.56, plasma));
        col = mix(col, vHotColor, smoothstep(0.58, 0.92, plasma));
        col = mix(col, vCoolColor * 0.58, spotMask * 0.55);

        // Limb darkening toward edge + soft glowing chromospheric rim
        float limb = pow(ndv, 0.52);
        col = mix(vLimbColor, col, limb);
        float rim = pow(1.0 - ndv, 3.0);
        col += vHotColor * rim * 0.22;

        // Controlled HDR output tailored for ACES Filmic tone mapping
        float hotPeak = smoothstep(0.76, 1.0, plasma) * (1.0 - spotMask * 0.5);
        col = col * (0.88 + hotPeak * 0.36) * vBoost;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    toneMapped: true,
  });
}

/**
 * GPU-instanced volumetric corona sphere (BackSide additive) for ALL 100 stars.
 */
export function makeInstancedCoronaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute vec3 aCoronaColor;
      attribute float aBoost;

      varying vec3 vObjPos;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying float vSeed;
      varying vec3 vCoronaColor;
      varying float vBoost;

      void main() {
        vObjPos = normalize(position);
        vSeed = aSeed;
        vCoronaColor = aCoronaColor;
        vBoost = aBoost;

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec4 mvPos = viewMatrix * worldPos;
        vViewPos = -mvPos.xyz;
        mat3 instN = mat3(modelMatrix) * mat3(instanceMatrix);
        vNormalV = normalize(mat3(viewMatrix) * instN * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;

      varying vec3 vObjPos;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying float vSeed;
      varying vec3 vCoronaColor;
      varying float vBoost;

      ${GLSL_NOISE}

      void main() {
        vec3 N = normalize(vNormalV);
        vec3 V = normalize(vViewPos);
        // BackSide sphere: center behind star has -N·V near 1, outer limb near 0
        float core = clamp(dot(-N, V), 0.0, 1.0);
        float streamer = fbm(vObjPos * 3.8 + vec3(uTime * 0.09 + vSeed * 0.17, -uTime * 0.06, vSeed * 0.05));
        float halo = pow(core, 3.2) * (0.48 + streamer * 0.38) * vBoost;
        gl_FragColor = vec4(vCoronaColor * halo * 1.15, clamp(halo, 0.0, 0.72));
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/**
 * GPU-instanced camera-facing starlight beacon / diffraction flare quad.
 * Fades completely at close range so the photosphere stays razor-sharp,
 * and grows gracefully at vast distances so every distant star shines in its true color.
 */
export function makeInstancedFlareMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aWorldPos;
      attribute vec3 aFlareColor;
      attribute float aFlareSize;
      attribute float aFlareBoost;
      attribute float aSeed;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSeed;

      void main() {
        vUv = uv;
        vColor = aFlareColor;
        vSeed = aSeed;

        vec3 toCam = cameraPosition - aWorldPos;
        float camDist = length(toCam);

        // Hide flare completely inside close proximity so surface detail never washes out
        float farFade = smoothstep(aFlareSize * 1.35, aFlareSize * 3.2, camDist);

        // Slight angular floor so distant catalog stars remain cinematic clickable jewels
        float angScale = camDist * 0.048 * (0.58 + 0.55 * aFlareBoost);
        float quadSize = max(aFlareSize * 2.2, min(angScale, aFlareSize * 46.0));

        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = aWorldPos + (right * position.x + up * position.y) * quadSize;

        // Subtle atmospheric/optical twinkle feel scaled down for realism
        vAlpha = farFade * (0.72 + 0.28 * aFlareBoost);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSeed;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0) discard;

        // Soft glowing core + broad atmospheric scatter
        float core = exp(-r * r * 52.0);
        float mid = exp(-r * r * 11.5) * 0.52;
        float outer = pow(max(0.0, 1.0 - r), 3.4) * 0.16;

        // Delicate 4-point optical diffraction spikes
        float sx = exp(-abs(c.y) * 58.0) * pow(max(0.0, 1.0 - abs(c.x)), 2.2);
        float sy = exp(-abs(c.x) * 58.0) * pow(max(0.0, 1.0 - abs(c.y)), 2.2);
        float spikes = (sx + sy) * 0.26;

        float twinkle = 0.94 + 0.06 * sin(uTime * 1.6 + vSeed * 19.0);
        float lum = (core * 1.32 + mid + outer + spikes) * twinkle * vAlpha;

        vec3 col = mix(vColor, vec3(1.0, 0.98, 0.96), clamp(core * 0.72, 0.0, 1.0));
        gl_FragColor = vec4(col * lum, clamp(lum, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}
