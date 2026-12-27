"use client";

import React, { useRef, useState } from "react";
import { Camera, Check, Loader2, Sparkles, UploadCloud } from "lucide-react";
import { Modal } from "@/components/Modal";
import { PANTRY_CATEGORIES, type DetectedIngredient, type PantryCategory } from "@/lib/validation";
import { formatCategory } from "@/lib/utils";
import { formatAiErrorMessage, getAiHeaders } from "@/lib/aiClientHeaders";
import { AiStatusPill } from "@/components/AiStatusPill";
import { useToast } from "@/components/ToastProvider";

interface ReviewRow extends DetectedIngredient {
  selected: boolean;
  expiresAt: string;
}

interface PantryScanModalProps {
  open: boolean;
  onClose: () => void;
  onBulkSaved: (count: number) => void;
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function PantryScanModal({
  open,
  onClose,
  onBulkSaved,
}: PantryScanModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isMock, setIsMock] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<ReviewRow[] | null>(null);

  function reset() {
    setPreviewUrl(null);
    setSelectedFile(null);
    setRows(null);
    setError(null);
    setIsMock(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleClose() {
    reset();
    onClose();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Please choose a JPEG, PNG, or WebP image.");
      return;
    }

    if (file.size > MAX_BYTES) {
      setError("Image is larger than 5MB. Please select a smaller photo.");
      return;
    }

    setSelectedFile(file);
    setRows(null);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleScan() {
    if (!selectedFile) return;
    setError(null);
    setScanning(true);

    try {
      const formData = new FormData();
      formData.append("image", selectedFile);

      const res = await fetch("/api/pantry/scan", {
        method: "POST",
        headers: getAiHeaders(),
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(formatAiErrorMessage(res.status, data.error));
        return;
      }

      const detected = (data.items as DetectedIngredient[]) ?? [];
      setIsMock(Boolean(data.usedMockMode ?? data.mock));
      setRows(
        detected.map((item) => ({
          ...item,
          selected: true,
          expiresAt: "",
        }))
      );
    } catch {
      setError("Network error while scanning photo.");
    } finally {
      setScanning(false);
    }
  }

  function updateRow(index: number, patch: Partial<ReviewRow>) {
    setRows((prev) =>
      prev ? prev.map((row, i) => (i === index ? { ...row, ...patch } : row)) : prev
    );
  }

  async function handleSaveSelected() {
    if (!rows) return;
    const chosen = rows.filter((r) => r.selected && r.name.trim() && r.quantity > 0);
    if (chosen.length === 0) {
      setError("Select at least one valid ingredient to save.");
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/pantry/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: chosen.map((r) => ({
            name: r.name.trim(),
            quantity: Number(r.quantity),
            unit: r.unit.trim() || "pcs",
            category: r.category,
            expiresAt: r.expiresAt || null,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save scanned items.");
        return;
      }

      toast({
        tone: "success",
        title: `Added ${data.count} item${data.count === 1 ? "" : "s"} to your pantry`,
      });
      onBulkSaved(data.count);
      handleClose();
    } catch {
      setError("Network error while saving items.");
    } finally {
      setSaving(false);
    }
  }

  const selectedCount = rows?.filter((r) => r.selected).length ?? 0;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="xl"
      title="Scan Fridge / Groceries"
      description="Upload a photo (JPEG, PNG, or WebP, max 5MB). Detected ingredients are reviewed before anything is saved."
    >
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {!rows ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Active AI mode:
            </span>
            <AiStatusPill />
          </div>
          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center transition hover:border-sage-400 hover:bg-sage-50/40"
          >
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Selected grocery photo"
                className="max-h-64 rounded-xl object-contain shadow-sm"
              />
            ) : (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-sage-600 shadow-sm">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <p className="mt-4 text-sm font-medium text-ink">
                  Click to upload a photo of your fridge or groceries
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  JPEG, PNG, or WebP · Maximum 5MB
                </p>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              {selectedFile
                ? `${selectedFile.name} (${(selectedFile.size / 1024 / 1024).toFixed(2)} MB)`
                : "No file selected yet"}
            </span>
            <div className="flex gap-2.5">
              <button type="button" onClick={handleClose} className="btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedFile || scanning}
                onClick={handleScan}
                className="btn-primary"
              >
                {scanning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
                {scanning ? "Analyzing photo..." : "Analyze ingredients"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sage-200 bg-sage-50/70 px-4 py-2.5 text-xs text-sage-800">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3.5 w-3.5" />
              Review detected items — edit or uncheck anything before saving.
            </span>
            {isMock && (
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-sage-700">
                Mock AI Mode
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {rows.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-[auto_1.5fr_0.7fr_0.7fr_1fr_1fr]"
              >
                <label className="flex items-center gap-2 text-xs text-slate-600 sm:justify-center">
                  <input
                    type="checkbox"
                    checked={row.selected}
                    onChange={(e) => updateRow(idx, { selected: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-sage-600 focus:ring-sage-500"
                  />
                  <span className="sm:hidden">Include</span>
                </label>

                <input
                  type="text"
                  value={row.name}
                  onChange={(e) => updateRow(idx, { name: e.target.value })}
                  className="input py-2 text-sm"
                  aria-label="Ingredient name"
                />

                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={row.quantity}
                  onChange={(e) =>
                    updateRow(idx, { quantity: Number(e.target.value) })
                  }
                  className="input py-2 text-sm"
                  aria-label="Quantity"
                />

                <input
                  type="text"
                  value={row.unit}
                  onChange={(e) => updateRow(idx, { unit: e.target.value })}
                  className="input py-2 text-sm"
                  aria-label="Unit"
                />

                <select
                  value={row.category}
                  onChange={(e) =>
                    updateRow(idx, { category: e.target.value as PantryCategory })
                  }
                  className="input py-2 text-sm"
                  aria-label="Category"
                >
                  {PANTRY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatCategory(cat)}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={row.expiresAt}
                    onChange={(e) => updateRow(idx, { expiresAt: e.target.value })}
                    className="input py-2 text-xs"
                    aria-label="Expiry date"
                  />
                  <span
                    className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                    title="Model confidence"
                  >
                    {Math.round(row.confidence * 100)}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button type="button" onClick={reset} className="btn-ghost">
              Scan another photo
            </button>
            <div className="flex gap-2.5">
              <button type="button" onClick={handleClose} className="btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || selectedCount === 0}
                onClick={handleSaveSelected}
                className="btn-primary"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                Save {selectedCount} selected item{selectedCount === 1 ? "" : "s"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
