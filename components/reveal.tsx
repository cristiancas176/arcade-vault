"use client";

import { useEffect, useRef, useState } from "react";

/** Section that fades in the first time it is scrolled into view, and then stays visible. */
export function Reveal({
  as: Tag = "section",
  className,
  "aria-hidden": ariaHidden,
  children,
}: {
  as?: "section" | "div";
  className: string;
  "aria-hidden"?: boolean;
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
    <Tag
      // The observer only needs an HTMLElement; the cast lets one ref serve both tags
      ref={ref as React.Ref<HTMLDivElement>}
      className={`${className} reveal${revealed ? " in" : ""}`}
      aria-hidden={ariaHidden}
    >
      {children}
    </Tag>
  );
}
