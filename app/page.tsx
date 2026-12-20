import Explorer from "@/components/landing/Explorer";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "STELLARA — کهکشان را بگرد، ستاره‌ات را هدیه بده",
  description:
    "نقشه‌ی تعاملی سه‌بعدی کیهان: از زمین تا راه شیری. یک ستاره انتخاب کن و گواهی یادبود آن را هدیه بده.",
};

export default function Home() {
  return <Explorer />;
}
