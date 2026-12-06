<?php
// PUT /api/auth/password.php — смена пароля текущего пользователя
// Вход: current_password, new_password, new_password_confirm
// Ответ: null. 422 — ошибки полей (в том числе неверный текущий пароль).
require __DIR__ . '/../../init.php';

require_method('PUT');
$user = require_login();
$input = read_json();

$current = is_string($input['current_password'] ?? null) ? $input['current_password'] : '';
$new     = is_string($input['new_password'] ?? null) ? $input['new_password'] : '';
$confirm = is_string($input['new_password_confirm'] ?? null) ? $input['new_password_confirm'] : '';

// Те же тексты, что в validatePasswordChange (frontend/src/utils/validation.js)
$errors = [];
if ($current === '') $errors['current_password'] = 'Enter your current password';

if ($new === '') $errors['new_password'] = 'Password is required';
elseif (strlen($new) < 8) $errors['new_password'] = 'Password must be at least 8 characters';
elseif (strlen($new) > 72) $errors['new_password'] = 'Password must be at most 72 characters';
elseif ($new === $current) $errors['new_password'] = 'New password must differ from the current one';

if ($confirm === '') $errors['new_password_confirm'] = 'Confirm your password';
elseif ($new !== $confirm) $errors['new_password_confirm'] = 'Passwords do not match';

if ($errors) json_error($errors, 422);

// current_user() не выбирает хеш наружу, но строка из БД целиком — берём хеш из неё
if (!password_verify($current, $user['password_hash'])) {
    json_error(['current_password' => 'Current password is incorrect'], 422);
}

db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
    ->execute([password_hash($new, PASSWORD_DEFAULT), $user['id']]);

// Новый id сессии после смены пароля
session_regenerate_id(true);

json_response(null);
