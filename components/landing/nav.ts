import gsap from "gsap";
import * as THREE from "three";
import {
  DEFAULT_STAR_FILTERS,
  GUIDED_TOUR_BY_ID,
  CATALOG_STAR_BY_ID,
  displayStarSize,
  type StarFilterState,
} from "./catalog";
import { MODES, NEXT_MODE, OBJECT_MAP, sunDirection, type ModeId } from "./data";

export const SPEEDS = [
  { id: "live", label: "زنده", v: 1 },
  { id: "hour", label: "ساعت/ثانیه", v: 3600 },
  { id: "day", label: "روز/ثانیه", v: 86400 },
  { id: "month", label: "ماه/ثانیه", v: 2592000 },
];

type FollowFn = (out: THREE.Vector3, ms: number) => void;

type CameraSnapshot = {
  mode: ModeId;
  az: number;
  el: number;
  logd: number;
  target: [number, number, number];
  followId: string | null;
};

export type LiveHorizonsState = {
  epoch: string;
  source: string;
  vectors: Record<string, { pos: [number, number, number]; vel: [number, number, number] }>;
};

export type HoverStarState = {
  starId: string;
  x: number;
  y: number;
} | null;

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
  filtersOpen = false;
  activeTourId: string | null = null;
  tourStopIdx = 0;
  liveHorizons: LiveHorizonsState | null = null;
  simMs = Date.now();
  introShift = 0;

  focusStarId: string | null = null;
  detailStarId: string | null = null;
  detailScrollTo: "gift" | null = null;
  hoverStar: HoverStarState = null;
  starFilters: StarFilterState = { ...DEFAULT_STAR_FILTERS };
  private cameraSnapshot: CameraSnapshot | null = null;
  private flyTween: gsap.core.Tween | null = null;
  private detailTimer: number | null = null;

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
    if (this.tourOpen) this.filtersOpen = false;
    this.emit();
  }
  toggleFilters(open?: boolean) {
    this.filtersOpen = open ?? !this.filtersOpen;
    if (this.filtersOpen) this.tourOpen = false;
    this.emit();
  }
  setStarFilters(patch: Partial<StarFilterState>) {
    this.starFilters = { ...this.starFilters, ...patch };
    this.emit();
  }
  resetStarFilters() {
    this.starFilters = { ...DEFAULT_STAR_FILTERS };
    this.emit();
  }
  setHoverStar(state: HoverStarState) {
    if (
      this.hoverStar?.starId === state?.starId &&
      this.hoverStar?.x === state?.x &&
      this.hoverStar?.y === state?.y
    ) {
      return;
    }
    this.hoverStar = state;
    this.emit();
  }

  resolveTourStopObjectId(stopId: string, tourMode: "mixed" | "stars"): string {
    if (stopId === "sun" && (tourMode === "stars" || tourMode === "mixed")) return "sol";
    return OBJECT_MAP[stopId] ? stopId : stopId === "sun" ? "sol" : stopId;
  }
  startTour(tourId: string) {
    const tour = GUIDED_TOUR_BY_ID[tourId];
    if (!tour || tour.stops.length === 0) return;
    this.activeTourId = tourId;
    this.tourStopIdx = 0;
    this.tourOpen = false;
    this.detailStarId = null;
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

  private cancelTransitions() {
    if (this.flyTween) {
      this.flyTween.kill();
      this.flyTween = null;
    }
    if (this.detailTimer != null) {
      window.clearTimeout(this.detailTimer);
      this.detailTimer = null;
    }
    this.flying = false;
    this.warp = false;
  }

  private saveCameraSnapshotIfNeeded() {
    if (!this.focusStarId && !this.detailStarId && this.mode === "stars") {
      this.cameraSnapshot = {
        mode: this.mode,
        az: this.goal.az,
        el: this.goal.el,
        logd: this.goal.logd,
        target: [this.goal.target.x, this.goal.target.y, this.goal.target.z],
        followId: this.followId,
      };
    }
  }

  private getPreferredStarAngles(objId: string): { az: number; el: number } {
    const obj = OBJECT_MAP[objId];
    if (!obj) return { az: this.goal.az, el: 0.14 };
    const pos = obj.pos(new THREE.Vector3(), this.simMs);
    const radialAz = pos.lengthSq() > 0.01 ? Math.atan2(pos.x, pos.z) : 0.65;
    // Slight oblique offset so the star frames with rich depth against distant field
    return { az: radialAz + 0.55, el: 0.14 };
  }

  flyToStar(starId: string) {
    const objId = starId === "sun" ? "sol" : starId;
    const obj = OBJECT_MAP[objId];
    if (!obj) return;

    this.cancelTransitions();
    this.hoverStar = null;
    this.filtersOpen = false;
    this.tourOpen = false;
    this.detailStarId = null;
    this.detailScrollTo = null;
    if (this.intro) this.intro = false;

    this.saveCameraSnapshotIfNeeded();

    if (obj.layer !== this.mode) {
      this.flyToMode(obj.layer, objId, () => {
        this.focusStarId = starId;
        this.selected = objId;
        this.emit();
      });
      return;
    }

    this.focusStarId = starId;
    this.selected = objId;
    this.followId = objId;
    this.follow = (out, ms) => {
      obj.pos(out, ms);
    };

    const star = CATALOG_STAR_BY_ID[starId];
    const safeClose = star ? Math.max(obj.close, displayStarSize(star) * 4.1, 12.0) : obj.close;
    const targetLogd = Math.log(safeClose);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      this.goal.logd = targetLogd;
      this.goal.el = 0.14;
      this.emit();
      return;
    }

    const { az: targetAz, el: targetEl } = this.getPreferredStarAngles(objId);
    // Keep shortest angular wrap around 2π
    let deltaAz = targetAz - this.goal.az;
    while (deltaAz > Math.PI) deltaAz -= Math.PI * 2;
    while (deltaAz < -Math.PI) deltaAz += Math.PI * 2;

    this.flying = true;
    this.warp = true;
    this.emit();
    const proxy = { az: this.goal.az, el: this.goal.el, logd: this.goal.logd };
    this.flyTween = gsap.to(proxy, {
      az: this.goal.az + deltaAz,
      el: targetEl,
      logd: targetLogd,
      duration: 1.55,
      ease: "power3.inOut",
      onUpdate: () => {
        this.goal.az = proxy.az;
        this.goal.el = proxy.el;
        this.goal.logd = proxy.logd;
      },
      onComplete: () => {
        this.flyTween = null;
        this.warp = false;
        this.flying = false;
        this.emit();
      },
    });
    // Fade warp veil slightly before arrival so user watches the spaceship brake smoothly up to the star
    this.detailTimer = window.setTimeout(() => {
      this.warp = false;
      this.detailTimer = null;
      this.emit();
    }, 520);
  }

  exitStarFocus() {
    this.flyToMode("galaxy");
  }

  openStarDetail(starId: string, opts?: { skipFly?: boolean; scrollTo?: "gift" | null }) {
    const objId = starId === "sun" ? "sol" : starId;
    const obj = OBJECT_MAP[objId];
    if (!obj) return;

    this.cancelTransitions();
    this.hoverStar = null;
    this.filtersOpen = false;
    this.tourOpen = false;
    if (this.intro) this.intro = false;

    this.saveCameraSnapshotIfNeeded();

    if (obj.layer !== this.mode) {
      this.flyToMode(obj.layer, objId, () => {
        this.focusStarId = starId;
        this.detailStarId = starId;
        this.detailScrollTo = opts?.scrollTo ?? null;
        this.emit();
      });
      return;
    }

    this.focusStarId = starId;
    this.selected = objId;
    this.followId = objId;
    this.follow = (out, ms) => {
      obj.pos(out, ms);
    };
    this.detailScrollTo = opts?.scrollTo ?? null;

    if (opts?.skipFly) {
      this.detailStarId = starId;
      this.emit();
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      this.goal.logd = Math.log(obj.close);
      this.detailStarId = starId;
      this.emit();
      return;
    }

    this.emit();
    const proxy = { logd: this.goal.logd, el: this.goal.el };
    const targetLogd = Math.log(obj.close);
    this.flyTween = gsap.to(proxy, {
      logd: targetLogd,
      el: THREE.MathUtils.clamp(this.goal.el, -0.35, 0.55),
      duration: 0.72,
      ease: "power3.inOut",
      onUpdate: () => {
        this.goal.logd = proxy.logd;
        this.goal.el = proxy.el;
      },
      onComplete: () => {
        this.flyTween = null;
      },
    });
    this.detailTimer = window.setTimeout(() => {
      this.detailStarId = starId;
      this.detailTimer = null;
      this.emit();
    }, 340);
  }

  closeStarDetail(restoreCamera = true) {
    this.cancelTransitions();
    this.detailStarId = null;
    this.detailScrollTo = null;
    // If user is currently orbiting a focused star in 3D, return straight to the live orbit
    if (this.focusStarId && this.mode === "stars") {
      this.emit();
      return;
    }
    if (restoreCamera && this.cameraSnapshot && this.cameraSnapshot.mode === this.mode) {
      const snap = this.cameraSnapshot;
      this.cameraSnapshot = null;
      this.follow =
        snap.followId && OBJECT_MAP[snap.followId]
          ? (out, ms) => {
              OBJECT_MAP[snap.followId!].pos(out, ms);
            }
          : null;
      this.followId = snap.followId;
      const proxy = {
        az: this.goal.az,
        el: this.goal.el,
        logd: this.goal.logd,
        tx: this.goal.target.x,
        ty: this.goal.target.y,
        tz: this.goal.target.z,
      };
      this.flyTween = gsap.to(proxy, {
        az: snap.az,
        el: snap.el,
        logd: snap.logd,
        tx: snap.target[0],
        ty: snap.target[1],
        tz: snap.target[2],
        duration: 0.85,
        ease: "power3.out",
        onUpdate: () => {
          this.goal.az = proxy.az;
          this.goal.el = proxy.el;
          this.goal.logd = proxy.logd;
          this.goal.target.set(proxy.tx, proxy.ty, proxy.tz);
        },
        onComplete: () => {
          this.flyTween = null;
        },
      });
    } else if (restoreCamera) {
      this.home();
    }
    this.emit();
  }

  focusStarOnMap(starId: string) {
    this.cancelTransitions();
    this.detailStarId = null;
    this.detailScrollTo = null;
    this.flyToStar(starId);
  }

  limits() {
    const cfg = MODES[this.mode];
    const obj = this.followId ? OBJECT_MAP[this.followId] : null;
    if (obj?.catalogStarId && this.mode === "stars") {
      const star = CATALOG_STAR_BY_ID[obj.catalogStarId];
      const sz = star ? displayStarSize(star) : 4.2;
      const safeMin = Math.max(sz * 2.35, 6.4);
      const safeMax = Math.max(sz * 9.5, 44);
      return { min: Math.log(safeMin), max: Math.log(safeMax) };
    }
    const min = obj ? Math.min(cfg.min, obj.close * 0.4) : cfg.min;
    return { min: Math.log(Math.max(min, 0.9)), max: Math.log(cfg.max) };
  }

  zoomBy(d: number) {
    if (this.flying || this.intro || this.detailStarId) return;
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
    if (this.mode === "stars") {
      this.flyToStar(this.focusStarId ?? "sirius");
      return;
    }
    const cfg = MODES[this.mode];
    this.cancelTransitions();
    this.focusStarId = null;
    this.detailStarId = null;
    this.detailScrollTo = null;
    this.cameraSnapshot = null;
    this.selected = null;
    this.follow = null;
    this.followId = null;
    this.goal.target.set(...cfg.target);
    this.goal.logd = Math.log(cfg.dist);
    this.emit();
  }

  select(id: string | null) {
    if (id && this.intro) this.begin();
    if (id) {
      const obj = OBJECT_MAP[id];
      if (obj?.catalogStarId && obj.layer === "stars") {
        this.flyToStar(obj.catalogStarId);
        return;
      }
    }
    this.selected = id;
    this.emit();
  }

  goTo(id: string) {
    const obj = OBJECT_MAP[id];
    if (!obj) return;
    if (this.intro) this.begin();
    if (obj.layer === "stars" && obj.catalogStarId) {
      this.flyToStar(obj.catalogStarId);
      return;
    }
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

  flyToMode(m: ModeId, goId?: string, afterArrive?: () => void) {
    if (this.flying) return;
    this.cancelTransitions();
    this.focusStarId = null;
    this.detailStarId = null;
    this.detailScrollTo = null;
    this.cameraSnapshot = null;
    this.hoverStar = null;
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

      if (m === "stars") {
        // Never dump user into a flat all-stars map; land straight in 360° orbit around Sirius (or requested star)
        const targetObjId = goId && OBJECT_MAP[goId]?.layer === "stars" ? goId : "sirius";
        const targetObj = OBJECT_MAP[targetObjId];
        const starId = targetObj?.catalogStarId ?? "sirius";
        const star = CATALOG_STAR_BY_ID[starId];
        const pos = targetObj
          ? targetObj.pos(new THREE.Vector3(), this.simMs)
          : new THREE.Vector3();
        const closeDist = targetObj
          ? Math.max(targetObj.close, star ? displayStarSize(star) * 4.1 : 17.5, 12.0)
          : cfg.dist;
        const preferred = this.getPreferredStarAngles(targetObjId);

        this.focusStarId = starId;
        this.selected = targetObjId;
        this.followId = targetObjId;
        this.follow = targetObj
          ? (out, ms) => {
              targetObj.pos(out, ms);
            }
          : null;
        this.cur.target.copy(pos);
        this.goal.target.copy(pos);
        this.cur.az = this.goal.az = preferred.az;
        this.cur.el = this.goal.el = preferred.el;
        this.cur.logd = Math.log(closeDist * 2.8);
        this.goal.logd = Math.log(closeDist);
        this.warp = false;
        this.emit();
        if (afterArrive) window.setTimeout(afterArrive, 520);
        return;
      }

      this.cur.target.set(...cfg.target);
      this.goal.target.copy(this.cur.target);
      this.cur.az = this.goal.az = az;
      this.cur.el = this.goal.el = el;
      this.cur.logd = Math.log(cfg.dist * 5);
      this.goal.logd = Math.log(cfg.dist);
      this.warp = false;
      this.emit();
      if (goId) {
        window.setTimeout(() => {
          this.goTo(goId);
          if (afterArrive) window.setTimeout(afterArrive, 520);
        }, 760);
      }
    }, 620);

    window.setTimeout(() => {
      this.flying = false;
      this.emit();
    }, 1700);
  }
}

export const nav = new Nav();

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
