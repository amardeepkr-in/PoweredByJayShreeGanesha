<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle = 'Free URL Shortener and 3D Ganesha Darshan: '.SITE_NAME;
$pageDesc = 'Free URL shortener with optional custom alias and click analytics, plus a 3D darshan gallery of 12 sacred Ganesha forms. No sign-up.';
$jsonLd = [
  '@context' => 'https://schema.org',
  '@type' => 'Organization',
  'name' => SITE_NAME,
  'url' => base_url().'/',
  'logo' => base_url().'/assets/img/ganesh-01-card.webp',
  'description' => 'Free URL shortener wrapped in a 3D darshan gallery of twelve sacred Ganesha forms.',
];
include __DIR__.'/includes/header.php';
$linkCount = 0; $clickCount = 0;
try{ $r = db()->query("SELECT COUNT(*) AS n, COALESCE(SUM(clicks),0) AS c FROM links")->fetch(PDO::FETCH_ASSOC); if($r){ $linkCount = $r['n']; $clickCount = $r['c']; } }catch(Exception $e){}
?>
<section class="hero">
  <div class="hero-bg"><img src="assets/img/ganesh-01-full.webp" srcset="assets/img/ganesh-01-card.webp 800w, assets/img/ganesh-01-full.webp 1600w" sizes="100vw" width="1600" height="900" alt="Lord Ganesha blessing artwork" fetchpriority="high" decoding="async"></div>
  <div class="wrap">
    <p class="hero-badge">Vakratunda Mahakaya · Suryakoti Samaprabha</p>
    <h1>Shorten any URL,<br>with a blessing attached.</h1>
    <p class="lede">Paste a long link and get a short one with an optional custom alias and click counts. No account needed. Below: twelve Ganesha forms in 3D.</p>

    <div class="glass shortbox card3d">
      <form id="shortenForm" method="post" action="result.php" data-pretty="<?= pretty_base() ? '1' : '0' ?>">
        <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
        <label for="longUrl">Paste your long URL</label>
        <div class="inputrow">
          <input type="url" id="longUrl" name="url" required placeholder="https://example.com/very-long-link…" autocomplete="off" autocapitalize="off" spellcheck="false">
          <label class="skip" for="alias">Custom alias (optional)</label><input type="text" id="alias" name="alias" class="alias-input" placeholder="Alias… e.g. my-link" maxlength="30" autocomplete="off" autocapitalize="off" spellcheck="false" pattern="[A-Za-z0-9_\-]{3,30}" title="3–30 letters, numbers, - or _">
          <button class="btn" type="submit">Shorten</button>
        </div>
        <div class="preview" id="aliasPreview" aria-live="polite"></div>
        <p class="small muted">Free forever · No account needed · Optional custom alias like <code><?= pretty_base() ? '/ganesh-blessing' : '/go.php?c=ganesh-blessing' ?></code></p>
      </form>
      <div id="shortResult" aria-live="polite"></div>
      <div class="recent" id="recentLinks" hidden></div>
      <noscript><p class="small muted">JavaScript is off. Submit still works, the result appears on the next page.</p></noscript>
    </div>

    <div class="stats">
      <div class="stat"><b><?= number_format((int)$linkCount) ?></b><span>links shortened</span></div>
      <div class="stat"><b><?= number_format((int)$clickCount) ?></b><span>total clicks</span></div>
      <div class="stat"><b>12</b><span>3D darshan forms</span></div>
    </div>
    <p class="btn-row"><a class="btn ghost" href="gallery.php">Enter 3D Darshan →</a> <a class="btn ghost" href="shorten.php">Full shortener page</a></p>
  </div>
</section>

<section><div class="wrap">
  <p class="kicker">How it works</p><h2>Three steps, in order</h2>
  <div class="grid grid-3">
    <div class="glass tilt step"><span class="num">1</span><h3>Paste the long URL</h3><p class="muted">Product page, video, document, anything. The server checks the URL before it saves.</p></div>
    <div class="glass tilt step"><span class="num">2</span><h3>Pick a code</h3><p class="muted">Choose a custom alias or accept an auto-generated code. The preview updates as you type.</p></div>
    <div class="glass tilt step"><span class="num">3</span><h3>Copy and share</h3><p class="muted">Copy the short link, or share it on WhatsApp, X, or Telegram. Every click is counted.</p></div>
  </div>
</div></section>

<section><div class="wrap">
  <p class="kicker">3D Darshan</p><h2>Twelve forms, alive in 3D</h2>
  <p class="muted">Forms 2 to 7, as still artwork. The full gallery renders all twelve as draggable 3D models.</p>
  <div class="grid grid-3">
    <?php for($i=2;$i<=7;$i++): ?>
    <a class="glass tile tilt" href="gallery.php#form-<?= $i ?>">
      <div class="thumb"><img src="assets/img/ganesh-<?= str_pad($i,2,'0',STR_PAD_LEFT) ?>-card.webp" width="800" height="450" alt="Ganesha form <?= $i ?>" decoding="async" fetchpriority="low"></div>
      <div class="cap">Form <?= $i ?> · Darshan →</div>
    </a>
    <?php endfor; ?>
  </div>
  <p style="margin-top:20px"><a class="btn" href="gallery.php">View all 12 in 3D →</a></p>
</div></section>

<section><div class="wrap">
  <p class="kicker">Why shorten here?</p><h2>What the shortener actually does</h2>
  <div class="grid">
    <div class="glass tilt feature"><h3>No waiting rooms</h3><p class="muted">No countdown timers, no forced ad view before the link appears.</p></div>
    <div class="glass tilt feature"><h3>Click counts</h3><p class="muted">Every redirect is counted. Numbers only, no tracking of visitors.</p></div>
    <div class="glass tilt feature"><h3>Admin-managed</h3><p class="muted">Password-protected panel to expire, delete, or restore links.</p></div>
    <div class="glass tilt feature"><h3>Plain PHP, no build</h3><p class="muted">Runs on InfinityFree shared hosting. Upload htdocs and it works.</p></div>
  </div>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>
