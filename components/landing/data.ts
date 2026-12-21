import * as THREE from "three";
import {
  CATALOG_STARS,
  displayStarRadius,
  displayStarSize,
  formatDec,
  formatRA,
  starScenePosition,
} from "./catalog";

/* ============================================================
   داده‌های علمی منظومه‌ی شمسی — مرجع: NASA NSSDCA & JPL Horizons
   (https://nssdc.gsfc.nasa.gov/planetary/factsheet/)
   تفکیک صریح بین داده‌های علمی واقعی و فشرده‌سازی/جلوه‌های بصری
============================================================ */
export type ModeId = "earth" | "solar" | "stars" | "galaxy";

export type ModeCfg = {
  id: ModeId;
  label: string;
  dist: number;
  min: number;
  max: number;
  target: [number, number, number];
  az: number;
  el: number;
  note?: string;
};

export const MODES: Record<ModeId, ModeCfg> = {
  earth: {
    id: "earth",
    label: "زمین",
    dist: 3.9,
    min: 1.55,
    max: 70,
    target: [0, 0, 0],
    az: 0,
    el: 0.22,
  },
  solar: {
    id: "solar",
    label: "منظومه شمسی",
    dist: 215,
    min: 3.5,
    max: 720,
    target: [0, 0, 0],
    az: 0.48,
    el: 0.46,
    note: "موقعیت سیارات بر اساس مدار کپلری واقعی NASA NSSDCA محاسبه می‌شود (فاصله‌ها فشرده‌اند).",
  },
  stars: {
    id: "stars",
    label: "کاوش ستاره‌ها",
    dist: 44,
    min: 40.0,
    max: 112,
    target: [0, 0, 0],
    az: 0.55,
    el: 0.14,
    note: "تمرکز سه‌بعدی روی یک ستاره؛ با چرخش ۳۶۰ درجه، نور سایر ستاره‌ها را ببینید و با کلیک روی آن‌ها سفر کنید.",
  },
  galaxy: {
    id: "galaxy",
    label: "راه شیری",
    dist: 14000,
    min: 1500,
    max: 32000,
    target: [0, 0, 0],
    az: 0.3,
    el: 0.58,
    note: "نمای مصور از شکل کهکشان",
  },
};
export const MODE_ORDER: ModeId[] = ["earth", "solar", "stars"];
export const NEXT_MODE: Partial<Record<ModeId, ModeId>> = {
  earth: "solar",
  solar: "stars",
};

export type SpaceObject = {
  id: string;
  layer: ModeId;
  name: string;
  latin: string;
  kind: string;
  color: string;
  close: number;
  gift?: boolean;
  catalogStarId?: string;
  catalogPlanetId?: string;
  searchTokens?: string;
  missionCredit?: string;
  dataNote?: string;
  rows: [string, string][];
  pos: (out: THREE.Vector3, ms: number) => THREE.Vector3;
};

export const fa = (n: number, d = 2) =>
  n.toLocaleString("fa-IR", { maximumFractionDigits: d });

const RAD = Math.PI / 180;
export const EPS = 23.4393 * RAD;
const J2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
export const daysSince = (ms: number) => (ms - J2000) / 86400000;

/** طول دایره‌البروجی → دستگاه صحنه (y بالا = قطب شمال دایره‌البروجی، x = اعتدال بهاری) */
function eclipticToScene(lam: number, lat: number, out: THREE.Vector3) {
  const cl = Math.cos(lat);
  return out.set(cl * Math.cos(lam), Math.sin(lat), -cl * Math.sin(lam));
}

/** جهت خورشید از زمین در مختصات استوایی زمین (برای صحنه‌ی EarthLayer) */
export function sunDirection(ms: number, out: THREE.Vector3) {
  const D = daysSince(ms);
  const L = (280.46 + 0.9856474 * D) * RAD;
  const g = (357.528 + 0.9856003 * D) * RAD;
  const lam = L + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  // دایره‌البروجی → استوایی (y = قطب شمال سماوی)
  return out
    .set(
      Math.cos(lam),
      Math.sin(lam) * Math.sin(EPS),
      -Math.sin(lam) * Math.cos(EPS),
    )
    .normalize();
}

/** جهت ماه از زمین (با شیب مداری ۵٫۱۴° نسبت به دایره‌البروج) */
export function moonDirection(ms: number, out: THREE.Vector3) {
  const D = daysSince(ms);
  const lam = (218.316 + 13.176396 * D) * RAD;
  const f = (93.272 + 13.22935 * D) * RAD;
  const lat = 5.145 * RAD * Math.sin(f);
  const tmp = eclipticToScene(lam, lat, out);
  // دایره‌البروجی → استوایی
  const y = tmp.y * Math.cos(EPS) - tmp.z * Math.sin(EPS);
  const z = tmp.y * Math.sin(EPS) + tmp.z * Math.cos(EPS);
  return out.set(tmp.x, y, z).normalize();
}

/** زمان نجومی گرینویچ (GMST) برای چرخش دقیق زمین */
export function gmst(ms: number) {
  const D = daysSince(ms);
  const h = 18.697374558 + 24.06570982441908 * D;
  return (((h % 24) + 24) % 24) * 15 * RAD;
}

/* ---------------- سیارات (داده‌های NASA NSSDCA) ---------------- */
export type PlanetData = {
  id: string;
  tex: string;
  cloudTex?: string;
  normalTex?: string;
  specularTex?: string;
  name: string;
  latin: string;
  /** نیم‌قطر بزرگ مدار (AU) */
  a: number;
  /** خروج از مرکز مدار (NASA NSSDCA) */
  ecc: number;
  /** شیب مداری نسبت به دایره‌البروج (درجه) */
  inclDeg: number;
  /** طول گره صعودی Ω (درجه، J2000 تقریبی) */
  omegaDeg: number;
  /** طول حضیض ϖ (درجه، J2000 تقریبی) */
  periDeg: number;
  /** دوره‌ی مداری نجومی (روز زمینی) */
  period: number;
  /** طول میانگین J2000 (درجه) */
  L0: number;
  /** شعاع نمایشی در حالت فشرده */
  size: number;
  /** شعاع واقعی نسبی نسبت به زمین (زمین = ۱) */
  relRadius: number;
  /** رنگ طبیعی میانگین */
  color: string;
  /** دوره‌ی چرخش محوری نجومی (ساعت، منفی = پس‌رو) */
  spinH: number;
  /** انحراف محور نسبت به عمود مدار (درجه) */
  tiltDeg: number;
  /** رادیان انحراف محور */
  tilt: number;
  /** پخ‌شدگی قطبی (f = 1 - b/a) */
  oblateness: number;
  /** آلبدوی باند (NASA NSSDCA) */
  albedo: number;
  /** زبری PBR سطح یا بالای ابرها */
  roughness: number;
  /** شدت برجستگی میکرومتر/دهانه‌ها از روشنایی تکسچر (برای اجرام سنگی بدون نقشه نرمال) */
  bumpStrength?: number;
  /** عامل پراکندگی لومل-سیلیگر برای اجرام سنگی بی‌هوا */
  airless?: boolean;
  /** رنگ و مشخصات جو حجمی (در صورت وجود) */
  atmo?: {
    color: string;
    sunsetColor?: string;
    scale: number;
    intensity: number;
    mie?: number;
  };
  /** سرعت نسبی چرخش لایه ابر نسبت به سطح */
  cloudSpinFactor?: number;
  /** حلقه‌ها */
  ring?: {
    kind: "saturn" | "uranus";
    innerRatio: number;
    outerRatio: number;
    tex?: string;
  };
  /** ویژگی‌های فارسی برای پنل علمی */
  aFa: string;
  eccFa: string;
  inclFa: string;
  tiltFa: string;
  albedoFa: string;
  yearFa: string;
  dayFa: string;
  diameterFa: string;
  atmoFa: string;
  missionCredit: string;
  dataNote: string;
};

export const orbitR = (a: number) => 36 + 60 * Math.pow(a, 0.58);

export const PLANETS: PlanetData[] = [
  {
    id: "mercury",
    tex: "mercury",
    name: "عطارد",
    latin: "Mercury",
    a: 0.3871,
    ecc: 0.2056,
    inclDeg: 7.0,
    omegaDeg: 48.33,
    periDeg: 77.46,
    period: 87.969,
    L0: 252.25,
    size: 1.55,
    relRadius: 0.383,
    color: "#8c8780",
    spinH: 1407.6,
    tiltDeg: 0.034,
    tilt: 0.034 * RAD,
    oblateness: 0,
    albedo: 0.068,
    roughness: 0.96,
    bumpStrength: 0.85,
    airless: true,
    aFa: "۰٫۳۸۷",
    eccFa: "۰٫۲۰۶",
    inclFa: "۷٫۰°",
    tiltFa: "۰٫۰۳°",
    albedoFa: "۰٫۰۶۸",
    yearFa: "۸۸٫۰ روز",
    dayFa: "۵۸٫۶ روز زمینی",
    diameterFa: "۴٬۸۷۹ کیلومتر",
    atmoFa: "اگزوسفر بسیار رقیق (سدیم، اکسیژن)",
    missionCredit:
      "NASA/JPL/JHUAPL — MESSENGER (via Solar System Scope, CC BY 4.0)",
    dataNote:
      "موزاییک رنگ طبیعی سطح بر پایه داده‌های واقعی فضاپیمای MESSENGER؛ بازتاب سطح با مدل لومل-سیلیگر برای اجرام بی‌هوا تنظیم شده است.",
  },
  {
    id: "venus",
    tex: "venus_atmosphere",
    cloudTex: "venus",
    name: "زهره",
    latin: "Venus",
    a: 0.7233,
    ecc: 0.0068,
    inclDeg: 3.39,
    omegaDeg: 76.68,
    periDeg: 131.53,
    period: 224.701,
    L0: 181.98,
    size: 2.55,
    relRadius: 0.949,
    color: "#e6cfa0",
    spinH: -5832.5,
    tiltDeg: 177.36,
    tilt: 177.36 * RAD,
    oblateness: 0,
    albedo: 0.77,
    roughness: 0.78,
    bumpStrength: 0.14,
    atmo: {
      color: "#ebd39f",
      sunsetColor: "#ffbb6e",
      scale: 1.052,
      intensity: 0.62,
      mie: 0.45,
    },
    aFa: "۰٫۷۲۳",
    eccFa: "۰٫۰۰۷",
    inclFa: "۳٫۴°",
    tiltFa: "۱۷۷٫۴° (پس‌رو)",
    albedoFa: "۰٫۷۷۰",
    yearFa: "۲۲۴٫۷ روز",
    dayFa: "۲۴۳٫۰ روز (پس‌رو)",
    diameterFa: "۱۲٬۱۰۴ کیلومتر",
    atmoFa: "۹۶٫۵٪ CO₂ و ابرهای اسید سولفوریک",
    missionCredit:
      "NASA/JPL Magellan & Mariner/Pioneer/Venus Express (CC BY 4.0)",
    dataNote:
      "نمای ظاهری لایه‌ی ابرهای ضخیم و چرخش پس‌رو بر پایه مشاهدات NASA/ESA؛ هاله‌ی جوی مدل پراکندگی Mie تقریبی است.",
  },
  {
    id: "earth",
    tex: "earth_day",
    cloudTex: "earth_clouds",
    normalTex: "earth_normal",
    specularTex: "earth_specular",
    name: "زمین",
    latin: "Earth",
    a: 1.0,
    ecc: 0.0167,
    inclDeg: 0.0,
    omegaDeg: 0,
    periDeg: 102.94,
    period: 365.256,
    L0: 100.46,
    size: 2.8,
    relRadius: 1.0,
    color: "#3f74c4",
    spinH: 23.9345,
    tiltDeg: 23.44,
    tilt: 23.44 * RAD,
    oblateness: 0.00335,
    albedo: 0.294,
    roughness: 0.82,
    atmo: {
      color: "#5298ff",
      sunsetColor: "#ff8c4c",
      scale: 1.045,
      intensity: 0.82,
      mie: 0.35,
    },
    cloudSpinFactor: 1.06,
    aFa: "۱٫۰۰۰",
    eccFa: "۰٫۰۱۷",
    inclFa: "۰٫۰° (مرجع)",
    tiltFa: "۲۳٫۴°",
    albedoFa: "۰٫۲۹۴",
    yearFa: "۳۶۵٫۲۵ روز",
    dayFa: "۲۳ ساعت و ۵۶ دقیقه",
    diameterFa: "۱۲٬۷۴۲ کیلومتر",
    atmoFa: "۷۸٪ نیتروژن، ۲۱٪ اکسیژن، ۱٪ آرگون",
    missionCredit:
      "NASA Blue Marble (MODIS), Black Marble (DMSP/VIIRS) via Three.js",
    dataNote:
      "نقشه‌ی سطح، برجستگی و بازتاب اقیانوس‌ها بر پایه داده‌های واقعی NASA است؛ پراکندگی Rayleigh/Mie جو مدل ریاضی نمایشی است.",
  },
  {
    id: "mars",
    tex: "mars",
    name: "مریخ",
    latin: "Mars",
    a: 1.5237,
    ecc: 0.0934,
    inclDeg: 1.85,
    omegaDeg: 49.56,
    periDeg: 336.04,
    period: 686.98,
    L0: 355.45,
    size: 2.05,
    relRadius: 0.532,
    color: "#c06441",
    spinH: 24.6229,
    tiltDeg: 25.19,
    tilt: 25.19 * RAD,
    oblateness: 0.00648,
    albedo: 0.25,
    roughness: 0.93,
    bumpStrength: 0.72,
    atmo: {
      color: "#d99b72",
      sunsetColor: "#8ca8c9",
      scale: 1.032,
      intensity: 0.28,
      mie: 0.25,
    },
    aFa: "۱٫۵۲۴",
    eccFa: "۰٫۰۹۳",
    inclFa: "۱٫۹°",
    tiltFa: "۲۵٫۲°",
    albedoFa: "۰٫۲۵۰",
    yearFa: "۶۸۷٫۰ روز",
    dayFa: "۲۴ ساعت و ۳۷ دقیقه",
    diameterFa: "۶٬۷۷۹ کیلومتر",
    atmoFa: "۹۵٪ CO₂ بسیار رقیق و غبار اکسید آهن",
    missionCredit: "NASA/JPL Viking & Mars Global Surveyor (MOLA) (CC BY 4.0)",
    dataNote:
      "بافت سطح شامل کوه المپ، دره‌ی مارینر و کلاهک‌های قطبی واقعی است؛ غروب آبی-خاکستری نازک جو تقریبی و هنری-علمی است.",
  },
  {
    id: "jupiter",
    tex: "jupiter",
    name: "مشتری",
    latin: "Jupiter",
    a: 5.2034,
    ecc: 0.0489,
    inclDeg: 1.304,
    omegaDeg: 100.46,
    periDeg: 14.75,
    period: 4332.59,
    L0: 34.4,
    size: 9.2,
    relRadius: 10.973,
    color: "#d1b38f",
    spinH: 9.925,
    tiltDeg: 3.13,
    tilt: 3.13 * RAD,
    oblateness: 0.06487,
    albedo: 0.343,
    roughness: 0.85,
    bumpStrength: 0.08,
    atmo: {
      color: "#d8c3a5",
      sunsetColor: "#c8a880",
      scale: 1.028,
      intensity: 0.22,
      mie: 0.18,
    },
    aFa: "۵٫۲۰۳",
    eccFa: "۰٫۰۴۹",
    inclFa: "۱٫۳°",
    tiltFa: "۳٫۱°",
    albedoFa: "۰٫۳۴۳",
    yearFa: "۱۱٫۸۶ سال",
    dayFa: "۹ ساعت و ۵۵ دقیقه",
    diameterFa: "۱۳۹٬۸۲۲ کیلومتر",
    atmoFa: "۹۰٪ هیدروژن، ۱۰٪ هلیوم و ابرهای آمونیاک",
    missionCredit:
      "NASA/JPL Voyager, Cassini & Hubble (via Solar System Scope, CC BY 4.0)",
    dataNote:
      "پخ‌شدگی قطبی (۰٫۰۶۵)، چرخش بسیار سریع و نوارهای ابری با لکه‌ی سرخ بزرگ مطابق داده‌های علمی واقعی است.",
  },
  {
    id: "saturn",
    tex: "saturn",
    name: "زحل",
    latin: "Saturn",
    a: 9.5371,
    ecc: 0.0565,
    inclDeg: 2.485,
    omegaDeg: 113.66,
    periDeg: 92.43,
    period: 10759.22,
    L0: 49.94,
    size: 7.7,
    relRadius: 9.14,
    color: "#dec99b",
    spinH: 10.656,
    tiltDeg: 26.73,
    tilt: 26.73 * RAD,
    oblateness: 0.09796,
    albedo: 0.342,
    roughness: 0.86,
    bumpStrength: 0.05,
    atmo: {
      color: "#e6d2a4",
      sunsetColor: "#d6ba84",
      scale: 1.028,
      intensity: 0.22,
      mie: 0.2,
    },
    ring: {
      kind: "saturn",
      // نسبت‌های واقعی حلقه‌های اصلی C/B/Cassini/A/F به شعاع استوایی زحل (NASA Cassini)
      innerRatio: 1.24,
      outerRatio: 2.33,
      tex: "/textures/saturn_ring.png",
    },
    aFa: "۹٫۵۳۷",
    eccFa: "۰٫۰۵۷",
    inclFa: "۲٫۵°",
    tiltFa: "۲۶٫۷°",
    albedoFa: "۰٫۳۴۲",
    yearFa: "۲۹٫۴۵ سال",
    dayFa: "۱۰ ساعت و ۳۹ دقیقه",
    diameterFa: "۱۱۶٬۴۶۴ کیلومتر",
    atmoFa: "۹۶٪ هیدروژن، ۳٪ هلیوم و مِه هیدروکربنی",
    missionCredit:
      "NASA/JPL-Caltech/SSI — Cassini-Huygens (via Solar System Scope, CC BY 4.0)",
    dataNote:
      "پخ‌شدگی قطبی محسوس (۰٫۰۹۸)، نسبت دقیق حلقه‌ها و سایه‌ی متقابل سیاره و حلقه بر پایه هندسه‌ی واقعی محاسبه می‌شود.",
  },
  {
    id: "uranus",
    tex: "uranus",
    name: "اورانوس",
    latin: "Uranus",
    a: 19.191,
    ecc: 0.0457,
    inclDeg: 0.772,
    omegaDeg: 74.0,
    periDeg: 170.96,
    period: 30688.5,
    L0: 313.23,
    size: 4.5,
    relRadius: 3.981,
    color: "#9ecbd4",
    spinH: -17.24,
    tiltDeg: 97.77,
    tilt: 97.77 * RAD,
    oblateness: 0.02293,
    albedo: 0.3,
    roughness: 0.84,
    atmo: {
      color: "#a8d8e2",
      sunsetColor: "#78c0d4",
      scale: 1.036,
      intensity: 0.32,
      mie: 0.22,
    },
    ring: {
      kind: "uranus",
      innerRatio: 1.5,
      outerRatio: 2.0,
    },
    aFa: "۱۹٫۱۹",
    eccFa: "۰٫۰۴۶",
    inclFa: "۰٫۸°",
    tiltFa: "۹۷٫۸° (خوابیده)",
    albedoFa: "۰٫۳۰۰",
    yearFa: "۸۴٫۰ سال",
    dayFa: "۱۷ ساعت و ۱۴ دقیقه (پس‌رو)",
    diameterFa: "۵۰٬۷۲۴ کیلومتر",
    atmoFa: "هیدروژن، هلیوم و ۲٫۳٪ متان",
    missionCredit:
      "NASA/JPL Voyager 2 (via Solar System Scope, CC BY 4.0) — حلقه‌ها رویه‌ای",
    dataNote:
      "رنگ فیروزه‌ای طبیعی ناشی از جذب قرمز توسط متان است؛ حلقه‌های بسیار کم‌نور اورانوس به‌صورت رویه‌ای بر اساس شعاع‌های Voyager 2 بازسازی شده‌اند.",
  },
  {
    id: "neptune",
    tex: "neptune",
    name: "نپتون",
    latin: "Neptune",
    a: 30.069,
    ecc: 0.0113,
    inclDeg: 1.769,
    omegaDeg: 131.78,
    periDeg: 44.97,
    period: 60182,
    L0: 304.88,
    size: 4.35,
    relRadius: 3.865,
    color: "#4d72cc",
    spinH: 16.11,
    tiltDeg: 28.32,
    tilt: 28.32 * RAD,
    oblateness: 0.01708,
    albedo: 0.29,
    roughness: 0.82,
    bumpStrength: 0.06,
    atmo: {
      color: "#5f8ce8",
      sunsetColor: "#406ad6",
      scale: 1.038,
      intensity: 0.4,
      mie: 0.24,
    },
    aFa: "۳۰٫۰۷",
    eccFa: "۰٫۰۱۱",
    inclFa: "۱٫۸°",
    tiltFa: "۲۸٫۳°",
    albedoFa: "۰٫۲۹۰",
    yearFa: "۱۶۴٫۸ سال",
    dayFa: "۱۶ ساعت و ۷ دقیقه",
    diameterFa: "۴۹٬۲۴۴ کیلومتر",
    atmoFa: "هیدروژن، هلیوم، متان و ابرهای یخی سیروس",
    missionCredit:
      "NASA/JPL Voyager 2 & Hubble (via Solar System Scope, CC BY 4.0)",
    dataNote:
      "آبی ملایم‌تر و طبیعی‌تر مطابق کالیبراسیون مجدد ۲۰۲۵-۲۰۲۴ Voyager 2 و مشاهدات تلسکوپ هابل نمایش داده می‌شود.",
  },
];

/** حل عددی معادله کپلر: M = E - e·sin(E) با نیوتن-رافسون */
function solveKepler(M: number, e: number) {
  let E = M;
  for (let i = 0; i < 4; i++) {
    const f = E - e * Math.sin(E) - M;
    const fp = 1 - e * Math.cos(E);
    E -= f / fp;
  }
  return E;
}

/** محاسبه‌ی موقعیت مداری کپلری (بیضوی + شیب‌دار) بر اساس داده‌های NASA NSSDCA */
export function planetPos(p: PlanetData, out: THREE.Vector3, ms: number) {
  const d = daysSince(ms);
  const M = ((p.L0 - p.periDeg + (360 * d) / p.period) * RAD) % (Math.PI * 2);
  const E = solveKepler(M, p.ecc);
  const nu =
    2 *
    Math.atan2(
      Math.sqrt(1 + p.ecc) * Math.sin(E / 2),
      Math.sqrt(1 - p.ecc) * Math.cos(E / 2),
    );

  // فاصله در مدار بیضوی (حفظ نسبت خروج از مرکز واقعی روی شعاع فشرده‌شده)
  const rBase = orbitR(p.a);
  const r = (rBase * (1 - p.ecc * p.ecc)) / (1 + p.ecc * Math.cos(nu));

  const incl = p.inclDeg * RAD;
  const omega = p.omegaDeg * RAD;
  const w = (p.periDeg - p.omegaDeg) * RAD;
  const u = w + nu;

  const cosO = Math.cos(omega);
  const sinO = Math.sin(omega);
  const cosU = Math.cos(u);
  const sinU = Math.sin(u);
  const cosI = Math.cos(incl);
  const sinI = Math.sin(incl);

  // دایره‌البروجی → مختصات صحنه (x, y بالا = شمال دایره‌البروجی, -z)
  const x = r * (cosO * cosU - sinO * sinU * cosI);
  const zEcl = r * (sinO * cosU + cosO * sinU * cosI);
  const y = r * (sinU * sinI);
  return out.set(x, y, -zEcl);
}

export const AU_KM = 149_597_870.7;
export const LIGHT_YEAR_KM = 9_460_730_472_580.8;

/** محاسبه‌ی موقعیت واقعی خورشیدمرکزی بر حسب AU (بدون فشرده‌سازی نمایشی) */
export function keplerHelioAU(p: PlanetData, ms: number, out = new THREE.Vector3()) {
  const d = daysSince(ms);
  const M = ((p.L0 - p.periDeg + (360 * d) / p.period) * RAD) % (Math.PI * 2);
  const E = solveKepler(M, p.ecc);
  const nu =
    2 *
    Math.atan2(
      Math.sqrt(1 + p.ecc) * Math.sin(E / 2),
      Math.sqrt(1 - p.ecc) * Math.cos(E / 2),
    );
  const r = (p.a * (1 - p.ecc * p.ecc)) / (1 + p.ecc * Math.cos(nu));
  const incl = p.inclDeg * RAD;
  const omega = p.omegaDeg * RAD;
  const w = (p.periDeg - p.omegaDeg) * RAD;
  const u = w + nu;
  const cosO = Math.cos(omega);
  const sinO = Math.sin(omega);
  const cosU = Math.cos(u);
  const sinU = Math.sin(u);
  const cosI = Math.cos(incl);
  const sinI = Math.sin(incl);
  return out.set(
    r * (cosO * cosU - sinO * sinU * cosI),
    r * (sinU * sinI),
    -r * (sinO * cosU + cosO * sinU * cosI),
  );
}

export type EarthDistanceInfo = {
  totalValue: number;
  unit: "س‌ن" | "AU" | "کیلومتر";
  kmTotal: number;
  direction: "away" | "home";
};

/** فاصله‌ی واقعی جرم آسمانی از زمین در لحظه‌ی زمانی ms (برای شمارشگر سفر) */
export function earthToObjectDistance(objId: string, ms: number): EarthDistanceInfo {
  const earth = PLANETS.find((p) => p.id === "earth");
  const earthAU = earth ? keplerHelioAU(earth, ms) : new THREE.Vector3(1, 0, 0);

  if (objId === "earth-close") {
    return {
      totalValue: 35_786,
      unit: "کیلومتر",
      kmTotal: 35_786,
      direction: "home",
    };
  }
  if (objId === "moon") {
    return {
      totalValue: 384_400,
      unit: "کیلومتر",
      kmTotal: 384_400,
      direction: "away",
    };
  }
  if (objId === "sun" || objId === "sol") {
    const au = earthAU.length();
    return {
      totalValue: au,
      unit: "AU",
      kmTotal: au * AU_KM,
      direction: "away",
    };
  }

  const planet = PLANETS.find((p) => p.id === objId);
  if (planet) {
    if (planet.id === "earth") {
      return {
        totalValue: 35_786,
        unit: "کیلومتر",
        kmTotal: 35_786,
        direction: "home",
      };
    }
    const pAU = keplerHelioAU(planet, ms);
    const au = pAU.distanceTo(earthAU);
    return {
      totalValue: au,
      unit: "AU",
      kmTotal: au * AU_KM,
      direction: "away",
    };
  }

  const star = CATALOG_STARS.find((s) => s.id === objId || (objId === "sol" && s.id === "sun"));
  if (star) {
    const ly = star.distance_ly ?? 0;
    return {
      totalValue: ly,
      unit: "س‌ن",
      kmTotal: ly * LIGHT_YEAR_KM,
      direction: "away",
    };
  }

  return {
    totalValue: 27_000,
    unit: "س‌ن",
    kmTotal: 27_000 * LIGHT_YEAR_KM,
    direction: "away",
  };
}

/** محاسبه‌ی نقاط دقیق مدار بیضوی شیب‌دار برای رسم خط مدار */
export function planetOrbitPoints(
  p: PlanetData,
  segments = 256,
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const rBase = orbitR(p.a);
  const incl = p.inclDeg * RAD;
  const omega = p.omegaDeg * RAD;
  const w = (p.periDeg - p.omegaDeg) * RAD;
  const cosO = Math.cos(omega);
  const sinO = Math.sin(omega);
  const cosI = Math.cos(incl);
  const sinI = Math.sin(incl);

  for (let i = 0; i < segments; i++) {
    const nu = (i / segments) * Math.PI * 2;
    const r = (rBase * (1 - p.ecc * p.ecc)) / (1 + p.ecc * Math.cos(nu));
    const u = w + nu;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    pts.push(
      new THREE.Vector3(
        r * (cosO * cosU - sinO * sinU * cosI),
        r * (sinU * sinI),
        -r * (sinO * cosU + cosO * sinU * cosI),
      ),
    );
  }
  return pts;
}

/* ---------------- ستاره‌ها (کاتالوگ علمی ۲۲ ستاره — ESA Gaia Archive / Hipparcos) ---------------- */
export type StarData = {
  id: string;
  objectId: string;
  name: string;
  latin: string;
  ra: number;
  dec: number;
  ly: number;
  mag: number;
  color: string;
  size: number;
  spectral: string;
  con: string;
  approx?: boolean;
  hip: number | null;
  hd: number | null;
  vec: THREE.Vector3;
};

export const starRadius = displayStarRadius;

export const STARS: StarData[] = CATALOG_STARS.map((s) => {
  const vec = starScenePosition(
    s,
    Date.UTC(2026, 11, 20),
    displayStarRadius,
    new THREE.Vector3(),
  );
  return {
    id: s.id,
    objectId: s.id === "sun" ? "sol" : s.id,
    name: s.name_fa,
    latin: s.name_en,
    ra: s.ra ?? 0,
    dec: s.dec ?? 0,
    ly: s.distance_ly ?? 0,
    mag: s.apparent_magnitude,
    color: s.color_hex,
    size: displayStarSize(s),
    spectral: s.spectral_type ?? "—",
    con: s.constellation,
    approx: s.data_quality.status === "high_uncertainty",
    hip: s.catalog_ids.hip,
    hd: s.catalog_ids.hd,
    vec,
  };
});

/* ---------------- کهکشان ---------------- */
export const GAL_UNIT = 450;
export const GAL_R = 12 * GAL_UNIT;
export const GAL_SUN = new THREE.Vector3(2070, 0, 2130);

/* ---------------- جدول منابع علمی و اعتبار تصاویر ---------------- */
export type TextureCredit = {
  body: string;
  asset: string;
  resolution: string;
  source: string;
  license: string;
  kind: "scientific" | "hybrid" | "procedural";
};

export const TEXTURE_CREDITS: TextureCredit[] = [
  {
    body: "زمین (Earth)",
    asset:
      "earth_day.jpg · earth_normal.jpg · earth_specular.jpg · earth_clouds.png · earth_night.png",
    resolution: "2048×1024 / 1024×512",
    source:
      "NASA Blue Marble (MODIS), SRTM/GEBCO, DMSP/VIIRS Black Marble (via Three.js)",
    license: "Public Domain (NASA)",
    kind: "scientific",
  },
  {
    body: "ماه (Moon)",
    asset: "moon.jpg",
    resolution: "2048×1024",
    source: "NASA/GSFC LRO LROC & LOLA (via Solar System Scope)",
    license: "CC BY 4.0 / NASA PD",
    kind: "scientific",
  },
  {
    body: "عطارد (Mercury)",
    asset: "mercury.jpg",
    resolution: "2048×1024",
    source: "NASA/JPL/JHUAPL MESSENGER (via Solar System Scope)",
    license: "CC BY 4.0",
    kind: "scientific",
  },
  {
    body: "زهره (Venus)",
    asset: "venus_atmosphere.jpg · venus.jpg",
    resolution: "2048×1024",
    source:
      "NASA/JPL Magellan (رادار سطح) & Mariner/Pioneer/Venus Express (ابرها)",
    license: "CC BY 4.0",
    kind: "scientific",
  },
  {
    body: "مریخ (Mars)",
    asset: "mars.jpg",
    resolution: "2048×1024",
    source:
      "NASA/JPL Viking & Mars Global Surveyor (MOLA) (via Solar System Scope)",
    license: "CC BY 4.0",
    kind: "scientific",
  },
  {
    body: "مشتری (Jupiter)",
    asset: "jupiter.jpg",
    resolution: "2048×1024",
    source:
      "NASA/JPL Voyager, Cassini-Huygens & Hubble (via Solar System Scope)",
    license: "CC BY 4.0",
    kind: "scientific",
  },
  {
    body: "زحل و حلقه‌ها (Saturn)",
    asset: "saturn.jpg · saturn_ring.png",
    resolution: "2048×1024 · 2048×125 RGBA",
    source: "NASA/JPL-Caltech/SSI/ESA Cassini-Huygens (via Solar System Scope)",
    license: "CC BY 4.0",
    kind: "scientific",
  },
  {
    body: "اورانوس (Uranus)",
    asset: "uranus.jpg · حلقه رویه‌ای",
    resolution: "2048×1024",
    source:
      "NASA/JPL Voyager 2 (via Solar System Scope)؛ حلقه‌ها رویه‌ای بر اساس داده‌های Voyager 2",
    license: "CC BY 4.0 / Procedural",
    kind: "hybrid",
  },
  {
    body: "نپتون (Neptune)",
    asset: "neptune.jpg",
    resolution: "2048×1024",
    source: "NASA/JPL Voyager 2 & Hubble (via Solar System Scope)",
    license: "CC BY 4.0",
    kind: "scientific",
  },
  {
    body: "خورشید (Sun)",
    asset: "sun.jpg · NASA PIA22661",
    resolution: "2048×1024",
    source: "NASA SDO (Solar Dynamics Observatory) — فتوسفر و فوران EUV",
    license: "CC BY 4.0 / Public Domain",
    kind: "scientific",
  },
  {
    body: "کاتالوگ ۱۰۰ ستاره (RA/Dec، پارالاکس، Gaia DR3)",
    asset: "data/catalog/stars.json · starImages.json",
    resolution: "HIP-1/2 + DR3",
    source:
      "ESA Gaia Archive TAP (Hipparcos-1/2 & Gaia DR3) + NASA Image Library + STScI/DSS2",
    license: "ESA Open Data / Public Domain",
    kind: "scientific",
  },
  {
    body: "بردارهای مداری ۸ سیاره",
    asset: "data/catalog/planets.json · /api/horizons",
    resolution: "J2000 Ecliptic",
    source:
      "NASA/JPL Horizons API v1.2 (500@10 Heliocentric) & NASA NSSDCA Planetary Fact Sheet",
    license: "Public Domain (NASA/JPL)",
    kind: "scientific",
  },
  {
    body: "جو حجمی، تاج خورشید و شیدر ستاره‌ها",
    asset: "GLSL Shaders (Rayleigh/Mie, Lommel-Seeliger, Blackbody)",
    resolution: "Procedural",
    source: "محاسبه‌ی لحظه‌ای در شیدر WebGL بر پایه رنگ طیف B-V و اپتیک جوی",
    license: "STELLARA Shader",
    kind: "procedural",
  },
];

export const SCIENTIFIC_VS_ARTISTIC = {
  scientific: [
    "مختصات نجومی (RA/Dec ICRS)، پارالاکس، حرکت خاص، قدر ظاهری، شاخص رنگ B-V و نوع طیفی ۲۱ ستاره مستقیماً از Hipparcos-1 و Hipparcos-2 (ESA Gaia Archive) دریافت شده‌اند.",
    "مختصات سه‌بعدی ستاره‌ها (بر حسب پارسک) از رابطه‌ی دقیق کارتزین کروی محاسبه شده و بدون دستکاری در stars.json ذخیره می‌شوند.",
    "بردارهای موقعیت و سرعت ۸ سیاره از NASA JPL Horizons API (اپوک مرجع ۲۰۲۶-۱۲-۲۰ با قابلیت به‌روزرسانی زنده از /api/horizons) و مشخصات فیزیکی از NASA NSSDCA استخراج شده‌اند.",
    "نقشه‌های سطح، ابر و شب سیارات و ماه از مأموریت‌های واقعی NASA/JPL/ESA هستند و رنگ ستاره‌ها از دمای فوتومتریک B-V محاسبه می‌شود.",
    "انحراف محور واقعی (از جمله پس‌رو بودن زهره با ۱۷۷٫۴° و خوابیده بودن اورانوس با ۹۷٫۸°)، پخ‌شدگی قطبی و سایه‌ی متقابل زحل و حلقه‌ها حفظ شده‌اند.",
  ],
  artistic: [
    "فاصله‌های مداری و فاصله‌های بین‌ستاره‌ای برای نمایش در یک قاب فشرده شده‌اند (گزینه‌ی «نسبت واقعی شعاع» نسبت حقیقی اندازه‌ی سیارات را نمایش می‌دهد).",
    "خط مسیر تور راهنما صرفاً یک عنصر گرافیکی رابط کاربری است و مسیر فیزیکی سفر بین ستاره‌ها محسوب نمی‌شود.",
    "بیشتر ستاره‌ها عکس مستقیم سطح ندارند؛ برای آن‌ها از شیدر فیزیکی بر پایه‌ی رنگ طیف B-V استفاده می‌شود و تصاویر رنگ کاذب یا تصویرسازی با برچسب مجزا مشخص شده‌اند.",
    "شدت هاله‌ی خورشید، بلوم بسیار ملایم، پراکندگی جوی Single-Scattering و پس‌زمینه‌ی کهکشانی جلوه‌های بصری کنترل‌شده هستند.",
    "برجستگی دهانه‌های عطارد، ماه و مریخ با مشتق مکانی روشنایی تکسچر (screen-space bump) و حلقه‌های کم‌نور اورانوس به‌صورت رویه‌ای بازسازی شده‌اند.",
  ],
};

/* ---------------- رجیستری اجرام ---------------- */
const ORIGIN = (out: THREE.Vector3) => out.set(0, 0, 0);

export const OBJECTS: SpaceObject[] = [
  {
    id: "earth-close",
    layer: "earth",
    name: "زمین",
    latin: "Earth",
    kind: "سیاره‌ی ما",
    color: "#5298ff",
    close: 3.9,
    catalogPlanetId: "earth",
    missionCredit: "NASA Blue Marble (MODIS), Black Marble, SRTM/GEBCO",
    dataNote:
      "مدل سه‌بعدی شامل انحراف محور ۲۳٫۴°، پخ‌شدگی قطبی ۰٫۰۰۳۳۵، نقشه‌ی نرمال و Specular واقعی اقیانوس‌ها، سایه‌ی ابرها و جو Rayleigh/Mie.",
    rows: [
      ["قطر استوایی", "۱۲٬۷۴۲ کیلومتر"],
      ["انحراف محور", "۲۳٫۴۴°"],
      ["طول سال", "۳۶۵٫۲۵ روز"],
      ["آلبدوی باند", "۰٫۲۹۴"],
      ["جو", "۷۸٪ N₂ · ۲۱٪ O₂"],
    ],
    pos: ORIGIN,
  },
  {
    id: "moon",
    layer: "earth",
    name: "ماه",
    latin: "Moon",
    kind: "قمر طبیعی",
    color: "#c9c5bd",
    close: 1.45,
    missionCredit: "NASA/GSFC LRO (LROC & LOLA)",
    dataNote:
      "تکسچر ۲K دهانه‌ها و دریاوارهای واقعی ماه با مدل پراکندگی لومل-سیلیگر (سنگ‌پوش بی‌هوا) و قفل گرانشی واقعی به سمت زمین.",
    rows: [
      ["فاصله از زمین", "۳۸۴٬۴۰۰ کیلومتر (فشرده)"],
      ["قطر", "۳٬۴۷۴ کیلومتر (۰٫۲۷۳ زمین)"],
      ["دوره‌ی مداری", "۲۷٫۳۲ روز"],
      ["آلبدوی باند", "۰٫۱۱"],
      ["شیب مداری", "۵٫۱۴° نسبت به دایره‌البروج"],
    ],
    pos: (out, ms) => moonDirection(ms, out).multiplyScalar(14),
  },
  {
    id: "sun",
    layer: "solar",
    name: "خورشید",
    latin: "Sun · Sol",
    kind: "ستاره‌ی مرکزی منظومه",
    color: "#ffcf7c",
    close: 38,
    missionCredit: "NASA SDO (Solar Dynamics Observatory) — AIA / HMI",
    dataNote:
      "بافت سطح بر پایه مشاهدات واقعی NASA SDO به همراه تاج حجمی و زبانه‌های مغناطیسی رویه‌ای.",
    rows: [
      ["رده‌ی طیفی", "G2V"],
      ["قطر", "۱٬۳۹۲٬۷۰۰ کیلومتر"],
      ["دمای فتوسفر", "۵٬۷۷۸ کلوین"],
      ["فاصله از زمین", "۱ AU (۸ دقیقه و ۲۰ ثانیه نوری)"],
    ],
    pos: ORIGIN,
  },
  ...PLANETS.map<SpaceObject>((p) => ({
    id: p.id,
    layer: "solar",
    name: p.name,
    latin: p.latin,
    kind: "سیاره‌ی منظومه شمسی",
    color: p.color,
    close: p.size * (p.ring ? 5.6 : 4.2) + 4,
    catalogPlanetId: p.id,
    missionCredit: p.missionCredit,
    dataNote: p.dataNote,
    searchTokens: `${p.name} ${p.latin} planet سیاره منظومه`.toLowerCase(),
    rows: [
      ["فاصله از خورشید", `${p.aFa} AU`],
      ["قطر استوایی", p.diameterFa],
      ["دوره‌ی مداری", p.yearFa],
      ["طول روز", p.dayFa],
      ["انحراف محور", p.tiltFa],
      ["خروج از مرکز", p.eccFa],
    ],
    pos: (out, ms) => planetPos(p, out, ms),
  })),
  ...CATALOG_STARS.map<SpaceObject>((s) => {
    const objId = s.id === "sun" ? "sol" : s.id;
    return {
      id: objId,
      layer: "stars",
      name: s.name_fa,
      latin: s.name_en,
      kind: s.id === "sun" ? "ستاره‌ی مبدأ (خورشید)" : "ستاره‌ی کاتالوگ",
      color: s.color_hex,
      close: Math.max(displayStarSize(s) * 13.8, 42.5),
      gift: s.id !== "sun",
      catalogStarId: s.id,
      missionCredit: s.image_source,
      dataNote: s.data_quality.discrepancies[0] ?? s.data_quality.notes,
      searchTokens: [
        s.name_fa,
        s.name_en,
        ...s.aliases,
        s.constellation,
        s.catalog_ids.hip ? `HIP ${s.catalog_ids.hip}` : "",
        s.catalog_ids.hd ? `HD ${s.catalog_ids.hd}` : "",
        s.catalog_ids.hr ? `HR ${s.catalog_ids.hr}` : "",
        s.catalog_ids.gaia_dr3 ? `Gaia ${s.catalog_ids.gaia_dr3}` : "",
        s.catalog_ids.common ?? "",
      ]
        .join(" ")
        .toLowerCase(),
      rows: [
        [
          "شناسه کاتالوگ",
          s.catalog_ids.hip
            ? `HIP ${s.catalog_ids.hip}${s.catalog_ids.hd ? ` · HD ${s.catalog_ids.hd}` : ""}`
            : "Sol (مرکز)",
        ],
        [
          "مختصات سماوی",
          s.ra != null
            ? `${formatRA(s.ra)} / ${formatDec(s.dec)}`
            : "مبدأ منظومه",
        ],
        [
          "فاصله",
          s.id === "sun"
            ? "۰ pc (۱ AU از زمین)"
            : s.distance_ly != null
              ? `${fa(s.distance_ly, 2)} ± ${fa(s.distance_ly_err ?? 0, 2)} سال نوری`
              : "—",
        ],
        [
          "قدر ظاهری / طیف",
          `${fa(s.apparent_magnitude, 2)} · ${s.spectral_type ?? "—"}`,
        ],
        ["دمای مؤثر", s.temperature ? `${fa(s.temperature, 0)} K` : "—"],
        ["صورت فلکی", s.constellation],
      ],
      pos: (out, ms) => starScenePosition(s, ms, displayStarRadius, out),
    };
  }),
  {
    id: "milkyway-sun",
    layer: "galaxy",
    name: "اینجا خانه‌ی ماست",
    latin: "Solar System",
    kind: "موقعیت ما",
    color: "#ffd9a0",
    close: 1400,
    rows: [
      ["فاصله تا مرکز", "حدود ۲۷٬۰۰۰ سال نوری"],
      ["جایگاه", "بازوی جبار (Orion Spur)"],
    ],
    pos: (out) => out.copy(GAL_SUN),
  },
  {
    id: "sgr-a",
    layer: "galaxy",
    name: "مرکز کهکشان",
    latin: "Sagittarius A*",
    kind: "سیاه‌چاله‌ی ابرپرجرم",
    color: "#ffcf8a",
    close: 2200,
    rows: [
      ["فاصله تا ما", "حدود ۲۷٬۰۰۰ سال نوری"],
      ["جرم", "حدود ۴ میلیون برابر خورشید"],
    ],
    pos: ORIGIN,
  },
];

export const OBJECT_MAP: Record<string, SpaceObject> = Object.fromEntries(
  OBJECTS.map((o) => [o.id, o]),
);
