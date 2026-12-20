import * as THREE from "three";
import starsRaw from "@/data/catalog/stars.json";
import planetsRaw from "@/data/catalog/planets.json";
import toursRaw from "@/data/catalog/tours.json";

export type ImageType = "real_image" | "false_color" | "artist_impression" | "shader_procedural";

export type CatalogStar = {
  id: string;
  name_fa: string;
  name_en: string;
  alt_names: string[];
  constellation: string;
  catalog_ids: {
    hip: number | null;
    hd: number | null;
    hr: number | null;
    common?: string;
  };
  ra: number | null;
  dec: number | null;
  epoch: string;
  parallax: {
    value_mas: number;
    uncertainty_mas: number;
    source: string;
    hip1_mas: number;
    hip1_err_mas: number;
    hip2_mas: number | null;
    hip2_err_mas: number | null;
  } | null;
  distance_pc: number;
  distance_pc_err?: number;
  distance_ly: number;
  distance_ly_err?: number;
  proper_motion: {
    ra_mas_yr: number;
    dec_mas_yr: number;
    ra_err_mas_yr: number;
    dec_err_mas_yr: number;
  } | null;
  magnitude: number;
  spectral_type: string | null;
  b_v: number | null;
  temperature: number | null;
  temperature_source: string | null;
  radius: { value: number; unit: string; relative_to_sun: number } | null;
  mass: { value: number; unit: string; relative_to_sun: number } | null;
  coordinates_3d: {
    x: number;
    y: number;
    z: number;
    unit: "pc";
    frame: string;
  };
  color_hex: string;
  image_url: string | null;
  image_source: string;
  image_type: ImageType;
  image_note: string | null;
  source_urls: string[];
  data_quality: {
    status: "verified" | "high_uncertainty";
    fetched_at: string;
    primary_source: string;
    discrepancies: string[];
    notes: string;
  };
};

export type CatalogPlanet = {
  id: string;
  jpl_command_id: string;
  name_fa: string;
  name_en: string;
  radius: { value: number; unit: "km"; relative_to_earth: number };
  mass: { value: number; unit: "kg" };
  density: { value: number; unit: "g/cm^3" };
  rotation_period: { value: number; unit: "hours"; retrograde: boolean };
  orbital_period: { value: number; unit: "days" };
  axial_tilt: { value: number; unit: "deg" };
  semi_major_axis: { value: number; unit: "AU" };
  oblateness: number;
  bond_albedo: number;
  atmosphere: string;
  orbital_elements: {
    eccentricity: number;
    inclination_deg: number;
    ascending_node_deg: number;
    perihelion_deg: number;
    mean_longitude_j2000_deg: number;
    frame: string;
  };
  position_vector: {
    x: number;
    y: number;
    z: number;
    unit: "AU";
    epoch: string;
    frame: string;
  } | null;
  velocity_vector: {
    vx: number;
    vy: number;
    vz: number;
    unit: "AU/day";
    epoch: string;
    frame: string;
  } | null;
  texture_url: string;
  image_source: string;
  source_urls: string[];
  data_quality: {
    status: string;
    fetched_at: string;
    primary_source: string;
  };
};

export type GuidedTour = {
  id: string;
  title: string;
  description: string;
  mode: "mixed" | "stars" | "solar";
  disclaimer: string;
  stops: string[];
};

export const CATALOG_STARS: CatalogStar[] = starsRaw.stars as CatalogStar[];
export const CATALOG_PLANETS: CatalogPlanet[] = planetsRaw.planets as CatalogPlanet[];
export const GUIDED_TOURS: GuidedTour[] = toursRaw.tours as GuidedTour[];

export const CATALOG_STAR_BY_ID: Record<string, CatalogStar> = Object.fromEntries(
  CATALOG_STARS.map((s) => [s.id, s]),
);
export const CATALOG_PLANET_BY_ID: Record<string, CatalogPlanet> = Object.fromEntries(
  CATALOG_PLANETS.map((p) => [p.id, p]),
);
export const GUIDED_TOUR_BY_ID: Record<string, GuidedTour> = Object.fromEntries(
  GUIDED_TOURS.map((t) => [t.id, t]),
);

const DEG = Math.PI / 180;
const MAS_TO_DEG = 1 / 3600000;
const HIP_EPOCH_YEAR = 1991.25;

/**
 * تبدیل مختصات علمی ICRS (بر حسب پارسک) به بردار سه‌بعدی نمایش Three.js (Y-up = قطب شمال سماوی)
 * همراه با لحاظ‌کردن حرکت خاص (Proper Motion) از اپوک Hipparcos (J1991.25) تا تاریخ دلخواه
 * نکته: مختصات علمی اصلی داخل stars.json دست‌نخورده باقی می‌مانند.
 */
export function starScenePosition(
  star: CatalogStar,
  simMs: number,
  scaleDistance: (distanceLy: number) => number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  if (star.ra == null || star.dec == null || star.distance_ly <= 0) {
    return out.set(0, 0, 0);
  }
  const simYear = 1970 + simMs / (365.25 * 86400 * 1000);
  const dtYears = simYear - HIP_EPOCH_YEAR;
  const decRad0 = star.dec * DEG;
  const pmRaDeg =
    star.proper_motion && Math.cos(decRad0) > 0.001
      ? (star.proper_motion.ra_mas_yr * dtYears * MAS_TO_DEG) / Math.cos(decRad0)
      : 0;
  const pmDecDeg = star.proper_motion ? star.proper_motion.dec_mas_yr * dtYears * MAS_TO_DEG : 0;

  const raRad = (star.ra + pmRaDeg) * DEG;
  const decRad = (star.dec + pmDecDeg) * DEG;

  // دستگاه علمی: x = d cos(Dec) cos(RA), y = d cos(Dec) sin(RA), z = d sin(Dec)
  // تبدیل راست‌دست به Three.js (Y بالا = قطب شمال سماوی): (x, z, -y)
  const r = scaleDistance(star.distance_ly);
  return out.set(
    Math.cos(decRad) * Math.cos(raRad) * r,
    Math.sin(decRad) * r,
    -Math.cos(decRad) * Math.sin(raRad) * r,
  );
}

/** برچسب فارسی شفاف برای نوع تصویر */
export const IMAGE_TYPE_LABEL: Record<ImageType, string> = {
  real_image: "تصویر مستقیم علمی",
  false_color: "تصویر علمی (رنگ کاذب)",
  artist_impression: "تصویرسازی هنری (غیردیداری)",
  shader_procedural: "مدل شیدر فیزیکی (بدون عکس مستقیم سطح)",
};

/** فاصله‌ی نمایشی فشرده‌ی کنترل‌شده برای نمایش خوانای ستاره‌ها در مقیاس کهکشانی محلی */
export const displayStarRadius = (ly: number) => (ly <= 0 ? 0 : 12 + 8.5 * Math.pow(ly, 0.44));

/** محاسبه‌ی اندازه‌ی نمایشی کنترل‌شده از روی قدر ظاهری (تنها برای خوانایی بصری، نه مقیاس واقعی شعاع) */
export function displayStarSize(star: CatalogStar): number {
  if (star.id === "sun") return 5.0;
  // ابرغول‌ها کمی بزرگ‌تر برای تمایز بصری
  const sp = star.spectral_type || "";
  const isSupergiant = /Ia|Ib/.test(sp);
  const isGiant = /III|II/.test(sp);
  const base = Math.max(1.8, 3.6 - star.magnitude * 0.45);
  return isSupergiant ? base * 1.45 : isGiant ? base * 1.2 : base;
}

/** فرمت‌دهی RA به ساعت، دقیقه، ثانیه */
export function formatRA(deg: number | null): string {
  if (deg == null) return "—";
  const hours = deg / 15;
  const h = Math.floor(hours);
  const mFloat = (hours - h) * 60;
  const m = Math.floor(mFloat);
  const s = (mFloat - m) * 60;
  return `${h.toString().padStart(2, "0")}h ${m.toString().padStart(2, "0")}m ${s.toFixed(2).padStart(5, "0")}s`;
}

/** فرمت‌دهی Dec به درجه، دقیقه، ثانیه */
export function formatDec(deg: number | null): string {
  if (deg == null) return "—";
  const sign = deg < 0 ? "−" : "+";
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  const m = Math.floor(mFloat);
  const s = (mFloat - m) * 60;
  return `${sign}${d.toString().padStart(2, "0")}° ${m.toString().padStart(2, "0")}′ ${s.toFixed(1).padStart(4, "0")}″`;
}
