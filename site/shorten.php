<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle='URL Shortener — Free Custom Alias Links | '.SITE_NAME;
$pageDesc='Shorten any long URL instantly with an optional custom alias. Free, no sign-up, click analytics included.';
include __DIR__.'/includes/header.php';
?>
<section style="padding-top:130px"><div class="wrap">
  <p class="kicker">URL Shortener</p><h1 style="font-size:clamp(1.9rem,4vw,3rem)">Shorten any link</h1>
  <p class="lede">Paste a long URL, pick a custom alias if you want, and share the short link. Results appear instantly.</p>
  <div class="glass shortbox card3d">
    <form id="shortenForm" method="post" action="result.php">
      <label for="longUrl">Long URL</label>
      <div class="inputrow">
        <input type="url" id="longUrl" name="url" required placeholder="https://…">
        <label class="skip" for="alias">Custom alias (optional)</label><input type="text" id="alias" name="alias" placeholder="Alias (optional)" maxlength="30" style="max-width:200px">
        <button class="btn" type="submit">Shorten</button>
      </div>
    </form>
    <div id="shortResult" aria-live="polite"></div>
  </div>
  <h2 style="margin-top:36px">Tips</h2>
  <ul class="muted">
    <li>Aliases: letters, numbers, <code>-</code> and <code>_</code>, 3–30 chars. First come, first served.</li>
    <li>Short links redirect (302) and count every click. Manage them in <a href="admin/">Admin</a> (password protected).</li>
    <li>Never expires by default — admin can set expiry per link.</li>
  </ul>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>
