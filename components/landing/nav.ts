import * as THREE from "three";
import { MODES, NEXT_MODE, OBJECT_MAP, sunDirection, type ModeId } from "./data";

import { GUIDED_TOUR_BY_ID } from "./catalog";

export const SPEEDS = [
  { id: "live", label: "زنده", v: 1 },
  { id: "hour", label: "ساعت/ثانیه", v: 3600 },
  { id: "day", label: "روز/ثانیه", v: 86400 },
  { id: "month", label: "ماه/ثانیه", v: 2592000 },
];

type FollowFn = (out: THREE.Vector3, ms: number) => void;

export type LiveHorizonsState = {
  epoch: string;
  source: string;
  vectors: Record<string, { pos: [number, number, number]; vel: [number, number, number] }>;
};

class Nav {
  mode: ModeId = "earth";
  selected: string | null = null;
  flying = false;
  warp = false;
  intro = true;
  interacted = false;
  speedIdx = 0;
  paused = false;
  reverse = false;
  trueScale = false;
  creditsOpen = false;
  tourOpen = false;
  activeTourId: string | null = null;
  tourStopIdx = 0;
  liveHorizons: LiveHorizonsState | null = null;
  simMs = Date.now();
  introShift = 0;

  cur = { az: 0.5, el: 0.22, logd: Math.log(11), fov: 50, target: new THREE.Vector3() };
  goal = { az: 0.5, el: 0.22, logd: Math.log(11), target: new THREE.Vector3() };
  follow: FollowFn | null = null;
  followId: string | null = null;

  private overflow = 0;
  private version = 0;
  private listeners = new Set<() => void>();

  constructor() {
    const sd = sunDirection(this.simMs, new THREE.Vector3());
    const az = Math.atan2(sd.x, sd.z) + 0.9;
    this.cur.az = this.goal.az = az;
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  getVersion = () => this.version;
  emit() {
    this.version++;
    this.listeners.forEach((f) => f());
  }

  /* ---- زمان ---- */
  tick(dt: number) {
    if (this.paused) return;
    if (this.speedIdx === 0 && !this.reverse) {
      this.simMs = Date.now();
      return;
    }
    this.simMs += dt * 1000 * SPEEDS[this.speedIdx].v * (this.reverse ? -1 : 1);
  }
  setSpeed(i: number) {
    this.speedIdx = i;
    this.paused = false;
    if (i === 0) {
      this.reverse = false;
      this.simMs = Date.now();
    }
    this.emit();
  }
  togglePause() {
    this.paused = !this.paused;
    this.emit();
  }
  toggleReverse() {
    this.reverse = !this.reverse;
    if (this.speedIdx === 0 && this.reverse) this.speedIdx = 1;
    this.emit();
  }
  toggleTrueScale() {
    this.trueScale = !this.trueScale;
    this.emit();
  }
  setCreditsOpen(open: boolean) {
    this.creditsOpen = open;
    this.emit();
  }
  toggleTourMenu(open?: boolean) {
    this.tourOpen = open ?? !this.tourOpen;
    this.emit();
  }
  resolveTourStopObjectId(stopId: string, tourMode: "mixed" | "stars" | "solar"): string {
    if (stopId === "sun" && tourMode === "stars") return "sol";
    if (stopId === "sun" && tourMode === "mixed") return "sol";
    return OBJECT_MAP[stopId] ? stopId : stopId === "sun" ? "sol" : stopId;
  }
  startTour(tourId: string) {
    const tour = GUIDED_TOUR_BY_ID[tourId];
    if (!tour || tour.stops.length === 0) return;
    this.activeTourId = tourId;
    this.tourStopIdx = 0;
    this.tourOpen = false;
    const objId = this.resolveTourStopObjectId(tour.stops[0], tour.mode);
    this.goTo(objId);
  }
  goTourStop(idx: number) {
    if (!this.activeTourId) return;
    const tour = GUIDED_TOUR_BY_ID[this.activeTourId];
    if (!tour) return;
    const clamped = ((idx % tour.stops.length) + tour.stops.length) % tour.stops.length;
    this.tourStopIdx = clamped;
    const objId = this.resolveTourStopObjectId(tour.stops[clamped], tour.mode);
    this.goTo(objId);
  }
  nextTourStop() {
    this.goTourStop(this.tourStopIdx + 1);
  }
  prevTourStop() {
    this.goTourStop(this.tourStopIdx - 1);
  }
  endTour() {
    this.activeTourId = null;
    this.tourStopIdx = 0;
    this.emit();
  }
  setLiveHorizons(data: LiveHorizonsState) {
    this.liveHorizons = data;
    this.emit();
  }

  /* ---- دوربین ---- */
  limits() {
    const cfg = MODES[this.mode];
    const obj = this.followId ? OBJECT_MAP[this.followId] : null;
    const min = obj ? Math.min(cfg.min, obj.close * 0.4) : cfg.min;
    return { min: Math.log(Math.max(min, 0.9)), max: Math.log(cfg.max) };
  }

  zoomBy(d: number) {
    if (this.flying || this.intro) return;
    const { min, max } = this.limits();
    const next = this.goal.logd + d;
    if (d > 0 && next > max) {
      this.goal.logd = max;
      this.overflow += d;
      const nm = NEXT_MODE[this.mode];
      if (this.overflow > 0.7 && nm) {
        this.overflow = 0;
        this.flyToMode(nm);
      }
      return;
    }
    this.overflow = 0;
    this.goal.logd = Math.max(min, next);
  }

  markInteracted() {
    if (!this.interacted) {
      this.interacted = true;
      this.emit();
    }
  }

  begin() {
    if (!this.intro) return;
    this.intro = false;
    this.goal.logd = Math.log(MODES.earth.dist);
    this.emit();
  }

  home() {
    const cfg = MODES[this.mode];
    this.follow = null;
    this.followId = null;
    this.goal.target.set(...cfg.target);
    this.goal.logd = Math.log(cfg.dist);
    this.emit();
  }

  select(id: string | null) {
    this.selected = id;
    this.emit();
  }

  goTo(id: string) {
    const obj = OBJECT_MAP[id];
    if (!obj) return;
    if (this.intro) this.begin();
    if (obj.layer !== this.mode) {
      this.flyToMode(obj.layer, id);
      return;
    }
    this.selected = id;
    this.followId = id;
    this.follow = (out, ms) => {
      obj.pos(out, ms);
    };
    this.goal.logd = Math.log(obj.close);
    this.emit();
  }

  flyToMode(m: ModeId, goId?: string) {
    if (this.flying) return;
    if (this.intro) this.intro = false;
    if (m === this.mode && !goId) {
      this.home();
      return;
    }
    this.flying = true;
    this.warp = true;
    this.goal.logd = this.cur.logd + 0.9;
    this.emit();

    window.setTimeout(() => {
      const cfg = MODES[m];
      this.mode = m;
      this.follow = null;
      this.followId = null;
      this.selected = null;
      let az = cfg.az;
      let el = cfg.el;
      if (m === "earth") {
        const sd = sunDirection(this.simMs, new THREE.Vector3());
        az = Math.atan2(sd.x, sd.z) + 0.9;
        el = 0.25;
      }
      this.cur.target.set(...cfg.target);
      this.goal.target.copy(this.cur.target);
      this.cur.az = this.goal.az = az;
      this.cur.el = this.goal.el = el;
      this.cur.logd = Math.log(cfg.dist * 5);
      this.goal.logd = Math.log(cfg.dist);
      this.warp = false;
      this.emit();
      if (goId) window.setTimeout(() => this.goTo(goId), 1000);
    }, 650);

    window.setTimeout(() => {
      this.flying = false;
      this.emit();
    }, 1900);
  }
}

export const nav = new Nav();

/* ---- کمک‌هایی برای رویدادهای سه‌بعدی ---- */
export const hover = {
  onPointerOver: () => {
    document.body.style.cursor = "pointer";
  },
  onPointerOut: () => {
    document.body.style.cursor = "";
  },
};

export const pick =
  (id: string) =>
  (e: { delta: number; stopPropagation: () => void }) => {
    if (e.delta > 4) return;
    e.stopPropagation();
    nav.select(id);
  };
