"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import { useSession } from "@/components/session-provider";
import { createClient } from "@/lib/supabase/client";
import { isUsername, USERNAME_MAX, USERNAME_RULE } from "@/lib/username";

const GENERIC_ERROR = "No se pudo guardar. Inténtalo de nuevo.";

// Postgres code of a broken unique constraint
const UNIQUE_VIOLATION = "23505";

/** For an account that has a session but no profile yet. */
export function UsernameForm() {
  const router = useRouter();
  const { status, signOut } = useSession();
  const [username, setUsername] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    return () => {
      setUsername("");
      setPending(false);
      setError(null);
    };
  }, []);

  useEffect(() => {
    if (status === "guest") router.replace("/auth");
    if (status === "ready") router.replace("/games");
  }, [status, router]);

  const save = async () => {
    const supabase = createClient();
    const { data, error: userError } = await supabase.auth.getUser();
    if (userError || !data.user) {
      setError(GENERIC_ERROR);
      setPending(false);
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .insert({ id: data.user.id, username });

    if (error && error.code !== UNIQUE_VIOLATION) {
      setError(GENERIC_ERROR);
      setPending(false);
      return;
    }
    if (error) {
      // Either the name is taken, or this account already has its profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", data.user.id)
        .maybeSingle();
      if (!profile) {
        setError("Ese usuario ya está ocupado.");
        setPending(false);
        return;
      }
    }
    // A full load, so that the session reads the new profile
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/games");
  };

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!isUsername(username)) {
      setError(`Usuario no válido. ${USERNAME_RULE}`);
      return;
    }
    setPending(true);
    save().catch(() => {
      setError(GENERIC_ERROR);
      setPending(false);
    });
  };

  if (status !== "needs-username") return null;

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark" />
          <h2 className="neon-cyan">ELIGE TU USUARIO</h2>
          <div className="mono mt-1.5 text-[11px] tracking-[0.16em] text-ink-faint">
            ASÍ APARECERÁS EN LAS CLASIFICACIONES
          </div>
        </div>

        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="username">Usuario</label>
            <input
              id="username"
              autoComplete="username"
              maxLength={USERNAME_MAX}
              value={username}
              onChange={(event) =>
                setUsername(event.target.value.toUpperCase())
              }
              placeholder="PX_KAI"
            />
          </div>
          <button
            type="submit"
            className="btn lg mt-2 w-full"
            disabled={pending}
          >
            GUARDAR USUARIO
          </button>
        </form>

        <div
          role="alert"
          className="mt-3 font-mono text-[12px] tracking-[0.08em] text-magenta empty:hidden"
        >
          {error}
        </div>

        <button
          type="button"
          className="btn ghost mt-2.5 w-full"
          onClick={signOut}
        >
          CERRAR SESIÓN
        </button>
      </div>
    </div>
  );
}
