/* v3.0.7 C: offline town / city name for the saved coordinates, from the bundled GeoNames cities15000 list
   (src/geo/towns15000.js, CC BY 4.0). Rule: the most populous place within 10 km; if there is none, the nearest
   place within 50 km; otherwise nothing (the app then shows the coordinates only). No network, no Bangla names. */
export const TOWN_RADIUS_KM = 10;
export const TOWN_NEAREST_MAX_KM = 50;

export function parseTowns(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
    const [name, lat, lon, cc, pop] = line.split('\t');
    const la = Number(lat), lo = Number(lon);
    if (!name || !Number.isFinite(la) || !Number.isFinite(lo)) continue;
    out.push({ name, lat: la, lon: lo, cc: cc || '', pop: Math.max(0, Number(pop) || 0) });
  }
  return out;
}

export function distanceKm(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** { name, cc, km, pop, rule: 'populous' | 'nearest' } or null. */
export function findTown(lat, lon, towns, { radiusKm = TOWN_RADIUS_KM, nearestMaxKm = TOWN_NEAREST_MAX_KM } = {}) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Array.isArray(towns)) return null;
  let best = null, nearest = null;
  for (const town of towns) {
    if (Math.abs(town.lat - lat) > Math.max(radiusKm, nearestMaxKm) / 110) continue; // farther than the cap in latitude alone
    const km = distanceKm(lat, lon, town.lat, town.lon);
    if (km <= radiusKm && (!best || town.pop > best.pop || (town.pop === best.pop && km < best.km))) best = { ...town, km };
    if (!nearest || km < nearest.km) nearest = { ...town, km };
  }
  if (best) return { name: best.name, cc: best.cc, km: best.km, pop: best.pop, rule: 'populous' };
  if (nearest && nearest.km <= nearestMaxKm) return { name: nearest.name, cc: nearest.cc, km: nearest.km, pop: nearest.pop, rule: 'nearest' };
  return null;
}

/** "near Savar, BD" / "Savar, BD-এর কাছে" (the town name stays in English in Bangla mode). */
export function townLine(town, lang = 'en') {
  if (!town || !town.name) return '';
  const label = town.cc ? `${town.name}, ${town.cc}` : town.name;
  return lang === 'bn' ? `${label}-এর কাছে` : `near ${label}`;
}
