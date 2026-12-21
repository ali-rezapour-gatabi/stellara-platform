import gsap from "gsap";
import * as THREE from "three";
import {
  DEFAULT_STAR_FILTERS,
  GUIDED_TOUR_BY_ID,
  CATALOG_STAR_BY_ID,
  displayStarSize,
  type StarFilterState,
} from "./catalog";
import {
  MODES,
  NEXT_MODE,
  OBJECT_MAP,
  earthToObjectDistance,
  sunDirection,
  type ModeId,
  type SpaceObject,
} from "./data";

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

export type TravelState = {
  targetId: string;
  targetName: string;
  targetLatin: string;
  targetColor: string;
  startedAt: number;
  durationMs: number;
  totalValue: number;
  unit: "س‌ن" | "AU" | "کیلومتر";
  kmTotal: number;
  direction: "away" | "home";
  /** 0..1 locked directly to GSAP camera easing */
  progress: number;
};

function getPortraitScale(): number {
  if (typeof window === "undefined") return 1;
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  if (aspect >= 0.95) return 1;
  return Math.min(1.72, 0.95 / Math.max(aspect, 0.48));
}

function getSafeStarClose(starId: string, obj?: SpaceObject | null): number {
  const star = CATALOG_STAR_BY_ID[starId];
  const sz = star ? displayStarSize(star) : 4.2;
  const base = Math.max(obj?.close ?? 0, sz * 13.8, 42.5);
  return base * getPortraitScale();
}

function getSafeObjectClose(obj: SpaceObject): number {
  if (obj.catalogStarId && obj.layer === "stars") {
    return getSafeStarClose(obj.catalogStarId, obj);
  }
  const base = obj.id === "sun" ? Math.max(obj.close * 1.35, 52) : obj.close * 1.12;
  return base * (getPortraitScale() > 1 ? Math.min(getPortraitScale(), 1.38) : 1);
}

function getStarFlightSec(distanceLy: number): number {
  // Always at least 3.4s; slightly longer for deeper interstellar distances
  return 3.4 + Math.min(0.75, Math.log10(Math.max(distanceLy, 1)) * 0.22);
}

const PLANET_FLIGHT_SEC = 3.3;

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
  travel: TravelState | null = null;
  starFilters: StarFilterState = { ...DEFAULT_STAR_FILTERS };
  private cameraSnapshot: CameraSnapshot | null = null;
  private flyTween: gsap.core.Tween | null = null;
  private detailTimer: number | null = null;
  private modeTimers: number[] = [];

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
    for (const tid of this.modeTimers) {
      window.clearTimeout(tid);
    }
    this.modeTimers = [];
    this.travel = null;
    this.flying = false;
    this.warp = false;
  }

  private startTravel(obj: SpaceObject, durationSec: number): TravelState {
    const dist = earthToObjectDistance(obj.id, this.simMs);
    const state: TravelState = {
      targetId: obj.id,
      targetName: obj.name,
      targetLatin: obj.latin,
      targetColor: obj.color,
      startedAt: performance.now(),
      durationMs: durationSec * 1000,
      totalValue: dist.totalValue,
      unit: dist.unit,
      kmTotal: dist.kmTotal,
      direction: dist.direction,
      progress: 0,
    };
    this.travel = state;
    return state;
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

    const safeClose = getSafeStarClose(starId, obj);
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

    const star = CATALOG_STAR_BY_ID[starId];
    const durationSec = getStarFlightSec(star?.distance_ly ?? 10);
    const travel = this.startTravel(obj, durationSec);

    this.flying = true;
    this.warp = true;
    this.emit();
    const proxy = { az: this.goal.az, el: this.goal.el, logd: this.goal.logd, p: 0 };
    // Pull back slightly at takeoff then glide smoothly down to the safe orbit distance
    this.flyTween = gsap.to(proxy, {
      az: this.goal.az + deltaAz,
      el: targetEl,
      logd: targetLogd,
      p: 1,
      duration: durationSec,
      ease: "power3.inOut",
      onUpdate: () => {
        this.goal.az = proxy.az;
        this.goal.el = proxy.el;
        this.goal.logd = proxy.logd;
        travel.progress = proxy.p;
      },
      onComplete: () => {
        travel.progress = 1;
        this.flyTween = null;
        this.travel = null;
        this.warp = false;
        this.flying = false;
        this.emit();
      },
    });
    // Fade warp veil partway through so user cruises smoothly up to the star
    this.detailTimer = window.setTimeout(() => {
      this.warp = false;
      this.detailTimer = null;
      this.emit();
    }, 1050);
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

    const safeClose = getSafeStarClose(starId, obj);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      this.goal.logd = Math.log(safeClose);
      this.detailStarId = starId;
      this.emit();
      return;
    }

    this.emit();
    const proxy = { logd: this.goal.logd, el: this.goal.el };
    const targetLogd = Math.log(safeClose);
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
    const pScale = getPortraitScale();
    if (obj?.catalogStarId && this.mode === "stars") {
      const star = CATALOG_STAR_BY_ID[obj.catalogStarId];
      const sz = star ? displayStarSize(star) : 4.2;
      // Hard floor matching the user's reference framing (~20% viewport sphere height)
      const safeMin = Math.max(sz * 13.0, 40.0) * pScale;
      const safeMax = Math.max(sz * 28.0, 112.0) * pScale;
      return { min: Math.log(safeMin), max: Math.log(safeMax) };
    }
    const objMin =
      obj?.id === "sun"
        ? Math.max(obj.close * 1.1, 44)
        : obj
          ? obj.close * 0.86
          : 0;
    const min = Math.max(cfg.min, objMin) * (pScale > 1 ? Math.min(pScale, 1.32) : 1);
    return { min: Math.log(Math.max(min, 1.25)), max: Math.log(cfg.max) };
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

    this.cancelTransitions();
    this.selected = id;
    this.followId = id;
    this.follow = (out, ms) => {
      obj.pos(out, ms);
    };

    const safeClose = getSafeObjectClose(obj);
    const targetLogd = Math.log(safeClose);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      this.goal.logd = targetLogd;
      this.emit();
      return;
    }

    const travel = this.startTravel(obj, PLANET_FLIGHT_SEC);
    this.flying = true;
    this.warp = true;
    this.emit();

    const targetEl = obj.id === "saturn" ? 0.34 : 0.2;
    const proxy = { az: this.goal.az, el: this.goal.el, logd: this.goal.logd, p: 0 };
    this.flyTween = gsap.to(proxy, {
      az: this.goal.az + 0.42,
      el: targetEl,
      logd: targetLogd,
      p: 1,
      duration: PLANET_FLIGHT_SEC,
      ease: "power3.inOut",
      onUpdate: () => {
        this.goal.az = proxy.az;
        this.goal.el = proxy.el;
        this.goal.logd = proxy.logd;
        travel.progress = proxy.p;
      },
      onComplete: () => {
        travel.progress = 1;
        this.flyTween = null;
        this.travel = null;
        this.warp = false;
        this.flying = false;
        this.emit();
      },
    });
    this.detailTimer = window.setTimeout(() => {
      this.warp = false;
      this.detailTimer = null;
      this.emit();
    }, 950);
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

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (m === "stars") {
      // Launch straight into a >=3.4s cinematic flight toward Sirius (or requested star)
      const targetObjId = goId && OBJECT_MAP[goId]?.layer === "stars" ? goId : "sirius";
      const targetObj = OBJECT_MAP[targetObjId];
      const starId = targetObj?.catalogStarId ?? "sirius";
      const star = CATALOG_STAR_BY_ID[starId];
      const durationSec = prefersReduced ? 0.1 : getStarFlightSec(star?.distance_ly ?? 8.6);
      const travel = targetObj && !prefersReduced ? this.startTravel(targetObj, durationSec) : null;

      this.flying = true;
      this.warp = !prefersReduced;
      this.goal.logd = this.cur.logd + 0.85;
      this.emit();

      const t1 = window.setTimeout(() => {
        const pos = targetObj
          ? targetObj.pos(new THREE.Vector3(), this.simMs)
          : new THREE.Vector3();
        const closeDist = getSafeStarClose(starId, targetObj);
        const startDist = closeDist * 4.2;
        const preferred = this.getPreferredStarAngles(targetObjId);

        this.mode = "stars";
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
        this.cur.az = preferred.az - 0.35;
        this.goal.az = preferred.az - 0.35;
        this.cur.el = preferred.el + 0.1;
        this.goal.el = preferred.el + 0.1;
        this.cur.logd = Math.log(startDist);
        this.goal.logd = Math.log(startDist);
        this.emit();

        if (prefersReduced) {
          this.cur.logd = this.goal.logd = Math.log(closeDist);
          this.cur.az = this.goal.az = preferred.az;
          this.cur.el = this.goal.el = preferred.el;
          this.flying = false;
          this.warp = false;
          this.travel = null;
          this.emit();
          if (afterArrive) afterArrive();
          return;
        }

        const remainSec = Math.max(2.75, durationSec - 0.62);
        const proxy = {
          az: this.goal.az,
          el: this.goal.el,
          logd: this.goal.logd,
          p: 0.16,
        };
        if (travel) travel.progress = 0.16;

        this.flyTween = gsap.to(proxy, {
          az: preferred.az,
          el: preferred.el,
          logd: Math.log(closeDist),
          p: 1,
          duration: remainSec,
          ease: "power3.inOut",
          onUpdate: () => {
            this.goal.az = proxy.az;
            this.goal.el = proxy.el;
            this.goal.logd = proxy.logd;
            if (travel) travel.progress = proxy.p;
          },
          onComplete: () => {
            if (travel) travel.progress = 1;
            this.flyTween = null;
            this.travel = null;
            this.warp = false;
            this.flying = false;
            this.emit();
            if (afterArrive) afterArrive();
          },
        });

        this.detailTimer = window.setTimeout(() => {
          this.warp = false;
          this.detailTimer = null;
          this.emit();
        }, 560);
      }, 620);
      this.modeTimers.push(t1);
      return;
    }

    // Switching to "earth" or "solar" (with optional goId planet)
    const targetObj = goId ? OBJECT_MAP[goId] : m === "earth" ? OBJECT_MAP["earth-close"] : null;
    const travel =
      targetObj && !prefersReduced ? this.startTravel(targetObj, PLANET_FLIGHT_SEC) : null;

    this.flying = true;
    this.warp = !prefersReduced;
    this.goal.logd = this.cur.logd + 0.9;
    this.emit();

    const t1 = window.setTimeout(() => {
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

      const pScale = getPortraitScale();
      const targetDist =
        m === "solar" && !goId ? cfg.dist * Math.min(pScale, 1.35) : cfg.dist * Math.min(pScale, 1.3);

      this.cur.target.set(...cfg.target);
      this.goal.target.copy(this.cur.target);
      this.cur.az = this.goal.az = az;
      this.cur.el = this.goal.el = el;
      this.cur.logd = Math.log(targetDist * 4.5);
      this.goal.logd = Math.log(targetDist);
      this.warp = false;
      this.emit();

      if (goId && targetObj) {
        if (prefersReduced) {
          this.selected = goId;
          this.followId = goId;
          this.follow = (out, ms) => targetObj.pos(out, ms);
          this.goal.logd = Math.log(getSafeObjectClose(targetObj));
          this.flying = false;
          this.travel = null;
          this.emit();
          if (afterArrive) afterArrive();
          return;
        }

        const t2 = window.setTimeout(() => {
          this.selected = goId;
          this.followId = goId;
          this.follow = (out, ms) => targetObj.pos(out, ms);
          const safeClose = getSafeObjectClose(targetObj);
          const proxy = {
            az: this.goal.az,
            el: this.goal.el,
            logd: this.goal.logd,
            p: 0.2,
          };
          if (travel) travel.progress = 0.2;
          this.flyTween = gsap.to(proxy, {
            az: this.goal.az + 0.38,
            el: goId === "saturn" ? 0.34 : 0.2,
            logd: Math.log(safeClose),
            p: 1,
            duration: Math.max(2.68, PLANET_FLIGHT_SEC - 0.62),
            ease: "power3.inOut",
            onUpdate: () => {
              this.goal.az = proxy.az;
              this.goal.el = proxy.el;
              this.goal.logd = proxy.logd;
              if (travel) travel.progress = proxy.p;
            },
            onComplete: () => {
              if (travel) travel.progress = 1;
              this.flyTween = null;
              this.travel = null;
              this.flying = false;
              this.emit();
              if (afterArrive) afterArrive();
            },
          });
        }, 120);
        this.modeTimers.push(t2);
        return;
      }

      const tEnd = window.setTimeout(() => {
        this.flying = false;
        this.travel = null;
        this.emit();
        if (afterArrive) afterArrive();
      }, 1100);
      this.modeTimers.push(tEnd);
    }, 620);
    this.modeTimers.push(t1);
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
