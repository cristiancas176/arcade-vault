"use client";

import { createContext, useContext, useMemo, useState } from "react";

export type SessionUser = { name: string };

export type Session = {
  /** null = guest */
  user: SessionUser | null;
  signIn: (name: string) => void;
  signOut: () => void;
};

const SessionContext = createContext<Session | null>(null);

/** Simulated session: any name is accepted, and it is lost on reload. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);

  const session = useMemo<Session>(
    () => ({
      user,
      signIn: (name) => {
        // Trimmed again after the cut: the database rejects edge spaces
        const clean = name.trim().toUpperCase().slice(0, 10).trim();
        setUser({ name: clean || "PLAYER1" });
      },
      signOut: () => setUser(null),
    }),
    [user],
  );

  return <SessionContext value={session}>{children}</SessionContext>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useSession must be used inside <SessionProvider>");
  }
  return session;
}
