import {getMenuFor} from "@/lib/guest";
import {prisma} from "@/lib/prisma";
import {Screen} from "../screen";
import {Register} from "./register";
import {may} from "@/lib/roles";

export default function Pos(){
 return <Screen task="settle">{async staff=>{
   const restaurantId=staff.restaurantId;
   const [menu,tables,visits]=await Promise.all([
     getMenuFor({restaurantId}),
     prisma.cafeTable.findMany({where:{restaurantId,isActive:true,number:{gt:0}},select:{number:true},orderBy:{number:"asc"}}),
     prisma.visit.findMany({where:{restaurantId,closedAt:null},select:{id:true,table:{select:{number:true}}}}),
   ]);
   const places=[...tables.map(t=>t.number),...Array.from({length:12},(_,i)=>-1-i)].map(number=>({number,visit:visits.find(v=>v.table.number===number)?.id??null}));
   return <Register key={restaurantId} menu={menu} places={places} discount={may(staff.role,"correct")}/>
 }}</Screen>
}