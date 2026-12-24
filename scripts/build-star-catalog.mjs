import fs from 'node:fs';
import path from 'node:path';

const rawDir = path.resolve('scripts/raw-data');
const outDir = path.resolve('public/data');
fs.mkdirSync(outDir, { recursive: true });

const starsGeo = JSON.parse(fs.readFileSync(path.join(rawDir, 'stars.6.json'), 'utf8'));
const starNames = JSON.parse(fs.readFileSync(path.join(rawDir, 'starnames.json'), 'utf8'));
const constLines = JSON.parse(fs.readFileSync(path.join(rawDir, 'constellations.lines.json'), 'utf8'));

/**
 * d3-celestial GeoJSON encodes right ascension in degrees inside [-180, 180].
 * Convert to standard J2000 right ascension in hours inside [0, 24).
 */
function degToRaHours(raDeg) {
  const normalized = ((raDeg % 360) + 360) % 360;
  return Number((normalized / 15).toFixed(5));
}

function round(value, digits = 3) {
  return Number(value.toFixed(digits));
}

const stars = starsGeo.features
  .map((feature) => {
    const id = String(feature.id);
    const [raDeg, decDeg] = feature.geometry.coordinates;
    const mag = Number(feature.properties.mag);
    const rawBv = feature.properties.bv;
    const bv = rawBv !== '' && rawBv !== null && rawBv !== undefined ? Number(rawBv) : 0.4;
    const meta = starNames[id];
    const name = meta?.name ? String(meta.name).trim() : '';
    const constellation = meta?.c ? String(meta.c).trim() : '';

    const entry = [
      degToRaHours(raDeg),
      round(decDeg, 4),
      round(mag, 2),
      Number.isFinite(bv) ? round(bv, 2) : 0.4,
    ];
    if (name) {
      entry.push(name);
      if (constellation) entry.push(constellation);
    }
    return entry;
  })
  // Sort brightest first (lowest apparent magnitude) so the memory selector runs fast.
  .sort((a, b) => a[2] - b[2]);

// Sanity-check well-known anchor stars (J2000) to guarantee RA/Dec conversion is correct.
const checkStars = ['Sirius', 'Vega', 'Polaris', 'Altair', 'Deneb', 'Betelgeuse'];
for (const target of checkStars) {
  const found = stars.find((s) => s[4] === target);
  if (!found) {
    throw new Error(`Sanity check failed: missing anchor star "${target}"`);
  }
  console.log(`${target}: RA ${found[0]}h, Dec ${found[1]}°, mag ${found[2]}, bv ${found[3]}, con ${found[5] ?? '-'}`);
}

const starCatalog = {
  source: 'd3-celestial (Hipparcos / Yale Bright Star derived, BSD-3-Clause)',
  epoch: 'J2000',
  magLimit: 6.0,
  fields: ['raHours', 'decDeg', 'mag', 'bv', 'name?', 'constellation?'],
  stars,
};

const constellations = constLines.features.map((feature) => ({
  id: feature.id,
  lines: feature.geometry.coordinates.map((segment) =>
    segment.map(([raDeg, decDeg]) => [degToRaHours(raDeg), round(decDeg, 3)])
  ),
}));

const starsPath = path.join(outDir, 'bright-stars.json');
const linesPath = path.join(outDir, 'constellations.json');

fs.writeFileSync(starsPath, JSON.stringify(starCatalog));
fs.writeFileSync(linesPath, JSON.stringify(constellations));

const starsKb = (fs.statSync(starsPath).size / 1024).toFixed(1);
const linesKb = (fs.statSync(linesPath).size / 1024).toFixed(1);
console.log(`Wrote ${stars.length} stars to public/data/bright-stars.json (${starsKb} KB)`);
console.log(`Wrote ${constellations.length} constellations to public/data/constellations.json (${linesKb} KB)`);
