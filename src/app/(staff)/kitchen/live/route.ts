import { readBoard } from "@/lib/kitchen";
import { live } from "../../live";

export const GET = () => live(readBoard);
