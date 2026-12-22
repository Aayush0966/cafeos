import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./guest.css";

const ysabeau = localFont({
  src: "../../../fonts/ysabeau.woff2",
  weight: "300 600",
  variable: "--ysabeau",
});

export const metadata: Metadata = {
  title: { default: "Order from your table", template: "%s, order from your table" },
  // Table links are for people sitting at the table.
  robots: { index: false },
};
export const viewport: Viewport = {
  themeColor: "#45121f",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function Layout({ children }: LayoutProps<"/t">) {
  return <div className={`guest ${ysabeau.variable}`}>{children}</div>;
}
