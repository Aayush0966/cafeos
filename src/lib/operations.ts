import {randomUUID} from "node:crypto";
import {Prisma} from "@prisma/client";
import {prisma} from "./prisma";
import {check,type Staff} from "./staff";
import {lockTable} from "./seat";

export class Invalid extends Error {}
export function field(f:FormData,key:string,max=100){
 const v=f.get(key)??"";
 if(typeof v!=="string"||v.length>max||v.includes("\0"))throw new Invalid("Check "+key+" and try again.");
 return v.trim()
}
export function numberField(f:FormData,key:string,min:number,max:number,scale=1){
 const raw=field(f,key,15),n=Number(raw)*scale;
 if(!/^-?\d+(\.\d{1,2})?$/.test(raw)||Math.abs(n-Math.round(n))>1e-6||Math.round(n)<min||Math.round(n)>max)throw new Invalid("Check "+key+" and try again.");
 return Math.round(n)
}
export function required(f:FormData,key:string,max=80){
 const v=field(f,key,max);if(!v)throw new Invalid("Enter "+key+".");return v
}
function place(f:FormData){
 const point=(name:string,max:number)=>{
 const raw=field(f,name,24);
 if(!raw)return null;
 if(!/^-?\d+(\.\d+)?$/.test(raw)||Math.abs(Number(raw))>max)throw new Invalid("Check the coordinates.");
 return Number(raw)
 };
 const latitude=point("latitude",90),longitude=point("longitude",180);
 if((latitude===null)!==(longitude===null))throw new Invalid("Enter both coordinates or leave both blank.");
 return {latitude,longitude,radiusMetres:numberField(f,"radius",30,2000)}
}
export async function change(staff:Staff,form:FormData){
 check(staff,"team");
 const {restaurantId,userId:actorId}=staff;
 if(required(form,"cafe")!==restaurantId)throw new Invalid("Your café changed. Refresh and try again.");
 const action=required(form,"action"),id=field(form,"id");
 const where={id,restaurantId};
 const name=field(form,"name");
 const named=()=>required(form,"name");
 const rank=()=>numberField(form,"position",0,9999);
 const stale=()=>{throw new Invalid("This entry is no longer available. Refresh and try again.")};
 return prisma.$transaction(async tx=>{
 let detail=name||id;
 switch(action){
 case "settings":{
 const timezone=required(form,"timezone");
 try{new Intl.DateTimeFormat("en",{timeZone:timezone})}catch{throw new Invalid("Enter a time zone such as Asia/Kathmandu.")}
 await tx.restaurant.update({where:{id:restaurantId},data:{name:named(),priceNote:field(form,"note",160)||null,timezone,...place(form),taxBps:numberField(form,"tax",0,10000,100),serviceBps:numberField(form,"service",0,10000,100)}});
 break}
 case "category":{
 const data={name:named(),sortOrder:rank()};
 if(id)await tx.menuCategory.update({where,data});else await tx.menuCategory.create({data:{...data,restaurantId}});break}
 case "remove category":
 if(await tx.menuItem.count({where:{restaurantId,categoryId:id}}))throw new Invalid("Move the dishes out of this category first.");
 await tx.menuCategory.delete({where});break;
 case "dish":{
 const categoryId=field(form,"category")||null;
 if(categoryId&&!await tx.menuCategory.findFirst({where:{restaurantId,id:categoryId}}))stale();
 const groups=form.getAll("groups").map(String);
 if(groups.length>12||await tx.modifierGroup.count({where:{restaurantId,id:{in:groups}}})!==groups.length)stale();
 const imageUrl=field(form,"image",200000)||null;
 if(imageUrl&&!(/^https:\/\/[^\s]+$/.test(imageUrl)&&URL.canParse(imageUrl))&&!/^\/dishes\/[\w-]+\.webp$/.test(imageUrl)&&!/^data:image\/webp;base64,UklGR[A-Za-z0-9+/=]+$/.test(imageUrl))throw new Invalid("Use an HTTPS photo URL or upload a smaller photo.");
 const data={name:named(),pricePaisa:numberField(form,"price",1,10000000,100),description:field(form,"description",300)||null,categoryId,imageUrl,
 prepMinutes:numberField(form,"minutes",1,240),sortOrder:rank(),isVeg:form.has("veg"),isSpicy:form.has("spicy"),isAvailable:form.has("available")};
 const dish=id?await tx.menuItem.update({where,data}):await tx.menuItem.create({data:{...data,restaurantId}});
 await tx.menuItemModifier.deleteMany({where:{menuItemId:dish.id}});
 if(groups.length)await tx.menuItemModifier.createMany({data:groups.map((groupId,sortOrder)=>({menuItemId:dish.id,groupId,sortOrder}))});
 const stock=await tx.stockItem.findMany({where:{restaurantId},select:{id:true}});
 const recipe=stock.filter(s=>form.has("use-"+s.id)).map(s=>({
   itemId:dish.id,stockId:s.id,quantity:numberField(form,"use-"+s.id,0,100000)
 })).filter(r=>r.quantity>0);
 await tx.recipePart.deleteMany({where:{itemId:dish.id}});
 if(recipe.length)await tx.recipePart.createMany({data:recipe});
 detail=dish.name+" · "+data.pricePaisa+" paisa";break}
 case "remove dish":await tx.menuItem.delete({where});break;
 case "modifier":{
 const minSelect=numberField(form,"minimum",0,20),maxSelect=numberField(form,"maximum",1,20);
 const options=required(form,"options",2000).split("\n").filter(x=>x.trim()).map((line,sortOrder)=>{
 const [label,price="0",hint="",extra]=line.split("|").map(x=>x.trim());
 const isDefault=label.startsWith("*"),isAvailable=!label.startsWith("!");
 const name=label.replace(/^[*!]/,"").trim();
 if(!name||extra!==undefined||!/^\d{1,5}(\.\d{1,2})?$/.test(price))throw new Invalid("Use one option per line, with a price in rupees.");
 return {name,pricePaisa:Math.round(Number(price)*100),isDefault,isAvailable,hint:hint||null,sortOrder}
 });
 if(options.length>40||minSelect>maxSelect||minSelect>options.filter(o=>o.isAvailable).length||options.filter(o=>o.isDefault).length>maxSelect)throw new Invalid("Check your minimum, maximum and available choices.");
 const data={name:named(),minSelect,maxSelect};
 if(id)await tx.modifierGroup.update({where,data:{...data,options:{deleteMany:{},create:options}}});
 else await tx.modifierGroup.create({data:{restaurantId,...data,options:{create:options}}});break}
 case "remove modifier":
 if(await tx.menuItemModifier.count({where:{groupId:id,group:{restaurantId}}}))throw new Invalid("Unlink this modifier from all dishes first.");
 await tx.modifierGroup.delete({where});break;
 case "table":{
 const number=numberField(form,"number",1,9999);
 await tx.cafeTable.create({data:{restaurantId,number,label:field(form,"label")||null}});detail=String(number);break}
 case "renew":case "archive":case "restore":{
 if(!await tx.cafeTable.findFirst({where:{...where,number:{gt:0}}}))stale();
 await lockTable(tx,id);
 if(await tx.visit.findFirst({where:{openTableId:id}}))throw new Invalid("Close this table before changing its card.");
 await tx.cafeTable.update({where,data:action==="renew"?{qrToken:randomUUID()}:{isActive:action==="restore",qrToken:randomUUID()}});
 await tx.seat.deleteMany({where:{tableId:id,restaurantId}});break}
 case "stock":{
 const unit=required(form,"unit",18);
 if(id&&await tx.stockItem.findFirst({where:{...where,unit:{not:unit},OR:[{recipe:{some:{}}},{usage:{some:{}}}]}}))
   throw new Invalid("Keep the original unit for recorded recipes. Create another ingredient to use a different unit.");
 const data={name:named(),unit,minimum:numberField(form,"minimum",0,100000000),quantity:numberField(form,"quantity",0,100000000)};
 if(id)await tx.stockItem.update({where:{...where,quantity:numberField(form,"previous",-100000000,100000000)},data});else await tx.stockItem.create({data:{restaurantId,...data}});
 detail=data.name+" · "+data.quantity+" "+data.unit;break}
 case "remove stock":
 if(await tx.recipePart.count({where:{stockId:id,stock:{restaurantId}}})||await tx.stockUse.count({where:{stockId:id,stock:{restaurantId}}}))throw new Invalid("This ingredient is part of a recipe or a recorded order. Keep it for stock history.");
 await tx.stockItem.delete({where});break;
 default:throw new Invalid("Unknown change.")
 }
 await tx.cafeEvent.create({data:{restaurantId,actorId,action,detail}});
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})
}
export function explain(e:unknown){
 if(e instanceof Invalid)return e.message;
 if(e instanceof Prisma.PrismaClientKnownRequestError){
 if(e.code==="P2002")return "That entry already exists.";
 if(["P2025","P2034","P2003"].includes(e.code))return "This changed elsewhere. Refresh and try again."
 }
 throw e
}