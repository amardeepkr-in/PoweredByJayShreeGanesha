export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="nav-gem" aria-hidden="true" />
          <div>
            <b>Jay Shree Ganesha</b>
            <p>Every obstacle, already removed.</p>
          </div>
        </div>
        <nav className="footer-links" aria-label="Footer">
          <a href="#film">Film</a>
          <a href="#sides">Sides</a>
          <a href="#journey">Journey</a>
          <a href="#gallery">Gallery</a>
          <a href="#about">About</a>
          <a href="/index.html">Classic site</a>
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
