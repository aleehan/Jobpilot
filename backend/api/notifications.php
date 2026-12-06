<?php
// /api/notifications.php — уведомления текущего пользователя (любая роль)
//
//   GET          → { unread_count, items: [{ id, message, is_read, created_at, link }] } — последние 20
//                  link — куда ведёт уведомление: соискателю /my-applications, работодателю /dashboard/applications
//   PUT          → { unread_count: 0 } — отметить все прочитанными
//   PUT  ?id=    → { unread_count } — отметить одно
require __DIR__ . '/../init.php';

$method = require_method('GET', 'PUT');
$user = require_login();
$userId = (int) $user['id'];
$pdo = db();

const NOTIFICATIONS_LIMIT = 20;

function unread_count(PDO $pdo, int $userId): int {
    $stmt = $pdo->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0');
    $stmt->execute([$userId]);
    return (int) $stmt->fetchColumn();
}

if ($method === 'PUT') {
    $id = int_param('id');
    if ($id === null) {
        $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0')->execute([$userId]);
    } else {
        // user_id в условии: чужое уведомление отметить нельзя
        $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')->execute([$id, $userId]);
    }
    json_response(['unread_count' => unread_count($pdo, $userId)]);
}

$stmt = $pdo->prepare(
    'SELECT id, application_id, message, is_read, created_at
     FROM notifications
     WHERE user_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT ' . NOTIFICATIONS_LIMIT
);
$stmt->execute([$userId]);

$link = match ($user['role']) {
    'candidate' => '/my-applications',
    'employer'  => '/dashboard/applications',
    default     => '/',
};

json_response([
    'unread_count' => unread_count($pdo, $userId),
    'items'        => array_map(fn (array $r): array => [
        'id'         => (int) $r['id'],
        'message'    => $r['message'],
        'is_read'    => (bool) $r['is_read'],
        'created_at' => $r['created_at'],
        'link'       => $r['application_id'] !== null ? $link : '/',
    ], $stmt->fetchAll()),
]);
