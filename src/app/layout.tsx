import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/layout/sidebar";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: "Luka — Financial buddy",
  description: "Tu planner financiero personal",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className={`${geist.variable} antialiased`}>
        <div className="min-h-screen">
          <Sidebar />
          <main className="lg:ml-60 min-h-screen bg-[var(--background)]">
            <div className="max-w-screen-2xl mx-auto p-4 sm:p-6 lg:p-8 2xl:px-12">
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
