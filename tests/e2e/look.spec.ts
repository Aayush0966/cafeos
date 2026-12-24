import { add, check, checkThumbs, expect, placeOrder, test } from "./cafe";

test("guest screens", async ({ cafe }) => {
  test.slow();
  const page = await cafe.guest();
  const isPhone = test.info().project.name === "phone";
  // The narrowest phones still in use.
  if (isPhone) await page.setViewportSize({ width: 320, height: 568 });
  const look = async (name: string) => {
    await check(page, name);
    if (isPhone) await checkThumbs(page, name);
  };
  await look("Menu");
  await page.getByRole("button", { name: /^Cappuccino/ }).click();
  await look("Dish");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Cinnamon roll/ }).click();
  await look("Sold out dish");
  await page.keyboard.press("Escape");
  await add(page, "Cappuccino", { note: "Extra hot" });
  await look("Menu with a cart");
  await page.getByRole("link", { name: /Your order/ }).click();
  await look("Cart");
  await page.goBack();
  await placeOrder(page, cafe);
  await look("Order");
  await page.getByRole("link", { name: "See the bill" }).click();
  for (const split of ["All of it", "Split evenly", "Just mine"]) {
    await page.getByRole("button", { name: split }).click();
    await look(`Bill, ${split}`);
  }
  await page.goto("/table/order");
  await look("Empty cart");
  await page.goto("/privacy");
  await look("Privacy");
  const missing = await page.goto("/nowhere");
  expect(missing?.status()).toBe(404);
  await look("Missing page");
});

test("staff screens", async ({ cafe }) => {
  test.slow();
  const guest = await cafe.guest();
  await add(guest, "Chicken momo", { note: "No onion" });
  await placeOrder(guest, cafe);
  const page = await cafe.staff("OWNER");
  if (test.info().project.name === "phone") await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/kitchen");
  await expect(page.locator(".slip")).toBeVisible();
  await check(page, "Kitchen");
  await page.getByRole("button", { name: "What’s sold out" }).click();
  await expect(page.getByLabel("Espresso")).toBeVisible();
  await check(page, "Sold out");
  await page.goto("/cashier");
  await page.getByRole("button", { name: /Table 4/ }).click();
  await check(page, "Table");
  await page.getByRole("button", { name: "Payment done" }).click();
  await check(page, "Payment");
  await page.getByRole("dialog").getByRole("button", { name: "Payment done" }).click();
  await page.goto("/ledger");
  await check(page, "Ledger");
  await page.goto("/team");
  await check(page, "Team");
  await page.getByRole("button", { name: "Add someone" }).click();
  await check(page, "Add someone");
});

test("nothing moves for people who asked for less motion", async ({ cafe }) => {
  const page = await cafe.guest();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await add(page, "Cappuccino");
  const moving = await page.evaluate(() => document.getAnimations().length);
  expect(moving).toBe(0);
});
