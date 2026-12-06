<?php
// GET /api/recommendations.php?limit= — вакансии, подходящие соискателю (только candidate)
//   Подбор по желаемой категории и навыкам из профиля (job_match_sql в helpers.php).
//   Не показываются вакансии, на которые соискатель уже откликнулся.
//   Ответ: { has_preferences: bool, items: [Job + match_percent, matched_skills] }
//   limit: по умолчанию 3, максимум 12. Без заполненных предпочтений — has_preferences: false, items: [].
require __DIR__ . '/../init.php';

require_method('GET');
$user = require_role('candidate');

$match = job_match_sql($user);
if ($match === null) {
    json_response(['has_preferences' => false, 'items' => []]);
}
[$matchSql, $matchParams] = $match;

$limit = min(int_param('limit') ?? 3, 12);

$stmt = db()->prepare(
    'SELECT j.id, j.employer_id, j.title, j.salary_min, j.salary_max, j.location,
            j.is_active, j.views_count, DATE(j.created_at) AS created_at,
            co.id AS company_id, co.name AS company, c.slug AS category, et.slug AS employment_type,
            EXISTS (SELECT 1 FROM saved_jobs s WHERE s.job_id = j.id AND s.user_id = ?) AS is_saved'
    . $matchSql .
    ' FROM jobs j
      JOIN companies co ON co.id = j.company_id
      JOIN categories c ON c.id = j.category_id
      JOIN employment_types et ON et.id = j.employment_type_id
      WHERE j.is_active = 1
        AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.job_id = j.id AND a.user_id = ?)
      HAVING match_score > 0
      ORDER BY match_score DESC, j.created_at DESC, j.id DESC
      LIMIT ' . (int) $limit
);
$stmt->execute([$user['id'], ...$matchParams, $user['id']]);

json_response([
    'has_preferences' => true,
    'items'           => array_map(fn (array $r): array => with_match(format_job($r), $r), $stmt->fetchAll()),
]);
