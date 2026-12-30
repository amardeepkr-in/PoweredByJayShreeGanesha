<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php';
$pageTitle='URL Shortener: Free Custom Alias Links | '.SITE_NAME;
$pageDesc='Shorten any long URL with an optional custom alias. Free, no sign-up, click analytics included.';
include __DIR__.'/includes/header.php';
?>
<section class="pagehead"><div class="wrap">
  <p class="kicker">URL Shortener</p><h1 style="font-size:clamp(1.9rem,4vw,3rem)">Shorten any link</h1>
  <p class="lede">Paste a long URL, pick a custom alias if you want, and share the short link. The result appears on this page, no redirect.</p>
  <div class="glass shortbox card3d">
    <form id="shortenForm" method="post" action="result.php" data-pretty="<?= pretty_base() ? '1' : '0' ?>">
      <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
      <label for="longUrl">Long URL</label>
      <div class="inputrow">
        <input type="url" id="longUrl" name="url" required placeholder="https://example.com/very-long-link…" autocomplete="off" autocapitalize="off" spellcheck="false">
        <label class="skip" for="alias">Custom alias (optional)</label><input type="text" id="alias" name="alias" class="alias-input" placeholder="Alias… e.g. my-link" maxlength="30" autocomplete="off" autocapitalize="off" spellcheck="false" pattern="[A-Za-z0-9_\-]{3,30}" title="3–30 letters, numbers, - or _">
        <button class="btn" type="submit">Shorten</button>
      </div>
      <div class="preview" id="aliasPreview" aria-live="polite"></div>
    </form>
    <div id="shortResult" aria-live="polite"></div>
    <div class="recent" id="recentLinks" hidden></div>
  </div>
  <h2 style="margin-top:36px">Tips</h2>
  <ul class="muted">
    <li>Aliases: letters, numbers, <code>-</code> and <code>_</code>, 3–30 chars. First come, first served.</li>
    <li>Short links redirect (302) and count every click. Manage them in <a href="admin/">Admin</a> (password protected).</li>
    <li>Never expires by default. Admin can set an expiry per link.</li>
  </ul>
</div></section>
<?php include __DIR__.'/includes/footer.php'; ?>
