import { createContext, useContext, useEffect, useState } from "react";
import { getMe, loginRequest, logoutRequest, registerRequest } from "../api/auth.js";
import { updateProfileRequest } from "../api/profile.js";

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

  /** @returns {Promise<{ ok: boolean, errors: object }>} */
  async function login(email, password) {
    const result = await loginRequest(email.trim(), password);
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
