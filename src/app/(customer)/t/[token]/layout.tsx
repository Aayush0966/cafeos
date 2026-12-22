import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCafe } from "@/lib/guest";
import { TableProvider } from "./provider";

export default function Layout({ children, params }: LayoutProps<"/t/[token]">) {
  return (
    <Suspense fallback={<div className="loading" role="status" aria-label="Opening the menu" />}>
      <AtTable params={params}>{children}</AtTable>
    </Suspense>
  );
}

async function AtTable({
  children,
  params,
}: Pick<LayoutProps<"/t/[token]">, "children" | "params">) {
  const { token } = await params;
  const cafe = await getCafe(token);
  if (!cafe) notFound();
  return (
    <TableProvider token={token} cafe={cafe}>
      {children}
    </TableProvider>
  );
}
