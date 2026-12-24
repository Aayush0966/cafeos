export const placeName=(n:number)=>n<0?"Walk-in "+(-n):"Table "+n;
export const discounted=(unit:number,bps:number)=>Math.round(unit*(10000-bps)/10000);
export function included({totalPaisa,taxBps,serviceBps}:{totalPaisa:number;taxBps:number;serviceBps:number}){
 // Both rates apply to the same base. Menu prices already include both.
 const scale=10000+taxBps+serviceBps;
 const tax=Math.round(totalPaisa*taxBps/scale);
 const service=Math.round(totalPaisa*serviceBps/scale);
 return {tax,service,base:totalPaisa-service-tax}
}