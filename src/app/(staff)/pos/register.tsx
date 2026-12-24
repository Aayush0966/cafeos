"use client";
import {useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {defaultOptions,priceItem,money,type Item,type Cafe,type LineInput} from "@/lib/menu";
import {placeName,discounted} from "@/lib/receipt";
import {Dialog} from "../parts";
import {ring} from "./action";

type Line=LineInput&{name:string;price:number;options:string};
type Place={number:number;visit:string|null};

export function Register({menu,places,discount}:{menu:Cafe;places:Place[];discount:boolean}){
 const [cart,set]=useState<Line[]>([]);
 const [choice,pick]=useState<Item|null>(null);
 const [query,search]=useState("");
 const [off,reduce]=useState(0);
 const [number,select]=useState((places.find(p=>p.number<0&&!p.visit)??places[0]).number);
 const [error,warn]=useState("");
 const [busy,run]=useTransition();
 const [key,remember]=useState("");
 const router=useRouter();
 const total=cart.reduce((n,l)=>n+l.quantity*discounted(l.price,off),0);
 const place=places.find(p=>p.number===number);
 function send(){
 if(!place||!total||busy)return;
 const request=key||crypto.randomUUID();remember(request);warn("");
 run(async()=>{
 try{
 const result=await ring(number,place.visit,off,{key:request,expected:total,lines:cart});
 if("problem" in result){
    remember("");
    warn(result.problem==="busy"?"The kitchen has too many pending orders for this table. Try again once they accept a ticket.":"The table, prices or availability changed. Check the basket or refresh.");
    return;
 }
 set([]);remember("");reduce(0);search("");router.push("/cashier");
 }catch{warn("Couldn’t confirm the order. Retry with the same basket or check the kitchen.")}
 })
 }
 return <main className="workspace"><div className="work-head"><h1>New order</h1><Link className="plain" href="/cashier">Cashier</Link></div>
 <div className="register"><section><label>Find a dish<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
 {menu.categories.map(c=><div key={c.id}><h2>{c.name}</h2><div className="pick-dishes">{c.items.filter(d=>d.name.toLowerCase().includes(query.toLowerCase())).map(d=>
 <button key={d.id} disabled={!!key||!d.isAvailable||cart.length>=30} onClick={()=>pick(d)}>
 {d.image&&<Image src={d.image} alt="" width={80} height={80} unoptimized/>}{d.name}<small>{d.isAvailable?money(d.price):"Sold out"}</small></button>)}</div></div>)}
 {!menu.categories.length&&<p>No dishes yet. Ask a manager to add one.</p>}</section>
 <aside className="basket"><label>Serve at<select value={number} disabled={!!key} onChange={e=>select(Number(e.target.value))}>{places.map(p=><option key={p.number} value={p.number}>{placeName(p.number)}{p.visit?" · Open":""}</option>)}</select></label>
 {cart.map((l,i)=><div key={i} className="work-row"><span>{l.quantity} × {l.name}<small>{[l.options,l.note].filter(Boolean).join(" · ")}</small>{money(l.quantity*discounted(l.price,off))}</span>
 <button className="plain" disabled={!!key} onClick={()=>set(cart.filter((_,j)=>j!==i))}>Remove</button></div>)}
 {discount&&<label>Discount on this order (%)<input type="number" min={0} max={95} step={1} disabled={!!key} value={off/100} onChange={e=>reduce(Math.max(0,Math.min(95,Math.round(Number(e.target.value))))*100)}/></label>}
 {place?.visit&&<p className="small">This adds to the open bill.</p>}
 <button className="do" disabled={!total||busy} onClick={send}>{busy?"Sending…":key?"Retry order":"Send to kitchen · "+money(total)}</button>
 <p role="alert" className="problem">{error}</p>
 {error&&<button className="plain" onClick={()=>location.reload()}>Refresh & clear basket</button>}</aside></div>
 {choice&&<Dialog title={choice.name} onClose={()=>pick(null)}><Configure dish={choice} add={line=>{set([...cart,line]);pick(null)}}/></Dialog>}</main>
}
function Configure({dish,add}:{dish:Item;add:(line:Line)=>void}){
 const [ids,choose]=useState(defaultOptions(dish));
 const [quantity,count]=useState(1);
 const [note,write]=useState("");
 const price=priceItem(dish,ids);
 return <form onSubmit={e=>{e.preventDefault();if(price)add({name:dish.name,itemId:dish.id,optionIds:ids,note,quantity,price:price.unit,options:price.options.map(o=>o.name).join(", ")})}}>
 {dish.groups.map(g=><fieldset key={g.id}><legend>{g.name} · Choose {g.min}–{g.max}</legend>
 {g.options.map(o=><label className="checkline" key={o.id}><input type="checkbox" disabled={!o.isAvailable} checked={ids.includes(o.id)} onChange={()=>choose(ids.includes(o.id)?ids.filter(x=>x!==o.id):[...ids.filter(x=>g.max!==1||!g.options.some(y=>y.id===x)),o.id])}/>{o.name} {o.price?"+ "+money(o.price):""}</label>)}</fieldset>)}
 <label>Quantity<input type="number" min="1" max="20" value={quantity} required onChange={e=>count(Number(e.target.value))}/></label>
 <label>Kitchen note<input maxLength={140} value={note} onChange={e=>write(e.target.value)}/></label>
 <button className="do" disabled={!price}>{price?"Add · "+money(price.unit*quantity):"Check your choices"}</button></form>
}