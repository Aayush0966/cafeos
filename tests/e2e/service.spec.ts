import { add, expect, placeOrder, test } from "./cafe";

test("an order goes from the table to the kitchen to the till", async ({ cafe }) => {
  // Multiple cross-device polls and a real production build on a shared runner.
  test.slow();
  const [guest, kitchen, cashier] = await Promise.all([
    cafe.guest(),
    cafe.staff("KITCHEN"),
    cafe.staff("CASHIER"),
  ]);
  await add(guest, "Cappuccino", { oat: true, more: 1 });
  await add(guest, "Chicken momo", { note: "No onion" });
  await placeOrder(guest, cafe);
  await expect(guest.getByText("About 15 minutes")).toBeVisible();

  // The kitchen moves it along, and the guest's screen follows by itself.
  const slip = kitchen.locator(".slip", { hasText: "Table 4" });
  await expect(slip).toContainText("Oat milk");
  await expect(slip).toContainText("No onion");
  const isPhone = test.info().project.name === "phone";
  const heading = guest.getByRole("heading", { level: 1 });
  for (const [button, column, says] of [
    ["Accept", "Accepted", "Next in line"],
    ["Start", "Preparing", "Being made now"],
    ["Ready", "Ready", "On its way"],
  ]) {
    await slip.getByRole("button", { name: `${button}: Table 4` }).click();
    if (isPhone) await kitchen.getByRole("group", { name: "Column" }).getByText(column).click();
    await expect(heading).toHaveText(says);
  }
  await slip.getByRole("button", { name: "Served: Table 4" }).click();
  await expect(slip).toBeHidden();

  // Two people split it. The first pays by eSewa.
  await guest.getByRole("link", { name: "See the bill" }).click();
  await guest.getByRole("button", { name: "Split evenly" }).click();
  await guest.getByLabel(/Your name/).fill("Asha");
  await guest.getByText("eSewa", { exact: true }).click();
  await guest.getByRole("button", { name: "Ask to pay Rs 570" }).click();
  await expect(guest.getByText("Someone is on their way")).toBeVisible();

  await cashier.getByRole("button", { name: /Table 4/ }).click();
  await cashier.getByRole("button", { name: "eSewa, Rs 570" }).click();
  await cashier.getByLabel("Transaction code").fill("0ab12c");
  await cashier.getByRole("dialog").getByRole("button", { name: "Payment done" }).click();
  await expect(cashier.getByText("Still to pay").locator("..")).toContainText("Rs 570");
  await expect(guest.locator(".payers")).toContainText("Paid by eSewa");
  await expect(guest.getByText("Left to pay", { exact: true }).locator("..")).toContainText(
    "Rs 570",
  );

  // The same code can't pay for the other half.
  await cashier.getByRole("button", { name: "Payment done" }).click();
  const till = cashier.getByRole("dialog");
  await till.getByText("Khalti").click();
  await till.getByText("eSewa").click();
  await till.getByLabel("Transaction code").fill("0AB12C");
  await till.getByRole("button", { name: "Payment done" }).click();
  await expect(till.getByRole("alert")).toContainText("already in the ledger");
  await till.getByText("Cash", { exact: true }).click();
  await till.getByRole("button", { name: "Rs 1,000" }).click();
  await expect(till.locator(".change")).toHaveText("Change Rs 430");
  await till.getByRole("button", { name: "Payment done" }).click();
  await cashier.getByRole("button", { name: "Close table 4" }).click();
  await expect(cashier.getByText("No open tables")).toBeVisible();
  await expect(heading).toHaveText("All settled");

  // Everything is in the ledger, and a cashier can't undo any of it.
  await cashier.getByRole("link", { name: "Ledger" }).click();
  await expect(cashier.locator(".totals")).toContainText("Rs 1,140");
  await expect(cashier.locator("tbody tr")).toHaveCount(2);
  await expect(cashier.getByText("0AB12C")).toBeVisible();
  await expect(cashier.getByRole("button", { name: /Undo/ })).toHaveCount(0);

  const owner = await cafe.staff("OWNER");
  await owner.goto("/ledger");
  await owner
    .getByRole("button", { name: /Undo Rs 570/ })
    .first()
    .click();
  await owner.getByRole("dialog").getByRole("textbox").fill("Counted twice");
  await owner.getByRole("button", { name: "Undo payment" }).click();
  await expect(owner.locator(".totals")).toContainText("Rs 570");
  await expect(owner.locator("tbody tr")).toHaveCount(3);
});

test("staff only reach the screens for their work", async ({ cafe }) => {
  const kitchen = await cafe.staff("KITCHEN");
  await expect(kitchen).toHaveURL(/\/kitchen$/);
  for (const path of ["/cashier", "/ledger", "/team"]) {
    await kitchen.goto(path);
    await expect(kitchen).toHaveURL(/\/kitchen$/);
  }
  expect((await kitchen.request.get("/cashier/live")).status()).toBe(401);

  const guest = await cafe.guest();
  await guest.goto("/kitchen");
  await expect(guest).toHaveURL(/\/sign-in$/);
  expect((await guest.request.get("/kitchen/live")).status()).toBe(401);
});

test("someone new gets a password, and chooses their own", async ({ cafe, browser }) => {
  const owner = await cafe.staff("OWNER");
  await owner.goto("/team");
  await owner.getByRole("button", { name: "Add someone" }).click();
  const email = `new-${cafe.slug}@example.com`;
  await owner.getByLabel("Name").fill("Gita");
  await owner.getByLabel("Email").fill(email);
  await owner
    .getByRole("dialog")
    .getByRole("radio", { name: /^Kitchen/ })
    .check();
  await owner.getByRole("button", { name: "Add to the team" }).click();
  const first = (await owner.locator(".given").textContent())!;

  const context = await browser.newContext({ extraHTTPHeaders: { "x-real-ip": cafe.slug } });
  const gita = await context.newPage();
  await gita.goto("/sign-in");
  await gita.getByLabel("Email").fill(email);
  await gita.getByLabel("Password").fill("not this one");
  await gita.getByRole("button", { name: "Sign in" }).click();
  await expect(gita.getByRole("alert").first()).toContainText("don’t go together");
  await gita.getByLabel("Password").fill(first);
  await gita.getByRole("button", { name: "Sign in" }).click();
  await expect(gita).toHaveURL(/\/password$/);
  await gita.goto("/kitchen");
  await expect(gita).toHaveURL(/\/password$/);
});
