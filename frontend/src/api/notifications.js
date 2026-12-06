import { request } from "./request.js";

/** → { unread_count, items: [{ id, message, is_read, created_at, link }] } */
export const getNotifications = () => request("/notifications.php");

/** Отметить все прочитанными → { unread_count } */
export const markNotificationsRead = () => request("/notifications.php", { method: "PUT" });
