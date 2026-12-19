import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "سَلْسَلَة | تطبيق تتبع العادات البسيط بأسلوب دوولينجو",
  description: "تطبيق موبايل مبتكر للهواتف الذكية لتتبع عاداتك اليومية وبناء نمط حياة أفضل بضغطة واحدة وبساطة مطلقة.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar">
      <body className="bg-slate-50 text-slate-900 antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}
