<?php
// No-JS fallback target: same logic as api.php (shared create_link), HTML output.
// POST success uses PRG (303 -> GET ?c=CODE) so a refresh never creates a duplicate.
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php'; maybe_force_https();
$pageTitle = 'Your short link: '.SITE_NAME;
$ok = false; $err = ''; $short = ''; $code = ''; $long = '';

if($_SERVER['REQUEST_METHOD'] === 'POST'){
  if(!csrf_check()){
    http_response_code(403);
    $err = 'Security token expired. Reload the page and try again.';
  } elseif(!rate_ok(RATE_LIMIT_PER_MIN)){
    http_response_code(429);
    $err = 'Too many requests. Wait a minute.';
  } else {
    $r = create_link(post_str('url'), post_str('alias'));
    if($r['ok']){ header('Location: result.php?c='.urlencode($r['code']), true, 303); exit; }
    http_response_code((int)($r['status'] ?? 400));
    $err = $r['error'];
  }
} elseif(isset($_GET['c'])){
  $c = is_string($_GET['c'] ?? null) ? $_GET['c'] : '';
  if(preg_match('/^[A-Za-z0-9\-_]{1,30}$/', $c)){
    try{
      $s = db()->prepare("SELECT code,long_url,expires_at FROM links WHERE code=? COLLATE NOCASE LIMIT 1");
      $s->execute([$c]); $row = $s->fetch(PDO::FETCH_ASSOC);
    }catch(Exception $e){ $row = false; }
    if($row && $row['expires_at'] && strtotime($row['expires_at'].' UTC') < time()){ http_response_code(410); $err = 'This link has expired.'; }
    elseif($row){ $ok = true; $code = $row['code']; $long = $row['long_url']; $short = short_url($code); }
    else { http_response_code(404); $err = 'This short link does not exist or was removed.'; }
  } else {
    http_response_code(404);
    $err = 'This short link does not exist or was removed.';
  }
} else {
  header('Location: shorten.php', true, 303); exit;
}
include __DIR__.'/includes/header.php';
?>
<section class="pagehead"><div class="wrap result-narrow">
  <p class="kicker">URL Shortener</p><h1>Your short link</h1>
  <?php if($ok): ?>
    <div class="result">Blessed and shortened:<br><code><?= e($short) ?></code>
    <p class="small muted">Destination: <?= e($long) ?></p>
    <p><button class="btn small" type="button" data-copy="<?= e($short) ?>">Copy link</button>
    <a class="btn small ghost" href="<?= e($short) ?>" target="_blank" rel="noopener">Open ↗</a></p>
    <div class="share-row">
      <?php $shareText = 'Blessed short link: '.$short; ?>
      <a class="share-btn" href="https://wa.me/?text=<?= urlencode($shareText) ?>" target="_blank" rel="noopener">WhatsApp<span class="sr-only"> (opens in new tab)</span></a>
      <a class="share-btn" href="https://twitter.com/intent/tweet?text=<?= urlencode($shareText) ?>" target="_blank" rel="noopener">X<span class="sr-only"> (opens in new tab)</span></a>
      <a class="share-btn" href="https://t.me/share/url?url=<?= urlencode($short) ?>&amp;text=<?= urlencode('Blessed short link') ?>" target="_blank" rel="noopener">Telegram<span class="sr-only"> (opens in new tab)</span></a>
    </div></div>
  <?php else: ?>
    <div class="err"><?= e($err ?: 'Something went wrong.') ?></div>
  <?php endif; ?>
  <p class="result-actions"><a class="btn" href="shorten.php">← Shorten another</a> <a class="btn ghost" href="index.php">Home</a></p>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>
