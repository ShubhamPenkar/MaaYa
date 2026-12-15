import Help from "@/components/Help";
import "../globals.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Help />
      </body>
    </html>
  );
}
