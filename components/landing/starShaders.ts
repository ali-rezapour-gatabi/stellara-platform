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
      cool: new THREE.Color("#1f0300"),
      base: new THREE.Color("#d93c08"),
      hot: new THREE.Color("#ffbe66"),
      limb: new THREE.Color("#8a1500"),
      corona: new THREE.Color("#ff661a"),
      coronaOuter: new THREE.Color("#521002"),
      prom: new THREE.Color("#ff6a1f"),
    };
  }
  if (tempK < 4050) {
    return {
      cool: new THREE.Color("#290600"),
      base: new THREE.Color("#e8550d"),
      hot: new THREE.Color("#ffd07a"),
      limb: new THREE.Color("#a82202"),
      corona: new THREE.Color("#ff7b24"),
      coronaOuter: new THREE.Color("#631603"),
      prom: new THREE.Color("#ff7c29"),
    };
  }
  if (tempK < 4950) {
    return {
      cool: new THREE.Color("#2b0d00"),
      base: new THREE.Color("#f08a18"),
      hot: new THREE.Color("#ffe799"),
      limb: new THREE.Color("#b34404"),
      corona: new THREE.Color("#ffa62b"),
      coronaOuter: new THREE.Color("#6e2903"),
      prom: new THREE.Color("#ff9924"),
    };
  }
  if (tempK < 6100) {
    return {
      cool: new THREE.Color("#2b1200"),
      base: new THREE.Color("#f2b41f"),
      hot: new THREE.Color("#fff7cf"),
      limb: new THREE.Color("#c26406"),
      corona: new THREE.Color("#ffbf38"),
      coronaOuter: new THREE.Color("#7a3c03"),
      prom: new THREE.Color("#ffa026"),
    };
  }
  if (tempK < 7400) {
    return {
      cool: new THREE.Color("#33200a"),
      base: new THREE.Color("#f5dca8"),
      hot: new THREE.Color("#ffffff"),
      limb: new THREE.Color("#bfa060"),
      corona: new THREE.Color("#ffebc2"),
      coronaOuter: new THREE.Color("#755b30"),
      prom: new THREE.Color("#ffd28a"),
    };
  }
  if (tempK < 9400) {
    return {
      cool: new THREE.Color("#07225e"),
      base: new THREE.Color("#4ba3ff"),
      hot: new THREE.Color("#f2fbff"),
      limb: new THREE.Color("#1f6bff"),
      corona: new THREE.Color("#6ec0ff"),
      coronaOuter: new THREE.Color("#0c328a"),
      prom: new THREE.Color("#70c4ff"),
    };
  }
  if (tempK < 12000) {
    return {
      cool: new THREE.Color("#041952"),
      base: new THREE.Color("#2c8fff"),
      hot: new THREE.Color("#ebfbff"),
      limb: new THREE.Color("#1159f2"),
      corona: new THREE.Color("#4fb3ff"),
      coronaOuter: new THREE.Color("#082b80"),
      prom: new THREE.Color("#5cbaff"),
    };
  }
  return {
    cool: new THREE.Color("#031345"),
    base: new THREE.Color("#1f7eff"),
    hot: new THREE.Color("#e0f7ff"),
    limb: new THREE.Color("#0d4ae6"),
    corona: new THREE.Color("#3aa3ff"),
    coronaOuter: new THREE.Color("#06236e"),
    prom: new THREE.Color("#45a8ff"),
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

  let cellScale = 6.8;
  let granuleContrast = 0.96;
  let spotAmount = 0.42;
  let spotScale = 2.9;
  let faculaeAmount = 0.72;
  let flowSpeed = 0.24;
  let displaceAmp = 0.009;
  let limbPower = 0.38;
  let polarScale = 0.99;
  let gravityDarkening = 0.0;
  let coronaScale = 1.48;
  let coronaIntensity = 0.92;
  let prominenceCount = 6;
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

export function makeStellarPhotosphereMaterial(profile: StarProfile, sdoTex?: THREE.Texture | null) {
  const seedOff = ((profile.seed % 997) / 997) * 31.4;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seedOff },
      uTex: { value: sdoTex ?? null },
      uHasTex: { value: sdoTex ? 1 : 0 },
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
        float disp = fbm(nPos * (uCellScale * 0.55) + vec3(uSeed, t * 0.36, -t * 0.25)) - 0.5;
        vec3 displaced = position + normal * (disp * uDisplaceAmp * 2.2);
        vObj = nPos;
        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform sampler2D uTex;
      uniform float uHasTex;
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
        float ang = t * (0.24 + 0.17 * (1.0 - lat * lat));
        float c = cos(ang);
        float s = sin(ang);
        return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
      }

      // Seam-free spherical equirectangular UV projection
      vec2 sphUv(vec3 dir) {
        float u = atan(dir.z, dir.x) * 0.15915494 + 0.5;
        float v = asin(clamp(dir.y, -1.0, 1.0)) * 0.31830989 + 0.5;
        return vec2(u, v);
      }

      void main() {
        vec3 N = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        float mu = clamp(dot(N, V), 0.0, 1.0);

        float t = uTime * uFlowSpeed;
        vec3 dir0 = normalize(vObj);
        vec3 p0 = diffRotate(dir0, t * 0.28) + vec3(uSeed, uSeed * 0.37, -uSeed * 0.51);

        // Dual-layer turbulent domain warping mimics boiling MHD plasma vortices
        vec3 warpA = vec3(
          fbm(p0 * 2.8 + vec3(t * 0.16, 0.0, -t * 0.12)),
          fbm(p0 * 2.8 + vec3(4.3, t * 0.14, 2.1)),
          fbm(p0 * 2.8 + vec3(-2.7, 5.1, t * 0.15))
        ) - 0.5;
        vec3 warpB = vec3(
          noise(p0 * 7.5 + warpA * 2.4 + vec3(t * 0.22, -t * 0.18, 0.0)),
          noise(p0 * 7.5 - warpA * 2.1 + vec3(1.9, t * 0.19, 3.3)),
          noise(p0 * 7.5 + warpA * 1.9 + vec3(-3.1, 2.4, t * 0.21))
        ) - 0.5;
        vec3 pw = p0 + warpA * 0.48 + warpB * 0.16;

        // Hyper-crisp boiling granulation: bright rounded convection cells + dark intergranular lanes + blazing filaments
        float macro = fbm(pw * (uCellScale * 0.58) + vec3(0.0, t * 0.11, 0.0));
        float cellEdge = cellularGranules(pw * (uCellScale * 1.32) + vec3(t * 0.09, -t * 0.06, t * 0.05));
        float granules = 1.0 - cellEdge;
        float ridges = ridgedFbm(pw * (uCellScale * 2.25) - vec3(t * 0.14, 0.0, t * 0.11));
        float microSpark = ridgedFbm(pw * (uCellScale * 5.2) + vec3(-t * 0.20, t * 0.15, 0.0));

        float contrast = max(uGranuleContrast, 0.85);
        float procPlasma = mix(
          0.5,
          macro * 0.22 + granules * 0.30 + ridges * 0.28 + microSpark * 0.20,
          contrast
        );

        // Blend real NASA SDO /textures/sun.jpg only for the Sun, amplified with sharp procedural convection
        float plasma = procPlasma;
        if (uHasTex > 0.5) {
          vec3 sdoDirA = diffRotate(dir0, t * 0.045 + uSeed * 0.1);
          vec3 sdoDirB = diffRotate(dir0, -t * 0.032 + uSeed * 0.37 + 1.57);
          vec2 uvA = sphUv(normalize(sdoDirA + warpA * 0.08));
          vec2 uvB = sphUv(normalize(sdoDirB - warpA * 0.05));
          vec3 texA = texture2D(uTex, uvA).rgb;
          vec3 texB = texture2D(uTex, uvB).rgb;
          float lumA = dot(texA, vec3(0.2126, 0.7152, 0.0722));
          float lumB = dot(texB, vec3(0.2126, 0.7152, 0.0722));
          float poleFade = 1.0 - smoothstep(0.76, 0.96, abs(dir0.y));
          float sdo = clamp(pow((lumA * 0.65 + lumB * 0.35) * 1.48, 1.3), 0.0, 1.0);
          plasma = mix(procPlasma, sdo * 0.45 + procPlasma * 0.65, 0.58 * poleFade);
        }

        // Sharp dark magnetic convective troughs & sunspot pores
        float lat = abs(dir0.y);
        float spotBelt = smoothstep(0.04, 0.22, lat) * smoothstep(0.78, 0.34, lat);
        float spotNoise = fbm(pw * (uSpotScale * 1.25) + vec3(11.4, -t * 0.05, 6.2));
        float spotThresh = mix(0.28, 0.42, spotBelt);
        float penumbra = (1.0 - smoothstep(spotThresh - 0.11, spotThresh + 0.02, spotNoise)) * uSpotAmount * (0.45 + 0.55 * spotBelt);
        float umbra = (1.0 - smoothstep(spotThresh - 0.14, spotThresh - 0.04, spotNoise)) * uSpotAmount * (0.45 + 0.55 * spotBelt);
        float striation = 0.58 + 0.42 * ridgedFbm(pw * (uCellScale * 4.4));

        // Intense white-hot magnetic faculae & swirling solar flare veins
        float flareVeins = smoothstep(0.46, 0.78, ridges * 0.7 + microSpark * 0.3) * uFaculaeAmount;
        float coreBurst = smoothstep(0.68, 0.94, macro * 0.55 + ridges * 0.45) * (0.55 + 0.45 * mu);

        // High-dynamic-range blackbody thermal ramp: deep obsidian-colored convective troughs -> incandescent white peaks
        float pSharp = clamp(pow(clamp(plasma, 0.0, 1.0), 1.42) * 1.38, 0.0, 1.0);
        vec3 col = mix(uCoolColor * 0.48, uBaseColor * 1.15, smoothstep(0.08, 0.46, pSharp));
        col = mix(col, uHotColor * 1.48, smoothstep(0.48, 0.84, pSharp) * 0.88 + flareVeins * 0.38);

        // Dark convective lanes / pores for genuine photographic texture (prevents smooth plastic sphere look)
        float darkLane = 1.0 - smoothstep(0.10, 0.42, cellEdge * 0.42 + pSharp * 0.58);
        col = mix(col, uCoolColor * 0.16, darkLane * 0.72);
        vec3 penCol = mix(uCoolColor * 0.72, uBaseColor * 0.52, striation * 0.65);
        col = mix(col, penCol, clamp(penumbra * 0.92, 0.0, 0.88));
        col = mix(col, uCoolColor * 0.06, clamp(umbra * 0.96, 0.0, 0.94));

        // Von Zeipel gravity darkening for rapid oblate rotators (Achernar, Altair, Regulus, Vega)
        float grav = 1.0 - uGravDark * (1.0 - lat * lat) * 0.68;
        float polarBoost = mix(1.0, 1.24, uGravDark * lat * lat);
        col *= grav * polarBoost;

        // Luminous Eddington edge (avoid muddy dark brown borders) + incandescent spicule chromosphere flare
        float limbDark = mix(0.44, 1.0, pow(mu, max(uLimbPower, 0.28)));
        col = mix(uLimbColor * (0.65 + 0.55 * col), col, smoothstep(0.0, 0.48, mu)) * limbDark;

        float spicule = ridgedFbm(dir0 * 32.0 + vec3(t * 0.45, -t * 0.35, t * 0.22));
        vec3 chromoRim = mix(uBaseColor * 1.45, uHotColor * 1.85, 0.58) * pow(1.0 - mu, 3.0) * (0.65 + spicule * 1.15);
        col += chromoRim * 1.18;

        // Crisp HDR incandescent white-hot plasma hotspots trigger selective Bloom cleanly against black space
        float hotPeak = smoothstep(0.68, 0.96, pSharp) * (1.0 - umbra * 0.88);
        col += uHotColor * (hotPeak * 0.82 + coreBurst * 0.36 + flareVeins * 0.28);

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }`,
    toneMapped: true,
  });
}

/** Tight fiery chromospheric spicule shell hugging the photosphere limb */
export function makeChromosphereRimMaterial(profile: StarProfile) {
  const seedOff = ((profile.seed % 499) / 499) * 14.3;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seedOff },
      uLimbColor: { value: new THREE.Color(profile.limbColor) },
      uHotColor: { value: new THREE.Color(profile.hotColor) },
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
      uniform vec3 uLimbColor;
      uniform vec3 uHotColor;
      uniform float uFlowSpeed;
      varying vec3 vWN;
      varying vec3 vWP;
      varying vec3 vObj;
      ${GLSL_NOISE}
      ${STELLAR_NOISE_EXTRA}
      void main() {
        vec3 N = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        float ndv = max(dot(N, V), 0.0);
        float rim = pow(1.0 - ndv, 3.4);
        float t = uTime * (0.34 + uFlowSpeed * 0.75);
        float spikes = ridgedFbm(normalize(vObj) * 30.0 + vec3(uSeed, t * 0.65, -t * 0.48));
        float veil = fbm(normalize(vObj) * 11.0 - vec3(t * 0.28, uSeed * 0.5, t * 0.22));
        float mask = rim * (0.45 + spikes * 1.25) * (0.52 + veil * 0.58);
        vec3 col = mix(uLimbColor * 1.25, uHotColor * 1.75, clamp(spikes * 0.72, 0.0, 1.0));
        gl_FragColor = vec4(col * 1.55, clamp(mask * 0.92, 0.0, 0.92));
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/** True 12-step volumetric raymarched MHD corona shell (genuine 3D parallax when orbiting 360°) */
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
      varying vec3 vCenter;
      varying vec3 vWorldPos;
      varying float vOuterR;
      void main() {
        vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vCenter = c.xyz;
        vWorldPos = wp.xyz;
        vOuterR = max(length(wp.xyz - c.xyz), 0.001);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      uniform float uIntensity;
      uniform float uFlowSpeed;
      varying vec3 vCenter;
      varying vec3 vWorldPos;
      varying float vOuterR;
      ${GLSL_NOISE}
      void main() {
        vec3 center = vCenter;
        float rOuter = max(vOuterR, 0.001);
        float rInner = rOuter * 0.62;

        vec3 ro = cameraPosition - center;
        vec3 rd = normalize(vWorldPos - cameraPosition);

        // Ray-sphere intersection against outer corona shell
        float b = dot(ro, rd);
        float cOut = dot(ro, ro) - rOuter * rOuter;
        float discOut = b * b - cOut;
        if (discOut <= 0.0) discard;
        float sOut = sqrt(discOut);
        float tStart = max(0.0, -b - sOut);
        float tEnd = -b + sOut;

        // Clip ray against opaque photosphere core so back half never bleeds through star
        float cIn = dot(ro, ro) - rInner * rInner;
        float discIn = b * b - cIn;
        if (discIn > 0.0) {
          float tHitCore = -b - sqrt(discIn);
          if (tHitCore > 0.0) tEnd = min(tEnd, tHitCore);
        }

        if (tEnd <= tStart) discard;

        float tAnim = uTime * (0.16 + uFlowSpeed * 0.38);
        float dt = (tEnd - tStart) / 10.0;
        vec3 acc = vec3(0.0);
        float totalDens = 0.0;

        for (int i = 0; i < 10; i++) {
          float t = tStart + (float(i) + 0.5) * dt;
          vec3 p = ro + rd * t;
          float r = length(p);
          float h = clamp((r - rInner) / max(rOuter - rInner, 0.001), 0.0, 1.0);
          vec3 dir = p / max(r, 0.001);

          // Sharp radial MHD coronal streamer jets fanning outward like reference Golden Star
          float swirl = h * 0.28;
          vec3 sd = normalize(vec3(
            dir.x * cos(swirl) - dir.z * sin(swirl),
            dir.y,
            dir.x * sin(swirl) + dir.z * cos(swirl)
          ));
          float plumeA = fbm(sd * 5.8 + vec3(uSeed, tAnim * 0.36, -tAnim * 0.28));
          float plumeB = fbm(sd * 14.5 - vec3(tAnim * 0.62, uSeed * 0.4, h * 1.8));
          float streamer = pow(smoothstep(0.24, 0.82, plumeA * 0.52 + plumeB * 0.48), 1.45);

          float falloff = pow(1.0 - h, 2.35);
          float dens = falloff * (0.14 + streamer * 1.08);
          vec3 col = mix(uInnerColor * 1.55, uOuterColor * 0.88, pow(h, 0.78));
          acc += col * dens;
          totalDens += dens;
        }

        float stepNorm = dt / max(rOuter, 0.001);
        vec3 finalCol = acc * stepNorm * 1.28 * uIntensity;
        float alpha = clamp(totalDens * stepNorm * 0.78 * uIntensity, 0.0, 0.76);
        gl_FragColor = vec4(finalCol, alpha);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/** Delicate extended K-corona solar-wind streamer veil fading smoothly into deep space */
export function makeOuterCoronaVeilMaterial(profile: StarProfile) {
  const seedOff = ((profile.seed % 389) / 389) * 11.1;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seedOff },
      uColor: { value: new THREE.Color(profile.coronaOuterColor) },
      uHot: { value: new THREE.Color(profile.coronaColor) },
      uIntensity: { value: profile.coronaIntensity * 0.26 },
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
      uniform vec3 uColor;
      uniform vec3 uHot;
      uniform float uIntensity;
      varying vec3 vWN;
      varying vec3 vWP;
      varying vec3 vObj;
      ${GLSL_NOISE}
      void main() {
        vec3 V = normalize(cameraPosition - vWP);
        float core = clamp(dot(-normalize(vWN), V), 0.0, 1.0);
        float rays = fbm(normalize(vObj) * 3.4 + vec3(uSeed, uTime * 0.04, -uTime * 0.03));
        float fineRays = fbm(normalize(vObj) * 8.2 - vec3(uTime * 0.06, uSeed, 0.0));
        float streamer = smoothstep(0.26, 0.85, rays * 0.6 + fineRays * 0.4);
      float falloff = pow(core, 4.6) * (0.22 + streamer * 0.58) * uIntensity;
      vec3 col = mix(uColor, uHot, pow(core, 2.6) * 0.34);
      gl_FragColor = vec4(col * falloff, clamp(falloff, 0.0, 0.32));
      }`,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/** Tapered wispy magnetic plasma prominence arches (replaces uniform macaroni tubes) */
function buildTaperedArchGeometry(
  curve: THREE.CubicBezierCurve3,
  tabularSegs: number,
  radialSegs: number,
  baseRadius: number,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tabularSegs, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tabularSegs; i++) {
    const t = i / tabularSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Taper smoothly down to razor-fine magnetic footpoints at both ends, fuller at crest
    const env = Math.pow(Math.sin(t * Math.PI), 0.72);
    const r = Math.max(0.0018, baseRadius * (0.28 + env * 1.15));

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = -Math.cos(theta);
      // Slight ribbon flattening along binormal for authentic wispy sheet look
      const rx = r * cosT;
      const ry = r * sinT * 1.45;
      const nx = N.x * rx + B.x * ry;
      const ny = N.y * rx + B.y * ry;
      const nz = N.z * rx + B.z * ry;
      positions.push(p.x + nx, p.y + ny, p.z + nz);
      const invLen = 1 / Math.max(Math.hypot(nx, ny, nz), 1e-5);
      normals.push(nx * invLen, ny * invLen, nz * invLen);
      uvs.push(t, v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tabularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createProminenceGeometry(count: number, height: number, seed: number): THREE.BufferGeometry[] {
  const rand = seededRandom(seed ^ 0x5f3759df);
  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const lat = (rand() - 0.5) * 1.15;
    const lon = rand() * Math.PI * 2;
    const span = 0.24 + rand() * 0.36;
    const tilt = (rand() - 0.5) * 0.9;
    const archH = height * (0.65 + rand() * 0.78);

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

    const p0 = sph(aLat, aLon, 0.975);
    const p3 = sph(bLat, bLon, 0.975);
    const mid = sph(lat, lon, 1.0).normalize();
    const side = new THREE.Vector3().subVectors(p3, p0).normalize();
    const p1 = p0.clone().addScaledVector(side, 0.055).addScaledVector(mid, archH * 0.95).setLength(1.0 + archH * 0.88);
    const p2 = p3.clone().addScaledVector(side, -0.055).addScaledVector(mid, archH * 0.95).setLength(1.0 + archH * 0.88);

    const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);
    const radius = 0.011 + rand() * 0.013;
    geos.push(buildTaperedArchGeometry(curve, 32, 8, radius));

    // Add a delicate twin secondary filament echoing NASA SDO magnetic field loop bundles
    if (i % 2 === 0) {
      const p1b = p1.clone().addScaledVector(mid, archH * 0.14);
      const p2b = p2.clone().addScaledVector(mid, archH * 0.12);
      const subCurve = new THREE.CubicBezierCurve3(p0, p1b, p2b, p3);
      geos.push(buildTaperedArchGeometry(subCurve, 26, 6, radius * 0.52));
    }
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
      ${GLSL_NOISE}
      void main() {
        float arch = sin(vUv.x * 3.14159265);
        // Domain-warped translucent magnetic filament strands flowing along the loop
        float strand = fbm(vec3(vUv.x * 9.0 - uTime * 0.72 + uSeed, vUv.y * 5.2, uSeed * 0.3));
        float fineStrand = fbm(vec3(vUv.x * 19.0 - uTime * 1.18, vUv.y * 12.0, uSeed * 0.9));
        float wisps = smoothstep(0.28, 0.86, strand * 0.58 + fineStrand * 0.42);
        vec3 V = normalize(cameraPosition - vWP);
        float soft = pow(max(abs(dot(normalize(vN), V)), 0.0), 1.15);
        vec3 col = mix(uColor * 0.92, vec3(1.0, 0.92, 0.78), wisps * arch * 0.42);
        float alpha = pow(arch, 0.85) * soft * (0.08 + wisps * 0.58);
        gl_FragColor = vec4(col * (1.05 + wisps * 0.5), clamp(alpha, 0.0, 0.62));
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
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
        vec3 p = vec3(cos(vUv.y * 6.2831 + uTime * 0.06), r * 3.6, sin(vUv.y * 6.2831 + uTime * 0.06));
        float n = fbm(p * (uKind > 1.5 ? 2.8 : 4.8) + vec3(uSeed));
        float n2 = fbm(p * 11.0 - vec3(uSeed * 0.5));
        float band = uKind < 0.5 ? (0.58 + 0.42 * sin(r * 32.0 + n * 2.4)) : 1.0;
        float alpha = env * (0.28 + n * 0.62 + n2 * 0.28) * band * uOpacity;
        vec3 col = mix(uColor * 0.68, uColor * 1.38, n * 0.65 + n2 * 0.35);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
      }`,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/** Interstellar Gargantua-style Doppler-beamed relativistic accretion disk */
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
        if (r < 0.245 || r > 1.0) discard;

        float ang = atan(c.y, c.x);
        float kepler = 1.6 / pow(max(r, 0.14), 1.35);
        float spin = ang - uTime * kepler * 0.42 + r * 14.0;

        // Multi-scale turbulent sheared plasma filaments
        float streakA = fbm(vec3(cos(spin) * 3.8, r * 10.5, sin(spin) * 3.8));
        float streakB = fbm(vec3(cos(spin * 2.0) * 6.5, r * 22.0, sin(spin * 2.0) * 6.5));
        float plasma = smoothstep(0.18, 0.88, streakA * 0.62 + streakB * 0.38);

        float ringEnv = smoothstep(0.245, 0.31, r) * pow(smoothstep(1.0, 0.34, r), 1.15);
        // Razor-thin blazing ISCO photon ring hugging the black shadow
        float photonRing = exp(-pow((r - 0.268) * 36.0, 2.0));
        float innerGlow = exp(-pow((r - 0.305) * 10.5, 2.0));

        // Relativistic Doppler beaming: approaching side brighter/bluer, receding side dimmer/redder
        float doppler = clamp(cos(ang + 0.55), -1.0, 1.0);
        float beamBoost = mix(0.42, 1.55, doppler * 0.5 + 0.5);

        vec3 redRecede = vec3(0.58, 0.12, 0.02);
        vec3 amberMid = vec3(1.0, 0.54, 0.16);
        vec3 hotWhite = vec3(1.0, 0.94, 0.82);
        vec3 approachBlue = vec3(0.86, 0.93, 1.0);

        vec3 col = mix(redRecede, amberMid, smoothstep(0.18, 0.72, plasma + innerGlow * 0.45));
        col = mix(col, hotWhite, clamp(innerGlow * 0.95 + photonRing * 1.15 + plasma * 0.22, 0.0, 1.0));
        col = mix(col, approachBlue, clamp((doppler * 0.5 + 0.5) * photonRing * 0.45, 0.0, 0.45));

        float alpha = ringEnv * (0.28 + plasma * 0.78) + photonRing * 0.92 + innerGlow * 0.42;
        gl_FragColor = vec4(col * beamBoost * (1.05 + photonRing * 1.65), clamp(alpha, 0.0, 0.98));
      }`,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/** Curved gravitational-lensed halo arch framing the event horizon (billboards gently over black hole) */
export function makeLensedHaloMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        // Tight vertical gravitational-lensing Einstein ring hugging the black shadow
        float archBand = exp(-pow((r - 0.345) * 19.0, 2.0));
        float softHalo = exp(-pow((r - 0.365) * 7.8, 2.0)) * 0.42;
        float ang = atan(c.y, c.x);
        float turb = fbm(vec3(cos(ang - uTime * 0.22) * 3.2, sin(ang - uTime * 0.22) * 3.2, r * 8.0));
        // Brighter along upper & lower lensed arcs and slightly Doppler-biased horizontally
        float vertBias = 0.55 + 0.45 * abs(sin(ang));
        float doppler = mix(0.65, 1.35, (cos(ang + 0.55) * 0.5 + 0.5));
        float mask = (archBand * (0.65 + turb * 0.55) + softHalo * (0.45 + turb * 0.55)) * vertBias;
        if (r < 0.305) discard;
        vec3 col = mix(vec3(0.95, 0.48, 0.14), vec3(1.0, 0.94, 0.84), clamp(archBand * 1.15, 0.0, 1.0));
        gl_FragColor = vec4(col * doppler * 1.48, clamp(mask, 0.0, 0.92));
      }`,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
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
 * Uses crisp ridged MHD granulation, active sunspot umbras, and true linear HDR limb darkening.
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
      ${STELLAR_NOISE_EXTRA}

      void main() {
        vec3 p = vObjPos;
        vec3 N = normalize(vNormalV);
        vec3 V = normalize(vViewPos);
        float ndv = clamp(dot(N, V), 0.0, 1.0);

        float t = uTime * 0.09 + vSeed * 0.13;
        vec3 flow = vec3(t * 0.42, -t * 0.21, t * 0.28);

        float g1 = fbm(p * vGranScale + flow + vec3(vSeed * 0.07));
        float r2 = ridgedFbm(p * (vGranScale * 2.1) - flow * 0.7 + vec3(-vSeed * 0.11));
        float plasma = clamp(pow(g1 * 0.56 + r2 * 0.44, 1.12), 0.0, 1.0);

        float spotMask = smoothstep(0.66, 0.88, fbm(p * 2.6 + vec3(vSeed * 0.19, t * 0.05, -vSeed * 0.09)));

        vec3 col = mix(vCoolColor * 0.72, vBaseColor, smoothstep(0.16, 0.56, plasma));
        col = mix(col, vHotColor * 1.15, smoothstep(0.56, 0.92, plasma));
        col = mix(col, vCoolColor * 0.24, spotMask * 0.78);

        float limb = pow(ndv, 0.58);
        col = mix(vLimbColor * 0.75, col, limb);
        float rim = pow(1.0 - ndv, 3.6);
        col += vHotColor * rim * 0.28;

        float hotPeak = smoothstep(0.76, 1.0, plasma) * (1.0 - spotMask * 0.75);
        col = col * (0.94 + hotPeak * 0.48) * vBoost;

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
        float core = clamp(dot(-N, V), 0.0, 1.0);
        float streamer = fbm(vObjPos * 4.2 + vec3(uTime * 0.08 + vSeed * 0.17, -uTime * 0.05, vSeed * 0.05));
        float halo = pow(core, 3.6) * (0.42 + streamer * 0.48) * vBoost;
        gl_FragColor = vec4(vCoronaColor * halo * 1.2, clamp(halo, 0.0, 0.72));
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
 * Razor-crisp optical telescope PSF + subtle chromatic diffraction spikes for distant catalog stars.
 * Fades completely at close range so the photosphere stays immaculate.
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

        float farFade = smoothstep(aFlareSize * 1.35, aFlareSize * 3.4, camDist);

        // Crisp jewel-like angular scale so distant stars shine clearly behind the focused star
        float angScale = camDist * 0.056 * (0.58 + 0.56 * aFlareBoost);
        float quadSize = max(aFlareSize * 2.4, min(angScale, aFlareSize * 54.0));

        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = aWorldPos + (right * position.x + up * position.y) * quadSize;

        vAlpha = farFade * (0.86 + 0.24 * aFlareBoost);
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

        // Razor-sharp Airy-disk core + needle-thin 4-point cross diffraction spikes (matching bright star reference)
        float core = exp(-r * r * 175.0);
        float tightHalo = exp(-r * r * 26.0) * 0.56;
        float outer = pow(max(0.0, 1.0 - r), 4.4) * 0.16;

        float sx = exp(-abs(c.y) * 120.0) * pow(max(0.0, 1.0 - abs(c.x)), 1.9);
        float sy = exp(-abs(c.x) * 120.0) * pow(max(0.0, 1.0 - abs(c.y)), 1.9);
        float spikes = (sx + sy) * 0.92;

        // Subtle radial chromatic dispersion along diffraction spikes
        float fringe = smoothstep(0.08, 0.72, r);
        vec3 dispTint = mix(vColor, vColor * vec3(1.1, 0.96, 1.2), fringe * 0.35);

        float twinkle = 0.9 + 0.1 * sin(uTime * 2.1 + vSeed * 19.0);
        float lum = (core * 2.8 + tightHalo + outer + spikes) * twinkle * vAlpha;

        vec3 col = mix(dispTint, vec3(1.0, 0.99, 0.98), clamp(core * 0.92 + spikes * 0.25, 0.0, 1.0));
        gl_FragColor = vec4(col * lum, clamp(lum, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}

/**
 * Photographic optical starburst + razor-sharp JWST/Hubble cross diffraction spikes
 * and animated radial coronal rays bursting directly around the hero star.
 */
export function makeHeroStarburstMaterial(coronaHex: string, hotHex: string, seed: number) {
  const seedOff = ((seed % 509) / 509) * 23.1;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seedOff },
      uColor: { value: new THREE.Color(coronaHex) },
      uHot: { value: new THREE.Color(hotHex) },
      uIntensity: { value: 1.0 },
      uSpikeStrength: { value: 0.72 },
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
      uniform vec3 uHot;
      uniform float uIntensity;
      uniform float uSpikeStrength;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0) discard;

        float ang = atan(c.y, c.x);

        // Animated fine radial coronal rays fanning 360° around the star disc (echoing Golden & Blue Star references)
        vec3 pRay = vec3(cos(ang) * 5.2, sin(ang) * 5.2, uSeed + uTime * 0.08);
        float rayBroad = fbm(pRay * 1.45);
        float rayFine = fbm(vec3(cos(ang) * 14.0, sin(ang) * 14.0, uSeed * 1.3 - uTime * 0.14));
        float rays = pow(clamp(rayBroad * 0.56 + rayFine * 0.44, 0.0, 1.0), 1.85);
        float radialEnv = smoothstep(0.08, 0.19, r) * pow(max(0.0, 1.0 - r), 2.35);
        float burst = rays * radialEnv * 1.65;

        // Soft glowing inner corona envelope (zero dirty halo box edge)
        float innerGlow = exp(-r * r * 14.5) * 0.82;
        float softHalo = exp(-r * r * 4.8) * 0.24 * pow(max(0.0, 1.0 - r), 1.4);

        // Razor-sharp needle-thin 4-point primary cross diffraction spikes + subtle secondary X-spikes
        float sx = exp(-abs(c.y) * (88.0 + r * 28.0)) * pow(max(0.0, 1.0 - abs(c.x)), 1.55);
        float sy = exp(-abs(c.x) * (88.0 + r * 28.0)) * pow(max(0.0, 1.0 - abs(c.y)), 1.55);
        vec2 d45 = vec2(c.x * 0.7071 - c.y * 0.7071, c.x * 0.7071 + c.y * 0.7071);
        float dx = exp(-abs(d45.y) * 135.0) * pow(max(0.0, 1.0 - abs(d45.x)), 2.8);
        float dy = exp(-abs(d45.x) * 135.0) * pow(max(0.0, 1.0 - abs(d45.y)), 2.8);
        float spikes = ((sx + sy) * 1.15 + (dx + dy) * 0.34) * uSpikeStrength;

        // Taper strictly to zero at quad perimeter
        float edgeMask = 1.0 - smoothstep(0.86, 1.0, r);
        float energy = (burst + innerGlow + softHalo + spikes) * edgeMask * uIntensity;

        vec3 col = mix(uColor * 1.18, uHot * 1.42, clamp(innerGlow * 0.68 + spikes * 0.72 + rays * 0.28, 0.0, 1.0));
        gl_FragColor = vec4(col * energy, clamp(energy, 0.0, 0.96));
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}
