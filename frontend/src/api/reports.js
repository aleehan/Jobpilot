import { request } from "./request.js";

// Отчёты администратора. Владелец: Участник 3.

/** { totals, applications_by_status, by_category, top_companies, registrations_by_month } */
export const getReports = () => request("/admin/reports.php");
