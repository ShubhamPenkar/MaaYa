import createNextIntlPlugin from "next-intl/plugin";
export default createNextIntlPlugin()({
  devIndicators: false,
  logging: false,
  async headers() {
    return [
      {
        source: "/c",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; script-src 'self' 'unsafe-inline'; frame-src 'self'; base-uri 'none'",
          },
        ],
      },
    ];
  },
});
