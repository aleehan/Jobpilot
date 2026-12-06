<?php
// /api/admin/reports.php — отчёты для администратора (только admin). Владелец: Участник 3.
//
//   GET → {
//     totals:                 { users, candidates, employers, blocked_users, companies, jobs, active_jobs,
//                               applications, new_jobs_7d, new_applications_7d },
//     applications_by_status: [{ status, applications }],
//     by_category:            [{ category, jobs, avg_max_salary, top_salary }]          (Q9)
//     top_companies:          [{ company, employer_email, jobs, applications }]         (Q10)
//     registrations_by_month: [{ month: "2026-10", role, users }]                       (Q12)
//   }
require __DIR__ . '/../../init.php';

require_method('GET');
require_role('admin');
$pdo = db();

// Общие итоги: подзапросы, COUNT, условия по дате
$totals = $pdo->query(
    "SELECT
        (SELECT COUNT(*) FROM users)                                     AS users,
        (SELECT COUNT(*) FROM users WHERE role = 'candidate')            AS candidates,
        (SELECT COUNT(*) FROM users WHERE role = 'employer')             AS employers,
        (SELECT COUNT(*) FROM users WHERE is_active = 0)                 AS blocked_users,
        (SELECT COUNT(*) FROM companies)                                 AS companies,
        (SELECT COUNT(*) FROM jobs)                                      AS jobs,
        (SELECT COUNT(*) FROM jobs WHERE is_active = 1)                  AS active_jobs,
        (SELECT COUNT(*) FROM applications)                              AS applications,
        (SELECT COUNT(*) FROM jobs
          WHERE created_at >= NOW() - INTERVAL 7 DAY)                    AS new_jobs_7d,
        (SELECT COUNT(*) FROM applications
          WHERE created_at >= NOW() - INTERVAL 7 DAY)                    AS new_applications_7d"
)->fetch();

// Отклики по статусам: GROUP BY
$byStatus = $pdo->query(
    "SELECT status, COUNT(*) AS applications
     FROM applications
     GROUP BY status
     ORDER BY FIELD(status, 'pending', 'reviewed', 'accepted', 'rejected')"
)->fetchAll();

// Q9. Отчёт по категориям: AVG, MAX, COUNT, GROUP BY, HAVING (только категории с 2+ активными вакансиями)
$byCategory = $pdo->query(
    'SELECT c.name AS category, COUNT(j.id) AS jobs,
            ROUND(AVG(j.salary_max)) AS avg_max_salary, MAX(j.salary_max) AS top_salary
     FROM categories c
     JOIN jobs j ON j.category_id = c.id AND j.is_active = 1
     GROUP BY c.id, c.name
     HAVING COUNT(j.id) >= 2
     ORDER BY avg_max_salary DESC'
)->fetchAll();

// Q10. Топ компаний по откликам: JOIN 3 таблиц + LEFT JOIN, COUNT, HAVING
$topCompanies = $pdo->query(
    'SELECT co.name AS company, u.email AS employer_email,
            COUNT(DISTINCT j.id) AS jobs, COUNT(a.id) AS applications
     FROM companies co
     JOIN users u ON u.id = co.employer_id
     JOIN jobs j  ON j.company_id = co.id
     LEFT JOIN applications a ON a.job_id = j.id
     GROUP BY co.id, co.name, u.email
     HAVING COUNT(a.id) > 0
     ORDER BY applications DESC, jobs DESC, company
     LIMIT 5'
)->fetchAll();

// Q12. Регистрации по месяцам и ролям: DATE_FORMAT, GROUP BY
$registrations = $pdo->query(
    "SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, role, COUNT(*) AS users
     FROM users
     GROUP BY DATE_FORMAT(created_at, '%Y-%m'), role
     ORDER BY month, role"
)->fetchAll();

json_response([
    'totals' => array_map('intval', $totals),
    'applications_by_status' => array_map(fn (array $r): array => [
        'status'       => $r['status'],
        'applications' => (int) $r['applications'],
    ], $byStatus),
    'by_category' => array_map(fn (array $r): array => [
        'category'       => $r['category'],
        'jobs'           => (int) $r['jobs'],
        'avg_max_salary' => (int) $r['avg_max_salary'],
        'top_salary'     => (int) $r['top_salary'],
    ], $byCategory),
    'top_companies' => array_map(fn (array $r): array => [
        'company'        => $r['company'],
        'employer_email' => $r['employer_email'],
        'jobs'           => (int) $r['jobs'],
        'applications'   => (int) $r['applications'],
    ], $topCompanies),
    'registrations_by_month' => array_map(fn (array $r): array => [
        'month' => $r['month'],
        'role'  => $r['role'],
        'users' => (int) $r['users'],
    ], $registrations),
]);
