import { useCallback, useEffect, useState } from "react";

const LINKS = [
  { href: "#film", label: "Film" },
  { href: "#sides", label: "Sides" },
  { href: "#journey", label: "Journey" },
  { href: "#gallery", label: "Gallery" },
  { href: "#about", label: "About" },
];

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("film");

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        setScrolled(window.scrollY > 24);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sections = LINKS.map((l) => document.querySelector(l.href)).filter(
      (el): el is Element => el !== null
    );
    if (sections.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(entry.target.id);
          }
        }
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = useCallback(() => setOpen(false), []);

  return (
    <header className={`nav${scrolled ? " scrolled" : ""}${open ? " open" : ""}`}>
      <a href="#top" className="nav-brand" onClick={close}>
        <svg className="nav-mark" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <rect x="8" y="8" width="8" height="8" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <line x1="4" y1="4" x2="8" y2="8" stroke="currentColor" strokeWidth="1.5" />
          <line x1="20" y1="4" x2="16" y2="8" stroke="currentColor" strokeWidth="1.5" />
          <line x1="4" y1="20" x2="8" y2="16" stroke="currentColor" strokeWidth="1.5" />
          <line x1="20" y1="20" x2="16" y2="16" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <span className="nav-brand-text">
          <b>Jay Shree Ganesha</b>
          <small>Mandala Engine</small>
        </span>
      </a>

      <button
        type="button"
        className="nav-burger"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="nav-menu"
        onClick={() => setOpen((v) => !v)}
      >
        <span />
        <span />
        <span />
      </button>

      <nav id="nav-menu" className="nav-links" aria-label="Sections">
        {LINKS.map((l) => (
          <a
            key={l.href}
            href={l.href}
            className={active === l.href.slice(1) ? "active" : undefined}
            onClick={close}
          >
            {l.label}
          </a>
        ))}
        <span className="nav-sep" aria-hidden="true" />
        <a href="/url-shortener.html" className="nav-ext" onClick={close}>
          Shortener
        </a>
        <a href="/ads.html" className="nav-ext" onClick={close}>
          Ad slots
        </a>
      </nav>
    </header>
  );
}
