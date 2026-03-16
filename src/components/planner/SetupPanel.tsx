import { useState, useRef } from 'react';
import type { RaceSetup, RaceType, GpxData } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { estimateCalorieBurn, carbRangeForRaceType } from '@/lib/nutrition';
import { parseGpx } from '@/lib/gpx';
import { ArrowRight, Mountain, Clock, Thermometer, Zap, Droplets, Upload, X, FileCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

function estimateDuration(distance_km: number, elevation_m: number): number {
  // 6 min/km + 6 min/100m → 14.51km + 1056m ≈ 150min (2:30h)
  const raw = distance_km * 6 + (elevation_m / 100) * 6;
  return Math.max(30, Math.round(raw / 5) * 5);
}

interface SetupPanelProps {
  initialSetup: RaceSetup;
  onNext: (setup: RaceSetup) => void;
  onGpxLoad?: (gpx: GpxData) => void;
}

export function SetupPanel({ initialSetup, onNext, onGpxLoad }: SetupPanelProps) {
  const [setup, setSetup] = useState<RaceSetup>(initialSetup);
  const [gpxFile, setGpxFile] = useState<{ name: string; km: number; gain: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function update<K extends keyof RaceSetup>(key: K, value: RaceSetup[K]) {
    setSetup((s) => ({ ...s, [key]: value }));
  }

  function updateRoute(distance_km: number, elevation_m: number) {
    setSetup((s) => ({
      ...s,
      distance_km,
      elevation_m,
      duration_min: estimateDuration(distance_km, elevation_m),
    }));
  }

  function setRaceType(type: RaceType) {
    const range = carbRangeForRaceType(type);
    setSetup((s) => ({
      ...s,
      race_type: type,
      carb_target_g_per_hour: range.suggested,
    }));
  }

  function handleGpxUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target?.result as string;
        const gpx = parseGpx(text, setup.duration_min, file.name);
        const raceName = file.name.replace(/\.gpx$/i, '').replace(/[-_]/g, ' ');
        updateRoute(gpx.total_distance_km, gpx.total_elevation_gain_m);
        setSetup((s) => ({ ...s, name: raceName }));
        setGpxFile({ name: file.name, km: gpx.total_distance_km, gain: gpx.total_elevation_gain_m });
        onGpxLoad?.(gpx);
      } catch {
        // silently ignore
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const calorieBurn = estimateCalorieBurn(setup);
  const totalCarbsNeeded = (setup.carb_target_g_per_hour / 60) * setup.duration_min;
  const totalWaterNeeded = (setup.water_target_ml_per_hour / 60) * setup.duration_min;
  const carbRange = carbRangeForRaceType(setup.race_type);

  return (
    <div className="flex h-full overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-xl mx-auto p-8 space-y-7">

          {/* Training / Race Toggle */}
          <section>
            <SectionTitle>Mode</SectionTitle>
            <div className="flex gap-px mt-3">
              {(['training', 'race'] as RaceType[]).map((type) => (
                <button
                  key={type}
                  onClick={() => setRaceType(type)}
                  className={cn(
                    'flex-1 px-4 py-3 text-left border border-border transition-colors',
                    setup.race_type === type
                      ? 'bg-foreground text-background'
                      : 'hover:bg-muted'
                  )}
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider">
                    {type === 'training' ? 'Training' : 'Race'}
                  </div>
                  <div className={cn(
                    'text-[10px] mt-0.5',
                    setup.race_type === type ? 'text-background/60' : 'text-muted-foreground'
                  )}>
                    {type === 'training'
                      ? 'Zone 2–3 · Fettverbrennung + Carbs · 60g/h'
                      : 'Zone 3–4+ · Carb-dominant · 60–90g/h'}
                  </div>
                </button>
              ))}
            </div>
          </section>

          <div className="border-t border-border" />

          {/* GPX Upload — prominent section */}
          <section>
            <SectionTitle>GPX Route</SectionTitle>
            <input ref={fileInputRef} type="file" accept=".gpx" className="hidden" onChange={handleGpxUpload} />
            {gpxFile ? (
              <div className="mt-3 flex items-center gap-3 px-4 py-3 border border-border bg-muted/20">
                <FileCheck className="h-4 w-4 text-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-medium truncate">{gpxFile.name}</div>
                  <div className="text-[10px] text-muted-foreground tabular-nums">
                    {gpxFile.km.toFixed(1)}km · {gpxFile.gain.toFixed(0)}m D+
                  </div>
                </div>
                <button
                  onClick={() => setGpxFile(null)}
                  className="text-muted-foreground hover:text-foreground shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 w-full flex flex-col items-center justify-center gap-2 py-5 border border-dashed border-border hover:border-foreground hover:bg-muted/20 transition-colors"
              >
                <Upload className="h-5 w-5 text-muted-foreground" />
                <div className="text-[11px] text-muted-foreground">
                  GPX-Datei hochladen
                </div>
                <div className="text-[9px] text-muted-foreground/60">
                  Füllt Distanz, Höhenmeter und Name automatisch aus
                </div>
              </button>
            )}
          </section>

          <div className="border-t border-border" />

          {/* Nutrition Targets — shown early for quick access */}
          <section>
            <SectionTitle>Ziele</SectionTitle>
            <div className="space-y-3 mt-3">
              <NumField
                label={<><Zap className="h-3 w-3 inline mr-1" />Carbs / Stunde</>}
                value={setup.carb_target_g_per_hour} unit="g/h" min={20} max={120} step={5}
                onChange={(v) => update('carb_target_g_per_hour', v)}
                hint={
                  setup.carb_target_g_per_hour <= 60
                    ? `${carbRange.min}–${carbRange.max}g empfohlen · Single-Transporter (SGLT1)`
                    : `${carbRange.min}–${carbRange.max}g empfohlen · Dual-Transporter (Malto + Fructose)`
                }
                warnOutOfRange={
                  setup.carb_target_g_per_hour < carbRange.min ||
                  setup.carb_target_g_per_hour > carbRange.max
                }
              />
              <NumField
                label={<><Droplets className="h-3 w-3 inline mr-1" />Wasser / Stunde</>}
                value={setup.water_target_ml_per_hour} unit="ml/h" min={200} max={1500} step={50}
                onChange={(v) => update('water_target_ml_per_hour', v)}
              />
            </div>
          </section>

          <div className="border-t border-border" />

          {/* Race Info */}
          <section>
            <SectionTitle>Info</SectionTitle>
            <div className="space-y-3 mt-3">
              <FieldGrid>
                <Label className="text-[11px]">Name</Label>
                <Input
                  value={setup.name}
                  onChange={(e) => update('name', e.target.value)}
                  placeholder="Race / Activity name"
                />
              </FieldGrid>
              <FieldGrid>
                <Label className="text-[11px]">Startzeit</Label>
                <Input
                  type="time"
                  value={setup.start_time}
                  onChange={(e) => update('start_time', e.target.value)}
                  className="w-32"
                />
              </FieldGrid>
            </div>
          </section>

          <div className="border-t border-border" />

          {/* Distanz & Höhe */}
          <section>
            <div className="mb-3">
              <SectionTitle>Strecke</SectionTitle>
            </div>
            <div className="space-y-3">
              <NumField
                label={<><Mountain className="h-3 w-3 inline mr-1" />Distanz</>}
                value={setup.distance_km} unit="km" min={1} max={300} step={0.5}
                onChange={(v) => updateRoute(v, setup.elevation_m)}
              />
              <NumField
                label={<><Mountain className="h-3 w-3 inline mr-1" />Höhenmeter</>}
                value={setup.elevation_m} unit="m D+" min={0} max={12000} step={50}
                onChange={(v) => updateRoute(setup.distance_km, v)}
              />
              {/* Duration — read-only, estimated */}
              <div className="grid grid-cols-[1fr_auto] items-center gap-4">
                <Label className="text-[11px] flex items-center text-muted-foreground">
                  <Clock className="h-3 w-3 inline mr-1" />Dauer (est.)
                </Label>
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold tabular-nums w-24 text-right">
                    {Math.floor(setup.duration_min / 60)}h{' '}
                    {(setup.duration_min % 60).toString().padStart(2, '0')}
                  </span>
                  <span className="text-[10px] text-muted-foreground w-8">min</span>
                </div>
              </div>
              <NumField
                label={<><Thermometer className="h-3 w-3 inline mr-1" />Temperatur</>}
                value={setup.temperature_c} unit="°C" min={-10} max={45} step={1}
                onChange={(v) => update('temperature_c', v)}
              />
            </div>
          </section>
        </div>
      </div>

      {/* ── Right Panel ─────────────────────────────────────────────── */}
      <aside className="w-60 shrink-0 border-l border-border flex flex-col">
        <div className="px-4 py-2.5 border-b border-border">
          <div className="text-[9px] font-semibold tracking-widest uppercase text-muted-foreground">
            Schätzungen
          </div>
        </div>
        <div className="p-4 flex-1 space-y-4">
          <EstBlock label="Kalorienverbrauch" value={calorieBurn.toLocaleString()} unit="kcal"
            sub={`${setup.distance_km}km + ${setup.elevation_m}m`} />
          <EstBlock label="Carbs gesamt" value={totalCarbsNeeded.toFixed(0)} unit="g"
            sub={`${setup.carb_target_g_per_hour}g/h × ${(setup.duration_min / 60).toFixed(1)}h`} />
          <EstBlock label="Wasser gesamt" value={(totalWaterNeeded / 1000).toFixed(1)} unit="L"
            sub={`${setup.water_target_ml_per_hour}ml/h × ${(setup.duration_min / 60).toFixed(1)}h`} />

          <div className="border-t border-border pt-3">
            <div className="text-[10px] text-muted-foreground">Dauer</div>
            <div className="text-2xl font-bold tabular-nums mt-0.5">
              {Math.floor(setup.duration_min / 60)}h{' '}
              <span className="text-lg">{(setup.duration_min % 60).toString().padStart(2, '0')}</span>
              <span className="text-sm text-muted-foreground ml-0.5">min</span>
            </div>
          </div>

          {/* Carb range indicator */}
          <div className="border-t border-border pt-3">
            <div className="text-[9px] text-muted-foreground uppercase tracking-widest mb-1.5">
              Carb-Ziel vs. Empfehlung
            </div>
            <div className="h-1 bg-muted overflow-hidden relative">
              {/* range zone */}
              <div
                className="absolute h-full bg-muted-foreground/20"
                style={{
                  left: `${(carbRange.min / 120) * 100}%`,
                  width: `${((carbRange.max - carbRange.min) / 120) * 100}%`,
                }}
              />
              {/* current */}
              <div
                className={cn(
                  'absolute h-full w-0.5',
                  setup.carb_target_g_per_hour >= carbRange.min && setup.carb_target_g_per_hour <= carbRange.max
                    ? 'bg-foreground'
                    : 'bg-amber-500'
                )}
                style={{ left: `${Math.min(100, (setup.carb_target_g_per_hour / 120) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-[9px] text-muted-foreground mt-0.5">
              <span>{carbRange.min}g</span>
              <span className="font-medium text-foreground">{setup.carb_target_g_per_hour}g/h</span>
              <span>{carbRange.max}g</span>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-border">
          <Button className="w-full" onClick={() => onNext(setup)}>
            Inventory konfigurieren
            <ArrowRight className="h-3 w-3" />
          </Button>
        </div>
      </aside>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div className="text-[9px] font-semibold tracking-widest uppercase text-muted-foreground">{children}</div>;
}

function FieldGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-[120px_1fr] items-center gap-4">{children}</div>;
}

function NumField({
  label, value, unit, min, max, step, onChange, hint, warnOutOfRange,
}: {
  label: React.ReactNode; value: number; unit: string; min: number; max: number; step: number;
  onChange: (v: number) => void; hint?: string; warnOutOfRange?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <div className="grid grid-cols-[1fr_auto] items-center gap-4">
        <Label className="text-[11px]">{label}</Label>
        <div className="flex items-center gap-2">
          <Input
            type="number" value={value} min={min} max={max} step={step}
            className="w-24 text-right"
            onChange={(e) => onChange(parseFloat(e.target.value) || min)}
          />
          <span className="text-[10px] text-muted-foreground w-8">{unit}</span>
        </div>
      </div>
      {hint && (
        <div className={cn('text-[10px]', warnOutOfRange ? 'text-amber-600' : 'text-muted-foreground')}>
          {hint}
        </div>
      )}
    </div>
  );
}

function EstBlock({ label, value, unit, sub }: { label: string; value: string; unit: string; sub: string }) {
  return (
    <div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="flex items-baseline gap-1 mt-0.5">
        <span className="text-xl font-bold tabular-nums">{value}</span>
        <span className="text-[11px] text-muted-foreground">{unit}</span>
      </div>
      <div className="text-[10px] text-muted-foreground">{sub}</div>
    </div>
  );
}
