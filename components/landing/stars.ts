export type StarData = {
  id: string;
  name: string;
  latin: string;
  description: string;
  color: string;
  category: string;
  constellation: string;
  distance: string;
  magnitude: string;
  position: [number, number, number];
  radius: number;
  featured?: boolean;
};

export const STARS: StarData[] = [
  {
    id: "sirius",
    name: "شباهنگ",
    latin: "Sirius",
    description: "درخشان‌ترین ستاره‌ی آسمان شب؛ نگین آبی‌رنگ صورت فلکی سگ بزرگ.",
    color: "#9CCBFF",
    category: "درخشان‌ترین",
    constellation: "سگ بزرگ",
    distance: "۸٫۶ سال نوری",
    magnitude: "−۱٫۴۶",
    position: [-5.6, 2.4, 5.5],
    radius: 0.36,
    featured: true,
  },
  {
    id: "vega",
    name: "نسر واقع",
    latin: "Vega",
    description: "ستاره‌ای جوان و درخشان در صورت فلکی شلیاق که روزگاری ستاره‌ی قطبی زمین بود.",
    color: "#B9D7FF",
    category: "محبوب",
    constellation: "شلیاق",
    distance: "۲۵ سال نوری",
    magnitude: "۰٫۰۳",
    position: [4.6, 2.8, 3.6],
    radius: 0.32,
    featured: true,
  },
  {
    id: "polaris",
    name: "ستاره قطبی",
    latin: "Polaris",
    description: "نشانه‌ای برای یافتن مسیر؛ ستاره‌ای که قرن‌ها راهنمای مسافران شب بوده است.",
    color: "#E8D4A0",
    category: "نمادین",
    constellation: "دب اصغر",
    distance: "حدود ۴۳۰ سال نوری",
    magnitude: "۱٫۹۸",
    position: [0.7, -2.7, 6.6],
    radius: 0.31,
    featured: true,
  },
  {
    id: "betelgeuse",
    name: "ابط‌الجوزاء",
    latin: "Betelgeuse",
    description: "غول سرخی که در شانه‌ی شکارچی می‌درخشد و روزی به ابرنواختری باشکوه بدل می‌شود.",
    color: "#FFAE86",
    category: "غول سرخ",
    constellation: "شکارچی",
    distance: "حدود ۵۴۸ سال نوری",
    magnitude: "۰٫۵۰",
    position: [-2.6, -3.0, 3.4],
    radius: 0.3,
  },
  {
    id: "rigel",
    name: "رجل‌الجبار",
    latin: "Rigel",
    description: "ابرغولی داغ و آبی در پای شکارچی؛ یکی از پرنورترین ستاره‌های آسمان.",
    color: "#C6D8FF",
    category: "ابرغول آبی",
    constellation: "شکارچی",
    distance: "حدود ۸۶۰ سال نوری",
    magnitude: "۰٫۱۳",
    position: [7.4, -0.8, 1.4],
    radius: 0.28,
  },
  {
    id: "antares",
    name: "قلب عقرب",
    latin: "Antares",
    description: "چشم سرخ صورت فلکی عقرب؛ غولی سرد و کهن در دوردست‌های کهکشان.",
    color: "#FF9B7A",
    category: "ابرغول سرخ",
    constellation: "عقرب",
    distance: "حدود ۵۵۰ سال نوری",
    magnitude: "۰٫۹۶",
    position: [-8.2, -1.2, 1.8],
    radius: 0.28,
  },
];

export const STAR_BY_ID = Object.fromEntries(STARS.map((s) => [s.id, s]));
