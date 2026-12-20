import * as THREE from "three";

/* ============================================================
   داده‌ها و ریاضیات نجومی (ساده‌شده و مصور، نه علمی-دقیق)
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
  earth: { id: "earth", label: "زمین", dist: 4.4, min: 1.7, max: 70, target: [0, 0, 0], az: 0, el: 0.25 },
  solar: {
    id: "solar", label: "منظومه‌ی شمسی", dist: 780, min: 40, max: 1500,
    target: [0, 0, 0], az: 0.6, el: 0.75,
    note: "فاصله‌ها و اندازه‌ها برای خوانایی فشرده شده‌اند",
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
  rows: [string, string][];
  pos: (out: THREE.Vector3, ms: number) => THREE.Vector3;
};

export const fa = (n: number, d = 2) =>
  n.toLocaleString("fa-IR", { maximumFractionDigits: d });

const RAD = Math.PI / 180;
const EPS = 23.4393 * RAD;
const J2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
export const daysSince = (ms: number) => (ms - J2000) / 86400000;

// طول دایره‌البروجی → دستگاه صحنه (y بالا = قطب شمال سماوی، x = اعتدال بهاری)
function eclipticToScene(lam: number, out: THREE.Vector3) {
  return out.set(Math.cos(lam), Math.sin(lam) * Math.sin(EPS), -Math.sin(lam) * Math.cos(EPS));
}

export function sunDirection(ms: number, out: THREE.Vector3) {
  const D = daysSince(ms);
  const L = (280.46 + 0.9856474 * D) * RAD;
  const g = (357.528 + 0.9856003 * D) * RAD;
  const lam = L + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  return eclipticToScene(lam, out).normalize();
}

export function moonDirection(ms: number, out: THREE.Vector3) {
  const D = daysSince(ms);
  const lam = (218.316 + 13.176396 * D) * RAD;
  return eclipticToScene(lam, out).normalize();
}

export function gmst(ms: number) {
  const D = daysSince(ms);
  const h = 18.697374558 + 24.06570982441908 * D;
  return ((((h % 24) + 24) % 24) * 15) * RAD;
}

/* ---------------- سیارات ---------------- */
export type PlanetData = {
  id: string; tex: string; name: string; latin: string;
  a: number; period: number; L0: number; size: number;
  color: string; bands?: string[]; spinH: number; tilt?: number; ring?: boolean;
  aFa: string; yearFa: string; dayFa: string; diameterFa: string;
};

export const orbitR = (a: number) => 34 + 58 * Math.pow(a, 0.6);

export const PLANETS: PlanetData[] = [
  { id: "mercury", tex: "mercury", name: "عطارد", latin: "Mercury", a: 0.387, period: 87.97, L0: 252.25, size: 1.6, color: "#9c9690", spinH: 1408, aFa: "۰٫۳۹", yearFa: "۸۸ روز", dayFa: "۵۹ روز زمینی", diameterFa: "۴٬۸۷۹ کیلومتر" },
  { id: "venus", tex: "venus", name: "زهره", latin: "Venus", a: 0.723, period: 224.7, L0: 181.98, size: 2.6, color: "#e3c58f", bands: ["#e8cf9c", "#d9b87a", "#efdcb0"], spinH: -5832, aFa: "۰٫۷۲", yearFa: "۲۲۵ روز", dayFa: "۲۴۳ روز (وارونه)", diameterFa: "۱۲٬۱۰۴ کیلومتر" },
  { id: "earth", tex: "earth_day", name: "زمین", latin: "Earth", a: 1, period: 365.25, L0: 100.46, size: 2.8, color: "#4b8bff", bands: ["#2a64c8", "#3f8f5a", "#1f4aa0", "#e8f0ff"], spinH: 23.93, aFa: "۱", yearFa: "۳۶۵٫۲۵ روز", dayFa: "۲۴ ساعت", diameterFa: "۱۲٬۷۴۲ کیلومتر" },
  { id: "mars", tex: "mars", name: "مریخ", latin: "Mars", a: 1.524, period: 687, L0: 355.45, size: 2.1, color: "#c1553a", spinH: 24.6, aFa: "۱٫۵۲", yearFa: "۶۸۷ روز", dayFa: "۲۴٫۶ ساعت", diameterFa: "۶٬۷۷۹ کیلومتر" },
  { id: "jupiter", tex: "jupiter", name: "مشتری", latin: "Jupiter", a: 5.203, period: 4332.6, L0: 34.4, size: 8.5, color: "#d6b48b", bands: ["#d9b48c", "#a8754e", "#ecd9bd", "#b98a62", "#e9cda8"], spinH: 9.93, aFa: "۵٫۲", yearFa: "۱۱٫۹ سال", dayFa: "۹٫۹ ساعت", diameterFa: "۱۳۹٬۸۲۰ کیلومتر" },
  { id: "saturn", tex: "saturn", name: "زحل", latin: "Saturn", a: 9.537, period: 10759, L0: 49.94, size: 7.2, color: "#e2cf9e", bands: ["#e6d3a3", "#cdb583", "#efe0b8"], spinH: 10.7, tilt: 0.47, ring: true, aFa: "۹٫۵۴", yearFa: "۲۹٫۴ سال", dayFa: "۱۰٫۷ ساعت", diameterFa: "۱۱۶٬۴۶۰ کیلومتر" },
  { id: "uranus", tex: "uranus", name: "اورانوس", latin: "Uranus", a: 19.19, period: 30687, L0: 313.23, size: 4.6, color: "#9fd8de", bands: ["#a8dde0", "#8fcfd6"], spinH: -17.2, aFa: "۱۹٫۲", yearFa: "۸۴ سال", dayFa: "۱۷ ساعت (وارونه)", diameterFa: "۵۰٬۷۲۴ کیلومتر" },
  { id: "neptune", tex: "neptune", name: "نپتون", latin: "Neptune", a: 30.07, period: 60190, L0: 304.88, size: 4.4, color: "#4a6fe0", bands: ["#3f64e0", "#2f4fc0", "#5a80f0"], spinH: 16.1, aFa: "۳۰٫۱", yearFa: "۱۶۵ سال", dayFa: "۱۶ ساعت", diameterFa: "۴۹٬۲۴۴ کیلومتر" },
];

export function planetPos(p: PlanetData, out: THREE.Vector3, ms: number) {
  const th = (p.L0 + (360 * daysSince(ms)) / p.period) * RAD;
  const r = orbitR(p.a);
  return out.set(r * Math.cos(th), 0, -r * Math.sin(th));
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
  // استوایی (x, y, z) → صحنه (x, z, -y)
  const vec = new THREE.Vector3(Math.cos(d) * Math.cos(a), Math.sin(d), -Math.cos(d) * Math.sin(a)).multiplyScalar(starRadius(ly));
  return { id, name, latin, ra, dec, ly, mag, color, size, spectral, con, approx, vec };
});

/* ---------------- کهکشان ---------------- */
export const GAL_UNIT = 450;
export const GAL_R = 12 * GAL_UNIT;
export const GAL_SUN = new THREE.Vector3(2070, 0, 2130);

/* ---------------- رجیستری اجرام ---------------- */
const ORIGIN = (out: THREE.Vector3) => out.set(0, 0, 0);

export const OBJECTS: SpaceObject[] = [
  {
    id: "earth-close", layer: "earth", name: "زمین", latin: "Earth", kind: "سیاره‌ی ما", color: "#4b8bff", close: 4.4,
    rows: [["قطر", "۱۲٬۷۴۲ کیلومتر"], ["طول سال", "۳۶۵٫۲۵ روز"], ["شیب محور", "۲۳٫۴ درجه"]],
    pos: ORIGIN,
  },
  {
    id: "moon", layer: "earth", name: "ماه", latin: "Moon", kind: "قمر طبیعی", color: "#c9c5bd", close: 1.6,
    rows: [["فاصله از زمین", "حدود ۳۸۴٬۴۰۰ کیلومتر"], ["قطر", "۳٬۴۷۴ کیلومتر"], ["دوره‌ی مداری", "۲۷٫۳ روز"]],
    pos: (out, ms) => moonDirection(ms, out).multiplyScalar(16),
  },
  {
    id: "sun", layer: "solar", name: "خورشید", latin: "Sun", kind: "ستاره‌ی ما", color: "#ffb060", close: 70,
    rows: [["رده‌ی طیفی", "G2V"], ["قطر", "حدود ۱٫۳۹ میلیون کیلومتر"], ["فاصله تا زمین", "حدود ۱۴۹٫۶ میلیون کیلومتر"], ["سن", "حدود ۴٫۶ میلیارد سال"]],
    pos: ORIGIN,
  },
  ...PLANETS.map<SpaceObject>((p) => ({
    id: p.id, layer: "solar", name: p.name, latin: p.latin, kind: "سیاره", color: p.color,
    close: Math.max(p.size * 4.5, 20),
    rows: [["فاصله از خورشید", `${p.aFa} واحد نجومی`], ["طول سال", p.yearFa], ["طول روز", p.dayFa], ["قطر", p.diameterFa]],
    pos: (out, ms) => planetPos(p, out, ms),
  })),
  ...STARS.map<SpaceObject>((s) => ({
    id: s.id, layer: "stars", name: s.name, latin: s.latin, kind: "ستاره", color: s.color, close: 26, gift: true,
    rows: [
      ["فاصله", `${s.approx ? "حدود " : ""}${fa(s.ly, 1)} سال نوری`],
      ["قدر ظاهری", fa(s.mag)],
      ["رده‌ی طیفی", s.spectral],
      ["صورت فلکی", s.con],
    ],
    pos: (out) => out.copy(s.vec),
  })),
  {
    id: "milkyway-sun", layer: "galaxy", name: "اینجا خانه‌ی ماست", latin: "Solar System", kind: "موقعیت ما", color: "#ffd9a0", close: 1400,
    rows: [["فاصله تا مرکز", "حدود ۲۷٬۰۰۰ سال نوری"], ["جایگاه", "بازوی جبار (Orion Spur)"]],
    pos: (out) => out.copy(GAL_SUN),
  },
  {
    id: "sgr-a", layer: "galaxy", name: "مرکز کهکشان", latin: "Sagittarius A*", kind: "سیاه‌چاله‌ی ابرپرجرم", color: "#ffcf8a", close: 2200,
    rows: [["فاصله تا ما", "حدود ۲۷٬۰۰۰ سال نوری"], ["جرم", "حدود ۴ میلیون برابر خورشید"]],
    pos: ORIGIN,
  },
];

export const OBJECT_MAP: Record<string, SpaceObject> = Object.fromEntries(OBJECTS.map((o) => [o.id, o]));
