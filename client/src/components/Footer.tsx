export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <svg className="nav-mark" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="8" y="8" width="8" height="8" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <line x1="4" y1="4" x2="8" y2="8" stroke="currentColor" strokeWidth="1.5" />
            <line x1="20" y1="4" x2="16" y2="8" stroke="currentColor" strokeWidth="1.5" />
            <line x1="4" y1="20" x2="8" y2="16" stroke="currentColor" strokeWidth="1.5" />
            <line x1="20" y1="20" x2="16" y2="16" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <div>
            <b>Jay Shree Ganesha</b>
            <p>Twelve worlds, sculpted in 3D and 4D</p>
          </div>
        </div>
        <nav className="footer-links" aria-label="Footer">
          <a href="#film">Film</a>
          <a href="#sides">Sides</a>
          <a href="#journey">Journey</a>
          <a href="#gallery">Gallery</a>
          <a href="#about">About</a>
          <a href="/url-shortener.html">Shortener</a>
          <a href="/ads.html">Ad slots</a>
        </nav>
        <p className="footer-note">
          Mandala Engine · React 19 · Vite 8 · Three.js · Bun
        </p>
      </div>
    </footer>
  );
}
