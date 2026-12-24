import { add, expect, placeOrder, test } from "./cafe";

test("the menu can be searched and filtered", async ({ cafe }) => {
  const page = await cafe.guest();
  const rows = page.locator(".row");
  await expect(rows).toHaveCount(4);
  await page.getByRole("button", { name: "Veg", exact: true }).click();
  await expect(rows).toHaveCount(3);
  await page.getByRole("button", { name: "Spicy", exact: true }).click();
  await expect(page.getByText("Nothing spicy vegetarian on the menu right now.")).toBeVisible();
  await page.getByRole("button", { name: "Show the whole menu" }).click();
  await page.getByLabel("Search the menu").fill("oat");
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: "Clear search" }).click();

  // Search and sections stay in reach at the end of the list.
  await page.getByRole("navigation", { name: "Menu sections" }).getByText("Kitchen").click();
  await page.locator(".row").last().scrollIntoViewIfNeeded();
  await expect(page.getByLabel("Search the menu")).toBeInViewport();

  await expect(rows.filter({ hasText: "Cinnamon roll" })).toContainText("Sold out");
  await rows.filter({ hasText: "Cinnamon roll" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: /Add/ })).toHaveCount(0);
});

test("a dish opens in a sheet, and closing it goes back to where you were", async ({ cafe }) => {
  const page = await cafe.guest();
  const row = page.getByRole("button", { name: /^Cappuccino/ });
  const sheet = page.getByRole("dialog", { name: "Cappuccino" });
  await row.click();
  await sheet.getByText("Oat").click();
  await sheet.getByRole("button", { name: "One more" }).click();
  await expect(sheet.getByRole("button", { name: /Add to table/ })).toContainText("Rs 760");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(row).toBeFocused();
  await row.click();
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/table\/menu$/);
});

test("the cart keeps count, survives a reload, and can be emptied", async ({ cafe }) => {
  const page = await cafe.guest();
  await add(page, "Cappuccino", { more: 1 });
  await add(page, "Espresso");
  const tray = page.getByRole("link", { name: /Your order/ });
  await expect(tray).toContainText("3");
  await expect(tray).toContainText("Rs 820");
  await page.reload();
  await tray.click();
  await page.getByRole("button", { name: "One fewer: Cappuccino" }).click();
  await expect(page.locator(".total")).toContainText("Rs 500");
  await page.getByRole("button", { name: "Remove Cappuccino" }).click();
  await page.getByRole("button", { name: "Remove Espresso" }).click();
  await expect(page.getByRole("heading", { name: "Nothing here yet" })).toBeVisible();
});

test("an order can be sent again, and other phones at the table see it", async ({ cafe }) => {
  const [asha, bibek] = await Promise.all([cafe.guest(), cafe.guest()]);
  await add(asha, "Cappuccino", { oat: true });
  await placeOrder(asha, cafe);
  await asha.getByRole("button", { name: /Order this again/ }).click();
  await expect(asha).toHaveURL(/\/table\/order$/);
  await expect(asha.locator(".line")).toContainText("Oat milk");
  await expect(asha.locator(".total")).toContainText("Rs 380");

  await add(bibek, "Chicken momo");
  await placeOrder(bibek, cafe);
  await expect(bibek.locator(".others")).toContainText("Cappuccino");
  // Bibek pays only for the momo.
  await bibek.getByRole("link", { name: "See the bill" }).click();
  await bibek.getByRole("button", { name: "Just mine" }).click();
  await bibek.getByRole("button", { name: /^Chicken momo/ }).click();
  await bibek.getByRole("button", { name: "Ask to pay Rs 380" }).click();
  await asha.goto("/table/bill");
  await asha.getByRole("button", { name: "Just mine" }).click();
  await expect(asha.getByRole("button", { name: /^Chicken momo/ })).toBeDisabled();
});

test("losing the connection is said, and mended by itself", async ({ cafe }) => {
  const page = await cafe.guest();
  // However far down the menu they are.
  await page.locator(".row").last().scrollIntoViewIfNeeded();
  await page.context().setOffline(true);
  await expect(page.getByText("We can’t reach the café.")).toBeInViewport();
  await page.context().setOffline(false);
  await expect(page.getByText("We can’t reach the café.")).toBeHidden();
});

test("visitors are counted on the landing page and nowhere else", async ({ cafe }) => {
  const page = await cafe.guest();
  const asked: string[] = [];
  await page.route("https://apogee.lowkeybuilds.dev/**", (route) => {
    asked.push(new URL(page.url()).pathname);
    return route.fulfill({ contentType: "text/javascript", body: "window.counted = true" });
  });
  const counted = () => page.evaluate(() => "counted" in window);
  await page.goto("/");
  await expect.poll(counted).toBe(true);
  // By a link, the way someone would really get from one to the other.
  await page.goto(`/menu/${cafe.slug}`);
  expect(await counted()).toBe(false);
  await page.getByRole("link", { name: "About CafeOS" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(counted).toBe(true);
  await page.goBack();
  await expect(page.locator(".row").first()).toBeVisible();
  expect(await counted()).toBe(false);
  expect(new Set(asked)).toEqual(new Set(["/"]));

  // Even if something put it on a page, the browser would refuse it.
  const refused = await page.evaluate(
    () =>
      new Promise((done) => {
        const script = document.createElement("script");
        script.src = "https://apogee.lowkeybuilds.dev/tracker.js";
        script.onload = () => done(false);
        script.onerror = () => done(true);
        document.head.append(script);
      }),
  );
  expect(refused).toBe(true);
});
