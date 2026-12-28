<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle = 'Free URL Shortener & 3D Ganesha Darshan — '.SITE_NAME;
$pageDesc = 'Free URL shortener with optional custom alias, click analytics and a 3D darshan gallery of 12 sacred Ganesha forms. No sign-up. Fast, free, blessed.';
$jsonLd = [
  '@context' => 'https://schema.org',
  '@type' => 'Organization',
  'name' => SITE_NAME,
  'url' => 'https://pbjsg.freedev.app/',
  'logo' => 'https://pbjsg.freedev.app/assets/img/ganesh-01-card.webp',
  'description' => 'Free URL shortener wrapped in a 3D darshan gallery of twelve sacred Ganesha forms.',
];
include __DIR__.'/includes/header.php';
$linkCount = 0; $clickCount = 0;
try{ $r = db()->query("SELECT COUNT(*) AS n, COALESCE(SUM(clicks),0) AS c FROM links")->fetch(PDO::FETCH_ASSOC); if($r){ $linkCount = $r['n']; $clickCount = $r['c']; } }catch(Exception $e){}
?>
<section class="hero">
  <div class="hero-bg"><img src="assets/img/ganesh-01-full.webp" srcset="assets/img/ganesh-01-card.webp 800w, assets/img/ganesh-01-full.webp 1600w" sizes="100vw" width="1600" height="900" alt="Lord Ganesha blessing artwork" fetchpriority="high" decoding="async"></div>
  <canvas id="webgl" aria-hidden="true"></canvas>
  <div class="wrap">
    <p class="kicker">🪔 Vakratunda Mahakaya · Suryakoti Samaprabha</p>
    <h1>Shrink the link.<br><span class="gold">Keep the blessing.</span></h1>
    <p class="lede">Free URL shortener powered by Jay Shree Ganesha — paste a long link, get a short one instantly. No sign-up. Twelve sacred forms in a living 3D darshan gallery below.</p>

    <div class="glass shortbox card3d">
      <form id="shortenForm" method="post" action="result.php">
        <label for="longUrl">Paste your long URL</label>
        <div class="inputrow">
          <input type="url" id="longUrl" name="url" required placeholder="https://example.com/very-long-link…" autocomplete="off">
          <label class="skip" for="alias">Custom alias (optional)</label><input type="text" id="alias" name="alias" placeholder="Custom alias (optional)" maxlength="30" style="max-width:210px">
          <button class="btn" type="submit">Shorten ✂️</button>
        </div>
        <p class="small muted">Free forever · No account needed · Optional custom alias like <code>/ganesh-blessing</code></p>
      </form>
      <div id="shortResult" aria-live="polite"></div>
      <noscript><p class="small muted">JavaScript is off — submit works too, the result appears on the next page.</p></noscript>
    </div>

    <div class="stats">
      <div class="stat"><b><?= number_format((int)$linkCount) ?></b><span>links shortened</span></div>
      <div class="stat"><b><?= number_format((int)$clickCount) ?></b><span>total clicks</span></div>
      <div class="stat"><b>12</b><span>3D darshan forms</span></div>
      <div class="stat"><b>Free</b><span>no sign-up</span></div>
    </div>
    <p style="margin-top:22px"><a class="btn ghost" href="gallery.php">Enter 3D Darshan →</a> <a class="btn ghost" href="shorten.php">Full shortener page</a></p>
  </div>
</section>

<section><div class="wrap">
  <p class="kicker">How it works</p><h2>Three steps, one blessing</h2>
  <div class="grid">
    <div class="glass tilt" style="padding:22px"><h3>1 · Paste</h3><p class="muted">Drop any long URL — product page, video, document, anything.</p></div>
    <div class="glass tilt" style="padding:22px"><h3>2 · Shorten</h3><p class="muted">Pick a custom alias or take an auto code. Instant short link.</p></div>
    <div class="glass tilt" style="padding:22px"><h3>3 · Share</h3><p class="muted">Copy and share anywhere. Every click is counted in Admin.</p></div>
  </div>
</div></section>

<section><div class="wrap">
  <p class="kicker">3D Darshan</p><h2>Twelve forms, alive in 3D</h2>
  <p class="muted">Hover to tilt. Every artwork floats as a 3D card with gold light — open the full gallery for all twelve.</p>
  <div class="grid">
    <?php for($i=2;$i<=7;$i++): ?>
    <a class="glass tile tilt" href="gallery.php#form-<?= $i ?>" style="text-decoration:none;color:inherit">
      <img src="assets/img/ganesh-<?= str_pad($i,2,'0',STR_PAD_LEFT) ?>-card.webp" alt="Ganesha form <?= $i ?>" loading="lazy">
      <div class="cap">Form <?= $i ?> · Darshan →</div>
    </a>
    <?php endfor; ?>
  </div>
  <p style="margin-top:20px"><a class="btn" href="gallery.php">View all 12 in 3D →</a></p>
</div></section>

<section><div class="wrap">
</div></section>

<section><div class="wrap">
  <p class="kicker">Why shorten here?</p><h2>Fast, free, blessed</h2>
  <div class="grid">
    <div class="glass tilt" style="padding:22px"><h3>⚡ Instant</h3><p class="muted">Server-side PHP + SQLite. No waiting rooms, no countdown timers.</p></div>
    <div class="glass tilt" style="padding:22px"><h3>🪔 Blessed</h3><p class="muted">Every page carries the Ganesha darshan gallery and gold ambience.</p></div>
    <div class="glass tilt" style="padding:22px"><h3>🔒 Private-ish</h3><p class="muted">Click counts only. Admin panel to manage, expire or delete links.</p></div>
    <div class="glass tilt" style="padding:22px"><h3>🆓 Free</h3><p class="muted">Runs on InfinityFree shared hosting — plain PHP, zero build step.</p></div>
  </div>
</div></section>
<?php $vGl = @filemtime(__DIR__.'/assets/js/webgl.js') ?: 1; ?>
<script type="module" src="assets/js/webgl.js?v=<?= (int)$vGl ?>"></script>
<?php include __DIR__.'/includes/footer.php'; ?>
