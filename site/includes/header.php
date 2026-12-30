<?php if(basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)){ http_response_code(403); exit; }
require_once __DIR__.'/../config.php'; require_once __DIR__.'/../includes/db.php'; maybe_force_https();
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');
$_csrfTok = csrf_token();
// Per-page canonical (index.php collapses to /). Pages may set $pageCanonical.
$script = basename($_SERVER['SCRIPT_NAME'] ?? 'index.php');
$canonPath = $pageCanonical ?? ($script === 'index.php' ? '/' : '/'.$script);
$canonHost = effective_host() !== '' ? effective_host() : 'pbjsg.freedev.app';
$canonScheme = (defined('FORCE_HTTPS') && FORCE_HTTPS) ? 'https://' : ((!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https://' : 'http://');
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
<meta name="description" content="<?= e($pageDesc ?? 'Powered by Jay Shree Ganesha: free URL shortener with a 3D darshan gallery and ads.') ?>">
<meta name="theme-color" content="#160B28">
<meta name="color-scheme" content="dark">
<link rel="icon" type="image/svg+xml" href="assets/favicon.svg">
<link rel="icon" type="image/webp" href="assets/img/ganesh-01-thumb.webp">
<link rel="apple-touch-icon" href="assets/img/ganesh-01-thumb.webp">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: https: blob:; media-src 'self' https: blob:; connect-src 'self' blob:; frame-src https:; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'self'; form-action 'self'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta property="og:title" content="<?= e($pageTitle ?? SITE_NAME) ?>">
<meta property="og:description" content="<?= e($pageDesc ?? 'Powered by Jay Shree Ganesha: free URL shortener with a 3D darshan gallery and ads.') ?>">
<meta property="og:type" content="website">
<meta property="og:url" content="<?= e($canonical) ?>">
<meta property="og:image" content="<?= e($canonScheme.$canonHost.'/assets/img/ganesh-01-card.webp') ?>">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:locale" content="en_US">
<link rel="canonical" href="<?= e($canonical) ?>">
<meta name="csrf-token" content="<?= e($_csrfTok) ?>">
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
<script type="application/ld+json"><?= json_encode($jsonLd, JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE|JSON_HEX_TAG) ?></script>
<link rel="stylesheet" href="assets/css/style.css?v=<?= (int)$vCss ?>">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="topbar"><div class="wrap">
  <a class="brand" href="index.php"><span class="brand-dot" aria-hidden="true"></span>Powered by <span>Jay Shree Ganesha</span></a>
  <button class="hamburger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="primaryNav">☰</button>
  <nav id="primaryNav" aria-label="Primary">
    <?php $nav=[['index.php','Home'],['shorten.php','URL Shortener'],['gallery.php','3D Darshan'],['about.php','About'],['ads.php','Advertise']]; foreach($nav as [$href,$label]): ?>
    <a href="<?= e($href) ?>" <?= $script===$href?'class="active" aria-current="page"':'' ?>><?= e($label) ?></a>
    <?php endforeach; ?>
  </nav>
</div></header>
<main id="main">
