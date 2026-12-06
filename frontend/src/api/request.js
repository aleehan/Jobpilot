// Единственное место, где вызывается fetch. Владелец: Участник 1.
// Никогда не выбрасывает исключение: всегда возвращает { ok, status, data, errors }.

const API_URL = import.meta.env.VITE_API_URL || "/api";

// Событие для AuthContext: сервер ответил 401 — сессии больше нет (истекла или админ заблокировал)
export const SESSION_EXPIRED_EVENT = "jobpilot:session-expired";

// Хостинг InfinityFree пропускает запросы только с cookie __test, которую ставит его проверка
// при открытии страницы (скрипт /aes.js). Если cookie нет или она устарела, вместо JSON приходит
// HTML этой проверки. Тогда перезагружаем страницу: проверка пройдёт в браузере и поставит cookie.
// Не чаще раза в 30 секунд, чтобы не уйти в бесконечную перезагрузку.
const HOST_CHECK_KEY = "jobpilot:host-check-reload";

function isHostingCheck(text) {
  return text.includes("/aes.js") && text.includes("__test");
}

function reloadForHostingCheck() {
  const last = Number(sessionStorage.getItem(HOST_CHECK_KEY) || 0);
  if (Date.now() - last < 30000) return false;
  sessionStorage.setItem(HOST_CHECK_KEY, String(Date.now()));
  window.location.reload();
  return true;
}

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
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    if (!json) {
      const reloading = isHostingCheck(text) && reloadForHostingCheck();
      return {
        ok: false,
        status: response.status,
        data: null,
        errors: {
          form: reloading
            ? "Refreshing the page..."
            : isHostingCheck(text)
              ? "The hosting security check failed. Refresh the page (Ctrl+F5) and try again."
              : "Unexpected server response",
        },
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
