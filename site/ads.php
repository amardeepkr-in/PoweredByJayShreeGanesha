<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle='Advertise: '.SITE_NAME;
$pageDesc='Ad slots on Powered by Jay Shree Ganesha: video, image and HTML ads for devotees and link-sharers.';
include __DIR__.'/includes/header.php';
$ads = [];
try{ $ads = db()->query("SELECT id,kind,media_url,link_url,link_urls,title,html FROM ads WHERE active=1 ORDER BY sort_order ASC, id ASC")->fetchAll(PDO::FETCH_ASSOC); }catch(Exception $e){}
// Embed a third-party ad page directly in the slot, visible with no click.
// The frame is rendered UNDER a transparent click layer (the <a>), so a
// click anywhere on the slot always opens the ad's destination in a new
// tab. A link wrapping the iframe never receives clicks (the iframe
// swallows every pointer event), and these networks' tracker pages render
// no clickable element of their own, so the overlay is what makes the
// slot open at all. The frame keeps loading eagerly and can still redirect
// inside itself when not clicked: allow-forms is required for their
// auto-submitted hidden redirect form, and allow-top-navigation lets the
// ad page navigate the parent when it wants to. The sandbox blocks
// allow-same-origin, so a frame cannot read the parent page.
function ad_embed($url, $title, $targets){
  $safeMedia = htmlspecialchars($url, ENT_QUOTES, 'UTF-8');
  $safeTitle = htmlspecialchars($title !== '' ? $title : 'Advertisement', ENT_QUOTES, 'UTF-8');
  $primary = $targets[0] ?? $url;
  echo '<div class="ad-frame-wrap">';
  echo '<iframe class="ad-frame" src="'.$safeMedia.'" title="'.$safeTitle.'" loading="eager" '
    . 'referrerpolicy="no-referrer-when-downgrade" sandbox="allow-scripts allow-forms allow-top-navigation"></iframe>';
  echo '<a class="ad-click-layer" href="'.htmlspecialchars($primary, ENT_QUOTES, 'UTF-8').'" target="_blank" rel="noopener sponsored"><span class="sr-only">Open ad: '.$safeTitle.' (opens in new tab)</span></a>';
  echo '</div>';
  if(count($targets) > 1){
    echo '<div class="ad-links">';
    foreach(array_slice($targets, 1) as $extra){
      echo '<a class="btn small ghost" href="'.htmlspecialchars($extra, ENT_QUOTES, 'UTF-8').'" target="_blank" rel="noopener sponsored">Open link ↗</a>';
    }
    echo '</div>';
  }
}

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
    ad_embed($htmlUrl, $title, $targets);
    return;
  }

  if($kind === 'html'){
    // Single-link HTML (e.g. one <a href> pasted by the admin) is an ad
    // page, not a clickable title: embed the target directly so the ad
    // content is visible with no click needed. Richer HTML (images, scripts,
    // several links) is rendered as-is. Wrap in the primary target only
    // when the HTML has no links of its own; nesting anchors is invalid.
    if(preg_match('#^\s*<a\s[^>]*href\s*=\s*["\'](https?://[^"\']+)["\'][^>]*>(?:(?!<a\b).)*?</a>\s*$#is', $html, $m)){
      ad_embed($m[1], $title, $targets);
      return;
    }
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
    ad_embed($media, $title, $targets);
    return;
  }
  if($media === ''){
    // No media URL but a click target was set: embed the target directly.
    if($primary !== ''){ ad_embed($primary, $title, $targets); return; }
    echo '<p class="muted">Ad media missing.</p>';
    return;
  }
  // Media that fails to load (dead/protected URL) must not leave a blank
  // slot: fall back to a titled link card so the ad still shows content.
  $safeMedia = htmlspecialchars($media, ENT_QUOTES, 'UTF-8');
  $safeTitle = htmlspecialchars($title !== '' ? $title : 'Advertisement', ENT_QUOTES, 'UTF-8');
  $inner = '';
  if($kind === 'video'){
    $inner = '<video src="'.$safeMedia.'" width="1280" height="720" controls playsinline preload="metadata">'.$safeTitle.'</video>';
  } else {
    $inner = '<img src="'.$safeMedia.'" alt="'.$safeTitle.'" width="1200" height="630" loading="lazy" decoding="async">';
  }
  if($primary !== ''){
    $safeLink = htmlspecialchars($primary, ENT_QUOTES, 'UTF-8');
    echo '<a class="ad-creative" href="'.$safeLink.'" target="_blank" rel="noopener sponsored">'.$inner
      .'<span class="ad-fallback" hidden><strong>'.$safeTitle.'</strong><span class="ad-link-url">'.$safeLink.'</span></span></a>';
  } else {
    echo '<div class="ad-creative">'.$inner.'<span class="ad-fallback" hidden><strong>'.$safeTitle.'</strong></span></div>';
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
  <h1 class="sr-only">Advertise with <?= e(SITE_NAME) ?></h1>
  <?php if(!$ads): ?>
    <div class="empty-state">
      <p>No ads configured yet. Add some in <a href="admin/">Admin → Ads</a> and they will appear here in order.</p>
    </div>
  <?php else: ?>
    <?php foreach($ads as $a): ?>
      <div class="adslot"><?php render_ad($a); ?></div>
    <?php endforeach; ?>
  <?php endif; ?>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>
