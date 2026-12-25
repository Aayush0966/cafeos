import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";
const analytics = "https://apogee.lowkeybuilds.dev";

/**
 * What a page may load and where it may send things. Next.js needs inline
 * scripts on static pages. `also` is a site besides our own.
 */
const policy = (also = "") => [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}${also}`,
  "style-src 'self' 'unsafe-inline'",
  // Cafés may host their own dish pictures.
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  `connect-src 'self'${dev ? " ws:" : ""}${also}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Old owner URLs land on Manage instead of 404ing.
  redirects: async () => [
    { source: "/owner", destination: "/manage", permanent: true },
    { source: "/dashboard", destination: "/manage", permanent: true },
  ],
  partialPrefetching: true,
  // Guests, staff and the landing page each have a root layout of their own.
  experimental: { globalNotFound: true },
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: policy() },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Permissions-Policy",
          value: "geolocation=(self), camera=(), microphone=(), payment=(), usb=()",
        },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ],
    },
    {
      // Only the landing page counts its visitors. Everywhere else the browser
      // refuses the counter, whatever ends up in the page.
      source: "/",
      headers: [{ key: "Content-Security-Policy", value: policy(` ${analytics}`) }],
    },
    {
      // A table's link is a secret: keep it out of caches and referrers.
      source: "/t/:token",
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "no-store" },
        { key: "X-Robots-Tag", value: "noindex" },
      ],
    },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
