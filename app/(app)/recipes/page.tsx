"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bookmark,
  Clock,
  Flame,
  ListPlus,
  Loader2,
  Sparkles,
} from "lucide-react";
import { DIETARY_OPTIONS } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { formatAiErrorMessage, getAiHeaders } from "@/lib/aiClientHeaders";
import { AiStatusPill } from "@/components/AiStatusPill";
import { RecipeModal, type RecipeRecord } from "@/components/RecipeModal";
import { useToast } from "@/components/ToastProvider";

const GOAL_OPTIONS = [
  "Use expiring items first",
  "High protein",
  "Quick meal (under 20 min)",
  "Balanced weeknight dinner",
  "Budget-friendly pantry staples",
];

export default function RecipesPage() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<"generate" | "saved">(
    searchParams.get("tab") === "saved" ? "saved" : "generate"
  );
  const [goal, setGoal] = useState(GOAL_OPTIONS[0]);
  const [dietaryPrefs, setDietaryPrefs] = useState<string[]>([]);
  const [maxPrepMinutes, setMaxPrepMinutes] = useState<string>("");
  const [generating, setGenerating] = useState(false);
  const [generatedRecipes, setGeneratedRecipes] = useState<RecipeRecord[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<RecipeRecord[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [isMock, setIsMock] = useState(false);
  const [activeRecipe, setActiveRecipe] = useState<RecipeRecord | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const loadRecipes = useCallback(async () => {
    setLoadingSaved(true);
    try {
      const [meRes, savedRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/recipes?saved=true"),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        if (Array.isArray(meData.user?.dietaryPrefs)) {
          setDietaryPrefs(meData.user.dietaryPrefs);
        }
      }
      if (savedRes.ok) {
        const savedData = await savedRes.json();
        setSavedRecipes(savedData.recipes ?? []);
      }
    } catch {
      toast({ tone: "error", title: "Could not load saved recipes" });
    } finally {
      setLoadingSaved(false);
    }
  }, [toast]);

  useEffect(() => {
    loadRecipes();
  }, [loadRecipes]);

  function togglePref(pref: string) {
    setDietaryPrefs((prev) =>
      prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref]
    );
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await fetch("/api/recipes/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAiHeaders(),
        },
        body: JSON.stringify({
          goal,
          dietaryPrefs,
          ...(maxPrepMinutes ? { maxPrepMinutes: Number(maxPrepMinutes) } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title:
            res.status === 401 || res.status === 403
              ? "Invalid API key"
              : res.status === 429
                ? "Rate limit exceeded"
                : "Generation failed",
          description: formatAiErrorMessage(res.status, data.error),
        });
        return;
      }

      const usedMock = Boolean(data.usedMockMode ?? data.mock);
      setGeneratedRecipes(data.recipes ?? []);
      setIsMock(usedMock);
      setActiveTab("generate");
      toast({
        tone: "success",
        title: "Generated 3 meal ideas",
        description: usedMock
          ? "Using Demo Mode (Mock). Add your key in Settings for live AI."
          : `Tailored with ${data.provider === "openai" ? "OpenAI" : "Google Gemini"}.`,
      });
    } catch {
      toast({ tone: "error", title: "Network error while generating recipes" });
    } finally {
      setGenerating(false);
    }
  }

  async function handleToggleSave(recipe: RecipeRecord) {
    const nextSaved = !recipe.isSaved;
    try {
      const res = await fetch("/api/recipes/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeId: recipe.id, isSaved: nextSaved }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const updated: RecipeRecord = data.recipe;
      setGeneratedRecipes((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      setSavedRecipes((prev) => {
        if (updated.isSaved) {
          return prev.some((r) => r.id === updated.id)
            ? prev.map((r) => (r.id === updated.id ? updated : r))
            : [updated, ...prev];
        }
        return prev.filter((r) => r.id !== updated.id);
      });
      setActiveRecipe((prev) => (prev?.id === updated.id ? updated : prev));

      toast({
        tone: "success",
        title: updated.isSaved ? "Recipe saved" : "Removed from saved recipes",
      });
    } catch {
      toast({ tone: "error", title: "Could not update saved state" });
    }
  }

  async function handleSyncShopping(recipe: RecipeRecord) {
    setSyncingId(recipe.id);
    try {
      const res = await fetch("/api/shopping-list/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeId: recipe.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Sync failed",
          description: data.error,
        });
        return;
      }

      const addedCount = data.added?.length ?? 0;
      const mergedCount = data.merged?.length ?? 0;
      const warningList = (data.warnings as Array<{ message: string }> | undefined) ?? [];

      const summaryParts: string[] = [];
      if (addedCount > 0) summaryParts.push(`${addedCount} added`);
      if (mergedCount > 0) summaryParts.push(`${mergedCount} merged`);
      if (addedCount === 0 && mergedCount === 0) {
        summaryParts.push("You already have every ingredient in stock!");
      }

      const description =
        warningList.length > 0
          ? `${summaryParts.join(" · ")}\n⚠ ${warningList.map((w) => w.message).join("\n⚠ ")}`
          : summaryParts.join(" · ");

      toast({
        tone: warningList.length > 0 ? "warning" : "success",
        title:
          warningList.length > 0
            ? "Synced with unit warnings"
            : "Shopping list updated",
        description,
      });
    } catch {
      toast({ tone: "error", title: "Network error while syncing" });
    } finally {
      setSyncingId(null);
    }
  }

  const displayedRecipes =
    activeTab === "generate" ? generatedRecipes : savedRecipes;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Meal Planner
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Generate recipes from your pantry, check macros, and sync missing ingredients directly to your shopping list.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <AiStatusPill />
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab("generate")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-sm font-medium transition",
              activeTab === "generate"
                ? "bg-sage-600 text-white"
                : "text-slate-600 hover:text-ink"
            )}
          >
            Generator
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("saved")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-sm font-medium transition",
              activeTab === "saved"
                ? "bg-sage-600 text-white"
                : "text-slate-600 hover:text-ink"
            )}
          >
            Saved ({savedRecipes.length})
          </button>
          </div>
        </div>
      </div>

      {/* Generator Form */}
      {activeTab === "generate" && (
        <form onSubmit={handleGenerate} className="card space-y-5 p-6">
          <div className="grid gap-4 md:grid-cols-[1.5fr_0.7fr]">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Cooking goal
              </label>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="input"
              >
                {GOAL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Max prep time{" "}
                <span className="font-normal text-slate-400">(optional min)</span>
              </label>
              <input
                type="number"
                min="5"
                max="240"
                value={maxPrepMinutes}
                onChange={(e) => setMaxPrepMinutes(e.target.value)}
                placeholder="e.g. 30"
                className="input"
              />
            </div>
          </div>

          <div>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Dietary tags
            </span>
            <div className="flex flex-wrap gap-2">
              {DIETARY_OPTIONS.map((pref) => {
                const active = dietaryPrefs.includes(pref);
                return (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => togglePref(pref)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition",
                      active
                        ? "border-sage-600 bg-sage-50 text-sage-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    )}
                  >
                    {pref}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-500">
              {isMock
                ? "Mock AI mode active — zero tokens used."
                : "Reads your live pantry and prioritizes expiring items."}
            </span>
            <button type="submit" disabled={generating} className="btn-primary">
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {generating ? "Generating 3 recipes..." : "Generate 3 recipes"}
            </button>
          </div>
        </form>
      )}

      {/* Recipe Grid */}
      {activeTab === "saved" && loadingSaved ? (
        <div className="card flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading saved recipes...
        </div>
      ) : displayedRecipes.length === 0 ? (
        <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-50 text-sage-600">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-ink">
            {activeTab === "generate"
              ? "Ready to plan dinner?"
              : "No saved recipes yet"}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            {activeTab === "generate"
              ? "Pick a goal above and generate 3 recipes tailored to what is already in your pantry."
              : "Bookmark any generated recipe to keep it handy here."}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-3">
          {displayedRecipes.map((recipe) => (
            <article
              key={recipe.id}
              className="card flex flex-col justify-between p-5 transition hover:border-sage-300"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveRecipe(recipe)}
                    className="text-left text-base font-semibold leading-snug text-ink hover:text-sage-700"
                  >
                    {recipe.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleSave(recipe)}
                    aria-label={recipe.isSaved ? "Unsave recipe" : "Save recipe"}
                    className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-sage-50 hover:text-sage-700"
                  >
                    <Bookmark
                      className={cn(
                        "h-4.5 w-4.5",
                        recipe.isSaved && "fill-sage-600 text-sage-600"
                      )}
                    />
                  </button>
                </div>

                <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                  {recipe.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1">
                    <Clock className="h-3 w-3" />
                    {recipe.prepTimeMinutes}m
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-sage-50 px-2.5 py-1 text-sage-700">
                    <Flame className="h-3 w-3" />
                    {Math.round(recipe.macros.calories)} kcal
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1">
                    P {Math.round(recipe.macros.protein)}g
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1">
                    C {Math.round(recipe.macros.carbs)}g
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1">
                    F {Math.round(recipe.macros.fat)}g
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setActiveRecipe(recipe)}
                  className="btn-secondary w-full py-2 text-xs"
                >
                  View steps & ingredients
                </button>
                <button
                  type="button"
                  disabled={syncingId === recipe.id}
                  onClick={() => handleSyncShopping(recipe)}
                  className="btn-primary w-full py-2 text-xs"
                >
                  {syncingId === recipe.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ListPlus className="h-3.5 w-3.5" />
                  )}
                  Sync Missing to Shopping List
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <RecipeModal
        recipe={activeRecipe}
        open={Boolean(activeRecipe)}
        onClose={() => setActiveRecipe(null)}
        onToggleSave={handleToggleSave}
        onSyncShopping={handleSyncShopping}
        syncing={Boolean(activeRecipe && syncingId === activeRecipe.id)}
      />
    </div>
  );
}
