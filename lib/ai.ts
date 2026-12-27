import {
  type DetectedIngredient,
  type GeneratedRecipe,
  generateRecipesResponseSchema,
  scanResponseSchema,
} from "@/lib/validation";
import {
  AiUpstreamError,
  getProviderLabel,
  mapUpstreamStatusToError,
  resolveAiConfig,
  type AiProvider,
  type ParsedAiHeaderConfig,
  type ResolvedAiConfig,
} from "@/lib/aiConfig";

export interface PantryItemForPrompt {
  name: string;
  quantity: number;
  unit: string;
  category: string;
  expiresAt?: Date | string | null;
}

export interface RecipeGenerationInput {
  pantryItems: PantryItemForPrompt[];
  dietaryPrefs: string[];
  goal: string;
  maxPrepMinutes?: number;
}

export function isAiMockMode(): boolean {
  const serverKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  return process.env.AI_MOCK_MODE?.toLowerCase() === "true" || serverKey.length === 0;
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }
  return trimmed;
}

function mapGeminiErrorStatus(status: number, bodyText: string): number {
  // Gemini sometimes returns 400 with API_KEY_INVALID for malformed keys.
  if (status === 400 && /API_KEY_INVALID|invalid api key/i.test(bodyText)) {
    return 401;
  }
  return status;
}

async function callGeminiJson(
  config: ResolvedAiConfig,
  parts: Array<Record<string, unknown>>
): Promise<unknown> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.model
  )}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    const normalizedStatus = mapGeminiErrorStatus(response.status, errorBody);
    throw mapUpstreamStatusToError("gemini", normalizedStatus);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new AiUpstreamError(
      "gemini",
      502,
      "Google Gemini returned an empty response."
    );
  }

  return JSON.parse(extractJsonText(text));
}

async function callOpenAiJson(
  config: ResolvedAiConfig,
  userContent: string | Array<Record<string, unknown>>
): Promise<unknown> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "Respond strictly with valid JSON matching the requested schema.",
        },
        {
          role: "user",
          content: userContent,
        },
      ],
    }),
  });

  if (!response.ok) {
    throw mapUpstreamStatusToError("openai", response.status);
  }

  const data = (await response.json()) as {
    choices?: Array<{
      message?: { content?: string };
    }>;
  };

  const text = data.choices?.[0]?.message?.content;
  if (!text) {
    throw new AiUpstreamError("openai", 502, "OpenAI returned an empty response.");
  }

  return JSON.parse(extractJsonText(text));
}

function buildMockScanItems(): DetectedIngredient[] {
  return [
    { name: "Cherry Tomatoes", quantity: 250, unit: "g", category: "produce", confidence: 0.96 },
    { name: "Baby Spinach", quantity: 150, unit: "g", category: "produce", confidence: 0.92 },
    { name: "Greek Yogurt", quantity: 500, unit: "g", category: "dairy", confidence: 0.94 },
    { name: "Eggs", quantity: 6, unit: "pcs", category: "protein", confidence: 0.98 },
    { name: "Lemon", quantity: 2, unit: "pcs", category: "produce", confidence: 0.89 },
    { name: "Garlic", quantity: 4, unit: "clove", category: "produce", confidence: 0.85 },
  ];
}

function buildMockRecipes(input: RecipeGenerationInput): GeneratedRecipe[] {
  const goalLower = input.goal.toLowerCase();
  const isVeg = input.dietaryPrefs.some((p) =>
    ["vegetarian", "vegan"].includes(p.toLowerCase())
  );
  const expiringNames = input.pantryItems
    .filter((i) => {
      if (!i.expiresAt) return false;
      const diffMs = new Date(i.expiresAt).getTime() - Date.now();
      return diffMs <= 1000 * 60 * 60 * 24 * 3;
    })
    .map((i) => i.name)
    .slice(0, 2);

  const expiringNote =
    expiringNames.length > 0
      ? ` Prioritizes ${expiringNames.join(" and ")} before they spoil.`
      : "";

  const proteinIngredient = isVeg
    ? { name: "Chickpeas", quantity: 400, unit: "g" }
    : { name: "Chicken Breast", quantity: 350, unit: "g" };

  const proteinTitle = isVeg ? "Crispy Chickpea" : "Lemon Herb Chicken";

  return [
    {
      title: `${proteinTitle} & Spinach Warm Bowl`,
      description: `Balanced weeknight skillet tailored for "${input.goal}".${expiringNote}`,
      prepTimeMinutes: Math.min(input.maxPrepMinutes ?? 25, 25),
      ingredients: [
        proteinIngredient,
        { name: "Baby Spinach", quantity: 120, unit: "g" },
        { name: "Cherry Tomatoes", quantity: 200, unit: "g" },
        { name: "Garlic", quantity: 2, unit: "clove" },
        { name: "Olive Oil", quantity: 2, unit: "tbsp" },
        { name: "Quinoa", quantity: 180, unit: "g" },
      ],
      instructions: [
        "Rinse quinoa and simmer in salted water (1:2 ratio) for 15 minutes, then fluff with a fork.",
        `Season the ${proteinIngredient.name.toLowerCase()} with salt, pepper, and minced garlic; sear in 1 tbsp olive oil until golden.`,
        "Add halved cherry tomatoes and cook 3 minutes until softened and blistered.",
        "Fold in baby spinach off the heat until just wilted, then drizzle with remaining olive oil.",
        "Divide quinoa between bowls and top with the warm skillet mixture.",
      ],
      macros: {
        calories: goalLower.includes("high protein") ? 560 : 490,
        protein: isVeg ? 24 : 44,
        carbs: 48,
        fat: 16,
      },
    },
    {
      title: "Garlicky Tomato & Herb White Bean Skillet",
      description: `A fast, comforting one-pan meal that turns everyday pantry staples into a bright dinner.${expiringNote}`,
      prepTimeMinutes: Math.min(input.maxPrepMinutes ?? 20, 20),
      ingredients: [
        { name: "Cherry Tomatoes", quantity: 250, unit: "g" },
        { name: "Cannellini Beans", quantity: 400, unit: "g" },
        { name: "Garlic", quantity: 3, unit: "clove" },
        { name: "Olive Oil", quantity: 1.5, unit: "tbsp" },
        { name: "Lemon", quantity: 1, unit: "pcs" },
        { name: "Red Pepper Flakes", quantity: 1, unit: "tsp" },
      ],
      instructions: [
        "Warm olive oil in a large skillet over medium heat and gently toast sliced garlic with red pepper flakes.",
        "Add cherry tomatoes with a pinch of salt and simmer 6–8 minutes until saucy.",
        "Stir in drained cannellini beans and heat through for 4 minutes, lightly mashing a few to thicken.",
        "Finish with fresh lemon zest and juice, then serve warm.",
      ],
      macros: {
        calories: 380,
        protein: 17,
        carbs: 44,
        fat: 14,
      },
    },
    {
      title: "Savory Green Shakshuka with Toasted Cumin",
      description: `A vibrant ${goalLower.includes("quick") ? "15-minute" : "one-skillet"} recipe combining fresh greens, fragrant spices, and creamy accents.${expiringNote}`,
      prepTimeMinutes: Math.min(input.maxPrepMinutes ?? 18, 18),
      ingredients: [
        { name: isVeg ? "Silken Tofu" : "Eggs", quantity: isVeg ? 250 : 4, unit: isVeg ? "g" : "pcs" },
        { name: "Baby Spinach", quantity: 150, unit: "g" },
        { name: "Onion", quantity: 1, unit: "pcs" },
        { name: "Cumin", quantity: 1, unit: "tsp" },
        { name: "Greek Yogurt", quantity: 80, unit: "g" },
        { name: "Olive Oil", quantity: 1, unit: "tbsp" },
      ],
      instructions: [
        "Sauté diced onion in olive oil over medium heat until translucent, about 5 minutes.",
        "Stir in ground cumin and cook 30 seconds until fragrant.",
        "Add spinach in batches with a splash of water and wilt until a rich green bed forms.",
        isVeg
          ? "Nestle cubed tofu into the greens, cover for 4 minutes, and season generously."
          : "Make 4 shallow wells, crack an egg into each, cover, and cook 5–6 minutes until whites set.",
        "Finish with dollops of Greek yogurt and cracked black pepper.",
      ],
      macros: {
        calories: 360,
        protein: isVeg ? 21 : 25,
        carbs: 16,
        fat: 22,
      },
    },
  ];
}

export async function scanPantryImage(
  base64Data: string,
  mimeType: "image/jpeg" | "image/png" | "image/webp",
  headerConfig: ParsedAiHeaderConfig = {}
): Promise<{
  items: DetectedIngredient[];
  mock: boolean;
  usedMockMode: boolean;
  provider: AiProvider;
  source: ResolvedAiConfig["source"];
}> {
  const config = resolveAiConfig(headerConfig);

  if (config.usedMockMode) {
    return {
      items: buildMockScanItems(),
      mock: true,
      usedMockMode: true,
      provider: config.provider,
      source: "mock",
    };
  }

  const prompt = [
    "Analyze this photo of groceries, a fridge, or pantry shelves.",
    "Identify every visible edible food ingredient and estimate its quantity and unit.",
    "Return strictly valid JSON with this exact shape:",
    '{ "items": [{ "name": string, "quantity": number, "unit": string, "category": "produce"|"dairy"|"protein"|"grains"|"spices"|"pantry"|"other", "confidence": number }] }',
    "Rules:",
    "- Use practical units: pcs, g, kg, ml, l, clove, bunch, can, pack, tbsp, tsp.",
    "- confidence must be between 0 and 1.",
    "- Do not include non-food items or markdown.",
  ].join("\n");

  const rawJson =
    config.provider === "openai"
      ? await callOpenAiJson(config, [
          { type: "text", text: prompt },
          {
            type: "image_url",
            image_url: { url: `data:${mimeType};base64,${base64Data}` },
          },
        ])
      : await callGeminiJson(config, [
          { text: prompt },
          {
            inline_data: {
              mime_type: mimeType,
              data: base64Data,
            },
          },
        ]);

  const parsed = scanResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new AiUpstreamError(
      config.provider,
      502,
      `${getProviderLabel(config.provider)} vision output did not match the expected ingredient schema.`
    );
  }

  return {
    items: parsed.data.items,
    mock: false,
    usedMockMode: false,
    provider: config.provider,
    source: config.source,
  };
}

export async function generateRecipesFromPantry(
  input: RecipeGenerationInput,
  headerConfig: ParsedAiHeaderConfig = {}
): Promise<{
  recipes: GeneratedRecipe[];
  mock: boolean;
  usedMockMode: boolean;
  provider: AiProvider;
  source: ResolvedAiConfig["source"];
}> {
  const config = resolveAiConfig(headerConfig);

  if (config.usedMockMode) {
    return {
      recipes: buildMockRecipes(input),
      mock: true,
      usedMockMode: true,
      provider: config.provider,
      source: "mock",
    };
  }

  const now = Date.now();
  const formattedPantry =
    input.pantryItems.length > 0
      ? input.pantryItems
          .map((item) => {
            let expiryTag = "";
            if (item.expiresAt) {
              const daysLeft = Math.ceil(
                (new Date(item.expiresAt).getTime() - now) / (1000 * 60 * 60 * 24)
              );
              if (daysLeft <= 0) expiryTag = " [EXPIRED/USE TODAY]";
              else if (daysLeft <= 3) expiryTag = ` [EXPIRING IN ${daysLeft}D]`;
            }
            return `- ${item.name}: ${item.quantity} ${item.unit} (${item.category})${expiryTag}`;
          })
          .join("\n")
      : "- Pantry is currently empty; suggest approachable everyday recipes.";

  const prefs =
    input.dietaryPrefs.length > 0 ? input.dietaryPrefs.join(", ") : "None specified";
  const timeHint = input.maxPrepMinutes
    ? `Maximum prep/cook time: ${input.maxPrepMinutes} minutes.`
    : "";

  const prompt = [
    "You are Stockpot, a practical meal-planning chef.",
    "Generate exactly 3 distinct, realistic recipes based on the user's pantry inventory.",
    `Goal: ${input.goal}`,
    `Dietary preferences: ${prefs}`,
    timeHint,
    "Current pantry (prioritize items tagged expiring soon):",
    formattedPantry,
    "",
    "Return strictly valid JSON with this exact shape:",
    '{ "recipes": [ { "title": string, "description": string, "prepTimeMinutes": integer, "ingredients": [{ "name": string, "quantity": number, "unit": string }], "instructions": [string], "macros": { "calories": number, "protein": number, "carbs": number, "fat": number } } ] }',
    "Rules:",
    "- Exactly 3 recipes.",
    "- Keep ingredient names clean and simple (e.g., 'Baby Spinach', 'Chicken Breast', 'Olive Oil').",
    "- Use standard metric/kitchen units (g, kg, ml, l, tsp, tbsp, pcs, clove, can).",
    "- Macros are approximate per serving.",
  ].join("\n");

  const rawJson =
    config.provider === "openai"
      ? await callOpenAiJson(config, prompt)
      : await callGeminiJson(config, [{ text: prompt }]);

  const parsed = generateRecipesResponseSchema.safeParse(rawJson);

  if (!parsed.success) {
    throw new AiUpstreamError(
      config.provider,
      502,
      `${getProviderLabel(config.provider)} recipe output did not match the expected recipe schema.`
    );
  }

  return {
    recipes: parsed.data.recipes,
    mock: false,
    usedMockMode: false,
    provider: config.provider,
    source: config.source,
  };
}

export async function testAiConnection(
  headerConfig: ParsedAiHeaderConfig = {}
): Promise<{ ok: boolean; provider: string; message: string }> {
  const config = resolveAiConfig(headerConfig);

  if (config.usedMockMode) {
    return {
      ok: true,
      provider: "mock",
      message: "No API key provided — using Demo Mode (Mock). Add a key to test a live provider.",
    };
  }

  const label = getProviderLabel(config.provider);
  const testPrompt = 'Return JSON: {"ok": true}';

  if (config.provider === "openai") {
    await callOpenAiJson(config, testPrompt);
  } else {
    await callGeminiJson(config, [{ text: testPrompt }]);
  }

  return {
    ok: true,
    provider: config.provider,
    message: `Connected to ${label} (${config.model}) successfully.`,
  };
}
