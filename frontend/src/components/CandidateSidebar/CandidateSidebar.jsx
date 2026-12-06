import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import "./CandidateSidebar.css";

const ICONS = {
  applied: "M4 8h16v11H4z M9 8V5h6v3 M4 13h16",
  favorite: "M6 3h12v18l-6-4-6 4z",
  settings: "M4 7h16 M4 17h16 M9 5v4 M15 15v4",
  logout: "M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10",
};

const NAV_ITEMS = [
  { to: "/my-applications", label: "Applied Jobs", icon: "applied" },
  { to: "/saved-jobs", label: "Saved Jobs", icon: "favorite" },
  { to: "/profile", label: "Settings", icon: "settings" },
];

function Icon({ name }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

const linkClass = ({ isActive }) =>
  isActive ? "candidate-sidebar__link candidate-sidebar__link--active" : "candidate-sidebar__link";

/** Меню кабинета соискателя (видно с 1024px, на мобильных — меню в шапке) */
function CandidateSidebar() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  // Сначала уходим на главную: иначе ProtectedRoute перекинет на /login
  const handleLogout = () => {
    navigate("/");
    logout();
  };

  return (
    <aside className="candidate-sidebar">
      <p className="candidate-sidebar__title">Candidate Dashboard</p>
      <nav aria-label="Candidate menu">
        <ul className="candidate-sidebar__nav">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} className={linkClass}>
                <Icon name={item.icon} />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <button className="candidate-sidebar__logout" type="button" onClick={handleLogout}>
        <Icon name="logout" />
        Log-out
      </button>
    </aside>
  );
}

export default CandidateSidebar;
