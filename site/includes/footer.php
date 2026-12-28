</main>
<footer><div class="wrap">
  <p><strong>🙏 Powered by Jay Shree Ganesha</strong> — Vakratunda Mahakaya, Suryakoti Samaprabha.</p>
  <p class="small muted">12 sacred forms in 3D darshan gallery · Free short links · Made with shraddha, hosted on InfinityFree.</p>
  <p class="small"><a href="index.php">Home</a> · <a href="shorten.php">Shorten</a> · <a href="gallery.php">Gallery</a> · <a href="about.php">About</a> · <a href="ads.php">Ads</a></p>
  <p class="small muted">© <?= date('Y') ?> <?= e(SITE_NAME) ?></p>
</div></footer>
<?php $vJs = @filemtime(__DIR__.'/../assets/js/app.js') ?: 1; ?>
<script src="assets/js/app.js?v=<?= (int)$vJs ?>"></script>
</body></html>
