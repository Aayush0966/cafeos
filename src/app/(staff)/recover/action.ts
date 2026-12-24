"use server";
import {redirect} from "next/navigation";
import {makeRecovery,recoverAccount} from "@/lib/staff";
import {me,myAddress} from "../session";

export async function issue(_:unknown,data:FormData){
 const staff=await me();
 if(!staff)redirect("/sign-in");
 const code=await makeRecovery(staff,data.get("current"));
 return code?{code}:{error:"Check your password or wait a few minutes before trying again."};
}
export async function reset(_:unknown,data:FormData){
 const ok=await recoverAccount(await myAddress(),data.get("email"),data.get("code"),data.get("password"));
 if(!ok)return "Check the email, recovery code and password, or try again later.";
 redirect("/sign-in");
}