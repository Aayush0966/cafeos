"use client";
import {useState,useEffect,useTransition,type ReactNode} from "react";
import Image from "next/image";
import qr from "qrcode-generator";
import type {Restaurant,RecipePart,MenuItem,MenuCategory,MenuItemModifier,ModifierGroup,ModifierOption,CafeTable,StockItem} from "@prisma/client";
import {dishImage,money} from "@/lib/menu";
import {Dialog} from "../parts";
import {save} from "./action";

type Cafe=Pick<Restaurant,"id"|"name"|"slug"|"priceNote"|"timezone"|"latitude"|"longitude"|"radiusMetres"|"taxBps"|"serviceBps"|"plan">&{
 categories:MenuCategory[],items:(MenuItem&{recipe:RecipePart[];modifiers:MenuItemModifier[]})[],modifiers:(ModifierGroup&{options:ModifierOption[]})[],
 tables:Pick<CafeTable,"id"|"number"|"label"|"qrToken"|"isActive">[],stock:StockItem[]
};
type Entry={type:string;id?:string};
function NumberBox({name,title,value,min=0,max=9999,step=1}:{name:string;title:string;value?:number;min?:number;max?:number;step?:number}){
return <label>{title}<input type="number" name={name} required min={min} max={max} step={step} defaultValue={value}/></label>
}
function Photo({image}:{image:string|null}){
 const [url,set]=useState(image??"");
 const [problem,report]=useState("");
 const [busy,work]=useState(false);
 async function upload(file:File){
 work(true);report("");
 try{
 if(file.size>10000000)throw Error();
 const pic=await createImageBitmap(file);
 const canvas=document.createElement("canvas");canvas.width=canvas.height=480;
 const size=Math.min(pic.width,pic.height);
 canvas.getContext("2d")!.drawImage(pic,(pic.width-size)/2,(pic.height-size)/2,size,size,0,0,480,480);
 pic.close();
 const data=canvas.toDataURL("image/webp",.76);if(data.length>200000||!data.startsWith("data:image/webp"))throw Error();set(data)
 }catch{report("Choose a smaller photo or use an HTTPS link.")}finally{work(false)}
 }
 return <><label>Dish photo<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file)}}/></label>
 {url.startsWith("data:")?<><input type="hidden" name="image" value={url}/><Image alt="Dish preview" src={url} width={96} height={96} unoptimized/><button className="plain" type="button" onClick={()=>set("")}>Remove photo</button></>:<label>Photo URL<input name="image" value={url} onChange={e=>set(e.target.value)} /></label>}
 {problem&&<p role="alert">{problem}</p>}{busy&&<p role="status" data-processing="photo">Preparing photo…</p>}</>
}
function Card({token,number,name}:{token:string;number:number;name:string}){
 const [src,set]=useState("");
 useEffect(()=>{
 const code=qr(0,"M");code.addData(new URL("/t/"+token,window.location.origin).href);code.make();
 const frame=requestAnimationFrame(()=>set(code.createDataURL(7,28)));return ()=>cancelAnimationFrame(frame)
 },[token]);
 return <div className="table-card"><b>{name}</b><h3>Table {number}</h3>{src&&<a href={src} download={"table-"+number+".gif"} aria-label={"Download QR for table "+number}><Image src={src} alt="Scan to order" width={200} height={200} unoptimized/></a>}<span>Scan to order</span></div>
}
export function Desk({cafe:c,tab}:{cafe:Cafe;tab:string}){
 const [item,show]=useState<Entry|null>(null);
 const [message,tell]=useState("");
 const [issue,warn]=useState("");
 const [busy,run]=useTransition();
 const [query,search]=useState("");
 const type=item?.type,id=item?.id;
 const dish=c.items.find(d=>d.id===id),category=c.categories.find(d=>d.id===id),mod=c.modifiers.find(d=>d.id===id),stock=c.stock.find(d=>d.id===id);
 function button(label:string,type:string,id?:string,primary=false){return <button type="button" className={primary?"do":"plain"} onClick={()=>{show({type,id});warn("");tell("")}}>{label}</button>}
 function editor(children:ReactNode,action=type??"settings"){
 return <form onSubmit={e=>{
 e.preventDefault();if(e.currentTarget.querySelector("[data-processing]")){warn("Wait for the photo to finish.");return}const data=new FormData(e.currentTarget);warn("");tell("");
 run(async()=>{try{const result=await save(data);if(result){warn(result);return}show(null);tell("Saved.")}catch{warn("Couldn’t save. Check your connection and try again.")}})
 }}>
 <input type="hidden" name="action" value={action}/><input type="hidden" name="cafe" value={c.id}/><input type="hidden" name="id" value={id??""}/>
 {children}
 <p className="problem" role="alert">{issue}</p><button className="do" disabled={busy}>{busy?"Saving…":action.startsWith("remove")?"Remove":action==="renew"?"Replace QR code":action==="archive"?"Archive table":"Save"}</button></form>
 }
 const name=dish?.name??category?.name??mod?.name??stock?.name;
 const named=<label>Name<input name="name" maxLength={80} defaultValue={name} required/></label>;
 const rank=<NumberBox name="position" title="Display order" value={dish?.sortOrder??category?.sortOrder??0}/>;
 return <section className="work-list" key={tab}>
 <p className="problem" role="status">{message}</p>
 {tab==="Menu"&&<>
 <div className="cluster">{button("Add dish","dish",undefined,true)}{button("Add category","category")}{button("Add modifier","modifier")}</div>
 <details><summary>Categories & choices</summary>{[...c.categories.map(x=>({...x,type:"category"})),...c.modifiers.map(x=>({...x,type:"modifier"}))].map(g=><div className="work-row" key={g.id}><span>{g.name}<small>{g.type}</small></span><div className="cluster">{button("Edit",g.type,g.id)}{button("Remove","remove "+g.type,g.id)}</div></div>)}</details>
 <label>Find a dish<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
 {c.items.filter(d=>d.name.toLowerCase().includes(query.toLowerCase())).map(d=>{
 const image=dishImage(d.name,d.imageUrl);
 return <div className="work-row" key={d.id}><div className="cluster">{image&&<Image width={64} height={64} unoptimized src={image} alt=""/>}<span><strong>{d.name}</strong><small>{c.categories.find(x=>x.id===d.categoryId)?.name??"More"} · {money(d.pricePaisa)}{!d.isAvailable&&" · Sold out"}</small></span></div><div className="cluster">{button("Edit","dish",d.id)}{button("Remove","remove dish",d.id)}</div></div>})}
 {!c.items.length&&<p>Your menu is empty. Add a dish to open for orders.</p>}
 </>}
 {tab==="Stock"&&<><div className="cluster">{button("Add ingredient","stock",undefined,true)}<p>Recipes deduct stock when ordered. Cancellations restore it.</p></div>
 {c.stock.map(s=><div key={s.id} className="work-row"><span>{s.name} · {s.quantity} {s.unit}<small className={s.quantity<=s.minimum?"problem":""}>{s.quantity<=s.minimum?"Restock · ":""}Minimum {s.minimum}</small></span><div className="cluster">{button("Update","stock",s.id)}{button("Remove","remove stock",s.id)}</div></div>)}</>}
 {tab==="Tables"&&<>
 <div className="cluster">{button("Add table","table",undefined,true)}<button className="plain" onClick={()=>window.print()}>Print cards</button></div>
 <p className="small">Tap a code to download it. Print from your café’s permanent web address.</p>
 <div className="cards">{c.tables.map(t=><article key={t.id} className="card-wrap" data-active={t.isActive}>{t.isActive?<><Card key={t.qrToken} name={c.name} number={t.number} token={t.qrToken}/><div className="cluster">{button("Replace QR","renew",t.id)}{button("Archive","archive",t.id)}</div></>:<><h3>Table {t.number} · Archived</h3>{button("Restore","restore",t.id)}</>}<p>{t.label}</p></article>)}</div></>}
 {tab==="Settings"&&<div className="preferences"><p>Billing status · {c.plan}</p>{editor(<>
 <label>Café name<input name="name" required defaultValue={c.name}/></label>
 <label>Time zone<input name="timezone" required defaultValue={c.timezone}/></label>
 <label>Price note<input name="note" maxLength={160} defaultValue={c.priceNote??""}/></label>
 <p>Prices include tax and service. These rates break down new receipts without raising menu prices.</p>
 <div className="twins"><NumberBox name="tax" title="Tax %" max={100} value={c.taxBps/100} step={.01}/><NumberBox name="service" title="Service %" max={100} value={c.serviceBps/100} step={.01}/></div>
 <h2>Where guests can order</h2><p>Leave both coordinates blank to require the counter code.</p>
 <div className="twins">{(["latitude","longitude"] as const).map(k=><label key={k}>{k}<input name={k} defaultValue={c[k]??""}/></label>)}</div>
 <NumberBox name="radius" title="Radius in metres" value={c.radiusMetres} min={30} max={2000}/>
 </>,"settings")}</div>}
 {item&&<Dialog title={type?.startsWith("remove")?"Remove "+name+"?":type==="archive"||type==="renew"||type==="restore"?"Change table card":(id?"Edit ":"Add ")+type} onClose={()=>show(null)}>
 {editor(<>
 {type==="dish"&&<>{named}<label>Category<select name="category" defaultValue={dish?dish.categoryId??"":c.categories[0]?.id??""}><option value="">More</option>{c.categories.map(k=><option key={k.id} value={k.id}>{k.name}</option>)}</select></label>
 <label>Description<input name="description" maxLength={300} defaultValue={dish?.description??""}/></label>
 <div className="twins"><NumberBox name="price" title="Price (Rs)" value={dish?dish.pricePaisa/100:undefined} min={.01} max={100000} step={.01}/><NumberBox name="minutes" title="Prep minutes" min={1} max={240} value={dish?.prepMinutes??8}/></div>
 {rank}<Photo image={dish?.imageUrl??null}/>
 <label className="checkline"><input name="available" type="checkbox" defaultChecked={dish?.isAvailable??true}/>Available</label>
 <label className="checkline"><input name="veg" type="checkbox" defaultChecked={dish?.isVeg}/>Vegetarian</label>
 <label className="checkline"><input name="spicy" type="checkbox" defaultChecked={dish?.isSpicy}/>Spicy</label>
 {c.stock.length>0&&<details><summary>Recipe per serving</summary>
 <p className="small">Use whole units, such as grams or millilitres. Leave unused ingredients at zero.</p>
 {c.stock.map(stock=><NumberBox key={stock.id} min={0} max={100000} title={stock.name+" ("+stock.unit+")"} name={"use-"+stock.id} value={dish?.recipe.find(r=>r.stockId===stock.id)?.quantity??0}/>)}</details>}
 {c.modifiers.length>0&&<fieldset><legend>Modifier groups</legend>{c.modifiers.map(g=><label className="checkline" key={g.id}><input type="checkbox" name="groups" value={g.id} defaultChecked={dish?.modifiers.some(m=>m.groupId===g.id)}/>{g.name}</label>)}</fieldset>}</>}
 {type==="category"&&<>{named}{rank}</>}
 {type==="modifier"&&<>{named}<div className="twins"><NumberBox name="minimum" title="Minimum" max={20} value={mod?.minSelect??0}/><NumberBox name="maximum" title="Maximum" value={mod?.maxSelect??1} min={1} max={20}/></div>
 <label>Choices · one per line<textarea name="options" required rows={5} placeholder={"*Whole milk | 0\nOat milk | 60"} defaultValue={mod?.options.map(o=>(!o.isAvailable?"!":o.isDefault?"*":"")+o.name+" | "+o.pricePaisa/100+" | "+(o.hint??"")).join("\n")}/></label><small>Name | extra rupees | hint. Use * before a default or ! before a sold-out choice.</small></>}
 {type==="table"&&<><NumberBox title="Table number" name="number" min={1}/><label>Label<input name="label"/></label></>}
 {type==="stock"&&<><input type="hidden" name="previous" value={stock?.quantity??0}/>{named}<label>Unit<input required name="unit" maxLength={18} defaultValue={stock?.unit}/></label><NumberBox title="On hand" name="quantity" value={stock?.quantity??0} max={100000000}/><NumberBox title="Low stock at" name="minimum" value={stock?.minimum??0} max={100000000}/></>}
 {type?.startsWith("remove")&&<p>Removing this entry keeps previous orders intact.</p>}
 {["renew","archive","restore"].includes(item.type)&&<p>Table {c.tables.find(t=>t.id===id)?.number} · The old code will stop working. Print a fresh card before taking new orders.</p>}
 </>)}</Dialog>}
 </section>
}