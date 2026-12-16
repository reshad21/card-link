import "./globals.css";
import { Toaster } from "sonner";

export const metadata = { title: "Card Link Maker" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <body>
        {children}
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
