// A café of its own for every test, so they can all run at once.
import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Browser, type Page } from "@playwright/test";
import { hashPassword } from "../../src/lib/password";
import { counterCode } from "../../src/lib/presence";
import { prisma } from "../../src/lib/prisma";
import type { Role } from "../../src/lib/roles";

export { expect, prisma };
const PASSWORD = "a password for tests";

async function openCafe(browser: Browser) {
  const slug = `e2e-${randomUUID()}`;
  const cafe = await prisma.restaurant.create({
    data: {
      name: "Test Coffee House",
      slug,
      tables: { create: [{ number: 4 }, { number: 5 }] },
    },
    include: { tables: { orderBy: { number: "asc" } } },
  });
  const { id: restaurantId } = cafe;
  const milk = await prisma.modifierGroup.create({
    data: {
      restaurantId,
      name: "Milk",
      minSelect: 1,
      maxSelect: 1,
      options: {
        create: [
          { name: "Whole milk", isDefault: true, sortOrder: 0 },
          { name: "Oat milk", pricePaisa: 6000, sortOrder: 1 },
        ],
      },
    },
  });
  const dish = (name: string, pricePaisa: number, more = {}) => ({
    restaurantId,
    name,
    pricePaisa,
    ...more,
  });
  await prisma.menuCategory.create({
    data: {
      restaurantId,
      name: "Coffee",
      sortOrder: 0,
      items: {
        create: [
          dish("Cappuccino", 32000, {
            isVeg: true,
            prepMinutes: 4,
            description: "Double espresso under close, silky foam",
            modifiers: { create: { groupId: milk.id } },
          }),
          dish("Espresso", 18000, { isVeg: true, prepMinutes: 3, sortOrder: 1 }),
        ],
      },
    },
  });
  await prisma.menuCategory.create({
    data: {
      restaurantId,
      name: "Kitchen",
      sortOrder: 1,
      items: {
        create: [
          dish("Chicken momo", 38000, { isSpicy: true, prepMinutes: 15 }),
          dish("Cinnamon roll", 26000, { isVeg: true, isAvailable: false, sortOrder: 1 }),
        ],
      },
    },
  });

  /** Another phone or till, with an address and cookies of its own. */
  const open = async () => {
    const context = await browser.newContext({
      ...test.info().project.use,
      extraHTTPHeaders: { "x-real-ip": randomUUID() },
    });
    return context.newPage();
  };
  return {
    slug,
    code: () => counterCode(cafe.counterKey),
    /** Someone who scans the code on a table. */
    async guest(table = 0) {
      const page = await open();
      await page.goto(`/t/${cafe.tables[table].qrToken}`);
      await page.getByRole("link", { name: "See the menu" }).click();
      await expect(page).toHaveURL(/\/table\/menu$/);
      return page;
    },
    async staff(role: Role) {
      const email = `${randomUUID()}@example.com`;
      await prisma.user.create({
        data: {
          email,
          name: { OWNER: "Sita", MANAGER: "Hari", KITCHEN: "Bikash", CASHIER: "Mina" }[role],
          passwordHash: await hashPassword(PASSWORD),
          memberships: { create: { restaurantId, role } },
        },
      });
      const page = await open();
      await page.goto("/staff");
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill(PASSWORD);
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page.locator("main h1").first()).toBeAttached();
      await expect(page).not.toHaveURL(/sign-in|staff$/);
      return page;
    },
  };
}
export type TestCafe = Awaited<ReturnType<typeof openCafe>>;

export const test = base.extend<{ cafe: TestCafe }>({
  cafe: async ({ browser }, run) => {
    await run(await openCafe(browser));
  },
});

/** Opens a dish and adds it. */
export async function add(
  page: Page,
  dish: string,
  options: { oat?: boolean; more?: number; note?: string } = {},
) {
  await page.getByRole("button", { name: new RegExp(`^${dish}`) }).click();
  const sheet = page.getByRole("dialog", { name: dish });
  if (options.oat) await sheet.getByText("Oat").click();
  for (let i = 0; i < (options.more ?? 0); i++)
    await sheet.getByRole("button", { name: "One more" }).click();
  if (options.note) await sheet.getByLabel("Note for the kitchen").fill(options.note);
  await sheet.getByRole("button", { name: /Add to table/ }).click();
  await expect(sheet).toBeHidden();
}

/** Sends the order from the menu, with the counter's code if this phone hasn't used it yet. */
export async function placeOrder(page: Page, cafe: TestCafe) {
  await page.getByRole("link", { name: /Your order/ }).click();
  await page.getByRole("button", { name: "Place order" }).click();
  const code = page.locator(".here input");
  await expect(code.or(page.getByText("We’ve got your order").first())).toBeVisible();
  if (await code.isVisible()) {
    await code.fill(cafe.code());
    await page.getByRole("button", { name: "Check code" }).click();
  }
  await expect(page).toHaveURL(/\/table\/orders\//);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We’ve got your order");
}

/** What every screen has to pass: nothing cut off sideways, and no accessibility faults. */
export async function check(page: Page, name: string) {
  // Screens fade in, and half-faded words fail for contrast.
  await page.waitForTimeout(700);
  const wider = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect.soft(wider, `${name} scrolls sideways`).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const faults = violations.map(
    ({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target).join(", ")}`,
  );
  expect.soft(faults, `${name} has accessibility faults`).toEqual([]);
}

/** On a phone, everything to tap is at least 44 pixels high. Links inside a sentence may be smaller. */
export async function checkThumbs(page: Page, name: string) {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main button, main a, dialog button")]
      .filter((element) => element.checkVisibility() && !element.closest("p"))
      .map((element) => ({
        text: element.textContent || element.ariaLabel,
        height: element.getBoundingClientRect().height,
      }))
      .filter(({ height }) => height > 0 && height < 43.5),
  );
  expect.soft(small, `${name} has small buttons`).toEqual([]);
}
