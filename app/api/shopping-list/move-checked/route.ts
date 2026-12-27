import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const checkedItems = await prisma.shoppingListItem.findMany({
      where: { userId: session.userId, checked: true },
    });

    if (checkedItems.length === 0) {
      return NextResponse.json({ movedCount: 0, pantryItems: [] });
    }

    const createdPantryItems = await prisma.$transaction(async (tx) => {
      const created = [];
      for (const item of checkedItems) {
        const pantryItem = await tx.pantryItem.create({
          data: {
            userId: session.userId,
            name: item.name,
            quantity: item.quantity,
            unit: item.unit,
            category: "pantry",
          },
        });
        created.push(pantryItem);
      }

      await tx.shoppingListItem.deleteMany({
        where: {
          userId: session.userId,
          id: { in: checkedItems.map((i) => i.id) },
        },
      });

      return created;
    });

    return NextResponse.json({
      movedCount: createdPantryItems.length,
      pantryItems: createdPantryItems,
    });
  } catch (error) {
    console.error("Move checked to pantry error:", error);
    return NextResponse.json(
      { error: "Unable to move checked items to pantry." },
      { status: 500 }
    );
  }
}
