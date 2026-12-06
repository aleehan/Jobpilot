import { request } from "./request.js";

/** params: { q, status, page } → { items: [Job + employer_name, employer_email, applications_count], total, page, per_page, pages } */
export const getAdminJobs = (params) => request("/admin/jobs.php", { params });

/** Скрыть (true) или вернуть (false) вакансию */
export const setJobBlocked = (id, isBlocked) =>
  request("/admin/jobs.php", { method: "PUT", params: { id }, body: { is_blocked: isBlocked } });
