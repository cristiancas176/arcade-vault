"use client";

import { useEffect } from "react";

/** Shown when a page cannot load its data, mostly the catalog from Supabase. */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">ERROR</h1>
        <div className="sub">
          NO SE PUDO CARGAR LA PANTALLA <span className="blink">_</span>
        </div>
        <button type="button" className="btn lg mt-10" onClick={() => retry()}>
          REINTENTAR
        </button>
      </section>
    </div>
  );
}
