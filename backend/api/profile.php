<?php
// GET /api/profile.php — профиль текущего пользователя
// PUT /api/profile.php — изменение профиля
//   Вход: first_name, last_name, email, phone, location, about, company_name;
//         соискатель ещё desired_category (slug или "") и skills (массив строк, до 15) — для рекомендаций
//   Ответ: User. 422 — ошибки полей, 409 — email занят другим пользователем.
require __DIR__ . '/../init.php';

$method = require_method('GET', 'PUT');
$user = require_login();

if ($method === 'GET') {
    json_response(format_session_user($user));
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

const MAX_SKILLS = 15;

$isCandidate = $user['role'] === 'candidate';
$desiredCategoryId = null;
$skills = [];

if ($isCandidate) {
    $categorySlug = clean_text($input['desired_category'] ?? '', 50);
    if ($categorySlug !== '') {
        $stmt = db()->prepare('SELECT id FROM categories WHERE slug = ?');
        $stmt->execute([$categorySlug]);
        $desiredCategoryId = $stmt->fetchColumn();
        if ($desiredCategoryId === false) $errors['desired_category'] = 'Choose a category from the list';
    }

    $rawSkills = $input['skills'] ?? [];
    if (!is_array($rawSkills)) {
        $errors['skills'] = 'Skills must be a list';
    } else {
        foreach ($rawSkills as $raw) {
            $skill = clean_text($raw, 41);
            // Буквы, цифры, пробел и + # . - (C++, C#, Node.js); % и _ запрещены — навык идёт в LIKE
            if (mb_strlen($skill) < 2 || mb_strlen($skill) > 40
                || !preg_match('/^[\p{L}\p{N}][\p{L}\p{N} +#.\-]*$/u', $skill)) {
                $errors['skills'] = 'Each skill: 2-40 letters, digits, spaces or + # . -';
                break;
            }
            $skills[mb_strtolower($skill)] = $skill;   // без повторов, регистр не важен
        }
        if (count($skills) > MAX_SKILLS) $errors['skills'] = 'Add at most ' . MAX_SKILLS . ' skills';
    }
}

if ($errors) json_error($errors, 422);

$pdo = db();

$stmt = $pdo->prepare('SELECT id FROM users WHERE email = ? AND id <> ?');
$stmt->execute([$email, $user['id']]);
if ($stmt->fetch()) {
    json_error(['email' => 'Email is already registered'], 409);
}

// Профиль и навыки сохраняются вместе: либо всё, либо ничего
$pdo->beginTransaction();
try {
    $stmt = $pdo->prepare(
        'UPDATE users
         SET first_name = ?, last_name = ?, email = ?, phone = ?, location = ?, about = ?, company_name = ?,
             desired_category_id = ?
         WHERE id = ?'
    );
    $stmt->execute([
        $firstName, $lastName, $email, $phone, $location, $about, $companyName,
        $desiredCategoryId === null ? null : (int) $desiredCategoryId, $user['id'],
    ]);

    if ($isCandidate) {
        $pdo->prepare('DELETE FROM user_skills WHERE user_id = ?')->execute([$user['id']]);
        $insert = $pdo->prepare('INSERT INTO user_skills (user_id, skill) VALUES (?, ?)');
        foreach ($skills as $skill) {
            $insert->execute([$user['id'], $skill]);
        }
    }

    $pdo->commit();
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    if ($e->getCode() === '23000') {
        json_error(['email' => 'Email is already registered'], 409);
    }
    throw $e;
}

$stmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
$stmt->execute([$user['id']]);

json_response(format_session_user($stmt->fetch()));
