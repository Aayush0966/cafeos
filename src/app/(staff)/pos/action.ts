"use server";
import {revalidatePath} from "next/cache";
import {enter} from "../session";
import {counterOrder} from "@/lib/counter";

export async function ring(number:number,visit:string|null,discount:number,input:unknown){
 const staff=await enter("settle");
 const result=await counterOrder(staff,number,visit,discount,input);
 if("orderId" in result)revalidatePath("/cashier");
 return result;
}