import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "../globals.css";
import "./staff.css";
import "./workspace.css";

const ysabeau = localFont({
  src: "../../fonts/ysabeau.woff2",
  weight: "300 600",
  variable: "--ysabeau",
});

export const metadata: Metadata = {
  title: { default: "CafeOS for staff", template: "%s, CafeOS for staff" },
  robots: { index: false },
};
export const viewport: Viewport = {
  themeColor: "#370d18",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`staff ${ysabeau.variable}`}>{children}</body>
    </html>
  );
}
