import { useEffect, useRef, useState } from "react";

interface Options {
  /** Keep reporting visibility changes after the first intersection. */
  repeated?: boolean;
  rootMargin?: string;
  threshold?: number;
}

/**
 * Reports whether the returned ref is currently intersecting the viewport.
 * Falls back to `true` when IntersectionObserver is unavailable.
 */
export function useInView<T extends Element>(
  { repeated = true, rootMargin = "0px", threshold = 0.15 }: Options = {}
) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(
    typeof IntersectionObserver === "undefined"
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setInView(entry.isIntersecting);
        if (!repeated && entry.isIntersecting) io.disconnect();
      },
      { rootMargin, threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [repeated, rootMargin, threshold]);

  return [ref, inView] as const;
}
