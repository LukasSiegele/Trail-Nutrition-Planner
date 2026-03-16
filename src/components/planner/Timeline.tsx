import { useRef, useState, useCallback } from 'react';
import type { NutritionEvent, FoodType, RaceSetup, GpxData } from '@/types';
import { TYPE_COLOR, TYPE_LABEL, TYPE_SYMBOL, fmtTime, fmtClockOffset } from '@/lib/nutrition';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from '@/components/ui/tooltip';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  ReferenceLine,
  Tooltip as RechartsTooltip,
} from 'recharts';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';

interface TimelineProps {
  events: NutritionEvent[];
  setup: RaceSetup;
  gpx?: GpxData | null;
  onDelete?: (id: string) => void;
  onMove?: (id: string, newTime: number) => void;
}

interface ChartPoint {
  min: number;
  label: string;
  carbsAccum: number;
  carbsPerHour: number;
  waterAccum: number;
}

function buildChartData(events: NutritionEvent[], duration: number): ChartPoint[] {
  const points: ChartPoint[] = [];
  const interval = Math.max(5, Math.floor(duration / 60) * 5);

  for (let t = 0; t <= duration; t += interval) {
    const upToNow = events.filter((e) => e.time_min <= t);
    const carbsAcc = upToNow.reduce((s, e) => s + e.nutrition.carbs * e.quantity, 0);
    const waterAcc = upToNow.reduce((s, e) => s + e.nutrition.water * e.quantity, 0);
    const inLast60 = events.filter((e) => e.time_min <= t && e.time_min > t - 60);
    const carbsH = inLast60.reduce((s, e) => s + e.nutrition.carbs * e.quantity, 0);

    points.push({
      min: t,
      label: fmtTime(t),
      carbsAccum: Math.round(carbsAcc),
      carbsPerHour: Math.round(carbsH),
      waterAccum: Math.round(waterAcc),
    });
  }
  return points;
}

export function Timeline({ events, setup, gpx, onDelete, onMove }: TimelineProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragX, setDragX] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const duration = setup.duration_min;
  const chartData = buildChartData(events, duration);

  const hourMarks: number[] = [];
  for (let t = 0; t <= duration; t += 60) {
    hourMarks.push(t);
  }

  // Drag handling
  const handleMouseDown = useCallback(
    (e: React.MouseEvent, eventId: string) => {
      if (!onMove) return;
      e.preventDefault();
      setDraggingId(eventId);

      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();

      function onMouseMove(ev: MouseEvent) {
        const x = ev.clientX - rect.left;
        const fraction = Math.max(0, Math.min(1, x / rect.width));
        const newTime = Math.round(fraction * duration);
        setDragX(newTime);
      }

      function onMouseUp(ev: MouseEvent) {
        const x = ev.clientX - rect.left;
        const fraction = Math.max(0, Math.min(1, x / rect.width));
        const newTime = Math.round(fraction * duration);
        onMove?.(eventId, newTime);
        setDraggingId(null);
        setDragX(null);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
      }

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    },
    [onMove, duration]
  );

  // Types used
  const usedTypes = [...new Set(events.map((e) => e.type))] as FoodType[];

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex flex-col h-full overflow-hidden">
        {/* ── Legend ──────────────────────────────────────────────────── */}
        <div className="px-5 py-2 border-b border-border flex items-center gap-4 flex-wrap">
          {usedTypes.map((type) => (
            <div key={type} className="flex items-center gap-1.5">
              <div
                className="w-2 h-2 shrink-0"
                style={{ backgroundColor: TYPE_COLOR[type] }}
              />
              <span className="text-[10px] text-muted-foreground">{TYPE_LABEL[type]}</span>
            </div>
          ))}
          <div className="ml-auto text-[10px] text-muted-foreground tabular-nums">
            {events.length} events · {fmtTime(duration)}
          </div>
        </div>

        {/* ── Main Timeline Track ──────────────────────────────────────── */}
        <div className="px-5 py-4 border-b border-border overflow-x-auto">
          <div
            ref={containerRef}
            className="relative select-none"
            style={{ minWidth: `${Math.max(600, duration * 3.5)}px`, height: '120px' }}
          >
            {/* Time labels */}
            <div className="absolute inset-x-0 top-0" style={{ height: '20px' }}>
              {hourMarks.map((t) => (
                <div
                  key={t}
                  className="absolute flex flex-col items-center"
                  style={{
                    left: `${(t / duration) * 100}%`,
                    transform: 'translateX(-50%)',
                  }}
                >
                  <span className="text-[9px] text-muted-foreground font-medium">
                    {t === 0 ? 'Start' : t === duration ? 'Finish' : fmtTime(t)}
                  </span>
                  {setup.start_time && (
                    <span className="text-[8px] text-muted-foreground/50">
                      {fmtClockOffset(setup.start_time, t)}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Elevation profile */}
            {gpx && gpx.points.length > 1 && (() => {
              const trackH = 120;
              const topOffset = 22; // below time labels
              const profileH = trackH - topOffset - 2;
              const pts = gpx.points;
              const minEle = Math.min(...pts.map((p) => p.elevation_m));
              const maxEle = Math.max(...pts.map((p) => p.elevation_m));
              const eleRange = maxEle - minEle || 1;
              const toX = (t: number) => (t / duration) * 100;
              const toY = (e: number) => topOffset + profileH - ((e - minEle) / eleRange) * profileH;
              const pathD =
                pts
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.time_min).toFixed(2)}% ${toY(p.elevation_m).toFixed(1)}`)
                  .join(' ') +
                ` L ${toX(pts[pts.length - 1].time_min).toFixed(2)}% ${trackH} L 0% ${trackH} Z`;
              return (
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  preserveAspectRatio="none"
                  viewBox={`0 0 100 ${trackH}`}
                  style={{ opacity: 0.18 }}
                >
                  <path d={pathD} fill="hsl(var(--foreground))" />
                </svg>
              );
            })()}

            {/* Track line */}
            <div
              className="absolute inset-x-0 bg-border"
              style={{ top: '30px', height: '1px' }}
            >
              {hourMarks.map((t) => (
                <div
                  key={t}
                  className="absolute bg-border"
                  style={{
                    left: `${(t / duration) * 100}%`,
                    top: '-4px',
                    width: '1px',
                    height: '9px',
                  }}
                />
              ))}
            </div>

            {/* Events */}
            {events.map((evt) => {
              const isDragging = draggingId === evt.id;
              const displayTime =
                isDragging && dragX !== null ? dragX : evt.time_min;
              const pos = (displayTime / duration) * 100;
              const isActive = activeId === evt.id;

              return (
                <Tooltip key={evt.id} open={isActive && !isDragging ? undefined : false}>
                  <TooltipTrigger asChild>
                    <div
                      className={cn(
                        'absolute flex flex-col items-center timeline-event',
                        'transform -translate-x-1/2 transition-[left]',
                        isDragging && 'transition-none z-20'
                      )}
                      style={{ left: `${pos}%`, top: '24px' }}
                      onMouseDown={(e) => handleMouseDown(e, evt.id)}
                      onClick={() => {
                        if (!isDragging) setActiveId(activeId === evt.id ? null : evt.id);
                      }}
                    >
                      {/* Connector */}
                      <div className="w-px bg-border" style={{ height: '6px' }} />
                      {/* Marker */}
                      <div
                        className={cn(
                          'w-5 h-5 flex items-center justify-center text-white text-[8px] font-bold transition-transform',
                          isActive ? 'scale-125' : 'hover:scale-110'
                        )}
                        style={{ backgroundColor: TYPE_COLOR[evt.type] }}
                      >
                        {TYPE_SYMBOL[evt.type]}
                      </div>
                      {/* Time label (on hover/active) */}
                      {(isActive || isDragging) && (
                        <div className="mt-1 text-[9px] text-muted-foreground whitespace-nowrap bg-background border border-border px-1 py-0.5">
                          {fmtTime(displayTime)}
                        </div>
                      )}
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="space-y-1">
                    <div className="font-semibold text-[11px]">{evt.item_name}</div>
                    <div className="text-[10px] text-background/70">
                      {fmtTime(evt.time_min)}
                      {setup.start_time &&
                        ` · ${fmtClockOffset(setup.start_time, evt.time_min)}`}
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 text-[10px]">
                      <span>Carbs {(evt.nutrition.carbs * evt.quantity).toFixed(0)}g</span>
                      <span>Kcal {(evt.nutrition.kcal * evt.quantity).toFixed(0)}</span>
                      {evt.nutrition.water > 0 && (
                        <span>Water {(evt.nutrition.water * evt.quantity).toFixed(0)}ml</span>
                      )}
                      {evt.nutrition.sodium > 0 && (
                        <span>Na {(evt.nutrition.sodium * evt.quantity).toFixed(0)}mg</span>
                      )}
                    </div>
                    {onDelete && (
                      <button
                        className="flex items-center gap-1 text-[10px] text-background/60 hover:text-background mt-1"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(evt.id);
                          setActiveId(null);
                        }}
                      >
                        <X className="h-2.5 w-2.5" />
                        Remove
                      </button>
                    )}
                  </TooltipContent>
                </Tooltip>
              );
            })}

            {/* Drag preview line */}
            {draggingId && dragX !== null && (
              <div
                className="absolute bg-foreground/20 w-px"
                style={{
                  left: `${(dragX / duration) * 100}%`,
                  top: 0,
                  height: '120px',
                }}
              />
            )}
          </div>
        </div>

        {/* ── Charts ────────────────────────────────────────────────────── */}
        <div className="flex-1 grid grid-cols-2 divide-x divide-border overflow-hidden min-h-0">
          {/* Carbs accumulated */}
          <ChartPanel
            title="Carbs Accumulated"
            meta={`Target: ${((setup.carb_target_g_per_hour / 60) * duration).toFixed(0)}g`}
          >
            <AreaChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 8, fontFamily: 'JetBrains Mono, monospace' }}
                interval={Math.ceil(chartData.length / 8)}
              />
              <YAxis
                tick={{ fontSize: 8, fontFamily: 'JetBrains Mono, monospace' }}
                width={28}
              />
              <RechartsTooltip
                contentStyle={{
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: 10,
                  border: '1px solid hsl(var(--border))',
                  borderRadius: 0,
                }}
                formatter={(val) => [`${val}g`, 'Carbs']}
              />
              {/* Target line */}
              <ReferenceLine
                y={(setup.carb_target_g_per_hour / 60) * duration}
                stroke="hsl(var(--muted-foreground))"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
              <Area
                type="monotone"
                dataKey="carbsAccum"
                stroke="hsl(var(--foreground))"
                strokeWidth={1.5}
                fill="hsl(var(--muted))"
                fillOpacity={0.7}
              />
            </AreaChart>
          </ChartPanel>

          {/* Carbs / hour rolling */}
          <ChartPanel
            title="Carbs / Hour (rolling)"
            meta={`Target: ${setup.carb_target_g_per_hour}g/h`}
          >
            <AreaChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 8, fontFamily: 'JetBrains Mono, monospace' }}
                interval={Math.ceil(chartData.length / 8)}
              />
              <YAxis
                tick={{ fontSize: 8, fontFamily: 'JetBrains Mono, monospace' }}
                width={28}
                domain={[0, Math.max(setup.carb_target_g_per_hour * 1.6, 80)]}
              />
              <RechartsTooltip
                contentStyle={{
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: 10,
                  border: '1px solid hsl(var(--border))',
                  borderRadius: 0,
                }}
                formatter={(val) => [`${val}g/h`, 'Carbs/h']}
              />
              <ReferenceLine
                y={setup.carb_target_g_per_hour}
                stroke="hsl(var(--foreground))"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
              <Area
                type="monotone"
                dataKey="carbsPerHour"
                stroke="hsl(var(--foreground))"
                strokeWidth={1.5}
                fill="hsl(var(--muted))"
                fillOpacity={0.6}
              />
            </AreaChart>
          </ChartPanel>
        </div>
      </div>
    </TooltipProvider>
  );
}

function ChartPanel({
  title,
  meta,
  children,
}: {
  title: string;
  meta: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col overflow-hidden p-4 min-h-0">
      <div className="flex items-center justify-between mb-2 shrink-0">
        <span className="text-[9px] font-semibold tracking-widest uppercase text-muted-foreground">
          {title}
        </span>
        <span className="text-[9px] text-muted-foreground">{meta}</span>
      </div>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          {children as React.ReactElement}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
