import localFont from "next/font/local";
import "./guest.css";
import { Stone } from "./table/parts";

const ysabeau = localFont({
  src: "../../fonts/ysabeau.woff2",
  weight: "300 600",
  variable: "--ysabeau",
});

export const Shell = ({ children }: { children: React.ReactNode }) => (
  <div className={`guest ${ysabeau.variable}`}>{children}</div>
);

/** A bare table with one thing to say. */
export const Notice = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <div className="visit" data-screen="welcome">
    <div className="stage" aria-hidden="true">
      <Stone />
    </div>
    <main className="middle middle-notice">
      <h1>{title}</h1>
      {children}
    </main>
  </div>
);
