import * as THREE from "three";

/* ============================================================
   داده‌های علمی منظومه‌ی شمسی — مرجع: NASA NSSDCA Planetary Fact Sheet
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
  earth: { id: "earth", label: "زمین", dist: 3.9, min: 1.55, max: 70, target: [0, 0, 0], az: 0, el: 0.22 },
  solar: {
    id: "solar", label: "منظومه‌ی شمسی", dist: 820, min: 30, max: 1600,
    target: [0, 0, 0], az: 0.62, el: 0.68,
    note: "فاصله‌های مداری فشرده شده‌اند؛ انحراف محور، خروج از مرکز، شیب مداری و چرخش بر اساس NASA NSSDCA است.",
  },
  stars: {
    id: "stars", label: "ستاره‌های نزدیک", dist: 430, min: 30, max: 900,
    target: [0, 0, 0], az: 0.4, el: 0.45,
    note: "جهت ستاره‌ها واقعی است؛ فاصله‌ها فشرده شده‌اند",
  },
  galaxy: {
    id: "galaxy", label: "راه شیری", dist: 14000, min: 1500, max: 32000,
    target: [0, 0, 0], az: 0.3, el: 0.95,
    note: "نمای مصور از شکل کهکشان",
  },
};
export const MODE_ORDER: ModeId[] = ["earth", "solar", "stars", "galaxy"];
export const NEXT_MODE: Partial<Record<ModeId, ModeId>> = {
  earth: "solar", solar: "stars", stars: "galaxy",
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
  return out.set(Math.cos(lam), Math.sin(lam) * Math.sin(EPS), -Math.sin(lam) * Math.cos(EPS)).normalize();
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
  return ((((h % 24) + 24) % 24) * 15) * RAD;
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
    missionCredit: "NASA/JPL/JHUAPL — MESSENGER (via Solar System Scope, CC BY 4.0)",
    dataNote: "موزاییک رنگ طبیعی سطح بر پایه داده‌های واقعی فضاپیمای MESSENGER؛ بازتاب سطح با مدل لومل-سیلیگر برای اجرام بی‌هوا تنظیم شده است.",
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
    missionCredit: "NASA/JPL Magellan & Mariner/Pioneer/Venus Express (CC BY 4.0)",
    dataNote: "نمای ظاهری لایه‌ی ابرهای ضخیم و چرخش پس‌رو بر پایه مشاهدات NASA/ESA؛ هاله‌ی جوی مدل پراکندگی Mie تقریبی است.",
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
    missionCredit: "NASA Blue Marble (MODIS), Black Marble (DMSP/VIIRS) via Three.js",
    dataNote: "نقشه‌ی سطح، برجستگی و بازتاب اقیانوس‌ها بر پایه داده‌های واقعی NASA است؛ پراکندگی Rayleigh/Mie جو مدل ریاضی نمایشی است.",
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
    dataNote: "بافت سطح شامل کوه المپ، دره‌ی مارینر و کلاهک‌های قطبی واقعی است؛ غروب آبی-خاکستری نازک جو تقریبی و هنری-علمی است.",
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
    missionCredit: "NASA/JPL Voyager, Cassini & Hubble (via Solar System Scope, CC BY 4.0)",
    dataNote: "پخ‌شدگی قطبی (۰٫۰۶۵)، چرخش بسیار سریع و نوارهای ابری با لکه‌ی سرخ بزرگ مطابق داده‌های علمی واقعی است.",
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
    missionCredit: "NASA/JPL-Caltech/SSI — Cassini-Huygens (via Solar System Scope, CC BY 4.0)",
    dataNote: "پخ‌شدگی قطبی محسوس (۰٫۰۹۸)، نسبت دقیق حلقه‌ها و سایه‌ی متقابل سیاره و حلقه بر پایه هندسه‌ی واقعی محاسبه می‌شود.",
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
    missionCredit: "NASA/JPL Voyager 2 (via Solar System Scope, CC BY 4.0) — حلقه‌ها رویه‌ای",
    dataNote: "رنگ فیروزه‌ای طبیعی ناشی از جذب قرمز توسط متان است؛ حلقه‌های بسیار کم‌نور اورانوس به‌صورت رویه‌ای بر اساس شعاع‌های Voyager 2 بازسازی شده‌اند.",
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
    missionCredit: "NASA/JPL Voyager 2 & Hubble (via Solar System Scope, CC BY 4.0)",
    dataNote: "آبی ملایم‌تر و طبیعی‌تر مطابق کالیبراسیون مجدد ۲۰۲۵-۲۰۲۴ Voyager 2 و مشاهدات تلسکوپ هابل نمایش داده می‌شود.",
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
  const nu = 2 * Math.atan2(Math.sqrt(1 + p.ecc) * Math.sin(E / 2), Math.sqrt(1 - p.ecc) * Math.cos(E / 2));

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

/** محاسبه‌ی نقاط دقیق مدار بیضوی شیب‌دار برای رسم خط مدار */
export function planetOrbitPoints(p: PlanetData, segments = 256): THREE.Vector3[] {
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

/* ---------------- ستاره‌ها ---------------- */
export type StarData = {
  id: string; name: string; latin: string; ra: number; dec: number; ly: number;
  mag: number; color: string; size: number; spectral: string; con: string;
  approx?: boolean; vec: THREE.Vector3;
};

export const starRadius = (ly: number) => 6 * Math.sqrt(ly);

type Src = [string, string, string, number, number, number, number, string, number, string, string, boolean?];
const SRC: Src[] = [
  ["sirius", "شباهنگ", "Sirius", 6.752, -16.72, 8.6, -1.46, "#cfe0ff", 3.2, "A1V", "سگ بزرگ"],
  ["canopus", "سهیل", "Canopus", 6.4, -52.7, 310, -0.74, "#fff4dc", 3, "A9II", "ناو", true],
  ["arcturus", "سماک رامح", "Arcturus", 14.262, 19.18, 36.7, -0.05, "#ffb872", 3, "K1.5III", "گاوران"],
  ["vega", "نسر واقع", "Vega", 18.615, 38.78, 25, 0.03, "#cfe0ff", 3, "A0V", "شلیاق"],
  ["capella", "عیوق", "Capella", 5.278, 46.0, 43, 0.08, "#ffe9a8", 2.8, "G8III", "ارابه‌ران"],
  ["rigel", "ریگل", "Rigel", 5.242, -8.2, 860, 0.13, "#a9c6ff", 3, "B8Ia", "جبار", true],
  ["procyon", "شعرای شامی", "Procyon", 7.655, 5.22, 11.5, 0.34, "#fff3d6", 2.6, "F5IV‑V", "سگ کوچک"],
  ["betelgeuse", "ابط‌الجوزا", "Betelgeuse", 5.919, 7.41, 550, 0.5, "#ff7a52", 3, "M1‑2Ia", "جبار", true],
  ["altair", "نسر طایر", "Altair", 19.846, 8.87, 16.7, 0.76, "#e8f0ff", 2.5, "A7V", "عقاب"],
  ["aldebaran", "دبران", "Aldebaran", 4.599, 16.51, 65, 0.86, "#ffa05c", 2.6, "K5III", "ثور"],
  ["antares", "قلب‌العقرب", "Antares", 16.49, -26.43, 550, 1.06, "#ff6a4a", 2.8, "M1.5Iab", "کژدم", true],
  ["spica", "سماک اعزل", "Spica", 13.42, -11.16, 250, 0.97, "#9fbcff", 2.5, "B1III‑IV", "سنبله", true],
  ["pollux", "پولوکس", "Pollux", 7.755, 28.03, 34, 1.14, "#ffc78a", 2.4, "K0III", "جوزا"],
  ["fomalhaut", "فم‌الحوت", "Fomalhaut", 22.961, -29.62, 25, 1.16, "#e3ecff", 2.4, "A3V", "ماهی جنوبی"],
  ["deneb", "ذنب‌الدجاجه", "Deneb", 20.69, 45.28, 2600, 1.25, "#f0f4ff", 2.8, "A2Ia", "دجاجه", true],
  ["regulus", "قلب‌الاسد", "Regulus", 10.139, 11.97, 79, 1.35, "#b5ccff", 2.2, "B8IVn", "اسد"],
  ["polaris", "ستاره قطبی", "Polaris", 2.53, 89.26, 430, 1.98, "#fff0c8", 2.2, "F7Ib", "دب اصغر", true],
  ["acen", "آلفا قنطورس", "Alpha Centauri", 14.66, -60.83, 4.37, -0.01, "#fff2c0", 3, "G2V", "قنطورس"],
  ["proxima", "پروکسیما قنطورس", "Proxima Centauri", 14.495, -62.68, 4.24, 11.13, "#ff6b4a", 1.5, "M5.5Ve", "قنطورس"],
  ["bellatrix", "بلاتریکس", "Bellatrix", 5.419, 6.35, 250, 1.64, "#aac4ff", 2, "B2III", "جبار", true],
  ["alnilam", "النیلم", "Alnilam", 5.603, -1.2, 2000, 1.69, "#a8c4ff", 2.3, "B0Ia", "جبار", true],
  ["mizar", "میزار", "Mizar", 13.399, 54.93, 83, 2.04, "#dfe8ff", 1.8, "A2V", "دب اکبر"],
  ["dubhe", "دوبهه", "Dubhe", 11.062, 61.75, 123, 1.79, "#ffc890", 1.9, "K0III", "دب اکبر"],
  ["barnard", "ستاره بارنارد", "Barnard's Star", 17.963, 4.69, 5.96, 9.5, "#ff8a60", 1.5, "M4V", "مارافعی"],
];

export const STARS: StarData[] = SRC.map(([id, name, latin, ra, dec, ly, mag, color, size, spectral, con, approx]) => {
  const a = ra * 15 * RAD;
  const d = dec * RAD;
  const vec = new THREE.Vector3(Math.cos(d) * Math.cos(a), Math.sin(d), -Math.cos(d) * Math.sin(a)).multiplyScalar(starRadius(ly));
  return { id, name, latin, ra, dec, ly, mag, color, size, spectral, con, approx, vec };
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
    asset: "earth_day.jpg · earth_normal.jpg · earth_specular.jpg · earth_clouds.png · earth_night.png",
    resolution: "2048×1024 / 1024×512",
    source: "NASA Blue Marble (MODIS), SRTM/GEBCO, DMSP/VIIRS Black Marble (via Three.js)",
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
    source: "NASA/JPL Magellan (رادار سطح) & Mariner/Pioneer/Venus Express (ابرها)",
    license: "CC BY 4.0",
    kind: "scientific",
  },
  {
    body: "مریخ (Mars)",
    asset: "mars.jpg",
    resolution: "2048×1024",
    source: "NASA/JPL Viking & Mars Global Surveyor (MOLA) (via Solar System Scope)",
    license: "CC BY 4.0",
    kind: "scientific",
  },
  {
    body: "مشتری (Jupiter)",
    asset: "jupiter.jpg",
    resolution: "2048×1024",
    source: "NASA/JPL Voyager, Cassini-Huygens & Hubble (via Solar System Scope)",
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
    source: "NASA/JPL Voyager 2 (via Solar System Scope)؛ حلقه‌ها رویه‌ای بر اساس داده‌های Voyager 2",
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
    asset: "sun.jpg",
    resolution: "2048×1024",
    source: "NASA SDO (Solar Dynamics Observatory) / فتوسفر (via Solar System Scope)",
    license: "CC BY 4.0",
    kind: "scientific",
  },
  {
    body: "جو حجمی، تاج خورشید و سایه‌ها",
    asset: "GLSL Shaders (Rayleigh/Mie, Lommel-Seeliger, Limb Darkening)",
    resolution: "Procedural",
    source: "محاسبه‌ی لحظه‌ای در شیدر WebGL بر پایه قوانین اپتیک جوی و هندسه‌ی پرتو",
    license: "STELLARA Shader",
    kind: "procedural",
  },
];

export const SCIENTIFIC_VS_ARTISTIC = {
  scientific: [
    "نقشه‌های سطح، ابر و شب واقعی مأموریت‌های NASA، JPL و ESA (Blue Marble، LRO، MESSENGER، Magellan، MOLA، Cassini، Voyager 2 و SDO).",
    "انحراف محور واقعی (از جمله پس‌رو بودن زهره با ۱۷۷٫۴° و خوابیده بودن اورانوس با ۹۷٫۸°).",
    "مدارهای کپلری بیضوی با خروج از مرکز (e) و شیب مداری (i) واقعی از NASA NSSDCA.",
    "دوره‌ی چرخش محوری، پخ‌شدگی قطبی غول‌های گازی، نسبت حلقه‌های زحل و قفل گرانشی ماه.",
    "مدل‌های نوری فیزیکی: پراکندگی لومل-سیلیگر برای اجرام سنگی بی‌هوا، انعکاس اقیانوس‌ها با نقشه Specular، سایه‌ی متقابل زحل و حلقه‌ها و تیرگی لبه‌ی خورشید.",
  ],
  artistic: [
    "فاصله‌های مداری و در حالت پیش‌فرض اندازه‌ی سیارات برای خوانایی در یک قاب فشرده شده‌اند (گزینه‌ی «مقیاس نسبی واقعی» نسبت حقیقی شعاع‌ها را نمایش می‌دهد).",
    "شدت هاله‌ی خورشید، بلوم بسیار ملایم، پس‌زمینه‌ی کهکشانی و روشنایی شب‌تابی بسیار ناچیز سمت تاریک (برای دیده شدن ساختار) جلوه‌های بصری کنترل‌شده هستند.",
    "پراکندگی جوی و لایه‌ی ابرهای در حال حرکت زمین/زهره تقریبی تک‌پراکندگی (Single-Scattering) برای حفظ نرخ فریم هستند.",
    "برجستگی دهانه‌های عطارد، ماه و مریخ از مشتق مکانی روشنایی تکسچر (screen-space bump) سنتز می‌شود و جایگزین DEM لیزری کامل نیست.",
    "حلقه‌های کم‌نور اورانوس و کمربند سیارک‌ها بازسازی رویه‌ای با الهام از نسبت‌های واقعی هستند.",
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
    missionCredit: "NASA Blue Marble (MODIS), Black Marble, SRTM/GEBCO",
    dataNote: "مدل سه‌بعدی شامل انحراف محور ۲۳٫۴°، پخ‌شدگی قطبی ۰٫۰۰۳۳۵، نقشه‌ی نرمال و Specular واقعی اقیانوس‌ها، سایه‌ی ابرها و جو Rayleigh/Mie.",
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
    dataNote: "تکسچر ۲K دهانه‌ها و دریاوارهای واقعی ماه با مدل پراکندگی لومل-سیلیگر (سنگ‌پوش بی‌هوا) و قفل گرانشی واقعی به سمت زمین.",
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
    latin: "Sun",
    kind: "ستاره‌ی رده‌ی G2V",
    color: "#ffcf94",
    close: 65,
    missionCredit: "NASA SDO (Solar Dynamics Observatory)",
    dataNote: "بافت فتوسفر خورشید همراه با قانون تیرگی لبه (Limb Darkening) و تاج کنترل‌شده برای نمایش طبیعی بدون اغراق رنگی.",
    rows: [
      ["رده‌ی طیفی", "G2V (۵٬۷۷۸ کلوین)"],
      ["قطر", "۱٫۳۹۲ میلیون کیلومتر (۱۰۹ زمین)"],
      ["فاصله تا زمین", "۱۴۹٫۶ میلیون کیلومتر (۱ AU)"],
      ["دوره چرخش استوایی", "۲۵٫۰۵ روز"],
      ["سن", "حدود ۴٫۶ میلیارد سال"],
    ],
    pos: ORIGIN,
  },
  ...PLANETS.map<SpaceObject>((p) => ({
    id: p.id,
    layer: "solar",
    name: p.name,
    latin: p.latin,
    kind: p.id === "jupiter" || p.id === "saturn" ? "غول گازی" : p.id === "uranus" || p.id === "neptune" ? "غول یخی" : "سیاره‌ی سنگی",
    color: p.color,
    close: Math.max(p.size * 3.8, 16),
    missionCredit: p.missionCredit,
    dataNote: p.dataNote,
    rows: [
      ["فاصله از خورشید", `${p.aFa} AU`],
      ["خروج از مرکز / شیب", `${p.eccFa} · ${p.inclFa}`],
      ["انحراف محور", p.tiltFa],
      ["طول سال / روز", `${p.yearFa} · ${p.dayFa}`],
      ["قطر استوایی", p.diameterFa],
      ["آلبدوی باند", p.albedoFa],
      ["جو", p.atmoFa],
    ],
    pos: (out, ms) => planetPos(p, out, ms),
  })),
  ...STARS.map<SpaceObject>((s) => ({
    id: s.id,
    layer: "stars",
    name: s.name,
    latin: s.latin,
    kind: "ستاره",
    color: s.color,
    close: 26,
    gift: true,
    rows: [
      ["فاصله", `${s.approx ? "حدود " : ""}${fa(s.ly, 1)} سال نوری`],
      ["قدر ظاهری", fa(s.mag)],
      ["رده‌ی طیفی", s.spectral],
      ["صورت فلکی", s.con],
    ],
    pos: (out) => out.copy(s.vec),
  })),
  {
    id: "milkyway-sun",
    layer: "galaxy",
    name: "اینجا خانه‌ی ماست",
    latin: "Solar System",
    kind: "موقعیت ما",
    color: "#ffd9a0",
    close: 1400,
    rows: [["فاصله تا مرکز", "حدود ۲۷٬۰۰۰ سال نوری"], ["جایگاه", "بازوی جبار (Orion Spur)"]],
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
    rows: [["فاصله تا ما", "حدود ۲۷٬۰۰۰ سال نوری"], ["جرم", "حدود ۴ میلیون برابر خورشید"]],
    pos: ORIGIN,
  },
];

export const OBJECT_MAP: Record<string, SpaceObject> = Object.fromEntries(OBJECTS.map((o) => [o.id, o]));
