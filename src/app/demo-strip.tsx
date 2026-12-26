import Link from "next/link";
import "@/app/(staff)/demo/demo.css";

export function DemoStrip({ table }: { table?: number }) {
  return (
    <div className="demo-strip">
      <p>
        <strong>Demo</strong> <span>Kiln Coffee House</span>
        {table ? ` · Table ${table}` : ""}
      </p>
      <nav aria-label="Demo">
        <Link href="/table">Table</Link>
        <Link href="/kitchen">Kitchen</Link>
        <Link href="/cashier">Cashier</Link>
        <Link href="/manage">Manage</Link>
        <Link href="/demo">Tables</Link>
      </nav>
    </div>
  );
}
