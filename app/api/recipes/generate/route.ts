import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { generateRecipesFromPantry } from "@/lib/ai";
import { AiUpstreamError, parseAiHeaders } from "@/lib/aiConfig";
import { generateRecipesRequestSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const headerResult = parseAiHeaders(req.headers);
  if (!headerResult.ok) {
    return NextResponse.json({ error: headerResult.error }, { status: 400 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = generateRecipesRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const [user, pantryItems] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.userId },
        select: { dietaryPrefs: true },
      }),
      prisma.pantryItem.findMany({
        where: { userId: session.userId },
        orderBy: [{ expiresAt: "asc" }, { createdAt: "desc" }],
      }),
    ]);

    const storedPrefs = Array.isArray(user?.dietaryPrefs)
      ? user.dietaryPrefs.filter((p): p is string => typeof p === "string")
      : [];

    const effectivePrefs = parsed.data.dietaryPrefs ?? storedPrefs;

    const result = await generateRecipesFromPantry(
      {
        pantryItems,
        dietaryPrefs: effectivePrefs,
        goal: parsed.data.goal,
        maxPrepMinutes: parsed.data.maxPrepMinutes,
      },
      headerResult.config
    );

    const savedRecords = await prisma.$transaction(
      result.recipes.map((recipe) =>
        prisma.recipe.create({
          data: {
            userId: session.userId,
            title: recipe.title,
            description: recipe.description,
            prepTimeMinutes: recipe.prepTimeMinutes,
            ingredients: recipe.ingredients,
            instructions: recipe.instructions,
            macros: recipe.macros,
            isSaved: false,
          },
        })
      )
    );

    return NextResponse.json({
      recipes: savedRecords,
      mock: result.mock,
      usedMockMode: result.usedMockMode,
      provider: result.provider,
      source: result.source,
    });
  } catch (error) {
    if (error instanceof AiUpstreamError) {
      return NextResponse.json(
        { error: error.message, provider: error.provider },
        { status: error.status }
      );
    }
    console.error("Generate recipes error:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { error: "Failed to generate recipes." },
      { status: 500 }
    );
  }
}
