"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ListChecks,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { cn, formatQuantity } from "@/lib/utils";
import { useToast } from "@/components/ToastProvider";

interface ShoppingItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  checked: boolean;
  sourceRecipe: { id: string; title: string } | null;
}

export default function ShoppingListPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("pcs");
  const [adding, setAdding] = useState(false);
  const [movingChecked, setMovingChecked] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/shopping-list");
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setItems(data.items ?? []);
    } catch {
      toast({ tone: "error", title: "Could not load shopping list" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    try {
      const res = await fetch("/api/shopping-list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          quantity: Number(quantity) || 1,
          unit: unit.trim() || "pcs",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ tone: "error", title: data.error || "Could not add item" });
        return;
      }
      setItems((prev) => [data.item, ...prev]);
      setName("");
      setQuantity("1");
      setUnit("pcs");
    } catch {
      toast({ tone: "error", title: "Network error while adding item" });
    } finally {
      setAdding(false);
    }
  }

  async function handleToggle(item: ShoppingItem) {
    const nextChecked = !item.checked;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, checked: nextChecked } : i))
    );
    try {
      const res = await fetch(`/api/shopping-list/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checked: nextChecked }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, checked: !nextChecked } : i))
      );
      toast({ tone: "error", title: "Could not update item" });
    }
  }

  async function handleDelete(item: ShoppingItem) {
    try {
      const res = await fetch(`/api/shopping-list/${item.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch {
      toast({ tone: "error", title: "Could not remove item" });
    }
  }

  async function handleMoveChecked() {
    setMovingChecked(true);
    try {
      const res = await fetch("/api/shopping-list/move-checked", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({
        tone: "success",
        title: `Moved ${data.movedCount} item${data.movedCount === 1 ? "" : "s"} to your pantry`,
      });
      setItems((prev) => prev.filter((i) => !i.checked));
    } catch {
      toast({ tone: "error", title: "Could not move checked items" });
    } finally {
      setMovingChecked(false);
    }
  }

  const checkedCount = items.filter((i) => i.checked).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Shopping List
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Items synced from recipes are automatically merged to avoid duplicates.
          </p>
        </div>
        <button
          type="button"
          disabled={checkedCount === 0 || movingChecked}
          onClick={handleMoveChecked}
          className="btn-primary"
        >
          {movingChecked ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowRight className="h-4 w-4" />
          )}
          Move Checked to Pantry ({checkedCount})
        </button>
      </div>

      {/* Quick Add */}
      <form
        onSubmit={handleAdd}
        className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-[2fr_0.7fr_0.7fr_auto]"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add an item (e.g. Lemons)..."
          className="input"
        />
        <input
          type="number"
          min="0.01"
          step="any"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="input"
          aria-label="Quantity"
        />
        <input
          type="text"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder="unit"
          className="input"
          aria-label="Unit"
        />
        <button type="submit" disabled={adding} className="btn-secondary">
          <Plus className="h-4 w-4" />
          Add
        </button>
      </form>

      {/* List */}
      {loading ? (
        <div className="card flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading shopping list...
        </div>
      ) : items.length === 0 ? (
        <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-50 text-sage-600">
            <ListChecks className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-ink">
            Your shopping list is clear
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Add groceries above or sync missing ingredients from any recipe in the Meal Planner.
          </p>
        </div>
      ) : (
        <div className="card divide-y divide-slate-100 overflow-hidden">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-slate-50/60 sm:px-5"
            >
              <button
                type="button"
                onClick={() => handleToggle(item)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition",
                    item.checked
                      ? "border-sage-600 bg-sage-600 text-white"
                      : "border-slate-300 bg-white"
                  )}
                >
                  {item.checked && <Check className="h-3.5 w-3.5" />}
                </span>
                <div className="min-w-0">
                  <p
                    className={cn(
                      "truncate text-sm font-medium",
                      item.checked ? "text-slate-400 line-through" : "text-ink"
                    )}
                  >
                    {item.name}
                    <span className="ml-2 font-normal text-slate-500">
                      {formatQuantity(item.quantity)} {item.unit}
                    </span>
                  </p>
                  {item.sourceRecipe && (
                    <p className="truncate text-xs text-slate-400">
                      From: {item.sourceRecipe.title}
                    </p>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleDelete(item)}
                aria-label={`Delete ${item.name}`}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
