import type { Metadata } from "next";
import localFont from "next/font/local";
import HeroArt from "./hero-art";
import Landing from "./landing";
import "./landing.css";

const moda = localFont({
  src: [
    { path: "../../fonts/bodoni.woff2", style: "normal" },
    { path: "../../fonts/bodoni-italic.woff2", style: "italic" },
  ],
  variable: "--moda",
});
const hanken = localFont({ src: "../../fonts/hanken.woff2", variable: "--hanken" });

export const metadata: Metadata = {
  title: "CafeOS — A smarter way to run your café",
  description:
    "Follow a café order from table to kitchen, payments, inventory and daily sales in the interactive CafeOS demo.",
};

export default function Page() {
  return (
    <div className={`${moda.variable} ${hanken.variable}`}>
      <Landing>
        <HeroArt />
      </Landing>
    </div>
  );
}
