// A small café in the test database, made fresh for each test.
import "dotenv/config";
import { randomUUID } from "node:crypto";

const url = process.env.TEST_DATABASE_URL;
// These tests delete things. Never let them near a database in use.
if (!url || !/test/.test(new URL(url).pathname))
  throw new Error('Set TEST_DATABASE_URL to a database with "test" in its name.');
process.env.DATABASE_URL = url;
delete process.env.VERCEL_ENV;

export const { prisma } = await import("../../src/lib/prisma.ts");
const { hashPassword } = await import("../../src/lib/password.ts");
const { findStaff, signIn } = await import("../../src/lib/staff.ts");
const { findSeat, takeSeat, proveByCode } = await import("../../src/lib/seat.ts");
const { counterCode } = await import("../../src/lib/presence.ts");
const { createOrder } = await import("../../src/lib/guest.ts");

export const PASSWORD = "a password for tests";
const passwordHash = await hashPassword(PASSWORD);

export async function openCafe() {
  const slug = `cafe-${randomUUID()}`;
  const cafe = await prisma.restaurant.create({
    data: {
      name: slug,
      slug,
      tables: { create: [{ number: 1 }, { number: 2 }] },
      items: {
        create: [
          { name: "Chiya", pricePaisa: 15000, prepMinutes: 4 },
          { name: "Momo", pricePaisa: 38000, prepMinutes: 15 },
        ],
      },
    },
    include: { tables: { orderBy: { number: "asc" } }, items: { orderBy: { name: "asc" } } },
  });
  const [chiya, momo] = cafe.items;

  /** Signs someone new in, the way the sign-in page does. */
  async function staff(role: "OWNER" | "MANAGER" | "KITCHEN" | "CASHIER") {
    const email = `${randomUUID()}@example.com`;
    await prisma.user.create({
      data: {
        email,
        name: role.toLowerCase(),
        passwordHash,
        memberships: { create: { restaurantId: cafe.id, role } },
      },
    });
    const result = await signIn({ email, password: PASSWORD }, randomUUID());
    if (!("key" in result)) throw new Error(result.problem);
    return (await findStaff(result.key))!;
  }

  /** Someone who scans a table's code and proves they are in the café. */
  async function sit(table = 0) {
    const key = (await takeSeat(cafe.tables[table].qrToken, undefined))!;
    await proveByCode((await findSeat(key))!, counterCode(cafe.counterKey));
    const seat = async () => (await findSeat(key))!;
    return {
      seat,
      async order(chiyas: number, momos = 0, more: { note?: string; key?: string } = {}) {
        const lines = [
          { itemId: chiya.id, quantity: chiyas },
          { itemId: momo.id, quantity: momos },
        ]
          .filter(({ quantity }) => quantity)
          .map((line) => ({ ...line, optionIds: [], note: more.note ?? "" }));
        return createOrder(await seat(), {
          key: more.key ?? randomUUID(),
          expected: chiyas * chiya.pricePaisa + momos * momo.pricePaisa,
          lines,
        });
      },
    };
  }
  return { ...cafe, chiya, momo, staff, sit };
}

export const orderId = (
  result: Awaited<
    ReturnType<Awaited<ReturnType<Awaited<ReturnType<typeof openCafe>>["sit"]>>["order"]>
  >,
) => {
  if ("problem" in result) throw new Error(result.problem);
  return result.orderId;
};
