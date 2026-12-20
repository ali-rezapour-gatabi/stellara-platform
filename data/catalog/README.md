# STELLARA 30-Object Scientific Astronomical Catalog

This directory holds the verified initial astronomical catalog for **STELLARA**: **22 real stars** (including the Sun as coordinate origin) and **8 Solar System planets**, plus **5 guided tours**.

No coordinates, masses, radii, images, or orbital paths are fabricated. Unknown values are explicitly stored as `null`, catalog discrepancies are documented inline, and scientific data is separated from display compression and artistic effects.

---

## File Structure

| File | Description |
| --- | --- |
| `stars.json` | 22 stars with `HIP` / `HD` / `HR` IDs, ICRS `RA`/`Dec`, Hipparcos-1 & Hipparcos-2 parallax + uncertainties, proper motion (`mas/yr`), derived ICRS Cartesian `coordinates_3d` (parsecs), photometric B-V temperature estimates, NASA Image Library references (with `image_type` labels), source URLs, and `data_quality` notes/discrepancies. |
| `planets.json` | 8 Solar System planets with NASA NSSDCA physical/orbital parameters and heliocentric ecliptic J2000 state vectors (`position_vector` in AU, `velocity_vector` in AU/day) fetched from NASA/JPL Horizons API v1.2 (reference epoch `2026-12-20T00:00:00Z`). |
| `tours.json` | 5 guided tours (`showcase`, `brightest`, `giants`, `neighbors`, `solar-system`). All tour path lines are explicitly flagged as purely graphical UI guides, not physical travel routes. |
| `/app/api/horizons/route.ts` | Next.js API route (`GET /api/horizons`) that fetches live heliocentric ecliptic J2000 state vectors for all 8 planets from NASA/JPL Horizons (30-minute in-memory cache), falling back transparently to `planets.json` if offline. |
| `/components/landing/catalog.ts` | Typed loaders, proper-motion propagation, ICRS → Three.js coordinate transforms, display scaling helpers, and `RA`/`Dec` formatters. |

---

## Coordinate Systems & Transforms

### 1. Scientific Star Coordinates (`stars.json`)
Stored strictly in **ICRS equatorial Cartesian parsecs**, derived from distance `d` (pc), Right Ascension `α` (RA), and Declination `δ` (Dec):

```
x = d · cos(δ) · cos(α)
y = d · cos(δ) · sin(α)
z = d · sin(δ)
```

### 2. Three.js Display Transform (`catalog.ts → starScenePosition`)
For rendering in Three.js's right-handed **Y-up** scene frame (`+Y` = North Celestial Pole):

```
three_x =  x
three_y =  z
three_z = -y
```

Proper motion (`μ_α*`, `μ_δ` in `mas/yr`) is propagated from the Hipparcos epoch (`J1991.25`) to the active simulation time `simMs`. Distances are monotonically compressed via `displayStarRadius(ly) = 12 + 8.5 · ly^0.44` **only** for visual readability; raw scientific `coordinates_3d` (parsecs) remain untouched.

### 3. Planetary Coordinates (`planets.json` & `/api/horizons`)
NASA/JPL Horizons state vectors are requested in:
- **Center**: `500@10` (Solar System Sun center / heliocentric)
- **Frame**: `Ecliptic J2000`
- **Units**: `AU` (position) and `AU/day` (velocity)

---

## Data Sources & APIs

1. **ESA Gaia Archive TAP** (`https://gea.esac.esa.int/tap-server/tap/sync`)
   - Tables: `public.hipparcos` (HIP-1) and `public.hipparcos_newreduction` (HIP-2).
   - Used for 21 non-Sun stars (RA/Dec, parallax, proper motion, magnitude, B-V, spectral type).
2. **NASA/JPL Horizons API v1.2** (`https://ssd.jpl.nasa.gov/api/horizons.api`)
   - Used for real-time and snapshot heliocentric state vectors (`X, Y, Z, VX, VY, VZ`) of Mercury (`199`) through Neptune (`899`).
3. **NASA NSSDCA Planetary Fact Sheet** (`https://nssdc.gsfc.nasa.gov/planetary/factsheet/`)
   - Used for planetary radii, masses, densities, rotation periods, axial tilts, orbital elements, oblateness, Bond albedo, and atmospheric composition.
4. **NASA Image and Video Library** (`https://images-api.nasa.gov/search`)
   - Used only for verified matches (`Sun / PIA22661`, `Alpha Centauri / GSFC_20171208_Archive_e000214`, `Vega / PIA07217`, `Betelgeuse / PIA16680`). False positives were rejected.
5. **Planetary Surface Textures** (`/public/textures/CREDITS.md`)
   - Real NASA/JPL/ESA mission maps (via Three.js & Solar System Scope, CC BY 4.0 / Public Domain).

---

## Documented Discrepancies & Scientific Honesty

- **Deneb (`HIP 102098`)**: Significant parallax discrepancy between HIP-1 (`1.01 ± 0.57 mas`) and HIP-2 (`2.31 ± 0.32 mas`); flagged `high_uncertainty`.
- **Betelgeuse (`HIP 27989`)**: Parallax uncertainty/difference between HIP-1 (`7.63 ± 1.64 mas`) and HIP-2 (`6.55 ± 0.83 mas`); flagged `high_uncertainty`.
- **Name Clarifications**:
  - `Acrux` (`HIP 60718`, Alpha Crucis) is distinct from `Acrab` (`β Sco`).
  - `Pollux` (`HIP 37826`, Beta Geminorum) is distinct from `Algol` (`β Per / HIP 14576`).
- **Missing Star Radii/Masses**: Stored as `null` for non-Sun stars rather than estimated or invented.
- **Image Labels**: Every star displays an explicit badge (`real_image`, `false_color`, `artist_impression`, or `shader_procedural`).

---

## Scientific Data vs. Artistic/Display Effects

| Scientific Data | Display / Artistic Effects |
| --- | --- |
| ICRS RA/Dec, parallax, proper motion, HIP-1/HIP-2 discrepancies | Compressed display distances (`displayStarRadius`) & scaled star sizes (`displayStarSize`) |
| Exact `coordinates_3d` in parsecs | Dashed golden 3D guided tour lines (UI guides only, not physical paths) |
| NASA NSSDCA planetary parameters & JPL Horizons vectors | Optional compressed planetary radii (toggleable to `trueScale` relative radius) |
| Real NASA/JPL/ESA planetary surface/cloud/night textures | Single-scattering atmospheric glow, subtle bloom, procedural Uranus rings, blackbody star shader |

---

## Running & Refreshing

```bash
# Development server (port 3000)
npm run dev

# Live JPL Horizons endpoint (returns JSON with 8 planets)
curl http://localhost:3000/api/horizons
curl "http://localhost:3000/api/horizons?date=2026-12-20T00:00:00Z"
```
