import { Reveal } from "@/components/reveal";

const PIXELS = Array.from({ length: 24 }, (_, i) => i);

/** Decorative banner between the about hero and the contact block. */
export function AboutDivider() {
  return (
    <Reveal as="div" className="about-divider" aria-hidden>
      <div className="div-bar" />
      <div className="div-pixels">
        {PIXELS.map((i) => (
          <span key={i} style={{ animationDelay: `${i * 80}ms` }} />
        ))}
      </div>
      <div className="div-bar" />
    </Reveal>
  );
}
