import { request } from "./request.js";

export const getProfile = () => request("/profile.php");

export const updateProfileRequest = (data) => request("/profile.php", { method: "PUT", body: data });
