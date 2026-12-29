<?php require_once __DIR__.'/../config.php'; require_once __DIR__.'/../includes/db.php'; maybe_force_https();
// Per-page canonical (index.php collapses to /). Pages may set $pageCanonical.
$script = basename($_SERVER['SCRIPT_NAME'] ?? 'index.php');
$canonPath = $pageCanonical ?? ($script === 'index.php' ? '/' : '/'.$script);
$canonHost = effective_host() !== '' ? effective_host() : 'pbjsg.freedev.app';
$canonScheme = (defined('FORCE_HTTPS') && FORCE_HTTPS) ? 'https://' : 'http://';
$canonical = $canonScheme.$canonHost.$canonPath;
// Cache-bust CSS/JS by mtime so the 7-day static cache never serves stale assets after a deploy.
$vCss = @filemtime(__DIR__.'/../assets/css/style.css') ?: 1;
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($pageTitle ?? SITE_NAME) ?></title>
<meta name="description" content="<?= e($pageDesc ?? 'Powered by Jay Shree Ganesha — free URL shortener with blessings, 3D darshan gallery and ads.') ?>">
<meta name="theme-color" content="#12081F">
<link rel="icon" type="image/webp" href="assets/img/ganesh-01-thumb.webp">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: https: blob:; media-src 'self' https: blob:; connect-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'self'; form-action 'self'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta property="og:title" content="<?= e($pageTitle ?? SITE_NAME) ?>">
<meta property="og:description" content="<?= e($pageDesc ?? 'Powered by Jay Shree Ganesha — free URL shortener with blessings, 3D darshan gallery and ads.') ?>">
<meta property="og:type" content="website">
<meta property="og:url" content="<?= e($canonical) ?>">
<meta property="og:image" content="<?= e($canonScheme.$canonHost.'/assets/img/ganesh-01-card.webp') ?>">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:locale" content="en_US">
<link rel="canonical" href="<?= e($canonical) ?>">
<meta name="csrf-token" content="<?= e(csrf_token()) ?>">
<?php if($script === 'index.php'): ?><link rel="preload" as="image" imagesrcset="assets/img/ganesh-01-card.webp 800w, assets/img/ganesh-01-full.webp 1600w" imagesizes="100vw" fetchpriority="high"><?php endif; ?>
<?php
// Structured data (JSON-LD). Pages may override $jsonLd; default is WebSite.
if(!isset($jsonLd)){
  $jsonLd = [
    '@context' => 'https://schema.org',
    '@type' => 'WebSite',
    'name' => SITE_NAME,
    'url' => $canonScheme.$canonHost.'/',
    'description' => 'Free URL shortener with a 3D Ganesha darshan gallery.',

  ];
}
?>
<script type="application/ld+json"><?= json_encode($jsonLd, JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE) ?></script>
<link rel="stylesheet" href="assets/css/style.css?v=<?= (int)$vCss ?>">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="topbar"><div class="wrap">
  <a class="brand" href="index.php">🪔 Powered by <span>Jay Shree Ganesha</span></a>
  <button class="hamburger" type="button" aria-label="Toggle menu" aria-expanded="false" onclick="var n=document.querySelector('.topbar nav');n.classList.toggle('open');this.setAttribute('aria-expanded',n.classList.contains('open')?'true':'false');">☰</button>
  <nav aria-label="Primary" onclick="if(event.target.tagName==='A'){var n=document.querySelector('.topbar nav');n.classList.remove('open');var h=document.querySelector('.topbar .hamburger');if(h)h.setAttribute('aria-expanded','false');}">
    <a href="index.php">Home</a><a href="shorten.php">URL Shortener</a><a href="gallery.php">3D Darshan</a><a href="about.php">About</a><a href="ads.php">Advertise</a>
  </nav>
</div></header>
<main id="main">
