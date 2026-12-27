"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Modal } from "@/components/Modal";
import { COMMON_UNITS, PANTRY_CATEGORIES, type PantryCategory } from "@/lib/validation";
import { formatCategory } from "@/lib/utils";

export interface PantryItemRecord {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  category: string;
  expiresAt: string | null;
}

interface PantryItemModalProps {
  open: boolean;
  onClose: () => void;
  item: PantryItemRecord | null;
  onSaved: () => void;
}

export function PantryItemModal({
  open,
  onClose,
  item,
  onSaved,
}: PantryItemModalProps) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("pcs");
  const [category, setCategory] = useState<PantryCategory>("produce");
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (item) {
      setName(item.name);
      setQuantity(String(item.quantity));
      setUnit(item.unit);
      setCategory(
        PANTRY_CATEGORIES.includes(item.category as PantryCategory)
          ? (item.category as PantryCategory)
          : "other"
      );
      setExpiresAt(item.expiresAt ? item.expiresAt.slice(0, 10) : "");
    } else {
      setName("");
      setQuantity("1");
      setUnit("pcs");
      setCategory("produce");
      setExpiresAt("");
    }
  }, [open, item]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const url = item ? `/api/pantry/${item.id}` : "/api/pantry";
      const method = item ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          quantity: Number(quantity),
          unit: unit.trim(),
          category,
          expiresAt: expiresAt ? expiresAt : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save pantry item.");
        return;
      }

      onSaved();
      onClose();
    } catch {
      setError("Network error while saving item.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={item ? "Edit pantry item" : "Add pantry item"}
      description={
        item
          ? "Update quantities, category, or expiry date."
          : "Add an ingredient to keep your inventory up to date."
      }
    >
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Ingredient name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Baby Spinach"
            className="input"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Quantity
            </label>
            <input
              type="number"
              required
              min="0.01"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Unit
            </label>
            <input
              list="stockpot-units"
              type="text"
              required
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="g, ml, pcs..."
              className="input"
            />
            <datalist id="stockpot-units">
              {COMMON_UNITS.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PantryCategory)}
              className="input"
            >
              {PANTRY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {formatCategory(cat)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Expiry date{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="input"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {item ? "Save changes" : "Add to pantry"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
