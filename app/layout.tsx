import type { Metadata, Viewport } from "next";
import { Bagel_Fat_One, Rubik } from "next/font/google";
import { LocalDay } from "@/components/LocalDay";
import { PracticeBar } from "@/components/PracticeBar";
import { isPractice } from "@/lib/practice";
import "./globals.css";

const display = Bagel_Fat_One({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const body = Rubik({ subsets: ["latin", "latin-ext"], variable: "--font-body" });

const site = process.env.NEXT_PUBLIC_SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
const description = "Seven questions. Seven guesses. How well do you know the value of the world? A new money-guessing game every day.";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "GUMPLE: guess what the world costs", template: "%s | GUMPLE" },
  description,
  openGraph: { title: "GUMPLE", description, siteName: "GUMPLE", type: "website" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#ffb3d4", colorScheme: "light" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body><LocalDay />{children}{isPractice() && <PracticeBar />}</body>
    </html>
  );
}
