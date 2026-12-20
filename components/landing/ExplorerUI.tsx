"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { MODES, MODE_ORDER, OBJECTS, OBJECT_MAP, SCIENTIFIC_VS_ARTISTIC, TEXTURE_CREDITS } from "./data";
import { SPEEDS, nav } from "./nav";

function TopBar() {
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return OBJECTS.filter((o) => o.name.includes(s) || o.latin.toLowerCase().includes(s)).slice(0, 7);
  }, [q]);

  return (
    <header className="ex-top">
      <a href="/" className="ex-logo" dir="ltr">
        STELLARA<span>✦</span>
      </a>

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
            placeholder="جست‌وجوی ستاره یا سیاره…"
            aria-label="جست‌وجو"
          />
          {results.length > 0 && (
            <ul>
              {results.map((o) => (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setQ("");
                      nav.goTo(o.id);
                    }}
                  >
                    <span>{o.name}</span>
                    <small dir="ltr">{o.latin}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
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
        <button type="button" className="ex-btn ex-btn-ghost" onClick={() => nav.flyToMode("stars")}>
          ستاره‌ها را ببین
        </button>
      </div>
      <small>نام‌گذاری ستاره‌ها جنبه‌ی نمادین و یادبود دارد.</small>
    </section>
  );
}

function InfoPanel() {
  const obj = nav.selected ? OBJECT_MAP[nav.selected] : null;
  if (!obj || nav.intro) return null;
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

        <h3 className="ex-modal-sub">منبع و مجوز تکسچرها و شیدرها</h3>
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
          پارامترهای مداری و فیزیکی (انحراف محور، خروج از مرکز، شیب مداری، دوره‌ی چرخش، پخ‌شدگی قطبی و آلبدوی باند) مستقیماً از{" "}
          <span dir="ltr">NASA NSSDCA Planetary Fact Sheet</span> استخراج شده‌اند.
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
      {nav.intro && <Intro />}
      <InfoPanel />
      <TimeBar />
      {!nav.intro && note && (
        <div className="ex-note">
          {note}
          {nav.mode === "solar" && (
            <button type="button" className="ex-note-link" onClick={() => nav.setCreditsOpen(true)}>
              جزئیات منابع
            </button>
          )}
        </div>
      )}
      {!nav.intro && !nav.interacted && (
        <div className="ex-hint">بکشید تا بچرخد · اسکرول برای زوم · روی اجرام کلیک کنید</div>
      )}
      <CreditsModal />
      <div className={`ex-warp${nav.warp ? " on" : ""}`} aria-hidden="true" />
    </>
  );
}
