"use client";

import { useLayoutEffect, useState } from "react";
import { ContactForm } from "@/components/contact-form";
import { Reveal } from "@/components/reveal";

export function AboutContact() {
  // Changing the key remounts the form: empty fields and the action state back to idle
  const [formKey, setFormKey] = useState(0);
  const resetForm = () => setFormKey((key) => key + 1);

  // Leaving /about hides the route instead of unmounting it; start over when coming back.
  // Reveal sits outside the key, so the block stays revealed.
  useLayoutEffect(() => {
    return () => setFormKey((key) => key + 1);
  }, []);

  return (
    <Reveal className="about-contact">
      <div className="contact-grid">
        <div className="contact-intro">
          <div className="kicker pixel neon-cyan">▸ CONTACTO</div>
          <h2 className="contact-title">CONTÁCTANOS</h2>
          <p className="contact-sub">
            ¿Tienes alguna sugerencia, quieres proponer un juego, o simplemente quieres saludar?
            Escríbenos.
          </p>
          <div className="contact-tips">
            <div className="tip">
              <span className="tip-led" />
              RESPUESTA EN 24-48H
            </div>
            <div className="tip">
              <span className="tip-led y" />
              SUGERENCIAS BIENVENIDAS
            </div>
            <div className="tip">
              <span className="tip-led m" />
              SIN SPAM, JAMÁS
            </div>
          </div>
        </div>

        <ContactForm key={formKey} onReset={resetForm} />
      </div>
    </Reveal>
  );
}
