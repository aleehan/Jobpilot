import { request } from "./request.js";

/** Избранные вакансии соискателя → [Job + saved_at] */
export const getSavedJobs = () => request("/saved_jobs.php");

export const saveJob = (jobId) =>
  request("/saved_jobs.php", { method: "POST", body: { job_id: jobId } });

export const unsaveJob = (jobId) =>
  request("/saved_jobs.php", { method: "DELETE", params: { job_id: jobId } });
