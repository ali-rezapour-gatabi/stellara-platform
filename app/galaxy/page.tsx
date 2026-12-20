import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CATALOG_STARS,
  CATALOG_STAR_BY_ID,
  IMAGE_TYPE_LABEL,
  type CatalogStar,
} from "@/components/landing/catalog";
import GalaxyGiftWidget from "@/components/landing/GalaxyGiftWidget";
import { BrandMark, ArrowLeftIcon, StarIcon } from "@/components/landing/icons";
import "@/components/landing/landing.css";

function StarCard({ star }: { star: CatalogStar }) {
  const ids = [
    star.catalog_ids.hip != null ? `HIP ${star.catalog_ids.hip}` : null,
    star.catalog_ids.hd != null ? `HD ${star.catalog_ids.hd}` : null,
    star.catalog_ids.hr != null ? `HR ${star.catalog_ids.hr}` : null,
    star.catalog_ids.gaia_dr3 != null ? `Gaia DR3 ${star.catalog_ids.gaia_dr3}` : null,
  ].filter(Boolean);

  return (
    <section className="st-galaxy-card st-glass">
      <div className="st-galaxy-media">
        <Image
          src={star.main_image_url}
          alt={`${star.name_en} — ${star.image_source}`}
          fill
          unoptimized
          sizes="(max-width: 600px) 100vw, 540px"
          className="st-galaxy-media-img"
        />
        <span className="st-galaxy-media-scrim" aria-hidden="true" />
        <span className="st-galaxy-media-label">{IMAGE_TYPE_LABEL[star.image_type]}</span>
      </div>

      <span className="st-panel-kicker">
        <span
          style={{
            display: "inline-block",
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: star.color_hex,
            marginInlineEnd: 6,
            verticalAlign: "middle",
          }}
          aria-hidden="true"
        />
        {star.constellation}
      </span>
      <h1>{star.name_fa}</h1>
      <p className="st-galaxy-latin" dir="ltr">
        {star.name_en}
        {ids.length > 0 ? ` · ${ids.slice(0, 2).join(" · ")}` : ""}
      </p>
      <p className="st-galaxy-text">{star.scientific_description_fa}</p>

      <dl className="st-stats">
        <div className="st-stat">
          <dt>فاصله</dt>
          <dd>
            {star.id === "sun"
              ? "۱ واحد نجومی"
              : star.distance_ly != null
                ? `${star.distance_ly.toFixed(star.distance_ly < 10 ? 2 : 1)} سال نوری`
                : "نامشخص"}
          </dd>
        </div>
        <div className="st-stat">
          <dt>قدر ظاهری</dt>
          <dd dir="ltr">{star.apparent_magnitude.toFixed(2)}</dd>
        </div>
        {star.spectral_type && (
          <div className="st-stat">
            <dt>رده‌ی طیفی</dt>
            <dd dir="ltr">{star.spectral_type}</dd>
          </div>
        )}
        {star.temperature != null && (
          <div className="st-stat">
            <dt>دمای سطح</dt>
            <dd dir="ltr">{star.temperature.toLocaleString("en-US")} K</dd>
          </div>
        )}
      </dl>

      <GalaxyGiftWidget starId={star.id} starName={star.name_fa} />

      <div className="st-galaxy-actions">
        <Link href="/" className="st-btn-ghost">
          <StarIcon />
          بازگشت به کهکشان
        </Link>
        <span className="st-galaxy-note" dir="ltr">
          {star.image_source} · {star.image_credit}
        </span>
      </div>
    </section>
  );
}

async function SelectedStar({
  searchParams,
}: {
  searchParams: Promise<{ star?: string | string[] }>;
}) {
  const { star: starId } = await searchParams;
  const rawId = Array.isArray(starId) ? starId[0] : starId;
  const normalized = rawId === "sol" ? "sun" : rawId;
  const star = (normalized && CATALOG_STAR_BY_ID[normalized]) || CATALOG_STAR_BY_ID["sirius"] || CATALOG_STARS[0];
  return <StarCard star={star} />;
}

export default function GalaxyPage({
  searchParams,
}: {
  searchParams: Promise<{ star?: string | string[] }>;
}) {
  const fallbackStar = CATALOG_STAR_BY_ID["sirius"] || CATALOG_STARS[0];
  return (
    <main className="st-app st-galaxy">
      <div className="st-galaxy-bg" aria-hidden="true" />
      <div className="st-vignette" aria-hidden="true" />

      <nav className="st-galaxy-nav st-glass" aria-label="ناوبری">
        <Link href="/" className="st-brand" aria-label="استلارا — خانه">
          <BrandMark className="st-brand-mark" />
          <span className="st-brand-name">STELLARA</span>
        </Link>
        <Link href="/" className="st-galaxy-back">
          <ArrowLeftIcon />
          بازگشت به کاوشگر
        </Link>
      </nav>

      <Suspense fallback={<StarCard star={fallbackStar} />}>
        <SelectedStar searchParams={searchParams} />
      </Suspense>

      <p className="st-galaxy-foot">
        © ۲۰۲۶ STELLARA — نام‌گذاری ستاره‌ها جنبه‌ی نمادین و یادبود دارد.
      </p>
    </main>
  );
}
