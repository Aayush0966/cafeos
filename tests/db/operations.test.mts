import test,{after} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {openCafe,prisma,orderId} from "./cafe.mts";
import {change} from "../../src/lib/operations.ts";
import {counterOrder} from "../../src/lib/counter.ts";
import {readTill} from "../../src/lib/till.ts";
import {included} from "../../src/lib/receipt.ts";
after(()=>prisma.$disconnect());

test("restaurant editors cannot change another menu or table",async()=>{
 const cafe=await openCafe(),other=await openCafe();
 const cashier=await cafe.staff("CASHIER"),manager=await cafe.staff("MANAGER");
 const data=new FormData();
 data.set("cafe",cafe.id);data.set("action","remove dish");data.set("id",other.chiya.id);
 await assert.rejects(change(cashier,data),/may not team/);
 await assert.rejects(change(manager,data));
 assert.ok(await prisma.menuItem.findUnique({where:{id:other.chiya.id}}));
 data.set("action","archive");data.set("id",other.tables[0].id);
 await assert.rejects(change(manager,data));
 data.set("id",cafe.tables[0].id);await change(manager,data);
 assert.equal((await prisma.cafeTable.findUniqueOrThrow({where:{id:cafe.tables[0].id}})).isActive,false);
});
test("counter prices, roles, stale tabs and repeated taps",async()=>{
 const cafe=await openCafe();
 const owner=await cafe.staff("OWNER"),cashier=await cafe.staff("CASHIER");
 const order={key:randomUUID(),expected:13500,lines:[{itemId:cafe.chiya.id,quantity:1,optionIds:[],note:""}]};
 await assert.rejects(counterOrder(cashier,-1,null,1000,order),/may not correct/);
 const first=orderId(await counterOrder(owner,-1,null,1000,order));
 assert.equal(orderId(await counterOrder(owner,-1,null,1000,order)),first);
 const [ticket]=(await readTill(owner)).tables;
 assert.equal(ticket.owed.total,13500);
 assert.deepEqual(await counterOrder(owner,-1,null,1000,{...order,key:randomUUID()}),{problem:"changed"});
 assert.deepEqual(await counterOrder(owner,-1,ticket.visitId,0,{...order,key:randomUUID()}),{problem:"changed"});
 assert.deepEqual(included({totalPaisa:12000,serviceBps:700,taxBps:1300}),{base:10000,service:700,tax:1300});
});
