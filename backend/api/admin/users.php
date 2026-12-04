<?php
// GET /api/admin/users.php?q=&role=&status=&page= — список пользователей с пагинацией
//   Ответ: { items: [User + is_active, created_at, jobs_count, applications_count],
//            total, page, per_page, pages }
// PUT /api/admin/users.php?id= — блокировка / разблокировка
//   Вход: is_active (true/false). Ответ: тот же объект пользователя.
//   422 — нельзя заблокировать себя, 404 — нет такого пользователя.
require __DIR__ . '/../../init.php';

const USERS_PER_PAGE = 10;

$method = require_method('GET', 'PUT');
$admin = require_role('admin');

/** Строка из Q11 → объект для фронтенда */
function format_admin_user(array $row): array {
    return format_user($row) + [
        'is_active'          => (bool) $row['is_active'],
        'created_at'         => format_date($row['created_at']),
        'jobs_count'         => (int) $row['jobs_count'],
        'applications_count' => (int) $row['applications_count'],
    ];
}

// Q11. Пользователи для админа: LEFT JOIN, подзапрос, поиск.
// Условия WHERE добавляются в $where, значения — в $params.
$select =
    'SELECT u.id, u.role, u.first_name, u.last_name, u.email, u.phone, u.location,
            u.about, u.company_name, u.is_active, u.created_at,
            (SELECT COUNT(*) FROM jobs j WHERE j.employer_id = u.id) AS jobs_count,
            COUNT(a.id) AS applications_count
     FROM users u
     LEFT JOIN applications a ON a.user_id = u.id';

if ($method === 'GET') {
    $q      = clean_text($_GET['q'] ?? '', 100);
    $role   = $_GET['role'] ?? '';
    $status = $_GET['status'] ?? '';
    $page   = int_param('page') ?? 1;

    $where = [];
    $params = [];

    if ($q !== '') {
        // % и _ в строке поиска — обычные символы, а не шаблон LIKE
        $like = '%' . addcslashes($q, '%_\\') . '%';
        $where[] = '(u.email LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ?)';
        array_push($params, $like, $like, $like);
    }
    if (in_array($role, ['candidate', 'employer', 'admin'], true)) {
        $where[] = 'u.role = ?';
        $params[] = $role;
    }
    if ($status === 'active' || $status === 'blocked') {
        $where[] = 'u.is_active = ?';
        $params[] = $status === 'active' ? 1 : 0;
    }

    $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';

    $stmt = db()->prepare('SELECT COUNT(*) FROM users u' . $whereSql);
    $stmt->execute($params);
    $total = (int) $stmt->fetchColumn();

    // LIMIT и OFFSET — только целые числа, вставляются после приведения к (int)
    $offset = ($page - 1) * USERS_PER_PAGE;
    $stmt = db()->prepare(
        $select . $whereSql .
        ' GROUP BY u.id
          ORDER BY u.created_at DESC, u.id DESC
          LIMIT ' . (int) USERS_PER_PAGE . ' OFFSET ' . (int) $offset
    );
    $stmt->execute($params);

    json_response([
        'items'    => array_map('format_admin_user', $stmt->fetchAll()),
        'total'    => $total,
        'page'     => $page,
        'per_page' => USERS_PER_PAGE,
        'pages'    => (int) ceil($total / USERS_PER_PAGE),
    ]);
}

// PUT ?id=
$id = require_id();
$input = read_json();

if (!array_key_exists('is_active', $input) || !is_bool($input['is_active'])) {
    json_error(['is_active' => 'is_active must be true or false'], 422);
}
$isActive = $input['is_active'];

if ($id === (int) $admin['id'] && !$isActive) {
    json_error(['is_active' => 'You cannot block your own account'], 422);
}

$pdo = db();

$stmt = $pdo->prepare('SELECT id FROM users WHERE id = ?');
$stmt->execute([$id]);
if (!$stmt->fetch()) {
    json_error(['form' => 'User not found'], 404);
}

// После блокировки current_user() вернёт null — сессия пользователя сразу перестаёт работать
$pdo->prepare('UPDATE users SET is_active = ? WHERE id = ?')->execute([$isActive ? 1 : 0, $id]);

$stmt = $pdo->prepare($select . ' WHERE u.id = ? GROUP BY u.id');
$stmt->execute([$id]);

json_response(format_admin_user($stmt->fetch()));
