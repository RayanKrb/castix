import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Castix", template: "%s · Castix" },
  icons: { icon: "/logo.svg" },
  description: "Écris une fois, diffuse partout. Programme tes publications sur tous tes réseaux.",
};

// Appliqué avant le premier rendu pour éviter le flash de thème.
const themeScript = `try{var t=localStorage.getItem("castix-theme");if(!/^(dark|midnight|forest|aurora|light|sand)$/.test(t))t="dark";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-theme="dark" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh bg-bg text-fg">{children}</body>
    </html>
  );
}
