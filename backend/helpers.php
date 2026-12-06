<?php
// backend/helpers.php — общие функции для всех эндпоинтов.
// Владелец: Участник 1. Новые функции добавляются только через него.

/** Сколько живёт вход с галочкой «Remember Me» */
const REMEMBER_ME_SECONDS = 30 * 24 * 60 * 60;

// ---------------------------------------------------------------------
// База данных
// ---------------------------------------------------------------------

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER, DB_PASS,
            [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]
        );
    }
    return $pdo;
}

// ---------------------------------------------------------------------
// Ответы
// ---------------------------------------------------------------------

function json_response(mixed $data = null, int $status = 200): never {
    http_response_code($status);
    echo json_encode(['ok' => true, 'data' => $data], JSON_UNESCAPED_UNICODE);
    exit;
}

function json_error(array $errors, int $status = 400): never {
    http_response_code($status);
    echo json_encode(['ok' => false, 'errors' => $errors], JSON_UNESCAPED_UNICODE);
    exit;
}

// ---------------------------------------------------------------------
// Запрос
// ---------------------------------------------------------------------

function require_method(string ...$allowed): string {
    $method = $_SERVER['REQUEST_METHOD'];
    if (!in_array($method, $allowed, true)) {
        json_error(['form' => 'Method not allowed'], 405);
    }
    return $method;
}

function read_json(): array {
    $data = json_decode(file_get_contents('php://input'), true);
    if (!is_array($data)) json_error(['form' => 'Invalid request body'], 400);
    return $data;
}

function int_param(string $name): ?int {     // ?id=5 → 5, иначе null
    $value = filter_input(INPUT_GET, $name, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    return is_int($value) ? $value : null;
}

function require_id(): int {
    $id = int_param('id');
    if ($id === null) json_error(['form' => 'Invalid id'], 400);
    return $id;
}

// ---------------------------------------------------------------------
// Сессия и доступ
// ---------------------------------------------------------------------

function current_user(): ?array {           // null для гостя и заблокированного
    if (empty($_SESSION['user_id'])) return null;
    $stmt = db()->prepare('SELECT * FROM users WHERE id = ? AND is_active = 1');
    $stmt->execute([$_SESSION['user_id']]);
    return $stmt->fetch() ?: null;
}

function require_login(): array {
    $user = current_user();
    if (!$user) json_error(['form' => 'Please log in'], 401);
    return $user;
}

function require_role(string ...$roles): array {
    $user = require_login();
    if (!in_array($user['role'], $roles, true)) json_error(['form' => 'Access denied'], 403);
    return $user;
}

// ---------------------------------------------------------------------
// Валидация
// ---------------------------------------------------------------------

function clean_text(mixed $value, int $max = 255): string {
    if (is_array($value)) return '';
    return mb_substr(trim(strip_tags((string) ($value ?? ''))), 0, $max);
}

function is_valid_email(string $email): bool {
    return filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
}

// ---------------------------------------------------------------------
// Приведение строк из базы к JSON-объектам (раздел 6.3)
// Числа — (int), флаги — (bool), даты — "YYYY-MM-DD".
// ---------------------------------------------------------------------

/** "2026-10-01 12:30:00" → "2026-10-01" */
/** Cookie сессии на 30 дней, чтобы вход пережил закрытие браузера («Remember Me») */
function remember_session(): void {
    setcookie(session_name(), session_id(), [
        'expires'  => time() + REMEMBER_ME_SECONDS,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => !empty($_SERVER['HTTPS']),
    ]);
}

function format_date(?string $value): ?string {
    return $value === null ? null : substr($value, 0, 10);
}

/** Пользователь без пароля и хеша */
function format_user(array $u): array {
    return [
        'id'           => (int) $u['id'],
        'role'         => $u['role'],
        'first_name'   => $u['first_name'],
        'last_name'    => $u['last_name'],
        'email'        => $u['email'],
        'phone'        => $u['phone'] ?? '',
        'location'     => $u['location'] ?? '',
        'about'        => $u['about'] ?? '',
        'company_name' => $u['company_name'] ?? '',
    ];
}

/**
 * Вакансия. В $row ожидаются алиасы company, category, employment_type (раздел 5.3).
 * description отдаётся, только если он есть в выборке (в каталоге его можно не выбирать).
 */
function format_job(array $row, array $requirements = []): array {
    $job = [
        'id'              => (int) $row['id'],
        'employer_id'     => (int) $row['employer_id'],
        'title'           => $row['title'],
        'company'         => $row['company'],
        'category'        => $row['category'],
        'employment_type' => $row['employment_type'],
        'salary_min'      => (int) $row['salary_min'],
        'salary_max'      => (int) $row['salary_max'],
        'location'        => $row['location'],
        'is_active'       => (bool) $row['is_active'],
        'created_at'      => format_date($row['created_at']),
    ];
    if (array_key_exists('description', $row)) {
        $job['description'] = $row['description'];
    }
    $job['requirements'] = array_values(array_map('strval', $requirements));
    return $job;
}

/**
 * Отклик. resume_name — алиас resumes.original_name.
 * job_title, company, location добавляются, если они есть в выборке (JOIN с jobs/companies).
 */
function format_application(array $row): array {
    $application = [
        'id'           => (int) $row['id'],
        'job_id'       => (int) $row['job_id'],
        'user_id'      => (int) $row['user_id'],
        'full_name'    => $row['full_name'],
        'email'        => $row['email'],
        'phone'        => $row['phone'],
        'cover_letter' => $row['cover_letter'],
        'resume_name'  => $row['resume_name'] ?? '',
        'status'       => $row['status'],
        'created_at'   => format_date($row['created_at']),
    ];
    foreach (['job_title', 'company', 'location'] as $key) {
        if (array_key_exists($key, $row)) {
            $application[$key] = $row[$key];
        }
    }
    return $application;
}
