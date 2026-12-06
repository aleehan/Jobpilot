<?php
// backend/init.php — первая строка каждого эндпоинта:
//   require __DIR__ . '/../init.php';      (из api/)
//   require __DIR__ . '/../../init.php';   (из api/auth/, api/dashboard/, api/admin/)
declare(strict_types=1);

require __DIR__ . '/config.php';
require __DIR__ . '/helpers.php';

ini_set('display_errors', '0');          // ошибки PHP не попадают в ответ
error_reporting(E_ALL);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

// Сессия живёт на сервере до 30 дней (нужно для «Remember Me»; по умолчанию PHP хранит 24 минуты)
ini_set('session.gc_maxlifetime', (string) REMEMBER_ME_SECONDS);

session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,                  // JS не может прочитать cookie
    'samesite' => 'Lax',
    'secure'   => !empty($_SERVER['HTTPS']),
]);
session_start();

// Любое неперехваченное исключение (в том числе ошибка БД) → аккуратный JSON
set_exception_handler(function (Throwable $e): void {
    error_log((string) $e);
    json_error(['form' => 'Server error. Please try again later.'], 500);
});
