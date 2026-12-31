"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import { useSession } from "@/components/session-provider";
import { createClient } from "@/lib/supabase/client";
import { isUsername, USERNAME_MAX, USERNAME_RULE } from "@/lib/username";

type Tab = "sign-in" | "sign-up";

const TABS: { id: Tab; label: string }[] = [
  { id: "sign-in", label: "INICIAR SESIÓN" },
  { id: "sign-up", label: "CREAR CUENTA" },
];

const PASSWORD_MIN = 8;

const GENERIC_ERROR = "No se pudo conectar. Inténtalo de nuevo.";

/** By the `code` of the Supabase error; anything else gets the generic message. */
const ERRORS: Record<string, string> = {
  invalid_credentials: "Correo o contraseña incorrectos.",
  email_not_confirmed: "Todavía no has confirmado tu correo.",
  weak_password: `La contraseña necesita al menos ${PASSWORD_MIN} caracteres.`,
  email_address_invalid: "Ese correo no es válido.",
  user_already_exists: "Ese correo ya está registrado. Inicia sesión.",
  over_email_send_rate_limit:
    "Se han enviado demasiados correos. Espera un momento.",
};

const errorMessage = (code: string | undefined) =>
  ERRORS[code ?? ""] ?? GENERIC_ERROR;

export function AuthForm({
  initialTab,
  initialError,
}: {
  initialTab: Tab;
  /** Set when a link or a provider sent the player back here */
  initialError: string | null;
}) {
  const router = useRouter();
  const { status } = useSession();
  const [tab, setTab] = useState(initialTab);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState<string | null>(null);
  /** The address that can ask for its confirmation email again */
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);

  const clearMessages = () => {
    setError(null);
    setNotice(null);
    setUnconfirmed(null);
  };

  // Routes are hidden instead of unmounted, so the state is reset on the way out
  useLayoutEffect(() => {
    return () => {
      setTab(initialTab);
      setUsername("");
      setEmail("");
      setPassword("");
      setPending(false);
      setError(initialError);
      setNotice(null);
      setUnconfirmed(null);
    };
  }, [initialTab, initialError]);

  // Someone with a session has nothing to do here
  useEffect(() => {
    if (status === "ready") router.replace("/games");
    if (status === "needs-username") router.replace("/auth/username");
  }, [status, router]);

  const signIn = async () => {
    const { error } = await createClient().auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    // Without an error the session changes, and the effect above leaves the page
    if (!error) return;
    setError(errorMessage(error.code));
    if (error.code === "email_not_confirmed") setUnconfirmed(email.trim());
    setPending(false);
  };

  const signUp = async () => {
    const supabase = createClient();
    const taken = await supabase
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (taken.error || taken.data) {
      setError(taken.data ? "Ese usuario ya está ocupado." : GENERIC_ERROR);
      setPending(false);
      return;
    }

    // The profile is created by /auth/confirm with this username
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { username } },
    });
    setPending(false);
    if (error) {
      setError(errorMessage(error.code));
      return;
    }
    // With confirmation on, a confirmed address is not an error for Supabase:
    // it answers with a user without identities and sends no email
    if (data.user?.identities?.length === 0) {
      setError(ERRORS.user_already_exists);
      return;
    }
    setPassword("");
    setNotice("Revisa tu correo para confirmar la cuenta.");
  };

  const resend = async (address: string) => {
    setPending(true);
    const { error } = await createClient().auth.resend({
      type: "signup",
      email: address,
    });
    setPending(false);
    clearMessages();
    if (error) {
      setError(errorMessage(error.code));
      setUnconfirmed(address);
      return;
    }
    setNotice("Te hemos enviado otro correo de confirmación.");
  };

  const signInWith = async (provider: "google" | "github") => {
    clearMessages();
    // Leaves the site; the provider comes back through /auth/callback
    const { error } = await createClient().auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setError(errorMessage(error.code));
  };

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearMessages();

    if (tab === "sign-up" && !isUsername(username)) {
      setError(`Usuario no válido. ${USERNAME_RULE}`);
      return;
    }
    if (!email.trim() || !password) {
      setError("Escribe tu correo y tu contraseña.");
      return;
    }
    if (tab === "sign-up" && password.length < PASSWORD_MIN) {
      setError(ERRORS.weak_password);
      return;
    }

    setPending(true);
    const submit = tab === "sign-in" ? signIn : signUp;
    submit().catch(() => {
      setError(GENERIC_ERROR);
      setPending(false);
    });
  };

  // Nothing to show while leaving, if the page got here without the proxy
  if (status === "ready" || status === "needs-username") return null;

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
              onClick={() => {
                setTab(id);
                clearMessages();
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit}>
          {tab === "sign-up" && (
            <div className="field slide-in">
              <label htmlFor="auth-username">Usuario</label>
              <input
                id="auth-username"
                autoComplete="username"
                maxLength={USERNAME_MAX}
                value={username}
                onChange={(event) =>
                  setUsername(event.target.value.toUpperCase())
                }
                placeholder="PX_KAI"
              />
            </div>
          )}
          <div className="field">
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

          <button
            type="submit"
            className="btn lg mt-2 w-full"
            disabled={pending}
          >
            {tab === "sign-in" ? "ENTRAR AL VAULT" : "CREAR Y JUGAR"}
          </button>
        </form>

        <div
          role="alert"
          className="mt-3 font-mono text-[12px] tracking-[0.08em] text-magenta empty:hidden"
        >
          {error}
        </div>
        <div
          role="status"
          className="neon-cyan mt-3 font-mono text-[12px] tracking-[0.08em] empty:hidden"
        >
          {notice}
        </div>
        {unconfirmed !== null && (
          <button
            type="button"
            className="btn ghost mt-2.5 w-full"
            disabled={pending}
            onClick={() => resend(unconfirmed)}
          >
            REENVIAR CORREO
          </button>
        )}

        <Link href="/games" className="btn ghost mt-2.5 w-full text-center">
          JUGAR COMO INVITADO
        </Link>

        <div className="auth-divider">O CONTINÚA CON</div>
        <div className="social">
          <button
            type="button"
            className="btn ghost"
            onClick={() => signInWith("google")}
          >
            ◆ GOOGLE
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => signInWith("github")}
          >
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
