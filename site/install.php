<?php
// One-time setup. LOCKED once a real admin hash exists in DB. Delete this file after use.
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php'; maybe_force_https();
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');
$existing = setting('admin_pass_hash','');
$configHash = defined('ADMIN_PASS_HASH') ? ADMIN_PASS_HASH : '';
$configReal = $configHash !== '' && strpos($configHash,'CHANGE_ME')===false && strlen($configHash)>=20;
$locked = ($existing !== '' && strpos($existing,'CHANGE_ME')===false) || $configReal;
$msg=''; $err='';
$tok = csrf_token();
if($locked){
  $err='Setup is locked: an admin password is already set. Log in at admin/ to change it, and delete install.php from the server.';
} elseif($_SERVER['REQUEST_METHOD']==='POST'){
  if(!csrf_check()){
    $err='Security token expired. Reload the page and try again.';
  } else {
    $pass = post_str('pass'); $pass2 = post_str('pass2');
    if(strlen($pass) < 10) $err='Password must be at least 10 characters.';
    elseif(strlen($pass) > 256) $err='Password must be 256 characters or fewer.';
    elseif($pass !== $pass2) $err='Passwords do not match. Type the same password twice.';
    else { set_setting('admin_pass_hash', password_hash($pass, PASSWORD_DEFAULT)); session_regenerate_id(true); $_SESSION['csrf'] = bin2hex(random_bytes(32)); $msg='Admin password saved. Now DELETE install.php from the server, then log in at admin/.'; $locked = true; }
  }
}
?><!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'self'; form-action 'self'">
<meta name="theme-color" content="#160B28"><meta name="color-scheme" content="dark"><meta name="robots" content="noindex">
<title>Install: PoweredByJayShreeGanesha</title>
<link rel="icon" type="image/svg+xml" href="assets/favicon.svg">
<link rel="stylesheet" href="assets/css/style.css?v=<?= (int)(@filemtime(__DIR__.'/assets/css/style.css') ?: 1) ?>"></head><body>
<div class="auth-wrap">
<div class="glass auth-card">
  <p class="hero-badge">One-time setup</p>
  <h1>Set the <span class="gold">admin password</span></h1>
  <p class="muted">This page locks itself the moment a password is saved. Then delete <code>install.php</code> from the server.</p>
<?php if($msg) echo '<div class="ok" role="status">'.e($msg).'</div>'; if($err) echo '<div class="err" role="alert">'.e($err).'</div>'; ?>
<?php if(!$locked): ?>
<form method="post"><input type="hidden" name="csrf" value="<?= e($tok) ?>">
<label for="pass">New admin password (min 10)</label><input type="password" id="pass" name="pass" required minlength="10" autocomplete="new-password">
<label for="pass2">Repeat password</label><input type="password" id="pass2" name="pass2" required minlength="10" autocomplete="new-password">
<p style="margin-top:18px"><button class="btn" type="submit">Save password</button></p></form>
<?php endif; ?>
<p class="small muted">Username stays <code>admin</code>. Use a long, unique password. This is the only gate on the panel.</p>
<p class="btn-row"><a href="index.php">← Home</a> · <a href="admin/">Admin login →</a></p>
</div></div></body></html>
