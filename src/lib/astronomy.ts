import {
  Body,
  Equator,
  Horizon,
  HorizonFromVector,
  Illumination,
  MakeTime,
  MoonPhase,
  Observer,
  RotateVector,
  Rotation_EQJ_HOR,
  Vector,
} from 'astronomy-engine';
import type { MemoryItem, SkySettings } from '../config/constellation.config';

/** Compact tuple stored in `/data/bright-stars.json` (sorted brightest first). */
export type RawStarTuple = [
  raHours: number,
  decDeg: number,
  mag: number,
  bv: number,
  name?: string,
  constellation?: string,
];

export interface StarCatalogData {
  source: string;
  epoch: string;
  magLimit: number;
  fields: string[];
  stars: RawStarTuple[];
}

export interface ConstellationLineData {
  id: string;
  lines: Array<Array<[raHours: number, decDeg: number]>>;
}

export interface ProjectedStar {
  /** Normalized SVG coordinates on the 0–1000 sky chart (center 500, 500, horizon radius 440). */
  x: number;
  y: number;
  /** Stereographic disk coords in [-1, 1]. */
  nx: number;
  ny: number;
  altitudeDeg: number;
  azimuthDeg: number;
  mag: number;
  bv: number;
  color: string;
  radius: number;
  name?: string;
  constellation?: string;
}

export interface ProjectedBody {
  id: string;
  name: string;
  x: number;
  y: number;
  altitudeDeg: number;
  azimuthDeg: number;
  mag: number;
  color: string;
  isMoon?: boolean;
  /** 0..360 Moon phase angle (0=new, 90=first quarter, 180=full, 270=last quarter). */
  phaseDeg?: number;
  illuminationFraction?: number;
}

export interface ProjectedLineSegment {
  id: string;
  points: Array<{ x: number; y: number }>;
}

export interface MemoryStarAssignment {
  memoryIndex: number;
  memoryId: string;
  x: number;
  y: number;
  starName: string;
  constellation?: string;
  mag: number;
  altitudeDeg: number;
  azimuthDeg: number;
  /** True when the configured `starName` was below the horizon or not found and we fell back. */
  usedFallbackStar: boolean;
  requestedStarName?: string;
}

export interface ComputedSkyChart {
  stars: ProjectedStar[];
  constellationSegments: ProjectedLineSegment[];
  bodies: ProjectedBody[];
  memoryStars: MemoryStarAssignment[];
  utcDate: Date;
  captionText: string;
  timeNote: string;
  visibleStarCount: number;
  /** Friendly warnings (e.g. if a requested star was below the horizon). */
  warnings: string[];
}

export const SKY_CENTER = 500;
export const SKY_HORIZON_RADIUS = 436;

const DEG_TO_RAD = Math.PI / 180;
const HOUR_TO_RAD = Math.PI / 12;

/**
 * ──────────────────────────────────────────────────────────────────────────────
 * Offline Local Time → UTC Conversion
 * ──────────────────────────────────────────────────────────────────────────────
 * All astronomy calculations run 100% offline in the browser with no API keys
 * or geocoding services. How local time is resolved depends on `sky.time` and
 * `sky.timeZone`:
 *
 *   1. `sky.time` omitted → Defaults to 21:00 (9:00 PM) LOCAL MEAN SOLAR TIME
 *      at `sky.longitude`.
 *      Formula: `solarOffsetHours = longitude / 15` (east +, west −).
 *               `utcMs = Date.UTC(y, m - 1, d, 21, 0, 0) - solarOffsetHours * 3_600_000`.
 *      (Local mean solar time differs from political civil clock time by the
 *      longitude offset from the country's standard meridian plus the ±16 min
 *      equation of time—no external timezone lookup database needed.)
 *
 *   2. `sky.time` provided WITH `sky.timeZone` (e.g. "Europe/Rome") → Uses the
 *      browser's built-in `Intl.DateTimeFormat` IANA time zone database to
 *      solve the exact DST-aware UTC instant for that wall-clock date and time
 *      in two refinement passes (handling DST transitions cleanly).
 *
 *   3. `sky.time` provided WITHOUT `sky.timeZone` → Treats the clock time as
 *      longitude-based local mean solar time (`longitude / 15` hours from UTC)
 *      so it stays completely offline even when no IANA zone is supplied.
 * ──────────────────────────────────────────────────────────────────────────────
 */
function parseIsoDate(dateStr: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid sky date "${dateStr}". Expected YYYY-MM-DD.`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function parseClockTime(timeStr: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) {
    throw new Error(`Invalid sky time "${timeStr}". Expected 24-hour HH:MM.`);
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error(`Sky time "${timeStr}" is out of range (00:00–23:59).`);
  }
  return { hour, minute };
}

/**
 * Compute the UTC offset (in milliseconds, east positive) of `timeZone` at a
 * given candidate UTC instant `utcMs`, using only built-in `Intl.DateTimeFormat`.
 */
function getTimeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(new Date(utcMs));
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  const asUtcMs = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    map.hour === 24 ? 0 : map.hour,
    map.minute,
    map.second
  );
  return asUtcMs - utcMs;
}

export function resolveSkyInstant(sky: SkySettings): {
  utcDate: Date;
  formattedDate: string;
  formattedTime: string;
  timeNote: string;
} {
  const { year, month, day } = parseIsoDate(sky.date);
  const usingDefaultSolar = !sky.time || sky.time.trim() === '';
  const { hour, minute } = usingDefaultSolar
    ? { hour: 21, minute: 0 }
    : parseClockTime(sky.time!);

  const naiveUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  let utcMs: number;
  let timeNote: string;

  if (!usingDefaultSolar && sky.timeZone) {
    // Two-pass solver: first estimate offset at naiveUtcMs, then refine at the shifted instant
    // so DST boundaries resolve cleanly.
    try {
      const offsetPass1 = getTimeZoneOffsetMs(naiveUtcMs, sky.timeZone);
      const guessMs = naiveUtcMs - offsetPass1;
      const offsetPass2 = getTimeZoneOffsetMs(guessMs, sky.timeZone);
      utcMs = naiveUtcMs - offsetPass2;
      timeNote = `Local time (${sky.timeZone})`;
    } catch {
      const solarOffsetMs = (sky.longitude / 15) * 3_600_000;
      utcMs = naiveUtcMs - solarOffsetMs;
      timeNote = 'Local mean solar time (invalid timeZone fallback)';
    }
  } else {
    const solarOffsetMs = (sky.longitude / 15) * 3_600_000;
    utcMs = naiveUtcMs - solarOffsetMs;
    timeNote = usingDefaultSolar
      ? '9:00 PM local solar time'
      : 'Local mean solar time';
  }

  // Format date & time purely from the wall-clock values the sender configured
  // (never shifted into the viewer's own browser time zone!).
  const displayDateUtc = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const formattedDate = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(displayDateUtc);

  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const period = hour < 12 ? 'AM' : 'PM';
  const paddedMin = String(minute).padStart(2, '0');
  const formattedTime = usingDefaultSolar
    ? '9:00 PM local solar time'
    : `${hour12}:${paddedMin} ${period}`;

  return {
    utcDate: new Date(utcMs),
    formattedDate,
    formattedTime,
    timeNote,
  };
}

/**
 * Map Hipparcos B-V color index gently onto a warm, poetic star tint so blue
 * giants stay softly cool ivory-blue and K/M stars glow warm honey-amber.
 */
function bvToStarColor(bv: number): string {
  if (bv < 0.0) return '#dce7ff';
  if (bv < 0.35) return '#eef2ff';
  if (bv < 0.65) return '#fff8eb';
  if (bv < 1.05) return '#ffe8c2';
  return '#ffd2a1';
}

/**
 * Stereographic zenith projection of horizontal coordinates (alt >= 0°).
 * Looking UP at the sky dome: North is at top (y-), East at left (x-),
 * West at right (x+), South at bottom (y+).
 *   r = tan((90° - alt) / 2)   →   0 at zenith, 1.0 at the horizon.
 */
function projectStereographic(altitudeDeg: number, azimuthDeg: number): {
  x: number;
  y: number;
  nx: number;
  ny: number;
} {
  const zenithDistRad = ((90 - altitudeDeg) * DEG_TO_RAD) / 2;
  const r = Math.tan(zenithDistRad);
  const azRad = azimuthDeg * DEG_TO_RAD;
  const nx = -r * Math.sin(azRad);
  const ny = -r * Math.cos(azRad);
  return {
    nx,
    ny,
    x: SKY_CENTER + nx * SKY_HORIZON_RADIUS,
    y: SKY_CENTER + ny * SKY_HORIZON_RADIUS,
  };
}

function j2000ToUnitVector(raHours: number, decDeg: number): Vector {
  const raRad = raHours * HOUR_TO_RAD;
  const decRad = decDeg * DEG_TO_RAD;
  const cosDec = Math.cos(decRad);
  return new Vector(cosDec * Math.cos(raRad), cosDec * Math.sin(raRad), Math.sin(decRad), MakeTime(0));
}

function magToRadius(mag: number): number {
  const clamped = Math.max(-1.5, Math.min(6.0, mag));
  // Smooth exponential-feeling dot scale that keeps faint stars delicate
  // while Vega/Sirius/Capella feel unmistakably luminous.
  return Number((0.68 + Math.pow((6.0 - clamped) / 7.5, 1.9) * 3.1).toFixed(2));
}

// Module-level in-memory caches so toggling replay/views never re-fetches JSON.
const catalogCache = new Map<string, StarCatalogData>();
const linesCache = new Map<string, ConstellationLineData[]>();

export async function loadStarCatalog(url: string): Promise<StarCatalogData> {
  const cached = catalogCache.get(url);
  if (cached) return cached;

  const response = await fetch(url);
  if (!response.ok) {
    console.error(`[Our Constellation] Failed to load star catalog asset: ${url} (HTTP ${response.status})`);
    throw new Error(`Could not load the star catalog (${url}).`);
  }
  const data = (await response.json()) as StarCatalogData;
  catalogCache.set(url, data);
  return data;
}

export async function loadConstellationLines(url: string): Promise<ConstellationLineData[]> {
  const cached = linesCache.get(url);
  if (cached) return cached;

  const response = await fetch(url);
  if (!response.ok) {
    console.error(`[Our Constellation] Failed to load constellation lines asset: ${url} (HTTP ${response.status})`);
    throw new Error(`Could not load the constellation lines (${url}).`);
  }
  const data = (await response.json()) as ConstellationLineData[];
  linesCache.set(url, data);
  return data;
}

const PLANETS: Array<{ body: Body; label: string; color: string }> = [
  { body: Body.Venus, label: 'Venus', color: '#fff3d6' },
  { body: Body.Jupiter, label: 'Jupiter', color: '#f7e5c6' },
  { body: Body.Mars, label: 'Mars', color: '#f0b28a' },
  { body: Body.Saturn, label: 'Saturn', color: '#ead8b1' },
  { body: Body.Mercury, label: 'Mercury', color: '#dcd6cc' },
];

/**
 * Compute the complete offline stereographic sky chart for a given observer
 * time/place, attaching memories to requested or brightest separated stars.
 */
export function computeSkyChart(
  sky: SkySettings,
  memories: MemoryItem[],
  catalog: StarCatalogData,
  constellationLines: ConstellationLineData[] = []
): ComputedSkyChart {
  const { utcDate, formattedDate, formattedTime, timeNote } = resolveSkyInstant(sky);
  const astroTime = MakeTime(utcDate);
  const observer = new Observer(sky.latitude, sky.longitude, 0);
  const magLimit = sky.magLimit ?? 5.8;

  // Single 3×3 matrix rotating J2000 equatorial unit vectors straight into the
  // observer's horizontal frame (includes precession, nutation, sidereal time).
  const rotEqjToHor = Rotation_EQJ_HOR(astroTime, observer);

  const visibleStars: ProjectedStar[] = [];

  for (let i = 0; i < catalog.stars.length; i += 1) {
    const [raHours, decDeg, mag, bv, name, constellation] = catalog.stars[i];
    if (mag > magLimit) continue;

    const eqjVec = j2000ToUnitVector(raHours, decDeg);
    const horVec = RotateVector(rotEqjToHor, eqjVec);
    const hor = HorizonFromVector(horVec, 'normal');

    if (hor.lat < 0) continue; // Strictly above the horizon

    const projected = projectStereographic(hor.lat, hor.lon);
    visibleStars.push({
      x: projected.x,
      y: projected.y,
      nx: projected.nx,
      ny: projected.ny,
      altitudeDeg: hor.lat,
      azimuthDeg: hor.lon,
      mag,
      bv,
      color: bvToStarColor(bv),
      radius: magToRadius(mag),
      name,
      constellation,
    });
  }

  // Project faint real constellation reference lines (clipped to above-horizon points).
  const constellationSegments: ProjectedLineSegment[] = [];
  if (sky.showConstellationLines !== false && constellationLines.length > 0) {
    for (const con of constellationLines) {
      con.lines.forEach((polyline, polyIdx) => {
        let currentRun: Array<{ x: number; y: number }> = [];
        for (let k = 0; k < polyline.length; k += 1) {
          const [raH, decD] = polyline[k];
          const hor = HorizonFromVector(
            RotateVector(rotEqjToHor, j2000ToUnitVector(raH, decD)),
            'normal'
          );
          if (hor.lat >= 0) {
            const pt = projectStereographic(hor.lat, hor.lon);
            currentRun.push({ x: pt.x, y: pt.y });
          } else {
            if (currentRun.length >= 2) {
              constellationSegments.push({ id: `${con.id}-${polyIdx}-${k}`, points: currentRun });
            }
            currentRun = [];
          }
        }
        if (currentRun.length >= 2) {
          constellationSegments.push({ id: `${con.id}-${polyIdx}-end`, points: currentRun });
        }
      });
    }
  }

  // Optional Moon & naked-eye planets above the horizon.
  const bodies: ProjectedBody[] = [];
  if (sky.showPlanetsAndMoon !== false) {
    const moonEq = Equator(Body.Moon, astroTime, observer, true, true);
    const moonHor = Horizon(astroTime, observer, moonEq.ra, moonEq.dec, 'normal');
    if (moonHor.altitude >= 0) {
      const pt = projectStereographic(moonHor.altitude, moonHor.azimuth);
      const moonIllum = Illumination(Body.Moon, astroTime);
      bodies.push({
        id: 'Moon',
        name: 'Moon',
        x: pt.x,
        y: pt.y,
        altitudeDeg: moonHor.altitude,
        azimuthDeg: moonHor.azimuth,
        mag: moonIllum.mag,
        color: '#f8eed8',
        isMoon: true,
        phaseDeg: MoonPhase(astroTime),
        illuminationFraction: moonIllum.phase_fraction,
      });
    }

    for (const planet of PLANETS) {
      const eq = Equator(planet.body, astroTime, observer, true, true);
      const hor = Horizon(astroTime, observer, eq.ra, eq.dec, 'normal');
      if (hor.altitude >= 0) {
        const pt = projectStereographic(hor.altitude, hor.azimuth);
        const illum = Illumination(planet.body, astroTime);
        bodies.push({
          id: planet.label,
          name: planet.label,
          x: pt.x,
          y: pt.y,
          altitudeDeg: hor.altitude,
          azimuthDeg: hor.azimuth,
          mag: illum.mag,
          color: planet.color,
        });
      }
    }
  }

  // Attach memories to requested star names first (if visible), then fill
  // remaining memories with the brightest well-separated visible stars so
  // mobile touch targets stay comfortably spaced.
  const warnings: string[] = [];
  const usedStarIndices = new Set<number>();
  const pickedPositions: Array<{ x: number; y: number }> = [];
  const assignments: Array<MemoryStarAssignment | null> = Array(memories.length).fill(null);

  const findStarByName = (target: string): number => {
    const normalized = target.trim().toLowerCase();
    return visibleStars.findIndex(
      (s, idx) => !usedStarIndices.has(idx) && s.name?.toLowerCase() === normalized
    );
  };

  // Pass 1: honor explicit `starName` overrides.
  memories.forEach((memory, index) => {
    if (!memory.starName) return;
    const matchIdx = findStarByName(memory.starName);
    if (matchIdx >= 0) {
      const star = visibleStars[matchIdx];
      usedStarIndices.add(matchIdx);
      pickedPositions.push({ x: star.x, y: star.y });
      assignments[index] = {
        memoryIndex: index,
        memoryId: memory.id,
        x: star.x,
        y: star.y,
        starName: star.name ?? memory.starName,
        constellation: star.constellation,
        mag: star.mag,
        altitudeDeg: star.altitudeDeg,
        azimuthDeg: star.azimuthDeg,
        usedFallbackStar: false,
      };
    } else {
      warnings.push(
        `"${memory.starName}" was below the horizon over ${sky.placeLabel} at that moment, so another bright visible star was chosen.`
      );
      console.info(
        `[Our Constellation] Requested star "${memory.starName}" is not visible above the horizon for ${sky.placeLabel} on ${sky.date} ${sky.time ?? '21:00 solar'}.`
      );
    }
  });

  // Pass 2: assign brightest unassigned visible stars with generous touch separation.
  // Try strict separation first (125 units ≈ 43px+ even on a 344px chart), relaxing if needed.
  const minDistances = [132, 96, 60, 0];

  const pickBrightestAvailable = (preferredNamed: boolean): number => {
    for (const minDist of minDistances) {
      for (let i = 0; i < visibleStars.length; i += 1) {
        if (usedStarIndices.has(i)) continue;
        const candidate = visibleStars[i];
        if (preferredNamed && !candidate.name) continue;
        if (candidate.altitudeDeg < 5 && minDist > 60) continue; // Keep clear of horizon rim ticks
        const farEnough = pickedPositions.every(
          (p) => Math.hypot(p.x - candidate.x, p.y - candidate.y) >= minDist
        );
        if (farEnough) return i;
      }
    }
    return -1;
  };

  memories.forEach((memory, index) => {
    if (assignments[index]) return;
    let pickIdx = pickBrightestAvailable(true);
    if (pickIdx < 0) pickIdx = pickBrightestAvailable(false);
    if (pickIdx < 0) {
      // Extreme edge case (empty catalog) — place gracefully near center.
      assignments[index] = {
        memoryIndex: index,
        memoryId: memory.id,
        x: SKY_CENTER,
        y: SKY_CENTER,
        starName: memory.starName ?? `Star ${index + 1}`,
        mag: 2.0,
        altitudeDeg: 90,
        azimuthDeg: 0,
        usedFallbackStar: Boolean(memory.starName),
        requestedStarName: memory.starName,
      };
      return;
    }

    const star = visibleStars[pickIdx];
    usedStarIndices.add(pickIdx);
    pickedPositions.push({ x: star.x, y: star.y });
    assignments[index] = {
      memoryIndex: index,
      memoryId: memory.id,
      x: star.x,
      y: star.y,
      starName: star.name ?? `Bright star ${index + 1}`,
      constellation: star.constellation,
      mag: star.mag,
      altitudeDeg: star.altitudeDeg,
      azimuthDeg: star.azimuthDeg,
      usedFallbackStar: Boolean(memory.starName),
      requestedStarName: memory.starName,
    };
  });

  const captionText = `The sky over ${sky.placeLabel}, ${formattedDate}, ${formattedTime}`;

  return {
    stars: visibleStars,
    constellationSegments,
    bodies,
    memoryStars: assignments.filter((a): a is MemoryStarAssignment => a !== null),
    utcDate,
    captionText,
    timeNote,
    visibleStarCount: visibleStars.length,
    warnings,
  };
}
