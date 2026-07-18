"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, MessageSquare, FileText, Receipt, FileInput,
  Landmark, TrendingUp, ShieldCheck, ScrollText, Settings, LogOut,
} from "lucide-react";
import { Mark } from "./Mark";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/copilot", label: "Copilot", icon: MessageSquare },
  { href: "/documents", label: "Documents", icon: FileInput },
  { href: "/invoices", label: "Invoices", icon: FileText },
  { href: "/bills", label: "Bills", icon: Receipt },
  { href: "/bank-transactions", label: "Bank transactions", icon: Landmark },
  { href: "/cash-flow", label: "Cash flow", icon: TrendingUp },
  { href: "/readiness", label: "Readiness", icon: ShieldCheck },
  { href: "/audit-log", label: "Audit log", icon: ScrollText },
  { href: "/settings/business", label: "Settings", icon: Settings },
];

export function Sidebar({ businessName }: { businessName: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <aside
      className="w-[264px] shrink-0 min-h-screen flex flex-col border-r"
      style={{ borderColor: "var(--line-1)", background: "var(--paper-1)" }}
    >
      <div className="h-[54px] flex items-center gap-2 px-4 border-b" style={{ borderColor: "var(--line-1)" }}>
        <Mark size={20} />
        <span className="lp-display text-[20px]">LedgerPilot</span>
      </div>
      <div className="px-4 py-3 border-b" style={{ borderColor: "var(--line-2)" }}>
        <p className="lp-eyebrow">Workspace</p>
        <p className="text-[13.5px] font-medium truncate">{businessName}</p>
        <p className="lp-mono mt-0.5" style={{ color: "var(--state-candidate)" }}>suggest mode</p>
      </div>
      <nav className="flex-1 p-2 space-y-0.5">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={`lp-nav-item ${pathname.startsWith(href) ? "active" : ""}`}>
            <Icon size={16} strokeWidth={1.75} />
            {label}
          </Link>
        ))}
      </nav>
      <button onClick={logout} className="lp-nav-item m-2 cursor-pointer text-left">
        <LogOut size={16} strokeWidth={1.75} />
        Sign out
      </button>
    </aside>
  );
}
