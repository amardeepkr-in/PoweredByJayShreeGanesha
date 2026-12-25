import { useEffect, useState } from "react";

interface PreloaderProps {
  onDone?: () => void;
}

/** Brief opening veil. Lifts once the window has loaded or after 1.2s, whichever is first. */
export default function Preloader({ onDone }: PreloaderProps) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const timers = new Set<number>();
    let cleanup = () => {};
    const lift = () => {
      setLeaving(true);
      timers.add(window.setTimeout(() => onDone?.(), 520));
    };

    const maxWait = window.setTimeout(lift, 1200);
    if (document.readyState === "complete") {
      window.clearTimeout(maxWait);
      lift();
    } else {
      const onLoad = () => {
        window.clearTimeout(maxWait);
        lift();
      };
      window.addEventListener("load", onLoad, { once: true });
      const prevCleanup = cleanup;
      cleanup = () => {
        window.removeEventListener("load", onLoad);
        prevCleanup();
      };
    }

    return () => {
      cleanup();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [onDone]);

  return (
    <div className={`preloader${leaving ? " leaving" : ""}`} aria-hidden={leaving}>
      <div className="preloader-mark">
        <svg viewBox="0 0 120 120" className="preloader-mandala" role="presentation">
          <circle cx="60" cy="60" r="52" className="pm-ring" />
          <circle cx="60" cy="60" r="36" className="pm-ring pm-ring-2" />
          <circle cx="60" cy="60" r="10" className="pm-core" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <line
                key={i}
                x1={60 + Math.cos(a) * 12}
                y1={60 + Math.sin(a) * 12}
                x2={60 + Math.cos(a) * 52}
                y2={60 + Math.sin(a) * 52}
                className="pm-spoke"
              />
            );
          })}
        </svg>
        <p className="preloader-word">Jay Shree Ganesha</p>
      </div>
    </div>
  );
}
