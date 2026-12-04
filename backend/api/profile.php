<?php
// GET /api/profile.php — профиль текущего пользователя
// PUT /api/profile.php — изменение профиля
//   Вход: first_name, last_name, email, phone, location, about, company_name
//   Ответ: User. 422 — ошибки полей, 409 — email занят другим пользователем.
require __DIR__ . '/../init.php';

$method = require_method('GET', 'PUT');
$user = require_login();

if ($method === 'GET') {
    json_response(format_user($user));
}

// PUT
$input = read_json();

$firstName   = clean_text($input['first_name'] ?? '', 50);
$lastName    = clean_text($input['last_name'] ?? '', 50);
$email       = mb_strtolower(clean_text($input['email'] ?? '', 255));
$phone       = clean_text($input['phone'] ?? '', 30);
$location    = clean_text($input['location'] ?? '', 100);
$about       = clean_text($input['about'] ?? '', 1000);
$companyName = clean_text($input['company_name'] ?? '', 120);

// Те же тексты, что в validateProfile (frontend/src/utils/validation.js)
$errors = [];
if ($firstName === '') $errors['first_name'] = 'First name is required';
if ($lastName === '')  $errors['last_name'] = 'Last name is required';

if ($email === '') $errors['email'] = 'Email is required';
elseif (!is_valid_email($email)) $errors['email'] = 'Enter a valid email';

if ($phone !== '' && !preg_match('/^\+?[0-9\s\-()]{5,30}$/', $phone)) {
    $errors['phone'] = 'Enter a valid phone number';
}

if ($user['role'] === 'employer' && $companyName === '') {
    $errors['company_name'] = 'Company name is required';
}

if ($errors) json_error($errors, 422);

$pdo = db();

$stmt = $pdo->prepare('SELECT id FROM users WHERE email = ? AND id <> ?');
$stmt->execute([$email, $user['id']]);
if ($stmt->fetch()) {
    json_error(['email' => 'Email is already registered'], 409);
}

try {
    $stmt = $pdo->prepare(
        'UPDATE users
         SET first_name = ?, last_name = ?, email = ?, phone = ?, location = ?, about = ?, company_name = ?
         WHERE id = ?'
    );
    $stmt->execute([$firstName, $lastName, $email, $phone, $location, $about, $companyName, $user['id']]);
} catch (PDOException $e) {
    if ($e->getCode() === '23000') {
        json_error(['email' => 'Email is already registered'], 409);
    }
    throw $e;
}

$stmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
$stmt->execute([$user['id']]);

json_response(format_user($stmt->fetch()));
