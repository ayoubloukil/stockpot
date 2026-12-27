import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = "demo@stockpot.app";
  const passwordHash = await bcrypt.hash("stockpot123", 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Chef Demo",
      passwordHash,
      dietaryPrefs: ["High-Protein"],
    },
  });

  const existingPantryCount = await prisma.pantryItem.count({
    where: { userId: user.id },
  });

  if (existingPantryCount === 0) {
    const daysFromNow = (days: number) => {
      const d = new Date();
      d.setDate(d.getDate() + days);
      return d;
    };

    await prisma.pantryItem.createMany({
      data: [
        { userId: user.id, name: "Baby Spinach", quantity: 150, unit: "g", category: "produce", expiresAt: daysFromNow(2) },
        { userId: user.id, name: "Cherry Tomatoes", quantity: 250, unit: "g", category: "produce", expiresAt: daysFromNow(3) },
        { userId: user.id, name: "Chicken Breast", quantity: 500, unit: "g", category: "protein", expiresAt: daysFromNow(2) },
        { userId: user.id, name: "Greek Yogurt", quantity: 400, unit: "g", category: "dairy", expiresAt: daysFromNow(5) },
        { userId: user.id, name: "Eggs", quantity: 6, unit: "pcs", category: "protein", expiresAt: daysFromNow(10) },
        { userId: user.id, name: "Quinoa", quantity: 500, unit: "g", category: "grains", expiresAt: daysFromNow(120) },
        { userId: user.id, name: "Olive Oil", quantity: 500, unit: "ml", category: "pantry", expiresAt: daysFromNow(180) },
        { userId: user.id, name: "Garlic", quantity: 6, unit: "clove", category: "produce", expiresAt: daysFromNow(14) },
        { userId: user.id, name: "Cumin", quantity: 40, unit: "g", category: "spices", expiresAt: daysFromNow(300) },
      ],
    });
  }

  console.log(`Seeded demo account: ${email} / stockpot123`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
