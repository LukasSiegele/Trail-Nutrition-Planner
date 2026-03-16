import type {
  GelIngredient,
  Nutrition,
  RaceSetup,
  FoodItem,
  NutritionEvent,
  Strategy,
  StrategySummary,
  FoodType,
} from '../types';

// ─── DIY Gel Recipe (from Numbers spreadsheet) ───────────────────────────────

export const DEFAULT_INGREDIENTS: Omit<GelIngredient, 'id' | 'amount'>[] = [
  {
    name: 'Maltodextrin',
    kcal_per_100g: 380,
    carbs_per_100g: 95,
    sodium_per_100g: 0,
    water_per_100g: 0,
    notes: 'SGLT1 transporter',
  },
  {
    name: 'Fructose',
    kcal_per_100g: 375,
    carbs_per_100g: 100,
    sodium_per_100g: 0,
    water_per_100g: 0,
    notes: 'GLUT5 transporter · 2:1 ratio',
  },
  {
    name: 'Pectin',
    kcal_per_100g: 160,
    carbs_per_100g: 80,
    sodium_per_100g: 0,
    water_per_100g: 0,
    notes: 'Gelierungsmittel (nur Gel)',
  },
  {
    name: 'Natrium Alginate',
    kcal_per_100g: 0,
    carbs_per_100g: 0,
    sodium_per_100g: 1700,
    water_per_100g: 0,
    notes: 'Elektrolyt + Gelierung',
  },
  {
    name: 'Natrium Citrat',
    kcal_per_100g: 0,
    carbs_per_100g: 0,
    sodium_per_100g: 13000,
    water_per_100g: 0,
    notes: 'Buffer · Magenverträglichkeit',
  },
  {
    name: 'Wasser',
    kcal_per_100g: 0,
    carbs_per_100g: 0,
    sodium_per_100g: 0,
    water_per_100g: 100,
    notes: 'Nur Gel-Modus',
  },
];

// Exact amounts from Numbers spreadsheet (1× Portion)
export const DEFAULT_AMOUNTS: Record<string, number> = {
  Maltodextrin: 48,
  Fructose: 32,
  Pectin: 1.25,
  'Natrium Alginate': 1,
  'Natrium Citrat': 0.62,
  Wasser: 55.3,
};

// Dry mix totals from spreadsheet (Menge Mix column)
export const GEL_DRY_TOTAL_1X = 82.87;   // 1× Portion
export const GEL_DRY_TOTAL_FLASK = 124.305; // 1× Flask (150ml)
export const GEL_DRY_TOTAL_2FLASK = 248.61; // 2× Flask (300ml)

// Drink mix dry total (no Pectin)
export const DRINKmix_DRY_TOTAL_1X = 81.62; // 82.87 - 1.25

// Water amounts from spreadsheet
export const GEL_WATER_1X = 55.3;
export const GEL_WATER_FLASK = 82.95;
export const GEL_WATER_2FLASK = 165.9;

// ─── Gel Calculations ────────────────────────────────────────────────────────

export function calcGelNutrition(ingredients: GelIngredient[]): Nutrition {
  return ingredients.reduce(
    (sum, ing) => {
      const f = ing.amount / 100;
      return {
        kcal: sum.kcal + ing.kcal_per_100g * f,
        carbs: sum.carbs + ing.carbs_per_100g * f,
        sodium: sum.sodium + ing.sodium_per_100g * f,
        water: sum.water + ing.water_per_100g * f,
      };
    },
    { kcal: 0, carbs: 0, sodium: 0, water: 0 }
  );
}

export function totalWeight(ingredients: GelIngredient[]): number {
  return ingredients.reduce((s, i) => s + i.amount, 0);
}

// ─── Race Estimates ───────────────────────────────────────────────────────────

export function estimateCalorieBurn(setup: RaceSetup): number {
  const flat = setup.distance_km * 60;
  const climb = (setup.elevation_m / 100) * 10;
  const heatFactor = setup.temperature_c > 25 ? 1.05 : 1;
  return Math.round((flat + climb) * heatFactor);
}

// Recommended carb range based on race type
export function carbRangeForRaceType(
  raceType: 'training' | 'race'
): { min: number; max: number; suggested: number } {
  if (raceType === 'training') {
    return { min: 30, max: 60, suggested: 60 };
  }
  return { min: 60, max: 90, suggested: 70 };
}

// ─── Types & Colors ───────────────────────────────────────────────────────────

export const TYPE_COLOR: Record<FoodType, string> = {
  gel: '#111111',
  'diy-gel': '#333333',
  bar: '#555555',
  'drink-mix': '#777777',
  'real-food': '#999999',
  water: '#bbbbbb',
};

export const TYPE_LABEL: Record<FoodType, string> = {
  gel: 'Gel',
  'diy-gel': 'DIY Gel',
  bar: 'Riegel',
  'drink-mix': 'Drink Mix',
  'real-food': 'Essen',
  water: 'Wasser',
};

export const TYPE_SYMBOL: Record<FoodType, string> = {
  gel: 'G',
  'diy-gel': 'D',
  bar: 'R',
  'drink-mix': 'M',
  'real-food': 'E',
  water: 'W',
};

const MIN_INTERVAL_MIN: Record<FoodType, number> = {
  gel: 20,
  'diy-gel': 20,
  bar: 30,
  'drink-mix': 15,
  'real-food': 45,
  water: 10,
};

function makeEvent(item: FoodItem, time: number): NutritionEvent {
  return {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    time_min: time,
    item_id: item.id,
    item_name: item.name,
    type: item.type,
    quantity: 1,
    nutrition: { ...item.nutrition_per_unit },
  };
}

export function generateStrategy(setup: RaceSetup, inventory: FoodItem[]): Strategy {
  const events: NutritionEvent[] = [];
  const duration = setup.duration_min;
  const totalCarbGoal = (setup.carb_target_g_per_hour / 60) * duration;
  const totalWaterGoal = (setup.water_target_ml_per_hour / 60) * duration;

  const hydrationItems = inventory.filter(
    (i) => (i.type === 'water' || i.type === 'drink-mix') && i.count > 0
  );
  const solidItems = inventory.filter(
    (i) => ['gel', 'diy-gel', 'bar', 'real-food'].includes(i.type) && i.count > 0
  );

  const used: Record<string, number> = {};
  const lastTime: Record<string, number> = {};
  inventory.forEach((i) => { used[i.id] = 0; });

  let runningCarbs = 0;
  let runningWater = 0;

  // Hydration distribution
  const hydrationInterval = totalWaterGoal > 0
    ? Math.max(15, Math.round(duration / (totalWaterGoal / 250)))
    : 20;

  for (let t = hydrationInterval; t < duration - 5 && runningWater < totalWaterGoal; t += hydrationInterval) {
    for (const item of hydrationItems) {
      if (used[item.id] >= item.count) continue;
      const last = lastTime[item.id] ?? -99;
      if (t - last < MIN_INTERVAL_MIN[item.type]) continue;
      events.push(makeEvent(item, t));
      used[item.id]++;
      lastTime[item.id] = t;
      runningWater += item.nutrition_per_unit.water;
      break;
    }
  }

  // Solid food distribution
  if (solidItems.length > 0) {
    const avgCarbsPerItem = solidItems.reduce((s, i) => s + i.nutrition_per_unit.carbs, 0) / solidItems.length;
    const carbInterval = Math.max(20, Math.round(60 / (setup.carb_target_g_per_hour / Math.max(avgCarbsPerItem, 1))));

    let itemIdx = 0;
    for (let t = 10; t < duration - 5 && runningCarbs < totalCarbGoal; t += carbInterval) {
      const item = solidItems[itemIdx % solidItems.length];
      if (used[item.id] >= item.count) { itemIdx++; if (itemIdx >= solidItems.length * 5) break; continue; }
      const last = lastTime[item.id] ?? -99;
      if (t - last < MIN_INTERVAL_MIN[item.type]) { t += 5; continue; }
      events.push(makeEvent(item, t));
      used[item.id]++;
      lastTime[item.id] = t;
      runningCarbs += item.nutrition_per_unit.carbs;
      itemIdx++;
    }
  }

  events.sort((a, b) => a.time_min - b.time_min);
  return { events, summary: calcSummary(events, duration) };
}

// ─── Auto Strategy (hourly pattern) ──────────────────────────────────────────

// Per-hour schema:
//   1 Riegel       → 20g carbs
//   1 Gel serving  → 20g carbs, every 2nd hour with espresso (63mg caffeine)
//   Drink Mix      → 20g carbs, 250ml
//   Water extra    → 350ml (total water/h = 600ml)

function autoId() {
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function generateAutoStrategy(setup: RaceSetup, autoTypes: string[]): Strategy {
  const events: NutritionEvent[] = [];
  const duration = setup.duration_min;

  const hasBar = autoTypes.includes('bar');
  const hasGel = autoTypes.includes('diy-gel');
  const hasDrinkMix = autoTypes.includes('drink-mix');
  const hasWater = autoTypes.includes('water');
  const hasEspresso = autoTypes.includes('espresso');

  // Carb items cycle every 20 minutes: [bar, gel, drink-mix, bar, gel, ...]
  const carbCycle: Array<'bar' | 'diy-gel' | 'drink-mix'> = [];
  if (hasBar) carbCycle.push('bar');
  if (hasGel) carbCycle.push('diy-gel');
  if (hasDrinkMix) carbCycle.push('drink-mix');

  let carbIdx = 0;
  let gelOccurrence = 0;

  // Every 20 min starting at minute 10
  for (let t = 10; t < duration - 5; t += 20) {
    if (carbCycle.length === 0) break;
    const type = carbCycle[carbIdx % carbCycle.length];
    carbIdx++;

    if (type === 'bar') {
      events.push({
        id: autoId(),
        time_min: t,
        item_id: 'auto-bar',
        item_name: 'Riegel',
        type: 'bar',
        quantity: 1,
        nutrition: { kcal: 185, carbs: 20, sodium: 80, water: 0 },
      });
    } else if (type === 'diy-gel') {
      gelOccurrence++;
      const isEspresso = hasEspresso && gelOccurrence % 2 === 0;
      events.push({
        id: autoId(),
        time_min: t,
        item_id: isEspresso ? 'auto-gel-esp' : 'auto-gel',
        item_name: isEspresso ? 'DIY Gel · Espresso' : 'DIY Gel',
        type: 'diy-gel',
        quantity: 1,
        nutrition: { kcal: 80, carbs: 20, sodium: 30, water: 30, caffeine_mg: isEspresso ? 63 : 0 },
      });
    } else if (type === 'drink-mix') {
      events.push({
        id: autoId(),
        time_min: t,
        item_id: 'auto-drink-mix',
        item_name: 'Drink Mix (250ml)',
        type: 'drink-mix',
        quantity: 1,
        nutrition: { kcal: 80, carbs: 20, sodium: 74, water: 250 },
      });
    }
  }

  // Water every 30 min (offset from carb events)
  if (hasWater) {
    for (let t = 25; t < duration - 5; t += 30) {
      events.push({
        id: autoId(),
        time_min: t,
        item_id: 'auto-water',
        item_name: 'Wasser (350ml)',
        type: 'water',
        quantity: 1,
        nutrition: { kcal: 0, carbs: 0, sodium: 0, water: 350 },
      });
    }
  }

  events.sort((a, b) => a.time_min - b.time_min);
  return { events, summary: calcSummary(events, duration) };
}

export function computeAutoInventory(setup: RaceSetup, autoTypes: string[]): FoodItem[] {
  const duration = setup.duration_min;
  const items: FoodItem[] = [];

  // Mirror generateAutoStrategy event counts exactly
  const carbCycle: string[] = [];
  if (autoTypes.includes('bar')) carbCycle.push('bar');
  if (autoTypes.includes('diy-gel')) carbCycle.push('diy-gel');
  if (autoTypes.includes('drink-mix')) carbCycle.push('drink-mix');

  let barCount = 0, gelCount = 0, gelOccurrence = 0, drinkMixCount = 0;
  let carbIdx = 0;
  for (let t = 10; t < duration - 5; t += 20) {
    if (carbCycle.length === 0) break;
    const type = carbCycle[carbIdx % carbCycle.length];
    carbIdx++;
    if (type === 'bar') barCount++;
    else if (type === 'diy-gel') { gelCount++; gelOccurrence++; }
    else if (type === 'drink-mix') drinkMixCount++;
  }

  let waterServings = 0;
  if (autoTypes.includes('water')) {
    for (let t = 25; t < duration - 5; t += 30) waterServings++;
  }

  if (barCount > 0) {
    items.push({
      id: 'auto-bar',
      name: 'Riegel',
      type: 'bar',
      unit_label: 'Stück',
      count: barCount,
      nutrition_per_unit: { kcal: 185, carbs: 20, sodium: 80, water: 0 },
    });
  }

  if (gelCount > 0) {
    const hasEspresso = autoTypes.includes('espresso');
    const espressoOccurrences = hasEspresso ? Math.floor(gelOccurrence / 2) : 0;
    const flaskCount = Math.max(1, Math.ceil(gelCount * 20 / 117));
    items.push({
      id: 'auto-gel-flask',
      name: espressoOccurrences > 0 ? `DIY Gel Flask (${espressoOccurrences}× Espresso)` : 'DIY Gel Flask',
      type: 'diy-gel',
      unit_label: '150ml Flask',
      count: flaskCount,
      nutrition_per_unit: {
        kcal: 475, carbs: 117, sodium: 148, water: 150,
        caffeine_mg: espressoOccurrences > 0
          ? Math.round((espressoOccurrences * 63) / flaskCount) : undefined,
      },
    });
  }

  if (drinkMixCount > 0) {
    const flaskCount = Math.ceil(drinkMixCount / 2); // 2 × 250ml servings per 500ml flask
    items.push({
      id: 'auto-drink-mix',
      name: 'DIY Drink Mix',
      type: 'drink-mix',
      unit_label: '500ml Flask',
      count: flaskCount,
      nutrition_per_unit: { kcal: 160, carbs: 40, sodium: 148, water: 500 },
    });
  }

  if (waterServings > 0) {
    const bottleCount = Math.ceil((waterServings * 350) / 500);
    items.push({
      id: 'auto-water',
      name: 'Wasser',
      type: 'water',
      unit_label: '500ml',
      count: bottleCount,
      nutrition_per_unit: { kcal: 0, carbs: 0, sodium: 0, water: 500 },
    });
  }

  return items;
}

export function calcSummary(events: NutritionEvent[], duration_min: number): StrategySummary {
  const totals = events.reduce(
    (s, e) => ({
      total_kcal: s.total_kcal + e.nutrition.kcal * e.quantity,
      total_carbs_g: s.total_carbs_g + e.nutrition.carbs * e.quantity,
      total_water_ml: s.total_water_ml + e.nutrition.water * e.quantity,
      total_sodium_mg: s.total_sodium_mg + e.nutrition.sodium * e.quantity,
      total_caffeine_mg: s.total_caffeine_mg + (e.nutrition.caffeine_mg ?? 0) * e.quantity,
    }),
    { total_kcal: 0, total_carbs_g: 0, total_water_ml: 0, total_sodium_mg: 0, total_caffeine_mg: 0 }
  );
  const hours = duration_min / 60;
  return {
    ...totals,
    avg_carbs_per_hour: hours > 0 ? totals.total_carbs_g / hours : 0,
    avg_water_per_hour_ml: hours > 0 ? totals.total_water_ml / hours : 0,
  };
}

// ─── Formatting ──────────────────────────────────────────────────────────────

export function fmtTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}min`;
  return `${h}h${m > 0 ? m.toString().padStart(2, '0') : ''}`;
}

export function fmtClockOffset(startTime: string, minutes: number): string {
  const [h, m] = startTime.split(':').map(Number);
  const total = h * 60 + m + minutes;
  const rh = Math.floor(total / 60) % 24;
  const rm = total % 60;
  return `${rh.toString().padStart(2, '0')}:${rm.toString().padStart(2, '0')}`;
}

// ─── Default Inventory (user's actual items) ──────────────────────────────────

function uid(): string {
  return `item-${Math.random().toString(36).slice(2, 9)}`;
}

// DIY Gel Flask nutrition (1× Flask, 150ml) — from spreadsheet
export const DIY_GEL_FLASK_NUTRITION: Nutrition = {
  kcal: 475,
  carbs: 117,
  sodium: 148,
  water: 150,
};

export const DEFAULT_FOOD_ITEMS: FoodItem[] = [
  {
    id: uid(),
    name: 'DIY Gel Flask',
    type: 'diy-gel',
    nutrition_per_unit: { ...DIY_GEL_FLASK_NUTRITION },
    unit_label: '150ml Flask',
    count: 2,
  },
  {
    id: uid(),
    name: 'DIY Drink Mix',
    type: 'drink-mix',
    nutrition_per_unit: { kcal: 160, carbs: 40, sodium: 148, water: 500 },
    unit_label: '500ml Flask',
    count: 2,
  },
  {
    id: uid(),
    name: 'Corny Hafer Riegel',
    type: 'bar',
    nutrition_per_unit: { kcal: 185, carbs: 20, sodium: 80, water: 0 },
    unit_label: 'Riegel',
    count: 3,
  },
  {
    id: uid(),
    name: 'Clif Bar',
    type: 'bar',
    nutrition_per_unit: { kcal: 240, carbs: 44, sodium: 150, water: 0 },
    unit_label: 'Riegel',
    count: 2,
  },
  {
    id: uid(),
    name: 'Wasser',
    type: 'water',
    nutrition_per_unit: { kcal: 0, carbs: 0, sodium: 0, water: 500 },
    unit_label: '500ml',
    count: 1,
  },
];
