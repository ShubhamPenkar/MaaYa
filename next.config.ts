import createNextIntlPlugin from "next-intl/plugin";
export default createNextIntlPlugin()({
  devIndicators: false,
  logging: false,
  async headers() {
    const policy = {
      key: "Content-Security-Policy",
      value:
        "frame-ancestors 'none'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; base-uri 'none'",
    };
    return [
      {
        source: "/c",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
          policy,
        ],
      },
      { source: "/sign-in", headers: [policy] },
      { source: "/sign-up", headers: [policy] },
    ];
  },
});
