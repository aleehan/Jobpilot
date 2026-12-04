import { request } from "./request.js";

/** params: { q, role, status, page } → { items, total, page, per_page, pages } */
export const getAdminUsers = (params) => request("/admin/users.php", { params });

export const setUserActive = (id, isActive) =>
  request("/admin/users.php", { method: "PUT", params: { id }, body: { is_active: isActive } });
