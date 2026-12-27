export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function getDaysUntilExpiry(expiresAt: string | Date | null | undefined): number | null {
  if (!expiresAt) return null;
  const expiry = new Date(expiresAt);
  if (Number.isNaN(expiry.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(expiry);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getExpiryBadge(expiresAt: string | Date | null | undefined): {
  label: string;
  tone: "danger" | "warn" | "neutral" | "none";
} {
  const days = getDaysUntilExpiry(expiresAt);
  if (days === null) return { label: "No expiry", tone: "none" };
  if (days < 0) return { label: `Expired ${Math.abs(days)}d ago`, tone: "danger" };
  if (days === 0) return { label: "Expires today", tone: "danger" };
  if (days === 1) return { label: "1 day left", tone: "warn" };
  if (days <= 3) return { label: `${days} days left`, tone: "warn" };
  if (days <= 7) return { label: `${days}d left`, tone: "neutral" };
  return { label: `${days}d left`, tone: "none" };
}

export function formatQuantity(quantity: number): string {
  const rounded = Math.round(quantity * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, "");
}

export function formatCategory(category: string): string {
  if (!category) return "Other";
  return category.charAt(0).toUpperCase() + category.slice(1).toLowerCase();
}
