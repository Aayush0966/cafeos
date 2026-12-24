import {test,expect} from "./cafe";
test("a manager edits the menu and prints a table card",async({cafe})=>{
 const page=await cafe.staff("MANAGER");
 await page.goto("/manage?tab=Menu");
 await page.getByRole("button",{name:"Add dish"}).click();
 const dialog=page.getByRole("dialog");
 await dialog.getByLabel("Name",{exact:true}).fill("Honey toast");
 await dialog.getByLabel("Price (Rs)").fill("275");
 await dialog.getByRole("button",{name:"Save"}).click();
 await expect(dialog).toBeHidden();
 await expect(page.getByText("Honey toast",{exact:true})).toBeVisible();
 await page.getByRole("link",{name:"Tables",exact:true}).click();
 await expect(page.getByRole("link",{name:"Download QR for table 4"})).toBeVisible();
 await page.goto("/menu/"+cafe.slug);
 await expect(page.getByRole("button",{name:/Honey toast/})).toBeVisible();
});
test("a cashier can send a walk-in ticket and see a receipt",async({cafe})=>{
 const page=await cafe.staff("CASHIER");
 await page.getByRole("link",{name:"New order"}).click();
 await page.getByRole("button",{name:/Espresso/}).click();
 await page.getByRole("button",{name:/Add · Rs/}).click();
 await page.getByRole("button",{name:/Send to kitchen/}).click();
 await page.getByRole("button",{name:/Walk-in 1/}).click();
 await page.getByRole("link",{name:"Receipt",exact:true}).click();
 await expect(page.locator(".paper-receipt")).toContainText("Espresso");
 await page.goto("/manage");
 await expect(page).toHaveURL(/\/cashier$/);
});