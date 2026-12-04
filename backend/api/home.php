<?php
// GET /api/home.php — данные главной страницы
// Ответ: { stats: { live_jobs, companies, candidates, new_jobs },
//          popular: [{ title, positions, slug }] }
require __DIR__ . '/../init.php';

require_method('GET');

$pdo = db();

// Q3. Статистика главной: подзапросы, COUNT DISTINCT, условие по дате
$stats = $pdo->query(
    "SELECT
       (SELECT COUNT(*) FROM jobs WHERE is_active = 1)                          AS live_jobs,
       (SELECT COUNT(DISTINCT company_id) FROM jobs WHERE is_active = 1)        AS companies,
       (SELECT COUNT(*) FROM users WHERE role = 'candidate' AND is_active = 1)  AS candidates,
       (SELECT COUNT(*) FROM jobs
          WHERE is_active = 1 AND created_at >= NOW() - INTERVAL 7 DAY)         AS new_jobs"
)->fetch();

// Q2. Категории с числом активных вакансий: LEFT JOIN, COUNT, GROUP BY.
// LEFT JOIN нужен, чтобы категория без вакансий тоже попала в список с 0.
$rows = $pdo->query(
    'SELECT c.id, c.slug, c.name, COUNT(j.id) AS jobs_count
     FROM categories c
     LEFT JOIN jobs j ON j.category_id = c.id AND j.is_active = 1
     GROUP BY c.id, c.slug, c.name
     ORDER BY jobs_count DESC, c.name'
)->fetchAll();

json_response([
    'stats' => [
        'live_jobs'  => (int) $stats['live_jobs'],
        'companies'  => (int) $stats['companies'],
        'candidates' => (int) $stats['candidates'],
        'new_jobs'   => (int) $stats['new_jobs'],
    ],
    'popular' => array_map(fn (array $r): array => [
        'title'     => $r['name'],
        'positions' => (int) $r['jobs_count'],
        'slug'      => $r['slug'],
    ], $rows),
]);
