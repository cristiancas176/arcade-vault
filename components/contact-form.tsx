"use client";

import { useActionState, useState } from "react";
import { sendContactMessage, type ContactState } from "@/lib/contact";

const EMPTY_FORM = { name: "", email: "", message: "" };
const INITIAL_STATE: ContactState = { status: "idle" };

export function ContactForm() {
  const [state, formAction, isPending] = useActionState(sendContactMessage, INITIAL_STATE);
  // Fields are controlled so React 19 does not clear them after the action, and an error keeps them
  const [form, setForm] = useState(EMPTY_FORM);
  const [shake, setShake] = useState(false);
  // Result already dismissed with ENVIAR OTRO MENSAJE
  const [dismissed, setDismissed] = useState<ContactState | null>(null);

  const sentName = state.status === "sent" && state !== dismissed ? state.name : null;

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    // Cancelling the submit event also stops React from running the action
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      event.preventDefault();
      setShake(true);
    }
  };

  return (
    <form
      className={`contact-form${shake ? " shake" : ""}`}
      action={formAction}
      onSubmit={onSubmit}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setShake(false);
      }}
    >
      {sentName === null ? (
        <>
          <div className="field">
            <label htmlFor="contact-name">NOMBRE</label>
            <input
              id="contact-name"
              name="name"
              autoComplete="name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="px_kai"
              disabled={isPending}
            />
          </div>
          <div className="field">
            <label htmlFor="contact-email">CORREO ELECTRÓNICO</label>
            <input
              id="contact-email"
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              placeholder="jugador@vault.gg"
              disabled={isPending}
            />
          </div>
          <div className="field">
            <label htmlFor="contact-message">MENSAJE</label>
            <textarea
              id="contact-message"
              name="message"
              rows={5}
              value={form.message}
              onChange={(event) => setForm({ ...form, message: event.target.value })}
              placeholder="Cuéntanos qué tienes en mente…"
              disabled={isPending}
            />
          </div>
          {/* Honeypot: hidden from people and assistive tech, filled in by naive bots */}
          <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
            <label htmlFor="contact-website">Sitio web</label>
            <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <button className="btn xl press w-full" type="submit" disabled={isPending}>
            {isPending ? "▶  ENVIANDO…" : "▶  ENVIAR MENSAJE"}
          </button>
          <div role="status" className="mt-3 font-mono text-[12px] tracking-[0.08em] text-magenta empty:hidden">
            {!isPending && state.status === "error" ? state.message : null}
          </div>
        </>
      ) : (
        <div className="terminal-success">
          <div className="term-bar">
            <span className="dot r" />
            <span className="dot y" />
            <span className="dot g" />
            <span className="term-title">VAULT-OS // TERMINAL</span>
          </div>
          <div className="term-body">
            <div className="line">
              <span className="prompt">vault@arcade:~$</span> ./send_message --to=team
            </div>
            <div className="line dim">[OK] Conectando con servidor…</div>
            <div className="line dim">[OK] Validando contenido…</div>
            <div className="line dim">[OK] Transmitiendo paquete…</div>
            <div className="line success">
              &gt; MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, {sentName.toUpperCase()}.
              <span className="caret">_</span>
            </div>
            <div className="mt-4.5">
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  setDismissed(state);
                  setForm(EMPTY_FORM);
                }}
              >
                ENVIAR OTRO MENSAJE
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
