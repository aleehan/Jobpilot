<?php
// /api/saved_jobs.php — избранные вакансии соискателя (только candidate)
//
//   GET              → [Job + saved_at], сначала недавно сохранённые. Закрытые вакансии не показываются.
//   POST   {job_id}  → 201 { job_id, is_saved: true }. Повторное сохранение — не ошибка. 404 — нет вакансии.
//   DELETE ?job_id=  → { job_id, is_saved: false }. Удалить то, чего нет, — тоже не ошибка.
require __DIR__ . '/../init.php';

$method = require_method('GET', 'POST', 'DELETE');
$user = require_role('candidate');
$userId = (int) $user['id'];
$pdo = db();

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT j.id, j.employer_id, j.title, j.salary_min, j.salary_max, j.location,
                j.is_active, j.views_count, DATE(j.created_at) AS created_at, 1 AS is_saved,
                co.id AS company_id, co.name AS company, c.slug AS category, et.slug AS employment_type,
                s.created_at AS saved_at
         FROM saved_jobs s
         JOIN jobs j ON j.id = s.job_id
         JOIN companies co ON co.id = j.company_id
         JOIN categories c ON c.id = j.category_id
         JOIN employment_types et ON et.id = j.employment_type_id
         WHERE s.user_id = ? AND j.is_active = 1
         ORDER BY s.created_at DESC, j.id DESC'
    );
    $stmt->execute([$userId]);
    json_response(array_map(
        fn (array $r): array => format_job($r) + ['saved_at' => format_date($r['saved_at'])],
        $stmt->fetchAll()
    ));
}

if ($method === 'POST') {
    $input = read_json();
    $jobId = filter_var($input['job_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($jobId === false) json_error(['form' => 'Job not found'], 404);

    $stmt = $pdo->prepare('SELECT id FROM jobs WHERE id = ? AND is_active = 1');
    $stmt->execute([$jobId]);
    if (!$stmt->fetch()) json_error(['form' => 'Job not found'], 404);

    // INSERT IGNORE: двойной клик или вторая вкладка не дают ошибку первичного ключа
    $pdo->prepare('INSERT IGNORE INTO saved_jobs (user_id, job_id) VALUES (?, ?)')->execute([$userId, $jobId]);
    json_response(['job_id' => $jobId, 'is_saved' => true], 201);
}

// DELETE
$jobId = int_param('job_id');
if ($jobId === null) json_error(['form' => 'Job not found'], 404);
$pdo->prepare('DELETE FROM saved_jobs WHERE user_id = ? AND job_id = ?')->execute([$userId, $jobId]);
json_response(['job_id' => $jobId, 'is_saved' => false]);
