import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/layout/sidebar";
import { createClient } from "@/lib/supabase/server";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: "Luka — Financial buddy",
  description: "Tu planner financiero personal",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <html lang="es" suppressHydrationWarning>
      <body className={`${geist.variable} antialiased`}>
        <div className="min-h-screen">
          {user && <Sidebar email={user.email} />}
          <main className={`${user ? "lg:ml-60" : ""} min-h-screen bg-[var(--background)]`}>
            <div className="max-w-screen-2xl mx-auto p-4 sm:p-6 lg:p-8 2xl:px-12">
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
