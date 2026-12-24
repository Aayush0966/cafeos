import Link from "next/link";
import {prisma} from "@/lib/prisma";
import {Screen} from "../screen";
import {Desk} from "./desk";
import {Report} from "../history/report";
import {operator} from "@/lib/operator";

export const metadata={title:"Manage"};
const tabs=["Overview","Menu","Tables","Stock","Settings","Activity"];
export default function Manage({searchParams}:PageProps<"/manage">){
return <Screen task="team">{async staff=>{
 const p=await searchParams;
 const tab=tabs.find(t=>t===p.tab)??tabs[0];
 const restaurantId=staff.restaurantId;
 const cafe=await prisma.restaurant.findUniqueOrThrow({where:{id:restaurantId},select:{
 id:true,name:true,slug:true,priceNote:true,timezone:true,latitude:true,longitude:true,radiusMetres:true,taxBps:true,serviceBps:true,plan:true,
 categories:{where:tab==="Menu"?{}:{id:{in:[]}},orderBy:{sortOrder:"asc"}},items:{where:tab==="Menu"?{}:{id:{in:[]}},orderBy:[{sortOrder:"asc"},{name:"asc"}],include:{recipe:true,modifiers:{orderBy:{sortOrder:"asc"}}}},
 modifiers:{where:tab==="Menu"?{}:{id:{in:[]}},include:{options:{orderBy:{sortOrder:"asc"}}}},
 tables:{where:{number:{gt:0}},orderBy:{number:"asc"},select:{id:true,number:true,label:true,isActive:true,qrToken:tab==="Tables"}},
 stock:{orderBy:{name:"asc"}}
 }});
 const events=tab==="Activity"?await prisma.cafeEvent.findMany({where:{restaurantId},orderBy:{createdAt:"desc"},take:100}):[];
 const actors=events.length?await prisma.user.findMany({where:{id:{in:events.map(e=>e.actorId)},memberships:{some:{restaurantId}}},select:{id:true,name:true}}):[];
 const [current,dishCount]=await Promise.all([prisma.visit.count({where:{restaurantId,closedAt:null}}),prisma.menuItem.count({where:{restaurantId}})]);
 return <main className="workspace">
 <header className="work-head"><h1>{cafe.name}</h1><div className="cluster"><Link className="plain" href={"/menu/"+cafe.slug}>Guest menu</Link>{operator(staff)&&<Link className="plain" href="/platform">Platform</Link>}</div></header>
 <nav aria-label="Manage café" className="subnav">{tabs.map(t=><Link className="plain" key={t} aria-current={tab===t?"page":undefined} href={"/manage?tab="+t}>{t}</Link>)}</nav>
 {tab==="Overview"?<>
 {!dishCount&&<div className="notice"><h2>Open your first table</h2><p>Add a dish, then print the QR cards. The cashier screen shows the code guests need to order.</p><Link href="/manage?tab=Menu">Add your first dish</Link></div>}
 <Report staff={staff} query={p} open={current} />
 </>:tab==="Activity"?<section className="work-list"><h2>Recent changes</h2>{events.map(e=><div className="work-row" key={e.id}><span>{e.action} · {e.detail}</span><small>{actors.find(a=>a.id===e.actorId)?.name??"Former staff or operator"} · {e.createdAt.toLocaleString("en-GB",{timeZone:cafe.timezone})}</small></div>)}{!events.length&&<p>No changes recorded yet.</p>}</section>:
 <Desk key={restaurantId+tab} tab={tab} cafe={cafe}/>}
 </main>
 }}</Screen>
}