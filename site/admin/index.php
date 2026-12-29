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
  return $isHashReal ? password_verify($p, $hash) : hash_equals(ADMIN_DEFAULT_PASS, $p);
};

if(!empty($_SESSION['admin'])){
  if($_SERVER['REQUEST_METHOD']==='POST'){
    if(!csrf_check()){ $err='Security token expired. Reload the page and try again.'; }
    else {
      $a = post_str('action');
      if($a==='logout'){ unset($_SESSION['admin']); session_regenerate_id(true); header('Location: index.php'); exit; }
      if($a==='delete' && post_str('code')!==''){ $c = post_str('code'); $pdo->prepare("DELETE FROM links WHERE code=?")->execute([$c]); $pdo->prepare("DELETE FROM clicks_log WHERE code=? COLLATE NOCASE")->execute([$c]); $msg='Link deleted.'; }
      if($a==='ad_add'){
        $kind = post_str('ad_kind');
        $media = substr(post_str('ad_media_url'),0,2000);
        $link = substr(post_str('ad_link_url'),0,2000);
        $title = substr(post_str('ad_title'),0,200);
        $html = substr(post_str('ad_html'),0,20000);
        // Auto-detect ad kind from media URL extension when not explicitly chosen.
        if($media !== '' && $kind === 'html' && trim($html)===''){
          if(preg_match('#\.(mp4|webm|ogg|mov)(\?|$)#i', $media)) $kind = 'video';
          elseif(preg_match('#\.(jpe?g|png|gif|webp|svg|bmp)(\?|$)#i', $media)) $kind = 'image';
        }
        if(!in_array($kind, ['html','video','image'], true)) $kind='html';
        $badUrl = false;
        if($kind !== 'html'){
          if($media !== '' && !preg_match('#^https?://#i', $media)) $badUrl = true;
          if($link !== '' && !preg_match('#^https?://#i', $link)) $badUrl = true;
        }
        if($badUrl){ $err='Media and click URLs must start with http:// or https://.'; }
        elseif($kind === 'html'){
          if(trim($html)==='') { $err='Ad HTML cannot be empty.'; }
          else {
            $pdo->prepare("INSERT INTO ads(kind,media_url,link_url,title,html,sort_order,active) VALUES(?,?,?,?,?,?,1)")->execute([$kind,null,null,null,$html,(int)($pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM ads")->fetchColumn())]);
            $msg='Ad added.';
          }
        } else {
          if(trim($media)==='') { $err='Media URL cannot be empty.'; }
          else {
            $pdo->prepare("INSERT INTO ads(kind,media_url,link_url,title,html,sort_order,active) VALUES(?,?,?,?,?,?,1)")->execute([$kind,$media,$link,$title,'',(int)($pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM ads")->fetchColumn())]);
            $msg='Ad added.';
          }
        }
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
        $kind = post_str('ad_kind');
        $media = substr(post_str('ad_media_url'),0,2000);
        $link = substr(post_str('ad_link_url'),0,2000);
        $title = substr(post_str('ad_title'),0,200);
        $html = substr(post_str('ad_html'),0,20000);
        // Auto-detect ad kind from media URL extension when not explicitly chosen.
        if($media !== '' && $kind === 'html' && trim($html)===''){
          if(preg_match('#\.(mp4|webm|ogg|mov)(\?|$)#i', $media)) $kind = 'video';
          elseif(preg_match('#\.(jpe?g|png|gif|webp|svg|bmp)(\?|$)#i', $media)) $kind = 'image';
        }
        if(!in_array($kind, ['html','video','image'], true)) $kind='html';
        $badUrl = false;
        if($kind !== 'html'){
          if($media !== '' && !preg_match('#^https?://#i', $media)) $badUrl = true;
          if($link !== '' && !preg_match('#^https?://#i', $link)) $badUrl = true;
        }
        if($badUrl){ $err='Media and click URLs must start with http:// or https://.'; }
        elseif($kind === 'html'){
          if(trim($html)==='') { $err='Ad HTML cannot be empty.'; }
          else { $pdo->prepare("UPDATE ads SET kind=?,media_url=NULL,link_url=NULL,title=NULL,html=? WHERE id=?")->execute([$kind,$html,$id]); $msg='Ad updated.'; }
        } else {
          if(trim($media)==='') { $err='Media URL cannot be empty.'; }
          else { $pdo->prepare("UPDATE ads SET kind=?,media_url=?,link_url=?,title=?,html='' WHERE id=?")->execute([$kind,$media,$link,$title,$id]); $msg='Ad updated.'; }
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
  <title>Admin — <?= e(SITE_NAME) ?></title><link rel="stylesheet" href="../assets/css/style.css?v=<?= (int)(@filemtime(__DIR__.'/../assets/css/style.css') ?: 1) ?>"></head><body>
  <div class="adminwrap">
    <h1 style="font-size:2rem">Admin Panel <span class="gold">🪔</span></h1>
    <div class="adminnav">
      <button class="hamburger" type="button" aria-label="Toggle admin menu" aria-expanded="false" onclick="var n=document.querySelector('.adminnav-links');n.classList.toggle('open');this.setAttribute('aria-expanded',n.classList.contains('open')?'true':'false');">☰</button>
      <div class="adminnav-links" onclick="if(event.target.tagName==='A'){var n=document.querySelector('.adminnav-links');n.classList.remove('open');var h=document.querySelector('.adminnav .hamburger');if(h)h.setAttribute('aria-expanded','false');}">
        <a href="../index.php">← Site</a>
        <a href="analytics.php">Analytics</a>
        <form method="post" style="display:inline"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="logout"><button class="btn small ghost" type="submit" style="padding:2px 8px">Logout</button></form>
      </div>
    </div>
    <?php if($msg) echo '<div class="ok">'.e($msg).'</div>'; if($err) echo '<div class="err">'.e($err).'</div>'; ?>
    <div class="stats"><div class="stat"><b><?= number_format((int)$totalLinks) ?></b><span>links</span></div><div class="stat"><b><?= number_format((int)$totalClicks) ?></b><span>clicks</span></div></div>

    <h2 style="margin-top:34px">Settings</h2>
    <div class="glass" style="padding:18px">
      <form method="post"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="pretty">
        <label style="margin-top:0"><input type="checkbox" name="pretty" value="1" <?= pretty_base()?'checked':'' ?> style="width:auto;min-width:0"> Pretty links <code>/CODE</code> (needs Apache .htaccess rewrites; turn OFF if links 404 on your host, <code>/go.php?c=CODE</code> always works) <button class="btn small" type="submit">Save</button></label>
      </form>
      <form method="post" style="margin-top:14px"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="pass">
        <label for="curpass">Current password</label><input type="password" id="curpass" name="curpass" required autocomplete="current-password">
        <label for="newpass">New admin password (min 10)</label><input type="password" id="newpass" name="newpass" required autocomplete="new-password">
        <p><button class="btn small" type="submit">Change password</button></p></form>
    </div>

    <h2 style="margin-top:34px">Top links</h2>
    <div class="tablewrap"><table><thead><tr><th>Code</th><th>Clicks</th><th>URL</th></tr></thead><tbody>
    <?php if(!$top): ?><tr><td colspan="3" class="muted">No links yet.</td></tr><?php endif; ?>
    <?php foreach($top as $t): ?><tr><td><code><?= e($t['code']) ?></code></td><td><?= (int)$t['clicks'] ?></td><td class="small"><?= e(truncate_str($t['long_url'], 80)) ?></td></tr><?php endforeach; ?>
    </tbody></table></div>

    <h2 style="margin-top:34px">All links</h2>
    <form method="get" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px">
      <label class="skip" for="q">Search links</label>
      <input type="text" id="q" name="q" value="<?= e($q) ?>" placeholder="Search code or destination URL…" style="max-width:360px">
      <button class="btn small" type="submit">Search</button>
    </form>
    <p class="small muted">Showing <?= $totalLinks ? ($off + 1) : 0 ?>–<?= min($off + $per, $totalLinks) ?> of <?= number_format($totalLinks) ?> links (page <?= $page ?>/<?= $pages ?>)</p>
    <div class="tablewrap"><table><thead><tr><th>Short</th><th>Clicks</th><th>Destination</th><th>Created (UTC)</th><th></th></tr></thead><tbody>
    <?php if(!$links): ?><tr><td colspan="5" class="muted">No links match.</td></tr><?php endif; ?>
    <?php foreach($links as $l): ?><tr>
      <td><a href="../go.php?c=<?= urlencode($l['code']) ?>" target="_blank" rel="noopener">/<?= e($l['code']) ?></a></td>
      <td><?= (int)$l['clicks'] ?></td><td class="small"><?= e(truncate_str($l['long_url'], 90)) ?></td><td class="small"><?= e($l['created_at']) ?></td>
      <td><form method="post" onsubmit="return confirm('Delete this link?')"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="delete"><input type="hidden" name="code" value="<?= e($l['code']) ?>"><button class="btn small ghost" type="submit">Delete</button></form></td>
    </tr><?php endforeach; ?>
    </tbody></table></div>
    <p><?php if($page > 1): ?><a class="btn small ghost" href="?page=<?= $page - 1 ?><?= $qUrl ?>">← Prev</a> <?php endif; ?><?php if($page < $pages): ?><a class="btn small ghost" href="?page=<?= $page + 1 ?><?= $qUrl ?>">Next →</a><?php endif; ?></p>

    <h2 style="margin-top:34px">Recent clicks</h2>
    <div class="tablewrap"><table><thead><tr><th>Code</th><th>IP</th><th>Time (UTC)</th><th>Referer</th></tr></thead><tbody>
    <?php if(!$recent): ?><tr><td colspan="4" class="muted">No clicks logged yet.</td></tr><?php endif; ?>
    <?php foreach($recent as $r): ?><tr><td><?= e($r['code']) ?></td><td><?= e($r['ip']) ?></td><td class="small"><?= e($r['created_at']) ?></td><td class="small"><?= e($r['referer'] ?? '') ?></td></tr><?php endforeach; ?>
    </tbody></table></div>

    <h2 style="margin-top:34px">Ads (HTML allowed — admin only)</h2>
    <p class="small muted">Multiple ads render on the Ads page in order. Add, edit, toggle or delete below.</p>
    <?php $ads=[]; try{ $ads=$pdo->query("SELECT id,kind,media_url,link_url,title,html,active,created_at FROM ads ORDER BY sort_order ASC, id ASC")->fetchAll(PDO::FETCH_ASSOC); }catch(Exception $e){} ?>
    <?php foreach($ads as $ad): ?>
    <div class="glass" style="padding:14px;margin-bottom:12px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <span class="small muted">Ad #<?= (int)$ad['id'] ?> · <?= e($ad['created_at']) ?> · <?= $ad['active']?'<span style=color:#4ADE80>active</span>':'<span style=color:#FF7A90>inactive</span>' ?></span>
        <div style="display:flex;gap:8px">
          <form method="post" style="display:inline"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_toggle"><input type="hidden" name="ad_id" value="<?= (int)$ad['id'] ?>"><button class="btn small ghost" type="submit"><?= $ad['active']?'Disable':'Enable' ?></button></form>
          <form method="post" style="display:inline" onsubmit="return confirm('Delete this ad?')"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_delete"><input type="hidden" name="ad_id" value="<?= (int)$ad['id'] ?>"><button class="btn small ghost" type="submit">Delete</button></form>
        </div>
      </div>
      <form method="post" style="margin-top:10px"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_update"><input type="hidden" name="ad_id" value="<?= (int)$ad['id'] ?>">
        <label>Kind</label>
        <select name="ad_kind">
          <?php foreach(['html','video','image'] as $k): ?>
            <option value="<?= e($k) ?>" <?= ($ad['kind'] ?? 'html')===$k?'selected':'' ?>><?= e($k) ?></option>
          <?php endforeach; ?>
        </select>
        <label>Media URL (video/image/banner/poster)</label>
        <input type="url" name="ad_media_url" value="<?= e($ad['media_url'] ?? '') ?>" placeholder="https://example.com/media.mp4">
        <label>Click URL (optional)</label>
        <input type="url" name="ad_link_url" value="<?= e($ad['link_url'] ?? '') ?>" placeholder="https://example.com/landing">
        <label>Title (optional)</label>
        <input type="text" name="ad_title" value="<?= e($ad['title'] ?? '') ?>" placeholder="Ad title">
        <label>Raw HTML (used when kind=html)</label>
        <textarea name="ad_html" rows="3"><?= e($ad['html'] ?? '') ?></textarea>
        <p style="margin-top:8px"><button class="btn small" type="submit">Save changes</button></p></form>
    </div>
    <?php endforeach; ?>
    <div class="glass" style="padding:18px;margin-top:14px">
      <h3 style="margin:0 0 10px">Add new ad</h3>
      <form method="post"><input type="hidden" name="csrf" value="<?= e($tok) ?>"><input type="hidden" name="action" value="ad_add">
        <label>Kind</label>
        <select name="ad_kind">
          <?php foreach(['html','video','image'] as $k): ?>
            <option value="<?= e($k) ?>"><?= e($k) ?></option>
          <?php endforeach; ?>
        </select>
        <label>Media URL (video/image/banner/poster)</label>
        <input type="url" name="ad_media_url" placeholder="https://example.com/media.mp4">
        <label>Click URL (optional)</label>
        <input type="url" name="ad_link_url" placeholder="https://example.com/landing">
        <label>Title (optional)</label>
        <input type="text" name="ad_title" placeholder="Ad title">
        <label>Raw HTML (used when kind=html)</label>
        <textarea name="ad_html" rows="4" placeholder="<strong>Advertisement</strong> — your banner here."></textarea>
        <p style="margin-top:10px"><button class="btn small" type="submit">Add ad</button></p></form>
    </div>
  </div>
  <script>
  (function(){
    function detectKind(url){
      if(!url) return '';
      if(/\.(mp4|webm|ogg|mov)(\?|$)/i.test(url)) return 'video';
      if(/\.(jpe?g|png|gif|webp|svg|bmp)(\?|$)/i.test(url)) return 'image';
      return '';
    }
    document.querySelectorAll('input[name="ad_media_url"]').forEach(function(inp){
      inp.addEventListener('input', function(){
        var form = inp.closest('form');
        if(!form) return;
        var sel = form.querySelector('select[name="ad_kind"]');
        if(!sel) return;
        var k = detectKind(inp.value.trim());
        if(k && (sel.value === 'html' || sel.value === '')){ sel.value = k; }
      });
    });
  })();
  </script>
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
<title>Admin Login — <?= e(SITE_NAME) ?></title><link rel="stylesheet" href="../assets/css/style.css?v=<?= (int)(@filemtime(__DIR__.'/../assets/css/style.css') ?: 1) ?>"></head><body>
<div class="wrap" style="max-width:520px;padding:80px 20px">
  <div class="glass" style="padding:26px"><h1 style="font-size:1.8rem">Admin Login 🪔</h1>
  <?php if($err) echo '<div class="err">'.e($err).'</div>'; ?>
  <?php if(!$isHashReal) echo '<div class="err">No custom password set yet. Default works once — log in, change it in Settings, then delete install.php.</div>'; ?>
  <form method="post"><input type="hidden" name="csrf" value="<?= e($tok) ?>">
  <label for="user">Username</label><input type="text" id="user" name="user" required value="admin" autocomplete="username">
  <label for="pass">Password</label><input type="password" id="pass" name="pass" required autocomplete="current-password">
  <p><button class="btn" type="submit" name="login" value="1">Login</button></p></form>
  <p class="small"><a href="../index.php">← Back to site</a></p></div>
</div></body></html>
