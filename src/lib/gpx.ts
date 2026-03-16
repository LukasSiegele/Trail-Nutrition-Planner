import type { ElevationPoint, GpxData, TrackPoint } from '@/types';

// Haversine distance between two lat/lon points in km
function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function parseGpx(text: string, durationMin: number, filename: string): GpxData {
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, 'text/xml');

  const trkpts = Array.from(doc.querySelectorAll('trkpt'));
  if (trkpts.length === 0) throw new Error('No track points found in GPX');

  // Extract lat/lon/elevation
  const raw: { lat: number; lon: number; ele: number }[] = trkpts.map((pt) => ({
    lat: parseFloat(pt.getAttribute('lat') ?? '0'),
    lon: parseFloat(pt.getAttribute('lon') ?? '0'),
    ele: parseFloat(pt.querySelector('ele')?.textContent ?? '0'),
  }));

  // Cumulative distance
  let cumDistKm = 0;
  let totalElevGain = 0;
  const withDist: { lat: number; lon: number; dist: number; ele: number }[] = [
    { lat: raw[0].lat, lon: raw[0].lon, dist: 0, ele: raw[0].ele },
  ];

  for (let i = 1; i < raw.length; i++) {
    const d = haversine(raw[i - 1].lat, raw[i - 1].lon, raw[i].lat, raw[i].lon);
    cumDistKm += d;
    const dEle = raw[i].ele - raw[i - 1].ele;
    if (dEle > 0) totalElevGain += dEle;
    withDist.push({ lat: raw[i].lat, lon: raw[i].lon, dist: cumDistKm, ele: raw[i].ele });
  }

  const totalDistKm = cumDistKm;

  // Downsample to ~200 points max for perf
  const step = Math.max(1, Math.floor(withDist.length / 200));
  const sampled = withDist.filter((_, i) => i % step === 0 || i === withDist.length - 1);

  // Elevation + time points
  const points: ElevationPoint[] = sampled.map((p) => ({
    distance_km: parseFloat(p.dist.toFixed(2)),
    elevation_m: Math.round(p.ele),
    time_min: totalDistKm > 0 ? parseFloat(((p.dist / totalDistKm) * durationMin).toFixed(1)) : 0,
  }));

  // Lat/lon track (same downsampling)
  const track: TrackPoint[] = sampled.map((p) => ({
    lat: p.lat,
    lon: p.lon,
    distance_km: parseFloat(p.dist.toFixed(2)),
  }));

  return {
    points,
    track,
    total_distance_km: parseFloat(totalDistKm.toFixed(2)),
    total_elevation_gain_m: Math.round(totalElevGain),
    filename,
  };
}
