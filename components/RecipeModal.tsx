"use client";

import React from "react";
import { Bookmark, Clock, Flame, ListPlus } from "lucide-react";
import { Modal } from "@/components/Modal";
import { formatQuantity } from "@/lib/utils";
import type { RecipeIngredient, RecipeMacros } from "@/lib/validation";

export interface RecipeRecord {
  id: string;
  title: string;
  description: string;
  prepTimeMinutes: number;
  ingredients: RecipeIngredient[];
  instructions: string[];
  macros: RecipeMacros;
  isSaved: boolean;
  createdAt: string;
}

interface RecipeModalProps {
  recipe: RecipeRecord | null;
  open: boolean;
  onClose: () => void;
  onToggleSave: (recipe: RecipeRecord) => void;
  onSyncShopping: (recipe: RecipeRecord) => void;
  syncing?: boolean;
}

export function RecipeModal({
  recipe,
  open,
  onClose,
  onToggleSave,
  onSyncShopping,
  syncing = false,
}: RecipeModalProps) {
  if (!recipe) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={recipe.title}
      description={recipe.description}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1">
            <Clock className="h-3.5 w-3.5" />
            {recipe.prepTimeMinutes} min
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-50 px-3 py-1 text-sage-700">
            <Flame className="h-3.5 w-3.5" />
            {Math.round(recipe.macros.calories)} kcal
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1">
            P {Math.round(recipe.macros.protein)}g
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1">
            C {Math.round(recipe.macros.carbs)}g
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1">
            F {Math.round(recipe.macros.fat)}g
          </span>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-ink">Ingredients</h3>
          <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {recipe.ingredients.map((ing, idx) => (
              <li
                key={idx}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2 text-sm"
              >
                <span className="text-slate-700">{ing.name}</span>
                <span className="font-medium text-ink">
                  {formatQuantity(ing.quantity)} {ing.unit}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-ink">Instructions</h3>
          <ol className="mt-2.5 space-y-3">
            {recipe.instructions.map((step, idx) => (
              <li key={idx} className="flex gap-3 text-sm leading-relaxed text-slate-700">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sage-100 text-xs font-semibold text-sage-700">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => onToggleSave(recipe)}
            className="btn-secondary"
          >
            <Bookmark
              className={recipe.isSaved ? "h-4 w-4 fill-sage-600 text-sage-600" : "h-4 w-4"}
            />
            {recipe.isSaved ? "Saved" : "Save Recipe"}
          </button>
          <button
            type="button"
            disabled={syncing}
            onClick={() => onSyncShopping(recipe)}
            className="btn-primary"
          >
            <ListPlus className="h-4 w-4" />
            {syncing ? "Syncing..." : "Sync Missing to Shopping List"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
