"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ChevronLeft, ChevronRight, Gift } from "lucide-react";
import {
  CATALOG_PLANET_BY_ID,
  CATALOG_STARS,
  CATALOG_STAR_BY_ID,
  CONSTELLATIONS,
  GUIDED_TOURS,
  GUIDED_TOUR_BY_ID,
  IMAGE_TYPE_LABEL,
  formatDec,
  formatRA,
  hasActiveFilters,
  matchesStarFilters,
  type CatalogPlanet,
  type StarColorBucket,
  type StarDistanceBucket,
} from "./catalog";
import {
  MODES,
  MODE_ORDER,
  OBJECT_MAP,
  SCIENTIFIC_VS_ARTISTIC,
  TEXTURE_CREDITS,
  fa,
} from "./data";
import { GIFT_STATUS_LABEL, giftStore } from "./giftStore";
import { SPEEDS, nav, type LiveHorizonsState } from "./nav";
import StarDetailView from "./StarDetailView";

function formatMass(kg: number): string {
  const exp = Math.floor(Math.log10(kg));
  const mant = kg / Math.pow(10, exp);
  return `${mant.toFixed(3)} × 10^${exp} kg`;
}

function formatVec3(v: [number, number, number], digits = 4): string {
  return `(${v[0].toFixed(digits)}, ${v[1].toFixed(digits)}, ${v[2].toFixed(digits)})`;
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const COLOR_OPTIONS: Array<{
  id: StarColorBucket;
  label: string;
  hex?: string;
}> = [
  { id: "all", label: "همه" },
  { id: "blue", label: "آبی", hex: "#9bc4ff" },
  { id: "white", label: "سفید", hex: "#edf3ff" },
  { id: "yellow", label: "زرد", hex: "#ffe09c" },
  { id: "orange", label: "نارنجی", hex: "#ffab62" },
  { id: "red", label: "سرخ", hex: "#ff6b42" },
];

const SPECTRAL_OPTIONS = ["all", "O", "B", "A", "F", "G", "K", "M"];

const DISTANCE_OPTIONS: Array<{ id: StarDistanceBucket; label: string }> = [
  { id: "all", label: "همه" },
  { id: "near", label: "تا ۳۰ س‌ن" },
  { id: "mid", label: "۳۰ تا ۱۵۰" },
  { id: "far", label: "۱۵۰ تا ۶۰۰" },
  { id: "deep", label: "بالای ۶۰۰" },
];

function TopBar() {
  return (
    <header className="ex-top">
      <Link href="/" className="ex-logo" dir="ltr">
        STELLARA<span>✦</span>
      </Link>

      <nav className="ex-tabs" aria-label="مقیاس">
        {MODE_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            className={nav.mode === id ? "on" : ""}
            disabled={nav.flying}
            onClick={() => nav.flyToMode(id)}
          >
            {MODES[id].label}
          </button>
        ))}
      </nav>

      <div className="ex-top-end">
        {nav.mode === "solar" && (
          <button
            type="button"
            className="ex-cta"
            onClick={() => nav.toggleTrueScale()}
          >
            {nav.trueScale ? "مقیاس نمایشی" : "نسبت واقعی شعاع"}
          </button>
        )}
      </div>
    </header>
  );
}

function StarHoverTooltip() {
  useSyncExternalStore(
    giftStore.subscribe,
    giftStore.getVersion,
    giftStore.getVersion,
  );
  if (
    !nav.hoverStar ||
    nav.detailStarId ||
    nav.intro ||
    nav.hoverStar.starId === nav.focusStarId
  )
    return null;
  const star = CATALOG_STAR_BY_ID[nav.hoverStar.starId];
  if (!star) return null;

  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 720;
  const left = Math.min(Math.max(nav.hoverStar.x + 16, 12), vw - 240);
  const top = Math.min(Math.max(nav.hoverStar.y + 16, 68), vh - 120);
  const status = giftStore.getStatus(star.id);

  return (
    <div className="ex-hover-tip" style={{ left, top }} role="tooltip">
      <div className="ex-hover-top">
        <span
          className="ex-color-dot"
          style={{ background: star.color_hex }}
          aria-hidden="true"
        />
        <strong>{star.name_fa}</strong>
        {star.catalog_ids.hip != null && (
          <small dir="ltr">HIP {star.catalog_ids.hip}</small>
        )}
      </div>
      <div className="ex-hover-en" dir="ltr">
        {star.name_en}
        {star.spectral_type ? ` · ${star.spectral_type}` : ""}
      </div>
      <div className="ex-hover-meta">
        <span>
          {star.id === "sun"
            ? "۱ AU"
            : star.distance_ly != null
              ? `${fa(star.distance_ly, star.distance_ly < 10 ? 2 : 1)} س‌ن`
              : "نامشخص"}
        </span>
        <span aria-hidden="true">·</span>
        <span className={`ex-hover-status is-${status}`}>
          {GIFT_STATUS_LABEL[status]}
        </span>
      </div>
    </div>
  );
}

function StarFilterDrawer() {
  useSyncExternalStore(
    giftStore.subscribe,
    giftStore.getVersion,
    giftStore.getVersion,
  );
  if (!nav.filtersOpen) return null;
  const f = nav.starFilters;
  const filtered = CATALOG_STARS.filter((s) => matchesStarFilters(s, f));
  const active = hasActiveFilters(f);

  return (
    <aside className="ex-filter-drawer" role="dialog">
      <div className="ex-filter-controls">
        <input
          type="search"
          className="ex-filter-input"
          value={f.query}
          onChange={(e) => nav.setStarFilters({ query: e.target.value })}
          placeholder="نام فارسی، انگلیسی، HIP، HD، HR یا Gaia…"
        />

        <div className="ex-filter-group">
          <span className="ex-filter-label">رنگ (بر اساس دما)</span>
          <div className="ex-filter-row">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c.id}
                type="button"
                className={f.color === c.id ? "on" : ""}
                onClick={() => nav.setStarFilters({ color: c.id })}
              >
                {c.hex && (
                  <i
                    className="ex-color-dot"
                    style={{ background: c.hex }}
                    aria-hidden="true"
                  />
                )}
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="ex-filter-group">
          <span className="ex-filter-label">رده‌ی طیفی</span>
          <div className="ex-filter-row" dir="ltr">
            {SPECTRAL_OPTIONS.map((sp) => (
              <button
                key={sp}
                type="button"
                className={f.spectral === sp ? "on" : ""}
                onClick={() => nav.setStarFilters({ spectral: sp })}
              >
                {sp === "all" ? "همه" : sp}
              </button>
            ))}
          </div>
        </div>

        <div className="ex-filter-group">
          <span className="ex-filter-label">فاصله از زمین</span>
          <div className="ex-filter-row">
            {DISTANCE_OPTIONS.map((d) => (
              <button
                key={d.id}
                type="button"
                className={f.distance === d.id ? "on" : ""}
                onClick={() => nav.setStarFilters({ distance: d.id })}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="ex-filter-split">
          <select
            className="ex-filter-select"
            aria-label="صورت فلکی"
            value={f.constellation}
            onChange={(e) =>
              nav.setStarFilters({ constellation: e.target.value })
            }
          >
            <option value="all">همه‌ی صورت‌های فلکی</option>
            {CONSTELLATIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <label className="ex-filter-check">
            <input
              type="checkbox"
              checked={f.featuredOnly}
              onChange={(e) =>
                nav.setStarFilters({ featuredOnly: e.target.checked })
              }
            />
            <span>فقط شاخص‌ها</span>
          </label>
        </div>

        {active && (
          <button
            type="button"
            className="ex-filter-reset"
            onClick={() => nav.resetStarFilters()}
          >
            پاک کردن همه فیلترها
          </button>
        )}
      </div>

      <div className="ex-filter-results">
        {filtered.length === 0 ? (
          <p className="ex-filter-empty">ستاره‌ای با این شرایط پیدا نشد.</p>
        ) : (
          filtered.map((s) => {
            const status = giftStore.getStatus(s.id);
            return (
              <button
                key={s.id}
                type="button"
                className="ex-filter-item"
                onClick={() => {
                  nav.flyToStar(s.id);
                }}
              >
                <div className="ex-filter-item-main">
                  <span
                    className="ex-color-dot"
                    style={{ background: s.color_hex }}
                    aria-hidden="true"
                  />
                  <div>
                    <strong>{s.name_fa}</strong>
                    <small dir="ltr">
                      {s.name_en}
                      {s.catalog_ids.hip != null
                        ? ` · HIP ${s.catalog_ids.hip}`
                        : ""}
                    </small>
                  </div>
                </div>
                <div className="ex-filter-item-end">
                  <span>
                    {s.id === "sun"
                      ? "۱ AU"
                      : s.distance_ly != null
                        ? `${fa(s.distance_ly, 0)} س‌ن`
                        : "—"}
                  </span>
                  <small className={`ex-hover-status is-${status}`}>
                    {GIFT_STATUS_LABEL[status]}
                  </small>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}

function TourDrawer() {
  if (!nav.tourOpen) return null;
  const modeLabel: Record<"mixed" | "stars", string> = {
    mixed: "ترکیبی",
    stars: "ستاره‌ها",
  };

  return (
    <div className="ex-tour-menu" role="dialog" aria-label="انتخاب تور راهنما">
      <div className="ex-tour-menu-head">
        <div>
          <strong>تورهای راهنمای کیهانی</strong>
          <small>
            مسیرها صرفاً خطوط راهنمای گرافیکی هستند، نه مسیر فیزیکی سفر.
          </small>
        </div>
        <button
          type="button"
          className="ex-panel-close"
          aria-label="بستن"
          onClick={() => nav.toggleTourMenu(false)}
        >
          ×
        </button>
      </div>
      <div className="ex-tour-list">
        {GUIDED_TOURS.map((tour) => {
          const isCurrent = nav.activeTourId === tour.id;
          return (
            <button
              key={tour.id}
              type="button"
              className={`ex-tour-item${isCurrent ? " on" : ""}`}
              onClick={() => nav.startTour(tour.id)}
            >
              <div className="ex-tour-item-top">
                <span>{tour.title}</span>
                <small>
                  {modeLabel[tour.mode]} · {fa(tour.stops.length, 0)} ایستگاه
                </small>
              </div>
              <p>{tour.description}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ActiveTourBar() {
  if (nav.intro || !nav.activeTourId || nav.detailStarId) return null;
  const tour = GUIDED_TOUR_BY_ID[nav.activeTourId];
  if (!tour) return null;
  const total = tour.stops.length;
  const current = nav.tourStopIdx;

  return (
    <div className="ex-tour-bar" role="region" aria-label="کنترل تور راهنما">
      <div className="ex-tour-bar-head">
        <div className="ex-tour-bar-title">
          <strong>{tour.title}</strong>
          <span>
            ایستگاه {fa(current + 1, 0)} از {fa(total, 0)}
          </span>
        </div>
        <div className="ex-tour-bar-actions">
          <button
            type="button"
            onClick={() => nav.prevTourStop()}
            disabled={nav.flying}
            aria-label="ایستگاه قبلی"
          >
            قبلی
          </button>
          <button
            type="button"
            className="is-next"
            onClick={() => nav.nextTourStop()}
            disabled={nav.flying}
            aria-label="ایستگاه بعدی"
          >
            بعدی
          </button>
          <button
            type="button"
            onClick={() => nav.home()}
            aria-label="بازگشت به نمای کلی"
          >
            نمای کلی
          </button>
          <button
            type="button"
            className="is-exit"
            onClick={() => nav.endTour()}
            aria-label="خروج از تور"
          >
            خروج
          </button>
        </div>
      </div>

      <div className="ex-tour-chips">
        {tour.stops.map((stopId, idx) => {
          const objId = nav.resolveTourStopObjectId(stopId, tour.mode);
          const obj = OBJECT_MAP[objId];
          return (
            <button
              key={`${tour.id}-${stopId}-${idx}`}
              type="button"
              disabled={nav.flying}
              className={idx === current ? "on" : ""}
              onClick={() => nav.goTourStop(idx)}
            >
              {idx + 1}. {obj ? obj.name : stopId}
            </button>
          );
        })}
      </div>

      <small className="ex-tour-disclaimer">{tour.disclaimer}</small>
    </div>
  );
}

function Intro() {
  return (
    <section className="ex-intro">
      <span className="ex-eyebrow">✦ هدیه‌ای فراتر از تصور</span>
      <h1>
        یک ستاره،
        <br />
        یک داستان،
        <br />
        برای همیشه.
      </h1>
      <p>
        کیهان را زیر پایت ببین؛ از زمین تا نقشه‌ی ستاره‌ی واقعی و راه شیری. هر
        ستاره‌ای که می‌بینی می‌تواند هدیه‌ی کسی باشد که دوستش داری.
      </p>
      <div className="ex-intro-actions">
        <Link href="/galaxy" className="ex-btn ex-btn-primary">
          هدیه دادن ستاره
        </Link>
      </div>
      <small>نام‌گذاری ستاره‌ها جنبه‌ی نمادین و یادبود دارد.</small>
    </section>
  );
}

function PlanetCatalogDetails({ planet }: { planet: CatalogPlanet }) {
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const liveVec = nav.liveHorizons?.vectors[planet.id];
  const posVec: [number, number, number] | null = liveVec
    ? liveVec.pos
    : planet.position_vector
      ? [
          planet.position_vector.x,
          planet.position_vector.y,
          planet.position_vector.z,
        ]
      : null;
  const velVec: [number, number, number] | null = liveVec
    ? liveVec.vel
    : planet.velocity_vector
      ? [
          planet.velocity_vector.vx,
          planet.velocity_vector.vy,
          planet.velocity_vector.vz,
        ]
      : null;
  const epoch =
    liveVec && nav.liveHorizons
      ? nav.liveHorizons.epoch
      : (planet.position_vector?.epoch ?? "—");
  const vecSource =
    liveVec && nav.liveHorizons
      ? nav.liveHorizons.source
      : "NASA/JPL Horizons snapshot (planets.json)";

  async function refreshHorizons() {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch("/api/horizons");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as LiveHorizonsState;
      if (!data.vectors || Object.keys(data.vectors).length === 0) {
        throw new Error("پاسخ معتبری از Horizons دریافت نشد.");
      }
      nav.setLiveHorizons(data);
    } catch {
      setErr(
        "دریافت زنده ناموفق بود؛ داده‌ی تأییدشده‌ی محلی نمایش داده می‌شود.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ex-cat-section">
      <div className="ex-id-badges" dir="ltr">
        <span>JPL {planet.jpl_command_id}</span>
        <span>{planet.name_en}</span>
        <span className="ex-qual is-verified" dir="rtl">
          NASA NSSDCA
        </span>
      </div>

      <div className="ex-cat-block">
        <strong>مشخصات فیزیکی و مداری</strong>
        <dl className="ex-cat-dl">
          <div>
            <dt>جرم</dt>
            <dd dir="ltr" className="ex-mono">
              {formatMass(planet.mass.value)}
            </dd>
          </div>
          <div>
            <dt>چگالی</dt>
            <dd dir="ltr">{planet.density.value.toFixed(3)} g/cm³</dd>
          </div>
          <div>
            <dt>انحراف محور</dt>
            <dd dir="ltr">{planet.axial_tilt.value.toFixed(2)}°</dd>
          </div>
          <div>
            <dt>پخ‌شدگی قطبی</dt>
            <dd dir="ltr">{planet.oblateness.toFixed(4)}</dd>
          </div>
          <div>
            <dt>جو</dt>
            <dd>{planet.atmosphere}</dd>
          </div>
        </dl>
      </div>

      <div className="ex-cat-block">
        <strong>بردار حالت JPL Horizons (Heliocentric J2000)</strong>
        <dl className="ex-cat-dl">
          <div>
            <dt>موقعیت (AU)</dt>
            <dd dir="ltr" className="ex-mono">
              {posVec ? formatVec3(posVec, 4) : "—"}
            </dd>
          </div>
          <div>
            <dt>سرعت (AU/day)</dt>
            <dd dir="ltr" className="ex-mono">
              {velVec ? formatVec3(velVec, 5) : "—"}
            </dd>
          </div>
          <div>
            <dt>اپوک</dt>
            <dd dir="ltr" className="ex-mono">
              {epoch.slice(0, 19).replace("T", " ")}Z
            </dd>
          </div>
        </dl>
        <small className="ex-vec-src" dir="ltr">
          {vecSource}
        </small>
        <button
          type="button"
          className="ex-refresh-btn"
          onClick={refreshHorizons}
          disabled={loading}
        >
          {loading
            ? "در حال دریافت از NASA/JPL…"
            : "به‌روزرسانی از JPL Horizons"}
        </button>
        {err && <small className="ex-err-note">{err}</small>}
      </div>

      {planet.source_urls.length > 0 && (
        <div className="ex-src-links" dir="ltr">
          {planet.source_urls.map((url) => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer">
              {safeHostname(url)} ↗
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function InfoPanel() {
  const obj = nav.selected ? OBJECT_MAP[nav.selected] : null;
  if (!obj || nav.intro || nav.detailStarId || nav.travel) return null;
  if (obj.catalogStarId && obj.layer === "stars") return null;

  const planet = obj.catalogPlanetId
    ? CATALOG_PLANET_BY_ID[obj.catalogPlanetId]
    : null;

  return (
    <aside
      className="ex-panel"
      style={{ "--c": obj.color } as React.CSSProperties}
    >
      <button
        type="button"
        className="ex-panel-close"
        aria-label="بستن"
        onClick={() => nav.select(null)}
      >
        ×
      </button>
      <span className="ex-chip">{obj.kind}</span>
      <h2>{obj.name}</h2>
      <small dir="ltr">{obj.latin}</small>
      <dl>
        {obj.rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      {planet && <PlanetCatalogDetails key={planet.id} planet={planet} />}

      {obj.missionCredit && (
        <div className="ex-panel-credit">
          <strong>منبع تصویر و داده</strong>
          <p dir="ltr">{obj.missionCredit}</p>
          {obj.dataNote && (
            <span className="ex-panel-note">{obj.dataNote}</span>
          )}
        </div>
      )}
      <div className="ex-panel-actions">
        <button
          type="button"
          className="ex-btn ex-btn-ghost"
          onClick={() => nav.goTo(obj.id)}
        >
          سفر به اینجا
        </button>
        {obj.catalogStarId && (
          <button
            type="button"
            className="ex-btn ex-btn-primary"
            onClick={() => nav.openStarDetail(obj.catalogStarId!)}
          >
            نمای تمام‌صفحه ستاره
          </button>
        )}
      </div>
    </aside>
  );
}

function StarProximityHUD() {
  useSyncExternalStore(
    giftStore.subscribe,
    giftStore.getVersion,
    giftStore.getVersion,
  );
  const [failedStarId, setFailedStarId] = useState<string | null>(null);

  const star = nav.focusStarId ? CATALOG_STAR_BY_ID[nav.focusStarId] : null;
  const imgFailed = !!star && failedStarId === star.id;

  const ordered = useMemo(() => {
    const filtered = CATALOG_STARS.filter((s) =>
      matchesStarFilters(s, nav.starFilters),
    );
    if (star && filtered.some((s) => s.id === star.id)) return filtered;
    return CATALOG_STARS;
  }, [star]);

  if (
    !star ||
    nav.detailStarId ||
    nav.intro ||
    nav.mode !== "stars" ||
    nav.travel
  )
    return null;

  const status = giftStore.getStatus(star.id);
  const canGift = status === "available" || status === "reserved";
  const idx = ordered.findIndex((s) => s.id === star.id);
  const prevStar =
    idx >= 0 ? ordered[(idx - 1 + ordered.length) % ordered.length] : null;
  const nextStar = idx >= 0 ? ordered[(idx + 1) % ordered.length] : null;

  const distLabel =
    star.id === "sun"
      ? "۱ AU"
      : star.distance_ly != null
        ? `${fa(star.distance_ly, star.distance_ly < 10 ? 2 : 1)} س‌ن`
        : "—";

  return (
    <aside
      className="ex-prox-hud"
      style={{ "--c": star.color_hex } as React.CSSProperties}
      aria-label={`مشخصات ${star.name_fa}`}
    >
      <div className="ex-prox-head">
        <div className="ex-prox-thumb">
          {!imgFailed && star.main_image_url ? (
            <Image
              src={star.main_image_url}
              alt={star.name_en}
              fill
              unoptimized
              sizes="74px"
              referrerPolicy="no-referrer"
              className="ex-prox-thumb-img"
              onError={() => setFailedStarId(star.id)}
            />
          ) : (
            <div
              className="ex-prox-thumb-fb"
              style={{
                background: `radial-gradient(circle at 50% 45%, ${star.color_hex}88 0%, #070b18 68%, #04060c 100%)`,
              }}
            />
          )}
        </div>

        <div className="ex-prox-title">
          <div className="ex-prox-name-row">
            <span
              className="ex-color-dot"
              style={{ background: star.color_hex }}
              aria-hidden="true"
            />
            <strong>{star.name_fa}</strong>
            <span className={`ex-hover-status is-${status}`}>
              {GIFT_STATUS_LABEL[status]}
            </span>
          </div>
          <small dir="ltr" className="ex-prox-en">
            {star.name_en}
            {star.catalog_ids.hip != null
              ? ` · HIP ${star.catalog_ids.hip}`
              : ""}
          </small>
          <span className="ex-prox-src">
            {IMAGE_TYPE_LABEL[star.image_type]} ·{" "}
            <span dir="ltr">{star.image_source}</span>
          </span>
        </div>
      </div>

      <dl className="ex-prox-specs">
        <div>
          <dt>فاصله</dt>
          <dd>{distLabel}</dd>
        </div>
        <div>
          <dt>طیف</dt>
          <dd dir="ltr">{star.spectral_type ?? "—"}</dd>
        </div>
        <div>
          <dt>دما</dt>
          <dd dir="ltr">
            {star.temperature != null
              ? `${star.temperature.toLocaleString("en-US")} K`
              : "—"}
          </dd>
        </div>
        <div>
          <dt>قدر ظاهری</dt>
          <dd dir="ltr">{star.apparent_magnitude.toFixed(2)}</dd>
        </div>
        {star.ra != null && star.dec != null && (
          <div className="is-wide">
            <dt>مختصات</dt>
            <dd dir="ltr">
              {formatRA(star.ra)} · {formatDec(star.dec)}
            </dd>
          </div>
        )}
      </dl>

      <p className="ex-prox-desc">{star.scientific_description_fa}</p>

      <div className="ex-prox-actions">
        <button
          type="button"
          className="ex-prox-btn is-detail"
          onClick={() => nav.openStarDetail(star.id, { skipFly: true })}
        >
          مشاهده اطلاعات کامل
        </button>
        {canGift && (
          <button
            type="button"
            className="ex-prox-btn is-gift"
            onClick={() =>
              nav.openStarDetail(star.id, { skipFly: true, scrollTo: "gift" })
            }
          >
            <Gift size={13} />
            <span>هدیه دادن</span>
          </button>
        )}
      </div>

      <div className="ex-prox-nav">
        <button
          type="button"
          className="ex-prox-nav-btn"
          disabled={!prevStar}
          onClick={() => prevStar && nav.flyToStar(prevStar.id)}
          aria-label={
            prevStar ? `ستاره قبلی: ${prevStar.name_fa}` : "ستاره قبلی"
          }
        >
          <ChevronRight size={14} />
          <span>قبلی</span>
        </button>
        <button
          type="button"
          className="ex-prox-nav-btn"
          disabled={!nextStar}
          onClick={() => nextStar && nav.flyToStar(nextStar.id)}
          aria-label={
            nextStar ? `ستاره بعدی: ${nextStar.name_fa}` : "ستاره بعدی"
          }
        >
          <span>بعدی</span>
          <ChevronLeft size={14} />
        </button>
      </div>
    </aside>
  );
}

function formatTravelKm(km: number): string {
  if (km >= 1e12) return `${fa(km / 1e12, 2)} تریلیون کیلومتر`;
  if (km >= 1e9) return `${fa(km / 1e9, 2)} میلیارد کیلومتر`;
  if (km >= 1e6) return `${fa(km / 1e6, 2)} میلیون کیلومتر`;
  return `${fa(Math.round(km), 0)} کیلومتر`;
}

function formatTravelPrimary(
  val: number,
  unit: "س‌ن" | "AU" | "کیلومتر",
): string {
  if (unit === "کیلومتر") return `${fa(Math.round(val), 0)} کیلومتر`;
  if (unit === "AU") return `${fa(val, val < 10 ? 3 : 2)} AU`;
  return `${fa(val, val < 10 ? 2 : val < 100 ? 1 : 0)} سال نوری`;
}

function TravelHUD() {
  const travel = nav.travel;
  const traveledRef = useRef<HTMLSpanElement>(null);
  const remainRef = useRef<HTMLSpanElement>(null);
  const kmRef = useRef<HTMLSpanElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!travel) return;
    let raf = 0;

    const tick = () => {
      const t = nav.travel;
      if (!t) return;
      const elapsed = performance.now() - t.startedAt;
      // Smoothly bridge the brief takeoff warp before the main GSAP tween starts
      const rawP =
        t.progress > 0.001
          ? t.progress
          : Math.min(0.16, (elapsed / Math.max(t.durationMs, 1)) * 0.85);
      const p = Math.min(1, Math.max(0, rawP));
      const traveledVal =
        t.direction === "home" ? t.totalValue * (1 - p) : t.totalValue * p;
      const remainVal =
        t.direction === "home"
          ? t.totalValue * p
          : Math.max(0, t.totalValue - traveledVal);
      const kmVal =
        t.direction === "home" ? t.kmTotal * (1 - p) : t.kmTotal * p;

      if (traveledRef.current) {
        traveledRef.current.textContent = formatTravelPrimary(
          traveledVal,
          t.unit,
        );
      }
      if (remainRef.current) {
        remainRef.current.textContent = formatTravelPrimary(remainVal, t.unit);
      }
      if (kmRef.current) {
        kmRef.current.textContent = formatTravelKm(kmVal);
      }
      if (pctRef.current) {
        pctRef.current.textContent = `${fa(Math.round(p * 100), 0)}٪`;
      }
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
      }
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [travel]);

  if (!travel || nav.intro || nav.detailStarId) return null;

  const isHome = travel.direction === "home";
  const totalLabel = formatTravelPrimary(travel.totalValue, travel.unit);

  return (
    <div
      className="ex-travel-hud"
      style={{ "--c": travel.targetColor } as React.CSSProperties}
      role="status"
      aria-live="polite"
    >
      <div className="ex-travel-head">
        <div className="ex-travel-dest">
          <span
            className="ex-color-dot"
            style={{ background: travel.targetColor }}
            aria-hidden="true"
          />
          <div>
            <strong>
              {isHome ? "بازگشت به زمین" : `در مسیر ${travel.targetName}`}
            </strong>
            <small dir="ltr">{travel.targetLatin}</small>
          </div>
        </div>
        <span className="ex-travel-pct" ref={pctRef}>
          ۰٪
        </span>
      </div>

      <div className="ex-travel-track" aria-hidden="true">
        <div className="ex-travel-bar" ref={barRef} />
      </div>

      <div className="ex-travel-metrics">
        <div>
          <span>{isHome ? "فاصله تا سطح زمین" : "فاصله طی‌شده از زمین"}</span>
          <strong ref={traveledRef}>
            {formatTravelPrimary(isHome ? travel.totalValue : 0, travel.unit)}
          </strong>
        </div>
        <div className="is-end">
          <span>{isHome ? "طی‌شده" : `باقیمانده از ${totalLabel}`}</span>
          <strong ref={remainRef}>
            {formatTravelPrimary(isHome ? 0 : travel.totalValue, travel.unit)}
          </strong>
        </div>
      </div>

      <div className="ex-travel-km">
        <span ref={kmRef}>{formatTravelKm(isHome ? travel.kmTotal : 0)}</span>
        <span aria-hidden="true">·</span>
        <span>مقصد: {totalLabel}</span>
      </div>
    </div>
  );
}

function Clock() {
  const [label, setLabel] = useState("");
  useEffect(() => {
    const f = () => {
      const d = new Date(nav.simMs);
      setLabel(
        `${d.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" })} · ${d.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}`,
      );
    };
    f();
    const id = window.setInterval(f, 250);
    return () => window.clearInterval(id);
  }, []);
  return <time className="ex-clock">{label}</time>;
}

function TimeBar() {
  if (nav.intro || nav.detailStarId) return null;
  return (
    <div className="ex-time">
      <Clock />
      <div className="ex-time-btns">
        <button
          type="button"
          onClick={() => nav.toggleReverse()}
          className={nav.reverse ? "on" : ""}
          aria-label="معکوس"
        >
          ⇄
        </button>
        <button
          type="button"
          onClick={() => nav.togglePause()}
          aria-label={nav.paused ? "ادامه" : "توقف"}
        >
          {nav.paused ? "▶" : "❚❚"}
        </button>
        {SPEEDS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={nav.speedIdx === i && !nav.paused ? "on" : ""}
            onClick={() => nav.setSpeed(i)}
          >
            {s.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => nav.home()}
          aria-label="بازگشت به نمای اصلی"
        >
          ⌖
        </button>
      </div>
    </div>
  );
}

function CreditsModal() {
  if (!nav.creditsOpen) return null;
  return (
    <div
      className="ex-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ex-credits-title"
    >
      <div className="ex-modal">
        <div className="ex-modal-head">
          <div>
            <span
              className="ex-chip"
              style={{ "--c": "#ffcf8a" } as React.CSSProperties}
            >
              شفافیت علمی و اعتبار منابع
            </span>
            <h2 id="ex-credits-title">
              منابع NASA / JPL / ESA و تفکیک داده از جلوه‌ی بصری
            </h2>
          </div>
          <button
            type="button"
            className="ex-panel-close"
            aria-label="بستن"
            onClick={() => nav.setCreditsOpen(false)}
          >
            ×
          </button>
        </div>

        <div className="ex-modal-grid">
          <section className="ex-modal-col is-sci">
            <h3>داده‌های علمی معتبر</h3>
            <ul>
              {SCIENTIFIC_VS_ARTISTIC.scientific.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
          <section className="ex-modal-col is-art">
            <h3>ساده‌سازی‌ها و جلوه‌های بصری</h3>
            <ul>
              {SCIENTIFIC_VS_ARTISTIC.artistic.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        </div>

        <h3 className="ex-modal-sub">منبع و مجوز تکسچرها، کاتالوگ و شیدرها</h3>
        <div className="ex-credits-table-wrap">
          <table className="ex-credits-table">
            <thead>
              <tr>
                <th>جرم / لایه</th>
                <th>فایل / ابزار</th>
                <th>منبع مأموریت و اعتبار</th>
                <th>مجوز</th>
              </tr>
            </thead>
            <tbody>
              {TEXTURE_CREDITS.map((c) => (
                <tr key={c.body}>
                  <td>
                    <span
                      className={`ex-kind-dot is-${c.kind}`}
                      aria-hidden="true"
                    />
                    {c.body}
                  </td>
                  <td dir="ltr" className="ex-mono">
                    {c.asset}
                  </td>
                  <td>{c.source}</td>
                  <td dir="ltr">{c.license}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="ex-modal-foot">
          داده‌های کاتالوگ ۱۰۰ ستاره از{" "}
          <span dir="ltr">
            ESA Gaia Archive (Hipparcos-1, Hipparcos-2 &amp; Gaia DR3)
          </span>
          ، تصاویر واقعی از <span dir="ltr">NASA/ESA/Hubble/Spitzer</span> و
          برش‌های رنگی <span dir="ltr">CDS DSS2 (HiPS2FITS)</span>، بردارهای
          مداری ۸ سیاره از <span dir="ltr">NASA/JPL Horizons API</span> و مشخصات
          فیزیکی از <span dir="ltr">NASA NSSDCA</span> استخراج شده‌اند.
        </p>
      </div>
    </div>
  );
}

export default function ExplorerUI() {
  useSyncExternalStore(nav.subscribe, nav.getVersion, nav.getVersion);
  const note = MODES[nav.mode].note;

  return (
    <>
      <TopBar />
      <StarFilterDrawer />
      <TourDrawer />
      {nav.intro && <Intro />}
      <InfoPanel />
      <StarProximityHUD />
      <TravelHUD />
      <StarHoverTooltip />
      <ActiveTourBar />
      <TimeBar />
      {!nav.intro &&
        !nav.activeTourId &&
        !nav.detailStarId &&
        !nav.focusStarId &&
        !nav.travel &&
        note && (
          <div className="ex-note">
            {note}
            {nav.mode === "stars" && (
              <button
                type="button"
                className="ex-note-link"
                onClick={() => nav.setCreditsOpen(true)}
              >
                جزئیات منابع
              </button>
            )}
          </div>
        )}
      {!nav.intro &&
        !nav.interacted &&
        !nav.activeTourId &&
        !nav.detailStarId &&
        !nav.focusStarId &&
        !nav.travel && (
          <div className="ex-hint">
            بکشید تا بچرخد · اسکرول برای زوم · روی هر ستاره کلیک کنید
          </div>
        )}
      <StarDetailView />
      <CreditsModal />
      <div className={`ex-warp${nav.warp ? " on" : ""}`} aria-hidden="true" />
    </>
  );
}
