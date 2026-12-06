<?php
// POST /api/auth/login.php
// Вход: email, password, remember (bool, необязательно — cookie на 30 дней вместо «до закрытия браузера»)
// Ответ: User. 401 — неверная пара, 403 — аккаунт заблокирован.
require __DIR__ . '/../../init.php';

require_method('POST');

$input = read_json();

$email    = mb_strtolower(clean_text($input['email'] ?? '', 255));
$password = is_string($input['password'] ?? null) ? $input['password'] : '';

$errors = [];
if ($email === '') $errors['email'] = 'Email is required';
elseif (!is_valid_email($email)) $errors['email'] = 'Enter a valid email';
if ($password === '') $errors['password'] = 'Password is required';
if ($errors) json_error($errors, 422);

$stmt = db()->prepare('SELECT * FROM users WHERE email = ?');
$stmt->execute([$email]);
$user = $stmt->fetch();

// Одинаковый ответ для «нет такого email» и «неверный пароль»:
// так нельзя узнать, зарегистрирован ли email
if (!$user || !password_verify($password, $user['password_hash'])) {
    json_error(['form' => 'Invalid email or password'], 401);
}

// О блокировке сообщаем только тому, кто знает пароль
if ((int) $user['is_active'] !== 1) {
    json_error(['form' => 'Your account is blocked'], 403);
}

// Новый id сессии после входа — защита от фиксации сессии
session_regenerate_id(true);
$_SESSION['user_id'] = (int) $user['id'];
if (($input['remember'] ?? false) === true) {
    remember_session();
}

json_response(format_session_user($user));
