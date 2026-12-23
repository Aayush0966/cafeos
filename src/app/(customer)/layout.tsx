import type { Metadata, Viewport } from "next";
import "../globals.css";
import { Shell } from "./shell";

export const metadata: Metadata = {
  title: "CafeOS",
  description: "Order from your table, and settle up without the wait.",
};
export const viewport: Viewport = {
  themeColor: "#45121f",
  colorScheme: "dark",
  viewportFit: "cover",
};

/**
 * Guests have a layout of their own, all the way up to <html>. Nothing the
 * landing page loads, its visitor counter above all, can follow someone here:
 * going from one to the other loads a new page.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
