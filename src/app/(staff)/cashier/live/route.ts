import { readTill } from "@/lib/till";
import { live } from "../../live";

export const GET = () => live(readTill);
