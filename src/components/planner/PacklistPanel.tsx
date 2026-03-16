import type { RacePlan } from '@/types';
import { TYPE_COLOR } from '@/lib/nutrition';
import { computeAutoInventory } from '@/lib/nutrition';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ArrowLeft, Coffee } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  plan: RacePlan;
  onBack: () => void;
}

export function PacklistPanel({ plan, onBack }: Props) {
  const items =
    plan.inventory_mode === 'auto' && plan.auto_types
      ? computeAutoInventory(plan.setup, plan.auto_types)
      : plan.inventory.filter((i) => i.count > 0);

  const durationH = plan.setup.duration_min / 60;

  const totalCarbs = items.reduce((s, i) => s + i.nutrition_per_unit.carbs * i.count, 0);
  const totalWater = items.reduce((s, i) => s + i.nutrition_per_unit.water * i.count, 0);
  const totalKcal = items.reduce((s, i) => s + i.nutrition_per_unit.kcal * i.count, 0);
  const totalCaffeine = items.reduce((s, i) => s + (i.nutrition_per_unit.caffeine_mg ?? 0) * i.count, 0);

  const carbsPerH = durationH > 0 ? totalCarbs / durationH : 0;
  const waterPerH = durationH > 0 ? totalWater / durationH : 0;

  return (
    <div className="flex h-full overflow-hidden">
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="px-6 py-3 border-b border-border shrink-0 flex items-center justify-between">
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
              Packliste
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              {plan.setup.name} · {plan.setup.distance_km}km · {Math.floor(plan.setup.duration_min / 60)}h{(plan.setup.duration_min % 60).toString().padStart(2, '0')}
            </div>
          </div>
          {plan.inventory_mode === 'auto' && (
            <span className="text-[9px] px-2 py-1 border border-border text-muted-foreground uppercase tracking-wider">
              Auto
            </span>
          )}
        </div>

        <ScrollArea className="flex-1">
          <div className="px-6 py-4 space-y-1">
            {items.length === 0 && (
              <p className="text-[11px] text-muted-foreground py-8 text-center">
                Kein Inventory konfiguriert.
              </p>
            )}

            {items.map((item) => {
              const totalItemCarbs = item.nutrition_per_unit.carbs * item.count;
              const totalItemWater = item.nutrition_per_unit.water * item.count;
              const totalItemCaffeine = (item.nutrition_per_unit.caffeine_mg ?? 0) * item.count;
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-4 py-4 border-b border-border last:border-0"
                >
                  <div
                    className="w-1 self-stretch shrink-0"
                    style={{ backgroundColor: TYPE_COLOR[item.type] }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-semibold">{item.name}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {item.unit_label}
                    </div>
                    <div className="flex gap-3 mt-1.5 text-[10px] text-muted-foreground tabular-nums">
                      {totalItemCarbs > 0 && (
                        <span className="font-medium text-foreground">{totalItemCarbs.toFixed(0)}g Carbs</span>
                      )}
                      {totalItemWater > 0 && (
                        <span>{(totalItemWater / 1000).toFixed(1)}L</span>
                      )}
                      {totalItemCaffeine > 0 && (
                        <span className="flex items-center gap-0.5">
                          <Coffee className="h-2.5 w-2.5" />{totalItemCaffeine}mg
                        </span>
                      )}
                      {item.nutrition_per_unit.kcal > 0 && (
                        <span>{(item.nutrition_per_unit.kcal * item.count).toFixed(0)} kcal</span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[32px] font-bold tabular-nums leading-none">{item.count}</div>
                    <div className="text-[9px] text-muted-foreground mt-0.5">×</div>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </div>

      {/* Right panel — totals */}
      <aside className="w-60 shrink-0 border-l border-border flex flex-col">
        <div className="px-4 py-2.5 border-b border-border">
          <div className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
            Gesamt
          </div>
        </div>

        <div className="p-4 flex-1 space-y-5">
          <TotalBlock
            label="Carbs"
            value={totalCarbs.toFixed(0)}
            unit="g"
            sub={`Ø ${carbsPerH.toFixed(0)}g/h`}
          />
          <TotalBlock
            label="Wasser"
            value={(totalWater / 1000).toFixed(1)}
            unit="L"
            sub={`Ø ${(waterPerH / 100).toFixed(1)}dl/h`}
          />
          <TotalBlock
            label="Energie"
            value={totalKcal.toFixed(0)}
            unit="kcal"
            sub={`Ø ${(totalKcal / durationH).toFixed(0)} kcal/h`}
          />
          {totalCaffeine > 0 && (
            <TotalBlock
              label="Koffein"
              value={totalCaffeine.toFixed(0)}
              unit="mg"
              sub="gesamt"
            />
          )}

          <div className="border-t border-border pt-4">
            <div className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">
              Einheiten
            </div>
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between py-1">
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5" style={{ backgroundColor: TYPE_COLOR[item.type] }} />
                  <span className="text-[10px] text-muted-foreground truncate max-w-[130px]">
                    {item.name}
                  </span>
                </div>
                <span className="text-[11px] font-semibold tabular-nums shrink-0">
                  {item.count}×
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 border-t border-border">
          <Button variant="outline" className="w-full" onClick={onBack}>
            <ArrowLeft className="h-3 w-3" />
            Zurück zur Strategie
          </Button>
        </div>
      </aside>
    </div>
  );
}

function TotalBlock({
  label, value, unit, sub,
}: { label: string; value: string; unit: string; sub: string }) {
  return (
    <div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="flex items-baseline gap-1 mt-0.5">
        <span className="text-2xl font-bold tabular-nums">{value}</span>
        <span className="text-[11px] text-muted-foreground">{unit}</span>
      </div>
      <div className="text-[10px] text-muted-foreground">{sub}</div>
    </div>
  );
}
