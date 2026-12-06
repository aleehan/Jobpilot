import { createContext, useContext, useEffect, useState } from "react";
import { getMe, loginRequest, logoutRequest, registerRequest } from "../api/auth.js";
import { updateProfileRequest } from "../api/profile.js";
import { SESSION_EXPIRED_EVENT } from "../api/request.js";

const AuthContext = createContext(null);

export function AuthProvider({ children = null }) {
  const [user, setUser] = useState(null);
  // true, пока /auth/me.php не ответил: ещё не знаем, вошёл пользователь или нет
  const [loading, setLoading] = useState(true);

  // При старте приложения спрашиваем сервер, есть ли активная сессия (после F5 пользователь остаётся вошедшим)
  useEffect(() => {
    let isCancelled = false;

    getMe().then((result) => {
      if (isCancelled) return;
      setUser(result.ok ? result.data : null);
      setLoading(false);
    });

    return () => {
      isCancelled = true;
    };
  }, []);

  // Любой запрос получил 401 — сразу считаем пользователя вышедшим
  useEffect(() => {
    function handleSessionExpired() {
      setUser(null);
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, []);

  // Вернулись на вкладку — перепроверяем сессию: админ мог заблокировать, пока вкладка была открыта
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState !== "visible") return;
      getMe().then((result) => {
        // Нет связи с сервером — ничего не меняем; ответил null — сессии больше нет
        if (result.ok) setUser(result.data);
      });
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  /** @returns {Promise<{ ok: boolean, errors: object }>} */
  async function login(email, password, remember = false) {
    const result = await loginRequest(email.trim(), password, remember);
    if (result.ok) setUser(result.data);
    return { ok: result.ok, errors: result.errors };
  }

  /** values — весь объект формы, включая password_confirm и terms */
  async function register(values) {
    const result = await registerRequest(values);
    if (result.ok) setUser(result.data); // после регистрации сразу вошёл
    return { ok: result.ok, errors: result.errors };
  }

  async function logout() {
    await logoutRequest();
    setUser(null);
  }

  async function updateProfile(data) {
    const result = await updateProfileRequest(data);
    if (result.ok) setUser(result.data);
    return { ok: result.ok, errors: result.errors };
  }

  const value = {
    user,
    loading,
    isAuthenticated: user !== null,
    login,
    register,
    logout,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
