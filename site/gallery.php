<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle='3D Darshan Gallery: '.SITE_NAME;
$pageDesc='All 12 Ganesha forms as interactive 3D models you can drag to rotate, with GLB downloads.';
include __DIR__.'/includes/header.php';
$names=[
 1=>'Shri Ganesh — Pratham Pujya',2=>'Vakratunda — The Curved-Tusk One',3=>'Ekdanta — The One-Toothed',
 4=>'Mahodara — The Big-Bellied',5=>'Gajanan — Lord of Hosts',6=>'Vinayaka — Supreme Leader',
 7=>'Vighnaharta — Remover of Obstacles',8=>'Heramba — Protector of the Weak',9=>'Siddhivinayak — Bestower of Siddhis',
 10=>'Bal Ganesh — The Divine Child',11=>'Tarun Ganesh — The Youthful',12=>'Bhakta Ganesh — The Devotees’ Lord'];
?>
<section class="pagehead"><div class="wrap">
  <p class="kicker">3D Darshan</p>
  <h1>Twelve forms, in 3D</h1>
  <p class="lede">Twelve Ganesha forms, each as a 3D card you can <strong>drag to rotate</strong>, or focus and turn with the arrow keys. Download any GLB below. Works on phones and desktops.</p>
  <div class="gallery-tools">
    <input type="search" id="gSearch" placeholder="Search forms… e.g. Vinayaka" aria-label="Search Ganesha forms">
    <button class="chip" type="button" data-filter="all" aria-pressed="true">All 12</button>
    <button class="chip" type="button" data-filter="1-4" aria-pressed="false">Forms 1–4</button>
    <button class="chip" type="button" data-filter="5-8" aria-pressed="false">Forms 5–8</button>
    <button class="chip" type="button" data-filter="9-12" aria-pressed="false">Forms 9–12</button>
    <span class="small muted" id="gCount" aria-live="polite">12 of 12 shown</span>
  </div>
  <noscript><style>.glbcanvas,.grabhint{display:none!important}</style><p class="err">JavaScript is off — showing static artworks instead of interactive 3D models.</p></noscript>
  <div class="gallery3d" id="galleryGrid">
  <?php for($i=1;$i<=12;$i++): $n=str_pad($i,2,'0',STR_PAD_LEFT); ?>
    <article class="gcard" id="form-<?= $i ?>" data-name="<?= e($names[$i]) ?>" data-num="<?= $i ?>">
      <div class="stage">
        <img class="stage-poster" src="assets/img/ganesh-<?= $n ?>-card.webp" width="800" height="450" alt="<?= e($names[$i]) ?>" loading="lazy" decoding="async">
        <canvas class="glbcanvas" data-src="assets/models/ganesh-<?= $n ?>.glb" data-fallback="assets/img/ganesh-<?= $n ?>-card.webp" width="360" height="240" tabindex="0" role="img" aria-label="<?= e($names[$i]) ?> 3D model. Drag or use arrow keys to rotate."></canvas>
        <span class="grabhint">Drag to rotate</span>
      </div>
      <div class="body"><span class="pill">Form <?= $i ?> / 12</span>
      <h2 class="gcard-title"><?= htmlspecialchars($names[$i]) ?></h2>
      <p class="muted small">3D GLB model · Auto-rotating · <a href="assets/models/ganesh-<?= $n ?>.glb" download="ganesh-<?= $n ?>.glb">Download GLB</a></p></div>
    </article>
  <?php endfor; ?>
  </div>
  <p id="gEmpty" class="muted" hidden>No forms match that search.</p>
  <p class="btn-row"><a class="btn" href="shorten.php">Shorten a link with blessings →</a></p>
</div></section>
<script type="module" src="assets/js/glb-viewer.js?v=<?= (int)(@filemtime(__DIR__.'/assets/js/glb-viewer.js') ?: 1) ?>"></script>
<?php include __DIR__.'/includes/footer.php'; ?>
