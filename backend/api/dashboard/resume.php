<?php
// /api/dashboard/resume.php?id= — скачивание резюме по id ОТКЛИКА. Владелец: Участник 3.
//
// Кто может скачать:
//   employer  — только если отклик на его вакансию
//   admin     — любой
//   candidate — только свой отклик
// Иначе 404 (как будто файла нет). Ответ — сам файл, а не JSON, с Content-Disposition: attachment.
// Прямой доступ к backend/uploads закрыт .htaccess, поэтому другого пути к файлам нет.
require __DIR__ . '/../../init.php';

require_method('GET');
$user = require_role('employer', 'admin', 'candidate');
$id = require_id();

$stmt = db()->prepare(
    'SELECT a.user_id, j.employer_id, r.original_name, r.stored_name, r.mime_type
     FROM applications a
     JOIN jobs j    ON j.id = a.job_id
     JOIN resumes r ON r.id = a.resume_id
     WHERE a.id = ?'
);
$stmt->execute([$id]);
$row = $stmt->fetch();

$userId = (int) $user['id'];
$allowed = $row && match ($user['role']) {
    'admin'     => true,
    'employer'  => (int) $row['employer_id'] === $userId,
    'candidate' => (int) $row['user_id'] === $userId,
    default     => false,
};
if (!$allowed) {
    json_error(['form' => 'Resume not found'], 404);
}

// basename: даже если в базе окажется "../что-то", файл ищется только внутри UPLOAD_DIR
$path = UPLOAD_DIR . '/' . basename($row['stored_name']);
if (!is_file($path) || !is_readable($path)) {
    json_error(['form' => 'Resume file not found'], 404);
}

// Имя для браузера: ASCII-запасной вариант + полное имя в UTF-8 (RFC 6266)
$original = $row['original_name'];
$asciiName = preg_replace('/[^A-Za-z0-9._-]/', '_', $original) ?: 'resume';

// init.php поставил Content-Type: application/json — заменяем на тип файла
header('Content-Type: ' . $row['mime_type']);
header('Content-Disposition: attachment; filename="' . $asciiName . '"; filename*=UTF-8\'\'' . rawurlencode($original));
header('Content-Length: ' . filesize($path));
header('Cache-Control: private, no-store');

readfile($path);
exit;
