<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle='Advertise: '.SITE_NAME;
$pageDesc='Ad slots on Powered by Jay Shree Ganesha: video, image and HTML ads for devotees and link-sharers.';
include __DIR__.'/includes/header.php';
$ads = [];
try{ $ads = db()->query("SELECT id,kind,media_url,link_url,link_urls,title,html FROM ads WHERE active=1 ORDER BY sort_order ASC, id ASC")->fetchAll(PDO::FETCH_ASSOC); }catch(Exception $e){}
function render_ad($a){
  $kind = trim((string)($a['kind'] ?? 'html'));
  $media = safe_http_url($a['media_url'] ?? '');
  $title = trim((string)($a['title'] ?? ''));
  // Auto-detect: a media URL always wins over a stored 'html' kind, and
  // even over a stale video/image kind. Only pure HTML (no media) stays HTML.
  $detected = detect_ad_kind($media);
  if($media !== '' && $detected !== '') $kind = $detected;
  if($media !== '' && $detected === '' && ($kind === 'html' || $kind === 'video' || $kind === 'image')) $kind = 'embed';
  if($kind !== 'video' && $kind !== 'image' && $kind !== 'html' && $kind !== 'embed') $kind = 'html';

  // Click targets: stored multi-links, then link_url, then hrefs inside HTML.
  $targets = ad_link_targets($a);
  $primary = $targets[0] ?? '';
  $html = (string)($a['html'] ?? '');

  // Bare URL typed into the HTML box (no markup) is not a link to print,
  // it is an ad page to show. Embed it in a frame so the ad content itself
  // appears in the slot, with the title as a fallback link underneath.
  if($kind === 'html' && trim($html) !== '' && preg_match('#^\s*https?://\S+\s*$#i', $html)){
    $htmlUrl = trim($html);
    $safeMedia = htmlspecialchars($htmlUrl, ENT_QUOTES, 'UTF-8');
    $safeTitle = htmlspecialchars($title !== '' ? $title : 'Advertisement', ENT_QUOTES, 'UTF-8');
    echo '<iframe class="ad-frame" src="'.$safeMedia.'" title="'.$safeTitle.'" loading="lazy" '
      . 'referrerpolicy="no-referrer-when-downgrade" sandbox="allow-scripts allow-popups allow-same-origin" '
      . 'onload="this.classList.add(\'loaded\')" onerror="this.style.display=\'none\'"></iframe>';
    echo '<p class="ad-frame-link"><a href="'.htmlspecialchars($htmlUrl, ENT_QUOTES, 'UTF-8').'" target="_blank" rel="noopener sponsored">'.$safeTitle.'</a></p>';
    if(count($targets) > 1){
      echo '<div class="ad-links">';
      foreach(array_slice($targets, 1) as $extra){
        echo '<a class="btn small ghost" href="'.htmlspecialchars($extra, ENT_QUOTES, 'UTF-8').'" target="_blank" rel="noopener sponsored">Open link ↗</a>';
      }
      echo '</div>';
    }
    return;
  }

  if($kind === 'html'){
    // Raw admin HTML is trusted and rendered as-is, as before. If it has no
    // links of its own, wrap it in the primary target when one was set.
    // Wrap in the primary target only when the HTML has no links of its own;
    // nesting anchors is invalid, so HTML with hrefs renders as-is.
    if($html !== '' && $primary !== '' && !preg_match('#href\s*=#i', $html)){
      echo '<a href="'.htmlspecialchars($primary, ENT_QUOTES, 'UTF-8').'" target="_blank" rel="noopener sponsored">'.$html.'</a>';
    } else {
      echo $html;
    }
    return;
  }
  // Media URL present but not recognizably an image/video (no media file
  // extension): it is a third-party ad page or scripted creative, not a
  // file. Show it inline in a frame so visitors see the ad itself, instead
  // of a broken <img>/<video> or a bare link.
  if($media !== '' && $detected === '' && $kind === 'embed'){
    $safeMedia = htmlspecialchars($media, ENT_QUOTES, 'UTF-8');
    $safeTitle = htmlspecialchars($title !== '' ? $title : 'Advertisement', ENT_QUOTES, 'UTF-8');
    echo '<iframe class="ad-frame" src="'.$safeMedia.'" title="'.$safeTitle.'" loading="lazy" '
      . 'referrerpolicy="no-referrer-when-downgrade" sandbox="allow-scripts allow-popups allow-same-origin" '
      . 'onload="this.classList.add(\'loaded\')" onerror="this.style.display=\'none\'"></iframe>';
    if($primary !== ''){
      echo '<p class="ad-frame-link"><a href="'.htmlspecialchars($primary, ENT_QUOTES, 'UTF-8').'" target="_blank" rel="noopener sponsored">'.$safeTitle.'</a></p>';
    }
    if(count($targets) > 1){
      echo '<div class="ad-links">';
      foreach(array_slice($targets, 1) as $extra){
        echo '<a class="btn small ghost" href="'.htmlspecialchars($extra, ENT_QUOTES, 'UTF-8').'" target="_blank" rel="noopener sponsored">Open link ↗</a>';
      }
      echo '</div>';
    }
    return;
  }
  if($media === ''){
    echo '<p class="muted">Ad media missing.</p>';
    return;
  }
  // Media that fails to load (dead/protected URL) must not leave a blank
  // slot: fall back to a titled link card so the ad still shows content.
  $safeMedia = htmlspecialchars($media, ENT_QUOTES, 'UTF-8');
  $safeTitle = htmlspecialchars($title !== '' ? $title : 'Advertisement', ENT_QUOTES, 'UTF-8');
  $inner = '';
  if($kind === 'video'){
    $inner = '<video src="'.$safeMedia.'" controls playsinline preload="metadata" style="max-width:100%;height:auto" onerror="this.closest(\'.ad-creative\')?.classList.add(\'media-failed\');this.remove()">'.$safeTitle.'</video>';
  } else {
    $inner = '<img src="'.$safeMedia.'" alt="'.$safeTitle.'" loading="lazy" style="max-width:100%;height:auto" onerror="this.closest(\'.ad-creative\')?.classList.add(\'media-failed\');this.remove()">';
  }
  if($primary !== ''){
    $safeLink = htmlspecialchars($primary, ENT_QUOTES, 'UTF-8');
    echo '<a class="ad-creative" href="'.$safeLink.'" target="_blank" rel="noopener sponsored">'.$inner
      .'<span class="ad-fallback" hidden><strong>'.$safeTitle.'</strong><span class="ad-link-url">'.$safeLink.'</span></span></a>';
  } else {
    echo $inner;
  }
  // Extra click targets: listed under the ad so every link admin added shows.
  if(count($targets) > 1){
    echo '<div class="ad-links">';
    foreach(array_slice($targets, 1) as $extra){
      echo '<a class="btn small ghost" href="'.htmlspecialchars($extra, ENT_QUOTES, 'UTF-8').'" target="_blank" rel="noopener sponsored">Open link ↗</a>';
    }
    echo '</div>';
  }
}
?>
<section class="pagehead"><div class="wrap">
  <p class="kicker">Advertise</p>
  <h1>Blessed <span class="gold">ad slots</span></h1>
  <p class="lede">Video, image, and HTML ads on a fast, mobile-first site. The page detects the format from the URL you paste, and each ad keeps every click link the admin adds.</p>
  <div class="grid" style="margin-top:26px">
    <div class="glass feature"><h3>Video and image</h3><p class="muted">MP4, WebM, JPG, PNG, WebP. Served straight from your URL, format detected automatically.</p></div>
    <div class="glass feature"><h3>Raw HTML</h3><p class="muted">Banner, script, or widget. Admin only, and escaped when edited.</p></div>
    <div class="glass feature"><h3>Many links</h3><p class="muted">One ad can carry multiple click targets. The first wraps the ad, the rest show underneath.</p></div>
  </div>
  <?php if(!$ads): ?>
    <div class="empty-state">
      
      <p>No ads configured yet. Add some in <a href="admin/">Admin → Ads</a> and they will appear here in order.</p>
    </div>
  <?php else: ?>
    <p class="small muted" style="margin-top:28px"><?= count($ads) ?> ad<?= count($ads) === 1 ? '' : 's' ?> live, in display order:</p>
    <?php foreach($ads as $a): ?>
      <div class="adslot"><?php render_ad($a); ?></div>
    <?php endforeach; ?>
  <?php endif; ?>
  <p class="btn-row"><a class="btn" href="shorten.php">Shorten a link →</a> <a class="btn ghost" href="gallery.php">View the darshan →</a></p>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>
