import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { saveRecipeSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = saveRecipeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    if (parsed.data.recipeId) {
      const existing = await prisma.recipe.findFirst({
        where: { id: parsed.data.recipeId, userId: session.userId },
      });

      if (!existing) {
        return NextResponse.json({ error: "Recipe not found" }, { status: 404 });
      }

      const updated = await prisma.recipe.update({
        where: { id: existing.id },
        data: { isSaved: parsed.data.isSaved },
      });

      return NextResponse.json({ recipe: updated });
    }

    const { title, description, prepTimeMinutes, ingredients, instructions, macros } =
      parsed.data;

    if (!title || !description || !prepTimeMinutes || !ingredients || !instructions || !macros) {
      return NextResponse.json(
        { error: "Provide recipeId or full recipe fields to save." },
        { status: 400 }
      );
    }

    const created = await prisma.recipe.create({
      data: {
        userId: session.userId,
        title,
        description,
        prepTimeMinutes,
        ingredients,
        instructions,
        macros,
        isSaved: true,
      },
    });

    return NextResponse.json({ recipe: created }, { status: 201 });
  } catch (error) {
    console.error("Save recipe error:", error);
    return NextResponse.json({ error: "Unable to save recipe." }, { status: 500 });
  }
}
