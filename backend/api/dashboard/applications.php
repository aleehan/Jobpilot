<?php
// /api/dashboard/applications.php — отклики на вакансии работодателя (только employer). Владелец: Участник 3.
//
//   GET          ?job_id=&status=  → [Application] на свои вакансии, новые сверху (Q8)
//                к полям из раздела 6.3 добавлены: resume_url, history [{ old_status, new_status,
//                changed_at, changed_by }]
//                Неизвестный status → 422, чужой job_id → пустой список
//   PUT    ?id=  вход: status (pending | reviewed | accepted | rejected),
//                comment — необязательное сообщение соискателю (до 500 символов, "" — удалить) → Application
//                Соискатель получает уведомление о новом статусе или новом сообщении.
//                404 отклик на чужую вакансию, 422 неизвестный статус
//                Транзакция: SELECT ... FOR UPDATE → UPDATE applications → INSERT history
require __DIR__ . '/../../init.php';

$method = require_method('GET', 'PUT');
$user = require_role('employer');
$employerId = (int) $user['id'];
$pdo = db();

const APPLICATION_STATUSES = ['pending', 'reviewed', 'accepted', 'rejected'];

/**
 * Q8. Отклики на вакансии работодателя: JOIN 5 таблиц, несколько необязательных условий.
 * Отклики заблокированных соискателей не показываются (u.is_active = 1).
 */
function fetch_employer_applications(PDO $pdo, int $employerId, array $filters = []): array {
    $sql =
        'SELECT a.id, a.job_id, a.user_id, a.full_name, a.email, a.phone, a.cover_letter,
                a.status, a.employer_comment, a.created_at,
                j.title AS job_title, j.location, co.name AS company,
                r.original_name AS resume_name
         FROM applications a
         JOIN jobs j      ON j.id = a.job_id
         JOIN companies co ON co.id = j.company_id
         JOIN users u     ON u.id = a.user_id
         JOIN resumes r   ON r.id = a.resume_id
         WHERE j.employer_id = ? AND u.is_active = 1';
    $params = [$employerId];

    foreach (['id' => 'a.id', 'job_id' => 'a.job_id', 'status' => 'a.status'] as $key => $column) {
        if (isset($filters[$key])) {
            $sql .= " AND $column = ?";   // имя колонки из белого списка выше, значение — через ?
            $params[] = $filters[$key];
        }
    }

    $stmt = $pdo->prepare($sql . ' ORDER BY a.created_at DESC, a.id DESC');
    $stmt->execute($params);
    $rows = $stmt->fetchAll();
    if (!$rows) return [];

    // История статусов всех найденных откликов одним запросом
    $ids = array_map(fn (array $row): int => (int) $row['id'], $rows);
    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $stmt = $pdo->prepare(
        "SELECT h.application_id, h.old_status, h.new_status, h.changed_at,
                CONCAT(u.first_name, ' ', u.last_name) AS changed_by
         FROM application_status_history h
         JOIN users u ON u.id = h.changed_by
         WHERE h.application_id IN ($placeholders)
         ORDER BY h.changed_at, h.id"
    );
    $stmt->execute($ids);
    $history = [];
    foreach ($stmt->fetchAll() as $item) {
        $history[(int) $item['application_id']][] = [
            'old_status' => $item['old_status'],
            'new_status' => $item['new_status'],
            'changed_at' => $item['changed_at'],
            'changed_by' => $item['changed_by'],
        ];
    }

    return array_map(fn (array $row): array => format_application($row) + [
        'resume_url' => '/api/dashboard/resume.php?id=' . (int) $row['id'],
        'history'    => $history[(int) $row['id']] ?? [],
    ], $rows);
}

// ---------------------------------------------------------------------
// GET: список с фильтрами
// ---------------------------------------------------------------------

if ($method === 'GET') {
    $filters = [];

    if (isset($_GET['job_id']) && $_GET['job_id'] !== '') {
        $jobId = int_param('job_id');
        if ($jobId === null) json_error(['form' => 'Invalid job id'], 400);
        $filters['job_id'] = $jobId;
    }

    if (isset($_GET['status']) && $_GET['status'] !== '') {
        if (!in_array($_GET['status'], APPLICATION_STATUSES, true)) {
            json_error(['status' => 'Unknown status'], 422);
        }
        $filters['status'] = $_GET['status'];
    }

    json_response(fetch_employer_applications($pdo, $employerId, $filters));
}

// ---------------------------------------------------------------------
// PUT: смена статуса
// ---------------------------------------------------------------------

$id = require_id();
$input = read_json();
$status = $input['status'] ?? '';

if (!is_string($status) || !in_array($status, APPLICATION_STATUSES, true)) {
    json_error(['status' => 'Unknown status'], 422);
}

// comment не прислали — сообщение не меняется
$hasComment = array_key_exists('comment', $input);
// Массив или объект вместо текста — ошибка, а не молчаливое удаление сообщения
if ($hasComment && !is_string($input['comment'])) json_error(['comment' => 'Message must be text'], 422);
$comment = $hasComment ? clean_text($input['comment'], 501) : '';
if (mb_strlen($comment) > 500) json_error(['comment' => 'Message must be at most 500 characters'], 422);

const STATUS_MESSAGES = [
    'pending'  => 'Your application for "%s" is pending again.',
    'reviewed' => 'Your application for "%s" was reviewed.',
    'accepted' => 'Your application for "%s" was accepted.',
    'rejected' => 'Your application for "%s" was rejected.',
];

$pdo->beginTransaction();
try {
    // Блокируем строку и сразу проверяем, что отклик на вакансию ЭТОГО работодателя
    $stmt = $pdo->prepare(
        'SELECT a.status, a.employer_comment, a.user_id, j.title
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         WHERE a.id = ? AND j.employer_id = ?
         FOR UPDATE'
    );
    $stmt->execute([$id, $employerId]);
    $current = $stmt->fetch();
    $oldStatus = $current ? $current['status'] : false;

    if ($oldStatus === false) {
        $pdo->rollBack();
        json_error(['form' => 'Application not found'], 404);
    }

    // Тот же статус — менять нечего, в историю не пишем
    if ($oldStatus !== $status) {
        $pdo->prepare('UPDATE applications SET status = ? WHERE id = ?')
            ->execute([$status, $id]);
        $pdo->prepare(
            'INSERT INTO application_status_history (application_id, old_status, new_status, changed_by)
             VALUES (?, ?, ?, ?)'
        )->execute([$id, $oldStatus, $status, $employerId]);
        notify((int) $current['user_id'], sprintf(STATUS_MESSAGES[$status], $current['title']), $id);
    }

    if ($hasComment && $comment !== $current['employer_comment']) {
        $pdo->prepare('UPDATE applications SET employer_comment = ? WHERE id = ?')->execute([$comment, $id]);
        if ($comment !== '') {
            notify(
                (int) $current['user_id'],
                sprintf('The employer sent you a message about "%s".', $current['title']),
                $id
            );
        }
    }

    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $e; // init.php вернёт 500
}

$updated = fetch_employer_applications($pdo, $employerId, ['id' => $id]);
// Соискателя заблокировали: статус сохранён, но в списке его отклик не показывается
if (!$updated) json_error(['form' => 'Application not found'], 404);

json_response($updated[0]);
