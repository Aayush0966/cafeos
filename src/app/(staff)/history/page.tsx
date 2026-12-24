import {Screen} from "../screen";
import {Report} from "./report";
export default function History({searchParams}:PageProps<"/history">){
 return <Screen task="settle">{async staff=><main className="workspace"><h1>Order history</h1><Report staff={staff} query={await searchParams}/></main>}</Screen>
}