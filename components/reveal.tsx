"use client";

import { useEffect, useRef, useState } from "react";

/** Section that fades in the first time it is scrolled into view, and then stays visible. */
export function Reveal({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  // Kept in state, not only in the DOM, so it survives leaving the page and coming back
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (revealed || !ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setRevealed(true);
      },
      { threshold: 0.12 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [revealed]);

  return (
    <section ref={ref} className={`${className} reveal${revealed ? " in" : ""}`}>
      {children}
    </section>
  );
}
