import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const savedParam = searchParams.get("saved");

  const recipes = await prisma.recipe.findMany({
    where: {
      userId: session.userId,
      ...(savedParam === "true" ? { isSaved: true } : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ recipes });
}
