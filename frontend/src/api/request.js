// Единственное место, где вызывается fetch. Владелец: Участник 1.
// Никогда не выбрасывает исключение: всегда возвращает { ok, status, data, errors }.

const API_URL = import.meta.env.VITE_API_URL || "/api";

// Событие для AuthContext: сервер ответил 401 — сессии больше нет (истекла или админ заблокировал)
export const SESSION_EXPIRED_EVENT = "jobpilot:session-expired";

/**
 * @param {string} path путь от /api, например "/jobs.php"
 * @param {{ method?: string, body?: object | FormData, params?: object }} [options]
 * @returns {Promise<{ ok: boolean, status: number, data: any, errors: Record<string, string> }>}
 */
export async function request(path, { method = "GET", body, params } = {}) {
  let url = API_URL + path;

  if (params) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== "" && value !== null && value !== undefined) query.set(key, value);
    }
    if (query.toString()) url += "?" + query.toString();
  }

  const options = { method, credentials: "include", headers: {} };
  if (body instanceof FormData) {
    options.body = body; // Content-Type браузер поставит сам
  } else if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(url, options);
    // На login.php 401 означает «неверный пароль», а не потерянную сессию
    if (response.status === 401 && path !== "/auth/login.php") {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    const json = await response.json().catch(() => null);
    if (!json) {
      return {
        ok: false,
        status: response.status,
        data: null,
        errors: { form: "Unexpected server response" },
      };
    }
    return {
      ok: response.ok && json.ok,
      status: response.status,
      data: json.data ?? null,
      errors: json.errors ?? {},
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      errors: { form: "Cannot reach the server. Check your connection." },
    };
  }
}
