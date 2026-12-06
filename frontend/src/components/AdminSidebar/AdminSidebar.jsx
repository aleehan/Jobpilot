import { NavLink } from "react-router-dom";
import "./AdminSidebar.css";

const LINKS = [
  { to: "/admin", label: "Reports", end: true },
  { to: "/admin/users", label: "Users", end: false },
  { to: "/admin/jobs", label: "Jobs", end: false },
  { to: "/admin/categories", label: "Categories", end: false },
];

/** Меню администратора. Тот же вид, что у DashboardSidebar: горизонтально на телефоне, слева на десктопе */
function AdminSidebar() {
  return (
    <nav className="admin-sidebar" aria-label="Admin panel">
      <p className="admin-sidebar__label">ADMIN PANEL</p>
      <ul className="admin-sidebar__list">
        {LINKS.map((link) => (
          <li className="admin-sidebar__item" key={link.to}>
            <NavLink
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `admin-sidebar__link${isActive ? " admin-sidebar__link--active" : ""}`
              }
            >
              {link.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default AdminSidebar;
