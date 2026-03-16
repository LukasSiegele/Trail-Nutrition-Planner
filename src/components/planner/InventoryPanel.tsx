import { useState } from 'react';
import type { FoodItem, RaceSetup } from '@/types';
import { TYPE_COLOR, DIY_GEL_FLASK_NUTRITION, computeAutoInventory } from '@/lib/nutrition';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowRight, ArrowLeft, Coffee, Droplets } from 'lucide-react';
import { cn } from '@/lib/utils';

interface InventoryPanelProps {
  initialInventory: FoodItem[];
  initialMode?: 'manual' | 'auto';
  initialAutoTypes?: string[];
  setup: RaceSetup;
  onNext: (inventory: FoodItem[], mode: 'manual' | 'auto', autoTypes: string[]) => void;
  onBack: () => void;
}

interface CatalogueItem {
  id: string;
  name: string;
  type: FoodItem['type'];
  unit_label: string;
  kcal: number;
  carbs: number;
  sodium: number;
  water: number;
}

const CATALOGUE: CatalogueItem[] = [
  { id: 'diy-gel-flask',  name: 'DIY Gel Flask',  type: 'diy-gel',   unit_label: '150ml Flask', kcal: 475,  carbs: 117, sodium: 148, water: 150 },
  { id: 'diy-drink-mix',  name: 'DIY Drink Mix',  type: 'drink-mix', unit_label: '500ml Flask', kcal: 160,  carbs: 40,  sodium: 148, water: 500 },
  { id: 'corny-hafer',    name: 'Corny Hafer',    type: 'bar',       unit_label: 'Riegel',      kcal: 185,  carbs: 20,  sodium: 80,  water: 0 },
  { id: 'corny-frucht',   name: 'Corny Frucht',   type: 'bar',       unit_label: 'Riegel',      kcal: 170,  carbs: 20,  sodium: 60,  water: 0 },
  { id: 'clif-bar',       name: 'Clif Bar',       type: 'bar',       unit_label: 'Riegel',      kcal: 240,  carbs: 44,  sodium: 150, water: 0 },
  { id: 'powerbar',       name: 'Powerbar',       type: 'bar',       unit_label: 'Riegel',      kcal: 200,  carbs: 42,  sodium: 100, water: 0 },
  { id: 'wasser-500',     name: 'Wasser',         type: 'water',     unit_label: '500ml',       kcal: 0,    carbs: 0,   sodium: 0,   water: 500 },
];

const AUTO_TYPE_OPTIONS: { id: string; label: string; sub: string; type: FoodItem['type'] | 'espresso' }[] = [
  { id: 'bar',        label: 'Riegel',     sub: '1/h · 20g Carbs',                type: 'bar' },
  { id: 'diy-gel',    label: 'Gel (DIY)',  sub: '1/h · 20g Carbs · 30ml',        type: 'diy-gel' },
  { id: 'espresso',   label: '↳ Espresso', sub: 'jede 2. Stunde · 63mg Koffein', type: 'diy-gel' },
  { id: 'drink-mix',  label: 'Drink Mix',  sub: '1/h · 20g Carbs · 250ml',       type: 'drink-mix' },
  { id: 'water',      label: 'Wasser',     sub: '350ml/h extra · total 600ml/h', type: 'water' },
];

function uid() { return `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

export function InventoryPanel({ initialInventory, initialMode, initialAutoTypes, setup, onNext, onBack }: InventoryPanelProps) {
  const [mode, setMode] = useState<'manual' | 'auto'>(initialMode ?? 'auto');

  // ── Manual mode state ──────────────────────────────────────────────────────
  const [counts, setCounts] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    CATALOGUE.forEach((c) => { init[c.id] = 0; });
    if (initialInventory.length > 0) {
      initialInventory.forEach((item) => {
        const match = CATALOGUE.find((c) => c.id === item.id || c.name === item.name);
        if (match) init[match.id] = item.count;
      });
    } else {
      init['diy-gel-flask'] = 2;
      init['diy-drink-mix'] = 2;
      init['corny-hafer'] = 3;
      init['wasser-500'] = 1;
    }
    return init;
  });
  const [drinkMixCarbs, setDrinkMixCarbs] = useState(40);
  const [espressoPerFlask, setEspressoPerFlask] = useState(0);

  // ── Auto mode state ────────────────────────────────────────────────────────
  const [autoTypes, setAutoTypes] = useState<string[]>(
    initialAutoTypes ?? ['bar', 'diy-gel', 'drink-mix', 'water']
  );

  function toggleAutoType(id: string) {
    setAutoTypes((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  }

  function setCount(id: string, val: number) {
    setCounts((prev) => ({ ...prev, [id]: Math.max(0, val) }));
  }

  // ── Manual inventory builder ───────────────────────────────────────────────
  function buildManualInventory(): FoodItem[] {
    return CATALOGUE.flatMap((c) => {
      const count = counts[c.id] ?? 0;
      if (count === 0) return [];
      const carbs = c.id === 'diy-drink-mix' ? drinkMixCarbs : c.carbs;
      const caffeine_mg = c.id === 'diy-gel-flask' && espressoPerFlask > 0
        ? espressoPerFlask * 63 : undefined;
      const item: FoodItem = {
        id: uid(),
        name: c.id === 'diy-gel-flask' && espressoPerFlask > 0
          ? `DIY Gel (+${espressoPerFlask}× Espresso)` : c.name,
        type: c.type,
        unit_label: c.unit_label,
        count,
        nutrition_per_unit: {
          kcal: c.id === 'diy-drink-mix' ? Math.round(carbs * 4) : c.kcal,
          carbs,
          sodium: c.sodium,
          water: c.id === 'diy-gel-flask' && espressoPerFlask > 0
            ? c.water + espressoPerFlask * 30 : c.water,
          caffeine_mg,
        },
      };
      return [item];
    });
  }

  // ── Derived totals ─────────────────────────────────────────────────────────
  const manualItems = buildManualInventory();
  const manualTotalCarbs = manualItems.reduce((s, i) => s + i.nutrition_per_unit.carbs * i.count, 0);
  const manualTotalWater = manualItems.reduce((s, i) => s + i.nutrition_per_unit.water * i.count, 0);
  const manualTotalKcal  = manualItems.reduce((s, i) => s + i.nutrition_per_unit.kcal * i.count, 0);
  const manualTotalUnits = manualItems.reduce((s, i) => s + i.count, 0);

  const durationH = setup.duration_min / 60;
  const neededCarbs = setup.carb_target_g_per_hour * durationH;
  const neededWaterL = (setup.water_target_ml_per_hour / 1000) * durationH;
  const carbCoverage = neededCarbs > 0 ? (manualTotalCarbs / neededCarbs) * 100 : 0;
  const waterCoverage = neededWaterL > 0 ? (manualTotalWater / 1000 / neededWaterL) * 100 : 0;

  // Auto mode recommendation
  const autoItems = computeAutoInventory(setup, autoTypes);
  const autoTotalCarbs = autoItems.reduce((s, i) => s + i.nutrition_per_unit.carbs * i.count, 0);
  const autoTotalWater = autoItems.reduce((s, i) => s + i.nutrition_per_unit.water * i.count, 0);
  const autoCarbsPerH = durationH > 0 ? autoTotalCarbs / durationH : 0;
  const autoWaterPerH = durationH > 0 ? autoTotalWater / durationH : 0;

  function handleNext() {
    if (mode === 'auto') {
      onNext(autoItems, 'auto', autoTypes);
    } else {
      onNext(buildManualInventory(), 'manual', []);
    }
  }

  return (
    <div className="flex h-full overflow-hidden">
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Mode Toggle */}
        <div className="flex border-b border-border shrink-0">
          {(['auto', 'manual'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                'flex-1 px-4 py-2.5 text-left border-r border-border transition-colors',
                mode === m ? 'bg-foreground text-background' : 'hover:bg-muted'
              )}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider">
                {m === 'manual' ? 'Manual' : 'Auto'}
              </div>
              <div className={cn('text-[10px] mt-0.5', mode === m ? 'text-background/60' : 'text-muted-foreground')}>
                {m === 'manual'
                  ? 'Genaue Mengen festlegen'
                  : 'Idealmengen automatisch berechnen'}
              </div>
            </button>
          ))}
          <div className="flex-1" />
        </div>

        {mode === 'manual' ? (
          <>
            {/* Column header */}
            <div className="grid grid-cols-[1fr_auto] items-center px-6 py-2 border-b border-border bg-muted/30 shrink-0">
              <span className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">Item</span>
              <span className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground pr-2">Anzahl</span>
            </div>

            <div className="flex-1 overflow-y-auto">
              {/* DIY */}
              <SectionHeader label="DIY" />
              <ItemRow
                cat={CATALOGUE[0]} count={counts['diy-gel-flask']}
                onChange={(v) => setCount('diy-gel-flask', v)}
                extra={<div className="text-[10px] text-muted-foreground">{DIY_GEL_FLASK_NUTRITION.carbs}g C · {DIY_GEL_FLASK_NUTRITION.kcal} kcal · 150ml</div>}
              />

              {counts['diy-gel-flask'] > 0 && (
                <div className="flex items-center gap-3 px-6 py-2 bg-muted/20 border-b border-border">
                  <Coffee className="h-3 w-3 text-muted-foreground shrink-0" />
                  <span className="text-[10px] text-muted-foreground flex-1">Espresso / Flask</span>
                  <div className="flex items-center border border-border">
                    <button onClick={() => setEspressoPerFlask(Math.max(0, espressoPerFlask - 1))}
                      className="px-2.5 py-1 text-[12px] leading-none hover:bg-muted">−</button>
                    <span className="px-3 text-[11px] tabular-nums font-medium min-w-[28px] text-center">{espressoPerFlask}</span>
                    <button onClick={() => setEspressoPerFlask(espressoPerFlask + 1)}
                      className="px-2.5 py-1 text-[12px] leading-none hover:bg-muted">+</button>
                  </div>
                  {espressoPerFlask > 0 && (
                    <span className="text-[10px] text-muted-foreground">
                      {espressoPerFlask * 63}mg / Flask · +{espressoPerFlask * 30}ml
                    </span>
                  )}
                </div>
              )}

              <ItemRow
                cat={CATALOGUE[1]} count={counts['diy-drink-mix']}
                onChange={(v) => setCount('diy-drink-mix', v)}
                extra={
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    <Droplets className="h-3 w-3" />
                    <span>Carbs/Flask:</span>
                    <Input type="number" value={drinkMixCarbs} min={10} max={100} step={5}
                      className="w-14 h-6 text-[11px] text-right"
                      onChange={(e) => setDrinkMixCarbs(parseInt(e.target.value) || 40)} />
                    <span>g · 500ml</span>
                  </div>
                }
              />

              {/* Riegel */}
              <SectionHeader label="Riegel" />
              {CATALOGUE.filter((c) => c.type === 'bar').map((c) => (
                <ItemRow key={c.id} cat={c} count={counts[c.id]} onChange={(v) => setCount(c.id, v)}
                  extra={<div className="text-[10px] text-muted-foreground tabular-nums">{c.carbs}g C · {c.kcal} kcal</div>}
                />
              ))}

              {/* Wasser */}
              <SectionHeader label="Wasser" />
              <ItemRow cat={CATALOGUE[6]} count={counts['wasser-500']}
                onChange={(v) => setCount('wasser-500', v)}
                extra={<div className="text-[10px] text-muted-foreground">500ml Flasche</div>}
              />
            </div>

            <div className="px-6 py-2 border-t border-border shrink-0">
              <span className="text-[10px] text-muted-foreground">
                {manualTotalUnits} Einheiten · {manualTotalCarbs.toFixed(0)}g Carbs · {(manualTotalWater / 1000).toFixed(1)}L
              </span>
            </div>
          </>
        ) : (
          /* ── Auto Mode ──────────────────────────────────────────────────── */
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-lg mx-auto p-6 space-y-1">
              <div className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground mb-4">
                Verfügbare Arten auswählen
              </div>

              {AUTO_TYPE_OPTIONS.map((opt) => {
                const isEspresso = opt.id === 'espresso';
                const gelSelected = autoTypes.includes('diy-gel');
                const checked = autoTypes.includes(opt.id);
                const disabled = isEspresso && !gelSelected;

                return (
                  <button
                    key={opt.id}
                    disabled={disabled}
                    onClick={() => !disabled && toggleAutoType(opt.id)}
                    className={cn(
                      'w-full flex items-center gap-3 px-4 py-3 border border-border transition-colors text-left',
                      isEspresso && 'ml-4 w-[calc(100%-1rem)]',
                      checked && !disabled ? 'bg-foreground text-background' : 'hover:bg-muted',
                      disabled && 'opacity-30 cursor-not-allowed'
                    )}
                  >
                    {/* Color dot */}
                    <div
                      className="w-2 h-2 shrink-0"
                      style={{
                        backgroundColor: opt.type === 'espresso'
                          ? '#222'
                          : TYPE_COLOR[opt.type as FoodItem['type']],
                      }}
                    />
                    <div className="flex-1">
                      <div className="text-[11px] font-semibold">{opt.label}</div>
                      <div className={cn('text-[10px]', checked && !disabled ? 'text-background/60' : 'text-muted-foreground')}>
                        {opt.sub}
                      </div>
                    </div>
                    {/* Checkbox */}
                    <div className={cn(
                      'w-4 h-4 border shrink-0 flex items-center justify-center',
                      checked && !disabled ? 'border-background bg-background' : 'border-border'
                    )}>
                      {checked && !disabled && (
                        <div className="w-2 h-2 bg-foreground" />
                      )}
                    </div>
                  </button>
                );
              })}

              <div className="pt-4 border-t border-border mt-4">
                <div className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground mb-3">
                  Schema pro Stunde
                </div>
                <div className="space-y-1 text-[11px] text-muted-foreground">
                  {autoTypes.includes('bar') && <div>· 1 Riegel → 20g Carbs</div>}
                  {autoTypes.includes('diy-gel') && <div>· 1 Gel → 20g Carbs{autoTypes.includes('espresso') ? ' · Espresso jede 2. Stunde' : ''}</div>}
                  {autoTypes.includes('drink-mix') && <div>· Drink Mix 250ml → 20g Carbs</div>}
                  {autoTypes.includes('water') && <div>· Wasser 350ml extra</div>}
                  <div className="pt-2 font-medium text-foreground">
                    Gesamt: {(
                      (autoTypes.includes('bar') ? 20 : 0) +
                      (autoTypes.includes('diy-gel') ? 20 : 0) +
                      (autoTypes.includes('drink-mix') ? 20 : 0)
                    )}g Carbs/h · {(
                      (autoTypes.includes('drink-mix') ? 250 : 0) +
                      (autoTypes.includes('water') ? 350 : 0)
                    )}ml Wasser/h
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Right Panel ───────────────────────────────────────────────────── */}
      <aside className="w-60 shrink-0 border-l border-border flex flex-col">
        <div className="px-4 py-2.5 border-b border-border">
          <div className="text-[9px] font-semibold tracking-widest uppercase text-muted-foreground">
            {mode === 'manual' ? 'Coverage' : 'Empfehlung'}
          </div>
        </div>

        {mode === 'manual' ? (
          <div className="p-4 flex-1 space-y-4 overflow-y-auto">
            <CoverageBlock label="Carbs" have={manualTotalCarbs} need={neededCarbs} unit="g" pct={carbCoverage} />
            <CoverageBlock label="Wasser" have={manualTotalWater / 1000} need={neededWaterL} unit="L" pct={waterCoverage} decimals={1} />
            <div className="border-t border-border pt-3 space-y-2">
              <div>
                <div className="text-[10px] text-muted-foreground">Gesamt Kcal</div>
                <div className="text-xl font-bold tabular-nums">{manualTotalKcal}<span className="text-[10px] font-normal text-muted-foreground ml-0.5">kcal</span></div>
              </div>
              {espressoPerFlask > 0 && counts['diy-gel-flask'] > 0 && (
                <div>
                  <div className="text-[10px] text-muted-foreground flex items-center gap-1"><Coffee className="h-3 w-3" />Koffein total</div>
                  <div className="text-xl font-bold tabular-nums">{espressoPerFlask * 63 * counts['diy-gel-flask']}<span className="text-[10px] font-normal text-muted-foreground ml-0.5">mg</span></div>
                </div>
              )}
            </div>
            {manualTotalUnits > 0 && carbCoverage < 80 && (
              <div className="text-[10px] text-amber-600 border border-amber-200 bg-amber-50 p-2.5">
                Carb-Coverage unter 80% — mehr DIY Gel Flasks oder Riegel mitnehmen.
              </div>
            )}
          </div>
        ) : (
          /* Auto mode: show recommended quantities */
          <div className="p-4 flex-1 space-y-4 overflow-y-auto">
            <div className="text-[10px] text-muted-foreground">
              Für {durationH.toFixed(1)}h · {Math.ceil(durationH)} Stunden
            </div>

            {autoItems.length === 0 ? (
              <div className="text-[10px] text-muted-foreground">
                Mindestens einen Typ auswählen.
              </div>
            ) : (
              autoItems.map((item) => (
                <div key={item.id} className="flex items-center gap-3">
                  <div className="w-1 h-8 shrink-0" style={{ backgroundColor: TYPE_COLOR[item.type] }} />
                  <div className="flex-1">
                    <div className="text-[11px] font-medium">{item.name}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {item.nutrition_per_unit.carbs > 0 && `${(item.nutrition_per_unit.carbs * item.count).toFixed(0)}g C · `}
                      {item.nutrition_per_unit.water > 0 && `${(item.nutrition_per_unit.water * item.count / 1000).toFixed(1)}L · `}
                      {item.unit_label}
                    </div>
                  </div>
                  <div className="text-[18px] font-bold tabular-nums shrink-0">{item.count}</div>
                </div>
              ))
            )}

            {autoItems.length > 0 && (
              <div className="border-t border-border pt-3 space-y-1">
                <div className="text-[10px] text-muted-foreground">Ø pro Stunde</div>
                <div className="text-[11px] font-medium tabular-nums">
                  {autoCarbsPerH.toFixed(0)}g Carbs/h · {autoWaterPerH.toFixed(0)}ml/h
                </div>
              </div>
            )}
          </div>
        )}

        <div className="p-4 border-t border-border space-y-2">
          <Button variant="outline" className="w-full" onClick={onBack}><ArrowLeft className="h-3 w-3" />Back</Button>
          <Button
            className="w-full"
            onClick={handleNext}
            disabled={mode === 'manual' ? manualTotalUnits === 0 : autoTypes.filter(t => t !== 'espresso').length === 0}
          >
            Strategie generieren<ArrowRight className="h-3 w-3" />
          </Button>
        </div>
      </aside>
    </div>
  );
}

function SectionHeader({ label }: { label: string }) {
  return (
    <div className="px-6 py-1.5 border-b border-border bg-muted/20">
      <span className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">{label}</span>
    </div>
  );
}

function ItemRow({ cat, count, onChange, extra }: {
  cat: CatalogueItem; count: number; onChange: (v: number) => void; extra?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-6 py-2.5 border-b border-border hover:bg-muted/10">
      <div className="w-1 h-8 shrink-0" style={{ backgroundColor: TYPE_COLOR[cat.type] }} />
      <div className="flex-1 min-w-0">
        <div className="text-[11px] font-medium">{cat.name}</div>
        {extra}
      </div>
      <div className="flex items-center border border-border shrink-0">
        <button onClick={() => onChange(count - 1)} className="px-2.5 py-1.5 text-[13px] leading-none hover:bg-muted">−</button>
        <Input type="number" value={count} min={0} max={20}
          className="w-10 text-center text-[12px] font-semibold border-0 border-x border-border h-auto py-1.5 focus-visible:ring-0"
          onChange={(e) => onChange(parseInt(e.target.value) || 0)} />
        <button onClick={() => onChange(count + 1)} className="px-2.5 py-1.5 text-[13px] leading-none hover:bg-muted">+</button>
      </div>
    </div>
  );
}

function CoverageBlock({ label, have, need, unit, pct, decimals = 0 }: {
  label: string; have: number; need: number; unit: string; pct: number; decimals?: number;
}) {
  const ok = pct >= 90; const warn = pct >= 70;
  return (
    <div className="space-y-1">
      <div className="flex justify-between">
        <span className="text-[10px] text-muted-foreground">{label}</span>
        <span className={cn('text-[10px] font-semibold', ok ? 'text-foreground' : warn ? 'text-amber-600' : 'text-red-500')}>{pct.toFixed(0)}%</span>
      </div>
      <div className="h-1 bg-muted overflow-hidden">
        <div className={cn('h-full', ok ? 'bg-foreground' : warn ? 'bg-amber-500' : 'bg-red-500')} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground tabular-nums">
        <span>Hab: {have.toFixed(decimals)}{unit}</span>
        <span>Brauche: ~{need.toFixed(decimals)}{unit}</span>
      </div>
    </div>
  );
}
