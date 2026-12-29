<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle='3D Darshan Gallery — '.SITE_NAME;
$pageDesc='All 12 Ganesha forms as interactive 3D cards with parallax and gold WebGL light.';
include __DIR__.'/includes/header.php';
$names=[
 1=>'Shri Ganesh — Pratham Pujya',2=>'Vakratunda — The Curved-Tusk One',3=>'Ekdanta — The One-Toothed',
 4=>'Mahodara — The Big-Bellied',5=>'Gajanan — Lord of Hosts',6=>'Vinayaka — Supreme Leader',
 7=>'Vighnaharta — Remover of Obstacles',8=>'Heramba — Protector of the Weak',9=>'Siddhivinayak — Bestower of Siddhis',
 10=>'Bal Ganesh — The Divine Child',11=>'Tarun Ganesh — The Youthful',12=>'Bhakta Ganesh — The Devotees’ Lord'];
?>
<section style="padding-top:130px"><div class="wrap">
  <p class="kicker">🪔 3D Darshan</p>
  <h1 style="font-size:clamp(1.9rem,4vw,3rem)">Twelve forms, <span class="gold">alive in 3D</span></h1>
  <p class="lede">Each artwork is a floating 3D card — move your pointer to tilt it in space. Gold particles drift behind the hero on Home. All twelve images were converted to optimized WebP (17 MB → 2.1 MB) for fast darshan on any phone.</p>
  <div class="gallery3d">
  <?php for($i=1;$i<=12;$i++): $n=str_pad($i,2,'0',STR_PAD_LEFT); ?>
    <article class="gcard" id="form-<?= $i ?>">
      <canvas class="glbcanvas" data-src="assets/models/ganesh-<?= $n ?>.glb" data-fallback="assets/img/ganesh-<?= $n ?>-card.webp" width="360" height="240" style="width:100%;height:240px;display:block;background:#1a1208" aria-label="<?= e($names[$i]) ?>"></canvas>
      <div class="body"><span class="pill">Form <?= $i ?> / 12</span>
      <h3 style="margin:10px 0 6px"><?= htmlspecialchars($names[$i]) ?></h3>
      <p class="muted small">True 3D GLB model · Auto-rotating · <a href="assets/models/ganesh-<?= $n ?>.glb" target="_blank" rel="noopener">Download GLB ↗</a></p></div>
    </article>
  <?php endfor; ?>
  </div>
  <script type="module" src="assets/js/glb-viewer.js?v=<?= (int)(@filemtime(__DIR__.'/assets/js/glb-viewer.js') ?: 1) ?>"></script>
  <p style="margin-top:28px"><a class="btn" href="shorten.php">Shorten a link with blessings →</a></p>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>
