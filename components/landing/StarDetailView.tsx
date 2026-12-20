"use client";

import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Gift,
  Lock,
  Sparkles,
  X,
} from "lucide-react";
import {
  CATALOG_STARS,
  CATALOG_STAR_BY_ID,
  IMAGE_TYPE_LABEL,
  STAR_IMAGES_BY_STAR_ID,
  formatDec,
  formatRA,
  getSuggestedStars,
  matchesStarFilters,
  type CatalogStar,
  type StarImageRecord,
} from "./catalog";
import { fa } from "./data";
import { GIFT_STATUS_LABEL, giftStore } from "./giftStore";
import { nav } from "./nav";

const StarMiniViewport = dynamic(() => import("./StarMiniViewport"), {
  ssr: false,
  loading: () => (
    <div className="ex-mini-vp">
      <div className="ex-mini-canvas-wrap ex-mini-loading">
        <span>در حال آماده‌سازی بازسازی سه‌بعدی…</span>
      </div>
    </div>
  ),
});

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function StarImage({
  primaryUrl,
  fallbackUrl,
  alt,
  colorHex,
  priority = false,
  className = "",
  sizes = "100vw",
}: {
  primaryUrl: string;
  fallbackUrl?: string;
  alt: string;
  colorHex: string;
  priority?: boolean;
  className?: string;
  sizes?: string;
}) {
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const src = stage === 0 ? primaryUrl : stage === 1 && fallbackUrl ? fallbackUrl : null;

  if (!src) {
    return (
      <div
        className={`ex-img-fallback ${className}`}
        style={{
          background: `radial-gradient(circle at 50% 45%, ${colorHex}44 0%, #070b18 55%, #04060c 100%)`,
        }}
        role="img"
        aria-label={alt}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      unoptimized
      priority={priority}
      sizes={sizes}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        if (stage === 0 && fallbackUrl && fallbackUrl !== primaryUrl) {
          setStage(1);
        } else {
          setStage(2);
        }
      }}
    />
  );
}

function StarLightbox({
  images,
  index,
  star,
  onClose,
  onChange,
}: {
  images: StarImageRecord[];
  index: number;
  star: CatalogStar;
  onClose: () => void;
  onChange: (nextIdx: number) => void;
}) {
  const img = images[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowLeft") {
        onChange((index + 1) % images.length);
      } else if (e.key === "ArrowRight") {
        onChange((index - 1 + images.length) % images.length);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [images.length, index, onChange, onClose]);

  if (!img) return null;

  return (
    <div className="ex-lightbox" role="dialog" aria-modal="true" aria-label={img.title_fa} onClick={onClose}>
      <button type="button" className="ex-lb-close" aria-label="بستن نمایش بزرگ" onClick={onClose}>
        <X size={20} />
      </button>
      {images.length > 1 && (
        <>
          <button
            type="button"
            className="ex-lb-nav is-prev"
            aria-label="تصویر قبلی"
            onClick={(e) => {
              e.stopPropagation();
              onChange((index - 1 + images.length) % images.length);
            }}
          >
            <ChevronRight size={24} />
          </button>
          <button
            type="button"
            className="ex-lb-nav is-next"
            aria-label="تصویر بعدی"
            onClick={(e) => {
              e.stopPropagation();
              onChange((index + 1) % images.length);
            }}
          >
            <ChevronLeft size={24} />
          </button>
        </>
      )}
      <div className="ex-lb-body" onClick={(e) => e.stopPropagation()}>
        <div className="ex-lb-img-wrap">
          <StarImage
            key={img.id}
            primaryUrl={img.url}
            fallbackUrl={img.fallback_url}
            alt={img.title_en}
            colorHex={star.color_hex}
            sizes="92vw"
            className="ex-lb-img"
          />
        </div>
        <div className="ex-lb-meta">
          <div className="ex-lb-meta-top">
            <span className={`ex-kind-tag is-${img.image_type.toLowerCase().replace(/\s+/g, "-")}`}>
              {IMAGE_TYPE_LABEL[img.image_type]}
            </span>
            <span className="ex-lb-count">
              {fa(index + 1, 0)} از {fa(images.length, 0)}
            </span>
          </div>
          <h3>{img.title_fa}</h3>
          <p>{img.description_fa}</p>
          <div className="ex-lb-credit">
            <span>{img.mission}</span>
            {img.captured_at && <span> · {img.captured_at}</span>}
            <span dir="ltr"> · {img.credit}</span>
            {img.source_url && (
              <a href={img.source_url} target="_blank" rel="noopener noreferrer" dir="ltr">
                {safeHostname(img.source_url)} <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StarGiftSection({ star }: { star: CatalogStar }) {
  useSyncExternalStore(giftStore.subscribe, giftStore.getVersion, giftStore.getVersion);
  const record = giftStore.getRecord(star.id);
  const status = giftStore.getStatus(star.id);

  const [formOpen, setFormOpen] = useState(false);
  const [recipient, setRecipient] = useState(record?.recipientName ?? "");
  const [sender, setSender] = useState(record?.senderName ?? "");
  const [dedication, setDedication] = useState(record?.dedication ?? "");
  const [error, setError] = useState<string | null>(null);

  function submit(mode: "reserved" | "gifted") {
    if (!recipient.trim()) {
      setError("لطفاً نام گیرنده یا نام یادبود را وارد کنید.");
      return;
    }
    const saved = giftStore.reserveStar({
      starId: star.id,
      recipientName: recipient,
      senderName: sender || "دوستدار آسمان",
      dedication,
      mode,
    });
    if (!saved) {
      setError("این ستاره دیگر قابل واگذاری نیست.");
      return;
    }
    setError(null);
    setFormOpen(false);
  }

  return (
    <section id="ex-star-gift" className="ex-det-section ex-gift-section">
      <div className="ex-det-head">
        <h2>هدیه دادن ستاره</h2>
        <span className={`ex-gift-state is-${status}`}>
          <i aria-hidden="true" />
          {GIFT_STATUS_LABEL[status]}
        </span>
      </div>

      {status === "not_for_sale" && (
        <div className="ex-gift-locked">
          <Lock size={18} />
          <div>
            <strong>غیرقابل واگذاری</strong>
            <p>خورشید متعلق به همه‌ی زمین است و برای رزرو یا هدیه دادن در نظر گرفته نشده است.</p>
          </div>
        </div>
      )}

      {status === "gifted" && record && (
        <div className="ex-memorial-card">
          <div className="ex-memorial-top">
            <span className="ex-memorial-label">
              <Sparkles size={14} /> گواهی یادبود ثبت‌شده (قفل‌شده)
            </span>
            <span className="ex-memorial-code" dir="ltr">
              {record.code}
            </span>
          </div>
          <h3>به نام {record.recipientName}</h3>
          <p className="ex-memorial-sub">از طرف {record.senderName || "دوستدار آسمان"}</p>
          {record.dedication && <blockquote>«{record.dedication}»</blockquote>}
          <div className="ex-memorial-foot">
            <span>
              ثبت در{" "}
              {new Date(record.updatedAt).toLocaleDateString("fa-IR", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </span>
            <Link href={`/galaxy?star=${star.id}`} className="ex-inline-link">
              مشاهده صفحه یادبود <ExternalLink size={13} />
            </Link>
          </div>
        </div>
      )}

      {(status === "available" || status === "reserved") && (
        <div className="ex-gift-box">
          {status === "reserved" && record && !formOpen && (
            <div className="ex-reserved-note">
              <div>
                <strong>رزرو موقت برای {record.recipientName}</strong>
                <small dir="ltr">{record.code}</small>
              </div>
              <div className="ex-reserved-actions">
                <button
                  type="button"
                  className="ex-btn-line"
                  onClick={() => {
                    setRecipient(record.recipientName);
                    setSender(record.senderName);
                    setDedication(record.dedication);
                    setFormOpen(true);
                  }}
                >
                  تکمیل هدیه
                </button>
                <button type="button" className="ex-btn-muted" onClick={() => giftStore.releaseReservation(star.id)}>
                  لغو رزرو
                </button>
              </div>
            </div>
          )}

          {!formOpen ? (
            <div className="ex-gift-cta-row">
              <p>
                این ستاره با شناسه‌ی علمی{" "}
                <strong dir="ltr">
                  {star.catalog_ids.hip ? `HIP ${star.catalog_ids.hip}` : star.name_en}
                </strong>{" "}
                در حال حاضر <strong>{GIFT_STATUS_LABEL[status]}</strong> است. می‌توانید آن را به‌صورت نمادین و محلی
                به نام عزیزانتان ثبت کنید.
              </p>
              <div className="ex-gift-btns">
                <button type="button" className="ex-btn ex-btn-primary" onClick={() => setFormOpen(true)}>
                  <Gift size={16} />
                  <span>این ستاره را به یادگار هدیه بده</span>
                </button>
                <Link href={`/galaxy?star=${star.id}`} className="ex-btn ex-btn-ghost">
                  صفحه یادبود ستاره
                </Link>
              </div>
            </div>
          ) : (
            <div className="ex-gift-form">
              <div className="ex-field-row">
                <label>
                  <span>نام گیرنده / یادبود *</span>
                  <input
                    type="text"
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="مثلاً: سارا محمدی"
                    maxLength={80}
                  />
                </label>
                <label>
                  <span>از طرف</span>
                  <input
                    type="text"
                    value={sender}
                    onChange={(e) => setSender(e.target.value)}
                    placeholder="مثلاً: علی"
                    maxLength={80}
                  />
                </label>
              </div>
              <label>
                <span>پیام یادبود (اختیاری)</span>
                <textarea
                  value={dedication}
                  onChange={(e) => setDedication(e.target.value)}
                  placeholder="یادداشت کوتاه همراه با گواهی یادبود…"
                  rows={2}
                  maxLength={240}
                />
              </label>
              {error && <p className="ex-form-err">{error}</p>}
              <div className="ex-gift-btns">
                <button type="button" className="ex-btn ex-btn-primary" onClick={() => submit("gifted")}>
                  ثبت نهایی هدیه (قفل می‌شود)
                </button>
                <button type="button" className="ex-btn ex-btn-ghost" onClick={() => submit("reserved")}>
                  رزرو موقت
                </button>
                <button type="button" className="ex-btn-muted" onClick={() => setFormOpen(false)}>
                  انصراف
                </button>
              </div>
            </div>
          )}

          <small className="ex-gift-disclaimer">
            نام‌گذاری ستاره‌ها جنبه‌ی نمادین و یادبود دارد و ثبت رسمی IAU محسوب نمی‌شود. وضعیت فعلاً در حافظه‌ی محلی مرورگر ذخیره می‌شود.
          </small>
        </div>
      )}
    </section>
  );
}

export default function StarDetailView() {
  useSyncExternalStore(nav.subscribe, nav.getVersion, nav.getVersion);
  useSyncExternalStore(giftStore.subscribe, giftStore.getVersion, giftStore.getVersion);

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const star = nav.detailStarId ? CATALOG_STAR_BY_ID[nav.detailStarId] ?? null : null;

  const images: StarImageRecord[] = useMemo(() => {
    if (!star) return [];
    const list = STAR_IMAGES_BY_STAR_ID[star.id];
    if (list && list.length > 0) return list;
    return [
      {
        id: `${star.id}-fallback`,
        star_id: star.id,
        url: star.main_image_url,
        fallback_url: star.main_image_url,
        title_fa: `${star.name_fa} — تصویر مرجع`,
        title_en: `${star.name_en} reference image`,
        description_fa: star.image_source,
        mission: star.image_source,
        captured_at: null,
        source_url: star.data_sources[0] ?? "",
        credit: star.image_credit,
        image_type: star.image_type,
        is_primary: true,
      },
    ];
  }, [star]);

  const orderedList = useMemo(() => {
    const filtered = CATALOG_STARS.filter((s) => matchesStarFilters(s, nav.starFilters));
    if (star && filtered.some((s) => s.id === star.id)) return filtered;
    return CATALOG_STARS;
  }, [star]);

  const navNeighbors = useMemo(() => {
    if (!star) return { prev: null, next: null };
    const idx = orderedList.findIndex((s) => s.id === star.id);
    if (idx === -1) return { prev: null, next: null };
    const prev = orderedList[(idx - 1 + orderedList.length) % orderedList.length];
    const next = orderedList[(idx + 1) % orderedList.length];
    return { prev, next };
  }, [orderedList, star]);

  const suggested = useMemo(() => (star ? getSuggestedStars(star, 4) : []), [star]);

  useEffect(() => {
    if (!star || !rootRef.current) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scrollTarget = nav.detailScrollTo;
    nav.detailScrollTo = null;
    if (scrollRef.current) {
      if (scrollTarget === "gift") {
        window.setTimeout(() => {
          const el = rootRef.current?.querySelector("#ex-star-gift");
          if (el) el.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
        }, 120);
      } else {
        scrollRef.current.scrollTop = 0;
      }
    }

    if (prefersReduced) {
      gsap.set(rootRef.current, { opacity: 1, y: 0 });
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        rootRef.current,
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" },
      );
    }, rootRef);
    return () => ctx.revert();
  }, [star?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!star) return;
    const onKey = (e: KeyboardEvent) => {
      if (lightboxIdx !== null) return;
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [star, lightboxIdx]);

  if (!star) return null;

  const primaryImg = images.find((i) => i.is_primary) ?? images[0];
  const status = giftStore.getStatus(star.id);

  function handleClose() {
    if (!rootRef.current) {
      nav.closeStarDetail(true);
      return;
    }
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      nav.closeStarDetail(true);
      return;
    }
    gsap.to(rootRef.current, {
      opacity: 0,
      y: 12,
      duration: 0.24,
      ease: "power2.in",
      onComplete: () => nav.closeStarDetail(true),
    });
  }

  function openOther(id: string) {
    setLightboxIdx(null);
    nav.openStarDetail(id, { skipFly: true });
  }

  const sciRows: Array<{ label: string; value: string; sub?: string; ltr?: boolean }> = [];

  if (star.distance_ly != null) {
    const lyText =
      star.distance_ly < 0.01
        ? "۱ واحد نجومی (منظومه شمسی)"
        : `${fa(star.distance_ly, star.distance_ly < 10 ? 2 : 1)}${
            star.distance_ly_err != null ? ` ± ${fa(star.distance_ly_err, 1)}` : ""
          } سال نوری`;
    const pcText =
      star.distance_pc != null && star.distance_pc > 0
        ? `${star.distance_pc.toFixed(2)}${
            star.distance_pc_err != null ? ` ± ${star.distance_pc_err.toFixed(2)}` : ""
          } pc`
        : undefined;
    sciRows.push({ label: "فاصله از زمین", value: lyText, sub: pcText });
  }
  sciRows.push({
    label: "قدر ظاهری (V)",
    value: star.apparent_magnitude.toFixed(2),
    ltr: true,
  });
  if (star.absolute_magnitude != null) {
    sciRows.push({
      label: "قدر مطلق (Mv)",
      value: star.absolute_magnitude.toFixed(2),
      ltr: true,
    });
  }
  if (star.temperature != null) {
    sciRows.push({
      label: "دمای سطح",
      value: `${star.temperature.toLocaleString("en-US")} K`,
      sub: star.temperature_source ?? undefined,
      ltr: true,
    });
  }
  if (star.spectral_type) {
    sciRows.push({
      label: "نوع طیفی",
      value: star.spectral_type,
      ltr: true,
    });
  }
  if (star.color_index != null) {
    sciRows.push({
      label: "شاخص رنگ (B−V)",
      value: star.color_index.toFixed(3),
      ltr: true,
    });
  }
  if (star.mass != null) {
    sciRows.push({
      label: "جرم",
      value: `${star.mass.value} ${star.mass.unit}`,
      sub: star.mass.source,
      ltr: true,
    });
  }
  if (star.radius != null) {
    sciRows.push({
      label: "شعاع",
      value: `${star.radius.value} ${star.radius.unit}`,
      sub: star.radius.source,
      ltr: true,
    });
  }
  if (star.luminosity != null) {
    sciRows.push({
      label: "درخشندگی",
      value: `${star.luminosity.value} ${star.luminosity.unit}`,
      sub: star.luminosity.source,
      ltr: true,
    });
  }
  if (star.ra != null && star.dec != null) {
    sciRows.push({
      label: `بُعد و میل (${star.epoch})`,
      value: `${formatRA(star.ra)} · ${formatDec(star.dec)}`,
      ltr: true,
    });
  }
  if (star.parallax != null) {
    const subs = [`HIP-1: ${star.parallax.hip1_mas.toFixed(2)}`];
    if (star.parallax.hip2_mas != null) subs.push(`HIP-2: ${star.parallax.hip2_mas.toFixed(2)}`);
    if (star.parallax.gaia_dr3_mas != null) subs.push(`Gaia DR3: ${star.parallax.gaia_dr3_mas.toFixed(2)}`);
    sciRows.push({
      label: "پارالاکس (mas)",
      value: `${star.parallax.value_mas.toFixed(2)} ± ${star.parallax.uncertainty_mas.toFixed(2)} mas`,
      sub: subs.join(" · "),
      ltr: true,
    });
  }
  if (star.proper_motion_ra != null || star.proper_motion_dec != null) {
    sciRows.push({
      label: "حرکت خاص (mas/yr)",
      value: `μₐ*: ${(star.proper_motion_ra ?? 0).toFixed(2)} · μδ: ${(star.proper_motion_dec ?? 0).toFixed(2)}`,
      ltr: true,
    });
  }
  sciRows.push({
    label: "مختصات کارتزین ICRS (pc)",
    value: `(${star.coordinates_3d.x.toFixed(2)}, ${star.coordinates_3d.y.toFixed(2)}, ${star.coordinates_3d.z.toFixed(2)})`,
    ltr: true,
  });
  sciRows.push({
    label: "صورت فلکی",
    value: star.constellation,
  });

  const ids = [
    star.catalog_ids.hip != null ? `HIP ${star.catalog_ids.hip}` : null,
    star.catalog_ids.hd != null ? `HD ${star.catalog_ids.hd}` : null,
    star.catalog_ids.hr != null ? `HR ${star.catalog_ids.hr}` : null,
    star.catalog_ids.gaia_dr3 != null ? `Gaia DR3 ${star.catalog_ids.gaia_dr3}` : null,
    star.catalog_ids.hip == null ? star.catalog_ids.common ?? "Sol" : null,
  ].filter(Boolean) as string[];

  return (
    <div ref={rootRef} className="ex-detail-overlay" role="dialog" aria-modal="true" aria-label={star.name_fa}>
      <div className="ex-detail-topbar">
        <button type="button" className="ex-detail-back" onClick={handleClose}>
          <ArrowRight size={16} />
          <span>بازگشت به کهکشان</span>
        </button>

        <div className="ex-detail-top-meta">
          <span className="ex-color-dot" style={{ background: star.color_hex }} aria-hidden="true" />
          <strong>{star.name_fa}</strong>
          <small dir="ltr">{ids[0]}</small>
        </div>

        <div className="ex-detail-top-end">
          <span className={`ex-gift-state is-${status}`}>
            <i aria-hidden="true" />
            {GIFT_STATUS_LABEL[status]}
          </span>
          <button
            type="button"
            className="ex-detail-map-btn"
            onClick={() => nav.focusStarOnMap(star.id)}
          >
            <Compass size={15} />
            <span>نقشه سه‌بعدی</span>
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="ex-detail-scroll">
        {/* Section A: Hero */}
        <section className="ex-det-hero">
          <div className="ex-det-hero-media">
            <StarImage
              key={primaryImg.url}
              primaryUrl={primaryImg.url}
              fallbackUrl={primaryImg.fallback_url}
              alt={`${star.name_en} — ${primaryImg.mission}`}
              colorHex={star.color_hex}
              priority
              sizes="100vw"
              className="ex-det-hero-img"
            />
            <div className="ex-det-hero-scrim" aria-hidden="true" />
          </div>

          <div className="ex-det-hero-content">
            <p className="ex-det-kicker">
              <span className="ex-color-dot" style={{ background: star.color_hex }} aria-hidden="true" />
              <span>{star.constellation}</span>
              <span aria-hidden="true">·</span>
              <span>{IMAGE_TYPE_LABEL[star.image_type]}</span>
              {star.featured && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="is-gold">ستاره شاخص</span>
                </>
              )}
            </p>
            <h1>{star.name_fa}</h1>
            <p className="ex-det-latin" dir="ltr">
              {star.name_en}
              {star.aliases.length > 0 && ` · ${star.aliases.slice(0, 3).join(", ")}`}
            </p>
            <p className="ex-det-ids" dir="ltr">
              {ids.join(" · ")}
            </p>

            <div className="ex-det-hero-stats">
              <div>
                <small>فاصله</small>
                <strong>
                  {star.id === "sun"
                    ? "۱ AU"
                    : star.distance_ly != null
                      ? `${fa(star.distance_ly, star.distance_ly < 10 ? 2 : 1)} سال نوری`
                      : "نامشخص"}
                </strong>
              </div>
              <div>
                <small>قدر ظاهری</small>
                <strong dir="ltr">{star.apparent_magnitude.toFixed(2)}</strong>
              </div>
              {star.temperature != null && (
                <div>
                  <small>دمای سطح</small>
                  <strong dir="ltr">{star.temperature.toLocaleString("en-US")} K</strong>
                </div>
              )}
              {star.spectral_type && (
                <div>
                  <small>رده‌ی طیفی</small>
                  <strong dir="ltr">{star.spectral_type}</strong>
                </div>
              )}
            </div>

            <div className="ex-det-hero-actions">
              {status !== "not_for_sale" && status !== "gifted" && (
                <a href="#ex-star-gift" className="ex-btn ex-btn-primary">
                  <Gift size={16} />
                  <span>این ستاره را به یادگار هدیه بده</span>
                </a>
              )}
              <button
                type="button"
                className="ex-btn ex-btn-ghost"
                onClick={() => nav.focusStarOnMap(star.id)}
              >
                <Compass size={16} />
                <span>مشاهده در نقشه سه‌بعدی</span>
              </button>
              <button type="button" className="ex-btn ex-btn-ghost" onClick={handleClose}>
                بازگشت به کهکشان
              </button>
            </div>
          </div>
        </section>

        <div className="ex-det-container">
          {/* Section B: Scientific Info */}
          <section className="ex-det-section">
            <div className="ex-det-head">
              <h2>اطلاعات علمی</h2>
              <span className={`ex-det-qual is-${star.data_quality.status}`}>
                {star.data_quality.status === "verified" ? "تأییدشده از منابع معتبر" : "دارای عدم قطعیت کاتالوگی"}
              </span>
            </div>

            <p className="ex-det-desc">{star.scientific_description_fa}</p>

            <dl className="ex-sci-grid">
              {sciRows.map((r) => (
                <div key={r.label} className="ex-sci-cell">
                  <dt>{r.label}</dt>
                  <dd dir={r.ltr ? "ltr" : "rtl"}>{r.value}</dd>
                  {r.sub && (
                    <small dir="ltr">{r.sub}</small>
                  )}
                </div>
              ))}
            </dl>

            {star.data_quality.discrepancies.length > 0 && (
              <div className="ex-warn-box ex-det-warn">
                <strong>شفافیت و اختلاف داده‌های کاتالوگی</strong>
                <ul>
                  {star.data_quality.discrepancies.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="ex-det-sources">
              <small>منابع علمی:</small>
              <div className="ex-src-links" dir="ltr">
                {star.data_sources.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                    {safeHostname(url)} <ExternalLink size={11} />
                  </a>
                ))}
              </div>
            </div>
          </section>

          {/* Section C: Real Image Gallery */}
          <section className="ex-det-section">
            <div className="ex-det-head">
              <h2>گالری تصاویر واقعی</h2>
              <span className="ex-det-count">{fa(images.length, 0)} تصویر مستند</span>
            </div>

            <div className={`ex-gallery-grid${images.length === 1 ? " is-single" : ""}`}>
              {images.map((im, idx) => (
                <article key={im.id} className="ex-gal-card">
                  <button
                    type="button"
                    className="ex-gal-thumb"
                    onClick={() => setLightboxIdx(idx)}
                    aria-label={`بزرگ‌نمایی ${im.title_fa}`}
                  >
                    <StarImage
                      primaryUrl={im.url}
                      fallbackUrl={im.fallback_url}
                      alt={im.title_en}
                      colorHex={star.color_hex}
                      sizes="(max-width: 820px) 100vw, 48vw"
                      className="ex-gal-img"
                    />
                  </button>
                  <div className="ex-gal-body">
                    <div className="ex-gal-top">
                      <span className={`ex-kind-tag is-${im.image_type.toLowerCase().replace(/\s+/g, "-")}`}>
                        {IMAGE_TYPE_LABEL[im.image_type]}
                      </span>
                      {im.captured_at && <small dir="ltr">{im.captured_at}</small>}
                    </div>
                    <h3>{im.title_fa}</h3>
                    <p>{im.description_fa}</p>
                    <div className="ex-gal-credit">
                      <span dir="ltr">{im.mission}</span>
                      {im.source_url && (
                        <a href={im.source_url} target="_blank" rel="noopener noreferrer" dir="ltr">
                          {safeHostname(im.source_url)} <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Section D: Visual 3D Experience */}
          <section className="ex-det-section">
            <div className="ex-det-head">
              <h2>تجربه بصری تعاملی سه‌بعدی</h2>
              <span className="ex-det-count">بازسازی شیدر بر اساس فیزیک ستاره</span>
            </div>
            <StarMiniViewport key={star.id} star={star} />
          </section>

          {/* Section E: Gift Experience */}
          <StarGiftSection key={star.id} star={star} />

          {/* Section F: Navigation */}
          <section className="ex-det-section ex-det-nav-section">
            <div className="ex-det-prevnext">
              {navNeighbors.prev && (
                <button type="button" className="ex-pn-btn" onClick={() => openOther(navNeighbors.prev!.id)}>
                  <ChevronRight size={18} />
                  <div>
                    <small>ستاره قبلی</small>
                    <strong>{navNeighbors.prev.name_fa}</strong>
                  </div>
                </button>
              )}
              <button type="button" className="ex-pn-center" onClick={handleClose}>
                بازگشت به کهکشان
              </button>
              {navNeighbors.next && (
                <button type="button" className="ex-pn-btn is-next" onClick={() => openOther(navNeighbors.next!.id)}>
                  <div>
                    <small>ستاره بعدی</small>
                    <strong>{navNeighbors.next.name_fa}</strong>
                  </div>
                  <ChevronLeft size={18} />
                </button>
              )}
            </div>

            {suggested.length > 0 && (
              <div className="ex-suggested">
                <h3>ستاره‌های پیشنهادی مشابه</h3>
                <div className="ex-sug-grid">
                  {suggested.map((s) => (
                    <button key={s.id} type="button" className="ex-sug-card" onClick={() => openOther(s.id)}>
                      <div className="ex-sug-media">
                        <StarImage
                          primaryUrl={s.main_image_url}
                          alt={s.name_en}
                          colorHex={s.color_hex}
                          sizes="(max-width: 820px) 50vw, 22vw"
                          className="ex-sug-img"
                        />
                      </div>
                      <div className="ex-sug-info">
                        <strong>
                          <span className="ex-color-dot" style={{ background: s.color_hex }} aria-hidden="true" />
                          {s.name_fa}
                        </strong>
                        <small dir="ltr">
                          {s.name_en} ·{" "}
                          {s.distance_ly != null ? `${s.distance_ly.toFixed(1)} ly` : "—"}
                        </small>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {lightboxIdx !== null && (
        <StarLightbox
          images={images}
          index={lightboxIdx}
          star={star}
          onClose={() => setLightboxIdx(null)}
          onChange={setLightboxIdx}
        />
      )}
    </div>
  );
}
