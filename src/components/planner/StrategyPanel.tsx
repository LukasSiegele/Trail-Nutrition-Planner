import { useRef, useState } from 'react';
import { useStore } from '@/store';
import { Timeline } from './Timeline';
import { ElevationRoute } from './ElevationRoute';
import { RouteMap } from './RouteMap';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { fmtTime, TYPE_COLOR } from '@/lib/nutrition';
import { parseGpx } from '@/lib/gpx';
import type { RacePlan } from '@/types';
import { RefreshCw, ArrowLeft, ArrowRight, Zap, Droplets, Flame, AlertCircle, Upload, X, Map as MapIcon, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StrategyPanelProps {
  plan: RacePlan;
  onBack: () => void;
  onPacklist?: () => void;
}

export function StrategyPanel({ plan, onBack, onPacklist }: StrategyPanelProps) {
  const {
    generateStrategyForPlan,
    removeEventFromStrategy,
    moveEventInStrategy,
    setGpx,
  } = useStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [gpxView, setGpxView] = useState<'profile' | 'map'>('profile');

  function handleGpxUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target?.result as string;
        const gpx = parseGpx(text, plan.setup.duration_min, file.name);
        setGpx(plan.id, gpx);
      } catch {
        // silently ignore parse errors
      }
    };
    reader.readAsText(file);
    // reset input so same file can be re-uploaded
    e.target.value = '';
  }

  const { strategy, setup } = plan;

  if (!strategy) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center space-y-3">
          <p className="text-sm text-muted-foreground">No strategy generated yet</p>
          <Button onClick={() => generateStrategyForPlan(plan.id)}>
            Generate Strategy
          </Button>
        </div>
      </div>
    );
  }

  const { events, summary } = strategy;

  const carbTarget = (setup.carb_target_g_per_hour / 60) * setup.duration_min;
  const waterTarget = (setup.water_target_ml_per_hour / 60) * setup.duration_min;
  const carbPct = carbTarget > 0 ? (summary.total_carbs_g / carbTarget) * 100 : 0;
  const waterPct = waterTarget > 0 ? (summary.total_water_ml / waterTarget) * 100 : 0;

  const carbStatus = carbPct >= 85 ? 'ok' : carbPct >= 60 ? 'warn' : 'low';
  const waterStatus = waterPct >= 85 ? 'ok' : waterPct >= 60 ? 'warn' : 'low';

  // Event list grouped by time chunks
  const eventsByHour: Map<number, typeof events> = new Map();
  events.forEach((e) => {
    const hour = Math.floor(e.time_min / 60);
    if (!eventsByHour.has(hour)) eventsByHour.set(hour, []);
    eventsByHour.get(hour)!.push(e);
  });

  return (
    <div className="flex h-full overflow-hidden">
      {/* ── Main: Elevation Route + Timeline + Charts ───────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* GPX view: elevation profile or map */}
        {plan.gpx && (
          <div className="border-b border-border shrink-0">
            {/* Header with toggle */}
            <div className="px-5 pt-3 pb-2 flex items-center justify-between">
              <span className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
                Route · {plan.gpx.total_distance_km.toFixed(1)}km · +{plan.gpx.total_elevation_gain_m}m D+
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setGpxView('profile')}
                  className={cn(
                    'h-5 w-5 flex items-center justify-center transition-colors',
                    gpxView === 'profile' ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <TrendingUp className="h-3 w-3" />
                </button>
                <button
                  onClick={() => setGpxView('map')}
                  className={cn(
                    'h-5 w-5 flex items-center justify-center transition-colors',
                    gpxView === 'map' ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <MapIcon className="h-3 w-3" />
                </button>
              </div>
            </div>
            {gpxView === 'profile' ? (
              <div className="px-5 pb-2">
                <ElevationRoute gpx={plan.gpx} events={events} setup={setup} />
              </div>
            ) : (
              <div style={{ height: '220px' }}>
                <RouteMap gpx={plan.gpx} events={events} setup={setup} />
              </div>
            )}
          </div>
        )}

        <Timeline
          events={events}
          setup={setup}
          gpx={plan.gpx}
          onDelete={(id) => removeEventFromStrategy(plan.id, id)}
          onMove={(id, t) => moveEventInStrategy(plan.id, id, t)}
        />
      </div>

      {/* ── Right Panel: Summary + Event List ───────────────────────────── */}
      <aside className="w-64 shrink-0 border-l border-border flex flex-col">
        {/* Summary */}
        <div className="px-4 py-2.5 border-b border-border">
          <div className="text-[9px] font-semibold tracking-widest uppercase text-muted-foreground">
            Summary
          </div>
        </div>

        <div className="px-4 py-3 border-b border-border space-y-2.5">
          {/* Carbs */}
          <MetricBlock
            icon={<Zap className="h-3 w-3" />}
            label="Carbs"
            value={summary.total_carbs_g.toFixed(0)}
            unit="g"
            sub={`${summary.avg_carbs_per_hour.toFixed(0)}g/h avg`}
            target={carbTarget.toFixed(0)}
            pct={carbPct}
            status={carbStatus}
          />

          {/* Water */}
          <MetricBlock
            icon={<Droplets className="h-3 w-3" />}
            label="Water"
            value={(summary.total_water_ml / 1000).toFixed(1)}
            unit="L"
            sub={`${(summary.avg_water_per_hour_ml / 1000 * 10).toFixed(1)}dl/h avg`}
            target={(waterTarget / 1000).toFixed(1)}
            pct={waterPct}
            status={waterStatus}
          />

          {/* Kcal */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <Flame className="h-3 w-3" />
              Total Kcal
            </div>
            <span className="text-[11px] font-medium tabular-nums">
              {summary.total_kcal.toFixed(0)}
              <span className="text-[9px] font-normal text-muted-foreground ml-0.5">kcal</span>
            </span>
          </div>

          {/* Sodium */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              Na
            </div>
            <span className="text-[11px] font-medium tabular-nums">
              {(summary.total_sodium_mg / 1000).toFixed(1)}
              <span className="text-[9px] font-normal text-muted-foreground ml-0.5">g</span>
            </span>
          </div>
        </div>

        {/* Event List */}
        <div className="px-4 py-2 border-b border-border">
          <div className="text-[9px] font-semibold tracking-widest uppercase text-muted-foreground">
            Schedule · {events.length} events
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-2 space-y-0.5">
            {Array.from(eventsByHour.entries()).map(([hour, evts]) => (
              <div key={hour}>
                <div className="px-2 py-1 text-[9px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Hour {hour + 1}
                </div>
                {evts.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center gap-2 px-2 py-1.5 hover:bg-muted transition-colors group"
                  >
                    <div
                      className="w-1 h-4 shrink-0"
                      style={{ backgroundColor: TYPE_COLOR[evt.type] }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-medium truncate">{evt.item_name}</div>
                      <div className="text-[9px] text-muted-foreground tabular-nums">
                        {fmtTime(evt.time_min)} · {evt.nutrition.carbs.toFixed(0)}g C
                        {evt.nutrition.water > 0 &&
                          ` · ${evt.nutrition.water.toFixed(0)}ml`}
                      </div>
                    </div>
                    <button
                      onClick={() => removeEventFromStrategy(plan.id, evt.id)}
                      className="opacity-0 group-hover:opacity-100 h-5 w-5 flex items-center justify-center text-muted-foreground hover:text-foreground"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </ScrollArea>

        {/* Actions */}
        <div className="p-4 border-t border-border space-y-2">
          {/* GPX Upload */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".gpx"
            className="hidden"
            onChange={handleGpxUpload}
          />
          {plan.gpx ? (
            <div className="flex items-center gap-2 px-2 py-1.5 bg-muted/30 border border-border">
              <div className="flex-1 min-w-0">
                <div className="text-[10px] font-medium truncate">{plan.gpx.filename}</div>
                <div className="text-[9px] text-muted-foreground">
                  {plan.gpx.total_distance_km.toFixed(1)}km · +{plan.gpx.total_elevation_gain_m}m
                </div>
              </div>
              <button
                onClick={() => setGpx(plan.id, null)}
                className="text-muted-foreground hover:text-foreground shrink-0"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3 w-3" />
              GPX hochladen
            </Button>
          )}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => generateStrategyForPlan(plan.id)}
          >
            <RefreshCw className="h-3 w-3" />
            Regenerate
          </Button>
          {onPacklist && (
            <Button className="w-full" onClick={onPacklist}>
              <ArrowRight className="h-3 w-3" />
              Packliste
            </Button>
          )}
          <Button variant="ghost" className="w-full" onClick={onBack}>
            <ArrowLeft className="h-3 w-3" />
            Back to Inventory
          </Button>
        </div>
      </aside>
    </div>
  );
}

function MetricBlock({
  icon,
  label,
  value,
  unit,
  sub,
  target,
  pct,
  status,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
  sub: string;
  target: string;
  pct: number;
  status: 'ok' | 'warn' | 'low';
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          {icon}
          {label}
        </div>
        <div className="flex items-center gap-1.5">
          {status !== 'ok' && (
            <AlertCircle
              className={cn('h-3 w-3', status === 'warn' ? 'text-amber-500' : 'text-red-500')}
            />
          )}
          <span className="text-[11px] font-medium tabular-nums">
            {value}
            <span className="text-[9px] font-normal text-muted-foreground ml-0.5">{unit}</span>
          </span>
        </div>
      </div>
      {/* Progress bar */}
      <div className="h-1 bg-muted overflow-hidden">
        <div
          className={cn(
            'h-full transition-all',
            status === 'ok' ? 'bg-foreground' : status === 'warn' ? 'bg-amber-500' : 'bg-red-500'
          )}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
      <div className="flex justify-between text-[9px] text-muted-foreground">
        <span>{sub}</span>
        <span>Target: {target}{unit}</span>
      </div>
    </div>
  );
}
