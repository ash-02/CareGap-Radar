"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { clearStoredAuth, getStoredAuth } from "@/lib/auth";

const primaryLinks = [
  { href: "/alerts", label: "Alerts" },
  { href: "/patients", label: "Patients" },
  { href: "/agents-lab", label: "Demo Run" },
  { href: "/admin", label: "Data" }
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    const auth = getStoredAuth();
    setRole(auth?.user.role || null);
  }, [pathname]);

  const logout = () => {
    clearStoredAuth();
    router.replace("/login");
  };

  const isLoginPage = pathname === "/login";

  return (
    <div className="min-h-screen">
      {!isLoginPage ? (
        <div className="mx-auto flex min-h-screen max-w-7xl gap-6 px-4 pb-24 pt-6 md:px-8 md:pb-8">
          <aside className="panel sticky top-6 hidden h-[calc(100vh-3rem)] w-72 shrink-0 flex-col justify-between p-6 lg:flex">
            <div>
              <div className="rounded-[2rem] bg-graphite p-6 text-sand soft-ring">
                <p className="text-xs uppercase tracking-[0.24em] text-sand/60">Student AI Demo</p>
                <h1 className="mt-3 font-[var(--font-display)] text-3xl font-bold leading-tight">CareGap Radar</h1>
                <p className="mt-3 text-sm leading-6 text-sand/75">A wearable-data demo that spots unusual patterns, scores risk, and writes an LLM-based clinical-style summary.</p>
              </div>
              <nav className="mt-6 space-y-2">
                {primaryLinks.map((link) => {
                  const active = pathname.startsWith(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={`block rounded-2xl px-4 py-3 text-sm font-medium transition ${active ? "bg-coral text-white shadow-panel" : "bg-white/60 text-graphite hover:bg-white"}`}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <button onClick={logout} className="rounded-2xl border border-graphite/10 bg-white/50 px-4 py-3 text-left text-sm font-medium text-graphite/70 transition hover:bg-white">
              Log out
            </button>
          </aside>
          <main className="min-w-0 flex-1">
            <header className="panel mb-6 flex flex-col gap-4 px-5 py-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-graphite/45">Wearable AI Demo</p>
                <h2 className="font-[var(--font-display)] text-3xl font-bold text-graphite">CareGap Radar</h2>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={logout} className="rounded-full border border-graphite/10 bg-white/70 px-4 py-2 text-sm text-graphite/70 lg:hidden">
                  Log out
                </button>
              </div>
            </header>
            {children}
          </main>
        </div>
      ) : (
        children
      )}
      {!isLoginPage ? (
        <nav className="fixed inset-x-4 bottom-4 z-50 flex items-center justify-between rounded-[2rem] border border-white/60 bg-graphite/95 px-3 py-3 text-sand shadow-panel lg:hidden">
          {primaryLinks.map((link) => {
            const active = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-2xl px-3 py-2 text-xs font-semibold uppercase tracking-[0.16em] transition ${active ? "bg-coral text-white" : "text-sand/70"}`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
