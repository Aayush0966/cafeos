"use client";
import {useActionState} from "react";
import {issue} from "../recover/action";

export function Code(){
 const [result,send,busy]=useActionState(issue,null);
 return <details>
 <summary>Save a recovery code</summary>
 <p>Keep this single-use code somewhere private. Creating a new code or changing your password invalidates the old one.</p>
 {result?.code?<output style={{overflowWrap:"anywhere",userSelect:"all"}}>{result.code}</output>:
 <form action={send}>
 <label>Confirm your password<input type="password" name="current" autoComplete="current-password" required/></label>
 <p role="alert" className="problem">{result?.error}</p>
 <button className="plain" disabled={busy}>Create recovery code</button>
 </form>}
 </details>
}