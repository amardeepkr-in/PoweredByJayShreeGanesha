<?php
if(basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)){ http_response_code(403); exit; }
// PoweredByJayShreeGanesha: config. DB auto-creates via SQLite in data/ (web-blocked, see .htaccess + index guards).
define('SITE_NAME', 'Powered by Jay Shree Ganesha');
define('SITE_TAGLINE', 'Shrink the link. Keep the blessing.');
// Prefer DB OUTSIDE webroot (../data) when writable so it can never be downloaded;
// fall back to site/data/ (protected by .htaccess Deny on Apache).
$__dbEnv = getenv('PBJSG_DB_PATH');
$__dbOutside = dirname(__DIR__) . '/data/links.sqlite';
define('DB_PATH', (is_string($__dbEnv) && $__dbEnv !== '') ? $__dbEnv : (((is_dir(dirname($__dbOutside)) || @mkdir(dirname($__dbOutside), 0775, true)) && is_writable(dirname($__dbOutside))) ? $__dbOutside : __DIR__ . '/data/links.sqlite'));
define('ADMIN_USER', 'admin');
define('SITE_HOST', 'pbjsg.freedev.app'); // canonical domain: short links always use this host
define('FORCE_HTTPS', getenv('FORCE_HTTPS') !== '0');
// CHANGE_ME is not a real hash: until install sets a bcrypt in DB settings, login falls back to ADMIN_DEFAULT_PASS (change it, then set a real one).
define('ADMIN_PASS_HASH', '$2y$10$CHANGE_ME_NOT_A_REAL_HASH____________________________');
define('ADMIN_DEFAULT_PASS', ''); // Set to a real temporary password ONLY for first-time setup, then run install.php and set this back to ''. Empty = no default login (install.php sets the hash).
define('BASE_PATH', '');
define('DEFAULT_EXPIRY_DAYS', 0); // 0 = never
define('RATE_LIMIT_PER_MIN', 0); // bots/automations allowed with no restrictions: rate_ok() is a no-op
define('AUTO_CODE_LEN', 6);
define('MAX_URL_LEN', 2048);
?>
