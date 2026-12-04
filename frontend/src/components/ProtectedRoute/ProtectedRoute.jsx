import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import Loader from "../Loader/Loader.jsx";

/**
 * Пускает на страницу только вошедшего пользователя (и с нужной ролью, если role задан).
 * Это только удобство: настоящая проверка прав — на сервере (require_role).
 */
function ProtectedRoute({ children = null, role = "" }) {
  const { user, loading } = useAuth();

  // Пока /auth/me.php не ответил, не знаем, вошёл ли пользователь.
  // Без этого после F5 на /dashboard нас бы на мгновение сочли гостем и выкинули на /login.
  if (loading) return <Loader />;

  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;

  return children;
}

export default ProtectedRoute;
