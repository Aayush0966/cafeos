import Script from "next/script";
import "../globals.css";

/**
 * The only pages that count their visitors. next.config.ts lets the counter load
 * here and nowhere else.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Script
          src="https://apogee.lowkeybuilds.dev/tracker.js"
          data-site="cv7ln6776i7aidlvx9ap9krvz"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
