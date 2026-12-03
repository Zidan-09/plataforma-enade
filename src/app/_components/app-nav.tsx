"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "./app-header";

function isActive(pathname: string, href: string) {
  if (href === "/admin" || href === "/student") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNav({ nav }: { nav: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="app-nav" aria-label="Navegação principal">
      {nav.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(pathname, item.href) ? "page" : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
