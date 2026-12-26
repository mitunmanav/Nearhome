import type { Metadata, Viewport } from "next";

import { ThemeColor } from "@/ui/theme-color";
import { themeScript } from "@/ui/theme";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Nearhome", template: "%s, Nearhome" },
  description: "Grandparents start a story in their own language. Kids call to hear how it ends.",
  applicationName: "Nearhome",
  openGraph: { type: "website", siteName: "Nearhome", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "Nearhome", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffbf6" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1526" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ThemeColor />
        {children}
      </body>
    </html>
  );
}
