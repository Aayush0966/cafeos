"use server";
import {updateTag} from "next/cache";
import {menuTag} from "@/lib/guest";
import {change,explain} from "@/lib/operations";
import {enter} from "../session";

export async function save(form:FormData){
 const staff=await enter("team");
 try{await change(staff,form)}catch(e){return explain(e)}
 updateTag(menuTag(staff.restaurantId));
 return null;
}