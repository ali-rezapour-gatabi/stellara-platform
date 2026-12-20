import Explorer from "@/components/landing/Explorer";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "STELLARA — کهکشان را بگرد، ستاره‌ات را هدیه بده",
  description:
    "نقشه‌ی تعاملی سه‌بعدی کیهان: از زمین و منظومه‌ی شمسی تا ۱۰۰ ستاره‌ی واقعی و راه شیری.",
};

export default function Home() {
  return <Explorer />;
}
