<?php
// GET /api/jobs.php — публичный каталог вакансий
//
//   Список: ?q=&location=&category=&type=&salary_min=&sort=&page=&per_page=
//     sort: newest (по умолчанию) | salary_desc | salary_asc | match, неизвестное значение → newest
//     match — сначала самые подходящие соискателю (по желаемой категории и навыкам профиля).
//     Соискателю с заполненными предпочтениями в каждой вакансии приходят match_percent и matched_skills.
//     В каждой вакансии: views_count и is_saved (в избранном у текущего соискателя; у гостя — false).
//     per_page: по умолчанию 6, максимум 24
//     Ответ: { items: [Job], total, page, per_page, pages }. Только is_active = 1.
//     Страница за пределами списка — пустой items, не ошибка.
//
//   Одна вакансия: ?id=
//     Ответ: Job + description, requirements, has_applied, applications_count, related (до 3 Job)
//            (+ match_percent, matched_skills для соискателя с предпочтениями), views_count, is_saved
//     Просмотр засчитывается один раз за сессию; работодатель, открывший свою вакансию, — не в счёт.
//     404, если вакансии нет или она неактивна.
require __DIR__ . '/../init.php';

require_method('GET');

const JOBS_DEFAULT_PER_PAGE = 6;
const JOBS_MAX_PER_PAGE     = 24;

$pdo = db();
$user = current_user();                           // гость → null
[$matchSql, $matchParams] = job_match_sql($user) ?? ['', []];

// «В избранном» — для каждой вакансии; у гостя user_id = 0, поэтому всегда false
$savedSql = ', EXISTS (SELECT 1 FROM saved_jobs s WHERE s.job_id = j.id AND s.user_id = ?) AS is_saved';
$extraSql = $savedSql . $matchSql;
$extraParams = [$user ? (int) $user['id'] : 0, ...$matchParams];

// Общая часть Q1 и Q4: JOIN нужен, чтобы получить company, category и employment_type строками
const JOB_FROM =
    ' FROM jobs j
      JOIN companies co ON co.id = j.company_id
      JOIN categories c ON c.id = j.category_id
      JOIN employment_types et ON et.id = j.employment_type_id';

// ---------------------------------------------------------------------
// Одна вакансия
// ---------------------------------------------------------------------
if (isset($_GET['id'])) {
    $id = require_id();
    $userId = $user ? (int) $user['id'] : 0;      // для гостя has_applied всегда false

    // Q4. Детали вакансии: JOIN, подзапрос COUNT, EXISTS
    $stmt = $pdo->prepare(
        'SELECT j.id, j.employer_id, j.category_id, j.title, j.salary_min, j.salary_max, j.location,
                j.description, j.is_active, j.views_count, DATE(j.created_at) AS created_at,
                co.id AS company_id, co.name AS company, c.slug AS category, et.slug AS employment_type,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applications_count,
                EXISTS (SELECT 1 FROM applications a
                        WHERE a.job_id = j.id AND a.user_id = ?) AS has_applied'
        . $extraSql . JOB_FROM .
        ' WHERE j.id = ? AND j.is_active = 1'
    );
    $stmt->execute([$userId, ...$extraParams, $id]);
    $row = $stmt->fetch();
    if (!$row) {
        json_error(['form' => 'Job not found'], 404);
    }

    // Счётчик просмотров: F5 и повторные заходы в той же сессии не накручивают его
    $viewed = $_SESSION['viewed_jobs'] ?? [];
    if (!in_array($id, $viewed, true) && $userId !== (int) $row['employer_id']) {
        $pdo->prepare('UPDATE jobs SET views_count = views_count + 1 WHERE id = ?')->execute([$id]);
        $row['views_count'] = (int) $row['views_count'] + 1;
        $_SESSION['viewed_jobs'] = [...$viewed, $id];
    }

    $stmt = $pdo->prepare('SELECT text FROM job_requirements WHERE job_id = ? ORDER BY sort_order, id');
    $stmt->execute([$id]);
    $requirements = $stmt->fetchAll(PDO::FETCH_COLUMN);

    // Похожие: до 3 других активных вакансий той же категории, новые сверху
    $stmt = $pdo->prepare(
        'SELECT j.id, j.employer_id, j.title, j.salary_min, j.salary_max, j.location,
                j.is_active, DATE(j.created_at) AS created_at,
                co.id AS company_id, co.name AS company, c.slug AS category, et.slug AS employment_type'
        . JOB_FROM .
        ' WHERE j.category_id = ? AND j.id <> ? AND j.is_active = 1
          ORDER BY j.created_at DESC, j.id DESC
          LIMIT 3'
    );
    $stmt->execute([(int) $row['category_id'], $id]);
    $related = array_map(fn (array $r): array => format_job($r), $stmt->fetchAll());

    json_response(with_match(format_job($row, $requirements), $row) + [
        'has_applied'        => (bool) $row['has_applied'],
        'applications_count' => (int) $row['applications_count'],
        'related'            => $related,
    ]);
}

// ---------------------------------------------------------------------
// Список с фильтрами, сортировкой и пагинацией
// ---------------------------------------------------------------------
$q         = clean_text($_GET['q'] ?? '', 100);
$location  = clean_text($_GET['location'] ?? '', 100);
$category  = clean_text($_GET['category'] ?? '', 50);
$type      = clean_text($_GET['type'] ?? '', 30);
$salaryMin = int_param('salary_min');
$page      = int_param('page') ?? 1;
$perPage   = min(int_param('per_page') ?? JOBS_DEFAULT_PER_PAGE, JOBS_MAX_PER_PAGE);

// ORDER BY — только из белого списка, пользовательская строка в SQL не попадает.
// j.id в конце делает порядок стабильным: вакансии не «прыгают» между страницами.
$orders = [
    'newest'      => 'j.created_at DESC, j.id DESC',
    'salary_desc' => 'j.salary_max DESC, j.created_at DESC, j.id DESC',
    'salary_asc'  => 'j.salary_min ASC, j.created_at DESC, j.id DESC',
];
if ($matchSql !== '') {
    $orders['match'] = 'match_score DESC, j.created_at DESC, j.id DESC';
}
$sort = $_GET['sort'] ?? 'newest';
$orderSql = $orders[is_string($sort) ? $sort : 'newest'] ?? $orders['newest'];

// WHERE собирается из условий; значения идут только через ? (защита от SQL-инъекций)
$where = ['j.is_active = 1'];
$params = [];

if ($q !== '') {
    // % и _ в запросе — обычные символы, а не шаблон LIKE
    $like = '%' . addcslashes($q, '%_\\') . '%';
    $where[] = '(j.title LIKE ? OR co.name LIKE ?)';
    array_push($params, $like, $like);
}
if ($location !== '') {
    $where[] = 'j.location LIKE ?';
    $params[] = '%' . addcslashes($location, '%_\\') . '%';
}
if ($category !== '') {
    $where[] = 'c.slug = ?';
    $params[] = $category;
}
if ($type !== '') {
    $where[] = 'et.slug = ?';
    $params[] = $type;
}
if ($salaryMin !== null) {
    $where[] = 'j.salary_max >= ?';
    $params[] = $salaryMin;
}
$whereSql = ' WHERE ' . implode(' AND ', $where);

$stmt = $pdo->prepare('SELECT COUNT(*)' . JOB_FROM . $whereSql);
$stmt->execute($params);
$total = (int) $stmt->fetchColumn();

// Q1. Каталог: JOIN трёх справочников, фильтры, сортировка, LIMIT/OFFSET (только целые числа)
$offset = ($page - 1) * $perPage;
$stmt = $pdo->prepare(
    'SELECT j.id, j.employer_id, j.title, j.salary_min, j.salary_max, j.location,
            j.is_active, j.views_count, DATE(j.created_at) AS created_at,
            co.id AS company_id, co.name AS company, c.slug AS category, et.slug AS employment_type'
    . $extraSql . JOB_FROM . $whereSql .
    ' ORDER BY ' . $orderSql .
    ' LIMIT ' . (int) $perPage . ' OFFSET ' . (int) $offset
);
$stmt->execute([...$extraParams, ...$params]);

json_response([
    'items'    => array_map(fn (array $r): array => with_match(format_job($r), $r), $stmt->fetchAll()),
    'total'    => $total,
    'page'     => $page,
    'per_page' => $perPage,
    'pages'    => (int) ceil($total / $perPage),
]);
