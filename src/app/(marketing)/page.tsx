import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Landing from "./landing";
import "./landing.css";

const ysabeau = localFont({
  src: "../../fonts/ysabeau.woff2",
  weight: "300 600",
  variable: "--ysabeau",
});

export const metadata: Metadata = {
  title: "CafeOS, your café on the table",
  description:
    "Guests order from the table, and the kitchen, bills, stock and sales follow along. Take one order through the interactive CafeOS demo.",
};
export const viewport: Viewport = {
  themeColor: "#d6cfc4",
  colorScheme: "light",
};

export default function Page() {
  return (
    <div className={ysabeau.variable}>
      <Landing />
    </div>
  );
}
