"use client";
import { useEffect, useState } from "react";

/** The big score, counting up from zero. */
export function Total({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, now - start) / 1400);
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => { cancelAnimationFrame(frame); setShown(value); };
  }, [value]);
  return <p className="number"><span aria-hidden="true">{shown}</span><span className="sr">{value}</span></p>;
}
