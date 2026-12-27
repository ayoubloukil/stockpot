import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import {
  computeInventoryDiff,
  convertQuantity,
  normalizeIngredientName,
  normalizeUnit,
} from "@/lib/inventoryDiff";
import { recipeIngredientSchema, syncShoppingListSchema } from "@/lib/validation";
import { z } from "zod";

const ingredientsArraySchema = z.array(recipeIngredientSchema);

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = syncShoppingListSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    let sourceRecipeId: string | null = null;
    let ingredients = parsed.data.ingredients ?? [];

    if (parsed.data.recipeId) {
      const recipe = await prisma.recipe.findFirst({
        where: { id: parsed.data.recipeId, userId: session.userId },
      });

      if (!recipe) {
        return NextResponse.json({ error: "Recipe not found" }, { status: 404 });
      }

      sourceRecipeId = recipe.id;
      const parsedIngredients = ingredientsArraySchema.safeParse(recipe.ingredients);
      if (!parsedIngredients.success) {
        return NextResponse.json(
          { error: "Recipe ingredients are malformed." },
          { status: 422 }
        );
      }
      ingredients = parsedIngredients.data;
    }

    const [pantryItems, existingUnchecked] = await Promise.all([
      prisma.pantryItem.findMany({
        where: { userId: session.userId },
        select: { id: true, name: true, quantity: true, unit: true },
      }),
      prisma.shoppingListItem.findMany({
        where: { userId: session.userId, checked: false },
      }),
    ]);

    const diff = computeInventoryDiff(ingredients, pantryItems);

    const added: Array<{ id: string; name: string; quantity: number; unit: string }> = [];
    const merged: Array<{ id: string; name: string; quantity: number; unit: string }> = [];
    const warnings = [...diff.warnings];

    const workingUnchecked = [...existingUnchecked];

    await prisma.$transaction(async (tx) => {
      for (const need of diff.missing) {
        const match = workingUnchecked.find(
          (item) => normalizeIngredientName(item.name) === need.normalizedName
        );

        if (match) {
          const converted = convertQuantity(need.quantity, need.unit, match.unit);
          if (converted !== null) {
            const newQty = Math.round((match.quantity + converted) * 100) / 100;
            const updated = await tx.shoppingListItem.update({
              where: { id: match.id },
              data: {
                quantity: newQty,
                ...(sourceRecipeId && !match.sourceRecipeId ? { sourceRecipeId } : {}),
              },
            });
            match.quantity = updated.quantity;
            merged.push({
              id: updated.id,
              name: updated.name,
              quantity: updated.quantity,
              unit: updated.unit,
            });
            continue;
          } else {
            warnings.push({
              ingredient: need.name,
              recipeUnit: need.unit,
              pantryUnit: normalizeUnit(match.unit),
              message: `Shopping list already has "${match.name}" in "${match.unit}" while recipe needs "${need.unit}". Added as a separate row for review.`,
            });
          }
        }

        const created = await tx.shoppingListItem.create({
          data: {
            userId: session.userId,
            name: need.name,
            quantity: need.quantity,
            unit: normalizeUnit(need.unit),
            checked: false,
            sourceRecipeId,
          },
        });
        workingUnchecked.push(created);
        added.push({
          id: created.id,
          name: created.name,
          quantity: created.quantity,
          unit: created.unit,
        });
      }
    });

    return NextResponse.json({
      added,
      merged,
      satisfied: diff.satisfied,
      warnings,
      missingCount: diff.missing.length,
    });
  } catch (error) {
    console.error("Sync shopping list error:", error);
    return NextResponse.json({ error: "Unable to sync shopping list." }, { status: 500 });
  }
}
