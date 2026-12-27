import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { pantryItemCreateSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category")?.trim();
  const q = searchParams.get("q")?.trim();

  const items = await prisma.pantryItem.findMany({
    where: {
      userId: session.userId,
      ...(category && category !== "all" ? { category } : {}),
      ...(q
        ? {
            name: {
              contains: q,
              mode: "insensitive",
            },
          }
        : {}),
    },
    orderBy: [{ expiresAt: "asc" }, { createdAt: "desc" }],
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
    const parsed = pantryItemCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const item = await prisma.pantryItem.create({
      data: {
        userId: session.userId,
        name: parsed.data.name,
        quantity: parsed.data.quantity,
        unit: parsed.data.unit.toLowerCase(),
        category: parsed.data.category,
        expiresAt: parsed.data.expiresAt ?? null,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    console.error("Create pantry item error:", error);
    return NextResponse.json({ error: "Unable to create pantry item." }, { status: 500 });
  }
}
