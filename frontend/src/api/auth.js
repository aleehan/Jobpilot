import { request } from "./request.js";

export const getMe = () => request("/auth/me.php");

export const loginRequest = (email, password, remember = false) =>
  request("/auth/login.php", { method: "POST", body: { email, password, remember } });

/** values — весь объект формы, включая password_confirm и terms */
export const registerRequest = (values) =>
  request("/auth/register.php", { method: "POST", body: values });

export const logoutRequest = () => request("/auth/logout.php", { method: "POST" });
