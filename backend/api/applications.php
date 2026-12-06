<?php
// /api/applications.php — отклики соискателя (только candidate)
//
//   GET  → [Application] текущего пользователя, новые сверху (Q5)
//          к полям из раздела 6.3 добавлены: employment_type, salary_min, salary_max, job_is_active,
//          employer_comment (сообщение работодателя, может быть пустым)
//
//   DELETE ?id=  → null. Отозвать можно только свой отклик в статусе pending (иначе 409).
//          История и уведомления по отклику удаляются каскадом, файл резюме — вместе с ним.
//
//   POST (multipart/form-data): job_id, full_name, email, phone, cover_letter, resume (файл)
//          → 201 Application
//          404 вакансии нет или она неактивна, 409 уже откликался,
//          413 весь запрос больше post_max_size, 422 ошибки полей и файла (в том числе размер)
//
// require_role('candidate'): заблокированный пользователь получает 401, фронтенд разлогинивает его сам.
require __DIR__ . '/../init.php';

$method = require_method('GET', 'POST', 'DELETE');
$user = require_role('candidate');
$pdo = db();

// Расширение → допустимые MIME, которые определяет finfo_file по содержимому файла.
// У docx и doc разные сборки libmagic дают разные значения, поэтому список шире одного типа.
const RESUME_TYPES = [
    'pdf'  => [
        'mime'    => 'application/pdf',
        'detected' => ['application/pdf'],
    ],
    'doc'  => [
        'mime'    => 'application/msword',
        'detected' => ['application/msword', 'application/vnd.ms-office', 'application/x-ole-storage', 'application/CDFV2'],
    ],
    'docx' => [
        'mime'    => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'detected' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'],
    ],
];

/** Q5. Отклики пользователя: JOIN 4 таблиц, сортировка по дате. $applicationId — один отклик. */
function fetch_applications(PDO $pdo, int $userId, ?int $applicationId = null): array {
    $sql =
        'SELECT a.id, a.job_id, a.user_id, a.full_name, a.email, a.phone, a.cover_letter,
                a.status, a.employer_comment, a.created_at,
                r.original_name AS resume_name,
                j.title AS job_title, j.location, j.salary_min, j.salary_max,
                j.is_active AS job_is_active,
                co.id AS company_id, co.name AS company, et.slug AS employment_type
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN companies co ON co.id = j.company_id
         JOIN employment_types et ON et.id = j.employment_type_id
         JOIN resumes r ON r.id = a.resume_id
         WHERE a.user_id = ?';
    $params = [$userId];
    if ($applicationId !== null) {
        $sql .= ' AND a.id = ?';
        $params[] = $applicationId;
    }
    $stmt = $pdo->prepare($sql . ' ORDER BY a.created_at DESC, a.id DESC');
    $stmt->execute($params);

    return array_map(fn (array $row): array => format_application($row) + [
        'employment_type' => $row['employment_type'],
        'salary_min'      => (int) $row['salary_min'],
        'salary_max'      => (int) $row['salary_max'],
        'job_is_active'   => (bool) $row['job_is_active'],
    ], $stmt->fetchAll());
}

if ($method === 'GET') {
    json_response(fetch_applications($pdo, (int) $user['id']));
}

// ---------------------------------------------------------------------
// DELETE: соискатель отзывает отклик, пока работодатель его не рассмотрел
// ---------------------------------------------------------------------
if ($method === 'DELETE') {
    $id = require_id();

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'SELECT a.status, a.resume_id, r.stored_name
             FROM applications a JOIN resumes r ON r.id = a.resume_id
             WHERE a.id = ? AND a.user_id = ?
             FOR UPDATE'
        );
        $stmt->execute([$id, $user['id']]);
        $row = $stmt->fetch();
        if (!$row) {
            $pdo->rollBack();
            json_error(['form' => 'Application not found'], 404);
        }
        if ($row['status'] !== 'pending') {
            $pdo->rollBack();
            json_error(['form' => 'Only pending applications can be withdrawn'], 409);
        }

        $pdo->prepare('DELETE FROM applications WHERE id = ?')->execute([$id]);

        // Резюме загружалось вместе с этим откликом: если больше нигде не используется — удаляем
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM applications WHERE resume_id = ?');
        $stmt->execute([$row['resume_id']]);
        $deleteFile = (int) $stmt->fetchColumn() === 0;
        if ($deleteFile) {
            $pdo->prepare('DELETE FROM resumes WHERE id = ?')->execute([$row['resume_id']]);
        }

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }

    // Файлы тестовых данных (seed_*) лежат в Git — их не трогаем
    if ($deleteFile && !str_starts_with($row['stored_name'], 'seed_')) {
        @unlink(UPLOAD_DIR . '/' . $row['stored_name']);
    }
    json_response(null);
}

// ---------------------------------------------------------------------
// POST: отклик с резюме
// ---------------------------------------------------------------------

// 1. Файл больше post_max_size: PHP не разобрал тело запроса, $_POST и $_FILES пусты
if (!$_FILES && !$_POST && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
    json_error(['resume' => 'File is too large', 'form' => 'File is too large'], 413);
}

// 2. Вакансия должна существовать и быть активной
$jobId = filter_var($_POST['job_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
if ($jobId === false) {
    json_error(['form' => 'Job not found'], 404);
}
$stmt = $pdo->prepare('SELECT id FROM jobs WHERE id = ? AND is_active = 1');
$stmt->execute([$jobId]);
if (!$stmt->fetch()) {
    json_error(['form' => 'Job not found'], 404);
}

// 3. Один отклик на вакансию. Вторая защита — UNIQUE (job_id, user_id) в базе.
$stmt = $pdo->prepare('SELECT id FROM applications WHERE job_id = ? AND user_id = ?');
$stmt->execute([$jobId, $user['id']]);
if ($stmt->fetch()) {
    json_error(['form' => 'You have already applied for this job'], 409);
}

// 4. Поля формы
$fullName    = clean_text($_POST['full_name'] ?? '', 100);
$email       = clean_text($_POST['email'] ?? '', 255);
$phone       = clean_text($_POST['phone'] ?? '', 30);
$coverLetter = clean_text($_POST['cover_letter'] ?? '', 5000);

$errors = [];
if ($fullName === '') $errors['full_name'] = 'Enter your full name';
if ($email === '') {
    $errors['email'] = 'Enter your email';
} elseif (!is_valid_email($email)) {
    $errors['email'] = 'Enter a valid email';
}
if ($phone === '') $errors['phone'] = 'Enter your phone number';
if ($coverLetter === '') $errors['cover_letter'] = 'Write a short cover letter';

// 5. Файл резюме (раздел 7.6)
$file = $_FILES['resume'] ?? null;
$extension = '';
if (!is_array($file) || is_array($file['error'] ?? null)) {
    $errors['resume'] = 'Attach your resume';
} elseif (in_array($file['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
    // Файл больше upload_max_filesize, а значит и больше нашего лимита в 5 МБ
    $errors['resume'] = 'Resume must be 5 MB or smaller';
} elseif ($file['error'] !== UPLOAD_ERR_OK) {
    $errors['resume'] = 'Attach your resume';
} elseif ($file['size'] > RESUME_MAX_BYTES) {
    $errors['resume'] = 'Resume must be 5 MB or smaller';
} else {
    $extension = strtolower(pathinfo((string) $file['name'], PATHINFO_EXTENSION));
    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $detected = $finfo ? finfo_file($finfo, $file['tmp_name']) : false;
    if (
        !isset(RESUME_TYPES[$extension])
        || !in_array($detected, RESUME_TYPES[$extension]['detected'], true)
    ) {
        $errors['resume'] = 'Resume must be a PDF, DOC or DOCX file';
    }
}

if ($errors) {
    json_error($errors, 422);
}

// 6. Файл сохраняется под случайным именем: имя от пользователя никогда не становится путём
if (!is_dir(UPLOAD_DIR) && !mkdir(UPLOAD_DIR, 0775, true)) {
    json_error(['form' => 'Could not save the file'], 500);
}
$storedName = bin2hex(random_bytes(16)) . '.' . $extension;
$storedPath = UPLOAD_DIR . '/' . $storedName;
if (!move_uploaded_file($file['tmp_name'], $storedPath)) {
    json_error(['form' => 'Could not save the file'], 500);
}

// 7. Транзакция: резюме → отклик → история статусов. Любая ошибка откатывает всё и удаляет файл.
$pdo->beginTransaction();
try {
    $pdo->prepare(
        'INSERT INTO resumes (user_id, original_name, stored_name, mime_type, size_bytes)
         VALUES (?, ?, ?, ?, ?)'
    )->execute([
        $user['id'],
        clean_text($file['name'], 255),
        $storedName,
        RESUME_TYPES[$extension]['mime'],
        (int) $file['size'],
    ]);
    $resumeId = (int) $pdo->lastInsertId();

    $pdo->prepare(
        'INSERT INTO applications (job_id, user_id, resume_id, full_name, email, phone, cover_letter)
         VALUES (?, ?, ?, ?, ?, ?, ?)'
    )->execute([$jobId, $user['id'], $resumeId, $fullName, $email, $phone, $coverLetter]);
    $applicationId = (int) $pdo->lastInsertId();

    $pdo->prepare(
        "INSERT INTO application_status_history (application_id, old_status, new_status, changed_by)
         VALUES (?, NULL, 'pending', ?)"
    )->execute([$applicationId, $user['id']]);

    // Уведомление работодателю о новом отклике
    $stmt = $pdo->prepare('SELECT employer_id, title FROM jobs WHERE id = ?');
    $stmt->execute([$jobId]);
    $job = $stmt->fetch();
    notify((int) $job['employer_id'], sprintf('New application from %s for "%s".', $fullName, $job['title']), $applicationId);

    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    @unlink($storedPath);
    // Две вкладки отправили отклик одновременно: сработал UNIQUE (job_id, user_id)
    if ($e instanceof PDOException && $e->getCode() === '23000') {
        json_error(['form' => 'You have already applied for this job'], 409);
    }
    throw $e; // init.php вернёт 500
}

json_response(fetch_applications($pdo, (int) $user['id'], $applicationId)[0], 201);
