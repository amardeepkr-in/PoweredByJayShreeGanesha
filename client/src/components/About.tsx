const FEATURES = [
  {
    tag: "Film",
    title: "Twenty-six cutscenes",
    body: "A prologue, twelve gates in wide and close-up, and an epilogue. Autoplay with a real progress bar, keyboard control and full screen.",
  },
  {
    tag: "Sides",
    title: "A hundred and eight views",
    body: "Eight compass cuts and one full frame for each gate. Compass pad, auto-orbit, full tour, shuffle, swipe and arrow keys.",
  },
  {
    tag: "Journey",
    title: "The spiral down",
    body: "A WebGL helix of twelve floating worlds tied to scroll. Story mode walks the corridor for you. No WebGL? A static fallback takes over.",
  },
  {
    tag: "Ring",
    title: "The 3D ring",
    body: "Twelve cards in a circle. Drag to spin, use arrow keys, or let auto-spin do the work. The front card opens the lightbox.",
  },
  {
    tag: "Lightbox",
    title: "Zoom and pan",
    body: "Wheel or buttons zoom up to 400%, drag to pan, swipe or use arrows to move between gates, and Escape to close.",
  },
  {
    tag: "Craft",
    title: "Built for speed",
    body: "React 19, Vite 8, TypeScript, Three.js and a Bun server. Three.js loads only when the journey section needs it.",
  },
];

const STACK = [
  ["React 19", "UI"],
  ["Vite 8", "Build"],
  ["TypeScript", "Types"],
  ["Three.js", "WebGL"],
  ["Bun", "Server"],
  ["oxlint", "Lint"],
];

export default function About() {
  return (
    <div className="about-wrap">
      <div className="about-intro">
        <p className="about-kicker">The Mandala Engine</p>
        <h3 className="about-title">
          One corridor, twelve worlds, built to be walked.
        </h3>
        <p className="about-body">
          This project began as a single scroll page and grew into a small engine:
          a film player, a side explorer, a WebGL helix and a 3D ring — all
          driven by the same twelve artworks. The Mandala Engine is the
          modernised build. The original vanilla page still lives at the site
          root.
        </p>
        <div className="about-stack" aria-label="Technology stack">
          {STACK.map(([name, role]) => (
            <span key={name} className="stack-pill">
              <b>{name}</b>
              <small>{role}</small>
            </span>
          ))}
        </div>
      </div>

      <div className="about-grid">
        {FEATURES.map((f) => (
          <article key={f.tag} className="about-card">
            <span className="about-tag">{f.tag}</span>
            <h4>{f.title}</h4>
            <p>{f.body}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
