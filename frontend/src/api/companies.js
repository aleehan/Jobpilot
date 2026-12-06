import { request } from "./request.js";

/** Страница компании → { id, name, description, location, website, email, can_edit, jobs: [Job] } */
export const getCompany = (id) => request("/companies.php", { params: { id } });

/** Владелец меняет описание и контакты → тот же объект */
export const updateCompany = (id, data) =>
  request("/companies.php", { method: "PUT", params: { id }, body: data });
