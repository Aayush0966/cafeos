import type {Staff} from "./staff";
export const operator=(staff:Staff)=>!staff.mustChoose&&staff.role==="OWNER"&&!!process.env.CAFEOS_OPERATOR_ID&&staff.userId===process.env.CAFEOS_OPERATOR_ID;