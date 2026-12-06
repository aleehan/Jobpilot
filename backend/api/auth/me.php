<?php
// GET /api/auth/me.php
// Ответ: User текущей сессии или null. Гость — это не ошибка.
// Фронтенд вызывает его при старте, чтобы после F5 пользователь оставался вошедшим.
require __DIR__ . '/../../init.php';

require_method('GET');

$user = current_user();

// Пользователя заблокировали, пока он был в системе: сессия больше не действует
if (!$user && !empty($_SESSION['user_id'])) {
    $_SESSION = [];
}

json_response($user ? format_session_user($user) : null);
