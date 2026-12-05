import { request } from "./request.js";

/** [{ id, value, label, jobs_count }] — публичный список категорий */
export const getCategories = () => request("/categories.php");

