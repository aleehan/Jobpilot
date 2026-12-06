<?php
// /api/companies.php — публичная страница компании
//
//   GET ?id=   доступно всем
//     Ответ: { id, name, description, location, website, email, created_at,
//              employer_id, can_edit, jobs: [Job] }
//     jobs — только открытые вакансии (is_active = 1), новые сверху.
//     404, если компании нет.
//
//   PUT ?id=   только работодатель — владелец компании
//     Вход (JSON): description (до 2000), location (до 100), website (http/https, до 255), email
//     Пустая строка — поле очищается. Ответ: тот же объект, что и GET.
require __DIR__ . '/../init.php';

$method = require_method('GET', 'PUT');
$pdo = db();
$id = require_id();

function fetch_company(PDO $pdo, int $id): array {
    $stmt = $pdo->prepare(
        'SELECT id, employer_id, name, description, location, website, email, DATE(created_at) AS created_at
         FROM companies WHERE id = ?'
    );
    $stmt->execute([$id]);
    $company = $stmt->fetch();
    if (!$company) json_error(['form' => 'Company not found'], 404);
    return $company;
}

/** Компания + её открытые вакансии в формате каталога */
function company_response(PDO $pdo, array $company, ?array $user): never {
    $stmt = $pdo->prepare(
        'SELECT j.id, j.employer_id, j.title, j.salary_min, j.salary_max, j.location,
                j.is_active, j.views_count, DATE(j.created_at) AS created_at,
                co.id AS company_id, co.name AS company, c.slug AS category, et.slug AS employment_type
         FROM jobs j
         JOIN companies co ON co.id = j.company_id
         JOIN categories c ON c.id = j.category_id
         JOIN employment_types et ON et.id = j.employment_type_id
         WHERE j.company_id = ? AND j.is_active = 1
         ORDER BY j.created_at DESC, j.id DESC'
    );
    $stmt->execute([(int) $company['id']]);

    json_response([
        'id'          => (int) $company['id'],
        'employer_id' => (int) $company['employer_id'],
        'name'        => $company['name'],
        'description' => $company['description'],
        'location'    => $company['location'],
        'website'     => $company['website'],
        'email'       => $company['email'],
        'created_at'  => format_date($company['created_at']),
        'can_edit'    => $user !== null && (int) $user['id'] === (int) $company['employer_id'],
        'jobs'        => array_map(fn (array $r): array => format_job($r), $stmt->fetchAll()),
    ]);
}

if ($method === 'GET') {
    company_response($pdo, fetch_company($pdo, $id), current_user());
}

// ---------------------------------------------------------------------
// PUT: владелец меняет описание и контакты
// ---------------------------------------------------------------------
$user = require_role('employer');
$company = fetch_company($pdo, $id);
// Чужая компания для работодателя «не существует» — как и чужие вакансии
if ((int) $company['employer_id'] !== (int) $user['id']) {
    json_error(['form' => 'Company not found'], 404);
}

$input = read_json();
$errors = [];
$fields = ['description' => 2000, 'location' => 100, 'website' => 255, 'email' => 255];
$values = [];
foreach ($fields as $name => $max) {
    $value = $input[$name] ?? '';
    if (!is_string($value)) {
        $errors[$name] = 'Must be text';
        continue;
    }
    $value = clean_text($value, $max + 1);
    if (mb_strlen($value) > $max) $errors[$name] = "Must be at most $max characters";
    $values[$name] = $value;
}

$website = $values['website'] ?? '';
if (!isset($errors['website']) && $website !== '') {
    $scheme = strtolower((string) parse_url($website, PHP_URL_SCHEME));
    // Только http/https: ссылка javascript:… на странице компании была бы XSS
    if (filter_var($website, FILTER_VALIDATE_URL) === false || !in_array($scheme, ['http', 'https'], true)) {
        $errors['website'] = 'Enter a link starting with http:// or https://';
    }
}
$email = $values['email'] ?? '';
if (!isset($errors['email']) && $email !== '' && !is_valid_email($email)) {
    $errors['email'] = 'Enter a valid email';
}
if ($errors) json_error($errors, 422);

$pdo->prepare('UPDATE companies SET description = ?, location = ?, website = ?, email = ? WHERE id = ?')
    ->execute([$values['description'], $values['location'], $website, $email, $id]);

company_response($pdo, fetch_company($pdo, $id), $user);
