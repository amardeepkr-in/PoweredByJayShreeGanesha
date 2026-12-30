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
  if($p === '' || strlen($p) > 256) return false;
  if($isHashReal) return password_verify($p, $hash);
  return ADMIN_DEFAULT_PASS !== '' && hash_equals(ADMIN_DEFAULT_PASS, $p);
};

if(!empty($_SESSION['admin'])){
  $msg = is_string($_SESSION['admin_msg'] ?? null) ? $_SESSION['admin_msg'] : '';
  $err = is_string($_SESSION['admin_err'] ?? null) ? $_SESSION['admin_err'] : '';
  unset($_SESSION['admin_msg'], $_SESSION['admin_err']);
  if($_SERVER['REQUEST_METHOD']==='POST'){
    if(!csrf_check()){ $err='Security token expired. Reload the page and try again.'; }
    else {
      $a = post_str('action');
      if($a==='logout'){ $_SESSION = []; session_regenerate_id(true); header('Location: index.php', true, 303); exit; }
      if($a==='delete' && post_str('code')!==''){ $c = post_str('code'); $pdo->prepare("DELETE FROM links WHERE code=?")->execute([$c]); $pdo->prepare("DELETE FROM clicks_log WHERE code=? COLLATE NOCASE")->execute([$c]); $msg='Link deleted.'; }
      if($a==='expire' && post_str('code')!==''){ $c = post_str('code'); $pdo->prepare("UPDATE links SET expires_at=? WHERE code=?")->execute([gmdate('Y-m-d H:i:s', time() - 1), $c]); $msg='Link expired.'; }
      if($a==='restore' && post_str('code')!==''){ $c = post_str('code'); $pdo->prepare("UPDATE links SET expires_at=NULL WHERE code=?")->execute([$c]); $msg='Link restored (no expiry).'; }
      if($a==='set_expiry' && post_str('code')!==''){
        $c = post_str('code'); $daysRaw = post_str('days');
        if($daysRaw === 'never' || $daysRaw === '0'){ $pdo->prepare("UPDATE links SET expires_at=NULL WHERE code=?")->execute([$c]); $msg='Expiry cleared.'; }
        elseif(ctype_digit($daysRaw) && (int)$daysRaw >= 1 && (int)$daysRaw <= 3650){
          $pdo->prepare("UPDATE links SET expires_at=? WHERE code=?")->execute([gmdate('Y-m-d H:i:s', time() + (int)$daysRaw * 86400), $c]);
          $msg='Link expiry set to '.(int)$daysRaw.' days.';
        } else { $err='Expiry days must be 1–3650 (or Never).'; }
      }
      if($a==='ad_add'){
        $isBatch = post_str('batch') === '1';
        $linkList = parse_ad_links(post_str('ad_link_url'));
        $linkExtra = parse_ad_links(post_str('ad_link_urls'));
        $targets = array_values(array_unique(array_merge($linkList, $linkExtra)));
        $primary = $targets[0] ?? '';
        if($isBatch){
          $mediaList = array_values(array_unique(array_filter(array_map('trim', explode("\n", post_str('ad_media_url'))))));
          $kindList = array_map('trim', explode("\n", post_str('ad_kind')));
          $titleList = array_map('trim', explode("\n", post_str('ad_title')));
          $rawHtmlLines = array_map('trim', explode("\n", post_str('ad_html')));
          $htmlList = $mediaList === [] ? array_values(array_filter($rawHtmlLines)) : $rawHtmlLines;
        } else {
          $mRaw = trim(post_str('ad_media_url'));
          $hRaw = trim(post_str('ad_html'));
          $mediaList = $mRaw !== '' ? [$mRaw] : [];
          $kindList = [trim(post_str('ad_kind')) ?: 'auto'];
          $titleList = [trim(post_str('ad_title'))];
          $htmlList = $hRaw !== '' ? [$hRaw] : [];
        }
        $added = 0; $failed = 0; $failedMsg = '';
        $isHtmlBatch = $mediaList === [];
        $all = $isHtmlBatch ? ($htmlList ?: [null]) : $mediaList;
        $nextOrder = (int)$pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM ads")->fetchColumn();
        foreach($all as $i => $mediaRaw){
          $media = ($isHtmlBatch || $mediaRaw === null) ? '' : safe_http_url($mediaRaw);
          $kind = $kindList[$i] ?? ($kindList[0] ?? 'auto');
          $title = substr($titleList[$i] ?? ($titleList[0] ?? ''), 0, 200);
          $html = substr($htmlList[$i] ?? ($htmlList[0] ?? ''), 0, 20000);
          $detected = $media !== '' ? detect_ad_kind($media) : '';
          if($media !== '' && $detected !== '') $kind = $detected;
          elseif($kind === 'auto') $kind = ($media !== '' && $detected === '') ? 'image' : 'html';
          if(!in_array($kind, ['html','video','image'], true)) $kind = 'html';
          if(!$isHtmlBatch && $mediaRaw !== null && $mediaRaw !== '' && $media === ''){ $failed++; $failedMsg = 'Media URLs must start with http:// or https://.'; continue; }
          if($kind === 'html'){
            if(trim($html)==='' && $primary !== '') $html = $primary;
            if(trim($html)===''){ $failed++; $failedMsg = 'Ad HTML, Media URL, or Click URL cannot be empty.'; continue; }
            $pdo->prepare("INSERT INTO ads(kind,media_url,link_url,link_urls,title,html,sort_order,active) VALUES(?,?,?,?,?,?,?,1)")->execute([$kind,null,$primary ?: null, $targets ? json_encode($targets) : null, $title ?: null, $html, $nextOrder++]);
            $added++;
          } else {
            if($media===''){ $failed++; $failedMsg = 'Media URL cannot be empty.'; continue; }
            $pdo->prepare("INSERT INTO ads(kind,media_url,link_url,link_urls,title,html,sort_order,active) VALUES(?,?,?,?,?,?,?,1)")->execute([$kind,$media,$primary ?: null, $targets ? json_encode($targets) : null, $title ?: '', '', $nextOrder++]);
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
        $sortOrder = (int)post_str('ad_sort_order');
        $targets = array_values(array_unique(array_merge(parse_ad_links(post_str('ad_link_url')), parse_ad_links(post_str('ad_link_urls')))));
        $primary = $targets[0] ?? '';
        $kind = post_str('ad_kind');
        $detected = $media !== '' ? detect_ad_kind($media) : '';
        if($media !== '' && $detected !== '') $kind = $detected;
        elseif($kind === 'auto') $kind = ($media !== '' && $detected === '') ? 'image' : 'html';
        if(!in_array($kind, ['html','video','image'], true)) $kind = 'html';
        if(trim(post_str('ad_media_url')) !== '' && $media === ''){ $err='Media URLs must start with http:// or https://.'; }
        elseif($kind === 'html'){
          if(trim($html)==='' && $primary !== '') $html = $primary;
          if(trim($html)==='') { $err='Ad HTML cannot be empty.'; }
          else { $pdo->prepare("UPDATE ads SET kind=?,media_url=NULL,link_url=?,link_urls=?,title=?,html=?,sort_order=? WHERE id=?")->execute([$kind,$primary ?: null, $targets ? json_encode($targets) : null, $title ?: null, $html, $sortOrder, $id]); $msg='Ad updated.'; }
        } else {
          if($media==='') { $err='Media URL cannot be empty.'; }
          else { $pdo->prepare("UPDATE ads SET kind=?,media_url=?,link_url=?,link_urls=?,title=?,html='',sort_order=? WHERE id=?")->execute([$kind,$media,$primary ?: null, $targets ? json_encode($targets) : null, $title, $sortOrder, $id]); $msg='Ad updated.'; }
        }
      }
      if($a==='pretty'){ set_setting('pretty_links', isset($_POST['pretty']) ? '1' : '0'); $msg='Pretty links '.(isset($_POST['pretty']) ? 'ON (/CODE)' : 'OFF (/go.php?c=CODE)').'.'; }
      if($a==='pass'){
        $new = post_str('newpass');
        if(!$checkPass(post_str('curpass'))) $err='Current password is incorrect.';
        elseif(strlen($new) < 10) $err='Password must be at least 10 characters.';
        elseif(strlen($new) > 256) $err='Password must be 256 characters or fewer.';
        else { set_setting('admin_pass_hash', password_hash($new, PASSWORD_DEFAULT)); session_regenerate_id(true); $_SESSION['csrf'] = bin2hex(random_bytes(32)); $isHashReal = true; $msg='Password changed. Use it next login.'; }
      }
    }
    if($msg !== '') $_SESSION['admin_msg'] = $msg;
    if($err !== '') $_SESSION['admin_err'] = $err;
    $qs = [];
    if(trim(get_str('q')) !== '') $qs['q'] = trim(get_str('q'));
    if((int)get_str('page') > 1) $qs['page'] = (int)get_str('page');
    header('Location: index.php'.($qs ? '?'.http_build_query($qs) : ''), true, 303);
    exit;
  }
  // Links: search + pagination (was a silent latest-200 cap — older links became unmanageable).
  $q = trim(get_str('q'));
  $per = 50; $page = max(1, (int)get_str('page'));
  $where = ''; $args = [];
  if($q !== ''){ $where = " WHERE (code LIKE ? ESCAPE '\\' COLLATE NOCASE OR long_url LIKE ? ESCAPE '\\' COLLATE NOCASE)"; $like = '%'.str_replace(['%','_'], ['\\%','\\_'], $q).'%'; $args = [$like, $like]; }
  $links = []; $totalLinks = 0; $allLinksCount = 0; $activeAdsCount = 0;
  try{
    $allLinksCount = (int)$pdo->query("SELECT COUNT(*) FROM links")->fetchColumn();
    $activeAdsCount = (int)$pdo->query("SELECT COUNT(*) FROM ads WHERE active=1")->fetchColumn();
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
  $recent=[]; try{ $recent=$pdo->query("SELECT * FROM clicks_log ORDER BY id DESC LIMIT 10") ->fetchAll(PDO::FETCH_ASSOC); }catch(Exception $e){}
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
        <p class="small muted">Manage links, expiry, click stats and ad slots.</p>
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
      <div class="adminstat"><b><?= number_format($allLinksCount) ?></b><span>links shortened</span></div>
      <div class="adminstat"><b><?= number_format((int)$totalClicks) ?></b><span>total clicks</span></div>
      <div class="adminstat"><b><?= number_format($activeAdsCount) ?></b><span>active ads</span></div>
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
    <div class="tablewrap"><table><thead><tr><th scope="col">Short</th><th scope="col">Clicks</th><th scope="col">Destination</th><th scope="col">Status</th><th scope="col">Created (UTC)</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>
    <?php if(!$links): ?><tr><td colspan="6" class="muted">No links match.</td></tr><?php endif; ?>
    <?php $nowTs = time(); foreach($links as $l):
      $expStr = (string)($l['expires_at'] ?? '');
      $isExpired = $expStr !== '' && strtotime($expStr.' UTC') < $nowTs;
    ?><tr>
      <td><a href="../go.php?c=<?= urlencode($l['code']) ?>" target="_blank" rel="noopener"><?= pretty_base() ? '/'.e($l['code']) : e($l['code']) ?></a></td>
      <td class="num"><?= (int)$l['clicks'] ?></td><td class="small"><?= e(truncate_str($l['long_url'], 80)) ?></td>
      <td class="small"><?= $isExpired ? '<span class="ad-status off">Expired</span>' : ($expStr !== '' ? '<span class="ad-status on">Exp '.e(substr($expStr, 0, 10)).'</span>' : '<span class="ad-status on">Active</span>') ?></td>
      <td class="small"><?= e($l['created_at']) ?></td>
      <td><div class="link-actions">
        <button class="btn small ghost" type="button" data-copy="<?= e(short_url($l['code'])) ?>">Copy</button>
        <?php if($isExpired || $expStr !== ''): ?>
          <form method="post" class="inline-form"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="restore"><input type="hidden" name="code" value="<?= e($l['code']) ?>"><button class="btn small ghost" type="submit">Restore</button></form>
        <?php endif; ?>
        <?php if(!$isExpired): ?>
          <form method="post" class="inline-form"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="expire"><input type="hidden" name="code" value="<?= e($l['code']) ?>"><button class="btn small ghost" type="submit">Expire</button></form>
        <?php endif; ?>
        <form method="post" class="inline-form"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="set_expiry"><input type="hidden" name="code" value="<?= e($l['code']) ?>"><select name="days" class="compact-select" aria-label="Expiry for <?= e($l['code']) ?>"><option value="1">+1d</option><option value="7">+7d</option><option value="30">+30d</option><option value="90">+90d</option><option value="never">Never</option></select><button class="btn small ghost" type="submit">Set</button></form>
        <form method="post" class="inline-form" data-confirm="Delete this link?"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="delete"><input type="hidden" name="code" value="<?= e($l['code']) ?>"><button class="btn small ghost" type="submit">Delete</button></form>
      </div></td>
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
    <?php $ads=[]; try{ $ads=$pdo->query("SELECT id,kind,media_url,link_url,link_urls,title,html,sort_order,active,created_at FROM ads ORDER BY sort_order ASC, id ASC")->fetchAll(PDO::FETCH_ASSOC); }catch(Exception $e){} ?>
    <?php foreach($ads as $ad): ?>
    <div class="glass ad-card">
      <div class="ad-head">
        <span class="small muted">Ad #<?= (int)$ad['id'] ?> (order <?= (int)$ad['sort_order'] ?>) · <?= e($ad['created_at']) ?> · <?= $ad['active']?'<span class="ad-status on">active</span>':'<span class="ad-status off">inactive</span>' ?></span>
        <div class="ad-actions">
          <form method="post" class="inline-form"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_toggle"><input type="hidden" name="ad_id" value="<?= (int)$ad['id'] ?>"><button class="btn small ghost" type="submit"><?= $ad['active']?'Disable':'Enable' ?></button></form>
          <form method="post" class="inline-form" data-confirm="Delete this ad?"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_delete"><input type="hidden" name="ad_id" value="<?= (int)$ad['id'] ?>"><button class="btn small ghost" type="submit">Delete</button></form>
        </div>
      </div>
      <?php $aid = (int)$ad['id'];
      $extraUrls = [];
      if(!empty($ad['link_urls'])){
        $decodedUrls = json_decode((string)$ad['link_urls'], true);
        if(is_array($decodedUrls)){
          foreach($decodedUrls as $u){
            if(is_string($u) && $u !== '' && $u !== (string)($ad['link_url'] ?? '')) $extraUrls[] = $u;
          }
        }
      } ?>
      <form method="post" style="margin-top:10px"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_update"><input type="hidden" name="ad_id" value="<?= $aid ?>">
        <label for="ad-kind-<?= $aid ?>">Kind (auto-detect from media URL when set to auto)</label>
        <select id="ad-kind-<?= $aid ?>" name="ad_kind">
          <option value="auto" <?= ($ad['kind'] ?? '')==='auto' ? 'selected' : '' ?>>auto (detect from URL)</option>
          <?php foreach(['html','video','image'] as $k): ?>
            <option value="<?= e($k) ?>" <?= ($ad['kind'] ?? 'html')===$k?'selected':'' ?>><?= e($k) ?></option>
          <?php endforeach; ?>
        </select>
        <label for="ad-order-<?= $aid ?>">Display order</label>
        <input type="number" id="ad-order-<?= $aid ?>" name="ad_sort_order" value="<?= (int)$ad['sort_order'] ?>">
        <label for="ad-media-<?= $aid ?>">Media URL (video/image/banner/poster)</label>
        <input type="url" id="ad-media-<?= $aid ?>" name="ad_media_url" value="<?= e($ad['media_url'] ?? '') ?>" placeholder="https://example.com/media.mp4">
        <label for="ad-link-<?= $aid ?>">Click URL (optional, first target)</label>
        <input type="url" id="ad-link-<?= $aid ?>" name="ad_link_url" value="<?= e($ad['link_url'] ?? '') ?>" placeholder="https://example.com/landing">
        <label for="ad-links-<?= $aid ?>">More click URLs (one per line, comma or space separated; every link shows on the Ads page)</label>
        <textarea id="ad-links-<?= $aid ?>" name="ad_link_urls" rows="2" placeholder="https://example.com/landing&#10;https://example.com/offer"><?= e(implode("\n", $extraUrls)) ?></textarea>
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
      <form method="post"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_add"><input type="hidden" name="batch" value="1">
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
        header('Location: index.php', true, 303); exit;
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
