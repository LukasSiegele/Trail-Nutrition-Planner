import { useState } from 'react';
import type { NutritionEvent, GpxData, RaceSetup } from '@/types';
import type { ElevationPoint } from '@/types';
import { TYPE_COLOR, TYPE_SYMBOL, TYPE_LABEL, fmtTime, fmtClockOffset } from '@/lib/nutrition';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from '@/components/ui/tooltip';

interface Props {
  gpx: GpxData;
  events: NutritionEvent[];
  setup: RaceSetup;
}

// Interpolate elevation by distance (used to place markers on the path)
function eleAtDist(dist_km: number, pts: ElevationPoint[]): number {
  if (!pts.length) return 0;
  if (dist_km <= pts[0].distance_km) return pts[0].elevation_m;
  const last = pts[pts.length - 1];
  if (dist_km >= last.distance_km) return last.elevation_m;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (dist_km >= a.distance_km && dist_km <= b.distance_km) {
      const dd = b.distance_km - a.distance_km;
      const t = dd > 0 ? (dist_km - a.distance_km) / dd : 0;
      return a.elevation_m + t * (b.elevation_m - a.elevation_m);
    }
  }
  return last.elevation_m;
}

// Interpolate dist by time (for tooltip km display)
function lerp(time_min: number, pts: ElevationPoint[]): number {
  if (!pts.length) return 0;
  if (time_min <= pts[0].time_min) return pts[0].distance_km;
  const last = pts[pts.length - 1];
  if (time_min >= last.time_min) return last.distance_km;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (time_min >= a.time_min && time_min <= b.time_min) {
      const dt = b.time_min - a.time_min;
      const t = dt > 0 ? (time_min - a.time_min) / dt : 0;
      return a.distance_km + t * (b.distance_km - a.distance_km);
    }
  }
  return last.distance_km;
}

type EventDatum = { evt: NutritionEvent; dist: number; ele: number; xPct: number; yPct: number };

// Bucket events by time-bin to stagger overlapping markers vertically
function staggerY(eventData: EventDatum[], totalDuration: number): EventDatum[] {
  const BIN_MIN = 8; // stagger within 8-min bins
  const bins = new Map<number, number>();
  return eventData.map((d) => {
    const bin = Math.floor((d.xPct / 100) * totalDuration / BIN_MIN);
    const idx = bins.get(bin) ?? 0;
    bins.set(bin, idx + 1);
    return { ...d, yPct: d.yPct - idx * 8 };
  });
}

export function ElevationRoute({ gpx, events, setup }: Props) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const pts = gpx.points;
  if (pts.length < 2) return null;

  const totalDist = gpx.total_distance_km;
  const totalDuration = setup.duration_min;
  const minEle = Math.min(...pts.map((p) => p.elevation_m));
  const maxEle = Math.max(...pts.map((p) => p.elevation_m));
  const eleRange = (maxEle - minEle) || 1;

  const VW = 1000, VH = 200;
  const PAD_TOP = 12, PAD_BOTTOM = 22;
  const PAD_H = VH - PAD_TOP - PAD_BOTTOM;

  // Path x-axis: DISTANCE → always spans full width
  const toXDist = (d: number) => (d / totalDist) * VW;
  const toY = (e: number) => PAD_TOP + PAD_H - ((e - minEle) / eleRange) * PAD_H;

  const profilePath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${toXDist(p.distance_km).toFixed(1)},${toY(p.elevation_m).toFixed(1)}`)
    .join(' ');
  const closedPath = `${profilePath} L${VW},${VH - PAD_BOTTOM} L0,${VH - PAD_BOTTOM} Z`;

  // Ticks: TIME axis matching the timeline below
  const tickStep = totalDuration > 360 ? 60 : totalDuration > 180 ? 30 : 20;
  const timeTicks: number[] = [];
  for (let t = 0; t <= totalDuration; t += tickStep) timeTicks.push(t);
  if (timeTicks[timeTicks.length - 1] < totalDuration - tickStep * 0.3) timeTicks.push(totalDuration);

  // Fractions for DOM overlay alignment
  const topFrac = PAD_TOP / VH;
  const bottomFrac = PAD_BOTTOM / VH;
  const profileFrac = 1 - topFrac - bottomFrac;

  // Event markers:
  //   x = time / totalDuration  → same axis as timeline below
  //   y = elevation at distance (time/totalDuration)*totalDist → sits on the path
  //   (dist/totalDist == time/totalDuration so the proportional x is identical for both)
  const rawEventData: EventDatum[] = events.map((evt) => {
    const xPct = (evt.time_min / totalDuration) * 100;
    const distAtTime = xPct / 100 * totalDist;
    const ele = eleAtDist(distAtTime, pts);
    const dist = lerp(evt.time_min, pts);
    const yPct = (topFrac + profileFrac * (1 - (ele - minEle) / eleRange)) * 100;
    return { evt, dist, ele, xPct, yPct };
  });

  const legendTypes = [...new Set(events.map((e) => e.type))];
  const eventData = staggerY(rawEventData, totalDuration);

  return (
    <TooltipProvider delayDuration={100}>
      <div className="relative select-none" style={{ height: '168px' }}>
        {/* SVG: elevation profile + tick marks */}
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox={`0 0 ${VW} ${VH}`}
          preserveAspectRatio="none"
        >
          {/* Subtle horizontal grid */}
          {[0.25, 0.5, 0.75].map((f) => {
            const y = PAD_TOP + PAD_H * (1 - f);
            return (
              <line
                key={f}
                x1={0} y1={y} x2={VW} y2={y}
                stroke="hsl(var(--border))"
                strokeWidth="0.6"
                strokeDasharray="6 6"
              />
            );
          })}

          {/* Elevation fill */}
          <path d={closedPath} fill="hsl(var(--muted))" />

          {/* Elevation outline */}
          <path d={profilePath} fill="none" stroke="hsl(var(--foreground))" strokeWidth="1.5" />

          {/* Baseline */}
          <line
            x1={0} y1={VH - PAD_BOTTOM}
            x2={VW} y2={VH - PAD_BOTTOM}
            stroke="hsl(var(--border))" strokeWidth="1"
          />

          {/* Time tick marks — x proportional to totalDuration (= timeline) */}
          {timeTicks.map((t) => (
            <line
              key={t}
              x1={(t / totalDuration) * VW} y1={VH - PAD_BOTTOM}
              x2={(t / totalDuration) * VW} y2={VH - PAD_BOTTOM + 5}
              stroke="hsl(var(--border))" strokeWidth="1"
            />
          ))}

          {/* Start / Finish markers */}
          <line x1={0} y1={PAD_TOP} x2={0} y2={VH - PAD_BOTTOM} stroke="hsl(var(--foreground))" strokeWidth="1" opacity="0.3" />
          <line x1={VW} y1={PAD_TOP} x2={VW} y2={VH - PAD_BOTTOM} stroke="hsl(var(--foreground))" strokeWidth="1" opacity="0.3" />
        </svg>

        {/* Time labels (DOM) */}
        <div className="absolute bottom-0 left-0 right-0 h-5 pointer-events-none">
          {timeTicks.map((t) => (
            <span
              key={t}
              className="absolute text-[8px] text-muted-foreground"
              style={{
                left: `${(t / totalDuration) * 100}%`,
                transform: 'translateX(-50%)',
                fontFamily: 'JetBrains Mono, monospace',
              }}
            >
              {t === 0 ? 'S' : t >= totalDuration - 1 ? 'Z' : fmtTime(t)}
            </span>
          ))}
        </div>

        {/* Legend */}
        {legendTypes.length > 0 && (
          <div className="absolute top-1 right-1 flex items-center gap-2 pointer-events-none">
            {legendTypes.map((type) => (
              <div key={type} className="flex items-center gap-0.5">
                <div
                  className="w-3 h-3 flex items-center justify-center text-white text-[6px] font-bold shrink-0"
                  style={{ backgroundColor: TYPE_COLOR[type] }}
                >
                  {TYPE_SYMBOL[type]}
                </div>
                <span className="text-[8px] text-muted-foreground" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                  {TYPE_LABEL[type]}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Elevation range labels */}
        <div className="absolute left-1.5 pointer-events-none" style={{ top: `${topFrac * 100}%` }}>
          <span className="text-[8px] text-muted-foreground/60" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
            {maxEle.toFixed(0)}m
          </span>
        </div>
        <div className="absolute left-1.5 pointer-events-none" style={{ top: `${(1 - bottomFrac) * 100}%`, transform: 'translateY(-100%)' }}>
          <span className="text-[8px] text-muted-foreground/60" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
            {minEle.toFixed(0)}m
          </span>
        </div>

        {/* Drop lines from event markers to path surface */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ overflow: 'visible' }}>
          {eventData.map(({ evt, xPct, yPct, ele }) => {
            const surfaceYPct = (topFrac + profileFrac * (1 - (ele - minEle) / eleRange)) * 100;
            return (
              <line
                key={evt.id}
                x1={`${xPct}%`} y1={`${yPct}%`}
                x2={`${xPct}%`} y2={`${surfaceYPct}%`}
                stroke={TYPE_COLOR[evt.type]}
                strokeWidth="1"
                opacity="0.4"
              />
            );
          })}
        </svg>

        {/* Event markers */}
        {eventData.map(({ evt, dist, xPct, yPct }) => (
          <Tooltip key={evt.id} open={hoveredId === evt.id}>
            <TooltipTrigger asChild>
              <div
                className="absolute cursor-pointer"
                style={{
                  left: `${xPct}%`,
                  top: `${yPct}%`,
                  transform: 'translate(-50%, -50%)',
                  zIndex: hoveredId === evt.id ? 20 : 2,
                }}
                onMouseEnter={() => setHoveredId(evt.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <div
                  className="w-3.5 h-3.5 flex items-center justify-center text-white text-[7px] font-bold transition-transform hover:scale-150"
                  style={{ backgroundColor: TYPE_COLOR[evt.type] }}
                >
                  {TYPE_SYMBOL[evt.type]}
                </div>
              </div>
            </TooltipTrigger>
            <TooltipContent side="top" className="space-y-1">
              <div className="font-semibold text-[11px]">{evt.item_name}</div>
              <div className="text-[10px] text-background/70">
                {fmtTime(evt.time_min)} · {dist.toFixed(1)}km
                {setup.start_time && ` · ${fmtClockOffset(setup.start_time, evt.time_min)}`}
              </div>
              <div className="grid grid-cols-2 gap-x-3 text-[10px]">
                <span>Carbs {evt.nutrition.carbs.toFixed(0)}g</span>
                <span>Kcal {evt.nutrition.kcal.toFixed(0)}</span>
                {evt.nutrition.water > 0 && <span>Water {evt.nutrition.water.toFixed(0)}ml</span>}
                {evt.nutrition.caffeine_mg != null && evt.nutrition.caffeine_mg > 0 && (
                  <span>Koffein {evt.nutrition.caffeine_mg}mg</span>
                )}
              </div>
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}
