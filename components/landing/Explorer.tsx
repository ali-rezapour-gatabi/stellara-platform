"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import ExplorerUI from "./ExplorerUI";
import "./explorer.css";

const ExplorerCanvas = dynamic(() => import("./ExplorerCanvas"), { ssr: false });

function Loader({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const [value, setValue] = useState(0);
  const [hide, setHide] = useState(false);
  const readyRef = useRef(ready);
  const doneRef = useRef(onDone);

  useEffect(() => {
    readyRef.current = ready;
    doneRef.current = onDone;
  }, [ready, onDone]);

  useEffect(() => {
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = performance.now();
    let v = 0;
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const target = readyRef.current ? 100 : Math.min(92, 100 * (1 - Math.exp(-t * 0.9)));
      v += (target - v) * 0.08;
      setValue(v);
      if (readyRef.current && v >= 99.6 && t > 1.6) {
        setValue(100);
        setHide(true);
        timer = setTimeout(() => doneRef.current(), 900);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <div className={`ex-loader${hide ? " is-hidden" : ""}`} role="status" aria-live="polite">
      <div className="ex-loader-logo" dir="ltr">
        STELLARA<span>✦</span>
      </div>
      <p>در حال بیدار کردن منظومه‌ی شمسی…</p>
      <div className="ex-loader-bar" aria-hidden="true">
        <i style={{ transform: `scaleX(${value / 100})` }} />
      </div>
      <span>{Math.round(value).toLocaleString("fa-IR")}٪</span>
    </div>
  );
}

export default function Explorer() {
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onDone = useCallback(() => setDone(true), []);

  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <div className="ex-root" dir="rtl">
      <div className="ex-canvas">
        <ExplorerCanvas onReady={onReady} />
      </div>
      {done && <ExplorerUI />}
      {!done && <Loader ready={ready} onDone={onDone} />}
    </div>
  );
}
