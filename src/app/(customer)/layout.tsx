import type { Viewport } from "next";
import { Shell } from "./shell";

export const viewport: Viewport = {
  themeColor: "#45121f",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
