<?php
// POST /api/auth/logout.php
// Ответ: null. Работает и для гостя (выходить нечего — тоже успех).
require __DIR__ . '/../../init.php';

require_method('POST');

$_SESSION = [];

// Удаляем cookie сессии в браузере
if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', [
        'expires'  => time() - 3600,
        'path'     => $params['path'],
        'domain'   => $params['domain'],
        'secure'   => $params['secure'],
        'httponly' => $params['httponly'],
        'samesite' => $params['samesite'],
    ]);
}

session_destroy();

json_response(null);
