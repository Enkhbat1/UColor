

/** @type {import("next").NextConfig} */
const nextConfig = {
  // The PDF book is printed with headless Chromium on the server.
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  outputFileTracingIncludes: {
    "/api/book": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/email-result": ["./node_modules/@sparticuz/chromium/bin/**"],
    // A paid order mails the PDF from whichever route notices the payment first.
    "/api/pay/*": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
  async headers() {
    return [
      {
        source: "/(mediapipe|models)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "Permissions-Policy", value: "camera=(self)" },
          { key: "Referrer-Policy", value: "no-referrer" },
          // HTTPS only (QPay contract: SSL/TLS 1.2+). Browsers remember this for 2 years.
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
