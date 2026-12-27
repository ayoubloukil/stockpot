import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Camera,
  ListChecks,
  Package,
  Plus,
  Sparkles,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cn, formatCategory, formatQuantity, getExpiryBadge } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const threeDaysFromNow = new Date(now);
  threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
  threeDaysFromNow.setHours(23, 59, 59, 999);

  const [
    totalPantryCount,
    expiringSoonItems,
    savedRecipesCount,
    uncheckedShoppingCount,
    recentRecipes,
  ] = await Promise.all([
    prisma.pantryItem.count({ where: { userId: session.userId } }),
    prisma.pantryItem.findMany({
      where: {
        userId: session.userId,
        expiresAt: {
          not: null,
          lte: threeDaysFromNow,
        },
      },
      orderBy: { expiresAt: "asc" },
      take: 6,
    }),
    prisma.recipe.count({ where: { userId: session.userId, isSaved: true } }),
    prisma.shoppingListItem.count({ where: { userId: session.userId, checked: false } }),
    prisma.recipe.findMany({
      where: { userId: session.userId, isSaved: true },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { id: true, title: true, prepTimeMinutes: true, macros: true },
    }),
  ]);

  const expiringSoonCount = await prisma.pantryItem.count({
    where: {
      userId: session.userId,
      expiresAt: {
        not: null,
        lte: threeDaysFromNow,
      },
    },
  });

  const stats = [
    {
      label: "Pantry items",
      value: totalPantryCount,
      icon: Package,
      href: "/pantry",
      accent: "bg-sage-50 text-sage-700",
    },
    {
      label: "Expiring in 3 days",
      value: expiringSoonCount,
      icon: AlertTriangle,
      href: "/pantry",
      accent: expiringSoonCount > 0 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600",
    },
    {
      label: "Saved recipes",
      value: savedRecipesCount,
      icon: Bookmark,
      href: "/recipes",
      accent: "bg-sage-50 text-sage-700",
    },
    {
      label: "Shopping list items",
      value: uncheckedShoppingCount,
      icon: ListChecks,
      href: "/shopping-list",
      accent: "bg-slate-100 text-slate-700",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Good to see you, {session.name.split(" ")[0] || "Chef"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Here is a quick snapshot of your kitchen inventory and meal plan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/pantry?action=scan" className="btn-secondary">
            <Camera className="h-4 w-4" />
            Scan groceries
          </Link>
          <Link href="/recipes" className="btn-primary">
            <Sparkles className="h-4 w-4" />
            Generate meals
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, href, accent }) => (
          <Link
            key={label}
            href={href}
            className="card group flex items-center justify-between p-5 transition hover:border-sage-300"
          >
            <div>
              <p className="text-sm font-medium text-slate-500">{label}</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight text-ink">
                {value}
              </p>
            </div>
            <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl", accent)}>
              <Icon className="h-5 w-5" />
            </div>
          </Link>
        ))}
      </div>

      {/* Two-column Content */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">Expiring soon</h2>
              <p className="text-xs text-slate-500">
                Items due within the next 3 days (or overdue)
              </p>
            </div>
            <Link
              href="/pantry"
              className="inline-flex items-center gap-1 text-xs font-medium text-sage-700 hover:underline"
            >
              View pantry
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {expiringSoonItems.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center">
              <p className="text-sm font-medium text-slate-700">
                Nothing expiring soon
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add expiry dates in your pantry to stay ahead of food waste.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {expiringSoonItems.map((item) => {
                const badge = getExpiryBadge(item.expiresAt);
                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-ink">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {formatQuantity(item.quantity)} {item.unit} ·{" "}
                        {formatCategory(item.category)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-medium",
                        badge.tone === "danger"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-700"
                      )}
                    >
                      {badge.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">Quick actions</h2>
              <p className="text-xs text-slate-500">
                Jump straight into your kitchen workflow
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Link
              href="/pantry?action=add"
              className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-sage-300 hover:bg-sage-50/40"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sage-50 text-sage-700">
                <Plus className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-medium text-ink">Add pantry item</p>
                <p className="text-xs text-slate-500">Log stock manually</p>
              </div>
            </Link>

            <Link
              href="/pantry?action=scan"
              className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-sage-300 hover:bg-sage-50/40"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sage-50 text-sage-700">
                <Camera className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-medium text-ink">Scan fridge</p>
                <p className="text-xs text-slate-500">AI photo detection</p>
              </div>
            </Link>

            <Link
              href="/recipes"
              className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-sage-300 hover:bg-sage-50/40"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sage-50 text-sage-700">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-medium text-ink">Plan meals</p>
                <p className="text-xs text-slate-500">3 tailored recipes</p>
              </div>
            </Link>

            <Link
              href="/shopping-list"
              className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-sage-300 hover:bg-sage-50/40"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sage-50 text-sage-700">
                <ListChecks className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-medium text-ink">Shopping list</p>
                <p className="text-xs text-slate-500">
                  {uncheckedShoppingCount} item{uncheckedShoppingCount === 1 ? "" : "s"} left
                </p>
              </div>
            </Link>
          </div>

          {recentRecipes.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">
                Recently saved
              </p>
              <div className="space-y-2">
                {recentRecipes.map((r) => {
                  const macros = r.macros as { calories?: number } | null;
                  return (
                    <Link
                      key={r.id}
                      href="/recipes?tab=saved"
                      className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition hover:bg-slate-50"
                    >
                      <span className="truncate font-medium text-ink">{r.title}</span>
                      <span className="shrink-0 text-xs text-slate-500">
                        {r.prepTimeMinutes}m · {Math.round(macros?.calories ?? 0)} kcal
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
