import { Link } from "react-router-dom";

// Заглушка. Владелец страницы: Участник 2 (управление категориями, admin/categories.php).
// Маршрут /admin/categories добавлен в App.jsx Участником 1.
function AdminCategoriesPage() {
  return (
    <main className="container" style={{ paddingBlock: "48px" }}>
      <h1>Categories</h1>
      <p>Category management is coming soon.</p>
      <Link to="/admin">Back to admin panel</Link>
    </main>
  );
}

export default AdminCategoriesPage;
