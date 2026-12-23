import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getMenu } from "@/lib/guest";
import { Menu } from "../../table/menu/menu";
import { Loading } from "../../table/parts";
import { TableProvider } from "../../table/provider";

type Props = PageProps<"/menu/[cafe]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const cafe = await getMenu((await params).cafe);
  return cafe
    ? {
        title: `${cafe.name}, menu`,
        description: `What ${cafe.name} serves and what it costs. Order by scanning the code on your table.`,
      }
    : { title: "We can’t find this menu", robots: { index: false } };
}

/** A café's menu for anyone to read. Ordering takes a seat at one of its tables. */
export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<Loading label="Opening the menu" />}>
      <PublicMenu params={params} />
    </Suspense>
  );
}

async function PublicMenu({ params }: Pick<Props, "params">) {
  const { cafe: slug } = await params;
  const cafe = await getMenu(slug);
  if (!cafe) notFound();
  return (
    <TableProvider base={`/menu/${cafe.slug}`} cafe={cafe} table={null}>
      <Menu />
    </TableProvider>
  );
}
