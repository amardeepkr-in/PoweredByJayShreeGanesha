<?php
// No-JS fallback target: same logic as api.php (shared create_link), HTML output.
// POST success uses PRG (303 -> GET ?c=CODE) so a refresh never creates a duplicate.
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php'; maybe_force_https();
$pageTitle = 'Your short link — '.SITE_NAME;
$ok = false; $err = ''; $short = ''; $code = ''; $long = '';

if($_SERVER['REQUEST_METHOD'] === 'POST'){
  if(!rate_ok(RATE_LIMIT_PER_MIN)){
    $err = 'Too many requests. Wait a minute.';
  } else {
    $r = create_link(post_str('url'), post_str('alias'));
    if($r['ok']){ header('Location: result.php?c='.urlencode($r['code']), true, 303); exit; }
    $err = $r['error'];
  }
} elseif(isset($_GET['c'])){
  $c = is_string($_GET['c'] ?? null) ? $_GET['c'] : '';
  if(preg_match('/^[A-Za-z0-9\-_]{3,30}$/', $c)){
    try{
      $s = db()->prepare("SELECT code,long_url,expires_at FROM links WHERE code=? COLLATE NOCASE LIMIT 1");
      $s->execute([$c]); $row = $s->fetch(PDO::FETCH_ASSOC);
    }catch(Exception $e){ $row = false; }
    if($row && $row['expires_at'] && strtotime($row['expires_at'].' UTC') < time()){ $err = 'This link has expired.'; }
    elseif($row){ $ok = true; $code = $row['code']; $long = $row['long_url']; $short = short_url($code); }
    else $err = 'This short link does not exist or was removed.';
  } else {
    $err = 'This short link does not exist or was removed.';
  }
} else {
  header('Location: shorten.php', true, 303); exit;
}
include __DIR__.'/includes/header.php';
?>
<section style="padding-top:130px"><div class="wrap" style="max-width:720px">
  <p class="kicker">URL Shortener</p><h1 style="font-size:clamp(1.8rem,4vw,2.6rem)">Your short link</h1>
  <?php if($ok): ?>
    <div class="result" style="margin-top:16px">🪔 Blessed and shortened:<br><code style="font-size:1.15rem"><?= e($short) ?></code>
    <p class="small muted">Destination: <?= e($long) ?></p>
    <p><button class="btn small" type="button" data-copy="<?= e($short) ?>">Copy</button>
    <a class="btn small ghost" href="<?= e($short) ?>" target="_blank" rel="noopener">Open ↗</a></p></div>
  <?php else: ?>
    <div class="err"><?= e($err ?: 'Something went wrong.') ?></div>
  <?php endif; ?>
  <p style="margin-top:18px"><a class="btn" href="shorten.php">← Shorten another</a> <a class="btn ghost" href="index.php">Home</a></p>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>
