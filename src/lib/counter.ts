import {createOrder} from "./guest";
import {prisma} from "./prisma";
import {check,type Staff} from "./staff";

export async function counterOrder(staff:Staff,number:number,visit:string|null,discountBps:number,input:unknown){
 check(staff,"settle");
 if(discountBps!==0)check(staff,"correct");
 if(!Number.isInteger(number)||number===0||number< -12||number>9999||!Number.isInteger(discountBps)||discountBps<0||discountBps>9500||(visit!==null&&typeof visit!=="string"))return {problem:"invalid" as const};
 const {restaurantId,userId}=staff;
 // Negative numbers are counter tickets, never printed or issued to guests.
 const where={restaurantId_number:{restaurantId,number}};
 const table=number<0
   ?await prisma.cafeTable.upsert({where,create:{restaurantId,number},update:{}})
   :await prisma.cafeTable.findUnique({where});
 if(!table?.isActive)return {problem:"invalid" as const};
 const now=new Date();
 return createOrder({id:"counter-"+userId,tableId:table.id,restaurantId,joinedAt:now,hereUntil:new Date(now.getTime()+60000)},input,{visit,discountBps,actorId:userId})
}