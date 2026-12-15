"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { WalletButton } from "./WalletButton";

const LINKS = [
  { href: "/days", name: "The year", short: "Year", match: "/days" },
  { href: "/editions/001", name: "Edition 001", short: "Edition", match: "/editions" },
  { href: "/me", name: "Your shelf", short: "Shelf", match: "/me" },
];

function Links({ path }: { path: string }) {
  return LINKS.map((l) => (
    <Link key={l.href} href={l.href} aria-current={path.startsWith(l.match) ? "page" : undefined} aria-label={l.name}>
      <span className="nav-long">{l.name}</span>
      <span className="nav-short" aria-hidden>
        {l.short}
      </span>
    </Link>
  ));
}

function Current() {
  return <Links path={usePathname() ?? "/"} />;
}

/** The header's links, with the page you're on marked. Phones get one-word names so all three fit beside the wallet. */
export function TopNav() {
  return (
    <nav className="nav" aria-label="Main">
      <Suspense fallback={<Links path="/" />}>
        <Current />
      </Suspense>
      <WalletButton compact />
    </nav>
  );
}
