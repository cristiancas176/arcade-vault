"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** Closes only with its own buttons. Saving is a visual confirmation: nothing is stored. */
export function GameOverModal({
  defaultName,
  score,
  onRestart,
}: {
  defaultName: string;
  score: number;
  onRestart: () => void;
}) {
  const [name, setName] = useState(defaultName);
  const [saved, setSaved] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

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
        {saved ? (
          <div className="toast-saved" role="status">
            ▸ PUNTUACIÓN GUARDADA_
          </div>
        ) : (
          // Unlike the template, it wraps on mobile: otherwise the save button is cut off
          <form
            className="input-row max-[500px]:flex-wrap"
            onSubmit={(event) => {
              event.preventDefault();
              setSaved(true);
            }}
          >
            <input
              value={name}
              onChange={(event) =>
                setName(event.target.value.toUpperCase().slice(0, 10))
              }
              placeholder="TUS INICIALES"
              aria-label="Tus iniciales"
              autoComplete="off"
            />
            <button type="submit" className="btn yellow max-[500px]:grow">
              GUARDAR PUNTUACIÓN
            </button>
          </form>
        )}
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
