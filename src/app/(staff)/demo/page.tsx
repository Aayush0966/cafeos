"use client";
import Image from "next/image";
import Link from "next/link";
import {useState} from "react";
import {money, evenShare} from "@/lib/menu";
import {Pulse} from "../history/pulse";
import {ORDER} from "../../(marketing)/sample";
import "./demo.css";

const dishes = ORDER.map(d=>({...d,name:d.name[0].toUpperCase()+d.name.slice(1)}));
const views=["Guest","Kitchen","Cashier","Owner"];
const stages=["New order","Accepted","Preparing","Ready to serve"];
const steps=["Accept order","Start preparing","Mark ready","Serve order"];

export default function Demo(){
 const [step,go]=useState(0);
 const [cart,set]=useState([1,1,0,0]);
 const [oat,milk]=useState(false);
 const [split,divide]=useState(false);
 const [paid,pay]=useState(0);
 const [method,choose]=useState("Cash");
 const items=dishes.map((dish,i)=>({...dish,count:cart[i],amount:(dish.cost+(i===0&&oat?60:0))*100*cart[i]}));
 const lines=items.filter(d=>d.count);
 const total=lines.reduce((n,d)=>n+d.amount,0);
 const due=split&&!paid?evenShare(total,2).share:total-paid;
 const view=step===0?0:step<5?1:step===5?2:3;
 function change(index:number,delta:number){set(old=>old.map((n,i)=>i===index?n+delta:n))}
 function reset(){go(0);pay(0);set([1,1,0,0]);milk(false);divide(false);choose("Cash")}
 return <>
 <header className="bar trial"><Link href="/">CafeOS</Link><p>Interactive demo</p><button className="plain" onClick={reset}>Start over</button></header>
 <main className="sample-room" data-step={step}>
 <section className="sample-table" aria-hidden="true">
 <div className="wood">
 {items.map((d,i)=>d.count>0&&<div className={"plate plate-"+i} key={d.id}><Image src={"/dishes/"+d.id+".webp"} width={400} height={400} alt="" unoptimized/>{d.count>1&&<b key={d.count}>× {d.count}</b>}</div>)}
 <span>Table 4</span>
 </div>
 </section>
 <section className="sample-side">
 <ol className="journey" aria-label="Order progress">{views.map((v,i)=><li key={v} aria-current={i===view?"step":undefined} data-done={view>i}>{v}</li>)}</ol>
 <div className="sample-act" key={view}>
 <p className="small">Kiln Coffee House · Table 4</p>
 <h1 aria-live="polite">{["Order from your table","In the kitchen","Settle the bill","The day’s sales"][view]}</h1>
 {view===0?<><ul>{items.map((d,i)=><li key={d.id}>
 <div><strong>{d.name}</strong><small>{money((d.cost+(i===0&&oat?60:0))*100)}</small></div>
 <div className="quantity"><button aria-label={"Remove "+d.name} disabled={!d.count} onClick={()=>change(i,-1)}>−</button><span>{d.count}</span><button aria-label={"Add "+d.name} disabled={d.count>=10} onClick={()=>change(i,1)}>+</button></div>
 </li>)}</ul>
 {!!cart[0]&&<label className="checkline"><input type="checkbox" checked={oat} onChange={e=>milk(e.target.checked)}/>Oat milk · + Rs 60 per cup</label>}
 <button className="do" disabled={!total} onClick={()=>go(1)}>Send to kitchen · {money(total)}</button></>:<>
 <article className="demo-paper">
 <h2 key={step} aria-live="polite">{view===1?stages[step-1]:view===2?"Table 4":"Sale recorded"}</h2>
 {view===1&&<div className="prep-track" role="progressbar" aria-label="Kitchen progress" aria-valuenow={step} aria-valuemin={0} aria-valuemax={4}><i style={{width:step*25+"%"}}/></div>}
 <ul>{lines.map(d=><li key={d.id}><span>{d.count} × {d.name}{oat&&d.id==="cappuccino"&&<small>Oat milk</small>}</span>{view!==1&&money(d.amount)}</li>)}</ul>
 {view!==1&&<><div><strong>Total</strong><strong>{money(total)}</strong></div>{!!paid&&<div><span>Paid by {method}</span>{money(paid)}</div>}</>}
 {view===3&&<div><span>Orders served</span>1</div>}
 </article>
 {view===1&&<button className="do" onClick={()=>go(step+1)}>{steps[step-1]}</button>}
 {view===2&&<><div className="methods">{["Cash","eSewa","Khalti"].map(m=><button className="plain" key={m} disabled={!!paid} aria-pressed={m===method} onClick={()=>choose(m)}>{m}</button>)}</div>
 <label className="checkline"><input type="checkbox" checked={split} disabled={!!paid} onChange={e=>divide(e.target.checked)}/>Split evenly for two</label>
 <button className="do" onClick={()=>{pay(paid+due);if(paid+due===total)go(6)}}>Record {paid?"second share · ":""}{money(due)}</button></>}
 {view===3&&<Pulse title="Sales by dish" points={lines.map(d=>({label:d.name,value:d.amount,tick:d.name.split(" ")[0]}))}/>}
 {view===3&&<><Link className="do" href="/start">Set up your café</Link><button className="plain" onClick={reset}>Try another order</button></>}
 </>}
 </div>
 <small className="small">Practice only. No real orders or payments.</small>
 </section>
 </main></>
}