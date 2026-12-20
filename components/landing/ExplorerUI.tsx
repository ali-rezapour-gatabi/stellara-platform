"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  CATALOG_PLANET_BY_ID,
  CATALOG_STAR_BY_ID,
  GUIDED_TOURS,
  GUIDED_TOUR_BY_ID,
  IMAGE_TYPE_LABEL,
  formatDec,
  formatRA,
  type CatalogPlanet,
  type CatalogStar,
} from "./catalog";
import { MODES, MODE_ORDER, OBJECTS, OBJECT_MAP, SCIENTIFIC_VS_ARTISTIC, TEXTURE_CREDITS, fa } from "./data";
import { SPEEDS, nav, type LiveHorizonsState } from "./nav";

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

function TopBar() {
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return OBJECTS.filter(
      (o) =>
        o.name.toLowerCase().includes(s) ||
        o.latin.toLowerCase().includes(s) ||
        (o.searchTokens ? o.searchTokens.includes(s) : false),
    ).slice(0, 8);
  }, [q]);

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
        <div className="ex-search">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="جست‌وجو: نام، HIP، HD، HR…"
            aria-label="جست‌وجوی ستاره یا سیاره"
          />
          {results.length > 0 && (
            <ul>
              {results.map((o) => {
                const st = o.catalogStarId ? CATALOG_STAR_BY_ID[o.catalogStarId] : null;
                const pl = o.catalogPlanetId ? CATALOG_PLANET_BY_ID[o.catalogPlanetId] : null;
                const badge = st?.catalog_ids.hip
                  ? `HIP ${st.catalog_ids.hip}`
                  : pl
                    ? `JPL ${pl.jpl_command_id}`
                    : o.id === "sol"
                      ? "Sol"
                      : null;
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setQ("");
                        nav.goTo(o.id);
                      }}
                    >
                      <span>{o.name}</span>
                      <small dir="ltr">
                        {badge ? `${badge} · ` : ""}
                        {o.latin}
                      </small>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <button
          type="button"
          className={`ex-credits-btn ex-tour-trigger${nav.tourOpen || nav.activeTourId ? " on" : ""}`}
          onClick={() => nav.toggleTourMenu()}
          aria-expanded={nav.tourOpen}
        >
          تور راهنما
        </button>
        <button
          type="button"
          className="ex-credits-btn"
          onClick={() => nav.setCreditsOpen(true)}
          aria-label="منابع علمی و اعتبار تصاویر"
        >
          منابع علمی
        </button>
        <a href="/galaxy" className="ex-cta">
          هدیه دادن ستاره
        </a>
      </div>
    </header>
  );
}

function TourDrawer() {
  if (!nav.tourOpen) return null;
  const modeLabel: Record<"mixed" | "stars" | "solar", string> = {
    mixed: "ترکیبی",
    stars: "ستاره‌ها",
    solar: "منظومه‌ی شمسی",
  };

  return (
    <div className="ex-tour-menu" role="dialog" aria-label="انتخاب تور راهنما">
      <div className="ex-tour-menu-head">
        <div>
          <strong>تورهای راهنمای کیهانی</strong>
          <small>مسیرها صرفاً خطوط راهنمای گرافیکی هستند، نه مسیر فیزیکی سفر.</small>
        </div>
        <button type="button" className="ex-panel-close" aria-label="بستن" onClick={() => nav.toggleTourMenu(false)}>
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
  if (nav.intro || !nav.activeTourId) return null;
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
          <button type="button" onClick={() => nav.prevTourStop()} disabled={nav.flying} aria-label="ایستگاه قبلی">
            قبلی
          </button>
          <button type="button" className="is-next" onClick={() => nav.nextTourStop()} disabled={nav.flying} aria-label="ایستگاه بعدی">
            بعدی
          </button>
          <button type="button" onClick={() => nav.home()} aria-label="بازگشت به نمای کلی">
            نمای کلی
          </button>
          <button type="button" className="is-exit" onClick={() => nav.endTour()} aria-label="خروج از تور">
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
        کیهان را زیر پایت ببین؛ از زمین تا راه شیری. هر ستاره‌ای که می‌بینی می‌تواند
        هدیه‌ی کسی باشد که دوستش داری.
      </p>
      <div className="ex-intro-actions">
        <button type="button" className="ex-btn ex-btn-primary" onClick={() => nav.begin()}>
          شروع سفر
        </button>
        <button type="button" className="ex-btn ex-btn-ghost" onClick={() => nav.startTour("showcase")}>
          تور ویژه (۳۰ جرم)
        </button>
        <button type="button" className="ex-btn ex-btn-ghost" onClick={() => nav.flyToMode("stars")}>
          ستاره‌ها را ببین
        </button>
      </div>
      <small>نام‌گذاری ستاره‌ها جنبه‌ی نمادین و یادبود دارد.</small>
    </section>
  );
}

function StarCatalogDetails({ star }: { star: CatalogStar }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="ex-cat-section">
      <div className="ex-id-badges" dir="ltr">
        {star.catalog_ids.hip != null && <span>HIP {star.catalog_ids.hip}</span>}
        {star.catalog_ids.hd != null && <span>HD {star.catalog_ids.hd}</span>}
        {star.catalog_ids.hr != null && <span>HR {star.catalog_ids.hr}</span>}
        {star.catalog_ids.hip == null && <span>{star.catalog_ids.common ?? "Sol"}</span>}
        <span className={`ex-qual is-${star.data_quality.status}`} dir="rtl">
          {star.data_quality.status === "verified" ? "تأییدشده" : "عدم قطعیت بالا"}
        </span>
      </div>

      {star.image_url && !imgFailed ? (
        <figure className="ex-nasa-fig">
          <img
            src={star.image_url}
            alt={`${star.name_en} — ${star.image_source}`}
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
          <figcaption>
            <span className={`ex-img-badge is-${star.image_type}`}>{IMAGE_TYPE_LABEL[star.image_type]}</span>
            {star.image_note && <p>{star.image_note}</p>}
          </figcaption>
        </figure>
      ) : (
        <div className="ex-img-type-row">
          <span className={`ex-img-badge is-${star.image_type}`}>{IMAGE_TYPE_LABEL[star.image_type]}</span>
        </div>
      )}

      <div className="ex-cat-block">
        <strong>مختصات و حرکت علمی ({star.epoch})</strong>
        <dl className="ex-cat-dl">
          <div>
            <dt>بُعد / میل (ICRS)</dt>
            <dd dir="ltr">
              {star.ra != null ? `${formatRA(star.ra)} / ${formatDec(star.dec)}` : "مبدأ مختصات"}
            </dd>
          </div>
          {star.parallax && (
            <div>
              <dt>پارالاکس</dt>
              <dd dir="ltr">
                {star.parallax.value_mas.toFixed(2)} ± {star.parallax.uncertainty_mas.toFixed(2)} mas
                <small className="ex-sub-val">
                  HIP-1: {star.parallax.hip1_mas.toFixed(2)} · HIP-2:{" "}
                  {star.parallax.hip2_mas != null ? star.parallax.hip2_mas.toFixed(2) : "—"}
                </small>
              </dd>
            </div>
          )}
          {star.proper_motion && (
            <div>
              <dt>حرکت خاص (mas/yr)</dt>
              <dd dir="ltr">
                μₐ: {star.proper_motion.ra_mas_yr.toFixed(2)} · μδ: {star.proper_motion.dec_mas_yr.toFixed(2)}
              </dd>
            </div>
          )}
          <div>
            <dt>مختصات سه‌بعدی (pc)</dt>
            <dd dir="ltr" className="ex-mono">
              ({star.coordinates_3d.x.toFixed(2)}, {star.coordinates_3d.y.toFixed(2)}, {star.coordinates_3d.z.toFixed(2)})
            </dd>
          </div>
        </dl>
      </div>

      {star.data_quality.discrepancies.length > 0 && (
        <div className="ex-warn-box">
          <strong>شفافیت و اختلاف کاتالوگی</strong>
          <ul>
            {star.data_quality.discrepancies.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      )}

      {star.source_urls.length > 0 && (
        <div className="ex-src-links" dir="ltr">
          {star.source_urls.map((url) => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer">
              {safeHostname(url)} ↗
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function PlanetCatalogDetails({ planet }: { planet: CatalogPlanet }) {
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const liveVec = nav.liveHorizons?.vectors[planet.id];
  const posVec: [number, number, number] | null = liveVec
    ? liveVec.pos
    : planet.position_vector
      ? [planet.position_vector.x, planet.position_vector.y, planet.position_vector.z]
      : null;
  const velVec: [number, number, number] | null = liveVec
    ? liveVec.vel
    : planet.velocity_vector
      ? [planet.velocity_vector.vx, planet.velocity_vector.vy, planet.velocity_vector.vz]
      : null;
  const epoch = liveVec && nav.liveHorizons ? nav.liveHorizons.epoch : planet.position_vector?.epoch ?? "—";
  const vecSource =
    liveVec && nav.liveHorizons ? nav.liveHorizons.source : "NASA/JPL Horizons snapshot (planets.json)";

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
      setErr("دریافت زنده ناموفق بود؛ داده‌ی تأییدشده‌ی محلی نمایش داده می‌شود.");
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
        <button type="button" className="ex-refresh-btn" onClick={refreshHorizons} disabled={loading}>
          {loading ? "در حال دریافت از NASA/JPL…" : "به‌روزرسانی از JPL Horizons"}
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
  if (!obj || nav.intro) return null;

  const star = obj.catalogStarId ? CATALOG_STAR_BY_ID[obj.catalogStarId] : null;
  const planet = obj.catalogPlanetId ? CATALOG_PLANET_BY_ID[obj.catalogPlanetId] : null;

  return (
    <aside className="ex-panel" style={{ "--c": obj.color } as React.CSSProperties}>
      <button type="button" className="ex-panel-close" aria-label="بستن" onClick={() => nav.select(null)}>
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

      {star && <StarCatalogDetails key={star.id} star={star} />}
      {planet && <PlanetCatalogDetails key={planet.id} planet={planet} />}

      {obj.missionCredit && (
        <div className="ex-panel-credit">
          <strong>منبع تصویر و داده</strong>
          <p dir="ltr">{obj.missionCredit}</p>
          {obj.dataNote && <span className="ex-panel-note">{obj.dataNote}</span>}
        </div>
      )}
      <div className="ex-panel-actions">
        <button type="button" className="ex-btn ex-btn-ghost" onClick={() => nav.goTo(obj.id)}>
          سفر به اینجا
        </button>
        {obj.gift && (
          <a className="ex-btn ex-btn-primary" href={`/galaxy?star=${obj.id}`}>
            این ستاره را هدیه بده
          </a>
        )}
      </div>
    </aside>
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
  if (nav.intro) return null;
  return (
    <div className="ex-time">
      <Clock />
      <div className="ex-time-btns">
        <button type="button" onClick={() => nav.toggleReverse()} className={nav.reverse ? "on" : ""} aria-label="معکوس">
          ⇄
        </button>
        <button type="button" onClick={() => nav.togglePause()} aria-label={nav.paused ? "ادامه" : "توقف"}>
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
        {nav.mode === "solar" && (
          <button
            type="button"
            className={nav.trueScale ? "on" : ""}
            onClick={() => nav.toggleTrueScale()}
            title="تغییر بین اندازه‌ی خوانا و نسبت واقعی شعاع سیارات"
          >
            {nav.trueScale ? "نسبت واقعی شعاع" : "اندازه فشرده"}
          </button>
        )}
        <button type="button" onClick={() => nav.home()} aria-label="بازگشت به نمای اصلی">
          ⌖
        </button>
      </div>
    </div>
  );
}

function CreditsModal() {
  if (!nav.creditsOpen) return null;
  return (
    <div className="ex-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ex-credits-title">
      <div className="ex-modal">
        <div className="ex-modal-head">
          <div>
            <span className="ex-chip" style={{ "--c": "#ffcf8a" } as React.CSSProperties}>شفافیت علمی و اعتبار منابع</span>
            <h2 id="ex-credits-title">منابع NASA / JPL / ESA و تفکیک داده از جلوه‌ی بصری</h2>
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
                    <span className={`ex-kind-dot is-${c.kind}`} aria-hidden="true" />
                    {c.body}
                  </td>
                  <td dir="ltr" className="ex-mono">{c.asset}</td>
                  <td>{c.source}</td>
                  <td dir="ltr">{c.license}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="ex-modal-foot">
          داده‌های کاتالوگ ۲۲ ستاره از <span dir="ltr">ESA Gaia Archive (Hipparcos-1 &amp; Hipparcos-2)</span>، بردارهای مداری ۸ سیاره از{" "}
          <span dir="ltr">NASA/JPL Horizons API</span> و مشخصات فیزیکی از <span dir="ltr">NASA NSSDCA Planetary Fact Sheet</span> استخراج شده‌اند.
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
      <TourDrawer />
      {nav.intro && <Intro />}
      <InfoPanel />
      <ActiveTourBar />
      <TimeBar />
      {!nav.intro && !nav.activeTourId && note && (
        <div className="ex-note">
          {note}
          {(nav.mode === "solar" || nav.mode === "stars") && (
            <button type="button" className="ex-note-link" onClick={() => nav.setCreditsOpen(true)}>
              جزئیات منابع
            </button>
          )}
        </div>
      )}
      {!nav.intro && !nav.interacted && !nav.activeTourId && (
        <div className="ex-hint">بکشید تا بچرخد · اسکرول برای زوم · روی اجرام کلیک کنید</div>
      )}
      <CreditsModal />
      <div className={`ex-warp${nav.warp ? " on" : ""}`} aria-hidden="true" />
    </>
  );
}
