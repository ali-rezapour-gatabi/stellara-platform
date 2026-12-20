"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Search,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { GIFTED_STARS, type GiftedStar } from "./giftedStars";
import type { HoverState } from "./SpiralGalaxyScene";

type GalaxyHUDProps = {
  selectedStar: GiftedStar | null;
  hoverState: HoverState;
  onSelectStar: (star: GiftedStar) => void;
  onBackToGalaxy: () => void;
  onCycle: (dir: 1 | -1) => void;
};

export default function GalaxyHUD({
  selectedStar,
  hoverState,
  onSelectStar,
  onBackToGalaxy,
  onCycle,
}: GalaxyHUDProps) {
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const filteredStars = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GIFTED_STARS;
    return GIFTED_STARS.filter(
      (s) =>
        s.nameFa.toLowerCase().includes(q) ||
        s.nameEn.toLowerCase().includes(q) ||
        s.dedicatedTo.toLowerCase().includes(q) ||
        s.constellationFa.toLowerCase().includes(q) ||
        s.spectralType.toLowerCase().includes(q)
    );
  }, [query]);

  const handleCopyLink = async (star: GiftedStar) => {
    const url = new URL(window.location.href);
    url.searchParams.set("star", star.id);
    const shareText = url.toString();

    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = shareText;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }

    setCopiedId(star.id);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 2400);
  };

  const isCopied = selectedStar !== null && copiedId === selectedStar.id;

  return (
    <>
      {/* Minimal Top Bar */}
      <header className="sg-topbar">
        <div className="sg-brand-group">
          <button
            type="button"
            onClick={onBackToGalaxy}
            className="sg-wordmark cursor-pointer border-0 bg-transparent p-0"
            aria-label="بازگشت به نمای کلی کهکشان"
          >
            <Sparkles size={15} color="#ffddaa" strokeWidth={1.8} />
            <span>STELLARA</span>
          </button>
          <span className="sg-brand-sep" aria-hidden="true" />
          <span className="sg-brand-tagline">کهکشان ستاره‌های هدیه‌داده‌شده</span>
        </div>

        <nav className="sg-top-actions" aria-label="ناوبری">
          {selectedStar ? (
            <button
              type="button"
              onClick={onBackToGalaxy}
              className="sg-ghost-link cursor-pointer"
            >
              <ArrowRight size={14} strokeWidth={1.8} />
              <span>بازگشت به کهکشان</span>
            </button>
          ) : (
            <Link href="/galaxy" className="sg-ghost-link">
              <Compass size={14} strokeWidth={1.8} />
              <span>کاتالوگ کامل ستاره‌ها</span>
            </Link>
          )}
        </nav>
      </header>

      {/* Subtle Overview Guidance */}
      <aside className={`sg-overview-hint ${selectedStar ? "is-hidden" : ""}`}>
        <div className="sg-overview-eyebrow">۷ ستاره‌ی ثبت‌شده در بازوهای راه شیری</div>
        <div className="sg-overview-copy">
          روی ستاره‌های درخشان کلیک کنید تا به مدارشان پرواز کنیم، یا از نوار پایین مستقیماً بین آن‌ها جابه‌جا شوید.
        </div>
      </aside>

      {/* Pointer-Tracking Hover Tooltip */}
      {hoverState && !selectedStar && (
        <div
          className="sg-tooltip"
          style={{ left: hoverState.x, top: hoverState.y }}
          role="tooltip"
        >
          <div className="sg-tooltip-name">
            <span
              className="sg-tooltip-swatch"
              style={{
                backgroundColor: hoverState.star.accentHex,
                boxShadow: `0 0 10px ${hoverState.star.accentHex}`,
              }}
            />
            <span>{hoverState.star.nameFa}</span>
          </div>
          <div className="sg-tooltip-meta">
            تقدیم به {hoverState.star.dedicatedTo} · {hoverState.star.spectralType}
          </div>
        </div>
      )}

      {/* Glassmorphism Dedication Card */}
      <aside
        className={`sg-card ${selectedStar ? "is-open" : ""}`}
        style={
          selectedStar
            ? ({ "--sg-accent": selectedStar.accentHex } as React.CSSProperties)
            : undefined
        }
        aria-hidden={!selectedStar}
        aria-label={selectedStar ? `کارت هدیه ستاره ${selectedStar.nameFa}` : "کارت هدیه"}
      >
        {selectedStar && (
          <>
            <div className="sg-card-header">
              <div>
                <div className="sg-card-kicker">
                  <span
                    className="sg-tooltip-swatch"
                    style={{
                      backgroundColor: selectedStar.accentHex,
                      boxShadow: `0 0 12px ${selectedStar.accentHex}`,
                    }}
                  />
                  <span>سند یادبود ستاره‌ای · {selectedStar.constellationFa}</span>
                </div>
                <h1 className="sg-card-title">{selectedStar.nameFa}</h1>
                <div className="sg-card-subtitle">{selectedStar.nameEn}</div>
              </div>

              <button
                type="button"
                onClick={onBackToGalaxy}
                className="sg-close-btn"
                aria-label="بستن و بازگشت به کهکشان"
              >
                <X size={16} strokeWidth={1.8} />
              </button>
            </div>

            <div className="sg-dedication-block">
              <div className="sg-dedication-to">تقدیم شده به</div>
              <div className="sg-dedication-name">{selectedStar.dedicatedTo}</div>
              <blockquote className="sg-message">{selectedStar.message}</blockquote>
              <div className="sg-signature">
                <span>از طرف {selectedStar.dedicatedFrom}</span>
                <span>{selectedStar.dateFa}</span>
              </div>
            </div>

            <div className="sg-meta-grid">
              <div className="sg-meta-item">
                <div className="sg-meta-label">رده‌ی طیفی</div>
                <div className="sg-meta-value">
                  {selectedStar.spectralType} · {selectedStar.spectralLabelFa}
                </div>
              </div>
              <div className="sg-meta-item">
                <div className="sg-meta-label">دمای سطحی</div>
                <div className="sg-meta-value">
                  {selectedStar.temperatureK.toLocaleString("fa-IR")} کلوین
                </div>
              </div>
              <div className="sg-meta-item">
                <div className="sg-meta-label">فاصله از زمین</div>
                <div className="sg-meta-value">{selectedStar.distanceLy}</div>
              </div>
              <div className="sg-meta-item">
                <div className="sg-meta-label">شناسه کاتالوگ</div>
                <div className="sg-meta-value is-ltr">{selectedStar.catalogId}</div>
              </div>
              <div className="sg-meta-item is-wide">
                <div className="sg-meta-label">مختصات سماوی (RA / Dec)</div>
                <div className="sg-meta-value is-ltr">
                  {selectedStar.ra} / {selectedStar.dec}
                </div>
              </div>
            </div>

            <div className="sg-card-actions">
              <button
                type="button"
                onClick={() => handleCopyLink(selectedStar)}
                className="sg-btn-primary"
              >
                {isCopied ? (
                  <>
                    <Check size={15} strokeWidth={2.2} />
                    <span>لینک کپی شد</span>
                  </>
                ) : (
                  <>
                    <Share2 size={15} strokeWidth={1.8} />
                    <span>کپی لینک هدیه</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onBackToGalaxy}
                className="sg-btn-secondary"
              >
                <ArrowRight size={15} strokeWidth={1.8} />
                <span>کهکشان</span>
              </button>
            </div>
          </>
        )}
      </aside>

      {/* Bottom Floating Quick Jump & Search Bar */}
      <div className="sg-dock" role="region" aria-label="پرش سریع به ستاره‌ها">
        {searchFocused && (query.trim().length > 0 || filteredStars.length > 0) && (
          <div className="sg-search-popover">
            {filteredStars.length === 0 ? (
              <div className="sg-search-empty">ستاره‌ای با این نام پیدا نشد.</div>
            ) : (
              filteredStars.map((star) => (
                <button
                  key={star.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectStar(star);
                    setQuery("");
                    setSearchFocused(false);
                  }}
                  className={`sg-search-item ${selectedStar?.id === star.id ? "is-active" : ""}`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className="sg-chip-dot"
                      style={{
                        backgroundColor: star.accentHex,
                        boxShadow: `0 0 8px ${star.accentHex}`,
                      }}
                    />
                    <span className="text-[0.82rem] font-medium text-white">
                      {star.nameFa}
                    </span>
                  </span>
                  <span className="text-[0.72rem] text-slate-300/75">
                    {star.dedicatedTo}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        <div className="sg-dock-bar">
          <div className="sg-search-wrap">
            <Search size={13} className="text-slate-300/65 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder="جست‌وجوی ستاره..."
              className="sg-search-input"
              aria-label="جست‌وجوی ستاره یا نام مالک"
            />
          </div>

          <span className="sg-dock-sep" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onCycle(-1)}
            className="sg-nav-btn"
            aria-label="ستاره‌ی قبلی"
          >
            <ChevronRight size={16} strokeWidth={1.9} />
          </button>

          {GIFTED_STARS.map((star) => {
            const active = selectedStar?.id === star.id;
            return (
              <button
                key={star.id}
                type="button"
                onClick={() => (active ? onBackToGalaxy() : onSelectStar(star))}
                className={`sg-star-chip ${active ? "is-active" : ""}`}
                title={`${star.nameFa} — تقدیم به ${star.dedicatedTo}`}
              >
                <span
                  className="sg-chip-dot"
                  style={{
                    backgroundColor: star.accentHex,
                    boxShadow: active ? `0 0 10px ${star.accentHex}` : "none",
                  }}
                />
                <span className="sg-star-chip-label-desktop">{star.nameFa}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onCycle(1)}
            className="sg-nav-btn"
            aria-label="ستاره‌ی بعدی"
          >
            <ChevronLeft size={16} strokeWidth={1.9} />
          </button>
        </div>
      </div>
    </>
  );
}
