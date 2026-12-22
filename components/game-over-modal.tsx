"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { saveScore } from "@/lib/save-score";

type SaveStatus = "idle" | "saving" | "saved" | "error";

/** Closes only with its own buttons. */
export function GameOverModal({
  gameId,
  canSave,
  userName,
  score,
  onRestart,
}: {
  gameId: string;
  /** false for the mock-ups and for a score of 0: there is nothing to save */
  canSave: boolean;
  /** undefined = guest */
  userName: string | undefined;
  score: number;
  onRestart: () => void;
}) {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const dialogRef = useRef<HTMLDivElement>(null);

  const save = async (name: string) => {
    setStatus("saving");
    try {
      const { ok } = await saveScore({ gameId, name, score });
      setStatus(ok ? "saved" : "error");
    } catch {
      // The request never reached the server, for example without connection
      setStatus("error");
    }
  };

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  return (
    <div className="modal-bd">
      <div
        ref={dialogRef}
        className="modal outline-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-over-title"
        tabIndex={-1}
      >
        <h2 id="game-over-title">FIN DEL JUEGO</h2>
        <div className="final-label">PUNTUACIÓN FINAL</div>
        <div className="final">{score}</div>
        {canSave &&
          (userName === undefined ? (
            <div className="mt-5.5 mb-3">
              <Link href="/auth" className="btn yellow inline-block">
                INICIA SESIÓN PARA GUARDAR
              </Link>
            </div>
          ) : status === "saved" ? (
            <div className="toast-saved" role="status">
              ▸ PUNTUACIÓN GUARDADA_
            </div>
          ) : (
            <>
              {status === "error" && (
                <div
                  className="pixel mt-4 text-[11px] text-magenta"
                  role="alert"
                >
                  NO SE PUDO GUARDAR
                </div>
              )}
              {/* Unlike the template, it wraps on mobile: otherwise the save button is cut off */}
              <form
                className="input-row max-[500px]:flex-wrap"
                onSubmit={(event) => {
                  event.preventDefault();
                  save(userName);
                }}
              >
                <input value={userName} readOnly aria-label="Tu nombre" />
                <button
                  type="submit"
                  className="btn yellow max-[500px]:grow"
                  disabled={status === "saving"}
                >
                  GUARDAR PUNTUACIÓN
                </button>
              </form>
            </>
          ))}
        <div className="actions">
          <button type="button" className="btn" onClick={onRestart}>
            JUGAR DE NUEVO
          </button>
          <Link href="/games" className="btn magenta text-center">
            VOLVER AL VAULT
          </Link>
        </div>
      </div>
    </div>
  );
}
