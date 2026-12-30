<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php'; maybe_force_https();
// Pretty /CODE rewrites are enforced here too, because .htaccess cannot read the DB setting.
// When pretty_links is OFF, a /CODE path must not resolve even if Apache rewrote it.
$uriPath = (string)(parse_url((string)($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH) ?? '');
$isPrettyPath = !preg_match('#(^|/)go\.php$#', $uriPath);
if($isPrettyPath && !pretty_base()){ http_response_code(404); header('Content-Type: text/plain; charset=utf-8'); echo 'Pretty links are disabled.'; exit; }
// Strict shape check: never silently strip characters (CODE!! must not become CODE).
$code = is_string($_GET['c'] ?? null) ? $_GET['c'] : '';
if(!preg_match('/^[A-Za-z0-9\-_]{1,30}$/', $code)){ http_response_code(404); header('Content-Type: text/plain; charset=utf-8'); echo 'Link not found.'; exit; }
$pdo = db();
$s = $pdo->prepare("SELECT * FROM links WHERE code=? COLLATE NOCASE LIMIT 1"); $s->execute([$code]); $row = $s->fetch(PDO::FETCH_ASSOC);
if(!$row){ http_response_code(404); header('Content-Type: text/plain; charset=utf-8'); echo 'This short link does not exist or was removed.'; exit; }
// expires_at is stored UTC (gmdate), so compare in UTC regardless of server timezone.
if($row['expires_at'] && strtotime($row['expires_at'].' UTC') < time()){ http_response_code(410); header('Content-Type: text/plain; charset=utf-8'); echo 'This link has expired.'; exit; }
try{
  $pdo->beginTransaction();
  $pdo->prepare("UPDATE links SET clicks=clicks+1 WHERE id=?")->execute([$row['id']]);
  $pdo->prepare("INSERT INTO clicks_log(code,ip,referer,ua) VALUES(?,?,?,?)")
      ->execute([$row['code'], client_ip(), substr((string)($_SERVER['HTTP_REFERER'] ?? ''), 0, 500), substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 240)]);
  $pdo->commit();
  if(random_int(1, 100) === 1) prune_caches();
}catch(Exception $e){ if($pdo->inTransaction()) $pdo->rollBack(); /* counting must never break the redirect */ }
header('Cache-Control: no-store, no-cache, must-revalidate');
header('X-Robots-Tag: noindex');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
$dest = str_replace(["\r","\n"], '', (string)$row['long_url']);
// Validate redirect target is http/https without control bytes to prevent open redirect / header abuse.
if(preg_match('/[\x00-\x1F\x7F]/', $dest) || !preg_match('#^https?://#i', $dest)){ http_response_code(400); header('Content-Type: text/plain; charset=utf-8'); echo 'Invalid redirect target.'; exit; }
header('Location: '.$dest, true, 302);
exit;
