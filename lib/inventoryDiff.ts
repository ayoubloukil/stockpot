export interface IngredientNeed {
  name: string;
  quantity: number;
  unit: string;
}

export interface PantryStockItem {
  id?: string;
  name: string;
  quantity: number;
  unit: string;
}

export interface MissingIngredientItem {
  name: string;
  normalizedName: string;
  quantity: number;
  unit: string;
  reason: "missing" | "deficit" | "incompatible_unit";
  warning?: string;
}

export interface InventoryDiffWarning {
  ingredient: string;
  message: string;
  recipeUnit: string;
  pantryUnit: string;
}

export interface InventoryDiffResult {
  missing: MissingIngredientItem[];
  satisfied: string[];
  warnings: InventoryDiffWarning[];
}

type UnitFamily = "mass" | "volume" | "count";

interface UnitConversion {
  family: UnitFamily;
  toBase: number;
  canonical: string;
}

const UNIT_ALIASES: Record<string, string> = {
  g: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  kilogram: "kg",
  kilograms: "kg",
  ml: "ml",
  milliliter: "ml",
  milliliters: "ml",
  millilitre: "ml",
  millilitres: "ml",
  l: "l",
  liter: "l",
  liters: "l",
  litre: "l",
  litres: "l",
  tsp: "tsp",
  teaspoon: "tsp",
  teaspoons: "tsp",
  tbsp: "tbsp",
  tablespoon: "tbsp",
  tablespoons: "tbsp",
  pc: "pcs",
  pcs: "pcs",
  piece: "pcs",
  pieces: "pcs",
  unit: "pcs",
  units: "pcs",
  whole: "pcs",
  clove: "clove",
  cloves: "clove",
  can: "can",
  cans: "can",
  bunch: "bunch",
  bunches: "bunch",
  pack: "pack",
  packs: "pack",
  cup: "cup",
  cups: "cup",
  oz: "oz",
  ounce: "oz",
  ounces: "oz",
  lb: "lb",
  lbs: "lb",
  pound: "lb",
  pounds: "lb",
};

const CONVERSION_MAP: Record<string, UnitConversion> = {
  g: { family: "mass", toBase: 1, canonical: "g" },
  kg: { family: "mass", toBase: 1000, canonical: "g" },
  ml: { family: "volume", toBase: 1, canonical: "ml" },
  l: { family: "volume", toBase: 1000, canonical: "ml" },
  tsp: { family: "volume", toBase: 5, canonical: "ml" },
  tbsp: { family: "volume", toBase: 15, canonical: "ml" },
  cup: { family: "volume", toBase: 240, canonical: "ml" },
};

const IRREGULAR_SINGULARS: Record<string, string> = {
  tomatoes: "tomato",
  potatoes: "potato",
  berries: "berry",
  strawberries: "strawberry",
  blueberries: "blueberry",
  cherries: "cherry",
  onions: "onion",
  carrots: "carrot",
  apples: "apple",
  lemons: "lemon",
  limes: "lime",
  avocados: "avocado",
  mushrooms: "mushroom",
  eggs: "egg",
  cloves: "clove",
  peppers: "pepper",
  leaves: "leaf",
  loaves: "loaf",
  halves: "half",
  knives: "knife",
  chickpeas: "chickpea",
  lentils: "lentil",
  beans: "bean",
  oats: "oat",
  noodles: "noodle",
  tortillas: "tortilla",
};

/**
 * Normalizes an ingredient name for matching across recipes and pantry items:
 * lowercases, trims, collapses whitespace, removes simple punctuation, and
 * converts common English plurals to singular form.
 */
export function normalizeIngredientName(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";

  const tokens = cleaned.split(" ");
  const lastIndex = tokens.length - 1;
  const last = tokens[lastIndex];

  if (IRREGULAR_SINGULARS[last]) {
    tokens[lastIndex] = IRREGULAR_SINGULARS[last];
  } else if (last.length > 4 && last.endsWith("ies")) {
    tokens[lastIndex] = `${last.slice(0, -3)}y`;
  } else if (
    last.length > 4 &&
    (last.endsWith("oes") || last.endsWith("ses") || last.endsWith("xes") || last.endsWith("ches") || last.endsWith("shes"))
  ) {
    tokens[lastIndex] = last.slice(0, -2);
  } else if (
    last.length > 3 &&
    last.endsWith("s") &&
    !last.endsWith("ss") &&
    !last.endsWith("us") &&
    !last.endsWith("is")
  ) {
    tokens[lastIndex] = last.slice(0, -1);
  }

  return tokens.join(" ");
}

export function normalizeUnit(raw: string): string {
  const key = raw.toLowerCase().trim().replace(/\.$/, "");
  return UNIT_ALIASES[key] ?? key;
}

/**
 * Attempts to convert `quantity` from `fromUnit` into `toUnit`.
 * Returns `null` when units belong to incompatible measurement families.
 */
export function convertQuantity(
  quantity: number,
  fromUnitRaw: string,
  toUnitRaw: string
): number | null {
  const fromUnit = normalizeUnit(fromUnitRaw);
  const toUnit = normalizeUnit(toUnitRaw);

  if (fromUnit === toUnit) {
    return quantity;
  }

  const fromConv = CONVERSION_MAP[fromUnit];
  const toConv = CONVERSION_MAP[toUnit];

  if (!fromConv || !toConv) {
    return null;
  }

  if (fromConv.family !== toConv.family) {
    return null;
  }

  const baseValue = quantity * fromConv.toBase;
  return baseValue / toConv.toBase;
}

function roundQuantity(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Compares a recipe's required ingredients against a user's pantry items.
 * Returns only missing ingredients, quantity deficits, and incompatible-unit warnings.
 */
export function computeInventoryDiff(
  recipeIngredients: IngredientNeed[],
  pantryItems: PantryStockItem[]
): InventoryDiffResult {
  const missing: MissingIngredientItem[] = [];
  const satisfied: string[] = [];
  const warnings: InventoryDiffWarning[] = [];

  // Group pantry items by normalized name so duplicate pantry rows are summed cleanly.
  const pantryByName = new Map<string, PantryStockItem[]>();
  for (const item of pantryItems) {
    const key = normalizeIngredientName(item.name);
    if (!key) continue;
    const list = pantryByName.get(key) ?? [];
    list.push(item);
    pantryByName.set(key, list);
  }

  // Merge duplicate recipe ingredients with compatible units before diffing.
  const aggregatedNeeds: IngredientNeed[] = [];
  for (const req of recipeIngredients) {
    const key = normalizeIngredientName(req.name);
    const reqUnit = normalizeUnit(req.unit);
    const existing = aggregatedNeeds.find(
      (entry) =>
        normalizeIngredientName(entry.name) === key &&
        convertQuantity(req.quantity, reqUnit, entry.unit) !== null
    );
    if (existing) {
      const converted = convertQuantity(req.quantity, reqUnit, existing.unit);
      if (converted !== null) {
        existing.quantity = roundQuantity(existing.quantity + converted);
      }
    } else {
      aggregatedNeeds.push({
        name: req.name.trim(),
        quantity: req.quantity,
        unit: reqUnit,
      });
    }
  }

  for (const need of aggregatedNeeds) {
    const normalizedName = normalizeIngredientName(need.name);
    const matchingStock = pantryByName.get(normalizedName);

    if (!matchingStock || matchingStock.length === 0) {
      missing.push({
        name: need.name,
        normalizedName,
        quantity: roundQuantity(need.quantity),
        unit: need.unit,
        reason: "missing",
      });
      continue;
    }

    let availableInNeedUnit = 0;
    let hadCompatibleMatch = false;
    const incompatibleUnits: string[] = [];

    for (const stock of matchingStock) {
      const converted = convertQuantity(stock.quantity, stock.unit, need.unit);
      if (converted !== null) {
        availableInNeedUnit += converted;
        hadCompatibleMatch = true;
      } else {
        incompatibleUnits.push(normalizeUnit(stock.unit));
      }
    }

    if (!hadCompatibleMatch) {
      const pantryUnitLabel = incompatibleUnits.join(", ");
      const warningMsg = `Unit mismatch for "${need.name}": recipe uses "${need.unit}", pantry has "${pantryUnitLabel}". Added full amount to review manually.`;
      warnings.push({
        ingredient: need.name,
        message: warningMsg,
        recipeUnit: need.unit,
        pantryUnit: pantryUnitLabel,
      });
      missing.push({
        name: need.name,
        normalizedName,
        quantity: roundQuantity(need.quantity),
        unit: need.unit,
        reason: "incompatible_unit",
        warning: warningMsg,
      });
      continue;
    }

    const deficit = need.quantity - availableInNeedUnit;
    if (deficit > 0.001) {
      if (incompatibleUnits.length > 0) {
        const pantryUnitLabel = incompatibleUnits.join(", ");
        const warningMsg = `Additional pantry entry for "${need.name}" uses incompatible unit "${pantryUnitLabel}" (recipe uses "${need.unit}") and was excluded from subtraction.`;
        warnings.push({
          ingredient: need.name,
          message: warningMsg,
          recipeUnit: need.unit,
          pantryUnit: pantryUnitLabel,
        });
      }
      missing.push({
        name: need.name,
        normalizedName,
        quantity: roundQuantity(deficit),
        unit: need.unit,
        reason: "deficit",
      });
    } else {
      satisfied.push(need.name);
    }
  }

  return { missing, satisfied, warnings };
}
