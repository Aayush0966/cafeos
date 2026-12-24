import {test,expect,check} from "./cafe";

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
 const chart=page.getByRole("group",{name:"Sales by dish"});
 await chart.getByRole("button",{name:/Almond croissant/}).click();
 await expect(page.locator(".pulse output")).toContainText("Rs 310");
 await page.getByRole("button",{name:"Start over"}).click();
 await expect(page.getByRole("button",{name:"Send to kitchen · Rs 690"})).toBeVisible();
});

test("the demo fits small screens and respects reduced motion",async({page})=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 if(test.info().project.name==="phone")await page.setViewportSize({width:320,height:568});
 await page.goto("/demo");
 await check(page,"Demo menu");
 await page.getByRole("button",{name:/Send to kitchen/}).click();
 await expect(page.getByRole("heading",{name:"In the kitchen"})).toBeVisible();
 expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);
});
