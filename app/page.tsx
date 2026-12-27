import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Camera,
  ChefHat,
  CheckCircle2,
  ListChecks,
  Package,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { getSession } from "@/lib/auth";

export default async function HomePage() {
  const session = await getSession();
  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sage-600 text-white shadow-sm">
              <ChefHat className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight text-ink">
              Stockpot
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login" className="btn-ghost">
              Sign in
            </Link>
            <Link href="/register" className="btn-primary">
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-sage-50 px-3.5 py-1 text-xs font-medium text-sage-700">
            <Sparkles className="h-3.5 w-3.5" />
            AI-Powered Kitchen Planning
          </span>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            Cook from what you have.
            <span className="block text-sage-600">Waste less every week.</span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
            Stockpot combines visual pantry scanning, expiry-aware meal generation,
            and smart metric-aware shopping list syncing in one calm workspace.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className="btn-primary w-full px-6 py-3 sm:w-auto">
              Create your pantry
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/login" className="btn-secondary w-full px-6 py-3 sm:w-auto">
              Sign in to demo
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          <div className="card p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage-50 text-sage-700">
              <Camera className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-ink">
              AI Vision Pantry Scan
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Snap a photo of your fridge or groceries. Review, edit, and uncheck
              detected items before saving them to your inventory.
            </p>
          </div>

          <div className="card p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage-50 text-sage-700">
              <Package className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-ink">
              Expiry-First Recipes
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Generate tailored recipes with approximate macros that prioritize
              ingredients expiring within the next 3 days.
            </p>
          </div>

          <div className="card p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage-50 text-sage-700">
              <ListChecks className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-ink">
              Smart Inventory Diff
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Automatically converts metric units, merges duplicates, and syncs
              only the exact deficits straight to your shopping list.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-sage-600" />
            PostgreSQL + Prisma
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-sage-600" />
            Zod-Validated AI Output
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-sage-600" />
            Mock Mode Ready
          </span>
        </div>
      </main>
    </div>
  );
}
