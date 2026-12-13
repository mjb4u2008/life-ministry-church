import type { Metadata } from "next";
import { DM_Sans, Newsreader } from "next/font/google";
import "./globals.css";
import "./tide.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PublicEventsProvider } from "@/components/PublicEvents";

const body = DM_Sans({ subsets: ["latin"], variable: "--font-dm" });
const display = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-news",
});

export const metadata: Metadata = {
  title: "L.I.F.E. Ministry | Lord Is Forever Emmanuel",
  description:
    "Worship with Pastor Mike online on Sundays at 11:30 AM and Wednesdays at 7:30 PM Eastern. Find the next gathering, pray with us, or watch a past message.",
};

// The proxy generates a fresh CSP nonce on each request.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${body.variable} ${display.variable}`}>
      <body className="font-body antialiased">
        <PublicEventsProvider>
          <Header />
          <main className="min-h-screen">{children}</main>
          <Footer year={new Date().getFullYear()} />
        </PublicEventsProvider>
      </body>
    </html>
  );
}
