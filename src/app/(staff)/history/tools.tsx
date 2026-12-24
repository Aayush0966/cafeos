"use client";
export function Print(){return <button className="plain" onClick={()=>window.print()}>Print receipt</button>}
export function Export({rows}:{rows:string[][]}){
 function download(){
 const cell=(v:string)=>'"'+(/^\s*[+=@-]/.test(v)?"'":"")+v.replaceAll('"','""')+'"';
 const csv=[["Order","Local date","Table","Status","Items","Rupees"],...rows].map(r=>r.map(cell).join(",")).join("\r\n");
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));a.download="cafe-orders.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 return <button className="plain" onClick={download} disabled={!rows.length}>Export CSV</button>
}