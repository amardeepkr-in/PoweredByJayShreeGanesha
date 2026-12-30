<?php
require_once __DIR__.'/config.php'; require_once __DIR__.'/includes/db.php'; maybe_force_https();
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');
function out($ok, $data, $status = 200){
  http_response_code($ok ? 200 : $status);
  echo json_encode($ok ? array_merge(['ok' => true], $data) : ['ok' => false, 'error' => $data]);
  exit;
}

if($_SERVER['REQUEST_METHOD'] !== 'POST') out(false, 'POST only.', 405);
if(!rate_ok(RATE_LIMIT_PER_MIN)) out(false, 'Too many requests. Wait a minute and try again.', 429);
// CSRF protection: require and validate token from meta header.
$csrfHeader = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
$expected = @csrf_token();
if(!is_string($csrfHeader) || $csrfHeader === '' || !hash_equals($expected, $csrfHeader)) out(false, 'Invalid CSRF token.', 403);

$r = create_link(post_str('url'), post_str('alias'));
if(!$r['ok']) out(false, $r['error'], $r['status']);
out(true, ['short' => $r['short'], 'code' => $r['code'], 'url' => $r['url']]);
