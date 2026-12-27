import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { shoppingItemCreateSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const items = await prisma.shoppingListItem.findMany({
    where: { userId: session.userId },
    include: {
      sourceRecipe: {
        select: { id: true, title: true },
      },
    },
    orderBy: [{ checked: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = shoppingItemCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    let validSourceRecipeId: string | null = null;
    if (parsed.data.sourceRecipeId) {
      const recipe = await prisma.recipe.findFirst({
        where: { id: parsed.data.sourceRecipeId, userId: session.userId },
        select: { id: true },
      });
      validSourceRecipeId = recipe?.id ?? null;
    }

    const item = await prisma.shoppingListItem.create({
      data: {
        userId: session.userId,
        name: parsed.data.name,
        quantity: parsed.data.quantity,
        unit: parsed.data.unit.toLowerCase(),
        sourceRecipeId: validSourceRecipeId,
      },
      include: {
        sourceRecipe: {
          select: { id: true, title: true },
        },
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    console.error("Create shopping item error:", error);
    return NextResponse.json({ error: "Unable to create shopping list item." }, { status: 500 });
  }
}
