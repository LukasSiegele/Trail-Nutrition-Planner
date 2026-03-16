// ─── Food Types ──────────────────────────────────────────────────────────────

export type FoodType = 'gel' | 'diy-gel' | 'bar' | 'drink-mix' | 'real-food' | 'water';
export type RaceType = 'training' | 'race';

export interface Nutrition {
  kcal: number;
  carbs: number;    // g
  sodium: number;   // mg
  water: number;    // ml
  caffeine_mg?: number;
}

// ─── DIY Gel ─────────────────────────────────────────────────────────────────

export type GelMode = 'gel' | 'drink-mix';

export interface GelIngredient {
  id: string;
  name: string;
  amount: number; // g
  kcal_per_100g: number;
  carbs_per_100g: number;
  sodium_per_100g: number; // mg
  water_per_100g: number;  // ml
  notes?: string;
}

export interface GelRecipe {
  id: string;
  name: string;
  mode: GelMode;
  ingredients: GelIngredient[];
  nutrition: Nutrition;
  portions: number;
  created: string;
}

// ─── Inventory ───────────────────────────────────────────────────────────────

export interface FoodItem {
  id: string;
  name: string;
  type: FoodType;
  nutrition_per_unit: Nutrition;
  unit_label: string;
  count: number;
  weight_per_unit_g?: number;
  caffeine_per_unit_mg?: number;
}

// ─── GPX / Elevation ─────────────────────────────────────────────────────────

export interface ElevationPoint {
  distance_km: number;
  elevation_m: number;
  time_min: number; // mapped to race duration
}

export interface TrackPoint {
  lat: number;
  lon: number;
  distance_km: number;
}

export interface GpxData {
  points: ElevationPoint[];
  track: TrackPoint[];
  total_distance_km: number;
  total_elevation_gain_m: number;
  filename: string;
}

// ─── Race Setup ──────────────────────────────────────────────────────────────

export interface RaceSetup {
  name: string;
  race_type: RaceType;
  distance_km: number;
  elevation_m: number;
  duration_min: number;
  start_time: string;
  temperature_c: number;
  carb_target_g_per_hour: number;
  water_target_ml_per_hour: number;
}

// ─── Strategy / Timeline ─────────────────────────────────────────────────────

export interface NutritionEvent {
  id: string;
  time_min: number;
  item_id: string;
  item_name: string;
  type: FoodType;
  quantity: number;
  nutrition: Nutrition;
  note?: string;
  manual?: boolean;
}

export interface StrategySummary {
  total_kcal: number;
  total_carbs_g: number;
  total_water_ml: number;
  total_sodium_mg: number;
  total_caffeine_mg: number;
  avg_carbs_per_hour: number;
  avg_water_per_hour_ml: number;
}

export interface Strategy {
  events: NutritionEvent[];
  summary: StrategySummary;
}

// ─── Race Plan ───────────────────────────────────────────────────────────────

export interface RacePlan {
  id: string;
  setup: RaceSetup;
  inventory: FoodItem[];
  inventory_mode?: 'manual' | 'auto';
  auto_types?: string[]; // e.g. ['bar', 'diy-gel', 'drink-mix', 'water', 'espresso']
  strategy: Strategy | null;
  gpx: GpxData | null;
  created: string;
  updated: string;
}

// ─── Shoes ───────────────────────────────────────────────────────────────────

export interface ShoeEntry {
  id: string;
  date: string;      // ISO date string
  km: number;
  note?: string;
}

export interface Shoe {
  id: string;
  name: string;
  brand: string;
  km_limit: number;  // recommended replacement threshold
  entries: ShoeEntry[];
  created: string;
}

// ─── App ─────────────────────────────────────────────────────────────────────

export type AppTab = 'planner' | 'shoes' | 'gel';
export type PlannerStep = 'setup' | 'inventory' | 'strategy' | 'packlist';
