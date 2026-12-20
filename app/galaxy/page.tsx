import { Suspense } from "react";
import Link from "next/link";
import { STARS, STAR_BY_ID, type StarData } from "@/components/landing/stars";
import { BrandMark, ArrowLeftIcon, StarIcon } from "@/components/landing/icons";
import "@/components/landing/landing.css";

function StarCard({ star }: { star: StarData }) {
  return (
    <section className="st-galaxy-card st-glass">
      <span
        className="st-galaxy-star"
        style={{ color: star.color }}
        aria-hidden="true"
      >
        ✦
      </span>
      <span className="st-panel-kicker">{star.category}</span>
      <h1>{star.name}</h1>
      <p className="st-galaxy-latin" dir="ltr">
        {star.latin}
      </p>
      <p className="st-galaxy-text">{star.description}</p>

      <dl className="st-stats">
        <div className="st-stat">
          <dt>فاصله</dt>
          <dd>{star.distance}</dd>
        </div>
        <div className="st-stat">
          <dt>قدر ظاهری</dt>
          <dd>{star.magnitude}</dd>
        </div>
        <div className="st-stat">
          <dt>صورت فلکی</dt>
          <dd>{star.constellation}</dd>
        </div>
        <div className="st-stat">
          <dt>دسته</dt>
          <dd>{star.category}</dd>
        </div>
      </dl>

      <div className="st-galaxy-actions">
        <Link href="/" className="st-btn-primary">
          <StarIcon />
          بازگشت به کهکشان
        </Link>
        <span className="st-galaxy-note">
          این ستاره در کاوشگر سه‌بعدی استلارا قابل مشاهده و انتخاب است.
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
  const id = Array.isArray(starId) ? starId[0] : starId;
  const star = (id && STAR_BY_ID[id]) || STARS[0];
  return <StarCard star={star} />;
}

export default function GalaxyPage({
  searchParams,
}: {
  searchParams: Promise<{ star?: string | string[] }>;
}) {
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

      <Suspense fallback={<StarCard star={STARS[0]} />}>
        <SelectedStar searchParams={searchParams} />
      </Suspense>

      <p className="st-galaxy-foot">
        © ۲۰۲۶ STELLARA — نام‌گذاری ستاره‌ها جنبه‌ی نمادین و یادبود دارد.
      </p>
    </main>
  );
}
