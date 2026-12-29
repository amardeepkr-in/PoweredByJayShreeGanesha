<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle='Advertise — '.SITE_NAME;
include __DIR__.'/includes/header.php';
$ads = [];
try{ $ads = db()->query("SELECT id,kind,media_url,link_url,title,html FROM ads WHERE active=1 ORDER BY sort_order ASC, id ASC")->fetchAll(PDO::FETCH_ASSOC); }catch(Exception $e){}
function render_ad($a){
  $kind = $a['kind'] ?? 'html';
  $media = trim((string)($a['media_url'] ?? ''));
  if($media !== '' && !preg_match('#^https?://#i', $media)) $media = '';
  // Auto-detect kind from media URL if stored kind is html but media looks like media.
  if($media !== '' && $kind === 'html'){
    if(preg_match('#\.(mp4|webm|ogg|mov)(\?|$)#i', $media)) $kind = 'video';
    elseif(preg_match('#\.(jpe?g|png|gif|webp|svg|bmp)(\?|$)#i', $media)) $kind = 'image';
  }
  $link = trim((string)($a['link_url'] ?? ''));
  if($link !== '' && !preg_match('#^https?://#i', $link)) $link = '';
  $title = trim((string)($a['title'] ?? ''));
  if($kind === 'html'){
    echo $a['html'];
    return;
  }
  if($media === ''){
    echo '<p class="muted">Ad media missing.</p>';
    return;
  }
  $safeMedia = htmlspecialchars($media, ENT_QUOTES, 'UTF-8');
  $safeTitle = htmlspecialchars($title !== '' ? $title : 'Advertisement', ENT_QUOTES, 'UTF-8');
  $inner = '';
  if($kind === 'video'){
    $inner = '<video src="'.$safeMedia.'" controls playsinline preload="metadata" style="max-width:100%;height:auto">'.$safeTitle.'</video>';
  } else {
    $inner = '<img src="'.$safeMedia.'" alt="'.$safeTitle.'" style="max-width:100%;height:auto">';
  }
  if($link !== ''){
    $safeLink = htmlspecialchars($link, ENT_QUOTES, 'UTF-8');
    echo '<a href="'.$safeLink.'" target="_blank" rel="noopener sponsored">'.$inner.'</a>';
  } else {
    echo $inner;
  }
}
?>
<section style="padding-top:130px"><div class="wrap">
  <p class="kicker">Advertise</p><h1 style="font-size:clamp(1.9rem,4vw,3rem)">Blessed ad slots</h1>
  <p class="lede">Reach devotees and link-sharers in a clean, fast, mobile-first site. Slots support direct media links (video, image, banner, poster) or raw HTML. No rebuild needed.</p>
  <?php if(!$ads): ?>
    <p class="muted">No ads configured yet. Add some in Admin → Ads.</p>
  <?php else: foreach($ads as $a): ?>
    <div class="adslot" style="margin:20px 0"><?php render_ad($a); ?></div>
  <?php endforeach; endif; ?>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>