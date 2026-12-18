"use server";

import { Resend } from "resend";

export type ContactState =
  | { status: "idle" }
  | { status: "sent"; name: string } // trimmed name, for the terminal
  | { status: "error"; message: string }; // text ready to display

const FROM = "Arcade Vault <onboarding@resend.dev>";
const MAX_NAME = 60;
const MAX_EMAIL = 254;
const MAX_MESSAGE = 2000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INVALID_FIELDS = "[ERROR] REVISA LOS CAMPOS E INTÉNTALO DE NUEVO.";
const SEND_FAILED = "[ERROR] NO SE PUDO ENVIAR. INTÉNTALO DE NUEVO.";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** Sends the about page contact form to CONTACT_TO_EMAIL through Resend. */
export async function sendContactMessage(
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const name = field(formData, "name");
  const email = field(formData, "email");
  const message = field(formData, "message");

  // Honeypot: report success so a bot does not learn it was caught
  if (field(formData, "website")) return { status: "sent", name };

  if (
    !name ||
    !email ||
    !message ||
    name.length > MAX_NAME ||
    email.length > MAX_EMAIL ||
    message.length > MAX_MESSAGE ||
    !EMAIL_PATTERN.test(email)
  ) {
    return { status: "error", message: INVALID_FIELDS };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !to) {
    const missing = [!apiKey && "RESEND_API_KEY", !to && "CONTACT_TO_EMAIL"].filter(Boolean);
    console.error(`Contact form: missing environment variable(s) ${missing.join(", ")}`);
    return { status: "error", message: SEND_FAILED };
  }

  try {
    const { error } = await new Resend(apiKey).emails.send({
      from: FROM,
      to,
      replyTo: email,
      subject: `[Arcade Vault] Mensaje de ${name}`,
      text: `Nombre: ${name}\nCorreo: ${email}\nMensaje:\n${message}`,
    });
    if (error) {
      console.error("Contact form: Resend rejected the email", error);
      return { status: "error", message: SEND_FAILED };
    }
  } catch (error) {
    console.error("Contact form: could not reach Resend", error);
    return { status: "error", message: SEND_FAILED };
  }

  return { status: "sent", name };
}
