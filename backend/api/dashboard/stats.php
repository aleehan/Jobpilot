<?php
// /api/dashboard/stats.php — статистика работодателя (только employer). Владелец: Участник 3.
//
//   GET → { total_jobs, active_jobs, total_applications, pending_applications, avg_salary,
//           applications_by_day: [{ day: "2026-11-20", applications: 2 }] }  (Q7)
require __DIR__ . '/../../init.php';

require_method('GET');
$user = require_role('employer');
$employerId = (int) $user['id'];
$pdo = db();

// Q7, часть 1. Итоги: агрегаты по LEFT JOIN jobs → applications + подзапрос AVG
$stmt = $pdo->prepare(
    "SELECT COUNT(DISTINCT j.id)                                     AS total_jobs,
            COUNT(DISTINCT CASE WHEN j.is_active = 1 THEN j.id END) AS active_jobs,
            COUNT(a.id)                                              AS total_applications,
            COALESCE(SUM(a.status = 'pending'), 0)                   AS pending_applications,
            (SELECT ROUND(AVG((salary_min + salary_max) / 2))
             FROM jobs WHERE employer_id = ?)                        AS avg_salary
     FROM jobs j
     LEFT JOIN applications a ON a.job_id = j.id
     WHERE j.employer_id = ?"
);
$stmt->execute([$employerId, $employerId]);
$totals = $stmt->fetch();

// Q7, часть 2. Отклики по дням за последние 30 дней: GROUP BY по дате
$stmt = $pdo->prepare(
    'SELECT DATE(a.created_at) AS day, COUNT(*) AS applications
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     WHERE j.employer_id = ? AND a.created_at >= CURDATE() - INTERVAL 30 DAY
     GROUP BY DATE(a.created_at)
     ORDER BY day'
);
$stmt->execute([$employerId]);

json_response([
    'total_jobs'           => (int) $totals['total_jobs'],
    'active_jobs'          => (int) $totals['active_jobs'],
    'total_applications'   => (int) $totals['total_applications'],
    'pending_applications' => (int) $totals['pending_applications'],
    'avg_salary'           => (int) ($totals['avg_salary'] ?? 0),   // без вакансий AVG = NULL → 0
    'applications_by_day'  => array_map(fn (array $r): array => [
        'day'          => $r['day'],
        'applications' => (int) $r['applications'],
    ], $stmt->fetchAll()),
]);
