import { ensureDemo, resetDemo } from "../../src/lib/demo.ts";
import { prisma } from "../../src/lib/prisma.ts";

/** Demo tables are shared, so each Playwright run starts from an empty Kiln. */
export default async function setup() {
  await ensureDemo();
  await resetDemo();
  await prisma.$disconnect();
}
