"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "工坊" },
  { href: "/inspiration", label: "灵感" },
  { href: "/designs", label: "方案" },
  { href: "/orders", label: "订单" },
];

export function TopNav() {
  const pathname = usePathname();
  return (
    <>
      <div className="brand">BEAD LAB · 串物研究所</div>
      <nav className="topnav">
        {LINKS.map((l) => {
          const active =
            l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
          return (
            <Link key={l.href} href={l.href} className={active ? "active" : ""}>
              {l.label}
            </Link>
          );
        })}
        <a href="http://localhost:41337/admin" target="_blank" rel="noreferrer">
          后台
        </a>
      </nav>
    </>
  );
}
