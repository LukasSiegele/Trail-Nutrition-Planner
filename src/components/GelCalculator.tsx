import { useState, useMemo } from 'react';
import { useStore } from '@/store';
import {
  DEFAULT_INGREDIENTS,
  DEFAULT_AMOUNTS,
  calcGelNutrition,
  GEL_DRY_TOTAL_1X,
  GEL_DRY_TOTAL_FLASK,
  GEL_DRY_TOTAL_2FLASK,
  DRINKmix_DRY_TOTAL_1X,
} from '@/lib/nutrition';
import type { GelIngredient, GelRecipe, GelMode } from '@/types';
import { FlaskViz3D } from './FlaskViz3D';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { FlaskConical, Trash2, Coffee, Save } from 'lucide-react';
import { cn } from '@/lib/utils';

function genRecipeId() {
  return `recipe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

const BASE_INGREDIENTS: GelIngredient[] = DEFAULT_INGREDIENTS.map((ing, i) => ({
  ...ing,
  id: `base-${i}`,
  amount: DEFAULT_AMOUNTS[ing.name] ?? 0,
}));

const ESPRESSO_WATER_ML = 30;
const ESPRESSO_CAFFEINE_MG = 63;

interface BatchPreset { label: string; sublabel: string; dryG: number }

type TabMode = 'drink-mix' | 'gel' | 'recipes';

export function GelCalculator() {
  const { gelRecipes, addGelRecipe, deleteGelRecipe } = useStore();
  const [activeTab, setActiveTab] = useState<TabMode>('gel');
  // Sub-mode inside Rezepte tab
  const [recipeSubMode, setRecipeSubMode] = useState<'gel' | 'drink-mix'>('gel');

  const [totalDryG, setTotalDryG] = useState(GEL_DRY_TOTAL_1X);
  const [ikeaBoxG, setIkeaBoxG] = useState(500);
  const [espressoShots, setEspressoShots] = useState(0);
  const [showCaffeine, setShowCaffeine] = useState(false);
  const [recipeName, setRecipeName] = useState('DIY Gel');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Effective mode for ingredient calculation
  const isGelMode =
    activeTab === 'gel' || (activeTab === 'recipes' && recipeSubMode === 'gel');

  const presets: BatchPreset[] = useMemo(() => {
    if (isGelMode) {
      return [
        { label: '1× Portion', sublabel: `${GEL_DRY_TOTAL_1X}g`,    dryG: GEL_DRY_TOTAL_1X },
        { label: '1× Flask',   sublabel: '150ml',                     dryG: GEL_DRY_TOTAL_FLASK },
        { label: '2× Flask',   sublabel: '300ml',                     dryG: GEL_DRY_TOTAL_2FLASK },
      ];
    }
    return [
      { label: '1× Portion', sublabel: `${DRINKmix_DRY_TOTAL_1X}g`, dryG: DRINKmix_DRY_TOTAL_1X },
      { label: 'IKEA Box',   sublabel: `${ikeaBoxG}g`,               dryG: ikeaBoxG },
    ];
  }, [isGelMode, ikeaBoxG]);

  const baseTotal = isGelMode ? GEL_DRY_TOTAL_1X : DRINKmix_DRY_TOTAL_1X;
  const scale = baseTotal > 0 ? totalDryG / baseTotal : 1;

  const activeBase = isGelMode
    ? BASE_INGREDIENTS
    : BASE_INGREDIENTS.filter((i) => i.name !== 'Pectin' && i.name !== 'Wasser');

  const scaledIngredients = activeBase.map((ing) => ({
    ...ing,
    amount: parseFloat((ing.amount * scale).toFixed(2)),
  }));

  const dryIngredients = scaledIngredients.filter((i) => i.name !== 'Wasser');
  const dryNutrition = calcGelNutrition(dryIngredients);

  const waterMl = isGelMode ? parseFloat((DEFAULT_AMOUNTS['Wasser'] * scale).toFixed(1)) : 0;
  const espressoWaterMl = espressoShots * ESPRESSO_WATER_ML;
  const espressoCaffeineMg = espressoShots * ESPRESSO_CAFFEINE_MG;
  const totalWaterMl = waterMl + espressoWaterMl;
  const totalNutrition = { ...dryNutrition, water: totalWaterMl, caffeine_mg: espressoCaffeineMg };

  const maltoCarbs = DEFAULT_AMOUNTS['Maltodextrin'] * 0.95;
  const fructoseCarbs = DEFAULT_AMOUNTS['Fructose'];
  const ratio = fructoseCarbs > 0 ? maltoCarbs / fructoseCarbs : null;
  const idealRatio = ratio !== null && Math.abs(ratio - 2) < 0.4;

  const sliderMax = isGelMode ? 400 : Math.max(ikeaBoxG * 1.2, 600);
  const vizFlaskCount = isGelMode ? Math.max(1, Math.round(totalDryG / GEL_DRY_TOTAL_FLASK)) : 1;

  function switchTab(tab: TabMode) {
    if (tab === activeTab) return;
    if (tab !== 'recipes') {
      setTotalDryG(tab === 'gel' ? GEL_DRY_TOTAL_1X : DRINKmix_DRY_TOTAL_1X);
      setShowCaffeine(false);
      setEspressoShots(0);
    }
    setActiveTab(tab);
  }

  function switchRecipeSubMode(mode: 'gel' | 'drink-mix') {
    if (mode === recipeSubMode) return;
    setTotalDryG(mode === 'gel' ? GEL_DRY_TOTAL_1X : DRINKmix_DRY_TOTAL_1X);
    setShowCaffeine(false);
    setEspressoShots(0);
    setRecipeSubMode(mode);
  }

  function saveRecipe() {
    const mode: GelMode = isGelMode ? 'gel' : 'drink-mix';
    const recipe: GelRecipe = {
      id: genRecipeId(),
      name: recipeName,
      mode,
      ingredients: scaledIngredients,
      nutrition: totalNutrition,
      portions: 1,
      created: new Date().toISOString(),
    };
    addGelRecipe(recipe);
    setSelectedId(recipe.id);
  }

  function loadRecipe(id: string) {
    const r = gelRecipes.find((r) => r.id === id);
    if (!r) return;
    if (activeTab === 'recipes') {
      setRecipeSubMode(r.mode === 'gel' ? 'gel' : 'drink-mix');
    } else {
      switchTab(r.mode === 'gel' ? 'gel' : 'drink-mix');
    }
    const dry = r.ingredients.filter((i) => i.name !== 'Wasser');
    setTotalDryG(dry.reduce((s, i) => s + i.amount, 0));
    setSelectedId(id);
    setRecipeName(r.name);
  }

  // ── Shared calc body (used in all three tabs) ─────────────────────────────
  const calcBody = (
    <>
      {/* Batch Slider + Presets */}
      <div className="px-5 pt-5 pb-4 border-b border-border space-y-4 shrink-0">
        <div className="text-[9px] font-semibold tracking-widest uppercase text-muted-foreground">
          Gesamtmenge Trockenmix
        </div>
        <div className="flex gap-px flex-wrap">
          {presets.map((p) => (
            <button
              key={p.label}
              onClick={() => setTotalDryG(p.dryG)}
              className={cn(
                'flex-1 px-2 py-2 text-left border border-border transition-colors min-w-[80px]',
                Math.abs(totalDryG - p.dryG) < 0.1
                  ? 'bg-foreground text-background border-foreground'
                  : 'hover:bg-muted'
              )}
            >
              <div className="text-[11px] font-medium">{p.label}</div>
              <div className={cn('text-[10px]', Math.abs(totalDryG - p.dryG) < 0.1 ? 'text-background/60' : 'text-muted-foreground')}>
                {p.sublabel}
              </div>
            </button>
          ))}
          <div className="flex items-center gap-1.5 px-3 border border-border">
            <span className="text-[9px] text-muted-foreground uppercase tracking-wider shrink-0">Custom</span>
            <Input
              type="number" value={totalDryG} min={0} max={sliderMax} step={0.1}
              className="w-20 text-right text-[11px] border-0 px-0 focus-visible:ring-0 h-auto"
              onChange={(e) => setTotalDryG(parseFloat(e.target.value) || 0)}
            />
            <span className="text-[10px] text-muted-foreground">g</span>
          </div>
          {!isGelMode && (
            <div className="flex items-center gap-1.5 px-3 border border-border">
              <span className="text-[9px] text-muted-foreground uppercase tracking-wider shrink-0">Box</span>
              <Input
                type="number" value={ikeaBoxG} min={100} max={5000} step={50}
                className="w-20 text-right text-[11px] border-0 px-0 focus-visible:ring-0 h-auto"
                onChange={(e) => setIkeaBoxG(parseInt(e.target.value) || 500)}
              />
              <span className="text-[10px] text-muted-foreground">g</span>
            </div>
          )}
        </div>
        <div className="relative py-2">
          <input
            type="range" min={0} max={sliderMax} step={0.5} value={totalDryG}
            onChange={(e) => setTotalDryG(parseFloat(e.target.value))}
            className="w-full h-px appearance-none bg-border cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:bg-foreground [&::-webkit-slider-thumb]:cursor-pointer"
          />
          {presets.map((p) => (
            <div
              key={p.label}
              className="absolute top-0 flex flex-col items-center pointer-events-none"
              style={{ left: `${(p.dryG / sliderMax) * 100}%`, transform: 'translateX(-50%)' }}
            >
              <div className="w-px h-2 bg-border" />
              <span className="text-[8px] text-muted-foreground mt-5 whitespace-nowrap">{p.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Espresso */}
      {showCaffeine && isGelMode && (
        <div className="px-5 py-3 border-b border-border bg-muted/30 flex items-center gap-4 shrink-0">
          <Coffee className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="text-[11px] text-muted-foreground">Espresso Shots in Flask</span>
          <div className="flex items-center border border-border">
            <button onClick={() => setEspressoShots(Math.max(0, espressoShots - 1))}
              className="px-2.5 py-1 text-[11px] hover:bg-muted">−</button>
            <span className="px-3 text-[11px] tabular-nums font-medium">{espressoShots}</span>
            <button onClick={() => setEspressoShots(espressoShots + 1)}
              className="px-2.5 py-1 text-[11px] hover:bg-muted">+</button>
          </div>
          <span className="text-[10px] text-muted-foreground">= {espressoCaffeineMg}mg · +{espressoWaterMl}ml</span>
        </div>
      )}

      {/* Ingredient Table */}
      <ScrollArea className="flex-1">
        <div className="px-5 py-2">
          <div className="grid grid-cols-[1fr_auto_auto] gap-4 pb-1 mb-1 border-b border-border">
            <span className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">Zutat</span>
            <span className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground text-right w-20">Menge</span>
            <span className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground text-right w-24">Carbs / Kcal</span>
          </div>
          {scaledIngredients.map((ing) => {
            const carbs = (ing.carbs_per_100g * ing.amount) / 100;
            const kcal  = (ing.kcal_per_100g  * ing.amount) / 100;
            const total = scaledIngredients.reduce((s, i) => s + i.amount, 0) || 1;
            const barPct = Math.min(100, (ing.amount / total) * 100);
            return (
              <div key={ing.id} className="grid grid-cols-[1fr_auto_auto] gap-4 items-center py-2 border-b border-border last:border-0">
                <div>
                  <div className="text-[11px] font-medium">{ing.name}</div>
                  {ing.notes && <div className="text-[9px] text-muted-foreground">{ing.notes}</div>}
                  <div className="mt-1 h-0.5 bg-muted w-full overflow-hidden">
                    <div className="h-full bg-foreground/40" style={{ width: `${barPct}%` }} />
                  </div>
                </div>
                <div className="text-right w-20">
                  <span className="text-[13px] font-semibold tabular-nums">{ing.amount.toFixed(2)}</span>
                  <span className="text-[10px] text-muted-foreground ml-0.5">g</span>
                </div>
                <div className="text-right w-24 text-[10px] text-muted-foreground tabular-nums">
                  {carbs > 0 && <div>{carbs.toFixed(1)}g C</div>}
                  {kcal  > 0 && <div>{kcal.toFixed(0)} kcal</div>}
                </div>
              </div>
            );
          })}
          {isGelMode && (
            <div className="grid grid-cols-[1fr_auto_auto] gap-4 items-center py-2 border-b border-border">
              <div>
                <div className="text-[11px] font-medium text-muted-foreground">Wasser</div>
                <div className="text-[9px] text-muted-foreground">separat hinzufügen</div>
              </div>
              <div className="text-right w-20">
                <span className="text-[13px] font-semibold tabular-nums text-muted-foreground">{waterMl.toFixed(1)}</span>
                <span className="text-[10px] text-muted-foreground ml-0.5">ml</span>
              </div>
              <div className="w-24" />
            </div>
          )}
          {showCaffeine && isGelMode && espressoShots > 0 && (
            <div className="grid grid-cols-[1fr_auto_auto] gap-4 items-center py-2 border-b border-border">
              <div>
                <div className="text-[11px] font-medium text-muted-foreground">
                  Espresso ({espressoShots} Shot{espressoShots > 1 ? 's' : ''})
                </div>
                <div className="text-[9px] text-muted-foreground">{espressoCaffeineMg}mg Koffein</div>
              </div>
              <div className="text-right w-20">
                <span className="text-[13px] font-semibold tabular-nums text-muted-foreground">{espressoWaterMl}</span>
                <span className="text-[10px] text-muted-foreground ml-0.5">ml</span>
              </div>
              <div className="w-24" />
            </div>
          )}
        </div>
      </ScrollArea>
    </>
  );

  // ── Right panel: nutrition + viz ─────────────────────────────────────────
  const nutritionPanel = (
    <>
      <div className="px-4 py-2.5 border-b border-border">
        <div className="text-[9px] font-semibold tracking-widest uppercase text-muted-foreground mb-2.5">
          Nährwerte
        </div>
        <div className="space-y-1">
          <BigStat label="Carbs" value={totalNutrition.carbs.toFixed(1)} unit="g" />
          <BigStat label="Kcal"  value={totalNutrition.kcal.toFixed(0)}  unit="kcal" />
          <StatRow label="Natrium"    value={totalNutrition.sodium.toFixed(0)} unit="mg" />
          {isGelMode && (
            <StatRow label="Gesamtwasser" value={totalWaterMl.toFixed(0)} unit="ml" />
          )}
          {espressoCaffeineMg > 0 && (
            <StatRow label="Koffein" value={espressoCaffeineMg.toFixed(0)} unit="mg" />
          )}
          <StatRow label="Trockenmix" value={totalDryG.toFixed(1)} unit="g" />
          <StatRow label="Skalierung" value={`×${scale.toFixed(2)}`} unit="" />
        </div>
      </div>
      {ratio !== null && (
        <div className="px-4 py-2.5 border-b border-border">
          <div className="text-[9px] font-semibold tracking-widest uppercase text-muted-foreground mb-1.5">
            Glukose : Fruktose
          </div>
          <div className="flex items-center gap-2">
            <span className={cn('text-base font-bold tabular-nums', idealRatio ? 'text-foreground' : 'text-amber-600')}>
              1 : {(1 / ratio).toFixed(2)}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {idealRatio ? '✓ 1:0.5 ideal' : 'Ziel: 1:0.5'}
            </span>
          </div>
          <div className="mt-1.5 h-1 bg-muted overflow-hidden">
            <div className="h-full bg-foreground"
              style={{ width: `${(maltoCarbs / (maltoCarbs + fructoseCarbs)) * 100}%` }} />
          </div>
          <div className="flex justify-between text-[9px] text-muted-foreground mt-0.5">
            <span>Glukose {(maltoCarbs * scale).toFixed(0)}g</span>
            <span>Fruktose {(fructoseCarbs * scale).toFixed(0)}g</span>
          </div>
        </div>
      )}
      <div className="flex-1 flex items-center justify-center overflow-hidden p-3">
        <FlaskViz3D
          mode={isGelMode ? 'gel' : 'drink-mix'}
          flaskCount={vizFlaskCount}
        />
      </div>
    </>
  );

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <div className="px-5 py-2.5 border-b border-border flex items-center gap-4">
        <FlaskConical className="h-4 w-4 text-muted-foreground shrink-0" />

        {/* Mode tabs */}
        <div className="flex items-center border border-border">
          {([['drink-mix', 'Drink Mix'], ['gel', 'Gel'], ['recipes', 'Rezepte']] as const).map(([tab, label]) => (
            <button
              key={tab}
              onClick={() => switchTab(tab)}
              className={cn(
                'px-3 py-1 text-[11px] transition-colors border-r border-border last:border-r-0',
                activeTab === tab ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab !== 'recipes' && (
          <span className="text-[10px] text-muted-foreground">
            {activeTab === 'gel' ? 'Flask · Wasser separat hinzufügen' : 'Trockenmix · Wasser separat beim Trinken'}
          </span>
        )}

        {/* Caffeine toggle (gel modes only) */}
        {isGelMode && (
          <button
            onClick={() => setShowCaffeine(!showCaffeine)}
            className={cn(
              'ml-auto flex items-center gap-1.5 px-2.5 py-1 text-[10px] border border-border transition-colors',
              showCaffeine ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Coffee className="h-3 w-3" />
            Espresso
          </button>
        )}
      </div>

      {/* ── Drink Mix / Gel Tabs ─────────────────────────────────────── */}
      {activeTab !== 'recipes' && (
        <div className="flex flex-1 min-w-0 overflow-hidden">
          <div className="flex-1 flex flex-col overflow-hidden">
            {calcBody}
          </div>
          <aside className="w-56 shrink-0 border-l border-border flex flex-col">
            {nutritionPanel}
          </aside>
        </div>
      )}

      {/* ── Recipes Tab ──────────────────────────────────────────────── */}
      {activeTab === 'recipes' && (
        <div className="flex flex-1 min-w-0 overflow-hidden">
          {/* Calc panel with sub-mode toggle */}
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            {/* Gel / Drink Mix sub-toggle */}
            <div className="flex border-b border-border shrink-0">
              {(['gel', 'drink-mix'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => switchRecipeSubMode(m)}
                  className={cn(
                    'px-5 py-2 text-[10px] font-medium uppercase tracking-widest transition-colors border-r border-border',
                    recipeSubMode === m
                      ? 'bg-foreground text-background'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  )}
                >
                  {m === 'gel' ? 'Gel' : 'Drink Mix'}
                </button>
              ))}
              <div className="flex-1" />
            </div>
            {calcBody}
          </div>

          {/* Right panel: nutrition + viz + save + recipe list */}
          <aside className="w-64 shrink-0 border-l border-border flex flex-col overflow-hidden">
            {/* Nutrition + viz (compact) */}
            <div className="shrink-0">
              {nutritionPanel}
            </div>

            {/* Save form */}
            <div className="px-4 py-3 border-t border-border shrink-0 space-y-2">
              <div className="text-[9px] font-semibold tracking-widest uppercase text-muted-foreground">
                Rezept speichern
              </div>
              <Input
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder="Rezept Name"
                className="text-[11px]"
              />
              <Button className="w-full" size="sm" onClick={saveRecipe}>
                <Save className="h-3 w-3" />
                Speichern
              </Button>
            </div>

            {/* Recipe list */}
            <div className="border-t border-border flex-1 flex flex-col overflow-hidden">
              <div className="px-4 py-2 shrink-0">
                <span className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
                  {gelRecipes.length} gespeichert
                </span>
              </div>
              <ScrollArea className="flex-1">
                <div className="px-2 pb-2 space-y-px">
                  {gelRecipes.length === 0 && (
                    <p className="text-[10px] text-muted-foreground px-2 py-4 text-center leading-relaxed">
                      Noch keine Rezepte.
                    </p>
                  )}
                  {gelRecipes.map((r) => (
                    <div
                      key={r.id}
                      onClick={() => loadRecipe(r.id)}
                      className={cn(
                        'group flex items-center justify-between px-2 py-2 cursor-pointer transition-colors',
                        selectedId === r.id ? 'bg-foreground text-background' : 'hover:bg-muted'
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium truncate">{r.name}</div>
                        <div className={cn('text-[10px] tabular-nums',
                          selectedId === r.id ? 'text-background/60' : 'text-muted-foreground')}>
                          {r.nutrition.carbs.toFixed(0)}g C · {r.mode === 'gel' ? 'Gel' : 'Mix'}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteGelRecipe(r.id);
                          if (selectedId === r.id) setSelectedId(null);
                        }}
                        className={cn(
                          'h-6 w-6 flex items-center justify-center opacity-0 group-hover:opacity-100 shrink-0',
                          selectedId === r.id
                            ? 'text-background/60 hover:text-background'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function BigStat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 px-2 bg-muted">
      <span className="text-[10px] text-muted-foreground">{label}</span>
      <span className="text-sm font-bold tabular-nums">
        {value}<span className="text-[10px] font-normal text-muted-foreground ml-0.5">{unit}</span>
      </span>
    </div>
  );
}

function StatRow({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="flex items-center justify-between py-1 px-2">
      <span className="text-[10px] text-muted-foreground">{label}</span>
      <span className="text-[11px] font-medium tabular-nums">
        {value}<span className="text-[9px] font-normal text-muted-foreground ml-0.5">{unit}</span>
      </span>
    </div>
  );
}
