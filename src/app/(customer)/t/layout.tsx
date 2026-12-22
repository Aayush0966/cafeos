import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./guest.css";

const moda = localFont({ src: "../../../fonts/bodoni.woff2", variable: "--moda" });
const hanken = localFont({ src: "../../../fonts/hanken.woff2", variable: "--hanken" });

export const metadata: Metadata = {
  title: { default: "Order from your table", template: "%s, order from your table" },
  // Table links are for people sitting at the table.
  robots: { index: false },
};
export const viewport: Viewport = {
  themeColor: "#17100b",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function Layout({ children }: LayoutProps<"/t">) {
  return (
    <div className={`guest ${moda.variable} ${hanken.variable}`}>{children}</div>
  );
}
