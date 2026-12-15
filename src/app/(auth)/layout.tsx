import "../globals.css";
import Header from "@/components/Header";
import Help from "@/components/Help";
import { headers } from "next/headers";
import { language } from "@/i18n/locales";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const h = await headers();
  const lang = language(h.get("x-maaya-lang"));
  return (
    <html lang={lang}>
      <body>
        <div className="auth">
          <Header lang={lang} screen={h.get("x-maaya-screen") || "/sign-in"} />
          {children}
        </div>
        <Help lang={lang} />
      </body>
    </html>
  );
}
