import { request } from "./request.js";

/**
 * Каталог. params: { q, location, category, type, salary_min, sort, page, per_page }
 * Пустые значения request() в адрес не добавляет.
 * → { items: [Job], total, page, per_page, pages }
 */
export const getJobs = (params) => request("/jobs.php", { params });

/** Одна вакансия → Job + has_applied, applications_count, related. 404, если нет или неактивна */
export const getJob = (id) => request("/jobs.php", { params: { id } });