import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { pantryBulkCreateSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = pantryBulkCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const created = await prisma.$transaction(
      parsed.data.items.map((item) =>
        prisma.pantryItem.create({
          data: {
            userId: session.userId,
            name: item.name,
            quantity: item.quantity,
            unit: item.unit.toLowerCase(),
            category: item.category,
            expiresAt: item.expiresAt ?? null,
          },
        })
      )
    );

    return NextResponse.json({ items: created, count: created.length }, { status: 201 });
  } catch (error) {
    console.error("Bulk pantry create error:", error);
    return NextResponse.json({ error: "Unable to save pantry items." }, { status: 500 });
  }
}
