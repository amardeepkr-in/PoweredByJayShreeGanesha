<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle='About — '.SITE_NAME;
include __DIR__.'/includes/header.php';
?>
<section style="padding-top:130px"><div class="wrap">
  <p class="kicker">About</p><h1 style="font-size:clamp(1.9rem,4vw,3rem)">Powered by Jay Shree Ganesha</h1>
  <div class="aboutgrid">
    <div class="glass card3d" style="overflow:hidden"><img src="assets/img/ganesh-01-full.webp" alt="Lord Ganesha"></div>
    <div>
      <p><strong>Vakratunda Mahakaya, Suryakoti Samaprabha — Nirvighnam Kuru Me Deva, Sarva Karyeshu Sarvada.</strong></p>
      <p class="muted">Lord Ganesha — remover of obstacles, lord of beginnings — is invoked first in every auspicious venture. This site carries that blessing into a small, fast, free tool: a URL shortener wrapped in a 3D darshan gallery of twelve sacred forms.</p>
      <p class="muted">Built in plain PHP + SQLite so it runs anywhere, including free InfinityFree hosting. No framework bloat, no build step — upload <code>htdocs</code> and it works.</p>
      <h3>What you can do</h3>
      <ul class="muted"><li>Shorten links instantly with optional custom alias</li><li>View all 12 Ganesha forms as interactive 3D cards</li><li>Advertise in blessed slots (see <a href="ads.php">Ads page</a>)</li><li>Admin panel to manage links, clicks and ad slots</li></ul>
      <p><a class="btn" href="shorten.php">Try the shortener →</a></p>
    </div>
  </div>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>
