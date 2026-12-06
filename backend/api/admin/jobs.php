<?php
// GET /api/admin/jobs.php?q=&status=&page= — все вакансии для модерации (только admin)
//   q — название, компания или email работодателя; status: active | inactive | blocked
//   Ответ: { items: [Job + employer_name, employer_email, applications_count, views_count, is_blocked],
//            total, page, per_page, pages }
// PUT /api/admin/jobs.php?id= — скрыть / вернуть вакансию
//   Вход: is_blocked (true/false). Скрытая вакансия не видна в каталоге, работодатель не может
//   её включить сам. Работодатель получает уведомление. Ответ: та же вакансия. 404 — нет такой.
require __DIR__ . '/../../init.php';

const ADMIN_JOBS_PER_PAGE = 10;

$method = require_method('GET', 'PUT');
require_role('admin');
$pdo = db();

// Q12. Вакансии для админа: JOIN справочников и работодателя, подзапрос COUNT
$select =
    "SELECT j.id, j.employer_id, j.title, j.salary_min, j.salary_max, j.location,
            j.is_active, j.is_blocked, j.views_count, DATE(j.created_at) AS created_at,
            co.id AS company_id, co.name AS company, c.slug AS category, et.slug AS employment_type,
            CONCAT(u.first_name, ' ', u.last_name) AS employer_name, u.email AS employer_email,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applications_count
     FROM jobs j
     JOIN companies co ON co.id = j.company_id
     JOIN categories c ON c.id = j.category_id
     JOIN employment_types et ON et.id = j.employment_type_id
     JOIN users u ON u.id = j.employer_id";

function format_admin_job(array $row): array {
    return format_job($row) + [
        'employer_name'      => $row['employer_name'],
        'employer_email'     => $row['employer_email'],
        'applications_count' => (int) $row['applications_count'],
    ];
}

if ($method === 'GET') {
    $q      = clean_text($_GET['q'] ?? '', 100);
    $status = $_GET['status'] ?? '';
    $page   = int_param('page') ?? 1;

    $where = [];
    $params = [];
    if ($q !== '') {
        $like = '%' . addcslashes($q, '%_\\') . '%';
        $where[] = '(j.title LIKE ? OR co.name LIKE ? OR u.email LIKE ?)';
        array_push($params, $like, $like, $like);
    }
    $statusConditions = [
        'active'   => 'j.is_active = 1',
        'inactive' => 'j.is_active = 0 AND j.is_blocked = 0',
        'blocked'  => 'j.is_blocked = 1',
    ];
    if (is_string($status) && isset($statusConditions[$status])) {
        $where[] = $statusConditions[$status];
    }
    $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';

    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM jobs j
         JOIN companies co ON co.id = j.company_id
         JOIN users u ON u.id = j.employer_id' . $whereSql
    );
    $stmt->execute($params);
    $total = (int) $stmt->fetchColumn();

    $offset = ($page - 1) * ADMIN_JOBS_PER_PAGE;
    $stmt = $pdo->prepare(
        $select . $whereSql .
        ' ORDER BY j.created_at DESC, j.id DESC
          LIMIT ' . ADMIN_JOBS_PER_PAGE . ' OFFSET ' . (int) $offset
    );
    $stmt->execute($params);

    json_response([
        'items'    => array_map('format_admin_job', $stmt->fetchAll()),
        'total'    => $total,
        'page'     => $page,
        'per_page' => ADMIN_JOBS_PER_PAGE,
        'pages'    => (int) ceil($total / ADMIN_JOBS_PER_PAGE),
    ]);
}

// PUT
$id = require_id();
$input = read_json();
if (!is_bool($input['is_blocked'] ?? null)) {
    json_error(['is_blocked' => 'is_blocked must be true or false'], 422);
}
$block = $input['is_blocked'];

$stmt = $pdo->prepare('SELECT employer_id, title, is_blocked FROM jobs WHERE id = ?');
$stmt->execute([$id]);
$job = $stmt->fetch();
if (!$job) json_error(['form' => 'Job not found'], 404);

if ((bool) $job['is_blocked'] !== $block) {
    $pdo->beginTransaction();
    try {
        // Скрыли — вакансия сразу пропадает из каталога; вернули — снова публикуется
        $pdo->prepare('UPDATE jobs SET is_blocked = ?, is_active = ? WHERE id = ?')
            ->execute([$block ? 1 : 0, $block ? 0 : 1, $id]);
        notify(
            (int) $job['employer_id'],
            $block
                ? sprintf('Your job "%s" was hidden by an administrator.', $job['title'])
                : sprintf('Your job "%s" is published again.', $job['title'])
        );
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
}

$stmt = $pdo->prepare($select . ' WHERE j.id = ?');
$stmt->execute([$id]);
json_response(format_admin_job($stmt->fetch()));
