<?php
require_once __DIR__.'/../config.php'; require_once __DIR__.'/../includes/db.php'; maybe_force_https();
ensure_session();
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');
$pdo = db();
$stored = setting('admin_pass_hash','');
$hash = $stored !== '' ? $stored : ADMIN_PASS_HASH;
$isHashReal = $hash && strpos($hash,'CHANGE_ME')===false && strlen($hash)>=20;
$msg=''; $err='';
$checkPass = function($p) use ($isHashReal, $hash){
  if($p === '') return false;
  if($isHashReal) return password_verify($p, $hash);
  return ADMIN_DEFAULT_PASS !== '' && hash_equals(ADMIN_DEFAULT_PASS, $p);
};

if(!empty($_SESSION['admin'])){
  if($_SERVER['REQUEST_METHOD']==='POST'){
    if(!csrf_check()){ $err='Security token expired. Reload the page and try again.'; }
    else {
      $a = post_str('action');
      if($a==='logout'){ unset($_SESSION['admin']); session_regenerate_id(true); header('Location: index.php'); exit; }
      if($a==='delete' && post_str('code')!==''){ $c = post_str('code'); $pdo->prepare("DELETE FROM links WHERE code=?")->execute([$c]); $pdo->prepare("DELETE FROM clicks_log WHERE code=? COLLATE NOCASE")->execute([$c]); $msg='Link deleted.'; }
      if($a==='ad_add'){
        // One submission can add many ads at once: repeat media_url, link_url,
        // title, html and kind fields (comma/space/newline separated for links).
        $mediaList = array_values(array_unique(array_filter(array_map('trim', explode("\n", post_str('ad_media_url'))))));
        $kindList = array_values(array_unique(array_map('trim', explode("\n", post_str('ad_kind')))));
        $linkList = parse_ad_links(post_str('ad_link_url'));
        $linkExtra = parse_ad_links(post_str('ad_link_urls'));
        $titleList = array_map('trim', explode("\n", post_str('ad_title')));
        $htmlList = array_values(array_filter(array_map('trim', explode("\n", post_str('ad_html')))));
        $added = 0; $failed = 0; $failedMsg = '';
        // HTML-only batches iterate over htmlList: those items are HTML, never media.
        $isHtmlBatch = $mediaList === [];
        $all = $isHtmlBatch ? ($htmlList ?: [null]) : $mediaList;
        foreach($all as $i => $mediaRaw){
          $media = ($isHtmlBatch || $mediaRaw === null) ? '' : safe_http_url($mediaRaw);
          $kind = $kindList[$i] ?? ($kindList[0] ?? 'auto');
          $title = substr($titleList[$i] ?? ($titleList[0] ?? ''), 0, 200);
          $html = substr($htmlList[$i] ?? ($htmlList[0] ?? ''), 0, 20000);
          $detected = $media !== '' ? detect_ad_kind($media) : '';
          if($media !== '' && $detected !== '') $kind = $detected;
          elseif($kind === 'auto') $kind = ($media !== '' && $detected === '') ? 'image' : 'html';
          if(!in_array($kind, ['html','video','image'], true)) $kind = 'html';
          // Merge every link supplied for this ad (shared across a batch).
          $targets = array_values(array_unique(array_merge($linkList, $linkExtra)));
          $primary = $targets[0] ?? '';
          if(!$isHtmlBatch && $mediaRaw !== null && $mediaRaw !== '' && $media === ''){ $failed++; $failedMsg = 'Media URLs must start with http:// or https://.'; continue; }
          if($kind === 'html'){
            if(trim($html)===''){ $failed++; $failedMsg = 'Ad HTML cannot be empty.'; continue; }
            $pdo->prepare("INSERT INTO ads(kind,media_url,link_url,link_urls,title,html,sort_order,active) VALUES(?,?,?,?,?,?,?,1)")->execute([$kind,null,$primary ?: null, $targets ? json_encode($targets) : null, $title ?: null, $html, (int)($pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM ads")->fetchColumn())]);
            $added++;
          } else {
            if($media===''){ $failed++; $failedMsg = 'Media URL cannot be empty.'; continue; }
            $pdo->prepare("INSERT INTO ads(kind,media_url,link_url,link_urls,title,html,sort_order,active) VALUES(?,?,?,?,?,?,?,1)")->execute([$kind,$media,$primary ?: null, $targets ? json_encode($targets) : null, $title ?: '', '', (int)($pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM ads")->fetchColumn())]);
            $added++;
          }
        }
        if($added){ $msg = $added === 1 ? 'Ad added.' : $added.' ads added.'; }
        if($failed && $err === ''){ $err = $failedMsg; }
        if($added && $failed){ $msg .= ' '.$failed.' skipped ('.$failedMsg.')'; }
      }
      if($a==='ad_delete' && post_str('ad_id')!==''){
        $pdo->prepare("DELETE FROM ads WHERE id=?")->execute([(int)post_str('ad_id')]);
        $msg='Ad deleted.';
      }
      if($a==='ad_toggle' && post_str('ad_id')!==''){
        $pdo->prepare("UPDATE ads SET active = CASE WHEN active=1 THEN 0 ELSE 1 END WHERE id=?")->execute([(int)post_str('ad_id')]);
        $msg='Ad status updated.';
      }
      if($a==='ad_update' && post_str('ad_id')!==''){
        $id = (int)post_str('ad_id');
        $media = safe_http_url(post_str('ad_media_url'));
        $title = substr(post_str('ad_title'),0,200);
        $html = substr(post_str('ad_html'),0,20000);
        $targets = array_values(array_unique(array_merge(parse_ad_links(post_str('ad_link_url')), parse_ad_links(post_str('ad_link_urls')))));
        $primary = $targets[0] ?? '';
        $kind = post_str('ad_kind');
        $detected = $media !== '' ? detect_ad_kind($media) : '';
        if($media !== '' && $detected !== '') $kind = $detected;
        elseif($kind === 'auto') $kind = ($media !== '' && $detected === '') ? 'image' : 'html';
        if(!in_array($kind, ['html','video','image'], true)) $kind = 'html';
        if(trim(post_str('ad_media_url')) !== '' && $media === ''){ $err='Media URLs must start with http:// or https://.'; }
        elseif($kind === 'html'){
          if(trim($html)==='') { $err='Ad HTML cannot be empty.'; }
          else { $pdo->prepare("UPDATE ads SET kind=?,media_url=NULL,link_url=?,link_urls=?,title=?,html=? WHERE id=?")->execute([$kind,$primary ?: null, $targets ? json_encode($targets) : null, $title ?: null, $html, $id]); $msg='Ad updated.'; }
        } else {
          if($media==='') { $err='Media URL cannot be empty.'; }
          else { $pdo->prepare("UPDATE ads SET kind=?,media_url=?,link_url=?,link_urls=?,title=?,html='' WHERE id=?")->execute([$kind,$media,$primary ?: null, $targets ? json_encode($targets) : null, $title, $id]); $msg='Ad updated.'; }
        }
      }
      if($a==='pretty'){ set_setting('pretty_links', isset($_POST['pretty']) ? '1' : '0'); $msg='Pretty links '.(isset($_POST['pretty']) ? 'ON (/CODE)' : 'OFF (/go.php?c=CODE)').'.'; }
      if($a==='pass'){
        $new = post_str('newpass');
        if(!$checkPass(post_str('curpass'))) $err='Current password is incorrect.';
        elseif(strlen($new) < 10) $err='Password must be at least 10 characters.';
        else { set_setting('admin_pass_hash', password_hash($new, PASSWORD_DEFAULT)); session_regenerate_id(true); $_SESSION['csrf'] = bin2hex(random_bytes(32)); $isHashReal = true; $msg='Password changed. Use it next login.'; }
      }
    }
  }
  // Links: search + pagination (was a silent latest-200 cap — older links became unmanageable).
  $q = trim(get_str('q'));
  $per = 50; $page = max(1, (int)get_str('page'));
  $where = ''; $args = [];
  if($q !== ''){ $where = " WHERE (code LIKE ? ESCAPE '\\' COLLATE NOCASE OR long_url LIKE ? ESCAPE '\\' COLLATE NOCASE)"; $like = '%'.str_replace(['%','_'], ['\\%','\\_'], $q).'%'; $args = [$like, $like]; }
  $links = []; $totalLinks = 0;
  try{
    $cs = $pdo->prepare("SELECT COUNT(*) FROM links".$where); $cs->execute($args); $totalLinks = (int)$cs->fetchColumn();
  }catch(Exception $e){}
  $pages = max(1, (int)ceil($totalLinks / $per)); if($page > $pages) $page = $pages;
  $off = ($page - 1) * $per;
  try{
    $ls = $pdo->prepare("SELECT * FROM links".$where." ORDER BY id DESC LIMIT ? OFFSET ?");
    $ls->execute(array_merge($args, [$per, $off])); $links = $ls->fetchAll(PDO::FETCH_ASSOC);
  }catch(Exception $e){}
  $totalClicks = 0; try{ $totalClicks = $pdo->query("SELECT COALESCE(SUM(clicks),0) FROM links")->fetchColumn(); }catch(Exception $e){}
  $top=[]; try{ $top=$pdo->query("SELECT code,clicks,long_url FROM links ORDER BY clicks DESC LIMIT 5")->fetchAll(PDO::FETCH_ASSOC); }catch(Exception $e){}
  $recent=[]; try{ $recent=$pdo->query("SELECT * FROM clicks_log ORDER BY id DESC LIMIT 10")->fetchAll(PDO::FETCH_ASSOC); }catch(Exception $e){}
  $tok = csrf_token();
  $qUrl = $q !== '' ? '&q='.urlencode($q) : '';
  ?>
  <!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: https:; media-src 'self' https:; connect-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'self'; form-action 'self'">
  <meta name="theme-color" content="#160B28"><meta name="color-scheme" content="dark">
  <title>Admin: <?= e(SITE_NAME) ?></title><link rel="stylesheet" href="../assets/css/style.css?v=<?= (int)(@filemtime(__DIR__.'/../assets/css/style.css') ?: 1) ?>"></head><body>
  <div class="adminwrap">
    <div class="admin-head">
      <div>
        <p class="kicker">Control room</p>
        <h1>Admin Panel</h1>
        <p class="small muted">Manage links, clicks and ad slots. All actions are logged by the server.</p>
      </div>
      <div class="adminnav">
        <button class="hamburger" type="button" aria-label="Open admin menu" aria-expanded="false" aria-controls="adminNavLinks">☰</button>
        <div class="adminnav-links" id="adminNavLinks">
          <a class="btn small ghost" href="../index.php">← Site</a>
          <a class="btn small ghost" href="analytics.php">Analytics</a>
          <form method="post" class="inline-form"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="logout"><button class="btn small ghost" type="submit">Logout</button></form>
        </div>
      </div>
    </div>
    <?php if($msg) echo '<div class="ok" role="status">'.e($msg).'</div>'; if($err) echo '<div class="err" role="alert">'.e($err).'</div>'; ?>
    <div class="admingrid">
      <div class="adminstat"><b><?= number_format((int)$totalLinks) ?></b><span>links shortened</span></div>
      <div class="adminstat"><b><?= number_format((int)$totalClicks) ?></b><span>total clicks</span></div>
      <div class="adminstat"><b><?= number_format((int)count($top)) ?></b><span>top links tracked</span></div>
      <div class="adminstat"><b><?= pretty_base() ? 'ON' : 'OFF' ?></b><span>pretty links</span></div>
    </div>

    <h2>Settings</h2>
    <div class="settings-grid">
      <div class="glass card">
        <h3>Pretty links</h3>
        <p class="small muted">Serve <code>/CODE</code> instead of <code>/go.php?c=CODE</code>. Needs Apache .htaccess rewrites. Turn OFF if links 404 on your host.</p>
        <form method="post"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="pretty">
          <label class="toggle"><input type="checkbox" name="pretty" value="1" <?= pretty_base()?'checked':'' ?>> Pretty links <code>/CODE</code></label>
          <button class="btn small" type="submit">Save</button>
        </form>
      </div>
      <div class="glass card">
        <h3>Change password</h3>
        <p class="small muted">Minimum 10 characters. Stored as a bcrypt hash.</p>
        <form method="post"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="pass">
          <label for="curpass">Current password</label><input type="password" id="curpass" name="curpass" required autocomplete="current-password">
          <label for="newpass">New password</label><input type="password" id="newpass" name="newpass" required autocomplete="new-password">
          <p class="section-actions"><button class="btn small" type="submit">Change password</button></p></form>
      </div>
    </div>

    <h2>Top links</h2>
    <div class="tablewrap"><table><thead><tr><th scope="col">Code</th><th scope="col">Clicks</th><th scope="col">URL</th></tr></thead><tbody>
    <?php if(!$top): ?><tr><td colspan="3" class="muted">No links yet.</td></tr><?php endif; ?>
    <?php foreach($top as $t): ?><tr><td><code><?= e($t['code']) ?></code></td><td class="num"><?= (int)$t['clicks'] ?></td><td class="small"><?= e(truncate_str($t['long_url'], 80)) ?></td></tr><?php endforeach; ?>
    </tbody></table></div>

    <h2>All links</h2>
    <form method="get" class="search-row">
      <label class="skip" for="q">Search links</label>
      <input type="text" id="q" name="q" value="<?= e($q) ?>" placeholder="Search code or destination URL…" autocomplete="off" spellcheck="false">
      <button class="btn small" type="submit">Search</button>
      <?php if($q !== ''): ?><a class="btn small ghost" href="index.php">Clear</a><?php endif; ?>
    </form>
    <p class="small muted">Showing <?= $totalLinks ? ($off + 1) : 0 ?>–<?= min($off + $per, $totalLinks) ?> of <?= number_format($totalLinks) ?> links (page <?= $page ?>/<?= $pages ?>)</p>
    <div class="tablewrap"><table><thead><tr><th scope="col">Short</th><th scope="col">Clicks</th><th scope="col">Destination</th><th scope="col">Created (UTC)</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>
    <?php if(!$links): ?><tr><td colspan="5" class="muted">No links match.</td></tr><?php endif; ?>
    <?php foreach($links as $l): ?><tr>
      <td><a href="../go.php?c=<?= urlencode($l['code']) ?>" target="_blank" rel="noopener">/<?= e($l['code']) ?></a></td>
      <td class="num"><?= (int)$l['clicks'] ?></td><td class="small"><?= e(truncate_str($l['long_url'], 90)) ?></td><td class="small"><?= e($l['created_at']) ?></td>
      <td><form method="post" data-confirm="Delete this link?"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="delete"><input type="hidden" name="code" value="<?= e($l['code']) ?>"><button class="btn small ghost" type="submit">Delete</button></form></td>
    </tr><?php endforeach; ?>
    </tbody></table></div>
    <p><?php if($page > 1): ?><a class="btn small ghost" href="?page=<?= $page - 1 ?><?= $qUrl ?>">← Prev</a> <?php endif; ?><?php if($page < $pages): ?><a class="btn small ghost" href="?page=<?= $page + 1 ?><?= $qUrl ?>">Next →</a><?php endif; ?></p>

    <h2>Recent clicks</h2>
    <div class="tablewrap"><table><thead><tr><th scope="col">Code</th><th scope="col">IP</th><th scope="col">Time (UTC)</th><th scope="col">Referer</th></tr></thead><tbody>
    <?php if(!$recent): ?><tr><td colspan="4" class="muted">No clicks logged yet.</td></tr><?php endif; ?>
    <?php foreach($recent as $r): ?><tr><td><?= e($r['code']) ?></td><td><?= e($r['ip']) ?></td><td class="small"><?= e($r['created_at']) ?></td><td class="small"><?= e($r['referer'] ?? '') ?></td></tr><?php endforeach; ?>
    </tbody></table></div>

    <h2>Ads <span class="small muted">(HTML allowed, admin only)</span></h2>
    <p class="small muted">Multiple ads render on the Ads page in order. Add, edit, toggle or delete below.</p>
    <?php $ads=[]; try{ $ads=$pdo->query("SELECT id,kind,media_url,link_url,link_urls,title,html,active,created_at FROM ads ORDER BY sort_order ASC, id ASC")->fetchAll(PDO::FETCH_ASSOC); }catch(Exception $e){} ?>
    <?php foreach($ads as $ad): ?>
    <div class="glass ad-card">
      <div class="ad-head">
        <span class="small muted">Ad #<?= (int)$ad['id'] ?> · <?= e($ad['created_at']) ?> · <?= $ad['active']?'<span class="ad-status on">active</span>':'<span class="ad-status off">inactive</span>' ?></span>
        <div class="ad-actions">
          <form method="post" class="inline-form"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_toggle"><input type="hidden" name="ad_id" value="<?= (int)$ad['id'] ?>"><button class="btn small ghost" type="submit"><?= $ad['active']?'Disable':'Enable' ?></button></form>
          <form method="post" class="inline-form" data-confirm="Delete this ad?"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_delete"><input type="hidden" name="ad_id" value="<?= (int)$ad['id'] ?>"><button class="btn small ghost" type="submit">Delete</button></form>
        </div>
      </div>
      <?php $aid = (int)$ad['id']; ?>
      <form method="post" style="margin-top:10px"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_update"><input type="hidden" name="ad_id" value="<?= $aid ?>">
        <label for="ad-kind-<?= $aid ?>">Kind (auto-detect from media URL when set to auto)</label>
        <select id="ad-kind-<?= $aid ?>" name="ad_kind">
          <option value="auto" <?= ($ad['kind'] ?? '')==='auto' ? 'selected' : '' ?>>auto (detect from URL)</option>
          <?php foreach(['html','video','image'] as $k): ?>
            <option value="<?= e($k) ?>" <?= ($ad['kind'] ?? 'html')===$k?'selected':'' ?>><?= e($k) ?></option>
          <?php endforeach; ?>
        </select>
        <label for="ad-media-<?= $aid ?>">Media URL (video/image/banner/poster)</label>
        <input type="url" id="ad-media-<?= $aid ?>" name="ad_media_url" value="<?= e($ad['media_url'] ?? '') ?>" placeholder="https://example.com/media.mp4">
        <label for="ad-link-<?= $aid ?>">Click URL (optional, first target)</label>
        <input type="url" id="ad-link-<?= $aid ?>" name="ad_link_url" value="<?= e($ad['link_url'] ?? '') ?>" placeholder="https://example.com/landing">
        <label for="ad-links-<?= $aid ?>">More click URLs (one per line, comma or space separated; every link shows on the Ads page)</label>
        <textarea id="ad-links-<?= $aid ?>" name="ad_link_urls" rows="2" placeholder="https://example.com/landing&#10;https://example.com/offer"><?= $ad['link_urls'] ? e(implode("\n", array_filter(json_decode((string)$ad['link_urls'], true) ?: [], 'is_string'))) : '' ?></textarea>
        <label for="ad-title-<?= $aid ?>">Title (optional)</label>
        <input type="text" id="ad-title-<?= $aid ?>" name="ad_title" value="<?= e($ad['title'] ?? '') ?>" placeholder="Ad title">
        <label for="ad-html-<?= $aid ?>">Raw HTML (used when kind=html)</label>
        <textarea id="ad-html-<?= $aid ?>" name="ad_html" rows="3"><?= e($ad['html'] ?? '') ?></textarea>
        <p style="margin-top:8px"><button class="btn small" type="submit">Save changes</button></p></form>
    </div>
    <?php endforeach; ?>
    <div class="glass ad-card" style="margin-top:14px">
      <h3>Add new ad</h3>
      <form method="post"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_add">
        <label for="new-ad-kind">Kind (auto-detect from media URL when set to auto)</label>
        <select id="new-ad-kind" name="ad_kind">
          <option value="auto" selected>auto (detect from URL)</option>
          <?php foreach(['html','video','image'] as $k): ?>
            <option value="<?= e($k) ?>"><?= e($k) ?></option>
          <?php endforeach; ?>
        </select>
        <label for="new-ad-media">Media URL (video/image/banner/poster)</label>
        <input type="url" id="new-ad-media" name="ad_media_url" placeholder="https://example.com/media.mp4">
        <label for="new-ad-link">Click URL (optional, first target)</label>
        <input type="url" id="new-ad-link" name="ad_link_url" placeholder="https://example.com/landing">
        <label for="new-ad-links">More click URLs (one per line, comma or space separated)</label>
        <textarea id="new-ad-links" name="ad_link_urls" rows="2" placeholder="https://example.com/landing&#10;https://example.com/offer"></textarea>
        <label for="new-ad-title">Title (optional)</label>
        <input type="text" id="new-ad-title" name="ad_title" placeholder="Ad title">
        <label for="new-ad-html">Raw HTML (used when kind=html)</label>
        <textarea id="new-ad-html" name="ad_html" rows="4" placeholder="<strong>Advertisement</strong>: your banner here."></textarea>
        <p style="margin-top:10px"><button class="btn small" type="submit">Add ad</button></p></form>
    </div>
    <div class="glass ad-card" style="margin-top:14px">
      <h3>Add multiple ads at once</h3>
      <p class="small muted">One media URL per line creates one ad per line (kind auto-detected from each URL). Link URLs apply to every ad in the batch. Raw HTML can also be pasted, one ad per line.</p>
      <form method="post"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_add">
        <input type="hidden" name="ad_kind" value="auto">
        <label for="batch-ad-media">Media URLs (one per line)</label>
        <textarea id="batch-ad-media" name="ad_media_url" rows="4" placeholder="https://example.com/banner1.jpg&#10;https://example.com/promo.mp4"></textarea>
        <label for="batch-ad-link">Click URLs (one per line, comma or space separated)</label>
        <textarea id="batch-ad-link" name="ad_link_url" rows="2" placeholder="https://example.com/landing&#10;https://example.com/offer"></textarea>
        <label for="batch-ad-links">More click URLs (optional)</label>
        <textarea id="batch-ad-links" name="ad_link_urls" rows="2" placeholder="https://example.com/extra"></textarea>
        <label for="batch-ad-title">Title (optional, shared by the batch)</label>
        <input type="text" id="batch-ad-title" name="ad_title" placeholder="Ad title">
        <label for="batch-ad-html">Raw HTML (one ad per line, optional)</label>
        <textarea id="batch-ad-html" name="ad_html" rows="3" placeholder="<strong>Advertisement</strong>: banner one."></textarea>
        <p style="margin-top:10px"><button class="btn small" type="submit">Add all ads</button></p></form>
    </div>
  </div>

  <script src="../assets/js/app.js?v=<?= (int)(@filemtime(__DIR__.'/../assets/js/app.js') ?: 1) ?>"></script>
  </body></html>
  <?php exit;
}

// Login with throttle: 8 failures / 10 min per IP.
$pdo->exec("CREATE TABLE IF NOT EXISTS login_attempts(ip TEXT PRIMARY KEY, window_start INTEGER NOT NULL, count INTEGER NOT NULL DEFAULT 0)");
if($_SERVER['REQUEST_METHOD']==='POST' && isset($_POST['login'])){
  if(!csrf_check()){
    $err='Security token expired. Reload the page and try again.';
  } else {
    $ip = client_ip(); $now = time();
    $s = $pdo->prepare("SELECT window_start,count FROM login_attempts WHERE ip=?"); $s->execute([$ip]); $la = $s->fetch(PDO::FETCH_ASSOC);
    $locked = $la && ($now - (int)$la['window_start'] < 600) && (int)$la['count'] >= 8;
    if($locked){ $err = 'Too many failed attempts. Wait 10 minutes.'; }
    else {
      $u = post_str('user'); $p = post_str('pass');
      if($u === ADMIN_USER && $checkPass($p)){
        $pdo->prepare("DELETE FROM login_attempts WHERE ip=?")->execute([$ip]);
        session_regenerate_id(true); $_SESSION['admin'] = 1; $_SESSION['csrf'] = bin2hex(random_bytes(32));
        header('Location: index.php'); exit;
      }
      if(!$la || ($now - (int)$la['window_start'] >= 600)){
        $pdo->prepare("INSERT INTO login_attempts(ip,window_start,count) VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET window_start=excluded.window_start,count=1")->execute([$ip,$now]);
      } else {
        $pdo->prepare("UPDATE login_attempts SET count=count+1 WHERE ip=?")->execute([$ip]);
      }
      $err = 'Invalid username or password.';
    }
  }
}
$tok = csrf_token();
?>
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: https:; connect-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'self'; form-action 'self'">
<meta name="theme-color" content="#160B28"><meta name="color-scheme" content="dark">
<title>Admin Login: <?= e(SITE_NAME) ?></title><link rel="stylesheet" href="../assets/css/style.css?v=<?= (int)(@filemtime(__DIR__.'/../assets/css/style.css') ?: 1) ?>"></head><body>
<div class="auth-wrap">
  <div class="glass auth-card">
    <p class="hero-badge">Admin</p>
    <h1>Admin <span class="gold">login</span></h1>
    <?php if($err) echo '<div class="err" role="alert">'.e($err).'</div>'; ?>
    <?php if(!$isHashReal) echo '<div class="err" role="alert">No admin password is set yet. Run install.php once to create one, then delete that file.</div>'; ?>
    <form method="post"><input type="hidden" name="csrf" value="<?= e($tok) ?>">
      <label for="user">Username</label><input type="text" id="user" name="user" required value="admin" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false">
      <label for="pass">Password</label><input type="password" id="pass" name="pass" required autocomplete="current-password">
      <p class="section-actions"><button class="btn" type="submit" name="login" value="1">Login</button></p>
    </form>
    <p class="btn-row"><a href="../index.php">← Back to site</a></p>
  </div>
</div></body></html>
