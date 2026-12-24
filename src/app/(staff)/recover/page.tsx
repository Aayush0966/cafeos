"use client";
import {useActionState} from "react";
import Link from "next/link";
import {reset} from "./action";

export default function Recover(){
 const [error,send,busy]=useActionState(reset,null);
 return <main className="door">
 <h1>Recover your account</h1>
 <p>Use the code saved when you were signed in. Resetting signs out every device and uses up the code.</p>
 <form action={send}>
 <label>Email<input type="email" name="email" required autoComplete="username"/></label>
 <label>Recovery code<input type="password" name="code" autoComplete="off" required/></label>
 <label>New password · at least 10 characters<input type="password" autoComplete="new-password" name="password" required minLength={10} maxLength={200}/></label>
 <p className="problem" role="alert">{error}</p>
 <button className="do" disabled={busy}>Reset password</button></form>
 <Link href="/sign-in">Back to sign in</Link>
 </main>
}