<?php
// POST /api/auth/register.php
// Вход: first_name, last_name, email, password, password_confirm, role (candidate | employer), terms
// Ответ: 201 User, пользователь сразу входит. 422 — ошибки полей, 409 — email занят.
require __DIR__ . '/../../init.php';

require_method('POST');

$input = read_json();

$firstName = clean_text($input['first_name'] ?? '', 50);
$lastName  = clean_text($input['last_name'] ?? '', 50);
$email     = mb_strtolower(clean_text($input['email'] ?? '', 255));
$password  = is_string($input['password'] ?? null) ? $input['password'] : '';
$confirm   = is_string($input['password_confirm'] ?? null) ? $input['password_confirm'] : '';
$role      = $input['role'] ?? '';
$terms     = ($input['terms'] ?? false) === true;

// Те же тексты, что в frontend/src/utils/validation.js
$errors = [];
if ($firstName === '') $errors['first_name'] = 'First name is required';
if ($lastName === '')  $errors['last_name'] = 'Last name is required';

if ($email === '') $errors['email'] = 'Email is required';
elseif (!is_valid_email($email)) $errors['email'] = 'Enter a valid email';

if ($password === '') $errors['password'] = 'Password is required';
elseif (mb_strlen($password) < 8) $errors['password'] = 'Password must be at least 8 characters';
elseif (mb_strlen($password) > 72) $errors['password'] = 'Password must be at most 72 characters';

if ($confirm === '') $errors['password_confirm'] = 'Confirm your password';
elseif ($password !== $confirm) $errors['password_confirm'] = 'Passwords do not match';

// Роль admin через регистрацию получить нельзя
if (!in_array($role, ['candidate', 'employer'], true)) $errors['role'] = 'Choose candidate or employer';

if (!$terms) $errors['terms'] = 'You must accept the Terms of Services';

if ($errors) json_error($errors, 422);

$pdo = db();

$stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
$stmt->execute([$email]);
if ($stmt->fetch()) {
    json_error(['email' => 'Email is already registered'], 409);
}

try {
    $stmt = $pdo->prepare(
        'INSERT INTO users (role, first_name, last_name, email, password_hash)
         VALUES (?, ?, ?, ?, ?)'
    );
    $stmt->execute([$role, $firstName, $lastName, $email, password_hash($password, PASSWORD_DEFAULT)]);
} catch (PDOException $e) {
    // Два одновременных запроса с одним email: второй упрётся в UNIQUE(email)
    if ($e->getCode() === '23000') {
        json_error(['email' => 'Email is already registered'], 409);
    }
    throw $e;
}

$userId = (int) $pdo->lastInsertId();

// Вход сразу после регистрации
session_regenerate_id(true);
$_SESSION['user_id'] = $userId;

$stmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
$stmt->execute([$userId]);

json_response(format_session_user($stmt->fetch()), 201);
