"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/components/session-provider";

const LINKS = [
  {
    href: "/",
    label: "Biblioteca",
    isActive: (path: string) => path === "/" || path.startsWith("/games/"),
  },
  {
    href: "/hall-of-fame",
    label: "Salón de la Fama",
    isActive: (path: string) => path === "/hall-of-fame",
  },
];

export function Nav() {
  const pathname = usePathname();
  const { user, signOut } = useSession();

  return (
    <nav className="av-nav">
      <Link href="/" className="logo">
        <div className="logo-mark" />
        <div className="logo-text neon-cyan">
          ARCADE <span className="neon-magenta">VAULT</span>
        </div>
      </Link>
      <div className="links">
        {LINKS.map(({ href, label, isActive }) => {
          const active = isActive(pathname);
          return (
            <Link
              key={href}
              href={href}
              className={active ? "active" : undefined}
              aria-current={active ? "page" : undefined}
            >
              {label}
            </Link>
          );
        })}
      </div>
      <div className="spacer" />
      <div className="coin-counter">
        <span className="coin" />
        <span>CRÉDITOS · 03</span>
      </div>
      {user ? (
        <button type="button" className="btn ghost auth-btn" onClick={signOut}>
          {user.name} ▾
        </button>
      ) : (
        <Link href="/auth" className="btn auth-btn">
          Iniciar Sesión
        </Link>
      )}
    </nav>
  );
}
