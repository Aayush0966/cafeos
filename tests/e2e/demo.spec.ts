import { add, expect, test } from "./cafe";

test("a visitor picks a demo table and places a real order", async ({ page }) => {
  // Table 1 holds the sample order after a reset, so the real order goes on Table 3.
  const table = test.info().project.name === "phone" ? 2 : 3;
  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: "Pick a table" })).toBeVisible();
  await page.getByRole("button", { name: `Table ${table}` }).click();
  await expect(page).toHaveURL(/\/table$/);
  await expect(page.getByRole("heading", { name: new RegExp(`Table ${table}`) })).toBeVisible();
  await page.getByRole("link", { name: "See the menu" }).click();
  await add(page, "Cappuccino");
  await page.getByRole("link", { name: /Your order/ }).click();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page).toHaveURL(/\/table\/orders\//);
  await page.getByRole("navigation", { name: "Demo" }).getByRole("link", { name: "Kitchen" }).click();
  const slip = page.locator(".slip", { hasText: `Table ${table}` });
  await expect(slip).toBeVisible();
  const isPhone = test.info().project.name === "phone";
  for (const [button, column] of [
    ["Accept", "Accepted"],
    ["Start", "Preparing"],
    ["Ready", "Ready"],
    ["Served", ""],
  ] as const) {
    await slip.getByRole("button", { name: `${button}: Table ${table}` }).click();
    if (isPhone && column)
      await page.getByRole("group", { name: "Column" }).getByText(column).click();
  }
  await expect(slip).toBeHidden();
  await page.getByRole("navigation", { name: "Demo" }).getByRole("link", { name: "Cashier" }).click();
  await page.getByRole("button", { name: new RegExp(`Table ${table}`) }).click();
  await page.getByRole("button", { name: "Payment done" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Payment done" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: `Close table ${table}` }).click();
  await page.getByRole("navigation", { name: "Demo" }).getByRole("link", { name: "Table", exact: true }).click();
  await page.getByRole("link", { name: "Pick another table" }).click();
  await expect(page.getByRole("heading", { name: "Pick a table" })).toBeVisible();
});

test("demo eSewa pays from the guest bill without the cashier", async ({ page }) => {
  const table = test.info().project.name === "phone" ? 8 : 7;
  await page.goto("/demo");
  await page.getByRole("button", { name: `Table ${table}` }).click();
  await page.getByRole("link", { name: "See the menu" }).click();
  await add(page, "Cappuccino");
  await page.locator('a[href="/table/order"]').click();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page).toHaveURL(/\/table\/orders\//);
  await page.getByRole("link", { name: "See the bill" }).click();
  await page.getByText("eSewa", { exact: true }).click();
  await page.getByRole("button", { name: "Pay Rs 320 with eSewa" }).click();
  await expect(page.getByText("Simulated payment — recording it as paid.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "All settled" })).toBeVisible();
  await expect(page.locator(".payers")).toContainText("Paid by eSewa");
});

test("owner setup stays closed without an invite code", async ({ page }) => {
  await page.goto("/start");
  await expect(page.getByRole("heading", { name: "Setup is by invitation" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Create café" })).toHaveCount(0);
  await page.goto("/start?invite=wrong-code");
  await expect(page.getByRole("heading", { name: "Setup is by invitation" })).toBeVisible();
});

test("the landing page offers the demo and a setup booking", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Try demo" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Book setup" }).first()).toBeVisible();
  await expect(page.getByText("Sign up free")).toHaveCount(0);
});

test("checkout fits a short screen and never flashes an empty cart after sending", async ({ page }) => {
  const phone = test.info().project.name === "phone";
  const table = phone ? 4 : 5;
  await page.goto("/demo");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("button", { name: `Table ${table}` }).click();
  await page.getByRole("link", { name: "See the menu" }).click();
  for (const name of ["Cappuccino", "Espresso", "Flat white", "Chicken momo"])
    await add(page, name);
  await page.getByRole("link", { name: /Your order/ }).click();
  const send = page.getByRole("button", { name: "Place order" });
  await expect(send).toBeInViewport({ ratio: 1 });
  const sizes = phone ? [[320, 568], [667, 375]] : [[1280, 720], [1024, 580]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect(send).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".total")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height);
  }
  await page.getByRole("button", { name: "Remove Chicken momo" }).click();
  await expect(page.locator(".total")).toContainText("Rs 840");
  await expect(send).toBeInViewport({ ratio: 1 });

  // A normal locator assertion after navigation would miss a one-frame flash.
  await page.evaluate(() => {
    // Next can keep the previous page mounted but hidden.
    new MutationObserver(() => {
      const headings = document.querySelectorAll("main h1");
      for (const heading of headings)
        if (heading.checkVisibility() && heading.textContent === "Nothing here yet")
          document.body.dataset.emptyCartSeen = "true";
    }).observe(document.body, { childList: true, subtree: true });
  });
  await send.click();
  await expect(page).toHaveURL(/\/table\/orders\//);
  await expect(page.getByRole("heading", { name: "We’ve got your order" })).toBeVisible();
  await expect(page.locator("body")).not.toHaveAttribute("data-empty-cart-seen", "true");
  await expect(page.locator(".what li")).toHaveCount(3);
  await page.goBack();
  await expect(page).toHaveURL(/\/table\/menu$/);
});
