import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AppTab,
  GelRecipe,
  GpxData,
  RacePlan,
  FoodItem,
  RaceSetup,
  Strategy,
  PlannerStep,
  Shoe,
  ShoeEntry,
} from '../types';
import { generateStrategy, generateAutoStrategy, calcSummary } from '../lib/nutrition';

interface AppStore {
  tab: AppTab;
  setTab: (tab: AppTab) => void;

  plannerStep: PlannerStep;
  setPlannerStep: (step: PlannerStep) => void;

  // ── Shoes ────────────────────────────────────────────────────────────────
  shoes: Shoe[];
  addShoe: (shoe: Shoe) => void;
  updateShoe: (id: string, partial: Partial<Shoe>) => void;
  deleteShoe: (id: string) => void;
  addShoeEntry: (shoeId: string, entry: ShoeEntry) => void;
  deleteShoeEntry: (shoeId: string, entryId: string) => void;

  // ── Gel Recipes ──────────────────────────────────────────────────────────
  gelRecipes: GelRecipe[];
  addGelRecipe: (recipe: GelRecipe) => void;
  updateGelRecipe: (id: string, partial: Partial<GelRecipe>) => void;
  deleteGelRecipe: (id: string) => void;

  // ── Race Plans ───────────────────────────────────────────────────────────
  racePlans: RacePlan[];
  activePlanId: string | null;
  addRacePlan: (plan: RacePlan) => void;
  updateRacePlan: (id: string, partial: Partial<RacePlan>) => void;
  deleteRacePlan: (id: string) => void;
  setActivePlan: (id: string | null) => void;

  // ── Plan Helpers ─────────────────────────────────────────────────────────
  updateSetup: (planId: string, setup: RaceSetup) => void;
  updateInventory: (planId: string, inventory: FoodItem[]) => void;
  updateStrategy: (planId: string, strategy: Strategy) => void;
  generateStrategyForPlan: (planId: string) => void;
  recalcStrategy: (planId: string) => void;
  removeEventFromStrategy: (planId: string, eventId: string) => void;
  moveEventInStrategy: (planId: string, eventId: string, newTime: number) => void;
  setGpx: (planId: string, gpx: GpxData | null) => void;
}

const now = () => new Date().toISOString();

export const useStore = create<AppStore>()(
  persist(
    (set, get) => ({
      tab: 'planner',
      setTab: (tab) => set({ tab }),

      plannerStep: 'setup',
      setPlannerStep: (step) => set({ plannerStep: step }),

      // ── Shoes ──────────────────────────────────────────────────────────
      shoes: [],
      addShoe: (shoe) => set((s) => ({ shoes: [...s.shoes, shoe] })),
      updateShoe: (id, partial) =>
        set((s) => ({ shoes: s.shoes.map((sh) => sh.id === id ? { ...sh, ...partial } : sh) })),
      deleteShoe: (id) => set((s) => ({ shoes: s.shoes.filter((sh) => sh.id !== id) })),
      addShoeEntry: (shoeId, entry) =>
        set((s) => ({
          shoes: s.shoes.map((sh) =>
            sh.id === shoeId ? { ...sh, entries: [...sh.entries, entry] } : sh
          ),
        })),
      deleteShoeEntry: (shoeId, entryId) =>
        set((s) => ({
          shoes: s.shoes.map((sh) =>
            sh.id === shoeId
              ? { ...sh, entries: sh.entries.filter((e) => e.id !== entryId) }
              : sh
          ),
        })),

      // ── Gel Recipes ────────────────────────────────────────────────────
      gelRecipes: [],
      addGelRecipe: (recipe) =>
        set((s) => ({ gelRecipes: [...s.gelRecipes, recipe] })),
      updateGelRecipe: (id, partial) =>
        set((s) => ({
          gelRecipes: s.gelRecipes.map((r) =>
            r.id === id ? { ...r, ...partial } : r
          ),
        })),
      deleteGelRecipe: (id) =>
        set((s) => ({ gelRecipes: s.gelRecipes.filter((r) => r.id !== id) })),

      // ── Race Plans ─────────────────────────────────────────────────────
      racePlans: [],
      activePlanId: null,
      addRacePlan: (plan) =>
        set((s) => ({
          racePlans: [...s.racePlans, plan],
          activePlanId: plan.id,
        })),
      updateRacePlan: (id, partial) =>
        set((s) => ({
          racePlans: s.racePlans.map((p) =>
            p.id === id ? { ...p, ...partial, updated: now() } : p
          ),
        })),
      deleteRacePlan: (id) =>
        set((s) => ({
          racePlans: s.racePlans.filter((p) => p.id !== id),
          activePlanId: s.activePlanId === id ? null : s.activePlanId,
        })),
      setActivePlan: (id) => set({ activePlanId: id }),

      // ── Plan Helpers ───────────────────────────────────────────────────
      updateSetup: (planId, setup) =>
        set((s) => ({
          racePlans: s.racePlans.map((p) =>
            p.id === planId ? { ...p, setup, updated: now() } : p
          ),
        })),

      updateInventory: (planId, inventory) =>
        set((s) => ({
          racePlans: s.racePlans.map((p) =>
            p.id === planId ? { ...p, inventory, updated: now() } : p
          ),
        })),

      updateStrategy: (planId, strategy) =>
        set((s) => ({
          racePlans: s.racePlans.map((p) =>
            p.id === planId ? { ...p, strategy, updated: now() } : p
          ),
        })),

      generateStrategyForPlan: (planId) => {
        const plan = get().racePlans.find((p) => p.id === planId);
        if (!plan) return;
        const strategy =
          plan.inventory_mode === 'auto' && plan.auto_types
            ? generateAutoStrategy(plan.setup, plan.auto_types)
            : generateStrategy(plan.setup, plan.inventory);
        get().updateStrategy(planId, strategy);
      },

      recalcStrategy: (planId) => {
        const plan = get().racePlans.find((p) => p.id === planId);
        if (!plan?.strategy) return;
        const summary = calcSummary(
          plan.strategy.events,
          plan.setup.duration_min
        );
        get().updateStrategy(planId, { ...plan.strategy, summary });
      },

      removeEventFromStrategy: (planId, eventId) => {
        const plan = get().racePlans.find((p) => p.id === planId);
        if (!plan?.strategy) return;
        const events = plan.strategy.events.filter((e) => e.id !== eventId);
        const summary = calcSummary(events, plan.setup.duration_min);
        get().updateStrategy(planId, { events, summary });
      },

      moveEventInStrategy: (planId, eventId, newTime) => {
        const plan = get().racePlans.find((p) => p.id === planId);
        if (!plan?.strategy) return;
        const events = plan.strategy.events.map((e) =>
          e.id === eventId ? { ...e, time_min: Math.max(0, Math.round(newTime)) } : e
        );
        events.sort((a, b) => a.time_min - b.time_min);
        const summary = calcSummary(events, plan.setup.duration_min);
        get().updateStrategy(planId, { events, summary });
      },

      setGpx: (planId, gpx) =>
        set((s) => ({
          racePlans: s.racePlans.map((p) =>
            p.id === planId ? { ...p, gpx, updated: now() } : p
          ),
        })),
    }),
    { name: 'trail-nutrition-v2' }
  )
);
