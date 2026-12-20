import type { StarProfile } from "@/components/landing/starShaders";

export type StarMorph =
  | "solar"
  | "supergiant"
  | "bluewind"
  | "oblate"
  | "giant"
  | "cyanhot";

export type StarCompanionSpec = {
  nameFa: string;
  coolHex: string;
  baseHex: string;
  hotHex: string;
  sizeRatio: number;
  orbitRatio: number;
  speed: number;
  inclination: number;
  phase: number;
};

export type StarDiskSpec = {
  innerRatio: number;
  outerRatio: number;
  colorHex: string;
  secondaryHex: string;
  opacity: number;
  tiltX: number;
  tiltZ: number;
  kind: "icy" | "dust" | "gas";
};

export type StarNebulaSpec = {
  colorHex: string;
  outerHex: string;
  opacity: number;
  scale: number;
  style: "reflection" | "bowshock" | "massloss";
  tiltX: number;
  tiltY: number;
  tiltZ: number;
};

export type GiftedStar = {
  id: string;
  nameFa: string;
  nameEn: string;
  dedicatedTo: string;
  dedicatedFrom: string;
  message: string;
  dateFa: string;
  catalogId: string;
  constellationFa: string;
  ra: string;
  dec: string;
  distanceLy: string;
  spectralType: string;
  spectralLabelFa: string;
  temperatureK: number;
  position: [number, number, number];
  /** Visual accent color for far beacon & HUD highlights */
  accentHex: string;
  /** Radius of promoted 3D close-up star sphere in world units */
  closeupRadius: number;
  /** Distance multiplier for close-up camera framing so disks/nebulae/companions fit comfortably */
  framingMult: number;
  /** Subtle far-view beacon scale */
  beaconScale: number;
  /** Physical morphological pattern matching real NASA/ESA/ESO/JWST imagery */
  morph: StarMorph;
  /** Optional real orbiting binary companion */
  companion?: StarCompanionSpec;
  /** Optional circumstellar debris disk, gas veil, or dust torus */
  debrisDisk?: StarDiskSpec;
  /** Optional surrounding reflection nebula, bow shock, or mass-loss plume */
  nebulaShell?: StarNebulaSpec;
  /** Shaders palette & granulation characteristics */
  profile: StarProfile;
};

/**
 * Coordinates sit organically along the 4 logarithmic spiral arms of the galaxy
 * (galaxy radius ~58 units, disk flattened along Y).
 */
export const GIFTED_STARS: GiftedStar[] = [
  {
    id: "mehr-solaris",
    nameFa: "مِهرِ تابان",
    nameEn: "Mehr Solaris",
    dedicatedTo: "سارا رادمنش",
    dedicatedFrom: "آرش",
    message:
      "هر بار که آسمان شب را نگاه می‌کنی، یادت باشد نوری به گرمیِ خنده‌هایت در قلب این کهکشان به نام تو می‌درخشد. تا ابد در مدارِ هم.",
    dateFa: "۲۴ اردیبهشت ۱۴۰۴",
    catalogId: "HIP 71683 · HD 128620",
    constellationFa: "قنطورس",
    ra: "14h 39m 36.5s",
    dec: "-60° 50′ 02″",
    distanceLy: "۴.۳۷ سال نوری",
    spectralType: "G2V",
    spectralLabelFa: "کوتوله‌ی زردِ دوتایی",
    temperatureK: 5790,
    position: [13.8, 0.9, 9.4],
    accentHex: "#ffcf7c",
    closeupRadius: 2.35,
    framingMult: 3.45,
    beaconScale: 3.1,
    morph: "solar",
    companion: {
      nameFa: "همدم نارنجی (α Cen B)",
      coolHex: "#4d1a04",
      baseHex: "#d97729",
      hotHex: "#ffd38a",
      sizeRatio: 0.34,
      orbitRatio: 2.45,
      speed: 0.24,
      inclination: 0.34,
      phase: 0.9,
    },
    profile: {
      coolColor: "#4f1e05",
      baseColor: "#e69c35",
      hotColor: "#fff1c2",
      limbColor: "#a8440c",
      coronaColor: "#ffaa44",
      coronaOuterColor: "#80300a",
      cellScale: 7.4,
      granuleContrast: 0.84,
      spotAmount: 0.42,
      spotScale: 3.3,
      faculaeAmount: 0.64,
      flowSpeed: 0.24,
      displaceAmp: 0.014,
      limbPower: 0.62,
      polarScale: 0.99,
      gravityDarkening: 0.0,
      coronaScale: 1.54,
      coronaIntensity: 0.86,
      prominenceCount: 8,
      prominenceColor: "#ff7e29",
      prominenceHeight: 0.35,
      rotationSpeed: 0.1,
      companions: [],
      seed: 1011,
    },
  },
  {
    id: "nili-rigel",
    nameFa: "لاجوردِ بی‌کران",
    nameEn: "Nili Rigel",
    dedicatedTo: "کیان فرهادی",
    dedicatedFrom: "مادر و پدر",
    message:
      "به وسعتِ اقیانوس‌های آبیِ آسمان، آرزو می‌کنیم رؤیاهایت همیشه بلندتر از ابرها و نورت همیشه روشن‌تر از شب‌های سخت باشد.",
    dateFa: "۱۲ تیر ۱۴۰۴",
    catalogId: "HIP 24436 · HD 34085",
    constellationFa: "شکارچی",
    ra: "05h 14m 32.3s",
    dec: "-08° 12′ 06″",
    distanceLy: "۸۶۳ سال نوری",
    spectralType: "B8Ia",
    spectralLabelFa: "ابرغولِ آبی با سحابی بازتابی",
    temperatureK: 12100,
    position: [-23.4, 1.8, -11.2],
    accentHex: "#79bcff",
    closeupRadius: 2.45,
    framingMult: 3.9,
    beaconScale: 3.55,
    morph: "bluewind",
    companion: {
      nameFa: "همدم سفید-آبی (Rigel B)",
      coolHex: "#1d3d85",
      baseHex: "#82b4ff",
      hotHex: "#eef6ff",
      sizeRatio: 0.18,
      orbitRatio: 2.75,
      speed: 0.19,
      inclination: -0.28,
      phase: 2.2,
    },
    nebulaShell: {
      colorHex: "#4f9cff",
      outerHex: "#153075",
      opacity: 0.42,
      scale: 3.25,
      style: "reflection",
      tiltX: 0.35,
      tiltY: 0.45,
      tiltZ: -0.2,
    },
    profile: {
      coolColor: "#14306e",
      baseColor: "#4f8df2",
      hotColor: "#dff0ff",
      limbColor: "#2455b8",
      coronaColor: "#63abff",
      coronaOuterColor: "#1a3c8c",
      cellScale: 5.2,
      granuleContrast: 0.66,
      spotAmount: 0.08,
      spotScale: 2.5,
      faculaeAmount: 0.78,
      flowSpeed: 0.38,
      displaceAmp: 0.012,
      limbPower: 0.46,
      polarScale: 0.96,
      gravityDarkening: 0.08,
      coronaScale: 1.62,
      coronaIntensity: 0.9,
      prominenceCount: 6,
      prominenceColor: "#64a6ff",
      prominenceHeight: 0.34,
      rotationSpeed: 0.16,
      companions: [],
      seed: 2027,
    },
  },
  {
    id: "arghavan-antares",
    nameFa: "شراره‌ی ابدی",
    nameEn: "Sharareh Antares",
    dedicatedTo: "ماهور سپهری",
    dedicatedFrom: "نیما",
    message:
      "تو شبیه همین ابرغول سرخی؛ پرحرارت، عمیق و تکرارنشدنی. حتی در دورترین گوشه‌ی این راه شیری، نبضِ حضورِ تو حس می‌شود.",
    dateFa: "۳ مهر ۱۴۰۴",
    catalogId: "HIP 80763 · HD 148478",
    constellationFa: "کژدم",
    ra: "16h 29m 24.5s",
    dec: "-26° 25′ 55″",
    distanceLy: "۵۵۰ سال نوری",
    spectralType: "M1.5Iab",
    spectralLabelFa: "ابرغولِ سرخِ غلیانگر",
    temperatureK: 3660,
    position: [26.6, -1.6, -21.8],
    accentHex: "#ff7242",
    closeupRadius: 2.65,
    framingMult: 4.05,
    beaconScale: 3.45,
    morph: "supergiant",
    companion: {
      nameFa: "همدم آبی (Antares B)",
      coolHex: "#214b8f",
      baseHex: "#7dbbff",
      hotHex: "#edf7ff",
      sizeRatio: 0.16,
      orbitRatio: 2.65,
      speed: 0.18,
      inclination: -0.22,
      phase: 0.55,
    },
    debrisDisk: {
      innerRatio: 1.55,
      outerRatio: 2.8,
      colorHex: "#d94f1e",
      secondaryHex: "#691604",
      opacity: 0.34,
      tiltX: 0.42,
      tiltZ: 0.28,
      kind: "dust",
    },
    nebulaShell: {
      colorHex: "#cf4719",
      outerHex: "#4f0f04",
      opacity: 0.34,
      scale: 2.95,
      style: "massloss",
      tiltX: -0.2,
      tiltY: 0.6,
      tiltZ: 0.3,
    },
    profile: {
      coolColor: "#240400",
      baseColor: "#c23b12",
      hotColor: "#ffb059",
      limbColor: "#6e1103",
      coronaColor: "#eb521c",
      coronaOuterColor: "#591003",
      cellScale: 1.95,
      granuleContrast: 0.98,
      spotAmount: 0.48,
      spotScale: 1.4,
      faculaeAmount: 0.72,
      flowSpeed: 0.18,
      displaceAmp: 0.088,
      limbPower: 0.88,
      polarScale: 0.97,
      gravityDarkening: 0.0,
      coronaScale: 1.68,
      coronaIntensity: 0.92,
      prominenceCount: 10,
      prominenceColor: "#ff6624",
      prominenceHeight: 0.48,
      rotationSpeed: 0.045,
      companions: [],
      seed: 3037,
    },
  },
  {
    id: "firoozeh-mintaka",
    nameFa: "فیروزه‌ی سپیده",
    nameEn: "Firoozeh Mintaka",
    dedicatedTo: "دریا کاظمی",
    dedicatedFrom: "الناز",
    message:
      "برای رفیقی که حتی در تاریک‌ترین ساعت‌ها مثل اولین پرتوِ فیروزه‌ایِ سپیده، راه را نشان می‌دهد. این ستاره سهم تو از بی‌پایان است.",
    dateFa: "۱۸ آبان ۱۴۰۴",
    catalogId: "HIP 25930 · HD 36486",
    constellationFa: "شکارچی",
    ra: "05h 32m 00.4s",
    dec: "-00° 17′ 57″",
    distanceLy: "۱٬۲۰۰ سال نوری",
    spectralType: "O9.5II",
    spectralLabelFa: "ابرغولِ داغ با موج شوک کمانی",
    temperatureK: 29500,
    position: [-14.2, 2.3, 28.5],
    accentHex: "#5fe3ff",
    closeupRadius: 2.38,
    framingMult: 3.9,
    beaconScale: 3.4,
    morph: "cyanhot",
    nebulaShell: {
      colorHex: "#5ce6ff",
      outerHex: "#15578f",
      opacity: 0.56,
      scale: 2.85,
      style: "bowshock",
      tiltX: 0.12,
      tiltY: -0.5,
      tiltZ: 0.18,
    },
    profile: {
      coolColor: "#0e4369",
      baseColor: "#35b4e8",
      hotColor: "#e6fcff",
      limbColor: "#146e9e",
      coronaColor: "#48dcff",
      coronaOuterColor: "#0f4978",
      cellScale: 6.2,
      granuleContrast: 0.62,
      spotAmount: 0.06,
      spotScale: 2.8,
      faculaeAmount: 0.84,
      flowSpeed: 0.44,
      displaceAmp: 0.012,
      limbPower: 0.42,
      polarScale: 0.94,
      gravityDarkening: 0.12,
      coronaScale: 1.62,
      coronaIntensity: 0.92,
      prominenceCount: 6,
      prominenceColor: "#4ce1ff",
      prominenceHeight: 0.34,
      rotationSpeed: 0.22,
      companions: [],
      seed: 4051,
    },
  },
  {
    id: "roshanak-vega",
    nameFa: "الماسِ سکوت",
    nameEn: "Roshanak Vega",
    dedicatedTo: "روشنا شریفی",
    dedicatedFrom: "پویان",
    message:
      "به پاکیِ برفِ اولِ زمستان و روشناییِ الماس؛ نام تو را جایی نوشته‌ام که باد و زمان نمی‌توانند آن را پاک کنند.",
    dateFa: "۳۰ آذر ۱۴۰۴",
    catalogId: "HIP 91262 · HD 172167",
    constellationFa: "شلیاق",
    ra: "18h 36m 56.3s",
    dec: "+38° 47′ 01″",
    distanceLy: "۲۵.۰۴ سال نوری",
    spectralType: "A0V",
    spectralLabelFa: "ستاره‌ی پهن‌قطب با حلقه‌ی یخی",
    temperatureK: 9602,
    position: [-33.2, -1.2, 8.6],
    accentHex: "#dbe9ff",
    closeupRadius: 2.28,
    framingMult: 4.15,
    beaconScale: 3.15,
    morph: "oblate",
    debrisDisk: {
      innerRatio: 1.68,
      outerRatio: 2.95,
      colorHex: "#b8d6ff",
      secondaryHex: "#698bc2",
      opacity: 0.56,
      tiltX: 0.42,
      tiltZ: -0.22,
      kind: "icy",
    },
    profile: {
      coolColor: "#3e5c94",
      baseColor: "#a0c1f2",
      hotColor: "#f7fbff",
      limbColor: "#4d78c2",
      coronaColor: "#a8ccff",
      coronaOuterColor: "#2e4e8a",
      cellScale: 7.0,
      granuleContrast: 0.48,
      spotAmount: 0.08,
      spotScale: 3.0,
      faculaeAmount: 0.62,
      flowSpeed: 0.32,
      displaceAmp: 0.008,
      limbPower: 0.5,
      polarScale: 0.78,
      gravityDarkening: 0.58,
      coronaScale: 1.5,
      coronaIntensity: 0.8,
      prominenceCount: 4,
      prominenceColor: "#a4cbff",
      prominenceHeight: 0.22,
      rotationSpeed: 0.4,
      companions: [],
      seed: 5077,
    },
  },
  {
    id: "kahroba-arcturus",
    nameFa: "کهربای زمان",
    nameEn: "Kahroba Arcturus",
    dedicatedTo: "بابک و لیلا",
    dedicatedFrom: "فرزندان‌تان",
    message:
      "پشتوانه‌ی تمام روزهای ما، مثل کهربایی گرم که از هزاران سال پیش نور می‌پاشد. ممنون که همیشه مبدأ و پناه بودید.",
    dateFa: "۱۵ بهمن ۱۴۰۴",
    catalogId: "HIP 69673 · HD 124897",
    constellationFa: "عوا",
    ra: "14h 15m 39.7s",
    dec: "+19° 10′ 57″",
    distanceLy: "۳۶.۷ سال نوری",
    spectralType: "K1.5III",
    spectralLabelFa: "غولِ نارنجیِ کهن‌سال",
    temperatureK: 4286,
    position: [5.4, 2.4, -22.6],
    accentHex: "#ff9b4f",
    closeupRadius: 2.52,
    framingMult: 3.55,
    beaconScale: 3.25,
    morph: "giant",
    nebulaShell: {
      colorHex: "#e8842e",
      outerHex: "#692808",
      opacity: 0.24,
      scale: 2.7,
      style: "massloss",
      tiltX: 0.3,
      tiltY: 0.2,
      tiltZ: -0.25,
    },
    profile: {
      coolColor: "#360f02",
      baseColor: "#db6e1f",
      hotColor: "#ffd480",
      limbColor: "#8c2907",
      coronaColor: "#f2812e",
      coronaOuterColor: "#752208",
      cellScale: 3.2,
      granuleContrast: 0.9,
      spotAmount: 0.44,
      spotScale: 2.0,
      faculaeAmount: 0.62,
      flowSpeed: 0.2,
      displaceAmp: 0.044,
      limbPower: 0.72,
      polarScale: 0.98,
      gravityDarkening: 0.0,
      coronaScale: 1.58,
      coronaIntensity: 0.88,
      prominenceCount: 8,
      prominenceColor: "#ff8c38",
      prominenceHeight: 0.38,
      rotationSpeed: 0.08,
      companions: [],
      seed: 6089,
    },
  },
  {
    id: "banafsh-alnilam",
    nameFa: "شفقِ بنفش",
    nameEn: "Banafsh Alnilam",
    dedicatedTo: "تارا نوری",
    dedicatedFrom: "سینا",
    message:
      "میان میلیاردها نقطه‌ی سرگردان، فقط یک ستاره رنگِ صدای تو را داشت. اگر روزی گم شدی، این نور تو را به خانه برمی‌گرداند.",
    dateFa: "۲۷ اسفند ۱۴۰۴",
    catalogId: "HIP 26311 · HD 37128",
    constellationFa: "شکارچی",
    ra: "05h 36m 12.8s",
    dec: "-01° 12′ 07″",
    distanceLy: "۲٬۰۰۰ سال نوری",
    spectralType: "B0Ia",
    spectralLabelFa: "ابرغولِ بنفش با حلقه‌ی گازی",
    temperatureK: 27500,
    position: [31.5, 1.3, 21.2],
    accentHex: "#9b8eff",
    closeupRadius: 2.45,
    framingMult: 4.1,
    beaconScale: 3.45,
    morph: "bluewind",
    debrisDisk: {
      innerRatio: 1.36,
      outerRatio: 2.75,
      colorHex: "#9b8cff",
      secondaryHex: "#4932a8",
      opacity: 0.44,
      tiltX: 0.28,
      tiltZ: 0.22,
      kind: "gas",
    },
    nebulaShell: {
      colorHex: "#7b6dff",
      outerHex: "#271a69",
      opacity: 0.36,
      scale: 3.1,
      style: "reflection",
      tiltX: -0.25,
      tiltY: 0.3,
      tiltZ: 0.4,
    },
    profile: {
      coolColor: "#261a66",
      baseColor: "#6d5ee6",
      hotColor: "#ece8ff",
      limbColor: "#3e2eb0",
      coronaColor: "#8c7dff",
      coronaOuterColor: "#291c6e",
      cellScale: 5.6,
      granuleContrast: 0.64,
      spotAmount: 0.08,
      spotScale: 2.6,
      faculaeAmount: 0.78,
      flowSpeed: 0.4,
      displaceAmp: 0.014,
      limbPower: 0.44,
      polarScale: 0.94,
      gravityDarkening: 0.14,
      coronaScale: 1.62,
      coronaIntensity: 0.9,
      prominenceCount: 6,
      prominenceColor: "#9c8aff",
      prominenceHeight: 0.34,
      rotationSpeed: 0.24,
      companions: [],
      seed: 7099,
    },
  },
];

export const GALAXY_OVERVIEW_POS: [number, number, number] = [0, 38, 72];
export const GALAXY_OVERVIEW_TARGET: [number, number, number] = [0, -1, 0];
