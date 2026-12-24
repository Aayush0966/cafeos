import {notFound} from "next/navigation";
import {revalidatePath} from "next/cache";
import {operator} from "@/lib/operator";
import {prisma} from "@/lib/prisma";
import {required,field} from "@/lib/operations";
import {Screen} from "../screen";
import {enter} from "../session";
const plans=["Trial","Active","Past due","Cancelled"];
async function record(form:FormData){
 "use server";
 const staff=await enter("team");
 if(!operator(staff))notFound();
 const id=required(form,"id"),plan=required(form,"plan"),billingNote=field(form,"note",180);
 if(!plans.includes(plan))return;
 await prisma.restaurant.update({where:{id},data:{plan,billingNote,activity:{create:{action:"Billing status",detail:plan,actorId:staff.userId}}}});
 revalidatePath("/platform")
}
export default function Platform(){return <Screen task="team">{async staff=>{
 if(!operator(staff))notFound();
 const cafes=await prisma.restaurant.findMany({orderBy:{createdAt:"desc"},select:{id:true,slug:true,name:true,plan:true,billingNote:true,isDemo:true,_count:{select:{memberships:true,orders:true,tables:{where:{number:{gt:0}}}}}}});
 return <main className="workspace"><h1>Restaurants</h1><p className="small">Manual billing records only. Changes here do not collect money or suspend service. Demo cafés are listed separately and are not billed.</p>{cafes.map(c=><form key={c.id} action={record} className="work-row">
 <input type="hidden" name="id" value={c.id}/><div><h2>{c.name}{c.isDemo?" · Demo":""}</h2><small>/{c.slug} · {c._count.orders} orders · {c._count.memberships} staff · {c._count.tables} tables</small></div>
 <label>Status<select name="plan" defaultValue={c.plan}>{plans.map(p=><option key={p}>{p}</option>)}</select></label>
 <label>Billing note<input name="note" maxLength={180} defaultValue={c.billingNote??""}/></label><button className="do">Save record</button>
 </form>)}</main>
 }}</Screen>}