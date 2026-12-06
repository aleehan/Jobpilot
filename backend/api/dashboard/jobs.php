<?php
// /api/dashboard/jobs.php — вакансии работодателя (только employer). Владелец: Участник 3.
//
//   GET              → [Job] свои, включая неактивные (Q6)
//                      + applications_count, pending_count, last_application_at
//   GET    ?id=      → Job с description и requirements (форма редактирования); 404, если чужая
//   POST             вход (JSON): title, company, category, employment_type, salary_min,
//                      salary_max, location, description, requirements[], is_active → 201 Job
//   PUT    ?id=      те же поля → Job; 404 чужая, 422 ошибки полей
//   DELETE ?id=      → null; 404 чужая. Отклики и требования удаляются каскадом (FK)
//
// Владелец вакансии проверяется прямо в SQL: WHERE id = ? AND employer_id = ?.
// Чужая вакансия отдаёт 404, а не 403, чтобы нельзя было узнать, существует ли такой id.
require __DIR__ . '/../../init.php';

$method = require_method('GET', 'POST', 'PUT', 'DELETE');
$user = require_role('employer');
$employerId = (int) $user['id'];
$pdo = db();

const SALARY_MAX_LIMIT = 10000000;
const REQUIREMENTS_LIMIT = 20;

/**
 * Q6. Вакансии работодателя со статистикой откликов:
 * JOIN 3 справочников + LEFT JOIN applications, COUNT, SUM, MAX, GROUP BY.
 * $jobId — одна вакансия (для формы и для ответа после POST/PUT).
 */
function fetch_employer_jobs(PDO $pdo, int $employerId, ?int $jobId = null): array {
    $sql =
        "SELECT j.id, j.employer_id, j.title, co.id AS company_id, co.name AS company, c.slug AS category,
                et.slug AS employment_type, j.salary_min, j.salary_max, j.location,
                j.description, j.is_active, j.is_blocked, j.views_count, j.created_at,
                COUNT(a.id)                              AS applications_count,
                COALESCE(SUM(a.status = 'pending'), 0)   AS pending_count,
                MAX(a.created_at)                        AS last_application_at
         FROM jobs j
         JOIN companies co        ON co.id = j.company_id
         JOIN categories c        ON c.id = j.category_id
         JOIN employment_types et ON et.id = j.employment_type_id
         LEFT JOIN applications a ON a.job_id = j.id
         WHERE j.employer_id = ?";
    $params = [$employerId];
    if ($jobId !== null) {
        $sql .= ' AND j.id = ?';
        $params[] = $jobId;
    }
    // Все неагрегированные колонки перечислены явно: так запрос работает и в MariaDB с ONLY_FULL_GROUP_BY
    $sql .= ' GROUP BY j.id, j.employer_id, j.title, co.id, co.name, c.slug, et.slug, j.salary_min,
                       j.salary_max, j.location, j.description, j.is_active, j.is_blocked,
                       j.views_count, j.created_at
              ORDER BY j.created_at DESC, j.id DESC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    // Требования нужны только для одной вакансии (форма редактирования)
    $requirements = [];
    if ($jobId !== null && $rows) {
        $stmt = $pdo->prepare('SELECT text FROM job_requirements WHERE job_id = ? ORDER BY sort_order, id');
        $stmt->execute([$jobId]);
        $requirements = $stmt->fetchAll(PDO::FETCH_COLUMN);
    }

    return array_map(fn (array $row): array => format_job($row, $requirements) + [
        'applications_count'  => (int) $row['applications_count'],
        'pending_count'       => (int) $row['pending_count'],
        'last_application_at' => format_date($row['last_application_at']),
    ], $rows);
}

/** Одна своя вакансия или 404 */
function find_employer_job(PDO $pdo, int $employerId, int $jobId): array {
    $jobs = fetch_employer_jobs($pdo, $employerId, $jobId);
    if (!$jobs) json_error(['form' => 'Job not found'], 404);
    return $jobs[0];
}

/** Положительное целое число зарплаты или null */
function salary_value(mixed $value): ?int {
    if (is_bool($value) || is_array($value)) return null;
    $int = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => SALARY_MAX_LIMIT]]);
    return $int === false ? null : $int;
}

/**
 * Читает и проверяет форму вакансии. Возвращает готовые значения для SQL или отдаёт 422.
 * Тексты ошибок совпадают с frontend/src/utils/jobValidation.js.
 */
function read_job_input(PDO $pdo): array {
    $input = read_json();
    $errors = [];

    $fields = [
        'title'       => ['Job title', 150],
        'company'     => ['Company', 120],
        'location'    => ['Location', 100],
        'description' => ['Description', 5000],
    ];
    $values = [];
    foreach ($fields as $name => [$label, $max]) {
        $values[$name] = clean_text($input[$name] ?? '', $max);
        if ($values[$name] === '') $errors[$name] = $label . ' is required';
    }

    // Категория и тип занятости должны существовать в базе (категории редактирует админ)
    $stmt = $pdo->prepare('SELECT id FROM categories WHERE slug = ?');
    $stmt->execute([clean_text($input['category'] ?? '', 50)]);
    $categoryId = $stmt->fetchColumn();
    if ($categoryId === false) $errors['category'] = 'Select a valid category';

    $stmt = $pdo->prepare('SELECT id FROM employment_types WHERE slug = ?');
    $stmt->execute([clean_text($input['employment_type'] ?? '', 30)]);
    $typeId = $stmt->fetchColumn();
    if ($typeId === false) $errors['employment_type'] = 'Select a valid employment type';

    foreach (['salary_min', 'salary_max'] as $name) {
        $raw = $input[$name] ?? '';
        if ($raw === '' || $raw === null) {
            $errors[$name] = 'Salary is required';
        } elseif (salary_value($raw) === null) {
            $errors[$name] = 'Enter a positive salary';
        }
    }
    $salaryMin = salary_value($input['salary_min'] ?? null);
    $salaryMax = salary_value($input['salary_max'] ?? null);
    // Бизнес-правило. Вторая защита — CHECK (salary_min <= salary_max) в базе
    if ($salaryMin !== null && $salaryMax !== null && $salaryMin > $salaryMax) {
        $errors['salary_min'] = 'Minimum salary cannot exceed maximum';
    }

    // requirements: массив строк; пустые строки отбрасываются
    $requirements = [];
    $rawRequirements = $input['requirements'] ?? [];
    if (!is_array($rawRequirements)) {
        $errors['requirements'] = 'Requirements must be a list';
    } else {
        foreach ($rawRequirements as $item) {
            $text = clean_text($item, 255);
            if ($text !== '') $requirements[] = $text;
        }
        if (count($requirements) > REQUIREMENTS_LIMIT) {
            $errors['requirements'] = 'Add no more than ' . REQUIREMENTS_LIMIT . ' requirements';
        }
    }

    // is_active: true/false (или 1/0); если не прислали — вакансия активна
    $isActive = true;
    if (array_key_exists('is_active', $input)) {
        $isActive = filter_var($input['is_active'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
        if ($isActive === null) $errors['is_active'] = 'Invalid status';
    }

    if ($errors) json_error($errors, 422);

    return $values + [
        'category_id'  => (int) $categoryId,
        'type_id'      => (int) $typeId,
        'salary_min'   => $salaryMin,
        'salary_max'   => $salaryMax,
        'requirements' => $requirements,
        'is_active'    => $isActive ? 1 : 0,
    ];
}

/** Находит компанию работодателя по имени или создаёт её. Вызывается внутри транзакции. */
function company_id_for(PDO $pdo, int $employerId, string $name): int {
    $stmt = $pdo->prepare('SELECT id FROM companies WHERE employer_id = ? AND name = ?');
    $stmt->execute([$employerId, $name]);
    $id = $stmt->fetchColumn();
    if ($id !== false) return (int) $id;

    $pdo->prepare('INSERT INTO companies (employer_id, name) VALUES (?, ?)')->execute([$employerId, $name]);
    return (int) $pdo->lastInsertId();
}

/** Требования вакансии пересоздаются целиком: так проще, чем сравнивать старый и новый список */
function save_requirements(PDO $pdo, int $jobId, array $requirements): void {
    $pdo->prepare('DELETE FROM job_requirements WHERE job_id = ?')->execute([$jobId]);
    $insert = $pdo->prepare('INSERT INTO job_requirements (job_id, text, sort_order) VALUES (?, ?, ?)');
    foreach ($requirements as $index => $text) {
        $insert->execute([$jobId, $text, $index + 1]);
    }
}

// ---------------------------------------------------------------------
// GET
// ---------------------------------------------------------------------

if ($method === 'GET') {
    $id = int_param('id');
    if (isset($_GET['id']) && $id === null) json_error(['form' => 'Invalid id'], 400);

    json_response($id === null
        ? fetch_employer_jobs($pdo, $employerId)
        : find_employer_job($pdo, $employerId, $id));
}

// ---------------------------------------------------------------------
// POST: новая вакансия. Транзакция: компания → вакансия → требования
// ---------------------------------------------------------------------

if ($method === 'POST') {
    $job = read_job_input($pdo);

    $pdo->beginTransaction();
    try {
        $companyId = company_id_for($pdo, $employerId, $job['company']);

        $pdo->prepare(
            'INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title,
                               salary_min, salary_max, location, description, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $employerId, $companyId, $job['category_id'], $job['type_id'], $job['title'],
            $job['salary_min'], $job['salary_max'], $job['location'], $job['description'], $job['is_active'],
        ]);
        $jobId = (int) $pdo->lastInsertId();

        save_requirements($pdo, $jobId, $job['requirements']);

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e; // init.php вернёт 500
    }

    json_response(find_employer_job($pdo, $employerId, $jobId), 201);
}

// ---------------------------------------------------------------------
// PUT и DELETE работают с одной вакансией
// ---------------------------------------------------------------------

$id = require_id();

if ($method === 'PUT') {
    $job = read_job_input($pdo);

    $pdo->beginTransaction();
    try {
        // Блокируем строку и сразу проверяем владельца
        $stmt = $pdo->prepare('SELECT id FROM jobs WHERE id = ? AND employer_id = ? FOR UPDATE');
        $stmt->execute([$id, $employerId]);
        if ($stmt->fetchColumn() === false) {
            $pdo->rollBack();
            json_error(['form' => 'Job not found'], 404);
        }

        $companyId = company_id_for($pdo, $employerId, $job['company']);

        $pdo->prepare(
            'UPDATE jobs
             SET company_id = ?, category_id = ?, employment_type_id = ?, title = ?,
                 salary_min = ?, salary_max = ?, location = ?, description = ?,
                 is_active = IF(is_blocked = 1, 0, ?)   -- скрытую админом вакансию включить нельзя
             WHERE id = ? AND employer_id = ?'
        )->execute([
            $companyId, $job['category_id'], $job['type_id'], $job['title'],
            $job['salary_min'], $job['salary_max'], $job['location'], $job['description'], $job['is_active'],
            $id, $employerId,
        ]);

        save_requirements($pdo, $id, $job['requirements']);

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }

    json_response(find_employer_job($pdo, $employerId, $id));
}

// DELETE: владелец проверяется в том же запросе. 0 удалённых строк — вакансия чужая или её нет
$stmt = $pdo->prepare('DELETE FROM jobs WHERE id = ? AND employer_id = ?');
$stmt->execute([$id, $employerId]);
if ($stmt->rowCount() === 0) {
    json_error(['form' => 'Job not found'], 404);
}

json_response(null);
