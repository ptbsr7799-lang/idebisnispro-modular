import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "IdeBisnisPro.com - Platform Edukasi & Ekosistem Bisnis Terpadu",
  description: "Platform edukasi dan ekosistem bisnis IdeBisnisPro.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
