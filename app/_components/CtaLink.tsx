"use client";

import Link from "next/link";
import type { LeadSource } from "@/lib/leadSources";
import { recordLeadCta } from "./leadCta";

type Props = {
  source: LeadSource;
  /** Pre-selects the inquiry type in the contact form. */
  inquiryType?: "PARENT" | "SCHOOL";
  href?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
  onClick?: () => void;
};

/** A link to the contact form that records which CTA the visitor used. */
export default function CtaLink({
  source,
  inquiryType,
  href = "/#contact",
  className,
  style,
  children,
  onClick,
}: Props) {
  return (
    <Link
      href={href}
      className={className}
      style={style}
      onClick={() => {
        recordLeadCta({ source, inquiryType });
        onClick?.();
      }}
    >
      {children}
    </Link>
  );
}
