import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { shoppingItemUpdateSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.shoppingListItem.findFirst({
    where: { id, userId: session.userId },
  });

  if (!existing) {
    return NextResponse.json({ error: "Shopping list item not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = shoppingItemUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { moveToPantry, ...updateFields } = parsed.data;

    if (moveToPantry) {
      const result = await prisma.$transaction(async (tx) => {
        const pantryItem = await tx.pantryItem.create({
          data: {
            userId: session.userId,
            name: updateFields.name ?? existing.name,
            quantity: updateFields.quantity ?? existing.quantity,
            unit: (updateFields.unit ?? existing.unit).toLowerCase(),
            category: "pantry",
          },
        });
        await tx.shoppingListItem.delete({ where: { id: existing.id } });
        return pantryItem;
      });

      return NextResponse.json({ movedToPantry: true, pantryItem: result });
    }

    const item = await prisma.shoppingListItem.update({
      where: { id: existing.id },
      data: {
        ...(updateFields.name !== undefined ? { name: updateFields.name } : {}),
        ...(updateFields.quantity !== undefined ? { quantity: updateFields.quantity } : {}),
        ...(updateFields.unit !== undefined ? { unit: updateFields.unit.toLowerCase() } : {}),
        ...(updateFields.checked !== undefined ? { checked: updateFields.checked } : {}),
      },
      include: {
        sourceRecipe: {
          select: { id: true, title: true },
        },
      },
    });

    return NextResponse.json({ item });
  } catch (error) {
    console.error("Update shopping item error:", error);
    return NextResponse.json({ error: "Unable to update shopping list item." }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const session = await getSessionFromRequest(_req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.shoppingListItem.findFirst({
    where: { id, userId: session.userId },
  });

  if (!existing) {
    return NextResponse.json({ error: "Shopping list item not found" }, { status: 404 });
  }

  await prisma.shoppingListItem.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
