"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/components/session-provider";

const LINKS = [
  {
    href: "/",
    label: "Inicio",
    isActive: (path: string) => path === "/",
  },
  {
    href: "/games",
    label: "Biblioteca",
    isActive: (path: string) => path === "/games" || path.startsWith("/games/"),
  },
  {
    href: "/hall-of-fame",
    label: "Salón de la Fama",
    isActive: (path: string) => path === "/hall-of-fame",
  },
  {
    href: "/about",
    label: "Acerca de",
    isActive: (path: string) => path === "/about",
  },
];

function NavLink({
  href,
  active,
  onClick,
  children,
}: {
  href: string;
  active: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={active ? "active" : undefined}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}

export function Nav() {
  const pathname = usePathname();
  const { status, user, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      hamburgerRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      {/* Tighter gaps than the template on mobile: with its 24px the hamburger overflows at 375px.
          Also tighter up to 1220px, where the three links do not fit with the template's spacing. */}
      <nav className="av-nav max-[840px]:gap-2 min-[841px]:max-[1220px]:gap-3">
        <Link href="/" className="logo">
          <div className="logo-mark" />
          <div className="logo-text neon-cyan">
            ARCADE <span className="neon-magenta">VAULT</span>
          </div>
        </Link>
        {/* With four links, 841px also needs narrower link padding (the template's 14px overflows by 4px) */}
        <div className="links min-[841px]:max-[1220px]:ml-2 min-[841px]:max-[1220px]:[&_a]:px-2.5 min-[841px]:max-[1220px]:[&_a]:after:inset-x-2.5">
          {LINKS.map(({ href, label, isActive }) => (
            <NavLink key={href} href={href} active={isActive(pathname)}>
              {label}
            </NavLink>
          ))}
        </div>
        <div className="spacer" />
        <div className="coin-counter">
          <span className="coin" />
          <span>CRÉDITOS · 03</span>
        </div>
        {status === "loading" ? (
          // Keeps the space, so the bar does not jump when the session is known
          <span
            className="btn auth-btn invisible min-[841px]:max-[1220px]:ml-0"
            aria-hidden="true"
          >
            Iniciar Sesión
          </span>
        ) : status === "needs-username" ? (
          <Link
            href="/auth/username"
            className="btn auth-btn text-center min-[841px]:max-[1220px]:ml-0"
          >
            Elegir usuario
          </Link>
        ) : user ? (
          // Tighter than the template on mobile, so a 10-character name fits at 375px
          <button
            type="button"
            className="btn ghost auth-btn max-[840px]:ml-0 max-[840px]:px-3 min-[841px]:max-[1220px]:ml-0"
            onClick={signOut}
          >
            {user.name} ▾
          </button>
        ) : (
          <Link
            href="/auth"
            className="btn auth-btn text-center min-[841px]:max-[1220px]:ml-0"
          >
            Iniciar Sesión
          </Link>
        )}
        <button
          ref={hamburgerRef}
          type="button"
          className="btn ghost hamburger"
          onClick={() => setOpen(true)}
          aria-label="Menú"
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          ≡
        </button>
      </nav>

      <div
        className={`av-mobile-backdrop${open ? " open" : ""}`}
        onClick={close}
      />
      <aside
        id="mobile-menu"
        className={`av-mobile-panel${open ? " open" : ""}`}
        inert={!open}
      >
        <div className="pixel neon-cyan mb-4 text-[11px]">MENÚ</div>
        {LINKS.map(({ href, label, isActive }) => (
          <NavLink
            key={href}
            href={href}
            active={isActive(pathname)}
            onClick={close}
          >
            {label}
          </NavLink>
        ))}
        <NavLink href="/auth" active={pathname === "/auth"} onClick={close}>
          {user ? "Cuenta" : "Iniciar Sesión"}
        </NavLink>
        <div className="flex-1" />
        <div className="pixel text-[9px] tracking-[0.16em] text-ink-faint">
          CRÉDITOS · 03
        </div>
      </aside>
    </>
  );
}
