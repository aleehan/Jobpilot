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

/** Уведомление пользователю (колокольчик в шапке). Вызывать внутри той же транзакции, что и само действие. */
function notify(int $userId, string $message, ?int $applicationId = null): void {
    db()->prepare('INSERT INTO notifications (user_id, application_id, message) VALUES (?, ?, ?)')
        ->execute([$userId, $applicationId, mb_substr($message, 0, 255)]);
}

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

/** "2026-10-01 12:30:00" → "2026-10-01" */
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

/** Желаемая категория и навыки соискателя (для рекомендаций) */
function user_preferences(int $userId): array {
    $stmt = db()->prepare(
        'SELECT u.desired_category_id, c.slug
         FROM users u LEFT JOIN categories c ON c.id = u.desired_category_id
         WHERE u.id = ?'
    );
    $stmt->execute([$userId]);
    $row = $stmt->fetch() ?: ['desired_category_id' => null, 'slug' => null];

    $stmt = db()->prepare('SELECT skill FROM user_skills WHERE user_id = ? ORDER BY skill');
    $stmt->execute([$userId]);

    return [
        'category_id' => $row['desired_category_id'] === null ? null : (int) $row['desired_category_id'],
        'category'    => $row['slug'] ?? '',
        'skills'      => $stmt->fetchAll(PDO::FETCH_COLUMN),
    ];
}

/** User для AuthContext: у соискателя добавлены desired_category (slug) и skills */
function format_session_user(array $u): array {
    $user = format_user($u) + ['desired_category' => '', 'skills' => []];
    if ($u['role'] === 'candidate') {
        $prefs = user_preferences((int) $u['id']);
        $user['desired_category'] = $prefs['category'];
        $user['skills'] = $prefs['skills'];
    }
    return $user;
}

/**
 * Рекомендации: SQL-выражения «насколько вакансия j подходит соискателю».
 * Вес: совпадение категории 40% + доля совпавших навыков 60%
 * (если указано что-то одно — оно даёт все 100%).
 * Навык совпал, если он есть отдельным словом в названии, описании или требованиях вакансии.
 * Возвращает null, если у пользователя нет ни категории, ни навыков.
 *
 * @return array{0: string, 1: array}|null [фрагмент SELECT, параметры для него]
 */
function job_match_sql(?array $user): ?array {
    if (!$user || $user['role'] !== 'candidate') return null;

    $prefs = user_preferences((int) $user['id']);
    $skillsCount = count($prefs['skills']);
    $hasCategory = $prefs['category_id'] !== null;
    if (!$hasCategory && $skillsCount === 0) return null;

    $categoryWeight = $hasCategory ? ($skillsCount > 0 ? 40 : 100) : 0;
    $skillWeight = $skillsCount > 0 ? ($hasCategory ? 60 : 100) / $skillsCount : 0;

    // Навык ищется как отдельное слово: «Git» не совпадает с «digital», «Java» — с «JavaScript».
    // + и . в навыке (C++, Node.js) заменяются на [+] и [.], чтобы REGEXP понимал их буквально.
    $word = "CONCAT('(^|[^[:alnum:]])', REPLACE(REPLACE(us.skill, '+', '[+]'), '.', '[.]'), '([^[:alnum:]]|$)')";
    $skillMatches =
        "FROM user_skills us
         WHERE us.user_id = ?
           AND (j.title REGEXP $word
                OR j.description REGEXP $word
                OR EXISTS (SELECT 1 FROM job_requirements jr
                           WHERE jr.job_id = j.id AND jr.text REGEXP $word))";

    // Веса — числа, посчитанные здесь же, а не ввод пользователя: их можно вставить в SQL
    $sql = sprintf(
        ', ROUND((j.category_id <=> ?) * %d + (SELECT COUNT(*) %s) * %.4F) AS match_score,
           (SELECT GROUP_CONCAT(us.skill ORDER BY us.skill SEPARATOR \'|\') %s) AS matched_skills',
        $categoryWeight, $skillMatches, $skillWeight, $skillMatches
    );
    $userId = (int) $user['id'];
    return [$sql, [$prefs['category_id'], $userId, $userId]];
}

/** Добавляет к вакансии match_percent и matched_skills, если в выборке был job_match_sql() */
function with_match(array $job, array $row): array {
    if (!array_key_exists('match_score', $row)) return $job;
    $job['match_percent'] = (int) $row['match_score'];
    $job['matched_skills'] = $row['matched_skills'] ? explode('|', $row['matched_skills']) : [];
    return $job;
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
    // Необязательные поля: попадают в ответ, только если их выбрали в запросе
    if (array_key_exists('company_id', $row)) $job['company_id'] = (int) $row['company_id'];
    if (array_key_exists('views_count', $row)) $job['views_count'] = (int) $row['views_count'];
    if (array_key_exists('is_blocked', $row)) $job['is_blocked'] = (bool) $row['is_blocked'];
    if (array_key_exists('is_saved', $row)) $job['is_saved'] = (bool) $row['is_saved'];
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
    foreach (['job_title', 'company', 'location', 'employer_comment'] as $key) {
        if (array_key_exists($key, $row)) {
            $application[$key] = $row[$key];
        }
    }
    if (array_key_exists('company_id', $row)) $application['company_id'] = (int) $row['company_id'];
    return $application;
}
