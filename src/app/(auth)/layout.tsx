import { fonts } from "@/design-system/fonts";
import { viewer } from "@/lib/supabase/viewer";
import "../globals.css";
import Header from "@/components/Header";

import { headers } from "next/headers";
import { language } from "@/i18n/locales";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const member = await viewer();
  const h = await headers();
  const lang = language(h.get("x-maaya-lang"));
  return (
    <html lang={lang}>
      <body className={fonts}>
        <div className="auth">
          <Header
            first={member?.first}
            hasProfile={!!member?.profile}
            lang={lang}
            screen={h.get("x-maaya-screen") || "/sign-in"}
          />
          {children}
        </div>
      </body>
    </html>
  );
}

export const metadata = {
  title: "MaaYa",
  manifest: "/manifest.json",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};
export const viewport = { themeColor: "#24305E" };
