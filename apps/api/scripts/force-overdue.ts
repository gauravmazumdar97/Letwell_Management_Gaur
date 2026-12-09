import { prisma } from "../src/lib/prisma.js";

const inv = await prisma.invoice.findFirst({
  where: { status: { in: ["DUE", "PARTIALLY_PAID"] } },
  orderBy: { createdAt: "desc" },
});

if (!inv) {
  console.log("none");
  await prisma.$disconnect();
  process.exit(0);
}

await prisma.invoice.update({
  where: { id: inv.id },
  data: { dueDate: new Date("2020-01-01T00:00:00.000Z") },
});

console.log(inv.id);
await prisma.$disconnect();
