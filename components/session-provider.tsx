"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type SessionUser = { id: string; name: string };

export type Session = {
  /** needs-username: signed in, but without a row in profiles yet */
  status: "loading" | "guest" | "needs-username" | "ready";
  /** Only with status "ready" */
  user: SessionUser | null;
  signOut: () => void;
};

type SessionState = Pick<Session, "status" | "user">;

const LOADING: SessionState = { status: "loading", user: null };
const GUEST: SessionState = { status: "guest", user: null };

const SessionContext = createContext<Session | null>(null);

function signOut() {
  // Only this browser: other devices keep their session
  createClient().auth.signOut({ scope: "local" });
}

/** The Supabase session of this browser, with the username of its profile. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>(LOADING);

  useEffect(() => {
    const supabase = createClient();
    // undefined = nothing loaded yet, null = guest
    let currentId: string | null | undefined;
    let active = true;

    const loadProfile = async (id: string) => {
      const { data, error } = await supabase
        .from("profiles")
        .select("username")
        .eq("id", id)
        .maybeSingle();
      if (!active || currentId !== id) return;

      if (error) {
        console.error("Session: could not read the profile", error);
        currentId = undefined; // the next auth event tries again
        setState(GUEST);
        return;
      }
      setState(
        data
          ? { status: "ready", user: { id, name: data.username } }
          : { status: "needs-username", user: null },
      );
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id ?? null;
      // Token refreshes and tab focus repeat the event for the same account
      if (id === currentId) return;
      currentId = id;
      if (id === null) {
        setState(GUEST);
        return;
      }
      setState(LOADING);
      // Outside the callback: Supabase calls made inside it can deadlock
      setTimeout(() => loadProfile(id), 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const session = useMemo<Session>(() => ({ ...state, signOut }), [state]);

  return <SessionContext value={session}>{children}</SessionContext>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useSession must be used inside <SessionProvider>");
  }
  return session;
}
