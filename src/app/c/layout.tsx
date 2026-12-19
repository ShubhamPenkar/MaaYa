import "@/modules/village/village.css";
import { fonts } from "@/design-system/fonts";
import "../globals.css";
export const metadata = {
  title: "MaaYa",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={fonts}>{children}</body>
    </html>
  );
}
