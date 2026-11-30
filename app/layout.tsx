import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Setor de Apoio · Processos",
  description: "Acompanhamento de FD, DP, orçamentos, aditivos e ordens de compra",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
