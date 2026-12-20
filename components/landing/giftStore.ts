import { CATALOG_STAR_BY_ID, type GiftStatus } from "./catalog";

export type GiftRecord = {
  starId: string;
  status: GiftStatus;
  recipientName: string;
  senderName: string;
  dedication: string;
  code: string;
  updatedAt: string;
};

const STORAGE_KEY = "stellara_star_gifts_v1";

export const GIFT_STATUS_LABEL: Record<GiftStatus, string> = {
  available: "آزاد",
  reserved: "رزرو شده",
  gifted: "هدیه داده شده",
  not_for_sale: "غیرقابل واگذاری",
};

class GiftStore {
  private map: Record<string, GiftRecord> = {};
  private loaded = false;
  private version = 0;
  private listeners = new Set<() => void>();

  private ensureLoaded() {
    if (this.loaded || typeof window === "undefined") return;
    this.loaded = true;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, GiftRecord>;
        if (parsed && typeof parsed === "object") this.map = parsed;
      }
    } catch {
      this.map = {};
    }
  }

  private persist() {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.map));
    } catch {
      // ignore storage quota errors gracefully
    }
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getVersion = () => this.version;

  private emit() {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }

  getRecord(starId: string): GiftRecord | null {
    this.ensureLoaded();
    return this.map[starId] ?? null;
  }

  getStatus(starId: string): GiftStatus {
    this.ensureLoaded();
    const rec = this.map[starId];
    if (rec) return rec.status;
    return CATALOG_STAR_BY_ID[starId]?.gift_status ?? "available";
  }

  private makeCode(starId: string): string {
    const clean = starId.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase().padEnd(4, "X");
    const stamp = Math.floor(Date.now() % 1000000)
      .toString()
      .padStart(6, "0");
    return `STL-${clean}-${stamp}`;
  }

  reserveStar(input: {
    starId: string;
    recipientName: string;
    senderName: string;
    dedication: string;
    mode: "reserved" | "gifted";
  }): GiftRecord | null {
    this.ensureLoaded();
    const current = this.getStatus(input.starId);
    if (current === "gifted" || current === "not_for_sale") return null;
    const rec: GiftRecord = {
      starId: input.starId,
      status: input.mode,
      recipientName: input.recipientName.trim(),
      senderName: input.senderName.trim(),
      dedication: input.dedication.trim(),
      code: this.map[input.starId]?.code ?? this.makeCode(input.starId),
      updatedAt: new Date().toISOString(),
    };
    this.map[input.starId] = rec;
    this.persist();
    this.emit();
    return rec;
  }

  releaseReservation(starId: string): void {
    this.ensureLoaded();
    const current = this.map[starId];
    if (!current || current.status !== "reserved") return;
    delete this.map[starId];
    this.persist();
    this.emit();
  }
}

export const giftStore = new GiftStore();
