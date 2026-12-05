<?php
// GET /api/categories.php — список категорий (публичный)
// Ответ: [{ id, value, label, jobs_count }]
//   value = slug, label = name — тот же формат, что CATEGORIES в constants.js
require __DIR__ . '/../init.php';

require_method('GET');

// Q2. Категории с числом активных вакансий: LEFT JOIN, COUNT, GROUP BY.
// LEFT JOIN нужен, чтобы категория без вакансий тоже попала в список с 0.
$rows = db()->query(
    'SELECT c.id, c.slug, c.name, COUNT(j.id) AS jobs_count
     FROM categories c
     LEFT JOIN jobs j ON j.category_id = c.id AND j.is_active = 1
     GROUP BY c.id, c.slug, c.name
     ORDER BY c.name'
)->fetchAll();

json_response(array_map(fn (array $r): array => [
    'id'         => (int) $r['id'],
    'value'      => $r['slug'],
    'label'      => $r['name'],
    'jobs_count' => (int) $r['jobs_count'],
], $rows));
