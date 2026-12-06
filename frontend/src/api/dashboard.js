import { request } from "./request.js";

// Панель работодателя. Владелец: Участник 3.

/** [Job] свои вакансии, включая неактивные, + applications_count, pending_count, last_application_at */
export const getMyJobs = () => request("/dashboard/jobs.php");

/** Одна своя вакансия с description и requirements. 404, если чужая */
export const getMyJob = (id) => request("/dashboard/jobs.php", { params: { id } });

/** data: { title, company, category, employment_type, salary_min, salary_max, location, description, requirements[], is_active } */
export const createJob = (data) => request("/dashboard/jobs.php", { method: "POST", body: data });

export const updateJob = (id, data) =>
  request("/dashboard/jobs.php", { method: "PUT", params: { id }, body: data });

export const deleteJob = (id) =>
  request("/dashboard/jobs.php", { method: "DELETE", params: { id } });

/** filters: { job_id, status } → [Application] + resume_url, history */
export const getEmployerApplications = (filters) =>
  request("/dashboard/applications.php", { params: filters });

/** comment — необязательное сообщение соискателю; не передан — сообщение не меняется */
export const updateApplicationStatus = (id, status, comment) =>
  request("/dashboard/applications.php", {
    method: "PUT",
    params: { id },
    body: comment === undefined ? { status } : { status, comment },
  });

/** { total_jobs, active_jobs, total_applications, pending_applications, avg_salary, applications_by_day } */
export const getStats = () => request("/dashboard/stats.php");
