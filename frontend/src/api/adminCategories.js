import { request } from "./request.js";

/** [{ id, value, label, jobs_count }] — jobs_count здесь считает все вакансии категории */
export const getAdminCategories = () => request("/admin/categories.php");

/** values: { label, value } → 201 Category | errors { label, value, form } */
export const createCategory = (values) =>
  request("/admin/categories.php", { method: "POST", body: values });

export const updateCategory = (id, values) =>
  request("/admin/categories.php", { method: "PUT", params: { id }, body: values });

/** 409 «Category has jobs», если в категории есть вакансии */
export const deleteCategory = (id) =>
  request("/admin/categories.php", { method: "DELETE", params: { id } });