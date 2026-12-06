import { request } from "./request.js";

export const getProfile = () => request("/profile.php");

export const updateProfileRequest = (data) => request("/profile.php", { method: "PUT", body: data });

/** data: { current_password, new_password, new_password_confirm } */
export const changePasswordRequest = (data) =>
  request("/auth/password.php", { method: "PUT", body: data });
