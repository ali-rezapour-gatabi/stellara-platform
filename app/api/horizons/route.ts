import { NextResponse } from "next/server";
import planetsRaw from "@/data/catalog/planets.json";

type VecResult = {
  pos: [number, number, number];
  vel: [number, number, number];
};

const PLANET_IDS: { id: string; cmd: string }[] = [
  { id: "mercury", cmd: "199" },
  { id: "venus", cmd: "299" },
  { id: "earth", cmd: "399" },
  { id: "mars", cmd: "499" },
  { id: "jupiter", cmd: "599" },
  { id: "saturn", cmd: "699" },
  { id: "uranus", cmd: "799" },
  { id: "neptune", cmd: "899" },
];

function parseHorizonsVector(text: string): VecResult | null {
  const m = text.match(/\$\$SOE([\s\S]*?)\$\$EOE/);
  if (!m) return null;
  const block = m[1];
  const rx = (label: string) => {
    const r = new RegExp(`${label}\\s*=\\s*([+-]?\\d+\\.\\d+E[+-]?\\d+)`);
    const match = block.match(r);
    return match ? Number(match[1]) : null;
  };
  const x = rx("X"), y = rx("Y"), z = rx("Z");
  const vx = rx("VX"), vy = rx("VY"), vz = rx("VZ");
  if (x == null || y == null || z == null || vx == null || vy == null || vz == null) {
    return null;
  }
  return { pos: [x, y, z], vel: [vx, vy, vz] };
}

function getFallbackMap(): Record<string, VecResult> {
  const fallback: Record<string, VecResult> = {};
  for (const p of planetsRaw.planets) {
    if (p.position_vector && p.velocity_vector) {
      fallback[p.id] = {
        pos: [p.position_vector.x, p.position_vector.y, p.position_vector.z],
        vel: [p.velocity_vector.vx, p.velocity_vector.vy, p.velocity_vector.vz],
      };
    }
  }
  return fallback;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let cachedResponse: { ts: number; payload: unknown } | null = null;
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedDate = searchParams.get("date");

  if (!requestedDate && cachedResponse && Date.now() - cachedResponse.ts < CACHE_TTL_MS) {
    return NextResponse.json(cachedResponse.payload);
  }

  const target = requestedDate ? new Date(requestedDate) : new Date();
  if (Number.isNaN(target.getTime())) {
    return NextResponse.json({ error: "Invalid date parameter" }, { status: 400 });
  }

  const startStr = target.toISOString().slice(0, 16).replace("T", " ");
  const stopDate = new Date(target.getTime() + 3600 * 1000);
  const stopStr = stopDate.toISOString().slice(0, 16).replace("T", " ");

  const fetchOne = async (cmd: string): Promise<VecResult | null> => {
    const url =
      `https://ssd.jpl.nasa.gov/api/horizons.api?format=json` +
      `&COMMAND=${encodeURIComponent(`'${cmd}'`)}` +
      `&OBJ_DATA=NO&MAKE_EPHEM=YES&EPHEM_TYPE=VECTORS` +
      `&CENTER=${encodeURIComponent("'500@10'")}` +
      `&REF_PLANE=ECLIPTIC&OUT_UNITS=AU-D` +
      `&START_TIME=${encodeURIComponent(`'${startStr}'`)}` +
      `&STOP_TIME=${encodeURIComponent(`'${stopStr}'`)}` +
      `&STEP_SIZE=1h&VEC_TABLE=2`;
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "StellaraExplorer/1.0" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { result?: string };
      return parseHorizonsVector(json.result || "");
    } catch {
      return null;
    }
  };

  try {
    const vectors: Record<string, VecResult> = {};
    const fallbackPlanets: string[] = [];

    // Fetch in pairs with a short delay to avoid NASA JPL Horizons burst rate limits (503)
    for (let i = 0; i < PLANET_IDS.length; i += 2) {
      const batch = PLANET_IDS.slice(i, i + 2);
      await Promise.all(
        batch.map(async ({ id, cmd }) => {
          let parsed = await fetchOne(cmd);
          if (!parsed) {
            await sleep(250);
            parsed = await fetchOne(cmd);
          }
          if (parsed) vectors[id] = parsed;
        }),
      );
      if (i + 2 < PLANET_IDS.length) await sleep(180);
    }

    const fallback = getFallbackMap();
    for (const { id } of PLANET_IDS) {
      if (!vectors[id] && fallback[id]) {
        vectors[id] = fallback[id];
        fallbackPlanets.push(id);
      }
    }

    const liveCount = PLANET_IDS.length - fallbackPlanets.length;
    const source =
      liveCount === PLANET_IDS.length
        ? "NASA/JPL Horizons API v1.2 (live)"
        : liveCount > 0
          ? `NASA/JPL Horizons API v1.2 (${liveCount}/8 live, ${fallbackPlanets.length} cached)`
          : "STELLARA cached NASA/JPL Horizons snapshot (offline fallback)";

    const payload = {
      source,
      epoch: liveCount > 0 ? target.toISOString() : planetsRaw.generated_at,
      frame: "Ecliptic J2000 (Heliocentric 500@10)",
      units: { position: "AU", velocity: "AU/day" },
      live_count: liveCount,
      fallback_planets: fallbackPlanets,
      vectors,
    };

    if (!requestedDate && liveCount === PLANET_IDS.length) {
      cachedResponse = { ts: Date.now(), payload };
    }
    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({
      source: "STELLARA cached NASA/JPL Horizons snapshot (offline fallback)",
      epoch: planetsRaw.generated_at,
      frame: planetsRaw.coordinate_frame,
      units: { position: "AU", velocity: "AU/day" },
      live_count: 0,
      fallback_planets: PLANET_IDS.map((p) => p.id),
      vectors: getFallbackMap(),
    });
  }
}
