import {prisma} from "@/lib/prisma";
import {dayAt,shiftDay,spanOf,isDay} from "@/lib/days";
import {check,type Staff} from "@/lib/staff";
import {money} from "@/lib/menu";
import {Export,Print} from "./tools";
import {Pulse} from "./pulse";
import {balance,METHOD_NAMES} from "@/lib/bill";
import {placeName,included} from "@/lib/receipt";
import Link from "next/link";

export async function Report({staff,query,open}:{staff:Staff;query:Record<string,string|string[]|undefined>;open?:number}){
 check(staff,"settle");
 const {restaurantId,cafe:{timezone,name}}=staff;
 const today=dayAt(new Date(),timezone);
 const end=isDay(query.day)&&query.day<=today&&query.day>"2000-01-01"?query.day:today;
 const days=query.days==="30"?30:query.days==="7"?7:1;
 const start=shiftDay(end,1-days);
 const within={gte:spanOf(start,timezone).from,lt:spanOf(end,timezone).to};
 const [orders,payments]=await Promise.all([
 prisma.order.findMany({where:{restaurantId,createdAt:within},orderBy:{createdAt:"desc"},select:{id:true,createdAt:true,status:true,totalPaisa:true,discountBps:true,visitId:true,table:{select:{number:true}},items:{orderBy:{position:"asc"},select:{nameSnapshot:true,quantity:true}}}}),
 prisma.payment.findMany({where:{restaurantId,createdAt:within},select:{amountPaisa:true,createdAt:true}})]);
 const sales=orders.filter(o=>o.status!=="CANCELLED");
 const count=new Map<string,number>();
 for(const o of sales)for(const i of o.items)count.set(i.nameSnapshot,(count.get(i.nameSnapshot)??0)+i.quantity);
 const best=Array.from(count).sort((a,b)=>b[1]-a[1]).slice(0,5);
 const net=payments.reduce((n,p)=>n+p.amountPaisa,0);
 const gross=sales.reduce((n,o)=>n+o.totalPaisa,0);
 const search=typeof query.q==="string"?query.q.trim().toLowerCase().slice(0,80):"";
 const label=(n?:number)=>n===undefined?"No table":placeName(n);
 const shown=orders.filter(o=>[o.id,label(o.table?.number),o.status,...o.items.map(i=>i.nameSnapshot)].join(" ").toLowerCase().includes(search));
 const fmt=new Intl.DateTimeFormat("en-GB",{timeZone:timezone,dateStyle:"medium",timeStyle:"short"});
 const dates=Array.from({length:days},(_,i)=>shiftDay(start,i));
 const amounts=new Map(dates.map(d=>[d,0]));
 for(const p of payments){const d=dayAt(p.createdAt,timezone);amounts.set(d,(amounts.get(d)??0)+p.amountPaisa)}
 const hour = new Intl.DateTimeFormat("en-GB",{timeZone:timezone,hour:"2-digit",hourCycle:"h23"});
 const hourly = Array<number>(24).fill(0);
 if(days===1)for(const payment of payments) hourly[Number(hour.format(payment.createdAt))]+=payment.amountPaisa;
 const points = days===1
   ? hourly.map((value,h)=>({value,label:String(h).padStart(2,"0")+":00",tick:h%4===0?String(h):""}))
   : dates.map((date,i)=>({value:amounts.get(date)??0,label:date,tick:days===7||i%5===0?date.slice(-2):""}));
 const visit=typeof query.visit==="string"?await prisma.visit.findFirst({where:{id:query.visit,restaurantId},include:{table:{select:{number:true}},orders:{where:{status:{not:"CANCELLED"}},include:{items:{include:{options:true}}}},payments:true}}):null;
 const owed=visit&&balance(visit.orders,visit.payments);
 const csv=shown.map(o=>[o.id,fmt.format(o.createdAt),label(o.table?.number),o.status,o.items.map(i=>i.quantity+" × "+i.nameSnapshot).join(", "),String(o.status==="CANCELLED"?0:o.totalPaisa/100)]);
 return <>
 {visit&&owed&&<article className="paper-receipt">
 <h2>{name}</h2><p>{placeName(visit.table.number)} · {fmt.format(visit.openedAt)}</p>
 <small>{visit.id}</small>
 {visit.orders.map(o=>{
 const {tax,service}=included(o);
 return <section key={o.id}>
 {o.items.map(i=><div key={i.id}><span>{i.quantity} × {i.nameSnapshot}<small>{i.options.map(a=>a.nameSnapshot).join(", ")}</small></span><span>{money(i.pricePaisa*i.quantity)}</span></div>)}
 {!!o.discountBps&&<small>Prices include {o.discountBps/100}% off</small>}
 {!!tax&&<small>Included tax · {money(tax)}</small>}{!!service&&<small>Included service · {money(service)}</small>}
 </section>})}
 <div><strong>Total</strong>{money(owed.total)}</div><div><span>Paid</span>{money(owed.paid)}</div><div><span>Balance</span>{money(owed.remaining)}</div>
 {visit.payments.map(p=><small key={p.id}>{METHOD_NAMES[p.method]} · {money(p.amountPaisa)} · {fmt.format(p.createdAt)}</small>)}
 <Print/></article>}
 <form className="work-row" key={end+days+search}>
 <label>Through<input type="date" name="day" defaultValue={end} max={today} min="2000-01-02"/></label>
 <label>Period<select name="days" defaultValue={days}><option value="1">One day</option><option value="7">7 days</option><option value="30">30 days</option></select></label>
 <label>Find orders<input type="search" name="q" defaultValue={search} placeholder="Table, dish or status"/></label>
 <button className="plain">Apply</button></form>
 <dl className="metrics">{[["Payments received",money(net)],["Orders",sales.length],["Average order",money(sales.length?Math.round(gross/sales.length):0)],...(open===undefined?[]:[["Open tables now",open]])].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
 {payments.length>0&&<Pulse key={start+end} title={days===1?"Payments by hour":"Payments by day"} points={points}/>}
 {!!best.length&&<section className="leaders"><h2>Best sellers</h2>{best.map(([dish,n])=><div key={dish}><span>{dish}</span><span><i style={{width:100*n/best[0][1]+"%"}}/></span><b>{n}</b></div>)}</section>}
 <div className="work-head"><h2>Orders · {shown.length}</h2><Export rows={csv}/></div>
 {shown.length>100&&<p className="small">Showing the latest 100 matches. Narrow your search or export all matches.</p>}
 {!shown.length&&<p className="small">No matching orders in this period.</p>}
 {shown.slice(0,100).map(o=><div key={o.id} className="work-row"><div><strong>{label(o.table?.number)} · {fmt.format(o.createdAt)}</strong><p>{o.items.map(i=>i.quantity+" × "+i.nameSnapshot).join(", ")}</p><small>{o.status} · {money(o.totalPaisa)}{o.discountBps?" · "+o.discountBps/100+"% off":""}</small></div>
 {o.visitId&&<Link className="plain" prefetch={false} href={"/history?visit="+o.visitId+"&day="+end+"&days="+days+"&q="+encodeURIComponent(search)}>Table receipt</Link>}</div>)}
 </>
}