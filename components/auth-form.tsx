"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { useSession } from "@/components/session-provider";

type Tab = "sign-in" | "sign-up";

const TABS: { id: Tab; label: string }[] = [
  { id: "sign-in", label: "INICIAR SESIÓN" },
  { id: "sign-up", label: "CREAR CUENTA" },
];

/** Simulated access: only the username is used, and nothing is sent or checked. */
export function AuthForm({ initialTab }: { initialTab: Tab }) {
  const router = useRouter();
  const { signIn, signOut } = useSession();
  const [tab, setTab] = useState(initialTab);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Routes are hidden instead of unmounted, so the state is reset on the way out
  useLayoutEffect(() => {
    return () => {
      setTab(initialTab);
      setUsername("");
      setEmail("");
      setPassword("");
    };
  }, [initialTab]);

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark" />
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <div className="mono mt-1.5 text-[11px] tracking-[0.16em] text-ink-faint">
            ACCESO AL SISTEMA · v2.6
          </div>
        </div>

        <div className="auth-tabs">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={tab === id ? "on" : undefined}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            signIn(username);
            router.push("/games");
          }}
        >
          <div className="field">
            <label htmlFor="auth-username">Usuario</label>
            <input
              id="auth-username"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="px_kai"
            />
          </div>
          {tab === "sign-up" && (
            <div className="field slide-in">
              <label htmlFor="auth-email">Correo electrónico</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="jugador@vault.gg"
              />
            </div>
          )}
          <div className="field">
            <label htmlFor="auth-password">Contraseña</label>
            <input
              id="auth-password"
              type="password"
              autoComplete={
                tab === "sign-in" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button type="submit" className="btn lg mt-2 w-full">
            {tab === "sign-in" ? "ENTRAR AL VAULT" : "CREAR Y JUGAR"}
          </button>
        </form>

        <Link
          href="/games"
          className="btn ghost mt-2.5 w-full text-center"
          onClick={signOut}
        >
          JUGAR COMO INVITADO
        </Link>

        <div className="auth-divider">O CONTINÚA CON</div>
        <div className="social">
          <button type="button" className="btn ghost">
            ◆ GOOGLE
          </button>
          <button type="button" className="btn ghost">
            ▣ GITHUB
          </button>
        </div>

        <div className="mt-4.5 text-center text-[11px] tracking-[0.1em] text-ink-faint">
          AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
        </div>
      </div>
    </div>
  );
}
