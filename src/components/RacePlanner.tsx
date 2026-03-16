import { useState } from 'react';
import { useStore } from '@/store';
import type { RacePlan, RaceSetup, FoodItem, PlannerStep } from '@/types';
import { SetupPanel } from '@/components/planner/SetupPanel';
import { InventoryPanel } from '@/components/planner/InventoryPanel';
import { StrategyPanel } from '@/components/planner/StrategyPanel';
import { PacklistPanel } from '@/components/planner/PacklistPanel';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Trash2, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fmtTime } from '@/lib/nutrition';

function genPlanId() {
  return `plan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const DEFAULT_SETUP: RaceSetup = {
  name: 'New Training',
  race_type: 'training',
  distance_km: 42,
  elevation_m: 1500,
  duration_min: 345,
  start_time: '08:00',
  temperature_c: 18,
  carb_target_g_per_hour: 60,
  water_target_ml_per_hour: 600,
};

const STEPS: { key: PlannerStep; label: string }[] = [
  { key: 'setup', label: '01 Setup' },
  { key: 'inventory', label: '02 Inventory' },
  { key: 'strategy', label: '03 Strategie' },
  { key: 'packlist', label: '04 Packliste' },
];

export function RacePlanner() {
  const {
    racePlans,
    activePlanId,
    addRacePlan,
    deleteRacePlan,
    setActivePlan,
    updateSetup,
    updateInventory,
    updateRacePlan,
    generateStrategyForPlan,
    plannerStep,
    setPlannerStep,
    setGpx,
  } = useStore();

  const activePlan = racePlans.find((p) => p.id === activePlanId) ?? null;

  function createPlan() {
    const plan: RacePlan = {
      id: genPlanId(),
      setup: { ...DEFAULT_SETUP },
      inventory: [],
      strategy: null,
      gpx: null,
      created: new Date().toISOString(),
      updated: new Date().toISOString(),
    };
    addRacePlan(plan);
    setPlannerStep('setup');
  }

  function handleSetupNext(setup: RaceSetup) {
    if (!activePlanId) return;
    updateSetup(activePlanId, setup);
    setPlannerStep('inventory');
  }

  function handleInventoryNext(inventory: FoodItem[], mode: 'manual' | 'auto', autoTypes: string[]) {
    if (!activePlanId) return;
    updateInventory(activePlanId, inventory);
    updateRacePlan(activePlanId, { inventory_mode: mode, auto_types: autoTypes });
    generateStrategyForPlan(activePlanId);
    setPlannerStep('strategy');
  }

  return (
    <div className="flex h-full overflow-hidden">
      {/* ── Plan List Sidebar ──────────────────────────────────────────── */}
      <aside className="w-48 shrink-0 border-r border-border flex flex-col">
        <div className="px-3 py-2.5 border-b border-border flex items-center justify-between">
          <span className="text-[9px] font-semibold tracking-widest uppercase text-muted-foreground">
            Plans
          </span>
          <button
            onClick={createPlan}
            className="h-5 w-5 flex items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-1.5 space-y-px">
            {racePlans.length === 0 && (
              <div className="px-2 py-6 text-center">
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  No plans yet.
                  <br />
                  Click + to create one.
                </p>
              </div>
            )}
            {racePlans.map((plan) => (
              <div
                key={plan.id}
                onClick={() => {
                  setActivePlan(plan.id);
                  setPlannerStep(plan.strategy ? 'strategy' : 'setup');
                }}
                className={cn(
                  'group flex items-center justify-between px-2 py-2 cursor-pointer transition-colors',
                  activePlanId === plan.id
                    ? 'bg-foreground text-background'
                    : 'hover:bg-muted'
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium truncate">{plan.setup.name}</div>
                  <div
                    className={cn(
                      'text-[10px] tabular-nums',
                      activePlanId === plan.id
                        ? 'text-background/60'
                        : 'text-muted-foreground'
                    )}
                  >
                    {plan.setup.distance_km}km · {fmtTime(plan.setup.duration_min)}
                  </div>
                </div>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteRacePlan(plan.id);
                    }}
                    className={cn(
                      'h-5 w-5 flex items-center justify-center',
                      activePlanId === plan.id
                        ? 'text-background/60 hover:text-background'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                  <ChevronRight
                    className={cn(
                      'h-3 w-3',
                      activePlanId === plan.id ? 'text-background/40' : 'text-muted-foreground'
                    )}
                  />
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        {/* New Plan Button */}
        <div className="p-3 border-t border-border">
          <Button variant="outline" size="sm" className="w-full" onClick={createPlan}>
            <Plus className="h-3 w-3" />
            New Plan
          </Button>
        </div>
      </aside>

      {/* ── Main Content ──────────────────────────────────────────────── */}
      {!activePlan ? (
        <EmptyState onCreatePlan={createPlan} />
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Step Tabs */}
          <div className="flex border-b border-border">
            {STEPS.map((step) => {
              const isActive = plannerStep === step.key;
              const isAvailable =
                step.key === 'setup' ||
                (step.key === 'inventory' && activePlan.inventory !== undefined) ||
                (step.key === 'strategy' && activePlan.strategy !== null) ||
                (step.key === 'packlist' && activePlan.strategy !== null);

              return (
                <button
                  key={step.key}
                  onClick={() => isAvailable && setPlannerStep(step.key)}
                  className={cn(
                    'px-5 py-2.5 text-[10px] font-medium uppercase tracking-widest transition-colors border-r border-border',
                    isActive
                      ? 'bg-foreground text-background'
                      : isAvailable
                      ? 'text-muted-foreground hover:text-foreground hover:bg-muted'
                      : 'text-muted-foreground/40 cursor-not-allowed'
                  )}
                >
                  {step.label}
                </button>
              );
            })}
            <div className="flex-1" />
            {/* Plan name in header */}
            <div className="px-4 flex items-center text-[11px] text-muted-foreground">
              {activePlan.setup.name} · {activePlan.setup.distance_km}km
            </div>
          </div>

          {/* Step Content */}
          <div className="flex-1 overflow-hidden">
            {plannerStep === 'setup' && (
              <SetupPanel
                initialSetup={activePlan.setup}
                onNext={handleSetupNext}
                onGpxLoad={(gpx) => activePlanId && setGpx(activePlanId, gpx)}
              />
            )}
            {plannerStep === 'inventory' && (
              <InventoryPanel
                initialInventory={activePlan.inventory}
                initialMode={activePlan.inventory_mode}
                initialAutoTypes={activePlan.auto_types}
                setup={activePlan.setup}
                onNext={handleInventoryNext}
                onBack={() => setPlannerStep('setup')}
              />
            )}
            {plannerStep === 'strategy' && (
              <StrategyPanel
                plan={activePlan}
                onBack={() => setPlannerStep('inventory')}
                onPacklist={() => setPlannerStep('packlist')}
              />
            )}
            {plannerStep === 'packlist' && (
              <PacklistPanel
                plan={activePlan}
                onBack={() => setPlannerStep('strategy')}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState({ onCreatePlan }: { onCreatePlan: () => void }) {
  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center space-y-4 max-w-xs">
        <div className="text-[11px] text-muted-foreground leading-relaxed">
          Select a plan from the sidebar or create a new one to start planning your race nutrition.
        </div>
        <Button onClick={onCreatePlan}>
          <Plus className="h-3 w-3" />
          Create First Plan
        </Button>
      </div>
    </div>
  );
}
