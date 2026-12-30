<?php if(basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)){ http_response_code(403); exit; } ?>
</main>
<footer>
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <p class="footer-brand"><span class="brand-dot" aria-hidden="true"></span>Powered by <strong>Jay Shree Ganesha</strong></p>
        <p class="small muted">Vakratunda Mahakaya, Suryakoti Samaprabha.</p>
        <p class="small muted">12 sacred forms in 3D darshan · Free short links · Made with shraddha, hosted on InfinityFree.</p>
      </div>
      <nav class="footer-nav" aria-label="Footer">
        <a href="index.php">Home</a>
        <a href="shorten.php">Shorten</a>
        <a href="gallery.php">Gallery</a>
        <a href="about.php">About</a>
        <a href="ads.php">Ads</a>
        <a href="admin/">Admin</a>
      </nav>
    </div>
    <p class="small muted footer-base">© <?= date('Y') ?> <?= e(SITE_NAME) ?> · <a href="<?= e(base_url()) ?>/sitemap.xml">Sitemap</a></p>
  </div>
</footer>
<?php $vJs = @filemtime(__DIR__.'/../assets/js/app.js') ?: 1; ?>
<script src="assets/js/app.js?v=<?= (int)$vJs ?>"></script>
</body></html>
