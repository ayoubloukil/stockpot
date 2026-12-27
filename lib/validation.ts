import { z } from "zod";

export const PANTRY_CATEGORIES = [
  "produce",
  "dairy",
  "protein",
  "grains",
  "spices",
  "pantry",
  "other",
] as const;

export type PantryCategory = (typeof PANTRY_CATEGORIES)[number];

export const COMMON_UNITS = [
  "pcs",
  "g",
  "kg",
  "ml",
  "l",
  "tsp",
  "tbsp",
  "cup",
  "oz",
  "lb",
  "clove",
  "bunch",
  "can",
  "pack",
] as const;

export const DIETARY_OPTIONS = [
  "Vegetarian",
  "Vegan",
  "Gluten-Free",
  "Dairy-Free",
  "High-Protein",
  "Low-Carb",
  "Nut-Free",
  "Mediterranean",
] as const;

export const registerSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
  name: z.string().trim().min(1, "Name is required").max(80),
  dietaryPrefs: z.array(z.string().trim().min(1).max(40)).max(12).optional().default([]),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const pantryItemCreateSchema = z.object({
  name: z.string().trim().min(1, "Item name is required").max(100),
  quantity: z.coerce.number().finite().positive("Quantity must be greater than 0"),
  unit: z.string().trim().min(1, "Unit is required").max(30),
  category: z.enum(PANTRY_CATEGORIES),
  expiresAt: z
    .union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null(), z.literal("")])
    .optional()
    .transform((val) => {
      if (!val) return null;
      const date = new Date(val);
      return Number.isNaN(date.getTime()) ? null : date;
    }),
});

export const pantryItemUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    quantity: z.coerce.number().finite().positive().optional(),
    unit: z.string().trim().min(1).max(30).optional(),
    category: z.enum(PANTRY_CATEGORIES).optional(),
    expiresAt: z
      .union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null(), z.literal("")])
      .optional()
      .transform((val) => {
        if (val === undefined) return undefined;
        if (!val) return null;
        const date = new Date(val);
        return Number.isNaN(date.getTime()) ? null : date;
      }),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const pantryBulkCreateSchema = z.object({
  items: z.array(pantryItemCreateSchema).min(1, "Select at least one item to save").max(100),
});

export const detectedIngredientSchema = z.object({
  name: z.string().trim().min(1).max(100),
  quantity: z.number().finite().positive(),
  unit: z.string().trim().min(1).max(30),
  category: z.enum(PANTRY_CATEGORIES),
  confidence: z.number().min(0).max(1),
});

export const scanResponseSchema = z.object({
  items: z.array(detectedIngredientSchema),
});

export const recipeIngredientSchema = z.object({
  name: z.string().trim().min(1),
  quantity: z.number().finite().positive(),
  unit: z.string().trim().min(1),
});

export const recipeMacrosSchema = z.object({
  calories: z.number().finite().nonnegative(),
  protein: z.number().finite().nonnegative(),
  carbs: z.number().finite().nonnegative(),
  fat: z.number().finite().nonnegative(),
});

export const generatedRecipeSchema = z.object({
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().min(1).max(500),
  prepTimeMinutes: z.number().int().positive().max(600),
  ingredients: z.array(recipeIngredientSchema).min(1),
  instructions: z.array(z.string().trim().min(1)).min(1),
  macros: recipeMacrosSchema,
});

export const generateRecipesResponseSchema = z.object({
  recipes: z.array(generatedRecipeSchema).length(3),
});

export const generateRecipesRequestSchema = z.object({
  goal: z.string().trim().max(120).optional().default("use expiring items first"),
  dietaryPrefs: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  maxPrepMinutes: z.coerce.number().int().positive().max(240).optional(),
});

export const saveRecipeSchema = z.object({
  recipeId: z.string().trim().min(1).optional(),
  isSaved: z.boolean().optional().default(true),
  title: z.string().trim().min(1).max(140).optional(),
  description: z.string().trim().min(1).max(500).optional(),
  prepTimeMinutes: z.coerce.number().int().positive().max(600).optional(),
  ingredients: z.array(recipeIngredientSchema).min(1).optional(),
  instructions: z.array(z.string().trim().min(1)).min(1).optional(),
  macros: recipeMacrosSchema.optional(),
});

export const shoppingItemCreateSchema = z.object({
  name: z.string().trim().min(1, "Item name is required").max(100),
  quantity: z.coerce.number().finite().positive("Quantity must be greater than 0"),
  unit: z.string().trim().min(1, "Unit is required").max(30),
  sourceRecipeId: z.string().trim().min(1).nullable().optional(),
});

export const shoppingItemUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    quantity: z.coerce.number().finite().positive().optional(),
    unit: z.string().trim().min(1).max(30).optional(),
    checked: z.boolean().optional(),
    moveToPantry: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const syncShoppingListSchema = z.object({
  recipeId: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1).optional(),
  ingredients: z.array(recipeIngredientSchema).min(1).optional(),
}).refine((data) => Boolean(data.recipeId) || Boolean(data.ingredients && data.ingredients.length > 0), {
  message: "Either recipeId or ingredients must be provided",
});

export type DetectedIngredient = z.infer<typeof detectedIngredientSchema>;
export type RecipeIngredient = z.infer<typeof recipeIngredientSchema>;
export type RecipeMacros = z.infer<typeof recipeMacrosSchema>;
export type GeneratedRecipe = z.infer<typeof generatedRecipeSchema>;
