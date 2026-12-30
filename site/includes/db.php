<?php
if(basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)){ http_response_code(403); exit; }
function db(){
  static $pdo = null;
  if($pdo) return $pdo;
  $dir = dirname(DB_PATH);
  if(!is_dir($dir)) mkdir($dir, 0775, true);
  $pdo = new PDO('sqlite:'.DB_PATH);
  $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
  $pdo->exec("PRAGMA busy_timeout=5000; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON;");
  if((int)$pdo->query("PRAGMA user_version")->fetchColumn() < 2){
    $pdo->exec("PRAGMA journal_mode=WAL;");
    $pdo->exec("CREATE TABLE IF NOT EXISTS links(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL COLLATE NOCASE,
      long_url TEXT NOT NULL,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT,
      ip TEXT,
      referer TEXT
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS clicks_log(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL,
      ip TEXT, referer TEXT, ua TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_clicks_code ON clicks_log(code)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_clicks_created ON clicks_log(created_at)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_links_created ON links(created_at)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS ads(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      html TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_ads_active ON ads(active, sort_order)");
    // Backfill columns for structured media ads (keeps raw HTML support).
    $cols = array_column($pdo->query("PRAGMA table_info(ads)")->fetchAll(PDO::FETCH_ASSOC), 'name');
    if(!in_array('kind', $cols, true)) $pdo->exec("ALTER TABLE ads ADD COLUMN kind TEXT NOT NULL DEFAULT 'html'");
    if(!in_array('media_url', $cols, true)) $pdo->exec("ALTER TABLE ads ADD COLUMN media_url TEXT");
    if(!in_array('link_url', $cols, true)) $pdo->exec("ALTER TABLE ads ADD COLUMN link_url TEXT");
    if(!in_array('title', $cols, true)) $pdo->exec("ALTER TABLE ads ADD COLUMN title TEXT");
    // Multiple click targets per ad (JSON array of URLs). link_url stays as the
    // primary/first target so legacy single-link ads keep working untouched.
    if(!in_array('link_urls', $cols, true)) $pdo->exec("ALTER TABLE ads ADD COLUMN link_urls TEXT");
    // Normalize legacy banner/poster kinds into image.
    try{ $pdo->exec("UPDATE ads SET kind='image' WHERE kind IN ('banner','poster')"); }catch(Exception $e){}
    $pdo->exec("CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS rate_hits(ip TEXT PRIMARY KEY, window_start INTEGER NOT NULL, count INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS login_attempts(ip TEXT PRIMARY KEY, window_start INTEGER NOT NULL, count INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_clicks_referer ON clicks_log(referer)");
    $pdo->exec("PRAGMA user_version = 2");
  }
  return $pdo;
}
function setting($k,$d=''){
  try{ $s=db()->prepare("SELECT v FROM settings WHERE k=?"); $s->execute([$k]); $r=$s->fetch(PDO::FETCH_ASSOC); return $r ? $r['v'] : $d; }
  catch(Exception $e){ return $d; }
}
function set_setting($k,$v){
  $s=db()->prepare("INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v");
  $s->execute([$k,$v]);
}
function effective_host(){
  $env = getenv('SITE_HOST');
  if(is_string($env) && $env !== '') return $env;
  return defined('SITE_HOST') ? SITE_HOST : '';
}
function base_url(){
  // Canonical host wins when configured (pbjsg.freedev.app); Host header is only a dev fallback.
  // Override with SITE_HOST env var for local/staging so test links don't point at production.
  $https = (defined('FORCE_HTTPS') && FORCE_HTTPS) || (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS']!=='off');
  $s = $https ? 'https://' : 'http://';
  $host = effective_host();
  if($host !== ''){
    return $s . $host . BASE_PATH;
  }
  return $s . ($_SERVER['HTTP_HOST'] ?? 'localhost') . BASE_PATH;
}
function maybe_force_https(){
  if(!defined('FORCE_HTTPS') || !FORCE_HTTPS) return;
  $host = effective_host();
  if($host === '') return;
  if((!isset($_SERVER['HTTPS']) || $_SERVER['HTTPS']==='off') && ($_SERVER['HTTP_HOST'] ?? '')===$host){
    // 308 (not 301) preserves method+body, so a POST over http keeps its payload.
    header('Location: https://'.$host.($_SERVER['REQUEST_URI']??'/'), true, 308); exit;
  }
}
function pretty_base(){
  // Pretty /CODE links need Apache rewrites. Default OFF (safe on every host);
  // admin turns ON only on Apache/InfinityFree where .htaccess works.
  return setting('pretty_links','0') === '1';
}
function short_url($code){
  return pretty_base() ? base_url().'/'.urlencode($code) : base_url().'/go.php?c='.urlencode($code);
}
function gen_code($len=6){
  $chars='abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  $c=''; for($i=0;$i<$len;$i++) $c.=$chars[random_int(0,strlen($chars)-1)];
  return $c;
}
function client_ip(){
  // Trust REMOTE_ADDR only (X-Forwarded-For is spoofable on shared hosting).
  return substr($_SERVER['REMOTE_ADDR'] ?? 'unknown', 0, 64);
}
function post_str($k){
  // A ?field[]=x array param must degrade to '' — never a PHP warning/TypeError downstream.
  $v = $_POST[$k] ?? '';
  return is_string($v) ? $v : '';
}
function get_str($k){
  // Array-safe $_GET reader — never a PHP warning/TypeError downstream.
  $v = $_GET[$k] ?? '';
  return is_string($v) ? $v : '';
}
// Bots, crawlers and automations are welcome on this project — no request
// volume limits, no User-Agent filtering, ever. This helper always allows and
// is kept as a no-op so existing call sites stay harmless. The legacy
// rate_hits table is left in place for old DBs; nothing writes to it now.
function rate_ok($limit = 0){
  return true;
}

// Detect an ad's media kind from its URL, even when the stored kind is wrong
// (e.g. left as 'html' while a media URL was pasted). Returns 'video',
// 'image', or '' when the URL is not recognizably media. Query strings and
// fragments are ignored; file names are matched case-insensitively.
function detect_ad_kind($url){
  $url = trim((string)$url);
  if($url === '') return '';
  $path = $url;
  if(($p = parse_url($url, PHP_URL_PATH)) !== false && $p !== null && $p !== '') $path = $p;
  if(preg_match('#\.(mp4|webm|ogg|ogv|mov|m4v|mkv)(\?|$)#i', $path)) return 'video';
  if(preg_match('#\.(jpe?g|png|gif|webp|avif|svg|bmp|ico)(\?|$)#i', $path)) return 'image';
  // Extension-less media endpoints (CDNs, signed URLs, proxy wrappers).
  if(preg_match('#(media|video|image|banner|poster|ad|ads)[^/]*\.(mp4|webm|ogg|ogv|mov|m4v|mkv)\b#i', $url)) return 'video';
  if(preg_match('#(media|video|image|banner|poster|ad|ads)[^/]*\.(jpe?g|png|gif|webp|avif|svg|bmp|ico)\b#i', $url)) return 'image';
  return '';
}

// Accept http/https URLs only. Returns the trimmed URL or ''.
function safe_http_url($u){
  $u = trim((string)$u);
  $u = preg_replace('/[\x00-\x1F\x7F]/', '', $u);
  return preg_match('#^https?://#i', $u) ? substr($u, 0, 2000) : '';
}

// Split a pasted textarea of links (one per line, comma, or space separated)
// into a de-duplicated list of valid http/https URLs.
function parse_ad_links($raw){
  $out = [];
  $parts = preg_split('/[\r\n,;]+|\s+/', trim((string)$raw), -1, PREG_SPLIT_NO_EMPTY);
  if($parts === false) return $out;
  foreach($parts as $p){
    $u = safe_http_url($p);
    if($u !== '' && !in_array($u, $out, true)) $out[] = $u;
  }
  return $out;
}

// Resolve the click targets for an ad: the stored multi-link JSON wins when
// present, then link_url, then any URL found inside raw HTML.
function ad_link_targets($a){
  $out = [];
  $decoded = [];
  if(!empty($a['link_urls'])){ $decoded = json_decode((string)$a['link_urls'], true); if(!is_array($decoded)) $decoded = []; }
  foreach($decoded as $u){ $u = safe_http_url($u); if($u !== '' && !in_array($u, $out, true)) $out[] = $u; }
  if(!$out && !empty($a['link_url'])){ $u = safe_http_url($a['link_url']); if($u !== '') $out[] = $u; }
  if(!$out && !empty($a['html'])){
    if(preg_match_all('#href\s*=\s*["\'](https?://[^"\']+)["\']#i', (string)$a['html'], $m)){
      foreach($m[1] as $u){ $u = safe_http_url($u); if($u !== '' && !in_array($u, $out, true)) $out[] = $u; }
    }
  }
  return $out;
}
function prune_caches(){
  // Drops stale rate/login rows and caps clicks_log so the SQLite file can't grow forever.
  try{
    $pdo = db();
    $pdo->prepare("DELETE FROM rate_hits WHERE window_start < ?")->execute([time() - 86400]);
    try{ $pdo->prepare("DELETE FROM login_attempts WHERE window_start < ?")->execute([time() - 86400]); }catch(Exception $e){}
    $pdo->exec("DELETE FROM clicks_log WHERE id NOT IN (SELECT id FROM clicks_log ORDER BY id DESC LIMIT 5000)");
  }catch(Exception $e){}
}
function ensure_session(){
  if(session_status() === PHP_SESSION_NONE){
    ini_set('session.use_strict_mode', '1');
    ini_set('session.cookie_httponly', '1');
    ini_set('session.cookie_samesite', 'Lax');
    if(isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ini_set('session.cookie_secure', '1');
    session_start();
  }
}
function csrf_token(){
  ensure_session();
  if(empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
  return $_SESSION['csrf'];
}
function csrf_check(){
  ensure_session();
  $t = $_POST['csrf'] ?? '';
  return !empty($_SESSION['csrf']) && is_string($t) && hash_equals($_SESSION['csrf'], $t);
}
function e($s){ return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function truncate_str($s, $n){
  $s = (string)$s;
  return function_exists('mb_substr') ? mb_substr($s, 0, $n) : substr($s, 0, $n);
}
function validate_long_url($raw){
  // Single URL pipeline for api.php + result.php. Returns [url, ''] or ['', error].
  $url = trim((string)$raw);
  if($url === '') return ['', 'Please paste a URL first.'];
  if(preg_match('/[\x00-\x1F\x7F]/', $url)) return ['', 'URL contains invalid control characters.'];
  if(strlen($url) > MAX_URL_LEN) return ['', 'URL too long (max '.MAX_URL_LEN.' chars).'];
  // Normalize scheme casing (HTTPS://EXAMPLE.COM is valid)
  if(preg_match('#^([a-zA-Z][a-zA-Z0-9+.-]*)://#', $url, $m)){
    $url = strtolower($m[1]) . substr($url, strlen($m[1]));
  }
  $parts = parse_url($url);
  $scheme = strtolower($parts['scheme'] ?? '');
  if(!in_array($scheme, ['http','https'], true)) return ['', 'Only http/https URLs allowed (add https://).'];
  if(empty($parts['host'])) return ['', 'Please enter a valid URL with a domain (with https://).'];
  if(!empty($parts['user']) || !empty($parts['pass'])) return ['', 'URLs with embedded username/password are not allowed.'];
  // Accept IDN/unicode hosts by punycoding when intl is available; otherwise reject cleanly.
  $host = strtolower($parts['host']);
  if(preg_match('/[^\x00-\x7F]/', $host)){
    if(function_exists('idn_to_ascii')){ $a = idn_to_ascii($host, IDNA_DEFAULT, INTL_IDNA_VARIANT_UTS46); if($a) $host = $a; }
  }
  // Shortening our own host (canonical or active request host) would create a redirect loop.
  $own = effective_host();
  $reqHost = strtolower(preg_replace('/:\d+$/', '', (string)($_SERVER['HTTP_HOST'] ?? '')));
  if(($own !== '' && strcasecmp($host, $own) === 0) || ($reqHost !== '' && strcasecmp($host, $reqHost) === 0)){
    return ['', 'That is already one of our short links — shortening it would loop.'];
  }
  // Rebuild URL with normalized host and percent-encoded non-ASCII path/query/fragment bytes
  $port = !empty($parts['port']) ? ':'.$parts['port'] : '';
  $encodeUtf8 = function($s){
    return preg_replace_callback('/[^\x20-\x7E]/', function($m){ return rawurlencode($m[0]); }, (string)$s);
  };
  $pathq = $encodeUtf8($parts['path'] ?? '/')
    . (isset($parts['query']) && $parts['query'] !== '' ? '?'.$encodeUtf8($parts['query']) : '')
    . (isset($parts['fragment']) && $parts['fragment'] !== '' ? '#'.$encodeUtf8($parts['fragment']) : '');
  $url = $scheme.'://'.$host.$port.$pathq;
  if(!filter_var($url, FILTER_VALIDATE_URL)) return ['', 'Please enter a valid URL (with https://).'];
  return [$url, ''];
}
function create_link($rawUrl, $alias){
  // Shared create path. Returns ['ok'=>bool, ...] plus 'status' (HTTP code) on failure.
  list($url, $err) = validate_long_url($rawUrl);
  if($err !== '') return ['ok' => false, 'error' => $err, 'status' => 400];
  $alias = trim((string)$alias);
  $pdo = db();
  $codeExists = function($c) use ($pdo){ $s=$pdo->prepare("SELECT 1 FROM links WHERE code=? COLLATE NOCASE LIMIT 1"); $s->execute([$c]); return (bool)$s->fetch(); };
  if($alias !== ''){
    if(!preg_match('/^[A-Za-z0-9\-_]{3,30}$/', $alias)) return ['ok' => false, 'error' => 'Alias: 3–30 chars, letters/numbers/-/_ only.', 'status' => 400];
    $reserved = ['admin','api','index','shorten','gallery','about','ads','login','assets','includes','go','install','data','result','robots','sitemap','favicon'];
    if(in_array(strtolower($alias), $reserved, true)) return ['ok' => false, 'error' => 'That alias is reserved.', 'status' => 409];
    if($codeExists($alias)) return ['ok' => false, 'error' => 'Alias already taken. Try another.', 'status' => 409];
    $code = $alias;
  } else {
    $code = gen_code(AUTO_CODE_LEN); $tries = 0;
    while($codeExists($code)){ $code = gen_code(AUTO_CODE_LEN); if(++$tries > 30) return ['ok' => false, 'error' => 'Could not generate a code, try a custom alias.', 'status' => 500]; }
  }
  // gmdate: created_at is SQLite UTC (datetime('now')), so expiry must be UTC too.
  $exp = DEFAULT_EXPIRY_DAYS > 0 ? gmdate('Y-m-d H:i:s', time() + DEFAULT_EXPIRY_DAYS * 86400) : null;
  try{
    $s = $pdo->prepare("INSERT INTO links(code,long_url,expires_at,ip) VALUES(?,?,?,?)");
    $s->execute([$code, $url, $exp, client_ip()]);
  }catch(Exception $e){ return ['ok' => false, 'error' => 'Could not save. Alias may be taken — try another.', 'status' => 409]; }
  return ['ok' => true, 'code' => $code, 'short' => short_url($code), 'url' => $url];
}
