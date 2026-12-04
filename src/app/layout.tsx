import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans_Thai } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import { I18nProvider } from "@/lib/i18n";
import { ToastProvider } from "@/lib/toast";
import { TripsProvider } from "@/lib/trips-context";
import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
import "./globals.css";

// Styles are imported above; stop FontAwesome from injecting them again at runtime.
config.autoAddCss = false;

const sans = IBM_Plex_Sans_Thai({ variable: "--font-plex-sans", subsets: ["thai", "latin"], weight: ["400", "500", "600", "700"] });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Khidngern · คิดเงิน",
  description: "Split trip costs with friends · คิดเงินเที่ยวกับเพื่อน",
  applicationName: "Khidngern",
  appleWebApp: { capable: true, title: "Khidngern", statusBarStyle: "default" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#fff7ed", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <PwaRegister />
        <I18nProvider>
          <ToastProvider>
            <TripsProvider>{children}</TripsProvider>
          </ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
