<?php
require_once __DIR__.'/../config.php';
require_once __DIR__.'/../includes/db.php';
maybe_force_https();
ensure_session();
if(empty($_SESSION['admin'])){
  header('Location: index.php'); exit;
}
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Cache-Control: no-store');
$pdo = db();

// Clicks per day (last 30 days)
$daily = [];
try{
  $daily = $pdo->query("SELECT substr(created_at,1,10) AS day, COUNT(*) AS n FROM clicks_log GROUP BY day ORDER BY day DESC LIMIT 30")->fetchAll(PDO::FETCH_ASSOC);
} catch(Exception $e){}

// Top links by click count
$topLinks = [];
try{
  $topLinks = $pdo->query("SELECT code, clicks, long_url FROM links ORDER BY clicks DESC, id DESC LIMIT 10")->fetchAll(PDO::FETCH_ASSOC);
} catch(Exception $e){}

// Top referrers
$topRefs = [];
try{
  $topRefs = $pdo->query("SELECT referer, COUNT(*) AS n FROM clicks_log WHERE referer IS NOT NULL AND referer <> '' GROUP BY referer ORDER BY n DESC LIMIT 10")->fetchAll(PDO::FETCH_ASSOC);
} catch(Exception $e){}

$tok = '';
?>
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Analytics — <?= e(SITE_NAME) ?></title><link rel="stylesheet" href="../assets/css/style.css?v=<?= (int)(@filemtime(__DIR__.'/../assets/css/style.css') ?: 1) ?>"></head><body>
<div class="adminwrap">
  <h1 style="font-size:2rem">Click Analytics <span class="gold">🪔</span></h1>
  <div class="adminnav">
    <button class="hamburger" type="button" aria-label="Toggle admin menu" aria-expanded="false" onclick="var n=document.querySelector('.adminnav-links');n.classList.toggle('open');this.setAttribute('aria-expanded',n.classList.contains('open')?'true':'false');">☰</button>
    <div class="adminnav-links" onclick="if(event.target.tagName==='A'){var n=document.querySelector('.adminnav-links');n.classList.remove('open');var h=document.querySelector('.adminnav .hamburger');if(h)h.setAttribute('aria-expanded','false');}">
      <a href="index.php">← Admin</a>
      <a href="../index.php">Site</a>
    </div>
  </div>
  <p class="small muted">Read-only. Data from clicks_log.</p>

  <h2 style="margin-top:24px">Clicks per day (last 30 days)</h2>
  <div class="tablewrap"><table><thead><tr><th>Day (UTC)</th><th>Clicks</th></tr></thead><tbody>
  <?php if(!$daily): ?><tr><td colspan="2" class="muted">No clicks yet.</td></tr><?php endif; ?>
  <?php foreach($daily as $r): ?>
    <tr><td><?= e($r['day']) ?></td><td><?= (int)$r['n'] ?></td></tr>
  <?php endforeach; ?>
  </tbody></table></div>

  <h2 style="margin-top:24px">Top links</h2>
  <div class="tablewrap"><table><thead><tr><th>Code</th><th>Clicks</th><th>Destination</th></tr></thead><tbody>
  <?php if(!$topLinks): ?><tr><td colspan="3" class="muted">No links yet.</td></tr><?php endif; ?>
  <?php foreach($topLinks as $r): ?>
    <tr><td><a href="../go.php?c=<?= urlencode($r['code']) ?>" target="_blank" rel="noopener">/<?= e($r['code']) ?></a></td><td><?= (int)$r['clicks'] ?></td><td class="small"><?= e(truncate_str($r['long_url'], 90)) ?></td></tr>
  <?php endforeach; ?>
  </tbody></table></div>

  <h2 style="margin-top:24px">Top referrers</h2>
  <div class="tablewrap"><table><thead><tr><th>Referer</th><th>Clicks</th></tr></thead><tbody>
  <?php if(!$topRefs): ?><tr><td colspan="2" class="muted">No referrers logged.</td></tr><?php endif; ?>
  <?php foreach($topRefs as $r): ?>
    <tr><td class="small"><?= e(truncate_str($r['referer'], 120)) ?></td><td><?= (int)$r['n'] ?></td></tr>
  <?php endforeach; ?>
  </tbody></table></div>
</div></body></html>
