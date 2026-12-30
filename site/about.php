<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle='About: '.SITE_NAME;
$pageDesc='Powered by Jay Shree Ganesha: a free URL shortener wrapped in a 3D darshan gallery of twelve sacred Ganesha forms.';
include __DIR__.'/includes/header.php';
?>
<section class="pagehead"><div class="wrap">
  <p class="kicker">About</p>
  <h1>Powered by<br><span class="gold">Jay Shree Ganesha</span></h1>
  <div class="aboutgrid">
    <figure class="glass card3d" style="overflow:hidden;margin:0">
      <img src="assets/img/ganesh-01-full.webp" srcset="assets/img/ganesh-01-card.webp 800w, assets/img/ganesh-01-full.webp 1600w" sizes="(max-width:760px) 100vw, 50vw" width="1600" height="900" alt="Lord Ganesha, first form" loading="lazy" decoding="async">
      <figcaption class="cap" style="padding:14px 16px;font-weight:700">Form 1 · Shri Ganesh, Pratham Pujya</figcaption>
    </figure>
    <div>
      <blockquote class="quote-card">
        <p><strong>“Vakratunda Mahakaya, Suryakoti Samaprabha — Nirvighnam Kuru Me Deva, Sarva Karyeshu Sarvada.”</strong></p>
        <cite>“O Lord, remover of obstacles, bless every work I undertake.”</cite>
      </blockquote>
      <p class="muted">Ganesha is the remover of obstacles and the lord of beginnings. This site pairs a free URL shortener with a gallery of twelve Ganesha forms in 3D, because a short link deserves a blessing.</p>
      <p class="muted">Built in plain PHP + SQLite so it runs anywhere, including free InfinityFree hosting. No framework, no build step. Upload <code>htdocs</code> and it works.</p>
      <h2 class="subhead">What you can do</h2>
      <ul class="checklist">
        <li>Shorten a link, with an optional custom alias</li>
        <li>Drag and rotate all 12 Ganesha forms in 3D</li>
        <li>Download the GLB models for your own projects</li>
        <li>Advertise in ad slots. See the <a href="ads.php">Ads page</a></li>
        <li>Manage links, clicks and ad slots in <a href="admin/">Admin</a></li>
      </ul>
      <p class="btn-row"><a class="btn" href="shorten.php">Try the shortener →</a> <a class="btn ghost" href="gallery.php">Enter 3D Darshan →</a></p>
    </div>
  </div>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>
