"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import CtaLink from "./CtaLink";

const navLinks = [
  { href: "/#programs", label: "Programs" },
  { href: "/#process", label: "How It Works" },
  { href: "/#testimonials", label: "Testimonials" },
  { href: "/#about", label: "About" },
];

export default function PublicHeader({ isLoggedIn }: { isLoggedIn?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const links = navLinks;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      style={scrolled ? {
        background: "#ffffff",
        backdropFilter: "blur(12px)",
        boxShadow: "0 1px 0 rgba(0,0,0,0.08), 0 4px 16px rgba(0,0,0,0.06)",
      } : {
        background: "rgba(255,255,255,0.94)",
        backdropFilter: "blur(12px)",
        boxShadow: "0 2px 16px rgba(0,0,0,0.06)",
      }}
      className="fixed inset-x-0 top-0 z-50 transition-all duration-300"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-3 group">
          <Image
            src="/logo.png"
            alt="Rengini Method"
            width={44}
            height={44}
            className="h-auto w-10 transition group-hover:scale-105"
          />
          <div className="leading-tight">
            <div
              className="text-sm font-bold sm:text-base"
              style={{ color: "var(--brand-navy)" }}
            >
              Rengini Method
            </div>
            <div
              className="text-[11px] font-medium"
              style={{ color: "var(--brand-gold)" }}
            >
              by Malky Shapiro
            </div>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-0.5 lg:flex xl:gap-1">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="whitespace-nowrap rounded-full px-3 py-2 text-sm transition-all duration-200 hover:bg-black/5 xl:px-4"
              style={{ fontWeight: 600, color: "var(--brand-navy)" }}
            >
              {l.label}
            </Link>
          ))}
          <Link
            href={isLoggedIn ? "/admin" : "/login"}
            className="rounded-full px-4 py-2 text-sm transition-all duration-200 hover:bg-black/5"
            style={{ fontWeight: 600, color: "var(--brand-navy)" }}
          >
            {isLoggedIn ? "Dashboard" : "Sign in"}
          </Link>
          <CtaLink source="header" className="btn-primary ml-2 whitespace-nowrap !py-2 !px-5 !text-sm">
            Free consultation →
          </CtaLink>
        </nav>

        {/* Mobile hamburger */}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="flex h-9 w-9 items-center justify-center rounded-lg lg:hidden"
          style={{ color: "var(--brand-navy)" }}
          aria-label="Toggle menu"
        >
          {menuOpen ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-5 w-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-5 w-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div
          className="border-t lg:hidden"
          style={{ background: "#ffffff", borderColor: "rgba(0,0,0,0.08)" }}
        >
          <nav className="flex flex-col gap-1 px-6 pb-5 pt-3">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold transition hover:bg-black/5"
                style={{ color: "var(--brand-navy)" }}
              >
                {l.label}
              </Link>
            ))}
            <Link
              href={isLoggedIn ? "/admin" : "/login"}
              onClick={() => setMenuOpen(false)}
              className="rounded-xl px-3 py-2.5 text-sm font-semibold transition hover:bg-black/5"
              style={{ color: "var(--brand-navy)" }}
            >
              {isLoggedIn ? "Dashboard" : "Sign in"}
            </Link>
            <CtaLink
              source="header"
              onClick={() => setMenuOpen(false)}
              className="btn-primary mt-3 w-full justify-center !py-2.5 !text-sm"
            >
              Free consultation →
            </CtaLink>
          </nav>
        </div>
      )}
    </header>
  );
}
