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
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');
$pdo = db();

// Clicks per day (last 30 days)
$daily = [];
try{
  $daily = $pdo->query("SELECT substr(created_at,1,10) AS day, COUNT(*) AS n FROM clicks_log WHERE created_at >= date('now', '-29 days') GROUP BY day ORDER BY day DESC LIMIT 30")->fetchAll(PDO::FETCH_ASSOC);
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

$totalClicks = 0; foreach($daily as $r) $totalClicks += (int)$r['n'];
$totalLinks = 0; try{ $totalLinks = (int)$pdo->query("SELECT COUNT(*) FROM links")->fetchColumn(); }catch(Exception $e){}
$daysActive = count($daily);
?>
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: https:; media-src 'self' https:; connect-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'self'; form-action 'self'">
<meta name="theme-color" content="#160B28"><meta name="color-scheme" content="dark">
<title>Analytics: <?= e(SITE_NAME) ?></title><link rel="stylesheet" href="../assets/css/style.css?v=<?= (int)(@filemtime(__DIR__.'/../assets/css/style.css') ?: 1) ?>"></head><body>
<div class="adminwrap">
  <div class="admin-head">
    <div>
      <p class="kicker">Analytics</p>
      <h1>Click analytics</h1>
      <p class="small muted">Read-only. Data from clicks_log.</p>
    </div>
    <div class="adminnav">
      <button class="hamburger" type="button" aria-label="Open admin menu" aria-expanded="false" aria-controls="adminNavLinks">☰</button>
      <div class="adminnav-links" id="adminNavLinks">
        <a class="btn small ghost" href="index.php">← Admin</a>
        <a class="btn small ghost" href="../index.php">Site</a>
      </div>
    </div>
  </div>
  <div class="admingrid">
    <div class="adminstat"><b><?= number_format($totalClicks) ?></b><span>clicks · last 30 days</span></div>
    <div class="adminstat"><b><?= number_format($daysActive) ?></b><span>days with clicks</span></div>
    <div class="adminstat"><b><?= number_format($totalLinks) ?></b><span>total links</span></div>
    <div class="adminstat"><b><?= number_format(count($topRefs)) ?></b><span>referrers tracked</span></div>
  </div>

  <h2>Clicks per day <span class="small muted">(last 30 days)</span></h2>
  <?php if($daily): $maxN = max(array_map(function($r){ return (int)$r['n']; }, $daily)); $asc = array_reverse($daily); ?>
  <div class="chart-scroll">
    <div class="chart" role="img" aria-label="Bar chart: clicks per day, highest <?= (int)$maxN ?>">
    <?php foreach($asc as $r): ?><div class="bar" style="height:<?= max(4, (int)round(100 * (int)$r['n'] / max(1, $maxN))) ?>%" title="<?= e($r['day']) ?>: <?= (int)$r['n'] ?> clicks"><span><?= (int)$r['n'] ?></span></div><?php endforeach; ?>
    </div>
    <div class="chart-labels"><?php foreach($asc as $r): ?><i title="<?= e($r['day']) ?>"><?= e(substr($r['day'], 5)) ?></i><?php endforeach; ?></div>
  </div>
  <?php endif; ?>
  <div class="tablewrap"><table><thead><tr><th scope="col">Day (UTC)</th><th scope="col">Clicks</th></tr></thead><tbody>
  <?php if(!$daily): ?><tr><td colspan="2" class="muted">No clicks yet.</td></tr><?php endif; ?>
  <?php foreach($daily as $r): ?>
    <tr><td><?= e($r['day']) ?></td><td class="num"><?= (int)$r['n'] ?></td></tr>
  <?php endforeach; ?>
  </tbody></table></div>

  <h2>Top links</h2>
  <div class="tablewrap"><table><thead><tr><th scope="col">Code</th><th scope="col">Clicks</th><th scope="col">Destination</th></tr></thead><tbody>
  <?php if(!$topLinks): ?><tr><td colspan="3" class="muted">No links yet.</td></tr><?php endif; ?>
  <?php foreach($topLinks as $r): ?>
    <tr><td><a href="../go.php?c=<?= urlencode($r['code']) ?>" target="_blank" rel="noopener"><?= pretty_base() ? '/'.e($r['code']) : e($r['code']) ?></a></td><td class="num"><?= (int)$r['clicks'] ?></td><td class="small"><?= e(truncate_str($r['long_url'], 90)) ?></td></tr>
  <?php endforeach; ?>
  </tbody></table></div>

  <h2>Top referrers</h2>
  <div class="tablewrap"><table><thead><tr><th scope="col">Referer</th><th scope="col">Clicks</th></tr></thead><tbody>
  <?php if(!$topRefs): ?><tr><td colspan="2" class="muted">No referrers logged.</td></tr><?php endif; ?>
  <?php foreach($topRefs as $r): ?>
    <tr><td class="small"><?= e(truncate_str($r['referer'], 120)) ?></td><td class="num"><?= (int)$r['n'] ?></td></tr>
  <?php endforeach; ?>
  </tbody></table></div>
</div>
<script src="../assets/js/app.js?v=<?= (int)(@filemtime(__DIR__.'/../assets/js/app.js') ?: 1) ?>"></script>
</body></html>
