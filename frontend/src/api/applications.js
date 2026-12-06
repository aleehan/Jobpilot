import { request } from "./request.js";

/** Мои отклики (новые сверху). Только для candidate → [Application] */
export const getMyApplications = () => request("/applications.php");

/**
 * Отправка отклика вместе с файлом резюме.
 * formData: job_id, full_name, email, phone, cover_letter, resume (File)
 * Ошибки: 409 «уже откликался», 413 «File is too large», 422 { full_name, email, phone, cover_letter, resume }
 */
export const createApplication = (formData) =>
  request("/applications.php", { method: "POST", body: formData });

/** Отозвать свой отклик (только в статусе pending, иначе 409) */
export const withdrawApplication = (id) =>
  request("/applications.php", { method: "DELETE", params: { id } });
