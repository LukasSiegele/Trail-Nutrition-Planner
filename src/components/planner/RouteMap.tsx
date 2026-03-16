import { useEffect, useRef } from 'react';
import type { GpxData, NutritionEvent, RaceSetup, TrackPoint } from '@/types';
import { TYPE_COLOR, TYPE_SYMBOL } from '@/lib/nutrition';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

interface Props {
  gpx: GpxData;
  events: NutritionEvent[];
  setup: RaceSetup;
}

// Interpolate lat/lon at a given distance along the track
function latLonAtDist(dist_km: number, track: TrackPoint[]): [number, number] {
  if (!track.length) return [0, 0];
  if (dist_km <= track[0].distance_km) return [track[0].lat, track[0].lon];
  const last = track[track.length - 1];
  if (dist_km >= last.distance_km) return [last.lat, last.lon];
  for (let i = 0; i < track.length - 1; i++) {
    const a = track[i], b = track[i + 1];
    if (dist_km >= a.distance_km && dist_km <= b.distance_km) {
      const dd = b.distance_km - a.distance_km;
      const t = dd > 0 ? (dist_km - a.distance_km) / dd : 0;
      return [a.lat + t * (b.lat - a.lat), a.lon + t * (b.lon - a.lon)];
    }
  }
  return [last.lat, last.lon];
}

export function RouteMap({ gpx, events, setup }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current, { zoomControl: true, attributionControl: false });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
      maxZoom: 17,
    }).addTo(map);

    // Track polyline
    const latlngs = gpx.track.map((p) => [p.lat, p.lon] as [number, number]);
    const polyline = L.polyline(latlngs, { color: '#111', weight: 2.5, opacity: 0.9 }).addTo(map);

    // Start marker
    if (latlngs.length) {
      L.circleMarker(latlngs[0], { radius: 5, color: '#111', fillColor: '#fff', fillOpacity: 1, weight: 2 })
        .bindTooltip('Start', { permanent: false, direction: 'top' })
        .addTo(map);
      L.circleMarker(latlngs[latlngs.length - 1], { radius: 5, color: '#111', fillColor: '#111', fillOpacity: 1, weight: 2 })
        .bindTooltip('Ziel', { permanent: false, direction: 'top' })
        .addTo(map);
    }

    // Event markers
    const totalDuration = setup.duration_min;
    const totalDist = gpx.total_distance_km;
    events.forEach((evt) => {
      const distAtTime = (evt.time_min / totalDuration) * totalDist;
      const [lat, lon] = latLonAtDist(distAtTime, gpx.track);
      const color = TYPE_COLOR[evt.type];
      const symbol = TYPE_SYMBOL[evt.type];

      const icon = L.divIcon({
        html: `<div style="background:${color};color:#fff;font-size:7px;font-weight:bold;width:14px;height:14px;display:flex;align-items:center;justify-content:center;font-family:monospace;">${symbol}</div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
        className: '',
      });

      L.marker([lat, lon], { icon })
        .bindTooltip(
          `<b>${evt.item_name}</b><br>${Math.floor(evt.time_min / 60)}:${String(evt.time_min % 60).padStart(2, '0')} · ${distAtTime.toFixed(1)}km<br>${evt.nutrition.carbs.toFixed(0)}g Carbs`,
          { direction: 'top', offset: [0, -8] }
        )
        .addTo(map);
    });

    map.fitBounds(polyline.getBounds(), { padding: [16, 16] });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [gpx, events, setup]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full"
      style={{ minHeight: 0 }}
    />
  );
}
