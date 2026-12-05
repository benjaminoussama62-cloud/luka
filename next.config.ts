import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: [
    "127.0.0.1",
    "localhost",
    "192.168.100.5",
    "mail.localhost",
    "mbongo.localhost",
    "studio.localhost",
    "developer.localhost",
    "developers.localhost",
  ],
  serverExternalPackages: ["libsql", "@libsql/client", "better-sqlite3"],
  async redirects() {
    return [
      { source: "/money", destination: "/mbongo", permanent: true },
      { source: "/money/:path*", destination: "/mbongo/:path*", permanent: true },
      { source: "/privacy/money", destination: "/privacy/mbongo", permanent: true },
    ];
  },
  async rewrites() {
    return [
      // Les routes API du portefeuille vivent sous /api/money/* (nom interne
      // historique) — le client les appelle via l'alias /api/mbongo/*.
      { source: "/api/mbongo/:path*", destination: "/api/money/:path*" },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          {
            // CSP en mode rapport : mesure les violations sans rien casser.
            // Passer à enforce quand le rapport est propre (inline scripts Next).
            key: "Content-Security-Policy-Report-Only",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'",
          },
        ],
      },
    ];
  },
};

const hasSentry = Boolean(
  process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,
);

export default hasSentry
  ? withSentryConfig(nextConfig, {
      silent: !process.env.CI,
      telemetry: false,
    })
  : nextConfig;
