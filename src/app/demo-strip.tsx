import Link from "next/link";
import { restartDemo } from "@/app/(staff)/demo/action";
import "@/app/(staff)/demo/demo.css";

export function DemoStrip({ table }: { table?: number }) {
  return (
    <div className="demo-strip">
      <p>
        Demo · Kiln Coffee House
        {table ? ` · Table ${table}` : ""}
      </p>
      <nav aria-label="Demo">
        <Link href="/table">Table</Link>
        <Link href="/kitchen">Kitchen</Link>
        <Link href="/cashier">Cashier</Link>
        <Link href="/manage">Manage</Link>
        <Link href="/demo">Tables</Link>
        <form action={restartDemo}>
          <button className="plain">Reset demo</button>
        </form>
      </nav>
    </div>
  );
}
