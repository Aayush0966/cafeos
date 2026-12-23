"use client";

/**
 * When even the page around the page didn't load, most often because the
 * connection dropped. Its looks are written here, as the stylesheet may be what's missing.
 */
export default function GlobalError() {
  return (
    <html lang="en">
      <body
        style={{
          minHeight: "100svh",
          margin: 0,
          display: "grid",
          placeContent: "center",
          justifyItems: "center",
          gap: 20,
          padding: 24,
          background: "#45121f",
          color: "#f4e9e4",
          font: "18px/1.4 Optima, Candara, sans-serif",
          textAlign: "center",
        }}
      >
        <title>This page didn’t load</title>
        <h1 style={{ margin: 0, fontWeight: 400, fontSize: 32 }}>This page didn’t load</h1>
        <p style={{ margin: 0 }}>Check your connection and try again. Nothing you did is lost.</p>
        <button
          onClick={() => window.location.reload()}
          style={{
            minHeight: 52,
            padding: "0 28px",
            border: 0,
            borderRadius: 26,
            background: "#f3c969",
            color: "#2a0c13",
            font: "inherit",
            fontWeight: 600,
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
