"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Camera,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { PANTRY_CATEGORIES } from "@/lib/validation";
import { cn, formatCategory, formatQuantity, getExpiryBadge } from "@/lib/utils";
import { PantryItemModal, type PantryItemRecord } from "@/components/PantryItemModal";
import { PantryScanModal } from "@/components/PantryScanModal";
import { AiStatusPill } from "@/components/AiStatusPill";
import { useToast } from "@/components/ToastProvider";

export default function PantryPage() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [items, setItems] = useState<PantryItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PantryItemRecord | null>(null);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/pantry");
      if (!res.ok) throw new Error("Failed to load pantry");
      const data = await res.json();
      setItems(data.items ?? []);
    } catch {
      toast({
        tone: "error",
        title: "Could not load pantry items",
        description: "Please refresh and try again.",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "scan") setScanModalOpen(true);
    if (action === "add") {
      setEditingItem(null);
      setItemModalOpen(true);
    }
  }, [searchParams]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCategory =
        categoryFilter === "all" || item.category === categoryFilter;
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [items, search, categoryFilter]);

  async function handleDelete(item: PantryItemRecord) {
    setDeletingId(item.id);
    try {
      const res = await fetch(`/api/pantry/${item.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      toast({ tone: "success", title: `Removed ${item.name}` });
    } catch {
      toast({ tone: "error", title: "Could not remove item" });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Pantry Inventory
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track what is in your kitchen, monitor expiry dates, or scan groceries in seconds.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <AiStatusPill />
          <button
            type="button"
            onClick={() => setScanModalOpen(true)}
            className="btn-secondary"
          >
            <Camera className="h-4 w-4" />
            Scan Fridge / Groceries
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setItemModalOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add item
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ingredients..."
            className="input pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-medium transition",
              categoryFilter === "all"
                ? "bg-sage-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
            )}
          >
            All ({items.length})
          </button>
          {PANTRY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-medium transition",
                categoryFilter === cat
                  ? "bg-sage-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
              )}
            >
              {formatCategory(cat)}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Table / Cards */}
      {loading ? (
        <div className="card flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading pantry...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-50 text-sage-600">
            <Package className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-ink">
            {items.length === 0 ? "Your pantry is empty" : "No matching items"}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            {items.length === 0
              ? "Add ingredients manually or upload a photo of your groceries to populate your pantry."
              : "Try clearing your search or switching category filters."}
          </p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Ingredient</th>
                  <th className="px-5 py-3">Quantity</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Expiry</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const badge = getExpiryBadge(item.expiresAt);
                  return (
                    <tr key={item.id} className="transition hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 font-medium text-ink">
                        {item.name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {formatQuantity(item.quantity)} {item.unit}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          {formatCategory(item.category)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-medium",
                            badge.tone === "danger" && "bg-red-50 text-red-700",
                            badge.tone === "warn" && "bg-amber-50 text-amber-700",
                            badge.tone === "neutral" && "bg-slate-100 text-slate-600",
                            badge.tone === "none" && "text-slate-400"
                          )}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setItemModalOpen(true);
                            }}
                            aria-label={`Edit ${item.name}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-ink"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => handleDelete(item)}
                            aria-label={`Delete ${item.name}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {filteredItems.map((item) => {
              const badge = getExpiryBadge(item.expiresAt);
              return (
                <li key={item.id} className="flex items-center justify-between p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{item.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatQuantity(item.quantity)} {item.unit} ·{" "}
                      {formatCategory(item.category)}
                    </p>
                    {badge.tone !== "none" && (
                      <span
                        className={cn(
                          "mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium",
                          badge.tone === "danger" && "bg-red-50 text-red-700",
                          badge.tone === "warn" && "bg-amber-50 text-amber-700",
                          badge.tone === "neutral" && "bg-slate-100 text-slate-600"
                        )}
                      >
                        {badge.label}
                      </span>
                    )}
                  </div>
                  <div className="ml-3 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(item);
                        setItemModalOpen(true);
                      }}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDelete(item)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <PantryItemModal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        item={editingItem}
        onSaved={() => {
          toast({
            tone: "success",
            title: editingItem ? "Item updated" : "Added to pantry",
          });
          loadItems();
        }}
      />

      <PantryScanModal
        open={scanModalOpen}
        onClose={() => setScanModalOpen(false)}
        onBulkSaved={() => loadItems()}
      />
    </div>
  );
}
