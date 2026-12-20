import * as THREE from "three";
import starsRaw from "@/data/catalog/stars.json";
import starImagesRaw from "@/data/catalog/starImages.json";
import planetsRaw from "@/data/catalog/planets.json";
import toursRaw from "@/data/catalog/tours.json";

export type StarImageType =
  | "Direct Observation"
  | "Telescope Observation"
  | "Scientific Visualization"
  | "Artist Impression";

export type GiftStatus = "available" | "reserved" | "gifted" | "not_for_sale";

export type StarImageRecord = {
  id: string;
  star_id: string;
  url: string;
  fallback_url: string;
  title_fa: string;
  title_en: string;
  description_fa: string;
  mission: string;
  captured_at: string | null;
  source_url: string;
  credit: string;
  image_type: StarImageType;
  is_primary: boolean;
};

export type CatalogStar = {
  id: string;
  slug: string;
  name_fa: string;
  name_en: string;
  aliases: string[];
  catalog_ids: {
    hip: number | null;
    hd: number | null;
    hr: number | null;
    gaia_dr3: string | null;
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
    gaia_dr3_mas?: number | null;
    gaia_dr3_err_mas?: number | null;
  } | null;
  distance_pc: number | null;
  distance_pc_err: number | null;
  distance_ly: number | null;
  distance_ly_err: number | null;
  proper_motion_ra: number | null;
  proper_motion_dec: number | null;
  apparent_magnitude: number;
  absolute_magnitude: number | null;
  spectral_type: string | null;
  color_index: number | null;
  temperature: number | null;
  temperature_source: string | null;
  radius: { value: number; unit: string; relative_to_sun?: number; source?: string } | null;
  mass: { value: number; unit: string; relative_to_sun?: number; source?: string } | null;
  luminosity: { value: number; unit: string; watts?: number; source?: string } | null;
  constellation: string;
  scientific_description_fa: string;
  coordinates_3d: {
    x: number;
    y: number;
    z: number;
    unit: "pc";
    frame: string;
  };
  color_hex: string;
  main_image_url: string;
  image_type: StarImageType;
  image_source: string;
  image_credit: string;
  data_sources: string[];
  data_quality: {
    status: "verified" | "high_uncertainty";
    fetched_at: string;
    primary_source: string;
    discrepancies: string[];
    notes: string;
  };
  gift_status: GiftStatus;
  featured: boolean;
  created_at: string;
  updated_at: string;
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
  mode: "mixed" | "stars";
  disclaimer: string;
  stops: string[];
};

export const CATALOG_STARS: CatalogStar[] = starsRaw.stars as CatalogStar[];
export const STAR_IMAGES: StarImageRecord[] = starImagesRaw.images as StarImageRecord[];
export const CATALOG_PLANETS: CatalogPlanet[] = planetsRaw.planets as CatalogPlanet[];
export const GUIDED_TOURS: GuidedTour[] = toursRaw.tours as GuidedTour[];

export const CATALOG_STAR_BY_ID: Record<string, CatalogStar> = Object.fromEntries(
  CATALOG_STARS.map((s) => [s.id, s]),
);
export const CATALOG_STAR_INDEX: Record<string, number> = Object.fromEntries(
  CATALOG_STARS.map((s, idx) => [s.id, idx]),
);
export const STAR_IMAGES_BY_STAR_ID: Record<string, StarImageRecord[]> = STAR_IMAGES.reduce(
  (acc, im) => {
    if (!acc[im.star_id]) acc[im.star_id] = [];
    acc[im.star_id].push(im);
    return acc;
  },
  {} as Record<string, StarImageRecord[]>,
);
export const CATALOG_PLANET_BY_ID: Record<string, CatalogPlanet> = Object.fromEntries(
  CATALOG_PLANETS.map((p) => [p.id, p]),
);
export const GUIDED_TOUR_BY_ID: Record<string, GuidedTour> = Object.fromEntries(
  GUIDED_TOURS.map((t) => [t.id, t]),
);

export const CONSTELLATIONS: string[] = Array.from(
  new Set(CATALOG_STARS.filter((s) => s.id !== "sun").map((s) => s.constellation)),
).sort((a, b) => a.localeCompare(b, "fa"));

export const IMAGE_TYPE_LABEL: Record<StarImageType, string> = {
  "Direct Observation": "تصویر مستقیم رصدی",
  "Telescope Observation": "تصویر تلسکوپی مرتبط",
  "Scientific Visualization": "بازسازی علمی",
  "Artist Impression": "تصویر هنری",
};

export type StarColorBucket = "all" | "blue" | "white" | "yellow" | "orange" | "red";
export type StarDistanceBucket = "all" | "near" | "mid" | "far" | "deep";

export type StarFilterState = {
  query: string;
  color: StarColorBucket;
  spectral: string;
  distance: StarDistanceBucket;
  constellation: string;
  featuredOnly: boolean;
};

export const DEFAULT_STAR_FILTERS: StarFilterState = {
  query: "",
  color: "all",
  spectral: "all",
  distance: "all",
  constellation: "all",
  featuredOnly: false,
};

export function getStarColorBucket(star: CatalogStar): Exclude<StarColorBucket, "all"> {
  const t = star.temperature ?? 5800;
  if (t >= 11000) return "blue";
  if (t >= 7400) return "white";
  if (t >= 5200) return "yellow";
  if (t >= 3900) return "orange";
  return "red";
}

export function getSpectralLetter(star: CatalogStar): string {
  const m = (star.spectral_type || "").trim().match(/^([OBAFGKM])/i);
  return m ? m[1].toUpperCase() : "OTHER";
}

export function matchesStarFilters(star: CatalogStar, f: StarFilterState): boolean {
  if (f.featuredOnly && !star.featured) return false;
  if (f.color !== "all" && getStarColorBucket(star) !== f.color) return false;
  if (f.spectral !== "all" && getSpectralLetter(star) !== f.spectral) return false;
  if (f.constellation !== "all" && star.constellation !== f.constellation) return false;

  const d = star.distance_ly ?? 0;
  if (f.distance === "near" && d > 30) return false;
  if (f.distance === "mid" && (d <= 30 || d > 150)) return false;
  if (f.distance === "far" && (d <= 150 || d > 600)) return false;
  if (f.distance === "deep" && d <= 600) return false;

  const q = f.query.trim().toLowerCase();
  if (q) {
    const hay = [
      star.name_fa,
      star.name_en,
      star.slug,
      star.constellation,
      ...star.aliases,
      star.catalog_ids.hip ? `hip ${star.catalog_ids.hip}` : "",
      star.catalog_ids.hd ? `hd ${star.catalog_ids.hd}` : "",
      star.catalog_ids.hr ? `hr ${star.catalog_ids.hr}` : "",
      star.catalog_ids.gaia_dr3 ? `gaia ${star.catalog_ids.gaia_dr3}` : "",
      star.catalog_ids.common ?? "",
    ]
      .join(" ")
      .toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

export function hasActiveFilters(f: StarFilterState): boolean {
  return (
    f.query.trim() !== "" ||
    f.color !== "all" ||
    f.spectral !== "all" ||
    f.distance !== "all" ||
    f.constellation !== "all" ||
    f.featuredOnly
  );
}

export function getSuggestedStars(star: CatalogStar, count = 4): CatalogStar[] {
  const bucket = getStarColorBucket(star);
  return CATALOG_STARS.filter((s) => s.id !== star.id && s.id !== "sun")
    .map((s) => {
      let score = 0;
      if (s.constellation === star.constellation) score += 3;
      if (getStarColorBucket(s) === bucket) score += 2;
      if (s.featured) score += 1.5;
      score -= Math.abs(s.apparent_magnitude - star.apparent_magnitude) * 0.2;
      return { s, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map((x) => x.s);
}

const DEG = Math.PI / 180;
const MAS_TO_DEG = 1 / 3600000;
const HIP_EPOCH_YEAR = 1991.25;

export function starScenePosition(
  star: CatalogStar,
  simMs: number,
  scaleDistance: (distanceLy: number) => number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const ly = star.distance_ly ?? 0;
  if (star.ra == null || star.dec == null || ly <= 0) {
    return out.set(0, 0, 0);
  }
  const simYear = 1970 + simMs / (365.25 * 86400 * 1000);
  const dtYears = simYear - HIP_EPOCH_YEAR;
  const decRad0 = star.dec * DEG;
  const pmRaDeg =
    star.proper_motion_ra != null && Math.cos(decRad0) > 0.001
      ? (star.proper_motion_ra * dtYears * MAS_TO_DEG) / Math.cos(decRad0)
      : 0;
  const pmDecDeg = star.proper_motion_dec != null ? star.proper_motion_dec * dtYears * MAS_TO_DEG : 0;

  const raRad = (star.ra + pmRaDeg) * DEG;
  const decRad = (star.dec + pmDecDeg) * DEG;

  const r = scaleDistance(ly);
  return out.set(
    Math.cos(decRad) * Math.cos(raRad) * r,
    Math.sin(decRad) * r,
    -Math.cos(decRad) * Math.sin(raRad) * r,
  );
}

// Vast real 3D spacing so focusing on one star keeps the other 99 stars genuinely far away
export const displayStarRadius = (ly: number) => (ly <= 0 ? 0 : Math.pow(ly, 0.78) * 18.0);

export function displayStarSize(star: CatalogStar): number {
  if (star.id === "sun") return 4.2;
  const sp = star.spectral_type || "";
  const isSupergiant = /Ia|Ib/.test(sp);
  const isGiant = /III|II/.test(sp);
  const isDwarf = /V/.test(sp) && (star.temperature ?? 5800) < 5200;
  const base = Math.max(2.4, Math.min(4.8, 3.85 - star.apparent_magnitude * 0.22));
  if (isSupergiant) return Math.min(7.8, base * 1.58);
  if (isGiant) return Math.min(6.0, base * 1.26);
  if (isDwarf) return Math.max(2.2, base * 0.9);
  return Math.min(5.2, base);
}

export function formatRA(deg: number | null): string {
  if (deg == null) return "—";
  const hours = deg / 15;
  const h = Math.floor(hours);
  const mFloat = (hours - h) * 60;
  const m = Math.floor(mFloat);
  const s = (mFloat - m) * 60;
  return `${h.toString().padStart(2, "0")}h ${m.toString().padStart(2, "0")}m ${s.toFixed(2).padStart(5, "0")}s`;
}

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
