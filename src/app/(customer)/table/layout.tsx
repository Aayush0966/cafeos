import type { Metadata } from "next";
import { Suspense } from "react";
import { getMenuFor } from "@/lib/guest";
import { Notice } from "../shell";
import { Loading } from "./parts";
import { TableProvider } from "./provider";
import { mySeat } from "./seat-cookie";
import { Waiting } from "./waiting";
import { DemoStrip } from "@/app/demo-strip";

export const metadata: Metadata = {
  title: { default: "Order from your table", template: "%s, order from your table" },
  robots: { index: false },
};

export default function Layout({ children }: LayoutProps<"/table">) {
  return (
    <Suspense
      fallback={
        <Suspense fallback={<Loading label="Opening your table" />}>
          <Waiting />
        </Suspense>
      }
    >
      <AtTable>{children}</AtTable>
    </Suspense>
  );
}

async function AtTable({ children }: { children: React.ReactNode }) {
  const seat = await mySeat();
  if (!seat)
    return (
      <Notice title="Scan the code on your table">
        <p className="lead">
          That opens the menu for your table, so your order comes to the right place.
        </p>
      </Notice>
    );
  const visit = (
    <TableProvider
      base="/table"
      cafe={await getMenuFor(seat)}
      demo={seat.restaurant.isDemo}
      table={{
        id: seat.tableId,
        number: seat.table.number,
        findable: seat.restaurant.latitude !== null && seat.restaurant.longitude !== null,
      }}
    >
      {children}
    </TableProvider>
  );
  if (!seat.restaurant.isDemo) return visit;
  return (
    <>
      <DemoStrip table={seat.table.number} />
      <div className="demo-space">{visit}</div>
    </>
  );
}
