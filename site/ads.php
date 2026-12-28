<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle='Advertise — '.SITE_NAME;
include __DIR__.'/includes/header.php';
$ads = [];
try{ $ads = db()->query("SELECT id,html FROM ads WHERE active=1 ORDER BY sort_order ASC, id ASC")->fetchAll(PDO::FETCH_ASSOC); }catch(Exception $e){}
?>
<section style="padding-top:130px"><div class="wrap">
  <p class="kicker">Advertise</p><h1 style="font-size:clamp(1.9rem,4vw,3rem)">Blessed ad slots</h1>
  <p class="lede">Reach devotees and link-sharers in a clean, fast, mobile-first site. Slots are HTML — paste any ad network code (AdSense, affiliate banner, image link) in Admin → Ads. No rebuild needed.</p>
  <?php if(!$ads): ?>
    <p class="muted">No ads configured yet. Add some in Admin → Ads.</p>
  <?php else: foreach($ads as $a): ?>
    <div class="adslot" style="margin:20px 0"><?= $a['html'] ?></div>
  <?php endforeach; endif; ?>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>
