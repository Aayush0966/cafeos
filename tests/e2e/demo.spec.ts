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
  await expect(page.getByRole("button", { name: new RegExp(`Close table ${table}`) })).toBeVisible();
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
