"use client";

import { useState, useSyncExternalStore } from "react";
import { GIFT_STATUS_LABEL, giftStore } from "./giftStore";

export default function GalaxyGiftWidget({ starId, starName }: { starId: string; starName: string }) {
  useSyncExternalStore(giftStore.subscribe, giftStore.getVersion, giftStore.getVersion);
  const status = giftStore.getStatus(starId);
  const record = giftStore.getRecord(starId);

  const [open, setOpen] = useState(false);
  const [recipient, setRecipient] = useState(record?.recipientName ?? "");
  const [sender, setSender] = useState(record?.senderName ?? "");
  const [dedication, setDedication] = useState(record?.dedication ?? "");
  const [err, setErr] = useState<string | null>(null);

  function save(mode: "reserved" | "gifted") {
    if (!recipient.trim()) {
      setErr("لطفاً نام گیرنده را وارد کنید.");
      return;
    }
    const saved = giftStore.reserveStar({
      starId,
      recipientName: recipient,
      senderName: sender || "دوستدار آسمان",
      dedication,
      mode,
    });
    if (!saved) {
      setErr("این ستاره قابل واگذاری نیست.");
      return;
    }
    setErr(null);
    setOpen(false);
  }

  return (
    <div className="st-gift-widget">
      <div className="st-gift-widget-head">
        <span>وضعیت یادبود</span>
        <strong data-status={status}>{GIFT_STATUS_LABEL[status]}</strong>
      </div>

      {status === "not_for_sale" && (
        <p className="st-galaxy-note">خورشید متعلق به همه است و قابل واگذاری نیست.</p>
      )}

      {status === "gifted" && record && (
        <div className="st-gift-memorial">
          <div className="st-gift-memorial-code" dir="ltr">
            {record.code}
          </div>
          <p>
            هدیه داده‌شده به <strong>{record.recipientName}</strong>
            {record.senderName ? ` از طرف ${record.senderName}` : ""}
          </p>
          {record.dedication && <blockquote>«{record.dedication}»</blockquote>}
        </div>
      )}

      {(status === "available" || status === "reserved") && !open && (
        <button type="button" className="st-btn-primary st-gift-open-btn" onClick={() => setOpen(true)}>
          {status === "reserved" ? "تکمیل ثبت هدیه" : `«${starName}» را به یادگار هدیه بده`}
        </button>
      )}

      {(status === "available" || status === "reserved") && open && (
        <div className="st-gift-form">
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="نام گیرنده / یادبود *"
            maxLength={80}
          />
          <input
            type="text"
            value={sender}
            onChange={(e) => setSender(e.target.value)}
            placeholder="از طرف"
            maxLength={80}
          />
          <textarea
            value={dedication}
            onChange={(e) => setDedication(e.target.value)}
            placeholder="پیام کوتاه یادبود (اختیاری)"
            rows={2}
            maxLength={240}
          />
          {err && <small className="st-gift-err">{err}</small>}
          <div className="st-gift-form-btns">
            <button type="button" className="st-btn-primary" onClick={() => save("gifted")}>
              ثبت نهایی هدیه
            </button>
            <button type="button" className="st-gift-btn-sec" onClick={() => save("reserved")}>
              رزرو موقت
            </button>
            <button type="button" className="st-gift-btn-sec" onClick={() => setOpen(false)}>
              بستن
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
