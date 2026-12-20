import { Suspense } from "react";
import GiftedGalaxyApp from "@/components/galaxy/GiftedGalaxyApp";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "STELLARA — کهکشان ستاره‌های هدیه‌داده‌شده",
  description:
    "تجربه‌ی سه‌بعدی و سینمایی کهکشان راه شیری؛ روی ستاره‌های هدیه‌داده‌شده کلیک کنید و کارت یادبود هر ستاره را در نمای نزدیک ببینید.",
};

async function HomeWithStar({
  searchParams,
}: {
  searchParams: Promise<{ star?: string | string[] }>;
}) {
  const params = await searchParams;
  const starParam = Array.isArray(params.star) ? params.star[0] : params.star;
  return <GiftedGalaxyApp initialStarId={starParam ?? null} />;
}

export default function Home({
  searchParams,
}: {
  searchParams: Promise<{ star?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-[#020308]" />}>
      <HomeWithStar searchParams={searchParams} />
    </Suspense>
  );
}
