"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";

type NavLink = { href: string; label: string; exact?: boolean };

const links: NavLink[] = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/calendar", label: "Calendar" },
  { href: "/admin/students", label: "Students" },
  { href: "/admin/leads", label: "Leads" },
  { href: "/admin/consultations", label: "Consultations" },
  { href: "/admin/settings/booking", label: "Booking" },
  { href: "/admin/traffic", label: "Traffic" },
  { href: "/admin/settings/pricing", label: "Settings" },
  { href: "/admin/profile", label: "Profile" },
];

function cx(...classes: (string | false | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export default function TopNav() {
  const pathname = usePathname();

  return (
    <nav className="mb-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 group">
          <Image
            src="/logo.png"
            alt="Rengini Method logo"
            width={80}
            height={80}
            className="h-auto w-14 sm:w-16 transition group-hover:opacity-90"
          />
          <div className="leading-tight">
            <div className="text-base font-semibold text-[color:var(--text)] sm:text-lg">
              Rengini Method
            </div>
            <div className="text-xs text-[color:var(--muted)] sm:text-sm">
              Admin dashboard
            </div>
          </div>
        </Link>

        {/* Nav pills */}
        <div className="w-full sm:w-auto">
          <div className="flex w-full flex-wrap items-center gap-1.5 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)]/80 p-1 shadow-sm backdrop-blur sm:flex-nowrap sm:w-auto">
            {links.map((link) => {
              const active = link.exact
                ? pathname === link.href
                : pathname.startsWith(link.href);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cx(
                    "inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium min-h-[38px] transition",
                    "sm:flex-none sm:px-4",
                    active
                      ? "bg-[color:var(--primary)] text-white shadow-sm"
                      : "text-[color:var(--text)] hover:bg-[color:var(--brand-gold-soft)]/30",
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Log out */}
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="inline-flex items-center justify-center whitespace-nowrap rounded-xl border border-[color:var(--border)] px-4 py-2 text-sm font-medium text-[color:var(--text)] transition hover:bg-[color:var(--brand-gold-soft)]/30"
        >
          Log out
        </button>
      </div>
    </nav>
  );
}
