import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "STELLARA — کاوشگر کهکشان | یک ستاره، یک داستان، برای همیشه",
  description:
    "یک کاوشگر سه‌بعدی از کهکشان راه شیری؛ ستاره‌ها را جست‌وجو کن، به آن‌ها پرواز کن و گواهی یادبود ستاره‌ی مورد علاقه‌ات را بساز.",
  applicationName: "Stellara",
};

export const viewport: Viewport = {
  themeColor: "#020308",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
