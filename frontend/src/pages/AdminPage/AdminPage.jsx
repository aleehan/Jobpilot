import { Link } from "react-router-dom";

// Заглушка. Владелец страницы: Участник 3 (отчёты администратора, admin/reports.php).
// Маршрут /admin добавлен в App.jsx Участником 1.
function AdminPage() {
  return (
    <main className="container" style={{ paddingBlock: "48px" }}>
      <h1>Admin panel</h1>
      <p>Reports are coming soon.</p>
      <ul>
        <li>
          <Link to="/admin/users">Users</Link>
        </li>
        <li>
          <Link to="/admin/categories">Categories</Link>
        </li>
      </ul>
    </main>
  );
}

export default AdminPage;
