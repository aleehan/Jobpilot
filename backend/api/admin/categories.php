<?php
// /api/admin/categories.php — управление категориями (только admin)
//   GET             → [Category]
//   POST            вход: label, value (slug: a-z, 0-9, дефис) → 201 Category
//                   422 — ошибки полей, 409 — такой value уже занят
//   PUT    ?id=     вход: label, value → Category (404, 409, 422)
//   DELETE ?id=     → null; 409 «Category has jobs», если у категории есть вакансии
// Category: { id, value, label, jobs_count }  (jobs_count — все вакансии категории)
require __DIR__ . '/../../init.php';

$method = require_method('GET', 'POST', 'PUT', 'DELETE');
require_role('admin');

$pdo = db();

const CATEGORY_SELECT =
    'SELECT c.id, c.slug, c.name, COUNT(j.id) AS jobs_count
     FROM categories c
     LEFT JOIN jobs j ON j.category_id = c.id';

function format_category(array $r): array {
    return [
        'id'         => (int) $r['id'],
        'value'      => $r['slug'],
        'label'      => $r['name'],
        'jobs_count' => (int) $r['jobs_count'],
    ];
}

function find_category(PDO $pdo, int $id): ?array {
    $stmt = $pdo->prepare(CATEGORY_SELECT . ' WHERE c.id = ? GROUP BY c.id, c.slug, c.name');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    return $row ? format_category($row) : null;
}

/** Проверяет label и value; возвращает [label, slug] или отдаёт 422 */
function read_category_input(): array {
    $input = read_json();
    $label = clean_text($input['label'] ?? '', 80);
    $slug  = strtolower(clean_text($input['value'] ?? '', 50));

    $errors = [];
    if ($label === '') {
        $errors['label'] = 'Name is required';
    }
    if ($slug === '') {
        $errors['value'] = 'Slug is required';
    } elseif (!preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $slug)) {
        $errors['value'] = 'Use only lowercase letters, digits and hyphens';
    }
    if ($errors) json_error($errors, 422);

    return [$label, $slug];
}

/** true, если slug уже занят другой категорией ($exceptId — её id при редактировании) */
function slug_taken(PDO $pdo, string $slug, int $exceptId = 0): bool {
    $stmt = $pdo->prepare('SELECT id FROM categories WHERE slug = ? AND id <> ?');
    $stmt->execute([$slug, $exceptId]);
    return (bool) $stmt->fetch();
}

if ($method === 'GET') {
    $rows = $pdo->query(CATEGORY_SELECT . ' GROUP BY c.id, c.slug, c.name ORDER BY c.name')->fetchAll();
    json_response(array_map('format_category', $rows));
}

if ($method === 'POST') {
    [$label, $slug] = read_category_input();

    if (slug_taken($pdo, $slug)) {
        json_error(['value' => 'This slug is already used'], 409);
    }

    try {
        $pdo->prepare('INSERT INTO categories (slug, name) VALUES (?, ?)')->execute([$slug, $label]);
    } catch (PDOException $e) {
        // UNIQUE сработал между проверкой и вставкой (две вкладки одновременно)
        if ($e->getCode() === '23000') json_error(['value' => 'This slug is already used'], 409);
        throw $e;
    }

    json_response(find_category($pdo, (int) $pdo->lastInsertId()), 201);
}

$id = require_id();

if (!find_category($pdo, $id)) {
    json_error(['form' => 'Category not found'], 404);
}

if ($method === 'PUT') {
    [$label, $slug] = read_category_input();

    if (slug_taken($pdo, $slug, $id)) {
        json_error(['value' => 'This slug is already used'], 409);
    }

    try {
        $pdo->prepare('UPDATE categories SET slug = ?, name = ? WHERE id = ?')->execute([$slug, $label, $id]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') json_error(['value' => 'This slug is already used'], 409);
        throw $e;
    }

    json_response(find_category($pdo, $id));
}

// DELETE. Считаем все вакансии, не только активные: FK jobs → categories имеет ON DELETE RESTRICT
$stmt = $pdo->prepare('SELECT COUNT(*) FROM jobs WHERE category_id = ?');
$stmt->execute([$id]);
if ((int) $stmt->fetchColumn() > 0) {
    json_error(['form' => 'Category has jobs'], 409);
}

$pdo->prepare('DELETE FROM categories WHERE id = ?')->execute([$id]);
json_response(null);