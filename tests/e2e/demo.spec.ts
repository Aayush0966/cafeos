import { test,expect } from "@playwright/test";

test("a visitor can serve a split order without any account",async({page})=>{
 await page.goto("/demo");
 await page.getByLabel("Oat milk").check();
 for(const name of ["Send to kitchen","Accept order","Start preparing","Mark ready","Serve order"]){
   await page.getByRole("button",{name:new RegExp(name)}).click();
 }
 await page.getByLabel("Split evenly").check();
 await page.getByRole("button",{name:"Record Rs 375"}).click();
 await page.getByRole("button",{name:"Record second share · Rs 375"}).click();
 await expect(page.getByText("Sale recorded")).toBeVisible();
 await page.getByRole("button",{name:"Start over"}).click();
 await expect(page.getByRole("button",{name:"Send to kitchen · Rs 690"})).toBeVisible();
});
